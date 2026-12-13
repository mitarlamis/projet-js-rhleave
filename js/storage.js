/*
   STORAGE.JS - Gestion centralisée des données
   
   Au premier chargement, les 5 fichiers JSON de data/ sont lus avec fetch().
   Les données sont ensuite stockées dans localStorage.
   Toutes les opérations CRUD modifient uniquement localStorage.
   resetData() efface les 5 clés puis recharge les fichiers JSON.

*/
const storage = (function () {

    // Préfixe commun à toutes nos clés localStorage .
    const KEY_PREFIX = "rh_";

    // nom de l'entité -> chemin du fichier JSON.
    const entities = {
        department: "data/department.json",
        employee:   "data/employee.json",
        leave:      "data/leave.json",
        mission:    "data/mission.json",
        absence:    "data/absence.json"
    };

    function key(entity) {
        return KEY_PREFIX + entity;
    }
    // Vérifie qu'un nom d'entité existe bien dans entities.
    function isValidEntity(entity) {
        if (!Object.prototype.hasOwnProperty.call(entities, entity)) {
            console.error(`Entité inconnue : "${entity}"`);
            return false;
        }
        return true;
    }

    // Sauvegarde un tableau dans localStorage.
    function saveAll(entity, items) {
        try {
            localStorage.setItem(key(entity), JSON.stringify(items));
            return true;  
        } catch (error) {
            console.error(`Sauvegarde impossible pour "${entity}" :`, error);
            return false;  
        }
    }

    /*
       initData()
       Charge les fichiers JSON dans localStorage (seulement pour les entités absentes).
    */
    async function initData() {

        // Pour chaque entité, on fabrique une "tâche" asynchrone.
        // map() transforme la liste des entités en une liste de Promises.
        const tasks = Object.entries(entities).map(async ([entity, file]) => {

            // Données déjà présentes : on les garde.
            if (localStorage.getItem(key(entity)) !== null) {
                return null; 
            }

            try {
                const response = await fetch(file);
                //await attend la réponse
                if (!response.ok) {
                    throw new Error(`Fichier ${file} introuvable (${response.status})`);
                }

                const data = await response.json();

                if (!saveAll(entity, data)) {
                    return entity; // renvoie entity signe d'échec
                }

                return null; //ok

            } catch (error) {
                console.error(`Erreur de chargement pour "${entity}" :`, error);
                return entity; // on renvoie le nom de l'entité = marqueur d'échec
            }
        });

        // Promise.all attend la fin de toutes les tâches en même temps.
        const results = await Promise.all(tasks);

        // On garde uniquement les résultats qui ne sont pas null.
        const failed = results.filter(r => r !== null);

        return { ok: failed.length === 0, failed };
        //true si failed est vide (length === 0, tout a réussi) sinon false
        // failed : la liste des noms d'entités qui ont échoué.
    }



    /*
       getAll(entity)
       Retourne un tableau de tous les éléments d'une entité (vide en cas de problème).
    */
    function getAll(entity) {
        if (!isValidEntity(entity)) {
            return [];
        }
        //lire la donnée brute dans localStorage
        const data = localStorage.getItem(key(entity));
        if (data === null) {
            return [];
        }

        try {
            const parsed = JSON.parse(data);
            //Convertir le texte JSON en valeur js

            // vérifie que c'est un array :
            if (!Array.isArray(parsed)) {
                console.error(`"${entity}" n'est pas un tableau en localStorage`);
                return [];
            }
            return parsed;
        } catch (error) {
            console.error(`Données corrompues pour "${entity}" :`, error);
            return [];
        }
    }
 
    /*
       getById(entity, id)
       cherche et retourne un seul élément précis par son id 
    */
    function getById(entity, id) {
        return getAll(entity).find(item => item.id === Number(id)); // Number(id) convertit id en nombre
    }


    /*
       add(entity, item)
       Ajoute un élément avec un nouvel id.
       Retourne l'élément ajouté, ou null si l'entité est inconnue OU si la sauvegarde échoue.
    */
    function add(entity, item) {
        if (!isValidEntity(entity)) {
            return null;
        }

        const items = getAll(entity);

        // Math.max(0, ...) : si le tableau est vide, le premier id sera 1.
        //... étale ces nombres dans Math.max(...) pour trouver le plus grand.
        const newId = Math.max(0, ...items.map(existing => existing.id)) + 1;

        const newItem = { ...item, id: newId };
        items.push(newItem);

        // Si localStorage est plein, on annule 
        if (!saveAll(entity, items)) {
            return null;
        }

        return newItem;
    }

    /*
       update(entity, id, newData)
       Remplace les champs de l'élément ciblé, en gardant son id d'origine.
       Retourne l'élément modifié, ou null s'il n'existe pas / sauvegarde impossible.
    */
    function update(entity, id, newData) {
        if (!isValidEntity(entity)) {
            return null;
        }

        const items = getAll(entity);
        const index = items.findIndex(item => item.id === Number(id));

        //Si aucun élément n'a cet id, .findIndex(...) renvoie -1.
        if (index === -1) {
            return null;
        }

        // Les nouvelles valeurs écrasent les anciennes, mais l'id ne change jamais.
        items[index] = { ...items[index], ...newData, id: items[index].id };

        if (!saveAll(entity, items)) {
            return null;
        }

        return items[index];
    }

    /*
       remove(entity, id)
       Supprime l'élément ciblé.
       Retourne true si quelque chose a été supprimé, false sinon.
    */
    function remove(entity, id) {
        if (!isValidEntity(entity)) {
            return false;
        }

        const items = getAll(entity);

        // filter garde tous les éléments SAUF celui qu'on supprime.
        const remaining = items.filter(item => item.id !== Number(id));

        if (remaining.length === items.length) {
            return false; // aucun élément avec cet id
        }

        if (!saveAll(entity, remaining)) {
            return false; // sauvegarde impossible
        }

        return true;
    }

    // ---------- Réinitialisation ----------

    /*
       resetData()
       Supprime les 5 clés de données puis recharge les fichiers JSON.
       On n'utilise pas localStorage.clear() : il effacerait aussi la session et la langue.
    */
    async function resetData() {
        Object.keys(entities).forEach(entity => localStorage.removeItem(key(entity)));
        return await initData();
    }

    // Seules ces fonctions sont accessibles depuis les autres fichiers.
    return { initData, getAll, getById, add, update, remove, resetData, entities };

})(); 