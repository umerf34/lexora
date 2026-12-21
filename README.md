# Wordora

**A world of words.** Discover. Learn. Remember. Express.

Wordora is a static English vocabulary app for readers, writers and everyday learners. No account, paid API, backend or build service is required. This change lives on `feature/wordora`. The public Pages site continues to serve the version on `main` until the owner approves a release.

## Using Wordora

- **Home** presents a word, a daily goal and your actual progress. Select the pencil to change the goal. The progress icon opens the weekly activity, growth, milestones, history and upcoming reviews.
- **Explore** searches headwords, definitions, translations, synonyms, antonyms, forms and roots. Combine a topic with difficulty, learning status and alphabetical order. Open a word for examples, audio, word notes, collections and recall history. Reading room offers two short passages with source links.
- **Learn** offers resumable daily cards, difficult words, audio, shuffle and due reviews. Space reveals the answer, left and right move between cards and 1–4 rate recall. Visible controls work without shortcuts. Navigation alone does not imply learning.
- **Practice** includes eleven untimed activities, a five-question shortcut and an optional daily set. Choose an answer and expand the explanation to compare alternatives.
- **My Words** contains saved, known and difficult words. Create a collection here or from a word, then use Collections on a word to toggle membership.
- **Settings** controls display name, translations, voice and speed. Use Export for a private JSON backup before changing browsers. Import and reset each require a separate confirmation.

## Repository audit and design

The base commit `288267e` contained nine static files, one large UI script, a single JSON dictionary, local fonts and icons and a network-first service worker. It had no package manager, test suite, manifest or custom build workflow. The initial code coupled navigation, timing, rendering and scheduling. It used inline handlers, trusted stored JSON on startup, moved some future review dates during early practice and could serve HTML instead of a missing script offline.

The redesign keeps the existing static deployment, original vocabulary, Inter font, Lucide paths, source credits, speech preferences, reading texts, useful question generators and existing word keys. The new UI uses native controls, dialogs, a skip link, reduced motion, desktop navigation and mobile bottom navigation. Timed mocks, exam filters, pressure-based scores and paper questions have left the main experience. Historical results remain in local data.

