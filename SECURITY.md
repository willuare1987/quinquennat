# Politique de sécurité — Quinquennat

## Garanties de sécurité & vie privée
- **100 % hors-ligne par défaut** : aucune télémétrie, aucun traceur, aucune requête vers des CDN ou serveurs de polices externes (polices `@fontsource` embarquées localement).
- **CSP stricte** dans `src-tauri/tauri.conf.json` (`default-src 'self'`, `script-src 'self'`, `connect-src 'self'`, `object-src 'none'`, `base-uri 'none'`, `frame-ancestors 'none'`).
- **Moindre privilège Tauri v2** (`src-tauri/capabilities/default.json`) : seules les permissions strictement nécessaires sont accordées (`core:app:allow-version`, `process:allow-restart`, `updater:allow-check`, `updater:allow-download`, `updater:allow-install`).
- **Sauvegardes locales validées** : `localStorage` est validé strictement au chargement (`src/store/gameStore.ts`), sans `eval`, sans `dangerouslySetInnerHTML`, et protégé par un `ErrorBoundary` React.

## Gestion des clés de signature (Updater)
- Ne commitez **jamais** de clé privée Minisign (`*.key`, `*.pem`, `.env`, `*.sig`).
- Pour publier des mises à jour signées via GitHub Actions, stockez la clé privée uniquement dans les *Secrets* du dépôt (`TAURI_SIGNING_PRIVATE_KEY`).
- Si vous forkez le dépôt, générez votre propre paire de clés et remplacez `plugins.updater.pubkey` et `plugins.updater.endpoints` dans `src-tauri/tauri.conf.json`.

## Signaler une vulnérabilité
Ouvrez un rapport privé via l'onglet *Security Advisories* du dépôt GitHub en incluant :
1. La version concernée (`package.json` / écran titre).
2. Les étapes minimales de reproduction.
3. L'impact estimé.

Merci de ne pas publier publiquement de faille exploitable avant qu'un correctif soit disponible.
