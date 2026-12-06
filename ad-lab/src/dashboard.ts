// Password-protected web dashboard: every workspace, every test, latest numbers, approve/dismiss buttons.
import { brand, type Env } from "./env";
import { db } from "./db";
import { esc } from "./oauth";
import { fmt, observed, type Metric } from "./stats";

export async function renderDashboard(env: Env, flash?: string): Promise<Response> {
  const wss = await db.workspaces(env);
  const conns = new Map(
    (await env.DB.prepare("SELECT workspace_slug, fb_user_name, expires_at FROM connections").all<any>()).results.map((c) => [
      c.workspace_slug,
      c,
    ]),
  );
  const tests = (await env.DB.prepare("SELECT * FROM tests WHERE status != 'stopped' ORDER BY created_at DESC LIMIT 60").all<any>())
    .results;
  const variants = (await env.DB.prepare("SELECT * FROM variants").all<any>()).results;
  const latest = new Map(
    (
      await env.DB.prepare(
        `SELECT s.* FROM snapshots s JOIN (SELECT variant_id, MAX(id) mid FROM snapshots GROUP BY variant_id) m ON m.mid = s.id`,
      ).all<any>()
    ).results.map((s) => [s.variant_id, s]),
  );
  const proposals = (
    await env.DB.prepare(
      `SELECT p.*, v.label, t.name test_name FROM proposals p JOIN variants v ON v.id=p.variant_id JOIN tests t ON t.id=p.test_id
       WHERE p.status='pending' ORDER BY p.id`,
    ).all<any>()
  ).results;
  const b = brand(env);
  const activity = (await env.DB.prepare("SELECT * FROM activity ORDER BY id DESC LIMIT 15").all<any>()).results;

  const propHtml = proposals.length
    ? proposals
        .map(
          (p) => `<div class="prop ${p.kind}">
  <div><span class="tag">${esc(p.workspace_slug)}</span> <b>${p.kind === "declare_winner" ? "Declare winner" : "Pause"}: ${esc(p.label)}</b>
  <div class="muted">${esc(p.test_name)} · ${esc(p.reason)}</div></div>
  <form method="post" action="/proposals/${p.id}/apply"><button>Approve</button></form>
  <form method="post" action="/proposals/${p.id}/dismiss"><button class="ghost">Dismiss</button></form>
</div>`,
        )
        .join("")
    : `<p class="muted">Nothing waiting on you.</p>`;

  const wsHtml = wss
    .map((w) => {
      const c = conns.get(w.slug);
      const days = c?.expires_at ? Math.ceil((Date.parse(c.expires_at) - Date.now()) / 86400000) : null;
      const conn = c
        ? `Connected as ${esc(c.fb_user_name ?? "")}${days !== null ? ` · login good for ${days}d` : ""}`
        : "Not connected";
      const wTests = tests.filter((t) => t.workspace_slug === w.slug);
      const testHtml = wTests.length
        ? wTests
            .map((t) => {
              const vs = variants.filter((v) => v.test_id === t.id);
              const rows = vs
                .map((v) => {
                  const s = latest.get(v.id);
                  const perf = s
                    ? fmt(
                        observed(
                          { id: v.id, label: v.label, spendCents: s.spend_cents, impressions: s.impressions, clicks: s.clicks, results: s.results },
                          t.metric as Metric,
                        ),
                        t.metric as Metric,
                      )
                    : "—";
                  const win = t.winner_variant_id === v.id;
                  return `<tr class="${v.status}${win ? " win" : ""}"><td>${win ? "🏆 " : ""}${esc(v.label)}</td>
<td>${s ? "$" + (s.spend_cents / 100).toFixed(2) : "—"}</td><td>${s?.impressions ?? "—"}</td><td>${s?.clicks ?? "—"}</td>
<td>${s?.results ?? "—"}</td><td>${perf}</td><td>${v.status}</td></tr>`;
                })
                .join("");
              return `<div class="test"><div class="th"><b>${esc(t.name)}</b> <span class="tag s-${t.status}">${t.status}</span>
<span class="muted">${esc(t.objective)} · judged on ${t.metric.replace(/_/g, " ")}</span></div>
<div class="scroll"><table><tr><th>Variant</th><th>Spend</th><th>Impr.</th><th>Clicks</th><th>Results</th><th>Performance</th><th></th></tr>${rows}</table></div></div>`;
            })
            .join("")
        : `<p class="muted">No tests yet. Ask Claude: “create an A/B test for ${esc(w.slug)}”.</p>`;
      return `<section><div class="wh"><h2>${esc(w.name)}</h2>
<span class="tag">${w.mode === "auto" ? "Auto-optimize" : "Approve first"}</span>
<span class="tag">cap $${(w.max_daily_budget_cents / 100).toFixed(0)}/day/variant</span></div>
<p class="muted">${conn} · <a href="/connect/${encodeURIComponent(w.slug)}">${c ? "Reconnect" : "Connect"} Facebook</a></p>
${testHtml}</section>`;
    })
    .join("");

  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(b.name)}</title><style>
