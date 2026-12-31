"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";

export function ResetForm() {
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  async function submit() {
    const response = await fetch("/api/auth/reset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, password }),
    });
    const data = (await response.json()) as { error?: string };
    setMessage(response.ok ? "Password updated. You can sign in." : data.error ?? "Could not reset.");
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4">
      <h1 className="font-[family-name:var(--font-bebas)] text-4xl text-[#f5f4f0]">New password</h1>
      <input
        type="password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        className="mt-4 min-h-[48px] rounded-xl border border-white/[0.08] bg-[#191918] px-3 text-sm text-[#f5f4f0]"
      />
      <button type="button" onClick={() => void submit()} className="rq-btn-primary mt-3 min-h-[52px] rounded-xl font-bold">
        Save password
      </button>
      {message ? <p className="mt-3 text-sm text-[#9b9993]">{message}</p> : null}
    </main>
  );
}
