-- C++ 闯关式概念练习站 —— 全量建表脚本
-- 全部语句幂等，可以在每次启动时无条件执行。

CREATE TABLE IF NOT EXISTS app_meta (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS users (
  id            BIGSERIAL PRIMARY KEY,
  username      VARCHAR(32) NOT NULL,
  username_lc   VARCHAR(32) NOT NULL,
  password_hash TEXT NOT NULL,
  display_name  VARCHAR(32) NOT NULL,
  cohort        VARCHAR(32),
  role          VARCHAR(16) NOT NULL DEFAULT 'student'
                CHECK (role IN ('student', 'teacher')),
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  is_archived   BOOLEAN NOT NULL DEFAULT FALSE,
  -- 老师批量建号时统一发初始密码，学生首次登录必须改掉，
  -- 否则全班用同一个密码，谁都能登别人的号
  must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_login_at TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_users_username_lc ON users (username_lc);

-- 积分：初始 1000；每通过一个测试点 +20；自定义解锁 15–25
ALTER TABLE users ADD COLUMN IF NOT EXISTS points INTEGER NOT NULL DEFAULT 1000;
-- 上面那句对「列已存在」的旧库是空操作，默认值仍是 50；
-- 这一句才真正把线上/新库的默认值统一改成 1000（幂等，可随每次启动执行）。
ALTER TABLE users ALTER COLUMN points SET DEFAULT 1000;
CREATE TABLE IF NOT EXISTS point_events (
  id         BIGSERIAL PRIMARY KEY,
  user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind       VARCHAR(16) NOT NULL,
  ref        TEXT NOT NULL,
  points     INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, kind, ref)
);
CREATE INDEX IF NOT EXISTS ix_point_events_user ON point_events (user_id);
-- 特殊奖励（签名/合照/零食）是线下兑现的：兑换记一笔，老师兑现后再打个时间戳
ALTER TABLE point_events ADD COLUMN IF NOT EXISTS redeemed_at TIMESTAMPTZ;
ALTER TABLE point_events ADD COLUMN IF NOT EXISTS redeemed_by BIGINT REFERENCES users(id) ON DELETE SET NULL;
-- 限时全解锁：到期时间晚于 now() 时，该学生自定义全部可用（老师可临时奖励）
ALTER TABLE users ADD COLUMN IF NOT EXISTS custom_unlock_until TIMESTAMPTZ;
-- 个人限时折扣：全场积分商品按 rate 打折，到 until 自动失效
ALTER TABLE users ADD COLUMN IF NOT EXISTS discount_rate REAL DEFAULT 1;
ALTER TABLE users ADD COLUMN IF NOT EXISTS discount_until TIMESTAMPTZ;
-- 昵称登录用（非唯一：重名时登录接口会要求改用学号）
CREATE INDEX IF NOT EXISTS ix_users_display_name_lc ON users (lower(display_name));
CREATE INDEX IF NOT EXISTS ix_users_cohort ON users (cohort) WHERE is_archived = FALSE;

-- 给已经建好的库补字段（CREATE TABLE IF NOT EXISTS 只在表不存在时生效，不会加列）
ALTER TABLE users ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT FALSE;

-- 多老师数据隔离：每个学生归属一位老师；老师账号本身 teacher_id 为 NULL。
-- 班级也归属老师，注册时按「班级 → 老师」把新学生挂到对应老师名下。
ALTER TABLE users ADD COLUMN IF NOT EXISTS teacher_id BIGINT REFERENCES users(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS ix_users_teacher ON users (teacher_id) WHERE role = 'student';

CREATE TABLE IF NOT EXISTS sessions (
  id           CHAR(43) PRIMARY KEY,
  user_id      BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  csrf_token   CHAR(43) NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at   TIMESTAMPTZ NOT NULL,
  ip           TEXT,
  user_agent   TEXT
);
CREATE INDEX IF NOT EXISTS ix_sessions_expires ON sessions (expires_at);
CREATE INDEX IF NOT EXISTS ix_sessions_user ON sessions (user_id);

-- 班级：老师在这里建，学生注册的下拉只读这张表
CREATE TABLE IF NOT EXISTS classes (
  id         SERIAL PRIMARY KEY,
  name       VARCHAR(32) NOT NULL UNIQUE,
  teacher_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- 老库补列：班级归属老师（一个新列，不改已有数据）
ALTER TABLE classes ADD COLUMN IF NOT EXISTS teacher_id BIGINT REFERENCES users(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS ix_classes_teacher ON classes (teacher_id);

CREATE TABLE IF NOT EXISTS levels (
  id                    SERIAL PRIMARY KEY,
  slug                  VARCHAR(48) NOT NULL UNIQUE,
  order_index           INT NOT NULL UNIQUE,
  title                 VARCHAR(120) NOT NULL,
  section               VARCHAR(32) NOT NULL,
  topic                 VARCHAR(32) NOT NULL,
  difficulty            SMALLINT NOT NULL DEFAULT 1 CHECK (difficulty BETWEEN 1 AND 5),
  statement_md          TEXT NOT NULL,
  input_format_md       TEXT,
  output_format_md      TEXT,
  starter_code          TEXT NOT NULL DEFAULT '',
  display_time_limit_ms INT NOT NULL DEFAULT 1000,
  exec_time_limit_ms    INT NOT NULL DEFAULT 2000,
  memory_limit_mb       INT NOT NULL DEFAULT 128,
  unlock_after_level_id INT REFERENCES levels(id) ON DELETE SET NULL,
  is_published          BOOLEAN NOT NULL DEFAULT FALSE,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_levels_order ON levels (order_index);
-- 一关两题：part_no=1 是主图节点，part_no=2 是关内第二题（不进地图、不参与「关」计数）
-- 参考答案：只对老师下发，老师一进关就能看到完整解法，方便讲解与验题。
-- 学生接口永远返回 NULL，避免把答案送到浏览器里。
ALTER TABLE levels ADD COLUMN IF NOT EXISTS reference_code TEXT;

ALTER TABLE levels ADD COLUMN IF NOT EXISTS part_no SMALLINT NOT NULL DEFAULT 1;
ALTER TABLE levels ADD COLUMN IF NOT EXISTS parent_level_id INT REFERENCES levels(id) ON DELETE CASCADE;
-- 知识配套题：挂在知识文章下、可判题，但不进 52 关地图、不计入过关进度
ALTER TABLE levels ADD COLUMN IF NOT EXISTS is_drill BOOLEAN NOT NULL DEFAULT FALSE;
CREATE INDEX IF NOT EXISTS ix_levels_part ON levels (part_no);

CREATE TABLE IF NOT EXISTS test_cases (
  id              BIGSERIAL PRIMARY KEY,
  level_id        INT NOT NULL REFERENCES levels(id) ON DELETE CASCADE,
  seq             SMALLINT NOT NULL,
  name            VARCHAR(48) NOT NULL DEFAULT '测试点',
  stdin           TEXT NOT NULL,
  expected_stdout TEXT NOT NULL,
  visibility      VARCHAR(8) NOT NULL DEFAULT 'public'
                  CHECK (visibility IN ('sample', 'public', 'hidden', 'example')),
  compare_mode    VARCHAR(16) NOT NULL DEFAULT 'trimmed'
                  CHECK (compare_mode IN ('exact', 'trimmed', 'float')),
  is_enabled      BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (level_id, seq)
);
-- 展示用样例（example）不参与判题，只为把题面样例补到 10 组
ALTER TABLE test_cases DROP CONSTRAINT IF EXISTS test_cases_visibility_check;
ALTER TABLE test_cases ADD CONSTRAINT test_cases_visibility_check
  CHECK (visibility IN ('sample', 'public', 'hidden', 'example'));

CREATE TABLE IF NOT EXISTS level_hints (
  level_id    INT NOT NULL REFERENCES levels(id) ON DELETE CASCADE,
  hint_level  SMALLINT NOT NULL CHECK (hint_level BETWEEN 1 AND 3),
  content_md  TEXT NOT NULL,
  PRIMARY KEY (level_id, hint_level)
);

CREATE TABLE IF NOT EXISTS hint_usage (
  user_id        BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  level_id       INT NOT NULL REFERENCES levels(id) ON DELETE CASCADE,
  max_hint_level SMALLINT NOT NULL DEFAULT 0,
  opened_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, level_id)
);

CREATE TABLE IF NOT EXISTS level_resources (
  level_id INT NOT NULL REFERENCES levels(id) ON DELETE CASCADE,
  seq      SMALLINT NOT NULL,
  kind     VARCHAR(16) NOT NULL DEFAULT 'luogu'
           CHECK (kind IN ('luogu', 'oiwiki', 'video', 'article')),
  title    VARCHAR(120) NOT NULL,
  url      TEXT NOT NULL,
  note     TEXT,
  PRIMARY KEY (level_id, seq)
);

CREATE TABLE IF NOT EXISTS submissions (
  id             BIGSERIAL PRIMARY KEY,
  user_id        BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  level_id       INT NOT NULL REFERENCES levels(id) ON DELETE CASCADE,
  client_token   VARCHAR(36),
  source_code    TEXT NOT NULL,
  code_bytes     INT NOT NULL,
  status         VARCHAR(12) NOT NULL DEFAULT 'queued'
                 CHECK (status IN ('queued', 'running', 'judged', 'failed')),
  verdict        VARCHAR(8)
                 CHECK (verdict IN ('AC', 'WA', 'TLE', 'MLE', 'RE', 'CE', 'OLE', 'IE')),
  passed_tests   SMALLINT NOT NULL DEFAULT 0,
  total_tests    SMALLINT NOT NULL DEFAULT 0,
  compile_output TEXT,
  error_message  TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  started_at     TIMESTAMPTZ,
  finished_at    TIMESTAMPTZ,
  heartbeat_at   TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_sub_client_token
  ON submissions (user_id, client_token) WHERE client_token IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_sub_active
  ON submissions (status) WHERE status IN ('queued', 'running');
CREATE INDEX IF NOT EXISTS ix_sub_user_level
  ON submissions (user_id, level_id, created_at DESC);
CREATE INDEX IF NOT EXISTS ix_sub_level_created
  ON submissions (level_id, created_at DESC);

CREATE TABLE IF NOT EXISTS submission_results (
  submission_id  BIGINT NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
  seq            SMALLINT NOT NULL,
  test_case_id   BIGINT REFERENCES test_cases(id) ON DELETE SET NULL,
  visibility     VARCHAR(8) NOT NULL,
  verdict        VARCHAR(8) NOT NULL,
  time_ms        INT,
  stdout_excerpt TEXT,
  stderr_excerpt TEXT,
  PRIMARY KEY (submission_id, seq)
);

CREATE TABLE IF NOT EXISTS user_progress (
  user_id             BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  level_id            INT NOT NULL REFERENCES levels(id) ON DELETE CASCADE,
  status              VARCHAR(12) NOT NULL DEFAULT 'attempted'
                      CHECK (status IN ('attempted', 'passed')),
  attempts            INT NOT NULL DEFAULT 0,
  best_verdict        VARCHAR(8),
  best_submission_id  BIGINT REFERENCES submissions(id) ON DELETE SET NULL,
  teacher_unlocked    BOOLEAN NOT NULL DEFAULT FALSE,
  first_passed_at     TIMESTAMPTZ,
  last_attempt_at     TIMESTAMPTZ,
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, level_id)
);

-- ─── 趣味知识库 ─────────────────────────────────────────────────────────
-- 学习路径是「先读知识故事，再去做题」，所以知识点是一条独立于关卡的主线。
-- 两者用 knowledge_point_levels 做多对多：一个知识点可能对应多关，一关也可能用到多个知识点。

CREATE TABLE IF NOT EXISTS knowledge_modules (
  id          SERIAL PRIMARY KEY,
  slug        VARCHAR(48) NOT NULL UNIQUE,
  order_index INT NOT NULL UNIQUE,
  title       VARCHAR(120) NOT NULL,
  summary     TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS knowledge_points (
  id                SERIAL PRIMARY KEY,
  slug              VARCHAR(64) NOT NULL UNIQUE,
  module_id         INT NOT NULL REFERENCES knowledge_modules(id) ON DELETE CASCADE,
  order_index       INT NOT NULL,
  title             VARCHAR(160) NOT NULL,
  -- concept = 概念主篇；angle = 同一概念的另一种讲法；solving = 某一关的解题剧本
  kind              VARCHAR(16) NOT NULL DEFAULT 'concept',
  hook              TEXT,
  story_md          TEXT NOT NULL,
  concept_md        TEXT NOT NULL,
  code_sample       TEXT,
  pitfalls          TEXT[],
  estimated_minutes SMALLINT NOT NULL DEFAULT 4,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (module_id, order_index)
);
CREATE INDEX IF NOT EXISTS ix_kp_module ON knowledge_points (module_id, order_index);

-- 给已经建好的库补字段
ALTER TABLE knowledge_points ADD COLUMN IF NOT EXISTS kind VARCHAR(16) NOT NULL DEFAULT 'concept';
CREATE INDEX IF NOT EXISTS ix_kp_kind ON knowledge_points (kind);

CREATE TABLE IF NOT EXISTS knowledge_point_levels (
  knowledge_id INT NOT NULL REFERENCES knowledge_points(id) ON DELETE CASCADE,
  level_id     INT NOT NULL REFERENCES levels(id) ON DELETE CASCADE,
  PRIMARY KEY (knowledge_id, level_id)
);

CREATE TABLE IF NOT EXISTS knowledge_reads (
  user_id      BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  knowledge_id INT NOT NULL REFERENCES knowledge_points(id) ON DELETE CASCADE,
  read_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, knowledge_id)
);

-- ------------------------------------------------------------
-- 需求箱：任何注册账号都能提，老师在后台实时看到
-- 以前需求散在群里和课间口头说，过两天就忘。收进一个箱子，
-- 谁提的、什么时候提的、处理没处理都留痕。
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS feedback (
  id          BIGSERIAL PRIMARY KEY,
  user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content     TEXT NOT NULL,
  category    VARCHAR(24) NOT NULL DEFAULT 'other'
              CHECK (category IN ('level', 'feature', 'bug', 'other')),
  status      VARCHAR(16) NOT NULL DEFAULT 'open'
              CHECK (status IN ('open', 'done')),
  admin_reply TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_feedback_created ON feedback (created_at DESC);
CREATE INDEX IF NOT EXISTS ix_feedback_user ON feedback (user_id);
CREATE INDEX IF NOT EXISTS ix_feedback_open ON feedback (status) WHERE status = 'open';

-- ------------------------------------------------------------
-- 学习报告的 AI 评语缓存
-- stats_hash 是评语所依据的统计快照指纹：数据没变就复用，
-- 学生又交了几次代码（hash 变了）才重新生成，省 token 也省时间。
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS report_comments (
  user_id    BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  content    TEXT NOT NULL,
  stats_hash VARCHAR(40) NOT NULL,
  source     VARCHAR(8) NOT NULL DEFAULT 'ai' CHECK (source IN ('ai', 'local')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------
-- 知识库：每篇四道例题 + 考场笔记
-- examples: [{ "q": "题干", "a": "讲解 + 代码" }]
-- notes:    ["可直接照做的规则", ...]（≥15 条）
-- 两者都跟着 content/knowledge/modules/*.json 一起 seed，
-- 内容改了只要重启就同步，不用手写迁移。
-- ------------------------------------------------------------
ALTER TABLE knowledge_points ADD COLUMN IF NOT EXISTS examples JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE knowledge_points ADD COLUMN IF NOT EXISTS notes    JSONB NOT NULL DEFAULT '[]'::jsonb;

-- ------------------------------------------------------------
-- 兑换券：每通过一关发一张，可在商城里直接换任意特效
-- level_id 上做部分唯一索引：同一关只发一张，重复提交不会刷券。
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS user_vouchers (
  id         BIGSERIAL PRIMARY KEY,
  user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  level_id   INT REFERENCES levels(id) ON DELETE SET NULL,
  note       TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  used_at    TIMESTAMPTZ,
  used_ref   VARCHAR(80)
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_voucher_level
  ON user_vouchers (user_id, level_id) WHERE level_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_voucher_open
  ON user_vouchers (user_id) WHERE used_at IS NULL;

-- 单次提交实际拿到了多少分 / 有没有发券：结果页据此弹横幅
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS points_gained   INT NOT NULL DEFAULT 0;
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS voucher_granted BOOLEAN NOT NULL DEFAULT FALSE;

-- 「本次更新」横幅已经弹过几次（最多弹 3 次）
ALTER TABLE users ADD COLUMN IF NOT EXISTS notice_seen SMALLINT NOT NULL DEFAULT 0;

-- 考级题库（GESP）与主线关卡共用 levels 表：
--   track='main' 是闯关地图；track='gesp' 是考级刷题，用 grade 1~8 + exam_session 归组。
ALTER TABLE levels ADD COLUMN IF NOT EXISTS track VARCHAR(16) NOT NULL DEFAULT 'main';
ALTER TABLE levels ADD COLUMN IF NOT EXISTS grade SMALLINT;
ALTER TABLE levels ADD COLUMN IF NOT EXISTS exam_session VARCHAR(16);
-- 解析：只给老师，学生接口不会下发
ALTER TABLE levels ADD COLUMN IF NOT EXISTS solution_md TEXT;
ALTER TABLE levels ADD COLUMN IF NOT EXISTS source_name TEXT;
CREATE INDEX IF NOT EXISTS ix_levels_track ON levels (track, grade, order_index);

-- 考级题：官方试卷/解析页地址（老师端「看官方解析」用）
ALTER TABLE levels ADD COLUMN IF NOT EXISTS source_url TEXT;

-- ------------------------------------------------------------
-- 班级作业、作业提交与批改、教师->学生留言箱
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS assignments (
  id          BIGSERIAL PRIMARY KEY,
  teacher_id  BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  cohort      VARCHAR(32),
  title       VARCHAR(160) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  level_slugs JSONB NOT NULL DEFAULT '[]'::jsonb,
  due_at      TIMESTAMPTZ,
  status      VARCHAR(16) NOT NULL DEFAULT 'open'
              CHECK (status IN ('open', 'closed')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_assignments_teacher ON assignments (teacher_id, created_at DESC);
CREATE INDEX IF NOT EXISTS ix_assignments_cohort ON assignments (cohort) WHERE status = 'open';

CREATE TABLE IF NOT EXISTS assignment_submissions (
  id              BIGSERIAL PRIMARY KEY,
  assignment_id   BIGINT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  student_id      BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content         TEXT NOT NULL DEFAULT '',
  code            TEXT NOT NULL DEFAULT '',
  status          VARCHAR(16) NOT NULL DEFAULT 'submitted'
                  CHECK (status IN ('submitted', 'graded', 'revision')),
  grade           VARCHAR(16),
  score           SMALLINT,
  teacher_comment TEXT,
  bonus_points    INTEGER NOT NULL DEFAULT 0,
  graded_by       BIGINT REFERENCES users(id) ON DELETE SET NULL,
  submitted_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  graded_at       TIMESTAMPTZ,
  UNIQUE (assignment_id, student_id)
);
CREATE INDEX IF NOT EXISTS ix_asub_assignment ON assignment_submissions (assignment_id, status);
CREATE INDEX IF NOT EXISTS ix_asub_student ON assignment_submissions (student_id, submitted_at DESC);

CREATE TABLE IF NOT EXISTS teacher_messages (
  id            BIGSERIAL PRIMARY KEY,
  teacher_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  student_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title         VARCHAR(120) NOT NULL DEFAULT '老师留言',
  content       TEXT NOT NULL,
  kind          VARCHAR(20) NOT NULL DEFAULT 'message'
                CHECK (kind IN ('message', 'homework', 'grade', 'praise')),
  ref_id        BIGINT,
  is_read       BOOLEAN NOT NULL DEFAULT FALSE,
  student_reply TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  read_at       TIMESTAMPTZ,
  replied_at    TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS ix_tmsg_student ON teacher_messages (student_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS ix_tmsg_teacher ON teacher_messages (teacher_id, created_at DESC);

-- ------------------------------------------------------------
-- 账号 7 天回收站（软删除撤回期） + 作业选择题 / 阅读计时任务
-- ------------------------------------------------------------
ALTER TABLE users ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS deleted_by BIGINT REFERENCES users(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS ix_users_deleted ON users (teacher_id, deleted_at) WHERE deleted_at IS NOT NULL;

ALTER TABLE assignments ADD COLUMN IF NOT EXISTS quiz_ids JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS reading_tasks JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE assignment_submissions ADD COLUMN IF NOT EXISTS quiz_answers JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE assignment_submissions ADD COLUMN IF NOT EXISTS quiz_score SMALLINT;
ALTER TABLE assignment_submissions ADD COLUMN IF NOT EXISTS quiz_total SMALLINT;

CREATE TABLE IF NOT EXISTS assignment_reading_logs (
  id             BIGSERIAL PRIMARY KEY,
  assignment_id  BIGINT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  student_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_key     VARCHAR(96) NOT NULL,
  seconds_spent  INTEGER NOT NULL DEFAULT 0,
  target_seconds INTEGER NOT NULL DEFAULT 300,
  completed_at   TIMESTAMPTZ,
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (assignment_id, student_id, target_key)
);
CREATE INDEX IF NOT EXISTS ix_aread_assignment ON assignment_reading_logs (assignment_id, student_id);

-- 老师留言可关联具体关卡：学生点击直达该关，关卡顶部展示老师点拨卡片
ALTER TABLE teacher_messages ADD COLUMN IF NOT EXISTS level_slug VARCHAR(48);

-- 课堂专注控制：在线心跳 + 教师下发的专注锁（按教师隔离）
-- 只有登录且 60 秒内有心跳的学生算在线；锁只作用于在线学生，
-- 长时间无心跳（设备重启）后按宽限期自动释放，教师也可主动解除。
CREATE TABLE IF NOT EXISTS classroom_presence (
  student_id     BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  teacher_id     BIGINT NOT NULL,
  session_id     VARCHAR(64) NOT NULL DEFAULT '',
  boot_id        VARCHAR(64) NOT NULL DEFAULT '',
  last_seen_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  focus_locked   BOOLEAN NOT NULL DEFAULT FALSE,
  lock_version   VARCHAR(32) NOT NULL DEFAULT '',
  lock_reason    VARCHAR(120) NOT NULL DEFAULT '',
  locked_at      TIMESTAMPTZ,
  locked_by      BIGINT,
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_presence_teacher ON classroom_presence (teacher_id, last_seen_at DESC);

-- 极域风格课堂管控中心扩展列（幂等迁移）
ALTER TABLE classroom_presence ADD COLUMN IF NOT EXISTS controls_json JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE classroom_presence ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;
ALTER TABLE classroom_presence ADD COLUMN IF NOT EXISTS nav_seq BIGINT NOT NULL DEFAULT 0;
ALTER TABLE classroom_presence ADD COLUMN IF NOT EXISTS nav_target VARCHAR(160) NOT NULL DEFAULT '';
ALTER TABLE classroom_presence ADD COLUMN IF NOT EXISTS nav_label VARCHAR(120) NOT NULL DEFAULT '';
ALTER TABLE classroom_presence ADD COLUMN IF NOT EXISTS current_hash VARCHAR(160) NOT NULL DEFAULT '';
ALTER TABLE classroom_presence ADD COLUMN IF NOT EXISTS current_label VARCHAR(120) NOT NULL DEFAULT '';
ALTER TABLE classroom_presence ADD COLUMN IF NOT EXISTS is_fullscreen BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE classroom_presence ADD COLUMN IF NOT EXISTS tab_hidden BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE classroom_presence ADD COLUMN IF NOT EXISTS violation_count INT NOT NULL DEFAULT 0;
ALTER TABLE classroom_presence ADD COLUMN IF NOT EXISTS violation_sec INT NOT NULL DEFAULT 0;
ALTER TABLE classroom_presence ADD COLUMN IF NOT EXISTS last_violation_at TIMESTAMPTZ;
ALTER TABLE classroom_presence ADD COLUMN IF NOT EXISTS last_violation_reason VARCHAR(80) NOT NULL DEFAULT '';
ALTER TABLE classroom_presence ADD COLUMN IF NOT EXISTS tab_hidden_since TIMESTAMPTZ;
ALTER TABLE classroom_presence ADD COLUMN IF NOT EXISTS is_kiosk BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE classroom_presence ADD COLUMN IF NOT EXISTS has_extension BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE classroom_presence ADD COLUMN IF NOT EXISTS extension_version VARCHAR(24) NOT NULL DEFAULT '';
ALTER TABLE classroom_presence ADD COLUMN IF NOT EXISTS bypass_until TIMESTAMPTZ;

-- 浏览器守护扩展：按教师隔离的云端动态网站白名单与每日 5 位随机放行权限码
CREATE TABLE IF NOT EXISTS teacher_focus_whitelist (
  teacher_id          BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  enabled             BOOLEAN NOT NULL DEFAULT TRUE,
  mode                VARCHAR(24) NOT NULL DEFAULT 'always',
  domains_json        JSONB NOT NULL DEFAULT '["129.204.5.3","luogu.com.cn","luogu.com","wenshushu.cn"]'::jsonb,
  store_url           TEXT NOT NULL DEFAULT '',
  passcode_code       CHAR(5) NOT NULL DEFAULT '',
  passcode_date       VARCHAR(16) NOT NULL DEFAULT '',
  passcode_rotated_at TIMESTAMPTZ,
  version             INT NOT NULL DEFAULT 1,
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------
-- 三语（C++ / Python / Scratch）+ 双考级（GESP / CIE）正交扩展（Sprint 1）
-- 注意：保留现有 levels.track（'main' | 'gesp' | 'cie'）表示频道，
-- 语言赛道一律用新增的 subject 列（'cpp' | 'python' | 'scratch'），零冲突、全兼容。
-- ------------------------------------------------------------
ALTER TABLE classes ADD COLUMN IF NOT EXISTS default_subject VARCHAR(16) NOT NULL DEFAULT 'cpp';
ALTER TABLE users ADD COLUMN IF NOT EXISTS preferred_subject VARCHAR(16) NOT NULL DEFAULT 'cpp';
ALTER TABLE users ADD COLUMN IF NOT EXISTS parent_token VARCHAR(48);
CREATE UNIQUE INDEX IF NOT EXISTS ux_users_parent_token
  ON users (parent_token) WHERE parent_token IS NOT NULL;

ALTER TABLE levels ADD COLUMN IF NOT EXISTS subject VARCHAR(16) NOT NULL DEFAULT 'cpp';
ALTER TABLE levels ADD COLUMN IF NOT EXISTS problem_type VARCHAR(16) NOT NULL DEFAULT 'oj';
ALTER TABLE levels ADD COLUMN IF NOT EXISTS managed_by VARCHAR(16) NOT NULL DEFAULT 'seed';
ALTER TABLE levels ADD COLUMN IF NOT EXISTS starter_assets JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE levels ADD COLUMN IF NOT EXISTS rubric_json JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE levels ADD COLUMN IF NOT EXISTS allowed_languages TEXT[] NOT NULL DEFAULT ARRAY['cpp','python']::text[];
CREATE INDEX IF NOT EXISTS ix_levels_subject_track ON levels (subject, track, grade, order_index);

ALTER TABLE submissions ADD COLUMN IF NOT EXISTS language VARCHAR(16) NOT NULL DEFAULT 'cpp';
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS score SMALLINT;
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS payload_json JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS artifact_url TEXT;

ALTER TABLE knowledge_modules ADD COLUMN IF NOT EXISTS subject VARCHAR(16) NOT NULL DEFAULT 'cpp';
ALTER TABLE knowledge_points ADD COLUMN IF NOT EXISTS subject VARCHAR(16) NOT NULL DEFAULT 'cpp';
ALTER TABLE knowledge_points ADD COLUMN IF NOT EXISTS concept_key VARCHAR(64);

CREATE TABLE IF NOT EXISTS quiz_questions (
  id             BIGSERIAL PRIMARY KEY,
  slug           VARCHAR(64) UNIQUE,
  subject        VARCHAR(16) NOT NULL DEFAULT 'cpp',
  exam_board     VARCHAR(16) NOT NULL DEFAULT 'gesp',
  grade          SMALLINT,
  exam_session   VARCHAR(16),
  qtype          VARCHAR(16) NOT NULL DEFAULT 'single',
  stem_md        TEXT NOT NULL,
  code_snippet   TEXT,
  media_urls     JSONB NOT NULL DEFAULT '[]'::jsonb,
  options_json   JSONB NOT NULL DEFAULT '[]'::jsonb,
  answer_key     SMALLINT NOT NULL DEFAULT 0,
  explain_md     TEXT,
  knowledge_slug VARCHAR(64),
  managed_by     VARCHAR(16) NOT NULL DEFAULT 'seed',
  is_published   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_quiz_subject_board ON quiz_questions (subject, exam_board, grade);

CREATE TABLE IF NOT EXISTS mock_attempts (
  id              BIGSERIAL PRIMARY KEY,
  user_id         BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject         VARCHAR(16) NOT NULL,
  exam_board      VARCHAR(16) NOT NULL,
  grade           SMALLINT,
  total_questions SMALLINT NOT NULL DEFAULT 0,
  correct_count   SMALLINT NOT NULL DEFAULT 0,
  score           SMALLINT NOT NULL DEFAULT 0,
  answers_json    JSONB NOT NULL DEFAULT '{}'::jsonb,
  wrong_ids       JSONB NOT NULL DEFAULT '[]'::jsonb,
  elapsed_sec     INT NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_mock_attempts_user ON mock_attempts (user_id, created_at DESC);



