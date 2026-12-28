"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CommunityLeaderboard } from "@/components/CommunityLeaderboard";
import { OverlayBackdrop, OverlayBackButton } from "@/components/OverlayChrome";
import { fetchCachedJson, peekCached, cacheKeyForUrl } from "@/lib/clientFetchCache";
import type { PublicLeaderboardEntry } from "@/lib/leaderboard";
import { summarizeLeaderboardForHome } from "@/lib/leaderboardHome";

function LeaderboardRow({
  entry,
  rank,
}: {
  entry: PublicLeaderboardEntry;
  rank: number;
}) {
  return (
    <li
      className={`flex items-center gap-2 rounded-xl px-2 py-2 text-sm ${
        entry.isCurrentUser ? "border border-[#ea580c]/40 bg-[#ea580c]/10" : "bg-[#232321]/80"
      }`}
    >
      <span className="w-6 shrink-0 text-center text-xs font-bold tabular-nums text-[#9b9993]">
        {rank}
      </span>
      <span className="flex min-w-0 flex-1 items-center gap-1.5 truncate font-semibold text-[#f5f4f0]">
        <span className="truncate">{entry.isCurrentUser ? "You" : `@${entry.handle}`}</span>
        {entry.isBenchmark ? (
          <span className="ml-1.5 shrink-0 rounded-full border border-white/10 bg-white/5 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-zinc-400">
            Sample
          </span>
        ) : null}
      </span>
      <span className="shrink-0 tabular-nums text-xs font-semibold text-[#f5f4f0]">
        {entry.xp} XP
      </span>
      {entry.verifiedSets > 0 ? (
        <span
          className="shrink-0 rounded-md bg-[#2e9e5b]/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#2e9e5b]"
          title="Verified sets on board"
        >
          ✓
        </span>
      ) : null}
    </li>
  );
}

export function HomeLeaderboardCard() {
  const [entries, setEntries] = useState<PublicLeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [fullOpen, setFullOpen] = useState(false);

  const load = useCallback(async () => {
    const url = "/api/leaderboard";
    const cached = peekCached<{ entries: PublicLeaderboardEntry[] }>(cacheKeyForUrl(url));
    if (cached?.entries?.length) {
      setEntries(cached.entries);
      setLoading(false);
    } else {
      setLoading(true);
    }
    try {
      const data = await fetchCachedJson<{ entries: PublicLeaderboardEntry[] }>(url);
      setEntries(data?.entries ?? []);
    } catch {
      if (!cached?.entries?.length) setEntries([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const summary = useMemo(() => summarizeLeaderboardForHome(entries), [entries]);

  return (
    <>
      <article className="rq-card rounded-2xl p-4">
        <p className="rq-eyebrow text-[10px] font-semibold uppercase tracking-[0.2em] text-[#ea580c]">
          Leaderboard
        </p>
        {loading && entries.length === 0 ? (
          <p className="mt-2 text-sm text-[#9b9993]">Loading ranks…</p>
        ) : summary.totalAthletes === 0 ? (
          <p className="mt-2 text-sm text-[#9b9993]">
            Post your stats from Profile to join the community board.
          </p>
        ) : (
          <>
            <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-lg font-semibold tabular-nums text-[#f5f4f0]">
                {summary.rank != null
                  ? `#${summary.rank} of ${summary.totalAthletes}`
                  : "Unranked"}
              </p>
              {summary.rival && summary.xpToPass != null ? (
                <p className="text-xs text-[#9b9993]">
                  <span className="font-semibold text-[#ea580c]">+{summary.xpToPass} XP</span> to
                  pass @{summary.rival.handle}
                </p>
              ) : summary.rank === 1 ? (
                <p className="text-xs font-semibold text-[#2e9e5b]">You lead the board</p>
              ) : null}
            </div>
            <ul className="mt-3 space-y-1.5">
              {summary.displayRows.map(({ entry, rank }) => (
                <LeaderboardRow key={entry.id} entry={entry} rank={rank} />
              ))}
            </ul>
          </>
        )}
        <button
          type="button"
          onClick={() => setFullOpen(true)}
          className="mt-3 min-h-[44px] w-full rounded-xl bg-[#ea580c] px-4 text-sm font-bold text-white"
        >
          View full leaderboard →
        </button>
      </article>

      {fullOpen ? (
        <div className="fixed inset-0 z-[70] flex flex-col overflow-x-hidden">
          <OverlayBackdrop onClose={() => setFullOpen(false)} />
          <div
            className="relative z-10 mx-auto flex h-full w-full max-w-lg flex-col overflow-x-hidden overflow-y-hidden bg-[#111110]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="home-leaderboard-dialog-title"
          >
            <div className="flex items-center gap-2 border-b border-white/[0.08] px-3 py-2">
              <OverlayBackButton onClose={() => setFullOpen(false)} label="Close leaderboard" />
              <p
                id="home-leaderboard-dialog-title"
                className="font-[family-name:var(--font-bebas)] text-2xl text-[#f5f4f0]"
              >
                Leaderboard
              </p>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
              <CommunityLeaderboard />
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}