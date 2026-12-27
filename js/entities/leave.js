// Compte le nombre de jours de congés approuvés du même employé sur l'année
function countLeaveDaysInYear(leave, year) {
    const start = new Date(`${leave.startDate}T00:00:00Z`);
    const end = new Date(`${leave.endDate || leave.startDate}T00:00:00Z`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return 0;

    // Ne compter que la partie de la période comprise dans l'année demandée
    const firstDay = new Date(Date.UTC(year, 0, 1));
    const lastDay = new Date(Date.UTC(year, 11, 31));
    const from = start < firstDay ? firstDay : start;
    const to = end > lastDay ? lastDay : end;
    if (from > to) return 0;

    // +1 pour inclure le premier et le dernier jour
    return Math.round((to - from) / (1000 * 60 * 60 * 24)) + 1;
}

function countLeavesTakenThisYear(item) {
    const year = Number(String(item.startDate || "").slice(0, 4)); // ex : "2026-09-22" -> 2026
    if (!Number.isInteger(year) || year < 1) return 0;
    return storage.getAll("leave")
        .filter((leave) => leave.idEmployee === item.idEmployee && leave.status === "approved")
        .reduce((total, leave) => total + countLeaveDaysInYear(leave, year), 0);
}

const CONFIG = {
    entity: "leave",

    // Colonnes affichées dans le tableau et sur detail.html
    columns: [
        { field: "idEmployee", key: "leave.employee", ref: "employee" },
        { field: "startDate", key: "leave.startDate" },
        { field: "endDate", key: "leave.endDate" },
        { field: "status", key: "leave.status", list: "leaveStatus" },
        // Colonne calculée : nombre de jours de congés approuvés du même employé pour l'année
        { field: "takenThisYear", key: "leave.takenThisYear", value: countLeavesTakenThisYear }
    ],

    // Listes déroulantes de filtre au-dessus du tableau
    filters: [
        { field: "idEmployee", key: "leave.employee", ref: "employee" },
        { field: "status", key: "leave.status", list: "leaveStatus", options: ["pending", "approved", "rejected"] }
    ],

    // Champs du formulaire d'ajout / modification
    fields: [
        { field: "idEmployee", key: "leave.employee", type: "select", ref: "employee" },
        { field: "startDate", key: "leave.startDate", type: "date" },
        { field: "endDate", key: "leave.endDate", type: "date" },
        { field: "status", key: "leave.status", type: "select", list: "leaveStatus", options: ["pending", "approved", "rejected"] }
    ]
};