export const INITIAL_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 48),
  math_level TEXT NOT NULL DEFAULT 'Standard' CHECK (math_level IN ('Standard', 'Basic')),
  second_language TEXT NOT NULL DEFAULT 'french' CHECK (second_language IN ('french', 'hindi-a', 'hindi-b', 'sanskrit')),
  target_percentage NUMERIC(5,2) NOT NULL DEFAULT 95 CHECK (target_percentage BETWEEN 1 AND 100),
  subject_targets JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(subject_targets) = 'object'),
  daily_goal_hours NUMERIC(4,1) NOT NULL DEFAULT 4 CHECK (daily_goal_hours BETWEEN 0.5 AND 16),
  first_exam_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS subjects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT NOT NULL,
  theory_marks SMALLINT NOT NULL DEFAULT 80 CHECK (theory_marks BETWEEN 0 AND 100),
  internal_marks SMALLINT NOT NULL DEFAULT 20 CHECK (internal_marks BETWEEN 0 AND 100),
  is_compulsory BOOLEAN NOT NULL DEFAULT false,
  enabled BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS chapters (
  id TEXT PRIMARY KEY,
  subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  unit_name TEXT NOT NULL,
  unit_marks SMALLINT NOT NULL CHECK (unit_marks BETWEEN 0 AND 80),
  name TEXT NOT NULL,
  high_yield BOOLEAN NOT NULL DEFAULT false,
  deleted_note TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  UNIQUE (subject_id, name),
  UNIQUE (id, subject_id)
);

CREATE TABLE IF NOT EXISTS tasks (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 160),
  subject_id TEXT NOT NULL REFERENCES subjects(id),
  chapter_id TEXT REFERENCES chapters(id),
  task_type TEXT NOT NULL CHECK (task_type IN ('Homework','Sample Paper','PYQ Drill','Revision','Pre-Board / Unit Test','Portfolio / Internal','Map & Diagram Practice','Paper: Solve','Paper: Read','Paper: Solved','Paper: Read Done','Chapter Target','Study Target')),
  due_date DATE NOT NULL,
  duration_minutes SMALLINT NOT NULL CHECK (duration_minutes IN (15,30,45,60,120,180)),
  priority TEXT NOT NULL DEFAULT 'Medium' CHECK (priority IN ('High','Medium','Low')),
  time_block TEXT CHECK (time_block IN ('Morning','Afternoon','Evening')),
  subtasks JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(subtasks) = 'array'),
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (chapter_id, subject_id) REFERENCES chapters(id, subject_id)
);
CREATE INDEX IF NOT EXISTS tasks_user_due_idx ON tasks(user_id, due_date, completed_at);

CREATE TABLE IF NOT EXISTS chapter_progress (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  chapter_id TEXT NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
  completed BOOLEAN NOT NULL DEFAULT false,
  confidence TEXT NOT NULL DEFAULT 'Shaky' CHECK (confidence IN ('Weak','Shaky','Confident')),
  pinned BOOLEAN NOT NULL DEFAULT false,
  checklist JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(checklist) = 'object'),
  notes TEXT NOT NULL DEFAULT '',
  ease_factor NUMERIC(4,2) NOT NULL DEFAULT 2.50 CHECK (ease_factor >= 1.30),
  interval_days INTEGER NOT NULL DEFAULT 0 CHECK (interval_days >= 0),
  repetitions INTEGER NOT NULL DEFAULT 0 CHECK (repetitions >= 0),
  last_review_at TIMESTAMPTZ,
  next_review_at DATE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, chapter_id)
);
CREATE INDEX IF NOT EXISTS chapter_progress_due_idx ON chapter_progress(user_id, next_review_at);

