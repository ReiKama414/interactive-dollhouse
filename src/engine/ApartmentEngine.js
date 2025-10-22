import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/* Cyberpunk apartment scene: three.js build, camera, furniture editor and the cyber cat.
   The React UI reads renderVals() each render. */
export default class ApartmentEngine {
  /* refs: React refs for the canvas + panels; props: start options; onChange: re-render hook */
  constructor(refs, props, onChange) {
    Object.assign(this, refs);
    this.props = props || {};
    this.onChange = onChange;
    this.T = THREE;
  }
  setState(patch) {
    this.state = Object.assign({}, this.state, typeof patch === 'function' ? patch(this.state) : patch);
    if (this.onChange) this.onChange();
  }


  WALLS = [{n:'CHARCOAL',c:'#23262c'},{n:'GRAPHITE',c:'#2c3037'},{n:'GUNMETAL',c:'#343a42'},{n:'CONCRETE',c:'#4a4e55'},{n:'INK BLUE',c:'#1d2430'},{n:'BONE',c:'#b9bcc0'}];
  FLOORS = [{n:'DARK MARBLE',c:'#474c55'},{n:'SLATE',c:'#4a4f57'},{n:'POLISHED',c:'#6c727a'},{n:'OAK',c:'#6b5138'},{n:'OBSIDIAN',c:'#1e2126'}];
  ACCENTS = [{n:'CYAN / MAGENTA',a:'#22d3ee',b:'#f0559c'},{n:'VIOLET / CYAN',a:'#a78bfa',b:'#38bdf8'},{n:'ICE / AMBER',a:'#7dd3fc',b:'#fbbf24'},{n:'MAGENTA / VIOLET',a:'#f0559c',b:'#8b5cf6'}];
  CATS = ['ESSENTIAL','LIVING','TECH','DECOR','KITCHEN'];
  STAGE = {floor:0, walls:0.5, kitchen:1.5, bath:1.9, bed:2.3, desk:2.8, monitors:3.4, items:3.7, city:5.2, neon:5.7, done:7.2};

  DEFS = {
    desk:      {label:'L-DESK',      cat:0, fp:[2.9, 1.55], build:'buildDesk'},
    chair:     {label:'GAMING CHAIR',cat:0, fp:[0.8, 0.8],  build:'buildChair'},
    bed:       {label:'DOUBLE BED',  cat:0, fp:[2.16, 3.1], build:'buildBed'},
    storage:   {label:'DRAWERS',     cat:0, fp:[0.56, 0.6], build:'buildStorage'},
    sidetable: {label:'SIDE TABLE',  cat:0, fp:[0.5, 0.5],  build:'buildSideTable'},
    divider:   {label:'SLAT DIVIDER',cat:0, fp:[1.9, 0.2],  build:'buildDivider'},
    sofa:      {label:'SOFA',        cat:1, fp:[1.9, 0.9],  build:'buildSofa'},
    lounge:    {label:'LOUNGE CHAIR',cat:1, fp:[0.92, 0.92],build:'buildLounge'},
    coffee:    {label:'COFFEE TABLE',cat:1, fp:[1.1, 0.6],  build:'buildCoffee'},
    rug:       {label:'RUG',         cat:1, fp:[2.8, 2.0],  build:'buildRug', flat:true},
    monitor:   {label:'MONITOR',     cat:2, fp:[0.66, 0.3], build:'buildMonitor'},
    pc:        {label:'PC TOWER',    cat:2, fp:[0.3, 0.56], build:'buildPC'},
    speaker:   {label:'SPEAKERS',    cat:2, fp:[0.7, 0.24], build:'buildSpeaker'},
    ledpanel:  {label:'LED PANEL',   cat:2, fp:[0.9, 0.12], build:'buildLedPanel', wall:true, y:2.1},
    plant:     {label:'PLANT',       cat:3, fp:[0.62, 0.62],build:'buildPlant'},
    shelf:     {label:'BOOKSHELF',   cat:3, fp:[1.0, 0.42], build:'buildShelf'},
    wallshelf: {label:'WALL SHELF',  cat:3, fp:[1.5, 0.34], build:'buildWallShelf', wall:true, y:1.85},
    lamp:      {label:'FLOOR LAMP',  cat:3, fp:[0.5, 0.5],  build:'buildLamp'},
    poster:    {label:'POSTER',      cat:3, fp:[0.9, 0.08], build:'buildPoster', wall:true, y:2.0},
    neonsign:  {label:'NEON SIGN',   cat:3, fp:[1.2, 0.1],  build:'buildNeonSign', wall:true, y:2.35},
    pegboard:  {label:'PEGBOARD',    cat:3, fp:[1.8, 0.12], build:'buildPegboard', wall:true, y:2.1},
    props:     {label:'BOOKS & MUG', cat:3, fp:[0.62, 0.42],build:'buildProps'},
    cabinet:   {label:'CABINET',     cat:4, fp:[1.1, 0.62], build:'buildCabinet'},
    dining:    {label:'DINING TABLE',cat:4, fp:[1.3, 1.3],  build:'buildDining'},
    diningchair:{label:'DINING CHAIR',cat:4,fp:[0.6, 0.6],  build:'buildDiningChair'},
    stool:     {label:'STOOL',       cat:4, fp:[0.44, 0.44],build:'buildStool'},
    rack:      {label:'SHOE RACK',   cat:4, fp:[1.05, 0.44],build:'buildRack'},
    console:   {label:'CONSOLE',     cat:4, fp:[0.9, 0.36], build:'buildConsole'}
  };

  state = {ready:false, view:'room', time:'night', wall:0, floor:0, accent:0, cat:0, catOpen:false, catMode:'auto',
    leftOpen:true, libOpen:true, selName:null, selHint:'', count:0, neonV:100, brightV:100, introRunning:true};

  async mount() {
    this.state = Object.assign({}, this.state, {
      view:this.props.startView || 'room',
      time:this.props.startTime === 'day' ? 'day' : 'night',
      neonV:Math.round((this.props.neonIntensity ?? 1)*100),
      brightV:Math.round((this.props.roomBrightness ?? 1)*100)
    });
    if (this.canvasRef.current.__built) return;
    this.canvasRef.current.__built = 1;
    this.build();
    this.bind();
    this.loop();
    if (this.loadRef.current) this.loadRef.current.style.display = 'none';
    this.setState({ready:true, count:this.items.length});
    this.layout();
  }

  update() { this.layout(); }

  dispose() {
    cancelAnimationFrame(this.raf);
    clearInterval(this._iv);
    window.removeEventListener('resize', this._onResize);
    if (this._ro) this._ro.disconnect();
    window.removeEventListener('keydown', this._onKey);
    if (this.renderer) this.renderer.dispose();
  }

  /* ============ geometry helpers ============ */
  rrect(w, h, r) {
    const T = this.T, s = new T.Shape(), x = -w/2, y = -h/2;
    r = Math.max(0.001, Math.min(r, Math.min(w, h)/2 - 0.002));
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }
  rbox(w, h, d, r = 0.04, bev = 0.014) {
    const T = this.T;
    bev = Math.min(bev, d/2 - 0.001, w/4, h/4);
    const dep = Math.max(d - bev*2, 0.002);
    const g = new T.ExtrudeGeometry(this.rrect(w, h, r), {depth:dep, bevelEnabled:true, bevelSize:bev, bevelThickness:bev, bevelSegments:2, curveSegments:4, steps:1});
    g.translate(0, 0, -dep/2);
    g.computeVertexNormals();
    return g;
  }
  mat(color, o = {}) { return new this.T.MeshStandardMaterial(Object.assign({color:new this.T.Color(color), roughness:0.72, metalness:0.06, envMapIntensity:0.45}, o)); }
  m(geo, material, x = 0, y = 0, z = 0) {
    const mesh = new this.T.Mesh(geo, material);
    mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true;
    return mesh;
  }
  /* box centered on (x,y,z), depth along Z */
  box(w, h, d, material, x, y, z, r) { return this.m(this.rbox(w, h, d, r === undefined ? 0.035 : r), material, x, y, z); }
  /* horizontal slab: w along X, d along Z, thickness t */
  slab(w, d, t, material, x, y, z, r) {
    const mesh = this.m(this.rbox(w, d, t, r === undefined ? 0.03 : r), material, x, y, z);
    mesh.rotation.x = -Math.PI/2;
    return mesh;
  }
  cyl(rt, rb, h, material, x, y, z, seg = 14) {
    const mesh = new this.T.Mesh(new this.T.CylinderGeometry(rt, rb, h, seg), material);
    mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true;
    return mesh;
  }
  tex(w, h, draw, rep) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new this.T.CanvasTexture(c);
    t.colorSpace = this.T.SRGBColorSpace; t.anisotropy = 4;
    if (rep) { t.wrapS = t.wrapT = this.T.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
    return t;
  }

  /* ============ generated models (ComfyUI Pixal3D → Blender → assets/*.glb) ============ */
  /* resolves to the glTF scene, or null (file:// pages, offline, missing file) → procedural fallback */
  loadGLB(url) {
    if (!this._gltf) this._gltf = Promise.resolve(new GLTFLoader());
    return this._gltf.then(loader => loader ? new Promise(res => loader.load(url, g => res(g.scene), undefined, () => res(null))) : null);
  }
  /* centre on the floor, scale to a target height, let baked glow read as light */
  prepGLB(scene, height, glow) {
    const T = this.T;
    const box = new T.Box3().setFromObject(scene), size = new T.Vector3(), c = new T.Vector3();
    box.getSize(size); box.getCenter(c);
    const s = height/size.y;
    const holder = new T.Group();
    scene.position.set(-c.x*s, -box.min.y*s, -c.z*s);
    scene.scale.setScalar(s);
    scene.traverse(n => {
      if (!n.isMesh) return;
      n.castShadow = true; n.receiveShadow = true;
      const m = n.material;
      if (m && m.map && glow) { m.emissive = new T.Color('#ffffff'); m.emissiveMap = m.map; m.emissiveIntensity = glow; }
      if (m) { m.roughness = Math.min(m.roughness ?? 1, 0.7); m.metalness = 0; }
    });
    holder.add(scene);
    return holder;
  }

