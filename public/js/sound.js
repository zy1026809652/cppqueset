/**
 * sound.js —— 全部音效用 Web Audio 现场合成，零音频文件
 * 2026-12-06 起统一为 macOS 风格的轻柔音（正弦、起音缓、音量轻）
 *
 * 为什么不用 mp3/ogg：一首过关音效 30KB 起步，还会拖慢首屏；
 * 而 8-bit 音色本来就是方波 + 包络，二十行就能合成，效果还更正。
 *
 * 浏览器策略：AudioContext 必须在用户手势里创建/恢复，否则是 suspended。
 * 所以这里第一次调用一定来自 click 事件链（按钮、关卡节点），
 * 并且都走 ensure() 做一次 resume()。
 */

/* 2026-12-18 用户决定：全站永久静音，不创建 AudioContext、不播放任何声音。
   保留导出接口只是为了让各页面原有的 sfx.xxx() 调用不必逐处删除。 */
const SOUND_DISABLED = true;
const MUTE_KEY = 'cq:muted';
const VOL_KEY = 'cq:vol';

let ctx = null;
let muted = readMuted();
let vol = readVol();

function readMuted() {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

function readVol() {
  try {
    return localStorage.getItem(VOL_KEY) === 'light' ? 0.35 : 1;
  } catch {
    return 1;
  }
}

function ensure() {
  if (SOUND_DISABLED) return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) {
    try {
      ctx = new AC();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

/**
 * 一个音：正弦 / 三角波 + 指数包络。
 * 2026-12-06 八维度第 ⑧ 条：全部音效换成 macOS 风格的轻柔音。
 * 这里统一做三件事，各处调用不用逐个改：
 *   1) 方波、锯齿波一律换成正弦波（8-bit 的"脆"是 macOS 没有的）
 *   2) 起音从 8ms 放慢到 14ms，尾音延长 1.25 倍 —— 听起来"软"
 *   3) 整体音量 ×0.62 —— macOS 的界面音本来就很轻
 */
const SOFT = 0.62;
function tone({ freq, dur = 0.08, type = 'square', gain = 0.05, at = 0, glideTo = null }) {
  if (SOUND_DISABLED || muted) return;
  const c = ensure();
  const level = gain * vol * SOFT;
  if (!c) return;

  const t0 = c.currentTime + at;
  const osc = c.createOscillator();
  const amp = c.createGain();

  osc.type = type === 'square' || type === 'sawtooth' ? 'sine' : type;
  osc.frequency.setValueAtTime(freq, t0);
  if (glideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, glideTo), t0 + dur);

  // 起音 14ms、衰减到 0.0001：既不爆音，也比原来的 8ms 更柔和
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, level), t0 + 0.014);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur * 1.25);

  osc.connect(amp).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur * 1.25 + 0.02);
}

/** 五声音阶里的几个音，避免出现刺耳的小二度 */
const N = {
  C4: 261.63, D4: 293.66, E4: 329.63, G4: 392.0, A4: 440.0,
  C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, C6: 1046.5,
  C3: 130.81, G3: 196.0,
};

