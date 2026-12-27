"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  PlayIcon,
  TargetIcon,
} from "@/components/Icons";
import { isLanguageCode } from "@/lib/languages";
import type { LanguageCode } from "@/lib/types";
import {
  FOLLOWED_PROGRAM_STORAGE_KEY,
  PROGRAMS_CATALOG,
  filterPrograms,
  searchPrograms,
  formatProgramTarget,
  programDayToActiveSession,
  type EvidenceProgram,
  type ProgramDay,
} from "@/lib/programsCatalog";
import type { ActiveWorkoutSession } from "@/lib/activeWorkout";

type ChipId = "all" | "beginner" | "intermediate" | "no-equipment";

const CHIPS: { id: ChipId; label: string }[] = [
  { id: "all", label: "All" },
  { id: "beginner", label: "Beginner" },
  { id: "intermediate", label: "Intermediate" },
  { id: "no-equipment", label: "No equipment" },
];

export function ProgramsLibrary({
  languageCode,
  onStartDay,
}: {
  languageCode: string;
  onStartDay: (session: ActiveWorkoutSession) => void;
}) {
  const language: LanguageCode = isLanguageCode(languageCode) ? languageCode : "en-IN";
  const [chip, setChip] = useState<ChipId>("all");
  const [followedId, setFollowedId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [evidenceOpenId, setEvidenceOpenId] = useState<string | null>(null);
  const [showAllPrograms, setShowAllPrograms] = useState(false);
  const [programSearchQuery, setProgramSearchQuery] = useState("");

  useEffect(() => {
    try {
      const stored = localStorage.getItem(FOLLOWED_PROGRAM_STORAGE_KEY);
      if (stored) setFollowedId(stored);
    } catch {
      /* ignore */
    }
  }, []);

  const programs = useMemo(() => {
    const filter =
      chip === "beginner"
        ? { level: "Beginner" as const }
        : chip === "intermediate"
          ? { level: "Intermediate" as const }
          : chip === "no-equipment"
            ? { noEquipmentOnly: true }
            : {};
    const filtered = filterPrograms(PROGRAMS_CATALOG, filter);
    return searchPrograms(filtered, programSearchQuery);
  }, [chip, programSearchQuery]);

  const visiblePrograms = useMemo(() => {
    if (showAllPrograms || chip !== "all") return programs;
    return programs.slice(0, 2);
  }, [programs, showAllPrograms, chip]);

  const followProgram = useCallback((id: string) => {
    setFollowedId(id);
    try {
      localStorage.setItem(FOLLOWED_PROGRAM_STORAGE_KEY, id);
    } catch {
      /* ignore */
    }
  }, []);

  function startDay(program: EvidenceProgram, day: ProgramDay) {
    onStartDay(programDayToActiveSession(program, day, language));
  }

  return (
    <section className="mb-4 overflow-x-hidden" aria-labelledby="programs-library-heading">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#9b9993]">
            Evidence-backed programs
          </p>
          <h2
            id="programs-library-heading"
            className="font-[family-name:var(--font-bebas)] text-3xl leading-none text-[#f5f4f0]"
          >
            Follow a proven plan
          </h2>
        </div>
        <TargetIcon size={22} className="shrink-0 text-[#ea580c]" aria-hidden />
      </div>

      <input
        type="search"
        value={programSearchQuery}
        onChange={(event) => {
          setProgramSearchQuery(event.target.value);
          setShowAllPrograms(true);
        }}
        aria-label="Search programs by name or exercises"
        placeholder="Search plans & programs"
        className="mt-3 min-h-[44px] w-full rounded-2xl border border-white/[0.08] bg-[#191918] px-3 py-2 text-sm"
      />

      <div className="mt-3 flex max-w-full gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {CHIPS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setChip(item.id);
              setShowAllPrograms(false);
            }}
            className={`shrink-0 min-h-[44px] rounded-full px-4 text-xs font-semibold ${
              chip === item.id
                ? "bg-[#ea580c] text-white"
                : "border border-white/[0.08] bg-[#191918] text-[#f5f4f0]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {programs.length === 0 && programSearchQuery.trim() ? (
        <p className="mt-3 rounded-2xl border border-white/10 bg-white/5 px-3 py-4 text-sm text-[#9b9993]">
          No programs match that search.
        </p>
      ) : null}
      <ul className="mt-3 space-y-3">
        {visiblePrograms.map((program) => (
          <ProgramCard
            key={program.id}
            program={program}
            following={followedId === program.id}
            expanded={expandedId === program.id}
            evidenceOpen={evidenceOpenId === program.id}
            onToggleExpand={() =>
              setExpandedId((current) => (current === program.id ? null : program.id))
            }
            onToggleEvidence={() =>
              setEvidenceOpenId((current) => (current === program.id ? null : program.id))
            }
            onFollow={() => followProgram(program.id)}
            onStartDay={(day) => startDay(program, day)}
          />
        ))}
      </ul>
      {programs.length > 2 && chip === "all" && !showAllPrograms ? (
        <button
          type="button"
          onClick={() => setShowAllPrograms(true)}
          className="mt-2 min-h-[44px] w-full rounded-full border border-white/15 px-4 text-xs font-semibold text-[#ea580c]"
        >
          Show all programs ({programs.length})
        </button>
      ) : null}
    </section>
  );
}

function ProgramCard({
  program,
  following,
  expanded,
  evidenceOpen,
  onToggleExpand,
  onToggleEvidence,
  onFollow,
  onStartDay,
}: {
  program: EvidenceProgram;
  following: boolean;
  expanded: boolean;
  evidenceOpen: boolean;
  onToggleExpand: () => void;
  onToggleEvidence: () => void;
  onFollow: () => void;
  onStartDay: (day: ProgramDay) => void;
}) {
  const meta = `${program.level} · ${program.scheduleLabel} · ${program.durationWeeks} wk · ${program.equipment}`;

  return (
    <li className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#191918] p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-base font-semibold leading-snug text-[#f5f4f0]">{program.title}</p>
          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[#9b9993]">
            <CalendarIcon size={14} className="shrink-0" aria-hidden />
            <span>{meta}</span>
          </p>
        </div>
        {following ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#ea580c]/40 bg-[#ea580c]/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[#ea580c]">
            <CheckCircleIcon size={12} />
            Following
          </span>
        ) : null}
      </div>

      <div className="mt-3">
        <button
          type="button"
          onClick={onToggleEvidence}
          className="flex min-h-[44px] w-full items-center justify-between gap-2 text-left text-xs text-[#9b9993]"
        >
          <span className="line-clamp-2 font-medium leading-snug text-[#c5d0e0]">
            Why it works: {program.evidenceSummary}
          </span>
          {evidenceOpen ? <ChevronUpIcon size={16} /> : <ChevronDownIcon size={16} />}
        </button>
        {evidenceOpen ? (
          <p className="mt-1 text-[11px] leading-relaxed text-[#9b9993]">
            Source: {program.sourceName}
          </p>
        ) : null}
      </div>

      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        {!following ? (
          <button
            type="button"
            onClick={onFollow}
            className="min-h-[48px] flex-1 rounded-full border border-white/[0.08] px-4 text-sm font-semibold text-[#f5f4f0]"
          >
            Follow plan
          </button>
        ) : null}
        <button
          type="button"
          onClick={onToggleExpand}
          className="min-h-[48px] flex-1 rounded-full border border-white/[0.08] px-4 text-sm font-semibold text-[#f5f4f0]"
        >
          {expanded ? "Hide days" : "Preview days"}
        </button>
      </div>

      {expanded ? (
        <ol className="mt-4 space-y-3 border-t border-white/[0.08] pt-4">
          {program.days.map((day) => (
            <li key={day.dayNumber} className="rounded-2xl border border-white/[0.08] bg-[#111110]/50 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#ea580c]">
                Day {day.dayNumber}
              </p>
              <p className="text-sm font-medium text-[#f5f4f0]">{day.title}</p>
              <ul className="mt-2 space-y-2 text-xs text-[#9b9993]">
                {day.exercises.map((exercise) => (
                  <li key={`${day.dayNumber}-${exercise.exerciseName}`}>
                    <span className="font-medium text-[#e2e8f0]">
                      {exercise.exerciseName}
                    </span>
                    <span className="tabular-nums">
                      {" "}
                      · {exercise.sets}×{formatProgramTarget(exercise)} · rest {exercise.restSec}s
                    </span>
                    <p className="mt-0.5 leading-snug text-[#9b9993]">
                      {exercise.regression} → {exercise.progression}
                    </p>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => onStartDay(day)}
                className="mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#ea580c] px-4 text-sm font-bold text-white"
              >
                <PlayIcon size={16} />
                Start Day {day.dayNumber}
              </button>
            </li>
          ))}
        </ol>
      ) : null}
    </li>
  );
}