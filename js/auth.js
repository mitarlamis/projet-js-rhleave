const USERS = [
    { email: "admin@app.com", password: "admin123", role: "admin" },
    { email: "user@app.com", password: "user123", role: "user" }
];

document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("loginForm");

    const togglePassword = document.getElementById("togglePassword");
    togglePassword.addEventListener("click", () => {
        if (form.password.type === "password") {
            form.password.type = "text";
            togglePassword.setAttribute("data-i18n", "login.hidePassword");
            togglePassword.textContent = I18n.translate("login.hidePassword");
        } else {
            form.password.type = "password";
            togglePassword.setAttribute("data-i18n", "login.showPassword");
            togglePassword.textContent = I18n.translate("login.showPassword");
        }
    });

    function showError(input, key) {
        document.getElementById(input.id + "Error").textContent = I18n.translate(key);
        input.classList.add("error");
        //ajoute la classe css error 
    }
    function clearError(input) {
        document.getElementById(input.id + "Error").textContent = "";
        //vide le span derreur
        input.classList.remove("error");
    }
    function clearGeneralError() {
         document.getElementById("generalError").textContent = "";
    }

    form.addEventListener("submit", (event) => {
        event.preventDefault(); // empêche le rechargement de la page

        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;

        clearError(form.email);
        clearError(form.password);
        clearGeneralError();

        if (!email){
            showError(form.email, "login.emailRequired");
        }
        else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){
            showError(form.email, "login.emailInvalid");
        }
        if (!password) {
            showError(form.password, "login.passwordRequired");
        }
        if (form.querySelector(".error")) return;

        const user = USERS.find(u => u.email === email && u.password === password);

        // aucun compte trouvé
        if (!user) {
            document.getElementById("generalError").textContent = I18n.translate("login.error");
            return;
        }
        try {
            localStorage.setItem("rh_session", JSON.stringify({
                email: user.email,
                role: user.role
            }));
        } catch (e) {
            console.error("Impossible d'enregistrer la session :", e);
            return;
        }
        window.location.replace("dashboard.html");
        });

    // Clear errors as the user types or switches language
    form.email.addEventListener("input", () => clearError(form.email));
    form.password.addEventListener("input", () => clearError(form.password));
    document.addEventListener("languageChanged", () => {
        clearError(form.email);
        clearError(form.password);docume
        clearGeneralError();
    });
});
    