// Creating, launching, measuring and resolving A/B tests on Meta.
import type { Env } from "./env";
import { db, metaFor, type Test, type Variant, type Workspace } from "./db";
import { randomId } from "./crypto";
import { actionCount, Meta } from "./meta";
import { decide, score, type Metric, type Scored } from "./stats";

export type Objective = "traffic" | "leads_form" | "website_conversions" | "messages";

export interface Creative {
  headline?: string;
  primary_text?: string;
  description?: string;
  image_url?: string;
  image_hash?: string;
  link?: string;
  cta?: string; // BOOK_NOW, LEARN_MORE, SIGN_UP, CONTACT_US, GET_QUOTE, MESSAGE_PAGE...
}

export interface Targeting {
  countries?: string[];
  latitude?: number;
  longitude?: number;
  radius_miles?: number;
  zips?: string[];
  age_min?: number;
  age_max?: number;
}

export interface CreateTestInput {
  workspace: string;
  name: string;
  objective: Objective;
  daily_budget_per_variant: number; // dollars
  metric?: Metric;
  min_spend_per_variant?: number; // dollars
  min_days?: number;
  base: Creative;
  variants: (Creative & { label: string; targeting?: Targeting })[];
  targeting?: Targeting;
  lead_form_id?: string;
  pixel_id?: string;
  conversion_event?: string; // LEAD, SCHEDULE, CONTACT, PURCHASE, COMPLETE_REGISTRATION...
}

const OBJ: Record<Objective, { objective: string; goal: string; result: (i: CreateTestInput) => string }> = {
  traffic: { objective: "OUTCOME_TRAFFIC", goal: "LINK_CLICKS", result: () => "link_click" },
  leads_form: { objective: "OUTCOME_LEADS", goal: "LEAD_GENERATION", result: () => "lead" },
  website_conversions: {
    objective: "OUTCOME_LEADS",
    goal: "OFFSITE_CONVERSIONS",
    result: (i) => `offsite_conversion.fb_pixel_${(i.conversion_event ?? "LEAD").toLowerCase()}`,
  },
  messages: {
    objective: "OUTCOME_ENGAGEMENT",
    goal: "CONVERSATIONS",
    result: () => "onsite_conversion.messaging_conversation_started_7d",
  },
};

export function buildTargeting(t: Targeting | undefined, fallbackGeo: string | null): Record<string, unknown> {
  let geo: Record<string, unknown>;
  if (t?.latitude !== undefined && t?.longitude !== undefined) {
    geo = {
      custom_locations: [
        { latitude: t.latitude, longitude: t.longitude, radius: t.radius_miles ?? 10, distance_unit: "mile" },
      ],
    };
  } else if (t?.zips?.length) {
    geo = { zips: t.zips.map((z) => ({ key: `US:${z}` })) };
  } else if (t?.countries?.length) {
    geo = { countries: t.countries };
  } else if (fallbackGeo) {
    geo = JSON.parse(fallbackGeo);
  } else {
    geo = { countries: ["US"] };
  }
  return {
    geo_locations: geo,
    age_min: t?.age_min ?? 18,
    ...(t?.age_max ? { age_max: t.age_max } : {}),
    // Keep the audience fixed so the test compares creative, not Meta's audience expansion.
    targeting_automation: { advantage_audience: 0 },
  };
}

export function validate(input: CreateTestInput, ws: Workspace) {
  if (!ws.ad_account_id || !ws.page_id)
    throw new Error(`Workspace "${ws.slug}" needs ad_account_id and page_id. Use list_ad_accounts then update_workspace.`);
  if (input.variants.length < 2 || input.variants.length > 5) throw new Error("Use 2–5 variants.");
  const cents = Math.round(input.daily_budget_per_variant * 100);
  if (cents < 100) throw new Error("Daily budget per variant must be at least $1.");
  if (cents > ws.max_daily_budget_cents)
    throw new Error(
      `$${input.daily_budget_per_variant}/day is over this workspace's safety cap of $${ws.max_daily_budget_cents / 100}/day per variant. Raise max_daily_budget with update_workspace if you mean it.`,
    );
  if (input.objective === "leads_form" && !input.lead_form_id) throw new Error("leads_form needs lead_form_id.");
  if (input.objective === "website_conversions" && !input.pixel_id) throw new Error("website_conversions needs pixel_id.");
  const labels = new Set(input.variants.map((v) => v.label));
  if (labels.size !== input.variants.length) throw new Error("Variant labels must be unique.");
}

