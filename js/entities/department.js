const CONFIG = {
    //indique à storage.js ou chercher les données (storage.getAll("department"))
    entity: "department",
    columns: [
        { field: "id", key: "department.id" },
        { field: "label", key: "department.label" },
        { field: "status", key: "department.status", list: "departmentStatus" },
        {
            field: "employeeCount",
            key: "department.employeeCount",
            value: (item) => storage.getAll("employee").filter((e) => e.idDepartment === item.id).length
        }
    ],
    //traduis leurs titres avec les clés key
    // utilise la liste departmentStatus pour afficher et choisir le statut
    fields: [
        { field: "label", key: "department.label", type: "text", min: 2 },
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