import { describe, expect, it } from "vitest";
import { decide, score } from "../src/stats";

const v = (id: string, spend: number, impressions: number, clicks: number, results: number) => ({
  id,
  label: id,
  spendCents: spend * 100,
  impressions,
  clicks,
  results,
});

describe("score", () => {
  it("probabilities sum to 1", () => {
    const s = score([v("A", 50, 5000, 100, 10), v("B", 50, 5000, 80, 5), v("C", 50, 5000, 60, 2)], "cost_per_result");
    expect(s.reduce((a, x) => a + x.probBest, 0)).toBeCloseTo(1, 5);
  });
  it("clear winner on cost per result", () => {
    const s = score([v("A", 100, 9000, 200, 40), v("B", 100, 9000, 200, 10)], "cost_per_result");
    expect(s[0].probBest).toBeGreaterThan(0.99);
    expect(s[0].observed).toBeCloseTo(2.5);
  });
  it("ties stay uncertain", () => {
    const s = score([v("A", 50, 5000, 100, 10), v("B", 50, 5000, 100, 10)], "cost_per_result");
    expect(s[0].probBest).toBeGreaterThan(0.4);
    expect(s[0].probBest).toBeLessThan(0.6);
  });
  it("ctr uses clicks / impressions", () => {
    const s = score([v("A", 10, 10000, 300, 0), v("B", 10, 10000, 150, 0)], "ctr");
    expect(s[0].probBest).toBeGreaterThan(0.99);
    expect(s[0].observed).toBeCloseTo(3);
  });
});

describe("decide", () => {
  const opts = { minSpendCents: 3000, minDays: 3, daysRunning: 4 };
  it("declares a winner when ready", () => {
    const s = score([v("A", 60, 9000, 200, 30), v("B", 60, 9000, 200, 8)], "cost_per_result");
    const d = decide(s, "cost_per_result", opts);
    expect(d).toEqual([expect.objectContaining({ kind: "declare_winner", variantId: "A" })]);
  });
  it("waits for minimum days even with a big lead", () => {
    const s = score([v("A", 60, 9000, 200, 30), v("B", 60, 9000, 200, 8)], "cost_per_result");
    expect(decide(s, "cost_per_result", { ...opts, daysRunning: 1 })).toEqual([]);
  });
  it("waits for minimum spend on every variant", () => {
    const s = score([v("A", 60, 9000, 200, 30), v("B", 10, 1000, 20, 1)], "cost_per_result");
    expect(decide(s, "cost_per_result", opts).some((x) => x.kind === "declare_winner")).toBe(false);
  });
  it("pauses an obvious loser early but keeps two in the race", () => {
    const s = score(
      [v("A", 40, 6000, 150, 14), v("B", 40, 6000, 140, 12), v("C", 40, 6000, 40, 0)],
      "cost_per_result",
    );
    const d = decide(s, "cost_per_result", { ...opts, daysRunning: 2 });
    expect(d).toEqual([expect.objectContaining({ kind: "pause", variantId: "C" })]);
  });
  it("never pauses below two variants", () => {
    const s = score([v("A", 100, 9000, 150, 0), v("B", 100, 9000, 140, 0)], "cost_per_result");
    expect(decide(s, "cost_per_result", { ...opts, daysRunning: 1 }).filter((x) => x.kind === "pause")).toEqual([]);
  });
});
