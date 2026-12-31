# RepQuest

**Why should real fitness coaching only be for English speakers?**

RepQuest exists because the gym floor in India runs on Hinglish, Tamil, Telugu, Marathi, and Bengali — not stiff translated menus. Sarvam’s Indic stack is the core product: **Auto-Language Mirror** (reply in the athlete’s language), **Saaras** codemix STT, **Sarvam 105B** native gym-talk coaching, **Bulbul** TTS, **Mayura** translate, transliterate, and **Sarvam Vision** on handwritten workouts — all in one hands-free calisthenics PWA.

**The first hands-free Hinglish/Indic AI spotter for bodyweight athletes.**

| | |
| --- | --- |
| **Live app** | [https://repquest.apps.grok.bot](https://repquest.apps.grok.bot) |
| **Track** | Hit the Gym — Sarvam Year-End Hackathon 2026 |
| **Stack** | Next.js 16 · TypeScript · SQLite · MediaPipe Pose · Three.js · 8 Sarvam AI Products · 443+ Vitest tests |

## Try it in 60 seconds (judge walkthrough — zero login)

1. **Home → `Log set by voice · Hinglish / Indic`** — Tap the matte voice row under **Start Day 1** (or today’s quest). Speak or type a code-mixed set (e.g. *"Bhai 8 push-ups ho gaye, left shoulder tight hai"*). Watch **Saaras v4** transcribe → **Sarvam 105B** parse reps/PR → **Bulbul v4** spoken coach reply.
2. **Plan tab** — Browse **Week 1–5** seven-day cells. Tap **Set 1 / 2 / 3**, try **Feeling sore? Switch to 5-min recovery**, or open **Customize** and set **Adaptive / Disability mode** (e.g. Wheelchair/Seated swaps hollow holds for seated equivalents).
3. **Form tab** — Run on-device **MediaPipe Pose** joint-angle form checks with spoken cues, or open **3D Angle Preview** (five rigged OpenGym3D GLBs: push-up, squat, plank, pistol squat, burpee).
4. **Skills tab** — Pinch-zoom the **38-node Calisthenics Skill Web** (Pull / Push / Legs / Core / Skills). Each node shows an **A–H+** grade, adjusted for optional height and weight on leverage skills. Skill detail includes original guides and a muscle map.
5. **Profile & Tools (`Sarvam Lab`)** — Check the unified streak and 30-day heatmap, play the **Weekly Coach Brief** (Sarvam 105B + Bulbul), run **Sarvam Vision** on a handwritten workout photo, and try **Instant Voice Cloning**.

## How RepQuest maps to the 5 judging criteria

| Criterion | Proof in app / repo |
| --- | --- |
| **Does it work?** | Public live app, no login wall; voice spotter → STT → coach → TTS → `POST /api/logs` in one flow; Plan set pills persist; Form runs MediaPipe in-browser; `npm test` (443+) + `npm run build` green; `GET /api/health` reports `dbReady` + `sarvamConfigured`. |
| **Sarvam depth** | All **8** Sarvam products wired with dedicated API routes (table below); codemix STT, Indic TTS, Vision scan, voice clone UI in Sarvam Lab; coach/doubt/workout-builder inject adaptive safety from profile. |
| **Usefulness** | 30-day resolution plans, adaptive modes, recovery floor, skill progression graph, evidence-backed programs, weekly balance brief, leaderboard — built for daily training, not a demo chatbot. |
| **Originality** | Hands-free **Hinglish/Indic** gym-floor voice spotter + calisthenics **skill DAG** + on-device form angles + disability-aware plan swaps in one PWA. |
| **Polish** | Matte Charcoal + Signal Orange system ([`DESIGN.md`](./DESIGN.md)); haptics/chimes/PR toasts; mobile-first 390×844 flows; honest scope section below. |

## Sarvam AI integration (all 8 products)

| Product | Model / endpoint | RepQuest route / surface |
| --- | --- | --- |
| **Sarvam 105B** | `sarvam-105b`, `sarvam-105b-conversations` | `/api/coach`, `/api/doubt-solver`, `/api/workout-builder`, `/api/weekly-review`, coach personas |
| **Bulbul** | `bulbul:v4-flash` | `/api/tts` — live cues, recovery, weekly brief playback |
| **Saaras** | `saaras:v4` (codemix) | `/api/stt` — mid-set Hinglish / Indic logging |
| **Mayura** | `mayura:v1` | `/api/translate` — Indic skill cues |
| **Language ID** | `/text-lid` | `/api/sarvam/lid` |
| **Transliterate** | `/transliterate` | `/api/sarvam/transliterate` |
| **Sarvam Vision** | `sarvam-vision` | `/api/sarvam/scan-workout` |
| **Voice clone** | `/voices/create`, `/voices/clone` | `/api/sarvam/voice-clone`, Sarvam Lab drawer |

**Languages:** `en-IN`, `hi-IN`, `mr-IN`, `ta-IN`, `te-IN`, `bn-IN`.

## Research-backed habit & psychology engine

- **Immediate micro-rewards** — haptic ticks, rest chimes, PR / rank celebration toasts on verified logs.
- **Goal-gradient motivation** — XP bar, rank ladder, Skill Web node progress rings.
- **BJ Fogg tiny habits** — **5-min recovery** floor when sore; **Streak Freeze** shield on Home.
- **Implementation intentions** — **Excuse Destroyer** micro-quests when motivation drops.
- **Boss Fights** — threshold challenges tied to skill nodes.
- **Proof-verified leaderboard** — community ranks from logged, server-validated sets (not self-reported chat).

## Design system & architecture

UI follows [`DESIGN.md`](./DESIGN.md): **Matte Charcoal** shell `#111110`, **Signal Orange** actions `#ea580c`, flat forest green for completion — no neon bloom or violet accents.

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

### Security and privacy

- **`SARVAM_API_KEY` server-only** — never shipped to the browser
- **Signed HttpOnly session cookies** + verified caller auth on mutating routes in production
- **Rate limits bound to verified identity** (`429` + `Retry-After`)
- **CSP, HSTS, `poweredByHeader: false`**, upload MIME/size caps, sanitized API errors
- **MediaPipe Pose runs on-device** for form checks (video stays local unless you export proof)

### Local setup

```bash
npm install
cp .env.example .env.local
# optional for full Sarvam stack:
# SARVAM_API_KEY=your_sarvam_api_key_here
npm run dev    # http://localhost:3000
npm test       # 443+ tests
npm run build
```

**Health:** `GET /api/health` → `{ status, app, sarvamConfigured, dbReady, timestamp }` (or `503` if SQLite fails).

**Data:** SQLite under `.repquest-data/repquest.db` (or `REPQUEST_DATA_DIR`). Do not commit `.env.local` or database files.

**PWA:** `public/manifest.json` — standalone shell, theme `#111110` / accent `#ea580c` (see `icon.svg`).

## Where it stops (honest scope)

- **Single-athlete session** on local SQLite — no login wall for fast judging; container disk may reset on redeploy (state is per deployment, not a multi-user cloud product yet).
- **3D rigged GLBs** cover **five** core moves in Form Guide; other exercises use coach video / MediaPipe live checks until more rigs land.
- **Sarvam routes** return clean offline fallbacks when `SARVAM_API_KEY` is unset (banner on Home; health shows `sarvamConfigured: false`).

## Demo script

Word-for-word **2-minute judge narration:** [`DEMO_SCRIPT.md`](./DEMO_SCRIPT.md).

## Acknowledgements

- [AssiamahS/opengym3d](https://github.com/AssiamahS/opengym3d) — MIT (project) + CC0 Mesh2Motion mocap; bundled rigged GLBs under `public/models/opengym3d/` for the Form Guide 3D Angle Preview
- [Sm3th/Calisthenics_Skill_Tree](https://github.com/Sm3th/Calisthenics_Skill_Tree) — MIT
- [yuhonas/free-exercise-db](https://github.com/yuhonas/free-exercise-db) — Unlicense
- [montasim/repstate](https://github.com/montasim/repstate) — MIT
- [Cao-unix/AI-Trainer](https://github.com/Cao-unix/AI-Trainer) — MIT
- Inspired by [Leverage (leverage.fit)](https://leverage.fit). Skill grades, guides, check-in flow, and the muscle map in RepQuest are original; Leverage content was not copied. See [`docs/LEVERAGE_SOURCES.md`](./docs/LEVERAGE_SOURCES.md).