import { describe, expect, it } from "vitest";
import { benchmarkLeaderboardEntries } from "@/lib/leaderboardBenchmarks";
import { mergeLeaderboardWithBenchmarks, mapPublicLeaderboardEntries } from "@/lib/leaderboard";

describe("leaderboard benchmarks", () => {
  it("returns four demo athletes with Indian-style handles", () => {
    const entries = benchmarkLeaderboardEntries();
    expect(entries).toHaveLength(4);
    expect(entries.map((e) => e.handle)).toContain("Arjun_Mumbai");
  });

  it("uses benchmarks when the real table is empty", () => {
    const benchmarks = benchmarkLeaderboardEntries();
    const merged = mergeLeaderboardWithBenchmarks([], benchmarks);
    expect(merged).toHaveLength(4);
    const publicRows = mapPublicLeaderboardEntries(merged, "viewer", {
      benchmarkIds: new Set(benchmarks.map((b) => b.id)),
    });
    expect(publicRows.every((row) => row.isBenchmark)).toBe(true);
  });
});