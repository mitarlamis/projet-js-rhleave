const CONFIG = {
    //indique à storage.js ou chercher les données (storage.getAll("department"))
    entity: "department",

    // Compte les postes différents occupés dans un département
    // (deux employés avec le même poste comptent pour un seul poste)

    columns: [
        { field: "id", key: "department.id" },
        { field: "label", key: "department.label" },
        { field: "status", key: "department.status", list: "departmentStatus" },
        {
            field: "employeeCount",
            key: "department.employeeCount",
            value: (item) => storage.getAll("employee").filter((e) => e.idDepartment === item.id).length
        },
        {
            // Colonne calculée : nombre de postes différents dans le département
            field: "positionCount",
            key: "department.positionCount",
            value: (item) => {
                const positions = storage.getAll("employee")
                    .filter((e) => e.idDepartment === item.id) // employés du département
                    .map((e) => e.position) // leurs postes
                    .filter(Boolean); // ignore les postes vides
                return new Set(positions).size; // Set supprime les doublons
            }
        }
    ],
    //traduis leurs titres avec les clés key
    // utilise la liste departmentStatus pour afficher et choisir le statut
    fields: [
        // unique: true interdit deux départements avec le même libellé (vérifié dans main.js)
        { field: "label", key: "department.label", type: "text", min: 2, unique: true },
        { field: "status", key: "department.status", type: "select",
          list: "departmentStatus", options: ["actif", "inactif"] }
        //pour form
    ],
    filters: [
        { field: "status", key: "department.status", list: "departmentStatus",
          options: ["actif", "inactif"] },
        { id: "hasEmployees", key: "department.hasEmployees",
          options: ["yes", "no"], list: "yesNo",
          test: (item, value) =>
            (storage.getAll("employee").some(e => e.idDepartment === item.id)) === (value === "yes") }
    ]
};