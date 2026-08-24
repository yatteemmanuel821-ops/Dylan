# Déploiement de MANOUCHE CHAT sur Vercel

## Diagnostic de l’erreur actuelle

Le déploiement `manoucheapp.vercel.app` sert bien l’interface React, mais l’API de connexion `POST /api/trpc/profile.register` retournait **HTTP 405**. La cause était la réécriture globale déclarée dans `vercel.json` : toutes les routes, y compris `/api/trpc/*`, étaient redirigées vers `index.html`. Le client tRPC attendait du JSON et recevait une réponse vide ou HTML, d’où l’erreur **`Unexpected end of JSON input`**.

Le correctif ajoute `api/trpc/[...trpc].ts`, une fonction serverless Vercel fondée sur l’adaptateur HTTP tRPC. La réécriture SPA exclut désormais `/api/*`, qui atteint donc la fonction API au lieu de `index.html`.

## Variables du projet actuel

| Variable | Requise | Rôle | À renseigner dans Vercel ? |
|---|---:|---|---|
| `DATABASE_URL` | Oui après exposition de l’API | Chaîne de connexion **MySQL/TiDB** lue par Drizzle et `mysql2`. | Oui, avec une base MySQL/TiDB compatible. |
| `JWT_SECRET` | Recommandée | Secret de cookie de la couche d’authentification du socle. | Oui, valeur aléatoire longue uniquement côté serveur. |
| `BUILT_IN_FORGE_API_URL` | Oui pour images, audios et transcription dans le code actuel | API de stockage et de transcription propre à Manus. | Non : cette valeur est fournie par Manus et ne doit pas être inventée dans Vercel. |
| `BUILT_IN_FORGE_API_KEY` | Oui pour images, audios et transcription dans le code actuel | Clé serveur propre à Manus pour les services Forge. | Non : indisponible hors de Manus sans migration des services. |
| `VITE_APP_ID` | Optionnelle ici | Paramètre de l’authentification Manus du socle. | Seulement si l’authentification Manus est conservée. |
| `OAUTH_SERVER_URL` | Optionnelle ici | Serveur OAuth Manus du socle. | Seulement si l’authentification Manus est conservée. |
| `OWNER_OPEN_ID` | Optionnelle ici | Identification du propriétaire dans le socle Manus. | Seulement si les fonctions Manus associées sont conservées. |

`NODE_ENV=production` est déjà fixé par Vercel en production. Les variables `VITE_ANALYTICS_ENDPOINT` et `VITE_ANALYTICS_WEBSITE_ID` ne sont nécessaires que si l’analytique Manus est maintenue.

## À propos de Supabase

Cette version de MANOUCHE CHAT **n’utilise pas Supabase**. Elle utilise MySQL/TiDB (`drizzle-orm/mysql2`) et les services de stockage/transcription Manus. Il ne faut donc pas renseigner des variables Supabase en espérant réparer cette version : une URL PostgreSQL Supabase n’est pas compatible avec le pilote MySQL du code actuel.

Après une migration explicite vers Supabase, les variables cibles seraient les suivantes :

| Variable Supabase | Exposition | Usage prévu après migration |
|---|---|---|
| `SUPABASE_URL` | Serveur et, si nécessaire, client | URL du projet Supabase. |
| `SUPABASE_ANON_KEY` | Peut être exposée au client | Accès public contrôlé par les politiques RLS. |
| `SUPABASE_SERVICE_ROLE_KEY` | Serveur uniquement | Opérations privilégiées ; ne jamais préfixer par `VITE_`. |
| `DATABASE_URL` | Serveur uniquement | URL PostgreSQL directe/pooler une fois Drizzle migré vers `drizzle-orm/postgres-js` ou équivalent. |

## Correctif Vercel nécessaire

Pour rendre ce projet fonctionnel sur Vercel, il faut effectuer deux adaptations complémentaires :

1. Configurer les variables MySQL/TiDB et d’authentification nécessaires dans Vercel, puis redéployer pour activer la fonction `api/trpc/[...trpc].ts`.
2. Remplacer les services Manus non disponibles sur Vercel par Supabase Storage et un service de transcription compatible, puis migrer la base de MySQL/TiDB vers PostgreSQL si Supabase Database est retenu.

En attendant cette migration, utilisez le déploiement Manus : les variables et le serveur requis y sont déjà provisionnés.
