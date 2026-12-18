-- Initial D1 migration. Times are UTC epoch seconds unless marked otherwise.
-- The Worker owns all writes. Keep foreign key enforcement enabled.
CREATE TABLE students (
  student_id TEXT PRIMARY KEY NOT NULL,
  login_name TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  year_level TEXT NOT NULL CHECK (year_level IN ('Standard 4','Tingkatan 1')),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  revision INTEGER NOT NULL DEFAULT 0 CHECK (revision >= 0)
) STRICT;

CREATE TABLE auth_sessions (
  token_hash TEXT PRIMARY KEY NOT NULL,
  student_id TEXT NOT NULL REFERENCES students(student_id),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL CHECK (expires_at > created_at),
  revoked_at INTEGER
) STRICT;
CREATE INDEX sessions_by_student ON auth_sessions(student_id, expires_at);

CREATE TABLE lesson_versions (
  lesson_id TEXT NOT NULL,
  version INTEGER NOT NULL CHECK (version > 0),
  skill_id TEXT NOT NULL,
  public_json TEXT NOT NULL CHECK (json_valid(public_json)),
  private_json TEXT NOT NULL CHECK (json_valid(private_json)),
  published_at INTEGER NOT NULL,
  retired_at INTEGER,
  PRIMARY KEY (lesson_id, version),
  UNIQUE (lesson_id, version, skill_id)
) STRICT;

CREATE TABLE skill_mastery (
  student_id TEXT NOT NULL REFERENCES students(student_id),
  skill_id TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'new' CHECK (state IN
    ('new','learning','guided','provisional','retained','mastered','needs_review')),
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (student_id, skill_id)
) STRICT;

CREATE TABLE review_schedule (
  student_id TEXT NOT NULL,
  skill_id TEXT NOT NULL,
  anchor_at INTEGER NOT NULL,
  day_offset INTEGER NOT NULL CHECK (day_offset IN (3,7,14)),
  due_at INTEGER NOT NULL CHECK (due_at = anchor_at + day_offset * 86400),
  completed_at INTEGER CHECK (completed_at >= due_at),
  PRIMARY KEY (student_id, skill_id, day_offset),
  FOREIGN KEY (student_id, skill_id) REFERENCES skill_mastery(student_id, skill_id)
) STRICT;
CREATE INDEX reviews_due ON review_schedule(student_id, due_at) WHERE completed_at IS NULL;

CREATE TABLE question_instances (
  instance_id TEXT PRIMARY KEY NOT NULL,
  student_id TEXT NOT NULL REFERENCES students(student_id),
  lesson_id TEXT NOT NULL,
  version INTEGER NOT NULL,
  skill_id TEXT NOT NULL,
  question_id TEXT NOT NULL,
  variant_id TEXT,
  cycle INTEGER NOT NULL DEFAULT 0 CHECK (cycle BETWEEN 0 AND 2),
  previous_instance_id TEXT UNIQUE,
  review_day INTEGER CHECK (review_day IN (3,7,14)),
  issued_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL CHECK (expires_at > issued_at),
  closed_at INTEGER,
  UNIQUE (instance_id, student_id),
  FOREIGN KEY (lesson_id, version, skill_id)
    REFERENCES lesson_versions(lesson_id, version, skill_id),
  FOREIGN KEY (previous_instance_id, student_id)
    REFERENCES question_instances(instance_id, student_id),
  CHECK ((cycle = 0 AND variant_id IS NULL AND previous_instance_id IS NULL)
      OR (cycle > 0 AND variant_id IS NOT NULL AND previous_instance_id IS NOT NULL))
) STRICT;
CREATE UNIQUE INDEX one_open_instance ON question_instances(student_id) WHERE closed_at IS NULL;

CREATE TABLE attempts (
  attempt_id TEXT PRIMARY KEY NOT NULL,
  student_id TEXT NOT NULL,
  instance_id TEXT NOT NULL UNIQUE,
  request_hash TEXT NOT NULL,
  correct INTEGER NOT NULL CHECK (correct IN (0,1)),
  acknowledged_json TEXT NOT NULL CHECK (json_valid(acknowledged_json)),
  submitted_at INTEGER NOT NULL,
  UNIQUE (attempt_id, student_id),
  FOREIGN KEY (instance_id, student_id) REFERENCES question_instances(instance_id, student_id)
) STRICT;
CREATE INDEX attempts_by_student ON attempts(student_id, submitted_at);

CREATE TABLE xp_ledger (
  attempt_id TEXT PRIMARY KEY NOT NULL,
  student_id TEXT NOT NULL,
  delta INTEGER NOT NULL CHECK (delta BETWEEN 0 AND 100),
  awarded_at INTEGER NOT NULL,
  FOREIGN KEY (attempt_id, student_id) REFERENCES attempts(attempt_id, student_id)
) STRICT;
CREATE INDEX xp_by_student ON xp_ledger(student_id);

