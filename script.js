const form = document.querySelector("form");
let applications = JSON.parse(localStorage.getItem("applications")) || [];
let editing = null;
const statusOrder = { Applied: 0, Interviewing: 1, Offer: 2, Rejected: 3 };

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

function updateSummary() {
    const interviewing = applications.filter(function (a) { return a.status === "Interviewing"; }).length;
    const offers = applications.filter(function (a) { return a.status === "Offer"; }).length;
    const rejected = applications.filter(function (a) { return a.status === "Rejected"; }).length;
    const due = applications.filter(isDue).length;
    document.querySelector("#summary").textContent =
        "Total: " + applications.length +
        " · Interviewing: " + interviewing +
        " · Offers: " + offers +
        " · Rejected: " + rejected +
        " · Follow-ups due: " + due;
    document.querySelector("#empty").style.display = applications.length === 0 ? "block" : "none";
    refreshTagFilter();
    drawChart();
    drawMonthChart();
    drawBoard();
}

function visibleApplications() {
    const text = document.querySelector("#search").value.toLowerCase();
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
            const chip = document.createElement("span");
            chip.className = "tag";
            chip.textContent = t;
            chip.addEventListener("click", function () {
                document.querySelector("#tagFilter").value = t;
                renderList();
            });
            tagBox.appendChild(chip);
        });
        item.appendChild(tagBox);
    }

    const statusSelect = document.createElement("select");
    ["Applied", "Interviewing", "Offer", "Rejected"].forEach(function (status) {
        const option = document.createElement("option");
        option.textContent = status;
        statusSelect.appendChild(option);
    });
    statusSelect.value = app.status;
    statusSelect.className = "status " + app.status.toLowerCase();
    item.appendChild(statusSelect);

    statusSelect.addEventListener("change", function () {
        app.status = statusSelect.value;
        statusSelect.className = "status " + app.status.toLowerCase();
        localStorage.setItem("applications", JSON.stringify(applications));
        refreshFollow();
        updateSummary();
    });

    const deleteButton = document.createElement("button");
    deleteButton.textContent = "Delete";
    item.appendChild(deleteButton);

    deleteButton.addEventListener("click", function () {
        if (confirm("Are you sure?")) {
            const index = applications.indexOf(app);
            applications.splice(index, 1);
            localStorage.setItem("applications", JSON.stringify(applications));
            updateSummary();
            renderList();
        }
    });

    const editButton = document.createElement("button");
    editButton.textContent = "Edit";
    editButton.className = "edit";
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
        document.querySelector("form button").textContent = "Save changes";
        window.scrollTo(0, 0);
    });

    document.querySelector("#list").appendChild(item);
}

updateSummary();
renderList();

["#search", "#statusFilter", "#tagFilter", "#sortBy"].forEach(function (selector) {
    document.querySelector(selector).addEventListener(selector === "#search" ? "input" : "change", renderList);
});

form.addEventListener("submit", function (event) {
    event.preventDefault();
    const company = document.querySelector("#company").value;
    const role = document.querySelector("#role").value;
    const date = document.querySelector("#date").value;
    const followUp = document.querySelector("#followup").value;
    const status = document.querySelector("#status").value;
    const tags = parseTags(document.querySelector("#tags").value);
    const notes = document.querySelector("#notes").value;

    if (editing) {
        editing.company = company;
        editing.role = role;
        editing.date = date;
        editing.followUp = followUp;
        editing.status = status;
        editing.tags = tags;
        editing.notes = notes;
        editing = null;
        localStorage.setItem("applications", JSON.stringify(applications));
        form.reset();
        document.querySelector("form button").textContent = "Add application";
        updateSummary();
        renderList();
        return;
    }

    const application = { company: company, role: role, date: date, followUp: followUp, status: status, tags: tags, notes: notes };
    applications.unshift(application);
    localStorage.setItem("applications", JSON.stringify(applications));
    form.reset();
    updateSummary();
    renderList();
});

