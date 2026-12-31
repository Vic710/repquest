"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthPanel } from "@/components/release/AuthPanel";

export default function SignInPage() {
  const router = useRouter();
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-8">
      <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#ea580c]">RepQuest</p>
      <h1 className="mt-2 font-[family-name:var(--font-bebas)] text-4xl text-[#f5f4f0]">Sign in</h1>
      <p className="mt-2 text-sm leading-relaxed text-[#9b9993]">
        Use Google or email. Your plan and logs stay on this account.
      </p>
      <div className="mt-6">
        <AuthPanel mode="signin" onSignedIn={() => router.push("/")} />
      </div>
      <Link href="/" className="mt-4 min-h-[44px] text-center text-sm font-semibold text-[#9b9993]">
        Back
      </Link>
    </main>
  );
}
