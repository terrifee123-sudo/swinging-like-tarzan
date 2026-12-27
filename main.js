// Clips play only while visible; with reduced motion they wait for the visitor.
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const hero = document.querySelector('.hero-video'), btn = document.querySelector('.motion');
let heroOff = calm;
const play = v => { const p = v.play(); if (p) p.catch(() => {}); };
const label = () => { btn.textContent = heroOff ? 'Play background' : 'Pause background'; btn.setAttribute('aria-pressed', heroOff); };
btn.onclick = () => { heroOff = !heroOff; heroOff ? hero.pause() : play(hero); label(); };
label();
const clips = document.querySelectorAll('video[data-auto]');
if (calm) clips.forEach(v => { if (v !== hero) v.controls = true; });
else {
  const io = new IntersectionObserver(es => es.forEach(e => {
    const v = e.target;
    if (!e.isIntersecting) v.pause(); else if (v !== hero || !heroOff) play(v);
  }), { threshold: .25 });
  clips.forEach(v => io.observe(v));
}

// Recorded onboard signals, drawn in step with the clip. Clip time equals log time.
const S = window.SIGNALS;
const views = {
  trial: { x: 15.3, lo: -32, hi: 32, ticks: [-25, 0, 25], lines: [-25, 25],
    style: [['#2b62b5', []], ['#8db0e0', [5, 3]], ['#c4463f', []], ['#eaa29b', [5, 3]]] },
  miss: { x: 17.5, lo: -.06, hi: 1.08, ticks: [0, .5, 1], lines: [.65], band: S.recovery,
    style: [['#4c8a55', []], ['#c4463f', []]] }
};
views.simrun = { ...views.trial, x: 14.87 };
views.simmiss = { ...views.miss, x: S.simmiss.t.at(-1), band: S.simmiss.band };
const load = { lo: -.06, hi: 1.3, ticks: [0, 1], lines: [1], unit: '×', style: [['#2b62b5', []], ['#c4463f', []]] };
views.second = { ...load, x: S.second.t.at(-1) };
views.secondmiss = { ...load, x: S.secondmiss.t.at(-1), band: S.secondmiss.band };
views.hands = { x: 17.52, lo: -.06, hi: 1.75, ticks: [0, 1], lines: [1], unit: '×', style: [['#2b62b5', []], ['#c4463f', []]] };
document.querySelectorAll('[data-live]').forEach(fig => {
  const key = fig.dataset.live, V = views[key], D = S[key];
  const v = fig.querySelector('video'), c = fig.querySelector('canvas'), g = c.getContext('2d');
  const count = fig.querySelector('[data-count]'), policy = fig.querySelector('[data-policy]');
  let w, h; const L = 38, R = 4, T = 6, B = 24;
  const px = t => L + t / V.x * (w - L - R), py = y => T + (V.hi - y) / (V.hi - V.lo) * (h - T - B);
  const size = () => { const r = devicePixelRatio || 1; w = c.clientWidth; h = c.clientHeight; c.width = w * r; c.height = h * r; g.setTransform(r, 0, 0, r, 0, 0); draw(); };
  function curves(alpha, upto) {
    g.save(); g.globalAlpha = alpha; g.beginPath(); g.rect(L, 0, Math.max(0, px(upto) - L), h); g.clip();
    V.style.forEach(([col, dash], i) => { g.strokeStyle = col; g.setLineDash(dash); g.lineWidth = 1.8; g.beginPath(); D.t.forEach((t, k) => g.lineTo(px(t), py(D.y[i][k]))); g.stroke(); });
    g.restore();
  }
  function draw() {
    const t = Math.min(v.currentTime || 0, V.x);
    g.clearRect(0, 0, w, h);
    if (V.band) { g.fillStyle = '#f8dcd9'; g.fillRect(px(V.band[0]), T, Math.max(4, px(V.band[1]) - px(V.band[0])), h - T - B); }
    g.font = '13px Inter,"Helvetica Neue",Arial,sans-serif'; g.fillStyle = '#5a626d'; g.textBaseline = 'middle'; g.textAlign = 'right';
    V.ticks.forEach(y => g.fillText(String(y).replace('-', '−') + (V.unit || ''), L - 8, py(y)));
    g.textAlign = 'center'; for (let s = 0; s < V.x; s += w < 500 ? 5 : 2) g.fillText(s + ' s', px(s) + (s ? 0 : 6), h - 9);
    g.strokeStyle = '#6b7280'; g.lineWidth = 1; g.setLineDash([5, 4]);
    V.lines.forEach(y => { g.beginPath(); g.moveTo(L, py(y)); g.lineTo(w - R, py(y)); g.stroke(); });
    g.setLineDash([]); curves(.22, V.x); curves(1, t);
    g.strokeStyle = '#15181c'; g.lineWidth = 2; g.beginPath(); g.moveTo(px(t), T); g.lineTo(px(t), h - B); g.stroke();
    if (count) count.textContent = (D.contacts || S.contacts).filter(x => x <= t).length + ' / 7';
    if (policy) { const r = t >= V.band[0] && t < V.band[1]; policy.textContent = r ? 'Re-grasp policy' : 'Forward policy'; policy.parentNode.classList.toggle('alert', r); }
    c.setAttribute('aria-valuenow', t.toFixed(1));
  }
  const loop = () => { draw(); if (!v.paused) requestAnimationFrame(loop); };
  v.addEventListener('play', loop); v.addEventListener('seeked', draw);
  const seek = t => { t = Math.max(0, Math.min(V.x - .1, t)); if (v.readyState) v.currentTime = t; else { v.preload = 'auto'; v.addEventListener('loadedmetadata', () => { v.currentTime = t; }, { once: true }); v.load(); } };
  c.addEventListener('click', e => seek((e.clientX - c.getBoundingClientRect().left - L) / (w - L - R) * V.x));
  c.addEventListener('keydown', e => { const d = { ArrowRight: .5, ArrowLeft: -.5 }[e.key]; if (d) { e.preventDefault(); seek(v.currentTime + d); } });
  new ResizeObserver(size).observe(c);
});

