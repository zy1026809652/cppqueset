'use strict';

/**
 * 创建/重置一批「老师权限」账号。
 *
 * 用途：
 *   1. 给年级组/备课组开独立账号，每人只看自己名下的学生、班级、提交与需求；
 *   2. 账号与密码要写进《使用指南》，所以固定下来，不随机生成；
 *   3. 脚本可重复执行：已存在的同名账号会把密码重置成这里的值，
 *      方便换人/找回时统一处理。
 *
 * 运行：node --env-file=.env scripts/create-teachers.js
 */

const { query, close } = require('../src/db/pool');
const { hashPassword } = require('../src/lib/password');

const TEACHERS = [
  { username: 'wang', displayName: '王老师', password: 'Cq-wang-2026' },
  { username: 'li', displayName: '李老师', password: 'Cq-li-2026' },
  { username: 'chen', displayName: '陈老师', password: 'Cq-chen-2026' },
  { username: 'zhao', displayName: '赵老师', password: 'Cq-zhao-2026' },
];

async function main() {
  const rows = [];
  for (const t of TEACHERS) {
    const passwordHash = await hashPassword(t.password);
    const { rows: out } = await query(
      `INSERT INTO users (username, username_lc, password_hash, display_name, role,
                          teacher_id, must_change_password, is_active, is_archived)
       VALUES ($1, $2, $3, $4, 'teacher', NULL, FALSE, TRUE, FALSE)
       ON CONFLICT (username_lc) DO UPDATE
          SET role = 'teacher',
              display_name = EXCLUDED.display_name,
              password_hash = EXCLUDED.password_hash,
              must_change_password = FALSE,
              is_active = TRUE,
              is_archived = FALSE
       RETURNING id, username, display_name AS "displayName"`,
      [t.username, t.username.toLowerCase(), passwordHash, t.displayName],
    );
    rows.push({ ...out[0], password: t.password });
  }

  console.log('已就绪的老师账号：');
  console.table(rows.map((r) => ({
    编号: r.id,
    账号: r.username,
    昵称: r.displayName,
    初始密码: r.password,
  })));
  console.log('这些账号默认名下没有学生；各自在「开班」里建班后，注册页选对应班级的学生才归他。');
}

main()
  .catch((err) => {
    console.error('[创建老师账号失败]', err.message);
    process.exitCode = 1;
  })
  .finally(() => close());
