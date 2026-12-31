"use client";

import { useEffect, useState } from "react";
import { RepQuestApp } from "@/components/RepQuestApp";
import { ReleaseGate } from "@/components/release/ReleaseGate";

export function AppEntry() {
  const [releaseMode, setReleaseMode] = useState<boolean | null>(null);

  useEffect(() => {
    void fetch("/api/auth/me")
      .then((response) => response.json())
      .then((data: { releaseMode?: boolean }) => setReleaseMode(Boolean(data.releaseMode)))
      .catch(() => setReleaseMode(false));
  }, []);

  if (releaseMode === null) {
    return <main className="min-h-dvh bg-[#111110]" />;
  }
  if (releaseMode) return <ReleaseGate />;
  return <RepQuestApp />;
}
