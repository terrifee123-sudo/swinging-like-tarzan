// Skeleton viewer for the motion clips. Points are stored in millimetres, 16-bit, clip after clip.
(() => {
  const M = window.MOTION, $ = id => document.getElementById(id);
  const c = $('mv'), g = c.getContext('2d'), sel = $('mv-clip'), seek = $('mv-seek'), btn = $('mv-play'), time = $('mv-time'), msg = $('mv-msg');
  const n = M.points.length, I = Object.fromEntries(M.points.map((p, i) => [p, i]));
  const INK = '#3c434d', LEFT = '#2f62ae', RIGHT = '#c0504d';
  const bones = [['pelvis', 'torso_link', INK], ['torso_link', 'head', INK]];
  for (const [s, col] of [['left', LEFT], ['right', RIGHT]]) {
    const chain = (...a) => a.slice(1).forEach((b, i) => bones.push([a[i], b, col]));
    chain('torso_link', s + '_shoulder_roll_link', s + '_elbow_link', s + '_wrist_yaw_link', s + '_hook');
    chain('pelvis', s + '_hip_roll_link', s + '_knee_link', s + '_heel', s + '_ankle_roll_link');
  }
  let data, clip, t = 0, playing = !matchMedia('(prefers-reduced-motion: reduce)').matches, seen = false, last = 0, yaw, pitch, w, h, box;
  let group;
  M.clips.forEach((k, i) => {
    if (!group || group.label !== k.g) { group = document.createElement('optgroup'); group.label = k.g; sel.append(group); }
    group.append(new Option(`${k.n}, ${(k.f / k.fps).toFixed(1)} s`, i));
  });
  const at = (f, p, a) => data[clip.o + (f * n + p) * 3 + a] / 1000;
  function choose(i) {
    clip = M.clips[i]; t = 0; pitch = .16; yaw = clip.b ? -.45 : -Math.PI / 2 - .45;
    const lo = [9, 9, 9], hi = [-9, -9, -9];
    for (let f = 0; f < clip.f; f += 3) for (let p = 0; p < n; p++) for (let a = 0; a < 3; a++) { const v = at(f, p, a); lo[a] = Math.min(lo[a], v); hi[a] = Math.max(hi[a], v); }
    if (clip.b) { lo[0] = Math.min(lo[0], M.bars[0]); hi[0] = Math.max(hi[0], clip.n.includes('reaches') ? 1.05 : M.bars.at(-1)); hi[2] = Math.max(hi[2], M.barz); }
    lo[2] = Math.min(lo[2], 0); box = { c: lo.map((v, a) => (v + hi[a]) / 2), d: hi.map((v, a) => v - lo[a]) };
  }
  function draw() {
    if (!data) return;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const k = Math.min((h - 50) / (box.d[2] * cp + .5), (w - 40) / (Math.hypot(box.d[0], box.d[1]) + .3));
    const P = (x, y, z) => { x -= box.c[0]; y -= box.c[1]; z -= box.c[2]; const d = -x * sy + y * cy; return [w / 2 + k * (x * cy + y * sy), h / 2 - k * (z * cp + d * sp), d * cp - z * sp]; };
    const line = (a, b, col, lw) => { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); };
    g.clearRect(0, 0, w, h); g.lineCap = 'round';
    const x0 = Math.floor((box.c[0] - box.d[0] / 2) * 2) / 2 - .5, x1 = Math.ceil((box.c[0] + box.d[0] / 2) * 2) / 2 + .5, y0 = Math.floor((box.c[1] - box.d[1] / 2) * 2) / 2 - .5, y1 = Math.ceil((box.c[1] + box.d[1] / 2) * 2) / 2 + .5;
    for (let x = x0; x <= x1; x += .5) line(P(x, y0, 0), P(x, y1, 0), '#e8eaee', 1);
    for (let y = y0; y <= y1; y += .5) line(P(x0, y, 0), P(x1, y, 0), '#e8eaee', 1);
    const f = Math.min(clip.f - 1, t * clip.fps), i = Math.floor(f), j = Math.min(clip.f - 1, i + 1), u = f - i;
    const pt = p => P(...[0, 1, 2].map(a => at(i, p, a) * (1 - u) + at(j, p, a) * u));
    if (clip.b) M.bars.forEach(x => line(P(x, -.3, M.barz), P(x, .3, M.barz), '#59616d', 3));
    for (const [hk, col] of [['left_hook', LEFT], ['right_hook', RIGHT]]) {
      g.strokeStyle = col; g.lineWidth = 1.5; g.globalAlpha = .35; g.beginPath();
      for (let q = Math.max(0, i - Math.round(clip.fps * 1.2)); q <= i; q++) { const a = P(at(q, I[hk], 0), at(q, I[hk], 1), at(q, I[hk], 2)); g.lineTo(a[0], a[1]); }
      g.stroke(); g.globalAlpha = 1;
    }
    bones.map(([a, b, col]) => [pt(I[a]), pt(I[b]), col, a === 'pelvis' && b === 'torso_link']).sort((a, b) => b[0][2] + b[1][2] - a[0][2] - a[1][2]).forEach(([a, b, col, trunk]) => line(a, b, col, Math.max(3, k * (trunk ? .06 : .035))));
    const hd = pt(I.head); g.fillStyle = INK; g.beginPath(); g.arc(hd[0], hd[1], Math.max(5, k * .075), 0, 7); g.fill();
    seek.value = 1000 * t / (clip.f / clip.fps); time.textContent = `${t.toFixed(1)} / ${(clip.f / clip.fps).toFixed(1)} s`;
  }
  const label = () => { btn.textContent = playing ? 'Pause' : 'Play'; btn.setAttribute('aria-label', btn.textContent); };
  function tick(now) {
    if (!seen || !data) return;
    if (playing) { t += Math.min(.1, (now - last) / 1000); if (t >= clip.f / clip.fps) t = 0; draw(); }
    last = now; requestAnimationFrame(tick);
  }
  const size = () => { const r = devicePixelRatio || 1; w = c.clientWidth; h = c.clientHeight; c.width = w * r; c.height = h * r; g.setTransform(r, 0, 0, r, 0, 0); draw(); };
  async function load() {
    try {
      const r = await fetch('media/motion.bin'); if (!r.ok) throw 0;
      data = new Int16Array(await r.arrayBuffer()); sel.value = 2; choose(2); msg.hidden = true; draw(); start();
    } catch { msg.textContent = 'The motion data could not be loaded. The download below still works.'; }
  }
  const start = () => { if (data && seen) { last = performance.now(); requestAnimationFrame(tick); } };
  let asked = false;
  new IntersectionObserver(es => { const s = es[0].isIntersecting; if (s && !seen) { seen = true; if (!asked) { asked = true; load(); } else start(); } else if (!s) seen = false; }, { rootMargin: '200px' }).observe(c);
  new ResizeObserver(size).observe(c);
  sel.onchange = () => { choose(+sel.value); draw(); };
  btn.onclick = () => { playing = !playing; label(); };
  seek.oninput = () => { if (!data) return; playing = false; label(); t = Math.min(seek.value / 1000, .9999) * clip.f / clip.fps; draw(); };
  let drag;
  c.onpointerdown = e => { drag = [e.clientX, e.clientY]; c.setPointerCapture(e.pointerId); };
  c.onpointermove = e => { if (!drag) return; yaw -= (e.clientX - drag[0]) * .008; pitch = Math.max(-.2, Math.min(1.4, pitch + (e.clientY - drag[1]) * .006)); drag = [e.clientX, e.clientY]; draw(); };
  c.onpointerup = c.onpointercancel = () => { drag = null; };
  c.onkeydown = e => { const d = { ArrowLeft: [.1, 0], ArrowRight: [-.1, 0], ArrowUp: [0, .08], ArrowDown: [0, -.08] }[e.key]; if (!d) return; e.preventDefault(); yaw += d[0]; pitch = Math.max(-.2, Math.min(1.4, pitch + d[1])); draw(); };
  label();
})();