The implementation sequence was audit, navigation and brand, explorer, cards, practice, scheduling, offline loading, verification and documentation. The design draws on short sessions and habit cues from [Drops](https://languagedrops.com/) and [Duolingo](https://www.duolingo.com/), contextual discovery from [WordUp](https://www.wordupapp.co/) and [Vocabulary.com](https://www.vocabulary.com/), and recall ratings from [Anki](https://apps.ankiweb.net/). [Mobbin](https://mobbin.com/) and [Refero](https://refero.design/) informed hierarchy, [shadcn/ui](https://ui.shadcn.com/) informed control states and [Material](https://m3.material.io/components/navigation-bar/guidelines) informed navigation placement. The illustrations and logo are original.

## Run and test

Use a recent browser, Python 3 and Node 24 for development. No runtime dependency installation is needed. From the parent directory of a checkout named lexora, run the following commands.

```sh
python3 -m http.server 4174 --bind 127.0.0.1
```

Visit [the local app](http://127.0.0.1:4174/lexora/). Opening index.html directly prevents module loading and offline installation. Run the following in the repository.

```sh
node --test learning.test.mjs
node --check app.js
node --check sw.js
```

To run the optional browser checks against the local server, install development tools outside the repository. Use a clean, disposable browser profile. The journey exercises reset and restore only in that profile.

```sh
QA=$(mktemp -d)
npm install --prefix "$QA" playwright-core@1.66.1 axe-core@4.14.1 lighthouse@13.9.1
export CHROME_PATH=/path/to/chromium
NODE_PATH="$QA/node_modules" node journey.cjs
"$QA/node_modules/.bin/lighthouse" http://127.0.0.1:4174/lexora/ --output=json --output-path="$QA/lighthouse.json" --chrome-flags="--headless"
```

Set WORDORA_URL for another local base path. All runtime paths are relative and routes use hashes. No bundler or transpilation is required. After changing topic lists or data, run `node seed.mjs`, commit the regenerated seed.js and bump the cache version in sw.js. Keep data.json unchanged when only editing UI code.

## File map

| Files | Responsibility |
| --- | --- |
| index.html, style.css, app.js | Semantic shell, themes, navigation, screens and event delegation |
| ui.js, icons.js, inter.woff2 | Escaping, controls, icon library and font |
| catalog.js, dictionary.worker.js, seed.js, seed.mjs | Topic membership, search, background validation and generated first-view subset |
| learning.js | Storage schema, migration, scheduling and activity |
| questions.js, speech.js, reading.js | Practice, browser voices and reading passages |
| manifest.webmanifest, sw.js | Install metadata and offline cache |
| mark.svg, lake.svg, cards.svg, clock.svg, puzzle.svg, 192.png, 512.png, mask.png, share.png | Brand, illustrations and install/share images |
| data.json, credits.txt | Original vocabulary and licences |
| journey.cjs, learning.test.mjs | Browser checks and Node tests |

## Data contract and migration

All 12,809 records in data.json are retained byte for byte. A stable ID is the literal hash character followed by the original headword, for example `#luminous`. Array positions are temporary UI references only. Renaming a headword requires an explicit ID migration. The loader validates types, nonempty headword, definition and part of speech, difficulty range, and duplicate headwords. Missing optional data remains empty.

| Key | Meaning |
| --- | --- |
| w, p, g | Unique headword or expression, part of speech and definition |
| i, h, u | Pronunciation guide, Hindi and Urdu glosses |
| s, a | Synonyms and contrasts as supplied |
| e, c | Example strings and original category codes |
| r, f, m | Root or origin, related forms and memory notes |
| d | Original estimated difficulty from 1 to 3 |

Seven everyday themes select specific headwords. Other topics reuse source tags. Topic counts overlap. The original glossary and assets are subject to the notices in [credits.txt](credits.txt). Adapted glossary data retains its CC BY-SA 4.0 attribution and share-alike terms.

On the same origin and browser profile, Wordora reads `wordora.v1` first. If absent it validates the legacy `lexora` record and copies words, learning dates, goals, bookmarks, favourites, lists, activity counters, quiz history and preferences into the new key. The legacy key is never written or removed. Previous confidence events cannot be reconstructed. A damaged record disables automatic writes for that session. Reset clears Wordora learning records and keeps collections, saved items and preferences. Imported backups replace the Wordora state only after confirmation. Progress on another host or device is separate. Keep backups private.

## Review logic

The date-based scheduler adapts [SM-2](https://super-memory.org/english/ol/sm2.htm). Each record starts with ease 2.5. Again, Hard, Good and Easy correspond to quality 2, 3, 4 and 5. Practice maps misses to 2 and correct answers to 4. A miss resets repetitions and schedules another attempt today. Successful scheduled reviews use 1 day, then 6 days, then the previous interval multiplied by ease, rounded up and capped at 3,650 days. Ease changes by `0.1 - (5-q) * (0.08 + (5-q)*0.02)`, with a floor of 1.3. Early successful recalls are logged without advancing the schedule. Hard and Again flag difficult words. The queue prioritises difficult due words, then the oldest due dates.

New, Learning, Familiar and Mastered correspond to untouched, initial, two and four successful scheduled recalls. Due temporarily takes precedence. A first success counts once toward the local daily goal. The history stores date, confidence, next date and activity type. Marking a word known schedules a first review. This is a simplified adaptation with same-day retries and no enforced session repetition.

## Offline use and release

The initial daily card uses a generated subset while a worker reads the dictionary. The page indexes small batches and renders 24 results at a time. After a successful online load and service worker installation, the scoped cache serves core assets and the dictionary offline. Updates wait for old tabs to close. Each release must change the version in sw.js. Only obsolete Wordora caches under the same scope are removed.

1. Review the feature diff and run tests under the repository path.
2. Only after owner approval, merge the feature branch into main. Keep GitHub Pages configured for main and the repository root. The existing Pages build handles deployment, so no new Actions permissions are required.
3. Check the Pages deployment result. In a clean profile, verify the home screen, icons, offline reload, saved progress and installation. Repeat with a pre-existing profile. The canonical share URL uses the existing repository name.
4. If a release needs rollback, revert the release commit with owner approval and update the worker version. Preserve both storage keys.

## QA and limits

On 21 December 2026 the five Node tests passed. Browser checks used headless Chromium 158 and a local Python static server at /lexora/. Tested widths were 320, 390, 768, 1024 and 1440 CSS pixels. The journey covered navigation, word details, filtering, speech activation, bookmarks, collections, keyboard recall, all eleven practice types, dark mode, persistence, backup and restore, offline search and a legacy migration fixture. The tested routes showed no horizontal document overflow or console errors. Axe scans of Home, Explore, a word dialog and dark Practice returned no violations under the configured WCAG tags. This is a sample, not a conformance certification.

The final Lighthouse 13.9.1 local mobile navigation run using default simulated throttling scored 99 performance, 100 accessibility, 100 best practices and 100 SEO. FCP was 0.9 s, LCP 1.6 s, TBT 10 ms and CLS 0.076. A preceding worker build scored 93 performance. These lab results vary with hardware, caching and the server. No production Wordora measurement or deployment was performed.

The complete first visit still transfers about 3.8 MiB on an uncompressed server. Translations, collocations, origins and examples are incomplete. Some examples are fragments and transcriptions can omit stress. Generated alternatives and estimated difficulty can need editorial review. Speech availability, installed voices and offline speech vary by device. Browser storage has quotas and may be cleared. There is no cross-device synchronisation. Real-device installation, spoken accents and a full manual screen-reader audit remain to be checked.
