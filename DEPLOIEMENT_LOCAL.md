# Déploiement local & hors ligne — Atelier Stock

**Atelier Stock** fonctionne **100 % sans connexion Internet** : les polices typographiques, les icônes, les photos produits et la base de données SQLite sont stockés localement. Un seul serveur léger (`port 8000`) sert à la fois l'interface web et l'API pour l'ordinateur et tous les téléphones connectés au même réseau local.

---

## 1. Préparer le dossier à copier (sur ton ordinateur actuel)

Avant de transférer le projet sur un autre PC (clé USB, disque externe, câble) :

1. Double-clique sur **`preparer_pack_hors_ligne.bat`** (une seule fois, avec internet) :
   - Compile l'interface React dans `frontend/dist/` (le nouvel ordinateur n'aura **même pas besoin d'installer Node.js**).
   - Télécharge tous les paquets Python dans `backend/wheels/` pour permettre une installation **sans internet** sur le nouvel ordinateur.
2. Copie le dossier `gestion_stock_vetements` sur une clé USB en **excluant** (pour que la copie soit légère et rapide) :
   - `frontend/node_modules/` (inutile une fois `frontend/dist/` compilé)
   - `backend/.venv/` (il sera recréé proprement sur le nouvel ordinateur)
   - *(Optionnel)* Si tu veux repartir avec une base vierge chez le client, supprime `backend/data/atelier_stock.db` avant le premier démarrage.

---

## 2. Installer et démarrer sur l'ordinateur de quelqu'un d'autre

**Prérequis unique sur le PC cible :** Python 3.11 ou supérieur installé (cocher *"Add Python to PATH"* à l'installation). Aucun Node.js requis.

### Sous Windows
1. Copie le dossier sur l'ordinateur (ex. dans `C:\AtelierStock\`).
2. Double-clique sur **`installer_sur_nouveau_pc.bat`** (crée `backend/.venv` et installe les paquets depuis `backend/wheels` même sans internet).
3. Fais un **clic droit** sur **`autoriser_telephones_parefeu.bat`** → **Exécuter en tant qu'administrateur** (une seule fois, pour autoriser les téléphones à se connecter au port `8000`).
4. Double-clique sur **`demarrer_atelier.bat`** :
   - L'application s'ouvre automatiquement dans le navigateur à l'adresse `http://localhost:8000`.
   - La fenêtre noire affiche aussi l'adresse réseau pour les téléphones, par exemple : `http://192.168.1.24:8000`.

### Sous macOS / Linux
```bash
chmod +x demarrer_atelier.sh
./demarrer_atelier.sh
```

---

## 3. Connecter un ou plusieurs téléphones (Android & iPhone, sans internet)

Tous les téléphones partagent la **même base de données en temps réel** (une vente enregistrée sur un téléphone met immédiatement le stock à jour sur l'ordinateur et les autres téléphones).

1. **Connecter au même réseau local (2 options, sans internet nécessaire)** :
   - **Option A (Boutique avec box/routeur Wi-Fi)** : connecte le PC et tous les téléphones au même Wi-Fi, même si la box n'a pas accès à Internet.
   - **Option B (Zéro Wi-Fi sur place)** : active le **Partage de connexion (Point d'accès Wi-Fi)** sur un téléphone (même sans forfait data/internet) et connecte le PC + les autres téléphones à ce réseau.
2. **Ouvrir l'application sur chaque téléphone** :
   - Dans la barre latérale sur le PC, clique sur **« Connecter un téléphone »** pour afficher l'adresse exacte (ex. `http://192.168.1.24:8000`).
   - Ouvre **Chrome** (Android) ou **Safari** (iPhone) sur le téléphone et saisis cette adresse.
3. **Installer l'icône sur l'écran d'accueil (mode application plein écran)** :
   - **Android (Chrome)** : menu `⋮` → *Ajouter à l'écran d'accueil*.
   - **iPhone (Safari)** : bouton *Partager* → *Sur l'écran d'accueil*.

> **Résilience hors ligne sur téléphone** : si un téléphone perd momentanément la connexion Wi-Fi avec le PC, l'application bascule automatiquement en **mode lecture hors ligne** grâce au cache local pour consulter les stocks, tailles et prix, avec un bouton *Reconnecter*.

---

## 4. Sauvegarde de la base de données

Toutes les données (articles, SKU, mouvements, ventes) sont enregistrées dans un **seul fichier** :
- `backend/data/atelier_stock.db`
- Et les photos importées dans : `backend/static/uploads/`

Il suffit de copier ces deux éléments régulièrement sur une clé USB pour sauvegarder toute la boutique.
