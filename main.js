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
    style: [['#2f62ae', []], ['#8db0e0', [5, 3]], ['#c0504d', []], ['#eaa29b', [5, 3]]] },
  miss: { x: 17.5, lo: -.06, hi: 1.08, ticks: [0, .5, 1], lines: [.65], band: S.recovery,
    style: [['#5f9a4b', []], ['#c0504d', []]] }
};
views.simrun = { ...views.trial, x: 14.87 };
views.simmiss = { ...views.miss, x: S.simmiss.t.at(-1), band: S.simmiss.band };
views.hands = { x: 17.52, lo: -.06, hi: 1.75, ticks: [0, 1], lines: [1], unit: '×', style: [['#2f62ae', []], ['#c0504d', []]] };
document.querySelectorAll('[data-live]').forEach(fig => {
  const key = fig.dataset.live, V = views[key], D = S[key];
  const v = fig.querySelector('video'), c = fig.querySelector('canvas'), g = c.getContext('2d');
  const count = fig.querySelector('[data-count]'), policy = fig.querySelector('[data-policy]');
  let w, h; const L = 40, R = 8, T = 6, B = 24;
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
    if (V.band) { g.fillStyle = '#f6dedb'; g.fillRect(px(V.band[0]), T, px(V.band[1]) - px(V.band[0]), h - T - B); }
    g.font = '13px "Helvetica Neue",Arial,sans-serif'; g.fillStyle = '#59616d'; g.textBaseline = 'middle'; g.textAlign = 'right';
    V.ticks.forEach(y => g.fillText(String(y).replace('-', '−') + (V.unit || ''), L - 8, py(y)));
    g.textAlign = 'center'; for (let s = 0; s < V.x; s += w < 500 ? 5 : 2) g.fillText(s + ' s', px(s) + (s ? 0 : 6), h - 9);
    g.strokeStyle = '#6b7280'; g.lineWidth = 1; g.setLineDash([5, 4]);
    V.lines.forEach(y => { g.beginPath(); g.moveTo(L, py(y)); g.lineTo(w - R, py(y)); g.stroke(); });
    g.setLineDash([]); curves(.22, V.x); curves(1, t);
    g.strokeStyle = '#22272e'; g.lineWidth = 2; g.beginPath(); g.moveTo(px(t), T); g.lineTo(px(t), h - B); g.stroke();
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
