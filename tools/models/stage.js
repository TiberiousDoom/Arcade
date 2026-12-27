/* One stage: lights, floor, camera, and the machine standing on it. */
window.Stage = (canvas, opts = {}) => {
  const T = THREE, K = Kit;
  const r = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: !!opts.still });
  r.outputEncoding = T.sRGBEncoding; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = .82;
  r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.shadowMap.autoUpdate = false;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .1, 120), BG = new T.Color('#6b8784').convertSRGBToLinear();
  scene.background = BG; scene.fog = new T.Fog(BG, 22, 48);
  { // the hangar the metal reflects: big soft lamps overhead, a dark floor, a warm wall
    const e = new T.Scene(), add = (c, k, w, h, d, x, y, z) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(c).convertSRGBToLinear().multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); e.add(m); };
    add('#56696b', .55, 40, 24, 40, 0, 6, 0); add('#2a2c2b', .5, 38, .2, 38, 0, -5, 0); for (const x of [-8, 0, 8]) add('#fff4e2', 9, 2.4, .2, 16, x, 15, 0); add('#ffc48a', 2.2, .2, 9, 20, 18, 5, 0); add('#9fc4e6', 2.6, 20, 9, .2, 0, 6, -18); add('#dfe9ec', 1.8, 12, 6, .2, 6, 5, 18);
    const g = new T.PMREMGenerator(r); scene.environment = g.fromScene(e, .03).texture; g.dispose();
  }
  const key = new T.DirectionalLight(0xffe9cf, 2.7); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; key.shadow.normalBias = .02; scene.add(key, key.target);
  const cool = new T.DirectionalLight(0x9cc6ff, 1.1); scene.add(cool, cool.target); scene.add(new T.HemisphereLight(0xbfd2d6, 0x4a4238, .16));
  K.reseed(3); const floorM = new T.MeshStandardMaterial({ map: K.concrete(), roughness: .85, metalness: 0, envMapIntensity: .22 }); floorM.map.repeat.set(12, 12);
  const floor = new T.Mesh(new T.CircleGeometry(60, 64), floorM); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  /* Bake a machine into one mesh per material: hundreds of parts, a couple of
     dozen draw calls, which is what lets a phone turn it smoothly. */
  const bake = (src) => {
    src.updateMatrixWorld(true); const bins = new Map(), out = new T.Group(), I = new T.Matrix4(), W = new T.Matrix4(), N = new T.Matrix3(), v = new T.Vector3();
    src.traverse(o => { if (o.isLineSegments) { const l = o.clone(); l.matrixAutoUpdate = false; l.matrix.copy(o.matrixWorld); out.add(l); return; } if (!o.isMesh) return; const k = o.material.uuid + (o.castShadow ? 1 : 0); let b = bins.get(k); if (!b) bins.set(k, b = { m: o.material, s: o.castShadow, list: [], n: 0 }); const g = o.geometry; const c = (g.index || g.attributes.position).count; for (let i = 0; i < (o.isInstancedMesh ? o.count : 1); i++) { W.copy(o.matrixWorld); if (o.isInstancedMesh) { o.getMatrixAt(i, I); W.multiply(I); } b.list.push([g, W.clone()]); b.n += c; } });
    for (const b of bins.values()) { const P = new Float32Array(b.n * 3), Q = new Float32Array(b.n * 3), U = new Float32Array(b.n * 2); let j = 0; for (const [g, M] of b.list) { N.getNormalMatrix(M); const { position: p, normal: q, uv } = g.attributes, ix = g.index, c = (ix || p).count; for (let i = 0; i < c; i++, j++) { const a = ix ? ix.getX(i) : i; v.fromBufferAttribute(p, a).applyMatrix4(M); P[j * 3] = v.x; P[j * 3 + 1] = v.y; P[j * 3 + 2] = v.z; v.fromBufferAttribute(q, a).applyMatrix3(N).normalize(); Q[j * 3] = v.x; Q[j * 3 + 1] = v.y; Q[j * 3 + 2] = v.z; if (uv) { U[j * 2] = uv.getX(a); U[j * 2 + 1] = uv.getY(a); } } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(Q, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); const m = new T.Mesh(g, b.m); m.castShadow = b.s; m.receiveShadow = !b.m.transparent; m.renderOrder = b.m.transparent ? 2 : 0; out.add(m); }
    return out;
  };
  let model = null, R = 3, wide = 3, tall = 3; const mid = new T.Vector3(), view = { yaw: .72, tilt: .36, zoom: 1 }, stats = {};
  const show = (build, n) => {
    if (model) { scene.remove(model); model.traverse(o => o.geometry && o.geometry.dispose()); }
    K.reseed(41); const g = new T.Group(); build(g, n); model = bake(g); g.traverse(o => o.geometry && o.geometry.dispose()); scene.add(model); model.traverse(o => { if (o.material && !o.material.userData.env) { o.material.userData.env = 1; if ('envMapIntensity' in o.material) o.material.envMapIntensity = o.material.metalness > .5 ? .62 : .3; } });
    const b = new T.Box3().setFromObject(model); b.getCenter(mid); R = wide = tall = 0; const v = new T.Vector3(); for (const m of model.children) if (m.isMesh) { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i += 3) { v.fromBufferAttribute(p, i).sub(mid); const a = Math.hypot(v.x, v.z); R = Math.max(R, v.length()); wide = Math.max(wide, a); tall = Math.max(tall, Math.abs(v.y) * .94 + a * .34); } }
    key.position.set(mid.x + R * 1.5, mid.y + R * 2.6, mid.z + R * 1.7); key.target.position.copy(mid); cool.position.set(mid.x - R * 2, mid.y + R, mid.z - R * 2); cool.target.position.copy(mid); const c = key.shadow.camera; c.left = c.bottom = -R * 1.45; c.right = c.top = R * 1.45; c.near = .1; c.far = R * 7; c.updateProjectionMatrix(); r.shadowMap.needsUpdate = true; scene.fog.near = R * 6; scene.fog.far = R * 17;
    stats.parts = model.children.length; stats.tris = model.children.reduce((a, m) => a + (m.isMesh ? m.geometry.attributes.position.count / 3 : 0), 0);
  };
  const size = (w, h, dpr) => { r.setPixelRatio(dpr); r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  const draw = () => { const f = Math.tan(cam.fov * Math.PI / 360), d = (Math.max(tall / f, wide / f / cam.aspect) + wide * .45) / view.zoom, y = Math.cos(view.tilt) * d; cam.position.set(mid.x + Math.cos(view.yaw) * y, Math.max(.15, mid.y + Math.sin(view.tilt) * d), mid.z + Math.sin(view.yaw) * y); cam.lookAt(mid); r.render(scene, cam); };
  return { show, size, draw, view, stats };
};
