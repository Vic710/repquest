"use client";

import { buildWeekConsistencyStrip } from "@/lib/weekConsistency";
import { todayStamp } from "@/lib/progress";
import type { AthleteSnapshot } from "@/lib/athlete-state";
import { pluralUnit } from "@/lib/plural";

export function HomeWeekConsistencyStrip({
  snapshot,
}: {
  snapshot: AthleteSnapshot | null;
}) {
  const heatmap = snapshot?.heatmap ?? [];
  const today = todayStamp();
  const { days, weekSets, weekXp } = buildWeekConsistencyStrip(heatmap, today);

  return (
    <article className="rq-card rounded-2xl p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="rq-eyebrow text-[10px] font-semibold uppercase tracking-[0.2em] text-[#ea580c]">
            This week
          </p>
          <p className="mt-0.5 text-sm text-[#9b9993]">Consistency · Mon–Sun</p>
        </div>
        <p className="text-right text-xs tabular-nums text-[#9b9993]">
          <span className="block font-semibold text-[#f5f4f0]">
            {weekSets} {pluralUnit(weekSets, "set")}
          </span>
          {weekXp > 0 ? `${weekXp} XP` : "—"}
        </p>
      </div>
      <div className="mt-3 flex justify-between gap-1">
        {days.map((day) => {
          const fill = day.isFuture
            ? "#232321"
            : day.active
              ? "#ea580c"
              : "#232321";
          return (
            <div key={day.date} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
              <span className="text-[10px] font-medium text-[#9b9993]">{day.weekday}</span>
              <span
                className={`block h-9 w-9 rounded-lg ${
                  day.isToday ? "ring-2 ring-[#ea580c] ring-offset-2 ring-offset-[#191918]" : ""
                }`}
                style={{ backgroundColor: fill }}
                title={
                  day.isFuture
                    ? `${day.date}: upcoming`
                    : `${day.date}: ${day.sets} sets · ${day.xp} XP`
                }
                aria-label={`${day.weekday} ${day.sets} sets`}
              />
            </div>
          );
        })}
      </div>
    </article>
  );
}