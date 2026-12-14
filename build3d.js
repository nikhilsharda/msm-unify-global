/* Hero film: "Nations are built by people." Every point of light is a person.
   Scrolling flies a camera across a field of people as they raise the places a nation is made of.
   Falls back to the 2D version (build.js) when WebGL or the 3D library is unavailable. */
const root = document.getElementById('build');
const pin = root.querySelector('.pin');
const cv = document.getElementById('city');
const V = new URL(import.meta.url).search;

function fallback() {
  const s = document.createElement('script');
  s.src = 'build.js' + V;
  document.body.appendChild(s);
}

(async () => {
  try {
    const t = document.createElement('canvas');
    if (!t.getContext('webgl2')) throw new Error('no webgl2');
    const [THREE, utils, ec, rp, bp, op, world, sp] = await Promise.all([
      import('three'),
      import('three/addons/utils/BufferGeometryUtils.js'),
      import('three/addons/postprocessing/EffectComposer.js'),
      import('three/addons/postprocessing/RenderPass.js'),
      import('three/addons/postprocessing/UnrealBloomPass.js'),
      import('three/addons/postprocessing/OutputPass.js'),
      import('./world.js' + V),
      import('three/addons/postprocessing/ShaderPass.js')
    ]);
    start(THREE, { merge: utils.mergeGeometries, Composer: ec.EffectComposer, RenderPass: rp.RenderPass, Bloom: bp.UnrealBloomPass, Output: op.OutputPass, createKit: world.createKit, ShaderPass: sp.ShaderPass });
  } catch (e) {
    console.warn('3D hero unavailable, using 2D:', e.message);
    fallback();
  }
})();

