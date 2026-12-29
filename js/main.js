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

    // Garde de page selon le rôle (admin vs user)
    const currentPageName = window.location.pathname.split("/").pop() || "dashboard.html";
    const userAllowedPages = ["user_leave.html", "user_absence.html", "user_mission.html", "user_profile.html", "detail.html"];

    if (session.role === "user" && !userAllowedPages.includes(currentPageName)) {
        window.location.replace("user_leave.html");
        return;
    }

    if (session.role === "admin" && currentPageName.startsWith("user_")) {
        window.location.replace("dashboard.html"); // l'admin n'a pas d'espace personnel
        return;
    }

    // ================= DARK MODE =================

    // Récupérer le thème sauvegardé
    const savedTheme = localStorage.getItem("rh_theme");

    if (savedTheme === "dark") {
        document.body.classList.add("dark-mode");
    }

    // Chercher la partie utilisateur dans la navbar
    const navbarUser = document.querySelector(".navbar-user");

    if (navbarUser) {
        const themeToggle = document.createElement("button");

        themeToggle.type = "button";
        themeToggle.id = "themeToggle";
        themeToggle.className = "btn btn-secondary";

        function updateThemeButton() {
            const isDark = document.body.classList.contains("dark-mode");
            const translationKey = isDark ? "common.lightMode" : "common.darkMode";
            themeToggle.textContent = I18n.translate(translationKey);
        }

        // Attend le chargement des traductions pour éviter les clés brutes / alertes
        I18n.ready.then(updateThemeButton);

        themeToggle.addEventListener("click", () => {
            document.body.classList.toggle("dark-mode");
            const isDark = document.body.classList.contains("dark-mode");
            localStorage.setItem("rh_theme", isDark ? "dark" : "light");
            updateThemeButton();
            // Prévient les graphiques (dashboard) pour actualiser leurs couleurs
            document.dispatchEvent(new CustomEvent("themeChanged"));
        });

        // Actualiser le bouton quand la langue change
        document.addEventListener("languageChanged", () => {
            updateThemeButton();
        });

        navbarUser.prepend(themeToggle);
    }

    // ================= END DARK MODE =================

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


    // Afficher l'utilisateur, sa bulle et configurer le lien "Mon profil"
    const userName = document.getElementById("userName");
    const userAvatar = document.getElementById("userAvatar");
    const userRoleLabel = document.getElementById("userRoleLabel");
    const userProfileBtn = document.getElementById("userProfileBtn");

    if (userName) {
        userName.textContent = session.email;
    }
    if (userAvatar && session.email) {
        userAvatar.textContent = session.email.charAt(0).toUpperCase();
    }
    if (userRoleLabel) {
        // Libellé traduit ("Mon profil" / "Profile" / "ملفي الشخصي" et "Admin" / "Administrator" / "المسؤول")
        // au lieu d'un texte français codé en dur
        const updateUserRoleLabel = () => {
            userRoleLabel.textContent = I18n.translate(session.role === "admin" ? "nav.admin" : "nav.profile");
        };
        // Première application dès que les traductions sont chargées, puis à chaque changement de langue
        I18n.ready.then(updateUserRoleLabel);
        document.addEventListener("languageChanged", updateUserRoleLabel);
    }
    if (userProfileBtn) {
        if (session.role === "user" && session.idEmployee) {
            userProfileBtn.href = "user_profile.html";
        } else {
            userProfileBtn.removeAttribute("href");
            userProfileBtn.style.cursor = "default";
        }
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

    // Réinitialiser les données (réservé à l'admin)
    const resetBtn = document.getElementById("resetBtn");
    if (resetBtn && session.role === "user") {
        resetBtn.hidden = true;
    }
    if (resetBtn) {
        resetBtn.addEventListener("click", async () => {
            if (!(await askConfirm("common.resetConfirm"))) return;
            const result = await storage.resetData();
            Tables();
            if (document.getElementById("detailCard") && typeof CONFIG !== "undefined") renderDetail();
            if (document.getElementById("kpiGrid")) { renderKPI(); renderCharts(); } // rafraîchit le dashboard après réinitialisation
            showMessage(result.ok ? "common.resetDone" : "common.resetError", !result.ok);
        });
    }

    // Ouvrir et fermer le menu (ordinateur et mobile)
    const menuToggle = document.getElementById("menuToggle");
    const sidebar = document.getElementById("sidebar");
    const navbar = document.querySelector(".navbar");
    const navbarBrand = document.querySelector(".navbar-brand");

    // Vrai si la sidebar est actuellement ouverte
    function isSidebarOpen() {
        if (!sidebar) return false;
        return window.innerWidth > 768
            ? !document.body.classList.contains("collapsed")
            : sidebar.classList.contains("active");
    }

    // Quand la sidebar est ouverte : logo + bouton ☰ en haut de la sidebar.
    // Quand elle est fermée : ils restent dans la navbar comme avant.
    function syncSidebarBrand() {
        if (!sidebar || !navbar || !navbarBrand) return;

        const open = isSidebarOpen();
        const inSidebar = navbarBrand.classList.contains("in-sidebar");

        if (open && !inSidebar) {
            sidebar.insertBefore(navbarBrand, sidebar.firstChild);
            navbarBrand.classList.add("in-sidebar");
        } else if (!open && inSidebar) {
            navbar.insertBefore(navbarBrand, navbar.firstChild);
            navbarBrand.classList.remove("in-sidebar");
        }
    }

    if (menuToggle && sidebar) {
        menuToggle.addEventListener("click", () => {
            if (window.innerWidth > 768) {
                document.body.classList.toggle("collapsed");
            } else {
                sidebar.classList.toggle("active");
            }
            syncSidebarBrand();
        });

        // Fermer le menu mobile quand on clique en dehors
        document.addEventListener("click", (event) => {
            if (!sidebar.contains(event.target) && !menuToggle.contains(event.target)) {
                sidebar.classList.remove("active");
                syncSidebarBrand();
            }
        });

        // Garde le bon emplacement lors d'un changement de taille d'écran
        window.addEventListener("resize", syncSidebarBrand);
        syncSidebarBrand();
    }

    // Pagination : page affichée et nombre de lignes par page
    let currentPage = 1; // page affichée (la première au départ)
    let pageSize = 10; // nombre de lignes par page (10, 25 ou 50)

    // Tri : colonne triée et sens du tri
    let sortField = null; // champ de la colonne triée (null = aucun tri)
    let sortDir = "asc"; // sens du tri : "asc" (croissant) ou "desc" (décroissant)

    // Libellé lisible d'un élément lié (département : label, employé : prénom + nom)
    function getLinkedLabel(linked) {
        if (!linked) return "";
        if (linked.label) return linked.label;
        return [linked.firstName, linked.lastName].filter(Boolean).join(" ");
    }

    // Calcule et retourne le texte a affichér dans une cellule
    function getCellText(item, column) {
        if (column.value) return column.value(item); // colonne calculée (ex: employeeCount)
        const value = item[column.field];
        if (column.ref) {
            const linked = storage.getById(column.ref, value);
            return linked ? getLinkedLabel(linked) : value;
        } else if (column.list) {
            let code = value;
            // Absence / congé sans statut : on affiche "En attente"
            if (column.list === "leaveStatus" && !code) code = "pending";
            return I18n.list(code, column.list);
        } else {
            return value;
        }
    }

    // Colonnes affichées : l'utilisateur ne voit pas la colonne Employé (ce sont déjà ses données)
    function visibleColumns() {
        return CONFIG.columns.filter((c) => !(session.role === "user" && c.field === "idEmployee"));
    }

    // Statut d'un élément : les anciennes absences et demandes de congé sans statut sont "en attente"
    function getStatus(item) {
        if (!item) return "";
        if (item.status) return item.status;
        // Repli "pending" aussi pour les congés : un congé sans statut reste ainsi modifiable par l'employé
        return (CONFIG.entity === "absence" || CONFIG.entity === "leave") ? "pending" : "";
    }

    // Classe CSS du badge de statut : vert (approuvé), orange (en attente), rouge (refusé)
    function statusBadgeClass(status) {
        if (status === "approved") return "approuvee";
        if (status === "rejected") return "refusee";
        return "en_attente";
    }

    // Vrai si l'admin peut approuver / refuser cet élément (congé ou absence en attente)
    function canApprove(item) {
        if (!item || session.role !== "admin") return false;
        if (CONFIG.entity !== "leave" && CONFIG.entity !== "absence") return false;
        return getStatus(item) === "pending";
    }

    // Vrai si la session peut modifier ou supprimer cet élément
    // Admin : jamais pour les congés et absences (il peut seulement consulter et approuver / refuser)
    // Utilisateur : uniquement ses congés et absences encore en attente
    function canModify(item) {
        if (!item) return false;
        if (session.role === "admin") {
            if (CONFIG.entity === "leave" || CONFIG.entity === "absence") return false;
            return true;
        }
        // Une absence déjà approuvée ou refusée ne doit plus être modifiable par l'employé
        // (comme pour les congés) : getStatus() gère aussi les éléments sans statut, considérés "pending"
        return item.idEmployee === session.idEmployee &&
            (CONFIG.entity === "leave" || CONFIG.entity === "absence") &&
            getStatus(item) === "pending";
    }

    // Construit les listes déroulantes de filtre dans #filtersBar
    function buildFilters() {
        const filtre = document.getElementById("filtersBar");
        if (!filtre || !CONFIG.filters) return;

        // Supprime les anciens selects avant de recréer 
        filtre.querySelectorAll("select").forEach((s) => s.remove());

        //Parcourt chaque filtre configuré en récupérant sa position
        CONFIG.filters.forEach((filter, index) => {
            if (session.role === "user" && filter.field === "idEmployee") return; // cache le filtre Employé pour l'utilisateur

            const select = document.createElement("select");
            select.dataset.index = index;
            select.appendChild(new Option(
                I18n.translate(filter.key) + " : " + I18n.translate("common.allFilter"), ""
            ));

            if (filter.ref) {
                storage.getAll(filter.ref).forEach((linked) => {
                    select.appendChild(new Option(getLinkedLabel(linked), linked.id));
                });
            } else if (filter.distinct) {
                // Filtre dynamique : une option par valeur différente présente dans les données
                // (ex. destinations des missions), triées alphabétiquement
                // Pour un employé, on ne propose que les valeurs de ses propres éléments
                const sourceItems = session.role === "user"
                    ? storage.getAll(CONFIG.entity).filter((item) => item.idEmployee === session.idEmployee)
                    : storage.getAll(CONFIG.entity);
                const values = [...new Set(
                    sourceItems
                        .map((item) => String(item[filter.field] ?? "").trim())
                        .filter(Boolean)
                )].sort((a, b) => a.localeCompare(b));
                values.forEach((value) => {
                    let label = value;
                    if (filter.list) {
                        // Traduit la valeur si elle existe dans la liste (ex. missionDestination) ; sinon garde la valeur brute
                        const key = `lists.${filter.list}.${value}`;
                        const translated = I18n.translate(key);
                        if (translated !== key) label = translated;
                    }
                    select.appendChild(new Option(label, value));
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

        // Pour l'utilisateur ("user"), on garde uniquement ses propres éléments
        const baseItems = session.role === "user"
            ? storage.getAll(CONFIG.entity).filter((item) => item.idEmployee === session.idEmployee)
            : storage.getAll(CONFIG.entity);

        // On garde seulement les éléments qui respectent les filtres et la recherche
        const result = baseItems.filter((item) => {
            const matchFilters = activeFilters.every((select) => {
                const filter = CONFIG.filters[select.dataset.index];
                if (filter.test) {
                    return filter.test(item, select.value);
                }
                // Pour le filtre Statut, utiliser le statut réel (getStatus) afin d'inclure les anciennes absences/congés sans statut
                const filterValue = filter.field === "status" ? getStatus(item) : item[filter.field];
                return String(filterValue) === select.value;
            });
            if (!matchFilters) return false;

            if (!query) return true;
            return visibleColumns().some((column) => { // la recherche ignore la colonne cachée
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

        // Séparateur adapté à la locale : ";" en français, "," ailleurs.
        // (Excel utilise généralement le même séparateur que la virgule décimale.)
        const decimalSeparator = new Intl.NumberFormat().formatToParts(1.1)
            .find((part) => part.type === "decimal")?.value;
        const delimiter = decimalSeparator === "," ? ";" : ",";

        // N'entoure de guillemets que si la valeur en a vraiment besoin
        const escapeCell = (val) => {
            const text = String(val ?? "");
            const needsQuotes = text.includes(delimiter) || /["\r\n]/.test(text);
            return needsQuotes ? `"${text.replace(/"/g, '""')}"` : text;
        };

        // Ligne d'en-tête traduite
        const headers = visibleColumns().map((col) => escapeCell(I18n.translate(col.key))).join(delimiter); // sans colonne cachée

        // Lignes de données (valeurs affichées via getCellText)
        const rows = items.map((item) =>
            visibleColumns().map((col) => escapeCell(getCellText(item, col))).join(delimiter)
        );

        // Création du fichier virtuel UTF-8 avec BOM (\uFEFF pour Excel)
        // et fins de ligne CRLF conformes au format CSV.
        const csvContent = "\uFEFF" + [headers, ...rows].join("\r\n");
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

        // Liste déroulante : nombre de lignes par page (10, 25 ou 50)
        const sizeSelect = document.createElement("select");
        sizeSelect.className = "page-size";
        sizeSelect.title = I18n.translate("common.perPage");
        sizeSelect.setAttribute("aria-label", I18n.translate("common.perPage"));
        [10, 25, 50].forEach((size) => {
            sizeSelect.appendChild(new Option(size, size));
        });
        sizeSelect.value = String(pageSize);
        sizeSelect.addEventListener("change", () => {
            pageSize = Number(sizeSelect.value); // nouvelle taille de page
            currentPage = 1; // on revient à la première page
            Tables(); // on redessine le tableau
        });
        pagination.appendChild(sizeSelect);

        if (totalPages <= 1) return; // une seule page : pas de boutons

        // Crée un bouton : texte affiché, page visée, grisé ou non, page courante ou non
        const addButton = (text, goTo, disabled = false, isActive = false, label = "") => {
            const button = document.createElement("button"); // crée le bouton
            button.type = "button"; // évite l'envoi d'un formulaire
            button.textContent = text; // texte du bouton
            button.disabled = disabled; // grisé pour la page précédente (page 1) et la page suivante (dernière page)
            if (isActive) button.classList.add("active"); // met en couleur la page courante
            if (label) { // texte accessible / infobulle (Précédent, Suivant)
                button.setAttribute("aria-label", label);
                button.title = label;
            }
            button.addEventListener("click", () => { 
                currentPage = goTo; // on change de page
                Tables(); // on redessine le tableau
            }); 
            pagination.appendChild(button); // ajoute le bouton dans la zone
        };

        addButton("‹", currentPage - 1, currentPage === 1, false, I18n.translate("common.previous")); // flèche précédente
        for (let page = 1; page <= totalPages; page++) { // un bouton par page
            addButton(page, page, false, page === currentPage); // numéro de page
        } 
        addButton("›", currentPage + 1, currentPage === totalPages, false, I18n.translate("common.next")); // flèche suivante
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
        visibleColumns().forEach((column) => {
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

        // Pagination : on ne garde que les lignes de la page courante
        const totalPages = Math.max(1, Math.ceil(items.length / pageSize)); // nombre de pages (au moins 1)
        if (currentPage > totalPages) currentPage = totalPages; //si la dernière page se vide (suppression, filtre), on recule
        const start = (currentPage - 1) * pageSize; // position de la première ligne de la page
        const pageItems = items.slice(start, start + pageSize); // les lignes de la page courante
        renderPagination(totalPages); // dessine les boutons de pagination
        

        // Lignes de données
        pageItems.forEach((item) => { 
            const row = document.createElement("tr");
            visibleColumns().forEach((column) => {
                const td = document.createElement("td");
                // getCellText donne le texte affiché (libellés traduits, noms liés, colonnes calculées)
                if (column.list === "leaveStatus") {
                    // Statut coloré : vert = approuvé, orange = en attente, rouge = refusé
                    const badge = document.createElement("span");
                    badge.className = "badge " + statusBadgeClass(getStatus(item));
                    badge.textContent = getCellText(item, column);
                    td.appendChild(badge);
                } else {
                    td.textContent = getCellText(item, column);
                }
                row.appendChild(td);
            });

            // créer la cellule contenant les boutons (Voir, Approuver/Refuser, et Modifier/Supprimer si autorisé)
            const tdActions = document.createElement("td");
            tdActions.className = "actions-cell";

            // Bouton Voir
            const viewBtn = document.createElement("button");
            viewBtn.type = "button";
            viewBtn.className = "btn btn-sm btn-secondary";
            viewBtn.dataset.action = "view";
            viewBtn.dataset.id = item.id;
            viewBtn.setAttribute("aria-label", I18n.translate("common.details"));
            viewBtn.title = I18n.translate("common.details");
            viewBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>`;
            // Le bouton Voir est ajouté après Approuver / Refuser (pour les congés et absences)

            // Boutons Approuver / Refuser : admin uniquement, si le statut est "en attente"
            if (canApprove(item)) {
                // Bouton Approuver (coche verte)
                const approveBtn = document.createElement("button");
                approveBtn.type = "button";
                approveBtn.className = "btn btn-sm btn-success";
                approveBtn.dataset.action = "approve";
                approveBtn.dataset.id = item.id;
                approveBtn.setAttribute("aria-label", I18n.translate("leave.approve"));
                approveBtn.title = I18n.translate("leave.approve");
                approveBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
                tdActions.appendChild(approveBtn);

                // Bouton Refuser (croix rouge)
                const rejectBtn = document.createElement("button");
                rejectBtn.type = "button";
                rejectBtn.className = "btn btn-sm btn-danger";
                rejectBtn.dataset.action = "reject";
                rejectBtn.dataset.id = item.id;
                rejectBtn.setAttribute("aria-label", I18n.translate("leave.reject"));
                rejectBtn.title = I18n.translate("leave.reject");
                rejectBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`;
                tdActions.appendChild(rejectBtn);
            }

            // Bouton Voir : placé après Approuver / Refuser (et avant Modifier / Supprimer)
            tdActions.appendChild(viewBtn);

            // Modifier / Supprimer selon les règles de canModify
            if (canModify(item)) {
                // Bouton Modifier
                const editBtn = document.createElement("button");
                editBtn.type = "button";
                editBtn.className = "btn btn-sm btn-primary";
                editBtn.dataset.action = "edit";
                editBtn.dataset.id = item.id;
                editBtn.setAttribute("aria-label", I18n.translate("common.edit"));
                editBtn.title = I18n.translate("common.edit");
                editBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path></svg>`;
                tdActions.appendChild(editBtn);

                // Bouton Supprimer
                const deleteBtn = document.createElement("button");
                deleteBtn.type = "button";
                deleteBtn.className = "btn btn-sm btn-danger";
                deleteBtn.dataset.action = "delete";
                deleteBtn.dataset.id = item.id;
                deleteBtn.setAttribute("aria-label", I18n.translate("common.delete"));
                deleteBtn.title = I18n.translate("common.delete");
                deleteBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>`;
                tdActions.appendChild(deleteBtn);
            }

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
            script.onload = () => { // le script est chargé : vérifier que la configuration CONFIG existe vraiment
                let loaded = false;
                try {
                    loaded = typeof CONFIG !== "undefined";
                } catch (e) {
                    loaded = false;
                }
                if (!loaded) { // script chargé mais sans CONFIG valide : retour au tableau de bord
                    window.location.replace("dashboard.html");
                    resolve(false);
                    return;
                }
                resolve(true); // CONFIG est disponible : true
            };
            script.onerror = () => { // sans ce gestionnaire la Promise ne se terminerait jamais si le fichier n'existe pas
                window.location.replace("dashboard.html");
                resolve(false);
            };
            document.head.appendChild(script); // ajoute le script dans le <head> pour lancer le chargement
        });
    }

    // --- Export PDF : ressources chargées une seule fois puis mises en cache ---
    let pdfCssPromise = null;
    let pdfLogoPromise = null;

    function getPdfCss() {
        if (!pdfCssPromise) {
            pdfCssPromise = fetch("css/style.css")
                .then((response) => response.text())
                .catch((error) => { pdfCssPromise = null; throw error; });
        }
        return pdfCssPromise;
    }

    function getPdfLogoDataUrl() {
        if (!pdfLogoPromise) {
            pdfLogoPromise = fetch("assets/logo_groupe.png")
                .then((response) => response.blob())
                .then((blob) => new Promise((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onload = () => resolve(reader.result);
                    reader.onerror = () => reject(reader.error);
                    reader.readAsDataURL(blob);
                }))
                .catch((error) => { pdfLogoPromise = null; throw error; });
        }
        return pdfLogoPromise;
    }

    // Rasterise la fiche via SVG <foreignObject> : le navigateur applique lui-même
    // les styles, les polices et le sens d'écriture (arabe RTL correctement façonné).
    async function renderPdfSheetToCanvas(sheet) {
        const [css, logoDataUrl] = await Promise.all([getPdfCss(), getPdfLogoDataUrl()]);
        if (document.fonts && document.fonts.ready) {
            try { await document.fonts.ready; } catch (e) { /* polices système */ }
        }

        const width = Math.ceil(sheet.offsetWidth);
        const height = Math.ceil(sheet.offsetHeight);

        const svgNS = "http://www.w3.org/2000/svg";
        const xhtmlNS = "http://www.w3.org/1999/xhtml";

        const svg = document.createElementNS(svgNS, "svg");
        svg.setAttribute("xmlns", svgNS);
        svg.setAttribute("width", String(width));
        svg.setAttribute("height", String(height));
        svg.setAttribute("viewBox", `0 0 ${width} ${height}`);

        const foreignObject = document.createElementNS(svgNS, "foreignObject");
        foreignObject.setAttribute("width", "100%");
        foreignObject.setAttribute("height", "100%");

        const root = document.createElementNS(xhtmlNS, "div");
        root.setAttribute("dir", sheet.dir || "ltr");
        root.setAttribute("style", `width:${width}px;background:#ffffff;font-family:"Segoe UI",Arial,sans-serif;`);

        const style = document.createElementNS(xhtmlNS, "style");
        style.textContent = css;
        root.appendChild(style);

        const clone = sheet.cloneNode(true);
        clone.querySelectorAll("img").forEach((img) => { img.src = logoDataUrl; });
        root.appendChild(clone);

        foreignObject.appendChild(root);
        svg.appendChild(foreignObject);

        const serialized = new XMLSerializer().serializeToString(svg);
        const url = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(serialized);

        const image = new Image();
        await new Promise((resolve, reject) => {
            image.onload = resolve;
            image.onerror = () => reject(new Error("Rasterisation du document impossible"));
            image.src = url;
        });

        const scale = 2;
        const canvas = document.createElement("canvas");
        canvas.width = width * scale;
        canvas.height = height * scale;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        return canvas;
    }

    // Place le canvas dans un PDF A4 (marges 12/14 mm), sur plusieurs pages si besoin
    function saveCanvasAsPdf(canvas, filename) {
        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });

        const marginTop = 12, marginLeft = 12, marginRight = 12, marginBottom = 14;
        const innerWidth = 210 - marginLeft - marginRight; // 186 mm
        const innerHeight = 297 - marginTop - marginBottom; // 271 mm
        const pxPerMm = canvas.width / innerWidth;
        const maxSlicePx = Math.floor(innerHeight * pxPerMm);

        let sourceY = 0;
        let pageIndex = 0;
        while (sourceY < canvas.height) {
            const slicePx = Math.min(maxSlicePx, canvas.height - sourceY);
            const slice = document.createElement("canvas");
            slice.width = canvas.width;
            slice.height = slicePx;
            const sliceCtx = slice.getContext("2d");
            sliceCtx.fillStyle = "#ffffff";
            sliceCtx.fillRect(0, 0, slice.width, slice.height);
            sliceCtx.drawImage(canvas, 0, sourceY, canvas.width, slicePx, 0, 0, canvas.width, slicePx);

            if (pageIndex > 0) pdf.addPage();
            pdf.addImage(
                slice.toDataURL("image/jpeg", 0.98),
                "JPEG",
                marginLeft,
                marginTop,
                innerWidth,
                slicePx / pxPerMm
            );

            sourceY += slicePx;
            pageIndex += 1;
        }

        pdf.save(filename);
    }

    // Construit le document imprimable utilisé pour l'export PDF.
    // Couleurs fixes (thème clair) pour un rendu identique en mode sombre.
    function buildPdfSheet(item, docTitle) {
        const sheet = document.createElement("div");
        sheet.className = "pdf-sheet";
        sheet.dir = document.documentElement.dir || "ltr";

        // En-tête : logo + type d'élément
        const header = document.createElement("div");
        header.className = "pdf-header";

        const logo = document.createElement("img");
        logo.src = "assets/logo_groupe.png";
        logo.alt = I18n.translate("app.name");
        logo.className = "pdf-logo";
        header.appendChild(logo);

        const docType = document.createElement("span");
        docType.className = "pdf-doc-type";
        docType.textContent = I18n.translate("nav." + CONFIG.entity);
        header.appendChild(docType);
        sheet.appendChild(header);

        // Titre de la fiche : nom de l'employé / libellé du département.
        // Pour les congés, missions et absences, on reprend le nom de l'employé
        // (la page affiche seulement « Voir détails » comme titre générique).
        const genericTitle = I18n.translate("common.details");
        const firstColumn = CONFIG.columns[0];
        const heading = document.createElement("h1");
        heading.className = "pdf-title";
        heading.textContent = (!docTitle || docTitle === genericTitle) && firstColumn
            ? getCellText(item, firstColumn)
            : docTitle;
        sheet.appendChild(heading);

        // Lignes : libellé à gauche, valeur à droite
        const rows = document.createElement("div");
        rows.className = "pdf-rows";
        CONFIG.columns.forEach((column) => {
            const row = document.createElement("div");
            row.className = "pdf-row";

            const label = document.createElement("span");
            label.className = "pdf-label";
            label.textContent = I18n.translate(column.key);

            const value = document.createElement("span");
            value.className = "pdf-value";
            if (column.list === "leaveStatus") {
                const badge = document.createElement("span");
                badge.className = "badge " + statusBadgeClass(getStatus(item));
                badge.textContent = getCellText(item, column);
                value.appendChild(badge);
            } else {
                value.textContent = getCellText(item, column);
            }

            row.appendChild(label);
            row.appendChild(value);
            rows.appendChild(row);
        });
        sheet.appendChild(rows);

        // Pied de page : date de génération
        const footer = document.createElement("div");
        footer.className = "pdf-footer";
        const date = new Intl.DateTimeFormat(I18n.getLang(), { dateStyle: "long" }).format(new Date());
        footer.textContent = I18n.translate("common.generatedOn").replace("{date}", date);
        sheet.appendChild(footer);

        return sheet;
    }

    // Affiche la fiche complète de l'élément dans #detailCard et branche les 4 boutons
    function renderDetail() {
        const id = Number(new URLSearchParams(window.location.search).get("id")); // récupère ?id=... en nombre
        const item = storage.getById(CONFIG.entity, id); // cherche l'élément correspondant dans le localStorage
        if (!item) { // si l'id n'existe pas (ou a été supprimé)
            window.location.replace(session.role === "user" ? "user_leave.html" : CONFIG.entity + ".html"); // renvoie vers la page liste
            return; // stoppe l'affichage
        }

        // Vérifie que l'utilisateur ne consulte que ses propres données
        if (session.role === "user") {
            const isOwner = CONFIG.entity === "employee"
                ? item.id === session.idEmployee
                : item.idEmployee === session.idEmployee;
            if (!isOwner) {
                window.location.replace("user_leave.html");
                return;
            }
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
            if (column.list === "leaveStatus") {
                // Même badge coloré que dans le tableau
                const badge = document.createElement("span");
                badge.className = "badge " + statusBadgeClass(getStatus(item));
                badge.textContent = getCellText(item, column);
                value.appendChild(badge);
            } else {
                value.textContent = getCellText(item, column); // valeur traduite, liée (ref) ou calculée
            }

            row.appendChild(label); // ajoute le libellé dans la ligne
            row.appendChild(value); // ajoute la valeur dans la ligne
            card.appendChild(row); // ajoute la ligne dans la carte
        });

        // 1. Bouton Retour : renvoie vers la liste de l'entité (ex: employee.html)
        const backBtn = document.getElementById("backBtn"); // récupère le bouton Retour
        if (backBtn) { // vérifie qu'il existe
            backBtn.onclick = () => { // au clic sur Retour
                window.location.href = session.role === "user"
                    ? (CONFIG.entity === "employee" ? "user_leave.html" : `user_${CONFIG.entity}.html`)
                    : CONFIG.entity + ".html"; // redirige vers la liste
            };
        }

        // 2. Bouton Exporter PDF : génère un document A4 propre (thème clair) avec jsPDF
        const pdfBtn = document.getElementById("pdfBtn"); // récupère le bouton Exporter PDF
        if (pdfBtn) { // vérifie qu'il existe
            pdfBtn.onclick = async () => { // au clic sur Exporter PDF
                if (!window.jspdf || typeof window.jspdf.jsPDF !== "function") { // la bibliothèque vient d'internet : absente si on est hors ligne
                    showMessage("common.pdfError", true);
                    return;
                }
                if (pdfBtn.disabled) return; // évite les double-clics
                pdfBtn.disabled = true;

                const sheet = buildPdfSheet(item, title.textContent); // document dédié, indépendant du thème sombre
                // Hôte invisible : n'affecte ni la mise en page ni la barre de défilement de la page
                const host = document.createElement("div");
                host.className = "pdf-sheet-host";
                host.appendChild(sheet);
                document.body.appendChild(host);

                try {
                    // 1. Rendu fidèle de la fiche (polices, couleurs, arabe RTL) dans un canvas
                    const canvas = await renderPdfSheetToCanvas(sheet);

                    // 2. Mise en page A4 et téléchargement du PDF
                    saveCanvasAsPdf(canvas, CONFIG.entity + "-" + id + ".pdf");
                } catch (error) {
                    console.error("Erreur lors de l'export PDF :", error);
                    showMessage("common.pdfError", true);
                } finally {
                    host.remove();
                    pdfBtn.disabled = false;
                }
            };
        }

        // 2 bis. Boutons Approuver / Refuser : admin + statut "en attente" uniquement
        const approveBtn = document.getElementById("approveBtn");
        const rejectBtn = document.getElementById("rejectBtn");
        const approvable = canApprove(item); // vrai seulement pour un congé / une absence "pending" vu par l'admin
        if (approveBtn) {
            approveBtn.hidden = !approvable; // caché si l'élément n'est pas en attente
            approveBtn.onclick = () => changeStatus(id, "approved");
        }
        if (rejectBtn) {
            rejectBtn.hidden = !approvable;
            rejectBtn.onclick = () => changeStatus(id, "rejected");
        }

        // 3. Bouton Modifier : renvoie vers la liste avec ?edit=id pour ouvrir le formulaire
        const modifiable = canModify(item);
        const editBtn = document.getElementById("editBtn"); // récupère le bouton Modifier
        if (editBtn) { // vérifie qu'il existe
            if (session.role === "user" || !modifiable) {
                editBtn.hidden = true;
            } else {
                editBtn.onclick = () => { // au clic sur Modifier
                    window.location.href = `${CONFIG.entity}.html?edit=${id}`; // redirige avec le paramètre edit
                };
            }
        }

        // 4. Bouton Supprimer : demande confirmation, supprime, affiche le message puis redirige
        const deleteBtn = document.getElementById("deleteBtn"); // récupère le bouton Supprimer
        if (deleteBtn) { // vérifie qu'il existe
            if (session.role === "user" || !modifiable) {
                deleteBtn.hidden = true;
            } else {
                deleteBtn.onclick = async () => { // au clic sur Supprimer
                    if (!canModify(item)) return; // refuse si l'élément n'est plus modifiable
                    // Refuse la suppression d'un département ou d'un employé encore lié à d'autres données
                    const blockedKey = deleteBlockedKey(item);
                    if (blockedKey) {
                        showMessage(blockedKey, true);
                        return;
                    }
                    if (!(await askConfirm("common.deleteConfirm"))) return; // attend la confirmation utilisateur
                    if (!storage.remove(CONFIG.entity, id)) { // supprime l'élément du localStorage
                        showMessage("common.saveError", true); // message d'erreur si la suppression échoue
                        return;
                    }
                    showMessage("common.deleted"); // affiche la notification de suppression
                    setTimeout(() => { // attend 1 seconde pour laisser lire le message
                        window.location.href = CONFIG.entity + ".html"; // renvoie vers la liste
                    }, 1000);
                };
            }
        }

        // Adapte la sidebar sur detail.html quand un employé consulte sa fiche
        if (session.role === "user") {
            const navList = document.querySelector("#sidebar nav ul");
            if (navList) {
                navList.innerHTML = `
                    <li><a href="user_leave.html">${I18n.translate("nav.leave")}</a></li>
                    <li><a href="user_absence.html">${I18n.translate("nav.absence")}</a></li>
                    <li><a href="user_mission.html">${I18n.translate("nav.mission")}</a></li>
                `;
            }
        }
    }

    // bouton Modifier : récupère l'élément à modifier
    function Edit(id) {
        const item = storage.getById(CONFIG.entity, Number(id));
        if (item && canModify(item)) openForm(item); // refuse si l'utilisateur n'en a pas le droit
    }

    // Vérifie les dépendances avant suppression :
    // un département qui contient des employés et un employé qui a des congés/missions/absences ne peuvent pas être supprimés
    function deleteBlockedKey(item) {
        if (!item) return "";
        if (CONFIG.entity === "department" &&
            storage.getAll("employee").some((employee) => employee.idDepartment === item.id)) {
            return "common.deleteBlockedDepartment";
        }
        if (CONFIG.entity === "employee" &&
            ["leave", "mission", "absence"].some((entity) =>
                storage.getAll(entity).some((record) => record.idEmployee === item.id))) {
            return "common.deleteBlockedEmployee";
        }
        return "";
    }

    // bouton Supprimer : demande confirmation, supprime et recharge le tableau
    async function Delete(id) {
        const item = storage.getById(CONFIG.entity, Number(id));
        if (!canModify(item)) return; // refuse si l'utilisateur n'en a pas le droit
        const blockedKey = deleteBlockedKey(item); // contrôle les données liées avant de demander confirmation
        if (blockedKey) {
            showMessage(blockedKey, true);
            return;
        }
        if (!(await askConfirm("common.deleteConfirm"))) return;
        if (!storage.remove(CONFIG.entity, Number(id))) { // la suppression a échoué : afficher l'erreur
            showMessage("common.saveError", true);
            return;
        }
        Tables();
        showMessage("common.deleted");
    }

    // Bouton Approuver / Refuser : change le statut puis rafraîchit la page
    function changeStatus(id, newStatus) {
        const item = storage.getById(CONFIG.entity, Number(id));
        if (!canApprove(item)) return; // sécurité : admin + statut "pending" uniquement

        if (!storage.update(CONFIG.entity, Number(id), { status: newStatus })) {
            showMessage("common.saveError", true);
            return;
        }

        // Sur detail.html on redessine la fiche, sinon on redessine le tableau
        if (document.getElementById("detailCard")) renderDetail();
        else Tables();

        showMessage(newStatus === "approved" ? "leave.approved" : "leave.rejected");
    }

    // ecoute sur #tableBody pour les boutons d'action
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
            } else if (action === "approve") {
                changeStatus(id, "approved");
            } else if (action === "reject") {
                changeStatus(id, "rejected");
            }
        });
    }
    
    // Recherche avec debounce 
    const searchInput = document.getElementById("searchInput");
    let searchTimer;
    if (searchInput) {
        searchInput.addEventListener("input", () => {
            clearTimeout(searchTimer);
            searchTimer = setTimeout(() => { currentPage = 1; Tables(); }, 300); // attend 300ms apres saisie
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
        document.getElementById("formTitle").textContent = I18n.translate(item ? "common.edit" : "common.add");

        const container = document.getElementById("formFields");
        container.innerHTML = "";
        
        CONFIG.fields.forEach((field) => {
            // Pour l'utilisateur, cache idEmployee et status dans le formulaire
            if (session.role === "user" && (field.field === "idEmployee" || field.field === "status")) {
                return;
            }

            const group = document.createElement("div");
            group.className = "form-group";

            const label = document.createElement("label");
            label.htmlFor = field.field;
            label.textContent = I18n.translate(field.key);

            let input;
            if (field.type === "select") {
                input = document.createElement("select");
                input.appendChild(new Option(I18n.translate("common.choose"), ""));

                if (field.ref) {
                    storage.getAll(field.ref).forEach((linked) => {
                        input.appendChild(new Option(getLinkedLabel(linked), linked.id));
                    });
                } else {
                    field.options.forEach((code) => {
                        input.appendChild(new Option(I18n.list(code, field.list), code));
                    });
                }
            } else {
                input = document.createElement("input");
                input.type = field.type;
            }
            input.id = field.field;
            input.name = field.field;

            if (item) input.value = item[field.field]; // pré-remplissage

            const error = document.createElement("small");
            error.className = "error-message";
            input.addEventListener("input", () => validateField(field, input, error));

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
        } else if (field.pattern && !field.pattern.test(value)) {
            message = I18n.translate(field.patternKey);
        } else if (field.unique && isDuplicateValue(field, value, editingId)) {
            // Valeur déjà utilisée par un autre élément (téléphone, email, CNIE, libellé...)
            message = I18n.translate("common.duplicate");
        }

        error.textContent = message;
        input.classList.toggle("error", message !== "");
        return message === "";
    }

    // Vrai si la valeur d'un champ "unique" existe déjà dans l'entité,
    // en ignorant l'élément en cours de modification (excludeId)
    function isDuplicateValue(field, value, excludeId) {
        if (!field.unique || !value) return false;
        const normalized = value.toLowerCase(); // comparaison insensible à la casse
        return storage.getAll(CONFIG.entity).some((item) =>
            item.id !== excludeId && String(item[field.field] ?? "").trim().toLowerCase() === normalized
        );
    }

    // Contrôle la cohérence des dates et le chevauchement des périodes (congé, mission, absence)
    // pour un même employé, en ignorant les enregistrements refusés et l'élément en cours de modification
    function validatePeriod(data, excludeId) {
        const start = data.startDate;
        const end = data.endDate;
        // La date de fin ne peut pas précéder la date de début
        if (start && end && end < start) return { field: "endDate", key: "common.invalidDates" };
        // Contrôle de chevauchement uniquement pour les entités datées et les demandes non refusées
        if (data.status === "rejected" || !start || !end || !["leave", "mission", "absence"].includes(CONFIG.entity)) return null;
        const periodEntities = ["leave", "mission", "absence"]; // les trois types de périodes qui ne doivent pas se chevaucher
        const overlap = periodEntities.some((entity) =>
            storage.getAll(entity).some((item) => {
                if (entity === CONFIG.entity && item.id === excludeId) return false; // ignorer l'élément modifié
                if (item.status === "rejected") return false; // une période refusée ne bloque pas une nouvelle demande
                if (Number(item.idEmployee) !== Number(data.idEmployee)) return false; // contrôle par employé
                return item.startDate && item.endDate && start <= item.endDate && item.startDate <= end; // intervalles inclusifs
            })
        );
        return overlap ? { field: "endDate", key: "common.overlap" } : null;
    }

    if (modal && form) {
        document.getElementById("addBtn")?.addEventListener("click", () => openForm());
        document.getElementById("cancelBtn").addEventListener("click", closeForm);

        form.addEventListener("submit", (event) => {
            event.preventDefault();
            let isValid = true;
            const data = {};

            CONFIG.fields.forEach((field) => {
                if (session.role === "user" && (field.field === "idEmployee" || field.field === "status")) {
                    return;
                }
                const input = form.elements[field.field];
                if (!validateField(field, input, input.nextElementSibling)) isValid = false;
                const value = input.value.trim();
                data[field.field] = field.ref ? Number(value) : value;
            });

            if (session.role === "user") {
                data.idEmployee = session.idEmployee;
                // Une demande créée par un employé est toujours "en attente"
                if (CONFIG.entity === "leave" || CONFIG.entity === "absence") {
                    data.status = "pending";
                }
            }

            // Contrôle des dates et des chevauchements après avoir complété l'employé et le statut
            // (nécessaire pour les demandes créées par un utilisateur)
            if (isValid) {
                const periodError = validatePeriod(data, editingId);
                if (periodError) {
                    const input = form.elements[periodError.field];
                    if (input) {
                        const error = input.nextElementSibling;
                        error.textContent = I18n.translate(periodError.key);
                        input.classList.add("error");
                        input.focus(); // place le curseur sur le champ en erreur (date de fin)
                    }
                    isValid = false;
                }
            }
            if (!isValid) return;

            const isNew = editingId === null;
            const result = isNew ? storage.add(CONFIG.entity, data) : storage.update(CONFIG.entity, editingId, data);

            if (!result) {
                showMessage("common.saveError", true);
                return;
            }
            closeForm();
            Tables();
            showMessage(isNew ? "common.added" : "common.updated");
        });
    }

    await storage.initData();
    await I18n.ready;

    if (typeof CONFIG !== "undefined") {
        // Cache le bouton Ajouter sur Missions pour l'utilisateur
        const addBtn = document.getElementById("addBtn");
        if (addBtn && session.role === "user" && CONFIG.entity === "mission") {
            addBtn.hidden = true;
        }

        buildFilters();
        Tables();

        // Si l'URL contient ?edit=id (venant de detail.html), ouvre directement le formulaire
        const editId = new URLSearchParams(window.location.search).get("edit");
        if (editId) {
            Edit(editId);
            history.replaceState(null, "", window.location.pathname);
        }

        document.addEventListener("languageChanged", () => {
            buildFilters();
            Tables();
        });
    }

    // Bouton « Exporter CSV »
    const exportBtn = document.getElementById("exportBtn");
    if (exportBtn) {
        exportBtn.addEventListener("click", exportCSV);
    } 

    // Page dédiée detail.html : charge la config de l'entité puis affiche la fiche
    if (document.getElementById("detailCard")) {
        if (await loadEntityConfig()) {
            renderDetail();
            document.addEventListener("languageChanged", renderDetail);
        }
    }

    // ============================================================
    // TABLEAU DE BORD (dashboard.html)
    // ============================================================
    if (document.getElementById("kpiGrid")) { // ne s'exécute que sur dashboard.html (CONFIG n'existe pas ici)
        // Palette mauve + bordeaux, harmonisée avec le thème violet du site
        const PALETTE = ["#4A2545", "#9B2C4A", "#8E5F9E", "#C9748F", "#D9C2D6", "#6B5B7B", "#B98AA8", "#7A4A68"];

        if (typeof Chart !== "undefined") {
            Chart.defaults.font.family = '"Segoe UI", system-ui, sans-serif';
            Chart.defaults.font.size = 12;
            Chart.defaults.plugins.tooltip.padding = 10;
            Chart.defaults.plugins.tooltip.cornerRadius = 8;
            Chart.defaults.plugins.legend.labels.usePointStyle = true;
            Chart.defaults.plugins.legend.labels.boxWidth = 8;
        }

        // Couleurs des graphiques adaptées au thème clair / sombre
        function applyChartTheme() {
            if (typeof Chart === "undefined") return;
            const isDark = document.body.classList.contains("dark-mode");
            Chart.defaults.color = isDark ? "#ede9fe" : "#6B5B7B";
            Chart.defaults.borderColor = isDark ? "rgba(196, 181, 253, 0.22)" : "#ECE7EE";
            Chart.defaults.plugins.tooltip.backgroundColor = isDark ? "#3b2064" : "#4A2545";
            Chart.defaults.plugins.tooltip.titleColor = "#ffffff";
            Chart.defaults.plugins.tooltip.bodyColor = "#ede9fe";
        }
        applyChartTheme();

        // Instances des 5 graphiques (pour faire .destroy() avant de recréer)
        let chartDept = null;
        let chartGender = null;
        let chartPosition = null;
        let chartLeave = null;
        let chartAbsence = null;

        // Lit les 5 entités depuis storage.js
        function getData() {
            return {
                departments: storage.getAll("department"),
                employees: storage.getAll("employee"),
                leaves: storage.getAll("leave"),
                missions: storage.getAll("mission"),
                absences: storage.getAll("absence")
            };
        }

        // Filtre une liste selon la période choisie ("all", "day", "week", "month", "year")
        function filterByPeriod(items, period, dateField = "startDate") {
            if (!period || period === "all") return items;

            const now = new Date();
            const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

            return items.filter((item) => {
                const rawDate = item[dateField];
                if (!rawDate) return true;

                // Les dates "AAAA-MM-JJ" sont créées en heure locale pour éviter un décalage d'un jour
                const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(rawDate));
                const d = match
                    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
                    : new Date(rawDate);
                if (Number.isNaN(d.getTime())) return true;
                const itemDay = new Date(d.getFullYear(), d.getMonth(), d.getDate());

                if (period === "day") {
                    return itemDay.getTime() === today.getTime();
                }
                if (period === "week") {
                    const diffDays = (today - itemDay) / (1000 * 60 * 60 * 24);
                    return diffDays >= 0 && diffDays < 7;
                }
                if (period === "month") {
                    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
                }
                if (period === "year") {
                    return d.getFullYear() === now.getFullYear();
                }
                return true;
            });
        }

        // Regroupe et compte les éléments par clé : renvoie { clé: nombre }
        function countBy(items, fn) {
            return items.reduce((acc, item) => {
                const key = fn(item);
                acc[key] = (acc[key] || 0) + 1;
                return acc;
            }, {});
        }

        // Remplit la liste déroulante #categoryFilter avec les départements
        function buildDashboardFilters() {
            const categorySelect = document.getElementById("categoryFilter");
            if (!categorySelect) return;

            const currentVal = categorySelect.value;
            categorySelect.innerHTML = "";
            categorySelect.appendChild(new Option(
                I18n.translate("nav.department") + " : " + I18n.translate("common.allFilter"), ""
            ));

            storage.getAll("department").forEach((dept) => {
                categorySelect.appendChild(new Option(dept.label, dept.id));
            });

            categorySelect.value = currentVal;
        }

        // Crée et affiche les 6 cartes KPI avec icônes dans #kpiGrid
        function renderKPI() {
            const grid = document.getElementById("kpiGrid");
            if (!grid) return;

            const period = document.getElementById("periodFilter")?.value || "all";
            const deptId = document.getElementById("categoryFilter")?.value || "";
            const data = getData();

            const employees = deptId
                ? data.employees.filter((e) => String(e.idDepartment) === deptId)
                : data.employees;
            const empIds = new Set(employees.map((e) => e.id));

            const leaves = filterByPeriod(
                deptId ? data.leaves.filter((l) => empIds.has(l.idEmployee)) : data.leaves,
                period
            );
            const missions = filterByPeriod(
                deptId ? data.missions.filter((m) => empIds.has(m.idEmployee)) : data.missions,
                period
            );
            // Les absences utilisent le champ "startDate" (comme les congés), pas un champ "date"
            const absences = filterByPeriod(
                deptId ? data.absences.filter((a) => empIds.has(a.idEmployee)) : data.absences,
                period
            );

            const kpis = [
                {
                    key: "dashboard.departments",
                    value: deptId ? 1 : data.departments.length,
                    icon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"></path><path d="M5 21V7l8-4v18"></path><path d="M19 21V11l-6-4"></path><path d="M9 9v.01"></path><path d="M9 12v.01"></path><path d="M9 15v.01"></path></svg>`
                },
                {
                    key: "dashboard.employees",
                    value: employees.length,
                    icon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>`
                },
                {
                    key: "dashboard.leaves",
                    value: leaves.length,
                    icon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>`
                },
                {
                    key: "dashboard.pendingLeaves",
                    value: leaves.filter((l) => l.status === "pending").length,
                    icon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>`
                },
                {
                    key: "dashboard.missions",
                    value: missions.length,
                    icon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path></svg>`
                },
                {
                    key: "dashboard.absences",
                    value: absences.length,
                    icon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="8.5" cy="7" r="4"></circle><line x1="18" y1="8" x2="23" y2="13"></line><line x1="23" y1="8" x2="18" y2="13"></line></svg>`
                }
            ];

            grid.innerHTML = "";
            kpis.forEach((kpi) => {
                const card = document.createElement("div");
                card.className = "kpi-card";

                const header = document.createElement("div");
                header.className = "kpi-header";

                const iconBox = document.createElement("span");
                iconBox.className = "kpi-icon";
                iconBox.innerHTML = kpi.icon;

                const title = document.createElement("h3");
                title.textContent = I18n.translate(kpi.key);

                header.appendChild(iconBox);
                header.appendChild(title);

                const val = document.createElement("div");
                val.className = "value";
                val.textContent = kpi.value;

                card.appendChild(header);
                card.appendChild(val);
                grid.appendChild(card);
            });
        }

        // Dessine les 5 graphiques du tableau de bord
        function renderCharts() {
            if (typeof Chart === "undefined") return;

            applyChartTheme();
            const isDark = document.body.classList.contains("dark-mode");
            const segmentBorder = isDark ? "#1f1136" : "#FFFFFF";

            const period = document.getElementById("periodFilter")?.value || "all";
            const deptId = document.getElementById("categoryFilter")?.value || "";
            const data = getData();

            const employees = deptId
                ? data.employees.filter((e) => String(e.idDepartment) === deptId)
                : data.employees;
            const empIds = new Set(employees.map((e) => e.id));

            const leaves = filterByPeriod(
                deptId ? data.leaves.filter((l) => empIds.has(l.idEmployee)) : data.leaves,
                period
            );
            // Les absences utilisent le champ "startDate" (comme les congés), pas un champ "date"
            const absences = filterByPeriod(
                deptId ? data.absences.filter((a) => empIds.has(a.idEmployee)) : data.absences,
                period
            );

            // 1. Barres : Employés par département (#chartDept)
            const canvasDept = document.getElementById("chartDept");
            if (canvasDept) {
                if (chartDept) chartDept.destroy();
                const countsDept = countBy(employees, (emp) => {
                    const dept = storage.getById("department", emp.idDepartment);
                    return dept ? dept.label : I18n.translate("common.unknown");
                });

                chartDept = new Chart(canvasDept, {
                    type: "bar",
                    data: {
                        labels: Object.keys(countsDept),
                        datasets: [{
                            label: I18n.translate("nav.employee"),
                            data: Object.values(countsDept),
                            backgroundColor: "#9B2C4A",
                            borderColor: "#9B2C4A",
                            borderWidth: 1,
                            borderRadius: 8,
                            maxBarThickness: 40
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: { legend: { display: false } },
                        scales: {
                            x: { grid: { display: false } },
                            y: { beginAtZero: true, ticks: { precision: 0 }, border: { display: false } }
                        }
                    }
                });
            }

            // 2. Donut : Répartition par genre (#chartGender)
            const canvasGender = document.getElementById("chartGender");
            if (canvasGender) {
                if (chartGender) chartGender.destroy();
                const countsGender = countBy(employees, (emp) => I18n.list(emp.gender, "gender"));

                chartGender = new Chart(canvasGender, {
                    type: "doughnut",
                    data: {
                        labels: Object.keys(countsGender),
                        datasets: [{
                            data: Object.values(countsGender),
                            backgroundColor: ["#4A2545", "#7A4A68"],
                            borderWidth: 2,
                            borderColor: segmentBorder
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        cutout: "65%"
                    }
                });
            }

            // 3. Pie : Employés par poste (#chartPosition)
            const canvasPosition = document.getElementById("chartPosition");
            if (canvasPosition) {
                if (chartPosition) chartPosition.destroy();
                const countsPos = countBy(employees, (emp) => I18n.list(emp.position, "employeePosition"));

                chartPosition = new Chart(canvasPosition, {
                    type: "pie",
                    data: {
                        labels: Object.keys(countsPos),
                        datasets: [{
                            data: Object.values(countsPos),
                            backgroundColor: PALETTE,
                            borderWidth: 2,
                            borderColor: segmentBorder
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: { position: "bottom" }
                        }
                    }
                });
            }

            // 4. Ligne : Congés par mois (#chartLeave)
            const canvasLeave = document.getElementById("chartLeave");
            if (canvasLeave) {
                if (chartLeave) chartLeave.destroy();
                const sortedLeaves = [...leaves].sort((a, b) => String(a.startDate).localeCompare(String(b.startDate)));
                const countsLeave = countBy(sortedLeaves, (l) => String(l.startDate || "").slice(0, 7));

                chartLeave = new Chart(canvasLeave, {
                    type: "line",
                    data: {
                        labels: Object.keys(countsLeave),
                        datasets: [{
                            label: I18n.translate("nav.leave"),
                            data: Object.values(countsLeave),
                            borderColor: "#9B2C4A",
                            backgroundColor: "rgba(155, 44, 74, 0.12)",
                            pointBackgroundColor: "#D9C2D6",
                            pointBorderColor: "#9B2C4A",
                            tension: 0.35,
                            fill: true,
                            pointRadius: 3
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: { legend: { display: false } },
                        scales: {
                            x: { grid: { display: false } },
                            y: { beginAtZero: true, ticks: { precision: 0 }, border: { display: false } }
                        }
                    }
                });
            }

            // 5. Radar : Absences par type (#chartAbsence)
            const canvasAbsence = document.getElementById("chartAbsence");
            if (canvasAbsence) {
                if (chartAbsence) chartAbsence.destroy();
                const countsAbs = countBy(absences, (a) => I18n.list(a.type, "absenceType"));

                chartAbsence = new Chart(canvasAbsence, {
                    type: "radar",
                    data: {
                        labels: Object.keys(countsAbs),
                        datasets: [{
                            label: I18n.translate("nav.absence"),
                            data: Object.values(countsAbs),
                            borderColor: "#8E5F9E",
                            backgroundColor: "rgba(142, 95, 158, 0.16)",
                            pointBackgroundColor: "#D9C2D6",
                            pointBorderColor: "#8E5F9E",
                            pointRadius: 3
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: { legend: { display: false } },
                        scales: {
                            r: {
                                beginAtZero: true,
                                ticks: { precision: 0 }
                            }
                        }
                    }
                });
            }
        }

        // Initialisation et écouteurs des filtres et du changement de langue
        buildDashboardFilters();
        renderKPI();
        renderCharts();

        document.getElementById("periodFilter")?.addEventListener("change", () => {
            renderKPI();
            renderCharts();
        });

        document.getElementById("categoryFilter")?.addEventListener("change", () => {
            renderKPI();
            renderCharts();
        });

        document.addEventListener("languageChanged", () => {
            buildDashboardFilters();
            renderKPI();
            renderCharts();
        });

        // Redessine les graphiques quand le mode sombre change
        document.addEventListener("themeChanged", renderCharts);
    }
     
});