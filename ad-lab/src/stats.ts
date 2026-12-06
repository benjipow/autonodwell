// Bayesian winner-picking. For each variant we estimate "probability this is the best one".
//  - ctr:              clicks / impressions        -> Beta posterior
//  - cpc:              clicks per dollar           -> Gamma posterior (higher = cheaper clicks)
//  - cost_per_result:  results per dollar          -> Gamma posterior (higher = cheaper results)

export type Metric = "cost_per_result" | "ctr" | "cpc";

export interface VariantStats {
  id: string;
  label: string;
  spendCents: number;
  impressions: number;
  clicks: number;
  results: number;
}

export interface Scored extends VariantStats {
  probBest: number;
  /** Human-readable observed value: $ per result, $ per click, or CTR % */
  observed: number | null;
}

/** Seedable PRNG (mulberry32) so results are reproducible. */
export function rng(seed = 42): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normal(r: () => number): number {
  let u = 0;
  while (u === 0) u = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r());
}

/** Gamma(shape, scale=1) via Marsaglia–Tsang. */
export function gamma(shape: number, r: () => number): number {
  if (shape < 1) return gamma(shape + 1, r) * Math.pow(r() || 1e-12, 1 / shape);
  const d = shape - 1 / 3;
  const c = 1 / Math.sqrt(9 * d);
  for (;;) {
    let x: number, v: number;
    do {
      x = normal(r);
      v = 1 + c * x;
    } while (v <= 0);
    v = v * v * v;
    const u = r();
    if (u < 1 - 0.0331 * x ** 4) return d * v;
    if (Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v;
  }
}

function beta(a: number, b: number, r: () => number): number {
  const x = gamma(a, r);
  return x / (x + gamma(b, r));
}

export function score(variants: VariantStats[], metric: Metric, draws = 20000, seed = 42): Scored[] {
  const r = rng(seed);
  const wins = new Array(variants.length).fill(0);
  for (let i = 0; i < draws; i++) {
    let best = -Infinity;
    let bi = 0;
    variants.forEach((v, idx) => {
      const dollars = v.spendCents / 100;
      let s: number;
      if (metric === "ctr") s = beta(1 + v.clicks, 1 + Math.max(0, v.impressions - v.clicks), r);
      else {
        const events = metric === "cpc" ? v.clicks : v.results;
        s = gamma(1 + events, r) / (1 + dollars); // events per dollar, weak $1 prior
      }
      if (s > best) {
        best = s;
        bi = idx;
      }
    });
    wins[bi]++;
  }
  return variants.map((v, i) => ({ ...v, probBest: wins[i] / draws, observed: observed(v, metric) }));
}

export function observed(v: VariantStats, metric: Metric): number | null {
  const dollars = v.spendCents / 100;
  if (metric === "ctr") return v.impressions ? (100 * v.clicks) / v.impressions : null;
  const events = metric === "cpc" ? v.clicks : v.results;
  return events ? dollars / events : null;
}

export interface Decision {
  kind: "pause" | "declare_winner";
  variantId: string;
  reason: string;
}

export interface DecideOpts {
  minSpendCents: number;
  minDays: number;
  daysRunning: number;
  winThreshold?: number; // default 0.9
  loseThreshold?: number; // default 0.03
}

/**
 * Turns scores into actions.
 *  - Winner: everyone has hit min spend + min days, and one variant is ≥90% likely best.
 *  - Early loser: hit min spend, <3% likely best, and ≥2 others still running.
 *  - Dud: spent 3× min spend with zero results/clicks.
 */
export function decide(scored: Scored[], metric: Metric, o: DecideOpts): Decision[] {
  const win = o.winThreshold ?? 0.9;
  const lose = o.loseThreshold ?? 0.03;
  const out: Decision[] = [];
  if (scored.length < 2) return out;
  const allReady = scored.every((v) => v.spendCents >= o.minSpendCents) && o.daysRunning >= o.minDays;
  const top = [...scored].sort((a, b) => b.probBest - a.probBest)[0];
  if (allReady && top.probBest >= win) {
    out.push({
      kind: "declare_winner",
      variantId: top.id,
      reason: `${top.label} is ${(top.probBest * 100).toFixed(0)}% likely the best (${fmt(top.observed, metric)}).`,
    });
    return out;
  }
  let stillRunning = scored.length;
  for (const v of [...scored].sort((a, b) => a.probBest - b.probBest)) {
    const events = metric === "cost_per_result" ? v.results : v.clicks;
    const dud = v.spendCents >= 3 * o.minSpendCents && events === 0;
    const loser = v.spendCents >= o.minSpendCents && v.probBest < lose && o.daysRunning >= 1;
    if ((dud || loser) && stillRunning > 2) {
      out.push({
        kind: "pause",
        variantId: v.id,
        reason: dud
          ? `${v.label} spent $${(v.spendCents / 100).toFixed(2)} with zero ${metric === "cost_per_result" ? "results" : "clicks"}.`
          : `${v.label} has only a ${(v.probBest * 100).toFixed(1)}% chance of being best (${fmt(v.observed, metric)}).`,
      });
      stillRunning--;
    }
  }
  return out;
}

export function fmt(val: number | null, metric: Metric): string {
  if (val === null) return metric === "ctr" ? "no impressions yet" : "no results yet";
  if (metric === "ctr") return `${val.toFixed(2)}% CTR`;
  return `$${val.toFixed(2)} per ${metric === "cpc" ? "click" : "result"}`;
}
