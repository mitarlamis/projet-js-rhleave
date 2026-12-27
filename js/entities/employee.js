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
    ],
    // Chaque field correspond exactement à une clé de ton JSON
    // Les colonnes avec "list" utilisent I18n.list(...) pour traduire les valeurs prédéfinies 
    // unique: true empêche les doublons de téléphone, d'email et de CNIE (vérifié dans main.js)
    fields: [
        { field: "idDepartment", key: "employee.department", type: "select", ref: "department" },
        { field: "lastName", key: "employee.lastName", type: "text", min: 2 },
        { field: "firstName", key: "employee.firstName", type: "text", min: 2 },
        { field: "position", key: "employee.position", type: "select", list: "employeePosition",
          options: ["hr", "director", "support", "accountant", "developer", "designer", "marketing", "sales"] },
        { field: "phone", key: "employee.phone", type: "tel",
          pattern: /^\d{10}$/, patternKey: "common.invalidPhone", unique: true },
        { field: "email", key: "employee.email", type: "email",
          pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, patternKey: "login.emailInvalid", unique: true },
        { field: "cnie", key: "employee.cnie", type: "text",
          pattern: /^[A-Za-z]{1,2}\d{5,6}$/, patternKey: "common.invalidCnie", unique: true },
        { field: "gender", key: "employee.gender", type: "select", list: "gender",
          options: ["F", "M"] }
    ],
    filters: [
      { field: "idDepartment", key: "employee.department", ref: "department" },
      { field: "position", key: "employee.position", list: "employeePosition",
        options: ["hr", "director", "support", "accountant", "developer", "designer", "marketing", "sales"] },
      { field: "gender", key: "employee.gender", list: "gender", options: ["F", "M"] }
  ]
};