"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchCachedJson, peekCached, cacheKeyForUrl } from "@/lib/clientFetchCache";
import type { PublicLeaderboardEntry } from "@/lib/leaderboard";

export function CommunityLeaderboard() {
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [entries, setEntries] = useState<PublicLeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [handle, setHandle] = useState("");
  const [proofUrl, setProofUrl] = useState("");
  const [posting, setPosting] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (filterVerified: boolean) => {
    const query = filterVerified ? "?verifiedOnly=1" : "";
    const url = `/api/leaderboard${query}`;
    const cached = peekCached<{ entries: PublicLeaderboardEntry[] }>(cacheKeyForUrl(url));
    if (cached?.entries) {
      setEntries(cached.entries);
      setLoading(false);
      setError(null);
    } else {
      setLoading(true);
    }
    try {
      const data = await fetchCachedJson<{ entries: PublicLeaderboardEntry[] }>(url);
      if (!data) throw new Error("Could not load leaderboard");
      setEntries(data.entries ?? []);
      setError(null);
    } catch {
      if (!cached?.entries) {
        setEntries([]);
        setError("Leaderboard unavailable right now.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(verifiedOnly);
  }, [load, verifiedOnly]);

  async function postStats() {
    setPosting(true);
    setError(null);
    setStatus(null);
    try {
      const response = await fetch("/api/leaderboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          handle,
          proofUrl: proofUrl.trim() || undefined,
        }),
      });
      const data = (await response.json()) as {
        error?: string;
        entry?: PublicLeaderboardEntry;
        entries?: PublicLeaderboardEntry[];
      };
      if (!response.ok) throw new Error(data.error ?? "Could not post stats");
      if (data.entries) setEntries(data.entries);
      setStatus("You are on the board — stats synced from your training log.");
      setHandle(data.entry?.handle ?? handle);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not post stats");
    } finally {
      setPosting(false);
    }
  }

  return (
    <article className="rounded-2xl border border-white/[0.08] bg-[#111110] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#ea580c]">
            Community leaderboard
          </p>
          <p className="mt-1 text-sm text-[#9b9993]">
            Opt-in ranks synced from server logs — no spoofed XP or verified counts.
          </p>
        </div>
        <div className="flex rounded-full border border-white/[0.08] bg-[#191918] p-0.5 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setVerifiedOnly(false)}
            className={`min-h-[36px] rounded-full px-3 ${
              !verifiedOnly ? "bg-[#ea580c] text-white" : "text-[#c5d0e0]"
            }`}
          >
            All
          </button>
          <button
            type="button"
            onClick={() => setVerifiedOnly(true)}
            className={`min-h-[36px] rounded-full px-3 ${
              verifiedOnly ? "bg-[#ea580c] text-white" : "text-[#c5d0e0]"
            }`}
          >
            Proof-verified only
          </button>
        </div>
      </div>

      {!loading && entries.length >= 3 ? (
        <div className="mt-4 grid grid-cols-3 items-end gap-2 text-center">
          {[
            { entry: entries[1], medal: "Silver", color: "#CBD5E1", height: "h-16" },
            { entry: entries[0], medal: "Gold", color: "#e5b84b", height: "h-20" },
            { entry: entries[2], medal: "Bronze", color: "#F59E0B", height: "h-14" },
          ].map(({ entry, medal, color, height }) => (
            <div
              key={entry.id}
              className={`rounded-2xl border border-white/[0.08] bg-[#191918]/90 px-2 py-3 ${height} flex flex-col justify-end`}
            >
              <p className="text-[10px] font-bold uppercase tracking-wide" style={{ color }}>
                {medal}
              </p>
              <p className="mt-1 truncate text-xs font-semibold text-[#F8FAFC]">@{entry.handle}</p>
              <p className="text-[10px] text-[#9b9993]">{entry.xp.toLocaleString()} XP</p>
            </div>
          ))}
        </div>
      ) : null}

      <ul className="mt-4 space-y-2">
        {loading ? (
          <li className="text-sm text-[#9b9993]">Loading entries…</li>
        ) : entries.length === 0 ? (
          <li className="text-sm text-[#9b9993]">
            No entries yet. Be the first athlete to post verified stats.
          </li>
        ) : (
          entries.map((entry, index) => (
            <li
              key={entry.id}
              className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3 py-3 text-sm ${
                entry.isCurrentUser
                  ? "border-[#ea580c]/45 bg-[#ea580c]/10"
                  : "border-white/[0.06] bg-[#191918]/80"
              }`}
            >
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 font-semibold text-[#f5f4f0]">
                  <span
                    className={`inline-flex h-7 min-w-[1.75rem] items-center justify-center rounded-full px-2 text-xs font-bold tabular-nums ${
                      index === 0
                        ? "bg-[#e5b84b]/20 text-[#e5b84b]"
                        : index === 1
                          ? "bg-white/10 text-[#CBD5E1]"
                          : index === 2
                            ? "bg-[#F59E0B]/20 text-[#F59E0B]"
                            : "bg-[#ea580c]/15 text-[#ea580c]"
                    }`}
                  >
                    #{index + 1}
                  </span>
                  @{entry.handle}
                  {entry.isBenchmark ? (
                    <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#9b9993]">
                      Sample
                    </span>
                  ) : null}
                  {entry.isCurrentUser ? (
                    <span className="rounded-full border border-[#ea580c]/50 bg-[#ea580c]/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#ea580c]">
                      You
                    </span>
                  ) : null}
                  <span className="text-xs font-medium text-[#9b9993]">{entry.rankTitle}</span>
                </p>
                <p className="mt-1 text-xs text-[#9b9993]">
                  {entry.topPrLabel}
                  {entry.verifiedSets > 0 ? (
                    <span className="ml-2 rounded-full border border-[#ea580c]/30 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#ea580c]">
                      {entry.verifiedSets} verified {entry.verifiedSets === 1 ? "set" : "sets"}
                    </span>
                  ) : null}
                </p>
              </div>
              <div className="text-right tabular-nums">
                <p className="font-semibold text-[#ea580c]">{entry.xp.toLocaleString()} XP</p>
                <p className="text-xs text-[#9b9993]">{entry.streakDays}d streak</p>
                {entry.proofUrl ? (
                  <a
                    href={entry.proofUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-block text-xs font-semibold text-[#ea580c] underline-offset-2 hover:underline"
                  >
                    Watch proof
                  </a>
                ) : null}
              </div>
            </li>
          ))
        )}
      </ul>

      <div className="mt-5 rounded-2xl border border-white/[0.08] bg-black/30 p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#9b9993]">
          Post my stats to leaderboard
        </p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input
            value={handle}
            onChange={(event) => setHandle(event.target.value)}
            aria-label="Leaderboard handle"
            placeholder="Handle (2–24 chars)"
            maxLength={24}
            className="min-h-[48px] flex-1 rounded-xl border border-white/[0.08] bg-[#111110] px-3 text-base text-[#f5f4f0] outline-none focus:border-[#ea580c]/50"
          />
          <input
            value={proofUrl}
            onChange={(event) => setProofUrl(event.target.value)}
            aria-label="Optional proof video URL"
            placeholder="Optional https:// proof video"
            className="min-h-[48px] flex-1 rounded-xl border border-white/[0.08] bg-[#111110] px-3 text-sm text-[#f5f4f0] outline-none focus:border-[#ea580c]/50"
          />
        </div>
        <button
          type="button"
          disabled={posting || handle.trim().length < 2}
          onClick={() => void postStats()}
          className="mt-3 min-h-[48px] w-full rounded-xl bg-[#ea580c] text-sm font-bold text-white disabled:opacity-50"
        >
          {posting ? "Syncing…" : "Post my stats"}
        </button>
        {status ? (
          <p className="mt-2 text-sm text-[#ea580c]" role="status">
            {status}
          </p>
        ) : null}
        {error ? (
          <p className="mt-2 text-sm text-red-300" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </article>
  );
}