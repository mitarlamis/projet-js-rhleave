const CONFIG = {
    entity: "mission",

    // Colonnes affichées dans le tableau et sur detail.html
    columns: [
        { field: "idEmployee", key: "mission.employee", ref: "employee" },
        { field: "reason", key: "mission.reason" },
        { field: "destination", key: "mission.destination" },
        { field: "startDate", key: "mission.startDate" },
        { field: "endDate", key: "mission.endDate" }
    ],

    // Listes déroulantes de filtre au-dessus du tableau (au moins 2 filtres par entité)
    filters: [
        { field: "idEmployee", key: "mission.employee", ref: "employee" },
        // Second filtre : destination (options dynamiques construites depuis les missions, sans traduction des villes)
        { field: "destination", key: "mission.destination", distinct: true }
    ],

    // Champs du formulaire d'ajout / modification
    fields: [
        { field: "idEmployee", key: "mission.employee", type: "select", ref: "employee" },
        { field: "reason", key: "mission.reason", type: "text", min: 2 },
        { field: "destination", key: "mission.destination", type: "text", min: 2 },
        { field: "startDate", key: "mission.startDate", type: "date" },
        { field: "endDate", key: "mission.endDate", type: "date" }
    ]
};