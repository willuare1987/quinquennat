<p align="center">
  <img src="docs/banner.png" alt="Quinquennat — Simulation politique & économique" width="100%" />
</p>

<p align="center">
  <img src="public/icon.png" alt="Logo Quinquennat" width="56" height="56" />
</p>

<h1 align="center">Quinquennat</h1>

<p align="center">
  <strong>Simulation politique et économique temps réel</strong> — Pilotez 10 ans de réformes en France, affrontez l'élection de l'An 5, arbitrez entre 4 doctrines et tenez Matignon face aux 18 régions, au Sénat et aux marchés.
</p>

<p align="center">
  <code>v0.5.0</code> · <code>MIT</code> · <code>Tauri v2 · Rust</code> · <code>React 19 · TypeScript</code> · <code>100 % Hors-Ligne</code>
</p>

---

## Aperçu

<p align="center">
  <img src="docs/screenshots/title-screen.png" alt="Écran d'accueil Tactique Contemporain — Quinquennat" width="100%" />
</p>

| Carte interactive & Dossier régional | Journal Officiel — Arbre de réformes |
| :---: | :---: |
| <img src="docs/screenshots/gameplay-map.png" alt="Carte IGN des 18 régions et Dossier Régional" width="100%" /> | <img src="docs/screenshots/reforms-panel.png" alt="Journal Officiel — 46 réformes et synergies" width="100%" /> |

---

## Fonctionnalités clés

- **Carte officielle IGN interactive** : 13 régions métropolitaines + Corse + 5 DROM, 5 calques choroplèthes (`Tension`, `Chômage`, `Croissance`, `Services`, `Tech`), contagion des grèves et des essors, corridors économiques et projets préfectoraux directs.
- **46 réformes, 11 synergies & 6 catastrophes réversibles** : 4 voies doctrinales (*Social*, *Libéral*, *Tech & Industrie*, *Énergie & Rupture UE*), *Institutions & Constitution* et *Stabilisateurs*, avec amendements parlementaires, référendums et motions de censure en direct (hémicycle de 577 sièges).
- **Dossiers Retraites & État** : 9 leviers Retraites avec projection budgétaire sur 10 ans, dérive démographique et arbitrage bureaucratie / métiers de terrain (hôpital, école, police, justice).
- **8 scénarios jouables + Défi Hebdomadaire** : 5 contextes actuels (`2026–2027`), 3 scénarios historiques/uchroniques (`1981`, `2008`, `2040`), un **Défi Hebdo** à seed fixe et 4 mutateurs de rejouabilité.
- **Banc d'Essai 10 ans** : comparez votre mandat à 5 programmes de référence ou composez un programme libre (`T1`/`T2`/`T3`, gestion des prérequis et conflits).
- **La Gazette de Matignon** : crises d'actualité en format journal avec choix exclusifs débloqués par vos réformes et conseillers.
- **Application desktop native & 100 % hors-ligne** : compilée avec Tauri v2 (Rust + WebView2), polices embarquées localement (`@fontsource`), zéro télémétrie, sauvegardes stockées uniquement en local.

---

## Prérequis

- **Node.js ≥ 20** et `npm`
- Pour compiler l'application desktop native Windows : **Rust** (`rustup`) + **Visual Studio 2022 Build Tools** (`VCTools`)

## Commandes

```bash
npm install          # Installer les dépendances
npm run dev          # Lancer le serveur de développement (port 5173 strict)
npm test             # Exécuter la suite de tests Vitest (21 tests d'équilibrage & régression)
npm run build        # Compiler TypeScript + bundle de production Vite
npm run tauri:dev    # Lancer l'application desktop Tauri en développement
npm run tauri:build  # Produire quinquennat.exe et l'installateur NSIS
```

---

## Architecture

```text
src/
├── data/          # Données INSEE 2025–2026, géométrie IGN, réformes, combos, crises, scénarios
├── engine/        # Moteur de simulation pur TypeScript (simulation, actions, benchmarks, rng)
├── store/         # État global Zustand + validation stricte localStorage
├── components/    # Interface React 19 + Tailwind CSS v4 (design system Tactique Contemporain)
├── audio/         # Synthèse Web Audio API locale (sans fichiers audio externes)
└── lib/           # Intégration Tauri updater (désactivée en local par défaut)
src-tauri/         # Enveloppe native Rust Tauri v2 (CSP stricte, permissions minimales)
tests/             # Suite de tests Vitest
docs/              # Bannière Social Preview & captures d'écran
```

---

## Sécurité & Vie privée

- **CSP stricte** (`default-src 'self'`, `script-src 'self'`, `connect-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`).
- **Moindre privilège Tauri v2** : uniquement 5 permissions sur la fenêtre `main`.
- **Zéro réseau au runtime** : aucune requête vers un CDN, aucun serveur de polices externe, aucune télémétrie.
- **Validation stricte des sauvegardes** + `ErrorBoundary` React + `dependabot.yml` (npm & Cargo).

Détails complets : [SECURITY.md](./SECURITY.md) · Packaging & mises à jour : [README_MISE_A_JOUR.md](./README_MISE_A_JOUR.md) · Licence : [LICENSE](./LICENSE) (**MIT**).

---

> **Avertissement** : *Quinquennat* est une œuvre de simulation ludique et satirique. Les modèles macroéconomiques sont volontairement simplifiés pour le jeu et ne constituent ni une prédiction économique ni une prise de position partisane. Aucun nom de personnalité politique réelle n'est codé en dur.
