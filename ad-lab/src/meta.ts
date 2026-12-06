// Thin Meta Graph / Marketing API client.
import { bytesToBase64, hmacSha256Hex } from "./crypto";

export class MetaError extends Error {
  constructor(message: string, public code?: number, public subcode?: number) {
    super(message);
  }
}

export interface MetaClientOpts {
  token: string;
  appSecret: string;
  version: string;
  fetchImpl?: typeof fetch;
}

export class Meta {
  private base: string;
  private f: typeof fetch;
  constructor(private o: MetaClientOpts) {
    this.base = `https://graph.facebook.com/${o.version}`;
    this.f = o.fetchImpl ?? fetch.bind(globalThis);
  }

  private async authParams(): Promise<Record<string, string>> {
    return {
      access_token: this.o.token,
      appsecret_proof: await hmacSha256Hex(this.o.appSecret, this.o.token),
    };
  }

  async get<T = any>(path: string, params: Record<string, string | number> = {}): Promise<T> {
    const q = new URLSearchParams({ ...stringify(params), ...(await this.authParams()) });
    const res = await this.f(`${this.base}/${path}?${q}`);
    return handle<T>(res);
  }

  async post<T = any>(path: string, params: Record<string, unknown> = {}): Promise<T> {
    const body = new URLSearchParams({ ...stringify(params), ...(await this.authParams()) });
    const res = await this.f(`${this.base}/${path}`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body,
    });
    return handle<T>(res);
  }

  // ---------- convenience ----------
  me() {
    return this.get<{ id: string; name: string }>("me", { fields: "id,name" });
  }
  adAccounts() {
    return this.get<{ data: any[] }>("me/adaccounts", {
      fields: "id,name,account_status,currency,timezone_name,business{id,name}",
      limit: 100,
    });
  }
  pages() {
    return this.get<{ data: any[] }>("me/accounts", {
      fields: "id,name,instagram_business_account{id,username}",
      limit: 100,
    });
  }

  /** Download an image from a URL and upload it to the ad account. Returns image hash. */
  async uploadImageFromUrl(adAccountId: string, url: string): Promise<string> {
    const r = await this.f(url);
    if (!r.ok) throw new MetaError(`Could not download image ${url} (HTTP ${r.status})`);
    const bytes = bytesToBase64(await r.arrayBuffer());
    const out = await this.post<{ images: Record<string, { hash: string }> }>(`${adAccountId}/adimages`, { bytes });
    const first = Object.values(out.images ?? {})[0];
    if (!first?.hash) throw new MetaError("Image upload returned no hash");
    return first.hash;
  }

  setStatus(objectId: string, status: "ACTIVE" | "PAUSED") {
    return this.post(objectId, { status });
  }
  setDailyBudget(adsetId: string, cents: number) {
    return this.post(adsetId, { daily_budget: cents });
  }
}

function stringify(p: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(p)) {
    if (v === undefined || v === null) continue;
    out[k] = typeof v === "object" ? JSON.stringify(v) : String(v);
  }
  return out;
}

async function handle<T>(res: Response): Promise<T> {
  const text = await res.text();
  let json: any;
  try {
    json = JSON.parse(text);
  } catch {
    throw new MetaError(`Meta returned non-JSON (HTTP ${res.status}): ${text.slice(0, 200)}`);
  }
  if (!res.ok || json.error) {
    const e = json.error ?? {};
    const msg = [e.error_user_title, e.error_user_msg || e.message].filter(Boolean).join(": ");
    throw new MetaError(msg || `Meta error HTTP ${res.status}`, e.code, e.error_subcode);
  }
  return json as T;
}

/** Sum an action_type out of an insights `actions` array. */
export function actionCount(actions: { action_type: string; value: string }[] | undefined, type: string): number {
  if (!actions) return 0;
  return actions.filter((a) => a.action_type === type).reduce((s, a) => s + Number(a.value || 0), 0);
}
