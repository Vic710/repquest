import Link from "next/link";
import { HabitSettingsCard } from "@/components/HabitSettingsCard";
import { WarmupTimer } from "@/components/WarmupTimer";

export default function WarmupPage() {
  return (
    <main className="rq-grid min-h-screen overflow-x-hidden px-3 py-4 text-[#f4f7fb]">
      <div className="mx-auto flex w-full max-w-[390px] flex-col gap-3 md:max-w-3xl">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center text-sm font-semibold text-[#b8ff2c]"
        >
          ← Back to RepQuest
        </Link>
        <header className="rq-card rounded-[28px] p-4">
          <p className="text-xs uppercase tracking-[0.24em] text-[#b8ff2c]">Preview</p>
          <h1 className="mt-1 font-[family-name:var(--font-bebas)] text-4xl leading-none">
            Warm-up & habit
          </h1>
          <p className="mt-2 text-sm text-[#93a0b5]">
            Standalone timer and calendar tools. These will land on the main tabs after merge.
          </p>
        </header>
        <WarmupTimer />
        <HabitSettingsCard />
        <p className="px-1 text-xs text-[#93a0b5]">Direct link: /warmup</p>
      </div>
    </main>
  );
}
