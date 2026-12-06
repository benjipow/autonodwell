import { describe, expect, it } from "vitest";
import { fakeMeta, makeEnv } from "./helpers";
import { handleMcp } from "../src/mcp";
import { handleCallback, connectUrl } from "../src/oauth";
import { runOptimizer } from "../src/optimizer";
import worker from "../src/index";

async function call(env: any, f: typeof fetch, name: string, args: any = {}) {
  const res = await handleMcp(
    new Request("https://x/mcp", {
      method: "POST",
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
    }),
    env,
    f,
  );
  const j: any = await res.json();
  const text = j.result.content[0].text;
  if (j.result.isError) throw new Error(text);
  return JSON.parse(text);
}

async function setup(mode: "suggest" | "auto" = "suggest") {
  const env = makeEnv();
  const meta = fakeMeta();
  await call(env, meta.f, "create_workspace", { slug: "acme-salon", name: "Acme Salon", mode });
  await call(env, meta.f, "update_workspace", {
    slug: "acme-salon",
    ad_account_id: "999",
    page_id: "PAGE1",
    scale_on_win_pct: 50,
    max_daily_budget: 30,
    default_location: { latitude: 37.772, longitude: -122.43, radius_miles: 5 },
  });
  // Facebook login via OAuth callback
  const url = new URL(await connectUrl(env, "acme-salon"));
  const state = url.searchParams.get("state")!;
  const cb = await handleCallback(env, new URL(`https://ad-lab.test/oauth/callback?code=abc&state=${state}`), meta.f);
  expect(cb.status).toBe(200);
  return { env, meta };
}

const testInput = {
  workspace: "acme-salon",
  name: "Offer hooks",
  objective: "traffic",
  daily_budget_per_variant: 10,
  metric: "cost_per_result",
  base: { link: "https://example.com/book", image_url: "https://img.test/a.jpg", cta: "BOOK_NOW" },
  variants: [
    { label: "A – price", headline: "Color from $150" },
    { label: "B – pain", headline: "Brassy blonde? Fix it." },
    { label: "C – proof", headline: "500+ 5-star reviews" },
  ],
};

describe("MCP protocol", () => {
  it("initializes and lists tools", async () => {
    const env = makeEnv();
    const r: any = await (
      await handleMcp(
        new Request("https://x", { method: "POST", body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }) }),
        env,
      )
    ).json();
    expect(r.result.serverInfo.name).toBe("ad-lab");
    const t: any = await (
      await handleMcp(new Request("https://x", { method: "POST", body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }) }), env)
    ).json();
    expect(t.result.tools.map((x: any) => x.name)).toContain("create_ab_test");
    const n = await handleMcp(
      new Request("https://x", { method: "POST", body: JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) }),
      env,
    );
    expect(n.status).toBe(202);
  });
  it("hides the connector behind the secret path", async () => {
    const env = makeEnv();
    const bad = await worker.fetch(new Request("https://ad-lab.test/mcp/wrong", { method: "POST", body: "{}" }), env, {} as any);
    expect(bad.status).toBe(404);
    const dash = await worker.fetch(new Request("https://ad-lab.test/"), env, {} as any);
    expect(dash.status).toBe(401);
    const ok = await worker.fetch(
      new Request("https://ad-lab.test/", { headers: { authorization: "Basic " + btoa("owner:pw") } }),
      env,
      {} as any,
    );
    expect(ok.status).toBe(200);
    expect(await ok.text()).toContain("<title>Ad Lab</title>");
  });
  it("uses white-label branding when set", async () => {
    const env = { ...makeEnv(), BRAND_NAME: "Glow Ads", BRAND_COLOR: "#7c3aed" };
    const r = await worker.fetch(
      new Request("https://ad-lab.test/", { headers: { authorization: "Basic " + btoa("owner:pw") } }),
      env,
      {} as any,
    );
    const html = await r.text();
    expect(html).toContain("<title>Glow Ads</title>");
    expect(html).toContain("--accent:#7c3aed");
  });
});

