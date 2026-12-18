// Compte les congés déjà pris (approuvés) par le même employé sur la même année
function countLeavesTakenThisYear(item) {
    const year = String(item.startDate || "").slice(0, 4); // ex : "2026-09-22" -> "2026"
    if (!year) return 0;
    return storage.getAll("leave").filter((leave) =>
        leave.idEmployee === item.idEmployee &&
        leave.status === "approved" &&
        String(leave.startDate || "").slice(0, 4) === year
    ).length;
}

const CONFIG = {
    entity: "leave",

    // Colonnes affichées dans le tableau et sur detail.html
    columns: [
        { field: "idEmployee", key: "leave.employee", ref: "employee" },
        { field: "startDate", key: "leave.startDate" },
        { field: "endDate", key: "leave.endDate" },
        { field: "status", key: "leave.status", list: "leaveStatus" },
        // Colonne calculée : nombre de congés approuvés du même employé pour la même année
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