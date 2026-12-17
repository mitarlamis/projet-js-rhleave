const CONFIG = {
    entity: "leave",

    // Colonnes affichées dans le tableau et sur detail.html
    columns: [
        { field: "idEmployee", key: "leave.employee", ref: "employee" },
        { field: "startDate", key: "leave.startDate" },
        { field: "endDate", key: "leave.endDate" },
        { field: "status", key: "leave.status", list: "leaveStatus" }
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