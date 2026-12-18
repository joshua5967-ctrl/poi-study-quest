-- Additive, idempotent migration covering tables introduced after Upgrade 4
-- Safe to run on both existing and fresh D1 databases.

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
