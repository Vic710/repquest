import Link from "next/link";
import { WeeklyCoachAndFlex } from "@/components/WeeklyCoachAndFlex";

export default function WeeklyPage() {
  return (
    <main className="rq-grid min-h-screen overflow-x-hidden px-3 py-4">
      <div className="mx-auto w-full max-w-3xl">
        <Link
          href="/"
          className="mb-3 inline-flex min-h-[44px] items-center text-sm font-semibold text-[#ea580c]"
        >
          ← Back to RepQuest
        </Link>
        <WeeklyCoachAndFlex />
      </div>
    </main>
  );
}
