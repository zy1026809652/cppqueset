'use strict';

const assert = require('node:assert/strict');
const pyZh = require('../src/lib/py-zh');
const { findForbiddenPython } = require('../src/judge/local');

// 1. py-zh.js contract & 12 common student error patterns
const cases = [
  ["  File \"main.py\", line 3\n    for i in range(5)\n                     ^\nSyntaxError: expected ':'", 'expected-colon', 3],
  ["  File \"main.py\", line 4\n    print(i)\n    ^\nIndentationError: expected an indented block", 'indentation-error', 4],
  ["  File \"main.py\", line 2\nTabError: inconsistent use of tabs and spaces in indentation", 'tab-error', 2],
  ["  File \"main.py\", line 5\n    print（123）\nSyntaxError: invalid character '（' (U+FF08)", 'cn-punctuation', 5],
  ["  File \"main.py\", line 6\n    x = (1 + 2\nSyntaxError: '(' was never closed", 'missing-paren', 6],
  ["  File \"main.py\", line 1\n    s = \"hello\nSyntaxError: unterminated string literal", 'unterminated-string', 1],
  ["Traceback:\n  File \"main.py\", line 2\nEOFError: EOF when reading a line", 'eof-error', 2],
  ["Traceback:\n  File \"main.py\", line 3\nValueError: invalid literal for int() with base 10: '1 2'", 'value-error-int', 3],
  ["Traceback:\n  File \"main.py\", line 4\nNameError: name 'cnt' is not defined", 'name-error', 4],
  ["Traceback:\n  File \"main.py\", line 7\nIndexError: list index out of range", 'index-error', 7],
  ["Traceback:\n  File \"main.py\", line 8\nZeroDivisionError: division by zero", 'zero-division', 8],
  ["安全限制：禁止使用危险模块或函数（module:os）", 'security-blocked', null],
  ["Traceback:\n  File \"main.py\", line 10\nRecursionError: maximum recursion depth exceeded", 'recursion-error', 10],
];

for (const [raw, expectedId, expectedLine] of cases) {
  const out = pyZh.explain(raw);
  assert.ok(out && typeof out.summary === 'string' && out.summary.length > 0, `Missing summary for ${expectedId}`);
  assert.ok(Array.isArray(out.tips) && out.tips.length > 0, `Missing tips for ${expectedId}`);
  assert.equal(out.tips[0].id, expectedId, `Expected ${expectedId}, got ${out.tips[0].id}`);
  assert.equal(out.tips[0].line, expectedLine, `Expected line ${expectedLine} for ${expectedId}`);
}

// 2. findForbiddenPython security guard (blocks dangerous, permits safe algorithm stdlib & strings/comments)
const blocked = [
  'import os\nos.system("id")',
  'from subprocess import Popen',
  'import socket',
  'import math, shutil',
  'f = open("/etc/passwd")',
  'x = eval("1+1")',
  'exec("print(1)")',
  'm = __import__("os")',
  'print((1).__class__.__subclasses__())',
];
for (const code of blocked) {
  assert.ok(findForbiddenPython(code) !== null, `Should block: ${code}`);
}

const allowed = [
  'import math, sys\nfrom collections import deque, defaultdict\nimport bisect, heapq\nprint(math.gcd(12, 18))',
  '# import os in a comment is safe\nprint("open(file) inside string is safe")',
  'L, R = map(int, input().split())\nprint(sum(range(L, R + 1)))',
  'from functools import lru_cache\nfrom itertools import permutations\nprint(len(list(permutations([1, 2, 3]))))',
];
for (const code of allowed) {
  assert.equal(findForbiddenPython(code), null, `Should allow: ${code}`);
}

console.log(`Python judge unit tests PASSED: ${cases.length} error rules + ${blocked.length} blocked + ${allowed.length} allowed.`);
