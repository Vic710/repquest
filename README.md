# RepQuest

**Live app:** [https://repquest.apps.grok.bot](https://repquest.apps.grok.bot)

**Track:** Sarvam Year-End Hackathon 2026 — **Hit the Gym** (Fitness / 2027 New Year Resolution Habit Tracker)

RepQuest is a mobile-first calisthenics coach: speak a set in Hinglish, hear Bulbul’s next cue, protect your streak on sore days, and share a PR story card when you earn it.

## All 8 Sarvam AI products wired

| Product | Models / APIs | Where it shows up |
| --- | --- | --- |
| **Sarvam 105B** | `sarvam-105b`, `sarvam-105b-conversations` | RAG doubt solver, workout builder, **3 coach personas** (Encouraging, Drill Sgt, Gym Bro), **recovery cues** |
| **Bulbul** | `bulbul:v4-flash` | Live voice coaching, rest-timer hype, recovery playback |
| **Saaras** | `saaras:v4` (codemix) | Hands-free Hinglish mid-set logging |
| **Mayura** | `mayura:v1` | Indic translation for skill-tree cues |
| **Language ID** | `text-lid` | Inline language detection on coach input |
| **Transliterate** | `transliterate` | Roman ↔ native script toggle on coach replies |
| **Sarvam Vision** | `sarvam-vision` | Whiteboard / PDF workout scanner → structured plan |
| **Instant voice clone** | `/voices/create` + `/voices/clone` | Custom coach voice in Sarvam Lab |

Languages: `en-IN`, `hi-IN`, `mr-IN`, `ta-IN`, `te-IN`, `bn-IN`.

## Flagship features

- **3-Tap 2027 Goal Setup** — goal, coach persona, equipment, language; skip anytime
- **Active Workout Player** — rest timer, set logging, Bulbul voice cues
- **AI Form Checker** — MediaPipe Pose, **1-tap 30 fps Live Demo**, live voice form cues
- **Interactive 3D Exercise Viewer** — Three.js tutorials with **Check my form →** handoff
- **Skill tree & daily 2-min micro-challenges** — XP, streaks, persona-aware coach
- **Progress & PRs analytics** — 7-day inline SVG chart, PR board, authenticated **Undo** (`DELETE /api/logs/[id]`)
- **1-tap shareable PR story cards** — client-side **1080×1350** PNG (`navigator.share` + download fallback)
- **5-min smart recovery & streak-saver** — mobility flows, +20 XP quick complete, coach/TTS recovery plan
- **Installable mobile PWA** — `manifest.webmanifest`, offline pill, safe-area thumb nav

## Security & engineering

- **Verified caller auth** on mutating and Sarvam routes (production)
- **Verified-identity rate limits** — sliding window `429` + `Retry-After` (not spoofable via `x-forwarded-for` / `x-repquest-user`)
- **Upload caps** — strict MIME + size (`400` / `413`)
- **HTTP security headers** — CSP, HSTS, `X-Frame-Options: DENY`, `Permissions-Policy`, `poweredByHeader: false`
- **CSV formula-injection escaping** and **sanitized API errors** (no keys, paths, or stack traces)
- **`224+` Vitest tests** — run `npm test` for the current count

## Quick start

```bash
npm install
cp .env.example .env.local
```

Add your Sarvam key:

```bash
SARVAM_API_KEY=your_sarvam_api_key_here
```

```bash
npm run dev    # http://localhost:3000
npm test
npm run build
```

- **`GET /api/health`** — `{ status: "ok", app: "repquest", sarvamConfigured, dbReady, timestamp }` (or `503` degraded if SQLite fails)
- SQLite data: `.repquest-data/repquest.db` (or `REPQUEST_DATA_DIR`). Never commit `.env.local` or DB files.

## Architecture (high level)

```mermaid
flowchart LR
  Athlete[Mobile / PWA client]
  Athlete --> STT[POST /api/stt]
  Athlete --> Coach[POST /api/coach]
  Athlete --> Vision[POST /api/sarvam/scan-workout]
  Coach --> TTS[POST /api/tts]
  Coach --> Logs[POST /api/logs]
  Vision --> Logs
  Logs --> DB[(SQLite)]
  DB --> State[GET /api/state]
```

## Open-source acknowledgements

- [Sm3th/Calisthenics_Skill_Tree](https://github.com/Sm3th/Calisthenics_Skill_Tree) — MIT
- [yuhonas/free-exercise-db](https://github.com/yuhonas/free-exercise-db) — Unlicense
- [montasim/repstate](https://github.com/montasim/repstate) — MIT
- [Cao-unix/AI-Trainer](https://github.com/Cao-unix/AI-Trainer) — MIT