"use client";

import {
  MUSCLE_LABELS,
  type MuscleId,
  type MuscleMapEntry,
} from "@/lib/skillMuscles";

const PRIMARY = "#ea580c";
const SECONDARY = "#d97706";
const IDLE = "#3a3936";
const LINE = "rgba(255,255,255,0.28)";

function fillFor(
  id: MuscleId,
  primary: Set<MuscleId>,
  secondary: Set<MuscleId>,
): string {
  if (primary.has(id)) return PRIMARY;
  if (secondary.has(id)) return SECONDARY;
  return IDLE;
}

export function MuscleMap({
  muscles,
  compact = false,
}: {
  muscles: MuscleMapEntry;
  compact?: boolean;
}) {
  const primary = new Set(muscles.primary);
  const secondary = new Set(muscles.secondary);
  const fill = (id: MuscleId) => fillFor(id, primary, secondary);

  return (
    <div className={compact ? "space-y-2" : "space-y-3"}>
      <div className="flex items-end justify-center gap-4">
        <figure className="text-center">
          <svg
            viewBox="0 0 80 160"
            className={compact ? "h-28 w-14" : "h-36 w-[4.5rem]"}
            role="img"
            aria-label="Front muscle map"
          >
            <BodyOutline />
            <ellipse cx="40" cy="18" rx="9" ry="11" fill={IDLE} stroke={LINE} />
            <path d="M28 32 Q40 28 52 32 L54 48 Q40 52 26 48 Z" fill={fill("traps")} />
            <path d="M22 40 Q18 48 22 58 L30 54 Q28 46 30 40 Z" fill={fill("front-delts")} />
            <path d="M58 40 Q62 48 58 58 L50 54 Q52 46 50 40 Z" fill={fill("front-delts")} />
            <path d="M18 46 Q14 56 18 68 L24 64 Q22 54 24 46 Z" fill={fill("side-delts")} />
            <path d="M62 46 Q66 56 62 68 L56 64 Q58 54 56 46 Z" fill={fill("side-delts")} />
            <path d="M28 48 Q40 46 52 48 L50 64 Q40 68 30 64 Z" fill={fill("chest")} />
            <path d="M30 66 Q40 70 50 66 L48 92 Q40 96 32 92 Z" fill={fill("core")} />
            <path d="M22 58 Q18 72 22 86 L28 82 Q26 70 28 58 Z" fill={fill("biceps")} />
            <path d="M58 58 Q62 72 58 86 L52 82 Q54 70 52 58 Z" fill={fill("biceps")} />
            <path d="M20 86 Q18 100 22 112 L27 108 Q25 96 26 86 Z" fill={fill("forearms")} />
            <path d="M60 86 Q62 100 58 112 L53 108 Q55 96 54 86 Z" fill={fill("forearms")} />
            <ellipse cx="22" cy="116" rx="4" ry="3" fill={fill("wrists")} />
            <ellipse cx="58" cy="116" rx="4" ry="3" fill={fill("wrists")} />
            <path d="M32 94 Q40 98 48 94 L50 104 Q40 108 30 104 Z" fill={fill("hip-flexors")} />
            <path d="M30 106 Q28 128 32 146 L38 146 Q38 128 38 108 Z" fill={fill("quads")} />
            <path d="M50 106 Q52 128 48 146 L42 146 Q42 128 42 108 Z" fill={fill("quads")} />
          </svg>
          <figcaption className="mt-1 text-[10px] uppercase tracking-wide text-[#9b9993]">
            Front
          </figcaption>
        </figure>
        <figure className="text-center">
          <svg
            viewBox="0 0 80 160"
            className={compact ? "h-28 w-14" : "h-36 w-[4.5rem]"}
            role="img"
            aria-label="Back muscle map"
          >
            <BodyOutline />
            <ellipse cx="40" cy="18" rx="9" ry="11" fill={IDLE} stroke={LINE} />
            <path d="M26 32 Q40 28 54 32 L56 50 Q40 54 24 50 Z" fill={fill("traps")} />
            <path d="M22 42 Q18 50 22 60 L30 56 Q28 48 30 42 Z" fill={fill("rear-delts")} />
            <path d="M58 42 Q62 50 58 60 L50 56 Q52 48 50 42 Z" fill={fill("rear-delts")} />
            <path d="M26 50 Q40 48 54 50 L52 68 Q40 72 28 68 Z" fill={fill("upper-back")} />
            <path d="M24 58 Q20 74 26 88 L34 82 Q30 70 32 58 Z" fill={fill("lats")} />
            <path d="M56 58 Q60 74 54 88 L46 82 Q50 70 48 58 Z" fill={fill("lats")} />
            <path d="M22 60 Q18 74 22 88 L28 84 Q26 72 28 60 Z" fill={fill("triceps")} />
            <path d="M58 60 Q62 74 58 88 L52 84 Q54 72 52 60 Z" fill={fill("triceps")} />
            <path d="M32 84 Q40 88 48 84 L47 100 Q40 104 33 100 Z" fill={fill("lower-back")} />
            <path d="M30 100 Q40 106 50 100 L52 116 Q40 122 28 116 Z" fill={fill("glutes")} />
            <path d="M30 116 Q28 134 32 148 L38 148 Q38 132 38 118 Z" fill={fill("hamstrings")} />
            <path d="M50 116 Q52 134 48 148 L42 148 Q42 132 42 118 Z" fill={fill("hamstrings")} />
            <path d="M32 148 Q34 156 36 158 L38 148 Z" fill={fill("calves")} />
            <path d="M48 148 Q46 156 44 158 L42 148 Z" fill={fill("calves")} />
          </svg>
          <figcaption className="mt-1 text-[10px] uppercase tracking-wide text-[#9b9993]">
            Back
          </figcaption>
        </figure>
      </div>
      <ul className="flex flex-wrap gap-1.5">
        {muscles.primary.map((id) => (
          <li
            key={`p-${id}`}
            className="rounded-md bg-[#ea580c]/15 px-2 py-1 text-[11px] font-semibold text-[#fdba74]"
          >
            {MUSCLE_LABELS[id]}
          </li>
        ))}
        {muscles.secondary.map((id) => (
          <li
            key={`s-${id}`}
            className="rounded-md border border-[#d97706]/35 px-2 py-1 text-[11px] text-[#f5f4f0]"
          >
            {MUSCLE_LABELS[id]}
          </li>
        ))}
      </ul>
      <p className="flex flex-wrap gap-3 text-[10px] text-[#9b9993]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-sm bg-[#ea580c]" aria-hidden />
          Primary
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-sm bg-[#d97706]" aria-hidden />
          Secondary
        </span>
      </p>
    </div>
  );
}

function BodyOutline() {
  return (
    <path
      d="M40 6
         C48 6 52 12 52 18
         C52 24 48 28 46 30
         L58 36
         C66 40 70 50 68 62
         L64 88
         C63 96 60 104 58 112
         L56 118
         L54 118
         L56 86
         L52 70
         L50 100
         L52 148
         L48 158
         L42 158
         L40 120
         L38 158
         L32 158
         L28 148
         L30 100
         L28 70
         L24 86
         L26 118
         L24 118
         L22 112
         C20 104 17 96 16 88
         L12 62
         C10 50 14 40 22 36
         L34 30
         C32 28 28 24 28 18
         C28 12 32 6 40 6 Z"
      fill="#232321"
      stroke={LINE}
    />
  );
}
