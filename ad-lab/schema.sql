-- Ad Lab: multi-business Meta ads platform
-- Every business / client is a workspace with its own Facebook login.

CREATE TABLE IF NOT EXISTS workspaces (
  slug TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  ad_account_id TEXT,            -- "act_123..."
  page_id TEXT,
  instagram_user_id TEXT,
  business_id TEXT,              -- optional: enables Meta split-test studies (no audience overlap)
  mode TEXT NOT NULL DEFAULT 'suggest',          -- 'suggest' = you approve, 'auto' = optimizer acts
  max_daily_budget_cents INTEGER NOT NULL DEFAULT 5000, -- hard cap per ad set
  scale_on_win_pct INTEGER NOT NULL DEFAULT 0,   -- raise winner budget by this % when a test is decided
  default_geo TEXT,              -- JSON targeting geo
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS connections (
  workspace_slug TEXT PRIMARY KEY REFERENCES workspaces(slug) ON DELETE CASCADE,
  fb_user_id TEXT,
  fb_user_name TEXT,
  token_enc TEXT NOT NULL,
  expires_at TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS oauth_states (
  state TEXT PRIMARY KEY,
  workspace_slug TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS tests (
  id TEXT PRIMARY KEY,
  workspace_slug TEXT NOT NULL REFERENCES workspaces(slug) ON DELETE CASCADE,
  name TEXT NOT NULL,
  objective TEXT NOT NULL,
  metric TEXT NOT NULL,          -- cost_per_result | ctr | cpc
  result_action TEXT NOT NULL,   -- Meta action_type counted as a "result"
  status TEXT NOT NULL DEFAULT 'draft', -- draft | running | decided | stopped
  campaign_id TEXT,
  study_id TEXT,
  min_spend_cents INTEGER NOT NULL DEFAULT 3000,
  min_days INTEGER NOT NULL DEFAULT 3,
  winner_variant_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  started_at TEXT,
  decided_at TEXT
);

CREATE TABLE IF NOT EXISTS variants (
  id TEXT PRIMARY KEY,
  test_id TEXT NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  adset_id TEXT,
  ad_id TEXT,
  creative_id TEXT,
  daily_budget_cents INTEGER NOT NULL,
  config TEXT NOT NULL,          -- JSON of the copy/creative used
  status TEXT NOT NULL DEFAULT 'active' -- active | paused
);

CREATE TABLE IF NOT EXISTS snapshots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  variant_id TEXT NOT NULL REFERENCES variants(id) ON DELETE CASCADE,
  taken_at TEXT NOT NULL DEFAULT (datetime('now')),
  spend_cents INTEGER NOT NULL,
  impressions INTEGER NOT NULL,
  clicks INTEGER NOT NULL,
  results INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS proposals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_slug TEXT NOT NULL,
  test_id TEXT NOT NULL,
  kind TEXT NOT NULL,            -- pause | declare_winner
  variant_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', -- pending | applied | dismissed | failed
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  resolved_at TEXT
);

CREATE TABLE IF NOT EXISTS activity (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_slug TEXT,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_tests_ws ON tests(workspace_slug);
CREATE INDEX IF NOT EXISTS idx_variants_test ON variants(test_id);
CREATE INDEX IF NOT EXISTS idx_snap_variant ON snapshots(variant_id, taken_at);
CREATE INDEX IF NOT EXISTS idx_prop_status ON proposals(status);
