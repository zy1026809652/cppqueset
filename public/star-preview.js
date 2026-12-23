import { buildMapSVG } from '/js/map-render.js';
const r = await fetch('/api/levels', { credentials: 'same-origin' });
const j = await r.json();
const arr = j.levels || j.data || j;
const levels = arr.slice(0, 52).map((x, i) => ({ ...x, orderIndex: i + 1, passed: i < 8, unlocked: i < 14 }));
document.getElementById('light').innerHTML = buildMapSVG(levels, { cols: 4, theme: 'light', accent: '#2f7d78' });
document.getElementById('dark').innerHTML = buildMapSVG(levels, { cols: 4, theme: 'dark', accent: '#7fb9bd' });
window.__ok = levels.length;
