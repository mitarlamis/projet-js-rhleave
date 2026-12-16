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
            if (document.getElementById("detailCard") && typeof CONFIG !== "undefined") renderDetail(); // sur la page de détails, recharge la fiche (retour à la liste si l'élément n'existe plus)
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

    // Pagination : page affichée et nombre de lignes par page
    let currentPage = 1; // page affichée (la première au départ)
    const PAGE_SIZE = 5; // nombre de lignes par page

    // Tri : colonne triée et sens du tri
    let sortField = null; // champ de la colonne triée (null = aucun tri)
    let sortDir = "asc"; // sens du tri : "asc" (croissant) ou "desc" (décroissant)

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

            select.addEventListener("change", () => { currentPage = 1; Tables(); }); // on revient à la page 1 quand un filtre change
            filtre.appendChild(select);
        });

    }
    // Retourne les éléments filtrés (recherche + listes déroulantes) et triés
    function getFilteredItems() {
        const searchInput = document.getElementById("searchInput");
        const query = searchInput ? searchInput.value.trim().toLowerCase() : ""; // texte de la recherche
        const activeFilters = [...document.querySelectorAll("#filtersBar select")].filter((s) => s.value !== ""); // listes où un choix est fait

        // On garde seulement les éléments qui respectent les filtres et la recherche
        const result = storage.getAll(CONFIG.entity).filter((item) => {
            const matchFilters = activeFilters.every((select) => {
                const filter = CONFIG.filters[select.dataset.index];
                if (filter.test) {
                    return filter.test(item, select.value);
                }
                return String(item[filter.field]) === select.value;
            });
            if (!matchFilters) return false;

            if (!query) return true;
            return CONFIG.columns.some((column) => {
                const text = String(getCellText(item, column)).toLowerCase();
                return text.includes(query);
            });
        });

        // Tri : seulement si l'utilisateur a cliqué sur un en-tête
        if (sortField) {
            const column = CONFIG.columns.find((c) => c.field === sortField); // colonne triée
            result.sort((a, b) => {
                const x = String(getCellText(a, column)); // texte affiché pour a (nom du département, libellé traduit...)
                const y = String(getCellText(b, column)); // texte affiché pour b
                // numeric: true range 2 avant 10 ; on inverse le résultat pour l'ordre décroissant
                return x.localeCompare(y, undefined, { numeric: true }) * (sortDir === "asc" ? 1 : -1);
            });
        }

        return result; // le CSV et le tableau utilisent le même ordre
    }


    // Exporte les lignes filtrées au format CSV
    function exportCSV() {
        const items = getFilteredItems();
        if (!items.length) {
            showMessage("common.noData", true);
            return;
        }

        // Échappe les guillemets et entoure chaque cellule de "..."
        const escapeCell = (val) => `"${String(val ?? "").replace(/"/g, '""')}"`;

        // Ligne d'en-tête traduite
        const headers = CONFIG.columns.map((col) => escapeCell(I18n.translate(col.key))).join(";");

        // Lignes de données (valeurs affichées via getCellText)
        const rows = items.map((item) =>
            CONFIG.columns.map((col) => escapeCell(getCellText(item, col))).join(";")
        );

        // Création du fichier virtuel UTF-8 avec BOM (\uFEFF pour Excel)
        const csvContent = "\uFEFF" + [headers, ...rows].join("\n");
        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);

        // Déclenchement du téléchargement
        const link = document.createElement("a");
        link.href = url;
        link.download = `${CONFIG.entity}.csv`;
        document.body.appendChild(link); // certains navigateurs exigent que le lien soit dans la page
        link.click();
        link.remove(); // retire le lien devenu inutile
        setTimeout(() => URL.revokeObjectURL(url), 1000); 
    }





    // Construit les boutons de pagination sous le tableau
    function renderPagination(totalPages) { // totalPages = nombre total de pages
        const pagination = document.getElementById("pagination"); // zone <div id="pagination"> du HTML
        if (!pagination) return; // page sans pagination : on ne fait rien
        pagination.innerHTML = ""; // vide les anciens boutons
        if (totalPages <= 1) return; // une seule page : pas de boutons

        // Crée un bouton : texte affiché, page visée, grisé ou non, page courante ou non
        const addButton = (text, goTo, disabled = false, isActive = false) => {
            const button = document.createElement("button"); // crée le bouton
            button.type = "button"; // évite l'envoi d'un formulaire
            button.textContent = text; // texte du bouton
            button.disabled = disabled; // grisé pour Précédent (page 1) et Suivant (dernière page)
            if (isActive) button.classList.add("active"); // met en couleur la page courante
            button.addEventListener("click", () => { 
                currentPage = goTo; // on change de page
                Tables(); // on redessine le tableau
            }); 
            pagination.appendChild(button); // ajoute le bouton dans la zone
        };

        addButton(I18n.translate("common.previous"), currentPage - 1, currentPage === 1); // bouton Précédent
        for (let page = 1; page <= totalPages; page++) { // un bouton par page
            addButton(page, page, false, page === currentPage); // numéro de page
        } 
        addButton(I18n.translate("common.next"), currentPage + 1, currentPage === totalPages); // bouton Suivant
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
            th.dataset.sort = column.field; // rend l'en-tête cliquable (curseur du CSS)

            // Flèche ▲ ou ▼ sur la colonne actuellement triée
            if (column.field === sortField) {
                th.classList.add(sortDir === "asc" ? "sort-asc" : "sort-desc");
            }

                // Au clic : 1er = asc, 2e = desc, 3e = annule le tri
            th.addEventListener("click", () => {
                if (sortField === column.field) {
                    if (sortDir === "asc") {
                        sortDir = "desc";
                    } else {
                        sortField = null; // 3e clic : annule le tri
                        sortDir = "asc";
                    }
                } else {
                    sortField = column.field;
                    sortDir = "asc";
                }
                currentPage = 1; // on revient à la première page
                Tables(); // on redessine le tableau
            });

            headRow.appendChild(th);
        });

        // Ajouter la colonne Actions dans l'en-tête du tableau
        const thActions = document.createElement("th");
        thActions.textContent = I18n.translate("common.actions");
        headRow.appendChild(thActions);

        tableHead.appendChild(headRow);

        const items = getFilteredItems(); 

        //  Pagination : on ne garde que les lignes de la page courante
        const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE)); //  nombre de pages (au moins 1)
        if (currentPage > totalPages) currentPage = totalPages; //si la dernière page se vide (suppression, filtre), on recule
        const start = (currentPage - 1) * PAGE_SIZE; // position de la première ligne de la page
        const pageItems = items.slice(start, start + PAGE_SIZE); //  les lignes de la page courante
        renderPagination(totalPages); //  dessine les boutons de pagination
        

        // Lignes de données
        pageItems.forEach((item) => { 
            const row = document.createElement("tr");
            CONFIG.columns.forEach((column) => {
                const td = document.createElement("td");
                // getCellText donne le texte affiché (libellés traduits, noms liés)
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

    // bouton Voir : ouvre la page dédiée detail.html avec l'entité et l'id dans l'URL
    function View(id) {
        window.location.href = `detail.html?entity=${CONFIG.entity}&id=${id}`; // redirige vers detail.html
    }

    // Charge dynamiquement le fichier JS de l'entité (ex: js/entities/employee.js) sur detail.html
    async function loadEntityConfig() {
        const entity = new URLSearchParams(window.location.search).get("entity"); // lit le paramètre ?entity=... de l'URL
        if (!entity || !Object.prototype.hasOwnProperty.call(storage.entities, entity)) { // "in" accepterait aussi des noms hérités comme "constructor" ; hasOwnProperty ne garde que les 5 entités
            window.location.replace("dashboard.html"); // entité inconnue ou absente : retour au tableau de bord
            return false; // false = pas de configuration chargée
        }

        return new Promise((resolve) => { // attend que le script soit complètement chargé avant de continuer
            const script = document.createElement("script"); // crée une balise <script>
            script.src = "js/entities/" + entity + ".js"; // définit le chemin du fichier de configuration
            script.onload = () => resolve(true); // CONFIG est disponible : true
            script.onerror = () => { // sans ce gestionnaire la Promise ne se terminerait jamais si le fichier n'existe pas
                window.location.replace("dashboard.html");
                resolve(false);
            };
            document.head.appendChild(script); // ajoute le script dans le <head> pour lancer le chargement
        });
    }

    // Affiche la fiche complète de l'élément dans #detailCard et branche les 4 boutons
    function renderDetail() {
        const id = Number(new URLSearchParams(window.location.search).get("id")); // récupère ?id=... en nombre
        const item = storage.getById(CONFIG.entity, id); // cherche l'élément correspondant dans le localStorage
        if (!item) { // si l'id n'existe pas (ou a été supprimé)
            window.location.replace(CONFIG.entity + ".html"); // renvoie vers la page liste de l'entité
            return; // stoppe l'affichage
        }

        const title = document.getElementById("detailTitle"); // titre en haut de la page
        const card = document.getElementById("detailCard"); // conteneur de la fiche
        if (!title || !card) return; // sécurité si l'élément est absent

        // Titre : le libellé du département ou « prénom nom » de l'employé
        const fullName = [item.firstName, item.lastName].filter(Boolean).join(" "); // assemble prénom et nom si présents
        title.textContent = item.label || fullName || I18n.translate("common.details"); // affiche le titre

        // Construction des lignes de la fiche (une ligne par colonne configurée)
        card.innerHTML = ""; // vide la carte (utile quand on change de langue)
        CONFIG.columns.forEach((column) => { // parcourt chaque colonne définie dans CONFIG
            const row = document.createElement("div"); // crée une ligne de détail
            row.className = "detail-row"; // applique la classe CSS

            const label = document.createElement("span"); // libellé du champ
            label.className = "detail-label"; // classe CSS du libellé
            label.textContent = I18n.translate(column.key); // texte traduit de la colonne

            const value = document.createElement("span"); // valeur du champ
            value.className = "detail-value"; // classe CSS de la valeur
            value.textContent = getCellText(item, column); // valeur traduite ou libellé lié (ref)

            row.appendChild(label); // ajoute le libellé dans la ligne
            row.appendChild(value); // ajoute la valeur dans la ligne
            card.appendChild(row); // ajoute la ligne dans la carte
        });

        // 1. Bouton Retour : renvoie vers la liste de l'entité (ex: employee.html)
        const backBtn = document.getElementById("backBtn"); // récupère le bouton Retour
        if (backBtn) { // vérifie qu'il existe
            backBtn.onclick = () => { // au clic sur Retour
                window.location.href = CONFIG.entity + ".html"; // redirige vers la liste
            };
        }

        // 2. Bouton Exporter PDF : capture #detailCard en PDF via html2pdf
        const pdfBtn = document.getElementById("pdfBtn"); // récupère le bouton Exporter PDF
        if (pdfBtn) { // vérifie qu'il existe
            pdfBtn.onclick = () => { // au clic sur Exporter PDF
                if (typeof html2pdf === "undefined") { // la bibliothèque vient d'internet : absente si on est hors ligne
                    showMessage("common.pdfError", true);
                    return;
                }
                html2pdf().from(card).save(CONFIG.entity + "-" + id + ".pdf"); // génère et télécharge le PDF
            };
        }

        // 3. Bouton Modifier : renvoie vers la liste avec ?edit=id pour ouvrir le formulaire
        const editBtn = document.getElementById("editBtn"); // récupère le bouton Modifier
        if (editBtn) { // vérifie qu'il existe
            editBtn.onclick = () => { // au clic sur Modifier
                window.location.href = `${CONFIG.entity}.html?edit=${id}`; // redirige avec le paramètre edit
            };
        }

        // 4. Bouton Supprimer : demande confirmation, supprime, affiche le message puis redirige
        const deleteBtn = document.getElementById("deleteBtn"); // récupère le bouton Supprimer
        if (deleteBtn) { // vérifie qu'il existe
            deleteBtn.onclick = async () => { // au clic sur Supprimer
                if (!(await askConfirm("common.deleteConfirm"))) return; // attend la confirmation utilisateur
                if (!storage.remove(CONFIG.entity, id)) return; // supprime l'élément du localStorage
                showMessage("common.deleted"); // affiche la notification de suppression
                setTimeout(() => { // attend 1 seconde pour laisser lire le message
                    window.location.href = CONFIG.entity + ".html"; // renvoie vers la liste
                }, 1000);
            };
        }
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
            searchTimer = setTimeout(() => { currentPage = 1; Tables(); }, 300);//attend 300ms apres saisie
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

        // Si l'URL contient ?edit=id (venant de detail.html), ouvre directement le formulaire
        const editId = new URLSearchParams(window.location.search).get("edit"); // lit le paramètre ?edit=...
        if (editId) { // si un id à modifier est présent
            Edit(editId); // ouvre la modale pré-remplie
            history.replaceState(null, "", window.location.pathname); // retire ?edit=... de l'URL : sans cela, F5 rouvrirait le formulaire
        }

        document.addEventListener("languageChanged", () => {
            buildFilters();
            Tables();
        });
    }

    // Bouton « Exporter CSV »
    const exportBtn = document.getElementById("exportBtn"); // bouton du HTML
    if (exportBtn) { // page sans bouton : on ne fait rien
        exportBtn.addEventListener("click", exportCSV); // au clic, on exporte
    } 

    // Page dédiée detail.html : charge la config de l'entité puis affiche la fiche
    if (document.getElementById("detailCard")) { // vérifie qu'on est sur detail.html
        if (await loadEntityConfig()) { // charge js/entities/<entity>.js ; false si l'entité est inconnue ou son fichier introuvable
            renderDetail(); // affiche la fiche et branche les 4 boutons
            document.addEventListener("languageChanged", renderDetail); // retraduit la fiche si la langue change
        }
    }
});