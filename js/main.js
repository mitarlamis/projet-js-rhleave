document.addEventListener("DOMContentLoaded", () => {
    // vérifier si une session existe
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
    const userName = document.getElementById("userName");
    if (userName) {
        userName.textContent = session.email;
    }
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
    // Ouvrir et fermer le menu mobile
    const menuToggle = document.getElementById("menuToggle");
    const sidebar = document.getElementById("sidebar");
    
    if (menuToggle && sidebar) {
    // Ouvrir ou fermer au clic sur le bouton 
        menuToggle.addEventListener("click", () => {
            if (window.innerWidth > 768) {
                // Ordinateur : masque ou affiche le menu
                document.body.classList.toggle("collapsed");
            } else {
                // Mobile : ouvre ou ferme le menu
                sidebar.classList.toggle("active");
            }
        });
        // Fermer automatiquement si on clique n'importe où ailleurs sur la page
        document.addEventListener("click", (event) => {
            if (!sidebar.contains(event.target) && !menuToggle.contains(event.target)) {
                sidebar.classList.remove("active");
            }
        });
    }
});