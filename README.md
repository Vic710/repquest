# RepQuest

**Duolingo for calisthenics.** Daily quests, a progression skill tree, a curated bodyweight knowledge base, and a real-time Sarvam AI voice coach that hears your set in English, Hinglish, or Indic languages, logs reps and XP, and speaks the next cue.

Built for the **Sarvam Year-End Hackathon 2026** — Track: *Hit the Gym*. The app runs Saaras STT, Sarvam 105B, Bulbul TTS, and Mayura Translate, plus a MediaPipe form checker and interactive 3D tutorials.

## Sarvam products used

| Stage | Product | Model | Role |
| --- | --- | --- | --- |
| 1 | **Saaras** speech-to-text | `saaras:v4` | Hears the set (`mode: codemix`) in English / Hinglish / Indic speech |
| 2 | **Sarvam 105B** | `sarvam-105b-conversations` | Fast set parsing, XP, and a spoken coaching cue |
| 2b | **Sarvam 105B** | `sarvam-105b` | Grounded form / progression doubt solving over the local KB |
| 3 | **Bulbul** text-to-speech | `bulbul:v4-flash` | Speaks the cue (`speaker: shubh_enhi_ads`, fallback `bulbul:v3` / `shubh`) |
| 4 | **Mayura** translate | `mayura:v1` | Translates skill-tree cues on demand (fallback `sarvam-translate:v1`) |

Deprecated models such as `sarvam-m` are not used.

## Supported Indian languages

The header switcher covers six codes used across STT, coach replies, and TTS:

- `en-IN` — English / Hinglish
- `hi-IN` — Hindi
- `mr-IN` — Marathi
- `ta-IN` — Tamil
- `te-IN` — Telugu
- `bn-IN` — Bengali

Hinglish set logs such as *"Aaj 8 pull ups kiye, last 2 mein kipping hui"* are first-class input.

## Architecture

```text
Browser (MediaRecorder / quick chips / text)
        │
        ▼
 POST /api/stt  ──►  Saaras v4  (multipart, saaras:v4, codemix)
        │ transcript
        ▼
 POST /api/coach ──►  RAG over src/data/calisthenics-kb.ts
        │              ├─ set log  → sarvam-105b-conversations
        │              └─ doubt    → sarvam-105b
        │ structured JSON + coachCue
        ▼
 POST /api/tts  ──►  Bulbul v4-flash  (fallback bulbul:v3)
        │ base64 WAV
        ▼
 Auto-play "Spoken by Sarvam Bulbul" + XP / skill-tree update (SQLite + localStorage cache)

 POST /api/translate ──► Mayura v1 (fallback sarvam-translate:v1)
        │ translated skill-tree cues, cached in the browser
```

The Sarvam API key stays on the server (`process.env.SARVAM_API_KEY`). Browser code only talks to `/api/stt`, `/api/coach`, `/api/tts`, and `/api/health`.

Knowledge base tracks: **Pull**, **Push**, **Legs**, **Core**, and **Skills** (handstand, L-sit, muscle-up, front lever, pistol squat), with Recommended Routine / Overcoming Gravity / Hybrid Calisthenics unlocks such as `3×8` clean reps or a `3×30s` hold.

The **Form Checker** tab uses MediaPipe `PoseLandmarker` for webcam and uploads, plus instant demo poses. A hysteresis rep counter tracks TOP / ECCENTRIC / BOTTOM / CONCENTRIC, scores body-line form, and can auto-log the set. Measured joint angles go to Sarvam 105B and Bulbul for a spoken correction. The **3D Tutorial** tab animates the selected skill-tree movement with Three.js.

The skill tree now follows the 35-skill prerequisite DAG from Sm3th/Calisthenics_Skill_Tree, while keeping RepQuest unlock benchmarks, cues, and XP. Ask Coach RAG searches that tree plus 191 body-only exercises from yuhonas/free-exercise-db.

Athlete progress is stored server-side in SQLite (`better-sqlite3`, WAL) under `.repquest-data/repquest.db`, or `/tmp/repquest-data` if the working directory is read-only. Every query is scoped to the signed-in `userId` (`local-athlete` in local development). `GET /api/state` hydrates the dashboard, and the **Progress & Journey** tab shows the 30-day heatmap, PRs, form-check history, and usage stats.

## Local setup

1. Install dependencies:

```bash
npm install
```

2. Copy the example env file and add your Sarvam key:

```bash
cp .env.example .env.local
```

```bash
SARVAM_API_KEY=your_sarvam_api_key_here
```

Get a key from [Sarvam AI](https://dashboard.sarvam.ai/). Never commit `.env.local`.

3. Start the app:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

4. Optional checks:

```bash
npm run typecheck
npm test
npm run build
```

`GET /api/health` returns `{ "ok": true, "sarvamConfigured": true }` when the key is loaded.

## Demo loop (15 seconds)

1. Confirm the rank pill reads **Iron Initiate · Lv. 3** and the Pull quest is **3×8 Clean Pull-Ups**.
2. Tap a quick chip, for example **Aaj 8 pull ups kiye, last 2 mein kipping hui**.
3. Watch the pipeline light up: Saaras (skipped for chips) → Sarvam 105B → Bulbul, with live latency.
4. XP badge, coaching cue, and Bulbul playback land on the same card.
5. Open a skill-tree node and ask a form doubt to exercise RAG + `sarvam-105b`.

Hands-free path: **Tap to Speak** records with `MediaRecorder`, then runs STT → coach → TTS automatically.

## API routes

| Route | Method | Upstream |
| --- | --- | --- |
| `/api/health` | `GET` | Local config check |
| `/api/stt` | `POST` | `https://api.sarvam.ai/speech-to-text` |
| `/api/coach` | `POST` | `https://api.sarvam.ai/v2/chat/completions` |
| `/api/tts` | `POST` | `https://api.sarvam.ai/text-to-speech` |
| `/api/translate` | `POST` | `https://api.sarvam.ai/translate` |

All Sarvam calls send `api-subscription-key`.

## Open-source attributions

- [Sm3th/Calisthenics_Skill_Tree](https://github.com/Sm3th/Calisthenics_Skill_Tree) — MIT. 35-skill prerequisite DAG.
- [yuhonas/free-exercise-db](https://github.com/yuhonas/free-exercise-db) — Unlicense. Body-only exercise text corpus in `src/data/bodyweight-corpus.json` (no images).
- [montasim/repstate](https://github.com/montasim/repstate) — MIT. Hysteresis rep-counter state machine.
- [Cao-unix/AI-Trainer](https://github.com/Cao-unix/AI-Trainer) — MIT. Body-line and lockout form heuristics.

Refresh the exercise corpus with `npm run data:corpus`.

## Stack

- Next.js App Router, TypeScript, Tailwind CSS
- Local persistence for streak, XP, logged sets, and unlocked nodes
- MediaPipe Pose form checker and React Three Fiber tutorials
- Vitest coverage for RAG retrieval, set parsing, pose faults, progress, health, coach, translate fallback, and TTS fallback
