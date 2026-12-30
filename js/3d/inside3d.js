/* The inside of the building, to walk through. Loaded with the 3D view.
   Plan units are metres as in tools/building-model.py: x right, y into the building from the road, z up.
   Furniture is copied from the video; the plan is worked out from the windows and doors. */
window.Inside3D = (T, ask, hasKitchen) => {
  const cache = {}, PI = Math.PI, col = h => new T.Color(h).convertSRGBToLinear();
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // small painted textures
  const paint = (w, h, f, rx = 1, ry = 1) => { const c = document.createElement('canvas'); c.width = w; c.height = h; seed = 7; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t; };
  const fill = (g, w, h, c) => { g.fillStyle = c; g.fillRect(0, 0, w, h); };
  const grain = (base, dark, light, n = 90) => (g, w, h) => { fill(g, w, h, base); for (let i = 0; i < n; i++) { g.strokeStyle = i % 2 ? dark : light; g.globalAlpha = .12 + rnd() * .22; g.lineWidth = .6 + rnd() * 3; const y = rnd() * h, a = rnd() * 9; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * .3, y + a, w * .6, y - a, w, y + a / 2); g.stroke(); } g.globalAlpha = 1; };
  const veins = (base, vein, joint, n) => (g, w, h) => { fill(g, w, h, base); for (let i = 0; i < n; i++) { g.strokeStyle = vein; g.globalAlpha = .35 + rnd() * .6; g.lineWidth = .7 + rnd() * 2.4; let x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (rnd() - .25) * w * .16; y += (rnd() - .5) * h * .12; g.lineTo(x, y); } g.stroke(); } g.globalAlpha = 1; if (joint) { g.strokeStyle = joint; g.lineWidth = 3; g.strokeRect(0, 0, w, h); } };
  const M = {}, mat = (n, c, o = {}) => M[n] || (M[n] = new T.MeshStandardMaterial(Object.assign({ color: col(c), roughness: .75, metalness: 0 }, o)));
  const tex = (n, make, o = {}) => M[n] || (M[n] = new T.MeshStandardMaterial(Object.assign({ map: make(), roughness: .6 }, o)));
  const cream = () => mat('cream', '#F1E4C6', { roughness: .95 }), white = () => mat('white', '#F6F5F1', { roughness: .4 }), black = () => mat('black', '#101112', { roughness: .35 }), steel = () => mat('steel', '#B9BDC0', { roughness: .3, metalness: .5 });
  const cherry = () => tex('cherry', () => paint(512, 256, grain('#A8431B', '#5E1D08', '#D0683A')), { roughness: .28 });
  const oak = () => tex('oak', () => paint(512, 256, grain('#C39A5E', '#8A6330', '#E3C48E')), { roughness: .5 });
  const oakUp = () => tex('oakUp', () => { const t = paint(512, 256, grain('#A8794A', '#6D4621', '#C99C68')); t.rotation = PI / 2; return t; }, { roughness: .55 });
  const floor = () => tex('floor', () => paint(512, 512, veins('#0D0F12', '#EFE4CE', '#4A4F57', 11), 5, 5), { roughness: .22 });
  const marble = () => tex('marble', () => paint(512, 256, veins('#ECE7DC', '#6F665A', null, 12)), { roughness: .3 });
  const tile = () => tex('tile', () => paint(512, 512, (g, w, h) => { fill(g, w, h, '#F1E8D6'); for (let r = 0; r < 16; r++) for (let c = 0; c < 4; c++) { g.fillStyle = '#E4D8C0'; g.fillRect(0, r * 32, w, 2); g.fillStyle = '#6E5C4A'; g.fillRect(c * 128 + (r % 2 ? 64 : 0) + 14, r * 32 + 15, 84, 5); } }, 2, 1.7), { roughness: .35 });
  const curtain = () => tex('curtain', () => paint(512, 64, (g, w, h) => { fill(g, w, h, '#3A1A14'); for (let i = 0; i < 70; i++) { g.globalAlpha = .55; g.fillStyle = ['#7A2C1B', '#22100E', '#9A4526', '#5B2318'][i % 4]; g.fillRect(rnd() * w, 0, 3 + rnd() * 9, h); } g.globalAlpha = 1; }), { side: T.DoubleSide, roughness: .7 });
  const quilt = () => tex('quilt', () => paint(512, 512, (g, w, h) => { fill(g, w, h, '#F3F0F1'); for (let i = 0; i < 70; i++) { const x = rnd() * w, y = rnd() * h; g.fillStyle = ['#CDBFC6', '#B9B4C4', '#DCCFCB', '#A9ACB8'][i % 4]; g.globalAlpha = .5; for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(x + rnd() * 26, y + rnd() * 26, 5 + rnd() * 6, 2.5 + rnd() * 3, rnd() * 3, 0, 7); g.fill(); } } g.globalAlpha = 1; }), { roughness: .95 });
  const door = c => mat('door' + c, c, { roughness: .35 }), glow = () => mat('glow', '#FFFFFF', { emissive: col('#F4F8FF'), emissiveIntensity: .75 });


  let into; // the group being filled
  const add = (geo, m, x, y, z, o = {}) => { const q = new T.Mesh(geo, m); q.position.set(x, y, z); if (o.r) q.rotation.set(...o.r); if (o.s) q.scale.set(...o.s); q.castShadow = o.cast !== false; q.receiveShadow = true; into.add(q); return q; };
  const box = (x0, x1, y0, y1, z0, z1, m, o) => add(new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, o);
  // a rounded cushion-like box
  const soft = (x, y, z, w, h, d, m, o) => { const g = new T.SphereGeometry(1, 28, 18), p = g.attributes.position, f = v => Math.sign(v) * Math.pow(Math.abs(v), .42); for (let i = 0; i < p.count; i++) p.setXYZ(i, f(p.getX(i)) * w / 2, f(p.getY(i)) * h / 2, f(p.getZ(i)) * d / 2); g.computeVertexNormals(); return add(g, m, x, y, z, o); };
  const cyl = (x, y, z, r, h, m, o, r2 = r) => add(new T.CylinderGeometry(r2, r, h, 24), m, x, y, z, o);
  const tube = (pts, r, m) => add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), 40, r, 6), m, 0, 0, 0);
  // window grille with scrolls, in the plane x = X
  const grilleX = (X, y0, y1, z0, z1) => { const m = black(); for (let z = z0; z <= z1 + .01; z += (z1 - z0) / 6) box(X - .012, X + .012, y0, y1, z - .012, z + .012, m); for (const y of [y0, (y0 + y1) / 2, y1]) box(X - .012, X + .012, y - .012, y + .012, z0, z1, m); for (const y of [y0 + (y1 - y0) * .25, y0 + (y1 - y0) * .75]) for (let i = 0; i < 6; i++) { const c = z0 + (z1 - z0) * (i + .5) / 6, pts = []; for (let k = 0; k <= 22; k++) { const a = k * .42, r = .1 * (1 - k / 26); pts.push([X, y + r * Math.sin(a) * (i % 2 ? 1 : -1) * 1.3, c + r * Math.cos(a)]); } tube(pts, .01, m); } };
  const drape = (len, h) => { const g = new T.PlaneGeometry(len, h, 160, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, .05 * Math.sin(p.getX(i) * 34)); g.computeVertexNormals(); return g; };
  const carved = (x0, x1, h, z, c, s = 1) => { const m = door(c), t = door('#5B3A22'); box(x0, x1, 0, h, z, z + .05 * s, m); for (const [a, b] of [[.12, .42], [.5, .92]]) { box(x0 + .14, x1 - .14, h * a, h * b, z + .04 * s, z + .075 * s, t); box(x0 + .2, x1 - .2, h * a + .07, h * b - .07, z + .06 * s, z + .1 * s, m); } box(x1 - .1, x1 - .06, h * .4, h * .52, z + .05 * s, z + .09 * s, steel()); box(x1 - .2, x1 - .06, h * .47, h * .485, z + .09 * s, z + .13 * s, steel()); };

  // join everything in a group that shares a material, so a whole room draws quickly
  const merge = (g, cast) => {
    g.updateMatrixWorld(true); const by = new Map(), inv = g.matrixWorld.clone().invert(), out = new T.Group();
    g.traverse(q => { if (!q.isMesh) return; const k = q.geometry.index ? q.geometry.toNonIndexed() : q.geometry.clone(); k.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, q.matrixWorld)); const e = by.get(q.material) || by.set(q.material, []).get(q.material); e.push(k); });
    for (const [m, L] of by) { const n = L.reduce((a, k) => a + k.attributes.position.count, 0), G = new T.BufferGeometry(); for (const [name, c] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = new Float32Array(n * c); let o = 0; for (const k of L) { a.set(k.attributes[name].array, o); o += k.attributes[name].array.length; } G.setAttribute(name, new T.BufferAttribute(a, c)); } const q = new T.Mesh(G, m); q.castShadow = cast && !m.transparent; q.receiveShadow = true; out.add(q); }
    return out;
  };
  const H = 3.4;
  // ---- furniture, each in its own space: x right, y up, back wall at -d/2, viewer at +d/2 ----
  function bedroom(w, d, k) {
    const g = into = new T.Group(), Z = -d / 2, X = w / 2, z = d / 2;
    add(drape(1.9, 1.85), curtain(), -.35, 1.85, Z + .12); box(-1.4, .7, 2.78, 2.81, Z + .1, Z + .13, steel());
    soft(.1, .5, Z + .1, 2.15, 1.05, .12, oak()); soft(.1, .74, Z + .17, 1.95, .34, .06, mat('pad', '#B98B3E'));
    if (d > 4) { add(drape(2.1, 2.72), curtain(), X - .12, 1.4, Z + 2.65, { r: [0, PI / 2, 0] }); box(X - .14, X - .11, 2.76, 2.79, Z + 1.5, Z + 3.8, steel()); }
    soft(X - .12, 2.35, Z + .85, .24, .3, .86, white()); box(X - .25, X - .2, 2.22, 2.24, Z + .48, Z + 1.22, mat('vent', '#8d9296'));
    box(-X, -X + .62, 0, 2.2, Z, Z + 1.15, oakUp()); box(-X + .62, -X + .63, .04, 2.16, Z + .57, Z + .58, black()); for (const q of [.5, .65]) box(-X + .63, -X + .65, .95, 1.2, Z + q, Z + q + .02, steel());
    box(-.92, 1.12, 0, .38, Z + .2, Z + 2.35, oak()); soft(.1, .5, Z + 1.28, 2.02, .32, 2.12, white()); soft(.1, .57, Z + 1.45, 2.2, .3, 1.85, quilt());
    for (const [x, q, r] of [[-.5, .5, .1], [.12, .56, -.08], [.72, .48, .12]]) soft(x, .84, Z + q, .66, .2, .46, quilt(), { r: [-.42, r, 0] });
    box(1.3, 1.75, 0, .5, Z + .06, Z + .46, oakUp()); soft(1.52, .54, Z + .26, .34, .07, .24, white());
    const fx = -X + .32, fz = Z + 1.55; cyl(fx, .03, fz, .2, .05, white()); cyl(fx, .5, fz, .035, .95, white()); cyl(fx, 1.08, fz, .1, .16, white(), { r: [PI / 2, 0, 0] });
    add(new T.TorusGeometry(.24, .012, 6, 40), white(), fx + .06, 1.08, fz + .12, { r: [0, .5, 0] }); for (let i = 0; i < 12; i++) add(new T.BoxGeometry(.47, .005, .005), white(), fx + .06, 1.08, fz + .135, { r: [0, .5, i * PI / 12] }); for (let i = 0; i < 3; i++) add(new T.CircleGeometry(.2, 12, i * 2.09, .9), mat('blade', '#DDE3E6', { side: T.DoubleSide }), fx + .06, 1.08, fz + .11, { r: [0, .5, 0] });
    // the wall you come in by: television, mirror, dressing table and the green door
    const b = -X + (k ? 2.42 : 1.05); if (!k) for (let i = 0; i < 5; i++) box(b + i * .05, b + .03 + i * .05, 0, 3.1, z - .05, z, mat('slat', '#8D7A68'));
    const t = b + (k ? 0 : .3), scr = tex('tv', () => paint(256, 144, (c, W, V) => { const q = c.createLinearGradient(0, 0, W, V); q.addColorStop(0, '#0E2A47'); q.addColorStop(1, '#1D5E86'); c.fillStyle = q; c.fillRect(0, 0, W, V); ['#E08A3C', '#C24A6A', '#4FA3D1', '#7A5BC0', '#59B58A'].forEach((e, i) => { c.fillStyle = e; c.fillRect(26 + i * 45, 94, 38, 26); }); c.fillStyle = '#DDE7F0'; c.fillRect(26, 22, 86, 52); }), { emissive: col('#335577'), emissiveIntensity: .35 });
    box(t, t + 1.2, 1.15, 1.85, z - .07, z - .02, black()); add(new T.PlaneGeometry(1.14, .64), scr, t + .6, 1.5, z - .075, { r: [0, PI, 0] });
    box(t, t + 1.3, .28, .5, z - .34, z, mat('unit', '#CFC2AE')); for (let i = 0; i < 26; i++) box(t + .02 + i * .05, t + .045 + i * .05, .29, .47, z - .37, z - .34, mat('slat', '#8D7A68'));
    box(t + 1.3, t + 2.2, .6, .76, z - .45, z, mat('vanity', '#DADDE8', { roughness: .3 })); box(t + 1.45, t + 2.1, .82, 2.5, z - .03, z, mat('mirror', '#B9C6CC', { roughness: .06, metalness: .55 }));
    if (!k) { carved(t + 2.32, t + 3.0, 2.1, z - .01, '#16211F', -1); }
    // tub chair
    const cx = X - .52, cz = z - .95, shell = [[.3, .06], [.38, .1], [.42, .45], [.44, .78], [.41, .84], [.36, .8], [.33, .45], [.3, .3]].map(p => new T.Vector2(...p));
    add(new T.LatheGeometry(shell, 40, -PI / 2 + .8, 2 * PI - 1.6), mat('chair', '#F2EFE8', { side: T.DoubleSide, roughness: .9 }), cx, 0, cz); cyl(cx, .24, cz, .33, .36, mat('chair', '#F2EFE8')); soft(cx - .03, .45, cz, .64, .14, .62, white());
    return merge(g, true);
  }
  function kitchen() {
    const w = 2.9, d = 2.09, h = 3.2, Z = -d / 2, X = w / 2, g = into = new T.Group(), m = marble();
    box(-X - .9, X, 0, h, Z, Z + .012, tile()); box(X - .012, X, 0, h, Z, d / 2, tile()); box(.02, .05, 1.35, h, Z, Z + .04, white()); for (const x of [-.06, .09]) box(x - .07, x + .07, 1.25, 1.39, Z, Z + .035, white());
    box(X - .02, X - .014, 1.15, 2.2, Z + .3, .6, glow()); grilleX(X - .04, 1.15, 2.2, Z + .3, .6);
    box(-X, X, .84, .92, Z, Z + .62, m); box(-X, -X + .1, 0, .84, Z, Z + .6, m); box(0, .12, 0, .84, Z, Z + .6, m); box(X - .62, X, .84, .92, Z + .62, .62, m); box(X - .62, X - .54, 0, .84, .54, .62, m);
    box(X - .54, X - .06, .925, .94, Z + .72, .5, steel()); box(X - .48, X - .12, .93, .945, Z + .82, .15, mat('bowl', '#6F7578', { roughness: .3, metalness: .4 })); tube([[X - .08, .92, -.1], [X - .08, 1.2, -.1], [X - .17, 1.27, -.1], [X - .25, 1.17, -.1]], .014, steel());
    box(-.85, -.3, .92, 1.25, Z + .1, Z + .48, white()); box(-.82, -.42, .95, 1.22, Z + .48, Z + .49, black()); box(-.66, -.54, 1.03, 1.12, Z + .49, Z + .492, mat('food', '#D9822B')); for (const y of [1.0, 1.13]) cyl(-.355, y, Z + .49, .025, .02, steel(), { r: [PI / 2, 0, 0] });
    cyl(-1.14, 1.01, Z + .3, .11, .18, black(), {}, .085); cyl(-1.14, 1.22, Z + .3, .07, .25, mat('jar', '#DCE6EA', { transparent: true, opacity: .5, roughness: .1 }), {}, .09); cyl(-1.14, 1.37, Z + .3, .085, .05, black());
    box(.2, .78, .92, .99, Z + .14, Z + .48, black()); for (const x of [.35, .63]) { add(new T.TorusGeometry(.075, .012, 6, 24), steel(), x, 1.0, Z + .31, { r: [PI / 2, 0, 0] }); for (let i = 0; i < 2; i++) add(new T.BoxGeometry(.2, .012, .012), black(), x, 1.015, Z + .31, { r: [0, i * PI / 2 + .4, 0] }); }
    tube([[.2, .96, Z + .4], [.1, .95, Z + .6], [.08, .8, Z + .68], [.1, .4, Z + .68], [.18, .1, Z + .66]], .013, mat('hose', '#1F9A5A'));
    box(-1.05, -.45, .02, .74, Z + .05, Z + .55, mat('fridge', '#7F868B', { roughness: .35, metalness: .3 })); box(-.98, -.95, .3, .6, Z + .55, Z + .58, steel()); cyl(.32, .16, Z + .42, .13, .3, mat('bucket', '#C23A3A'), {}, .15);
    return merge(g, true);
  }
  function reception() { // looking at the logo wall: x -1.6..1.6, wall at z 0, desk in front
    const g = into = new T.Group(), a = -1.62, w = 3.24, h = 3.2;
    box(a, a + w, 0, h, 0, .02, black()); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) box(a + i * w / 4 + .01, a + (i + 1) * w / 4 - .01, j * h / 4 + .01, (j + 1) * h / 4 - .01, .02, .045, cherry());
    const t = new T.TextureLoader().load('img/logo.png', ask); t.encoding = T.sRGBEncoding; t.anisotropy = 8; add(new T.PlaneGeometry(1.6, 1.55), mat('logo', '#FFFFFF', { map: t, transparent: true, roughness: .4 }), -.2, 2.1, .06);
    box(-1.3, 1.3, 0, .98, 1.6, 1.72, oak()); box(-1.3, -1.18, 0, .98, 1.05, 1.72, oak()); box(1.18, 1.3, 0, .98, 1.05, 1.72, oak()); box(-1.36, 1.36, .98, 1.04, 1.0, 1.78, white());
    box(-.02, .46, 1.04, 1.06, 1.2, 1.5, black()); add(new T.BoxGeometry(.48, .32, .015), black(), .22, 1.2, 1.53, { r: [.22, 0, 0] });
    box(-1.0, -.72, 1.04, 1.09, 1.35, 1.51, oak()); for (let i = 0; i < 14; i++) cyl(-.86 + .045 * Math.cos(i * 1.7) * (i % 3 / 2), 1.19 + .05 * Math.sin(i * 1.7), 1.43 + .04 * Math.cos(i), .011, .34, oakUp(), { r: [0, 0, PI / 2 - .5] });
    soft(.22, .5, .72, .52, .12, .5, black()); soft(.22, .9, .48, .5, .72, .1, black()); cyl(.22, .25, .72, .03, .45, steel()); for (let i = 0; i < 5; i++) add(new T.BoxGeometry(.3, .04, .05), black(), .22 + .14 * Math.cos(i * 1.257), .05, .72 + .14 * Math.sin(i * 1.257), { r: [0, -i * 1.257, 0] });
    return merge(g, true);
  }

  // ---- the building ----
  const S = new T.Scene(), floors = [], stairs = new T.Group(); S.add(stairs);
  const P = (x0, x1, y0, y1, z0, z1, m, o) => box(x0, x1, z0, z1, -y1, -y0, m, o);
  const wallM = () => mat('wall', '#F1E4C6', { roughness: .95 });
  // a wall along x or y, with openings [from, to, bottom, top]
  function wall(ax, c, a, b, holes = [], m = wallM(), t = .16, top = H) {
    const put = (p, q, z0, z1) => { if (q - p > .005 && z1 - z0 > .005) ax == 'x' ? P(p, q, c - t / 2, c + t / 2, z0, z1, m) : P(c - t / 2, c + t / 2, p, q, z0, z1, m); };
    let at = a; for (const [p, q, z0, z1] of holes.slice().sort((u, v) => u[0] - v[0])) { put(at, p, 0, top); put(p, q, 0, z0); put(p, q, z1, top); at = q; } put(at, b, 0, top);
  }
  const frame = (ax, c, [a, b, z0, z1], m, w = .07, t = .24) => { const p = (u, v, e, f) => ax == 'x' ? P(u, v, c - t / 2, c + t / 2, e, f, m) : P(c - t / 2, c + t / 2, u, v, e, f, m); p(a - w, a, z0 ? z0 - w : 0, z1 + w); p(b, b + w, z0 ? z0 - w : 0, z1 + w); p(a, b, z1, z1 + w); if (z0) p(a, b, z0 - w, z0); };
  const pane = (ax, c, [a, b, z0, z1], split) => { const g = mat('glass', '#BFE0D2', { transparent: true, opacity: .16, roughness: .1 }); frame(ax, c, [a, b, z0, z1], white()); const n = split == 'h' ? [[a, b, (z0 + z1) / 2 - .02, (z0 + z1) / 2 + .02]] : [[(a + b) / 2 - .02, (a + b) / 2 + .02, z0, z1]]; for (const [u, v, e, f] of [[a, b, z0, z1], ...n]) { const m = u == a && v == b && e == z0 && f == z1 ? g : white(); ax == 'x' ? P(u, v, c - .01, c + .01, e, f, m) : P(c - .01, c + .01, u, v, e, f, m); } };
  const sheet = (x0, x1, y0, y1, z, m, up) => { const w = x1 - x0, d = y1 - y0, g = new T.PlaneGeometry(w, d), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w / 4.6, u.getY(i) * d / 4.6); add(g, m, (x0 + x1) / 2, z, -(y0 + y1) / 2, { r: [up ? -PI / 2 : PI / 2, 0, 0] }); };
  const ceilM = () => mat('ceil', '#FBFAF6', { roughness: 1, emissive: col('#FBFAF6'), emissiveIntensity: .22 });
  // kitchens you can walk into: there is space beside the back middle room for one on the left (back left room, or else the middle one) and one on the right
  const isKit = (f, p) => p == 2 || p == 4 ? hasKitchen(f, p) : p == 3 && hasKitchen(f, 3) && !hasKitchen(f, 2);
  const doorWood = '#2A1710';
  const place = (g, f, x, y, rot, mir) => { g.position.set(x, f * H, -y); g.rotation.y = rot; g.scale.x = mir ? -1 : 1; return g; };
  const XL = -5, XR = 5, Y1 = 1.93, Y2 = 12.32, YS = 7.3;
  // each room: centre, size, and how its own space sits in the plan (right = where its x points)
  const ROOM = [
    { cx: -7.6, cy: (Y1 + YS - .08) / 2, w: YS - .08 - Y1, d: 5.04, rot: PI / 2, mir: 1, in: -1 }, { cx: 7.78, cy: (Y1 + YS - .08) / 2, w: YS - .08 - Y1, d: 5.4, rot: -PI / 2, mir: 0, in: 1 },
    { cx: -7.6, cy: (YS + .08 + Y2) / 2, w: Y2 - YS - .08, d: 5.04, rot: PI / 2, mir: 0, in: -1 }, { cx: 0, cy: (8.48 + Y2) / 2, w: 5.34, d: Y2 - 8.48, rot: 0, mir: 0, in: 0 },
    { cx: 7.78, cy: (YS + .08 + Y2) / 2, w: Y2 - YS - .08, d: 5.4, rot: -PI / 2, mir: 1, in: 1 }];
  const toPlan = (r, x, z) => { if (r.mir) x = -x; const c = Math.cos(r.rot), s = Math.sin(r.rot); return [r.cx + x * c + z * s, r.cy - (-x * s + z * c)]; };
  const DOOR = [[XL, 6.8], [XR, 6.8], [XL, 7.8], [-2.12, 8.4], [XR, 7.8]];
  const cacheF = {};
  const furn = (p, k) => { const r = ROOM[p], key = [r.w.toFixed(2), r.d.toFixed(2), k].join(); const g = cacheF[key] || (cacheF[key] = bedroom(r.w, r.d, k)); return g.clone(); };

  function floorPlan(f) {
    const g = into = new T.Group(), D1 = [6.4, 7.2, 0, 2.15], D2 = [7.4, 8.2, 0, 2.15], KD = [8.8, 9.65, 0, 2.15], k = p => isKit(f, p), wood = door(doorWood), drk = floor();
    const doors = (ax, c, h) => frame(ax, c, h, wood, .08);
    // front of the building
    const TL = [[-4.45, -3.8, .55, 2.6], [-2.95, -2.3, .55, 2.6]], main = [-1.72, -.4, 0, 2.4], bw = [1.0, 2.15, 1.35, 2.35], sm = [3.5, 4.45, 1.45, 2.4], rw = [.62, 1.2, 1.6, 2.3];
    wall('x', .15, -5, -2.05, f ? TL : []); if (f) TL.forEach(h => pane('x', .15, h, 'h')); wall('x', .15, 2.3, 5, [sm]); pane('x', .15, sm); P(-2.05, 2.3, .07, .23, 2.95, H, wallM());
    for (const x of [-4.92, 4.92]) { wall('y', x, .1, 1.95, [rw]); pane('y', x, rw); }
    wall('y', -2.13, .15, 2.1); wall('y', 2.38, .15, 2.1); wall('x', 2.08, -2.2, 2.45, [main, bw]); doors('x', 2.08, main); pane('x', 2.08, bw);
    if (!f) for (let i = 0; i <= 6; i++) { P(1.0 + i * 1.15 / 6 - .01, 1.0 + i * 1.15 / 6 + .01, 2.17, 2.19, 1.35, 2.35, black()); if (i < 6) for (const v of [1.6, 2.1]) { const pts = []; for (let q = 0; q <= 22; q++) { const a = q * .42, r = .08 * (1 - q / 26); pts.push([1.0 + (i + .5) * 1.15 / 6 + r * Math.cos(a), v + r * 1.3 * Math.sin(a), -2.18]); } tube(pts, .008, black()); } }
    if (f) { P(-1.72, -.4, 2.05, 2.11, 0, 2.4, wood); for (const u of [-1.6, -1.0]) for (const v of [.25, 1.3]) P(u, u + .45, 2.11, 2.13, v, v + .85, door('#5B3A22')); P(-.55, -.5, 2.11, 2.17, 1.02, 1.05, steel()); }
    else P(-1.78, -1.72, .85, 2.05, 0, 2.4, wood); // front door, standing open
    // walls between the rooms and the walkway
    for (const [x, a, b] of [[XL, 0, 2], [XR, 1, 4]]) { const h = [D1, D2]; if (k(b)) h.push(KD); wall('y', x, 1.7, 12.4, h); h.forEach(q => doors('y', x, q)); }
    for (const [a, b] of [[-10.2, XL], [XR, 10.56]]) { wall('x', YS, a, b); wall('x', 1.85, a, b); }
    wall('y', -10.2, 1.8, 12.4); wall('y', 10.56, 1.8, 12.4); wall('x', 12.4, -10.2, 10.6);
    wall('x', 8.4, XL, XR, [[-2.55, -1.7, 0, 2.15]]); doors('x', 8.4, [-2.55, -1.7, 0, 2.15]);
    const KH = k(3) ? [KD] : []; wall('y', -2.75, 8.4, 12.4, KH); KH.forEach(q => doors('y', -2.75, q)); wall('y', 2.75, 8.4, 12.4);
    // stairs on the left of the entrance
    wall('x', 6.36, XL, -2.07); wall('y', -2.15, 2.1, 6.4, [[2.2, 3.1, 0, 2.4]]);
    // walkway on the right: behind the logo wall downstairs, open upstairs
    if (!f) { wall('y', 2.33, 2.1, 5.45); }
    // floors and ceilings, leaving the stairwell open
    const R = [[-10.2, XL, 1.85, 12.4], [XR, 10.56, 1.85, 12.4], [XL, XR, 6.36, 12.4], [-2.15, 5, .1, 6.36], [XL, -2.15, .1, 3.15]], well = [XL, -2.15, 3.15, 6.36];
    for (const [a, b, c, d] of R.concat(f ? [] : [well])) sheet(a, b, c, d, 0, drk, 1); for (const [a, b, c, d] of R.concat(f == 2 ? [well] : [])) sheet(a, b, c, d, 3.2, ceilM(), 0);
    if (f) P(XL, -2.15, 3.1, 3.15, -.2, 0, wallM());
    // skirting tiles and ceiling lights
    const sk = mat('tileb', '#16181B', { roughness: .25 }); P(XL, -2.6, 8.3, 8.32, 0, .12, sk); P(-1.62, XR, 8.3, 8.32, 0, .12, sk); P(-4.9, -2.07, 6.44, 6.46, 0, .12, sk);
    for (const [x, y] of [[-3.8, 7.35], [-1.2, 7.35], [1.6, 7.35], [4, 7.35], [-1, 4], [1, 4], [3.6, 4], [3.6, 1.2], [-3.6, 1.6], [-8.6, 3.4], [-6.4, 5.6], [8.8, 3.4], [6.6, 5.6], [-8.6, 9], [-6.4, 11], [8.8, 9], [6.6, 11], [-1.2, 11], [1.4, 9.4]]) add(new T.CylinderGeometry(.09, .09, .02, 20), glow(), x, 3.19, -y);
    // open door leaves, folded back inside the rooms
    for (const [x, s] of [[XL, -1], [XR, 1]]) for (const y of [6.4, 8.2]) P(Math.min(x + s * .1, x + s * .88), Math.max(x + s * .1, x + s * .88), y - .03, y + .03, 0, 2.12, wood);
    P(-2.6, -2.55, 8.5, 9.3, 0, 2.12, wood);
    const shell = merge(g, false), out = new T.Group(); out.add(shell);
    for (let p = 0; p < 5; p++) out.add(place(furn(p, k(p) && p != 3), 0, ROOM[p].cx, ROOM[p].cy, ROOM[p].rot, ROOM[p].mir));
    if (k(3)) out.add(place(kitchen(), 0, -3.875, Y2 - 1.45, PI / 2)); if (k(4)) out.add(place(kitchen(), 0, 3.875, Y2 - 1.45, PI / 2)); if (k(2)) out.add(place(kitchen(), 0, -3.875, Y2 - 1.45, -PI / 2, 1));
    if (!f) out.add(place(reception(), 0, 2.25, 3.78, -PI / 2));
    else { into = new T.Group(); for (const y of [4.2, 5.3]) { soft(4.45, .42, -y, .62, .2, .66, white()); soft(4.72, .72, -y, .16, .6, .66, white()); box(4.2, 4.7, 0, .34, -y - .28, -y + .28, oak()); } cyl(4.5, .2, -1.0, .17, .4, black(), {}, .22); for (let i = 0; i < 14; i++) add(new T.SphereGeometry(.2, 8, 6), mat('leaf', '#2F6B3C'), 4.5 + .16 * Math.cos(i * 2.4), .7 + i * .045, -1.0 + .16 * Math.sin(i * 2.4), { s: [.32, 1.2, .32], r: [Math.sin(i * 2.4) * .7, 0, -Math.cos(i * 2.4) * .7] }); out.add(merge(into, true)); }
    out.position.y = f * H; return out;
  }
  // ---- stairs: up towards the back, turn, and back towards the front ----
  const YA = 3.15, GO = .255, N = 9, YB = YA + N * GO, RI = H / 2 / N;
  (() => {
    const g = into = new T.Group(), beige = mat('beige', '#D9C7AE', { roughness: .3 }), blk = mat('tileb', '#16181B', { roughness: .25 }), grey = mat('greyt', '#4A4E52', { roughness: .3 }), hand = mat('rail', '#0F2A3A', { roughness: .2 });
    const flight = (x0, x1, y0, s, z) => { for (let i = 0; i < N; i++) { const a = y0 + s * i * GO, b = a + s * GO, t = z + (i + 1) * RI, xm = (x0 + x1) / 2; for (const [u, v, m] of [[x0, xm, i % 2 ? blk : beige], [xm, x1, i % 2 ? beige : blk]]) { P(u, v, Math.min(a, b), Math.max(a, b), z ? t - .34 : Math.max(0, t - .34), t - .03, m); P(u, v, Math.min(a, b) - (s > 0 ? .02 : 0), Math.max(a, b) + (s < 0 ? .02 : 0), t - .03, t, m == beige ? white() : grey); } } };
    const rail = (x, y0, z0, y1, z1) => { const A = new T.Vector3(x, z0 + .95, -y0), B = new T.Vector3(x, z1 + .95, -y1), q = add(new T.CylinderGeometry(.03, .03, A.distanceTo(B), 12), hand, 0, 0, 0); q.position.copy(A).add(B).multiplyScalar(.5); q.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), B.clone().sub(A).normalize()); const n = Math.round(Math.abs(y1 - y0) / .13) || 10; for (let i = 0; i < n; i++) { const t = (i + .5) / n, y = y0 + (y1 - y0) * t, z = z0 + (z1 - z0) * t; cyl(x, z + .47, -y, .011, .94, black()); if (i % 7 == 3) for (const s of [-1, 1]) { const p = []; for (let e = 0; e < 20; e++) { const a = e * .42, r = .08 * (1 - e / 24); p.push([x, z + .5 + r * Math.sin(a) * s, -y + s * .05 + r * Math.cos(a) * s]); } tube(p, .01, steel()); } } };
    for (const f of [0, 1]) { const z = f * H;
      flight(-4.92, -3.6, YA, 1, z); P(-4.92, -2.23, YB, 6.28, z + H / 2 - .18, z + H / 2, beige); flight(-3.5, -2.23, YB, -1, z + H / 2);
      rail(-3.58, YA, z, YB, z + H / 2); rail(-3.52, YB, z + H / 2, YA, z + H); cyl(-3.55, z + .52, -YA + .06, .07, 1.04, black()); add(new T.SphereGeometry(.095, 24, 16), mat('ball', '#7A4426', { roughness: .4 }), -3.55, z + 1.12, -YA + .06); cyl(-3.55, z + H / 2 + .5, -YB, .05, 1.0, black()); }
    const top = 2 * H; for (let i = 0; i <= 12; i++) cyl(-4.9 + i * .11, top + .47, -YA + .05, .011, .94, black()); add(new T.CylinderGeometry(.03, .03, 1.36, 12), hand, -4.22, top + .95, -YA + .05, { r: [0, 0, PI / 2] });
    stairs.add(merge(g, true));
  })();
  S.add(new T.HemisphereLight(0xffffff, 0xcdb89a, .78)); const lamp = new T.DirectionalLight(0xfff2e0, .42); lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); Object.assign(lamp.shadow.camera, { left: -12, right: 12, top: 9, bottom: -9, near: .5, far: 12 }); lamp.shadow.bias = -.002; lamp.shadow.normalBias = .02; S.add(lamp, lamp.target);
  const side = new T.DirectionalLight(0xffffff, .16); side.position.set(-6, 1, 9); S.add(side);

  // ---- where you can walk: [x0, x1, y0, y1, height or slope, name] ----
  const areas = [], A = (x0, x1, y0, y1, z, n, r) => areas.push({ x0, x1, y0, y1, z: typeof z == 'function' ? z : () => z, n, r });
  for (const q of [[-14, 18, -14, -10], [10.9, 13.7, -13, -8], [6.8, 14, -8.4, -.6], [-12.4, 1.1, -8.4, -3.5], [-6.4, 14, -5.2, -.6], [-12.2, -9.3, -8.4, .9], [-6.4, -5.4, -1, 1.2], [5.4, 14, -1, 1.2], [11.4, 14, -8.4, 13], [-11.9, -10.8, -4, 13]]) A(...q, 0, 'Yard');
  A(-1.65, -.5, -1, 2.6, 0, 'Entrance');
  const FL = ['ground floor', 'first floor', 'second floor'], NAME = ['Reception', 'Walkway, first floor', 'Walkway, second floor'];
  for (let f = 0; f < 3; f++) { const z = f * H, n = NAME[f];
    A(-1.85, f ? 3.9 : .15, 2.35, 8.1, z, n); if (f) { A(2.7, 4.6, .5, 3.5, z, n); } else A(2.65, 4.6, .5, 8.1, z, 'Walkway, ground floor');
    A(-4.7, 4.7, 6.65, 8.1, z, f ? n : 'Walkway, ground floor'); A(-2.7, -1.7, 2.4, 2.9, z, n); A(-4.65, -2.4, .5, YA, z, 'Stairs, ' + FL[f]);
    if (f < 2) { A(-4.6, -3.85, YA, YB, (x, y) => z + H / 2 * (y - YA) / (YB - YA), 'Stairs'); A(-4.6, -2.45, YB, 6.05, z + H / 2, 'Stairs'); A(-3.25, -2.45, YA, YB, (x, y) => z + H / 2 + H / 2 * (YB - y) / (YB - YA), 'Stairs'); }
    for (let p = 0; p < 5; p++) { const r = ROOM[p], no = 101 + f * 5 + p, L = (a, b, c, d) => { const [u, v] = [toPlan(r, a, c), toPlan(r, b, d)]; A(Math.min(u[0], v[0]), Math.max(u[0], v[0]), Math.min(u[1], v[1]), Math.max(u[1], v[1]), z, 'Room ' + no, no); };
      L(-r.w / 2 + .3, r.w / 2 - 1.15, -r.d / 2 + 2.6, r.d / 2 - .55); L(1.35, r.w / 2 - .35, -r.d / 2 + .75, r.d / 2 - 1.5);
      const [x, y] = DOOR[p]; if (p == 3) A(-2.4, -1.85, 7.9, 9.3, z, 'Room ' + no, no); else A(Math.min(x - r.in * .5, x + r.in * 1), Math.max(x - r.in * .5, x + r.in * 1), y - .22, y + .22, z, 'Room ' + no, no); }
    if (isKit(f, 2)) { A(-5.95, -4.4, 9, 9.45, z, 'Kitchen', 103 + f * 5); A(-4.7, -3.75, 8.75, 11.4, z, 'Kitchen', 103 + f * 5); }
    if (isKit(f, 4)) { A(4.2, 5.95, 9, 9.45, z, 'Kitchen', 105 + f * 5); A(3.75, 4.7, 8.75, 11.4, z, 'Kitchen', 105 + f * 5); }
    if (isKit(f, 3)) { A(-3.5, -1.9, 9, 9.45, z, 'Kitchen', 104 + f * 5); A(-3.95, -3.0, 8.75, 11.4, z, 'Kitchen', 104 + f * 5); }
  }
  const at = (x, y, z) => { let b = null, h = .5; for (const a of areas) if (x >= a.x0 && x <= a.x1 && y >= a.y0 && y <= a.y1) { const q = Math.abs(a.z(x, y) - z); if (q < h - .001 || b && q < h + .001 && a.r && !b.r) { b = a; h = q; } } return b; };
  // walk in a straight line as far as possible; returns the last free point
  const line = (p, q) => { const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / .08)); let z = p[2], last = p; for (let i = 1; i <= n; i++) { const x = p[0] + (q[0] - p[0]) * i / n, y = p[1] + (q[1] - p[1]) * i / n, a = at(x, y, z); if (!a) return { ok: false, p: last }; z = a.z(x, y); last = [x, y, z]; } return { ok: q[2] === undefined || Math.abs(z - q[2]) < .5, p: last }; };
  // signposts for the guided walk
  const nodes = {}, link = {}, J = (a, b) => { link[a].push(b); link[b].push(a); }, K = (n, x, y, z) => { nodes[n] = [x, y, z]; link[n] = []; };
  K('gate', 12.3, -12, 0); K('in', 12.3, -6.5, 0); K('yard', 7.6, -3.4, 0); K('front', -1.06, -2.4, 0); K('h0', -1.06, 2.55, 0); J('gate', 'in'); J('in', 'yard'); J('yard', 'front'); J('front', 'h0');
  const view = {}; // destination -> [node, look-at point]
  for (let f = 0; f < 3; f++) { const z = f * H; if (f) K('h' + f, -1.06, 2.65, z); K('s' + f, -2.75, 2.65, z); K('sa' + f, -4.2, 2.8, z); K('c' + f, -1.0, 7.4, z); K('cl' + f, -4.3, 7.35, z); K('cr' + f, 4.3, 7.35, z); K('cm' + f, -2.12, 7.6, z); J('h' + f, 's' + f); J('s' + f, 'sa' + f); J('h' + f, 'c' + f); J('c' + f, 'cr' + f); J('c' + f, 'cm' + f); J('cm' + f, 'cl' + f); }
  for (let f = 0; f < 2; f++) { const z = f * H; K('a' + f, -4.2, YB, z + H / 2); K('m' + f, -4.2, 5.85, z + H / 2); K('n' + f, -2.85, 5.85, z + H / 2); K('b' + f, -2.85, YB, z + H / 2); K('e' + f, -2.85, 3.0, z + H); J('sa' + f, 'a' + f); J('a' + f, 'm' + f); J('m' + f, 'n' + f); J('n' + f, 'b' + f); J('b' + f, 'e' + f); J('e' + f, 's' + (f + 1)); J('e' + f, 'sa' + (f + 1)); }
  for (let f = 0; f < 3; f++) for (let p = 0; p < 5; p++) { const r = ROOM[p], no = 101 + f * 5 + p, z = f * H, [x, y] = DOOR[p], L = (a, b) => toPlan(r, a, b), i = p == 3 ? [x, 9.2 + 1.9] : [x + r.in * .9, y];
    K('d' + no, x - r.in * .45, p == 3 ? 7.95 : y, z); const e = L(-r.w / 2 + (p == 3 ? .5 : .45), p == 3 ? r.d / 2 - .7 : r.d / 2 - .85); K('r' + no, ...(p == 3 ? [-2.12, 9.1] : e), z); const v = L(-r.w / 2 + 1.0, r.d / 2 - .6); K('v' + no, ...v, z); J('d' + no, 'r' + no); J('r' + no, 'v' + no); J('d' + no, p == 3 ? 'cm' + f : (p == 0 || p == 2 ? 'cl' : 'cr') + f); view[no] = ['v' + no, [...L(.75, -r.d / 2 + .9), z + .95]]; }
  K('rec', -1.7, 4.4, 0); J('rec', 'h0'); J('rec', 'c0'); view.reception = ['rec', [2.2, 3.85, 1.45]]; view.gate = ['gate', [2, 0, 4.2]]; view.stairs = ['sa0', [-4.0, 5.4, 1.5]]; K('w1', 3.6, 2.2, H); J('w1', 'c1'); view.walkway = ['w1', [3.9, 0, H + 1.6]];
  for (const f of [2, 1, 0]) if (isKit(f, 4)) { const z = f * H, n = s => s + f; K(n('kd'), 4.45, 9.22, z); K(n('ki'), 4.35, 9.35, z); K(n('kr'), 5.7, 9.22, z); J(n('kd'), n('kr')); J(n('kd'), n('ki')); J(n('kr'), 'v' + (105 + f * 5)); view.kitchen = [n('ki'), [3.2, 11.6, z + 1.1]]; }
  const route = (p, to) => { // nearest signpost you can walk straight to, then the shortest way
    const D = {}, prev = {}, todo = new Set(Object.keys(nodes)); for (const n in nodes) { const q = nodes[n], w = Math.hypot(q[0] - p[0], q[1] - p[1]); D[n] = w < 14 && line(p, q).ok ? w : 1e9; }
    while (todo.size) { let b = null; for (const n of todo) if (b === null || D[n] < D[b]) b = n; todo.delete(b); if (b == to || D[b] >= 1e9) break; for (const m of link[b]) { const u = nodes[b], v = nodes[m], w = D[b] + Math.hypot(u[0] - v[0], u[1] - v[1], u[2] - v[2]); if (w < D[m]) { D[m] = w; prev[m] = b; } } }
    if (D[to] >= 1e9) return null; const out = []; for (let n = to; n; n = prev[n]) out.unshift(nodes[n]); return out; };
  let cur = -1;
  return {
    scene: S, at, line, route, view, nodes, link, H,
    door: no => { const i = no - 101, p = i % 5; return [DOOR[p][0], DOOR[p][1], (i / 5 | 0) * H, ROOM[p].in]; },
    // show only the floor you are on; returns true when the picture changed
    level(z, inWell) { const f = Math.max(0, Math.min(2, Math.round((z - .4) / H))), key = f + (inWell ? 'w' : ''); if (key === cur) return false; cur = key; for (let i = 0; i < 3; i++) { const on = i == f || inWell && Math.abs(i - z / H) < 1.2; if (on && !floors[i]) S.add(floors[i] = floorPlan(i)); if (floors[i]) floors[i].visible = on; } lamp.position.set(-1.5, f * H + 8, -5); lamp.target.position.set(0, f * H, -7); return true; }
  };
};
