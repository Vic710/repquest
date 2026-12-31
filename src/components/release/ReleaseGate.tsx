"use client";

import { useEffect, useState } from "react";
import { RepQuestApp } from "@/components/RepQuestApp";
import { ReleaseFunnel } from "@/components/release/ReleaseFunnel";
import { ReleasePlanProvider } from "@/components/release/ReleasePlanProvider";
import { clearFunnelStorage } from "@/lib/releaseFunnelStorage";

export function ReleaseGate() {
  const [ready, setReady] = useState(false);
  const [premium, setPremium] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [guestDemo, setGuestDemo] = useState(true);
  const [guestOpen, setGuestOpen] = useState(false);
  const [displayName, setDisplayName] = useState<string | null>(null);

  async function refresh() {
    const response = await fetch("/api/auth/me");
    const data = (await response.json()) as {
      premium?: boolean;
      user?: { id?: string; emailVerified?: boolean; displayName?: string } | null;
      guestDemo?: boolean;
    };
    setPremium(Boolean(data.premium));
    setUserId(data.user?.id ?? null);
    if (data.premium) clearFunnelStorage();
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
      key={userId ?? "signed-out"}
      signedIn={signedIn}
      userId={userId}
      displayName={displayName}
      guestDemo={guestDemo}
      onGuestDemo={() => setGuestOpen(true)}
      onUnlocked={() => void refresh()}
    />
  );
}