const themeButton = document.querySelector("#theme");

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

var statusChart;
function drawChart() {
    const labels = ["Applied", "Interviewing", "Offer", "Rejected"];
    const counts = labels.map(function (s) {
        return applications.filter(function (a) { return a.status === s; }).length;
    });
    if (statusChart) statusChart.destroy();
    Chart.defaults.color = "#999";
    statusChart = new Chart(document.querySelector("#statusChart"), {
        type: "bar",
        data: { labels: labels, datasets: [{ data: counts, backgroundColor: ["#6366f1", "#f59e0b", "#22c55e", "#ef4444"], borderRadius: 6 }] },
        options: { maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } }
    });
}

var monthChart;
function drawMonthChart() {
    const names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const counts = names.map(function (n, i) {
        return applications.filter(function (a) { return new Date(a.date).getMonth() === i; }).length;
    });
    if (monthChart) monthChart.destroy();
    monthChart = new Chart(document.querySelector("#monthChart"), {
        type: "bar",
        data: { labels: names, datasets: [{ data: counts, backgroundColor: "#6366f1", borderRadius: 6 }] },
        options: { maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } }
    });
}

function drawBoard() {
    const colors = { Applied: "#6366f1", Interviewing: "#f59e0b", Offer: "#22c55e", Rejected: "#ef4444" };
    const board = document.querySelector("#board");
    board.innerHTML = "";
    ["Applied", "Interviewing", "Offer", "Rejected"].forEach(function (status) {
        const items = applications.filter(function (a) { return a.status === status; });
        const column = document.createElement("div");
        column.className = "column";
        column.style.borderTop = "4px solid " + colors[status];
        const title = document.createElement("h3");
        title.textContent = status + " (" + items.length + ")";
        column.appendChild(title);
        column.addEventListener("dragover", function (event) {
            event.preventDefault();
            column.classList.add("over");
        });
        column.addEventListener("dragleave", function () {
            column.classList.remove("over");
        });
        column.addEventListener("drop", function (event) {
            event.preventDefault();
            const index = Number(event.dataTransfer.getData("text/plain"));
            const app = applications[index];
            if (app && app.status !== status) {
                app.status = status;
                localStorage.setItem("applications", JSON.stringify(applications));
                updateSummary();
                renderList();
            } else {
                updateSummary();
            }
        });
        items.forEach(function (app) {
            const card = document.createElement("div");
            card.className = "kcard";
            card.draggable = true;
            card.textContent = app.company + " · " + app.role + (isDue(app) ? " ⏰" : "");
            card.addEventListener("dragstart", function (event) {
                event.dataTransfer.setData("text/plain", String(applications.indexOf(app)));
            });
            column.appendChild(card);
        });
        board.appendChild(column);
    });
}

const viewToggle = document.querySelector("#viewToggle");
viewToggle.addEventListener("click", function () {
    const boardOn = document.querySelector("#board").style.display === "none";
    document.querySelector("#board").style.display = boardOn ? "grid" : "none";
    document.querySelector("#list").style.display = boardOn ? "none" : "";
    viewToggle.textContent = boardOn ? "List view" : "Board view";
});

document.querySelector("#exportBtn").addEventListener("click", function () {
    const blob = new Blob([JSON.stringify(applications, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "job-applications.json";
    link.click();
});

document.querySelector("#importFile").addEventListener("change", function (event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function () {
        try {
            const data = JSON.parse(reader.result);
            if (!Array.isArray(data) || !data.every(function (a) { return a && a.company && a.role; })) {
                throw new Error("bad file");
            }
            if (!confirm("Replace your " + applications.length + " applications with " + data.length + " from the file?")) {
                event.target.value = "";
                return;
            }
            applications = data;
            localStorage.setItem("applications", JSON.stringify(applications));
            updateSummary();
            renderList();
        } catch (error) {
            alert("That file is not a valid export.");
        }
        event.target.value = "";
    };
    reader.readAsText(file);
});