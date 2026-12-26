# RepQuest

**Duolingo for calisthenics.** RepQuest turns a New Year gym resolution into a daily habit: speak a set in Hinglish, get a grounded coaching cue, and keep the streak alive.

## Problem

January gym plans in India often die in the first two weeks. Lifters train in noisy gyms, mix Hindi and English, and have no coach checking form or telling them what to do tomorrow. RepQuest is built for the Sarvam Year-End Hackathon **Hit the Gym** track: a voice-first calisthenics coach that logs the set, protects the streak, and shows the 30-day journey.

## Features

- **Voice-first Hinglish logging.** Tap to speak, or type a set such as *"Aaj 8 pull ups kiye, last 2 mein kipping hui"*. Saaras hears the set, Sarvam 105B parses it, and Bulbul speaks the next cue.
- **RAG doubt solver.** Questions are grounded in a 35-node skill tree plus 191 body-only exercises, so unlock standards stay tied to the local knowledge base.
- **MediaPipe AI Form Checker + hysteresis rep counter.** Webcam, upload, or instant demo poses for push-ups, squats, pull-ups, plank, dips, and pike push-ups. Joint angles, body-line score, and a TOP / ECCENTRIC / BOTTOM / CONCENTRIC counter feed a spoken Sarvam correction.
- **Interactive 3D tutorials.** React Three Fiber playback, speed control, and a phase scrubber for the 6 core movements.
- **Installable PWA shell.** Standalone manifest, Apple web-app meta, and a service worker so RepQuest can sit on a phone home screen.
- **35-node prerequisite skill tree.** Pull, push, legs, core, and skills, with unlock benchmarks and XP.
- **30-day guided resolution plans.** Goal- and level-specific days, set logging, and a Bulbul voice rest timer.
- **SQLite Progress & Journey heatmap.** Server-side XP, PRs, streaks, completed plan days, form-check history, and a 30-day consistency grid.

## Sarvam AI

| Product | Model | Endpoint | Role |
| --- | --- | --- | --- |
| Saaras STT | `saaras:v4` | `POST https://api.sarvam.ai/speech-to-text` | Hears the set with `mode: codemix` |
| Sarvam 105B | `sarvam-105b-conversations` | `POST https://api.sarvam.ai/v2/chat/completions` | Parses the set log and writes the spoken cue |
| Sarvam 105B | `sarvam-105b` | `POST https://api.sarvam.ai/v2/chat/completions` | Answers grounded form and progression doubts |
| Bulbul TTS | `bulbul:v4-flash` | `POST https://api.sarvam.ai/text-to-speech` | Speaks coaching cues and rest-timer prompts (`speaker: shubh_enhi_ads`, fallback `bulbul:v3` / `shubh`) |
| Mayura Translate | `mayura:v1` | `POST https://api.sarvam.ai/translate` | Translates skill cues (fallback `sarvam-translate:v1`) |

Languages: `en-IN`, `hi-IN`, `mr-IN`, `ta-IN`, `te-IN`, `bn-IN`.

## Architecture

```mermaid
flowchart TD
  Athlete[Athlete: voice, chip, guided set, or form check]
  Athlete --> STT["POST /api/stt · Saaras saaras:v4"]
  Athlete --> Coach["POST /api/coach · Sarvam 105B + RAG"]
  Coach --> TTS["POST /api/tts · Bulbul bulbul:v4-flash"]
  Coach --> Logs["POST /api/logs · XP, PR, streak"]
  Plan[30-Day Plan] --> Logs
  Plan --> Days["POST /api/plan-days · completedDays"]
  Logs --> DB[(SQLite WAL · user-scoped)]
  Days --> DB
  DB --> State["GET /api/state"]
  State --> UI[Dashboard, Progress heatmap, Guided plan]
  Coach --> Translate["POST /api/translate · Mayura mayura:v1"]
```

The Sarvam key stays on the server as `SARVAM_API_KEY`. Athlete rows are scoped to the signed-in `userId`, or `local-athlete` in local development. SQLite lives in `.repquest-data/repquest.db`, or `/tmp/repquest-data` when the working directory is read-only.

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
```

Open [http://localhost:3000](http://localhost:3000). `GET /api/health` returns `sarvamConfigured: true` when the key is loaded. Never commit `.env.local` or `.repquest-data/`.

## Open-source acknowledgements

- [Sm3th/Calisthenics_Skill_Tree](https://github.com/Sm3th/Calisthenics_Skill_Tree) — MIT. 35-skill prerequisite DAG.
- [yuhonas/free-exercise-db](https://github.com/yuhonas/free-exercise-db) — Unlicense. Body-only exercise corpus.
- [montasim/repstate](https://github.com/montasim/repstate) — MIT. Hysteresis rep-counter state machine.
- [Cao-unix/AI-Trainer](https://github.com/Cao-unix/AI-Trainer) — MIT. Body-line and lockout form heuristics.
