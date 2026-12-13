const CONFIG = {
    // Indique à storage.js où chercher les données (storage.getAll("employee"))
    entity: "employee",
    columns: [
        { field: "id", key: "employee.id" },
        { field: "idDepartment", key: "employee.department", ref: "department" },
        { field: "lastName", key: "employee.lastName" },
        { field: "firstName", key: "employee.firstName" },
        { field: "position", key: "employee.position", list: "employeePosition" },
        { field: "phone", key: "employee.phone" },
        { field: "email", key: "employee.email" },
        { field: "cnie", key: "employee.cnie" },
        { field: "gender", key: "employee.gender", list: "gender" }
    ]
    // Chaque field correspond exactement à une clé de ton JSON
    // Les colonnes avec "list" utilisent I18n.list(...) pour traduire les valeurs prédéfinies 
};