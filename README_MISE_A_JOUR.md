# Quinquennat — Application Native Tauri v2 (Rust) & Mises à Jour

## 1. Exécutable standalone léger (Rust + WebView2)
Le jeu est compilé en application Windows native **Tauri v2** (~3 Mo pour l'installateur NSIS, ~12 Mo pour l'exécutable non compressé).
Après build (`npm run tauri:build`), les exécutables se trouvent dans :
- **Installateur Windows (NSIS)** : `src-tauri\target\release\bundle\nsis\Quinquennat_X.Y.Z_x64-setup.exe`
- **Exécutable direct** : `src-tauri\target\release\quinquennat.exe`

Vos sauvegardes, Codex, défis et records sont stockés localement dans le profil WebView2 utilisateur (`%LOCALAPPDATA%\fr.quinquennat.game`) et conservés entre les mises à jour.

## 2. Activer les mises à jour automatiques en ligne (GitHub Releases)
Le plugin `tauri-plugin-updater` est compilé dans le binaire Rust et câblé dans l'écran titre. Pour activer les mises à jour automatiques en ligne :
1. Générez une paire de clés de signature **en dehors du dépôt** :
   ```powershell
   npx tauri signer generate -w "$env:USERPROFILE\.tauri\quinquennat.key"
   ```
   > **SÉCURITÉ** : ne commitez **jamais** le fichier privé `quinquennat.key` dans Git/GitHub (seule la clé publique `.pub` va dans `tauri.conf.json`).
2. Dans `src-tauri\tauri.conf.json` :
   - Passez `"createUpdaterArtifacts": true`.
   - Renseignez `"plugins.updater.pubkey"` avec le contenu du fichier `.pub` généré.
   - Renseignez `"plugins.updater.endpoints"` avec `["https://github.com/VOTRE_PSEUDO/quinquennat/releases/latest/download/latest.json"]` (HTTPS obligatoire).
3. À chaque nouvelle version, incrémentez `"version"` dans `package.json`, `src-tauri\tauri.conf.json` et `src-tauri\Cargo.toml`, synchronisez `package-lock.json` (`npm install --package-lock-only`), puis buildez et publiez l'installateur + `latest.json` sur GitHub Releases.

## 3. Mise à jour locale (sans GitHub)
Lancez simplement `npm run tauri:build` puis exécutez le nouvel installateur `Quinquennat_X.Y.Z_x64-setup.exe`.
