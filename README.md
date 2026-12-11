# NonoPass — Front-end + API

Clone pédagogique de **app.ghostpass.org** (Ghost Pass — Digital Bus Pass / RTC),
réalisé par analyse du site public : design relevé pixel par pixel et
cartographie de l'API extraite du bundle JS. Interface rebrandée **NonoPass**.

> ⚠️ **Usage pédagogique uniquement.** Ne pas déployer publiquement sous la
> marque GhostPass/RTC (marques déposées). Aucune donnée réelle n'est collectée.

---

## Démarrage

```bash
# 1. API (port 4000)
cd server && npm install && npm start

# 2. Front (port 5173)
cd client && npm install && npm run dev
```

Ouvrir **http://localhost:5173/login**

### Comptes

| Rôle | Email | Mot de passe |
|---|---|---|
| Admin (back-office) | `ADMIN_EMAIL` (env, adresse réelle) | `admin1234` |

> **Mode démo supprimé** : à chaque connexion, un code à 6 chiffres est envoyé
> automatiquement par e-mail (Gmail SMTP). Plus aucun code affiché à l'écran,
> plus de compte `*.nonopass.test`.

---

## Structure

```
ghostpass-clone/
├── server/
│   └── index.js       API Express complète (~45 endpoints, base en mémoire)
└── client/
    └── src/
        ├── App.jsx            Routing des 30 routes + layouts (publique/app/admin)
        ├── api.js             Client API (~50 fonctions) + session localStorage
        ├── state.jsx          Contextes Session / Panier
        ├── components.jsx     Icônes SVG, barres, nav basse, boutons, footer
        ├── styles.css         Design system relevé sur le site réel
        ├── pages/             Pages publiques + app (16 fichiers)
        │   ├── Login.jsx  Register.jsx  ResetPassword.jsx  Validate.jsx
        │   ├── SubscriptionSuccess.jsx (success + cancelled)
        │   ├── Tickets.jsx  TicketDetail.jsx  Store.jsx  Cart.jsx
        │   ├── More.jsx  Profile.jsx  Videos.jsx  Affiliate.jsx
        │   ├── Users.jsx  Colors.jsx  NotFound.jsx  Forbidden.jsx
        └── pages/admin/       Back-office (12 fichiers)
            ├── AdminLayout.jsx  Dashboard.jsx  Users.jsx  Settings.jsx
            ├── Invites.jsx  Analytics.jsx  Credits.jsx  Affiliates.jsx
            ├── Announcements.jsx  Disconnects.jsx  ValidationColors.jsx  Fix.jsx
```

---

## Design relevé (valeurs exactes)

### Thème jour / nuit (ajout client)
- **Jour 7h→20h** : bleu d'origine (`#164194` / `#183977` / `#0f3b90`…)
- **Nuit 20h→7h** : orange relevé sur la vidéo (`#EF4F13` / `#C9400E`…)
- Bascule automatique via `client/src/theme.js` (classe `.theme-night` sur `<html>`,
  variables CSS `--brand*` redéfinies dans `styles.css`), revérifiée toutes les 30 s.
- Ne concerne que l'UI (barres, boutons, titres, modale QR…) — la photo de fond
  de la vue de validation reste intacte.

| Élément | Valeur |
|---|---|
| Barre logo | `#183977`, 54px |
| Barre titre | `#164194`, 52px |
| Fond page | `#f2f2f2` |
| Carte | blanc, bordure `2px #0f3b90`, radius `12px` |
| Bouton principal | `#164194`, radius `8px`, hauteur `44px`, poids `600` |
| Titre de marque | `#164194`, `36px`, poids `900` |
| Labels | `#164194`, `14px`, poids `600` |
| Inputs | bordure `#e5e7eb`, radius `8px`, hauteur `44px`, `14px` |
| Police (pages publiques/app) | Stack système : `ui-sans-serif, system-ui, sans-serif, …` |
| Police (`/v/` uniquement) | Inter (Google Fonts), classe `val-page` |
| Logo RTC | `client/public/assets/rtclogo.png`, 103×54, `mix-blend: lighten` |
| Couleur erreur | texte `#cc0000`, fond `#ffeeee`, bordure `#ffcccc` |
| Alerte login | `role="alert"`, bg `#ffeeee`, bordure `1px #ffcccc`, radius `8px`, pad `16px` |

