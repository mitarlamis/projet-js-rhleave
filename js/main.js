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
    // message de confirmation affiché dans la page 
    let messageTimer; //mémorise le minuteur pour pouvoir l'annuler

    function showMessage(key, isError = false) { // key = clé de traduction, isError = true pour un message rouge
        const message = document.getElementById("message"); 
        if (!message) return; 
        message.textContent = I18n.translate(key); // écrit le texte traduit
        message.classList.toggle("error", isError); // ajoute la classe error
        message.classList.add("visible"); // affiche le message
        clearTimeout(messageTimer); // annule l'ancien minuteur
        messageTimer = setTimeout(() => message.classList.remove("visible"), 3000); // affiche le message après 3 secondes
    } 


    // Renvoie une Promise : true si "Confirmer", false si "Annuler"
    function askConfirm(key) { // key = clé de traduction de la question
        const box = document.getElementById("confirmModal"); //box
        const yes = document.getElementById("confirmYes"); // bouton Confirmer
        const no = document.getElementById("confirmNo"); // bouton Annuler
        document.getElementById("confirmText").textContent = I18n.translate(key); // écrit la question
        box.classList.add("active"); // active et affiche le modal

        return new Promise((resolve) => { // attend le clic de l'utilisateur
            const answer = (result) => { // ferme le modal et donne la réponse
                box.classList.remove("active"); // desactive et ferme le modal
                resolve(result); // termine la Promise avec true ou false
            };
            yes.onclick = () => answer(true); // clic sur Confirmer
            no.onclick = () => answer(false); // clic sur Annuler
        }); 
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
            if (!(await askConfirm("common.resetConfirm"))) return;
            const result = await storage.resetData();
            Tables();
            showMessage(result.ok ? "common.resetDone" : "common.resetError", !result.ok);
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

    // Calcule et retourne le texte a affichér dans une cellule
    function getCellText(item, column) {
        const value = item[column.field];
        if (column.ref) {
            const linked = storage.getById(column.ref, value);
            return linked ? linked.label : value;
        } else if (column.list) {
            return I18n.list(value, column.list);
        } else {
            return value;
        }
    }

    // Construit les listes déroulantes de filtre dans #filtersBar
    function buildFilters() {
        const filtre = document.getElementById("filtersBar");
        if (!filtre || !CONFIG.filters) return;

        // Supprime les anciens selects avant de recréer 
        filtre.querySelectorAll("select").forEach((s) => s.remove());

        //Parcourt chaque filtre configuré en récupérant sa position
        CONFIG.filters.forEach((filter, index) => {
            const select = document.createElement("select");
            select.dataset.index = index;
            select.appendChild(new Option(
                I18n.translate(filter.key) + " : " + I18n.translate("common.allFilter"), ""
            ));

            if (filter.ref) {
                storage.getAll(filter.ref).forEach((linked) => {
                    select.appendChild(new Option(linked.label, linked.id));
                });
            } else {
                filter.options.forEach((code) => {
                    select.appendChild(new Option(I18n.list(code, filter.list), code));
                });
            }

            select.addEventListener("change", Tables);
            filtre.appendChild(select);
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

        // Ajouter la colonne Actions dans l'en-tête du tableau
        const thActions = document.createElement("th");
        thActions.textContent = I18n.translate("common.actions");
        headRow.appendChild(thActions);

        tableHead.appendChild(headRow);


        // Filtrer les données selon le texte tapé dans #searchInput
        const searchInput = document.getElementById("searchInput");
        const query = searchInput ? searchInput.value.trim().toLowerCase() : "";
        const activeFilters = [...document.querySelectorAll("#filtersBar select")].filter((s) => s.value !== "");
        
        const items = storage.getAll(CONFIG.entity).filter((item) => {
            //.filter() garde uniquement les lignes correspondant à la recherche, si la barre est vide, tout s'affiche
            const matchFilters = activeFilters.every((select) => {
                const filter = CONFIG.filters[select.dataset.index];
                if (filter.test) {
                    return filter.test(item, select.value);
                }
                return String(item[filter.field]) === select.value;
            });
            if (!matchFilters) return false;

            // Vérifie le texte de recherche (#searchInput)
            if (!query) return true;
            return CONFIG.columns.some((column) => {
                //.some(...)vérifie si au moins une colonne de la ligne contient le texte recherché
                const text = String(getCellText(item, column)).toLowerCase();
                return text.includes(query);
            });
        });

        // Lignes de données
        items.forEach((item) => {
            const row = document.createElement("tr");
            CONFIG.columns.forEach((column) => {
                const td = document.createElement("td");
                // [AJOUT A] Utilisation de getCellText
                td.textContent = getCellText(item, column);
                row.appendChild(td);
            });



            // créer la cellule contenant les 3 boutons (Voir, Modifier, Supprimer)
            const tdActions = document.createElement("td");
            tdActions.className = "actions-cell";

            // Bouton Voir
            const viewBtn = document.createElement("button");
            viewBtn.type = "button";
            viewBtn.className = "btn btn-sm btn-secondary";
            viewBtn.dataset.action = "view";
            viewBtn.dataset.id = item.id;
            viewBtn.textContent = I18n.translate("common.details");
            //logo oeil
            viewBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>`;
            tdActions.appendChild(viewBtn);

            // Bouton Modifier
            const editBtn = document.createElement("button");
            editBtn.type = "button";
            editBtn.className = "btn btn-sm btn-primary";
            editBtn.dataset.action = "edit";
            editBtn.dataset.id = item.id;
            editBtn.textContent = I18n.translate("common.edit");
            // logo crayon 
            editBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path></svg>`;
            tdActions.appendChild(editBtn);

            // Bouton Supprimer
            const deleteBtn = document.createElement("button");
            deleteBtn.type = "button";
            deleteBtn.className = "btn btn-sm btn-danger";
            deleteBtn.dataset.action = "delete";
            deleteBtn.dataset.id = item.id;
            deleteBtn.textContent = I18n.translate("common.delete");
            //logo poubelle 
            deleteBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>`;
            tdActions.appendChild(deleteBtn);

            // Ajouter la cellule des boutons à la fin de la ligne
            row.appendChild(tdActions);

            tableBody.appendChild(row);
        });
         
    }

    //bouton Voir : affiche l'élément sélectionné seul, sous forme de fiche
    function View(id) {
        const item = storage.getById(CONFIG.entity, Number(id));
        if (!item) return;

        const box = document.getElementById("detailModal");
        const title = document.getElementById("detailTitle");
        const body = document.getElementById("detailBody");
        if (!box || !title || !body) return; // page sans fiche détail

        // Titre : le libellé du département ou le nom complet de l'employé
        const fullName = [item.firstName, item.lastName].filter(Boolean).join(" ");
        title.textContent = item.label || fullName || I18n.translate("common.details");

        // Une information par ligne : le libellé, puis sa valeur en dessous
        body.innerHTML = "";
        CONFIG.columns.forEach((column) => {
            const row = document.createElement("div");
            row.className = "detail-row";

            const label = document.createElement("span");
            label.className = "detail-label";
            label.textContent = I18n.translate(column.key);

            const value = document.createElement("span");
            value.className = "detail-value";
            // getCellText traduit les listes et remplace les ref par leur libellé
            value.textContent = getCellText(item, column);

            row.appendChild(label);
            row.appendChild(value);
            body.appendChild(row);
        });

        body.scrollTop = 0; // la fiche s'ouvre toujours en haut
        box.classList.add("active");
        
    }
    // Fermer la fiche détail 
    const detailClose = document.getElementById("detailClose");
    if (detailClose) {
        detailClose.addEventListener("click", () => {
            document.getElementById("detailModal").classList.remove("active");
        });
    }


    // bouton Modifier  récupère l'élément à modifier
    function Edit(id) {
        const item = storage.getById(CONFIG.entity, Number(id));
        if (item) openForm(item);
    }

    // bouton Supprimer  demande confirmation, supprime et recharge le tableau
    async function Delete(id) {
        if (!(await askConfirm("common.deleteConfirm"))) return;
        if (!storage.remove(CONFIG.entity, Number(id))) return;
        Tables();
        showMessage("common.deleted");
    }

    // ecoute sur #tableBody  pour les 3 boutons
    const tableBody = document.getElementById("tableBody");
    if (tableBody) {
        tableBody.addEventListener("click", (event) => {
            const button = event.target.closest("button[data-action]");
            if (!button) return;

            const action = button.dataset.action;
            const id = button.dataset.id;

            if (action === "view") {
                View(id);
            } else if (action === "edit") {
                Edit(id);
            } else if (action === "delete") {
                Delete(id);
            }
        });
    }
    
    // Recherche avec debounce 
    const searchInput = document.getElementById("searchInput");
    let searchTimer;
    if (searchInput) {
        searchInput.addEventListener("input", () => {
            clearTimeout(searchTimer);
            searchTimer = setTimeout(Tables, 300);//attend 300ms apres saisie
        });
    }

    const modal = document.getElementById("formModal");
    const form = document.getElementById("entityForm");
    let editingId = null; // null = ajout, sinon modification

    // form pour ajouter et modifier 
    function openForm(item) {
        if (!modal || !form || !CONFIG.fields) return; // page sans formulaire

        // si item existe->modification sinon ajout
        editingId = item ? item.id : null;
        //prend lid si modification sinon null 
        document.getElementById("formTitle").textContent = I18n.translate(item ? "common.edit" : "common.add");

        const container = document.getElementById("formFields");
        container.innerHTML = "";
        //vide form

        
        CONFIG.fields.forEach((field) => {
            //pour chaque champ dans config fields
            const group = document.createElement("div");
            group.className = "form-group";

            const label = document.createElement("label");
            label.htmlFor = field.field;
            //Lier le <label> à l'id du champ (for="...")
            label.textContent = I18n.translate(field.key);

            let input;
            if (field.type === "select") {
                input = document.createElement("select");
                input.appendChild(new Option(I18n.translate("common.choose"), ""));

                if (field.ref) {
                    // verifie si liste pointe vers une autre entite
                    storage.getAll(field.ref).forEach((linked) => {
                        input.appendChild(new Option(linked.label, linked.id));
                    });
                } else {
                    // liste fixe definie
                    field.options.forEach((code) => {
                        input.appendChild(new Option(I18n.list(code, field.list), code));
                    });
                }
            } else {
                input = document.createElement("input");
                input.type = field.type;
            }
            input.id = field.field; //définit l'attribut id du champ.
            input.name = field.field;//définit l'attribut name du champ.

            if (item) input.value = item[field.field]; // pré-remplissage

            const error = document.createElement("small");
            error.className = "error-message";
            input.addEventListener("input", () => validateField(field, input, error));//à chaque modification de saisie

            group.appendChild(label);
            group.appendChild(input);
            group.appendChild(error);
            container.appendChild(group);
        });

        modal.classList.add("active");
    }
    function closeForm() {
        modal.classList.remove("active");
    }

    // vérifie un champ
    function validateField(field, input, error) {
        const value = input.value.trim();
        let message = "";

        if (!value) {
            message = I18n.translate("common.required");
        } else if (field.min && value.length < field.min) {
            message = I18n.translate("common.minLength").replace("{min}", field.min);
            
        }
        else if (field.pattern && !field.pattern.test(value)) {
            //verifie la validite des champs
            message = I18n.translate(field.patternKey);
        }

        error.textContent = message;
        input.classList.toggle("error", message !== "");
        return message === "";
    }

    if (modal && form) {
        //vérifie que la modale et le formulaire sont présents sur la page
        document.getElementById("addBtn").addEventListener("click", () => openForm());
        document.getElementById("cancelBtn").addEventListener("click", closeForm);

        form.addEventListener("submit", (event) => {
            event.preventDefault();
            let isValid = true;
            const data = {};

            CONFIG.fields.forEach((field) => {
                const input = form.elements[field.field];
                //récupère l'élément HTML du champ via son name
                if (!validateField(field, input, input.nextElementSibling)) isValid = false;
                const value = input.value.trim();
                data[field.field] = field.ref ? Number(value) : value;
            });
            if (!isValid) return;

            const isNew = editingId === null;
            const result = isNew? storage.add(CONFIG.entity, data) : storage.update(CONFIG.entity, editingId, data);

            if (!result) {
                showMessage("common.saveError", true);
                return;
            }
            closeForm();
            Tables();
            showMessage(isNew ? "common.added" : "common.updated");
            //verifie si sauvegarde echoue
        });
        }

    await storage.initData();
    await I18n.ready;

    if (typeof CONFIG !== "undefined") {
        buildFilters();
        Tables();
        document.addEventListener("languageChanged", () => {
            buildFilters();
            Tables();
        });
    }
});