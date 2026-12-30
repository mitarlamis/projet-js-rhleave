# TeamCal
Application web de gestion RH (départements, employés, congés, missions et absences), réalisée en HTML, CSS et JavaScript natif. Les données sont conservées dans le localStorage.

## Lancer le projet
L'application charge des fichiers JSON avec `fetch` : il faut passer par un serveur local.
Aucune connexion Internet n'est nécessaire : les bibliothèques sont dans `libraries/`.

## Fonctionnalités
- Tableau de bord administrateur : 6 indicateurs et 5 graphiques (Chart.js), filtres par période et par département
- Ajout, modification et suppression, avec recherche, filtres, tri et pagination
- Validation ou refus des congés et des absences par l'administrateur
- Espace employé : profil, congés, absences et missions
- Français, arabe (RTL) et anglais
- Mode clair et mode sombre
- Export CSV et PDF (jsPDF)

## Comptes de test
- **Admin** : `admin@app.com` / `admin123`
- **Employé** : `user@app.com` / `user123`

