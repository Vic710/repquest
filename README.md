# RepQuest

**Live app:** [https://repquest.apps.grok.bot](https://repquest.apps.grok.bot)

**Hackathon:** Sarvam Year-End Hackathon 2026 — **Hit the Gym** (fitness / 2027 habit tracker)

RepQuest is a mobile-first calisthenics coach: a WHOOP-dark, emoji-free training surface with an interactive skill constellation, gym-floor live sessions, MediaPipe form checks, and Sarvam-105B weekly debriefs you can hear in Bulbul.

## Feature highlights

| Area | What you get |
| --- | --- |
| **38-node Skill Web** | Interactive calisthenics DAG on Skills — **In Progress** vs **Available**, **Next up** focus, inline **Log a set** → `POST /api/logs` |
| **Programs library** | **6 evidence-backed** followable programs on Plan (curated sources + handoffs into live session) |
| **Live workout session** | Rest timer, Bulbul voice cues, STT voice log, shareable summary card |
| **3D form viewer** | Three.js tutorials with **Check my form →** into the AI form checker |
| **AI form checker** | Client-side **MediaPipe Pose**, live demo, peer-auditable proof clips, **video-verified sets (+50% XP)** |
| **Weekly Coach Brief** | **5-pillar balance**, Sarvam-105B structured `weekly_brief` JSON, Bulbul TTS playback on Progress |

## Sarvam AI integration (all 8 products)

| Product | Model / endpoint | RepQuest surface |
| --- | --- | --- |
| **Sarvam 105B** | `sarvam-105b`, `sarvam-105b-conversations` | `/api/coach`, `/api/doubt-solver`, `/api/workout-builder`, weekly brief, coach personas |
| **Bulbul** | `bulbul:v4-flash` | `/api/tts` — live cues, recovery, weekly brief playback |
| **Saaras** | `saaras:v4` (codemix) | `/api/stt` — mid-set Hinglish logging |
| **Mayura** | `mayura:v1` | `/api/translate` — Indic skill cues |
| **Language ID** | `/text-lid` | `/api/sarvam/lid` |
| **Transliterate** | `/transliterate` | `/api/sarvam/transliterate` |
| **Sarvam Vision** | `sarvam-vision` | `/api/sarvam/scan-workout` |
| **Voice clone** | `/voices/create`, `/voices/clone` | `/api/sarvam/voice-clone`, Sarvam Lab |

Languages wired: `en-IN`, `hi-IN`, `mr-IN`, `ta-IN`, `te-IN`, `bn-IN`.

## Security and privacy

- **`SARVAM_API_KEY` server-only** — never shipped to the browser
- **Signed HttpOnly session cookies** + verified caller auth on mutating routes in production
- **Rate limits bound to verified identity** (`429` + `Retry-After`; not spoofable via proxy headers)
- **CSP, HSTS, `poweredByHeader: false`**, upload MIME/size caps, sanitized API errors
- **MediaPipe Pose runs on-device** for form checks (video stays local unless you export proof)

## Local setup

```bash
npm install
cp .env.example .env.local
```

Add Sarvam:

```bash
SARVAM_API_KEY=your_sarvam_api_key_here
```

```bash
npm run dev    # http://localhost:3000
npm test
npm run build
```

**Health:** `GET /api/health` → `{ status, app, sarvamConfigured, dbReady, timestamp }` (or `503` if SQLite fails).

**Data:** SQLite under `.repquest-data/repquest.db` (or `REPQUEST_DATA_DIR`). Do not commit `.env.local` or database files.

## PWA

Installable via `public/manifest.json` — standalone shell, `#0A0B0E` theme, lime vector icons (`icon.svg`, `apple-icon.svg`).

## Architecture

```mermaid
flowchart LR
  Client[Mobile PWA]
  Client --> STT[POST /api/stt]
  Client --> Coach[POST /api/coach]
  Client --> Pose[MediaPipe browser]
  Client --> Logs[POST /api/logs]
  Coach --> TTS[POST /api/tts]
  Logs --> DB[(SQLite)]
  DB --> State[GET /api/state]
```

## Acknowledgements

- [AssiamahS/opengym3d](https://github.com/AssiamahS/opengym3d) — MIT (project) + CC0 Mesh2Motion mocap; bundled rigged GLBs under `public/models/opengym3d/` for the Form Guide 3D Angle Preview
- [Sm3th/Calisthenics_Skill_Tree](https://github.com/Sm3th/Calisthenics_Skill_Tree) — MIT
- [yuhonas/free-exercise-db](https://github.com/yuhonas/free-exercise-db) — Unlicense
- [montasim/repstate](https://github.com/montasim/repstate) — MIT
- [Cao-unix/AI-Trainer](https://github.com/Cao-unix/AI-Trainer) — MIT