/** Builds everything on Meta PAUSED. Nothing spends until launch_test. */
export async function createTest(env: Env, input: CreateTestInput, fetchImpl?: typeof fetch) {
  const ws = await db.workspace(env, input.workspace);
  validate(input, ws);
  const meta = await metaFor(env, ws.slug, fetchImpl);
  const o = OBJ[input.objective];
  const act = ws.ad_account_id!;
  const budget = Math.round(input.daily_budget_per_variant * 100);
  const testId = randomId("t_");

  const camp = await meta.post<{ id: string }>(`${act}/campaigns`, {
    name: `[AB] ${input.name}`,
    objective: o.objective,
    status: "PAUSED",
    special_ad_categories: [],
    buying_type: "AUCTION",
    is_adset_budget_sharing_enabled: false,
  });

  await env.DB.prepare(
    `INSERT INTO tests (id, workspace_slug, name, objective, metric, result_action, campaign_id, min_spend_cents, min_days)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      testId,
      ws.slug,
      input.name,
      input.objective,
      input.metric ?? (input.objective === "traffic" ? "cpc" : "cost_per_result"),
      o.result(input),
      camp.id,
      Math.round((input.min_spend_per_variant ?? Math.max(20, input.daily_budget_per_variant * 3)) * 100),
      input.min_days ?? 3,
    )
    .run();

  const created: { label: string; adset_id: string; ad_id: string }[] = [];
  for (const v of input.variants) {
    const c: Creative = { ...input.base, ...stripUndef(v) };
    if (!c.link && input.objective !== "leads_form" && input.objective !== "messages")
      throw new Error(`Variant ${v.label} has no link.`);
    const imageHash = c.image_hash ?? (c.image_url ? await meta.uploadImageFromUrl(act, c.image_url) : undefined);

    const adsetParams: Record<string, unknown> = {
      name: `${input.name} · ${v.label}`,
      campaign_id: camp.id,
      daily_budget: budget,
      billing_event: "IMPRESSIONS",
      optimization_goal: o.goal,
      bid_strategy: "LOWEST_COST_WITHOUT_CAP",
      targeting: buildTargeting(v.targeting ?? input.targeting, ws.default_geo),
      status: "PAUSED",
    };
    if (input.objective === "leads_form") {
      adsetParams.promoted_object = { page_id: ws.page_id };
      adsetParams.destination_type = "ON_AD";
    }
    if (input.objective === "website_conversions")
      adsetParams.promoted_object = { pixel_id: input.pixel_id, custom_event_type: input.conversion_event ?? "LEAD" };
    if (input.objective === "messages") {
      adsetParams.promoted_object = { page_id: ws.page_id };
      adsetParams.destination_type = "MESSENGER";
    }
    const adset = await meta.post<{ id: string }>(`${act}/adsets`, adsetParams);

    const ctaValue: Record<string, string> =
      input.objective === "leads_form" ? { lead_gen_form_id: input.lead_form_id! } : c.link ? { link: c.link } : {};
    const creative = await meta.post<{ id: string }>(`${act}/adcreatives`, {
      name: `${input.name} · ${v.label}`,
      object_story_spec: {
        page_id: ws.page_id,
        ...(ws.instagram_user_id ? { instagram_user_id: ws.instagram_user_id } : {}),
        link_data: stripUndef({
          link: c.link ?? `https://facebook.com/${ws.page_id}`,
          message: c.primary_text,
          name: c.headline,
          description: c.description,
          image_hash: imageHash,
          call_to_action: { type: c.cta ?? defaultCta(input.objective), value: ctaValue },
        }),
      },
    });
    const ad = await meta.post<{ id: string }>(`${act}/ads`, {
      name: `${input.name} · ${v.label}`,
      adset_id: adset.id,
      creative: { creative_id: creative.id },
      status: "PAUSED",
    });

    await env.DB.prepare(
      `INSERT INTO variants (id, test_id, label, adset_id, ad_id, creative_id, daily_budget_cents, config)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(randomId("v_"), testId, v.label, adset.id, ad.id, creative.id, budget, JSON.stringify(c))
      .run();
    created.push({ label: v.label, adset_id: adset.id, ad_id: ad.id });
  }

  // Optional: a true Meta split test (mutually exclusive audiences) when a business id is known.
  let studyNote = "Equal-budget ad sets (audiences may overlap slightly).";
  if (ws.business_id) {
    try {
      const share = Math.floor(100 / created.length);
      const start = Math.floor(Date.now() / 1000) + 600;
      const study = await meta.post<{ id: string }>(`${ws.business_id}/ad_studies`, {
        name: `[AB] ${input.name}`,
        type: "SPLIT_TEST",
        start_time: start,
        end_time: start + 30 * 86400,
        cells: created.map((c) => ({ name: c.label, treatment_percentage: share, adsets: [c.adset_id] })),
      });
      await env.DB.prepare("UPDATE tests SET study_id = ? WHERE id = ?").bind(study.id, testId).run();
      studyNote = "Meta split test created: audiences won't overlap.";
    } catch (e) {
      studyNote = `Couldn't create a Meta split-test study (${(e as Error).message}); running as equal-budget ad sets.`;
    }
  }

  await db.log(env, ws.slug, `Created test "${input.name}" with ${created.length} variants (paused).`);
  return {
    test_id: testId,
    campaign_id: camp.id,
    variants: created,
    daily_total: `$${((budget * created.length) / 100).toFixed(2)}/day`,
    note: `${studyNote} Everything is PAUSED. Review in Ads Manager, then call launch_test.`,
  };
}

