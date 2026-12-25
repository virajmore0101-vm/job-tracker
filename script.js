
// script.js: SQLite-connected Job Tracker

const API_URL = "/api/applications";

const form = document.querySelector("form");
const submitButton = document.querySelector("#submitBtn");
const formError = document.querySelector("#formError");
const searchBox = document.querySelector("#search");
const viewToggle = document.querySelector("#viewToggle");
const themeButton = document.querySelector("#theme");

let applications = [];
let editing = null;
let pendingFocus = null;
let toastTimer = null;

const STATUSES = ["Applied", "Interviewing", "Offer", "Rejected"];
const statusOrder = { Applied: 0, Interviewing: 1, Offer: 2, Rejected: 3 };

// ---------- API helpers ----------

async function apiRequest(url, options = {}) {
    const response = await fetch(url, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...(options.headers || {})
        }
    });

    if (!response.ok) {
        let message = "Server error: " + response.status;

        try {
            const error = await response.json();
            if (error.error) message = error.error;
            if (error.message) message = error.message;
        } catch (_) {}

        throw new Error(message);
    }

    if (response.status === 204) return null;
    return response.json();
}

function fromDatabase(row) {
    return {
        id: row.id,
        company: row.company,
        role: row.role,
        date: row.applied_on,
        followUp: row.follow_up || "",
        status: row.status,
        notes: row.notes || "",
        tags: row.tags || []
    };
}

function toDatabase(app) {
    return {
        company: app.company,
        role: app.role,
        applied_on: app.date,
        follow_up: app.followUp || null,
        status: app.status,
        notes: app.notes || null,
        tags: app.tags || []
    };
}

async function loadApplications() {
    const rows = await apiRequest(API_URL);
    applications = rows.map(fromDatabase);
}

async function createApplication(app) {
    const row = await apiRequest(API_URL, {
        method: "POST",
        body: JSON.stringify(toDatabase(app))
    });

    return fromDatabase(row);
}

async function updateApplication(app) {
    const row = await apiRequest(API_URL + "/" + app.id, {
        method: "PUT",
        body: JSON.stringify(toDatabase(app))
    });

    return fromDatabase(row);
}

async function deleteApplication(app) {
    await apiRequest(API_URL + "/" + app.id, {
        method: "DELETE"
    });
}

async function updateApplicationStatus(app, status) {
    if (!app || app.status === status) return;

    const updated = { ...app, status };
    const saved = await updateApplication(updated);

    const index = applications.findIndex(a => a.id === app.id);
    if (index !== -1) applications[index] = saved;

    updateSummary();
    renderList();
}

// ---------- small helpers ----------

function showToast(message) {
    const toast = document.querySelector("#toast");
    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(function () {
        toast.classList.remove("show");
    }, 2200);
}

function todayString() {
    const d = new Date();

    return d.getFullYear() + "-" +
        String(d.getMonth() + 1).padStart(2, "0") + "-" +
        String(d.getDate()).padStart(2, "0");
}

function isDue(a) {
    if (!a.followUp) return false;
    if (a.status !== "Applied" && a.status !== "Interviewing") return false;

    return a.followUp <= todayString();
}

function parseTags(text) {
    return text.split(",")
        .map(t => t.trim().toLowerCase())
        .filter((t, i, all) => t && all.indexOf(t) === i);
}

function refreshTagFilter() {
    const select = document.querySelector("#tagFilter");
    const current = select.value;
    const all = [];

    applications.forEach(function (a) {
        (a.tags || []).forEach(function (t) {
            if (all.indexOf(t) === -1) all.push(t);
        });
    });

    all.sort();
    select.innerHTML = "";

    const first = document.createElement("option");
    first.value = "";
    first.textContent = "All tags";
    select.appendChild(first);

    all.forEach(function (t) {
        const option = document.createElement("option");
        option.value = t;
        option.textContent = t;
        select.appendChild(option);
    });

    select.value = all.indexOf(current) === -1 ? "" : current;
}

