const express = require("express");
const fs = require("fs");
const path = require("path");
const { Database } = require("node:sqlite");

const app = express();
const PORT = 3000;

const dataDirectory = path.join(__dirname, "data");
fs.mkdirSync(dataDirectory, { recursive: true });

const db = new Database(path.join(dataDirectory, "jobs.db"));
const schema = fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8");
db.exec(schema);

app.use(express.json());
app.use(express.static(__dirname));

app.get("/api/health", (req, res) => {
    res.json({
        status: "ok",
        message: "Job Tracker API is running"
    });
});

app.get("/api/applications", (req, res) => {
    const applications = db
        .prepare(`
            SELECT *
            FROM applications
            ORDER BY applied_on DESC, id DESC
        `)
        .all();

    res.json(applications);
});

app.listen(PORT, () => {
    console.log(`Job Tracker is running at http://localhost:${PORT}`);
});