export const sfx = {
  isMuted: () => SOUND_DISABLED || muted,

  setMuted() {
    muted = true;
    try {
      localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    } catch {
      // 存不了就只影响本次会话，不报错
    }
  },

  /** 音量档位：响(1) / 轻(0.35)，静音优先级更高 */
  isLight() { return false; },

  setLight() {
    vol = 1;
    try { localStorage.setItem(VOL_KEY, light ? 'light' : 'loud'); } catch { /* 忽略 */ }
  },

  /** 通用点击：极短、极轻，只提供触感反馈 */
  click() {
    tone({ freq: 720, dur: 0.028, gain: 0.028 });
  },

  /** 悬停/切页：比 click 低一点，形成层级 */
  tick() {
    tone({ freq: 480, dur: 0.022, gain: 0.02, type: 'triangle' });
  },

  /**
   * 切页音：一口很轻的气声「嗖」（2026-12-06，macOS 改版用户选定的音色）。
   * 白噪声过带通滤波、中心频率下滑 —— 听起来像窗口从身边掠过。
   * 音量很小，并且同样受静音 / 轻音量开关控制。
   */
  whoosh() {
    if (SOUND_DISABLED || muted) return;
    const c = ensure();
    if (!c) return;
    const dur = 0.20;
    const t0 = c.currentTime;
    const len = Math.max(1, Math.round(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;

    const src = c.createBufferSource();
    src.buffer = buf;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.8;
    bp.frequency.setValueAtTime(1700, t0);
    bp.frequency.exponentialRampToValueAtTime(420, t0 + dur);

    const amp = c.createGain();
    const level = 0.035 * vol * SOFT;
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, level), t0 + 0.035);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    src.connect(bp).connect(amp).connect(c.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.03);
  },

  /** 提交成功（进入评测队列） */
  submit() {
    tone({ freq: N.G4, dur: 0.06, gain: 0.045 });
    tone({ freq: N.C5, dur: 0.08, gain: 0.045, at: 0.06 });
  },

  /** 过关：上行四音 + 一个低音垫，最「爽」的一处，别的地方不要抢戏 */
  /**
   * 过关音。combo 是「本次会话连续过关数 - 1」（第一次过关传 0）。
   * 连击越高整体升调：在大调五声音阶（C D E G A）内循环，
   * 升满一轮回到 C，不会越升越尖刺耳。
   * 没过关之前这里从来没被调用过 —— 通关一直是静默的，这是补上的。
   */
  pass(combo = 0) {
    const steps = [0, 2, 4, 7, 9]; // 大调五声音阶的半音偏移
    const up = steps[Math.min(Math.max(combo, 0), steps.length - 1)];
    const lift = (hz) => hz * Math.pow(2, up / 12);
    const seq = [N.C5, N.E5, N.G5, N.C6];
    seq.forEach((f, i) => {
      tone({ freq: lift(f), dur: 0.1, gain: 0.055, type: 'square', at: i * 0.075 });
    });
    // 底噪不跟着升，不然低音飘上去会怪
    tone({ freq: N.C3, dur: 0.34, gain: 0.04, type: 'triangle', at: 0.02 });
    // 连过 5 关，末尾多一个极轻的高音，像有人偷偷鼓了一下掌
    if (combo >= 5) {
      tone({ freq: N.C6 * 2, dur: 0.16, gain: 0.02, type: 'sine', at: 0.33 });
    }
  },

  /** 没过但有进步：两个音，不上扬也不下坠，别打击人 */
  partial() {
    tone({ freq: N.E5, dur: 0.09, gain: 0.045 });
    tone({ freq: N.D5, dur: 0.12, gain: 0.045, at: 0.1 });
  },

  /** 答案错（WA/RE/TLE）：短促下行，不刺耳 */
  fail() {
    tone({ freq: N.A4, dur: 0.09, gain: 0.045, type: 'triangle' });
    tone({ freq: N.G4, dur: 0.1, gain: 0.045, type: 'triangle', at: 0.08, glideTo: 300 });
  },

  /** 编译错误：两个低沉方波，像机器拒绝，和「答案错」区分开 */
  compileError() {
    tone({ freq: 220, dur: 0.1, gain: 0.05 });
    tone({ freq: 196, dur: 0.16, gain: 0.05, at: 0.11, glideTo: 150 });
  },

  /** 评测服务挂了（IE）：三下低鸣，明显是「不是你的问题」 */
  serviceDown() {
    [0, 0.14, 0.28].forEach((at) => tone({ freq: 146.83, dur: 0.09, gain: 0.045, type: 'sawtooth', at }));
  },

  /** 草稿首次收好：一声极轻的 G5 */
  saved() {
    tone({ freq: N.G5, dur: 0.05, gain: 0.018, type: 'sine' });
  },

  /** 徽章逐枚翻金的轻音（默认不启用，节拍表见 #53） */
  badge(i = 0) {
    const seq = [N.C5, N.E5, N.G5];
    tone({ freq: seq[i % 3], dur: 0.05, gain: 0.022, type: 'triangle' });
  },

  /** 解锁新关卡：两声清脆上行 */
  unlock() {
    tone({ freq: N.A4, dur: 0.06, gain: 0.04 });
    tone({ freq: N.E5, dur: 0.09, gain: 0.04, at: 0.06 });
  },

  /** 出错提示（网络、表单）：一声闷响 */
  error() {
    tone({ freq: 180, dur: 0.12, gain: 0.05, type: 'sawtooth', glideTo: 120 });
  },
};

/** 全局只接一次：任何点击都可以恢复被浏览器挂起的 AudioContext */
export function wakeAudioOnFirstGesture() {
  const wake = () => {
    ensure();
    window.removeEventListener('pointerdown', wake, true);
    window.removeEventListener('keydown', wake, true);
  };
  window.addEventListener('pointerdown', wake, true);
  window.addEventListener('keydown', wake, true);
}
