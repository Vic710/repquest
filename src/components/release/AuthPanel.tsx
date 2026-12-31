"use client";

import { useState } from "react";

export function AuthPanel({
  mode,
  onSignedIn,
  submitLabel,
}: {
  mode: "signup" | "signin";
  onSignedIn: () => void;
  submitLabel?: string;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);

  async function submit() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (forgot) {
        const response = await fetch("/api/auth/forgot", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        });
        if (!response.ok) {
          setError("Could not start a reset.");
          return;
        }
        setNotice("If that email has an account, a reset link is on the way.");
        return;
      }
      const response = await fetch(mode === "signup" ? "/api/auth/signup" : "/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, displayName }),
      });
      const data = (await response.json()) as { error?: string; needsVerification?: boolean };
      if (!response.ok) {
        setError(data.error ?? "Could not continue.");
        return;
      }
      if (data.needsVerification) {
        setNotice("Check your email to verify the account, then sign in.");
        return;
      }
      onSignedIn();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <a
        href="/api/auth/google"
        className="flex min-h-[52px] w-full items-center justify-center rounded-xl border border-white/[0.12] bg-[#232321] text-sm font-semibold text-[#f5f4f0]"
      >
        Continue with Google
      </a>
      <p className="text-center text-xs text-[#9b9993]">or use email</p>
      {mode === "signup" && !forgot ? (
        <label className="block text-xs font-semibold text-[#9b9993]">
          Name
          <input
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            className="mt-1 min-h-[48px] w-full rounded-xl border border-white/[0.08] bg-[#191918] px-3 text-sm text-[#f5f4f0]"
            autoComplete="name"
          />
        </label>
      ) : null}
      <label className="block text-xs font-semibold text-[#9b9993]">
        Email
        <input
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          type="email"
          className="mt-1 min-h-[48px] w-full rounded-xl border border-white/[0.08] bg-[#191918] px-3 text-sm text-[#f5f4f0]"
          autoComplete="email"
        />
      </label>
      {!forgot ? (
        <label className="block text-xs font-semibold text-[#9b9993]">
          Password
          <input
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            type="password"
            className="mt-1 min-h-[48px] w-full rounded-xl border border-white/[0.08] bg-[#191918] px-3 text-sm text-[#f5f4f0]"
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
          />
        </label>
      ) : null}
      {error ? <p className="text-sm text-[#f5f4f0]">{error}</p> : null}
      {notice ? <p className="text-sm text-[#9b9993]">{notice}</p> : null}
      <button
        type="button"
        disabled={busy}
        onClick={() => void submit()}
        className="rq-btn-primary min-h-[52px] w-full rounded-xl text-base font-bold"
      >
        {forgot ? "Send reset link" : submitLabel ?? (mode === "signup" ? "Create account" : "Sign in")}
      </button>
      {mode === "signin" ? (
        <button
          type="button"
          onClick={() => setForgot((value) => !value)}
          className="min-h-[44px] w-full text-sm font-semibold text-[#9b9993]"
        >
          {forgot ? "Back to sign in" : "Forgot password"}
        </button>
      ) : null}
    </div>
  );
}
