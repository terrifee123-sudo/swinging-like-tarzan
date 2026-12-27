// Reference motion as a translucent green G1, in the style of the mjlab motion viewer. Plain WebGL, no libraries.
(() => {
  const M = window.GHOST, c = document.getElementById('mv'), msg = document.getElementById('mv-msg');
  const btn = document.getElementById('mv-play'), slow = document.getElementById('mv-slow'), seek = document.getElementById('mv-seek'), track = seek.parentNode, phases = document.getElementById('mv-phases'), tabs = document.getElementById('mv-clips');
  const gl = c.getContext('webgl', { antialias: true, stencil: true, alpha: false });
  if (!gl) { msg.textContent = 'This viewer needs WebGL. The clips can still be downloaded below.'; return; }
  const GREEN = [.5, .7, .5], BG = [242 / 255, 243 / 255, 245 / 255], F = 7;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw gl.getShaderInfoLog(o); return o; };
  const P = gl.createProgram();
  gl.attachShader(P, sh(gl.VERTEX_SHADER, `attribute vec3 p,n;uniform mat4 V;uniform vec4 q;uniform vec3 t;uniform float s,flat_;varying vec3 N;
    vec3 rot(vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
    void main(){vec3 w=rot(p*s)+t;N=rot(n);if(flat_>.5){w.xy+=w.z*vec2(.14,.18);w.z=.002;}gl_Position=V*vec4(w,1.);}`));
  gl.attachShader(P, sh(gl.FRAGMENT_SHADER, `precision mediump float;varying vec3 N;uniform vec4 col;uniform float lit;
    void main(){vec3 n=normalize(N);float d=.62+.56*max(dot(n,normalize(vec3(-.30,-.62,.80))),0.)+.18*max(dot(n,normalize(vec3(.75,-.55,.10))),0.);gl_FragColor=vec4(col.rgb*mix(1.,d,lit)*col.a,col.a);}`));
  gl.linkProgram(P); gl.useProgram(P);
  const u = {}; for (const k of ['V', 'q', 't', 's', 'flat_', 'col', 'lit']) u[k] = gl.getUniformLocation(P, k);
  const ap = gl.getAttribLocation(P, 'p'), an = gl.getAttribLocation(P, 'n'); gl.enableVertexAttribArray(ap); gl.enableVertexAttribArray(an);
  const buf = (t, d) => { const b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, d, gl.STATIC_DRAW); return b; };

  // Rack: nine bars, two rails, four posts.
  function rods(list) {
    const v = [], n = [], ix = [], K = 20;
    for (const [a, b, r] of list) {
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d), z = d.map(x => x / L), e = Math.abs(z[2]) > .9 ? [1, 0, 0] : [0, 0, 1];
      const cr = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]; let x = cr(e, z); const l = Math.hypot(...x); x = x.map(k => k / l); const y = cr(z, x), o = v.length / 3;
      for (let i = 0; i < K; i++) { const A = i / K * 2 * Math.PI, m = x.map((k, j) => k * Math.cos(A) + y[j] * Math.sin(A)); for (const q of [a, b]) { v.push(q[0] + m[0] * r, q[1] + m[1] * r, q[2] + m[2] * r); n.push(...m); } }
      for (let i = 0; i < K; i++) { const p = o + 2 * i, q = o + 2 * ((i + 1) % K); ix.push(p, q, p + 1, p + 1, q, q + 1); }
    }
    return { v: buf(gl.ARRAY_BUFFER, new Float32Array(v)), n: buf(gl.ARRAY_BUFFER, new Float32Array(n)), i: buf(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix)), ni: ix.length };
  }
  const z = M.bz, x0 = M.bx[0] - .15, x1 = M.bx.at(-1) + .15;
  const bars = rods(M.bx.map(x => [[x, -.33, z], [x, .33, z], .0165]));
  const frame = rods([[[x0, -.33, z], [x1, -.33, z], .03], [[x0, .33, z], [x1, .33, z], .03], ...[x0, x1].flatMap(x => [-.33, .33].map(y => [[x, y, 0], [x, y, z], .03]))]);

  let parts, pose, clip = 0, t = 0, playing = !matchMedia('(prefers-reduced-motion: reduce)').matches, rate = 1, az = -72, el = 8, visible = false, last = 0, w = 1, h = 1;
  function draw(o, type) {
    gl.bindBuffer(gl.ARRAY_BUFFER, o.v); gl.vertexAttribPointer(ap, 3, type ? gl.SHORT : gl.FLOAT, false, type ? 6 : 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, o.n); gl.vertexAttribPointer(an, 3, type ? gl.BYTE : gl.FLOAT, !!type, type ? 4 : 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, o.i); gl.drawElements(gl.TRIANGLES, o.ni, gl.UNSIGNED_SHORT, 0);
  }
  function camera() {
    const a = az * Math.PI / 180, e = el * Math.PI / 180, asp = w / h, fov = 24 * Math.PI / 180, tgt = [asp > 1 ? .52 : .34, 0, 1.0], D = asp > 1 ? 4.55 : 5.2;
    const f = [-Math.cos(e) * Math.cos(a), -Math.cos(e) * Math.sin(a), -Math.sin(e)], eye = tgt.map((v, i) => v - f[i] * D), r = [-Math.sin(a), Math.cos(a), 0], U = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2], n = .5, F2 = 20, k = 1 / Math.tan(fov / 2), A = (F2 + n) / (n - F2), B = 2 * F2 * n / (n - F2), tz = dot(f, eye), out = new Float32Array(16);
    for (let i = 0; i < 3; i++) { out[i * 4] = k / asp * r[i]; out[i * 4 + 1] = k * U[i]; out[i * 4 + 2] = -A * f[i]; out[i * 4 + 3] = f[i]; }
    out[12] = -k / asp * dot(r, eye); out[13] = -k * dot(U, eye); out[14] = A * tz + B; out[15] = -tz; return { V: out, f, eye };
  }
  function render() {
    const C = M.clips[clip], x = Math.min(C.f - 1.001, t * C.fps), i = Math.floor(x), m = x - i, n = parts.length, cam = camera(), T = [], Q = [];
    for (let k = 0; k < n; k++) {
      const a = C.o + (i * n + k) * F, b = a + n * F, p = [], q = []; let s = 0;
      for (let j = 0; j < 3; j++) p.push((pose[a + j] * (1 - m) + pose[b + j] * m) / 8000);
      for (let j = 3; j < 7; j++) s += pose[a + j] * pose[b + j];
      for (let j = 3; j < 7; j++) q.push(pose[a + j] * (1 - m) + (s < 0 ? -1 : 1) * pose[b + j] * m);
      const l = Math.hypot(...q); T.push(p); Q.push([q[1] / l, q[2] / l, q[3] / l, q[0] / l]);
    }
    gl.viewport(0, 0, c.width, c.height); gl.clearColor(...BG, 1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniformMatrix4fv(u.V, false, cam.V);
    const world = () => { gl.uniform4f(u.q, 0, 0, 0, 1); gl.uniform3f(u.t, 0, 0, 0); gl.uniform1f(u.s, 1); }, body = k => { gl.uniform4f(u.q, ...Q[k]); gl.uniform3f(u.t, ...T[k]); gl.uniform1f(u.s, 1 / 20000); draw(parts[k], 1); };
    // floor shadow, each pixel darkened once
    gl.disable(gl.CULL_FACE); gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR); gl.depthMask(false); gl.uniform1f(u.flat_, 1); gl.uniform1f(u.lit, 0); gl.uniform4f(u.col, .08, .1, .12, .07);
    for (let k = 0; k < n; k++) body(k); world(); draw(bars); draw(frame);
    gl.disable(gl.STENCIL_TEST); gl.enable(gl.CULL_FACE); gl.uniform1f(u.flat_, 0); gl.uniform1f(u.lit, 1); gl.depthMask(true);
    world(); gl.uniform4f(u.col, .15, .17, .20, 1); draw(bars);
    // robot parts from far to near, so that overlapping parts show through each other
    gl.uniform4f(u.col, ...GREEN, .5);
    const depth = T.map((p, k) => { const c0 = parts[k].c, q = Q[k], cx = [q[1] * c0[2] - q[2] * c0[1] + q[3] * c0[0], q[2] * c0[0] - q[0] * c0[2] + q[3] * c0[1], q[0] * c0[1] - q[1] * c0[0] + q[3] * c0[2]], g = [c0[0] + 2 * (q[1] * cx[2] - q[2] * cx[1]) + p[0], c0[1] + 2 * (q[2] * cx[0] - q[0] * cx[2]) + p[1], c0[2] + 2 * (q[0] * cx[1] - q[1] * cx[0]) + p[2]]; return [g.reduce((s, v, j) => s + (v - cam.eye[j]) * cam.f[j], 0), k]; }).sort((a, b) => b[0] - a[0]);
    depth.forEach(([, k]) => body(k));
    gl.depthMask(false); world(); gl.uniform4f(u.col, .62, .65, .69, .55); draw(frame); gl.depthMask(true);
    track.style.setProperty('--p', x / (C.f - 1) * 100 + '%'); if (document.activeElement !== seek || playing) seek.value = x / (C.f - 1) * 1000;
    [...phases.children].forEach((e, k) => e.classList.toggle('on', i >= C.ph[k][0] && (k === C.ph.length - 1 || i < C.ph[k + 1][0])));
  }
  const dur = () => (M.clips[clip].f - 1) / M.clips[clip].fps;
  function tick(now) { if (!playing || !visible || !parts) { last = 0; return; } if (last) { t += Math.min(.1, (now - last) / 1000) * rate; if (t > dur() + .5) t = 0; } last = now; render(); requestAnimationFrame(tick); }
  const redraw = () => { if (parts && !(playing && visible)) render(); };
  const go = () => { btn.classList.toggle('paused', !playing); btn.setAttribute('aria-label', playing ? 'Pause' : 'Play'); if (playing && visible) { last = 0; requestAnimationFrame(tick); } };
  function choose(k) {
    clip = k; t = 0; [...tabs.children].forEach((b, i) => b.setAttribute('aria-pressed', i === k));
    const C = M.clips[k], ph = C.ph = C.ph.length > 4 && C.ph[1][0] < 3 ? [[0, C.ph[1][1]], ...C.ph.slice(2)] : C.ph;
    phases.replaceChildren(...ph.map(([s, n], i) => { const e = document.createElement('span'); e.textContent = n; e.style.flex = (i + 1 < ph.length ? ph[i + 1][0] : C.f - 1) - s; return e; })); redraw();
  }
  M.clips.forEach((C, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = C.n; b.onclick = () => choose(i); tabs.append(b); });
  btn.onclick = () => { if (!playing && t >= dur()) t = 0; playing = !playing; go(); };
  slow.onclick = () => { rate = rate === 1 ? .5 : 1; slow.setAttribute('aria-pressed', rate !== 1); };
  seek.oninput = () => { playing = false; go(); t = seek.value / 1000 * dur(); render(); };
  let drag = null;
  c.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY, az, el]; c.setPointerCapture(e.pointerId); });
  c.addEventListener('pointermove', e => { if (!drag) return; az = drag[2] - (e.clientX - drag[0]) * .35; el = Math.max(-8, Math.min(75, drag[3] + (e.clientY - drag[1]) * .3)); redraw(); });
  for (const k of ['pointerup', 'pointercancel']) c.addEventListener(k, () => { drag = null; });
  c.addEventListener('keydown', e => { const d = { ArrowLeft: [6, 0], ArrowRight: [-6, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] }[e.key]; if (d) { e.preventDefault(); az += d[0]; el = Math.max(-8, Math.min(75, el + d[1])); redraw(); } });
  new ResizeObserver(() => { const r = Math.min(2, devicePixelRatio || 1); w = c.clientWidth; h = c.clientHeight; c.width = w * r; c.height = h * r; if (parts) render(); }).observe(c);
  let asked = false;
  new IntersectionObserver(es => {
    visible = es[0].isIntersecting;
    if (visible && !asked) {
      asked = true;
      fetch('media/ghost.bin').then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => {
        M.clips.forEach(C => { C.o = (C.o) / 2; }); pose = new Int16Array(b, 0, b.byteLength >> 1);
        parts = M.parts.map(p => { const v = new Int16Array(p.nv * 3); v.set(new Int16Array(b, p.v, p.nv * 3)); return { c: p.c, ni: p.ni, v: buf(gl.ARRAY_BUFFER, v), n: buf(gl.ARRAY_BUFFER, new Int8Array(b, p.q, p.nv * 4)), i: buf(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(b, p.i, p.ni)) }; });
        msg.hidden = true; choose(0); render(); go();
      }).catch(() => { msg.textContent = 'The motion could not be loaded. Please reload the page.'; });
    } else if (visible) go();
  }, { rootMargin: '200px' }).observe(c);
})();
