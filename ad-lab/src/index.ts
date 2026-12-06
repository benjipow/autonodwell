import { brand, type Env } from "./env";
import { safeEqual } from "./crypto";
import { handleMcp } from "./mcp";
import { connectUrl, handleCallback } from "./oauth";
import { renderDashboard } from "./dashboard";
import { applyProposal } from "./abtest";
import { runOptimizer } from "./optimizer";

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(req.url);
    const path = url.pathname;

    // Claude connector
    if (path.startsWith("/mcp/")) {
      const secret = path.slice(5);
      if (!env.MCP_SECRET || !safeEqual(secret, env.MCP_SECRET)) return new Response("Not found", { status: 404 });
      return handleMcp(req, env);
    }

    // Facebook redirect target (validated by one-time state)
    if (path === "/oauth/callback") {
      try {
        return await handleCallback(env, url);
      } catch (e) {
        return new Response(`Facebook login failed: ${(e as Error).message}`, { status: 400 });
      }
    }

    // Everything else is the dashboard: password-protected.
    if (!authorized(req, env))
      return new Response("Login required", { status: 401, headers: { "www-authenticate": `Basic realm="${brand(env).name.replace(/"/g, "")}"` } });

    if (req.method === "POST") {
      const origin = req.headers.get("origin");
      if (origin && origin !== new URL(env.BASE_URL).origin) return new Response("Bad origin", { status: 403 });
      let flash = "";
      try {
        const m = path.match(/^\/proposals\/(\d+)\/(apply|dismiss)$/);
        if (m && m[2] === "apply") {
          const r = await applyProposal(env, Number(m[1]));
          flash = `Done: ${r.applied === "pause" ? "paused" : "declared winner"} ${r.variant}.`;
        } else if (m) {
          await env.DB.prepare("UPDATE proposals SET status='dismissed', resolved_at=datetime('now') WHERE id=?")
            .bind(Number(m[1]))
            .run();
          flash = "Dismissed.";
        } else if (path === "/optimize") {
          const r = await runOptimizer(env);
          flash = `Checked ${r.length} running test(s); ${r.reduce((n, x) => n + x.proposals.length, 0)} new recommendation(s).`;
        }
      } catch (e) {
        flash = `Error: ${(e as Error).message}`;
      }
      return renderDashboard(env, flash);
    }

    const cm = path.match(/^\/connect\/([a-z0-9-]+)$/);
    if (cm) {
      try {
        return Response.redirect(await connectUrl(env, cm[1]), 302);
      } catch (e) {
        return new Response((e as Error).message, { status: 404 });
      }
    }
    if (path === "/" || path === "") return renderDashboard(env);
    return new Response("Not found", { status: 404 });
  },

  // Daily optimizer (see wrangler.toml [triggers])
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(runOptimizer(env).then(() => undefined));
  },
};

function authorized(req: Request, env: Env): boolean {
  const h = req.headers.get("authorization") ?? "";
  if (!h.startsWith("Basic ") || !env.DASHBOARD_PASSWORD) return false;
  try {
    const [, pass] = atob(h.slice(6)).split(/:(.*)/s);
    return safeEqual(pass ?? "", env.DASHBOARD_PASSWORD);
  } catch {
    return false;
  }
}
