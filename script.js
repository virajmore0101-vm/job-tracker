// script.js: the main app (form, list, filters, saving, theme, export/import, shortcuts)

const form = document.querySelector("form");
const submitButton = document.querySelector("#submitBtn");
const formError = document.querySelector("#formError");
const searchBox = document.querySelector("#search");
const viewToggle = document.querySelector("#viewToggle");
const themeButton = document.querySelector("#theme");

const API_MODE = window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1";

let applications = JSON.parse(localStorage.getItem("applications")) || [];
let editing = null;
let pendingFocus = null;
let toastTimer = null;

const STATUSES = ["Applied", "Interviewing", "Offer", "Rejected"];
const statusOrder = { Applied: 0, Interviewing: 1, Offer: 2, Rejected: 3 };

// ---------- small helpers ----------
function save() {
    localStorage.setItem("applications", JSON.stringify(applications));
}
// ---------- API connection ----------
function fromApi(app) {
    return {
        id: app.id,
        company: app.company,
        role: app.role,
        date: app.applied_on,
        followUp: app.follow_up || "",
        status: app.status,
        tags: app.tags || [],
        notes: app.notes || ""
    };
}

function toApi(app) {
    return {
        company: app.company,
        role: app.role,
        applied_on: app.date,
        follow_up: app.followUp || null,
        status: app.status,
        tags: app.tags || [],
        notes: app.notes || null
    };
}

async function apiRequest(path, options = {}) {
    const response = await fetch("/api" + path, {
        headers: { "Content-Type": "application/json" },
        ...options
    });

    if (!response.ok) {
        throw new Error("API request failed: " + response.status);
    }

    if (response.status === 204) return null;
    return response.json();
}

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
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

function isDue(a) {
    if (!a.followUp) return false;
    if (a.status !== "Applied" && a.status !== "Interviewing") return false;
    return a.followUp <= todayString();
}