// ---------- summary, charts and board ----------

function updateSummary() {
    const count = status =>
        applications.filter(a => a.status === status).length;

    const due = applications.filter(isDue).length;

    document.querySelector("#summary").textContent =
        "Total: " + applications.length +
        " · Interviewing: " + count("Interviewing") +
        " · Offers: " + count("Offer") +
        " · Rejected: " + count("Rejected") +
        " · Follow-ups due: " + due;

    document.querySelector("#empty").style.display =
        applications.length === 0 ? "block" : "none";

    refreshTagFilter();
    drawChart();
    drawMonthChart();
    drawBoard();
}

// ---------- list, filter, sort ----------

function visibleApplications() {
    const text = searchBox.value.toLowerCase();
    const status = document.querySelector("#statusFilter").value;
    const tag = document.querySelector("#tagFilter").value;
    const sort = document.querySelector("#sortBy").value;

    const result = applications.filter(function (a) {
        const haystack =
            (a.company + " " + a.role + " " + (a.tags || []).join(" "))
                .toLowerCase();

        return haystack.includes(text) &&
            (status === "" || a.status === status) &&
            (tag === "" || (a.tags || []).includes(tag));
    });

    if (sort === "date") {
        result.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
    } else if (sort === "company") {
        result.sort((a, b) =>
            a.company.toLowerCase().localeCompare(b.company.toLowerCase()));
    } else if (sort === "status") {
        result.sort((a, b) =>
            statusOrder[a.status] - statusOrder[b.status]);
    } else if (sort === "followup") {
        result.sort(function (a, b) {
            if (!a.followUp && !b.followUp) return 0;
            if (!a.followUp) return 1;
            if (!b.followUp) return -1;
            return a.followUp.localeCompare(b.followUp);
        });
    }

    return result;
}

function renderList() {
    document.querySelector("#list").innerHTML = "";

    const shown = visibleApplications();
    shown.forEach(showApplication);

    document.querySelector("#noMatch").style.display =
        applications.length > 0 && shown.length === 0 ? "block" : "none";
}

