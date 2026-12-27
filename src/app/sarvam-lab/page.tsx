import Link from "next/link";
import { SarvamStudioPanel } from "@/components/SarvamStudioPanel";

export default function SarvamLabPage() {
  return (
    <main className="rq-grid min-h-screen overflow-x-hidden px-3 py-4">
      <div className="mx-auto flex w-full max-w-[390px] flex-col gap-3 md:max-w-3xl">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center text-sm font-semibold text-[#ea580c]"
        >
          ← Back to RepQuest
        </Link>
        <SarvamStudioPanel />
      </div>
    </main>
  );
}