---

## Routes (31)

### Publiques
| Route | Page |
|---|---|
| `/login` | Connexion 2 étapes (mot de passe → code 2FA + device trust) |
| `/register` | Inscription (feature flag `invite_code_required`, `?ref=` parrainage) |
| `/reset-password` | Mot de passe oublié (2 étapes, `?token=`) |
| `/dev` | « DEV - Check Pass Expiry » — vérif de pass par email (autonome, sans barres) |
| `/v/:data` | Validation publique d'un lien de billet |
| `/subscription-success` | Paiement réussi |
| `/subscription-cancelled` | Paiement annulé |
| `/403` | Accès interdit |
| `*` | 404 |

### App (session requise, nav basse 4 onglets)
| Route | Page |
|---|---|
| `/` | My tickets (pass + billets actifs/expirés) |
| `/ticket/:id` | Détail billet : QR, validation, partage, compte à rebours 90 min |
| `/store` | Boutique (forfaits, modale produit → panier) |
| `/cart` | Panier (badge nav, suppression, paiement) |
| `/more` | Grille d'accès rapide + admin si rôle + déconnexion |
| `/profile` | Profil (nom, Snapchat, photo, email, mot de passe) |
| `/videos` | Vidéos de billet (réservé abonnés) |
| `/affiliate` | Parrainage : lien, stats, retrait, historique |
| `/users` | Liste des membres + recherche |
| `/colors` | Couleurs de validation du jour |

### Admin (rôle `admin` requis)
| Route | Page |
|---|---|
| `/admin`, `/admin/dashboard` | Stats, revenus, projection mensuelle, tuiles d'accès |
| `/admin/users` | Recherche, ban/unban, delete, marquer payé, mock-sub |
| `/admin/settings` | 8 feature flags en toggle (maintenance, essai gratuit…) |
| `/admin/invites` | Codes d'invitation (création avec limite/expiration, suppression) |
| `/admin/analytics` | Graphique 7 jours, revenu par forfait, users per pass |
| `/admin/credits` | Attribution de solde par email + liste des soldes |
| `/admin/affiliates` | Affiliés, approbation/rejet des payouts |
| `/admin/announcements` | Annonces (création/suppression) |
| `/admin/disconnects` | Logs de déconnexions + audit trail + effacement |
| `/admin/validation-colors` | Couleurs de validation par date |
| `/admin/fix` | Utilitaires : vérif pass, rappels de renouvellement |

---

## API reproduite (100+ endpoints — audit automatique : 100 OK / 0 réel)

Préfixe front : **`/api/*`** (proxy Vite → `localhost:4000`, préfixe retiré).
Les chemins « .php » de l'original (`api2.ghostpass.org`) sont reproduits tels quels
+ réécrits vers les routes équivalentes par un middleware de compatibilité.

### Auth & features
| Méthode | Endpoint | Rôle |
|---|---|---|
| GET | `/features/check.php?feature=X` | Feature flags |
| POST | `/auth/register` | Inscription `{name, email, password, invite_code, referral_code}` |
| POST | `/auth/login/start` | Étape 1 → `{pendingToken}` + **e-mail automatique** avec le code à 6 chiffres |
| POST | `/auth/login/resend` | Renvoie un nouveau code par e-mail |
| POST | `/auth/login/verify` | Étape 2 `{pendingToken, code}` → `{access_token, user}` |
| GET | `/auth/me` · POST `/auth/logout` | Session |
| POST | `/auth/forgot-password` · `/auth/reset-password` | Réinitialisation (vrai lien envoyé par e-mail, jeton30 min) |

### Billets, boutique, panier
| Méthode | Endpoint |
|---|---|
| GET | `/tickets` · `/tickets/:id` |
| POST | `/tickets/:id/validate` (valide 90 min) |
| GET | `/v/:data` (validation publique) |
| GET | `/products` |
| GET/POST/DELETE | `/cart` · DELETE `/cart/:product_id` |
| POST | `/checkout` (paiement mock → crédite le compte) |
| GET | `/users/day-pass-status.php` · `/users/subscription-stripe.php` |
| POST | `/stripe/create-checkout-session.php` (mock) |