:root{--bg:#f6f4ef;--card:#fff;--ink:#1d1b18;--mute:#77716a;--line:#e7e2d9;--accent:${b.color};--good:#15803d}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.45 ui-sans-serif,system-ui,-apple-system,sans-serif}
header{padding:28px 20px 8px;max-width:980px;margin:auto}h1{margin:0;font-size:28px;letter-spacing:-.02em}h1 span{color:var(--accent)}
main{max-width:980px;margin:auto;padding:0 20px 60px}section{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:18px;margin:16px 0}
h2{margin:0;font-size:19px}h3{margin:28px 0 8px;font-size:13px;text-transform:uppercase;letter-spacing:.08em;color:var(--mute)}
.wh,.th{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.muted{color:var(--mute);font-size:13px}a{color:var(--accent)}
.tag{font-size:12px;border:1px solid var(--line);border-radius:999px;padding:2px 9px;background:#faf8f4}
.s-running{border-color:#fdba74;background:#fff7ed}.s-decided{border-color:#86efac;background:#f0fdf4}
.test{border-top:1px solid var(--line);margin-top:14px;padding-top:12px}.scroll{overflow-x:auto}
table{width:100%;border-collapse:collapse;margin-top:8px;font-size:14px}th,td{text-align:left;padding:7px 8px;border-bottom:1px solid var(--line);white-space:nowrap}
th{font-weight:600;color:var(--mute);font-size:12px}tr.paused td{color:#aaa}tr.win td{font-weight:600;color:var(--good)}
.prop{display:flex;gap:10px;align-items:center;background:var(--card);border:1px solid var(--line);border-left:4px solid var(--accent);border-radius:12px;padding:12px 14px;margin:8px 0}
.prop.declare_winner{border-left-color:var(--good)}.prop>div{flex:1}button{background:var(--ink);color:#fff;border:0;border-radius:9px;padding:8px 14px;font:inherit;cursor:pointer}
button.ghost{background:transparent;color:var(--ink);border:1px solid var(--line)}.flash{background:#fff7ed;border:1px solid #fdba74;padding:10px 14px;border-radius:10px}
ul{padding-left:18px}li{margin:3px 0}
</style></head><body><header><h1>${b.logo ? `<img src="${esc(b.logo)}" alt="" style="height:30px;vertical-align:-6px;margin-right:8px">` : ""}${esc(b.name)}</h1><div class="muted">Meta A/B testing across all your businesses</div></header><main>
${flash ? `<p class="flash">${esc(flash)}</p>` : ""}
<h3>Waiting on you</h3>${propHtml}
<h3>Workspaces</h3>${wsHtml || `<p class="muted">No workspaces yet. Ask Claude to create one.</p>`}
<h3>Activity</h3><ul>${activity
    .map((a) => `<li><span class="muted">${esc(a.created_at)} · ${esc(a.workspace_slug ?? "")}</span> ${esc(a.message)}</li>`)
    .join("")}</ul>
<form method="post" action="/optimize"><button class="ghost">Run optimizer now</button></form>
</main></body></html>`;
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } });
}
