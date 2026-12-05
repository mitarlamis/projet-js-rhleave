//Fonctions utilitaires partagées

/* Liste fermée des spécialités médicales
   Utilisée dans les formulaires (select) et les filtres */
const SPECIALITES = [
    "cardiologie",
    "pediatrie",
    "dermatologie",
    "generaliste",
    "chirurgie",
    "gynecologie",
    "neurologie"
];

//Liste des groupes sanguins 
const GROUPES_SANGUINS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

//Liste des villes
const VILLES = [
    "Casablanca", "Rabat", "Marrakech", "Fes",
    "Tanger", "Meknes", "Agadir", "Oujda","autre"
];

//Liste des standings de chambres 
const STANDINGS = ["standard", "confort", "VIP"];

/* Liste des statuts de consultation */
const STATUTS_CONSULTATION = ["planifiee", "terminee", "annulee"];

/* Liste des statuts d'hospitalisation */
const STATUTS_HOSPITALISATION = ["en_cours", "terminee"];

/* Liste des statuts de chambre */
const STATUTS_CHAMBRE = ["libre", "occupee"];

/* Liste des types de personnel */
const TYPES_PERSONNEL = ["medecin", "infirmier"];

/* Liste des choix de mutuelle */
const MUTUELLES = ["oui", "non"];

/* Liste des sexes */
const SEXES = ["M", "F"];

/* ============================================
   FONCTION : formatDate(dateStr)
   ============================================ */
// Formate une date ISO (2026-12-05) en format lisible
// Exemple : "05/12/2026"
function formatDate(dateStr) {
    if (!dateStr) return "";
    const date = new Date(dateStr);
    return date.toLocaleDateString("fr-FR");
}

/* ============================================
   FONCTION : formatDateTime(dateStr, heure)
   ============================================ */
// Formate date + heure
// Exemple : "05/12/2026 à 14:30"
function formatDateTime(dateStr, heure) {
    if (!dateStr) return "";
    const date = formatDate(dateStr);
    if (heure) return `${date} à ${heure}`;
    return date;
}

/* ============================================
   FONCTION : calculateAge(dateNaissance)
   ============================================ */
// Calcule l'âge à partir d'une date de naissance
function calculateAge(dateNaissance) {
    if (!dateNaissance) return "";
    const birth = new Date(dateNaissance);
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const monthDiff = today.getMonth() - birth.getMonth();
    
    // Si l'anniversaire n'est pas encore passé cette année
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
        age--;
    }
    return age;
}

/* ============================================
   FONCTION : formatCurrency(amount)
   ============================================ */
// Formate un montant en dirhams
// Exemple : 300 → "300,00 MAD"
function formatCurrency(amount) {
    if (amount === null || amount === undefined) return "";
    return `${amount.toFixed(2)} MAD`;
}

/* ============================================
   FONCTION : validateEmail(email)
   ============================================ */
// Vérifie si un email est valide
function validateEmail(email) {
    const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return regex.test(email);
}

/* ============================================
   FONCTION : validatePhone(phone)
   ============================================ */
// Vérifie si un téléphone marocain est valide (10 chiffres, commence par 0)
function validatePhone(phone) {
    const regex = /^0[5-7][0-9]{8}$/;
    return regex.test(phone);
}

/* ============================================
   FONCTION : validateCNIE(cnie)
   ============================================ */
// Vérifie si une CNIE est valide (lettres + chiffres)
function validateCNIE(cnie) {
    const regex = /^[A-Z]{2}[0-9]{6}$/;
    return regex.test(cnie.toUpperCase());
}

/* ============================================
   FONCTION : capitalize(str)
   ============================================ */
// Met la première lettre en majuscule
function capitalize(str) {
    if (!str) return "";
    return str.charAt(0).toUpperCase() + str.slice(1);
}

/* ============================================
   FONCTION : getFullName(item)
   ============================================ */
// Retourne "Nom Prénom" pour un patient ou personnel
function getFullName(item) {
    if (!item) return "";
    return `${item.nom} ${item.prenom}`;
}

/* ============================================
   FONCTION : getMedecinTitle(medecin)
   ============================================ */
// Ajoute "Dr." devant le nom si c'est un médecin
function getMedecinTitle(medecin) {
    if (!medecin) return "";
    if (medecin.type === "medecin") {
        return `Dr. ${medecin.nom} ${medecin.prenom}`;
    }
    return `${medecin.nom} ${medecin.prenom}`;
}

/* ============================================
   FONCTION : debounce(func, delay)
   ============================================ */
// Retarde l'exécution d'une fonction (bonus +0.5pt)
// Utile pour la recherche en temps réel
function debounce(func, delay) {
    let timeoutId;
    return function (...args) {
        clearTimeout(timeoutId);
        timeoutId = setTimeout(() => func.apply(this, args), delay);
    };
}

/* ============================================
   FONCTION : showNotification(message, type)
   ============================================ */
// Affiche une notification temporaire (succès/erreur)
function showNotification(message, type = "success") {
    // Créer la notification
    const notif = document.createElement("div");
    notif.className = `notification notification-${type}`;
    notif.textContent = message;
    
    // Styles inline (ou utiliser une classe CSS)
    notif.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px 25px;
        border-radius: 8px;
        color: white;
        font-weight: 600;
        z-index: 9999;
        animation: fadeIn 0.3s ease;
        background-color: ${type === "success" ? "#16a34a" : "#dc2626"};
    `;
    
    document.body.appendChild(notif);
    
    // Supprimer après 3 secondes
    setTimeout(() => {
        notif.style.opacity = "0";
        setTimeout(() => notif.remove(), 300);
    }, 3000);
}