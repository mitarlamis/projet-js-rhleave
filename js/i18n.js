/*
   I18N.JS - Internationalisation (FR / AR / EN)
   ----------------------------------------------
   Ce fichier gère les 3 langues de l'application.

   Points clés :
   - I18n.ready est une promesse : les pages font "await I18n.ready"
     avant d'utiliser I18n.t() pour éviter d'afficher des clés brutes.
   - changeLanguage() émet un événement "languageChanged" : chaque page
     s'y abonne pour redessiner son contenu généré en JS (tableaux, boutons…).
   - En cas d'échec de chargement d'une langue, on replie sur "fr".
   - Les attributs lang/dir du <html> sont fixés AVANT le fetch pour éviter
     un flash de contenu dans la mauvaise direction (surtout pour l'arabe RTL).

   Listes de valeurs (clés dans lang/*.json, sous lists.*) :
     - gender      : F, M
     - leaveStatus : pending, approved, rejected
     - absenceType : sickness, unjustified, exit_permission, maternity
     - position    : hr, director, support, accountant, developer, designer, marketing, sales

   Exemples d'utilisation :
     I18n.t("login.title")                         → "Connexion"
     I18n.list("F", "gender")                      → "Femme"
     I18n.list("pending", "leaveStatus")           → "En attente"
     I18n.list("sickness", "absenceType")          → "Maladie"
*/
window.I18n = (function () {

    // Langues supportées (une seule définition, utilisée partout)
    const SUPPORTED_LANGS = ["fr", "ar", "en"];

    // Langue courante (par défaut "fr")
    let currentLang = "fr";

    // Objet qui contiendra toutes les traductions chargées
    let translations = {};

    // Clé utilisée dans localStorage pour sauvegarder le choix de langue
    const LANG_KEY = "rh_lang";

    // Promesse d'initialisation (créée au premier appel de init())
    let readyPromise = null;

    /*
       safeGetStorage(key) / safeSetStorage(key, value)
       Wrappers autour de localStorage : en navigation privée stricte,
       getItem/setItem peuvent lever une exception. On la capte silencieusement.
    */
    function safeGetStorage(key) {
        try {
            return localStorage.getItem(key);
        } catch (e) {
            console.warn("localStorage.getItem indisponible :", e);
            return null;
        }
    }

    function safeSetStorage(key, value) {
        try {
            localStorage.setItem(key, value);
        } catch (e) {
            console.warn("localStorage.setItem indisponible :", e);
        }
    }

    /*
       init()
       Point d'entrée : appelé une seule fois au chargement de chaque page.
       Idempotent : si déjà lancé, renvoie la promesse existante.
       1. Lit la langue sauvegardée (ou "fr" par défaut).
       2. Fixe lang/dir du <html> AVANT le fetch (évite le flash RTL).
       3. Charge le fichier JSON correspondant.
       4. En cas d'échec, repli sur "fr".
       5. Applique les traductions au DOM.
       6. Synchronise le sélecteur de langue (si présent).
    */
    function init() {
        // Si déjà lancé, on renvoie la promesse existante (pas de double init)
        if (readyPromise) {
            return readyPromise;
        }

        readyPromise = (async () => {
            // 1. Récupérer la langue sauvegardée, ou "fr" si absente/invalide
            const saved = safeGetStorage(LANG_KEY);
            currentLang = (saved && SUPPORTED_LANGS.includes(saved)) ? saved : "fr";

            // 2. Fixer lang/dir AVANT le fetch
            setDocumentLang(currentLang);

            // 3. Charger les traductions
            const ok = await loadLanguage(currentLang);

            // 4. Si échec, repli sur "fr" (sauf si on était déjà sur "fr")
            if (!ok && currentLang !== "fr") {
                console.warn(`Repli sur "fr" après échec de chargement de "${currentLang}"`);
                setDocumentLang("fr");
                await loadLanguage("fr");
            }

            // 5. Appliquer les traductions au DOM
            applyTranslations();

            // 6. Synchroniser le sélecteur de langue (si présent sur la page)
            syncLanguageSelector();
        })();

        return readyPromise;
    }

    /*
       setDocumentLang(lang)
       Fixe lang et dir sur <html>. L'arabe passe en RTL.
    */
    function setDocumentLang(lang) {
        document.documentElement.lang = lang;
        document.documentElement.dir = (lang === "ar") ? "rtl" : "ltr";
    }

    /*
       loadLanguage(lang)
       Charge le fichier lang/{lang}.json via fetch().
       Retourne true si succès, false si échec.
       En cas de succès, met à jour currentLang et sauvegarde le choix.
       En cas d'échec, les traductions précédentes sont conservées.
    */
    async function loadLanguage(lang) {
        try {
            const response = await fetch(`lang/${lang}.json`);

            if (!response.ok) {
                throw new Error(`Fichier de langue introuvable : lang/${lang}.json (HTTP ${response.status})`);
            }

            translations = await response.json();
            currentLang = lang;

            // Sauvegarder le choix pour les prochaines pages
            safeSetStorage(LANG_KEY, lang);

            return true; // succès

        } catch (error) {
            console.error("Erreur de chargement de la langue :", error);
            return false; // échec
        }
    }

    /*
       t(key)
       Retourne la traduction associée à une clé (ex : "login.title").
       Supporte les clés imbriquées : "lists.gender.F" → translations.lists.gender.F
       Si la clé n'existe pas ou si la valeur n'est pas une chaîne, retourne la clé elle-même.
    */
    function t(key) {
        if (typeof key !== "string") return key;

        // Découper la clé par "." pour naviguer dans l'objet
        const parts = key.split(".");
        let value = translations;

        for (const part of parts) {
            if (value && typeof value === "object" && part in value) {
                value = value[part];
            } else {
                // Clé introuvable : warn en dev, puis retour de la clé
                console.warn(`[i18n] Clé manquante : "${key}"`);
                return key;
            }
        }

        // Si la valeur n'est pas une chaîne (ex : un objet), on retourne la clé
        // pour éviter d'afficher "[object Object]" dans le DOM
        if (typeof value !== "string") {
            console.warn(`[i18n] Valeur non-chaîne pour "${key}" :`, value);
            return key;
        }

        return value;
    }

    /*
       applyTranslations()
       Parcours du DOM : remplace le contenu textuel de tous les éléments
       marqués par des attributs data-i18n*.
       Note : pour les boutons avec icône, mettre le texte dans un <span data-i18n>
       à côté de l'icône, sinon textContent écrase l'icône.
    */
    function applyTranslations() {
        // 1. Textes normaux (data-i18n)
        document.querySelectorAll("[data-i18n]").forEach(el => {
            el.textContent = t(el.getAttribute("data-i18n"));
        });

        // 2. Placeholders des inputs (data-i18n-placeholder)
        document.querySelectorAll("[data-i18n-placeholder]").forEach(el => {
            el.placeholder = t(el.getAttribute("data-i18n-placeholder"));
        });

        // 3. Aria-labels pour l'accessibilité (data-i18n-aria-label)
        document.querySelectorAll("[data-i18n-aria-label]").forEach(el => {
            el.setAttribute("aria-label", t(el.getAttribute("data-i18n-aria-label")));
        });

        // 4. Titres / tooltips (data-i18n-title)
        document.querySelectorAll("[data-i18n-title]").forEach(el => {
            el.title = t(el.getAttribute("data-i18n-title"));
        });
    }

    /*
       changeLanguage(lang)
       Appelée quand l'utilisateur change de langue via le sélecteur.
       Recharge les traductions, réapplique au DOM, puis émet un événement
       "languageChanged" pour que les pages redessinent leur contenu généré en JS.
    */
    async function changeLanguage(lang) {
        if (!SUPPORTED_LANGS.includes(lang)) return;

        // Fixer lang/dir immédiatement (avant le fetch) pour éviter le flash
        setDocumentLang(lang);

        const ok = await loadLanguage(lang);

        // Si échec, repli sur "fr"
        if (!ok && lang !== "fr") {
            console.warn(`Repli sur "fr" après échec de changement vers "${lang}"`);
            setDocumentLang("fr");
            await loadLanguage("fr");
        }

        // Réappliquer les traductions sur le DOM statique
        applyTranslations();
        syncLanguageSelector();

        // Prévenir les pages pour qu'elles redessinent leur contenu dynamique
        // (tableaux, boutons, messages d'erreur, libellés de liste…)
        document.dispatchEvent(new CustomEvent("languageChanged", {
            detail: { lang: currentLang }
        }));
    }

    /*
       syncLanguageSelector()
       Si un <select id="langSelect"> existe sur la page, on synchronise sa valeur
       avec la langue courante.
    */
    function syncLanguageSelector() {
        const select = document.getElementById("langSelect");
        if (select) {
            select.value = currentLang;
        }
    }

    /*
       getLang()
       Retourne la langue courante (utile pour le code qui doit adapter son comportement).
    */
    function getLang() {
        return currentLang;
    }

    /*
       list(code, listName)
       Helper pour traduire un code de liste.
       Ex : I18n.list("F", "gender")            → "Femme"
            I18n.list("pending", "leaveStatus") → "En attente"
            I18n.list("sickness", "absenceType")→ "Maladie"
    */
    function list(code, listName) {
        return t(`lists.${listName}.${code}`);
    }

    /*
       Interface publique.
       "ready" est un GETTER : sa valeur est recalculée à chaque lecture.
       (Écrire "ready: readyPromise" copierait la valeur null du moment de la
       création et ne serait jamais mise à jour.)
    */
    return {
        init,
        get ready() { return init(); },
        t,
        changeLanguage,
        getLang,
        list
    };

})();

/*
   Initialisation automatique :
   On attend que le DOM soit prêt, puis on lance I18n.init().
   Ensuite, on branche l'événement "change" sur le sélecteur de langue (s'il existe).

   Les pages qui ont du contenu dynamique (tableaux CRUD, dashboard…) doivent faire :
       await I18n.ready;
       // puis construire leur contenu avec I18n.t(...)
   Et s'abonner à "languageChanged" pour se redessiner quand l'utilisateur change de langue.
*/
document.addEventListener("DOMContentLoaded", () => {
    I18n.init().then(() => {
        // Brancher le sélecteur de langue (présent sur login.html et dans la navbar)
        const langSelect = document.getElementById("langSelect");
        if (langSelect) {
            langSelect.addEventListener("change", (e) => {
                I18n.changeLanguage(e.target.value);
            });
        }
    });
});