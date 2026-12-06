// In-memory D1 + fake Meta Graph API for tests.
import Database from "better-sqlite3";
import { readFileSync } from "node:fs";
import type { Env } from "../src/env";

class Stmt {
  private args: unknown[] = [];
  constructor(private db: Database.Database, private sql: string) {}
  bind(...a: unknown[]) {
    this.args = a.map((x) => (typeof x === "boolean" ? Number(x) : x));
    return this;
  }
  private st() {
    return this.db.prepare(this.sql);
  }
  async all<T>() {
    const s = this.st();
    return { results: (s.reader ? s.all(...this.args) : (s.run(...this.args), [])) as T[] };
  }
  async first<T>() {
    const s = this.st();
    if (s.reader) return (s.get(...this.args) as T) ?? null;
    s.run(...this.args);
    return null;
  }
  async run() {
    const s = this.st();
    if (s.reader) return { results: s.all(...this.args) };
    return s.run(...this.args);
  }
}

export function makeEnv(): Env {
  const db = new Database(":memory:");
  db.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf8"));
  const D1 = { prepare: (sql: string) => new Stmt(db, sql) } as unknown as D1Database;
  return {
    DB: D1,
    META_APP_ID: "123",
    META_APP_SECRET: "appsecret",
    GRAPH_VERSION: "v27.0",
    BASE_URL: "https://ad-lab.test",
    ENCRYPTION_KEY: "x".repeat(40),
    MCP_SECRET: "mcpsecret",
    DASHBOARD_PASSWORD: "pw",
  };
}

export interface FakeCall {
  method: string;
  path: string;
  params: Record<string, string>;
}

/** Fake Graph API. `insights` maps adset_id -> stats row. */
export function fakeMeta(insights: Record<string, any> = {}) {
  const calls: FakeCall[] = [];
  let n = 1000;
  const f = (async (input: any, init?: any) => {
    const url = new URL(String(input));
    if (url.hostname === "img.test") return new Response(new Uint8Array([1, 2, 3]));
    const path = url.pathname.replace(/^\/v[\d.]+\//, "");
    const params: Record<string, string> = Object.fromEntries(
      init?.body ? new URLSearchParams(String(init.body)) : url.searchParams,
    );
    const method = init?.method ?? "GET";
    calls.push({ method, path, params });
    const ok = (x: unknown) => new Response(JSON.stringify(x), { headers: { "content-type": "application/json" } });
    if (path === "oauth/access_token") return ok({ access_token: "tok", expires_in: 5184000 });
    if (path === "me") return ok({ id: "u1", name: "Test Owner" });
    if (path.endsWith("/adimages")) return ok({ images: { img: { hash: "HASH1" } } });
    if (path.endsWith("/insights")) return ok({ data: Object.entries(insights).map(([adset_id, r]) => ({ adset_id, ...r })) });
    if (method === "POST" && /\/(campaigns|adsets|adcreatives|ads|ad_studies)$/.test(path)) return ok({ id: String(n++) });
    if (method === "POST") return ok({ success: true });
    return ok({ data: [] });
  }) as typeof fetch;
  return { f, calls, setInsights: (x: Record<string, any>) => Object.assign(insights, x) };
}
