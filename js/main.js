document.addEventListener("DOMContentLoaded", async () => {
    // Vérifier si une session existe
    let session = null;
    try {
        session = JSON.parse(localStorage.getItem("rh_session"));
    } catch (e) {
        session = null;
    }
    if (!session) {
        window.location.replace("login.html");
        return;
    }

    // Afficher l'email dans #userName
    const userName = document.getElementById("userName");
    if (userName) {
        userName.textContent = session.email;
    }

    // Déconnexion
    const logoutBtn = document.getElementById("logoutBtn");
    if (logoutBtn) {
        logoutBtn.addEventListener("click", () => {
            try {
                localStorage.removeItem("rh_session");
            } catch (e) {
                console.error("Erreur lors de la suppression de la session :", e);
            }
            window.location.replace("login.html");
        });
    }

    // Réinitialiser les données
    const resetBtn = document.getElementById("resetBtn");
    if (resetBtn) {
        resetBtn.addEventListener("click", async () => {
            if (!confirm(I18n.translate("common.resetConfirm"))) {
                return;
            }

            const result = await storage.resetData();
            renderTable(); // affiche les données rechargées

            if (result.ok) {
                alert(I18n.translate("common.resetDone"));
            } else {
                alert(I18n.translate("common.resetError"));
            }
        });
    }

    // Ouvrir et fermer le menu (ordinateur et mobile)
    const menuToggle = document.getElementById("menuToggle");
    const sidebar = document.getElementById("sidebar");

    if (menuToggle && sidebar) {
        menuToggle.addEventListener("click", () => {
            if (window.innerWidth > 768) {
                document.body.classList.toggle("collapsed");
            } else {
                sidebar.classList.toggle("active");
            }
        });

        // Fermer le menu mobile quand on clique en dehors
        document.addEventListener("click", (event) => {
            if (!sidebar.contains(event.target) && !menuToggle.contains(event.target)) {
                sidebar.classList.remove("active");
            }
        });
    }

    // Remplir le tableau à partir de la configuration de l'entité
    function Tables() {
        const tableHead = document.getElementById("tableHead");
        const tableBody = document.getElementById("tableBody");
        if (!tableHead || !tableBody) return; // page sans tableau

        tableHead.innerHTML = "";
        tableBody.innerHTML = "";

        // Ligne d'en-tête
        const headRow = document.createElement("tr");
        CONFIG.columns.forEach((column) => {
            const th = document.createElement("th");
            th.textContent = I18n.translate(column.key);
            headRow.appendChild(th);
        });
        tableHead.appendChild(headRow);

        // Lignes de données
        storage.getAll(CONFIG.entity).forEach((item) => {
            const row = document.createElement("tr");
            CONFIG.columns.forEach((column) => {
                const td = document.createElement("td");
                const value = item[column.field];
                if (column.ref) {
                    const linked = storage.getById(column.ref, value);
                    td.textContent = linked ? linked.label : value;
                } else if (column.list) {
                    td.textContent = I18n.list(value, column.list);
                } else {
                    td.textContent = value;
                }
                row.appendChild(td);
            });
            tableBody.appendChild(row);
        });
    }

    await storage.initData();
    await I18n.ready;

    if (typeof CONFIG !== "undefined") {
        Tables();
        document.addEventListener("languageChanged", Tables);
    }
});