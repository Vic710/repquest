"use client";

import { useEffect, useState } from "react";
import { RepQuestApp } from "@/components/RepQuestApp";
import { ReleaseFunnel } from "@/components/release/ReleaseFunnel";

export function ReleaseGate() {
  const [ready, setReady] = useState(false);
  const [premium, setPremium] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [guestDemo, setGuestDemo] = useState(true);
  const [guestOpen, setGuestOpen] = useState(false);

  async function refresh() {
    const response = await fetch("/api/auth/me");
    const data = (await response.json()) as {
      premium?: boolean;
      user?: { emailVerified?: boolean } | null;
      guestDemo?: boolean;
    };
    setPremium(Boolean(data.premium));
    setSignedIn(Boolean(data.user?.emailVerified));
    setGuestDemo(data.guestDemo !== false);
    setReady(true);
  }

  useEffect(() => {
    void refresh();
  }, []);

  if (!ready) {
    return <main className="min-h-dvh bg-[#111110]" />;
  }
  if (guestOpen || premium) {
    return <RepQuestApp />;
  }
  return (
    <ReleaseFunnel
      signedIn={signedIn}
      guestDemo={guestDemo}
      onGuestDemo={() => setGuestOpen(true)}
      onUnlocked={() => void refresh()}
    />
  );
}
