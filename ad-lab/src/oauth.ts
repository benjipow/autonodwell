// Facebook Login per workspace: each business/client can be connected with a different Facebook account.
import type { Env } from "./env";
import { OAUTH_SCOPES, brand } from "./env";
import { randomId } from "./crypto";
import { db, saveConnection } from "./db";
import { Meta } from "./meta";

export async function connectUrl(env: Env, slug: string): Promise<string> {
  await db.workspace(env, slug); // throws if missing
  const state = randomId("st_") + randomId();
  await env.DB.prepare("INSERT INTO oauth_states (state, workspace_slug) VALUES (?, ?)").bind(state, slug).run();
  const q = new URLSearchParams({
    client_id: env.META_APP_ID,
    redirect_uri: `${env.BASE_URL}/oauth/callback`,
    state,
    scope: OAUTH_SCOPES.join(","),
    response_type: "code",
    auth_type: "rerequest",
  });
  return `https://www.facebook.com/${env.GRAPH_VERSION}/dialog/oauth?${q}`;
}

export async function handleCallback(env: Env, url: URL, fetchImpl: typeof fetch = fetch): Promise<Response> {
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const page = (m: string, st = 200) => pageHtml(brand(env).name, m, st);
  if (url.searchParams.get("error")) return page("Facebook login was cancelled.", 400);
  if (!code || !state) return page("Missing code or state.", 400);

  const row = await env.DB.prepare(
    "SELECT workspace_slug FROM oauth_states WHERE state = ? AND created_at > datetime('now', '-30 minutes')",
  )
    .bind(state)
    .first<{ workspace_slug: string }>();
  await env.DB.prepare("DELETE FROM oauth_states WHERE state = ? OR created_at < datetime('now', '-1 day')")
    .bind(state)
    .run();
  if (!row) return page("This login link expired. Ask Claude for a fresh one.", 400);

  const g = `https://graph.facebook.com/${env.GRAPH_VERSION}`;
  // 1) code -> short-lived token
  const short = await jsonOrThrow(
    await fetchImpl(
      `${g}/oauth/access_token?` +
        new URLSearchParams({
          client_id: env.META_APP_ID,
          client_secret: env.META_APP_SECRET,
          redirect_uri: `${env.BASE_URL}/oauth/callback`,
          code,
        }),
    ),
  );
  // 2) short -> long-lived (~60 days)
  const long = await jsonOrThrow(
    await fetchImpl(
      `${g}/oauth/access_token?` +
        new URLSearchParams({
          grant_type: "fb_exchange_token",
          client_id: env.META_APP_ID,
          client_secret: env.META_APP_SECRET,
          fb_exchange_token: short.access_token,
        }),
    ),
  );
  const token = long.access_token as string;
  const me = await new Meta({ token, appSecret: env.META_APP_SECRET, version: env.GRAPH_VERSION, fetchImpl }).me();
  await saveConnection(env, row.workspace_slug, token, long.expires_in ?? 60 * 24 * 3600, me);
  await db.log(env, row.workspace_slug, `Connected Facebook account: ${me.name}`);
  return page(
    `Connected <b>${esc(row.workspace_slug)}</b> as <b>${esc(me.name)}</b>. Go back to Claude and say “list ad accounts for ${esc(row.workspace_slug)}”.`,
  );
}

async function jsonOrThrow(r: Response): Promise<any> {
  const j: any = await r.json();
  if (!r.ok || j.error) throw new Error(j.error?.message ?? `HTTP ${r.status}`);
  return j;
}

export function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function pageHtml(title: string, msg: string, status = 200): Response {
  return new Response(
    `<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><title>${esc(title)}</title>
<body style="font:17px/1.5 system-ui;max-width:520px;margin:15vh auto;padding:0 20px"><h2>${esc(title)}</h2><p>${msg}</p></body>`,
    { status, headers: { "content-type": "text/html; charset=utf-8" } },
  );
}
