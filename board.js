
// board.js: SQLite-connected Kanban board

async function moveTo(app, status) {
    if (!app || app.status === status) return;

    try {
        await updateApplicationStatus(app, status);
        showToast("Moved to " + status);
    } catch (error) {
        console.error("Could not move application:", error);
        showToast("Could not update status");
        updateSummary();
        renderList();
    }
}

function drawBoard() {
    const colors = {
        Applied: "#6366f1",
        Interviewing: "#f59e0b",
        Offer: "#22c55e",
        Rejected: "#ef4444"
    };

    const board = document.querySelector("#board");
    board.innerHTML = "";

    let focusTarget = null;

    STATUSES.forEach(function (status) {
        const items = applications.filter(function (a) {
            return a.status === status;
        });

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
            column.classList.remove("over");

            const index = Number(
                event.dataTransfer.getData("text/plain")
            );

            const app = applications[index];

            if (app) {
                moveTo(app, status);
            }
        });

        items.forEach(function (app) {
            const card = document.createElement("div");

            card.className = "kcard";
            card.draggable = true;
            card.tabIndex = 0;

            card.textContent =
                app.company + " · " + app.role +
                (isDue(app) ? " ⏰" : "");

            card.setAttribute(
                "aria-label",
                app.company + ", " + app.role + ", " + app.status +
                ". Press left or right arrow to change status."
            );

            card.addEventListener("dragstart", function (event) {
                event.dataTransfer.setData(
                    "text/plain",
                    String(applications.indexOf(app))
                );
            });

            card.addEventListener("keydown", function (event) {
                if (
                    event.key !== "ArrowLeft" &&
                    event.key !== "ArrowRight"
                ) {
                    return;
                }

                event.preventDefault();

                const next = STATUSES[
                    STATUSES.indexOf(app.status) +
                    (event.key === "ArrowRight" ? 1 : -1)
                ];

                if (!next) return;

                pendingFocus = app;
                moveTo(app, next);
            });

            if (app === pendingFocus) {
                focusTarget = card;
            }

            column.appendChild(card);
        });

        board.appendChild(column);
    });

    if (focusTarget) {
        focusTarget.focus();
    }

    pendingFocus = null;
}
