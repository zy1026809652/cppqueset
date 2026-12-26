'use strict';

/**
 * 【平台基建部 · platform】Express 应用装配
 *
 * 这个文件归平台基建部独有。路由挂载顺序一次定死，其他部门不得修改：
 *
 *   /api/health        —— 最先挂，且不经过会话与 CSRF（保活用）
 *   /api/auth/*        —— 自己管 CSRF（登录注册时还没有令牌）
 *   attachSession      —— 之后所有 /api 请求都有 req.user
 *   csrfProtection     —— 之后的写操作强制校验
 *   其余业务路由
 */

const path = require('node:path');
const express = require('express');
const compression = require('compression');
const cookie = require('cookie');

const config = require('./config');
const { notFoundHandler, errorHandler } = require('./middleware/errors');
const { attachSession } = require('./middleware/session');
const { csrfProtection } = require('./middleware/csrf');

const healthRouter = require('./routes/health');
const authRouter = require('./routes/auth');
const levelsRouter = require('./routes/levels');
const submissionsRouter = require('./routes/submissions');
const progressRouter = require('./routes/progress');
const adminRouter = require('./routes/admin');
const importRouter = require('./routes/import');
const knowledgeRouter = require('./routes/knowledge');
const customRouter = require('./routes/custom');
const tutorRouter = require('./routes/tutor');
const noticeRouter = require('./routes/notice');
const versionRouter = require('./routes/version');
const gespRouter = require('./routes/gesp');
const feedbackRouter = require('./routes/feedback');
const classroomRouter = require('./routes/classroom');
const focusRouter = require('./routes/focus');

const PUBLIC_DIR = path.resolve(__dirname, '../public');

function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'same-origin');
  if (req.secure || req.hostname === 'localhost' || req.hostname === '127.0.0.1') {
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  }
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self'",
      // 进度条宽度等少量动态样式需要内联 style，但绝不允许内联 script
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data:",
      "font-src 'self'",
      "connect-src 'self'",
      "form-action 'self'",
      "base-uri 'none'",
      "frame-ancestors 'none'",
    ].join('; '),
  );
  // HSTS 只能在 HTTPS 的响应里发。在 http:// 下发出去，浏览器会记住并
  // 强制把后续所有请求升级成 https，而我们还没配 443 —— 页面就直接打不开了。
  // 用 req.secure 判断（Caddy 传 X-Forwarded-Proto），上了 HTTPS 会自动生效。
  if (req.secure) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
}

function parseCookies(req, res, next) {
  req.cookies = cookie.parse(req.headers.cookie || '');
  next();
}

function slowRequestLogger(req, res, next) {
  const start = Date.now();
  res.on('finish', () => {
    const ms = Date.now() - start;
    if (ms > 1000) {
      console.warn(`[慢请求] ${req.method} ${req.originalUrl} ${res.statusCode} ${ms}ms`);
    }
  });
  next();
}

function createApp() {
  const app = express();

  // 云服务器前面通常也有一层反向代理（nginx 等）。不设这个，req.ip 永远是内网地址，
  // 限流就会变成「一个人犯错，全班被锁」。若你的服务器没有反代，可改为 false。
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(securityHeaders);
  app.use(compression({
    filter: (req, res) => {
      if (req.headers.accept && req.headers.accept.includes('text/event-stream')) return false;
      if (req.path && req.path.endsWith('/focus/stream')) return false;
      return compression.filter(req, res);
    },
  }));
  app.use(slowRequestLogger);

  // 代码提交最多 64KB，加上 JSON 结构给 96KB 足够
  app.use(express.json({ limit: '96kb' }));
  app.use(parseCookies);

  // 屏蔽开发调试原型页及 7 个历史孤立旧文件，禁止公网访问
  const BLOCKED_LEGACY_FILES = new Set([
    '/app.js',
    '/app.css',
    '/levels.js',
    '/star-preview.js',
    '/js/glass-dock.css',
    '/js/premium.css',
    '/css/kb-book.css',
  ]);
  app.use((req, res, next) => {
    const reqPath = (req.path || '').toLowerCase();
    if (/^\/dev(\/|$)|^\/js\/index\.html$/i.test(req.path) || BLOCKED_LEGACY_FILES.has(reqPath)) {
      return res.status(404).end();
    }
    return next();
  });

  app.use(
    express.static(PUBLIC_DIR, {
      index: 'index.html',
      etag: true,
      setHeaders(res, filePath) {
        // 自有服务器部署：HTML/JS/CSS 一律走协商缓存（etag → 304）。
        // 这样每次部署后用户点普通刷新按钮即可立刻拿到最新前端，无需 Ctrl+F5；
        // 未变动文件返回空体 304，开销极小。仅字体/图片等二进制资源走长缓存。
        if (/\.(html?|js|mjs|css)$/i.test(filePath)) {
          res.setHeader('Cache-Control', 'no-cache');
        } else {
          res.setHeader('Cache-Control', 'public, max-age=86400');
        }
      },
    }),
  );

  // ① 健康检查最先挂：不碰会话、不碰数据库，保活专用
  app.use('/api', healthRouter);

  // ② 认证路由自己管 CSRF（登录/注册时还没有令牌）
  app.use('/api/auth', authRouter);

  // ③ 从这里开始，所有 /api 请求都带 req.user
  app.use('/api', attachSession);

  // ③.5 扩展 5 位权限码校验（自带 JSON 校验与 5 次/5 分钟限流，允许未登录扩展调用）
  app.use('/api', focusRouter.publicWriteRouter);

  // ④ 写操作强制 CSRF
  app.use('/api', csrfProtection);

  app.use('/api', gespRouter);
  app.use('/api', levelsRouter);
  app.use('/api', knowledgeRouter);
  app.use('/api', submissionsRouter);
  app.use('/api', progressRouter);
  app.use('/api', customRouter);
  app.use('/api', adminRouter);
  app.use('/api', importRouter);
  app.use('/api', tutorRouter);
  app.use('/api', versionRouter);
  app.use('/api', noticeRouter);
  app.use('/api', feedbackRouter);
  app.use('/api', classroomRouter);
  app.use('/api', focusRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
module.exports.createApp = createApp;
