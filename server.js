// server.js: Express API for the job tracker, backed by SQLite (Node's built-in node:sqlite)

const express = require("express");
const fs = require("fs");
const path = require("path");
const { DatabaseSync } = require("node:sqlite");

const PORT = 3000;
const STATUSES = ["Applied", "Interviewing", "Offer", "Rejected"];

// ---------- database: open it and create the tables from schema.sql ----------
fs.mkdirSync(path.join(__dirname, "data"), { recursive: true });
const db = new DatabaseSync(path.join(__dirname, "data", "tracker.db"));
db.exec("PRAGMA foreign_keys = ON");
const schema = fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8");
db.exec(schema.replace(/CREATE TABLE(?!\s+IF NOT EXISTS)/gi, "CREATE TABLE IF NOT EXISTS"));

// ---------- helpers ----------
function tagsFor(applicationId) {
    return db.prepare(
        "SELECT t.name FROM tags t JOIN application_tags l ON l.tag_id = t.id WHERE l.application_id = ? ORDER BY t.name"
    ).all(applicationId).map(function (row) { return row.name; });
}

function withTags(row) {
    return { ...row, tags: tagsFor(row.id) };
}

function setTags(applicationId, tagNames) {
    db.prepare("DELETE FROM application_tags WHERE application_id = ?").run(applicationId);
    const addTag = db.prepare("INSERT OR IGNORE INTO tags (name) VALUES (?)");
    const findTag = db.prepare("SELECT id FROM tags WHERE name = ?");
    const link = db.prepare("INSERT OR IGNORE INTO application_tags (application_id, tag_id) VALUES (?, ?)");
    tagNames.forEach(function (name) {
        addTag.run(name);
        link.run(applicationId, findTag.get(name).id);
    });
}

// Check and clean what the browser sends. Never trust the browser: validate here too.
function cleanInput(body) {
    body = body || {};
    const company = String(body.company || "").trim();
    const role = String(body.role || "").trim();
    const applied_on = String(body.applied_on || "");
    const follow_up = body.follow_up ? String(body.follow_up) : null;
    const status = body.status;
    const notes = body.notes ? String(body.notes).trim() : null;
    const tags = Array.isArray(body.tags)
        ? body.tags
            .map(function (t) { return String(t).trim().toLowerCase(); })
            .filter(function (t, i, all) { return t && all.indexOf(t) === i; })
        : [];

    const dateOk = /^\d{4}-\d{2}-\d{2}$/;

function validDate(value) {
    if (!dateOk.test(value)) return false;
    const date = new Date(value + "T00:00:00Z");
    return !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value;
}
    let error = "";
    if (!company) error = "company is required";
    else if (!role) error = "role is required";
    else if (!dateOk.test(applied_on)) error = "applied_on must look like 2026-12-20";
    else if (follow_up && !dateOk.test(follow_up)) error = "follow_up must look like 2026-12-20";
    else if (follow_up && follow_up < applied_on) error = "follow_up can't be before applied_on";
    else if (!STATUSES.includes(status)) error = "status must be one of " + STATUSES.join(", ");

    return { error: error, values: { company, role, applied_on, follow_up, status, notes, tags } };
}

// ---------- the API ----------
const app = express();
app.use(express.json());

app.get("/", function (req, res) {
    res.sendFile(path.join(__dirname, "index.html"));
});

["style.css", "charts.js", "board.js", "script.js"].forEach(function (filename) {
    app.get("/" + filename, function (req, res) {
        res.sendFile(path.join(__dirname, filename));
    });
});

// GET /api/applications: every application, with its tags
app.get("/api/applications", function (req, res) {
    const rows = db.prepare("SELECT * FROM applications ORDER BY id DESC").all();
    res.json(rows.map(withTags));
});

// GET /api/applications/:id: one application
app.get("/api/applications/:id", function (req, res) {
    const row = db.prepare("SELECT * FROM applications WHERE id = ?").get(Number(req.params.id));
    if (!row) return res.status(404).json({ error: "application not found" });
    res.json(withTags(row));
});

// POST /api/applications: add one
app.post("/api/applications", function (req, res) {
    const { error, values } = cleanInput(req.body);
    if (error) return res.status(400).json({ error: error });

    const result = db.prepare(
        "INSERT INTO applications (company, role, applied_on, follow_up, status, notes) VALUES (?, ?, ?, ?, ?, ?)"
    ).run(values.company, values.role, values.applied_on, values.follow_up, values.status, values.notes);

    const id = Number(result.lastInsertRowid);
    setTags(id, values.tags);
    res.status(201).json(withTags(db.prepare("SELECT * FROM applications WHERE id = ?").get(id)));
});

// PUT /api/applications/:id: replace one (edit or change status)
app.put("/api/applications/:id", function (req, res) {
    const id = Number(req.params.id);
    const existing = db.prepare("SELECT id FROM applications WHERE id = ?").get(id);
    if (!existing) return res.status(404).json({ error: "application not found" });

    const { error, values } = cleanInput(req.body);
    if (error) return res.status(400).json({ error: error });

    db.prepare(
        "UPDATE applications SET company = ?, role = ?, applied_on = ?, follow_up = ?, status = ?, notes = ? WHERE id = ?"
    ).run(values.company, values.role, values.applied_on, values.follow_up, values.status, values.notes, id);
    setTags(id, values.tags);
    res.json(withTags(db.prepare("SELECT * FROM applications WHERE id = ?").get(id)));
});

// DELETE /api/applications/:id: remove one (its tag links go with it)
app.delete("/api/applications/:id", function (req, res) {
    const result = db.prepare("DELETE FROM applications WHERE id = ?").run(Number(req.params.id));
    if (result.changes === 0) return res.status(404).json({ error: "application not found" });
    res.status(204).end();
});
// GET /api/stats: dashboard statistics
app.get("/api/stats", function (req, res) {
    const total = db.prepare(
        "SELECT COUNT(*) AS total FROM applications"
    ).get().total;

    const byStatus = db.prepare(
        "SELECT status, COUNT(*) AS total FROM applications GROUP BY status"
    ).all();

    const upcomingFollowUps = db.prepare(
        "SELECT COUNT(*) AS total FROM applications WHERE follow_up >= date('now') AND status IN ('Applied', 'Interviewing')"
    ).get().total;

    res.json({
        total,
        byStatus,
        upcomingFollowUps
    });
});

// Any error (like bad JSON) comes back as JSON, not an HTML page
app.use(function (err, req, res, next) {
    res.status(err.status || 500).json({ error: err.message });
});

app.listen(PORT, function () {
    console.log("Server running on http://localhost:" + PORT);
});