describe("full A/B flow", () => {
  it("builds paused, enforces cap, launches, suggests, applies winner and scales within cap", async () => {
    const { env, meta } = await setup("suggest");

    await expect(call(env, meta.f, "create_ab_test", { ...testInput, daily_budget_per_variant: 40 })).rejects.toThrow(/safety cap/);

    const created = await call(env, meta.f, "create_ab_test", testInput);
    expect(created.variants).toHaveLength(3);
    const adsetPosts = meta.calls.filter((c) => c.path === "act_999/adsets");
    expect(adsetPosts).toHaveLength(3);
    expect(adsetPosts.every((c) => c.params.status === "PAUSED" && c.params.daily_budget === "1000")).toBe(true);
    expect(JSON.parse(adsetPosts[0].params.targeting).geo_locations.custom_locations[0].radius).toBe(5);
    const camp = meta.calls.find((c) => c.path === "act_999/campaigns")!;
    expect(camp.params.special_ad_categories).toBe("[]");
    expect(meta.calls.every((c) => c.path.startsWith("oauth") || c.method === "GET" || c.params.appsecret_proof)).toBe(true);

    await call(env, meta.f, "launch_test", { test_id: created.test_id });
    // pretend it's been running 4 days
    await env.DB.prepare("UPDATE tests SET started_at = datetime('now','-4 days')").run();

    const [a, b, c] = created.variants.map((v: any) => v.adset_id);
    const linkClicks = (n: number) => [{ action_type: "link_click", value: String(n) }];
    meta.setInsights({
      [a]: { spend: "40", impressions: "6000", inline_link_clicks: "160", actions: linkClicks(160) },
      [b]: { spend: "40", impressions: "6000", inline_link_clicks: "60", actions: linkClicks(60) },
      [c]: { spend: "40", impressions: "6000", inline_link_clicks: "50", actions: linkClicks(50) },
    });

    const results = await call(env, meta.f, "get_test_results", { test_id: created.test_id });
    expect(results.variants[0].performance).toBe("$0.25 per result");

    const rep = await runOptimizer(env, undefined, meta.f);
    expect(rep[0].proposals).toEqual([expect.objectContaining({ kind: "declare_winner", applied: false })]);
    // dedupe: second run adds nothing new
    expect((await runOptimizer(env, undefined, meta.f))[0].proposals).toEqual([]);

    const pending = await call(env, meta.f, "list_proposals", {});
    expect(pending).toHaveLength(1);
    const before = meta.calls.length;
    await call(env, meta.f, "apply_proposal", { id: pending[0].id });
    const after = meta.calls.slice(before);
    expect(after.filter((x) => x.params.status === "PAUSED").map((x) => x.path).sort()).toEqual([b, c].sort());
    // 10 * 1.5 = 15 <= 30 cap
    expect(after.find((x) => x.path === a)?.params.daily_budget).toBe("1500");
    const tests = await call(env, meta.f, "list_tests", { slug: "acme-salon" });
    expect(tests[0].status).toBe("decided");

    const dash = await worker.fetch(
      new Request("https://ad-lab.test/", { headers: { authorization: "Basic " + btoa("owner:pw") } }),
      env,
      {} as any,
    );
    const html = await dash.text();
    expect(html).toContain("🏆 A – price");
    expect(html).toContain("$0.25 per result");
    expect(html).toContain("Connected as Test Owner");
  });

  it("auto mode applies without waiting", async () => {
    const { env, meta } = await setup("auto");
    const created = await call(env, meta.f, "create_ab_test", testInput);
    await call(env, meta.f, "launch_test", { test_id: created.test_id });
    await env.DB.prepare("UPDATE tests SET started_at = datetime('now','-4 days')").run();
    const [a, b, c] = created.variants.map((v: any) => v.adset_id);
    const lc = (n: number) => [{ action_type: "link_click", value: String(n) }];
    meta.setInsights({
      [a]: { spend: "40", impressions: "6000", inline_link_clicks: "160", actions: lc(160) },
      [b]: { spend: "40", impressions: "6000", inline_link_clicks: "60", actions: lc(60) },
      [c]: { spend: "40", impressions: "6000", inline_link_clicks: "50", actions: lc(50) },
    });
    const rep = await runOptimizer(env, undefined, meta.f);
    expect(rep[0].proposals[0]).toEqual(expect.objectContaining({ kind: "declare_winner", applied: true }));
  });

  it("keeps two workspaces on separate Facebook logins", async () => {
    const { env, meta } = await setup();
    await call(env, meta.f, "create_workspace", { slug: "client-b", name: "Client B" });
    const list = await call(env, meta.f, "list_workspaces");
    const s = list.find((w: any) => w.slug === "client-b");
    expect(s.connected_as).toBe("not connected");
    await expect(call(env, meta.f, "list_ad_accounts", { slug: "client-b" })).rejects.toThrow(/isn't connected/);
  });
});
