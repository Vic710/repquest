# RepQuest

**Duolingo for calisthenics.** RepQuest turns a New Year gym resolution into a daily habit: speak a set in Hinglish, get a grounded coaching cue, and keep the streak alive.

## Problem

January gym plans in India often die in the first two weeks. Lifters train in noisy gyms, mix Hindi and English, and have no coach checking form or telling them what to do tomorrow. RepQuest is built for the Sarvam Year-End Hackathon **Hit the Gym** track: a voice-first calisthenics coach that logs the set, protects the streak, and shows the 30-day journey.

## Features

- **Voice-first Hinglish logging.** Tap to speak, or type a set such as *"Aaj 8 pull ups kiye, last 2 mein kipping hui"*. Saaras hears the set, Sarvam 105B parses it, and Bulbul speaks the next cue.
- **Inline Sarvam Language ID & transliteration.** **Auto-Detect** on the Dashboard coach calls `text-lid` to set the language selector; **Roman ↔ Native** on the coach reply flips cues via `transliterate` for `hi-IN`, `mr-IN`, `ta-IN`, `te-IN`, and `bn-IN`.
- **Sarvam AI Studio (8/8).** A in-app **Sarvam Lab (8)** drawer plus `/sarvam-lab` for Vision workout scanning, instant coach voice cloning, LID, and transliteration demos — all eight Sarvam products in one place.
- **RAG doubt solver.** Grounded in a 35-node skill tree plus 191+ bodyweight exercises, with citation chips and Bulbul playback.
- **1-tap AI workout builder.** Custom routines by equipment, duration, focus, and level on the 30-Day Plan tab.
- **3-minute joint warm-up.** Collapsible Push & Wrist, Pull & Scapular, and Legs & Core mobility timers with Bulbul voice cues.
- **MediaPipe AI Form Checker + hysteresis rep counter.** Six movements (push-up, squat, pull-up, plank, dip, pike push-up) via webcam, upload, or demo pose.
- **Interactive 3D tutorials.** React Three Fiber playback with speed and phase scrubber for the same six core moves.
- **35-node prerequisite skill tree.** Pull, push, legs, core, and skills with unlock benchmarks and XP.
- **30-day guided resolution plans.** Goal- and level-specific days with SQLite-backed set logging and Bulbul rest timer.
- **SQLite Progress & Journey.** Heatmap, PRs, streaks, freezes, form-check history, Weekly Boss Quests, Sarvam weekly check-in, shareable Flex Card, CSV/JSON export, and `.ics` habit calendar with No-Zero-Day comeback prompts.
- **Installable PWA.** Standalone manifest, service worker, and safe-area mobile thumb navigation.

## Sarvam AI — 8 live products

| Product | Model / API | App route | Role |
| --- | --- | --- | --- |
| Sarvam 105B | `sarvam-105b` / `sarvam-105b-conversations` | `POST /api/coach`, `POST /api/doubt-solver` | Set parsing, cues, grounded doubts |
| Saaras STT | `saaras:v4` (`mode: codemix`) | `POST /api/stt` | Hears Hinglish set logs |
| Bulbul TTS | `bulbul:v4-flash` | `POST /api/tts` | Speaks coaching cues (`shubh_enhi_ads`, fallback `bulbul:v3`) |
| Mayura Translate | `mayura:v1` | `POST /api/translate` | Skill-tree cue translation (fallback `sarvam-translate:v1`) |
| Language ID | `text-lid` | `POST /api/sarvam/lid` | Auto-detect language/script on coach input |
| Transliterate | `transliterate` | `POST /api/sarvam/transliterate` | Roman ↔ native Indic script on coach replies |
| Sarvam Vision | `sarvam-vision` | `POST /api/sarvam/scan-workout` | Whiteboard/PDF workout extraction → SQLite logs |
| Voice clone | `voices/clone` | `POST /api/sarvam/voice-clone` | Record ~10s, clone a coach voice, speak custom cues |

Languages: `en-IN`, `hi-IN`, `mr-IN`, `ta-IN`, `te-IN`, `bn-IN`.

## Architecture

```mermaid
flowchart TD
  Athlete[Athlete: voice, chips, plan, form, Sarvam Lab]
  Athlete --> STT["POST /api/stt · Saaras"]
  Athlete --> Coach["POST /api/coach · Sarvam 105B + RAG"]
  Athlete --> LID["POST /api/sarvam/lid"]
  Athlete --> Xlit["POST /api/sarvam/transliterate"]
  Athlete --> Scan["POST /api/sarvam/scan-workout · Vision"]
  Coach --> TTS["POST /api/tts · Bulbul"]
  Coach --> Logs["POST /api/logs"]
  Scan --> Logs
  Logs --> DB[(SQLite WAL · user-scoped)]
  DB --> State["GET /api/state"]
  State --> UI[Dashboard, Plan, Progress, Studio drawer]
  Coach --> Translate["POST /api/translate · Mayura"]
```

The Sarvam key stays on the server as `SARVAM_API_KEY`. Paid routes require a signed-in Grok Build caller in production. SQLite lives in `.repquest-data/repquest.db`, or `/tmp/repquest-data` when the working directory is read-only.

## Local setup

```bash
npm install
cp .env.example .env.local
```

Set the key in `.env.local`:

```bash
SARVAM_API_KEY=your_sarvam_api_key_here
```

```bash
npm run dev
npm test
npm run build
```

Open [http://localhost:3000](http://localhost:3000) or [http://localhost:3000/sarvam-lab](http://localhost:3000/sarvam-lab). `GET /api/health` returns `sarvamConfigured: true` when the key is loaded. Never commit `.env.local` or `.repquest-data/`.

## Tests

`npm test` runs **158** Vitest cases (API routes, RAG, pose geometry, habit reminders, warm-up routines, Sarvam Lab guards, and SQLite persistence).

## Open-source acknowledgements

- [Sm3th/Calisthenics_Skill_Tree](https://github.com/Sm3th/Calisthenics_Skill_Tree) — MIT. 35-skill prerequisite DAG.
- [yuhonas/free-exercise-db](https://github.com/yuhonas/free-exercise-db) — Unlicense. Body-only exercise corpus.
- [montasim/repstate](https://github.com/montasim/repstate) — MIT. Hysteresis rep-counter state machine.
- [Cao-unix/AI-Trainer](https://github.com/Cao-unix/AI-Trainer) — MIT. Body-line and lockout form heuristics.