export async function launchTest(env: Env, testId: string, fetchImpl?: typeof fetch) {
  const t = await db.test(env, testId);
  if (t.status !== "draft") throw new Error(`Test is already ${t.status}.`);
  const meta = await metaFor(env, t.workspace_slug, fetchImpl);
  for (const v of await db.variants(env, testId)) {
    await meta.setStatus(v.ad_id!, "ACTIVE");
    await meta.setStatus(v.adset_id!, "ACTIVE");
  }
  await meta.setStatus(t.campaign_id!, "ACTIVE");
  await env.DB.prepare("UPDATE tests SET status='running', started_at=datetime('now') WHERE id=?").bind(testId).run();
  await db.log(env, t.workspace_slug, `Launched test "${t.name}".`);
  return { ok: true, message: `"${t.name}" is live.` };
}

/** Pull live numbers from Meta, store a snapshot, and score variants. */
export async function refreshTest(env: Env, testId: string, fetchImpl?: typeof fetch) {
  const t = await db.test(env, testId);
  const vars = await db.variants(env, testId);
  const meta = await metaFor(env, t.workspace_slug, fetchImpl);
  const ins = await meta.get<{ data: any[] }>(`${t.campaign_id}/insights`, {
    level: "adset",
    date_preset: "maximum",
    fields: "adset_id,spend,impressions,inline_link_clicks,actions",
    limit: 50,
  });
  const byAdset = new Map(ins.data.map((r) => [r.adset_id, r]));
  const stats = vars.map((v) => {
    const r = byAdset.get(v.adset_id) ?? {};
    return {
      id: v.id,
      label: v.label,
      spendCents: Math.round(Number(r.spend ?? 0) * 100),
      impressions: Number(r.impressions ?? 0),
      clicks: Number(r.inline_link_clicks ?? 0),
      results: actionCount(r.actions, t.result_action),
    };
  });
  for (const s of stats)
    await env.DB.prepare(
      "INSERT INTO snapshots (variant_id, spend_cents, impressions, clicks, results) VALUES (?, ?, ?, ?, ?)",
    )
      .bind(s.id, s.spendCents, s.impressions, s.clicks, s.results)
      .run();

  // Only score variants still in the race.
  const active = new Set(vars.filter((v) => v.status === "active").map((v) => v.id));
  const scored = score(stats.filter((s) => active.has(s.id)), t.metric);
  const daysRunning = t.started_at ? (Date.now() - Date.parse(t.started_at.replace(" ", "T") + "Z")) / 86400000 : 0;
  const decisions =
    t.status === "running"
      ? decide(scored, t.metric, { minSpendCents: t.min_spend_cents, minDays: t.min_days, daysRunning })
      : [];
  return { test: t, variants: vars, stats, scored, decisions, daysRunning };
}

