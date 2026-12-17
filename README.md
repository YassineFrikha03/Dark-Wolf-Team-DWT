# Dark Wolf Team (DWT) & Dark Lab

Plateforme web officielle de l'organisation esport **Dark Wolf Team (DWT)** et de sa marque d'équipements **Dark Lab**.  
L'écosystème réunit au sein d'une architecture full-stack unifiée un portail compétitif et médiatique public, une boutique e-commerce couplée à un studio de personnalisation vestimentaire 3D temps réel, un studio de diffusion live et d'analyse vidéo automatisée, un espace membre gamifié (**Espace Joueur & Meute**) ainsi qu'un centre de pilotage intégral (**Admin Dashboard**).

---

## Sommaire

1. [Architecture du Projet](#1-architecture-du-projet)
2. [Fonctionnalités par Espace](#2-fonctionnalités-par-espace)
   - [Portail Public & Vitrine Esport](#21-portail-public--vitrine-esport)
   - [Boutique Dark Lab & Studio Custom 3D](#22-boutique-dark-lab--studio-custom-3d)
   - [Espace Joueur & Meute](#23-espace-joueur--meute)
   - [Admin Dashboard](#24-admin-dashboard)
3. [Modèles de Données MongoDB](#3-modèles-de-données-mongodb)
4. [Domaines de l'API REST](#4-domaines-de-lapi-rest)
5. [Stack Technique & Sécurité](#5-stack-technique--sécurité)
6. [Organisation & Références](#6-organisation--références)

---

## 1. Architecture du Projet

```text
DWT/
├── dwt-backend/                       # API REST Node.js / Express 5 & MongoDB (Mongoose)
│   ├── config/                        # Connexion MongoDB, GridFS et service SMTP Nodemailer
│   ├── controllers/                   # Logique métier (26 contrôleurs spécialisés)
│   ├── middlewares/                   # Authentification JWT, contrôle de rôles, rate-limit, Multer
│   ├── models/                        # Schémas Mongoose (29 modèles métier)
│   ├── routes/                        # Définition modulaire des routes REST (31 routeurs)
│   ├── uploads/                       # Stockage local des médias, avatars et extraits vidéo
│   ├── utils/                         # Génération de codes, règles pseudo unifié, rangs, templates email
│   └── server.js                      # Point d'entrée Express, sécurité HTTP et montage des API
│
├── dwt-frontend/                      # Application SPA React 19 + Vite + Three.js
│   ├── public/                        # Ressources statiques, modèles 3D (.glb) et textures
│   └── src/
│       ├── components/                # Composants UI, modales métier, diffuseur live, SpaceLoader
│       ├── context/                   # Contextes globaux (AuthContext, CartContext, BroadcastContext)
│       ├── customizer/                # Studio CAD 3D (scène Three.js, patron 2D, compositeur, rendu IA)
│       ├── pages/                     # Pages principales (Admin, Espace Joueur, Boutique, Login, Recrutement)
│       ├── services/                  # Client HTTP Axios et intercepteurs JWT
│       ├── styles/                    # Feuilles de style thématiques Onyx & Crimson
│       └── utils/                     # Labels stats par jeu, politique pseudo, enrichissement sponsors
│
└── website/                           # Vitrine statique autonome synchronisée avec l'API DWT
```

---

## 2. Fonctionnalités par Espace

### 2.1 Portail Public & Vitrine Esport

- **Carrousel d'Affiches Cinématiques & Intro Vidéo** : séquence d'introduction cinématique contrôlée par session et carrousel Hero connecté à MongoDB à défilement continu infini vers la droite (sans retour arrière), avec routage intelligent des actions vers chaque section ou page.
- **Annuaire Unifié des Membres (`/membres`)** : synchronisation directe avec la base de données fusionnant sans doublon les collections `Player`, `User`, `PlayerPerformance` et `Game`. Affichage des compteurs réels (Total Membres, Joueurs Officiels, Staff & Direction, Communauté Meute), filtres par catégorie et par division de jeu, recherche instantanée et fiche détaillée individuelle sans exposition des données privées.
- **Hub Sponsors & Partenaires Officiels** : bandeau défilant interactif ouvrant directement le dossier détaillé du sponsor sélectionné (présentation, avantages membres, offres et liens officiels) dans une interface dédiée fidèle à la charte graphique du site.
- **Match Center, Diffusion Live & Vote MVP** :
  - Consultation des rencontres à venir, en direct et terminées (replays complets et highlights).
  - Système de score et de statistiques dynamique adapté aux règles propres à chaque jeu (ex. score activé sur Valorant, EA Sports FC, eFootball ; mode sans score ou sans adversaire externe pour les Battle Royale, scrims internes ou sessions spéciales).
  - Vote MVP sécurisé strictement réservé aux membres ayant visionné le direct (diffuseur natif DWT ou flux externe suivi) ainsi qu'aux joueurs ayant disputé le match, avec interdiction formelle de voter pour soi-même.
- **Recrutement & Règlement Officiel (`/recrutement`)** : dépôt de candidature par jeu et rang compétitif conditionné par la lecture et l'acceptation obligatoire de la charte disciplinaire Dark Wolf Team avant toute inscription ou sélection.
- **Écosystème Médias & Communauté** : actualités esport avec compteur de lectures et mentions j'aime, compte à rebours d'événements majeurs, vitrine du palmarès, archives collector *Dark Lab Museum*, newsletter, formulaire de contact et assistant conversationnel *WolfChatbot*.
- **Connexion Unifiée** : authentification par email ou pseudo + mot de passe et OAuth (Google / Discord), redirigeant systématiquement les joueurs comme les administrateurs vers la page d'accueil tout en exposant l'accès rapide à leur espace dans l'en-tête.

### 2.2 Boutique Dark Lab & Studio Custom 3D

- **Catalogue E-Commerce (`/shop`)** : équipements officiels valorisés en dinars tunisiens (`TND`), filtrage par catégories, gestion temps réel des stocks et tailles, calcul automatique des frais de livraison et validation de codes promotionnels (publics ou assignés nominativement à certains joueurs/membres).
- **Pro CAD Studio 3D (`/custom`)** : configurateur vestimentaire temps réel propulsé par `Three.js` (maillots pro, hoodies techwear, t-shirts, casquettes, tote-bags) comprenant :
  - Patron 2D interactif synchronisé avec le rendu 3D et les décalcomanies haute définition.
  - Personnalisation des couleurs par zone, matières textiles, import d'images/logos, calques texte et flocage officiel joueur (gamertag, numéro, rôle).
  - Aperçu multi-angles et fiche technique certifiée avec capture instantanée ajoutée au panier.
- **Tunnel de Commande Sécurisé en 2 Étapes** :
  - Passage obligatoire par le formulaire d'adresse complète de livraison (adresse, complément, gouvernorat, ville/délégation, code postal, pays, mode de règlement, consignes livreur) avant toute confirmation de commande.
  - Pré-remplissage automatique des coordonnées personnelles civiles réelles du membre connecté (**Prénom**, **Nom de famille** — avec rejet explicite du pseudo/gamertag —, **Numéro de téléphone** et **Email**) depuis MongoDB et mémorisation automatique pour les commandes suivantes.

### 2.3 Espace Joueur & Meute

- **Chargement & Identité Visuelle** : écran de synchronisation initial et barre de rafraîchissement (`SpaceLoader`), modification directe en un clic de la photo de profil avec répercussion immédiate sur la fiche roster, la messagerie, la barre de navigation et l'annuaire public.
- **Politique du Pseudo Unifié** : contrôle de conformité garantissant un pseudonyme strictement identique entre l'Espace Joueur DWT, le compte Discord officiel et l'ensemble des jeux pratiqués, avec outil de synchronisation en un clic et badge de certification.
- **Convocations & Matchs (RSVP)** : réception par notification interne et par email des convocations de matchs envoyées par l'administration avec tous les détails de la rencontre, acceptation ou refus en un clic et consultation des replays intégraux.
- **Mes Performances & Highlights Privés Individuels** : espace personnel regroupant pour chaque match joué le clip vidéo individuel du joueur (généré simultanément aux highlights collectifs via FFmpeg et stocké sous GridFS/uploads), la fiche de match complète (date, adversaire éventuel, coéquipiers alignés) et un rapport de coaching détaillé structuré en **Points Forts**, **Points Faibles à Améliorer** et **Erreurs à Éviter**.
- **Quêtes Vérifiées, Activités, Pronostics & Gifts** :
  - Quêtes hebdomadaires validées exclusivement après vérification serveur réelle de l'action accomplie, check-in quotidien, quiz esport et test de réflexes.
  - Pronostics de matchs, progression XP/Points (*Cub*, *Scout*, *Hunter*, *Alpha*), classement général mensuel, classement de détermination des quêtes et suivi des **Gifts** officiels annoncés par l'administration.
- **Messagerie Multimédia** : discussions instantanées avec la direction/staff et les coéquipiers de division incluant messages texte, enregistrement de notes vocales, partage d'images et de vidéos.
- **Sécurité Email & Mot de Passe** : procédure protégée de modification d'identifiants soumise à l'approbation de l'administrateur, avec vérification par code à 6 chiffres envoyé sur l'ancien email, génération d'un nouveau mot de passe officiel par l'admin et confirmation finale par lien sécurisé envoyé sur le nouvel email.

### 2.4 Admin Dashboard

- **Pilotage Global & Analytique** : écran de chargement dédié (`SpaceLoader`), indicateurs financiers (chiffre d'affaires total, mensuel, panier moyen, courbe sur 7 jours, alertes de stock) et gestion CRUD complète des produits, catégories, commandes, codes promo, équipements Studio 3D, jeux, rosters, actualités, vidéos, affiches cinématiques, compte à rebours, sponsors et archives Museum.
- **Gestion Avancée des Matchs & Studio Live** :
  - Planification de matchs (score et adversaire optionnels selon le format) avec sélection de joueurs invités toutes divisions confondues.
  - Envoi automatique des convocations par email et notifications, suivi visuel en direct des joueurs ayant accepté (affichés en vert) ou refusé, remplacement des indisponibles, validation finale de l'équipe ou annulation du match faute d'effectif.
  - Studio de diffusion directe persistant (`NativeBroadcasterModal` & barre flottante) et moteur d'extraction automatique des temps forts concentrés sur les pics d'action (highlights publics du match + highlights et rapports privés par joueur).
- **Recrutement & Tests** : examen des candidatures, planification de sessions d'essai sur Discord, acceptation avec création automatique des accès joueur et notifications email.
- **Planification des Gifts** : création, attribution automatique ou manuelle et publication dans l'espace de chaque joueur des récompenses mensuelles destinées au **1er du classement mensuel** ainsi qu'au **1er du classement de détermination des quêtes**.
- **Sécurité & Accès** : contrôle des demandes de changement d'email ou de mot de passe vérifiées par code, génération de nouveaux mots de passe sécurisés (`DWT-XXXXXXXX`) et déclenchement de la confirmation sur la nouvelle adresse email.
- **Contrôle des Conversations & Discipline Progressive** :
  - Supervision centralisée des échanges entre membres et gestion de la charte comportementale officielle (respect mutuel, interdiction des insultes, propos déplacés et toxicité).
  - Émission et suivi d'avertissements motivés appliquant automatiquement le barème de sanctions :
    - **3 avertissements** : interdiction de participer aux tournois et aux matchs (même amicaux / scrims) pendant **1 semaine**.
    - **5 avertissements** : fermeture temporaire de l'Espace Joueur pendant **2 semaines**.
    - **7 avertissements** : exclusion définitive de l'équipe et blocage permanent du compte.

---

## 3. Modèles de Données MongoDB

| Modèle | Rôle principal dans la base de données |
|---|---|
| `User` | Compte membre/joueur/admin, coordonnées civiles (`firstName`, `lastName`, `realName`, `phone`), adresse de livraison, pseudo unifié, XP/grade Wolf Pack et état disciplinaire |
| `Player` | Fiche officielle d'un joueur du roster compétitif par division de jeu, rôle, statut titulaire/remplaçant et statistiques |
| `Game` | Divisions esport actives de l'organisation, couleurs, visuels et effectifs calculés dynamiquement |
| `Match` | Rencontres esport, convocations (`invitedPlayers`, `lineupStatus`), scores optionnels, flux live, statistiques par joueur et votes MVP |
| `Highlight` | Temps forts collectifs extraits des matchs et métadonnées vidéo associées |
| `PlayerPerformance` | Highlight vidéo privé individuel par joueur et rapport analytique complet (points forts, axes d'amélioration, erreurs à éviter) |
| `Application` | Dossiers de candidature recrutement, acceptation du règlement, créneaux de test et mot de passe généré |
| `CredentialChangeRequest` | Demandes sécurisées de changement d'email/mot de passe avec double vérification ancien/nouvel email et validation admin |
| `TeamRule` & `PlayerWarning` | Règlement officiel de l'équipe, historique des avertissements et application des paliers disciplinaires (3 / 5 / 7) |
| `GiftPlan` | Planification mensuelle des récompenses de classement général et de détermination des quêtes |
| `Mission` & `Prediction` | Quêtes hebdomadaires vérifiées par preuves d'activité serveur et pronostics sur les rencontres |
| `Product`, `Category`, `CustomGear` | Catalogue boutique Dark Lab, catégories d'articles et créations personnalisées issues du Studio 3D |
| `Order` & `Coupon` | Commandes clients avec coordonnées civiles et adresse complète obligatoires, suivi d'expédition et codes promotionnels |
| `Message` & `Notification` | Messagerie directe multimédia (texte, audio, image, vidéo) et centre de notifications temps réel |
| `Sponsor`, `Slide`, `Video`, `News` | Partenaires officiels, affiches cinématiques Hero, médiathèque vidéo et articles d'actualité |
| `Achievement`, `MuseumItem`, `Countdown` | Trophées et palmarès, pièces d'archive collector Dark Lab et compte à rebours événementiel |
| `Contact` & `Newsletter` | Demandes de contact/partenariat avec réponses staff et liste de diffusion email |

---

## 4. Domaines de l'API REST

| Préfixe de route | Responsabilité fonctionnelle |
|---|---|
| `/api/auth` | Inscription sous condition de recrutement, connexion locale & OAuth, profil, mise à jour directe d'avatar (`/avatar`) et récupération d'accès |
| `/api/players` | Gestion des rosters par jeu et annuaire public unifié de tous les membres (`/api/players/members`) |
| `/api/games` | Divisions esport et comptage dynamique en direct des joueurs et membres par jeu |
| `/api/matches` | Calendrier, invitations de joueurs, RSVP, validation d'effectif, studio live, statistiques par jeu et vote MVP |
| `/api/highlights` | Génération FFmpeg et diffusion des highlights collectifs concentrés sur les moments forts |
| `/api/performances` | Génération simultanée, streaming privé et rapports de performance individuels par joueur |
| `/api/orders` | Pré-remplissage automatique des coordonnées civiles (`/checkout-prefill`), validation d'adresse, création et suivi des commandes |
| `/api/products` & `/api/categories` | Catalogue e-commerce Dark Lab, gestion des stocks et catégories |
| `/api/coupons` | Validation et administration des codes promo globaux ou restreints à une sélection de membres |
| `/api/custom-gear` | Sauvegarde et gestion des équipements esport conçus dans le Studio Custom 3D |
| `/api/missions` & `/api/wolfpack` | Vérification serveur des quêtes, activités interactives, check-in quotidien, rangs et badges |
| `/api/predictions` | Enregistrement des pronostics de matchs et calcul du classement saisonnier/mensuel |
| `/api/gifts` | Planification, calcul des lauréats mensuels, publication dans les espaces joueurs et réclamation des gifts |
| `/api/credential-requests` | Double vérification email et validation administrative des changements d'email et de mot de passe |
| `/api/moderation` | Charte officielle, supervision des conversations par l'admin, avertissements et sanctions automatiques |
| `/api/messages` & `/api/notifications` | Messagerie interne multimédia et alertes temps réel joueur/admin |
| `/api/applications` | Dépôt de candidatures, convocation aux tests de sélection et intégration des recrues |
| `/api/sponsors`, `/api/slides`, `/api/videos` | Gestion des partenaires officiels, des affiches cinématiques et des contenus vidéo |
| `/api/news`, `/api/museum`, `/api/achievements` | Articles d'actualité, archives Museum et palmarès esport |
| `/api/countdown`, `/api/contact`, `/api/newsletter` | Événements à compte à rebours, support contact et campagnes newsletter |
| `/api/stats` & `/api/upload` | Indicateurs globaux en direct et téléversement sécurisé de fichiers images, audio, vidéos et modèles 3D |

---

## 5. Stack Technique & Sécurité

- **Frontend** : React 19, Vite 8, React Router 7, Three.js (WebGL / DecalGeometry / GLTF), Axios, Lucide React, CSS personnalisé thématique Onyx & Crimson.
- **Backend** : Node.js, Express 5, Mongoose 9 (MongoDB & GridFS), FFmpeg (`ffmpeg-static`) pour le découpage vidéo automatisé des highlights collectifs et individuels, Multer pour la gestion des médias, Nodemailer pour les notifications transactionnelles HTML.
- **Sécurité & Gouvernance** :
  - Authentification JWT à expiration contrôlée et surveillance d'inactivité côté client, hachage `bcryptjs`, en-têtes HTTP sécurisés (`helmet`), filtrage CORS et limitation de débit (`express-rate-limit`).
  - Contrôle d'accès granulaire par rôles (`user`, `player`, `moderator`, `admin`), protection des flux privés, validation serveur des preuves d'activité et application automatique des restrictions disciplinaires.

---

## 6. Organisation & Références

- **Organisation** : Dark Wolf Team (DWT) — Division Esport & Dark Lab
- **Dépôt GitHub** : [https://github.com/YassineFrikha03/Dark-Wolf-Team-DWT.git](https://github.com/YassineFrikha03/Dark-Wolf-Team-DWT.git)
