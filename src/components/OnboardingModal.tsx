"use client";

import { useState } from "react";
import { LANGUAGES } from "@/lib/languages";
import { onboardingFormFromProfile } from "@/lib/onboarding-form";
import type { AthleteGoal, AthleteLevel } from "@/lib/retention";
import type { LanguageCode } from "@/lib/types";
import { OverlayBackButton } from "@/components/OverlayChrome";
import { useOverlayBackNav } from "@/lib/useOverlayBackNav";

const GOALS: { id: AthleteGoal; label: string }[] = [
  { id: "first_pullup", label: "First strict pull-up" },
  { id: "muscle_up", label: "Muscle-up" },
  { id: "handstand", label: "Handstand" },
  { id: "daily_consistency", label: "Daily consistency" },
];

const LEVELS: { id: AthleteLevel; label: string }[] = [
  { id: "beginner", label: "Beginner" },
  { id: "intermediate", label: "Intermediate" },
  { id: "advanced", label: "Advanced" },
];

interface OnboardingModalProps {
  language: LanguageCode;
  profile?: {
    goal?: string;
    level?: string;
    preferredLanguage?: string;
    dailyTargetSets?: number;
  } | null;
  onClose: () => void;
  onSave: (input: {
    goal: AthleteGoal;
    level: AthleteLevel;
    preferredLanguage: LanguageCode;
    dailyTargetSets: number;
  }) => void;
}

export function OnboardingModal({ language, profile, onClose, onSave }: OnboardingModalProps) {
  const initial = onboardingFormFromProfile(profile, language);
  const [goal, setGoal] = useState<AthleteGoal>(initial.goal);
  const [level, setLevel] = useState<AthleteLevel>(initial.level);
  const [preferredLanguage, setPreferredLanguage] = useState<LanguageCode>(initial.preferredLanguage);
  const [dailyTargetSets, setDailyTargetSets] = useState(initial.dailyTargetSets);
  useOverlayBackNav(true, onClose, "onboarding-modal");

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 px-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-[28px] border border-white/10 bg-[#10151f] p-5 shadow-2xl"
        role="dialog"
        aria-modal="true"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-3 flex items-center gap-2">
          <OverlayBackButton onClose={onClose} />
          <p className="text-xs uppercase tracking-[0.24em] text-[#C8F135]">30-second setup</p>
        </div>
        <h2 className="font-[family-name:var(--font-bebas)] text-4xl">Your 2027 calisthenics plan</h2>
        <p className="mt-2 text-sm text-[#94A0B4]">
          Pick a goal, level, language, and daily set target. You can change this anytime.
        </p>

        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {GOALS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setGoal(item.id)}
              className={`rounded-2xl border px-3 py-2 text-left text-sm ${
                goal === item.id
                  ? "border-[#C8F135] bg-[#C8F135]/10"
                  : "border-white/10 bg-white/5"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {LEVELS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setLevel(item.id)}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                level === item.id ? "bg-[#C8F135] text-[#0A0C10]" : "border border-white/10"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <label className="mt-4 flex items-center justify-between gap-3 text-sm text-[#94A0B4]">
          Language
          <select
            value={preferredLanguage}
            onChange={(event) => setPreferredLanguage(event.target.value as LanguageCode)}
            className="rounded-xl border border-white/10 bg-[#121722] px-3 py-2 text-sm text-white"
          >
            {LANGUAGES.map((item) => (
              <option key={item.code} value={item.code}>
                {item.nativeLabel} · {item.label}
              </option>
            ))}
          </select>
        </label>

        <label className="mt-3 flex items-center justify-between gap-3 text-sm text-[#94A0B4]">
          Daily set target
          <input
            type="number"
            min={1}
            max={12}
            value={dailyTargetSets}
            onChange={(event) => setDailyTargetSets(Number(event.target.value))}
            className="w-20 rounded-xl border border-white/10 bg-[#121722] px-3 py-2 text-sm text-white"
          />
        </label>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-white/10 px-4 py-2 text-sm"
          >
            Skip for now
          </button>
          <button
            type="button"
            onClick={() =>
              onSave({ goal, level, preferredLanguage, dailyTargetSets })
            }
            className="rounded-full bg-[#C8F135] px-4 py-2 text-sm font-bold text-[#0A0C10]"
          >
            Save plan
          </button>
        </div>
      </div>
    </div>
  );
}