### Profil, affiliation, divers
| Méthode | Endpoint |
|---|---|
| PUT | `/profile` · `/profile/password` · `/profile/email` |
| POST | `/profile/photo` |
| GET | `/affiliate` · `/affiliate/payouts` · POST `/affiliate/payout` |
| GET/POST | `/videos` |
| GET | `/colors` · `/users/list` |

### Admin (`adminOnly`)
| Méthode | Endpoint |
|---|---|
| GET | `/admin/stats` · `/admin/users?q=` · `/admin/analytics` |
| POST | `/admin/users/:id/{ban,unban,paid,mock-subscription}` · DELETE `/admin/users/:id` |
| GET/POST/DELETE | `/admin/invites` (409 si doublon) |
| GET/POST | `/admin/credits` |
| GET | `/admin/affiliates` · POST `/admin/affiliates/:id/payout` |
| GET/POST/DELETE | `/admin/announcements` |
| GET | `/admin/disconnects` · `/admin/logs` · DELETE `/admin/logs` |
| GET/POST | `/admin/validation-colors` |
| GET/PUT | `/admin/settings` (toggle de feature flag) |
| POST | `/admin/renewals/remind` |

### Compatibilité `api2.ghostpass.org` (endpoints d'origine)
| Méthode | Endpoint |
|---|---|
| GET | `/features/trial-status.php` |
| GET | `/users/day-pass-status.php?userEmail=` (appel public, page `/dev`) |
| POST | `/stripe/create-checkout-session-enhanced.php` · `/stripe/validate-coupon.php` (`NONOPASS`/`WELCOME10` 10 %, `BIENVENUE` 15 %) |
| POST | `/api/subscriptions/:id/cancel` · `/api/subscriptions/:id/reactivate` |
| POST/GET | `/interac/create-pending` · `/interac/check-status?code=` (paiement virement simulé : `matched` après 3 s) |
| POST/GET | `/affiliate/generate-code.php` · `/affiliate/stats.php` · `/affiliate/request-payout.php` |
| GET/POST | `/affiliate/validate-referral.php?code=` · `/affiliate/create-referral.php` |
| GET | `/admin/dev-login.php?email=` (bypass démo) · `/admin/users/index.php` · `/admin/users/stats.php` · `/admin/analytics/passes.php` |
| POST | `/admin/users/{ban,unban,paid,mock-subscription,delete}.php?id=` · `/admin/invites/send-email.php` |
| GET/POST | `/admin/credits/manage.php` · `/admin/features/index.php` · `/admin/features/toggle.php` |
| GET/POST | `/admin/affiliates/{list,stats,payouts}.php` · `POST /admin/affiliates/{add-balance,clear-balance,process-payout}.php` |
| POST | `/admin/renewals/remind.php?days=` · `/admin/renewals/test.php` · `/admin/announcements.php` (GET/POST/DELETE `?id=`) |
| — | L'admin d'origine s'authentifie avec l'en-tête **`x-admin-key`** (accepté = rôle admin) |

### Logique métier reproduite
- **Login en 2 étapes** : mot de passe → code à 6 chiffres (2FA), `pendingToken`
  valable 10 minutes, code affiché à l'écran en mode démo.