  /* ============ registries ============ */
  reg(light, day, night, o = {}) {
    this.lightReg.push({light, day, night, on:o.on ?? this.STAGE.walls, neon:!!o.neon, warm:!!o.warm});
    light.intensity = 0;
    return light;
  }
  regEm(material, day, night, o = {}) {
    this.emReg.push({material, day, night, on:o.on ?? this.STAGE.neon, neon:o.neon !== false, opacity:!!o.opacity});
    if (o.opacity) material.opacity = 0; else material.emissiveIntensity = 0;
    return material;
  }
  regAccent(t, which) { this.accentReg.push({target:t, which:which || 'a'}); return t; }
  glowPatch(x, z, r, which, day, night) {
    const T = this.T;
    if (!this.glowTex) this.glowTex = this.tex(128, 128, (c, w, h) => {
      const g = c.createRadialGradient(w/2, h/2, 0, w/2, h/2, w/2);
      g.addColorStop(0, 'rgba(255,255,255,.85)'); g.addColorStop(0.45, 'rgba(255,255,255,.28)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
    });
    const mtl = new T.MeshBasicMaterial({map:this.glowTex, transparent:true, opacity:0, blending:T.AdditiveBlending, depthWrite:false, color:new T.Color('#22d3ee')});
    this.regAccent(mtl, which);
    this.emReg.push({material:mtl, day:day ?? 0.1, night:night ?? 0.5, on:this.STAGE.neon, neon:true, opacity:true});
    const p = new T.Mesh(new T.PlaneGeometry(r*2, r*2), mtl);
    p.rotation.x = -Math.PI/2; p.position.set(x, 0.015, z);
    this.shell.add(p);
    return p;
  }
  animIn(obj, start, dur, kind) {
    obj.userData.y0 = obj.position.y;
    this.anim.push({obj, start, dur:dur || 0.6, kind:kind || 'pop', s:obj.scale.x});
    return obj;
  }

  /* ============ build ============ */
  build() {
    const T = this.T, canvas = this.canvasRef.current;
    this.lightReg = []; this.emReg = []; this.accentReg = []; this.anim = []; this.items = []; this.idc = 0;
    this.mix = this.state.time === 'night' ? 1 : 0; this.mixTarget = this.mix;
    this.neonK = this.state.neonV/100; this.brightK = this.state.brightV/100;

    this.renderer = new T.WebGLRenderer({canvas, antialias:true, preserveDrawingBuffer:true});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.outputColorSpace = T.SRGBColorSpace;

    this.scene = new T.Scene();
    this.scene.background = new T.Color('#07080c');
    this.scene.fog = new T.Fog('#07080c', 28, 78);
    this.scene.environment = this.envMap();

    this.camera = new T.PerspectiveCamera(38, 1, 0.1, 240);
    this.VIEWS = {
      room:{r:17.2, theta:0.42, phi:0.9, t:[0.3, 0.75, 0.45]},
      desk:{r:1.95, theta:0.08, phi:1.46, t:[-0.72, 1.16, -3.5]},
      bed:{r:5.4, theta:1.18, phi:0.98, t:[-4.05, 1.0, -1.9]},
      kitchen:{r:4.5, theta:-0.95, phi:1.0, t:[4.3, 1.15, 0.2]},
      bath:{r:3.5, theta:-0.52, phi:1.04, t:[3.85, 1.1, 3.3]}
    };
    const v0 = this.VIEWS[this.state.view] || this.VIEWS.room;
    this.cam = {r:v0.r, theta:v0.theta, phi:v0.phi, target:new T.Vector3(v0.t[0], v0.t[1], v0.t[2])};
    this.tween = null;

    this.ray = new T.Raycaster();
    this.ground = new T.Plane(new T.Vector3(0, 1, 0), 0);
    this.ptrs = new Map();

    this.shell = new T.Group(); this.scene.add(this.shell);
    this.itemGroup = new T.Group(); this.scene.add(this.itemGroup);

    this.room = {W:10.5, D:8.2, H:3.3, th:0.24};
    this.blockers = [
      {x0:4.05, x1:5.3, z0:-1.35, z1:1.5},    // kitchen run
      {x0:4.25, x1:5.3, z0:1.5, z1:2.6},      // fridge
      {x0:2.5, x1:5.3, z0:2.55, z1:4.2},      // bathroom
      {x0:1.7, x1:2.6, z0:2.9, z1:3.2},        // bath door swing
      {x0:0.95, x1:2.6, z0:2.5, z1:2.78}      // entrance wall
    ];

    this.materials();
    this.lights();
    this.shellBuild();
    this.kitchenZone();
    this.bathZone();
    this.entranceZone();
    this.initialItems();
    this.buildCat();
    this.helpers();

    this.applyWall(this.state.wall, true);
    this.applyFloor(this.state.floor, true);
    this.applyAccent(this.state.accent, true);
    this.introCam = this.props.playIntro === false ? null : {k:0, dur:this.STAGE.done,
      from:{r:27, theta:0.3, phi:0.5, t:new T.Vector3(0.4, 1.6, 0.6)}};
    this.t0 = performance.now() - (this.props.playIntro === false ? 99000 : 0);
    this.resize();
  }

  envMap() {
    const t = this.tex(512, 256, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#0a0d18'); g.addColorStop(0.55, '#1a1430'); g.addColorStop(1, '#262a33');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      [['#2ad6ee', 90, 150, 70], ['#f0559c', 300, 120, 90], ['#8b5cf6', 420, 170, 60], ['#ffcf94', 200, 70, 40]].forEach(b => {
        const rg = c.createRadialGradient(b[1], b[2], 0, b[1], b[2], b[3]);
        rg.addColorStop(0, b[0]); rg.addColorStop(1, 'rgba(0,0,0,0)');
        c.globalAlpha = 0.55; c.fillStyle = rg; c.fillRect(b[1] - b[3], b[2] - b[3], b[3]*2, b[3]*2); c.globalAlpha = 1;
      });
    });
    t.mapping = this.T.EquirectangularReflectionMapping;
    return t;
  }

  materials() {
    const T = this.T;
    this.concreteTex = this.tex(512, 512, (c, w, h) => {
      c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 2600; i++) {
        const v = 226 + Math.random()*30;
        c.fillStyle = 'rgba(' + (v|0) + ',' + (v|0) + ',' + (v|0) + ',.5)';
        c.fillRect(Math.random()*w, Math.random()*h, 2 + Math.random()*5, 2 + Math.random()*5);
      }
      c.strokeStyle = 'rgba(180,180,180,.35)'; c.lineWidth = 2;
      for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(Math.random()*w, 0); c.lineTo(Math.random()*w, h); c.stroke(); }
    }, [2, 1]);
    this.tileTex = this.tex(512, 512, (c, w, h) => {
      c.fillStyle = '#e8e9ec'; c.fillRect(0, 0, w, h);
      const n = 2, s = w/n;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        c.fillStyle = 'rgba(255,255,255,' + (0.5 + ((i + j) % 2)*0.28) + ')';
        c.fillRect(i*s + 4, j*s + 4, s - 8, s - 8);
        c.strokeStyle = 'rgba(96,102,112,.55)'; c.lineWidth = 4;
        c.strokeRect(i*s + 4, j*s + 4, s - 8, s - 8);
      }
      c.globalAlpha = 0.16;
      for (let i = 0; i < 220; i++) { c.fillStyle = Math.random() > 0.5 ? '#ffffff' : '#6d747f'; c.fillRect(Math.random()*w, Math.random()*h, 20 + Math.random()*80, 2); }
      c.globalAlpha = 1;
    }, [5.2, 4.1]);

    // large-format dark marble: soft mottling, branching pale veins, thin grout
    this.marbleTex = this.tex(1024, 1024, (c, w, h) => {
      let s = 23;
      const rnd = () => { s = (s*9301 + 49297) % 233280; return s/233280; };
      const n = 2, ts = w/n;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const v = 150 + ((i*3 + j*5) % 4)*9;
        c.fillStyle = 'rgb(' + v + ',' + v + ',' + (v + 4) + ')'; c.fillRect(i*ts, j*ts, ts, ts);
        c.save(); c.beginPath(); c.rect(i*ts, j*ts, ts, ts); c.clip();
        for (let k = 0; k < 40; k++) {
          const rg = c.createRadialGradient(0, 0, 0, 0, 0, 40 + rnd()*90);
          const a = rnd()*0.12;
          rg.addColorStop(0, rnd() > 0.5 ? 'rgba(255,255,255,' + a + ')' : 'rgba(40,42,48,' + a + ')'); rg.addColorStop(1, 'rgba(0,0,0,0)');
          c.save(); c.translate(i*ts + rnd()*ts, j*ts + rnd()*ts); c.fillStyle = rg; c.fillRect(-140, -140, 280, 280); c.restore();
        }
        for (let k = 0; k < 5; k++) {
          let x = i*ts + rnd()*ts, y = j*ts, dx = (rnd() - 0.5)*3, wdt = 0.6 + rnd()*2.2;
          c.strokeStyle = 'rgba(255,255,255,' + (0.25 + rnd()*0.45) + ')'; c.lineWidth = wdt;
          c.beginPath(); c.moveTo(x, y);
          while (y < (j + 1)*ts) {
            dx += (rnd() - 0.5)*1.6; dx = Math.max(-3, Math.min(3, dx));
            x += dx*4; y += 6 + rnd()*8; c.lineTo(x, y);
            if (rnd() > 0.94) { c.stroke(); c.lineWidth = Math.max(0.4, wdt*(0.4 + rnd()*0.6)); c.beginPath(); c.moveTo(x, y); }
          }
          c.stroke();
        }
        c.restore();
        c.strokeStyle = 'rgba(20,22,26,.85)'; c.lineWidth = 3; c.strokeRect(i*ts + 1.5, j*ts + 1.5, ts - 3, ts - 3);
      }
    }, [0.6, 0.6]);   // slab UVs are in metres → one 2×2 texture per ~1.65 m (≈0.8 m tiles)
    this.floorMat = this.mat('#3d424a', {roughness:0.2, metalness:0.35, map:this.marbleTex, envMapIntensity:1.1});
    this.wallMat = this.mat('#23262c', {roughness:0.88, map:this.concreteTex, envMapIntensity:0.25});
    this.wallMat2 = this.mat('#1e2127', {roughness:0.9, map:this.concreteTex, envMapIntensity:0.25});
    this.baseMat = this.mat('#101319', {roughness:0.5, metalness:0.2});
    this.trimMat = this.mat('#0d0f14', {roughness:0.55, metalness:0.28});
    this.metalMat = this.mat('#9aa2ab', {roughness:0.28, metalness:0.82, envMapIntensity:1.1});
    this.darkMetal = this.mat('#20242b', {roughness:0.38, metalness:0.62, envMapIntensity:0.8});
    this.darkMat = this.mat('#16191f', {roughness:0.6, metalness:0.2});
    this.panelMat = this.mat('#22272e', {roughness:0.66, metalness:0.12});
    this.woodMat = this.mat('#4b3826', {roughness:0.7});
    this.stoneMat = this.mat('#c9cdd3', {roughness:0.4, metalness:0.1, envMapIntensity:0.7});
    this.fabricMat = this.mat('#22262e', {roughness:0.96});
    this.fabricMat2 = this.mat('#2e343d', {roughness:0.95});
    this.leatherMat = this.mat('#1c2026', {roughness:0.52, metalness:0.1, envMapIntensity:0.6});
    this.potMat = this.mat('#dcdcd8', {roughness:0.6});
    this.leafA = this.mat('#3c7a52', {roughness:0.82});
    this.leafB = this.mat('#2d5c41', {roughness:0.82});
    this.glassMat = new T.MeshPhysicalMaterial({color:'#9fc7d8', transparent:true, opacity:0.13, roughness:0.08, metalness:0, side:T.DoubleSide, envMapIntensity:1.2, depthWrite:false});
  }

  lights() {
    const T = this.T, S = this.scene;
    S.add(this.reg(new T.HemisphereLight('#cddff5', '#4c525c', 1), 2.3, 1.7, {on:0}));
    S.add(this.reg(new T.AmbientLight('#e8f0ff', 1), 1.55, 1.15, {on:0}));

    const sun = new T.DirectionalLight('#fff0d8', 1);
    sun.position.set(7.5, 11, -13);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const c = sun.shadow.camera;
    c.left = -9; c.right = 9; c.top = 9; c.bottom = -9; c.near = 1; c.far = 36;
    sun.shadow.bias = -0.0009; sun.shadow.normalBias = 0.02;
    this.sun = this.reg(sun, 2.7, 0.4, {on:this.STAGE.walls});
    this.sunDay = new T.Color('#fff0d8'); this.sunNight = new T.Color('#8ea8f0');
    S.add(sun);

    const fill = new T.DirectionalLight('#d6e4ff', 1);
    fill.position.set(-7, 6, 10);
    this.reg(fill, 0.5, 0.42, {on:0.2});
    S.add(fill);

    // window light — city / daylight wash
    const win = new T.PointLight('#cfe0ff', 1, 16, 1.7);
    win.position.set(3.3, 2.1, -3.2);
    this.reg(win, 3.0, 1.1, {on:this.STAGE.city});
    S.add(win);
    const cityBounce = this.regAccent(this.reg(new T.PointLight('#8b5cf6', 1, 14, 1.8), 0.1, 2.3, {on:this.STAGE.city, neon:true}), 'b');
    cityBounce.position.set(4.2, 1.6, -3.0);
    S.add(cityBounce);

    // ceiling ambient bounce (two soft warm sources)
    const c1 = new T.PointLight('#ffd7ac', 1, 13, 1.8);
    c1.position.set(-2.6, 3.05, -1.2);
    this.reg(c1, 0.45, 2.3, {on:this.STAGE.neon, warm:true});
    S.add(c1);
    const c2 = new T.PointLight('#ffd7ac', 1, 12, 1.8);
    c2.position.set(1.4, 3.05, 1.6);
    this.reg(c2, 0.4, 1.9, {on:this.STAGE.neon + 0.3, warm:true});
    S.add(c2);
    const c3 = new T.PointLight('#cfe0ff', 1, 11, 1.8);
    c3.position.set(-3.4, 2.7, 0.6);
    this.reg(c3, 0.3, 1.4, {on:this.STAGE.neon + 0.15});
    S.add(c3);
    const c4 = new T.PointLight('#ffd0aa', 1, 10, 1.8);
    c4.position.set(1.8, 2.5, 3.2);
    this.reg(c4, 0.3, 1.1, {on:this.STAGE.neon + 0.45, warm:true});
    S.add(c4);
  }

  /* ---------- shell ---------- */
  shellBuild() {
    const T = this.T, S = this.shell, {W, D, H, th} = this.room;

    const baseG = new T.Group();
    const plinth = this.slab(W + 1.0, D + 1.0, 0.55, this.baseMat, 0, -0.28, 0, 0.06);
    const floor = this.slab(W, D, 0.22, this.floorMat, 0, -0.11, 0, 0.04);
    baseG.add(plinth, floor);
    baseG.scale.set(0.02, 1, 0.02);
    this.anim.push({obj:baseG, start:this.STAGE.floor, dur:0.8, kind:'spread'});
    S.add(baseG);

    const wallG = new T.Group(); S.add(wallG);
    const wall = (w, h, d, x, y, z, mtl) => {
      const g = this.rbox(w, h, d, 0.02);
      g.translate(0, h/2, 0);
      const mesh = this.m(g, mtl, x, y, z);
      wallG.add(mesh);
      return mesh;
    };
    // back wall: solid left part + window opening on the right
    const winX0 = 1.75, winX1 = 4.75, winTop = 3.05, sill = 0.06;
    const backW = [
      wall(W/2 + winX0, H, th, (-W/2 + winX0)/2, 0, -D/2 + th/2, this.wallMat),
      wall(W/2 - winX1, H, th, (winX1 + W/2)/2, 0, -D/2 + th/2, this.wallMat),
      wall(winX1 - winX0, sill, th, (winX0 + winX1)/2, 0, -D/2 + th/2, this.wallMat),
      wall(winX1 - winX0, H - winTop, th, (winX0 + winX1)/2, 0, -D/2 + th/2, this.wallMat)
    ];
    backW[3].position.y = winTop;
    const leftW = wall(th, H, D, -W/2 + th/2, 0, 0, this.wallMat2);
    const rightW = wall(th, H, D, W/2 - th/2, 0, 0, this.wallMat2);
    // full front wall up to the bathroom; like the reference cut-away, outer walls facing the
    // camera drop to a low rim instead of vanishing
    const frontW = wall(W/2 + 2.6, H, th, (-W/2 + 2.6)/2, 0, D/2 - th/2, this.wallMat2);
    const RIM = 0.12;
    this.hideWalls = [
      {m:leftW, test:c => c.x > -1.6, stub:RIM},
      {m:rightW, test:c => c.x < 1.6, stub:RIM},
      {m:frontW, test:c => c.z < 1.6, stub:RIM}
    ].concat(backW.map((m, i) => ({m, test:c => c.z > -1.6, stub:i < 3 ? RIM : 0})));
    wallG.scale.y = 0.02;
    this.anim.push({obj:wallG, start:this.STAGE.walls, dur:0.85, kind:'rise'});

    const deco = new T.Group(); S.add(deco);
    this.animIn(deco, this.STAGE.walls + 0.55, 0.7, 'pop');

    /* --- window + city --- */
    const zw = -D/2 + th, winW = winX1 - winX0, winH = winTop - sill, winCx = (winX0 + winX1)/2, winCy = (sill + winTop)/2;
    // stencil portal: the outside world is drawn only where the window opening is visible,
    // so the skyline never pokes out above or beside the walls of the cut-away model
    const portal = new T.Mesh(new T.PlaneGeometry(winW, winH), new T.MeshBasicMaterial({
      colorWrite:false, depthWrite:false, stencilWrite:true, stencilRef:1,
      stencilFunc:T.AlwaysStencilFunc, stencilZPass:T.ReplaceStencilOp}));
    portal.position.set(winCx, winCy, zw - 0.005); portal.renderOrder = -10;
    deco.add(portal);
    const outside = o => Object.assign(o, {stencilWrite:true, stencilRef:1, stencilFunc:T.EqualStencilFunc,
      stencilFail:T.KeepStencilOp, stencilZFail:T.KeepStencilOp, stencilZPass:T.KeepStencilOp});
    this.outsideMat = outside;
    this.cityNight = this.tex(1024, 1024, (x, w, h) => this.drawCity(x, w, h, true));
    this.cityDay = this.tex(1024, 1024, (x, w, h) => this.drawCity(x, w, h, false));
    this.cityMatN = outside(new T.MeshBasicMaterial({map:this.cityNight, transparent:true, opacity:0, fog:false}));
    this.cityMatD = outside(new T.MeshBasicMaterial({map:this.cityDay, transparent:true, opacity:0, fog:false}));
    const cw = winW*2.6, ch = 8.2;
    const cn = new T.Mesh(new T.PlaneGeometry(cw, ch), this.cityMatN); cn.position.set(winCx + 0.6, 0.9, zw - 2.6);
    const cd = new T.Mesh(new T.PlaneGeometry(cw, ch), this.cityMatD); cd.position.set(winCx + 0.6, 0.9, zw - 2.65);
    deco.add(cn, cd);
    // billboards hanging off the nearer towers
    const board = (wd, ht, draw, x, y, z, which) => {
      const t = this.tex(256, Math.round(256*ht/wd), draw);
      const bm = outside(new T.MeshBasicMaterial({map:t, transparent:true, opacity:0, fog:false}));
      if (which) this.regAccent(bm, which);
      this.emReg.push({material:bm, day:0.55, night:1, on:this.STAGE.city + 0.2, neon:true, opacity:true});
      const b = new T.Mesh(new T.PlaneGeometry(wd, ht), bm); b.position.set(x, y, z); deco.add(b);
    };
    board(0.9, 1.5, (x, w, h) => {
      const g2 = x.createLinearGradient(0, 0, w, h); g2.addColorStop(0, '#3b1d8f'); g2.addColorStop(1, '#7a2fd0');
      x.fillStyle = g2; x.fillRect(0, 0, w, h);
      x.fillStyle = 'rgba(255,255,255,.12)'; for (let i = 0; i < h; i += 6) x.fillRect(0, i, w, 2);
      const rg = x.createRadialGradient(w*0.5, h*0.4, 6, w*0.5, h*0.4, w*0.42);
      rg.addColorStop(0, 'rgba(160,220,255,.95)'); rg.addColorStop(1, 'rgba(120,80,255,0)');
      x.fillStyle = rg; x.fillRect(0, 0, w, h);
      x.fillStyle = '#e9f4ff'; x.font = '700 46px "Space Grotesk", sans-serif'; x.textAlign = 'center';
      x.fillText('NEO//', w/2, h*0.78); x.font = '500 22px "JetBrains Mono", monospace'; x.fillText('SYNTH 2099', w/2, h*0.86);
      x.strokeStyle = '#8ff2ff'; x.lineWidth = 6; x.strokeRect(5, 5, w - 10, h - 10);
    }, winX0 + 1.3, 2.2, zw - 1.7);
    board(0.62, 0.95, (x, w, h) => {
      x.fillStyle = '#0d1530'; x.fillRect(0, 0, w, h);
      x.shadowColor = '#4fe8ff'; x.shadowBlur = 18; x.fillStyle = '#8ff2ff';
      x.font = '700 64px "Space Grotesk", sans-serif'; x.textAlign = 'center';
      x.fillText('24', w/2, h*0.38); x.fillText('HR', w/2, h*0.62);
      x.font = '500 26px "JetBrains Mono", monospace'; x.fillText('RAMEN', w/2, h*0.84);
    }, winX0 + 0.55, 0.95, zw - 2.1, 'a');

    // vertical neon sign outside the glass
    const kanji = this.tex(256, 640, (x, w, h) => {
      x.clearRect(0, 0, w, h);
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = '700 150px "Space Grotesk", "Hiragino Sans", sans-serif';
      x.shadowColor = '#ff6ad5'; x.shadowBlur = 44; x.fillStyle = '#ffe6f7';
      x.fillText('未', w/2, 170); x.fillText('来', w/2, 400);
      x.strokeStyle = 'rgba(255,120,210,.5)'; x.lineWidth = 6; x.strokeRect(24, 40, w - 48, 520);
    });
    const kanjiMat = this.regAccent(outside(new T.MeshBasicMaterial({map:kanji, transparent:true, opacity:0, fog:false, color:new T.Color('#f0559c')})), 'b');
    this.emReg.push({material:kanjiMat, day:0.35, night:1, on:this.STAGE.city, neon:true, opacity:true});
    const kanjiM = new T.Mesh(new T.PlaneGeometry(0.8, 2.0), kanjiMat);
    kanjiM.position.set(winX1 - 0.7, 1.95, zw - 0.9);
    deco.add(kanjiM);

    // glass + mullions + sill + blinds
    const glass = new T.Mesh(new T.PlaneGeometry(winW, winH), this.glassMat);
    glass.position.set(winCx, winCy, zw - 0.02); deco.add(glass);
    const frame = this.darkMetal;
    for (let i = 1; i < 3; i++) deco.add(this.box(0.05, winH, 0.09, frame, winX0 + winW*i/3, winCy, zw, 0.01));
    deco.add(this.box(winW, 0.07, 0.11, frame, winCx, winTop, zw, 0.01));
    deco.add(this.box(winW, 0.07, 0.11, frame, winCx, sill, zw, 0.01));
    deco.add(this.box(winW + 0.2, 0.1, 0.24, this.trimMat, winCx, sill - 0.03, zw + 0.08, 0.02));
    for (let i = 0; i < 14; i++) {
      const b = this.box(1.15, 0.045, 0.1, this.mat('#14171d', {roughness:0.6}), winX0 + 0.62, winTop - 0.12 - i*0.12, zw + 0.06, 0.01);
      b.rotation.x = -0.4; deco.add(b);
    }

    /* --- wall trim + LED coves --- */
    const cove = (w, d, x, z, which) => {
      const mtl = this.regAccent(this.regEm(this.mat('#22d3ee', {emissive:'#22d3ee', emissiveIntensity:1, roughness:0.4}), 0.12, 1.3), which);
      const g = new T.Mesh(this.rbox(w, 0.045, d, 0.015), mtl);
      g.position.set(x, 0.1, z); deco.add(g);
    };
    cove(W - 0.7, 0.06, -0.2, -D/2 + 0.3, 'a');
    cove(0.06, D - 1.4, -W/2 + 0.32, -0.4, 'a');
    this.glowPatch(-0.2, -D/2 + 0.62, 1.5, 'a', 0.05, 0.42);
    this.glowPatch(-W/2 + 0.6, -0.4, 1.4, 'a', 0.05, 0.36);
    this.glowPatch(winCx, -D/2 + 1.1, 2.7, 'b', 0.06, 0.62);

    // baseboard
    deco.add(this.box(W - 0.5, 0.1, 0.04, this.trimMat, 0, 0.05, -D/2 + th + 0.02, 0.01));
  }

  drawCity(x, w, h, night) {
    // sky across the top third, then three layers of towers running all the way down,
    // so a steep look through the glass lands on lit facades instead of empty sky
    const g = x.createLinearGradient(0, 0, 0, h);
    if (night) { g.addColorStop(0, '#04050d'); g.addColorStop(0.28, '#1a0f3a'); g.addColorStop(0.5, '#3a1658'); g.addColorStop(1, '#12081f'); }
    else { g.addColorStop(0, '#8fb2d0'); g.addColorStop(0.35, '#c4d5e3'); g.addColorStop(1, '#9aa8b6'); }
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    let seed = 11;
    const rnd = () => { seed = (seed*9301 + 49297) % 233280; return seed/233280; };
    if (night) for (let i = 0; i < 70; i++) { x.fillStyle = 'rgba(200,220,255,' + rnd()*0.5 + ')'; x.fillRect(rnd()*w, rnd()*h*0.2, 2, 2); }
    const cols = ['#5ff0ff', '#ff5fd2', '#fff0c2', '#9f7bff', '#7dffd0'];
    const layer = (n, top0, top1, bw0, bw1, body, lit, win) => {
      for (let i = 0; i < n; i++) {
        const bw = bw0 + rnd()*(bw1 - bw0), bx = rnd()*(w + bw) - bw, by = h*(top0 + rnd()*(top1 - top0));
        x.fillStyle = body(); x.fillRect(bx, by, bw, h - by);
        x.fillStyle = night ? 'rgba(120,90,200,.22)' : 'rgba(255,255,255,.16)';
        x.fillRect(bx, by, Math.max(3, bw*0.06), h - by);
        for (let yy = by + 10; yy < h - 6; yy += win[1]) {
          for (let xx = bx + 6; xx < bx + bw - 6; xx += win[0]) {
            if (rnd() > lit) {
              x.fillStyle = night ? cols[(rnd()*5)|0] : '#f4f8fa';
              x.globalAlpha = night ? 0.25 + rnd()*0.7 : 0.45;
              x.fillRect(xx, yy, win[0]*0.5, win[1]*0.55);
              x.globalAlpha = 1;
            }
          }
        }
        if (night && rnd() > 0.7) {
          x.save(); x.shadowColor = cols[(rnd()*5)|0]; x.shadowBlur = 26;
          x.fillStyle = 'rgba(255,255,255,.85)';
          x.fillRect(bx + 6, by + 20 + rnd()*h*0.3, bw - 12, 9);
          x.restore();
        }
      }
    };
    layer(38, 0.14, 0.36, 40, 100, () => night ? 'rgba(26,18,58,.92)' : 'rgba(150,166,184,.75)', night ? 0.72 : 0.93, [10, 13]);
    layer(30, 0.3, 0.55, 60, 140, () => night ? 'rgba(12,12,30,' + (0.85 + rnd()*0.15) + ')' : 'rgba(118,134,154,' + (0.7 + rnd()*0.25) + ')', night ? 0.5 : 0.88, [13, 16]);
    layer(14, 0.5, 0.75, 120, 230, () => night ? 'rgb(7,8,18)' : 'rgb(96,110,128)', night ? 0.42 : 0.86, [17, 20]);
    if (night) {
      // street glow at the base of the canyon
      const sg = x.createLinearGradient(0, h*0.82, 0, h);
      sg.addColorStop(0, 'rgba(255,80,200,0)'); sg.addColorStop(1, 'rgba(255,90,210,.38)');
      x.fillStyle = sg; x.fillRect(0, h*0.82, w, h*0.18);
      for (let i = 0; i < 7; i++) {
        const sx = 40 + rnd()*(w - 80), sy = h*(0.3 + rnd()*0.5);
        x.save(); x.shadowColor = i % 2 ? '#ff4fd0' : '#4fe8ff'; x.shadowBlur = 36;
        x.fillStyle = i % 2 ? '#ff85dd' : '#8ff2ff';
        for (let k = 0; k < 4; k++) x.fillRect(sx, sy + k*34, 22 + (k % 2)*16, 20);
        x.restore();
      }
      x.fillStyle = 'rgba(110,70,240,.12)'; x.fillRect(0, 0, w, h);
    }
  }

  /* ---------- kitchen ---------- */
  kitchenZone() {
    const T = this.T, g = new T.Group(), {W, th} = this.room;
    const xw = W/2 - th, cabX = xw - 0.31;
    const cab = this.mat('#242932', {roughness:0.55, metalness:0.15});
    const runZ0 = -1.3, runZ1 = 1.45, runL = runZ1 - runZ0, runCz = (runZ0 + runZ1)/2;

    g.add(this.box(0.62, 0.84, runL, cab, cabX, 0.44, runCz, 0.03));
    g.add(this.slab(0.66, runL + 0.05, 0.07, this.stoneMat, cabX - 0.01, 0.885, runCz, 0.02));
    // doors + handles
    for (let i = 0; i < 4; i++) {
      const z = runZ0 + 0.35 + i*0.68;
      g.add(this.box(0.03, 0.7, 0.62, this.mat('#252a32', {roughness:0.5, metalness:0.2}), cabX + 0.3, 0.44, z, 0.02));
      g.add(this.box(0.03, 0.035, 0.34, this.metalMat, cabX + 0.33, 0.7, z, 0.015));
    }
    // sink
    g.add(this.box(0.44, 0.09, 0.56, this.mat('#2d333b', {roughness:0.22, metalness:0.7}), cabX - 0.02, 0.875, -0.55, 0.03));
    g.add(this.cyl(0.022, 0.026, 0.34, this.metalMat, cabX + 0.18, 1.06, -0.55, 10));
    const spout = this.cyl(0.02, 0.02, 0.2, this.metalMat, cabX + 0.08, 1.21, -0.55, 10);
    spout.rotation.z = Math.PI/2; g.add(spout);
    // induction cooktop
    g.add(this.slab(0.46, 0.5, 0.03, this.mat('#0c0e12', {roughness:0.2, metalness:0.4}), cabX - 0.02, 0.925, 0.75, 0.02));
    [[-0.11, -0.11], [0.11, 0.11]].forEach(o => {
      const ring = new T.Mesh(new T.RingGeometry(0.08, 0.1, 24), this.regEm(this.mat('#ff7a4d', {emissive:'#ff7a4d', emissiveIntensity:1, roughness:0.4, side:T.DoubleSide}), 0.1, 0.7, {neon:false}));
      ring.rotation.x = -Math.PI/2; ring.position.set(cabX - 0.02 + o[0], 0.945, 0.75 + o[1]); g.add(ring);
    });
    // upper cabinets + under-cabinet warm light
    g.add(this.box(0.4, 0.72, 1.9, cab, xw - 0.2, 2.06, -0.5, 0.03));
    g.add(this.box(0.03, 0.62, 0.86, this.mat('#252a32', {roughness:0.5}), xw - 0.02, 2.06, -0.92, 0.02));
    g.add(this.box(0.03, 0.62, 0.86, this.mat('#252a32', {roughness:0.5}), xw - 0.02, 2.06, -0.06, 0.02));
    const strip = new T.Mesh(this.rbox(1.8, 0.035, 0.22, 0.01), this.regEm(this.mat('#ffd6a4', {emissive:'#ffc27d', emissiveIntensity:1, roughness:0.4}), 0.2, 1.4, {neon:false, on:this.STAGE.kitchen + 0.4}));
    strip.rotation.y = Math.PI/2; strip.position.set(xw - 0.22, 1.68, -0.5); g.add(strip);
    const kl = new T.PointLight('#ffbe86', 1, 5.5, 2);
    kl.position.set(xw - 0.7, 1.45, -0.5);
    this.reg(kl, 0.25, 1.9, {warm:true, on:this.STAGE.kitchen + 0.4});
    g.add(kl);
    // open shelf + cups
    g.add(this.slab(0.34, 1.0, 0.05, this.panelMat, xw - 0.18, 1.62, 0.95, 0.02));
    for (let i = 0; i < 3; i++) g.add(this.cyl(0.06, 0.052, 0.11, this.potMat, xw - 0.18, 1.7, 0.6 + i*0.32, 12));
    // tall unit + fridge
    g.add(this.box(0.66, 1.9, 1.0, this.mat('#8f979f', {roughness:0.26, metalness:0.7, envMapIntensity:1.0}), xw - 0.33, 0.95, 2.05, 0.04));
    g.add(this.box(0.03, 0.44, 0.04, this.metalMat, xw - 0.67, 1.3, 1.66, 0.015));
    g.add(this.box(0.03, 0.3, 0.04, this.metalMat, xw - 0.67, 0.66, 1.66, 0.015));
    g.add(this.box(0.66, 0.08, 1.0, this.trimMat, xw - 0.33, 1.94, 2.05, 0.02));
    // splashback tile
    const sb = this.m(this.rbox(0.05, 0.62, runL - 0.1, 0.01), this.mat('#2a2f37', {roughness:0.35, metalness:0.2, map:this.tileTex, envMapIntensity:0.8}), xw - 0.01, 1.22, runCz);
    g.add(sb);
    this.animIn(g, this.STAGE.kitchen, 0.75, 'pop');
    this.shell.add(g);
  }

  /* ---------- bathroom ---------- */
  bathZone() {
    const T = this.T, g = new T.Group(), {W, D, H, th} = this.room;
    const xw = W/2 - th, zf = D/2 - th, x0 = 2.6, z0 = 2.65;
    const wallM = this.mat('#1f232a', {roughness:0.85, map:this.concreteTex});
    const tileM = this.mat('#2f343c', {roughness:0.3, metalness:0.28, map:this.tileTex, envMapIntensity:1.0});
    const wl = (w, h, d, x, y, z, mtl) => {
      const b = this.rbox(w, h, d, 0.02); b.translate(0, h/2, 0);
      const mesh = this.m(b, mtl || wallM, x, y, z); g.add(mesh); return mesh;
    };
    // north wall (toward kitchen), full height
    const bz = wl(xw - x0 + 0.16, H, 0.16, (x0 + xw)/2 + 0.08, 0, z0);
    // west wall with a real door opening (z 3.0 .. 3.86)
    const wA = wl(0.16, H, 0.35, x0, 0, z0 + 0.175);
    const wB = wl(0.16, H, 0.2, x0, 0, zf + 0.1);
    const lint = wl(0.16, H - 2.12, 0.86, x0, 0, 3.43);
    lint.position.y = 2.12;
    // south wall (camera side) — auto-hidden when it would block the view
    const sW = wl(xw - x0 + 0.16, H, 0.16, (x0 + xw)/2 + 0.08, 0, zf + 0.12);
    this.hideWalls.push(
      {m:bz, test:c => c.z > 2.1},
      {m:sW, test:c => c.z < 3.4, stub:0.12},
      {m:wA, test:c => c.x > 2.15}, {m:wB, test:c => c.x > 2.15}, {m:lint, test:c => c.x > 2.15}
    );
    // tiled floor + tiled wainscot on the north wall
    g.add(this.slab(xw - x0, zf - z0 + 0.2, 0.04, tileM, (x0 + xw)/2, 0.03, (z0 + zf)/2 + 0.1, 0.02));
    g.add(this.box(xw - x0 - 0.05, 1.5, 0.05, tileM, (x0 + xw)/2, 0.78, z0 + 0.09, 0.01));

    // hinged door (hinge at x0 / z 3.0, opens out into the corridor)
    const door = new T.Group();
    const dPanel = this.box(0.06, 2.06, 0.84, this.mat('#20252c', {roughness:0.45, metalness:0.22}), 0, 1.04, 0.44, 0.02);
    door.add(dPanel);
    const smoke = new T.Mesh(new T.PlaneGeometry(0.58, 1.1), new T.MeshPhysicalMaterial({color:'#6c7a86', transparent:true, opacity:0.32, roughness:0.35, metalness:0.1, side:T.DoubleSide, envMapIntensity:0.9}));
    smoke.rotation.y = -Math.PI/2; smoke.position.set(-0.032, 1.3, 0.44); door.add(smoke);
    const smoke2 = smoke.clone(); smoke2.position.x = 0.032; door.add(smoke2);
    const handle = this.cyl(0.018, 0.018, 0.14, this.metalMat, -0.07, 1.0, 0.76, 10);
    handle.rotation.z = Math.PI/2; door.add(handle);
    door.add(this.box(0.05, 0.11, 0.04, this.metalMat, -0.04, 1.0, 0.76, 0.015));
    door.position.set(x0, 0, 3.0);
    door.userData.doorId = 'bath';
    g.add(door);
    this.doors = [{g:door, open:false, k:0, closed:0, target:-1.52, panel:dPanel}];
    // frame around the opening
    g.add(this.box(0.2, 2.14, 0.05, this.darkMetal, x0, 1.07, 2.99, 0.01));
    g.add(this.box(0.2, 2.14, 0.05, this.darkMetal, x0, 1.07, 3.87, 0.01));
    g.add(this.box(0.2, 0.05, 0.92, this.darkMetal, x0, 2.12, 3.43, 0.01));

    // glass shower in the east corner
    const shX0 = 4.24, shZ1 = 3.52;
    g.add(this.slab(xw - shX0, shZ1 - z0 - 0.1, 0.05, this.mat('#3c424a', {roughness:0.28, metalness:0.3}), (shX0 + xw)/2, 0.04, (z0 + shZ1)/2 + 0.05, 0.02));
    const sg1 = new T.Mesh(new T.PlaneGeometry(shZ1 - z0 - 0.1, 2.0), this.glassMat);
    sg1.rotation.y = Math.PI/2; sg1.position.set(shX0, 1.0, (z0 + shZ1)/2 + 0.05); g.add(sg1);
    const sg2 = new T.Mesh(new T.PlaneGeometry(xw - shX0, 2.0), this.glassMat);
    sg2.position.set((shX0 + xw)/2, 1.0, shZ1); g.add(sg2);
    g.add(this.box(0.04, 2.02, 0.04, this.darkMetal, shX0, 1.01, shZ1, 0.01));
    g.add(this.box(0.04, 2.02, 0.04, this.darkMetal, shX0, 1.01, z0 + 0.1, 0.01));
    g.add(this.box(xw - shX0, 0.04, 0.04, this.darkMetal, (shX0 + xw)/2, 2.02, shZ1, 0.01));
    g.add(this.box(0.04, 0.04, shZ1 - z0 - 0.1, this.darkMetal, shX0, 2.02, (z0 + shZ1)/2 + 0.05, 0.01));
    // matte black rain shower: head on an arm from the north wall
    const rain = this.cyl(0.12, 0.12, 0.03, this.darkMetal, (shX0 + xw)/2 + 0.1, 2.08, z0 + 0.5, 20);
    g.add(rain);
    g.add(this.box(0.035, 0.035, 0.44, this.darkMetal, (shX0 + xw)/2 + 0.1, 2.12, z0 + 0.3, 0.01));
    g.add(this.box(0.035, 0.5, 0.035, this.darkMetal, (shX0 + xw)/2 + 0.1, 1.87, z0 + 0.1, 0.01));
    g.add(this.box(0.04, 1.0, 0.04, this.darkMetal, xw - 0.08, 1.2, z0 + 0.45, 0.01));
    g.add(this.cyl(0.03, 0.03, 0.16, this.darkMetal, xw - 0.12, 1.35, z0 + 0.45, 10));
    // shower niche with bottles
    g.add(this.box(0.12, 0.05, 0.4, tileM, xw - 0.07, 1.05, shZ1 - 0.36, 0.01));
    [0, 1, 2].forEach(i => g.add(this.cyl(0.032, 0.032, 0.11 + i*0.02, this.mat(['#39424d', '#4d3a48', '#2f4a44'][i], {roughness:0.7}), xw - 0.07, 1.13 + i*0.01, shZ1 - 0.48 + i*0.12, 10)));

    // vanity + mirror + LED on the north wall
    const vx = 3.78;
    g.add(this.box(0.86, 0.2, 0.44, this.mat('#242932', {roughness:0.5}), vx, 0.62, z0 + 0.25, 0.03));
    g.add(this.slab(0.92, 0.5, 0.07, this.stoneMat, vx, 0.75, z0 + 0.25, 0.02));
    g.add(this.box(0.8, 0.14, 0.4, this.mat('#1b1f25', {roughness:0.6}), vx, 0.46, z0 + 0.24, 0.02));
    // rectangular white vessel basin + matte black tap
    g.add(this.box(0.44, 0.11, 0.32, this.potMat, vx - 0.06, 0.845, z0 + 0.27, 0.035));
    g.add(this.slab(0.36, 0.24, 0.02, this.mat('#b9bcc2', {roughness:0.35}), vx - 0.06, 0.897, z0 + 0.27, 0.03));
    const blackM = this.mat('#111317', {roughness:0.4, metalness:0.5});
    g.add(this.cyl(0.013, 0.015, 0.26, blackM, vx - 0.06, 0.9, z0 + 0.08, 10));
    const tapArm = this.cyl(0.011, 0.011, 0.13, blackM, vx - 0.06, 1.02, z0 + 0.14, 8);
    tapArm.rotation.x = Math.PI/2; g.add(tapArm);
    g.add(this.box(0.11, 0.025, 0.07, this.mat('#2c4a46', {roughness:0.5}), vx + 0.3, 0.8, z0 + 0.36, 0.012));   // soap dish
    g.add(this.cyl(0.03, 0.025, 0.09, this.mat('#3a3f48', {roughness:0.5}), vx + 0.22, 0.83, z0 + 0.14, 10));     // cup
    // backlit mirror: rounded glass + a glowing rounded ring behind it
    const mW = 0.8, mH = 0.62;
    const mShape = this.rrect(mW, mH, 0.09);
    const mirror = new T.Mesh(new T.ShapeGeometry(mShape, 6), new T.MeshStandardMaterial({color:'#8b96a3', roughness:0.06, metalness:1, envMapIntensity:1.6}));
    mirror.position.set(vx, 1.5, z0 + 0.146); g.add(mirror);
    const ring = this.rrect(mW + 0.06, mH + 0.06, 0.12);
    ring.holes.push(this.rrect(mW - 0.03, mH - 0.03, 0.08));
    const mLed = this.regEm(this.mat('#eef6ff', {emissive:'#dcecff', emissiveIntensity:1, roughness:0.4}), 0.35, 1.4, {neon:false, on:this.STAGE.bath + 0.4});
    const ledRing = new T.Mesh(new T.ShapeGeometry(ring, 8), mLed);
    ledRing.position.set(vx, 1.5, z0 + 0.141); g.add(ledRing);
    g.add(this.m(this.rbox(mW - 0.02, mH - 0.02, 0.025, 0.08), this.darkMetal, vx, 1.5, z0 + 0.13));
    const halo = new T.Mesh(new T.PlaneGeometry(mW + 0.5, mH + 0.5), this.regEm(new T.MeshBasicMaterial({map:this.glowTex || this.tex(128, 128, (c, w, h) => {
      const r = c.createRadialGradient(w/2, h/2, 0, w/2, h/2, w/2); r.addColorStop(0, 'rgba(255,255,255,.85)'); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(0, 0, w, h);
    }), color:'#cfe4ff', transparent:true, opacity:0, blending:T.AdditiveBlending, depthWrite:false}), 0.15, 0.45, {neon:false, opacity:true, on:this.STAGE.bath + 0.4}));
    halo.position.set(vx, 1.5, z0 + 0.118); g.add(halo);
    const bl = new T.PointLight('#e4efff', 1, 3.6, 2);
    bl.position.set(vx, 1.7, z0 + 0.45);
    this.reg(bl, 0.3, 1.5, {warm:true, on:this.STAGE.bath + 0.4});
    g.add(bl);
    // warm wall cove near the ceiling
    const cove = this.box(xw - x0 - 0.2, 0.04, 0.1, this.regEm(this.mat('#ffd9ae', {emissive:'#ffc78a', emissiveIntensity:1, roughness:0.4}), 0.2, 1.2, {neon:false, on:this.STAGE.bath + 0.6}), (x0 + xw)/2, 2.5, z0 + 0.14, 0.01);
    g.add(cove);
    const cl = new T.PointLight('#ffc78a', 1, 4.4, 2);
    cl.position.set((x0 + xw)/2, 2.36, (z0 + zf)/2);
    this.reg(cl, 0.3, 1.5, {warm:true, on:this.STAGE.bath + 0.6});
    g.add(cl);

    // toilet in the south-west corner
    const tl = new T.Group();
    tl.add(this.box(0.2, 0.7, 0.44, this.potMat, -0.16, 0.35, 0, 0.05));
    tl.add(this.box(0.06, 0.1, 0.16, this.metalMat, -0.04, 0.62, 0, 0.02));
    const bowl = new T.Mesh(new T.SphereGeometry(0.2, 16, 12), this.potMat);
    bowl.scale.set(1.25, 0.9, 0.82); bowl.position.set(0.16, 0.2, 0); tl.add(bowl);
    tl.add(this.slab(0.44, 0.33, 0.05, this.mat('#e4e4e0', {roughness:0.5}), 0.16, 0.4, 0, 0.12));
    // backs onto the south wall facing into the room (clear of the door opening on the west wall)
    tl.rotation.y = Math.PI/2;
    tl.position.set(3.05, 0, zf - 0.27);
    g.add(tl);

    // towel ladder + folded towels in the free corner
    const tr = new T.Group();
    [-0.16, 0.16].forEach(x => tr.add(this.box(0.03, 1.15, 0.03, this.darkMetal, x, 0.58, 0, 0.01)));
    for (let i = 0; i < 3; i++) tr.add(this.box(0.34, 0.03, 0.03, this.darkMetal, 0, 0.3 + i*0.28, 0, 0.01));
    const towelM = this.mat('#eceef1', {roughness:0.97});
    const tw1 = this.box(0.26, 0.5, 0.06, towelM, -0.05, 0.66, 0.04, 0.03);
    tr.add(tw1);
    const tw2 = this.box(0.24, 0.4, 0.06, towelM, 0.06, 0.4, 0.04, 0.03);
    tr.add(tw2);
    tr.position.set(4.74, 0, zf - 0.06); tr.rotation.y = -0.3;
    g.add(tr);
    // round upholstered pouf in front of the vanity
    const poufM = this.mat('#d9dce1', {roughness:0.9});
    const pfx = 3.78, pfz = z0 + 0.88;
    g.add(this.cyl(0.17, 0.17, 0.26, poufM, pfx, 0.2, pfz, 24));
    const cap = new T.Mesh(new T.SphereGeometry(0.17, 24, 10, 0, Math.PI*2, 0, Math.PI/2), poufM);
    cap.scale.y = 0.32; cap.position.set(pfx, 0.33, pfz); cap.castShadow = true; g.add(cap);
    g.add(this.cyl(0.14, 0.15, 0.07, this.mat('#9a9ea6', {roughness:0.8}), pfx, 0.035, pfz, 20));
    // toilet roll + black holder on the south wall beside the toilet
    g.add(this.box(0.16, 0.03, 0.04, this.darkMetal, 3.48, 0.79, zf + 0.015, 0.01));
    const roll = this.cyl(0.055, 0.055, 0.1, this.mat('#f1f2f4', {roughness:0.95}), 3.48, 0.72, zf - 0.03, 14);
    roll.rotation.z = Math.PI/2; g.add(roll);
    const p = this.buildPlant(0.45); p.position.set(vx + 0.34, 0.79, z0 + 0.3); g.add(p);
    this.animIn(g, this.STAGE.bath, 0.7, 'pop');
    this.shell.add(g);
  }

  /* ---------- entrance ---------- */
  entranceZone() {
    const T = this.T, g = new T.Group(), {D, H, th} = this.room;
    const zd = 2.65, x0 = 0.95, x1 = 2.6;
    const wallM = this.mat('#1f232a', {roughness:0.85, map:this.concreteTex});
    // wall with door opening between x0..x1
    const seg = (w, x) => { const b = this.rbox(w, H, 0.18, 0.02); b.translate(0, H/2, 0); const mesh = this.m(b, wallM, x, 0, zd); g.add(mesh); return mesh; };
    const e1 = seg(0.34, x0 + 0.17);
    const e2 = seg(0.36, x1 - 0.18);
    const lint = this.rbox(x1 - x0, H - 2.15, 0.18, 0.02); lint.translate(0, (H - 2.15)/2, 0);
    const e3 = this.m(lint, wallM, (x0 + x1)/2, 2.15, zd);
    g.add(e3);
    [e1, e2, e3].forEach(m => this.hideWalls.push({m, test:c => c.z > 2.1}));
    // door
    const door = new T.Group();
    door.add(this.box(0.92, 2.1, 0.07, this.mat('#20252c', {roughness:0.5, metalness:0.2}), 0, 1.05, 0, 0.02));
    door.add(this.box(0.7, 0.9, 0.02, this.mat('#22272e', {roughness:0.45}), 0, 1.45, 0.04, 0.02));
    door.add(this.cyl(0.022, 0.022, 0.16, this.metalMat, 0.34, 1.06, 0.08, 10));
    door.position.set((x0 + x1)/2 - 0.04, 0, zd);
    door.rotation.y = -0.34;
    g.add(door);
    // keypad + accent light
    const pad = this.box(0.12, 0.18, 0.03, this.darkMat, x1 - 0.14, 1.35, zd + 0.1, 0.02);
    g.add(pad);
    const padS = new T.Mesh(new T.PlaneGeometry(0.09, 0.05), this.regAccent(this.regEm(this.mat('#22d3ee', {emissive:'#22d3ee', emissiveIntensity:1, roughness:0.4}), 0.3, 1.6), 'a'));
    padS.position.set(x1 - 0.14, 1.39, zd + 0.122); g.add(padS);
    // doormat
    const matTex = this.tex(128, 128, (c, w, h) => {
      c.fillStyle = '#1b1e24'; c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(150,160,175,.22)'; c.lineWidth = 2;
      for (let i = 0; i < w; i += 5) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, h); c.stroke(); }
      c.strokeStyle = 'rgba(160,170,185,.35)'; c.lineWidth = 5; c.strokeRect(8, 8, w - 16, h - 16);
    });
    g.add(this.slab(0.95, 0.62, 0.035, new T.MeshStandardMaterial({map:matTex, roughness:0.98}), (x0 + x1)/2 - 0.05, 0.025, zd + 0.66, 0.02));
    // wall sconce
    const sc = this.box(0.1, 0.22, 0.08, this.darkMetal, x0 + 0.1, 1.95, zd + 0.12, 0.02);
    g.add(sc);
    const scG = new T.Mesh(this.rbox(0.07, 0.17, 0.02, 0.01), this.regEm(this.mat('#ffd9ae', {emissive:'#ffc78a', emissiveIntensity:1, roughness:0.4}), 0.2, 1.5, {neon:false, on:this.STAGE.neon + 0.5}));
    scG.position.set(x0 + 0.1, 1.95, zd + 0.17); g.add(scG);
    const sl = new T.PointLight('#ffc78a', 1, 4.5, 2);
    sl.position.set(x0 + 0.3, 1.8, zd + 0.4);
    this.reg(sl, 0.15, 1.5, {warm:true, on:this.STAGE.neon + 0.5});
    g.add(sl);
    this.animIn(g, this.STAGE.bath + 0.3, 0.7, 'pop');
    this.shell.add(g);
  }

  /* ============ furniture builders ============ */
  screenTex(kind) {
    return this.tex(512, 300, (x, w, h) => {
      const g = x.createLinearGradient(0, 0, w, h);
      if (kind === 0) { g.addColorStop(0, '#0b2340'); g.addColorStop(0.5, '#2a1050'); g.addColorStop(1, '#0d1c3a'); }
      else if (kind === 1) { g.addColorStop(0, '#0e0c2e'); g.addColorStop(1, '#0a2b38'); }
      else { g.addColorStop(0, '#180d2a'); g.addColorStop(1, '#0d1730'); }
      x.fillStyle = g; x.fillRect(0, 0, w, h);
      let s = 13 + kind*7;
      const rnd = () => { s = (s*9301 + 49297) % 233280; return s/233280; };
      if (kind === 1) {
        x.fillStyle = 'rgba(255,255,255,.06)'; x.fillRect(0, 0, 140, h);
        for (let i = 0; i < 6; i++) { x.fillStyle = 'rgba(160,200,255,.35)'; x.fillRect(16, 22 + i*24, 100, 8); }
        for (let i = 0; i < 15; i++) { x.fillStyle = ['#7be0ff', '#ff86d8', '#c9d6e2'][(rnd()*3)|0]; x.fillRect(162, 20 + i*18, 40 + rnd()*280, 6); }
      } else {
        for (let i = 0; i < 30; i++) {
          x.fillStyle = 'rgba(' + (80 + rnd()*170|0) + ',' + (130 + rnd()*120|0) + ',255,' + (0.14 + rnd()*0.5) + ')';
          x.fillRect(rnd()*w, rnd()*h, 12 + rnd()*110, 6 + rnd()*46);
        }
        x.strokeStyle = 'rgba(160,240,255,.5)'; x.lineWidth = 3;
        x.beginPath(); for (let i = 0; i < w; i += 12) x.lineTo(i, h*0.66 + Math.sin(i/26)*40); x.stroke();
        x.strokeStyle = 'rgba(255,120,210,.4)'; x.lineWidth = 2;
        x.beginPath(); for (let i = 0; i < w; i += 12) x.lineTo(i, h*0.44 + Math.cos(i/19)*28); x.stroke();
      }
      x.fillStyle = 'rgba(255,255,255,.62)'; x.font = '500 15px "JetBrains Mono", monospace';
      x.fillText(['22:48', 'FOCUS.SH', 'RENDER 94%'][kind], 14, 26);
    });
  }

  buildDesk() {
    const T = this.T, g = new T.Group();
    const top = this.mat('#32373f', {roughness:0.38, metalness:0.14, envMapIntensity:0.7});
    const leg = this.mat('#14171c', {roughness:0.42, metalness:0.5});
    // L top: long run + return
    g.add(this.slab(2.9, 0.7, 0.06, top, 0, 0.75, -0.42, 0.03));
    g.add(this.slab(0.78, 0.86, 0.06, top, 1.05, 0.75, 0.16, 0.03));
    g.add(this.box(2.86, 0.07, 0.05, this.mat('#23282f', {roughness:0.5}), 0, 0.68, -0.09, 0.01));
    // legs w/ feet + cross brace
    [[-1.38, -0.68], [-1.38, -0.14], [1.38, -0.68], [1.38, -0.14], [0.74, 0.5], [1.36, 0.5]].forEach(p => {
      g.add(this.box(0.06, 0.72, 0.06, leg, p[0], 0.37, p[1], 0.015));
      g.add(this.slab(0.16, 0.16, 0.025, leg, p[0], 0.02, p[1], 0.01));
    });
    g.add(this.box(0.05, 0.05, 0.56, leg, -1.38, 0.1, -0.41, 0.01));
    g.add(this.box(0.05, 0.05, 0.56, leg, 1.38, 0.1, -0.41, 0.01));
    g.add(this.box(2.7, 0.04, 0.04, leg, 0, 0.1, -0.41, 0.01));
    // cable tray under the top
    g.add(this.box(1.6, 0.1, 0.16, this.mat('#1a1e24', {roughness:0.7}), -0.1, 0.62, -0.42, 0.02));
    // 3-drawer unit
    const du = new T.Group();
    du.add(this.box(0.5, 0.62, 0.56, this.mat('#242932', {roughness:0.55}), 0, 0.31, 0, 0.03));
    for (let i = 0; i < 3; i++) {
      du.add(this.box(0.46, 0.16, 0.03, this.mat('#252a32', {roughness:0.5}), 0, 0.12 + i*0.2, 0.29, 0.02));
      du.add(this.box(0.18, 0.026, 0.03, this.metalMat, 0, 0.12 + i*0.2, 0.31, 0.012));
    }
    du.position.set(-1.05, 0, -0.38); g.add(du);
    // monitor arm + 3 screens
    const armM = this.mat('#101318', {roughness:0.45, metalness:0.5});
    g.add(this.slab(0.3, 0.2, 0.04, armM, -0.05, 0.8, -0.66, 0.02));
    g.add(this.cyl(0.032, 0.032, 0.52, armM, -0.05, 1.05, -0.66, 10));
    const cross = this.box(1.9, 0.045, 0.045, armM, -0.05, 1.3, -0.66, 0.01); g.add(cross);
    const screens = [0, 1, 2].map(k => {
      const t = this.screenTex(k);
      return this.regEm(new T.MeshStandardMaterial({map:t, emissive:'#ffffff', emissiveMap:t, emissiveIntensity:1, roughness:0.22}), 0.5, 1.05, {neon:false, on:this.STAGE.monitors});
    });
    const mk = (w, h, x, y, z, ry, k, curve) => {
      const mg = new T.Group();
      mg.add(this.box(w, h, 0.045, this.mat('#15181e', {roughness:0.5, metalness:0.3}), 0, 0, 0, 0.025));
      const s = new T.Mesh(new T.PlaneGeometry(w - 0.06, h - 0.06, curve ? 16 : 1, 1), screens[k]);
      if (curve) {
        const p = s.geometry.attributes.position;
        for (let i = 0; i < p.count; i++) p.setZ(i, -Math.pow(p.getX(i)/(w/2), 2)*0.06);
        p.needsUpdate = true; s.geometry.computeVertexNormals();
      }
      s.position.z = 0.028; mg.add(s);
      mg.position.set(x, y, z); mg.rotation.y = ry;
      g.add(mg);
    };
    mk(1.28, 0.56, -0.05, 1.26, -0.6, 0.0, 0, true);
    mk(0.66, 0.42, -0.86, 1.2, -0.44, 0.52, 1);
    mk(0.66, 0.42, 0.76, 1.2, -0.44, -0.52, 2);
    // back LED wash
    const ledM = this.regAccent(this.regEm(this.mat('#22d3ee', {emissive:'#22d3ee', emissiveIntensity:1, roughness:0.4}), 0.15, 1.5), 'a');
    const led = new T.Mesh(this.rbox(2.5, 0.04, 0.05, 0.015), ledM);
    led.position.set(0, 0.79, -0.74); g.add(led);
    const spill = this.regAccent(this.reg(new T.PointLight('#7c9dff', 1, 4.6, 2), 0.15, 1.7, {neon:true, on:this.STAGE.monitors}), 'a');
    spill.position.set(-0.05, 1.3, -0.4); g.add(spill);
    // keyboard / mouse / mat / mug / headset
    g.add(this.slab(1.08, 0.44, 0.012, this.mat('#14171d', {roughness:0.95}), -0.12, 0.785, -0.24, 0.02));
    g.add(this.box(0.82, 0.032, 0.26, this.mat('#1f242b', {roughness:0.55}), -0.16, 0.8, -0.26, 0.02));
    const kb = new T.Mesh(this.rbox(0.78, 0.008, 0.22, 0.015), this.regAccent(this.regEm(this.mat('#22d3ee', {emissive:'#22d3ee', emissiveIntensity:1, roughness:0.4}), 0.2, 1.3), 'a'));
    kb.position.set(-0.16, 0.818, -0.26); g.add(kb);
    g.add(this.box(0.11, 0.032, 0.17, this.mat('#1f242b', {roughness:0.55}), 0.42, 0.8, -0.24, 0.035));
    g.add(this.cyl(0.055, 0.05, 0.11, this.potMat, 0.98, 0.835, 0.12, 12));
    const hs = new T.Group();
    hs.add(this.cyl(0.03, 0.03, 0.2, this.darkMat, 0, 0.1, 0, 10));
    hs.add(this.box(0.07, 0.1, 0.09, this.darkMat, 0, 0.19, 0, 0.03));
    hs.position.set(1.22, 0.78, 0.3); g.add(hs);
    return g;
  }

  buildChair() {
    const T = this.T, g = new T.Group();
    const sh = this.leatherMat, ac = this.mat('#262c38', {roughness:0.7});
    g.add(this.slab(0.56, 0.54, 0.12, sh, 0, 0.5, 0, 0.07));
    [-0.24, 0.24].forEach(x => g.add(this.box(0.1, 0.14, 0.5, ac, x, 0.55, 0, 0.05)));
    const back = new T.Group();
    back.add(this.box(0.5, 0.74, 0.1, sh, 0, 0.37, 0, 0.07));
    [-0.22, 0.22].forEach(x => back.add(this.box(0.08, 0.68, 0.14, ac, x, 0.38, 0.01, 0.05)));
    back.add(this.box(0.34, 0.18, 0.12, ac, 0, 0.82, 0.02, 0.05));
    back.add(this.box(0.3, 0.13, 0.12, this.mat('#2c3340', {roughness:0.9}), 0, 0.2, 0.06, 0.05));
    back.position.set(0, 0.54, -0.25); back.rotation.x = -0.15; g.add(back);
    [-0.3, 0.3].forEach(x => {
      g.add(this.cyl(0.02, 0.02, 0.2, this.darkMetal, x, 0.6, -0.04, 8));
      g.add(this.box(0.1, 0.05, 0.3, ac, x, 0.71, 0.0, 0.03));
    });
    g.add(this.cyl(0.055, 0.045, 0.22, this.metalMat, 0, 0.33, 0, 12));
    g.add(this.cyl(0.08, 0.08, 0.06, this.darkMetal, 0, 0.22, 0, 12));
    for (let i = 0; i < 5; i++) {
      const a = i/5*Math.PI*2;
      const l = this.box(0.3, 0.045, 0.06, this.darkMetal, Math.sin(a)*0.16, 0.1, Math.cos(a)*0.16, 0.02);
      l.rotation.y = -a; g.add(l);
      const w = this.cyl(0.045, 0.045, 0.03, this.darkMat, Math.sin(a)*0.3, 0.05, Math.cos(a)*0.3, 10);
      w.rotation.z = Math.PI/2; g.add(w);
    }
    return g;
  }

  buildBed() {
    const T = this.T, g = new T.Group();
    const frame = this.mat('#1a1e24', {roughness:0.62, metalness:0.12, envMapIntensity:0.4});
    const plinthM = this.mat('#0c0f13', {roughness:0.72, metalness:0.14});
    const mattM = this.mat('#aeb2bd', {roughness:0.95});          // pale grey fitted sheet
    const duvetM = this.mat('#1f232b', {roughness:0.99, envMapIntensity:0.2});
    const pillowM = this.mat('#4a4e5c', {roughness:0.97});
    const pillowM2 = this.mat('#535868', {roughness:0.97});
    const ledM = this.regAccent(this.regEm(this.mat('#22d3ee', {emissive:'#22d3ee', emissiveIntensity:1, roughness:0.35}), 0.15, 1.5), 'a');
    const warmM = this.regEm(this.mat('#ffe2bd', {emissive:'#ffc78a', emissiveIntensity:1, roughness:0.38}), 0.18, 1.45, {neon:false});

    const BW = 1.98, BL = 2.3;                                  // platform footprint

    /* --- platform: recessed plinth + wide low deck --- */
    g.add(this.box(BW - 0.5, 0.1, BL - 0.42, plinthM, 0.04, 0.05, 0, 0.02));
    g.add(this.box(BW, 0.15, BL, frame, 0.04, 0.195, 0, 0.03));
    g.add(this.box(BW - 0.06, 0.02, BL - 0.06, this.mat('#232831', {roughness:0.6, metalness:0.2}), 0.04, 0.28, 0, 0.02));

    /* --- under-bed cyan LED, inset beneath the deck lip --- */
    g.add(this.box(0.055, 0.06, BL - 0.1, ledM, BW/2 + 0.02, 0.05, 0, 0.018));
    g.add(this.box(BW - 0.1, 0.06, 0.055, ledM, 0.04, 0.05, BL/2 + 0.02, 0.018));
    g.add(this.box(BW - 0.1, 0.06, 0.055, ledM, 0.04, 0.05, -BL/2 + 0.02, 0.018));
    const bl = this.regAccent(this.reg(new T.PointLight('#22d3ee', 1, 3.6, 2), 0.1, 1.5, {neon:true}), 'a');
    bl.position.set(0.95, 0.13, 0.5); g.add(bl);
    const bl2 = this.regAccent(this.reg(new T.PointLight('#22d3ee', 1, 3.2, 2), 0.08, 1.2, {neon:true}), 'a');
    bl2.position.set(0.15, 0.13, 1.12); g.add(bl2);

    /* --- mattress: rounded slab with a soft crown --- */
    const MW = 1.74, ML = 2.02;
    const mg = new T.PlaneGeometry(MW, ML, 20, 22);
    mg.rotateX(-Math.PI/2);
    const mp = mg.attributes.position;
    for (let i = 0; i < mp.count; i++) {
      const u = Math.abs(mp.getX(i))/(MW/2), v = Math.abs(mp.getZ(i))/(ML/2);
      const crown = (1 - Math.pow(u, 5))*(1 - Math.pow(v, 6));
      mp.setY(i, crown*0.035);
    }
    mg.computeVertexNormals();
    const matt = new T.Mesh(mg, mattM);
    matt.position.set(0.06, 0.545, 0); matt.receiveShadow = true; g.add(matt);
    g.add(this.slab(MW, ML, 0.25, this.mat('#2a2e37', {roughness:0.95}), 0.06, 0.42, 0, 0.07));   // dark mattress body; only the top sheet is pale

    /* --- duvet: one subdivided cloth covering the whole mattress, draped over the sides --- */
    const DW = MW + 0.2, DL = ML - 0.24, sx = 40, sz = 44;
    const dg = new T.PlaneGeometry(DW, DL, sx, sz);
    dg.rotateX(-Math.PI/2);
    const dp = dg.attributes.position;
    for (let i = 0; i < dp.count; i++) {
      const x = dp.getX(i), z = dp.getZ(i);
      const u = Math.abs(x)/(DW/2), v = (z + DL/2)/DL;            // v: 0 head end → 1 foot end
      // cloth falls away past the mattress edge on both sides and at the foot
      const overX = Math.max(0, (u - 0.865)/0.135);
      const overZ = Math.max(0, (v - 0.9)/0.1);
      const fall = -0.5*(overX*overX + overZ*overZ);
      // long soft ripples running down the bed + a gathered pull toward one corner
      const ripple = 0.03*Math.cos(x*2.1 + 0.5)
        + 0.021*Math.sin(x*3.7 - z*0.8)
        + 0.014*Math.sin(z*2.4 + x*1.1)
        + 0.008*Math.sin(x*7.3 + z*2.2);
      // slight lift where it drapes over the body-side edge of the mattress
      const lip = 0.02*Math.exp(-Math.pow((u - 0.86)*9, 2));
      // turn-down: the duvet edge rolls back near the pillows
      const turn = 0.05*Math.exp(-Math.pow((v - 0.07)*11, 2));
      dp.setY(i, 0.075 + ripple + lip + turn + fall);
    }
    dg.computeVertexNormals();
    const duvet = new T.Mesh(dg, duvetM);
    duvet.position.set(0.06, 0.55, 0.11);
    duvet.castShadow = true; duvet.receiveShadow = true; g.add(duvet);
    // rolled hem where the cloth turns back, same colour as the duvet
    const hem = new T.Mesh(new T.CylinderGeometry(0.055, 0.055, DW - 0.02, 14, 1, false, 0, Math.PI), duvetM);
    hem.rotation.z = Math.PI/2; hem.rotation.x = -0.12;
    hem.position.set(0.06, 0.635, -0.79); hem.castShadow = true; g.add(hem);

    /* --- pillows: soft squashed forms with jittered surfaces --- */
    const softPillow = (w, h, d, mtl, seed) => {
      const pg = new T.SphereGeometry(0.5, 20, 14);
      const pp = pg.attributes.position, v = new T.Vector3();
      let s = seed;
      const rnd = () => { s = (s*9301 + 49297) % 233280; return s/233280; };
      for (let i = 0; i < pp.count; i++) {
        v.fromBufferAttribute(pp, i);
        // superellipsoid footprint (boxy pillow with round corners), crown thins toward the seams
        const sx = Math.sign(v.x)*Math.pow(Math.abs(v.x)/0.5, 0.42)*0.5;
        const sz = Math.sign(v.z)*Math.pow(Math.abs(v.z)/0.5, 0.42)*0.5;
        const edge = Math.min(1, Math.max(Math.abs(sx), Math.abs(sz))/0.5);
        const sy = v.y*(1 - 0.45*Math.pow(edge, 4));
        const j = 1 + (rnd() - 0.5)*0.03;
        pp.setXYZ(i, sx*j, sy*j, sz*j);
      }
      pg.computeVertexNormals();
      const m = new T.Mesh(pg, mtl);
      m.scale.set(w, h, d); m.castShadow = true;
      return m;
    };
    [-0.44, 0.44].forEach((z, k) => {
      const p = softPillow(0.42, 0.2, 0.72, k ? pillowM : pillowM2, 7 + k*13);
      p.position.set(-0.58, 0.655, z);
      p.rotation.set(0, k ? 0.035 : -0.035, 0.3); g.add(p);
    });

    /* --- headboard with a recessed warm cove --- */
    g.add(this.box(0.13, 1.05, BL, frame, -BW/2 + 0.025, 0.72, 0, 0.025));
    for (let i = 0; i < 4; i++) {
      g.add(this.box(0.05, 0.84, BL/4 - 0.06, this.mat('#242a33', {roughness:0.93}), -BW/2 + 0.115, 0.71, -BL/2 + BL/8 + i*BL/4, 0.04));
    }
    g.add(this.box(0.2, 0.12, BL, frame, -BW/2 + 0.07, 1.3, 0, 0.025));       // overhang that hides the strip
    g.add(this.box(0.04, 0.05, BL - 0.16, warmM, -BW/2 + 0.155, 1.245, 0, 0.015));
    const hw = this.reg(new T.PointLight('#ffc78a', 1, 4.0, 2), 0.16, 1.6, {warm:true});
    hw.position.set(-0.6, 1.26, 0); g.add(hw);
    const hw2 = this.reg(new T.PointLight('#ffc78a', 1, 3.0, 2), 0.1, 1.1, {warm:true});
    hw2.position.set(-0.7, 1.22, -0.8); g.add(hw2);

    /* --- nightstands on the floor either side --- */
    [-1.44, 1.44].forEach((z, k) => {
      const st = new T.Group();
      st.add(this.box(0.46, 0.42, 0.44, this.mat('#1c2027', {roughness:0.6}), 0, 0.25, 0, 0.025));
      st.add(this.slab(0.5, 0.48, 0.04, this.mat('#242a32', {roughness:0.5, metalness:0.2}), 0, 0.47, 0, 0.02));
      for (let i = 0; i < 2; i++) {
        st.add(this.box(0.03, 0.15, 0.38, this.mat('#252b34', {roughness:0.5}), 0.23, 0.17 + i*0.18, 0, 0.015));
        st.add(this.box(0.03, 0.02, 0.15, this.metalMat, 0.246, 0.17 + i*0.18, 0, 0.01));
      }
      [[-0.18, -0.17], [0.18, -0.17], [-0.18, 0.17], [0.18, 0.17]].forEach(p =>
        st.add(this.box(0.03, 0.06, 0.03, this.darkMetal, p[0], 0.03, p[1], 0.01)));
      if (k === 0) {
        st.add(this.slab(0.23, 0.17, 0.035, this.mat('#2b323c', {roughness:0.7}), 0.03, 0.5, 0.03, 0.01));
        st.add(this.slab(0.19, 0.14, 0.025, this.mat('#39424f', {roughness:0.8}), 0.04, 0.525, 0.02, 0.01));
        const pl = this.buildPlant(0.32); pl.position.set(-0.05, 0.49, -0.03); st.add(pl);
      } else {
        const lampG = new T.Group();
        lampG.add(this.cyl(0.08, 0.09, 0.022, this.darkMetal, 0, 0.011, 0, 14));
        lampG.add(this.cyl(0.013, 0.013, 0.2, this.darkMetal, 0, 0.11, 0, 8));
        const shade = new T.Mesh(new T.CylinderGeometry(0.085, 0.115, 0.14, 18, 1, true), this.mat('#efe9dc', {roughness:0.9, side:T.DoubleSide}));
        shade.position.y = 0.26; lampG.add(shade);
        const disc = new T.Mesh(new T.CircleGeometry(0.105, 16), warmM);
        disc.rotation.x = -Math.PI/2; disc.position.y = 0.195; lampG.add(disc);
        const tl = this.reg(new T.PointLight('#ffc78a', 1, 2.6, 2), 0.1, 1.35, {warm:true});
        tl.position.y = 0.2; lampG.add(tl);
        lampG.position.set(-0.02, 0.49, 0); st.add(lampG);
        st.add(this.slab(0.17, 0.12, 0.03, this.mat('#2b323c', {roughness:0.7}), 0.13, 0.5, 0.07, 0.01));
      }
      st.position.set(-0.74, 0, z); g.add(st);
    });
    return g;
  }

  buildSideTable() {
    const g = new this.T.Group();
    g.add(this.slab(0.46, 0.46, 0.05, this.panelMat, 0, 0.52, 0, 0.03));
    g.add(this.slab(0.4, 0.4, 0.04, this.panelMat, 0, 0.24, 0, 0.02));
    [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]].forEach(p => g.add(this.box(0.035, 0.52, 0.035, this.darkMetal, p[0], 0.26, p[1], 0.01)));
    g.add(this.cyl(0.05, 0.05, 0.14, this.potMat, -0.1, 0.61, 0.06, 12));
    g.add(this.box(0.16, 0.03, 0.12, this.mat('#2b323c', {roughness:0.7}), 0.11, 0.56, -0.05, 0.01));
    const lm = this.regEm(this.mat('#ffd9ae', {emissive:'#ffc78a', emissiveIntensity:1, roughness:0.4}), 0.1, 1.4, {neon:false});
    const sh = new this.T.Mesh(new this.T.CylinderGeometry(0.11, 0.14, 0.16, 16, 1, true), this.mat('#e6e1d6', {roughness:0.9, side:this.T.DoubleSide}));
    sh.position.set(0.1, 0.72, 0.1); g.add(sh);
    const disc = new this.T.Mesh(new this.T.CircleGeometry(0.13, 16), lm);
    disc.rotation.x = -Math.PI/2; disc.position.set(0.1, 0.645, 0.1); g.add(disc);
    const pl = this.reg(new this.T.PointLight('#ffc78a', 1, 2.6, 2), 0.1, 1.3, {warm:true});
    pl.position.set(0.1, 0.62, 0.1); g.add(pl);
    return g;
  }

  buildStorage() {
    const g = new this.T.Group();
    g.add(this.box(0.52, 0.66, 0.56, this.mat('#242932', {roughness:0.55}), 0, 0.34, 0, 0.03));
    for (let i = 0; i < 3; i++) {
      g.add(this.box(0.48, 0.17, 0.03, this.mat('#252a32', {roughness:0.5}), 0, 0.14 + i*0.21, 0.29, 0.02));
      g.add(this.box(0.2, 0.026, 0.03, this.metalMat, 0, 0.14 + i*0.21, 0.31, 0.012));
    }
    g.add(this.slab(0.54, 0.58, 0.04, this.panelMat, 0, 0.69, 0, 0.02));
    g.add(this.box(0.2, 0.14, 0.18, this.mat('#39414d', {roughness:0.8}), -0.12, 0.78, 0, 0.03));
    return g;
  }

  buildDivider() {
    const g = new this.T.Group(), m = this.mat('#1f242b', {roughness:0.6, metalness:0.15});
    g.add(this.box(1.9, 0.08, 0.18, m, 0, 0.04, 0, 0.02));
    g.add(this.box(1.9, 0.08, 0.18, m, 0, 2.02, 0, 0.02));
    for (let i = 0; i < 13; i++) g.add(this.box(0.06, 1.94, 0.13, m, -0.86 + i*0.143, 1.03, 0, 0.015));
    return g;
  }

  buildSofa() {
    const g = new this.T.Group();
    g.add(this.box(1.84, 0.3, 0.84, this.fabricMat, 0, 0.26, 0, 0.06));
    [-0.44, 0.44].forEach(x => g.add(this.slab(0.84, 0.66, 0.16, this.fabricMat2, x, 0.48, 0.04, 0.07)));
    [-0.44, 0.44].forEach(x => {
      const b = this.box(0.84, 0.52, 0.18, this.fabricMat2, x, 0.68, -0.32, 0.08);
      b.rotation.x = -0.13; g.add(b);
    });
    g.add(this.box(1.84, 0.28, 0.2, this.fabricMat, 0, 0.94, -0.36, 0.06));
    [-0.94, 0.94].forEach(x => g.add(this.box(0.12, 0.5, 0.84, this.fabricMat, x, 0.5, 0, 0.06)));
    const pill = this.slab(0.34, 0.34, 0.12, this.mat('#2e3543', {roughness:0.95}), -0.6, 0.62, -0.18, 0.06);
    pill.rotation.x = -0.4; g.add(pill);
    [[-0.8, -0.32], [0.8, -0.32], [-0.8, 0.32], [0.8, 0.32]].forEach(p => g.add(this.cyl(0.022, 0.026, 0.14, this.darkMetal, p[0], 0.07, p[1], 8)));
    return g;
  }

  buildLounge() {
    const T = this.T, g = new T.Group();
    const seat = this.slab(0.78, 0.74, 0.14, this.leatherMat, 0, 0.36, 0.02, 0.08);
    seat.rotation.x = -Math.PI/2 + 0.07; g.add(seat);
    const back = this.box(0.74, 0.7, 0.12, this.leatherMat, 0, 0.66, -0.3, 0.09);
    back.rotation.x = -0.32; g.add(back);
    const cush = this.slab(0.66, 0.56, 0.1, this.mat('#1f242c', {roughness:0.8}), 0, 0.45, 0.04, 0.06);
    g.add(cush);
    [-0.36, 0.36].forEach(x => {
      const a = this.box(0.07, 0.1, 0.62, this.darkMetal, x, 0.48, -0.02, 0.03);
      g.add(a);
      g.add(this.cyl(0.018, 0.018, 0.2, this.darkMetal, x, 0.4, 0.24, 8));
    });
    [[-0.3, -0.26], [0.3, -0.26], [-0.3, 0.28], [0.3, 0.28]].forEach(p => {
      const l = this.cyl(0.02, 0.024, 0.38, this.darkMetal, p[0], 0.17, p[1], 8);
      l.rotation.z = p[0] > 0 ? -0.13 : 0.13; l.rotation.x = p[1] > 0 ? -0.1 : 0.1; g.add(l);
    });
    return g;
  }

  buildCoffee() {
    const g = new this.T.Group();
    g.add(this.slab(1.06, 0.56, 0.05, this.mat('#23272e', {roughness:0.4, metalness:0.15, envMapIntensity:0.8}), 0, 0.4, 0, 0.03));
    g.add(this.slab(0.9, 0.44, 0.035, this.panelMat, 0, 0.18, 0, 0.02));
    [[-0.46, -0.22], [0.46, -0.22], [-0.46, 0.22], [0.46, 0.22]].forEach(p => g.add(this.box(0.04, 0.4, 0.04, this.darkMetal, p[0], 0.2, p[1], 0.01)));
    for (let i = 0; i < 3; i++) g.add(this.slab(0.34, 0.24, 0.035, this.mat(['#3b4653', '#4d3a48', '#2f4a44'][i], {roughness:0.85}), -0.22 + i*0.02, 0.44 + i*0.035, 0.02, 0.01));
    g.add(this.cyl(0.05, 0.045, 0.1, this.potMat, 0.3, 0.47, -0.08, 12));
    g.add(this.slab(0.26, 0.18, 0.02, this.metalMat, 0.26, 0.43, 0.14, 0.01));
    return g;
  }

  buildRug() {
    const T = this.T, g = new T.Group();
    const t = this.tex(512, 512, (x, w, h) => {
      x.fillStyle = '#2b2f37'; x.fillRect(0, 0, w, h);
      x.strokeStyle = 'rgba(198,208,222,.2)'; x.lineWidth = 2;
      for (let i = -w; i < w*2; i += 20) {
        x.beginPath(); x.moveTo(i, 0); x.lineTo(i + w, h); x.stroke();
        x.beginPath(); x.moveTo(i + w, 0); x.lineTo(i, h); x.stroke();
      }
      x.strokeStyle = 'rgba(120,134,152,.5)'; x.lineWidth = 1.5;
      for (let i = 0; i < 70; i++) { x.beginPath(); x.moveTo(Math.random()*w, Math.random()*h); x.lineTo(Math.random()*w, Math.random()*h); x.stroke(); }
      x.fillStyle = 'rgba(12,14,18,.45)'; x.fillRect(0, 0, w, 48); x.fillRect(0, h - 48, w, 48);
      x.strokeStyle = 'rgba(214,222,232,.38)'; x.lineWidth = 5; x.strokeRect(30, 30, w - 60, h - 60);
      x.strokeStyle = 'rgba(214,222,232,.16)'; x.lineWidth = 2; x.strokeRect(56, 56, w - 112, h - 112);
    });
    g.add(this.slab(2.8, 2.0, 0.035, new T.MeshStandardMaterial({map:t, roughness:0.98}), 0, 0.022, 0, 0.06));
    return g;
  }

  buildMonitor() {
    const g = new this.T.Group();
    const t = this.screenTex(1);
    const sm = this.regEm(new this.T.MeshStandardMaterial({map:t, emissive:'#ffffff', emissiveMap:t, emissiveIntensity:1, roughness:0.22}), 0.5, 1.05, {neon:false});
    g.add(this.slab(0.34, 0.2, 0.03, this.darkMetal, 0, 0.015, 0.02, 0.02));
    g.add(this.box(0.05, 0.3, 0.05, this.darkMetal, 0, 0.18, 0.02, 0.015));
    g.add(this.box(0.62, 0.38, 0.04, this.mat('#15181e', {roughness:0.5, metalness:0.3}), 0, 0.5, 0, 0.02));
    const s = new this.T.Mesh(new this.T.PlaneGeometry(0.56, 0.32), sm);
    s.position.set(0, 0.5, 0.025); g.add(s);
    return g;
  }

  buildPC() {
    const T = this.T, g = new T.Group();
    g.add(this.box(0.26, 0.54, 0.52, this.mat('#171a21', {roughness:0.45, metalness:0.3}), 0, 0.29, 0, 0.03));
    const side = new T.Mesh(new T.PlaneGeometry(0.42, 0.4), this.regAccent(this.regEm(this.mat('#22d3ee', {emissive:'#22d3ee', emissiveIntensity:1, roughness:0.3, transparent:true, opacity:0.7}), 0.3, 1.3), 'a'));
    side.rotation.y = Math.PI/2; side.position.set(0.131, 0.3, 0); g.add(side);
    for (let i = 0; i < 3; i++) {
      const f = new T.Mesh(new T.RingGeometry(0.03, 0.055, 18), this.regAccent(this.regEm(this.mat('#f0559c', {emissive:'#f0559c', emissiveIntensity:1, roughness:0.4, side:T.DoubleSide}), 0.25, 1.2), 'b'));
      f.rotation.y = Math.PI/2; f.position.set(0.133, 0.14 + i*0.15, 0); g.add(f);
    }
    g.add(this.box(0.24, 0.05, 0.5, this.darkMat, 0, 0.55, 0, 0.02));
    [[-0.09, -0.19], [0.09, -0.19], [-0.09, 0.19], [0.09, 0.19]].forEach(p => g.add(this.cyl(0.02, 0.02, 0.03, this.darkMat, p[0], 0.015, p[1], 8)));
    const pl = this.regAccent(this.reg(new T.PointLight('#22d3ee', 1, 2.2, 2), 0.1, 0.8, {neon:true}), 'a');
    pl.position.set(0.28, 0.3, 0); g.add(pl);
    return g;
  }

  buildSpeaker() {
    const g = new this.T.Group();
    [-0.26, 0.26].forEach(x => {
      g.add(this.box(0.16, 0.3, 0.16, this.mat('#1d212a', {roughness:0.75}), x, 0.15, 0, 0.03));
      const cone = this.cyl(0.05, 0.05, 0.02, this.mat('#0f1216', {roughness:0.6}), x, 0.17, 0.082, 14);
      cone.rotation.x = Math.PI/2; g.add(cone);
      const led = new this.T.Mesh(new this.T.PlaneGeometry(0.05, 0.012), this.regAccent(this.regEm(this.mat('#22d3ee', {emissive:'#22d3ee', emissiveIntensity:1, roughness:0.4}), 0.2, 1.2), 'a'));
      led.position.set(x, 0.05, 0.083); g.add(led);
    });
    return g;
  }

  buildLedPanel() {
    const T = this.T, g = new T.Group();
    const mtl = this.regAccent(this.regEm(this.mat('#22d3ee', {emissive:'#22d3ee', emissiveIntensity:1, roughness:0.45}), 0.15, 1.5), 'a');
    for (let i = 0; i < 5; i++) {
      const hx = new T.Mesh(new T.CylinderGeometry(0.16, 0.16, 0.035, 6), mtl);
      hx.rotation.x = Math.PI/2;
      hx.position.set(-0.32 + (i % 3)*0.3, (i > 2 ? 0.28 : 0) + (i > 2 ? 0.15 : 0), 0);
      if (i > 2) hx.position.x += 0.15;
      hx.position.y = i > 2 ? 0.26 : 0;
      g.add(hx);
    }
    const pl = this.regAccent(this.reg(new T.PointLight('#22d3ee', 1, 3.4, 2), 0.1, 1.2, {neon:true}), 'a');
    pl.position.set(0, 0.1, 0.35); g.add(pl);
    return g;
  }

  buildPlant(s) {
    const T = this.T, g = new T.Group();
    g.add(this.cyl(0.16, 0.12, 0.26, this.potMat, 0, 0.13, 0, 16));
    g.add(this.cyl(0.165, 0.165, 0.035, this.mat('#d2d2ce', {roughness:0.7}), 0, 0.27, 0, 16));
    g.add(this.cyl(0.13, 0.13, 0.04, this.mat('#26200f', {roughness:1}), 0, 0.28, 0, 14));
    let seed = 5;
    const rnd = () => { seed = (seed*9301 + 49297) % 233280; return seed/233280; };
    for (let i = 0; i < 8; i++) {
      const a = i/8*Math.PI*2 + rnd()*0.6, h = 0.34 + rnd()*0.46;
      const st = this.cyl(0.013, 0.018, h, this.mat('#33573b', {roughness:0.9}), Math.sin(a)*0.05, 0.29 + h/2, Math.cos(a)*0.05, 6);
      st.rotation.z = Math.sin(a)*0.25; st.rotation.x = Math.cos(a)*0.25; g.add(st);
      const leaf = new T.Mesh(new T.SphereGeometry(0.15 + rnd()*0.08, 10, 8), i % 2 ? this.leafA : this.leafB);
      leaf.position.set(Math.sin(a)*(0.13 + rnd()*0.13), 0.3 + h, Math.cos(a)*(0.13 + rnd()*0.13));
      leaf.scale.set(1.3, 0.42, 0.95);
      leaf.rotation.set(rnd()*0.6, a, rnd()*0.4);
      leaf.castShadow = true; g.add(leaf);
    }
    if (s) g.scale.setScalar(s);
    return g;
  }

  buildShelf() {
    const T = this.T, g = new T.Group(), m = this.mat('#23282f', {roughness:0.62});
    g.add(this.box(0.06, 1.98, 0.4, m, -0.47, 0.99, 0, 0.02));
    g.add(this.box(0.06, 1.98, 0.4, m, 0.47, 0.99, 0, 0.02));
    g.add(this.box(0.94, 1.98, 0.03, this.mat('#141820', {roughness:0.8}), 0, 0.99, -0.19, 0.01));
    for (let i = 0; i < 5; i++) {
      const y = 0.06 + i*0.47;
      g.add(this.slab(0.94, 0.4, 0.045, m, 0, y, 0, 0.02));
      const led = new T.Mesh(this.rbox(0.82, 0.025, 0.035, 0.01), this.regAccent(this.regEm(this.mat('#22d3ee', {emissive:'#22d3ee', emissiveIntensity:1, roughness:0.4}), 0.12, 1.2), 'a'));
      led.position.set(0, y + 0.03, 0.17); g.add(led);
      if (i < 4) {
        const n = 3 + (i % 2);
        for (let k = 0; k < n; k++) {
          const bh = 0.2 + ((i + k) % 3)*0.07;
          g.add(this.box(0.1, bh, 0.28, this.mat(['#34404e', '#4b3a4d', '#2f4a44', '#53432f', '#3a3f4a'][(i + k) % 5], {roughness:0.85}), -0.34 + k*0.14 + (i % 2)*0.1, y + 0.025 + bh/2, 0, 0.015));
        }
        if (i % 2) g.add(this.cyl(0.05, 0.05, 0.12, this.potMat, 0.3, y + 0.09, 0.02, 12));
      }
    }
    return g;
  }

  buildWallShelf() {
    const T = this.T, g = new T.Group(), m = this.mat('#1b1f25', {roughness:0.6});
    [0, 0.42].forEach((y, k) => {
      g.add(this.slab(1.46, 0.3, 0.05, m, 0, y, 0, 0.02));
      const led = new T.Mesh(this.rbox(1.3, 0.025, 0.035, 0.01), this.regAccent(this.regEm(this.mat('#22d3ee', {emissive:'#22d3ee', emissiveIntensity:1, roughness:0.4}), 0.12, 1.3), 'a'));
      led.position.set(0, y - 0.035, 0.12); g.add(led);
      [-0.6, 0.6].forEach(x => g.add(this.box(0.04, 0.12, 0.24, this.darkMetal, x, y - 0.08, -0.03, 0.01)));
      const n = 5 - k;
      for (let i = 0; i < n; i++) {
        const bh = 0.16 + ((i + k) % 3)*0.06;
        g.add(this.box(0.08, bh, 0.22, this.mat(['#34404e', '#4b3a4d', '#2f4a44', '#53432f'][(i + k) % 4], {roughness:0.85}), -0.52 + i*0.13 + k*0.3, 0.025 + y + bh/2, 0, 0.015));
      }
      if (k === 0) g.add(this.cyl(0.055, 0.055, 0.14, this.potMat, 0.5, y + 0.1, 0, 12));
      if (k === 1) {
        const cl = new T.Mesh(new T.CircleGeometry(0.1, 20), this.regAccent(this.regEm(this.mat('#22d3ee', {emissive:'#22d3ee', emissiveIntensity:1, roughness:0.4}), 0.2, 1.3), 'a'));
        cl.position.set(0.46, y + 0.14, 0.02); g.add(cl);
        const cb = this.cyl(0.11, 0.11, 0.04, this.darkMetal, 0.46, y + 0.14, -0.005, 20);
        cb.rotation.x = Math.PI/2; g.add(cb);
      }
    });
    return g;
  }

  buildLamp() {
    const T = this.T, g = new T.Group();
    g.add(this.cyl(0.2, 0.23, 0.04, this.darkMetal, 0, 0.02, 0, 20));
    g.add(this.cyl(0.024, 0.024, 1.5, this.mat('#1a1e25', {roughness:0.45, metalness:0.5}), 0, 0.76, 0, 12));
    const sh = new T.Mesh(new T.CylinderGeometry(0.2, 0.28, 0.32, 20, 1, true), this.mat('#e7e2d7', {roughness:0.92, side:T.DoubleSide}));
    sh.position.y = 1.58; sh.castShadow = true; g.add(sh);
    const disc = new T.Mesh(new T.CircleGeometry(0.26, 20), this.regEm(this.mat('#fff2da', {emissive:'#ffcf9a', emissiveIntensity:1, roughness:0.4}), 0.15, 1.8, {neon:false, on:this.STAGE.neon + 0.3}));
    disc.rotation.x = -Math.PI/2; disc.position.y = 1.43; g.add(disc);
    const pl = new T.PointLight('#ffc78a', 1, 5.4, 2);
    pl.position.y = 1.4;
    this.reg(pl, 0.1, 2.0, {warm:true, on:this.STAGE.neon + 0.3});
    g.add(pl);
    return g;
  }

  buildPoster() {
    const T = this.T, g = new T.Group();
    const t = this.tex(420, 540, (x, w, h) => {
      x.fillStyle = '#0d1016'; x.fillRect(0, 0, w, h);
      x.strokeStyle = '#2b323c'; x.lineWidth = 5; x.strokeRect(18, 18, w - 36, h - 36);
      const rg = x.createRadialGradient(w/2, h*0.36, 10, w/2, h*0.36, 150);
      rg.addColorStop(0, 'rgba(60,120,180,.5)'); rg.addColorStop(1, 'rgba(10,14,22,0)');
      x.fillStyle = rg; x.fillRect(0, 0, w, h*0.7);
      x.strokeStyle = 'rgba(150,200,240,.45)'; x.lineWidth = 2;
      x.beginPath(); x.arc(w/2, h*0.36, 96, 0, 7); x.stroke();
      x.beginPath(); x.arc(w/2, h*0.36, 62, 0, 7); x.stroke();
      x.fillStyle = '#e8eef5'; x.textAlign = 'center';
      x.font = '600 40px "Space Grotesk", Helvetica, sans-serif';
      ['DISCIPLINE', 'CREATES', 'FREEDOM'].forEach((l, i) => x.fillText(l, w/2, h*0.68 + i*50));
    });
    g.add(this.box(0.86, 1.1, 0.05, this.mat('#101318', {roughness:0.6}), 0, 0, 0, 0.015));
    const p = new T.Mesh(new T.PlaneGeometry(0.78, 1.02), new T.MeshStandardMaterial({map:t, roughness:0.8}));
    p.position.z = 0.027; g.add(p);
    return g;
  }

  buildNeonSign() {
    const T = this.T, g = new T.Group();
    const t = this.tex(640, 420, (x, w, h) => {
      x.clearRect(0, 0, w, h);
      x.font = '700 86px "Space Grotesk", Helvetica, sans-serif';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.shadowColor = '#ffffff'; x.shadowBlur = 34; x.fillStyle = '#ffffff';
      ['GOOD', 'IDEAS', 'BETTER', 'REALITY'].forEach((l, i) => x.fillText(l, w/2, 62 + i*98));
    });
    const mtl = this.regAccent(new T.MeshBasicMaterial({map:t, transparent:true, opacity:0, fog:false, color:new T.Color('#22d3ee')}), 'a');
    this.emReg.push({material:mtl, day:0.45, night:1, on:this.STAGE.neon, neon:true, opacity:true});
    g.add(this.box(1.2, 0.86, 0.035, this.mat('#0b0d12', {roughness:0.5, metalness:0.3}), 0, 0, -0.02, 0.02));
    const rim = this.regAccent(this.regEm(this.mat('#22d3ee', {emissive:'#22d3ee', emissiveIntensity:1, roughness:0.4}), 0.1, 0.9), 'a');
    [[0, 0.43, 1.2, 0.012], [0, -0.43, 1.2, 0.012], [-0.6, 0, 0.012, 0.86], [0.6, 0, 0.012, 0.86]].forEach(b => {
      const e = new T.Mesh(new T.PlaneGeometry(b[2], b[3]), rim); e.position.set(b[0], b[1], 0.001); g.add(e);
    });
    const p = new T.Mesh(new T.PlaneGeometry(1.1, 0.72), mtl);
    p.position.z = 0.004; g.add(p);
    const pl = this.regAccent(this.reg(new T.PointLight('#22d3ee', 1, 4.6, 2), 0.15, 1.7, {neon:true}), 'a');
    pl.position.set(0, 0, 0.5); g.add(pl);
    return g;
  }

  buildPegboard() {
    const T = this.T, g = new T.Group();
    const t = this.tex(512, 512, (x, w, h) => {
      x.fillStyle = '#12151b'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#242a33';
      for (let i = 14; i < w; i += 28) for (let j = 14; j < h; j += 28) { x.beginPath(); x.arc(i, j, 3.2, 0, 7); x.fill(); }
    });
    g.add(this.m(this.rbox(1.74, 1.1, 0.06, 0.02), new T.MeshStandardMaterial({map:t, roughness:0.8}), 0, 0, 0));
    const hookM = this.mat('#2b323c', {roughness:0.45, metalness:0.45});
    const gearM = this.mat('#1a1d23', {roughness:0.5, metalness:0.25});
    const peg = (x, y) => { const p = this.cyl(0.008, 0.008, 0.08, this.metalMat, x, y, 0.07, 6); p.rotation.x = Math.PI/2; g.add(p); };
    // headphones
    peg(-0.55, 0.36);
    const band = new T.Mesh(new T.TorusGeometry(0.13, 0.016, 8, 20, Math.PI), gearM);
    band.position.set(-0.55, 0.24, 0.08); g.add(band);
    [-1, 1].forEach(s => g.add(this.box(0.07, 0.12, 0.06, gearM, -0.55 + s*0.13, 0.2, 0.08, 0.03)));
    // controller + cable coil
    peg(-0.1, 0.36);
    g.add(this.box(0.24, 0.1, 0.05, this.mat('#2a2f39', {roughness:0.5}), -0.1, 0.24, 0.08, 0.04));
    const pad = this.regAccent(this.regEm(this.mat('#22d3ee', {emissive:'#22d3ee', emissiveIntensity:1}), 0.2, 1.0), 'a');
    g.add(this.m(new T.CircleGeometry(0.014, 10), pad, -0.06, 0.25, 0.106));
    peg(0.25, 0.36);
    const coil = new T.Mesh(new T.TorusGeometry(0.09, 0.008, 6, 22), gearM);
    coil.position.set(0.25, 0.25, 0.08); g.add(coil);
    // small shelf with figurines + plant
    g.add(this.box(0.8, 0.03, 0.14, hookM, 0.05, -0.18, 0.09, 0.01));
    [['#6b5cff', 0.0], ['#f0559c', 0.14], ['#dfe2e8', 0.26]].forEach(f => g.add(this.box(0.07, 0.12 + f[1]*0.2, 0.06, this.mat(f[0], {roughness:0.6}), -0.25 + f[1]*1.2, -0.1 + f[1]*0.02, 0.09, 0.02)));
    const pl = this.buildPlant(0.28); pl.position.set(0.36, -0.165, 0.09); g.add(pl);
    // jacket on a hook at the far end
    peg(0.72, 0.36);
    g.add(this.box(0.26, 0.6, 0.08, this.mat('#1c2027', {roughness:0.92}), 0.72, 0.04, 0.1, 0.05));
    g.add(this.box(0.3, 0.12, 0.09, this.mat('#22262e', {roughness:0.92}), 0.72, 0.3, 0.1, 0.05));
    const led = new T.Mesh(this.rbox(1.6, 0.03, 0.03, 0.01), this.regAccent(this.regEm(this.mat('#22d3ee', {emissive:'#22d3ee', emissiveIntensity:1, roughness:0.4}), 0.12, 1.2), 'a'));
    led.position.set(0, -0.52, 0.05); g.add(led);
    return g;
  }

  buildProps() {
    const g = new this.T.Group();
    for (let i = 0; i < 3; i++) g.add(this.slab(0.34, 0.24, 0.035, this.mat(['#3b4653', '#4d3a48', '#2f4a44'][i], {roughness:0.85}), i*0.015, 0.02 + i*0.035, 0, 0.012));
    g.add(this.cyl(0.055, 0.05, 0.11, this.potMat, 0.26, 0.055, -0.1, 12));
    g.add(this.box(0.18, 0.22, 0.16, this.mat('#1c2028', {roughness:0.7}), 0.24, 0.11, 0.14, 0.04));
    return g;
  }

  buildCabinet() {
    const g = new this.T.Group(), cab = this.mat('#242932', {roughness:0.55});
    g.add(this.box(1.04, 0.82, 0.56, cab, 0, 0.42, 0, 0.03));
    g.add(this.slab(1.1, 0.6, 0.06, this.stoneMat, 0, 0.86, 0, 0.02));
    [-0.26, 0.26].forEach(x => {
      g.add(this.box(0.46, 0.7, 0.03, this.mat('#252a32', {roughness:0.5}), x, 0.42, 0.29, 0.02));
      g.add(this.box(0.03, 0.026, 0.3, this.metalMat, x, 0.6, 0.31, 0.012));
    });
    g.add(this.cyl(0.055, 0.05, 0.12, this.potMat, -0.3, 0.95, 0.04, 12));
    g.add(this.slab(0.3, 0.2, 0.03, this.metalMat, 0.24, 0.9, 0, 0.01));
    return g;
  }

  buildDining() {
    const T = this.T, g = new T.Group();
    g.add(this.cyl(0.6, 0.6, 0.06, this.mat('#262a31', {roughness:0.35, metalness:0.18, envMapIntensity:0.9}), 0, 0.71, 0, 32));
    g.add(this.cyl(0.05, 0.06, 0.66, this.darkMetal, 0, 0.38, 0, 14));
    g.add(this.cyl(0.3, 0.34, 0.04, this.darkMetal, 0, 0.03, 0, 24));
    const p = this.buildPlant(0.5); p.position.set(0.16, 0.74, 0.1); g.add(p);
    g.add(this.slab(0.24, 0.3, 0.02, this.mat('#d8dade', {roughness:0.9}), -0.24, 0.745, -0.06, 0.01));
    g.add(this.cyl(0.05, 0.045, 0.1, this.potMat, -0.26, 0.79, 0.14, 12));
    // black dome pendant hanging over the table
    g.add(this.cyl(0.006, 0.006, 1.2, this.darkMat, 0, 2.66, 0, 6));
    const dome = new T.Mesh(new T.SphereGeometry(0.22, 24, 10, 0, Math.PI*2, 0, Math.PI/2), this.mat('#121419', {roughness:0.35, metalness:0.6, side:T.DoubleSide}));
    dome.scale.y = 0.7; dome.position.y = 1.9; dome.castShadow = true; g.add(dome);
    const bulb = new T.Mesh(new T.CircleGeometry(0.19, 20), this.regEm(this.mat('#fff2da', {emissive:'#ffc98f', emissiveIntensity:1, roughness:0.4}), 0.15, 1.6, {neon:false, on:this.STAGE.neon + 0.2}));
    bulb.rotation.x = Math.PI/2; bulb.position.y = 1.905; g.add(bulb);
    const pl = this.reg(new T.PointLight('#ffc98f', 1, 3.4, 2), 0.1, 1.4, {warm:true, on:this.STAGE.neon + 0.2});
    pl.position.y = 1.75; g.add(pl);
    return g;
  }

  buildDiningChair() {
    const g = new this.T.Group();
    const s = this.slab(0.46, 0.46, 0.1, this.fabricMat2, 0, 0.44, 0, 0.06); g.add(s);
    const b = this.box(0.44, 0.52, 0.1, this.fabricMat2, 0, 0.72, -0.2, 0.07);
    b.rotation.x = -0.12; g.add(b);
    [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]].forEach(p => {
      const l = this.cyl(0.02, 0.024, 0.42, this.darkMetal, p[0], 0.21, p[1], 8);
      l.rotation.z = p[0] > 0 ? -0.07 : 0.07; l.rotation.x = p[1] > 0 ? -0.07 : 0.07; g.add(l);
    });
    return g;
  }

  buildStool() {
    const g = new this.T.Group();
    g.add(this.cyl(0.2, 0.2, 0.06, this.leatherMat, 0, 0.62, 0, 20));
    g.add(this.cyl(0.04, 0.05, 0.6, this.darkMetal, 0, 0.3, 0, 12));
    g.add(this.cyl(0.18, 0.2, 0.03, this.darkMetal, 0, 0.02, 0, 18));
    const ring = new this.T.Mesh(new this.T.TorusGeometry(0.14, 0.012, 6, 18), this.metalMat);
    ring.rotation.x = Math.PI/2; ring.position.y = 0.22; g.add(ring);
    return g;
  }

  buildRack() {
    const g = new this.T.Group(), m = this.mat('#20242c', {roughness:0.5, metalness:0.35});
    [-0.5, 0.5].forEach(x => g.add(this.box(0.05, 0.86, 0.44, m, x, 0.43, 0, 0.015)));
    for (let i = 0; i < 3; i++) {
      g.add(this.slab(1.0, 0.42, 0.035, m, 0, 0.14 + i*0.32, 0, 0.015));
      for (let k = 0; k < 2; k++) {
        const c = ['#e9eaec', '#c9738f', '#3c4654', '#7f8aa0'][(i*2 + k) % 4];
        const sh = this.slab(0.26, 0.36, 0.1, this.mat(c, {roughness:0.8}), -0.22 + k*0.44, 0.2 + i*0.32, 0, 0.05);
        sh.rotation.z = 0.06 - k*0.12; g.add(sh);
      }
    }
    return g;
  }

  buildConsole() {
    const g = new this.T.Group();
    g.add(this.slab(0.86, 0.32, 0.05, this.panelMat, 0, 0.74, 0, 0.02));
    g.add(this.box(0.78, 0.16, 0.28, this.mat('#242932', {roughness:0.55}), 0, 0.63, 0, 0.02));
    g.add(this.box(0.24, 0.024, 0.03, this.metalMat, 0, 0.63, 0.15, 0.01));
    [[-0.38, -0.12], [0.38, -0.12], [-0.38, 0.12], [0.38, 0.12]].forEach(p => g.add(this.box(0.035, 0.72, 0.035, this.darkMetal, p[0], 0.36, p[1], 0.01)));
    g.add(this.slab(0.5, 0.24, 0.02, this.metalMat, -0.1, 0.32, 0, 0.01));
    g.add(this.cyl(0.07, 0.06, 0.16, this.potMat, 0.28, 0.85, 0, 12));
    const tray = this.slab(0.2, 0.14, 0.02, this.mat('#2b323c', {roughness:0.7}), -0.2, 0.77, 0, 0.01);
    g.add(tray);
    return g;
  }

  /* ============ placement ============ */
  fpOf(type, ry, scale) {
    const d = this.DEFS[type], s = scale || 1;
    let w = d.fp[0]*s, h = d.fp[1]*s;
    if (Math.abs(Math.sin(ry)) > 0.707) { const t = w; w = h; h = t; }
    return [w, h];
  }
  rect(type, x, z, ry, scale) {
    const f = this.fpOf(type, ry, scale);
    return {x0:x - f[0]/2, x1:x + f[0]/2, z0:z - f[1]/2, z1:z + f[1]/2};
  }
  hits(a, b, pad = 0.03) {
    return a.x0 < b.x1 - pad && a.x1 > b.x0 + pad && a.z0 < b.z1 - pad && a.z1 > b.z0 + pad;
  }
  valid(type, x, z, ry, scale, ignore) {
    const d = this.DEFS[type];
    if (d.wall) return true;
    const {W, D, th} = this.room, r = this.rect(type, x, z, ry, scale);
    if (r.x0 < -W/2 + th || r.x1 > W/2 - th || r.z0 < -D/2 + th || r.z1 > D/2 - th) return false;
    if (d.flat) return true;
    for (const b of this.blockers) if (this.hits(r, b)) return false;
    for (const o of this.items) {
      if (o === ignore) continue;
      const od = this.DEFS[o.userData.type];
      if (od.flat || od.wall) continue;
      if (o.position.y > 0.5) continue;
      if (this.hits(r, this.rect(o.userData.type, o.position.x, o.position.z, o.rotation.y, o.scale.x))) return false;
    }
    return true;
  }
  freeSpot(type, scale) {
    const {W, D, th} = this.room;
    const cands = [];
    for (let x = -W/2 + th + 0.5; x < W/2 - th - 0.5; x += 0.35) {
      for (let z = -D/2 + th + 0.5; z < D/2 - 0.5; z += 0.35) {
        if (this.valid(type, x, z, 0, scale)) cands.push([x, z]);
      }
    }
    if (!cands.length) return null;
    const t = this.cam.target;
    cands.sort((a, b) => (Math.hypot(a[0] - t.x, a[1] - t.z) - Math.hypot(b[0] - t.x, b[1] - t.z)));
    return cands[0];
  }
  wallSnap(type, x, z, scale) {
    const {W, D, th} = this.room, d = this.DEFS[type];
    const half = (d.fp[1]*(scale || 1))/2 + 0.01;
    const walls = [
      {d:Math.abs(x - (-W/2 + th)), x:-W/2 + th + half, z, ry:Math.PI/2},
      {d:Math.abs(W/2 - th - x), x:W/2 - th - half, z, ry:-Math.PI/2},
      {d:Math.abs(z - (-D/2 + th)), x, z:-D/2 + th + half, ry:0},
      {d:Math.abs(D/2 - th - z), x, z:D/2 - th - half, ry:Math.PI}
    ].sort((a, b) => a.d - b.d)[0];
    return walls.d < 0.55 ? walls : null;
  }
  wallMount(type, x, z, y, scale) {
    const {W, D, th} = this.room;
    const off = this.DEFS[type].fp[1]*(scale || 1)/2 + 0.01;   // keep the whole piece in front of the wall face
    const opts = [
      {d:Math.abs(x - (-W/2 + th)), x:-W/2 + th + off, z, ry:Math.PI/2},
      {d:Math.abs(W/2 - th - x), x:W/2 - th - off, z, ry:-Math.PI/2},
      {d:Math.abs(z - (-D/2 + th)), x, z:-D/2 + th + off, ry:0}
    ].sort((a, b) => a.d - b.d)[0];
    return opts;
  }

  place(type, x, z, ry, scale, start, y) {
    const d = this.DEFS[type];
    const g = this[d.build](type === 'plant' ? (scale || 1) : undefined);
    if (type !== 'plant' && scale) g.scale.setScalar(scale);
    g.position.set(x, y || 0, z);
    g.rotation.y = ry || 0;
    g.userData = {type, id:++this.idc, y0:y || 0};
    this.itemGroup.add(g);
    this.items.push(g);
    this.anim.push({obj:g, start:start === undefined ? (performance.now() - this.t0)/1000 : start, dur:0.6, kind:'pop', s:g.scale.x});
    return g;
  }

  initialItems() {
    const S = this.STAGE, P = [
      // [type, x, z, ry, scale, start, y]
      ['rug', -2.3, 1.9, 0, 1, S.items],
      ['bed', -4.08, -1.75, 0, 1, S.bed],
      ['neonsign', -4.95, -1.72, Math.PI/2, 1.3, S.neon, 2.24],
      ['pegboard', -4.94, 0.5, Math.PI/2, 1, S.neon + 0.2, 1.95],
      ['ledpanel', 0.62, -3.79, 0, 1, S.neon + 0.4, 2.32],
      ['desk', -1.0, -3.2, 0, 1, S.desk],
      ['chair', -1.05, -1.95, Math.PI, 1, S.desk + 0.35],
      ['pc', 0.74, -3.4, 0, 1, S.desk + 0.5],
      ['storage', 1.28, -3.5, 0, 1, S.desk + 0.6],
      ['wallshelf', -1.05, -3.68, 0, 1, S.items + 0.2, 2.02],
      ['poster', -3.72, -3.81, 0, 1, S.items + 0.3, 2.05],
      ['shelf', -4.78, 2.42, Math.PI/2, 1, S.items + 0.4],
      ['dining', 3.3, -2.2, 0, 1, S.items + 0.5],
      ['diningchair', 2.3, -1.3, -2.0, 1, S.items + 0.6],
      ['diningchair', 4.3, -2.95, 1.1, 1, S.items + 0.7],
      ['lounge', -3.3, 2.3, -2.45, 1, S.items + 0.8],
      ['coffee', -1.5, 1.55, 0.06, 1, S.items + 0.9],
      ['lamp', -0.5, 2.85, 0, 1, S.items + 1.0],
      ['divider', 0.82, 3.02, Math.PI/2, 1, S.items + 1.1],
      ['rack', 1.5, 3.6, 0, 1, S.items + 1.2],
      ['console', 1.9, 3.3, -Math.PI/2, 1, S.items + 1.3],
      ['stool', 3.6, 0.7, 0, 1, S.items + 1.4],
      ['plant', -4.8, 3.4, 0, 1.15, S.items + 1.5],
      ['plant', 2.0, -0.75, 0, 1, S.items + 1.6],
      ['plant', 2.3, 3.58, 0, 0.9, S.items + 1.7],
      ['props', -1.42, 1.5, 0.2, 1, S.items + 1.8, 0.425],
      ['speaker', -0.06, -3.42, 0, 1, S.items + 1.9, 0.78]
    ];
    P.forEach(p => this.place(p[0], p[1], p[2], p[3], p[4], p[5], p[6]));
  }

  /* ============ selection helpers ============ */
  helpers() {
    const T = this.T;
    this.bhelper = new T.BoxHelper(undefined, new T.Color('#22d3ee'));
    this.bhelper.material.depthTest = false;
    this.bhelper.material.transparent = true;
    this.bhelper.visible = false;
    this.scene.add(this.bhelper);
    this.ring = new T.Mesh(new T.RingGeometry(0.5, 0.58, 44), new T.MeshBasicMaterial({color:'#22d3ee', transparent:true, opacity:0.8, side:T.DoubleSide, depthWrite:false}));
    this.ring.rotation.x = -Math.PI/2; this.ring.visible = false;
    this.scene.add(this.ring);
    this.grid = new T.GridHelper(this.room.W, Math.round(this.room.W/0.5), new T.Color('#22d3ee'), new T.Color('#1d4e5c'));
    this.grid.material.transparent = true; this.grid.material.opacity = 0.22; this.grid.material.depthWrite = false;
    this.grid.position.y = 0.012; this.grid.visible = false;
    this.scene.add(this.grid);
  }

  select(obj) {
    this.selected = obj;
    if (!obj) { this.bhelper.visible = false; this.ring.visible = false; this.setState({selName:null, selHint:''}); return; }
    this.bhelper.visible = true; this.ring.visible = true;
    this.syncSel();
    const d = this.DEFS[obj.userData.type];
    this.setState({selName:d.label, selHint:d.wall ? 'WALL MOUNT' : 'FLOOR'});
  }

  syncSel(bad) {
    const o = this.selected;
    if (!o) return;
    const T = this.T, col = new T.Color(bad ? '#ff4d5e' : this.ACCENTS[this.state.accent].a);
    this.bhelper.setFromObject(o);
    this.bhelper.material.color.copy(col);
    this.ring.material.color.copy(col);
    const f = this.fpOf(o.userData.type, o.rotation.y, o.scale.x);
    const rad = Math.max(0.34, Math.max(f[0], f[1])*0.55);
    this.ring.geometry.dispose();
    this.ring.geometry = new T.RingGeometry(rad, rad + 0.06, 46);
    this.ring.position.set(o.position.x, 0.02, o.position.z);
    this.ring.visible = !this.DEFS[o.userData.type].wall;
  }

  /* ============ interaction ============ */
  bind() {
    const el = this.canvasRef.current;
    el.addEventListener('pointerdown', e => this.onDown(e));
    el.addEventListener('pointermove', e => this.onMove(e));
    el.addEventListener('pointerup', e => this.onUp(e));
    el.addEventListener('pointercancel', e => this.onUp(e));
    el.addEventListener('wheel', e => { e.preventDefault(); this.stopCam(); this.cam.r = Math.min(30, Math.max(1.6, this.cam.r*Math.exp(e.deltaY*0.0011))); }, {passive:false});
    el.addEventListener('contextmenu', e => e.preventDefault());
    this._onResize = () => { this.resize(); this.layout(); };
    window.addEventListener('resize', this._onResize);
    if (window.ResizeObserver) {
      this._ro = new ResizeObserver(() => { this.resize(); this.layout(); });
      this._ro.observe(el.parentElement || el);
    }
    [0, 1, 2, 8, 30].forEach(n => requestAnimationFrame(() => setTimeout(() => { this.resize(); this.layout(); }, n*16)));
    this._onKey = e => {
      if (!this.selected) return;
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); this.del(); }
      else if (e.key === 'r' || e.key === 'R') this.rot(e.shiftKey ? -1 : 1);
      else if (e.key === 'd' || e.key === 'D') this.dup();
      else if (e.key === 'Escape') this.select(null);
    };
    window.addEventListener('keydown', this._onKey);
  }

  ndc(e) {
    const r = this.canvasRef.current.getBoundingClientRect();
    return new this.T.Vector2(((e.clientX - r.left)/r.width)*2 - 1, -((e.clientY - r.top)/r.height)*2 + 1);
  }
  pickItem(e) {
    this.ray.setFromCamera(this.ndc(e), this.camera);
    const hits = this.ray.intersectObjects(this.itemGroup.children, true);
    for (const h of hits) {
      let o = h.object;
      while (o && o.parent !== this.itemGroup) o = o.parent;
      if (o && o.userData && o.userData.type) return o;
    }
    return null;
  }
  pickDoor(e) {
    if (!this.doors) return null;
    this.ray.setFromCamera(this.ndc(e), this.camera);
    for (const d of this.doors) if (this.ray.intersectObject(d.g, true).length) return d;
    return null;
  }
  groundPoint(e) {
    this.ray.setFromCamera(this.ndc(e), this.camera);
    const v = new this.T.Vector3();
    return this.ray.ray.intersectPlane(this.ground, v) ? v : null;
  }
  stopCam() { this.tween = null; this.introCam = null; }

  onDown(e) {
    this.canvasRef.current.setPointerCapture(e.pointerId);
    this.ptrs.set(e.pointerId, {x:e.clientX, y:e.clientY});
    if (this.ptrs.size === 2) {
      const p = [...this.ptrs.values()];
      this.pinch = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
      this.drag = null; this.orbit = false;
      return;
    }
    this.moved = 0;
    this.stopCam();
    if (!e.shiftKey && e.button === 0) {
      if (this.pickCat(e)) { this.catPoke(); this.orbit = false; this.drag = null; this.emptyDown = false; return; }
      const dr = this.pickDoor(e);
      if (dr) { dr.open = !dr.open; this.orbit = false; this.drag = null; this.emptyDown = false; return; }
    }
    const hit = (e.shiftKey || e.button > 0) ? null : this.pickItem(e);
    if (hit) {
      this.select(hit);
      const gp = this.groundPoint(e);
      this.drag = hit;
      this.dragFrom = {x:hit.position.x, z:hit.position.z, ry:hit.rotation.y};
      this.dragOff = gp ? {x:hit.position.x - gp.x, z:hit.position.z - gp.z} : {x:0, z:0};
      this.grid.visible = !this.DEFS[hit.userData.type].wall;
      this.canvasRef.current.style.cursor = 'grabbing';
    } else {
      this.orbit = true;
      this.pan = e.shiftKey || e.button > 0;
      this.emptyDown = true;
      this.canvasRef.current.style.cursor = this.pan ? 'move' : 'grabbing';
    }
  }

  onMove(e) {
    const prev = this.ptrs.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
    this.ptrs.set(e.pointerId, {x:e.clientX, y:e.clientY});
    this.moved = (this.moved || 0) + Math.abs(dx) + Math.abs(dy);
    if (this.ptrs.size === 2) {
      const p = [...this.ptrs.values()];
      const d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
      if (this.pinch) this.cam.r = Math.min(30, Math.max(1.6, this.cam.r*(this.pinch/d)));
      this.pinch = d;
      return;
    }
    if (this.drag) {
      const gp = this.groundPoint(e);
      if (!gp) return;
      const o = this.drag, type = o.userData.type, d = this.DEFS[type];
      let x = gp.x + this.dragOff.x, z = gp.z + this.dragOff.z;
      if (d.wall) {
        const w = this.wallMount(type, x, z, o.position.y, o.scale.x);
        o.position.x = w.x; o.position.z = w.z; o.rotation.y = w.ry;
        this.syncSel();
        return;
      }
      x = Math.round(x*10)/10; z = Math.round(z*10)/10;
      let ry = o.rotation.y;
      const snap = d.flat ? null : this.wallSnap(type, x, z, o.scale.x);
      if (snap) { x = snap.x; z = snap.z; ry = snap.ry; }
      const ok = this.valid(type, x, z, ry, o.scale.x, o);
      o.position.x = x; o.position.z = z; o.rotation.y = ry;
      o.userData.bad = !ok;
      this.syncSel(!ok);
      return;
    }
    if (this.orbit) {
      if (this.pan) {
        const s = this.cam.r*0.0016, t = this.cam.theta;
        this.cam.target.x -= (Math.cos(t)*dx + Math.sin(t)*dy*0.6)*s;
        this.cam.target.z -= (-Math.sin(t)*dx + Math.cos(t)*dy*0.6)*s;
        this.cam.target.x = Math.max(-6, Math.min(6, this.cam.target.x));
        this.cam.target.z = Math.max(-5, Math.min(5, this.cam.target.z));
      } else {
        this.cam.theta -= dx*0.0062;
        this.cam.phi = Math.max(0.14, Math.min(1.46, this.cam.phi - dy*0.005));
      }
    }
  }

  onUp(e) {
    this.ptrs.delete(e.pointerId);
    if (this.ptrs.size < 2) this.pinch = null;
    if (this.drag) {
      const o = this.drag;
      if (o.userData.bad) {
        o.position.x = this.dragFrom.x; o.position.z = this.dragFrom.z; o.rotation.y = this.dragFrom.ry;
        o.userData.bad = false;
      }
      this.syncSel(false);
      this.grid.visible = false;
    }
    if (this.emptyDown && this.orbit && !this.pan && (this.moved || 0) < 6) this.select(null);
    this.emptyDown = false;
    if (this.ptrs.size === 0) { this.drag = null; this.orbit = false; this.pan = false; this.canvasRef.current.style.cursor = 'grab'; }
  }

  /* ============ controls ============ */
  setView(v) {
    const g = this.VIEWS[v] || this.VIEWS.room;
    this.introCam = null;
    this.tween = {
      from:{r:this.cam.r, theta:this.cam.theta, phi:this.cam.phi, t:this.cam.target.clone()},
      to:{r:g.r, theta:g.theta, phi:g.phi, t:new this.T.Vector3(g.t[0], g.t[1], g.t[2])},
      k:0, dur:1.25
    };
    this.setState({view:v});
  }
  setTime(t) { this.mixTarget = t === 'night' ? 1 : 0; this.setState({time:t}); }
  applyWall(i, instant) {
    const c = new this.T.Color(this.WALLS[i].c);
    this.wallTarget = c; this.wallTarget2 = c.clone().multiplyScalar(0.85);
    if (instant) { this.wallMat.color.copy(c); this.wallMat2.color.copy(this.wallTarget2); }
    this.setState({wall:i});
  }
  applyFloor(i, instant) {
    const c = new this.T.Color(this.FLOORS[i].c);
    this.floorTarget = c;
    if (instant) this.floorMat.color.copy(c);
    this.setState({floor:i});
  }
  applyAccent(i) {
    const p = this.ACCENTS[i], T = this.T;
    const a = new T.Color(p.a), b = new T.Color(p.b);
    this.accentReg.forEach(r => {
      const c = r.which === 'b' ? b : a, t = r.target;
      if (t.isLight) t.color.copy(c);
      else if (t.emissive) { t.emissive.copy(c); if (t.color) t.color.copy(c); }
      else if (t.color) t.color.copy(c);
    });
    this.bhelper.material.color.copy(a);
    this.ring.material.color.copy(a);
    this.setState({accent:i});
  }
  add(type) {
    const d = this.DEFS[type];
    let g;
    if (d.wall) {
      const t = this.cam.target;
      const w = this.wallMount(type, Math.max(-5, Math.min(5, t.x)), Math.max(-4, Math.min(4, t.z)), d.y, 1);
      g = this.place(type, w.x, w.z, w.ry, 1, undefined, d.y);
    } else {
      const spot = this.freeSpot(type, 1);
      if (!spot) { this.setState({selHint:'NO SPACE'}); return; }
      const snap = this.wallSnap(type, spot[0], spot[1], 1);
      const ok = snap && this.valid(type, snap.x, snap.z, snap.ry, 1);
      g = ok ? this.place(type, snap.x, snap.z, snap.ry, 1) : this.place(type, spot[0], spot[1], 0, 1);
    }
    this.select(g);
    this.setState({count:this.items.length});
  }
  rot(dir) {
    const o = this.selected;
    if (!o) return;
    const ry = o.rotation.y + dir*Math.PI/12;
    if (this.DEFS[o.userData.type].wall || this.valid(o.userData.type, o.position.x, o.position.z, ry, o.scale.x, o)) o.rotation.y = ry;
    this.syncSel();
  }
  scaleSel(f) {
    const o = this.selected;
    if (!o) return;
    const next = Math.max(0.5, Math.min(1.8, o.scale.x*f));
    if (!this.DEFS[o.userData.type].wall && !this.valid(o.userData.type, o.position.x, o.position.z, o.rotation.y, next, o)) return;
    o.scale.setScalar(next);
    const a = this.anim.find(a => a.obj === o); if (a) a.s = next;
    this.syncSel();
  }
  lift(dy) {
    const o = this.selected;
    if (!o) return;
    o.position.y = Math.max(0, Math.min(2.6, o.position.y + dy));
    o.userData.y0 = o.position.y;
    this.syncSel();
  }
  dup() {
    const o = this.selected;
    if (!o) return;
    const type = o.userData.type, d = this.DEFS[type];
    let g;
    if (d.wall) g = this.place(type, o.position.x, o.position.z + 0.9, o.rotation.y, o.scale.x, undefined, o.position.y);
    else {
      const spot = this.freeSpot(type, o.scale.x);
      if (!spot) return;
      g = this.place(type, spot[0], spot[1], o.rotation.y, o.scale.x);
    }
    this.select(g);
    this.setState({count:this.items.length});
  }
  del() {
    const o = this.selected;
    if (!o) return;
    this.itemGroup.remove(o);
    this.items = this.items.filter(i => i !== o);
    this.anim = this.anim.filter(a => a.obj !== o);
    o.traverse(n => { if (n.geometry) n.geometry.dispose(); });
    this.select(null);
    this.setState({count:this.items.length});
  }
  replay() {
    this.select(null);
    this.t0 = performance.now();
    this.anim.forEach(a => { if (a.kind === 'pop') a.obj.visible = false; });
    this.introCam = {k:0, dur:this.STAGE.done, from:{r:27, theta:0.3, phi:0.5, t:new this.T.Vector3(0.4, 1.6, 0.6)}};
    this.setState({introRunning:true, view:'room'});
  }
  skip() {
    this.t0 = performance.now() - (this.STAGE.done + 1)*1000;
    this.introCam = null;
    this.setView('room');
    this.setState({introRunning:false});
  }
  resetRoom() {
    [...this.items].forEach(o => {
      this.itemGroup.remove(o);
      o.traverse(n => { if (n.geometry) n.geometry.dispose(); });
    });
    const keep = new Set();
    this.items = [];
    this.anim = this.anim.filter(a => a.kind !== 'pop' || a.obj.parent);
    this.select(null);
    this.initialItems();
    const t = (performance.now() - this.t0)/1000;
    this.anim.forEach(a => { if (a.start > t) a.obj.visible = false; });
    this.setState({count:this.items.length});
  }

  /* ============ loop ============ */
  resize() {
    const el = this.canvasRef.current;
    if (!el) return;
    const w = el.clientWidth || 900, h = el.clientHeight || 600;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w/h;
    this.camera.fov = w < 760 ? 46 : 38;
    this.camera.updateProjectionMatrix();
  }

  layout() {
    const narrow = window.innerWidth < 800;
    const L = this.leftRef.current, LB = this.leftBodyRef.current, A = this.libRef.current,
      AB = this.libBodyRef.current, bar = this.barRef.current, hint = this.hintRef.current, sk = this.skipRef.current;
    if (L) {
      if (narrow) Object.assign(L.style, {left:'8px', right:'auto', top:'8px', width:'168px', maxHeight:'64vh', overflowY:'auto'});
      else Object.assign(L.style, {left:'14px', top:'14px', width:'206px', maxHeight:'calc(100vh - 28px)', overflowY:'auto'});
    }
    if (A) {
      if (narrow) Object.assign(A.style, {right:'8px', top:'8px', width:'150px', maxHeight:'64vh', overflowY:'auto'});
      else Object.assign(A.style, {right:'14px', top:'14px', width:'198px', maxHeight:'calc(100vh - 28px)', overflowY:'auto'});
    }
    if (LB) LB.style.display = this.state.leftOpen ? 'block' : 'none';
    if (AB) AB.style.display = this.state.libOpen ? 'block' : 'none';
    if (bar) { bar.style.bottom = narrow ? '10px' : '18px'; bar.style.flexWrap = narrow ? 'wrap' : 'nowrap'; bar.style.maxWidth = narrow ? '92vw' : 'none'; }
    if (sk) sk.style.top = narrow ? '10px' : '16px';
    if (hint) hint.style.display = (narrow || this.state.introRunning || this.state.selName) ? 'none' : 'block';
  }

  loop() {
    const T = this.T;
    const sm = p => { p = Math.max(0, Math.min(1, p)); return p*p*(3 - 2*p); };
    const ease = p => 1 - Math.pow(1 - p, 3);
    const back = p => { const c = 1.55; return 1 + (c + 1)*Math.pow(p - 1, 3) + c*Math.pow(p - 1, 2); };
    const clock = new T.Clock();
    const step = () => {
      try {
        const dt = Math.min(0.05, clock.getDelta());
        const t = (performance.now() - this.t0)/1000*(this.props.introSpeed || 1);
        if (this.state.introRunning && t > this.STAGE.done) this.setState({introRunning:false});

        this.anim.forEach(a => {
          const p = Math.max(0, Math.min(1, (t - a.start)/a.dur));
          if (a.kind === 'catpop') {
            a.obj.visible = p > 0;
            a.obj.scale.setScalar((a.s || 1)*Math.max(0.0001, back(p)));
          }
          else if (a.kind === 'spread') { const s = 0.02 + ease(p)*0.98; a.obj.scale.set(s, 1, s); }
          else if (a.kind === 'rise') a.obj.scale.y = 0.02 + ease(p)*0.98;
          else {
            a.obj.visible = p > 0;
            a.obj.scale.setScalar((a.s || 1)*Math.max(0.0001, back(p)));
            a.obj.position.y = (a.obj.userData.y0 || 0) - (1 - ease(p))*0.7;
          }
        });

        this.mix += (this.mixTarget - this.mix)*Math.min(1, dt*3.2);
        const m = this.mix, nk = this.neonK, bk = this.brightK;
        this.lightReg.forEach(r => {
          const v = r.day + (r.night - r.day)*m;
          r.light.intensity = v*sm((t - r.on)/0.7)*(r.neon ? nk : bk);
        });
        this.emReg.forEach(r => {
          const v = (r.day + (r.night - r.day)*m)*sm((t - r.on)/0.8)*(r.neon ? nk : Math.max(0.5, bk));
          if (r.opacity) r.material.opacity = Math.min(1, v); else r.material.emissiveIntensity = v*(r.neon ? 0.6 : 1);
        });
        this.sun.color.copy(this.sunDay).lerp(this.sunNight, m);
        const cityF = sm((t - this.STAGE.city)/1.1);
        this.cityMatN.opacity = m*cityF;
        this.cityMatD.opacity = (1 - m)*cityF;
        const bg = new T.Color('#c3d0dc').lerp(new T.Color('#05060a'), m);
        this.scene.background.copy(bg);
        this.scene.fog.color.copy(bg);
        this.renderer.toneMappingExposure = 1.2 + m*0.24;

        if (this.wallTarget) {
          this.wallMat.color.lerp(this.wallTarget, Math.min(1, dt*5));
          this.wallMat2.color.lerp(this.wallTarget2, Math.min(1, dt*5));
        }
        if (this.floorTarget) this.floorMat.color.lerp(this.floorTarget, Math.min(1, dt*5));

        const c = this.cam;
        if (this.introCam) {
          const ic = this.introCam, g = this.VIEWS.room;
          ic.k = Math.min(1, t/ic.dur);
          const p = ic.k < 0.5 ? 2*ic.k*ic.k : 1 - Math.pow(-2*ic.k + 2, 2)/2;
          c.r = ic.from.r + (g.r - ic.from.r)*p;
          c.theta = ic.from.theta + (g.theta - ic.from.theta)*p;
          c.phi = ic.from.phi + (g.phi - ic.from.phi)*p;
          c.target.lerpVectors(ic.from.t, new T.Vector3(g.t[0], g.t[1], g.t[2]), p);
          if (ic.k >= 1) this.introCam = null;
        } else if (this.tween) {
          const w = this.tween;
          w.k = Math.min(1, w.k + dt/w.dur);
          const p = w.k < 0.5 ? 4*w.k*w.k*w.k : 1 - Math.pow(-2*w.k + 2, 3)/2;
          c.r = w.from.r + (w.to.r - w.from.r)*p;
          c.theta = w.from.theta + (w.to.theta - w.from.theta)*p;
          c.phi = w.from.phi + (w.to.phi - w.from.phi)*p;
          c.target.lerpVectors(w.from.t, w.to.t, p);
          if (w.k >= 1) this.tween = null;
        }
        this.camera.position.set(
          c.target.x + c.r*Math.sin(c.phi)*Math.sin(c.theta),
          Math.max(0.5, c.target.y + c.r*Math.cos(c.phi)),
          c.target.z + c.r*Math.sin(c.phi)*Math.cos(c.theta)
        );
        this.camera.lookAt(c.target);
        if (this.hideWalls) {
          const cp = this.camera.position, kk = Math.min(1, dt*8);
          this.hideWalls.forEach(w => {
            const on = w.test(cp);
            if (w.stub) { w.m.visible = true; w.m.scale.y += ((on ? 1 : w.stub) - w.m.scale.y)*kk; }
            else w.m.visible = on;
          });
        }

        this.catTick(t, dt);
        if (this.doors) this.doors.forEach(d => {
          const to = d.open ? d.target : d.closed;
          d.g.rotation.y += (to - d.g.rotation.y)*Math.min(1, dt*5.5);
        });
        if (this.selected) {
          this.ring.material.opacity = 0.45 + 0.35*(0.5 + 0.5*Math.sin(clock.elapsedTime*4));
          this.bhelper.update();
        }
        this.renderer.render(this.scene, this.camera);
      } catch (err) { this.lastErr = String(err); }
    };
    this.stepOnce = step;
    const raf = () => { this.raf = requestAnimationFrame(raf); step(); };
    raf();
    this._iv = setInterval(() => { if (document.hidden) step(); }, 70);
  }

  /* ============ cyber cat ============ */
  buildCat() {
    const T = this.T;
    // soft vinyl-toy look from the design sheet: smooth dark fur, white socks, saturated cyan glow
    const fur = this.mat('#1d212b', {roughness:0.62, metalness:0.05, envMapIntensity:0.9});
    const fur2 = this.mat('#11141a', {roughness:0.7});
    const sock = this.mat('#dfe2e8', {roughness:0.7});
    const glow = this.regAccent(this.regEm(this.mat('#22d3ee', {emissive:'#22d3ee', emissiveIntensity:1, roughness:0.28}), 0.55, 1.15), 'a');
    const glowS = this.regAccent(this.regEm(this.mat('#22d3ee', {emissive:'#22d3ee', emissiveIntensity:1, roughness:0.3}), 0.35, 0.85), 'a');

    /* CatRoot — only ever moves horizontally / perch height */
    const root = new T.Group();
    /* BodyPivot — carries every body part, bobs and tilts */
    const bodyPivot = new T.Group();
    bodyPivot.position.y = 0.2;
    root.add(bodyPivot);

    /* ---- torso: tapered barrel from stacked low-poly lobes ---- */
    const torso = new T.Group(); bodyPivot.add(torso);
    const lobe = (r, sx2, sy, sz2, x, y) => {
      const m = new T.Mesh(new T.SphereGeometry(r, 22, 16), fur);
      m.scale.set(sx2, sy, sz2); m.position.set(x, y, 0);
      m.castShadow = true; torso.add(m); return m;
    };
    lobe(0.122, 1.0, 1.0, 1.06, -0.075, -0.008);    // haunches
    const shoulder = lobe(0.112, 1.0, 1.02, 1.02, 0.07, 0.004);   // chest / shoulders
    // glowing flank marks
    [[-0.075, 0.03, 0.128, 0.046, 0.019], [0.055, -0.035, 0.115, 0.034, 0.015]].forEach(m => {
      const q = new T.Mesh(new T.PlaneGeometry(m[3], m[4]), glowS);
      q.position.set(m[0], m[1], m[2]); torso.add(q);
      const q2 = new T.Mesh(new T.PlaneGeometry(m[3], m[4]), glowS);
      q2.position.set(m[0], m[1], -m[2]); q2.rotation.y = Math.PI; torso.add(q2);
    });

    /* ---- neck + head ---- */
    const neck = new T.Group(); neck.position.set(0.168, 0.115, 0); bodyPivot.add(neck);
    const head = new T.Group(); neck.add(head);
    head.scale.setScalar(1.22); head.position.set(0.012, 0.02, 0);   // chibi proportions
    const skull = new T.Mesh(new T.SphereGeometry(0.138, 24, 18), fur);
    skull.scale.set(0.96, 0.98, 1.04); skull.castShadow = true; head.add(skull);
    const brow = new T.Mesh(new T.SphereGeometry(0.1, 12, 9), fur);
    brow.scale.set(0.92, 0.8, 1.0); brow.position.set(0.025, 0.055, 0); head.add(brow);
    const muzzle = new T.Mesh(new T.SphereGeometry(0.066, 12, 9), fur);
    muzzle.scale.set(1.1, 0.74, 1.04); muzzle.position.set(0.105, -0.05, 0); head.add(muzzle);
    [1, -1].forEach(s => {
      const cheek = new T.Mesh(new T.SphereGeometry(0.055, 10, 8), fur);
      cheek.scale.set(0.92, 0.88, 0.9); cheek.position.set(0.05, -0.042, 0.068*s); head.add(cheek);
    });
    const jaw = new T.Mesh(new T.SphereGeometry(0.05, 10, 8), fur2);
    jaw.scale.set(1.0, 0.5, 0.9); jaw.position.set(0.105, -0.09, 0); head.add(jaw);
    // big triangular ears
    const ears = [];
    [1, -1].forEach(s => {
      const ear = new T.Group();
      const outer = new T.Mesh(new T.ConeGeometry(0.062, 0.135, 3), fur);
      outer.rotation.y = Math.PI/2; outer.position.y = 0.062; ear.add(outer);
      const inner = new T.Mesh(new T.ConeGeometry(0.038, 0.092, 3), glow);
      inner.rotation.y = Math.PI/2; inner.position.set(0.022, 0.056, 0); ear.add(inner);
      ear.position.set(-0.012, 0.108, 0.064*s);
      ear.rotation.x = -0.24*s; ear.rotation.z = -0.1;
      head.add(ear); ears.push(ear);
    });
    // large cyan eyes
    const mkEye = z => {
      const e = new T.Mesh(new T.SphereGeometry(0.038, 14, 10), glow);
      e.scale.set(0.38, 1.18, 0.82); e.position.set(0.108, 0.022, z);
      return e;
    };
    const eyeL = mkEye(0.052), eyeR = mkEye(-0.052);
    head.add(eyeL, eyeR);
    const nose = new T.Mesh(new T.ConeGeometry(0.018, 0.024, 3), this.mat('#caa2af', {roughness:0.8, flatShading:true}));
    nose.rotation.z = -Math.PI/2; nose.rotation.x = Math.PI/2; nose.position.set(0.163, -0.038, 0); head.add(nose);
    const mouth = new T.Mesh(new T.TorusGeometry(0.016, 0.004, 4, 10, Math.PI), fur2);
    mouth.rotation.set(0, Math.PI/2, Math.PI); mouth.position.set(0.157, -0.068, 0); head.add(mouth);
    [1, -1].forEach(s => {
      for (let i = 0; i < 2; i++) {
        const wh = this.cyl(0.003, 0.003, 0.12, glowS, 0.145, -0.03 + i*0.022, 0.05*s, 4);
        wh.rotation.z = Math.PI/2; wh.rotation.y = -0.55*s + i*0.15*s; head.add(wh);
      }
    });
    // collar + glowing ring tag
    const collar = new T.Mesh(new T.TorusGeometry(0.098, 0.016, 6, 16), fur2);
    collar.rotation.y = Math.PI/2; collar.rotation.x = 0.3;
    collar.position.set(-0.025, -0.05, 0); neck.add(collar);
    const tag = new T.Mesh(new T.TorusGeometry(0.031, 0.009, 6, 14), glow);
    tag.position.set(0.03, -0.115, 0); neck.add(tag);
    const tagC = new T.Mesh(new T.CircleGeometry(0.022, 12), glowS);
    tagC.position.set(0.03, -0.115, 0.005); neck.add(tagC);

    /* ---- four leg pivots: shoulder/hip → knee → paw ---- */
    const legs = [];
    const LEG = [
      {x:0.105, z:0.076, front:true},   // 0 front-left
      {x:0.105, z:-0.076, front:true},  // 1 front-right
      {x:-0.105, z:0.082, front:false}, // 2 back-left
      {x:-0.105, z:-0.082, front:false} // 3 back-right
    ];
    LEG.forEach(L => {
      const pivot = new T.Group();                       // rotates at the shoulder / hip
      pivot.position.set(L.x, -0.02, L.z);
      const upper = this.cyl(0.035, 0.031, 0.09, fur, 0, -0.045, 0, 14);
      pivot.add(upper);
      const thigh = new T.Mesh(new T.SphereGeometry(0.046, 14, 10), fur);
      thigh.scale.set(1, 1.05, 0.9); thigh.position.y = -0.015; pivot.add(thigh);
      const knee = new T.Group(); knee.position.y = -0.09;   // lower leg pivot
      knee.add(this.cyl(0.029, 0.027, 0.06, fur, 0, -0.03, 0, 14));
      const paw = new T.Mesh(new T.SphereGeometry(0.038, 14, 10), sock);
      paw.scale.set(1.15, 0.66, 1.0); paw.position.set(0.012, -0.062, 0);
      paw.castShadow = true; knee.add(paw);
      pivot.add(knee);
      bodyPivot.add(pivot);
      legs.push({pivot, knee, front:L.front, base:-0.02});
    });

    /* ---- tail pivot chain ---- */
    const tail = [];
    let parent = bodyPivot;
    for (let i = 0; i < 6; i++) {
      const seg = new T.Group();
      seg.position.set(i === 0 ? -0.185 : -0.055, i === 0 ? 0.095 : 0, 0);
      const r = 0.028 - i*0.0026;
      const sm = this.cyl(r, r*0.9, 0.058, fur, -0.028, 0, 0, 12);
      sm.rotation.z = Math.PI/2; seg.add(sm);
      if (i === 5) {
        const tip = new T.Mesh(new T.SphereGeometry(0.032, 10, 8), glow);
        tip.position.set(-0.055, 0, 0); seg.add(tip);
      }
      parent.add(seg); parent = seg; tail.push(seg);
    }

    /* ---- sleep zzz ---- */
    const zzzTex = this.tex(128, 128, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      c.font = '700 74px "Space Grotesk", Helvetica, sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.shadowColor = '#ffffff'; c.shadowBlur = 18; c.fillStyle = '#ffffff';
      c.fillText('z', w/2, h/2);
    });
    const zzz = [0, 1, 2].map(() => {
      const mtl = new T.MeshBasicMaterial({map:zzzTex, transparent:true, opacity:0, depthWrite:false, fog:false, color:new T.Color('#cfefff')});
      const s = new T.Mesh(new T.PlaneGeometry(0.1, 0.1), mtl);
      root.add(s); return s;
    });

    /* ---- ground glow ---- */
    const ringTex = this.tex(128, 128, (c, w, h) => {
      const g2 = c.createRadialGradient(w/2, h/2, w*0.2, w/2, h/2, w/2);
      g2.addColorStop(0, 'rgba(255,255,255,0)'); g2.addColorStop(0.5, 'rgba(255,255,255,.5)'); g2.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g2; c.fillRect(0, 0, w, h);
    });
    const ringMat = this.regAccent(new T.MeshBasicMaterial({map:ringTex, transparent:true, opacity:0, blending:T.AdditiveBlending, depthWrite:false, color:new T.Color('#22d3ee')}), 'a');
    this.emReg.push({material:ringMat, day:0.12, night:0.5, on:this.STAGE.items + 2.0, neon:true, opacity:true});
    const ring = new T.Mesh(new T.PlaneGeometry(0.7, 0.7), ringMat);
    ring.rotation.x = -Math.PI/2; ring.position.y = 0.008; root.add(ring);

    root.scale.setScalar(1.12);
    this.scene.add(root);
    const spot = this.catBedSpot() || new T.Vector3(-3.6, 0, -1.2);
    root.position.copy(spot);

    this.cat = {
      root, bodyPivot, torso, neck, head, ears, eyeL, eyeR, legs, tail, zzz, ring, shoulder,
      state:'sleep', mode:'auto', t:0, gait:0, speed:0, brain:9, blink:2,
      tgt:null, from:null, mt:0, md:1, dist:0, turn:0, y0:spot.y, y1:spot.y, hop:false,
      jump:0, jumpD:1, facing:root.rotation.y, poke:0, hops:0, test:0,
      pose:{by:0.2, pitch:0, hy:0, hp:0, hyaw:0, ft:0, rt:0, tail:0.12, curl:0, eye:1, roll:0}
    };
    this.anim.push({obj:root, start:this.STAGE.items + 2.0, dur:0.7, kind:'catpop', s:root.scale.x});
    // swap in the sculpted model from the design sheet when it is reachable
    Promise.all(['idle', 'walk', 'sleep'].map(k => this.loadGLB(import.meta.env.BASE_URL + 'assets/cat_' + k + '.glb'))).then(gl => {
      if (!gl[0] || !this.cat) return;
      const c = this.cat, pivot = new T.Group(), G = this.CAT_GLB, m = {};
      ['idle', 'walk', 'sleep'].forEach((k, i) => {
        if (!gl[i]) return;
        const holder = this.prepGLB(gl[i], G[k].h, G.glow);
        holder.rotation.y = G[k].yaw;
        m[k] = this.rigCat(holder, G[k]);
        m[k].visible = k === 'idle';
        pivot.add(m[k]);
      });
      c.root.add(pivot);
      c.bodyPivot.visible = false;
      c.glb = {pivot, ...m};
    });
    return root;
  }
  /* generated cat models: height in cat-root units, yaw so the nose points down local +x,
     and where each body part sits as fractions of the model's length (x) and height (y) */
  CAT_GLB = {
    glow:0.22,
    idle: {h:0.46, yaw:Math.PI/2, head:{axis:'y', a:0.54, b:0.66}, tail:{a:0.31, b:0.0, y0:0.28, y1:0.75}},
    // walk GLB faces −x in file space; π flips the nose to local +x (root facing convention)
    walk: {h:0.36, yaw:Math.PI, legs:0.32, head:{axis:'x', a:0.66, b:0.76}, tail:{a:0.22, b:0.0, y0:0.52, y1:1}},
    sleep:{h:0.24, yaw:Math.PI/2}
  };

  /* Bake a generated model into cat space (nose +x, up +y) and tag every vertex with a body part,
     so catDeform can bend legs, head and tail by rotating vertices about a joint — a cheap rig
     for a scan-like mesh that has no skeleton of its own. */
  rigCat(holder, spec) {
    const T = this.T, out = new T.Group(), geos = [], box = new T.Box3();
    holder.updateMatrixWorld(true);
    holder.traverse(n => {
      if (!n.isMesh) return;
      const g = n.geometry.clone();
      g.applyMatrix4(n.matrixWorld);
      g.computeBoundingBox(); box.union(g.boundingBox);
      geos.push([g, n.material]);
    });
    const x0 = box.min.x, L = box.max.x - x0, y0 = box.min.y, H = box.max.y - y0, zc = (box.min.z + box.max.z)/2;
    const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a)/(b - a))); return t*t*(3 - 2*t); };

    // front/back split for the legs: the middle of the paws touching the floor
    let split = 0.5;
    if (spec.legs) {
      const xs = [];
      geos.forEach(([g]) => { const p = g.attributes.position.array; for (let i = 0; i < p.length; i += 3) if (p[i + 1] - y0 < H*0.1) xs.push((p[i] - x0)/L); });
      xs.sort((a, b) => a - b);
      if (xs.length) split = (xs[Math.floor(xs.length*0.1)] + xs[Math.floor(xs.length*0.9)])/2;
    }
    const hd = spec.head, tl = spec.tail;
    const rig = {L, H, x0, y0, zc, split, hips:[0, 0, 0, 0], hipN:[0, 0, 0, 0], meshes:[]};
    geos.forEach(([g, mat]) => {
      const pos = g.attributes.position, n = pos.count, p = pos.array;
      const part = new Uint8Array(n), w = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const xf = (p[i*3] - x0)/L, yf = (p[i*3 + 1] - y0)/H;
        if (tl && xf < tl.a && yf >= tl.y0 && yf <= tl.y1) { part[i] = 6; w[i] = (tl.a - xf)/Math.max(0.01, tl.a - tl.b); continue; }
        if (spec.legs && yf < spec.legs && (!hd || xf < hd.b + 0.1)) {
          const back = xf < split, left = p[i*3 + 2] > zc;
          part[i] = 1 + (back ? 2 : 0) + (left ? 1 : 0);
          w[i] = ss(spec.legs, spec.legs*0.45, yf);
          rig.hips[part[i] - 1] += xf; rig.hipN[part[i] - 1]++;
          continue;
        }
        if (hd) {
          const v = hd.axis === 'x' ? xf : yf;
          if (v > hd.a) { part[i] = 5; w[i] = ss(hd.a, hd.b, v); }
        }
      }
      const mesh = new T.Mesh(g, mat);
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
      out.add(mesh);
      rig.meshes.push({g, part, w, rest:p.slice(), nrest:g.attributes.normal ? g.attributes.normal.array.slice() : null});
    });
    // hip x per leg: where that leg's vertices sit on average
    rig.hips = rig.hips.map((s, i) => x0 + (rig.hipN[i] ? s/rig.hipN[i] : (i < 2 ? 0.7 : 0.3))*L);
    rig.hipY = y0 + (spec.legs || 0.4)*H;
    // neck: for a head found along x, the joint is at the start of the head; along y, centre of the head
    if (hd) {
      let sx = 0, sz = 0, k = 0;
      rig.meshes.forEach(m => { for (let i = 0; i < m.part.length; i++) if (m.part[i] === 5) { sx += m.rest[i*3]; sz += m.rest[i*3 + 2]; k++; } });
      rig.neck = hd.axis === 'x'
        ? [x0 + hd.a*L, y0 + 0.62*H, zc]
        : [k ? sx/k : x0 + L/2, y0 + hd.a*H, k ? sz/k : zc];
    }
    if (tl) rig.tailJ = [x0 + tl.a*L, y0 + (tl.y0 + 0.1)*H, zc];
    out.userData.rig = rig;
    return out;
  }

  /* pose: leg[4] swing (rad, + = paw forward), lift[4] (m), yaw/pitch for the head, sway/curl for the tail */
  catDeform(model, ps) {
    const r = model.userData.rig;
    if (!r) return;
    const hy = r.hipY, nk = r.neck, tj = r.tailJ;
    r.meshes.forEach(m => {
      const pa = m.g.attributes.position, p = pa.array, rp = m.rest;
      const na = m.g.attributes.normal, nn = na ? na.array : null, nr = m.nrest;
      for (let i = 0; i < m.part.length; i++) {
        const j = i*3, part = m.part[i];
        let x = rp[j], y = rp[j + 1], z = rp[j + 2];
        let nx = nr ? nr[j] : 0, ny = nr ? nr[j + 1] : 0, nz = nr ? nr[j + 2] : 0;
        if (part === 0) { p[j] = x; p[j + 1] = y; p[j + 2] = z; if (nn) { nn[j] = nx; nn[j + 1] = ny; nn[j + 2] = nz; } continue; }
        const wt = m.w[i];
        let yaw = 0, pitch = 0, px = 0, py = 0, pz = 0, lift = 0;
        if (part <= 4) { pitch = ps.leg[part - 1]*wt; lift = ps.lift[part - 1]*wt; px = r.hips[part - 1]; py = hy; pz = z; }
        else if (part === 5 && nk) { yaw = ps.yaw*wt; pitch = ps.pitch*wt; px = nk[0]; py = nk[1]; pz = nk[2]; }
        else if (part === 6 && tj) { yaw = ps.sway*wt; pitch = ps.curl*wt; px = tj[0]; py = tj[1]; pz = tj[2]; }
        if (yaw) {
          const c = Math.cos(yaw), s = Math.sin(yaw), dx = x - px, dz = z - pz;
          x = px + dx*c + dz*s; z = pz - dx*s + dz*c;
          const tx = nx*c + nz*s; nz = -nx*s + nz*c; nx = tx;
        }
        if (pitch) {
          const c = Math.cos(pitch), s = Math.sin(pitch), dx = x - px, dy = y - py;
          x = px + dx*c - dy*s; y = py + dx*s + dy*c;
          const tx = nx*c - ny*s; ny = nx*s + ny*c; nx = tx;
        }
        p[j] = x; p[j + 1] = y + lift; p[j + 2] = z;
        if (nn) { nn[j] = nx; nn[j + 1] = ny; nn[j + 2] = nz; }
      }
      pa.needsUpdate = true;
      if (na) na.needsUpdate = true;
    });
  }

  /* ---- pose table: one entry per state ---- */
  CAT_POSE = {
    idle:    {by:0.2,   pitch:0,     hy:0,     hp:0,     hyaw:0,    ft:0,   rt:0,   tail:0.13, curl:0,    eye:1,    roll:0},
    walk:    {by:0.226, pitch:0.02,  hy:0,     hp:0.03,  hyaw:0,    ft:0,   rt:0,   tail:0.3,  curl:0,    eye:1,    roll:0},
    sit:     {by:0.223, pitch:-0.2,  hy:0.02,  hp:-0.06, hyaw:0,    ft:0,   rt:1,   tail:0.14, curl:0.3,  eye:1,    roll:0},
    sleep:   {by:0.163, pitch:0,     hy:-0.05, hp:0.34,  hyaw:1.05, ft:1,   rt:1,   tail:0.05, curl:1,    eye:0.06, roll:0.22},
    jump:    {by:0.242, pitch:-0.26, hy:0.02,  hp:-0.22, hyaw:0,    ft:0.6, rt:0.6, tail:0.5,  curl:0,    eye:1,    roll:0},
    look:    {by:0.201, pitch:-0.04, hy:0.03,  hp:-0.1,  hyaw:0,    ft:0,   rt:0,   tail:0.17, curl:0,    eye:1,    roll:0},
    interact:{by:0.229, pitch:-0.16, hy:0.02,  hp:-0.16, hyaw:0,    ft:0.3, rt:1,   tail:0.45, curl:0.15, eye:0.34, roll:0}
  };

  catBedSpot() {
    const bed = this.items.find(i => i.userData.type === 'bed');
    if (!bed) return null;
    // from the bed's resting transform, so it is right even while the bed is still popping in
    const T = this.T, a = this.anim.find(x => x.obj === bed), s = a ? a.s : bed.scale.x;
    const v = new T.Vector3(0.2, 0.69, 0.34).multiplyScalar(s).applyAxisAngle(new T.Vector3(0, 1, 0), bed.rotation.y);
    return v.add(new T.Vector3(bed.position.x, bed.userData.y0 || 0, bed.position.z));
  }

  catFree(x, z) {
    const {W, D, th} = this.room;
    if (x < -W/2 + th + 0.3 || x > W/2 - th - 0.3 || z < -D/2 + th + 0.3 || z > D/2 - 0.35) return false;
    const r = {x0:x - 0.2, x1:x + 0.2, z0:z - 0.2, z1:z + 0.2};
    for (const b of this.blockers) if (this.hits(r, b, 0)) return false;
    for (const o of this.items) {
      const d = this.DEFS[o.userData.type];
      if (d.flat || d.wall || o.position.y > 0.5) continue;
      if (this.hits(r, this.rect(o.userData.type, o.position.x, o.position.z, o.rotation.y, o.scale.x), 0)) return false;
    }
    return true;
  }

  catSpots() {
    const T = this.T, out = [];
    const bed = this.catBedSpot();
    if (bed) out.push({p:bed, perch:true, rest:'sleep'});
    const lounge = this.items.find(i => i.userData.type === 'lounge');
    if (lounge) { lounge.updateMatrixWorld(); out.push({p:lounge.localToWorld(new T.Vector3(0, 0.52, 0.04)), perch:true, rest:'sit'}); }
    const rug = this.items.find(i => i.userData.type === 'rug');
    if (rug) out.push({p:new T.Vector3(rug.position.x + 0.4, 0, rug.position.z - 0.2), perch:false, rest:'sit'});
    [[-1.4, -1.5], [0.6, -1.2], [2.2, -0.4], [3.4, 0.9], [-0.2, 2.2], [-3.2, 0.4], [1.6, 1.4]].forEach(p => {
      if (this.catFree(p[0], p[1])) out.push({p:new T.Vector3(p[0], 0, p[1]), perch:false, rest:Math.random() > 0.5 ? 'sit' : 'look'});
    });
    return out;
  }

  /* Walk to a spot by a route around the furniture. A perch (bed, lounge) is reached by walking
     to the clear floor beside it and jumping up; leaving one starts with a jump down. */
  catGo(spot, rest) {
    const c = this.cat;
    if (!c) return false;
    // settle an in-flight hop before planning, so the route starts on solid ground / perch
    if (c.hop && c.route && c.route[0] && c.route[0].from) {
      const seg = c.route[0], from = seg.from, to = seg.p;
      const span = Math.abs(to.y - from.y) || 1;
      c.root.position.copy(Math.abs(c.root.position.y - from.y)/span > 0.5 ? to : from);
    }
    c.hop = false; c.jump = 0;
    const route = this.catRoute(c.root.position, spot);
    if (!route) return false;
    c.route = route;
    c.tgt = spot.clone();
    c.vel = 0; c.hopT = 0;
    c.y0 = c.root.position.y; c.y1 = spot.y;
    c.turn = 0;
    c.state = 'walk';
    c.after = rest || 'sit';
    return true;
  }

  /* nearest clear floor point to p (searching outward in rings), or null */
  catNear(p, minD = 0) {
    if (this.catFree(p.x, p.z) && minD === 0) return new this.T.Vector3(p.x, 0, p.z);
    for (let d = Math.max(0.15, minD); d <= 2.8; d += 0.1) {
      let best = null, bs = 1e9;
      const n = Math.ceil(d*28);
      for (let a = 0; a < n; a++) {
        const ang = a/n*Math.PI*2, x = p.x + Math.sin(ang)*d, z = p.z + Math.cos(ang)*d;
        if (!this.catFree(x, z)) continue;
        // among equally near points, prefer the one closest to the room centre (more open)
        const s = Math.hypot(x, z);
        if (s < bs) { bs = s; best = new this.T.Vector3(x, 0, z); }
      }
      if (best) return best;
    }
    return null;
  }

  /* route from → to as segments {p, hop}: optional jump down, A* across a floor grid, optional jump up */
  catRoute(from, to) {
    const T = this.T, out = [];
    const PERCH = 0.12;
    // a jump covers at most JUMP; the rest is walked on the perch, so the cat never flies through its side
    const JUMP = 0.55;
    const toward = (a, b, d, y) => {
      const L = Math.hypot(b.x - a.x, b.z - a.z), t = L > 0 ? Math.min(1, d/L) : 0;
      return new T.Vector3(a.x + (b.x - a.x)*t, y, a.z + (b.z - a.z)*t);
    };
    let start = new T.Vector3(from.x, 0, from.z);
    if (from.y > PERCH || !this.catFree(from.x, from.z)) {
      const down = this.catNear(from);
      if (!down) return null;
      if (from.y > PERCH) {
        const L = Math.hypot(down.x - from.x, down.z - from.z);
        if (L > JUMP + 0.05) out.push({p:toward(from, down, L - JUMP, from.y), hop:false});
        out.push({p:down, hop:true});
      } else out.push({p:down, hop:false});
      start = down;
    }
    let goal = new T.Vector3(to.x, 0, to.z), up = null;
    if (to.y > PERCH || !this.catFree(to.x, to.z)) {
      goal = this.catNear(to);
      if (!goal) return null;
      if (to.y > PERCH) up = to.clone();
    }

    // A* on a 0.15 m grid over the free floor
    const {W, D, th} = this.room, S = 0.15;
    const gx0 = -W/2 + th + 0.3, gz0 = -D/2 + th + 0.3;
    const nx = Math.floor((W/2 - th - 0.3 - gx0)/S) + 1, nz = Math.floor((D/2 - 0.35 - gz0)/S) + 1;
    const cell = (x, z) => [Math.min(nx - 1, Math.max(0, Math.round((x - gx0)/S))), Math.min(nz - 1, Math.max(0, Math.round((z - gz0)/S)))];
    const [sx, sz] = cell(start.x, start.z), [ex, ez] = cell(goal.x, goal.z);
    const free = new Uint8Array(nx*nz);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) free[i*nz + j] = this.catFree(gx0 + i*S, gz0 + j*S) ? 1 : 0;
    free[sx*nz + sz] = 1; free[ex*nz + ez] = 1;
    const g = new Float32Array(nx*nz).fill(1e9), prev = new Int32Array(nx*nz).fill(-1), done = new Uint8Array(nx*nz);
    const h = k => Math.hypot(Math.floor(k/nz) - ex, k % nz - ez);
    const open = [sx*nz + sz]; g[open[0]] = 0;
    let found = false;
    while (open.length) {
      let bi = 0;
      for (let i = 1; i < open.length; i++) if (g[open[i]] + h(open[i]) < g[open[bi]] + h(open[bi])) bi = i;
      const k = open[bi]; open[bi] = open[open.length - 1]; open.pop();
      if (done[k]) continue;
      done[k] = 1;
      if (k === ex*nz + ez) { found = true; break; }
      const i = Math.floor(k/nz), j = k % nz;
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        if (!di && !dj) continue;
        const a = i + di, b = j + dj;
        if (a < 0 || b < 0 || a >= nx || b >= nz) continue;
        const kk = a*nz + b;
        if (!free[kk] || done[kk]) continue;
        if (di && dj && (!free[a*nz + j] || !free[i*nz + b])) continue;   // no cutting corners
        const ng = g[k] + (di && dj ? 1.414 : 1);
        if (ng < g[kk]) { g[kk] = ng; prev[kk] = k; open.push(kk); }
      }
    }
    if (!found) return null;
    const pts = [];
    for (let k = ex*nz + ez; k !== -1; k = prev[k]) pts.unshift(new T.Vector3(gx0 + Math.floor(k/nz)*S, 0, gz0 + (k % nz)*S));
    pts[0] = start; pts[pts.length - 1] = goal;
    // pull the string: from each corner, skip ahead to the farthest point still in clear sight
    const sight = (a, b) => {
      const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(d/0.07));
      for (let i = 1; i < n; i++) {
        const [ci, cj] = cell(a.x + (b.x - a.x)*i/n, a.z + (b.z - a.z)*i/n);
        if (!free[ci*nz + cj]) return false;
      }
      return true;
    };
    let cur = start;
    for (let i = 1; i < pts.length;) {
      let j = pts.length - 1;
      while (j > i && !sight(cur, pts[j])) j--;
      if (pts[j].distanceTo(cur) > 0.02) out.push({p:pts[j], hop:false});
      cur = pts[j]; i = j + 1;
    }
    if (up) {
      const L = Math.hypot(up.x - goal.x, up.z - goal.z);
      if (L > JUMP + 0.05) { out.push({p:toward(goal, up, JUMP, up.y), hop:true}); out.push({p:up, hop:false}); }
      else out.push({p:up, hop:true});
    }
    if (!out.length) out.push({p:goal, hop:false});
    return out;
  }

  /* walk a clear straight line and stop — CAT panel's WALK TEST */
  /* nearest clear floor point to the cat (used when it starts on a perch) */
  catFloorSpot() {
    const p = this.cat.root.position;
    let best = null, bd = 1e9;
    for (let a = 0; a < 20; a++) {
      const ang = a/20*Math.PI*2;
      for (let d = 0.6; d <= 2.6; d += 0.25) {
        const x = p.x + Math.sin(ang)*d, z = p.z + Math.cos(ang)*d;
        if (this.catFree(x, z) && d < bd) { bd = d; best = new this.T.Vector3(x, 0, z); break; }
      }
    }
    return best;
  }

  catWalkTest() {
    const c = this.cat;
    if (!c) return;
    c.mode = 'manual';
    // on a perch (or blocked): step down to clear floor first, then run the straight walk
    if (c.root.position.y > 0.12 || !this.catFree(c.root.position.x, c.root.position.z)) {
      const down = this.catFloorSpot();
      if (down) { this.catGo(down, 'idle'); c.test = 2; this.setState({catMode:'walk test'}); return; }
    }
    const p = c.root.position;
    let best = null, bl = 0;
    for (let a = 0; a < 16; a++) {
      const ang = a/16*Math.PI*2;
      for (let d = 2.4; d >= 0.8; d -= 0.2) {
        const x = p.x + Math.sin(ang)*d, z = p.z + Math.cos(ang)*d;
        let clear = true;
        for (let s = 0.3; s <= d; s += 0.3) {
          if (!this.catFree(p.x + Math.sin(ang)*s, p.z + Math.cos(ang)*s)) { clear = false; break; }
        }
        if (clear && d > bl) { bl = d; best = new this.T.Vector3(x, 0, z); }
        if (clear) break;
      }
    }
    if (!best) { this.setState({catMode:'walk test'}); return; }
    this.catGo(best, 'idle');
    c.test = 1;
    this.setState({catMode:'walk test'});
  }

  /* stop locomotion; finish a mid-hop so the cat never freezes in the air */
  catHalt(state) {
    const c = this.cat;
    if (!c) return;
    if (c.hop && c.route && c.route[0] && c.route[0].from) {
      const seg = c.route[0], from = seg.from, to = seg.p;
      const span = Math.abs(to.y - from.y) || 1;
      c.root.position.copy(Math.abs(c.root.position.y - from.y)/span > 0.5 ? to : from);
    } else if (c.root.position.y > 0.05 && c.root.position.y < 0.45) {
      const down = this.catNear(c.root.position);
      if (down) c.root.position.copy(down); else c.root.position.y = 0;
    }
    c.tgt = null; c.route = null; c.speed = 0; c.vel = 0;
    c.hop = false; c.turn = 0; c.test = 0; c.jump = 0;
    if (state) c.state = state;
  }

  catCmd(mode) {
    const c = this.cat;
    if (!c) return;
    if (mode === 'auto') { c.mode = 'auto'; c.brain = 0.4; c.test = 0; }
    else if (mode === 'sit') { c.mode = 'manual'; this.catHalt('sit'); }
    else if (mode === 'sleep') {
      c.mode = 'manual';
      const bed = this.catBedSpot();
      if (bed) this.catGo(bed, 'sleep'); else this.catHalt('sleep');
    } else if (mode === 'jump') { c.mode = 'manual'; this.catJump('look'); }
    else if (mode === 'walk test') { this.catWalkTest(); return; }
    else if (mode === 'follow') {
      c.mode = 'manual';
      const t = this.cam.target;
      let best = null, bd = 1e9;
      for (let a = 0; a < 12; a++) {
        const ang = a/12*Math.PI*2;
        const x = t.x + Math.cos(ang)*0.9, z = t.z + Math.sin(ang)*0.9;
        if (this.catFree(x, z)) {
          const d = Math.hypot(x - c.root.position.x, z - c.root.position.z);
          if (d < bd) { bd = d; best = new this.T.Vector3(x, 0, z); }
        }
      }
      if (best) this.catGo(best, 'look');
    } else if (mode === 'reset') {
      c.mode = 'auto';
      this.catHalt('sleep');
      const bed = this.catBedSpot() || new this.T.Vector3(-3.6, 0, -1.2);
      c.root.position.copy(bed); c.brain = 10;
      this.setState({catMode:'auto'});
      return;
    }
    this.setState({catMode:mode});
  }

  pickCat(e) {
    if (!this.cat) return false;
    this.ray.setFromCamera(this.ndc(e), this.camera);
    return this.ray.intersectObject(this.cat.root, true).length > 0;
  }

  catJump(after) {
    const c = this.cat;
    if (!c) return;
    this.catHalt();
    c.y1 = c.root.position.y;
    c.jumpD = 0.95; c.jump = c.jumpD;
    c.after = after || (c.state === 'walk' || c.state === 'sleep' ? 'sit' : c.state);
    c.state = 'jump';
  }

  catPoke() {
    const c = this.cat;
    if (!c) return;
    c.poke = 3.0;
    c.prev = (c.state === 'walk' || c.state === 'jump' || c.hop) ? 'sit' : c.state;
    this.catHalt('interact');
  }

  catTick(t, dt) {
    const c = this.cat;
    if (!c) return;
    c.t += dt;

    /* ---------- 1. locomotion: CatRoot position only ---------- */
    // c.air: q = flight progress 0..1 (-1 on the ground), crouch = 0..1 wind-up / landing squash
    c.air = {q:-1, crouch:0};
    if (c.jump > 0) {
      c.jump = Math.max(0, c.jump - dt);
      const p = 1 - c.jump/c.jumpD, A = 0.24, B = 0.8;      // crouch | flight | land
      if (p < A) c.air.crouch = Math.sin(Math.PI*0.5*p/A);
      else if (p < B) c.air.q = (p - A)/(B - A);
      else c.air.crouch = Math.sin(Math.PI*(p - B)/(1 - B))*0.8;
      c.root.position.y = c.y1 + (c.air.q >= 0 ? 0.36*Math.sin(Math.PI*c.air.q) : 0);
      if (c.jump === 0) { c.state = c.after || 'sit'; c.brain = 2 + Math.random()*3; }
    }

    if (c.tgt && c.route && c.route.length) {
      const pos = c.root.position, seg = c.route[0];
      const dx = seg.p.x - pos.x, dz = seg.p.z - pos.z, dl = Math.hypot(dx, dz);
      let df = 0;
      if (dl > 0.01) {
        df = Math.atan2(dx, dz) - c.facing;
        while (df > Math.PI) df -= Math.PI*2;
        while (df < -Math.PI) df += Math.PI*2;
        c.facing += df*Math.min(1, dt*(c.vel > 0.2 ? 5 : 8));
      }
      let arrived = false;
      if (seg.hop) {
        // jump between floor and perch: face it, crouch, fly, absorb the landing
        const CR = 0.22, FL = 0.5, LA = 0.2;
        c.vel = 0; c.speed = 0;
        if (!seg.from) {
          if (Math.abs(df) > 0.3 && dl > 0.01) c.turn = 1;
          else { c.turn = 0; seg.from = pos.clone(); c.hopT = 0; c.hop = true; c.y0 = pos.y; c.y1 = seg.p.y; }
        }
        if (seg.from) {
          c.hopT += dt;
          const t = c.hopT;
          if (t < CR) c.air.crouch = Math.sin(Math.PI*0.5*t/CR);
          else if (t < CR + FL) {
            // going up the height comes early (clear the edge), going down it drops late
            // and the reach over the edge comes after the rise (up) or before the drop (down)
            const q = (t - CR)/FL, upJ = seg.p.y > seg.from.y;
            const s = upJ ? 1 - (1 - q)*(1 - q) : q*q, f = upJ ? Math.pow(q, 1.6) : 1 - Math.pow(1 - q, 1.6);
            c.air.q = q;
            pos.x = seg.from.x + (seg.p.x - seg.from.x)*f;
            pos.z = seg.from.z + (seg.p.z - seg.from.z)*f;
            pos.y = seg.from.y + (seg.p.y - seg.from.y)*s + (0.16 + Math.max(0, seg.p.y - seg.from.y)*0.25)*Math.sin(Math.PI*q);
          } else if (t < CR + FL + LA) {
            pos.copy(seg.p);
            c.air.crouch = Math.sin(Math.PI*(t - CR - FL)/LA)*0.8;
          } else { pos.copy(seg.p); c.hop = false; arrived = true; }
        }
      } else {
        // walk: cruise, slow for sharp corners, and brake to stop at the end or before a jump
        let rest = dl;
        for (let i = 1; i < c.route.length && !c.route[i].hop; i++) rest += c.route[i].p.distanceTo(c.route[i - 1].p);
        const V = 0.7, ACC = 1.6;
        let want = Math.min(V, Math.sqrt(2*ACC*rest) + 0.06);
        if (Math.abs(df) > 0.7) { want = 0; c.turn = 1; } else c.turn = 0;
        c.vel += Math.max(-ACC*2*dt, Math.min(ACC*dt, want - c.vel));
        c.speed = c.vel;
        const step = c.vel*dt;
        if (step >= dl) { pos.x = seg.p.x; pos.z = seg.p.z; arrived = true; }
        else if (dl > 0) { pos.x += dx/dl*step; pos.z += dz/dl*step; }
        pos.y = seg.p.y;
      }
      if (arrived) {
        c.route.shift();
        if (!c.route.length) {
          c.tgt = null; c.speed = 0; c.vel = 0; c.turn = 0;
          c.state = c.after || 'sit';
          c.brain = 3 + Math.random()*5;
          if (c.test === 2) { c.test = 0; this.catWalkTest(); }
          else if (c.test === 1) { c.test = 0; c.state = 'idle'; this.setState({catMode:'manual'}); }
        }
      }
    } else {
      if (c.tgt) c.tgt = null;
      c.turn = 0;
      if (c.state !== 'walk') c.speed = 0;
    }

    if (c.state === 'interact') {
      c.poke -= dt;
      const cp = this.camera.position;
      const dir = Math.atan2(cp.x - c.root.position.x, cp.z - c.root.position.z);
      let df = dir - c.facing;
      while (df > Math.PI) df -= Math.PI*2;
      while (df < -Math.PI) df += Math.PI*2;
      c.facing += df*Math.min(1, dt*3.2);
      if (c.poke <= 0) { c.state = c.prev || 'sit'; c.brain = 2 + Math.random()*3; }
    }
    // facing is a heading from atan2(dx, dz) (0 = +z); the cat's nose is local +x, hence the quarter turn
    while (c.facing > Math.PI) c.facing -= Math.PI*2;
    while (c.facing < -Math.PI) c.facing += Math.PI*2;
    c.root.rotation.y = c.facing - Math.PI/2;

    /* ---------- 2. brain ---------- */
    if (c.mode === 'auto' && !c.tgt && c.jump === 0 && c.state !== 'interact') {
      c.brain -= dt;
      if (c.brain <= 0) {
        const spots = this.catSpots();
        if (!spots.length) c.brain = 4;
        else if (c.state === 'sleep') {
          const floor = spots.filter(s => !s.perch);
          const pool = floor.length ? floor : spots;
          const s = pool[Math.floor(Math.random()*pool.length)];
          if (this.catGo(s.p, s.rest)) c.hops = 0; else c.brain = 2;
        } else if (c.hops >= 3 && spots.some(s => s.rest === 'sleep')) {
          if (!this.catGo(spots.find(s => s.rest === 'sleep').p, 'sleep')) { c.hops = 0; c.brain = 2; }
        } else {
          const roll = Math.random();
          if (roll < 0.04 && c.root.position.y < 0.3) this.catJump();
          else if (roll < 0.34) { c.state = c.state === 'look' ? 'idle' : 'look'; c.brain = 3 + Math.random()*4; }
          else {
            const s = spots[Math.floor(Math.random()*spots.length)];
            if (this.catGo(s.p, s.rest)) c.hops++; else c.brain = 1.5;
          }
        }
      }
    }

    /* ---------- 3. pose blend ---------- */
    const target = this.CAT_POSE[c.state] || this.CAT_POSE.idle;
    const k = Math.min(1, dt*6);
    Object.keys(target).forEach(key => { c.pose[key] += (target[key] - c.pose[key])*k; });
    const P = c.pose;

    /* ---------- 4. gait: phase advances with distance covered ---------- */
    const moving = (c.state === 'walk' && !c.turn) ? Math.min(1, c.speed/0.3) : 0;
    const turning = c.turn > 0 ? 1 : 0;
    const STRIDE = 0.42;
    c.gait += (c.speed*dt/STRIDE)*Math.PI*2 + turning*dt*4.0;
    if (!moving && !turning) {
      // settle the cycle back to a neutral standing phase when stopped
      const m = c.gait % (Math.PI*2), goal = Math.PI*1.5;
      c.gait += ((goal - m + Math.PI*3) % (Math.PI*2) - Math.PI)*Math.min(1, dt*4);
    }
    const drive = Math.max(moving, turning*0.4);
    const bob = moving*Math.sin(c.gait*2)*0.014;
    const roll = moving*Math.sin(c.gait)*0.075;
    const pitchOsc = moving*Math.sin(c.gait*2 + 0.9)*0.05;

    /* ---------- 5. apply to the rig ---------- */
    const breathe = (c.state === 'sleep' ? 0.05 : 0.022)*Math.sin(c.t*(c.state === 'sleep' ? 1.1 : 2.4));
    c.bodyPivot.position.set(-P.curl*0.05, P.by + bob, 0);
    // nose is local +x: roll about X, pitch (nose up/down) about Z
    c.bodyPivot.rotation.set(roll + (P.roll || 0), 0, P.pitch + pitchOsc);
    c.torso.scale.set(1, 1 + breathe, 1 + breathe*0.6 + P.curl*0.09);

    c.neck.position.set(0.168 - P.curl*0.1, 0.115 + P.hy + bob*0.4, P.curl*0.08);
    c.neck.rotation.set(
      P.hp - pitchOsc*0.8 + moving*Math.sin(c.gait*2 + 1.9)*0.04,
      P.hyaw + (c.state === 'look' ? Math.sin(c.t*0.9)*0.6 : 0) - roll*0.6 + moving*Math.sin(c.gait)*0.07,
      P.curl*0.4 + roll*0.5
    );

    c.blink -= dt;
    let eye = P.eye;
    if (c.blink < 0.12 && c.state !== 'sleep') eye *= 0.1;
    if (c.blink <= 0) c.blink = 2.4 + Math.random()*3.4;
    c.eyeL.scale.set(0.4, 1.15*Math.max(0.05, eye), 0.8);
    c.eyeR.scale.set(0.4, 1.15*Math.max(0.05, eye), 0.8);

    c.ears.forEach((ear, i) => {
      const s = i ? -1 : 1;
      const tw = (c.state === 'sleep' ? 0.07*Math.sin(c.t*1.7 + i) : 0.035*Math.sin(c.t*2.6 + i));
      ear.rotation.x = -0.24*s + tw + P.curl*0.16;
      ear.rotation.z = -0.1 + P.curl*0.2;
    });

    // diagonal pairs: FL+BR share a phase, FR+BL the opposite
    const OFF = [0, Math.PI, Math.PI, 0];
    const airborne = c.jump > 0 || (c.hop && c.tgt && Math.abs(c.root.position.y - c.y1) > 0.05);
    c.legs.forEach((L, i) => {
      const ph = c.gait + OFF[i];
      const sn = Math.sin(ph), cn = Math.cos(ph);
      const swing = Math.max(0, sn);                       // foot in the air
      const reach = -cn*(L.front ? 0.62 : 0.54)*drive;     // fore/aft sweep about the joint
      const tuck = (L.front ? P.ft : P.rt);
      L.pivot.rotation.x = reach - tuck*(L.front ? 0.75 : 1.35) - (airborne ? 0.55 : 0);
      L.pivot.rotation.z = drive*sn*0.05*(i % 2 ? -1 : 1);
      L.pivot.position.y = L.base + swing*drive*0.02 - tuck*0.01;
      // lower leg folds through the swing, extends to plant — keeps the paw off the floor mid-swing
      L.knee.rotation.x = drive*swing*1.0 + tuck*(L.front ? 0.7 : 1.5) + (airborne ? 0.9 : 0);
    });

    c.tail.forEach((seg, i) => {
      const amp = P.tail;
      const sw = moving
        ? Math.sin(c.gait*0.5 - i*0.45)*amp*1.25
        : Math.sin(c.t*(c.state === 'interact' ? 7 : 1.5) - i*0.5)*amp;
      seg.rotation.y = i === 0 ? sw*0.55 : sw;
      seg.rotation.z = i === 0 ? -0.95 + P.curl*0.7 : (i < 3 ? -0.14 : -0.04) + P.curl*0.08;
    });

    const sleeping = c.state === 'sleep' ? 1 : 0;
    c.zzz.forEach((s, i) => {
      const ph = (c.t*0.5 + i*0.33) % 1;
      s.material.opacity = sleeping*Math.sin(Math.PI*ph)*0.85;
      s.position.set(0.24 + ph*0.12, 0.3 + ph*0.26, 0.04 + i*0.01);
      s.scale.setScalar(0.7 + ph*0.6);
      s.quaternion.copy(this.camera.quaternion);
    });
    c.ring.rotation.z = c.t*0.4;

    /* ---------- 6. generated models: pick the one for the state, then bend it ---------- */
    if (c.glb) {
      const g = c.glb, asleep = c.state === 'sleep';
      const crouch = c.air ? c.air.crouch : 0, q = c.air ? c.air.q : -1;
      // walking, turning on the spot and every jump use the standing model; resting uses sitting / curled
      const stand = g.walk && (c.state === 'walk' || c.state === 'jump' || q >= 0);
      // no standing model yet: the jointed procedural cat does the walking instead of a gliding sitter
      const legged = !g.walk && !asleep && (c.state === 'walk' || c.state === 'jump' || q >= 0);
      c.bodyPivot.visible = legged;
      const show = legged ? null : asleep && g.sleep ? g.sleep : stand ? g.walk : g.idle;
      ['idle', 'walk', 'sleep'].forEach(k => { if (g[k]) g[k].visible = g[k] === show; });
      if (!show) return;

      const ps = {leg:[0, 0, 0, 0], lift:[0, 0, 0, 0], yaw:0, pitch:0, sway:0, curl:0};
      let bodyPitch = 0, bodyY = 0, sy = 1, sx = 1;
      if (show === g.walk) {
        if (q >= 0) {
          // flight: take off with forelegs tucked and hind legs pushing back, land reaching forward
          const fl = -0.55 + 1.15*q, hl = -0.8 + 1.25*q;
          ps.leg = [fl, fl*0.9, hl, hl*0.9];
          bodyPitch = (0.5 - q)*0.75;
          ps.pitch = -bodyPitch*0.6;
          ps.curl = 0.25; ps.sway = Math.sin(q*Math.PI)*0.2;
        } else {
          OFF.forEach((o, i) => {
            const ph = c.gait + o, front = i < 2;
            ps.leg[i] = -Math.cos(ph)*(front ? 0.42 : 0.36)*drive;
            ps.lift[i] = Math.max(0, Math.sin(ph))*drive*0.03;
          });
          ps.yaw = moving*Math.sin(c.gait)*0.06;
          ps.pitch = moving*Math.sin(c.gait*2 + 1.9)*0.05;
          ps.sway = Math.sin(c.gait*0.5)*0.35*Math.max(moving, 0.3) + Math.sin(c.t*1.5)*0.1;
          ps.curl = 0.1;
          bodyY = bob;
          bodyPitch = pitchOsc*0.5;
        }
        if (crouch) { sy = 1 - crouch*0.2; sx = 1 + crouch*0.06; bodyPitch -= crouch*0.12; ps.leg = ps.leg.map((v, i) => v + crouch*(i < 2 ? 0.25 : -0.35)); }
      } else if (show === g.idle) {
        // sitting: tail flicks, head looks around; a poke turns into a happy fast tail
        const look = c.state === 'look' ? Math.sin(c.t*0.9)*0.7 : Math.sin(c.t*0.37)*0.12;
        ps.yaw = look;
        ps.pitch = c.state === 'interact' ? 0.12 + Math.sin(c.t*6)*0.05 : Math.sin(c.t*0.6)*0.04;
        ps.sway = Math.sin(c.t*(c.state === 'interact' ? 7 : 1.6))*(c.state === 'interact' ? 0.45 : 0.22);
        ps.curl = Math.sin(c.t*0.8)*0.08;
      }
      if (show.userData.rig) this.catDeform(show, ps);
      g.pivot.position.set(0, bodyY, 0);
      g.pivot.rotation.set(roll*0.3, 0, bodyPitch);
      g.pivot.scale.set(sx, sy*(1 + breathe*0.7), 1 + breathe*0.4);
    }
  }

  /* ============ view model ============ */
  tog(on, pad) {
    return {border:'1px solid #12141a', borderRadius:'6px', padding:pad || '5px 4px', fontSize:'9px', fontWeight:700,
      letterSpacing:'.07em', cursor:'pointer', background:on ? '#12141a' : '#fff', color:on ? '#fff' : '#12141a'};
  }
  sw(bg, on) {
    return {width:'100%', aspectRatio:'1', borderRadius:'5px', cursor:'pointer', background:bg,
      border:on ? '2px solid #12141a' : '1px solid #c3c7cc', boxShadow:on ? '0 0 0 2px #fff inset' : 'none'};
  }

  renderVals() {
    const s = this.state;
    const cat = s.cat;
    const items = Object.keys(this.DEFS).filter(k => this.DEFS[k].cat === cat);
    return {
      canvasRef:this.canvasRef, leftRef:this.leftRef, leftBodyRef:this.leftBodyRef, libRef:this.libRef,
      libBodyRef:this.libBodyRef, barRef:this.barRef, hintRef:this.hintRef, skipRef:this.skipRef, loadRef:this.loadRef,
      leftGlyph:s.leftOpen ? '−' : '+', libGlyph:s.libOpen ? '−' : '+',
      toggleLeft:() => this.setState({leftOpen:!s.leftOpen}),
      toggleLib:() => this.setState({libOpen:!s.libOpen}),
      wallSwatches:this.WALLS.map((w, i) => ({name:w.n, style:this.sw(w.c, s.wall === i), pick:() => this.applyWall(i)})),
      floorSwatches:this.FLOORS.map((f, i) => ({name:f.n, style:this.sw(f.c, s.floor === i), pick:() => this.applyFloor(i)})),
      accentSwatches:this.ACCENTS.map((a, i) => ({name:a.n, style:this.sw('linear-gradient(135deg,' + a.a + ' 0 50%,' + a.b + ' 50% 100%)', s.accent === i), pick:() => this.applyAccent(i)})),
      times:[
        {label:'DAY', style:this.tog(s.time === 'day'), pick:() => this.setTime('day')},
        {label:'NIGHT', style:this.tog(s.time === 'night'), pick:() => this.setTime('night')}
      ],
      views:[
        {label:'ROOM', style:this.tog(s.view === 'room'), pick:() => this.setView('room')},
        {label:'DESK', style:this.tog(s.view === 'desk'), pick:() => this.setView('desk')},
        {label:'BED', style:this.tog(s.view === 'bed'), pick:() => this.setView('bed')},
        {label:'KITCHEN', style:this.tog(s.view === 'kitchen'), pick:() => this.setView('kitchen')},
        {label:'BATHROOM', style:this.tog(s.view === 'bath'), pick:() => this.setView('bath')}
      ],
      resetCam:() => this.setView('room'),
      catRef:this.catRef,
      catOpen:s.catOpen, catGlyph:s.catOpen ? '×' : '',
      toggleCat:() => this.setState({catOpen:!s.catOpen}),
      catCmds:['AUTO', 'SIT', 'SLEEP', 'JUMP', 'FOLLOW', 'WALK TEST', 'RESET'].map(l => ({
        label:l, style:this.tog(s.catMode === l.toLowerCase(), '5px 5px'), pick:() => this.catCmd(l.toLowerCase())
      })),
      neonV:s.neonV, brightV:s.brightV,
      neonLabel:s.neonV + '%', brightLabel:s.brightV + '%',
      onNeon:e => { this.neonK = +e.target.value/100; this.setState({neonV:+e.target.value}); },
      onBright:e => { this.brightK = +e.target.value/100; this.setState({brightV:+e.target.value}); },
      cats:this.CATS.map((c, i) => ({label:c, style:Object.assign(this.tog(cat === i), {padding:'3px 6px', fontSize:'8px'}), pick:() => this.setState({cat:i})})),
      catCount:items.length,
      libItems:items.map(k => ({
        label:this.DEFS[k].label,
        tag:this.DEFS[k].wall ? 'WALL' : 'FLOOR',
        add:() => this.add(k),
        icon:{width:'9px', height:'9px', borderRadius:this.DEFS[k].wall ? '1px' : '50%', border:'1px solid #12141a', background:this.DEFS[k].wall ? '#12141a' : '#fff', flex:'0 0 auto'}
      })),
      hasSel:!!s.selName, selName:s.selName || '', selHint:s.selHint,
      btn:{border:'1px solid #12141a', background:'#fff', borderRadius:'6px', width:'28px', height:'26px', fontSize:'12px', cursor:'pointer', color:'#12141a'},
      rotL:() => this.rot(-1), rotR:() => this.rot(1),
      bigger:() => this.scaleSel(1.08), smaller:() => this.scaleSel(0.93),
      raise:() => this.lift(0.1), lower:() => this.lift(-0.1),
      dup:() => this.dup(), del:() => this.del(),
      introRunning:s.introRunning, skip:() => this.skip(),
      replay:() => this.replay(), resetRoom:() => this.resetRoom(),
      count:s.count
    };
  }
}
