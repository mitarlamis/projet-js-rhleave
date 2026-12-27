/*
   I18N.JS - Internationalisation (FR / AR / EN)
   ----------------------------------------------

   Points clés :
   - I18n.ready est une promesse : les pages font "await I18n.ready"
     avant d'utiliser I18n.translate() pour éviter d'afficher des clés brutes.
   - changeLanguage() émet un événement "languageChanged" : chaque page
     s'y abonne pour redessiner son contenu généré en JS (tableaux, boutons…).
   - En cas d'échec de chargement d'une langue, on replie sur "fr".
   - Les attributs lang/dir du <html> sont fixés AVANT le fetch pour éviter
     un flash de contenu dans la mauvaise direction (surtout pour l'arabe RTL).


*/
I18n = (function () {
    const SUPPORTED_LANGS = ["fr", "ar", "en"];

    // Langue par défaut "fr"
    let currentLang = "fr";

    // Objet qui contiendra toutes les traductions chargées
    let translations = {};

    // Clé utilisée dans localStorage pour sauvegarder le choix de langue
    const LANG_KEY = "rh_lang";

    // Promesse d'initialisation (créée au premier appel de init())
    let readyPromise = null;

    /*
       safeGetStorage(key) / safeSetStorage(key, value)
       getters et setters des langues
    */
    function safeGetStorage(key) {
        try {
            return localStorage.getItem(key);
            //localStorage.getItem(key) demande à localStorage de récupérer la valeur enregistrée sous le nom key 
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
       appelé une seule fois au chargement de chaque page.
       si déjà lancé, renvoie la promesse existante.
       1. Lit la langue sauvegardée (ou "fr" par défaut).
       2. Fixe lang/dir du <html> avant le fetch (évite le flash RTL).
       3. Charge le fichier JSON correspondant.
       4. En cas d'échec, repli sur "fr".
       5. Applique les traductions au DOM.
       6. Synchronise le sélecteur de langue (si présent).
    */
    function init() {

        // if readyPromise contient une promesse(init deja appelle)
        if (readyPromise) {
            return readyPromise;
        }

        readyPromise = (async () => {

            // Récupérer la langue sauvegardée ou "fr" si absente/invalide
            const saved = safeGetStorage(LANG_KEY);
            currentLang = (saved && SUPPORTED_LANGS.includes(saved)) ? saved : "fr";

            //  Fixer lang/dir sur html
            setDocumentLang(currentLang);

            // Charger les traductions
            const ok = await loadLanguage(currentLang);

            // 4. Si échec, repli sur "fr" (sauf si on était déjà sur "fr")
            if (!ok && currentLang !== "fr") {
                console.warn(`Défini "fr" après échec de chargement de "${currentLang}"`);
                setDocumentLang("fr");
                await loadLanguage("fr");
            }

            // Appliquer les traductions au DOM
            applyTranslations();

            // Synchroniser le sélecteur de langue 
            syncLanguageSelector();
        })();

        return readyPromise;
    }

    /*
       setDocumentLang(lang)
       Fixe lang et dir(sens direction) sur <html>. L'arabe passe en RTL.
    */
    function setDocumentLang(lang) {
        document.documentElement.lang = lang;
        document.documentElement.dir = (lang === "ar") ? "rtl" : "ltr";
    }

    /*
       loadLanguage(lang)
       Charge le fichier lang/{lang}.json via fetch().
       Retourne true si succès, false si échec.
       En cas de succès met à jour currentLang et sauvegarde le choix.
       En cas d'échec les traductions précédentes sont conservées.
    */
    async function loadLanguage(lang) {
        try {
            const response = await fetch(`lang/${lang}.json`);

            if (!response.ok) {
                throw new Error(`Fichier de langue introuvable : lang/${lang}.json `);
            }

            translations = await response.json();
            currentLang = lang;

            // Sauvegarder le choix pour les prochaines pages
            safeSetStorage(LANG_KEY, lang);

            return true; 

        } catch (error) {
            console.error("Erreur de chargement de la langue :", error);
            return false; 
        }
    }

    /*
       translate(key)
       Retourne la traduction associée à une clé .
       Si la clé n'existe pas ou si la valeur n'est pas une chaîne, retourne la clé elle-même.
    */
    function translate(key) {
        if (typeof key !== "string") return key;

        // Découper la clé par "." et renvoie un tableaupour naviguer dans l'objet
        const parts = key.split(".");
        let value = translations;

        for (const part of parts) {
            if (value && typeof value === "object" && part in value) {
                value = value[part];
            } else {
                console.warn(`Clé manquante : "${key}"`);
                return key;
            }
        }

        // Si la valeur n'est pas une chaîne (ex : un objet), on retourne la clé
        if (typeof value !== "string") {
            console.warn(`Valeur non-chaîne pour "${key}" :`, value);
            return key;
        }

        return value;
    }

    /*
       applyTranslations()
       remplace le contenu textuel de tous les éléments
       pour les boutons avec icône, mettre le texte dans un <span data-i18n>
       à côté de l'icône, sinon textContent écrase l'icône.
    */
    function applyTranslations() {
        // textes normaux (data-i18n)
        document.querySelectorAll("[data-i18n]").forEach(el => {
            el.textContent = translate(el.getAttribute("data-i18n"));
        });

        // placeholders des inputs (data-i18n-placeholder)
        document.querySelectorAll("[data-i18n-placeholder]").forEach(el => {
            el.placeholder = translate(el.getAttribute("data-i18n-placeholder"));
        });

        // titres (data-i18n-title)
        document.querySelectorAll("[data-i18n-title]").forEach(el => {
            el.title = translate(el.getAttribute("data-i18n-title"));
        });

        // accessibilité : traduit aussi les attributs aria-label (data-i18n-aria-label)
        document.querySelectorAll("[data-i18n-aria-label]").forEach(el => {
            el.setAttribute("aria-label", translate(el.getAttribute("data-i18n-aria-label")));
        });
    }

    /*
       changeLanguage(lang)
       Appelée quand l'utilisateur change de langue via le sélecteur.
       Recharge les traductions, réapplique au DOM, puis émet un événement
    */
    async function changeLanguage(lang) {
        if (!SUPPORTED_LANGS.includes(lang)) return;

        // Fixer lang/dir sur html immédiatement (avant le fetch) 
        setDocumentLang(lang);

        const ok = await loadLanguage(lang);

        // Si échec -> "fr" par défaut
        if (!ok && lang !== "fr") {
            console.warn(`"fr" après échec de changement vers "${lang}"`);
            setDocumentLang("fr");
            await loadLanguage("fr");
        }

        // Réappliquer les traductions sur le DOM 
        applyTranslations();
        syncLanguageSelector();

        //envoie un signal d'alerte nommé "languageChanged" (avec le code de la nouvelle langue) à toute la page
        //pour que les autres fichiers js sachent qu'ils doivent redessiner leurs tableaux et textes dynamiques.
        document.dispatchEvent(new CustomEvent("languageChanged", { detail: { lang: currentLang }}));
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
       Retourne la langue courante.
    */
    function getLang() {
        return currentLang;
    }

    /*
        list(code, listName)
        Retourne le libellé traduit d'un code stocké dans une liste fermée.
        Exemple : list("F", "gender") lit la clé "lists.gender.F".
    */
    function list(code, listName) {
        return translate(`lists.${listName}.${code}`);
    }

   // return les fonctions publiques accessibles depuis l'extérieur.
    return {
        init,
        get ready() { return init(); },
        //getter appelle init()
        translate,
        changeLanguage,
        getLang,
        list
    };

})();

/*
   Initialisation automatique :
   On attend que le DOM soit prêt, puis on lance I18n.init().
   Ensuite, on branche l'événement "change" sur le sélecteur de langue (s'il existe).
*/

document.addEventListener("DOMContentLoaded", () => {
//"DOMContentLoaded" attend que toute la structure HTML de la page soit chargée avant d'exécuter le code à l'intérieur.
    I18n.init().then(() => {
    //.then(() => { :  attend que I18n.init() ait complètement fini son travail avant d'exécuter la suite
        const langSelect = document.getElementById("langSelect");
        if (langSelect) {
            langSelect.addEventListener("change", (e) => {
            //surveille le menu déroulant et déclenche la fonction dès que user sélectionne une nouvelle option
                I18n.changeLanguage(e.target.value);
            });
        }
    });
});