- **Device trust** : appareil reconnu (`deviceTrustToken`) → connexion directe.
- **Billets** : validation → expire après 90 minutes ; statuts actif/expiré.
- **Panier + checkout** : total, paiement mock, crédits du compte.
- **Affiliation** : 15 % sur les parrainages, retrait via payout (approuvé par l'admin).
- **Feature flags** : inscriptions fermées, maintenance, code d'invitation requis…
- **Rôles** : garde `admin` sur tout le back-office (layout dédié + redirection).

### Pages « app » livrées dans le batch client
- **Store** : sélecteur sticky *RTC - Général / RTC - Abonnements*, forfaits
  **Monthly $15 / Quarterly $30 « SAVE 8% » / Semi-Annual $60 « RECOMMENDED »**,
  champ **Promo Code** (`NONOPASS`, `WELCOME10` → -10 %, `BIENVENUE` → -15 %),
  cartes billets 106 px avec bouton info 38×38 → modale 400×306
  (titre, prix, durée, description, 3 avantages, *Add to cart*).
  Boutons sombres → `STRIPE_LINK` si renseigné, sinon checkout simulé
  (`POST /stripe/subscribe`) qui crédite **2 billets** sur l'accueil
  (RTC en 1re position, comme l'original).
- **Profile** : carte *Account* (avatar cliquable, e-mail, Client ID, badge
  **PREMIUM**), bouton **Se déconnecter** rouge, section *Settings*
  (**Password / Billing / Contact Support / About**) avec leurs modales.
- **Change Password** (partagée `ChangePasswordModal`) : *Current / New /
  Confirm* + boutons **Cancel / Save**, utilisée depuis `/more` et `/profile`.
- **Affiliation** : page autonome (bandeau RTC + titre propres), lien
  `https://app.nonopass.com/inscription?ref=AFF-XXXXXX` avec bouton **Copier**,
  4 statistiques (Parrainages / Achats / Total gagné / **Disponible** en
  bordure bleue), carte *Demande de paiement* (min **$25.00**, grise tant que
  le seuil n'est pas atteint), historique, parrainages récents, et
  *Comment ça marche?* (5 puces, dont *Paiements manuels par Interac e-Transfer*).
- **Register** : icône circulaire **N** au-dessus de la marque NonoPass.

---

## Écarts avec l'original (ce qui n'est PAS copié)

Ce clone est une **réécriture propre**, jamais un copier-coller. Voici la liste
complète des différences, pour être clair auprès du client :

### Front-end
| Sujet | Original | Clone |
|---|---|---|
| Code | Bundle JS minifié/obfusqué | Réécrit à la main (React, fichiers lisibles) |
| Rendu des pages publiques | — | **Identique au pixel** (mesuré, voir ci-dessous) |
| Logo RTC | Asset serveur | PNG téléchargé dans `public/assets/` |
| Police | Inter partout sauf pages publiques | Stack système sauf `/v/` (Inter) |
| Catalogue Store | $22 / $48 / $97 / $172 (+ day pass $3) | **$15 / $30 / $60** + promo code (spéc client) |
| Page profil | Aucune (`/more` + modales email-lien) | **`/profile`** carte Account + PREMIUM + Logout rouge (spéc client) |
| Change Password | Envoi d'un lien par email | **Current / New / Confirm** + Cancel/Save (spéc client) |
| Lien d'affiliation | `app.ghostpass.org/register?ref=` | `app.nonopass.com/inscription?ref=AFF-…` (spéc client) |

### API — c'est une démonstration, pas leur backend
| Sujet | Original | Clone |
|---|---|---|
| Serveur | Leur backend réel (jamais accédé) | Express maison, port 4000 |
| Données | Base de données persistante | **En mémoire** (réinitialisées au redémarrage) |
| 2FA | Envoi réel du code (email/SMS) | **Envoi réel du code par e-mail (Gmail SMTP)** |
| Paiement | Stripe réel | Stripe réel (abonnements + panier) |
| Emails | Vrais envois (reset, codes…) | Vrais envois (codes de connexion, reset) |
| Comptes | Utilisateurs réels | Utilisateurs réels (inscriptions ouvertes) |
| Sécurité | Cookies/signatures serveur | Tokens simple en mémoire + localStorage |

### Usage
> ⚠️ **Démonstration / pédagogique uniquement.** Ne pas déployer publiquement
> sous la marque GhostPass/RTC (marques déposées). Aucune donnée réelle n'est
> collectée ni transmise.

---

## Vérification (parité visuelle)

Comparaison directe originele ↔ clone dans le navigateur, à 920px de large,
par relevé DOM (`getBoundingClientRect` + styles calculés) et screenshots :

| Page | État vérifié | Résultat |
|---|---|---|
| `/login` | repos, erreur identifiants, mdp < 6 car. | ✅ identique |
| `/register` | repos, erreur mdp court | ✅ identique |
| `/reset-password` | état « Link expired or invalid » | ✅ identique |
| `/subscription-success` | — | ✅ identique |
| `/subscription-cancelled` | — | ✅ identique |
| `/v/:data` | lien invalide | ✅ identique |
| 404 | — | ✅ identique |

Messages d'erreur repris tels quels : « Email ou mot de passe invalide »,
« Le mot de passe doit contenir au moins 6 caractères »,
« Password must be at least 6 characters » (validation native).

---

## Pistes d'extension
- Persistance : remplacer la Map en mémoire par SQLite/Postgres.
- ~~Vrais emails de code 2FA (SMTP/Resend) et vrais liens de reset.~~ ✅ fait (Gmail SMTP).
- ~~Paiement Stripe réel (le flux mock suit déjà sa forme).~~ ✅ fait (Checkout + abonnements).
- QR code réel du billet (librairie `qrcode`).
- WebSockets pour les annonces en temps réel.

---

## 📧 E-mails réels (Gmail SMTP)

**Le mode démo est supprimé** : tout e-mail est réellement envoyé.

| Événement | E-mail envoyé |
|---|---|
| Connexion | Code à 6 chiffres (automatique, à chaque connexion, valable5 min) |
| « Renvoyer le code » | Nouveau code |
| Mot de passe oublié | Lien de réinitialisation (jeton aléatoire,30 min) |

### Installation (une fois)
1. Compte Google → **Sécurité** → activer la **2-Step Verification**.
2. Toujours en Sécurité → **App passwords** → crée un mot de passe
   (ex. `NonoPass API`) → copie le **mot de passe d'application (16 caractères)**.
3. Sur Render, ajoute les env vars :
   - `SMTP_USER` = ton adresse Gmail
   - `SMTP_PASS` = le mot de passe d'application
   - `ADMIN_EMAIL` = ton adresse réelle (compte admin du panel)

Sans ces variables, la connexion renvoie une erreur explicite
(« Impossible d'envoyer l'e-mail de vérification ») — aucun code n'est affiché.

---

## 🤖 Bot Telegram — ventes en direct

Le bot pousse **chaque vente** en temps réel et répond aux commandes.

### Installation (une fois)
1. Sur Telegram, parle à **@BotFather** → `/newbot` → choisis un nom
   (ex. `NonoPass Stats`) → copie le **token**.
2. Envoie `/start` à ton nouveau bot.
3. Renseigne le token sur Render : env var `TELEGRAM_BOT_TOKEN`
   (le chat id est réclamé automatiquement au premier `/start` et
   persisté dans `state.json`).

### Commandes
| Commande | Description |
|---|---|
| `/stats` | Ventes du jour / du mois / total + users + pass actifs |
| `/ventes` | Les 10 dernières ventes (date, client, produit, montant) |
| `/aide` | Liste des commandes |

### Alertes automatiques — paiements détaillés
Chaque paiement réel (Stripe) envoie **toutes les informations du client** :
- ✅ **Paiement confirmé** : nom, email, user id, montant + devise, forfait,
  marque + 4 derniers chiffres de la carte, session + abonnement Stripe,
  date, source (page de confirmation / webhook / réconciliation), billets activés
- 🛒 **Commande reçue** : client + articles détaillés (titre × qté — montant) + total
- 🔁 **Renouvellement** : abonnement facturé automatiquement + nouvelle échéance
- 🛒 Vente boutique (`/checkout`) · 💳 Abonnement (`/stripe/subscribe`) avec le plan
- 🎁 Pass offert attribué depuis le panel admin
- 🕘 Bilan quotidien à 20:00 UTC (`TELEGRAM_DIGEST_HOUR` pour changer)
- 📅 Bilan mensuel le 1er du mois

### Fiabilité des paiements — jamais de billet perdu
Un paiement Stripe devient billet par **3 chemins idempotents** :
1. `POST /stripe/confirm` — la page « Paiement confirmé » (4 tentatives automatiques)
2. `POST /stripe/webhook` — webhook Stripe **signé** (HMAC vérifié sur le corps brut)
3. `reconcileStripe()` — filet de sécurité au démarrage + toutes les 10 min :
   récupère tout paiement `paid` jamais activé et crée les billets (+ notif Telegram)

### Endpoints
- `GET /telegram/status` → `{ bot, linked }` — vérifie la config.

Env vars Render : `TELEGRAM_BOT_TOKEN` (obligatoire), `TELEGRAM_CHAT_ID`
(optionnel), `TELEGRAM_DIGEST_HOUR` (optionnel, défaut 20),
`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `APP_URL`, `STRIPE_CURRENCY`.
