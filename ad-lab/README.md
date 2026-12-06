# Ad Lab (white-label)

A self-hosted Meta (Facebook + Instagram) ads platform run from Claude. Rebrand it with three settings (see **White-label branding**). It works for any number of businesses and clients: each one is a **workspace** with its **own Facebook login**, ad account, budget cap and rules.

- **Claude connector:** "Make 3 hook variations for Acme Salon's spring offer, $10/day each" → Claude writes the variants and builds the test on Meta (paused until you say go).
- **A/B engine:** one equal-budget ad set per variant, the same audience, Advantage+ audience expansion turned off so the test stays fair. If you add a Business Manager id, it also creates a real Meta split test so the audiences don't overlap.
- **Winner picking:** each variant gets a "chance it's the best" score (Bayesian). It won't call a winner until every variant has spent the minimum and run the minimum days.
- **Auto-optimizer:** runs daily. In `suggest` mode it queues "pause the loser" and "declare the winner" for you to approve (in Claude or on the dashboard). In `auto` mode it acts right away. It never raises a budget past the workspace's cap.
- **Dashboard:** every workspace, test, variant and number on one password-protected page that works on your phone.

Runs on Cloudflare Workers + D1 (free tier is plenty). No subscription.

---

## Setup (one time, about 45 minutes, on a computer)

### 1. Create your Meta app
1. Go to **developers.facebook.com → My Apps → Create App**. Pick the **Business** type and attach it to your Business Manager.
2. Add the **Marketing API** and **Facebook Login for Business** products.
3. Under **Facebook Login → Settings**, add this as a Valid OAuth Redirect URI (you'll get the real URL in step 2):
   `https://ad-lab.<your-subdomain>.workers.dev/oauth/callback`
4. Copy the **App ID** and **App Secret** (App settings → Basic).

> **Logging in other people's accounts:** while the app is in development, only people with a role on it can log in. Add each client's Facebook account under **App roles → Testers**, or have the client add you as a partner on their ad account and connect that workspace with your own login. To let anyone log in, request **Full access** to the Marketing API (formerly "Advanced Access") through App Review.

### 2. Deploy
```bash
npm install
npx wrangler login
npx wrangler d1 create ad-lab          # paste the database_id into wrangler.toml
npm run db:init
npx wrangler secret put META_APP_SECRET
npx wrangler secret put ENCRYPTION_KEY      # any long random string: openssl rand -hex 32
npx wrangler secret put MCP_SECRET          # another long random string
npx wrangler secret put DASHBOARD_PASSWORD
```
Put your App ID in `META_APP_ID` in `wrangler.toml`, then run `npm run deploy`. Copy the URL it prints into `BASE_URL` in `wrangler.toml` and deploy again.

### 3. Add it to Claude
In Claude, go to **Settings → Connectors → Add custom connector**:
- Name: `Ad Lab`
- URL: `https://ad-lab.<your-subdomain>.workers.dev/mcp/<your MCP_SECRET>`

Keep that URL private: it works like a password.

### 4. Set up each business (in chat with Claude)
```
Create a workspace "acme-salon" called Acme Salon, approve-first mode, $30/day cap.
Get the connect link for acme-salon.      ← open it, log in with that business's Facebook
List ad accounts for acme-salon.
Set acme-salon to ad account act_…, page …, Instagram …, 5 miles around ZIP 94117.
```
Repeat for every client, each with its own Facebook login.

---

## Everyday use
- "Run an A/B test for client-b: 3 hooks for the intro workshop, leads form 123…, $8/day each."
- "How's the spring offer test doing? Why is B winning?"
- "Anything waiting on me?" → approve or dismiss the recommendations
- "Show last 30 days performance for acme-salon."
- Dashboard: `https://ad-lab.<your-subdomain>.workers.dev` (any username + your dashboard password)

**Objectives:** `traffic` (clicks to a booking page), `leads_form` (Meta instant form), `website_conversions` (pixel event such as LEAD or SCHEDULE), `messages` (DMs).

**Good testing habits:** change one thing per test (the hook, the offer, the image or the audience). Give each variant at least about 3 days of budget. Once a winner is picked, start the next test from that winner.

## Safety built in
- Everything is created **paused**, and Claude is told to confirm spend before calling `launch_test`.
- A per-workspace **daily cap** per ad set; scaling the winner never goes past it.
- Facebook tokens are encrypted (AES-GCM) and requests are signed with appsecret_proof.
- Facebook logins last about 60 days. The dashboard shows how many days are left, and the optimizer logs a warning 7 days before one expires.

## White-label branding
Set these in `wrangler.toml` under `[vars]` and redeploy:

| Setting | What it changes | Default |
|---|---|---|
| `BRAND_NAME` | Dashboard title, Facebook login pages, the dashboard login prompt, the connector's name in Claude | Ad Lab |
| `BRAND_COLOR` | Accent color (hex) | `#c2410c` |
| `BRAND_LOGO_URL` | Logo in the dashboard header | none |

Name the connector in Claude with the same brand. For a different Meta app per brand, deploy a separate copy (change `name` in `wrangler.toml`) with its own `META_APP_ID` and secrets.

## Development
`npm test` runs the tests (stats, MCP protocol, the full flow against a fake Meta API). `npm run typecheck` checks types.
Change `GRAPH_VERSION` in `wrangler.toml` when Meta retires a version.
