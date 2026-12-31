"use client";

import { useState } from "react";
import { OverlayBackButton } from "@/components/OverlayChrome";
import { useOverlayBackNav } from "@/lib/useOverlayBackNav";
import { ADAPTIVE_MODE_LABELS, ADAPTIVE_MODES, type AdaptiveMode } from "@/lib/adaptive";
import {
  COACH_PERSONA_LABELS,
  COACH_PERSONAS,
  EQUIPMENT_LABELS,
  EQUIPMENT_OPTIONS,
  RESOLUTION_GOAL_LABELS,
  RESOLUTION_GOALS,
  type CoachPersona,
  type EquipmentOption,
  type ResolutionGoal,
} from "@/lib/userProfile";
import { LANGUAGES } from "@/lib/languages";
import type { LanguageCode } from "@/lib/types";

interface QuickSetupModalProps {
  language: LanguageCode;
  initial?: {
    goal?: ResolutionGoal;
    coachPersona?: CoachPersona;
    equipment?: EquipmentOption;
    language?: LanguageCode;
    adaptiveMode?: AdaptiveMode;
    heightCm?: number | null;
    weightKg?: number | null;
  };
  saving?: boolean;
  onSkip: () => void;
  onSave: (input: {
    goal: ResolutionGoal;
    coachPersona: CoachPersona;
    equipment: EquipmentOption;
    language: LanguageCode;
    adaptiveMode: AdaptiveMode;
    heightCm: number | null;
    weightKg: number | null;
    onboardingCompleted: boolean;
  }) => void;
}

export function QuickSetupModal({
  language,
  initial,
  saving = false,
  onSkip,
  onSave,
}: QuickSetupModalProps) {
  const [goal, setGoal] = useState<ResolutionGoal>(initial?.goal ?? "first-10-pullups");
  const [coachPersona, setCoachPersona] = useState<CoachPersona>(
    initial?.coachPersona ?? "encouraging",
  );
  const [equipment, setEquipment] = useState<EquipmentOption>(initial?.equipment ?? "none");
  const [lang, setLang] = useState<LanguageCode>(initial?.language ?? language);
  const [adaptiveMode, setAdaptiveMode] = useState<AdaptiveMode>(initial?.adaptiveMode ?? "none");
  const [heightCm, setHeightCm] = useState(initial?.heightCm ? String(initial.heightCm) : "");
  const [weightKg, setWeightKg] = useState(initial?.weightKg ? String(initial.weightKg) : "");

  const dismiss = () => onSkip();
  useOverlayBackNav(true, dismiss, "quick-setup-modal");

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 px-3 pb-4 sm:items-center sm:px-4"
      role="presentation"
      onClick={dismiss}
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#191918] shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-setup-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex-1 overflow-y-auto overflow-x-hidden overscroll-contain p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <OverlayBackButton onClose={dismiss} />
            <div className="min-w-0 flex-1">
              <p className="text-xs uppercase tracking-[0.24em] text-[#ea580c]">3-tap setup</p>
              <h2
                id="quick-setup-title"
                className="font-[family-name:var(--font-bebas)] text-3xl leading-tight sm:text-4xl"
              >
                Your 2027 goal & coach vibe
              </h2>
            </div>
            <button
              type="button"
              onClick={onSkip}
              className="min-h-[44px] shrink-0 rounded-full border border-white/20 px-3 py-2 text-xs font-semibold text-[#9b9993]"
            >
              Skip for now
            </button>
          </div>

          <p className="mt-2 text-sm text-[#9b9993]">
            Three quick taps to tailor your 2027 plan and AI coach — or skip anytime.
          </p>

          <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-[#ea580c]">
            2027 resolution goal
          </p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {RESOLUTION_GOALS.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setGoal(id)}
                className={`min-h-[48px] rounded-2xl border px-3 py-2 text-left text-sm font-semibold ${
                  goal === id
                    ? "border-[#ea580c] bg-[#ea580c]/12 text-[#fdba74]"
                    : "border-white/10 bg-white/5"
                }`}
              >
                {RESOLUTION_GOAL_LABELS[id]}
              </button>
            ))}
          </div>

          <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-[#ea580c]">Coach vibe</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {COACH_PERSONAS.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setCoachPersona(id)}
                className={`min-h-[44px] rounded-full px-4 py-2 text-xs font-semibold ${
                  coachPersona === id
                    ? "bg-[#ea580c] text-white"
                    : "border border-white/15 bg-white/5 text-[#fdba74]"
                }`}
              >
                {COACH_PERSONA_LABELS[id]}
              </button>
            ))}
          </div>

          <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-[#ea580c]">Equipment</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {EQUIPMENT_OPTIONS.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setEquipment(id)}
                className={`min-h-[44px] rounded-full px-4 py-2 text-xs font-semibold ${
                  equipment === id
                    ? "bg-emerald-400/20 text-emerald-100 ring-1 ring-emerald-400/40"
                    : "border border-white/15 bg-white/5"
                }`}
              >
                {EQUIPMENT_LABELS[id]}
              </button>
            ))}
          </div>

          <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-[#ea580c]">
            Adaptive / accessibility
          </p>
          <select
            value={adaptiveMode}
            onChange={(event) => setAdaptiveMode(event.target.value as AdaptiveMode)}
            className="mt-2 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#191918] px-3 py-2 text-sm"
            aria-label="Adaptive training mode"
          >
            {ADAPTIVE_MODES.map((mode) => (
              <option key={mode} value={mode}>
                {ADAPTIVE_MODE_LABELS[mode]}
              </option>
            ))}
          </select>

          <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-[#9b9993]">
            Height and weight (optional)
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <input
              type="number"
              inputMode="numeric"
              min={120}
              max={220}
              placeholder="Height cm"
              value={heightCm}
              onChange={(event) => setHeightCm(event.target.value)}
              className="min-h-[44px] rounded-xl border border-white/15 bg-[#191918] px-3 text-sm"
              aria-label="Height in centimetres"
            />
            <input
              type="number"
              inputMode="decimal"
              min={35}
              max={180}
              placeholder="Weight kg"
              value={weightKg}
              onChange={(event) => setWeightKg(event.target.value)}
              className="min-h-[44px] rounded-xl border border-white/15 bg-[#191918] px-3 text-sm"
              aria-label="Weight in kilograms"
            />
          </div>

          <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-[#9b9993]">Coach language</p>
          <select
            value={lang}
            onChange={(event) => setLang(event.target.value as LanguageCode)}
            className="mt-2 min-h-[44px] w-full max-w-full rounded-xl border border-white/15 bg-[#191918] px-3 py-2 text-sm"
            aria-label="Coach language"
          >
            {LANGUAGES.map((item) => (
              <option key={item.code} value={item.code}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <div className="shrink-0 border-t border-white/10 bg-[#191918] p-4 sm:p-5">
          <button
            type="button"
            disabled={saving}
            onClick={() =>
              onSave({
                goal,
                coachPersona,
                equipment,
                language: lang,
                adaptiveMode,
                heightCm: heightCm ? Number(heightCm) : null,
                weightKg: weightKg ? Number(weightKg) : null,
                onboardingCompleted: true,
              })
            }
            className="min-h-[48px] w-full rounded-2xl bg-[#ea580c] px-4 py-3 text-sm font-bold text-white disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save my 2027 plan"}
          </button>
        </div>
      </div>
    </div>
  );
}