function parseTags(text) {
    return text.split(",")
        .map(function (t) { return t.trim().toLowerCase(); })
        .filter(function (t, i, all) { return t && all.indexOf(t) === i; });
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

// ---------- summary line, charts and board ----------
function updateSummary() {
    const count = function (status) {
        return applications.filter(function (a) { return a.status === status; }).length;
    };
    const due = applications.filter(isDue).length;
    document.querySelector("#summary").textContent =
        "Total: " + applications.length +
        " · Interviewing: " + count("Interviewing") +
        " · Offers: " + count("Offer") +
        " · Rejected: " + count("Rejected") +
        " · Follow-ups due: " + due;
    document.querySelector("#empty").style.display = applications.length === 0 ? "block" : "none";
    refreshTagFilter();
    drawChart();
    drawMonthChart();
    drawBoard();
}

// ---------- the list: filter, sort, draw ----------
function visibleApplications() {
    const text = searchBox.value.toLowerCase();
    const status = document.querySelector("#statusFilter").value;
    const tag = document.querySelector("#tagFilter").value;
    const sort = document.querySelector("#sortBy").value;

    const result = applications.filter(function (a) {
        const haystack = (a.company + " " + a.role + " " + (a.tags || []).join(" ")).toLowerCase();
        const matchesText = haystack.includes(text);
        const matchesStatus = status === "" || a.status === status;
        const matchesTag = tag === "" || (a.tags || []).indexOf(tag) !== -1;
        return matchesText && matchesStatus && matchesTag;
    });

    if (sort === "date") {
        result.sort(function (a, b) { return (b.date || "").localeCompare(a.date || ""); });
    } else if (sort === "company") {
        result.sort(function (a, b) { return a.company.toLowerCase().localeCompare(b.company.toLowerCase()); });
    } else if (sort === "status") {
        result.sort(function (a, b) { return statusOrder[a.status] - statusOrder[b.status]; });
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
    document.querySelector("#noMatch").style.display = applications.length > 0 && shown.length === 0 ? "block" : "none";
}

function showApplication(app) {
    const item = document.createElement("li");

    const title = document.createElement("strong");
    title.textContent = app.company + " · " + app.role;

    const details = document.createElement("div");
    details.className = "details";
    const prettyDate = new Date(app.date).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
    details.textContent = prettyDate + (app.notes ? " · " + app.notes : "");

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
        const pretty = new Date(app.followUp).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
        follow.textContent = (due ? "Follow up now · " : "Follow up on ") + pretty;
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

    statusSelect.addEventListener("change", function () {
        app.status = statusSelect.value;
        statusSelect.className = "status " + app.status.toLowerCase();
        save();
        refreshFollow();
        updateSummary();
        showToast("Status updated");
    });

    const deleteButton = document.createElement("button");
    deleteButton.textContent = "Delete";
    deleteButton.setAttribute("aria-label", "Delete " + app.company + " " + app.role);
    item.appendChild(deleteButton);

  deleteButton.addEventListener("click", async function () {
               if (confirm("Delete " + app.company + " · " + app.role + "?")) {
            try {
                if (API_MODE) {
                    await apiRequest("/applications/" + app.id, {
                        method: "DELETE"
                    });
                }

                applications.splice(applications.indexOf(app), 1);

                if (!API_MODE) save();

                updateSummary();
                renderList();
                showToast("Application deleted");
            } catch (error) {
                console.error(error);
                showToast("Could not delete application");
            }
        }
    });

    const editButton = document.createElement("button");
    editButton.textContent = "Edit";
    editButton.className = "edit";
    editButton.setAttribute("aria-label", "Edit " + app.company + " " + app.role);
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

// ---------- the form: validate, add, edit ----------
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
    if (followUp && followUp < date) return "The follow-up date can't be before the application date.";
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
    try {
        if (editing) {
            editing.company = company;
            editing.role = role;
            editing.date = date;
            editing.followUp = followUp;
            editing.status = status;
            editing.tags = tags;
            editing.notes = notes;

            if (API_MODE) {
                await apiRequest("/applications/" + editing.id, {
                    method: "PUT",
                    body: JSON.stringify(toApi(editing))
                });
                applications = (await apiRequest("/applications")).map(fromApi);
            } else {
                save();
            }

            resetForm();
            updateSummary();
            renderList();
            showToast("Changes saved");
            return;
        }

        const newApp = {
            company, role, date, followUp, status, tags, notes
        };

        if (API_MODE) {
            await apiRequest("/applications", {
                method: "POST",
                body: JSON.stringify(toApi(newApp))
            });
            applications = (await apiRequest("/applications")).map(fromApi);
        } else {
            applications.unshift(newApp);
            save();
        }

        resetForm();
        updateSummary();
        renderList();
        showToast("Application added");
    } catch (error) {
        console.error(error);
        showToast("Could not save application");
    }


});

// ---------- search, filters and sort ----------
searchBox.addEventListener("input", renderList);
["#statusFilter", "#tagFilter", "#sortBy"].forEach(function (selector) {
    document.querySelector(selector).addEventListener("change", renderList);
});

// ---------- dark mode ----------
function setThemeLabel() {
    themeButton.textContent = document.body.classList.contains("dark") ? "Light mode" : "Dark mode";
}

if (localStorage.getItem("theme") === "dark") {
    document.body.classList.add("dark");
}
setThemeLabel();

themeButton.addEventListener("click", function () {
    document.body.classList.toggle("dark");
    localStorage.setItem("theme", document.body.classList.contains("dark") ? "dark" : "light");
    setThemeLabel();
});

// ---------- list / board switch ----------
viewToggle.addEventListener("click", function () {
    const boardOn = document.querySelector("#board").style.display === "none";
    document.querySelector("#board").style.display = boardOn ? "grid" : "none";
    document.querySelector("#list").style.display = boardOn ? "none" : "";
    viewToggle.textContent = boardOn ? "List view" : "Board view";
});

// ---------- export and import ----------
document.querySelector("#exportBtn").addEventListener("click", function () {
    const blob = new Blob([JSON.stringify(applications, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "job-applications.json";
    link.click();
    showToast("Exported " + applications.length + " applications");
});

const importButton = document.querySelector("#importBtn");
const importFile = document.querySelector("#importFile");

importButton.addEventListener("click", function () {
    importFile.click();
});

importFile.addEventListener("change", async function (event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();

    reader.onload = async function () {
        try {
            const data = JSON.parse(reader.result);

            if (!Array.isArray(data) ||
                !data.every(function (a) {
                    return a && a.company && a.role;
                })) {
                throw new Error("Invalid file");
            }

            if (!confirm("Replace your " + applications.length +
                " applications with " + data.length + " from the file?")) {
                return;
            }

            if (API_MODE) {
                const existing = await apiRequest("/applications");

                for (const app of existing) {
                    await apiRequest("/applications/" + app.id, {
                        method: "DELETE"
                    });
                }

                for (const app of data) {
                    await apiRequest("/applications", {
                        method: "POST",
                        body: JSON.stringify(toApi(app))
                    });
                }

                applications = (await apiRequest("/applications")).map(fromApi);
            } else {
                applications = data;
                save();
            }

            updateSummary();
            renderList();
            showToast("Imported " + data.length + " applications");

        } catch (error) {
            console.error(error);
            alert("Import failed. Check the file and server connection.");
        } finally {
            event.target.value = "";
        }
    };

    reader.readAsText(file);
});
// ---------- initialize app ----------
async function initializeApp() {
    if (API_MODE) {
        try {
            const data = await apiRequest("/applications");
            applications = data.map(fromApi);
        } catch (error) {
            console.error(error);
            showToast("Could not connect to the server");
        }
    }

    updateSummary();
    renderList();
}

initializeApp();