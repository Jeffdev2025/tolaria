# Tolaria — Analyse, 67 fonctionnalités à haute valeur ajoutée & stratégie de fork

*Analyse du repo [refactoringhq/tolaria](https://github.com/refactoringhq/tolaria) — juillet 2026*

---

## 1. Analyse du projet

### Ce qu'est Tolaria

Application desktop (macOS / Windows / Linux) de gestion de bases de connaissances en markdown, construite avec **Tauri 2 + React 19 + TypeScript** (frontend) et **Rust** (backend). Créée par Luca Rossi (newsletter Refactoring, ~200k abonnés). Licence **AGPL-3.0**.

**Principes fondateurs** (importants pour ne pas les casser dans le fork) :

- **Files-first** : le vault est un dossier de fichiers markdown + frontmatter YAML. Le filesystem est la source de vérité unique ; cache et état React sont toujours reconstructibles.
- **Git-first** : chaque vault est un repo git (historique, sync, résolution de conflits intégrée).
- **AI-first** : intégration profonde d'agents CLI (Claude Code, Codex, Gemini, Copilot, OpenCode, Pi, Kiro…), serveur MCP embarqué, panneau AI, AI Workspace.
- **Convention over configuration** : champs standards (`type:`, `status:`, `belongs_to:`, `related_to:`…), relations détectées dynamiquement via les wikilinks.
- **Keyboard-first**, offline-first, zéro lock-in.

### Fonctionnalités déjà présentes (à ne pas dupliquer)

Éditeur riche BlockNote + mode raw CodeMirror, wikilinks + backlinks (Inspector), types & vues sauvegardées avec moteur de filtres (regex, dates relatives), multi-vaults / workspaces montés avec graphe unifié, quick launcher global, feuilles de calcul (IronCalc), whiteboards (tldraw), Mermaid, KaTeX, callouts, blocs HTML sandboxés, collections & présentations, prévisualisation images/PDF/média, sync git + résolveur de conflits + auto-commit (autogit), deep links `tolaria://`, serveur MCP, historique d'actions (undo), i18n, canaux de release alpha/stable, export PDF (macOS).

### Gaps identifiés (vérifiés dans le code)

Pas de **graph view** visuelle, pas de **recherche sémantique** (ADR-0009 : keyword-only assumé), pas de **daily notes**, pas de **templates**, pas de **kanban**, pas de **transclusion de blocs**, pas de **web clipper**, pas de **publication web**, pas de **tâches agrégées**, pas de **système de plugins**, theming volontairement retiré (ADR-0013, réintroduit partiellement en light/dark ADR-0081/0112).

### Caractéristiques du développement upstream (impact direct sur la stratégie de fork)

- Développement **très rapide** : push direct sur `main`, dizaines de commits par jour, releases calendaires quasi quotidiennes (alpha-v2026.7.21…).
- Qualité verrouillée par des gates : CodeScene (ratchet), Codacy, couverture ≥70% front / ≥85% Rust, Playwright smoke, TDD obligatoire, 170+ ADRs.
- Beaucoup de **points d'extension implicites** déjà présents : `appCommandManifest.json` (commandes partagées), slash menu, moteur de vues, outils MCP, adaptateurs d'agents CLI, event bus AI.

**Conséquence clé** : un fork qui modifie les fichiers upstream divergera en quelques semaines. La seule stratégie viable est un fork *additif* (voir section 3).

---

## 2. Les 30 fonctionnalités à haute valeur ajoutée

Chaque fonctionnalité est notée : **Valeur** (★ à ★★★), **Effort** (S/M/L/XL), **Risque de conflit upstream** (🟢 faible / 🟡 moyen / 🔴 élevé). Les risques 🟢 sont ceux qui s'implémentent presque entièrement dans des fichiers nouveaux.

### A. Fondation d'extensibilité (à faire en premier — c'est la clé de tout le reste)

| # | Fonctionnalité | Description | Valeur | Effort | Conflit |
|---|---|---|---|---|---|
| 1 | **Couche d'extension interne (mini plugin system)** | Un registre unique (`src/fork/registry.ts` + équivalent Rust) où le fork déclare commandes, entrées de slash menu, panneaux, vues et outils MCP additionnels. L'upstream n'est touché qu'en 4–5 points d'ancrage minuscules et documentés. Toutes les features 2→30 deviennent des modules branchés dessus. | ★★★ | M | 🟡 (une fois) |
| 2 | **Feature flags locaux du fork** | Chaque feature du fork activable/désactivable dans Settings (réutilise le mécanisme de flags locaux existant, cf. ADR canary/local feature flags). Permet de shipper vite et d'isoler une feature cassée par un merge upstream. | ★★★ | S | 🟢 |
| 3 | **API locale REST/WebSocket + webhooks** | Petit serveur local (opt-in) exposant lecture/écriture du vault et événements (note créée, modifiée…) pour intégrations externes (Raycast, Alfred, scripts, n8n/Zapier local). S'appuie sur le ws-bridge MCP existant. | ★★★ | M | 🟢 |

### B. Intelligence & recherche (le plus gros différenciateur)

| # | Fonctionnalité | Description | Valeur | Effort | Conflit |
|---|---|---|---|---|---|
| 4 | **Recherche sémantique locale** | Index d'embeddings 100% local (ex. fastembed-rs / ONNX) à côté du cache existant (`~/.laputa/cache/`), recherche hybride mot-clé + sémantique dans la palette. Comble le gap assumé de l'ADR-0009 sans le violer (index dérivé, reconstructible). | ★★★ | L | 🟢 |
| 5 | **Notes similaires / suggestions de liens** | Panneau « notes liées potentielles » basé sur l'index sémantique : propose des wikilinks à insérer en un clic. Transforme un vault de 10 000 notes en graphe vivant. | ★★★ | M | 🟢 |
| 6 | **Chat with vault (RAG avec citations)** | Mode de chat qui répond depuis le vault avec citations cliquables vers les notes sources — complémentaire des agents CLI (qui agissent) : ici on *interroge*. Réutilise l'AI panel + l'index sémantique. | ★★★ | L | 🟡 |
| 7 | **Auto-tagging & suggestion de propriétés** | À la sauvegarde (ou à la demande), l'IA propose type, statut, relations et tags cohérents avec les conventions du vault. L'utilisateur valide — jamais d'écriture silencieuse. | ★★★ | M | 🟢 |
| 8 | **Digest hebdomadaire automatique** | Note générée chaque semaine : ce qui a changé, notes orphelines, projets sans activité, résumé IA. S'appuie sur l'historique git déjà exploité (ADR-0039). | ★★ | M | 🟢 |
| 9 | **Capture vocale → note (transcription locale)** | Enregistrement audio + Whisper local → note markdown transcrite et rangée en inbox. Idéal mobile-companion / réunion. | ★★★ | M | 🟢 |
| 10 | **OCR des images et PDF du vault** | Indexation du texte contenu dans les images/PDF (déjà prévisualisés par l'app) pour qu'ils sortent dans la recherche. | ★★ | M | 🟢 |
| 11 | **Détection de doublons & liens cassés** | Audit du vault : notes quasi identiques (via embeddings), wikilinks orphelins, pièces jointes non référencées, avec actions de fusion/réparation. | ★★ | M | 🟢 |

### C. Visualisation & navigation

| # | Fonctionnalité | Description | Valeur | Effort | Conflit |
|---|---|---|---|---|---|
| 12 | **Graph view interactive** | LA fonctionnalité attendue face à Obsidian : graphe forces des notes/relations (le graphe de données existe déjà en mémoire — relations wikilinks détectées dynamiquement), filtrable par type/workspace, navigation au clic. | ★★★ | L | 🟢 |
| 13 | **Graphe local (mode focus)** | Variante centrée sur la note active (profondeur 1–2) dans le panneau droit — complète le « neighborhood mode » textuel existant (ADR-0069). | ★★ | S* | 🟢 |
| 14 | **Vue Kanban** | Nouveau mode d'affichage des saved views : colonnes par `status:` (ou toute propriété), drag & drop qui met à jour le frontmatter. Réutilise le moteur de filtres + dnd-kit déjà présents. | ★★★ | M | 🟡 |
| 15 | **Vue tableau éditable (database view)** | Les saved views affichées en table triable/éditable inline (les cellules de propriétés éditables existent déjà) — l'expérience « Notion database » sur des fichiers markdown. | ★★★ | L | 🟡 |
| 16 | **Vue calendrier / timeline** | Affichage des notes par `start_date`/`end_date`/dates git sur un calendrier mensuel et une timeline ; parfait pour les types Event/Project déjà conventionnés. | ★★★ | M | 🟢 |
| 17 | **Transclusion de blocs** `![[note#section]]` | Embarquer une section d'une note dans une autre (lecture seule d'abord), rendue dans l'éditeur riche. Standard de facto du PKM, absent aujourd'hui. | ★★★ | L | 🔴 (touche l'éditeur) |
| 18 | **Panneau « notes épinglées » / workspace de session** | Épingler un set de notes de travail (tabs persistants par projet), restauré à la réouverture. | ★ | S | 🟢 |

### D. Productivité & méthode

| # | Fonctionnalité | Description | Valeur | Effort | Conflit |
|---|---|---|---|---|---|
| 19 | **Daily notes + journal** | Note quotidienne auto-créée depuis un modèle, raccourci global, navigation jour précédent/suivant, calendrier de heatmap. Colonne vertébrale du journaling (usage n°1 revendiqué par l'auteur). | ★★★ | M | 🟢 |
| 20 | **Templates par type avec variables** | Modèles de notes (`config/templates/`) avec variables (`{{date}}`, `{{title}}`, propriétés pré-remplies), appliqués à la création selon le `type:`. Respecte « convention over configuration ». | ★★★ | M | 🟡 |
| 21 | **Tâches globales agrégées** | Vue qui agrège toutes les checkboxes `- [ ]` du vault avec note source, échéances (`due:`), regroupement par projet. Fait de Tolaria un vrai « run my life ». | ★★★ | M | 🟢 |
| 22 | **Rappels & notifications** | Notifications système sur les dates de frontmatter (échéances, événements, follow-ups de personnes). | ★★ | M | 🟢 |
| 23 | **Répétition espacée (flashcards)** | Notes de type Flashcard révisables selon un algorithme SM-2 ; état de révision stocké en frontmatter (durable, portable). | ★★ | M | 🟢 |
| 24 | **Habit tracking** | Trackers déclarés dans les daily notes (`sport:: yes`), visualisés en heatmap/séries — s'appuie sur #19. | ★ | S | 🟢 |
| 25 | **Time machine par note** | UI d'historique git par note : parcourir les versions, diff visuel (DiffView existe), restaurer une version. Rend le « git-first » visible pour les non-développeurs. | ★★ | M | 🟢 |

### E. Capture & interopérabilité

| # | Fonctionnalité | Description | Valeur | Effort | Conflit |
|---|---|---|---|---|---|
| 26 | **Web clipper (extension navigateur)** | Extension Chrome/Firefox qui envoie articles/sélections en markdown propre vers l'inbox du vault via l'API locale (#3) ou deep links `tolaria://` existants. | ★★★ | M | 🟢 (repo séparé) |
| 27 | **Assistant d'import (Notion, Obsidian, Evernote, Apple Notes)** | Wizard de migration qui convertit et mappe vers les conventions Tolaria (types, relations). Levier d'adoption massif. | ★★★ | L | 🟢 |
| 28 | **Read-it-later intégré** | File de lecture : articles capturés (via #26) en markdown lisible, statut à lire/lu, surlignages qui deviennent des notes. | ★★ | M | 🟢 |

### F. Publication & confidentialité

| # | Fonctionnalité | Description | Valeur | Effort | Conflit |
|---|---|---|---|---|---|
| 29 | **Publication web sélective** | Publier un sous-ensemble du vault (par vue/type/tag `publish: true`) en site statique (le repo embarque déjà VitePress) poussé sur GitHub Pages — « digital garden » en un clic. | ★★★ | L | 🟢 |
| 30 | **Chiffrement de notes sensibles** | Chiffrement par note (age/rage, frontmatter en clair, corps chiffré), déverrouillage par phrase de passe — journaling privé dans un repo distant. | ★★ | L | 🟡 |

\* S = petit, M = moyen, L = large, XL = très large. #13 est S *si* #12 est fait.

---

## 2 bis. Les fonctionnalités d'écriture (l'écart réel face à Notion)

### Pourquoi l'éditeur est limité — et ce que ça implique pour le fork

L'écart d'écriture face à Notion est réel, mais il est en grande partie **volontaire côté upstream**. Le code le montre noir sur blanc (`tolariaEditorFormattingConfig.ts`) : le souligné, l'alignement de texte, les couleurs, les toggle headings, les toggle lists et les H5/H6 sont **explicitement désactivés** (`UNSUPPORTED_FORMATTING_TOOLBAR_KEYS`, `UNSUPPORTED_SLASH_MENU_KEYS`). La raison est le principe de *markdown durability* (série d'ADRs 0082, 0088, 0107, 0134, 0160…) : tout ce qui est écrit doit rester un fichier markdown portable, lisible par n'importe quel éditeur et par les agents IA.

**La règle pour le fork** : chaque feature d'écriture doit avoir une sérialisation markdown durable — HTML-dans-markdown sandboxé (mécanisme déjà existant, ADR-0154), `<details>`, `<span>`, commentaires HTML, ou syntaxe markdown standard (footnotes GFM). Ainsi vos vaults restent ouvrables par un Tolaria vanilla et par les agents. Une feature d'écriture qui casserait ce principe casserait aussi vos chances de merges upstream sereins.

⚠️ **Toutes ces features touchent la « zone rouge » de l'éditeur** (voir §3.3.8) : à implémenter exclusivement comme des extensions BlockNote/ProseMirror *ajoutées* au schéma via vos ancrages, jamais en modifiant les extensions existantes. Risque de conflit structurellement plus élevé que les features du §2 — planifiez-les après la vague 1, quand votre routine de merge est rodée.

| # | Fonctionnalité | Description | Valeur | Effort | Conflit |
|---|---|---|---|---|---|
| 31 | **Toggle blocks / sections dépliables** | Blocs repliables à la Notion (toggle list, toggle headings), sérialisés en `<details><summary>` — durable et rendu par GitHub. Le repli de sections par titre existe déjà en UI ; ici il s'agit d'un vrai bloc persistant. | ★★★ | M | 🔴 |
| 32 | **Mise en page multi-colonnes** | Blocs côte à côte par drag & drop (2–3 colonnes), sérialisés en conteneur HTML durable. Un des manques les plus cités face à Notion. | ★★★ | L | 🔴 |
| 33 | **Couleurs de texte et de fond** | Réactiver la couleur (désactivée upstream) via `<span style>` durable + palette limitée et thémable ; le surlignage `==texte==` existe déjà, on ajoute les variantes colorées. | ★★ | M | 🔴 |
| 34 | **Blocs synchronisés (synced blocks)** | Un bloc source réutilisé dans plusieurs notes, édité partout à la fois — c'est la version éditable de la transclusion #17, avec laquelle elle se construit (ancre de bloc + embed). | ★★ | XL | 🔴 |
| 35 | **Commentaires & annotations inline** | Commenter une sélection sans polluer le texte (commentaires HTML `<!-- -->` ou marqueurs dédiés), panneau de révision listant les commentaires de la note. Précieux pour la relecture d'articles/longs textes. | ★★★ | L | 🔴 |
| 36 | **Vues embarquées dans une note (inline databases)** | Embarquer une saved view (liste, et plus tard kanban #14 / table #15) comme bloc dans une note — le cœur de l'expérience « page Notion avec databases ». Sérialisation : bloc code fencé `\`\`\`tolaria-view` avec la définition de filtre (le moteur de vues YAML existe, ADR-0040). | ★★★ | L | 🟡 |
| 37 | **Cartes de lien (bookmarks / link previews)** | Coller une URL → carte riche (titre, description, image OG, favicon) avec fallback lien simple ; sérialisée en HTML durable. | ★★ | M | 🟡 |
| 38 | **Embeds média (YouTube, tweets, Figma, cartes)** | Coller une URL supportée → embed interactif dans un iframe sandboxé. L'infrastructure de sandbox HTML existe déjà (ADR-0154/0157) : c'est surtout une couche UX de reconnaissance d'URL. | ★★ | M | 🟡 |
| 39 | **Boutons d'action (template buttons)** | Bloc bouton qui insère un template (#20), crée une note d'un type donné ou lance une commande de la palette — les briques (manifest de commandes, templates) existent ou sont au §2. | ★ | M | 🟡 |
| 40 | **Sommaire inline + titres numérotés** | Bloc `/toc` inséré dans la note (le panneau TOC existe, mais pas le bloc) + option de numérotation automatique des titres. Sérialisation : marqueur + génération à l'affichage. | ★ | S | 🟡 |
| 41 | **Notes de bas de page (footnotes)** | Support éditeur des footnotes GFM `[^1]` (syntaxe 100 % standard, déjà comprise par remark-gfm) : insertion, navigation aller-retour, aperçu au survol. | ★★ | M | 🔴 |
| 42 | **Rechercher-remplacer global** | Find & replace sur tout le vault (avec regex, aperçu des occurrences, exclusions), au-delà de la recherche actuelle. Indispensable pour renommer un concept dans 10 000 notes. | ★★★ | M | 🟢 |
| 43 | **Assistance d'écriture IA inline** | Le vrai « Notion AI » dans l'éditeur : continuer le texte (ghost text), reformuler/raccourcir/traduire la sélection, corriger — via les agents/modèles déjà configurés, mais au fil de la plume plutôt que dans le panneau latéral. | ★★★ | L | 🟡 |
| 44 | **Mode focus / typewriter** | Écriture sans distraction : panneaux masqués, phrase courante en évidence, défilement machine à écrire, objectif de mots par session. Peu coûteux, très différenciant pour les écrivains. | ★★ | S | 🟢 |
| 45 | **Export riche par note (DOCX, HTML, ODT)** | Export propre vers Word/HTML (via pandoc embarqué ou conversion native), en plus du PDF actuellement limité à macOS — crucial pour qui écrit *pour publier ailleurs*. | ★★ | M | 🟢 |
| 46 | **Bannières / covers de note** | Image de couverture par note (propriété `_cover:` en frontmatter, convention underscore existante) affichée en tête de note et dans les vues — l'identité visuelle des pages Notion. | ★ | S | 🟢 |

### Priorisation de l'écriture

Commencer par les 🟢/🟡 à fort impact : **#42 rechercher-remplacer**, **#44 mode focus**, **#46 covers**, **#36 vues embarquées** (le plus « Notion » de tous), puis **#43 IA inline** et **#37/38 embeds**. Garder **#31/32/33** (toggles, colonnes, couleurs) pour quand la mécanique d'extensions d'éditeur est maîtrisée — et **#34 synced blocks** en dernier, après la transclusion #17.

À noter : le **compteur de mots existe déjà** (panneau Info de l'Inspector), tout comme le repli de sections, le surlignage `==x==` et les tables — inutile de les refaire.

---

## 2 ter. Le tour d'horizon concurrentiel complet + la logique Karpathy

### A. Ce que Obsidian, Notion, Tana, Logseq, Heptabase & co ont — et qui manquait encore à la liste

| # | Fonctionnalité | Inspiré de | Description | Valeur | Effort | Conflit |
|---|---|---|---|---|---|---|
| 47 | **App mobile compagnon + sync chiffrée** | Obsidian Sync, Anytype | LE manque n°1 de tout PKM desktop : app mobile de capture rapide (texte, voix #9, photo → inbox) + sync. La voie pragmatique : sync git déjà native + app mobile légère (repo séparé) qui commit/pull ; option E2E chiffrée plus tard. L'upstream vise iPad (ADR-0005) mais rien pour téléphone. | ★★★ | XL | 🟢 (repo séparé) |
| 48 | **Collaboration temps réel multi-utilisateur** | Notion | Édition simultanée d'une note (CRDT type Yjs par-dessus markdown), git restant la couche async/vérité. Le plus gros différenciateur Notion, mais aussi le plus lourd et le plus intrusif — à ne considérer qu'à maturité du fork. | ★★ | XL | 🔴 |
| 49 | **Propriétés calculées & rollups** | Notion formulas, Tana | Champs calculés dans le frontmatter virtuel (`durée = end_date - start_date`, compte de tâches ouvertes d'un projet, agrégats sur les relations `has:`) affichés dans les vues et le panneau de propriétés. Calculé à l'affichage, jamais écrit dans le fichier → durable. | ★★★ | L | 🟡 |
| 50 | **Refactoring de notes** | Obsidian Note Composer | Extraire la sélection vers une nouvelle note (avec wikilink laissé en place), fusionner deux notes, scinder une note par titres. Essentiel pour faire vivre un vault qui grossit. | ★★★ | M | 🟢 |
| 51 | **Tags hiérarchiques + gestionnaire de tags** | Obsidian | Tags imbriqués (`#projet/client-x`), panneau de tags avec renommage global et fusion. Complète le système de types (les deux coexistent bien : types = ontologie, tags = folksonomie). | ★★ | M | 🟡 |
| 52 | **Annotation de PDF** | Obsidian Annotator, Zotero | Surligner dans le lecteur PDF intégré (la prévisualisation existe déjà) → chaque surlignage devient une note liée avec deep link vers la page. Transforme Tolaria en outil de recherche documentaire. | ★★ | L | 🟢 |
| 53 | **Whiteboard « cartes de notes »** | Heptabase, Obsidian Canvas | Poser de *vraies notes du vault* (pas des shapes) sur le canvas tldraw existant : cartes éditables, liens visuels qui créent des relations. C'est la différence entre un whiteboard de dessin et un outil de pensée. | ★★ | L | 🟡 |
| 54 | **Sync calendrier externe** | Notion Calendar, Reflect | Connexion Google/Apple/Outlook Calendar : les événements apparaissent dans la vue calendrier (#16) et les daily notes (#19), création auto de notes de réunion pré-remplies (participants → notes People). | ★★★ | L | 🟢 |
| 55 | **Mode outliner + références de bloc** | Logseq, Roam, Tana | Manipulation par blocs indentés (plier/déplacer/zoomer sur un bloc) et block references. Gros chantier éditeur ; la transclusion #17 en est le prérequis. Pour les fans d'outliners, c'est décisif ; pour les autres, optionnel — d'où le flag (#2). | ★★ | XL | 🔴 |
| 56 | **Automatisations (règles si-alors)** | Notion automations | « À la création d'une note de type Meeting → appliquer le template X », « chaque lundi → créer la revue hebdo », « quand status passe à done → ajouter end_date ». Moteur de règles simple stocké dans `config/`, exécuté localement. | ★★ | L | 🟢 |
| 57 | **Résurgence : « un jour comme aujourd'hui » + note aléatoire** | Reflect, Readwise | Refaire surface du passé : notes créées à la même date les années précédentes (dates git déjà disponibles, ADR-0039), note aléatoire quotidienne, file de re-lecture. Combat le vault-cimetière. | ★ | S | 🟢 |
| 58 | **Tableau de bord d'accueil (widgets)** | Notion Home | Écran d'accueil composable : tâches du jour (#21), agenda (#54), inbox à traiter, stats du vault, digest (#8). La « home » qui donne envie d'ouvrir l'app le matin. | ★★ | M | 🟢 |
| 59 | **Mode Vim + multi-curseurs** | Obsidian | Pour une app « keyboard-first », le mode Vim (CodeMirror l'offre quasi gratuitement en mode raw) et les curseurs multiples sont des attentes de la cible power-user/développeur. | ★ | M | 🔴 (mode riche) / 🟢 (mode raw) |

### B. Ce qui manque selon la logique d'Andrej Karpathy

Karpathy est pertinent ici à double titre : sa méthode personnelle de prise de notes (le billet *« append-and-review note »*) et sa vision *Software 3.0 / LLM OS* (les LLMs comme nouveau système d'exploitation, les prompts comme programmes, les agents comme nouveaux utilisateurs des logiciels, le curseur d'autonomie, la boucle génération-vérification). Tolaria est déjà « AI-first » — mais surtout au sens *« un agent peut lire mes fichiers »*. La logique Karpathy pousse un cran plus loin : **le vault devient la mémoire et le programme de l'agent, et l'humain devient le vérificateur**.

| # | Fonctionnalité | Logique Karpathy | Description | Valeur | Effort | Conflit |
|---|---|---|---|---|---|---|
| 60 | **Capture append-and-review** | Sa méthode de notes exacte | Un flux d'append à friction zéro (une touche globale → une ligne ajoutée à un stream unique, sans choisir titre/type/dossier) + un **rituel de review** : on relit périodiquement le stream et on promeut, fusionne ou supprime chaque entrée. La capture est instantanée, l'organisation est différée et par lots. Complète l'inbox existante. | ★★★ | M | 🟢 |
| 61 | **Mémoire d'agent distillée** | LLM OS : le vault = RAM/disque de l'agent | Les conversations avec les agents (panneau AI, AI Workspace) sont automatiquement **distillées en notes de mémoire** (décisions prises, faits appris, préférences) proposées à validation. Aujourd'hui ces conversations s'évaporent ; demain elles nourrissent le vault qui nourrit l'agent — la boucle de mémoire long terme. | ★★★ | L | 🟡 |
| 62 | **Manifest agent-first + linter de lisibilité agent** | « Build for agents » / llms.txt | Génération auto d'une carte du vault pour agents (types, conventions, index — le `llms.txt` du vault, extension naturelle des fichiers AGENTS gérés par l'app, ADR-0065) + un **linter** qui score la lisibilité agent : notes sans type, liens cassés, frontmatter incohérent, gros fichiers non structurés. « Votre vault est-il legible par une IA ? » devient mesurable. | ★★ | M | 🟢 |
| 63 | **Procédures exécutables** | Software 3.0 : les prompts sont des programmes | Le type **Procedure** existe déjà dans la méthode Tolaria — mais ce sont des checklists mortes. En faire des programmes en langage naturel : « Exécuter » lance un agent qui suit la procédure étape par étape, coche au fur et à mesure, s'arrête aux étapes marquées « validation humaine ». La note devient le code. | ★★★ | L | 🟡 |
| 64 | **Curseur d'autonomie par type d'action** | Son « autonomy slider » | Étendre les permission modes existants (ADR-0092) en un curseur granulaire : par catégorie d'action (créer/modifier/supprimer/committer) et par zone du vault, de « suggérer seulement » à « full auto ». L'utilisateur règle combien il délègue, dossier par dossier. | ★★ | M | 🟡 |
| 65 | **Agent jardinier + file de vérification rapide** | La boucle génération-vérification | Un agent d'entretien en tâche de fond (nuit) : dédoublonne, propose des liens (#5), retitre, refile l'inbox, répare le frontmatter — et surtout une **UI de review optimisée pour vérifier vite** (diffs par lots, accepter/rejeter au clavier, j/k). Karpathy insiste : le goulot n'est pas la génération, c'est la vérification humaine — c'est elle qu'il faut designer. | ★★★ | L | 🟢 |
| 66 | **Context packs (context engineering)** | La fenêtre de contexte comme ressource rare | Des « bundles de contexte » nommés par projet : un set de notes sélectionnées (à la main ou par pertinence sémantique #4) avec budget de tokens, versionné dans le vault, injectable d'un clic dans n'importe quel agent (CLI, panneau, ou export presse-papier pour ChatGPT/autres). On arrête de re-sélectionner le contexte à chaque session. | ★★★ | M | 🟢 |
| 67 | **Evals personnelles du vault** | « Look at your data, measure » | De petits benchmarks maison : des paires question→note attendue que l'on accumule, et un bouton qui mesure si la recherche (et les agents) retrouvent la bonne information. Le seul moyen objectif de savoir si votre méthode d'organisation fonctionne — et de mesurer l'impact réel des features #4/#5/#62. | ★ | M | 🟢 |

**Remarque stratégique** : les features 60–67 sont les plus alignées avec la vision affichée de l'upstream (« AI-first », vault comme contexte d'agents). Ce sont donc à la fois vos meilleures candidates de différenciation *et* les meilleures candidates à des contributions upstream (§3.3.5) — proposer #62 ou #64 en PR upstream pourrait vous faire gagner des alliés et réduire votre diff à long terme.

### Priorisation recommandée (par vagues)

1. **Vague 0 — Fondation** : #1, #2 (et #3 si intégrations visées). Sans ça, chaque feature augmente le coût des merges upstream.
2. **Vague 1 — Différenciation rapide** : #12 graph view, #19 daily notes, #20 templates, #21 tâches globales — les 4 manques les plus visibles, tous 🟢.
3. **Vague 2 — Intelligence** : #4 recherche sémantique → débloque #5, #6, #7, #11.
4. **Vague 3 — Vues** : #14 kanban, #16 calendrier, #15 table.
5. **Vague 4 — Écosystème** : #26 clipper, #27 import, #29 publication, #9 voix.
6. **En dernier** : #17 transclusion (fort couplage éditeur = risque de conflit maximal — attendre que votre pratique des merges soit rodée).

---

## 3. Stratégie de fork : recevoir les mises à jour upstream sans casser vos features

### 3.1 Le principe directeur : un fork *additif*, jamais *intrusif*

Les conflits git ne viennent pas du volume de code ajouté, mais du **nombre de lignes upstream modifiées**. La règle d'or :

> **100 % du code du fork vit dans des dossiers qui n'existent pas upstream ; l'upstream n'est touché que par une poignée de points d'ancrage d'une ou deux lignes, tous répertoriés.**

Concrètement :

```
src/fork/                  ← tout le code frontend du fork (composants, hooks, features)
src/fork/registry.ts       ← LE point d'entrée : déclare commandes, menus, panneaux, vues
src-tauri/src/fork/        ← tout le code Rust du fork (commands, index sémantique…)
fork-docs/                 ← ADRs et docs du fork (ne pas mélanger avec docs/)
FORK.md                    ← liste exhaustive des points d'ancrage dans les fichiers upstream
```

Points d'ancrage typiques (les seuls fichiers upstream modifiés, ~1–2 lignes chacun) :

- `src/App.tsx` (ou le composant racine pertinent) : `<ForkProvider>` / montage des surfaces du fork ;
- `src/hooks/useCommandRegistry.ts` : `...forkCommands` ;
- `src-tauri/src/lib.rs` : `fork::register(builder)` pour les commandes Tauri ;
- éventuellement le slash menu et le manifest de commandes.

Chaque ancrage est encadré de marqueurs pour le retrouver après un merge :

```ts
// FORK-ANCHOR:commands — voir FORK.md
...forkCommands,
// /FORK-ANCHOR
```

Si un merge upstream écrase un ancrage, `FORK.md` + une recherche `FORK-ANCHOR` permettent de le reposer en 2 minutes.

### 3.2 Workflow git

**Setup initial**

```bash
gh repo fork refactoringhq/tolaria --clone   # crée votre fork GitHub
cd tolaria
git remote add upstream https://github.com/refactoringhq/tolaria.git
```

**Modèle de branches**

- `main` = votre branche de release (upstream + vos features mergées) ;
- `feature/<nom>` = une branche par fonctionnalité, mergée dans `main` ;
- **jamais de rebase de `main`** (branche publiée) : toujours des **merges** de `upstream/main`, pour garder un historique où git sait ce qui a déjà été fusionné.

**Synchronisation — fréquente et automatisée.** L'upstream pousse des dizaines de commits par jour directement sur `main` : plus vous attendez, plus le merge grossit. Synchronisez **au moins chaque semaine, idéalement chaque jour ouvré** :

```bash
git fetch upstream
git checkout main
git merge upstream/main   # conflits localisés sur vos ancrages, si conflit il y a
pnpm install && pnpm lint && pnpm test && pnpm playwright:smoke
git push origin main
```

**Automatisation recommandée** : une GitHub Action quotidienne sur votre fork qui tente `git merge upstream/main` dans une branche `sync/upstream-YYYYMMDD`, lance la CI, et ouvre une PR. Merge propre + CI verte → vous mergez en un clic ; conflit → la PR vous montre exactement où (presque toujours vos ancrages ou une feature 🟡/🔴).

**Filet de sécurité** : taguez votre `main` avant chaque sync (`fork-pre-sync-YYYYMMDD`) pour pouvoir revenir en arrière si un merge introduit une régression subtile.

### 3.3 Règles d'architecture qui minimisent les conflits sur la durée

1. **Réutiliser les mécanismes d'extension existants plutôt que d'en créer** : moteur de saved views (nouveaux modes d'affichage = kanban/calendrier/table), manifest de commandes partagé, outils MCP (`mcp-server/`), event bus AI, slash menu. Ce sont des surfaces *conçues* pour être étendues — les étendre est peu conflictuel.
2. **Wrapper, ne pas modifier** : pour changer le comportement d'un composant upstream, créer `src/fork/components/XxxEnhanced.tsx` qui compose l'original, et ne changer que le point d'usage.
3. **Nouvelles données = fichiers dérivés ou frontmatter, jamais de nouveau format** : l'index sémantique va à côté du cache (reconstructible), l'état de spaced repetition va en frontmatter (`_review_due:` — convention underscore ADR-0008), les templates dans `config/templates/` du vault. Vous restez compatibles avec le modèle « filesystem = source de vérité » et vos vaults restent lisibles par un Tolaria vanilla.
4. **Feature flags partout** (#2) : après un merge upstream douteux, désactiver la feature du fork concernée au lieu de bloquer la release.
5. **Contribuer upstream tout ce qui est générique** : chaque PR acceptée upstream (bugfix, point d'extension, petite feature consensuelle comme daily notes ou templates) = du diff en moins à porter à vie. Gardez pour le fork ce qui est réellement différenciant. Le projet accepte les contributions (CONTRIBUTING.md).
6. **Respecter les gates qualité du repo** (tests, lint, conventions AGENTS.md) même dans le fork : vos features survivront mieux aux merges (les tests upstream vous signalent ce qui casse) et vos éventuelles PRs upstream seront acceptables telles quelles.
7. **Ne pas toucher** : `patches/` (patches pnpm de BlockNote/tiptap — zone de conflit garantie), `.codescene-thresholds`, les ADRs upstream (créez les vôtres dans `fork-docs/`), les workflows de release upstream (dupliquez-les sous vos propres noms).
8. **Zone rouge = l'éditeur** (`Editor.tsx`, `editorSchema.tsx`, extensions BlockNote/tiptap, les fichiers `richEditor*`) : c'est là que l'upstream itère le plus. Toute feature qui y touche (#17 transclusion) doit passer par des extensions ProseMirror/BlockNote *ajoutées* au schéma via un ancrage, jamais par modification des extensions existantes.

### 3.4 CI du fork

Votre CI doit prouver deux choses à chaque push et à chaque sync : (a) les tests upstream passent toujours, (b) vos features passent leurs propres tests. Ajoutez donc des tests pour chaque feature du fork dans `src/fork/**/*.test.ts(x)` + quelques specs Playwright dédiées — ce sont eux qui détecteront qu'un merge upstream a cassé une de vos features, *avant* vos utilisateurs.

### 3.5 Obligations légales (important)

- **AGPL-3.0** : votre fork doit rester AGPL-3.0 et ses sources doivent être publiées si vous le distribuez (y compris en usage réseau). Un fork privé pour usage strictement personnel est OK, mais dès que vous distribuez l'app, le code doit être public.
- **`trademarks.md`** : le nom et le logo Tolaria sont protégés. Si vous distribuez publiquement votre fork, **renommez l'application** (nom, icône, identifiants `com.tolaria.app`) et mentionnez « based on Tolaria by Luca Rossi / refactoringhq ». Renommer l'app config path (`com.votrefork.app`) évite aussi que fork et original se marchent dessus sur la même machine.
- Gardez la mention de copyright d'origine dans LICENSE.

### 3.6 Feuille de route de démarrage (2 premières semaines)

1. Fork GitHub + remote `upstream` + Action de sync quotidienne (½ jour).
2. Renommage minimal (identifiants app, canal d'update — pointez l'updater Tauri vers **vos** releases, sinon l'app s'auto-écrasera avec les binaires upstream) (1 jour).
3. Vague 0 : `src/fork/` + registre + ancrages + feature flags + `FORK.md` (2–4 jours).
4. Première feature 🟢 simple de bout en bout (ex. #19 daily notes) pour valider le pipeline complet : dev → tests → merge upstream → release (1 semaine).
5. Ensuite seulement, attaquer les vagues 1–2.