/** Executes a proposal on Meta. */
export async function applyProposal(env: Env, id: number, fetchImpl?: typeof fetch) {
  const p = await env.DB.prepare("SELECT * FROM proposals WHERE id = ?").bind(id).first<any>();
  if (!p) throw new Error(`No proposal ${id}`);
  if (p.status !== "pending") throw new Error(`Proposal ${id} is already ${p.status}.`);
  const t = await db.test(env, p.test_id);
  const ws = await db.workspace(env, t.workspace_slug);
  const meta = await metaFor(env, ws.slug, fetchImpl);
  const vars = await db.variants(env, t.id);
  const target = vars.find((v) => v.id === p.variant_id)!;
  try {
    if (p.kind === "pause") {
      await pauseVariant(env, meta, target);
      await db.log(env, ws.slug, `Paused ${target.label} in "${t.name}": ${p.reason}`);
    } else {
      for (const v of vars) if (v.id !== target.id && v.status === "active") await pauseVariant(env, meta, v);
      let scaled = "";
      if (ws.scale_on_win_pct > 0) {
        const nb = Math.min(
          Math.round(target.daily_budget_cents * (1 + ws.scale_on_win_pct / 100)),
          ws.max_daily_budget_cents,
        );
        if (nb > target.daily_budget_cents) {
          await meta.setDailyBudget(target.adset_id!, nb);
          await env.DB.prepare("UPDATE variants SET daily_budget_cents=? WHERE id=?").bind(nb, target.id).run();
          scaled = ` Budget raised to $${(nb / 100).toFixed(2)}/day.`;
        }
      }
      await env.DB.prepare(
        "UPDATE tests SET status='decided', winner_variant_id=?, decided_at=datetime('now') WHERE id=?",
      )
        .bind(target.id, t.id)
        .run();
      await db.log(env, ws.slug, `Winner in "${t.name}": ${target.label}. ${p.reason}${scaled}`);
    }
    await env.DB.prepare("UPDATE proposals SET status='applied', resolved_at=datetime('now') WHERE id=?").bind(id).run();
    // Any other pending proposals for a decided test are moot.
    await env.DB.prepare(
      "UPDATE proposals SET status='dismissed', resolved_at=datetime('now') WHERE test_id=? AND status='pending' AND ?='declare_winner'",
    )
      .bind(t.id, p.kind)
      .run();
    return { ok: true, applied: p.kind, variant: target.label };
  } catch (e) {
    await env.DB.prepare("UPDATE proposals SET status='failed', resolved_at=datetime('now') WHERE id=?").bind(id).run();
    throw e;
  }
}

export async function pauseVariant(env: Env, meta: Meta, v: Variant) {
  await meta.setStatus(v.adset_id!, "PAUSED");
  await env.DB.prepare("UPDATE variants SET status='paused' WHERE id=?").bind(v.id).run();
}

export async function stopTest(env: Env, testId: string, fetchImpl?: typeof fetch) {
  const t = await db.test(env, testId);
  const meta = await metaFor(env, t.workspace_slug, fetchImpl);
  await meta.setStatus(t.campaign_id!, "PAUSED");
  await env.DB.prepare("UPDATE tests SET status='stopped' WHERE id=?").bind(testId).run();
  await env.DB.prepare("UPDATE proposals SET status='dismissed' WHERE test_id=? AND status='pending'").bind(testId).run();
  await db.log(env, t.workspace_slug, `Stopped test "${t.name}" (campaign paused).`);
  return { ok: true };
}

function defaultCta(o: Objective): string {
  return o === "leads_form" ? "SIGN_UP" : o === "messages" ? "MESSAGE_PAGE" : "LEARN_MORE";
}

function stripUndef<T extends Record<string, any>>(o: T): T {
  const out: any = {};
  for (const [k, v] of Object.entries(o)) if (v !== undefined && k !== "label" && k !== "targeting") out[k] = v;
  return out;
}

export type { Scored, Test };
