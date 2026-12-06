import type { Env } from "./env";
import { decrypt, encrypt } from "./crypto";
import { Meta, MetaError } from "./meta";

export interface Workspace {
  slug: string;
  name: string;
  ad_account_id: string | null;
  page_id: string | null;
  instagram_user_id: string | null;
  business_id: string | null;
  mode: "suggest" | "auto";
  max_daily_budget_cents: number;
  scale_on_win_pct: number;
  default_geo: string | null;
  created_at: string;
}

export interface Test {
  id: string;
  workspace_slug: string;
  name: string;
  objective: string;
  metric: "cost_per_result" | "ctr" | "cpc";
  result_action: string;
  status: "draft" | "running" | "decided" | "stopped";
  campaign_id: string | null;
  study_id: string | null;
  min_spend_cents: number;
  min_days: number;
  winner_variant_id: string | null;
  created_at: string;
  started_at: string | null;
  decided_at: string | null;
}

export interface Variant {
  id: string;
  test_id: string;
  label: string;
  adset_id: string | null;
  ad_id: string | null;
  creative_id: string | null;
  daily_budget_cents: number;
  config: string;
  status: "active" | "paused";
}

export interface Proposal {
  id: number;
  workspace_slug: string;
  test_id: string;
  kind: "pause" | "declare_winner";
  variant_id: string;
  reason: string;
  status: string;
  created_at: string;
}

export const db = {
  async workspace(env: Env, slug: string): Promise<Workspace> {
    const w = await env.DB.prepare("SELECT * FROM workspaces WHERE slug = ?").bind(slug).first<Workspace>();
    if (!w) throw new Error(`No workspace "${slug}". Create it first with create_workspace.`);
    return w;
  },
  async workspaces(env: Env): Promise<Workspace[]> {
    return (await env.DB.prepare("SELECT * FROM workspaces ORDER BY name").all<Workspace>()).results;
  },
  async test(env: Env, id: string): Promise<Test> {
    const t = await env.DB.prepare("SELECT * FROM tests WHERE id = ?").bind(id).first<Test>();
    if (!t) throw new Error(`No test "${id}"`);
    return t;
  },
  async variants(env: Env, testId: string): Promise<Variant[]> {
    return (await env.DB.prepare("SELECT * FROM variants WHERE test_id = ? ORDER BY label").bind(testId).all<Variant>())
      .results;
  },
  async log(env: Env, slug: string | null, message: string) {
    await env.DB.prepare("INSERT INTO activity (workspace_slug, message) VALUES (?, ?)").bind(slug, message).run();
  },
};

export async function saveConnection(
  env: Env,
  slug: string,
  token: string,
  expiresInSec: number | undefined,
  user: { id: string; name: string },
) {
  const exp = expiresInSec ? new Date(Date.now() + expiresInSec * 1000).toISOString() : null;
  await env.DB.prepare(
    `INSERT INTO connections (workspace_slug, fb_user_id, fb_user_name, token_enc, expires_at, updated_at)
     VALUES (?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(workspace_slug) DO UPDATE SET fb_user_id=excluded.fb_user_id, fb_user_name=excluded.fb_user_name,
       token_enc=excluded.token_enc, expires_at=excluded.expires_at, updated_at=excluded.updated_at`,
  )
    .bind(slug, user.id, user.name, await encrypt(token, env.ENCRYPTION_KEY), exp)
    .run();
}

/** Meta client logged in as whoever connected this workspace. */
export async function metaFor(env: Env, slug: string, fetchImpl?: typeof fetch): Promise<Meta> {
  const c = await env.DB.prepare("SELECT token_enc, expires_at FROM connections WHERE workspace_slug = ?")
    .bind(slug)
    .first<{ token_enc: string; expires_at: string | null }>();
  if (!c) throw new MetaError(`Workspace "${slug}" isn't connected to Facebook yet. Use get_connect_link.`);
  if (c.expires_at && new Date(c.expires_at).getTime() < Date.now())
    throw new MetaError(`Facebook login for "${slug}" expired. Reconnect with get_connect_link.`);
  return new Meta({
    token: await decrypt(c.token_enc, env.ENCRYPTION_KEY),
    appSecret: env.META_APP_SECRET,
    version: env.GRAPH_VERSION,
    fetchImpl,
  });
}
