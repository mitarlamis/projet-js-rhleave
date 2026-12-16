// Liste des comptes autorisés à se connecter :
// - "admin" : accès complet au tableau de bord et à toutes les entités (idEmployee: null)
// - "user"  : accès limité à son espace personnel, relié à son profil employé via idEmployee
const USERS = [
    { email: "admin@app.com", password: "admin123", role: "admin", idEmployee: null },
    { email: "user@app.com", password: "user123", role: "user", idEmployee: 1 }
];

document.addEventListener("DOMContentLoaded", () => {
    // Récupère le formulaire de connexion et le bouton Afficher/Masquer le mot de passe
    const form = document.getElementById("loginForm");
    const togglePassword = document.getElementById("togglePassword");

    // 1. Bouton Afficher / Masquer le mot de passe
    togglePassword.addEventListener("click", () => {
        // Si le champ est masqué ("password"), on le passe en texte clair ("text")
        if (form.password.type === "password") {
            form.password.type = "text";
            togglePassword.setAttribute("data-i18n", "login.hidePassword");
            togglePassword.textContent = I18n.translate("login.hidePassword");
        } else {
            // Sinon, on le remasque en "password"
            form.password.type = "password";
            togglePassword.setAttribute("data-i18n", "login.showPassword");
            togglePassword.textContent = I18n.translate("login.showPassword");
        }
    });

    // 2. Fonctions utilitaires pour gérer les messages d'erreur sous les champs
    function showError(input, key) {
        // Affiche le message traduit dans le <small id="emailError"> ou <small id="passwordError">
        document.getElementById(input.id + "Error").textContent = I18n.translate(key);
        input.classList.add("error"); // encadre le champ en rouge via CSS
    }

    function clearError(input) {
        // Efface le texte d'erreur et retire la bordure rouge du champ
        document.getElementById(input.id + "Error").textContent = "";
        input.classList.remove("error");
    }

    function clearGeneralError() {
        // Efface le message d'erreur global (ex : "Identifiants incorrects")
        document.getElementById("generalError").textContent = "";
    }

    // 3. Soumission du formulaire de connexion
    form.addEventListener("submit", (event) => {
        event.preventDefault(); // empêche le navigateur de recharger la page

        // Récupère les valeurs saisies (trim() retire les espaces inutiles autour de l'email)
        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;

        // Réinitialise toutes les erreurs précédentes avant de re-vérifier
        clearError(form.email);
        clearError(form.password);
        clearGeneralError();

        // Vérification de l'email (obligatoire + format valide avec @ et .)
        if (!email) {
            showError(form.email, "login.emailRequired");
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            showError(form.email, "login.emailInvalid");
        }

        // Vérification du mot de passe (obligatoire)
        if (!password) {
            showError(form.password, "login.passwordRequired");
        }

        // Si au moins un champ a la classe ".error", on stoppe la connexion ici
        if (form.querySelector(".error")) return;

        // Recherche un compte correspondant dans le tableau USERS
        const user = USERS.find((u) => u.email === email && u.password === password);

        // Si aucun compte ne correspond, on affiche l'erreur générale
        if (!user) {
            document.getElementById("generalError").textContent = I18n.translate("login.error");
            return;
        }

        // Enregistrement de la session dans le localStorage du navigateur
        // Cela permet aux autres pages (dashboard.html, user-leave.html...) de savoir qui est connecté
        try {
            localStorage.setItem("rh_session", JSON.stringify({
                email: user.email,
                role: user.role,
                idEmployee: user.idEmployee
            }));
        } catch (e) {
            console.error("Impossible d'enregistrer la session :", e);
            return;
        }

        // Redirection automatique selon le rôle de l'utilisateur connecté
        if (user.role === "admin") {
            window.location.replace("dashboard.html");   // l'admin arrive sur le tableau de bord
        } else {
            window.location.replace("user_leave.html");  // l'employé arrive sur ses congés
        }
    });

    // 4. Effacement automatique des erreurs dès que l'utilisateur retape ou change de langue
    form.email.addEventListener("input", () => clearError(form.email));
    form.password.addEventListener("input", () => clearError(form.password));
    document.addEventListener("languageChanged", () => {
        clearError(form.email);
        clearError(form.password);
        clearGeneralError();
    });
});