-- Observations only. No scoring, blocking or disciplinary triggers.
CREATE TABLE integrity_signals (
  signal_id TEXT PRIMARY KEY NOT NULL,
  student_id TEXT NOT NULL REFERENCES students(student_id),
  instance_id TEXT,
  signal_code TEXT NOT NULL,
  observed_at INTEGER NOT NULL,
  FOREIGN KEY (instance_id, student_id) REFERENCES question_instances(instance_id, student_id)
) STRICT;

-- One immutable snapshot per destination per attempt. Row 1 holds headings.
CREATE TABLE sheets_sync_outbox (
  row_id INTEGER PRIMARY KEY AUTOINCREMENT,
  attempt_id TEXT NOT NULL REFERENCES attempts(attempt_id),
  destination TEXT NOT NULL CHECK (destination IN ('Parent Tracker 2027','Attempt Archive 2027')),
  payload_json TEXT NOT NULL CHECK (json_valid(payload_json)),
  retry_count INTEGER NOT NULL DEFAULT 0 CHECK (retry_count >= 0),
  available_at INTEGER NOT NULL,
  lease_id TEXT,
  lease_until INTEGER,
  sent_at INTEGER,
  last_error_code TEXT,
  CHECK ((lease_id IS NULL) = (lease_until IS NULL)),
  UNIQUE (attempt_id, destination)
) STRICT;
CREATE INDEX outbox_ready ON sheets_sync_outbox(available_at, row_id) WHERE sent_at IS NULL;

CREATE TABLE IF NOT EXISTS login_limits (
  bucket TEXT PRIMARY KEY,
  until_at INTEGER NOT NULL,
  hits INTEGER NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS expired_limits ON login_limits(until_at);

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

CREATE TABLE IF NOT EXISTS student_live_state (
  student_id TEXT PRIMARY KEY NOT NULL REFERENCES students(student_id),
  instance_id TEXT NOT NULL DEFAULT '',
  lesson_id TEXT NOT NULL DEFAULT '',
  subject TEXT NOT NULL DEFAULT '',
  question_id TEXT NOT NULL DEFAULT '',
  question_text TEXT NOT NULL DEFAULT '',
  options_json TEXT NOT NULL DEFAULT '[]',
  stage TEXT NOT NULL DEFAULT 'idle',
  mode TEXT NOT NULL DEFAULT '',
  draft_answer TEXT NOT NULL DEFAULT '',
  updated_at INTEGER NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS tech_support_logs (
  log_id TEXT PRIMARY KEY NOT NULL,
  student_id TEXT NOT NULL REFERENCES students(student_id),
  instance_id TEXT NOT NULL DEFAULT '',
  lesson_id TEXT NOT NULL DEFAULT '',
  subject TEXT NOT NULL DEFAULT '',
  question_id TEXT NOT NULL DEFAULT '',
  question_text TEXT NOT NULL DEFAULT '',
  issue_category TEXT NOT NULL,
  student_note TEXT NOT NULL DEFAULT '',
  diagnostics_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(diagnostics_json)),
  triage_type TEXT NOT NULL CHECK (triage_type IN ('resolved_immediately','valid_blocker_skip','needs_parent_review')),
  kid_message TEXT NOT NULL DEFAULT '',
  parent_diagnosis TEXT NOT NULL DEFAULT '',
  safe_skip_used INTEGER NOT NULL DEFAULT 0 CHECK (safe_skip_used IN (0,1)),
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','RESOLVED','DISMISSED')),
  parent_note TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  resolved_at INTEGER
) STRICT;
CREATE INDEX IF NOT EXISTS tech_logs_by_student ON tech_support_logs(student_id, created_at);
CREATE INDEX IF NOT EXISTS tech_logs_by_status ON tech_support_logs(status, created_at);

CREATE TABLE IF NOT EXISTS quiz_locks (
  instance_id TEXT PRIMARY KEY NOT NULL,
  student_id TEXT NOT NULL REFERENCES students(student_id),
  locked_at INTEGER NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS reading_teachbacks (
  teachback_id TEXT PRIMARY KEY NOT NULL,
  student_id TEXT NOT NULL REFERENCES students(student_id),
  lesson_id TEXT NOT NULL,
  instance_id TEXT NOT NULL,
  subject TEXT NOT NULL DEFAULT '',
  lesson_title TEXT NOT NULL DEFAULT '',
  summary_text TEXT NOT NULL,
  verdict TEXT NOT NULL CHECK (verdict IN ('coach','pass')),
  feedback TEXT NOT NULL DEFAULT '',
  xp_awarded INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS teachbacks_by_student ON reading_teachbacks(student_id, created_at);
