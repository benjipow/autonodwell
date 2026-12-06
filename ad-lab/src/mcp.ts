// Claude connector: a minimal MCP server over Streamable HTTP (JSON responses).
import { brand, type Env } from "./env";
import { db, metaFor } from "./db";
import { connectUrl } from "./oauth";
import { applyProposal, createTest, launchTest, pauseVariant, refreshTest, stopTest } from "./abtest";
import { runOptimizer } from "./optimizer";
import { fmt } from "./stats";

const PROTOCOL = "2025-06-18";

type Tool = {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  run: (env: Env, args: any, f?: typeof fetch) => Promise<unknown>;
};

const str = (description: string) => ({ type: "string", description });
const num = (description: string) => ({ type: "number", description });
const obj = (properties: Record<string, unknown>, required: string[] = []) => ({
  type: "object",
  properties,
  required,
  additionalProperties: false,
});
const ws = str("Workspace slug, e.g. acme-salon or client-b");

const creativeProps = {
  headline: str("Headline under the image (keep under 40 chars)"),
  primary_text: str("Main ad text above the image"),
  description: str("Small text under the headline"),
  image_url: str("Public URL of the image to use"),
  image_hash: str("Existing Meta image hash (instead of image_url)"),
  link: str("Landing page / booking URL"),
  cta: str("Button: BOOK_NOW, LEARN_MORE, SIGN_UP, CONTACT_US, GET_QUOTE, MESSAGE_PAGE, CALL_NOW"),
};
const targetingSchema = obj({
  countries: { type: "array", items: { type: "string" } },
  latitude: num("Center latitude for a radius audience"),
  longitude: num("Center longitude"),
  radius_miles: num("Radius in miles (default 10)"),
  zips: { type: "array", items: { type: "string" }, description: "US ZIP codes" },
  age_min: num("Minimum age"),
  age_max: num("Maximum age"),
});