function showApplication(app) {
    const item = document.createElement("li");

    const title = document.createElement("strong");
    title.textContent = app.company + " · " + app.role;

    const details = document.createElement("div");
    details.className = "details";

    const prettyDate = new Date(app.date).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric"
    });

    details.textContent = prettyDate +
        (app.notes ? " · " + app.notes : "");

    item.appendChild(title);
    item.appendChild(details);

    const follow = document.createElement("div");

    function refreshFollow() {
        if (!app.followUp) {
            follow.style.display = "none";
            return;
        }

        follow.style.display = "";

        const due = isDue(app);
        follow.className = "followup" + (due ? " due" : "");

        const pretty = new Date(app.followUp).toLocaleDateString("en-GB", {
            day: "numeric",
            month: "long",
            year: "numeric"
        });

        follow.textContent =
            (due ? "Follow up now · " : "Follow up on ") + pretty;
    }

    refreshFollow();
    item.appendChild(follow);

    if ((app.tags || []).length > 0) {
        const tagBox = document.createElement("div");
        tagBox.className = "tags";

        app.tags.forEach(function (t) {
            const chip = document.createElement("button");
            chip.type = "button";
            chip.className = "tag";
            chip.textContent = t;
            chip.setAttribute("aria-label", "Filter by tag " + t);

            chip.addEventListener("click", function () {
                document.querySelector("#tagFilter").value = t;
                renderList();
            });

            tagBox.appendChild(chip);
        });

        item.appendChild(tagBox);
    }

    const statusSelect = document.createElement("select");

    STATUSES.forEach(function (status) {
        const option = document.createElement("option");
        option.textContent = status;
        statusSelect.appendChild(option);
    });

    statusSelect.value = app.status;
    statusSelect.className = "status " + app.status.toLowerCase();
    statusSelect.setAttribute("aria-label", "Status for " + app.company);
    item.appendChild(statusSelect);

    statusSelect.addEventListener("change", async function () {
        statusSelect.disabled = true;

        try {
            await updateApplicationStatus(app, statusSelect.value);
            showToast("Status updated");
        } catch (error) {
            alert("Could not update status: " + error.message);
            renderList();
        } finally {
            statusSelect.disabled = false;
        }
    });

    const deleteButton = document.createElement("button");
    deleteButton.textContent = "Delete";
    deleteButton.setAttribute(
        "aria-label", "Delete " + app.company + " " + app.role
    );
    item.appendChild(deleteButton);

    deleteButton.addEventListener("click", async function () {
        if (!confirm("Delete " + app.company + " · " + app.role + "?")) {
            return;
        }

        deleteButton.disabled = true;

        try {
            await deleteApplication(app);

            applications = applications.filter(a => a.id !== app.id);

            updateSummary();
            renderList();
            showToast("Application deleted");
        } catch (error) {
            deleteButton.disabled = false;
            alert("Could not delete application: " + error.message);
        }
    });

    const editButton = document.createElement("button");
    editButton.textContent = "Edit";
    editButton.className = "edit";
    editButton.setAttribute(
        "aria-label", "Edit " + app.company + " " + app.role
    );
    item.appendChild(editButton);

    editButton.addEventListener("click", function () {
        document.querySelector("#company").value = app.company;
        document.querySelector("#role").value = app.role;
        document.querySelector("#date").value = app.date;
        document.querySelector("#followup").value = app.followUp || "";
        document.querySelector("#status").value = app.status;
        document.querySelector("#tags").value = (app.tags || []).join(", ");
        document.querySelector("#notes").value = app.notes;

        editing = app;
        submitButton.textContent = "Save changes";

        clearError();
        window.scrollTo(0, 0);
        document.querySelector("#company").focus();

        showToast("Editing · press Esc to cancel");
    });

    document.querySelector("#list").appendChild(item);
}

// ---------- form ----------

function clearError() {
    formError.textContent = "";
    formError.style.display = "";
}

function resetForm() {
    form.reset();
    editing = null;
    submitButton.textContent = "Add application";
    clearError();
}

function validate(company, role, date, followUp) {
    if (!company) return "Please enter a company name.";
    if (!role) return "Please enter a role.";
    if (!date) return "Please choose the application date.";

    if (followUp && followUp < date) {
        return "The follow-up date can't be before the application date.";
    }

    return "";
}

form.addEventListener("input", clearError);

form.addEventListener("submit", async function (event) {
    event.preventDefault();

    const company = document.querySelector("#company").value.trim();
    const role = document.querySelector("#role").value.trim();
    const date = document.querySelector("#date").value;
    const followUp = document.querySelector("#followup").value;
    const status = document.querySelector("#status").value;
    const tags = parseTags(document.querySelector("#tags").value);
    const notes = document.querySelector("#notes").value.trim();

    const problem = validate(company, role, date, followUp);

    if (problem) {
        formError.textContent = problem;
        formError.style.display = "block";
        return;
    }

    submitButton.disabled = true;

    try {
        if (editing) {
            const updated = {
                ...editing,
                company,
                role,
                date,
                followUp,
                status,
                tags,
                notes
            };

            const saved = await updateApplication(updated);

            const index = applications.findIndex(a => a.id === editing.id);
            if (index !== -1) applications[index] = saved;

            resetForm();
            updateSummary();
            renderList();
            showToast("Changes saved");
        } else {
            const created = await createApplication({
                company,
                role,
                date,
                followUp,
                status,
                tags,
                notes
            });

            applications.unshift(created);

            resetForm();
            updateSummary();
            renderList();
            showToast("Application added");
        }
    } catch (error) {
        formError.textContent = "Could not save: " + error.message;
        formError.style.display = "block";
    } finally {
        submitButton.disabled = false;
    }
});

// ---------- search, filters and sort ----------

searchBox.addEventListener("input", renderList);

