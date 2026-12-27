# RepQuest design system — Matte Charcoal + Signal Orange

Human-crafted athletic UI (Strava / Whoop / Apple Watch Ultra). **No acid lime, no violet/purple accents, no colored blooms or glossy gradients.**

## 60 / 30 / 10

- **60%** — Matte charcoal surfaces (`--bg`, `--surface-1`, `--surface-2`, `--surface-3`)
- **30%** — Bone white ink and warm stone muted text
- **10%** — Signal Orange for primary actions, streaks, and wayfinding; forest green for completion/mastery only

## Color tokens (`src/app/globals.css`)

| Token | Value | Use |
|-------|--------|-----|
| `--bg` | `#111110` | App shell |
| `--surface-1` | `#191918` | Cards, primary panels |
| `--surface-2` | `#232321` | Nested panels, inputs |
| `--surface-3` | `#2c2c29` | Elevated chips |
| `--color-stage` | `#141413` | 3D / media stage |
| `--text` | `#f5f4f0` | Primary copy |
| `--muted` | `#9b9993` | Secondary copy |
| `--line` | `rgba(255,255,255,0.07)` | Borders |
| `--accent` | `#ea580c` | Primary CTA, active tab, streak |
| `--accent-dim` | `#c2410c` | Pressed primary |
| `--accent-soft` | `rgba(234,88,12,0.14)` | Tinted surfaces |
| `--color-mastery` / `--success` | `#2e9e5b` | Completed sets/days, mastery |
| `--color-rank-gold` | `#e5b84b` | Rank / PR highlights |
| `--color-rank-violet` | `#a8a29e` | **Warm stone only** (never purple) |
| `--warning` / `--color-heat` | `#d97706` | Warnings |
| `--danger` | `#dc2626` | Errors |

Surfaces are **warm neutral graphite**, not blue-tinted slate.

## Rules

1. **Zero bloom** — No colored `box-shadow` on `.rq-glow*`. Hero/profile use neutral inset highlight + black shadow only.
2. **Zero gradient CTAs** — `.rq-btn-primary` is flat `var(--accent)` with **white** label text.
3. **No aurora** — `.rq-ambient-radial` has `background-image: none`.
4. **Contrast** — Orange buttons/badges: `background: #ea580c` + `color: #ffffff` (WCAG AA).
5. **Adaptive / metadata chips** — `bg-[#232321] text-[#f5f4f0] border-white/15` or `bg-[#ea580c]/15 text-[#fb923c] border-[#ea580c]/30`. Never violet/purple.

## Radius scale

| Element | Radius |
|---------|--------|
| Cards (`.rq-card`) | `0.875rem` (14px) / `rounded-2xl` in Tailwind |
| Primary CTAs | `rounded-xl` |
| Secondary buttons | `rounded-xl` or `rounded-lg` |
| Small chips / status | `rounded-md` / `rounded-lg` |

Avoid bubbly `28px` corners and `rounded-full` on large primary CTAs.

## Utility classes

Prefer semantic tokens via CSS variables or Tailwind arbitrary values that match the table above. Reuse:

- `rq-btn-primary` / `rq-btn-secondary`
- `rq-card`, `rq-tab-active`
- `rq-badge-rank`, `rq-badge-mastery`

When adding UI, grep for legacy `#c8f135`, `lime-`, `purple-`, `violet-`, and `bg-gradient-to-` before merging.