CREATE TABLE IF NOT EXISTS questions (
  id UUID PRIMARY KEY,
  owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  external_id TEXT,
  subject_id TEXT NOT NULL REFERENCES subjects(id),
  chapter_id TEXT NOT NULL REFERENCES chapters(id),
  marks SMALLINT NOT NULL CHECK (marks IN (1,2,3,4,5,6)),
  format TEXT NOT NULL CHECK (format IN ('MCQ','Assertion-Reason','Case-Based','Subjective')),
  source_year TEXT,
  paper_source TEXT,
  maths_level TEXT CHECK (maths_level IN ('Standard','Basic','Both')),
  prompt TEXT NOT NULL,
  answer_text TEXT NOT NULL DEFAULT '',
  marking_scheme JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(marking_scheme) = 'array'),
  options JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(options) = 'array'),
  correct_index SMALLINT,
  media JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(media) = 'array'),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata) = 'object'),
  is_pyq BOOLEAN NOT NULL DEFAULT true,
  status TEXT NOT NULL DEFAULT 'Unsolved' CHECK (status IN ('Unsolved','Mistake','Mastered')),
  bookmarked BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (owner_id, external_id),
  UNIQUE (id, owner_id),
  CHECK ((subject_id <> 'math' AND maths_level IS NULL) OR (subject_id = 'math' AND maths_level IS NOT NULL)),
  CHECK (correct_index IS NULL OR correct_index >= 0),
  FOREIGN KEY (chapter_id, subject_id) REFERENCES chapters(id, subject_id)
);
CREATE INDEX IF NOT EXISTS questions_owner_subject_idx ON questions(owner_id, subject_id, chapter_id, status);
CREATE INDEX IF NOT EXISTS questions_search_idx ON questions USING GIN (to_tsvector('simple', prompt));

CREATE TABLE IF NOT EXISTS question_attempts (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question_id UUID NOT NULL,
  is_correct BOOLEAN NOT NULL,
  score NUMERIC(5,2) NOT NULL CHECK (score >= 0),
  time_seconds INTEGER CHECK (time_seconds IS NULL OR time_seconds >= 0),
  confidence_before TEXT CHECK (confidence_before IN ('Sure','Guessing')),
  error_cause TEXT CHECK (error_cause IN ('Conceptual Gap','Formula / Grammar Error','Silly / Reading Error','Time Pressure','Diagram / Unit Missing')),
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (question_id, user_id) REFERENCES questions(id, owner_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS question_attempts_user_date_idx ON question_attempts(user_id, attempted_at DESC);

CREATE TABLE IF NOT EXISTS mistakes (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question_id UUID REFERENCES questions(id) ON DELETE SET NULL,
  subject_id TEXT NOT NULL REFERENCES subjects(id),
  chapter_id TEXT NOT NULL REFERENCES chapters(id),
  description TEXT NOT NULL,
  error_cause TEXT NOT NULL CHECK (error_cause IN ('Conceptual Gap','Formula / Grammar Error','Silly / Reading Error','Time Pressure','Diagram / Unit Missing')),
  source_year TEXT,
  paper_source TEXT,
  status TEXT NOT NULL DEFAULT 'Unresolved' CHECK (status IN ('Unresolved','Retested & Cleared')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS mistakes_user_status_idx ON mistakes(user_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS focus_sessions (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  task_id UUID REFERENCES tasks(id) ON DELETE SET NULL,
  chapter_id TEXT REFERENCES chapters(id) ON DELETE SET NULL,
  subject_id TEXT REFERENCES subjects(id) ON DELETE SET NULL,
  minutes SMALLINT NOT NULL CHECK (minutes BETWEEN 1 AND 240),
  energy TEXT CHECK (energy IN ('Locked In','Distracted','Fatigued')),
  started_at TIMESTAMPTZ NOT NULL,
  completed_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS focus_sessions_user_date_idx ON focus_sessions(user_id, completed_at DESC);

CREATE TABLE IF NOT EXISTS exam_dates (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject_id TEXT NOT NULL REFERENCES subjects(id),
  exam_date DATE NOT NULL,
  paper_label TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY(user_id, subject_id)
);

CREATE TABLE IF NOT EXISTS internal_assessments (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject_id TEXT NOT NULL REFERENCES subjects(id),
  component TEXT NOT NULL CHECK (component IN ('Periodic Tests','Multiple Assessment','Portfolio','Subject Enrichment','Interdisciplinary Project')),
  maximum_marks NUMERIC(5,2) NOT NULL DEFAULT 5 CHECK (maximum_marks BETWEEN 0 AND 20),
  achieved_marks NUMERIC(5,2) CHECK (achieved_marks BETWEEN 0 AND maximum_marks),
  due_date DATE,
  completed_at TIMESTAMPTZ,
  notes TEXT NOT NULL DEFAULT '',
  UNIQUE(user_id, subject_id, component)
);

CREATE TABLE IF NOT EXISTS paper_progress (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  paper_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Not Started' CHECK (status IN ('Not Started', 'Read', 'Solved', 'Done')),
  notes TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, paper_id)
);

CREATE TABLE IF NOT EXISTS schema_migrations (
  filename TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
`;