["#statusFilter", "#tagFilter", "#sortBy"].forEach(function (selector) {
    document.querySelector(selector).addEventListener("change", renderList);
});

// ---------- dark mode ----------

function setThemeLabel() {
    themeButton.textContent =
        document.body.classList.contains("dark") ? "Light mode" : "Dark mode";
}

if (localStorage.getItem("theme") === "dark") {
    document.body.classList.add("dark");
}

setThemeLabel();

themeButton.addEventListener("click", function () {
    document.body.classList.toggle("dark");

    localStorage.setItem(
        "theme",
        document.body.classList.contains("dark") ? "dark" : "light"
    );

    setThemeLabel();
});

// ---------- list / board switch ----------

viewToggle.addEventListener("click", function () {
    const boardOn = document.querySelector("#board").style.display === "none";

    document.querySelector("#board").style.display =
        boardOn ? "grid" : "none";

    document.querySelector("#list").style.display =
        boardOn ? "none" : "";

    viewToggle.textContent = boardOn ? "List view" : "Board view";
});

// ---------- export ----------

document.querySelector("#exportBtn").addEventListener("click", function () {
    const blob = new Blob(
        [JSON.stringify(applications, null, 2)],
        { type: "application/json" }
    );

    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "job-applications.json";
    link.click();

    URL.revokeObjectURL(link.href);
    showToast("Exported " + applications.length + " applications");
});

// ---------- import ----------

const importButton = document.querySelector("#importBtn");
const importFile = document.querySelector("#importFile");

importButton.addEventListener("click", function () {
    importFile.click();
});

importFile.addEventListener("change", function (event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();

    reader.onload = async function () {
        try {
            const data = JSON.parse(reader.result);

            if (!Array.isArray(data) ||
                !data.every(a =>
                    a && a.company && a.role && a.date &&
                    STATUSES.includes(a.status)
                )) {
                throw new Error("Invalid export file");
            }

            if (!confirm(
                "Replace your " + applications.length +
                " applications with " + data.length + " from the file?"
            )) {
                return;
            }

            for (const app of applications) {
                await deleteApplication(app);
            }

            applications = [];

            for (const app of data) {
                const created = await createApplication({
                    company: String(app.company).trim(),
                    role: String(app.role).trim(),
                    date: app.date,
                    followUp: app.followUp || "",
                    status: app.status,
                    tags: Array.isArray(app.tags) ? app.tags : [],
                    notes: app.notes || ""
                });

                applications.push(created);
            }

            updateSummary();
            renderList();
            showToast("Imported " + data.length + " applications");
        } catch (error) {
            alert("Import failed: " + error.message);
            try {
                await loadApplications();
                updateSummary();
                renderList();
            } catch (_) {}
        } finally {
            event.target.value = "";
        }
    };

    reader.readAsText(file);
});

// ---------- keyboard shortcuts ----------

document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
        if (editing) {
            resetForm();
            showToast("Edit cancelled");
        } else if (document.activeElement === searchBox && searchBox.value) {
            searchBox.value = "";
            renderList();
        }

        return;
    }

    const tagName = event.target.tagName;
    const typing =
        tagName === "INPUT" ||
        tagName === "TEXTAREA" ||
        tagName === "SELECT";

    if (typing || event.metaKey || event.ctrlKey || event.altKey) return;

    if (event.key === "/") {
        event.preventDefault();
        searchBox.focus();
    } else if (event.key === "n") {
        event.preventDefault();
        window.scrollTo(0, 0);
        document.querySelector("#company").focus();
    } else if (event.key === "b") {
        viewToggle.click();
    } else if (event.key === "t") {
        themeButton.click();
    }
});

// ---------- startup ----------

async function startApp() {
    try {
        await loadApplications();
        updateSummary();
        renderList();
    } catch (error) {
        console.error("Could not load applications:", error);

        document.querySelector("#summary").textContent =
            "Could not connect to the database.";

        showToast("Database connection failed");
    }
}

startApp();
