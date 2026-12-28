# RepQuest — 2-minute judge demo script

**Opening hook (say this first):** *"Why should real fitness coaching only be for English speakers?"* — RepQuest is Sarvam-native: Auto-Language Mirror, Saaras codemix STT, 105B gym-talk coach, Bulbul TTS, Mayura translate & transliterate, and Vision on handwritten plans — built for the way athletes actually talk on the floor.

**Target length:** ~280–300 spoken words · **Frame:** 390×844 mobile · **App:** [repquest.apps.grok.bot](https://repquest.apps.grok.bot)

---

## Pre-recording checklist

1. Set the published app to **Public** and open the link in **incognito** once (no login).
2. `GET /api/health` → `sarvamConfigured: true` and `dbReady: true` (set `SARVAM_API_KEY` on the host if needed).
3. Record in a **390×844** mobile frame with a clear mic (lapel or quiet room).
4. Allow microphone permission before take one; have a one-line Hinglish sample ready.
5. Keep the app on **Home** before you hit record so the UI is visible within five seconds.

---

## Narration (timed beats)

### 0:00–0:15 — Problem & hook

*[App already open on Home — Day 1 card visible.]*

"Why should real fitness coaching only be for English speakers? You are mid-set on the floor — hands chalky, no spotter. RepQuest is hands-free and Hinglish-first: Sarvam hears codemix, reasons in gym-talk, and answers back in your language with Bulbul."

### 0:15–0:45 — Live hands-free Hinglish voice spotter

*[Tap **Log set by voice · Hinglish / Indic**. Mic expands under Log another way. Speak clearly:]*

"Bhai eight push-ups ho gaye, left shoulder tight hai."

*[Pause for transcript bubble, coach reply text, and Bulbul playback. Point at streak or XP toast if it fires.]*

"Saaras v4 caught the code-mix. Sarvam 105B parsed the set and context. Bulbul v4 answers out loud — STT, reasoning, and TTS in one flow, server-side key, zero login."

### 0:45–1:15 — Form checker + 3D + Skill Web

*[Switch to **Form**. Start a quick push-up check or show joint-angle readout; open **3D Angle Preview** on push-up. Then **Skills**, pinch-zoom the web, tap a node.]*

"Form runs MediaPipe Pose on-device — angles and cues without sending video to the cloud. Five rigged OpenGym3D humans for angle preview on core moves. The thirty-eight-node skill web is the progression map — log a set right from the graph."

### 1:15–1:35 — Plan, adaptive mode, Sarvam Vision

*[**Plan** tab: Week one cells, tap **Set 1**. Open **Customize** → Wheelchair/Seated or similar; show an **Adapted** swap. Open **Sarvam Lab** or Tools, run **scan workout** on a handwritten note photo.]*

"The thirty-day plan is structured by week, with recovery and adaptive swaps for real bodies. Sarvam Vision turns a handwritten routine into structured exercises — same stack judges can verify in the repo."

### 1:35–1:50 — Under the hood

*[Optional: flash README Sarvam table or `GET /api/health` JSON on screen for a second.]*

"Eight Sarvam products, on-device pose, SQLite state, three hundred eighty-eight Vitest tests in CI. API keys stay on the server; the PWA is installable with a matte charcoal UI documented in DESIGN.md."

### 1:50–2:00 — Honest next step & close

"Today this is a single-athlete session for fast judging — not yet multi-tenant cloud scale. The next step is shared team leaderboards with the same voice spotter. Try it: repquest.apps.grok.bot. RepQuest — your hands-free Hinglish calisthenics spotter."

---

**End card (optional 3s):** Live URL + "Sarvam Year-End Hackathon 2026 — Hit the Gym"