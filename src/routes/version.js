'use strict';

/**
 * GET /version —— 当前线上版本号
 *
 * 前端每 20 秒问一次，发现和自己启动时拿到的那个不一样，就自动刷新。
 * 学生正在写代码也不怕：草稿本来就存在本机，刷新后会原样恢复。
 */

const express = require('express');
const { buildId } = require('../lib/build-id');

const router = express.Router();

router.get('/version', (req, res) => {
  const { id, at } = buildId();
  // 绝不缓存：这个接口存在的意义就是「立刻知道变了没有」
  res.set('Cache-Control', 'no-store, max-age=0');
  res.status(200).json({ v: id, at });
});

module.exports = router;
