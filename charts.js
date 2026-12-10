// charts.js: the two dashboard charts

var statusChart;
var monthChart;

function drawChart() {
    const counts = STATUSES.map(function (s) {
        return applications.filter(function (a) { return a.status === s; }).length;
    });
    if (statusChart) statusChart.destroy();
    Chart.defaults.color = "#999";
    statusChart = new Chart(document.querySelector("#statusChart"), {
        type: "bar",
        data: { labels: STATUSES, datasets: [{ data: counts, backgroundColor: ["#6366f1", "#f59e0b", "#22c55e", "#ef4444"], borderRadius: 6 }] },
        options: { maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } }
    });
}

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