// Unknown gaps: a strip under the clip, drawn to the same scale, shows what the robot knows about the rack.
document.querySelectorAll('[data-gap]').forEach(fig => {
  const D = S.gap, v = fig.querySelector('video'), c = fig.querySelector('canvas'), g = c.getContext('2d'), bar = fig.querySelector('.scrub'), state = fig.querySelector('[data-state]');
  let w, h;
  const X = m => (m - D.x0) / D.w * w;
  const size = () => { const r = devicePixelRatio || 1; w = c.clientWidth; h = c.clientHeight; c.width = w * r; c.height = h * r; g.setTransform(r, 0, 0, r, 0, 0); draw(); };
  function draw() {
    const t = v.currentTime || 0, k = Math.min(D.t.length - 1, Math.round(t / .06)), done = t >= D.end, out = D.dir[k] > 0, s = D.i0[k] + D.dir[k];
    const y = 14, H = h < 80 ? 26 : 30;
    g.clearRect(0, 0, w, h); g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = `600 ${w < 600 ? 11 : 14}px Inter,Arial,sans-serif`;
    if (!done && out && s < 7 && t < D.at[s]) { g.fillStyle = '#cfe3d3'; const a = X(D.bars[s] + D.lo[k]), b = X(D.bars[s] + D.hi[k]); g.fillRect(a, y, Math.max(3, b - a), H); }
    for (let j = 0; j < 7; j++) if (t >= D.at[j]) {
      const a = X(D.bars[j]) + 3, b = X(D.bars[j + 1]) - 3, now = !done && !out && j === s - 1;
      g.fillStyle = now ? '#3f7049' : '#15181c'; g.beginPath(); g.roundRect(a, y, b - a, H, 5); g.fill();
      g.fillStyle = '#fff'; g.fillText((D.mem[j] * 100).toFixed(w < 600 ? 0 : 1), (a + b) / 2, y + H / 2 + 1);
    }
    g.fillStyle = '#8a929d'; D.bars.slice(0, 8).forEach(x => g.fillRect(X(x) - 1, 4, 2, y + H + 2));
    const p = D.push.find(q => t >= q[0] && t < q[0] + .9);
    if (p) { const x = X(D.bars[s]); g.fillStyle = '#b05f08'; g.textAlign = 'left'; g.fillText(p[1] + ' N push', Math.min(x, w - 90), y + H + 18); }
    state.textContent = done ? 'Back at the start' : !out ? 'Back, from memory' : D.sw[k] ? 'Missed, reaching again' : 'Out, by touch';
    state.parentNode.classList.toggle('alert', !done && out && D.sw[k] > 0);
    if (document.activeElement !== bar || !v.paused) bar.value = v.duration ? t / v.duration * 1000 : 0;
  }
  const loop = () => { draw(); if (!v.paused) requestAnimationFrame(loop); };
  v.addEventListener('play', loop); v.addEventListener('seeked', draw);
  bar.addEventListener('input', () => { const to = () => { v.currentTime = bar.value / 1000 * v.duration; }; if (v.readyState) to(); else { v.preload = 'auto'; v.addEventListener('loadedmetadata', to, { once: true }); v.load(); } });
  new ResizeObserver(size).observe(c);
});

// Mark the current section in the navigation.
const links = [...document.querySelectorAll('.links a')], here = new Map(links.map(a => [document.querySelector(a.hash), a]));
const spy = new IntersectionObserver(es => es.forEach(e => here.get(e.target).classList.toggle('on', e.isIntersecting)), { rootMargin: '-45% 0px -54% 0px' });
here.forEach((_, s) => spy.observe(s));

// The code button explains itself until there is a repository to open.
const note = document.getElementById('code-note'); let noteTimer;
document.querySelectorAll('.soon').forEach(b => b.addEventListener('click', () => {
  note.hidden = false; clearTimeout(noteTimer); noteTimer = setTimeout(() => { note.hidden = true; }, 4500);
}));

const copy = document.getElementById('copy');
copy.onclick = async () => {
  const el = document.querySelector('.bib code');
  try { await navigator.clipboard.writeText(el.textContent); copy.textContent = 'Copied'; }
  catch { const r = document.createRange(); r.selectNodeContents(el); getSelection().removeAllRanges(); getSelection().addRange(r); copy.textContent = 'Selected'; }
  setTimeout(() => { copy.textContent = 'Copy'; }, 1800);
};
