/* The six places, modelled with real surfaces. Everything is procedural: no downloaded assets. */
export function createKit(THREE, mergeGeometries) {
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  /* ---------- surface textures painted on canvas ---------- */
  function tex(size, paint, repeatPerUnit) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    paint(c.getContext('2d'), size);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    t.repeat.set(repeatPerUnit, repeatPerUnit);
    return t;
  }
  const shade = (hex, k) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();
  const speckle = (g, s, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '0,0,0' : '255,255,255'},${rnd() * a})`; g.fillRect(rnd() * s, rnd() * s, 2, 2); } };
  const courses = (base, mortar, rows, cols, vary) => (g, s) => {
    g.fillStyle = mortar; g.fillRect(0, 0, s, s);
    const h = s / rows, w = s / cols;
    for (let r = 0; r < rows; r++) for (let c = -1; c < cols; c++) {
      g.fillStyle = shade(base, 1 - vary / 2 + rnd() * vary);
      g.fillRect(c * w + (r % 2) * w / 2 + 1.5, r * h + 1.5, w - 3, h - 3);
    }
    speckle(g, s, 2500, .12);
  };
  const T = {
    brick: tex(256, courses('#a4533c', '#8d8178', 16, 6, .45), 1 / 5),
    stone: tex(256, courses('#d8cfbd', '#b3aa99', 8, 4, .14), 1 / 7),
    render: tex(256, (g, s) => { g.fillStyle = '#e7e6e2'; g.fillRect(0, 0, s, s); speckle(g, s, 3000, .06); g.fillStyle = 'rgba(0,0,0,.10)'; g.fillRect(0, 0, s, 2); g.fillRect(0, 0, 2, s); }, 1 / 4),
    tile: tex(256, courses('#9c2f2c', '#4a1614', 20, 14, .4), 1 / 6),
    clad: tex(256, (g, s) => { for (let i = 0; i < 16; i++) { const x = i * s / 16, gr = g.createLinearGradient(x, 0, x + s / 16, 0); gr.addColorStop(0, '#1d466f'); gr.addColorStop(.5, '#3b76ad'); gr.addColorStop(1, '#17395c'); g.fillStyle = gr; g.fillRect(x, 0, s / 16 + 1, s); } speckle(g, s, 1500, .1); }, 1 / 8),
    concrete: tex(256, (g, s) => { g.fillStyle = '#8e8d8a'; g.fillRect(0, 0, s, s); speckle(g, s, 7000, .14); }, 1 / 6),
    asphalt: tex(256, (g, s) => { g.fillStyle = '#23252b'; g.fillRect(0, 0, s, s); speckle(g, s, 9000, .16); }, 1 / 9),
    paving: tex(256, courses('#6c6a68', '#3f3e3d', 8, 8, .22), 1 / 8),
    ground: tex(512, (g, s) => { g.fillStyle = '#1b1e23'; g.fillRect(0, 0, s, s); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${40 + rnd() * 30},${52 + rnd() * 34},${44 + rnd() * 20},${rnd() * .35})`; g.beginPath(); g.arc(rnd() * s, rnd() * s, 3 + rnd() * 22, 0, 7); g.fill(); } speckle(g, s, 9000, .14); }, 1 / 60),
    /* curtain wall: colour and the lights behind it */
    curtain: tex(256, (g, s) => { g.fillStyle = '#6d7785'; g.fillRect(0, 0, s, s); for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { g.fillStyle = shade('#223348', .75 + rnd() * .6); g.fillRect(c * 32 + 2, r * 32 + 3, 28, 26); } }, 1 / 16),
    lights: null
  };
  seed = 5;
  T.lights = tex(256, (g, s) => { g.fillStyle = '#000'; g.fillRect(0, 0, s, s); for (let r = 0; r < 8; r++) { const floor = rnd() < .25; for (let c = 0; c < 8; c++) if (rnd() < (floor ? .8 : .22)) { g.fillStyle = ['#ffd58a', '#ffe7bd', '#ffc063', '#cfe2ff'][Math.floor(rnd() * 4)]; g.globalAlpha = .45 + rnd() * .55; g.fillRect(c * 32 + 3, r * 32 + 5, 26, 20); g.globalAlpha = 1; } } }, 1 / 16);

  /* ---------- materials: one set per site so each can be revealed on its own ---------- */
  /* weathering: walls darken where they meet the ground and carry faint rain streaks,
     so surfaces read as built and lived in rather than freshly rendered */
  const weather = sh => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.)).xyz; vWn = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;\nfloat wh(float p){ return fract(sin(p * 127.1) * 43758.5453); }')
      .replace('#include <map_fragment>', `#include <map_fragment>
        {
          float side = 1. - abs(vWn.y);
          float ao = mix(.42, 1., smoothstep(.25, 4.2, vWp.y));
          float lane = floor((vWp.x + vWp.z) * 1.7);
          float streak = smoothstep(.55, 1., wh(lane)) * (.55 + .45 * wh(lane + 7.)) * smoothstep(0., 1., fract(vWp.y * .045 + wh(lane + 3.)));
          float roof = abs(vWn.y) * smoothstep(.2, 1., wh(floor(vWp.x * .6) + floor(vWp.z * .6) * 31.)) * .08;
          diffuseColor.rgb *= mix(1., ao, side) * (1. - side * streak * .16) * (1. - roof);
        }`);
  };
  const std = o => { const m = new THREE.MeshStandardMaterial(o); m.onBeforeCompile = weather; m.customProgramCacheKey = () => 'weather'; return m; };
  const phys = (map, extra) => std(Object.assign({ map, bumpMap: map, bumpScale: 1.4, roughness: .86, metalness: 0 }, extra));
  function materials() {
    return {
      brick: phys(T.brick), stone: phys(T.stone, { roughness: .78 }), render: phys(T.render, { roughness: .7, bumpScale: .4 }),
      tile: phys(T.tile, { roughness: .62, bumpScale: 3 }), clad: phys(T.clad, { roughness: .38, metalness: .55, bumpScale: 2.5 }),
      concrete: phys(T.concrete), asphalt: phys(T.asphalt, { roughness: .92 }), paving: phys(T.paving),
      trim: std({ color: 0xe9e3d6, roughness: .6 }), dark: std({ color: 0x20242c, roughness: .45, metalness: .65 }),
      steel: std({ color: 0xc8151b, roughness: .34, metalness: .55 }), silver: std({ color: 0xb9c0cb, roughness: .28, metalness: .85 }),
      slate: std({ color: 0x3d5266, roughness: .32, metalness: .7 }), gold: std({ color: 0xd9a24a, roughness: .25, metalness: .9 }),
      wood: std({ color: 0x5b3423, roughness: .6 }),
      glass: std({ color: 0x2a3b52, roughness: .06, metalness: .95 }),
      curtain: std({ map: T.curtain, roughness: .08, metalness: .8, emissive: 0xffffff, emissiveMap: T.lights, emissiveIntensity: 0 }),
      lit: std({ color: 0x3a2a14, roughness: .3, emissive: 0xffb454, emissiveIntensity: 0 }),
      lit2: std({ color: 0x3a3022, roughness: .3, emissive: 0xffe1ac, emissiveIntensity: 0 }),
      cool: std({ color: 0x1c2c44, roughness: .3, emissive: 0xaed0ff, emissiveIntensity: 0 }),
      blue: std({ color: 0x005baa, roughness: .35, emissive: 0x1f7fe0, emissiveIntensity: 0 }),
      beacon: std({ color: 0x500000, emissive: 0xff2a2a, emissiveIntensity: 0 }),
      face: std({ color: 0xfff4dd, emissive: 0xffe9bd, emissiveIntensity: 0 })
    };
  }

  /* ---------- geometry helpers ---------- */
  /* texture coordinates follow real size, so a brick stays a brick on any wall */
  function worldUV(g) {
    const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)), nz = Math.abs(n.getZ(i));
      if (ny > nx && ny > nz) { uv[i * 2] = p.getX(i); uv[i * 2 + 1] = p.getZ(i); }
      else if (nx > nz) { uv[i * 2] = p.getZ(i); uv[i * 2 + 1] = p.getY(i); }
      else { uv[i * 2] = p.getX(i); uv[i * 2 + 1] = p.getY(i); }
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return g;
  }

  function Builder() {
    const bins = {};
    const add = (mat, g) => { const n = g.index ? g.toNonIndexed() : g; n.clearGroups(); (bins[mat] = bins[mat] || []).push(worldUV(n)); };
    const B = {
      add,
      box(mat, x, y, z, w, h, d, ry) { const g = new THREE.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); g.translate(x, y + h / 2, z); add(mat, g); },
      cyl(mat, x, y, z, r1, r2, h, seg) { const g = new THREE.CylinderGeometry(r1, r2, h, seg || 20); g.translate(x, y + h / 2, z); add(mat, g); },
      extrude(mat, pts, depth, x, y, z, ry) {
        const s = new THREE.Shape(); pts.forEach((p, i) => i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])); s.closePath();
        const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }); g.translate(0, 0, -depth / 2); if (ry) g.rotateY(ry); g.translate(x, y, z); add(mat, g);
      },
      gable(wall, roof, x, y, z, w, h, d, over) {
        B.extrude(wall, [[-w / 2, 0], [w / 2, 0], [0, h]], d, x, y, z);
        const len = Math.hypot(w / 2, h) + over, a = Math.atan2(h, w / 2);
        [-1, 1].forEach(s => {
          const g = new THREE.BoxGeometry(len, .55, d + over * 2); g.rotateZ(-s * a);
          g.translate(x + s * (len / 2 * Math.cos(a)), y + h - len / 2 * Math.sin(a) + .35, z); add(roof, g);
        });
        B.box('dark', x, y + h + .2, z, .8, .6, d + over * 2);
      },
      pyramid(mat, x, y, z, r, h) { const g = new THREE.ConeGeometry(r, h, 4); g.rotateY(Math.PI / 4); g.translate(x, y + h / 2, z); add(mat, g); },
      /* a window with depth: reveal, glass, frame, sill and head */
      window(x, y, z, w, h, o) {
        o = o || {}; const ry = o.ry || 0, c = Math.cos(ry), s = Math.sin(ry);
        const at = (mat, dx, dy, dz, bw, bh, bd) => B.box(mat, x + dx * c + dz * s, y + dy, z - dx * s + dz * c, bw, bh, bd, ry);
        const roll = rnd(), glass = roll < (o.lit === undefined ? .55 : o.lit) ? (rnd() < .5 ? 'lit' : 'lit2') : 'glass';
        at(glass, 0, 0, .06, w, h, .12);
        at(o.frame || 'trim', 0, -.12, .2, w + .34, .16, .22); at(o.frame || 'trim', 0, h - .04, .2, w + .34, .16, .22);
        at(o.frame || 'trim', -w / 2 - .06, 0, .18, .14, h, .18); at(o.frame || 'trim', w / 2 + .06, 0, .18, .14, h, .18);
        at(o.frame || 'trim', 0, 0, .17, .09, h, .1); at(o.frame || 'trim', 0, h * .56, .17, w, .09, .1);
        if (o.sill !== false) at('stone', 0, -.34, .32, w + .7, .22, .6);
        if (o.head) at('stone', 0, h + .12, .3, w + .6, .32, .45);
      },
      group(mats) {
        const g = new THREE.Group();
        Object.keys(bins).forEach(k => {
          const m = new THREE.Mesh(mergeGeometries(bins[k], false), mats[k]);
          m.castShadow = !/lit|glass|cool|face|beacon/.test(k); m.receiveShadow = true; g.add(m);
        });
        return g;
      }
    };
    return B;
  }

  const row = (n, from, to, fn) => { for (let i = 0; i < n; i++) fn(n === 1 ? (from + to) / 2 : from + (to - from) * i / (n - 1), i); };

  /* ---------- 1. school ---------- */
  function school(B) {
    B.box('stone', 0, 0, 0, 36, 1.6, 15);
    B.box('brick', 0, 1.6, 0, 34, 13, 13);
    B.box('stone', 0, 7.6, 0, 34.6, .5, 13.6); B.box('stone', 0, 14.4, 0, 35.4, .9, 14.4);
    B.gable('brick', 'tile', 0, 15.2, 0, 14.4, 6.4, 34, 1.1);
    /* roof ridge runs along the building */
    B.box('brick', 0, 1.6, 6.4, 10, 15.4, 2.4);
    B.box('stone', 0, 16.8, 6.4, 11, .7, 3.2);
    B.gable('brick', 'tile', 0, 17.4, 6.4, 10, 4.2, 2.4, .8);
    row(3, -14.2, -7.4, x => { [3.2, 9.4].forEach(y => { B.window(x, y, 6.5, 2.1, 3.5, { head: true }); B.window(-x, y, 6.5, 2.1, 3.5, { head: true }); }); });
    row(3, -2.9, 2.9, x => B.window(x, 10, 7.6, 1.8, 3.8, { head: true, lit: .9 }));
    [-17, 17].forEach((x, s) => row(3, -3.8, 3.8, z => [3.2, 9.4].forEach(y => B.window(x, y, z, 1.9, 3.5, { ry: s ? Math.PI / 2 : -Math.PI / 2 }))));
    B.box('wood', 0, 1.6, 7.62, 4, 5.4, .3); B.box('lit', 0, 6, 7.74, 3.4, .8, .15);
    [-3.4, -2.4, 2.4, 3.4].forEach(x => { B.cyl('trim', x, 1.6, 8.9, .28, .34, 5.8); });
    B.box('stone', 0, 7.4, 8.5, 8.4, .7, 2.2); B.gable('stone', 'tile', 0, 8.1, 8.5, 8, 1.8, 2, .3);
    [0, 1, 2].forEach(i => B.box('stone', 0, i * .54, 11.2 - i * .8, 9 - i, .55, 2.4));
    /* bell tower */
    B.box('brick', 0, 18, 0, 7, 9, 7); B.box('stone', 0, 27, 0, 8, .7, 8);
    B.cyl('face', 0, 23, 3.4, 1.9, 1.9, .001, 32);
    const clock = new THREE.CylinderGeometry(1.9, 1.9, .25, 32); clock.rotateX(Math.PI / 2); clock.translate(0, 23.4, 3.62); B.add('face', clock);
    const ring = new THREE.TorusGeometry(2, .18, 8, 36); ring.translate(0, 23.4, 3.72); B.add('gold', ring);
    B.box('dark', 0, 23.4, 3.82, .18, 1.4, .08); B.box('dark', .45, 23.35, 3.82, .95, .16, .08);
    [[-2.6, -2.6], [2.6, -2.6], [-2.6, 2.6], [2.6, 2.6]].forEach(p => B.box('trim', p[0], 27.7, p[1], .6, 3.6, .6));
    B.cyl('gold', 0, 28.4, 0, .5, 1.3, 1.8); B.box('stone', 0, 31.3, 0, 6.6, .5, 6.6);
    B.pyramid('tile', 0, 31.8, 0, 4.9, 5.6); B.cyl('gold', 0, 37.2, 0, .1, .14, 2.6, 8);
    [-12, 12].forEach(x => { B.box('brick', x, 17, -3, 2, 6, 2); B.box('stone', x, 23, -3, 2.5, .5, 2.5); });
  }

  /* ---------- 2. workshop ---------- */
  function workshop(B) {
    B.box('concrete', -2, 0, 0, 37, .8, 19);
    B.box('brick', -2, .8, 0, 36, 4.4, 18);
    B.box('clad', -2, 5.2, 0, 36, 7.4, 18);
    B.box('dark', -2, 12.5, 0, 36.6, .6, 18.6);
    for (let i = 0; i < 4; i++) {
      const x = -20 + i * 9;
      B.extrude('clad', [[0, 0], [0, 6], [9, .3]], 18, x, 13, 0);
      B.box('lit', x - .06, 13.5, 0, .16, 4.8, 17);
      for (let k = -8; k <= 8; k += 2.4) B.box('dark', x - .16, 13.5, k, .2, 4.8, .18);
      const a = Math.atan2(-5.7, 9), g = new THREE.BoxGeometry(Math.hypot(9, 5.7), .24, 18.4); g.rotateZ(a); g.translate(x + 4.5, 16.2, 0); B.add('dark', g);
    }
    row(5, -14, 14, x => B.window(x - 2, 7, 9.05, 3.6, 3.4, { frame: 'dark', sill: false, lit: .85 }));
    /* open loading door with the floor lit inside */
    B.box('lit', -2, .8, 9.1, 9, 6, .12); for (let k = 0; k < 4; k++) B.box('dark', -2, 5 + k * .45, 9.3, 9, .3, .12);
    B.box('dark', -6.7, .8, 9.3, .5, 6.4, .5); B.box('dark', 2.7, .8, 9.3, .5, 6.4, .5); B.box('steel', -2, 7.2, 9.4, 10.4, .7, .7);
    row(2, -4.2, .2, x => { B.box('dark', x, 1.6, 9.4, 1.2, 2.6, .15); B.box('gold', x, 4.3, 9.4, .9, .9, .15); });
    [[8, 11.5], [10.6, 11.2], [9.2, 12.8]].forEach(p => B.box('wood', p[0], .8, p[1], 2.2, 2, 2.2, rnd()));
    [[20, -4, 2.6, 34], [25.5, 4, 1.9, 26]].forEach(c => {
      B.cyl('brick', c[0], 0, c[1], c[2] * .78, c[2], c[3]);
      B.cyl('steel', c[0], c[3] - 2.6, c[1], c[2] * .83, c[2] * .83, 1.3); B.cyl('stone', c[0], c[3], c[1], c[2] * .92, c[2] * .8, .9);
    });
    B.cyl('silver', -25, 6, 2, 3.4, 3.4, 8); B.cyl('silver', -25, 14, 2, .2, 3.4, 1.4);
    [[-2, -2], [2, -2], [-2, 2], [2, 2]].forEach(p => B.box('dark', -25 + p[0], 0, 2 + p[1], .5, 6, .5));
    B.box('silver', -21.6, 10, 2, 4, .7, .7); B.box('silver', 17.4, 9, -4, 3.6, .9, .9);
  }

  /* ---------- 3. hospital ---------- */
  function hospital(B) {
    B.box('concrete', 0, 0, 0, 52, .8, 20);
    const block = (x, w, h, d, z) => {
      B.box('render', x, .8, z, w, h, d);
      for (let y = 4.4; y < h - 1; y += 5) {
        B.box('dark', x, y - .2, z + d / 2 + .05, w - 1.6, 2.9, .12);
        const n = Math.floor((w - 2) / 2.5);
        row(n, x - w / 2 + 2.1, x + w / 2 - 2.1, wx => B.window(wx, y, z + d / 2 + .1, 1.9, 2.5, { frame: 'silver', sill: false, lit: .6 }));
        B.box('trim', x, y + 2.9, z + d / 2 + .7, w + .3, .28, 1.5);
        [-1, 1].forEach(s => row(3, z - d / 2 + 2.2, z + d / 2 - 2.2, wz => B.window(x + s * (w / 2), y, wz, 2.2, 2.5, { ry: s * Math.PI / 2, frame: 'silver', sill: false })));
      }
      B.box('trim', x, h + .8, z, w + .8, .8, d + .8); B.box('silver', x - w / 4, h + 1.6, z - 1, 3.6, 1.6, 3.2); B.box('silver', x + w / 4, h + 1.6, z + 1, 2.4, 1.1, 2.4);
    };
    block(0, 24, 28, 14, 0); block(-18, 12, 17, 12, 1); block(18, 12, 17, 12, 1);
    B.box('render', 0, 29.6, 0, 13, 11, 9); B.box('trim', 0, 40.6, 0, 13.8, .7, 9.8);
    /* a blue H: the red cross emblem is protected */
    B.box('blue', -2.7, 31.4, 4.62, 1.9, 8, .3); B.box('blue', 2.7, 31.4, 4.62, 1.9, 8, .3); B.box('blue', 0, 34.5, 4.62, 3.6, 1.8, .3);
    /* glazed entrance and canopy */
    B.box('lit2', 0, .8, 7.15, 10, 5.4, .2); row(7, -4.8, 4.8, x => B.box('dark', x, .8, 7.35, .16, 5.4, .16));
    B.box('steel', 0, 6.2, 9.4, 13, .7, 5.2); B.box('lit2', 0, 6.08, 9.4, 11, .1, 4);
    [-5.8, 5.8].forEach(x => B.cyl('silver', x, .8, 11.4, .22, .22, 5.4, 10));
    /* ambulance */
    B.box('render', 12, 1.3, 11.5, 5.2, 2.6, 2.6); B.box('glass', 14.2, 2.7, 11.5, 1, 1.1, 2.65); B.box('blue', 11.6, 2.2, 12.85, 4, .5, .08); B.box('beacon', 12, 3.9, 11.5, 1.6, .35, .5);
    [10.2, 13.8].forEach(x => { const w = new THREE.CylinderGeometry(.7, .7, 2.8, 16); w.rotateX(Math.PI / 2); w.translate(x, 1.2, 11.5); B.add('dark', w); });
  }

  /* ---------- 4. university ---------- */
  function university(B) {
    [0, 1, 2, 3].forEach(i => B.box('stone', 0, i * .7, 0, 44 - i * 1.6, .72, 24 - i * 1.6));
    B.box('stone', 0, 2.8, -3.5, 30, 15.2, 10);
    row(7, -12.6, 12.6, x => { B.window(x, 4.4, 1.55, 2, 4.6, { lit: .75 }); B.window(x, 11.4, 1.55, 2, 3.6, { lit: .55 }); });
    row(8, -15.2, 15.2, x => {
      B.box('trim', x, 2.8, 6.6, 2.7, .5, 2.7); B.cyl('trim', x, 3.3, 6.6, .92, 1.14, 13.4, 24);
      for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; B.cyl('stone', x + Math.cos(a) * 1.02, 3.5, 6.6 + Math.sin(a) * 1.02, .07, .09, 12.9, 6); }
      B.cyl('trim', x, 16.7, 6.6, 1.4, .92, .6); B.box('trim', x, 17.3, 6.6, 2.8, .5, 2.8);
    });
    B.box('trim', 0, 17.8, 1, 35, 1.7, 14); B.box('stone', 0, 19.5, 1, 35, 1.3, 14);
    row(33, -16.8, 16.8, x => B.box('trim', x, 19.1, 8.15, .5, .45, .4));
    B.box('trim', 0, 20.8, 1, 36.6, .55, 15.4);
    B.extrude('stone', [[-17.6, 0], [17.6, 0], [0, 6.2]], 2.4, 0, 21.3, 7);
    [-1, 1].forEach(s => { const len = Math.hypot(17.6, 6.2), g = new THREE.BoxGeometry(len + 1, .6, 3); g.rotateZ(-s * Math.atan2(6.2, 17.6)); g.translate(s * 8.8, 24.7, 7); B.add('trim', g); });
    const medal = new THREE.TorusGeometry(1.5, .26, 8, 32); medal.translate(0, 23.8, 8.35); B.add('gold', medal);
    B.box('stone', 0, 21.3, -3.5, 22, 3, 10);
    B.cyl('stone', 0, 24.3, -3, 8.4, 8.8, 1.4, 40); B.cyl('stone', 0, 25.7, -3, 6.6, 6.6, 6.4, 40);
    for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; B.cyl('trim', Math.cos(a) * 7.7, 25.7, -3 + Math.sin(a) * 7.7, .36, .42, 6.4, 10); B.box(k % 3 ? 'lit' : 'glass', Math.cos(a + .196) * 6.62, 27, -3 + Math.sin(a + .196) * 6.62, 1.1, 3.4, .2, -a - .196 + Math.PI / 2); }
    B.cyl('trim', 0, 32.1, -3, 8.4, 8.4, .9, 40);
    const dome = new THREE.SphereGeometry(7.6, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2); dome.scale(1, 1.12, 1); dome.translate(0, 33, -3); B.add('slate', dome);
    for (let k = 0; k < 16; k++) { const rib = new THREE.TorusGeometry(7.65, .11, 6, 24, Math.PI / 2); rib.scale(1, 1.12, 1); rib.rotateY(k / 16 * Math.PI * 2); rib.translate(0, 33, -3); B.add('silver', rib); }
    B.cyl('trim', 0, 41.3, -3, 1.5, 1.9, .8); B.cyl('lit2', 0, 42.1, -3, 1, 1, 2.2); B.cyl('gold', 0, 44.3, -3, .1, 1.4, 1.3); B.cyl('gold', 0, 45.4, -3, .08, .12, 2.4, 8);
    [-20, 20].forEach(x => [10.4].forEach(z => { B.box('stone', x, 2.1, z, 1.6, 1.6, 1.6); B.cyl('dark', x, 3.7, z, .18, .26, 4, 8); B.cyl('face', x, 7.7, z, .7, .5, 1, 10); }));
  }

  /* ---------- 5. bridge ---------- */
  function bridge(B) {
    B.box('dark', 0, 8.6, 0, 66, 1.5, 11); B.box('asphalt', 0, 10.1, 0, 66, .3, 10);
    row(15, -29, 29, x => B.box('gold', x, 10.42, 0, 2.2, .05, .18));
    [-5.2, 5.2].forEach(z => { B.box('silver', 0, 11.8, z, 66, .18, .18); row(45, -32.5, 32.5, x => B.box('silver', x, 10.4, z, .12, 1.5, .12)); });
    [-5.9, 5.9].forEach(z => {
      const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-27, 7, z), new THREE.Vector3(0, 49, z), new THREE.Vector3(27, 7, z));
      B.add('steel', new THREE.TubeGeometry(c, 80, .85, 12, false));
      const c2 = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-25, 6, z), new THREE.Vector3(0, 41, z), new THREE.Vector3(25, 6, z));
      B.add('steel', new THREE.TubeGeometry(c2, 80, .45, 8, false));
      let prev = null;
      for (let i = 1; i < 16; i++) {
        const a = c.getPoint(i / 16), b = c2.getPoint(i / 16);
        if (prev) { const d = a.clone().sub(prev), g = new THREE.CylinderGeometry(.2, .2, d.length(), 6); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); const m = prev.clone().add(a).multiplyScalar(.5); g.translate(m.x, m.y, m.z); B.add('steel', g); }
        prev = b.clone();
        const top = b.y, low = 10.4;
        if (top > low + .6) { B.cyl('silver', b.x, low, z, .11, .11, top - low, 6); B.cyl('steel', b.x, b.y, z, .18, .18, Math.max(.1, a.y - b.y), 6); }
        else B.cyl('steel', b.x, b.y, z, .18, .18, Math.max(.1, a.y - b.y), 6);
      }
    });
    [-9, 9].forEach(x => { const a = .5 - Math.abs(x) / 108; B.box('steel', x, 7 + 42 * 2 * a * (1 - a) - .4, 0, .8, .8, 11.8); });
    B.box('steel', 0, 27.6, 0, .8, .8, 11.8);
    [-27, 27].forEach(x => { B.box('stone', x, 0, 0, 6.4, 8.6, 14.4); B.box('trim', x, 8.2, 0, 7.2, .6, 15.2); });
    [[-14, 2.2, 'gold'], [3, 2.2, 'silver'], [17, -2.4, 'blue'], [-4, -2.4, 'steel']].forEach(v => {
      B.box(v[2], v[0], 10.8, v[1], 4.4, 1.2, 2.1); B.box('glass', v[0] - .3, 12, v[1], 2.4, .9, 1.95);
      const front = v[1] > 0 ? 1 : -1; B.box('face', v[0] + front * 2.25, 11.1, v[1], .15, .4, 1.6); B.box('beacon', v[0] - front * 2.25, 11.1, v[1], .15, .35, 1.6);
    });
    row(6, -27.5, 27.5, x => { B.cyl('dark', x, 10.4, 4.7, .12, .15, 4.6, 6); B.box('face', x, 15, 4.4, .6, .3, .8); });
  }

  /* ---------- 6. city ---------- */
  function city(B) {
    B.box('paving', -1, 0, 4, 72, .7, 38);
    const tower = (x, z, w, d, h, kind) => {
      B.box('stone', x, .7, z, w + 1, 4.2, d + 1);
      row(Math.max(2, Math.floor(w / 3)), x - w / 2 + 1.4, x + w / 2 - 1.4, wx => B.box('lit2', wx, 1.2, z + d / 2 + .56, 1.9, 2.8, .12));
      B.box(kind, x, 4.9, z, w, h - 4.9, d);
      for (let y = 9; y < h; y += 4) B.box('silver', x, y, z, w + .24, .12, d + .24);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(p => B.box('silver', x + p[0] * w / 2, 4.9, z + p[1] * d / 2, .3, h - 4.9, .3));
      B.box('silver', x, h, z, w + .6, .7, d + .6);
      B.box(kind, x, h + .7, z, w * .66, Math.min(7, h * .13), d * .66); B.box('silver', x, h + .7 + Math.min(7, h * .13), z, w * .7, .45, d * .7);
    };
    tower(-17, 2, 11, 11, 30, 'curtain'); tower(-3, -3, 13, 13, 52, 'curtain'); tower(11, 1, 9, 9, 39, 'curtain');
    tower(22, 4, 10, 10, 20, 'curtain'); tower(-28, 6, 8, 8, 16, 'curtain'); tower(3, 12, 10, 8, 10, 'curtain');
    B.cyl('silver', -3, 60, -3, .16, .5, 12, 8); B.box('beacon', -3, 72, -3, .8, .8, .8); B.cyl('silver', 11, 45, 1, .1, .25, 6, 8); B.box('beacon', 11, 51, 1, .5, .5, .5);
    row(8, -32, 30, x => { B.cyl('dark', x, .7, 20, .14, .18, 5, 6); B.box('face', x, 5.7, 20, .9, .4, .9); });
  }

  return {
    rnd, materials, Builder, textures: T,
    sites: [
      { say: 'Someone learned to teach.', make: school, plaza: [26, 18] },
      { say: 'Someone learned to make.', make: workshop, plaza: [34, 18] },
      { say: 'Someone learned to heal.', make: hospital, plaza: [32, 18] },
      { say: 'Someone learned to discover.', make: university, plaza: [28, 19] },
      { say: 'Someone learned to engineer.', make: bridge, water: true },
      { say: 'Someone learned to build.', make: city }
    ]
  };
}
