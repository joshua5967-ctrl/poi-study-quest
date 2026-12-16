CREATE TABLE IF NOT EXISTS xp_adjustments (
  adjustment_id TEXT PRIMARY KEY NOT NULL,
  student_id TEXT NOT NULL REFERENCES students(student_id),
  delta INTEGER NOT NULL CHECK (delta BETWEEN -2500 AND 500),
  reason TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('wrong_penalty','fraud_penalty','parent_penalty','parent_bonus')),
  created_at INTEGER NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS xp_adj_by_student ON xp_adjustments(student_id, created_at);

CREATE TABLE IF NOT EXISTS student_game_state (
  student_id TEXT PRIMARY KEY NOT NULL REFERENCES students(student_id),
  streak INTEGER NOT NULL DEFAULT 0 CHECK (streak >= 0),
  best_streak INTEGER NOT NULL DEFAULT 0 CHECK (best_streak >= 0),
  fraud_warn_week TEXT NOT NULL DEFAULT '',
  fraud_warnings_used INTEGER NOT NULL DEFAULT 0 CHECK (fraud_warnings_used >= 0),
  updated_at INTEGER NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS reward_milestones (
  student_id TEXT NOT NULL REFERENCES students(student_id),
  tier INTEGER NOT NULL CHECK (tier BETWEEN 1 AND 7),
  tier_name TEXT NOT NULL,
  target_xp INTEGER NOT NULL CHECK (target_xp > 0),
  reward_text TEXT NOT NULL DEFAULT '',
  claimed_at INTEGER,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (student_id, tier)
) STRICT;

CREATE TABLE IF NOT EXISTS instance_modes (
  instance_id TEXT PRIMARY KEY NOT NULL,
  student_id TEXT NOT NULL REFERENCES students(student_id),
  mode TEXT NOT NULL CHECK (mode IN ('fitb','mtpc')),
  typo_used INTEGER NOT NULL DEFAULT 0 CHECK (typo_used IN (0,1)),
  locked_at INTEGER NOT NULL
) STRICT;
