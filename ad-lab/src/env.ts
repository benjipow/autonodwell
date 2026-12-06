export interface Env {
  DB: D1Database;
  /** Meta app id (public) */
  META_APP_ID: string;
  /** Meta app secret (secret) */
  META_APP_SECRET: string;
  /** Graph API version, e.g. "v27.0" */
  GRAPH_VERSION: string;
  /** Public base URL of this worker, e.g. https://ad-lab.you.workers.dev */
  BASE_URL: string;
  /** 32+ char random string used to encrypt stored Facebook tokens */
  ENCRYPTION_KEY: string;
  /** Secret path segment for the Claude connector: /mcp/<MCP_SECRET> */
  MCP_SECRET: string;
  /** Password for the web dashboard (username: anything) */
  DASHBOARD_PASSWORD: string;
  /** White-label: product name shown on the dashboard, login pages and in Claude (default "Ad Lab") */
  BRAND_NAME?: string;
  /** White-label: accent color hex (default #c2410c) */
  BRAND_COLOR?: string;
  /** White-label: optional logo URL shown in the dashboard header */
  BRAND_LOGO_URL?: string;
}

export function brand(env: Pick<Env, "BRAND_NAME" | "BRAND_COLOR" | "BRAND_LOGO_URL">) {
  const color = /^#[0-9a-fA-F]{3,8}$/.test(env.BRAND_COLOR ?? "") ? env.BRAND_COLOR! : "#c2410c";
  return { name: env.BRAND_NAME?.trim() || "Ad Lab", color, logo: env.BRAND_LOGO_URL || "" };
}

export const OAUTH_SCOPES = [
  "ads_management",
  "ads_read",
  "business_management",
  "pages_show_list",
  "pages_read_engagement",
  "leads_retrieval",
];
