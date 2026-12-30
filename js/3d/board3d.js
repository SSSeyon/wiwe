/* The turning 3D building, and the walk through it. Loaded only when someone switches to 3D (js/building.js does that).
   A room is known here by its slot: 101 + floor x 5 + position (0 to 4), whatever number the app gives it.
   Units are metres: x right, y up, z towards the road. The model is made by tools/building-model.py. */
window.Board3D = (() => {
  const LIB = 'js/3d/three.min.js';
  const F = 3.4, BACK = -12.55, SIDE = 10.75, LEFT = -10.35;
  // Where each room can be seen from: [x, height in the storey, z, facing x, facing z]
  const SPOTS = [
    [[-7.95, 1.9, -1.6, 0, 1], [LEFT, 2.1, -4.3, -1, 0]],
    [[8.05, 1.9, -1.6, 0, 1], [SIDE, 2.1, -4.3, 1, 0]],
    [[-7, 2.1, BACK, 0, -1], [LEFT, 2.1, -10.2, -1, 0]],
    [[.2, 2.1, BACK, 0, -1]],
    [[7.4, 2.1, BACK, 0, -1], [SIDE, 2.1, -10.2, 1, 0]]
  ];
  let size, inside, house = [], gate = [], land, place = 'compound', T, scene, cam, ren, box, layer, turn = .15, goal = .15, tilt = .5, zoom = 1, zgoal = 1, raf = 0, rooms = [], tags = {}, ready;
  const script = u => new Promise((ok, no) => { if (window.THREE) return ok(); const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = no; document.head.append(s); });
  const ints = (b, K) => { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return new K(u.buffer); };
  function material(n, hex) {
    const m = new T.MeshStandardMaterial({ color: new T.Color(n == 'roof' ? '#5E4048' : hex).convertSRGBToLinear(), roughness: /pane|solar/.test(n) ? .3 : .85, metalness: 0, flatShading: true, side: T.DoubleSide });
    if (n == 'lamp') m.emissive = new T.Color(0x8a6a3a);
    if (n == 'roof') m.onBeforeCompile = s => {          // rows of roof tiles, drawn by height
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <color_fragment>', '#include <color_fragment>\nfloat rw=fract(vW.y/.27);diffuseColor.rgb*=mix(.5,1.15,smoothstep(0.,.22,rw))*(1.-.18*rw);');
    };
    return m;
  }
  async function start(el, tagLayer, kitchens) {
    box = el; layer = tagLayer;
    const [, r] = await Promise.all([script(LIB), fetch('js/3d/model.json')]); if (!r.ok) throw Error('model');
    const parts = await r.json(); T = window.THREE; inside = Inside3D(T, ask, kitchens);
    ren = new T.WebGLRenderer({ antialias: true, alpha: true }); ren.setPixelRatio(Math.min(2, devicePixelRatio)); ren.outputEncoding = T.sRGBEncoding;
    ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap; ren.shadowMap.autoUpdate = false; ren.autoClear = false;
    box.prepend(ren.domElement); scene = new T.Scene(); cam = new T.PerspectiveCamera(24, 1, 1, 200);
    for (const p of parts) {
      const g = new T.BufferGeometry(), q = ints(p.p, Int16Array), a = new Float32Array(q.length); for (let i = 0; i < q.length; i++) a[i] = q[i] / 1600;
      g.setAttribute('position', new T.BufferAttribute(a, 3)); g.setIndex(new T.BufferAttribute(ints(p.i, Uint32Array), 1));
      const m = new T.Mesh(g, material(p.n, p.c)); m.castShadow = !/lamp|flower|silver/.test(p.n); m.receiveShadow = true; scene.add(m); if (p.w == 'h') house.push(m); if (p.w == 'g') gate.push(m);
    }
    const yard = new T.Mesh(new T.CircleGeometry(27, 72), new T.MeshStandardMaterial({ color: new T.Color('#D3C6AE').convertSRGBToLinear(), roughness: 1 }));
    yard.rotation.x = -Math.PI / 2; yard.position.set(1.5, -.03, -2.5); yard.receiveShadow = true; scene.add(yard);
    land = new T.Mesh(new T.CircleGeometry(260, 48), yard.material); land.rotation.x = -Math.PI / 2; land.position.y = -.06; land.visible = false; scene.add(land);
    scene.add(new T.HemisphereLight(0xdfeeff, 0xa89a84, .58));
    const sun = new T.DirectionalLight(0xfff0d8, .72); sun.position.set(-22, 32, 26); sun.target.position.set(0, 4, -5); scene.add(sun, sun.target);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 24, bottom: -24, near: 1, far: 100 }); sun.shadow.bias = -.0012; sun.shadow.normalBias = .03;
    ren.shadowMap.needsUpdate = true;
    // drag to turn; a straight up-and-down swipe still scrolls the page
    const pts = new Map(); let gap = 0;
    box.addEventListener('wheel', e => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoomBy(e.deltaY < 0 ? 1.12 : .89); } }, { passive: false });
    box.addEventListener('pointerdown', e => { pts.set(e.pointerId, e); gap = 0; });
    addEventListener('pointermove', e => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, e); if (pts.size == 2) { const [a, b] = [...pts.values()], g = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (gap && place == 'compound') zoomBy(g / gap); gap = g; x0 = null; moved = 9; } });
    for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { pts.delete(e.pointerId); gap = 0; });
    let x0 = null, y0, moved = 0;
    box.addEventListener('pointerdown', e => { if (e.target.closest('.wb3-v,.wb3-p,.wb3-z')) return; x0 = e.clientX; y0 = e.clientY; moved = 0; });
    addEventListener('pointermove', e => { if (x0 === null) return; const dx = e.clientX - x0; moved += Math.abs(dx) + (place == 'walk' ? Math.abs(e.clientY - y0) : 0);
      if (place == 'walk') { const k = 1.5 / box.clientHeight; me.yaw -= dx * k; me.pitch = Math.max(-1, Math.min(.9, me.pitch + (e.clientY - y0) * k)); me.look = null; x0 = e.clientX; y0 = e.clientY; ask(); return; }
      goal -= dx * .009; turn = goal; if (e.pointerType == 'mouse') tilt = Math.max(.1, Math.min(1.1, tilt + (e.clientY - y0) * .005)); x0 = e.clientX; y0 = e.clientY; ask(); });
    for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => x0 = null);
    box.addEventListener('click', e => { if (moved > 6) { e.stopPropagation(); moved = 0; return; } if (place == 'walk' && !e.target.closest('button')) tapFloor(e); }, true);
    addEventListener('keydown', e => { if (place != 'walk' || box.hidden || /SELECT|INPUT|TEXTAREA/.test(e.target.tagName) || !box.isConnected || document.body.classList.contains('modal-open') || e.ctrlKey || e.metaKey || e.altKey) return; const k = KEYS[e.key]; if (k) { e.preventDefault(); held[k] = 1; stop(); ask(); } });
    addEventListener('keyup', e => { const k = KEYS[e.key]; if (k) held[k] = 0; });
    addEventListener('blur', () => { for (const k in held) held[k] = 0; });
    new ResizeObserver(ask).observe(box);
  }
  const ask = () => { if (!raf) raf = requestAnimationFrame(draw); };
  function draw() {
    raf = 0; const w = box.clientWidth, h = box.clientHeight; if (!w || box.hidden) return;
    const d = goal - turn; if (Math.abs(d) > .002) { turn += matchMedia('(prefers-reduced-motion:reduce)').matches ? d : d * .16; ask(); }
    if (size != w + 'x' + h) { size = w + 'x' + h; ren.setSize(w, h); }
    const dz = zgoal - zoom; if (Math.abs(dz) > .004) { zoom += dz * .2; ask(); }
    if (place == 'walk') return walk(w, h);
    cam.fov = 24; cam.near = 1; cam.far = 200;
    // zoomed out: the whole compound; zoomed in: the building fills the view
    const k = Math.max(0, Math.min(1, (zoom - 1) / .7)), R = 85 / zoom, cx = 1.4 * (1 - k), cy = 2.6 + 2.6 * k, cz = -2.6 - 2.6 * k; cam.aspect = w / h; cam.position.set(cx + R * Math.sin(turn) * Math.cos(tilt), cy + R * Math.sin(tilt), cz + R * Math.cos(turn) * Math.cos(tilt)); cam.lookAt(cx, cy, cz); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    ren.clear(); ren.render(scene, cam);
    const v = new T.Vector3(), put = [];
    for (const r of rooms) {
      let best = null, top = -9;
      for (const s of SPOTS[r.p]) { const y = r.f * F + s[1], dx = cam.position.x - s[0], dz = cam.position.z - s[2], f = (dx * s[3] + dz * s[4]) / Math.hypot(dx, dz) + (best ? 0 : .12); if (f > top) { top = f; best = [s[0], y, s[2]]; } }
      v.set(...best); const far = v.distanceTo(cam.position); v.project(cam);
      put.push({ t: tags[r.no], far, seen: top > .22, x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h, k: Math.min(1.1, Math.pow(76 / far, .55) * .92) * (top > .22 ? 1 : .85) });
    }
    // nearest first: a card that would sit on top of a nearer one shows only its number
    put.sort((a, b) => b.seen - a.seen || a.far - b.far);
    const hit = (a, b) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2;
    put.forEach((c, i) => {
      const cw = w / 100; c.w = (c.seen ? c.t.dataset.w * cw : 8.5 * cw) * c.k; c.h = (c.seen ? 9.4 : 5) * cw * c.k;
      const near = put.slice(0, i).filter(b => b.seen), tight = c.seen && near.some(b => hit(c, b));
      if (tight) { c.w = 10 * cw * c.k; c.h = 5.8 * cw * c.k; }
      // keep it on screen, clear of the buttons
      if (c.seen) { c.y = Math.max(c.h / 2 + 4, Math.min(h - 58 - c.h / 2, c.y)); c.x = Math.max(c.w / 2 + 3, Math.min(w - c.w / 2 - (c.y < 122 + c.h / 2 ? 60 : 3), c.x)); }
      // still covered: slide it sideways, away from the nearer card
      let d = 0; if (c.seen) for (let n = 0; n < 8; n++) { const b = near.find(b => hit(c, b)); if (!b) break; d = d || (c.x < b.x && b.x - (b.w + c.w) / 2 > c.w / 2 || b.x + (b.w + c.w) / 2 > w - c.w / 2 ? -1 : 1); c.x = b.x + d * ((b.w + c.w) / 2 + 1); }
      c.t.classList.toggle('num', tight); c.t.classList.toggle('far', !c.seen);
      c.t.style.transform = `translate(-50%,-50%) translate(${c.x}px,${c.y}px) scale(${c.k})`; c.t.style.zIndex = (c.seen ? 500 : 100) - i;
    });
  }

  // ---- walking ----
  const EYE = 1.6, KEYS = { ArrowUp: 'f', w: 'f', ArrowDown: 'b', s: 'b', ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r' }, held = { f: 0, b: 0, l: 0, r: 0 };
  const me = { x: 12.3, y: -12, z: 0, yaw: 0, pitch: 0, look: null }, calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
  let path = [], tour = [], wait = 0, last = 0, says = () => {}, spot = '';
  const stop = () => { path = []; tour = []; wait = 0; me.look = null; };
  const near = a => Math.atan2(Math.sin(a), Math.cos(a));
  function send(to) { // walk to a named place
    const v = inside.view[to], p = inside.route([me.x, me.y, me.z], v[0]); if (!p) { const q = inside.nodes[v[0]]; Object.assign(me, { x: q[0], y: q[1], z: q[2] }); path = []; }
    else path = p.map(q => q.slice()); me.look = v[1]; if (calm()) arrive(); ask(); }
  function arrive() { const q = path.pop(); path = []; if (q) Object.assign(me, { x: q[0], y: q[1], z: q[2] }); if (me.look) { const l = me.look; me.yaw = Math.atan2(l[0] - me.x, l[1] - me.y); me.pitch = Math.atan2(l[2] - me.z - EYE, Math.hypot(l[0] - me.x, l[1] - me.y)); me.look = null; } if (tour.length) wait = 1.6; }
  function tapFloor(e) {
    const b = box.getBoundingClientRect(), v = new T.Vector3((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2, .5).unproject(cam).sub(cam.position); if (v.y > -.02) return;
    const k = -EYE / v.y, d = Math.min(1, 9 / Math.hypot(v.x * k, v.z * k)), q = inside.line([me.x, me.y, me.z], [me.x + v.x * k * d, me.y - v.z * k * d]).p; stop(); path = [q]; ask(); }
  function step(dt) {
    const out = me.z < .3 && me.y < 0, sp = (out ? 6 : 2.9) * dt, turnTo = (a, p, k) => { const d = near(a - me.yaw), q = p - me.pitch; me.yaw += d * k; me.pitch += q * k; return Math.abs(d) + Math.abs(q); };
    let busy = false; const k = 1 - Math.exp(-dt * 5);
    if (path.length) {
      let left = sp; while (path.length && left > 0) { const q = path[0], d = Math.hypot(q[0] - me.x, q[1] - me.y); if (d <= left) { me.x = q[0]; me.y = q[1]; if (q.length > 2) me.z = q[2]; path.shift(); left -= d; } else { me.x += (q[0] - me.x) / d * left; me.y += (q[1] - me.y) / d * left; const a = inside.at(me.x, me.y, me.z); if (a) me.z = a.z(me.x, me.y); left = 0; } }
      if (path.length) { // look a little way ahead along the path
        let q = path[0], d = Math.hypot(q[0] - me.x, q[1] - me.y); if (d < .7 && path[1]) { const n = path[1], t = 1 - d / .7; q = [q[0] + (n[0] - q[0]) * t, q[1] + (n[1] - q[1]) * t]; } if (Math.hypot(q[0] - me.x, q[1] - me.y) > .15) turnTo(Math.atan2(q[0] - me.x, q[1] - me.y), 0, k); }
      busy = true; if (!path.length && tour.length && !me.look) wait = 1.6;
    } else if (me.look) { const l = me.look, r = turnTo(Math.atan2(l[0] - me.x, l[1] - me.y), Math.atan2(l[2] - me.z - EYE, Math.hypot(l[0] - me.x, l[1] - me.y)), k * .8); busy = true; if (r < .02) { me.look = null; if (tour.length) wait = 1.6; } }
    else if (wait > 0) { wait -= dt; busy = true; if (wait <= 0 && tour.length) send(tour.shift()); }
    if (held.l || held.r) { me.yaw += (held.r - held.l) * 1.7 * dt; busy = true; }
    const go = held.f - held.b; if (go) { busy = true; const n = go * (out ? 4.2 : 2.3) * dt, tx = me.x + Math.sin(me.yaw) * n, ty = me.y + Math.cos(me.yaw) * n;
      // slide along a wall rather than stopping dead
      for (const [x, y] of [[tx, ty], [tx, me.y], [me.x, ty]]) { const a = inside.at(x, y, me.z); if (a) { me.x = x; me.y = y; me.z = a.z(x, y); break; } } }
    return busy;
  }
  function walk(w, h) {
    const now = performance.now(), dt = last ? Math.min(.06, (now - last) / 1000) : .016; const busy = step(dt); last = busy ? now : 0;
    const a = inside.at(me.x, me.y, me.z), name = a ? a.n : '', indoors = me.y > .3 && me.x > -10.3 && me.x < 10.7 && me.y < 12.5 && name != 'Yard';
    cam.fov = w < h ? 78 : 66; cam.near = .06; cam.far = 320; cam.aspect = w / h; cam.position.set(me.x, me.z + EYE, -me.y); cam.rotation.set(me.pitch, -me.yaw, 0, 'YXZ'); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    for (const m of house) m.visible = !indoors; ren.clear(); ren.render(scene, cam); for (const m of house) m.visible = true;
    if (indoors) { if (inside.level(me.z, /^Stairs/.test(name))) ren.shadowMap.needsUpdate = true; ren.clearDepth(); ren.render(inside.scene, cam); }
    // room cards stand over their own doors, only where you could see the door
    const v = new T.Vector3(), here = a && a.r;
    for (const q of rooms) { const t = tags[q.no], [x, y, z, side] = inside.door(q.no), px = side ? x - side * .12 : x, py = side ? y : 8.3; let on = indoors && !here && Math.abs(z - me.z) < .5; if (on) { v.set(px, z + 1.75, -py); const far = v.distanceTo(cam.position); v.project(cam); on = far < 11 && v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < .95 && inside.line([me.x, me.y, me.z], side ? [px - side * .3, py] : [px, 8.05]).ok; if (on) { const k = Math.max(.75, Math.min(1.5, 4.2 / far)); t.classList.remove('num', 'far'); t.style.transform = `translate(-50%,-50%) translate(${(v.x + 1) / 2 * w}px,${(1 - v.y) / 2 * h}px) scale(${k})`; t.style.zIndex = 500 - Math.round(far * 10); } } t.hidden = !on; }
    const sig = name + '|' + (here || '') + '|' + (tour.length ? 1 : 0); if (sig !== spot) { spot = sig; says(name, here, !!tour.length || wait > 0); }
    if (busy) ask();
  }
  const zoomBy = f => { zgoal = Math.max(1, Math.min(2.4, zgoal * f)); ask(); };
  return {
    zoomBy,
    show(el, tagLayer, kitchens) { ready = ready || start(el, tagLayer, kitchens).catch(e => { ready = null; throw e; }); return ready; },
    rooms(list, html) { rooms = list; layer.innerHTML = list.map(html).join(''); tags = {}; layer.querySelectorAll('[data-o]').forEach(b => { tags[b.dataset.o] = b; b.dataset.w = Math.max(10, 4 + 1.62 * (b.querySelector('span') ? b.querySelector('span').textContent.length : 0)); }); ask(); },
    face(a) { goal = turn + Math.atan2(Math.sin(a - turn), Math.cos(a - turn)); ask(); }, ask,
    go(name, say) { says = say || says; place = name; const wk = name == 'walk'; stop(); land.visible = wk; for (const m of gate) m.position.x = wk ? -3.7 : 0; for (const m of house) m.visible = true; ren.shadowMap.needsUpdate = true; for (const k in tags) tags[k].hidden = false; spot = ''; if (wk) Object.assign(me, { x: 12.3, y: -12, z: 0, yaw: -.5, pitch: .05 }); else { turn = goal = .15; tilt = .5; zoom = zgoal = 1; } ask(); },
    send(to) { stop(); send(to); },
    tour(list) { stop(); if (list) { tour = list.slice(); send(tour.shift()); } spot = ''; ask(); },
    hold(k, on) { if (on) stop(); held[k] = on ? 1 : 0; ask(); },
    me, plan: () => inside,
    set(a, z) { turn = goal = a; zoom = zgoal = z; draw(); }
  };
})();