function start(THREE, X) {
  const $ = id => document.getElementById(id);
  const intro = $('b-intro'), say = $('b-say'), sayT = say.querySelector('p'), ticks = say.querySelectorAll('i');
  const end = $('b-end'), hint = $('b-hint'), play = $('b-play'), tip = $('b-tip');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.classList.add('is3d');
  if (reduce) root.classList.add('still');

  const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 1, 2400);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.localClippingEnabled = true;
  /* AgX keeps highlights and saturated colours closer to what a camera records */
  renderer.toneMapping = THREE.AgXToneMapping !== undefined ? THREE.AgXToneMapping : THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = THREE.AgXToneMapping !== undefined ? 1.45 : 1.12;

  const kit = X.createKit(THREE, X.merge);
  const SITES = kit.sites;
  const LAYOUT = {
    wide: [[-88, 26], [-58, -70], [-30, 40], [58, -62], [84, 28], [10, -138]],
    narrow: [[-27, 70], [30, 42], [-28, -10], [30, -38], [-28, -92], [28, -132]]
  };
  const rndW = kit.rnd;

  /* points taken from the real surfaces, so people fly to the walls they are about to raise */
  function sampleSurface(group, count, out) {
    const tris = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), tri = new THREE.Triangle();
    let total = 0;
    group.children.forEach(m => {
      const p = m.geometry.attributes.position;
      for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); total += tri.set(a, b, c).getArea(); tris.push([total, p, i]); }
    });
    for (let n = 0; n < count; n++) {
      const t = rnd() * total; let lo = 0, hi = tris.length - 1;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (tris[mid][0] < t) lo = mid + 1; else hi = mid; }
      const [, p, i] = tris[lo];
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
      let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
      out.push([a.x + (b.x - a.x) * u + (c.x - a.x) * v, a.y + (b.y - a.y) * u + (c.y - a.y) * v, a.z + (b.z - a.z) * u + (c.z - a.z) * v]);
    }
  }

  /* ---------- light: moonlit night turning into a low golden dawn ---------- */
  const hemi = new THREE.HemisphereLight(0x8fa6d8, 0x14151a, 1.1); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xbfd0ff, 1.8);
  sun.position.set(-150, 120, 170); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -170, right: 170, top: 170, bottom: -170, near: 20, far: 600 });
  sun.shadow.bias = -.0004; sun.shadow.normalBias = .5; sun.target.position.set(0, 0, -40); scene.add(sun, sun.target);
  const rim = new THREE.DirectionalLight(0xff7a4a, .5); rim.position.set(40, 30, -220); scene.add(rim);
  const COOL = new THREE.Color(0xbfd0ff), WARM = new THREE.Color(0xffc48a);
  /* air: distance fades towards the colour of the horizon, the way it does outdoors */
  scene.fog = new THREE.Fog(0x0a0c14, 140, 760);

  /* something for glass and steel to reflect */
  {
    const env = new THREE.Scene();
    env.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
      vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec3 d; void main(){ vec3 c=mix(vec3(.10,.12,.22),vec3(.02,.04,.10),smoothstep(0.,.8,d.y)); c+=vec3(1.5,.55,.25)*exp(-abs(d.y)*9.)*(.35+max(0.,-d.z)); c+=vec3(.9,1.,1.3)*pow(max(0.,dot(d,normalize(vec3(-.6,.55,.6)))),24.)*3.; if(d.y<0.) c*=.35; gl_FragColor=vec4(c,1.); }' })));
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(env, .02).texture; pm.dispose();
  }

  /* ---------- shaders ---------- */
  const uniforms = {
    uTime: { value: 0 }, uB: { value: [0, 0, 0, 0, 0, 0] }, uPointer: { value: new THREE.Vector2(9, 9) }, uAspect: { value: 1 },
    uPx: { value: 1 }, uFocus: { value: 150 }, uArrive: { value: 0 }, uHover: { value: -1 }, uWake: { value: 0 }
  };
  const VERT = `
    attribute vec3 aStart; attribute vec3 aColor; attribute vec4 aData;
    uniform float uTime,uAspect,uPx,uFocus,uArrive,uWake; uniform float uB[6]; uniform vec2 uPointer;
    varying vec3 vC; varying float vA; varying float vSoft;
    void main(){
      float kind=aData.w, rand=aData.z; int site=int(aData.x+.5);
      float b=0.; if(kind<1.5){ for(int i=0;i<6;i++){ if(i==site) b=uB[i]; } }
      float t=clamp((b-aData.y*.52)/.4,0.,1.); t=t*t*(3.-2.*t);
      vec3 home=aStart;
      home.x+=sin(uTime*.55+rand*40.)*.7; home.z+=cos(uTime*.45+rand*60.)*.7; home.y+=abs(sin(uTime*.9+rand*25.))*.35;
      home.y-=(1.-uArrive)*(4.+rand*14.);
      vec3 p=mix(home,position,t);
      float arc=sin(t*3.14159);
      p.y+=arc*(8.+rand*22.);
      p.x+=sin(t*6.283+rand*20.)*arc*5.; p.z+=cos(t*6.283+rand*20.)*arc*5.;
            vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
      vec2 ndc=gl_Position.xy/gl_Position.w; vec2 d=(ndc-uPointer)*vec2(uAspect,1.);
      float f=smoothstep(.26,0.,length(d));
      gl_Position.xy+=normalize(d+vec2(1e-4))*f*.028*gl_Position.w*(1.-t*.85);
      float dist=-mv.z;
      vec3 crowd=mix(vec3(.98,.62,.20),vec3(1.,.86,.62),rand);
      if(rand>.965) crowd=vec3(1.,.28,.3); else if(rand<.03) crowd=vec3(.35,.62,1.);
      float arrived=smoothstep(.82,1.,t);
      vC=mix(crowd,aColor,arrived);
            float woke=step(rand,uWake);
      float wait=kind>1.5 ? .36+.18*sin(uTime*1.3+rand*50.)+woke*.18 : .22+.08*sin(uTime*1.3+rand*50.);
      float a=mix(wait, .85, t);
      /* the light is spent once the wall it carried is standing */
      float spent=kind<1.5 ? smoothstep(aData.y*.52+.4, aData.y*.52+.52, b) : 0.;
      a*=1.-spent;
      a+=arc*.35+f*.7;
            float blur=clamp(abs(dist-uFocus)/uFocus-.28,0.,1.6)*(1.-arrived*.75);
      float size=(kind>1.5?1.45:mix(1.25,.75,t))*(1.+f*1.1)*(1.+blur*1.7);
      gl_PointSize=min(46.,size*uPx/max(dist,1.));
      vSoft=clamp(blur,0.,1.);
      float fog=1.-smoothstep(260.,720.,dist);
      /* distant waiting lights stack up at a low angle, so thin them out */
      a*=mix(clamp(1.-(dist-140.)/280.,.28,1.),1.,arrived);
      vA=a*fog*uArrive/(1.+blur*1.5);
    }`;
  const FRAG = `
    varying vec3 vC; varying float vA; varying float vSoft;
    void main(){
      float d=length(gl_PointCoord-.5)*2.; if(d>1.) discard;
      float core=smoothstep(mix(.62,.05,vSoft),mix(.34,0.,vSoft),d);
      float halo=pow(1.-d,mix(2.2,1.1,vSoft));
      float a=(core*(1.-vSoft*.55)+halo*.5)*vA;
      gl_FragColor=vec4(pow(vC,vec3(2.2))*1.35,a);
    }`;
  const mat = new THREE.ShaderMaterial({
    uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  });

  /* sky: night at the start, dawn by the time the nation is standing */
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { uInv: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() }, uDawn: { value: 0 } },
    vertexShader: 'varying vec2 v; void main(){ v=position.xy; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `
      uniform mat4 uInv; uniform vec3 uCam; uniform float uDawn; varying vec2 v;
      void main(){
        vec4 w=uInv*vec4(v,.5,1.); vec3 dir=normalize(w.xyz/w.w-uCam);
        float h=dir.y;
        vec3 top=mix(vec3(.034,.040,.070),vec3(.085,.115,.235),uDawn);
        vec3 mid=mix(vec3(.040,.046,.082),vec3(.20,.10,.19),uDawn);
        vec3 glow=mix(vec3(.11,.075,.11),vec3(.95,.33,.16),uDawn);
        vec3 c=mix(mid,top,smoothstep(.02,.6,h));
        float az=pow(max(0.,dot(normalize(vec3(dir.x,0.,dir.z)),vec3(0.,0.,-1.))),3.);
        c+=glow*exp(-abs(h)*mix(26.,13.,uDawn))*(.35+.65*az)*.75;
        c+=vec3(1.,.66,.22)*exp(-abs(h)*55.)*az*uDawn*.45;
        if(h<0.) c=mix(c,vec3(.022,.024,.036),smoothstep(0.,.055,-h));
        c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
        gl_FragColor=vec4(pow(c,vec3(2.2)),1.);
      }`,
    depthTest: false, depthWrite: false
  }));
  sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);

  /* ---------- build the world for the current screen shape ---------- */
  let world = null, groups = [], bounds = [], mats = [], planes = [], lamps = [], heights = [], W = 0, H = 0, narrow = false, dpr = 1, quality = 1;

  /* an uneven crown reads as foliage, a smooth ball reads as a toy */
  function crown() {
    const parts = [[0, 0, 0, 1.6], [.9, .5, .3, 1.1], [-.8, .7, -.4, 1.15], [.1, 1.4, .1, 1]].map(c => {
      const g = new THREE.IcosahedronGeometry(c[3], 2), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .22 * Math.sin(x * 7.1 + y * 3.3) * Math.sin(z * 6.2 - y * 5.4);
        p.setXYZ(i, x * k + c[0], y * k + c[1], z * k + c[2]);
      }
      g.computeVertexNormals(); return g;
    });
    return X.merge(parts, false);
  }

  function ground(parent, lay) {
    const gm = new THREE.MeshStandardMaterial({ map: kit.textures.ground, roughness: .96 });
    const g = new THREE.PlaneGeometry(2400, 2400); g.rotateX(-Math.PI / 2);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2400, uv.getY(i) * 2400);
    const floor = new THREE.Mesh(g, gm); floor.position.y = -.05; floor.receiveShadow = true; parent.add(floor);
    const m = kit.materials(), B = kit.Builder();
    const road = (p, q) => {
      const dx = q[0] - p[0], dz = q[1] - p[1], len = Math.hypot(dx, dz), ang = Math.atan2(dx, dz);
      B.box('asphalt', (p[0] + q[0]) / 2, 0, (p[1] + q[1]) / 2, 7, .12, len, ang);
      for (let d = 6; d < len - 4; d += 9) {
        const t = d / len, x = p[0] + dx * t, z = p[1] + dz * t;
        B.box('trim', x, .13, z, .25, .02, 3, ang);
        const ox = Math.cos(ang) * 4.6, oz = -Math.sin(ang) * 4.6;
        B.cyl('dark', x + ox, 0, z + oz, .1, .14, 4.4, 6); B.box('face', x + ox, 4.4, z + oz, .55, .35, .55);
      }
    };
    const front = i => [lay[i][0], lay[i][1] + 20];
    [[0, 2], [2, 4], [0, 1], [1, 5], [5, 3], [3, 4]].forEach(e => road(front(e[0]), front(e[1])));
    SITES.forEach((s, i) => {
      if (s.plaza) B.box('paving', lay[i][0], 0, lay[i][1] + 2, s.plaza[0] * 1.8, .3, s.plaza[1] * 1.5);
    });
    const rg = B.group(m); parent.add(rg);
    m.face.emissiveIntensity = 1.1;
    /* water under the bridge */
    const wi = SITES.findIndex(s => s.water);
    const water = new THREE.Mesh(new THREE.PlaneGeometry(56, 46), new THREE.MeshStandardMaterial({ color: 0x0a1a2e, roughness: .08, metalness: .9 }));
    water.rotation.x = -Math.PI / 2; water.position.set(lay[wi][0], .18, lay[wi][1]); parent.add(water);
    /* trees */
    const n = innerWidth < 700 ? 130 : 300;
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(.22, .34, 2.2, 6), new THREE.MeshStandardMaterial({ color: 0x3a2a1f, roughness: 1 }), n);
    const leaf = new THREE.InstancedMesh(crown(), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, envMapIntensity: .25 }), n);
    const o = new THREE.Object3D(), col = new THREE.Color();
    for (let i = 0, tries = 0; i < n && tries < 9000; tries++) {
      const x = (rnd() - .5) * (narrow ? 190 : 330), z = 55 - rnd() * 255;
      if (lay.some((p, k) => Math.abs(x - p[0]) < (k === 5 ? 44 : 31) && z - p[1] > -18 && z - p[1] < 30)) continue;
      const s = .45 + rnd() * .6;
      o.position.set(x, 1.1 * s, z); o.scale.setScalar(s); o.updateMatrix(); trunk.setMatrixAt(i, o.matrix);
      o.position.y = 3.1 * s; o.scale.set(s, s * (.9 + rnd() * .6), s); o.rotation.y = rnd() * 6; o.updateMatrix(); leaf.setMatrixAt(i, o.matrix);
      leaf.setColorAt(i, col.setHSL(.22 + rnd() * .1, .3, .035 + rnd() * .05)); i++;
    }
    trunk.castShadow = leaf.castShadow = true; leaf.receiveShadow = true; parent.add(trunk, leaf);
    /* a far skyline of low hills so the horizon has depth */
    const hill = new THREE.MeshBasicMaterial({ color: 0x0a0b12 });
    for (let i = 0; i < 46; i++) {
      const a = i / 46 * Math.PI * 2, h = new THREE.Mesh(new THREE.ConeGeometry(70 + rnd() * 60, 14 + rnd() * 30, 7), hill);
      h.position.set(Math.cos(a) * (590 + rnd() * 80), 3, -60 + Math.sin(a) * (590 + rnd() * 80)); parent.add(h);
    }
  }

  function makeWorld() {
    if (world) { scene.remove(world); world.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
    seed = 7; world = new THREE.Group(); scene.add(world); groups = []; bounds = []; mats = []; planes = []; lamps = []; heights = []; contacts = [];
    const lay = LAYOUT[narrow ? 'narrow' : 'wide'];
    const pos = [], st = [], col = [], dat = [];
    const half = narrow ? 70 : 150;
    const spark = new THREE.Color(0xffc46a), white = new THREE.Color(0xfff0d0);
    const perSite = innerWidth < 700 ? 1400 : 2800;
    ground(world, lay);
    SITES.forEach((site, i) => {
      const [sx, sz] = lay[i], B = kit.Builder(), m = kit.materials();
      site.make(B);
      const g = B.group(m); g.position.set(sx, .3, sz); world.add(g); groups.push(g); mats.push(m);
      const bb = new THREE.Box3().setFromObject(g); bounds.push(bb); heights.push(bb.max.y);
      /* everything above the plane is not built yet */
      const plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0); planes.push(plane);
      Object.values(m).forEach(x => { x.clippingPlanes = [plane]; x.clipShadows = true; x.side = THREE.DoubleSide; });
      const lamp = new THREE.PointLight(0xffb45a, 0, 70, 1.6); lamp.position.set(sx, 7, sz + 18); world.add(lamp); lamps.push(lamp);
      const pts = []; sampleSurface(g, perSite, pts);
      pts.forEach(q => {
        pos.push(q[0] + sx, q[1] + .3, q[2] + sz);
        const ang = rnd() * Math.PI * 2, r = 12 + Math.pow(rnd(), .6) * 92;
        st.push(sx + Math.cos(ang) * r, .5, sz + Math.sin(ang) * r);
        const c = rnd() < .5 ? spark : white; col.push(c.r, c.g, c.b);
        dat.push(i, clamp(q[1] / bb.max.y), rnd(), 0);
      });
    });
    SITES.forEach((s, i) => contacts.push(contact(i)));
    city(world);
    const crowd = innerWidth < 700 ? 7000 : 16000;
    for (let j = 0; j < crowd; j++) {
      const x = (rnd() - .5) * half * (rnd() < .7 ? 2 : 4.2), z = 190 - Math.pow(rnd(), .9) * 460;
      pos.push(x, 1.1, z); st.push(x, 1.1, z); col.push(1, .75, .35); dat.push(9, 0, rnd(), 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aStart', new THREE.Float32BufferAttribute(st, 3));
    g.setAttribute('aColor', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('aData', new THREE.Float32BufferAttribute(dat, 4));
    const points = new THREE.Points(g, mat); points.frustumCulled = false; points.renderOrder = 2; world.add(points);
    built = '';
  }
  let built = '';

  /* raise each building, switch its lights on, and brighten the sky */
  function light(p, dawn) {
    let key = '';
    const hover = uniforms.uHover.value;
    for (let i = 0; i < 6; i++) {
      const b = uniforms.uB.value[i];
      const rise = clamp((b - .38) / .56);
      /* one storey at a time: each floor fills quickly, then work pauses before the next */
      const F = 3.4, q = rise * heights[i] / F, storey = (Math.floor(q) + smooth((q % 1 - .45) / .55)) * F;
      planes[i].constant = rise <= 0 ? -1 : rise >= 1 ? 1000 : .3 + storey;
      groups[i].visible = rise > 0;
      if (contacts[i]) contacts[i].material.opacity = smooth(rise * 3) * .7;
      key += rise.toFixed(3);
      const on = smooth((b - .8) / .2), m = mats[i];
      const lift = hover < 0 ? 1 : hover === i ? 1.7 : .35;
      m.lit.emissiveIntensity = (.06 + on * .85) * lift; m.lit2.emissiveIntensity = (.05 + on * .6) * lift;
      m.cool.emissiveIntensity = on * .7 * lift; m.blue.emissiveIntensity = on * 1.1 * lift; m.face.emissiveIntensity = on * .75 * lift;
      m.beacon.emissiveIntensity = on * 1.2; m.curtain.emissiveIntensity = on * 1.05 * lift;
      lamps[i].intensity = on * (80 - dawn * 35) * lift;
    }
    if (key !== built) { built = key; renderer.shadowMap.needsUpdate = true; }
    sun.color.lerpColors(COOL, WARM, dawn); sun.intensity = 1.8 + dawn * 1.1;
    hemi.intensity = 1.05 + dawn * .55; rim.intensity = .35 + dawn * 1.7;
    scene.fog.color.setRGB(.006 + dawn * .085, .007 + dawn * .042, .014 + dawn * .05);
    if (skyline) skyline.material.emissiveIntensity = .38 - dawn * .26;
  }

  let skyline = null;

  /* ---------- a lit city around the work, far enough to sit in the haze ---------- */
  function city(parent) {
    const n = innerWidth < 700 ? 150 : 300;
    const lights = kit.textures.lights.clone(); lights.repeat.set(1, 1); lights.needsUpdate = true;
    const facade = kit.textures.curtain.clone(); facade.repeat.set(1, 1); facade.needsUpdate = true;
    const m = new THREE.MeshStandardMaterial({ color: 0x353a45, map: facade, roughness: .7, metalness: .2, emissive: 0xffd9a8, emissiveMap: lights, emissiveIntensity: .38 });
    const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, .5, 0);
    const im = new THREE.InstancedMesh(g, m, n), o = new THREE.Object3D();
    let placed = 0;
    for (let t = 0; placed < n && t < 6000; t++) {
      const a = rnd() * Math.PI * 2, r = 330 + Math.pow(rnd(), .7) * 340;
      const x = Math.cos(a) * r, z = -70 + Math.sin(a) * r;
      if (z > -190 && Math.abs(x) < (narrow ? 190 : 330)) continue;
      if (z > 120) continue;
      const far = (r - 330) / 340, w = 10 + rnd() * 16, d = 10 + rnd() * 16;
      const h = 6 + Math.pow(rnd(), 2.6) * (30 + far * 60);
      o.position.set(x, 0, z); o.scale.set(w, h, d); o.rotation.y = rnd() < .5 ? 0 : (rnd() - .5) * .4; o.updateMatrix();
      im.setMatrixAt(placed++, o.matrix);
    }
    im.count = placed; im.receiveShadow = false; im.castShadow = false;
    parent.add(im); skyline = im;
  }

  /* soft contact shadow under each building, so it sits on the ground instead of hovering */
  let contactTex = null;
  function contact(i) {
    if (!contactTex) {
      const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
      const r = g.createRadialGradient(64, 64, 8, 64, 64, 64); r.addColorStop(0, 'rgba(0,0,0,.85)'); r.addColorStop(.55, 'rgba(0,0,0,.45)'); r.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = r; g.fillRect(0, 0, 128, 128); contactTex = new THREE.CanvasTexture(c);
    }
    const bb = bounds[i], c = bb.getCenter(new THREE.Vector3()), s = bb.getSize(new THREE.Vector3());
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s.x * 1.35, s.z * 1.5), new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, depthWrite: false, opacity: 0 }));
    m.rotation.x = -Math.PI / 2; m.position.set(c.x, .42, c.z + 1); m.renderOrder = 1; world.add(m);
    return m;
  }
  let contacts = [];

  /* ---------- camera direction ---------- */
  const FIRST = .07, WIN = .12, LAST = FIRST + WIN * 6;
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  const pose = () => ({ pos: v(0, 0, 0), look: v(0, 0, 0), sx: 0, sy: 0, focus: 100 });
  function introPose(o, time) {
    o.pos.set(Math.sin(time * .07) * 7, narrow ? 24 : 17, narrow ? 232 : 205);
    o.look.set(0, narrow ? 30 : 22, 0); o.sx = 0; o.sy = narrow ? .08 : .1; o.focus = 95;
    return o;
  }
  function sitePose(o, i, k) {
    const bb = bounds[i], c = bb.getCenter(v(0, 0, 0)), s = bb.getSize(v(0, 0, 0));
    const aspect = W / H, tan = Math.tan(camera.fov * Math.PI / 360);
    const fitW = (s.x * (narrow ? .62 : .95)) / (tan * aspect), fitH = (s.y * (narrow ? 1.15 : .98)) / tan;
    const dist = Math.max(fitW, fitH, 68);
    const dir = i % 2 ? -1 : 1;
    const az = dir * lerp(.78, .14, k), el = lerp(.12, .24, k) + (i === 4 ? .05 : 0), d = dist * lerp(1.14, .95, k);
    o.pos.set(c.x + Math.sin(az) * Math.cos(el) * d, c.y + Math.sin(el) * d, c.z + Math.cos(az) * Math.cos(el) * d);
    o.look.set(c.x, c.y * .9, c.z);
    o.sx = narrow ? 0 : .15; o.sy = narrow ? .13 : -.02; o.focus = d;
    return o;
  }
  function finalPose(o, k, time) {
    const tan = Math.tan(camera.fov * Math.PI / 360), halfW = narrow ? 62 : 120;
    const d = Math.max(narrow ? 270 : 232, halfW / (tan * (W / H)));
    const az = Math.sin(time * .11) * .09 + lerp(-.22, 0, k), el = lerp(.26, narrow ? .2 : .13, k);
    o.pos.set(Math.sin(az) * Math.cos(el) * d, 14 + Math.sin(el) * d, -34 + Math.cos(az) * Math.cos(el) * d);
    o.look.set(0, 18, -34); o.sx = 0; o.sy = narrow ? .21 : .2; o.focus = d;
    return o;
  }
  const A = pose(), B = pose(), want = pose();
  const mid = new THREE.Vector3(), out = new THREE.Vector3();
  function mix(a, b, t, lift) {
    want.pos.lerpVectors(a.pos, b.pos, t);
    if (lift) {
      /* bow the path outward, away from what it is looking at, and up: a pull-back and reframe */
      mid.lerpVectors(a.look, b.look, .5); out.copy(want.pos).sub(mid); out.y = 0;
      const arc = Math.sin(t * Math.PI);
      if (out.lengthSq() > 1) want.pos.addScaledVector(out.normalize(), arc * a.pos.distanceTo(b.pos) * .28);
      want.pos.y += arc * lift;
    }
    want.look.lerpVectors(a.look, b.look, t);
    want.sx = lerp(a.sx, b.sx, t); want.sy = lerp(a.sy, b.sy, t); want.focus = lerp(a.focus, b.focus, t);
  }
  function direct(p, time) {
    if (p < FIRST - .02) { mix(introPose(A, time), A, 0, 0); return; }
    if (p >= LAST) {
      const k = smooth((p - LAST) / .13);
      mix(sitePose(A, 5, 1), finalPose(B, k, time), smooth((p - LAST) / .09), 14); return;
    }
    const i = Math.max(0, Math.min(5, Math.floor((p - FIRST) / WIN)));
    const u = (p - FIRST - i * WIN) / WIN;
    const TRAVEL = .4;
    if (i === 0) {
      if (u < TRAVEL) { mix(introPose(A, time), sitePose(B, 0, 0), smooth((p - (FIRST - .02)) / (TRAVEL * WIN + .02)), 8); return; }
    } else if (u < TRAVEL) { mix(sitePose(A, i - 1, 1), sitePose(B, i, 0), smooth(u / TRAVEL), 16); return; }
    sitePose(A, i, smooth((u - TRAVEL) / (1 - TRAVEL))); mix(A, A, 0, 0);
  }

  /* ---------- film finish: glow around real light sources ---------- */
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new X.Composer(renderer, target);
  composer.addPass(new X.RenderPass(scene, camera));
  const bloom = new X.Bloom(new THREE.Vector2(4, 4), .42, .5, .92); composer.addPass(bloom);
  composer.addPass(new X.Output());
  /* lens and film: a little colour fringing toward the edges and fine grain, like a real camera */
  const film = new X.ShaderPass({
    uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform float uTime; uniform vec2 uRes; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        vec2 d = vUv - .5; float r = dot(d, d);
        vec2 o = d * r * .012;
        vec3 c = vec3(texture2D(tDiffuse, vUv + o).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - o).b);
        float g = h(floor(vUv * uRes / 1.5) + fract(uTime * 7.3) * 91.7) - .5;
        float lum = dot(c, vec3(.299, .587, .114));
        c += g * mix(.05, .02, lum);
        gl_FragColor = vec4(c, 1.);
      }`
  });
  composer.addPass(film);

  /* ---------- loop ---------- */
  function resize() {
    const r = pin.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const was = narrow, first = !world;
    W = r.width; H = r.height; narrow = W / H < .95;
    dpr = Math.min(devicePixelRatio || 1, quality === 1 ? 1.6 : 1);
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
    composer.setPixelRatio(dpr); composer.setSize(W, H);
    film.uniforms.uRes.value.set(W * dpr, H * dpr);
    camera.aspect = W / H; camera.fov = narrow ? 52 : 38;
    uniforms.uAspect.value = W / H;
    uniforms.uPx.value = H * dpr / (2 * Math.tan(camera.fov * Math.PI / 360)) * .95;
    if (first || was !== narrow) makeWorld();
  }

  let live = true, last = 0, t0 = 0, p = 0, shown = 0, lastSay = -2, mx = 9, my = 9, slow = 0, frames = 0;
  const cur = pose(); let started = false;
  const inv = new THREE.Matrix4(), side = new THREE.Vector3(), prevPos = new THREE.Vector3();
  let roll = 0;

  function progress() {
    const rr = root.getBoundingClientRect(), span = Math.max(1, root.offsetHeight - pin.offsetHeight);
    const top = parseFloat(getComputedStyle(pin).top) || 0;
    return reduce ? 1 : clamp((top - rr.top) / span);
  }

  function frame(ts) {
    requestAnimationFrame(frame);
    if (!live || !W) return;
    if (!t0) t0 = ts;
    const dt = Math.min(.05, last ? (ts - last) / 1000 : .016);
    /* drop resolution and the reflection once if the device cannot keep up */
    if (last && quality === 1 && frames < 240) {
      frames++; if (ts - last > 30 && ts - last < 200) slow++;
      if (slow > 70) { quality = 0; bloom.enabled = false; sun.castShadow = false; resize(); }
    }
    last = ts;
    const el = (ts - t0) / 1000, time = reduce ? 20 : ts / 1000;
    p = progress();
    shown = started ? shown + (p - shown) * (1 - Math.exp(-dt * 7)) : p;
    if (Math.abs(p - shown) < .0004) shown = p;

    uniforms.uTime.value = time;
    uniforms.uArrive.value = reduce ? 1 : smooth(el / 2.2);
    uniforms.uWake.value = clamp((shown - .1) * .9);
    for (let i = 0; i < 6; i++) uniforms.uB.value[i] = clamp((shown - (FIRST + i * WIN) + .005) / (WIN * .86));
    const dawn = smooth((shown - .12) / .8);
    light(shown, dawn);
    sky.material.uniforms.uDawn.value = dawn;

    direct(shown, time);
    const k = started ? 1 - Math.exp(-dt * 6) : 1; started = true;
    cur.pos.lerp(want.pos, k); cur.look.lerp(want.look, k);
    cur.sx = lerp(cur.sx, want.sx, k); cur.sy = lerp(cur.sy, want.sy, k); cur.focus = lerp(cur.focus, want.focus, k);
    camera.position.copy(cur.pos);
    /* a slight handheld parallax that follows the pointer */
    if (mx < 2 && !reduce) { camera.position.x += mx * 3.5; camera.position.y += my * 2; }
    /* the camera flies like a drone: a gentle drift, and it banks into its turns */
    if (!reduce) { camera.position.x += Math.sin(time * .53) * .35 + Math.sin(time * 1.31) * .12; camera.position.y += Math.sin(time * .71) * .25; }
    camera.lookAt(cur.look);
    if (!reduce) {
      camera.updateMatrixWorld(); side.setFromMatrixColumn(camera.matrixWorld, 0);
      const lateral = prevPos.lengthSq() ? cur.pos.clone().sub(prevPos).dot(side) / Math.max(dt, .008) : 0;
      roll += (clamp((lateral * -.0016 + 1) / 2) * 2 - 1 - roll) * (1 - Math.exp(-dt * 3));
      camera.rotateZ(roll * .07);
    }
    prevPos.copy(cur.pos);
    film.uniforms.uTime.value = time;
    camera.setViewOffset(W, H, -cur.sx * W, -cur.sy * H, W, H);
    camera.updateMatrixWorld();
    uniforms.uFocus.value = cur.focus;
    uniforms.uPointer.value.set(mx, my);
    sky.material.uniforms.uInv.value.copy(inv.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse));
    sky.material.uniforms.uCam.value.copy(camera.position);
    ui();
    root.classList.toggle('rolling', p > .035 && p < LAST);
    composer.render();
  }

  function show(node, o) { node.style.opacity = o; node.style.visibility = o < .02 ? 'hidden' : 'visible'; }
  function ui() {
    show(intro, reduce ? 0 : clamp(1 - (p - .02) / .035));
    show(say, reduce ? 0 : Math.min(clamp((p - FIRST + .022) / .02), clamp((LAST + .005 - p) / .025)));
    show(end, clamp((p - LAST - .045) / .06));
    hint.style.opacity = p < .02 ? 1 : 0;
    /* the line changes once the camera is arriving, not as it leaves */
    const i = Math.max(0, Math.min(5, Math.floor((p - FIRST) / WIN - .26)));
    if (i !== lastSay) {
      lastSay = i; sayT.textContent = SITES[i].say; sayT.classList.remove('in'); void sayT.offsetWidth; sayT.classList.add('in');
      ticks.forEach((t, k) => t.classList.toggle('on', k <= i));
    }
    if (p <= LAST + .08 && uniforms.uHover.value >= 0) { uniforms.uHover.value = -1; tip.style.opacity = 0; }
  }

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hit = v(0, 0, 0);
  function point(e) {
    const r = cv.getBoundingClientRect();
    mx = ((e.clientX - r.left) / r.width) * 2 - 1; my = -(((e.clientY - r.top) / r.height) * 2 - 1);
    let found = -1, best = 1e9;
    if (p > LAST + .08) {
      ray.setFromCamera(ndc.set(mx, my), camera);
      bounds.forEach((bb, i) => { if (ray.ray.intersectBox(bb, hit)) { const d = hit.distanceTo(camera.position); if (d < best) { best = d; found = i; } } });
    }
    uniforms.uHover.value = found;
    if (found >= 0) {
      const bb = bounds[found], top = bb.getCenter(v(0, 0, 0)); top.y = bb.max.y; top.project(camera);
      tip.textContent = SITES[found].say; tip.style.opacity = 1;
      const half = tip.offsetWidth / 2;
      tip.style.left = Math.max(half + 8, Math.min(W - half - 8, (top.x + 1) / 2 * W)) + 'px';
      tip.style.top = ((1 - top.y) / 2 * H - 12) + 'px';
    } else tip.style.opacity = 0;
  }
  const away = () => { mx = my = 9; uniforms.uHover.value = -1; tip.style.opacity = 0; };
  pin.addEventListener('pointermove', point, { passive: true });
  pin.addEventListener('pointerdown', point, { passive: true });
  pin.addEventListener('pointerleave', away);
  pin.addEventListener('pointerup', e => { if (e.pointerType === 'touch') setTimeout(away, 900); });

  /* for people who would rather watch than scroll */
  let auto = 0;
  const stop = () => { cancelAnimationFrame(auto); auto = 0; };
  ['wheel', 'touchstart', 'keydown'].forEach(n => addEventListener(n, stop, { passive: true }));
  play.addEventListener('click', () => {
    stop();
    const from = scrollY, to = from + root.getBoundingClientRect().top - (parseFloat(getComputedStyle(pin).top) || 0) + root.offsetHeight - pin.offsetHeight;
    let begin = 0;
    const step = ts => {
      if (!begin) begin = ts;
      const k = clamp((ts - begin) / 22000);
      scrollTo({ top: from + (to - from) * k, behavior: 'instant' });
      if (k < 1) auto = requestAnimationFrame(step);
    };
    auto = requestAnimationFrame(step);
  });

  new IntersectionObserver(e => { live = e[0].isIntersecting; last = 0; }).observe(root);
  let rt;
  addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => { if (Math.abs(pin.offsetWidth - W) > 2 || Math.abs(pin.offsetHeight - H) > 90) resize(); }, 150);
  });
  cv.addEventListener('webglcontextlost', e => e.preventDefault());
  resize();
  requestAnimationFrame(frame);
}
