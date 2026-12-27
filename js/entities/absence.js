// Compte le nombre de jours d'absences approuvés du même employé sur l'année
function countAbsenceDaysInYear(absence, year) {
    const start = new Date(`${absence.startDate}T00:00:00Z`);
    const end = new Date(`${absence.endDate || absence.startDate}T00:00:00Z`);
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

function countAbsencesTakenThisYear(item) {
    const year = Number(String(item.startDate || "").slice(0, 4));
    if (!Number.isInteger(year) || year < 1) return 0;
    return storage.getAll("absence")
        .filter((absence) => absence.idEmployee === item.idEmployee && absence.status === "approved")
        .reduce((total, absence) => total + countAbsenceDaysInYear(absence, year), 0);
}

const ABSENCE_TYPES = ["sickness", "exit_permission", "maternity", "paternity", "marriage",
    "bereavement", "work_accident", "training"];

const CONFIG = {
    entity: "absence",

    // Colonnes affichées dans le tableau et sur detail.html
    columns: [
        { field: "idEmployee", key: "absence.employee", ref: "employee" },
        { field: "type", key: "absence.type", list: "absenceType" },
        { field: "startDate", key: "absence.startDate" },
        { field: "endDate", key: "absence.endDate" },
        { field: "reason", key: "absence.reason" },
        { field: "status", key: "leave.status", list: "leaveStatus" },
        { field: "takenThisYear", key: "absence.takenThisYear", value: countAbsencesTakenThisYear }
    ],

    // Listes déroulantes de filtre au-dessus du tableau
    filters: [
        { field: "idEmployee", key: "absence.employee", ref: "employee" },
        { field: "type", key: "absence.type", list: "absenceType", options: ABSENCE_TYPES },
        { field: "status", key: "leave.status", list: "leaveStatus", options: ["pending", "approved", "rejected"] }
    ],

    // Champs du formulaire d'ajout / modification
    fields: [
        { field: "idEmployee", key: "absence.employee", type: "select", ref: "employee" },
        { field: "type", key: "absence.type", type: "select", list: "absenceType", options: ABSENCE_TYPES },
        { field: "startDate", key: "absence.startDate", type: "date" },
        { field: "endDate", key: "absence.endDate", type: "date" },
        { field: "reason", key: "absence.reason", type: "text", min: 2 },
        { field: "status", key: "leave.status", type: "select", list: "leaveStatus", options: ["pending", "approved", "rejected"] }
    ]
};