const form = document.querySelector("form");
let applications = JSON.parse(localStorage.getItem("applications")) || [];
let editing = null;
function updateSummary() {
    const interviewing = applications.filter(function (a) { return a.status === "Interviewing"; }).length;
    const offers = applications.filter(function (a) { return a.status === "Offer"; }).length;
    const rejected = applications.filter(function (a) { return a.status === "Rejected"; }).length;
    document.querySelector("#summary").textContent =
        "Total: " + applications.length +
        " · Interviewing: " + interviewing +
        " · Offers: " + offers +
        " · Rejected: " + rejected;
            document.querySelector("#empty").style.display = applications.length === 0 ? "block" : "none";
                drawChart();
                drawMonthChart();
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

    const statusSelect = document.createElement("select");
    ["Applied", "Interviewing", "Offer", "Rejected"].forEach(function (status) {
        const option = document.createElement("option");
        option.textContent = status;
        statusSelect.appendChild(option);
    });
    statusSelect.value = app.status;
    item.appendChild(statusSelect);

    statusSelect.addEventListener("change", function () {
        app.status = statusSelect.value;
        statusSelect.className = "status " + app.status.toLowerCase();
        statusSelect.className = "status " + app.status.toLowerCase();
        localStorage.setItem("applications", JSON.stringify(applications));
    });

    const deleteButton = document.createElement("button");
    deleteButton.textContent = "Delete";
    item.appendChild(deleteButton);

    deleteButton.addEventListener("click", function () {
        if (confirm("Are you sure?")) {
        const index = applications.indexOf(app);
        applications.splice(index, 1);
        localStorage.setItem("applications", JSON.stringify(applications));
        item.remove();
        updateSummary();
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
    document.querySelector("#status").value = app.status;
    document.querySelector("#notes").value = app.notes;
    editing = app;
    document.querySelector("form button").textContent = "Save changes";
    window.scrollTo(0, 0);
});
    document.querySelector("#list").appendChild(item);
}

applications.forEach(showApplication);
updateSummary();
form.addEventListener("submit", function (event) {
    event.preventDefault();
    const company = document.querySelector("#company").value;
    const role = document.querySelector("#role").value;
    const date = document.querySelector("#date").value;
    const status = document.querySelector("#status").value;
    const notes = document.querySelector("#notes").value;
        if (editing) {
        editing.company = company;
        editing.role = role;
        editing.date = date;
        editing.status = status;
        editing.notes = notes;
        editing = null;
        localStorage.setItem("applications", JSON.stringify(applications));
        document.querySelector("#list").innerHTML = "";
        applications.forEach(showApplication);
        updateSummary();
        form.reset();
        document.querySelector("form button").textContent = "Add application";
        return;
    }
    const application = { company: company, role: role, date: date, status: status, notes: notes };
    applications.unshift(application);
    localStorage.setItem("applications", JSON.stringify(applications));
    document.querySelector("#list").innerHTML = "";
    applications.forEach(showApplication);
    updateSummary();
    form.reset();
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