export const TOOLS: Tool[] = [
  {
    name: "list_workspaces",
    description: "List every business/client workspace, its Facebook connection, mode and safety cap.",
    inputSchema: obj({}),
    run: async (env) => {
      const rows = (
        await env.DB.prepare(
          `SELECT w.*, c.fb_user_name, c.expires_at FROM workspaces w LEFT JOIN connections c ON c.workspace_slug = w.slug ORDER BY w.name`,
        ).all<any>()
      ).results;
      return rows.map((w) => ({
        slug: w.slug,
        name: w.name,
        connected_as: w.fb_user_name ?? "not connected",
        login_expires: w.expires_at,
        ad_account_id: w.ad_account_id,
        page_id: w.page_id,
        mode: w.mode,
        max_daily_budget_per_variant: w.max_daily_budget_cents / 100,
        scale_on_win_pct: w.scale_on_win_pct,
      }));
    },
  },
  {
    name: "create_workspace",
    description:
      "Create a workspace for a business or client. Each workspace has its own Facebook login, ad account and rules.",
    inputSchema: obj(
      {
        slug: str("Short id: lowercase, dashes (e.g. acme-salon)"),
        name: str("Display name"),
        mode: { type: "string", enum: ["suggest", "auto"], description: "suggest (default) = you approve changes" },
        max_daily_budget: num("Safety cap in dollars per ad set per day (default 50)"),
      },
      ["slug", "name"],
    ),
    run: async (env, a) => {
      if (!/^[a-z0-9-]{2,40}$/.test(a.slug)) throw new Error("slug must be lowercase letters, numbers, dashes.");
      await env.DB.prepare("INSERT INTO workspaces (slug, name, mode, max_daily_budget_cents) VALUES (?, ?, ?, ?)")
        .bind(a.slug, a.name, a.mode ?? "suggest", Math.round((a.max_daily_budget ?? 50) * 100))
        .run();
      await db.log(env, a.slug, `Workspace created.`);
      return { ok: true, next: "Call get_connect_link to log this workspace into Facebook." };
    },
  },
  {
    name: "update_workspace",
    description: "Set a workspace's ad account, Page, Instagram account, business id, mode, budget cap or default location.",
    inputSchema: obj(
      {
        slug: ws,
        name: str("Display name"),
        ad_account_id: str('Ad account id, e.g. "act_1234567890"'),
        page_id: str("Facebook Page id"),
        instagram_user_id: str("Instagram account id linked to the Page"),
        business_id: str("Business Manager id (enables Meta split-test studies)"),
        mode: { type: "string", enum: ["suggest", "auto"] },
        max_daily_budget: num("Safety cap in dollars per ad set per day"),
        scale_on_win_pct: num("Raise the winner's budget by this % when a test is decided (0 = off)"),
        default_location: targetingSchema,
      },
      ["slug"],
    ),
    run: async (env, a) => {
      await db.workspace(env, a.slug);
      const sets: string[] = [];
      const vals: unknown[] = [];
      const put = (col: string, v: unknown) => {
        if (v !== undefined) {
          sets.push(`${col} = ?`);
          vals.push(v);
        }
      };
      put("name", a.name);
      if (a.ad_account_id !== undefined)
        put("ad_account_id", a.ad_account_id.startsWith("act_") ? a.ad_account_id : `act_${a.ad_account_id}`);
      put("page_id", a.page_id);
      put("instagram_user_id", a.instagram_user_id);
      put("business_id", a.business_id);
      put("mode", a.mode);
      if (a.max_daily_budget !== undefined) put("max_daily_budget_cents", Math.round(a.max_daily_budget * 100));
      put("scale_on_win_pct", a.scale_on_win_pct);
      if (a.default_location) {
        const { buildTargeting } = await import("./abtest");
        put("default_geo", JSON.stringify((buildTargeting(a.default_location, null) as any).geo_locations));
      }
      if (!sets.length) return { ok: true, changed: 0 };
      await env.DB.prepare(`UPDATE workspaces SET ${sets.join(", ")} WHERE slug = ?`).bind(...vals, a.slug).run();
      return { ok: true, changed: sets.length };
    },
  },
  {
    name: "get_connect_link",
    description:
      "Get a Facebook login link for a workspace. Open it and log in with the Facebook account that manages that business's ads. Link works for 30 minutes.",
    inputSchema: obj({ slug: ws }, ["slug"]),
    run: async (env, a) => ({ url: await connectUrl(env, a.slug) }),
  },
  {
    name: "list_ad_accounts",
    description: "Show the ad accounts, Pages and Instagram accounts the workspace's Facebook login can use.",
    inputSchema: obj({ slug: ws }, ["slug"]),
    run: async (env, a, f) => {
      const m = await metaFor(env, a.slug, f);
      const [accts, pages] = await Promise.all([m.adAccounts(), m.pages()]);
      return {
        ad_accounts: accts.data.map((x) => ({
          id: x.id,
          name: x.name,
          currency: x.currency,
          active: x.account_status === 1,
          business: x.business?.name,
          business_id: x.business?.id,
        })),
        pages: pages.data.map((p) => ({
          id: p.id,
          name: p.name,
          instagram_user_id: p.instagram_business_account?.id,
          instagram: p.instagram_business_account?.username,
        })),
      };
    },
  },
  {
    name: "account_performance",
    description: "Campaign-level results for a workspace's ad account (spend, clicks, leads, cost per result).",
    inputSchema: obj(
      {
        slug: ws,
        date_preset: { type: "string", enum: ["today", "yesterday", "last_7d", "last_30d", "this_month", "last_month", "maximum"] },
      },
      ["slug"],
    ),
    run: async (env, a, f) => {
      const w = await db.workspace(env, a.slug);
      if (!w.ad_account_id) throw new Error("Set ad_account_id first.");
      const m = await metaFor(env, a.slug, f);
      const r = await m.get<{ data: any[] }>(`${w.ad_account_id}/insights`, {
        level: "campaign",
        date_preset: a.date_preset ?? "last_7d",
        fields: "campaign_id,campaign_name,spend,impressions,inline_link_clicks,ctr,cpc,actions,cost_per_action_type",
        limit: 100,
      });
      return r.data;
    },
  },
  {
    name: "create_ab_test",
    description:
      "Build an A/B test on Meta: one campaign, one equal-budget ad set + ad per variant. Everything is created PAUSED. " +
      "Write 2–5 genuinely different variants (test ONE idea at a time: hook, offer, image, or audience). " +
      "Fields in `base` are shared; each variant overrides what it changes.",
    inputSchema: obj(
      {
        workspace: ws,
        name: str("Test name, e.g. 'Spring offer hooks'"),
        objective: {
          type: "string",
          enum: ["traffic", "leads_form", "website_conversions", "messages"],
          description: "traffic = clicks to site; leads_form = Meta instant form; website_conversions = pixel event; messages = DMs",
        },
        daily_budget_per_variant: num("Dollars per day for EACH variant"),
        metric: { type: "string", enum: ["cost_per_result", "ctr", "cpc"], description: "What decides the winner" },
        min_spend_per_variant: num("Dollars each variant must spend before a winner is called (default 3 days of budget, min $20)"),
        min_days: num("Minimum days before calling a winner (default 3)"),
        base: obj(creativeProps),
        variants: {
          type: "array",
          minItems: 2,
          maxItems: 5,
          items: obj({ label: str("Short name, e.g. 'A – price hook'"), ...creativeProps, targeting: targetingSchema }, ["label"]),
        },
        targeting: targetingSchema,
        lead_form_id: str("Instant form id (leads_form)"),
        pixel_id: str("Pixel id (website_conversions)"),
        conversion_event: str("Pixel standard event: LEAD, SCHEDULE, CONTACT, COMPLETE_REGISTRATION, PURCHASE"),
      },
      ["workspace", "name", "objective", "daily_budget_per_variant", "base", "variants"],
    ),
    run: (env, a, f) => createTest(env, a, f),
  },
  {
    name: "launch_test",
    description: "Turn a draft test on. Only call after the user confirms the spend.",
    inputSchema: obj({ test_id: str("Test id") }, ["test_id"]),
    run: (env, a, f) => launchTest(env, a.test_id, f),
  },
  {
    name: "list_tests",
    description: "List A/B tests, optionally for one workspace.",
    inputSchema: obj({ slug: ws, status: { type: "string", enum: ["draft", "running", "decided", "stopped"] } }),
    run: async (env, a) => {
      let q = "SELECT id, workspace_slug, name, objective, metric, status, started_at, winner_variant_id FROM tests WHERE 1=1";
      const b: unknown[] = [];
      if (a.slug) (q += " AND workspace_slug = ?"), b.push(a.slug);
      if (a.status) (q += " AND status = ?"), b.push(a.status);
      return (await env.DB.prepare(q + " ORDER BY created_at DESC LIMIT 50").bind(...b).all()).results;
    },
  },
  {
    name: "get_test_results",
    description:
      "Live results for a test: spend, clicks, results, cost per result and each variant's probability of being the best. " +
      "Explain WHY the leader is winning by comparing the variants' copy.",
    inputSchema: obj({ test_id: str("Test id") }, ["test_id"]),
    run: async (env, a, f) => {
      const r = await refreshTest(env, a.test_id, f);
      const scoredById = new Map(r.scored.map((s) => [s.id, s]));
      return {
        test: r.test.name,
        status: r.test.status,
        metric: r.test.metric,
        days_running: Number(r.daysRunning.toFixed(1)),
        variants: r.variants.map((v) => {
          const s = r.stats.find((x) => x.id === v.id)!;
          const sc = scoredById.get(v.id);
          return {
            label: v.label,
            variant_id: v.id,
            status: v.status,
            spend: `$${(s.spendCents / 100).toFixed(2)}`,
            impressions: s.impressions,
            link_clicks: s.clicks,
            results: s.results,
            performance: fmt(sc?.observed ?? null, r.test.metric),
            chance_best: sc ? `${(sc.probBest * 100).toFixed(1)}%` : "out of the race",
            creative: JSON.parse(v.config),
          };
        }),
        recommended_actions: r.decisions,
      };
    },
  },
  {
    name: "list_proposals",
    description: "Pending optimizer recommendations (pause a loser / declare a winner) waiting for approval.",
    inputSchema: obj({ slug: ws }),
    run: async (env, a) => {
      const q = `SELECT p.id, p.workspace_slug, t.name AS test, v.label AS variant, p.kind, p.reason, p.created_at
                 FROM proposals p JOIN tests t ON t.id = p.test_id JOIN variants v ON v.id = p.variant_id
                 WHERE p.status = 'pending' ${a.slug ? "AND p.workspace_slug = ?" : ""} ORDER BY p.created_at`;
      const s = env.DB.prepare(q);
      return (await (a.slug ? s.bind(a.slug) : s).all()).results;
    },
  },
  {
    name: "apply_proposal",
    description: "Approve and carry out an optimizer recommendation.",
    inputSchema: obj({ id: num("Proposal id") }, ["id"]),
    run: (env, a, f) => applyProposal(env, a.id, f),
  },
  {
    name: "dismiss_proposal",
    description: "Reject an optimizer recommendation.",
    inputSchema: obj({ id: num("Proposal id") }, ["id"]),
    run: async (env, a) => {
      await env.DB.prepare("UPDATE proposals SET status='dismissed', resolved_at=datetime('now') WHERE id=? AND status='pending'")
        .bind(a.id)
        .run();
      return { ok: true };
    },
  },
  {
    name: "pause_variant",
    description: "Manually pause one variant's ad set.",
    inputSchema: obj({ variant_id: str("Variant id") }, ["variant_id"]),
    run: async (env, a, f) => {
      const v = await env.DB.prepare("SELECT * FROM variants WHERE id=?").bind(a.variant_id).first<any>();
      if (!v) throw new Error("No such variant");
      const t = await db.test(env, v.test_id);
      await pauseVariant(env, await metaFor(env, t.workspace_slug, f), v);
      await db.log(env, t.workspace_slug, `Manually paused ${v.label} in "${t.name}".`);
      return { ok: true };
    },
  },
  {
    name: "stop_test",
    description: "Pause a test's whole campaign and stop optimizing it.",
    inputSchema: obj({ test_id: str("Test id") }, ["test_id"]),
    run: (env, a, f) => stopTest(env, a.test_id, f),
  },
  {
    name: "run_optimizer",
    description: "Run the optimizer now (it also runs automatically every day). In suggest mode it only queues proposals.",
    inputSchema: obj({ slug: ws }),
    run: (env, a, f) => runOptimizer(env, a.slug, f),
  },
  {
    name: "recent_activity",
    description: "Recent log of what the platform did.",
    inputSchema: obj({ slug: ws }),
    run: async (env, a) => {
      const s = env.DB.prepare(
        `SELECT workspace_slug, message, created_at FROM activity ${a.slug ? "WHERE workspace_slug = ?" : ""} ORDER BY id DESC LIMIT 30`,
      );
      return (await (a.slug ? s.bind(a.slug) : s).all()).results;
    },
  },
];

