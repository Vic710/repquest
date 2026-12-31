"use client";

import { useEffect, useState } from "react";
import { RepQuestApp } from "@/components/RepQuestApp";
import { ReleaseFunnel } from "@/components/release/ReleaseFunnel";
import { ReleasePlanProvider } from "@/components/release/ReleasePlanProvider";

export function ReleaseGate() {
  const [ready, setReady] = useState(false);
  const [premium, setPremium] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [guestDemo, setGuestDemo] = useState(true);
  const [guestOpen, setGuestOpen] = useState(false);
  const [displayName, setDisplayName] = useState<string | null>(null);

  async function refresh() {
    const response = await fetch("/api/auth/me");
    const data = (await response.json()) as {
      premium?: boolean;
      user?: { emailVerified?: boolean; displayName?: string } | null;
      guestDemo?: boolean;
    };
    setPremium(Boolean(data.premium));
    setSignedIn(Boolean(data.user?.emailVerified));
    setDisplayName(data.user?.displayName ?? null);
    setGuestDemo(data.guestDemo !== false);
    setReady(true);
  }

  useEffect(() => {
    queueMicrotask(() => void refresh());
  }, []);

  if (!ready) {
    return <main className="min-h-dvh bg-[#111110]" />;
  }
  if (premium) {
    return (
      <ReleasePlanProvider>
        <RepQuestApp />
      </ReleasePlanProvider>
    );
  }
  if (guestOpen) {
    return <RepQuestApp />;
  }
  return (
    <ReleaseFunnel
      signedIn={signedIn}
      displayName={displayName}
      guestDemo={guestDemo}
      onGuestDemo={() => setGuestOpen(true)}
      onUnlocked={() => void refresh()}
    />
  );
}
