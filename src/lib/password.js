'use strict';

const crypto = require('node:crypto');

// 参数依据 OWASP 建议：N=16384, r=8, p=1，约 16MB 内存
const N = 16384;
const R = 8;
const P = 1;
const KEY_LEN = 64;
const SALT_LEN = 16;

// 用于「用户名不存在」时消耗等量时间，避免通过响应快慢猜出账号是否存在
const DUMMY_HASH =
  'scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA$' +
  'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

function scryptAsync(password, salt, keylen) {
  return new Promise((resolve, reject) => {
    crypto.scrypt(
      password,
      salt,
      keylen,
      { N, r: R, p: P, maxmem: 64 * 1024 * 1024 },
      (err, derived) => (err ? reject(err) : resolve(derived)),
    );
  });
}

async function hashPassword(password) {
  const salt = crypto.randomBytes(SALT_LEN);
  const derived = await scryptAsync(password, salt, KEY_LEN);
  return `scrypt$${N}$${R}$${P}$${salt.toString('base64url')}$${derived.toString('base64url')}`;
}

async function verifyPassword(password, stored) {
  if (typeof stored !== 'string') {
    await verifyPassword(password, DUMMY_HASH);
    return false;
  }

  const parts = stored.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') {
    await verifyPassword(password, DUMMY_HASH);
    return false;
  }

  const [, nRaw, rRaw, pRaw, saltRaw, hashRaw] = parts;
  const n = Number.parseInt(nRaw, 10);
  const r = Number.parseInt(rRaw, 10);
  const p = Number.parseInt(pRaw, 10);
  if (!Number.isFinite(n) || !Number.isFinite(r) || !Number.isFinite(p)) return false;

  const salt = Buffer.from(saltRaw, 'base64url');
  const expected = Buffer.from(hashRaw, 'base64url');

  const derived = await new Promise((resolve, reject) => {
    crypto.scrypt(
      password,
      salt,
      expected.length,
      { N: n, r, p, maxmem: 64 * 1024 * 1024 },
      (err, out) => (err ? reject(err) : resolve(out)),
    );
  }).catch(() => null);

  if (!derived || derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

// 老师重置密码时用：生成好念、好抄的随机密码（去掉易混淆的 0/O/1/l/I）
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
function generatePassword(length = 8) {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i += 1) out += ALPHABET[bytes[i] % ALPHABET.length];
  return out;
}

module.exports = { hashPassword, verifyPassword, generatePassword };