const INSTRUCTIONS =
  "This server manages Meta (Facebook/Instagram) ads for several businesses. Each business is a workspace with its own Facebook login. " +
  "Always confirm which workspace and the total daily spend before launch_test. Tests are created paused. " +
  "When writing variants, change one idea at a time so the result teaches something.";

export async function handleMcp(req: Request, env: Env, fetchImpl?: typeof fetch): Promise<Response> {
  if (req.method === "GET") return new Response("Method not allowed", { status: 405, headers: { allow: "POST" } });
  if (req.method === "DELETE") return new Response(null, { status: 204 });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  let body: any;
  try {
    body = await req.json();
  } catch {
    return json(rpcError(null, -32700, "Parse error"));
  }
  if (Array.isArray(body)) {
    const out = (await Promise.all(body.map((m) => dispatch(m, env, fetchImpl)))).filter(Boolean);
    return out.length ? json(out) : new Response(null, { status: 202 });
  }
  const res = await dispatch(body, env, fetchImpl);
  return res ? json(res) : new Response(null, { status: 202 });
}

async function dispatch(msg: any, env: Env, f?: typeof fetch): Promise<any | null> {
  const { id, method, params } = msg ?? {};
  if (id === undefined || id === null) return null; // notification
  switch (method) {
    case "initialize":
      return {
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: params?.protocolVersion ?? PROTOCOL,
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: "ad-lab", title: brand(env).name, version: "1.0.0" },
          instructions: INSTRUCTIONS,
        },
      };
    case "ping":
      return { jsonrpc: "2.0", id, result: {} };
    case "tools/list":
      return {
        jsonrpc: "2.0",
        id,
        result: { tools: TOOLS.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })) },
      };
    case "tools/call": {
      const tool = TOOLS.find((t) => t.name === params?.name);
      if (!tool) return rpcError(id, -32602, `Unknown tool ${params?.name}`);
      try {
        const out = await tool.run(env, params.arguments ?? {}, f);
        return { jsonrpc: "2.0", id, result: { content: [{ type: "text", text: JSON.stringify(out, null, 2) }] } };
      } catch (e) {
        return { jsonrpc: "2.0", id, result: { isError: true, content: [{ type: "text", text: (e as Error).message }] } };
      }
    }
    default:
      return rpcError(id, -32601, `Method not found: ${method}`);
  }
}

function rpcError(id: unknown, code: number, message: string) {
  return { jsonrpc: "2.0", id, error: { code, message } };
}
function json(x: unknown) {
  return new Response(JSON.stringify(x), { headers: { "content-type": "application/json" } });
}
