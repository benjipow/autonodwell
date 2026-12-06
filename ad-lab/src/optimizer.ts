// Daily auto-optimizer. In "suggest" mode it queues proposals for you to approve;
// in "auto" mode it applies them right away. It never raises spend past a workspace's cap.
import type { Env } from "./env";
import { db, type Workspace } from "./db";
import { applyProposal, refreshTest } from "./abtest";

export interface OptimizerReport {
  workspace: string;
  test: string;
  proposals: { id: number; kind: string; reason: string; applied: boolean; error?: string }[];
  error?: string;
}

export async function runOptimizer(env: Env, onlySlug?: string, fetchImpl?: typeof fetch): Promise<OptimizerReport[]> {
  const reports: OptimizerReport[] = [];
  const wss = (await db.workspaces(env)).filter((w) => !onlySlug || w.slug === onlySlug);
  for (const ws of wss) {
    await warnExpiringLogin(env, ws);
    const tests = (
      await env.DB.prepare("SELECT id, name FROM tests WHERE workspace_slug=? AND status='running'")
        .bind(ws.slug)
        .all<{ id: string; name: string }>()
    ).results;
    for (const t of tests) {
      const rep: OptimizerReport = { workspace: ws.slug, test: t.name, proposals: [] };
      try {
        const { decisions } = await refreshTest(env, t.id, fetchImpl);
        for (const d of decisions) {
          const dup = await env.DB.prepare(
            "SELECT id FROM proposals WHERE test_id=? AND variant_id=? AND kind=? AND status='pending'",
          )
            .bind(t.id, d.variantId, d.kind)
            .first();
          if (dup) continue;
          const ins = await env.DB.prepare(
            "INSERT INTO proposals (workspace_slug, test_id, kind, variant_id, reason) VALUES (?, ?, ?, ?, ?) RETURNING id",
          )
            .bind(ws.slug, t.id, d.kind, d.variantId, d.reason)
            .first<{ id: number }>();
          const entry = { id: ins!.id, kind: d.kind, reason: d.reason, applied: false } as OptimizerReport["proposals"][0];
          if (ws.mode === "auto") {
            try {
              await applyProposal(env, ins!.id, fetchImpl);
              entry.applied = true;
            } catch (e) {
              entry.error = (e as Error).message;
            }
          }
          rep.proposals.push(entry);
        }
      } catch (e) {
        rep.error = (e as Error).message;
        await db.log(env, ws.slug, `Optimizer couldn't check "${t.name}": ${rep.error}`);
      }
      reports.push(rep);
    }
  }
  return reports;
}

async function warnExpiringLogin(env: Env, ws: Workspace) {
  const c = await env.DB.prepare("SELECT expires_at FROM connections WHERE workspace_slug=?")
    .bind(ws.slug)
    .first<{ expires_at: string | null }>();
  if (!c?.expires_at) return;
  const days = (Date.parse(c.expires_at) - Date.now()) / 86400000;
  if (days < 7)
    await db.log(
      env,
      ws.slug,
      days < 0
        ? "Facebook login expired: reconnect to keep tests running."
        : `Facebook login expires in ${Math.ceil(days)} days: reconnect soon.`,
    );
}
