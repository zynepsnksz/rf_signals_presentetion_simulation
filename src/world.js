// 3D sahne: karanlık oda, kapı, akıllı kilit (içi dahil), cihazlar, dalgalar ve kamera yolu.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import * as TX from './textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const D2R = Math.PI / 180;
const AMBER = 0xffb547, CYAN = 0x3fd0e0, MAG = 0xff4f8b;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const tri = (p, i, w = 1) => Math.max(0, 1 - Math.abs(p - i) / w);
const lerp = (a, b, t) => a + (b - a) * t;

// Dünya koordinatları (metre): zemin y=0, duvar z=0, oda +z yönünde.
const LOCKW = V(0.30, 1.02, 0.047);
const ANTW = LOCKW.clone().add(V(0.0, 0.151, 0.016));
const PHONEW = V(-0.70, 0.885, 0.235);
const BUDSW = V(-1.20, 0.81, 0.25);
const WATCHW = V(-0.95, 0.803, 0.27);
const ROUTERW = V(-1.36, 0.814, 0.14);
const WAVE_L = 1.6, WAVE_A = 0.15, WAVE_LAMBDA = 0.4;
const WAVE_C = ANTW.clone().add(V(0, 0, 0.82));

function orbit(center, az, el, dist) {
  const a = az * D2R, e = el * D2R;
  return center.clone().add(V(-Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)).multiplyScalar(dist));
}

export class World {
  constructor(canvas, { reduced = false } = {}) {
    this.reduced = reduced;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }));
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;

    const s = (this.scene = new THREE.Scene());
    s.background = new THREE.Color(0x0e0f11);
    s.fog = new THREE.FogExp2(0x0e0f11, 0.075);
    const pm = new THREE.PMREMGenerator(r);
    s.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    s.environmentIntensity = 0.3;

    this.camera = new THREE.PerspectiveCamera(36, 1, 0.01, 40);
    this.tmp = { pos: V(0, 0, 0), tgt: V(0, 0, 0) };
    this.enter = Array.from({ length: 20 }, () => ({ t0: 0, play: false }));
    this.labelItems = [];
    this.quality = 1;
    this.unlocked = false;
    this.onUnlock = null;
    this.layout = null;

    this.buildLights();
    this.buildRoom();
    this.buildLock();
    this.buildDevices();
    this.buildFx();
    this.buildWave();
    this.buildComposer();
  }

  // ---------------------------------------------------------------- ışıklar
  buildLights() {
    const s = this.scene;
    this.hemi = new THREE.HemisphereLight(0x39404a, 0x0e0f11, 0.25);
    s.add(this.hemi);
    const key = (this.key = new THREE.SpotLight(0xffd2a1, 60, 9, 0.62, 0.85, 2));
    key.position.set(0.95, 2.75, 2.0);
    key.target.position.set(0.05, 1.0, 0.0);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 4;
    key.shadow.camera.near = 0.5; key.shadow.camera.far = 6;
    s.add(key, key.target);
    const fill = (this.fill = new THREE.SpotLight(0xffc690, 18, 6, 0.7, 0.9, 2));
    fill.position.set(-1.3, 2.4, 1.3);
    fill.target.position.set(-1.0, 0.8, 0.2);
    fill.castShadow = true;
    fill.shadow.mapSize.set(1024, 1024); fill.shadow.bias = -0.0004; fill.shadow.normalBias = 0.02; fill.shadow.radius = 3;
    s.add(fill, fill.target);
    this.rim = new THREE.PointLight(0x3fd0e0, 1.5, 4, 2);
    this.rim.position.set(1.6, 0.5, 1.2);
    s.add(this.rim);
    this.moon = new THREE.DirectionalLight(0x6d86b0, 0.2);
    this.moon.position.set(-3, 2, 3);
    s.add(this.moon);
    this.phoneLight = new THREE.PointLight(0xa8d4ff, 0, 1.4, 2);
    this.phoneLight.position.copy(PHONEW).add(V(0, 0.02, 0.08));
    s.add(this.phoneLight);
    this.lockLight = new THREE.PointLight(AMBER, 0.0, 0.6, 2);
    this.lockLight.position.copy(LOCKW).add(V(0, 0.16, 0.06));
    s.add(this.lockLight);
  }

  // ---------------------------------------------------------------- oda
  buildRoom() {
    const s = this.scene;
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x4a443e, map: TX.plasterTexture(), roughness: 0.94 });
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(10, 3.4), wallMat);
    wall.position.set(0, 1.7, 0); wall.receiveShadow = true; s.add(wall);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshStandardMaterial({ color: 0x8a7a6c, map: TX.plankTexture(), roughness: 0.62, metalness: 0 }));
    floor.rotation.x = -Math.PI / 2; floor.position.z = 4.9; floor.receiveShadow = true; s.add(floor);
    // yan duvarlar ve tavan: odanın kenarı kadrajda kesik görünmesin
    for (const [x, ry] of [[2.6, -Math.PI / 2], [-2.9, Math.PI / 2]]) {
      const sw = new THREE.Mesh(new THREE.PlaneGeometry(10, 3.4), wallMat);
      sw.position.set(x, 1.7, 5); sw.rotation.y = ry; sw.receiveShadow = true; s.add(sw);
    }
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshStandardMaterial({ color: 0x1c1b1a, roughness: 1 }));
    ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 3.0, 5); s.add(ceil);
    const skirting = new THREE.Mesh(new THREE.BoxGeometry(10, 0.09, 0.015), new THREE.MeshStandardMaterial({ color: 0x2b2826, roughness: 0.6 }));
    skirting.position.set(0, 0.045, 0.008); skirting.receiveShadow = true; s.add(skirting);

    const wood = TX.woodTexture();
    const doorMat = new THREE.MeshStandardMaterial({ color: 0xb59a86, map: wood, roughness: 0.5, metalness: 0.0 });
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.92, 2.08, 0.045), doorMat);
    door.position.set(0, 1.045, 0.0245); door.castShadow = true; door.receiveShadow = true; s.add(door);
    // kapı panelleri (hafif kabartma)
    const panMat = new THREE.MeshStandardMaterial({ color: 0xa48a77, map: wood, roughness: 0.45 });
    for (const [y, h] of [[1.52, 0.78], [0.55, 0.62]]) {
      const pnl = new THREE.Mesh(new RoundedBoxGeometry(0.62, h, 0.012, 2, 0.004), panMat);
      pnl.position.set(-0.07, y, 0.049); pnl.castShadow = true; pnl.receiveShadow = true; s.add(pnl);
    }
    const casingMat = new THREE.MeshStandardMaterial({ color: 0x3b3733, roughness: 0.55 });
    for (const x of [-0.5, 0.5]) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.16, 0.03), casingMat);
      c.position.set(x, 1.08, 0.015); c.castShadow = true; c.receiveShadow = true; s.add(c);
    }
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.07, 0.07, 0.03), casingMat);
    top.position.set(0, 2.155, 0.015); top.receiveShadow = true; s.add(top);
    const hingeMat = new THREE.MeshStandardMaterial({ color: 0x8c8780, metalness: 1, roughness: 0.35 });
    for (const y of [0.3, 1.8]) {
      const h = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.1, 16), hingeMat);
      h.position.set(-0.458, y, 0.05); s.add(h);
    }
    // konsol masası
    const tMat = new THREE.MeshStandardMaterial({ color: 0x6a5446, map: wood, roughness: 0.42 });
    const tt = new THREE.Mesh(new RoundedBoxGeometry(0.95, 0.032, 0.34, 2, 0.006), tMat);
    tt.position.set(-1.05, 0.78, 0.2); tt.castShadow = true; tt.receiveShadow = true; s.add(tt);
    const legMat = new THREE.MeshStandardMaterial({ color: 0x18191b, metalness: 0.7, roughness: 0.4 });
    for (const x of [-1.48, -0.62]) for (const z of [0.06, 0.34]) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.765, 0.018), legMat);
      l.position.set(x, 0.382, z); l.castShadow = true; s.add(l);
    }
  }

  // ---------------------------------------------------------------- kilit
  buildLock() {
    const g = (this.lock = new THREE.Group());
    g.position.copy(LOCKW);
    this.scene.add(g);
    this.fadeMats = [];

    this.mShell = new THREE.MeshPhysicalMaterial({ color: 0x1e1f22, metalness: 0.8, roughness: 0.36, clearcoat: 0.35, clearcoatRoughness: 0.35, transparent: true });
    const shell = new THREE.Mesh(new RoundedBoxGeometry(0.078, 0.34, 0.03, 5, 0.009), this.mShell);
    shell.position.z = 0.015; shell.castShadow = true; g.add(shell);
    // iç boşluk tabanı (arka plaka)
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.33, 0.002), new THREE.MeshStandardMaterial({ color: 0x0c0d0e, roughness: 0.8 }));
    back.position.z = 0.002; g.add(back);

    this.keypadTex = TX.keypadTexture();
    this.mFace = new THREE.MeshPhysicalMaterial({
      color: 0x040506, roughness: 0.05, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.03,
      emissive: 0xffe2c0, emissiveMap: this.keypadTex, emissiveIntensity: 0.0, transparent: true,
    });
    this.face = new THREE.Mesh(new RoundedBoxGeometry(0.062, 0.15, 0.004, 3, 0.0018), this.mFace);
    this.face.position.set(0, 0.07, 0.0315); g.add(this.face);

    this.mLed = new THREE.MeshStandardMaterial({ color: 0x050505, emissive: AMBER, emissiveIntensity: 0.6, transparent: true });
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.0025, 0.002), this.mLed);
    led.position.set(0, 0.158, 0.0305); g.add(led);

    this.mHandle = new THREE.MeshPhysicalMaterial({ color: 0xc3c5c8, metalness: 1, roughness: 0.26, transparent: true });
    const ros = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.025, 0.01, 48), this.mHandle);
    ros.rotation.x = Math.PI / 2; ros.position.set(0, -0.095, 0.035); ros.castShadow = true; g.add(ros);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.0095, 0.035, 24), this.mHandle);
    neck.rotation.x = Math.PI / 2; neck.position.set(0, -0.095, 0.055); neck.castShadow = true; g.add(neck);
    this.lever = new THREE.Group();
    this.lever.position.set(0, -0.095, 0.07);
    const lev = new THREE.Mesh(new RoundedBoxGeometry(0.135, 0.02, 0.014, 4, 0.006), this.mHandle);
    lev.position.x = -0.058; lev.castShadow = true; this.lever.add(lev);
    g.add(this.lever);
    const kh = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.004, 32), this.mHandle);
    kh.rotation.x = Math.PI / 2; kh.position.set(0, -0.145, 0.031); g.add(kh);
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.0018, 0.008, 0.001), new THREE.MeshBasicMaterial({ color: 0x050505, transparent: true }));
    slot.position.set(0, -0.145, 0.0335); g.add(slot);
    this.fadeMats.push(slot.material);

    // ---- iç: devre kartı, çip, kristal, anten izi, pil
    const pcb = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.16, 0.0016), new THREE.MeshStandardMaterial({ map: TX.pcbTexture(), roughness: 0.48, metalness: 0.1 }));
    pcb.position.set(0, 0.08, 0.012); g.add(pcb);
    const chip = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.011, 0.0011), new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.42, metalness: 0.2 }));
    chip.position.set(0, 0.10, 0.0134); g.add(chip);
    const pin1 = new THREE.Mesh(new THREE.CircleGeometry(0.0006, 12), new THREE.MeshBasicMaterial({ color: 0x555555 }));
    pin1.position.set(-0.0042, 0.1042, 0.01396); g.add(pin1);
    this.mCrystal = new THREE.MeshStandardMaterial({ color: 0xd8d9db, metalness: 1, roughness: 0.2, emissive: AMBER, emissiveIntensity: 0 });
    const xtal = new THREE.Mesh(new RoundedBoxGeometry(0.0115, 0.0045, 0.0036, 3, 0.0016), this.mCrystal);
    xtal.position.set(0.0185, 0.10, 0.0146); g.add(xtal);
    // küçük SMD bileşenler
    const capMat = new THREE.MeshStandardMaterial({ color: 0x9a7a52, roughness: 0.5 });
    const resMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.5 });
    const rr = (() => { let q = 9; return () => ((q = (q * 16807) % 2147483647) / 2147483647); })();
    for (let i = 0; i < 26; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.0016, 0.0008, 0.0008), rr() < 0.5 ? capMat : resMat);
      let x, y;
      do { x = (rr() - 0.5) * 0.054; y = 0.03 + rr() * 0.1; } while (Math.abs(x) < 0.009 && Math.abs(y - 0.10) < 0.009 || (x > 0.01 && Math.abs(y - 0.1) < 0.006));
      m.position.set(x, y, 0.0132); if (rr() < 0.5) m.rotation.z = Math.PI / 2; g.add(m);
    }
    // anten izi: menderes (meander) şeklinde ters-F
    this.mAnt = new THREE.MeshStandardMaterial({ color: 0xc78f3e, metalness: 1, roughness: 0.32, emissive: CYAN, emissiveIntensity: 0 });
    const pts = [[-0.02, 0.128], [-0.02, 0.153]];
    let x = -0.02, up = true;
    while (x < 0.024) { x += 0.0055; pts.push([x, up ? 0.153 : 0.153]); pts.push([x, up ? 0.141 : 0.153]); up = !up; }
    // menderesi düzgün kur
    const mp = [[-0.02, 0.128], [-0.02, 0.154]];
    let xx = -0.02, top = true;
    while (xx < 0.022) {
      xx += 0.006; mp.push([xx, top ? 0.154 : 0.142]);
      mp.push([xx, top ? 0.142 : 0.154]); top = !top;
    }
    for (let i = 0; i < mp.length - 1; i++) {
      const [x1, y1] = mp[i], [x2, y2] = mp[i + 1];
      const len = Math.hypot(x2 - x1, y2 - y1) + 0.0009;
      const seg = new THREE.Mesh(new THREE.BoxGeometry(len, 0.0009, 0.0001), this.mAnt);
      seg.position.set((x1 + x2) / 2, (y1 + y2) / 2, 0.01285);
      seg.rotation.z = Math.atan2(y2 - y1, x2 - x1);
      g.add(seg);
    }
    // pil yuvası + 4 × AA
    const holder = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.072, 0.004), new THREE.MeshStandardMaterial({ color: 0x0f0f10, roughness: 0.7 }));
    holder.position.set(0, -0.036, 0.006); g.add(holder);
    const cellMat = new THREE.MeshStandardMaterial({ color: 0x2c2d31, metalness: 0.4, roughness: 0.38 });
    const bandMat = new THREE.MeshStandardMaterial({ color: 0xb8833a, metalness: 0.6, roughness: 0.35 });
    const capM = new THREE.MeshStandardMaterial({ color: 0xcfd0d2, metalness: 1, roughness: 0.25 });
    for (let k = 0; k < 4; k++) {
      const y = -0.011 - k * 0.0158;
      const cell = new THREE.Mesh(new THREE.CylinderGeometry(0.0072, 0.0072, 0.05, 28), cellMat);
      cell.rotation.z = Math.PI / 2; cell.position.set(0, y, 0.0155); g.add(cell);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.00725, 0.00725, 0.012, 28), bandMat);
      band.rotation.z = Math.PI / 2; band.position.set(k % 2 ? 0.017 : -0.017, y, 0.0155); g.add(band);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0028, 0.0016, 16), capM);
      cap.rotation.z = Math.PI / 2; cap.position.set(k % 2 ? -0.0258 : 0.0258, y, 0.0155); g.add(cap);
    }
    this.fadeMats.push(this.mShell, this.mFace, this.mHandle, this.mLed);
  }

  // ---------------------------------------------------------------- cihazlar
  buildDevices() {
    const s = this.scene;
    // telefon (standda, hafif geriye yaslı)
    const phone = (this.phone = new THREE.Group());
    phone.position.copy(PHONEW); phone.rotation.x = -0.28;
    const body = new THREE.Mesh(new RoundedBoxGeometry(0.074, 0.154, 0.008, 4, 0.0045), new THREE.MeshPhysicalMaterial({ color: 0x1b1c1f, metalness: 0.9, roughness: 0.3, clearcoat: 0.6 }));
    body.castShadow = true; phone.add(body);
    this.screenTex = [TX.phoneScreen(false), TX.phoneScreen(true)];
    this.mScreen = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.08, emissive: 0xffffff, emissiveMap: this.screenTex[0], emissiveIntensity: 0 });
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.068, 0.146), this.mScreen);
    scr.position.z = 0.0042; phone.add(scr);
    s.add(phone);
    const standMat = new THREE.MeshStandardMaterial({ color: 0x232427, metalness: 0.6, roughness: 0.4 });
    const st1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.008, 0.07), standMat);
    st1.position.set(PHONEW.x, 0.8, PHONEW.z - 0.005); st1.castShadow = true; s.add(st1);
    const st2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.006), standMat);
    st2.position.set(PHONEW.x, 0.85, PHONEW.z - 0.035); st2.rotation.x = -0.28; s.add(st2);

    // kulaklık kutusu
    const buds = new THREE.Mesh(new RoundedBoxGeometry(0.06, 0.024, 0.048, 6, 0.011), new THREE.MeshPhysicalMaterial({ color: 0xe9e6e1, roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.2 }));
    buds.position.copy(BUDSW); buds.castShadow = true; s.add(buds);
    this.mBudsLed = new THREE.MeshBasicMaterial({ color: AMBER });
    const bl = new THREE.Mesh(new THREE.CircleGeometry(0.0015, 12), this.mBudsLed);
    bl.position.copy(BUDSW).add(V(0, 0.002, 0.0241)); s.add(bl);
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.0006, 0.0482), new THREE.MeshBasicMaterial({ color: 0x9a968f }));
    seam.position.copy(BUDSW).add(V(0, 0.004, 0)); s.add(seam);

    // akıllı saat (masaya düz)
    const w = new THREE.Group(); w.position.copy(WATCHW);
    const strapMat = new THREE.MeshStandardMaterial({ color: 0x1a1b1d, roughness: 0.75 });
    for (const sz of [-1, 1]) {
      const st = new THREE.Mesh(new RoundedBoxGeometry(0.022, 0.004, 0.07, 2, 0.0015), strapMat);
      st.position.set(0, -0.004, sz * 0.055); st.castShadow = true; w.add(st);
    }
    const wb = new THREE.Mesh(new RoundedBoxGeometry(0.04, 0.011, 0.046, 4, 0.006), new THREE.MeshPhysicalMaterial({ color: 0x2a2b2f, metalness: 0.9, roughness: 0.3 }));
    wb.castShadow = true; w.add(wb);
    this.mWatch = new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffffff, emissiveMap: TX.watchFace(), emissiveIntensity: 0.0, roughness: 0.1 });
    const ws = new THREE.Mesh(new THREE.PlaneGeometry(0.034, 0.039), this.mWatch);
    ws.rotation.x = -Math.PI / 2; ws.position.y = 0.0057; w.add(ws);
    s.add(w);

    // modem
    const rt = new THREE.Group(); rt.position.copy(ROUTERW);
    const rb = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.035, 0.15, 3, 0.008), new THREE.MeshStandardMaterial({ color: 0x141517, roughness: 0.55, metalness: 0.2 }));
    rb.castShadow = true; rt.add(rb);
    this.routerLeds = [];
    for (let i = 0; i < 5; i++) {
      const m = new THREE.MeshBasicMaterial({ color: CYAN });
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.0025, 0.001), m);
      l.position.set(-0.05 + i * 0.025, 0.002, 0.0755); rt.add(l); this.routerLeds.push(m);
    }
    const antMat = new THREE.MeshStandardMaterial({ color: 0x18191b, roughness: 0.5 });
    for (const sx of [-1, 1]) {
      const a = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.007, 0.17, 16), antMat);
      a.position.set(sx * 0.09, 0.1, -0.06); a.rotation.z = sx * -0.12; a.castShadow = true; rt.add(a);
    }
    s.add(rt);
  }

  // ---------------------------------------------------------------- dalga cepheleri ve paketler
  buildFx() {
    const s = this.scene;
    const shellGeo = new THREE.SphereGeometry(1, 64, 40);
    const mkShell = (color) => new THREE.Mesh(shellGeo, new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: 0 } },
      vertexShader: `varying vec3 vN; varying vec3 vV;
        void main(){ vec4 wp = modelMatrix*vec4(position,1.0); vN = normalize(mat3(modelMatrix)*normal);
        vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix*viewMatrix*wp; }`,
      fragmentShader: `uniform vec3 uColor; uniform float uOpacity; varying vec3 vN; varying vec3 vV;
        void main(){ float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
        float a = uOpacity * (0.05 + 0.95*pow(f, 4.0)); gl_FragColor = vec4(uColor * a, a); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    }));
    this.emitters = [];
    const addEm = (pos, color, n, maxR, speed, key) => {
      const em = { pos, n, maxR, speed, key, shells: [], strength: 0 };
      for (let i = 0; i < n; i++) { const m = mkShell(color); m.position.copy(pos); m.visible = false; m.renderOrder = 5; s.add(m); em.shells.push(m); }
      this.emitters.push(em);
      return em;
    };
    this.emPhone = addEm(PHONEW.clone().add(V(0, 0.02, 0.02)), AMBER, 3, 0.55, 0.32, 'phone');
    this.emLock = addEm(ANTW.clone(), AMBER, 3, 0.55, 0.32, 'lock');
    this.emBuds = addEm(BUDSW.clone(), AMBER, 3, 0.4, 0.26, 'buds');
    this.emWatch = addEm(WATCHW.clone(), AMBER, 3, 0.4, 0.24, 'watch');
    this.emRouter = addEm(ROUTERW.clone().add(V(0, 0.08, 0)), CYAN, 4, 0.9, 0.36, 'router');
    this.emWave = addEm(ANTW.clone(), AMBER, 7, 2.6, 0.5, 'wave');
    this.burst = mkShell(CYAN); this.burst.position.copy(ANTW); this.burst.visible = false; s.add(this.burst);

    // paketler: telefon ↔ kilit
    const p0 = PHONEW.clone().add(V(0.0, 0.03, 0.02)), p2 = ANTW.clone().add(V(0, 0, 0.01));
    const p1 = p0.clone().lerp(p2, 0.5).add(V(0, 0.42, 0.35));
    this.link = new THREE.QuadraticBezierCurve3(p0, p1, p2);
    const lg = new THREE.BufferGeometry().setFromPoints(this.link.getPoints(80));
    this.linkLine = new THREE.Line(lg, new THREE.LineDashedMaterial({ color: AMBER, dashSize: 0.02, gapSize: 0.018, transparent: true, opacity: 0, depthWrite: false }));
    this.linkLine.computeLineDistances(); s.add(this.linkLine);
    this.packets = [];
    const pg = new THREE.SphereGeometry(1, 16, 12);
    for (let i = 0; i < 4; i++) {
      const trail = [];
      for (let k = 0; k < 7; k++) {
        const m = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ color: i % 2 ? CYAN : AMBER, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
        m.scale.setScalar(0.009 * (1 - k * 0.11)); s.add(m); trail.push(m);
      }
      this.packets.push(trail);
    }
  }

  // ---------------------------------------------------------------- E ve B alanı
  buildWave() {
    const g = (this.wave = new THREE.Group());
    g.position.copy(ANTW);
    this.scene.add(g);
    this.lineMats = [];
    const mkLine = (color, width) => {
      const geo = new LineGeometry();
      geo.setPositions([0, 0, 0, 0, 0, 0.1]);
      const mat = new LineMaterial({ color, linewidth: width, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
      this.lineMats.push(mat);
      const l = new Line2(geo, mat);
      l.frustumCulled = false; g.add(l);
      return l;
    };
    this.eLine = mkLine(AMBER, 2.6);
    this.bLine = mkLine(CYAN, 2.6);
    this.axisLine = mkLine(0xece9e4, 1.4);
    this.axisLine.geometry.setPositions([0, 0, 0, 0, 0, WAVE_L + 0.06]);
    const NS = 44;
    this.nStems = NS;
    const mkStems = (color) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NS * 6), 3));
      const m = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
      m.frustumCulled = false; g.add(m);
      return m;
    };
    this.eStems = mkStems(AMBER);
    this.bStems = mkStems(CYAN);
    this.arrow = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.06, 20), new THREE.MeshBasicMaterial({ color: 0xece9e4, transparent: true, opacity: 0, toneMapped: false }));
    this.arrow.rotation.x = Math.PI / 2; this.arrow.position.z = WAVE_L + 0.08; g.add(this.arrow);
    this.ePts = new Float32Array(121 * 3);
    this.bPts = new Float32Array(121 * 3);
  }

  buildComposer() {
    const r = this.renderer;
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(r, rt);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bokeh = new BokehPass(this.scene, this.camera, { focus: 1.0, aperture: 0.002, maxblur: 0.006 });
    this.composer.addPass(this.bokeh);
    this.composer.addPass(new OutputPass());
  }

  setQuality(q) {
    this.quality = q;
    if (q === 0) {
      this.renderer.setPixelRatio(1);
      this.key.shadow.mapSize.set(512, 512); this.fill.castShadow = false;
      if (this.key.shadow.map) { this.key.shadow.map.dispose(); this.key.shadow.map = null; }
      this.resize(this.layout);
    }
  }

  resize(layout) {
    this.layout = layout;
    const { W, H } = layout;
    this.renderer.setSize(W, H, false);
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(W, H);
    this.camera.aspect = W / H;
    for (const m of this.lineMats) m.resolution.set(W, H);
  }

  onEnter(i, prev, replay) {
    const e = this.enter[i];
    e.t0 = performance.now() / 1000;
    // Animasyonlu giriş yalnızca ileri gelişte (ya da yeniden oynatmada) çalışsın
    e.play = replay || prev < i || prev === -1;
    if (i === 0 && e.play) { this.unlocked = false; this.unlockFired = false; }
  }
  tl(i) { return performance.now() / 1000 - this.enter[i].t0; }

  // ---------------------------------------------------------------- kamera pozları
  pose(i, active) {
    const P = this.tmp;
    const local = active === i ? this.tl(i) : 0;
    const play = this.enter[i].play && active === i;
    switch (i) {
      case 0: {
        const d = this.reduced ? 0 : smooth(local / 9) * 0.12;
        P.pos.set(-0.22, 1.42, 3.25 - d); P.tgt.set(-0.5, 1.0, 0.1); P.fov = 36; break;
      }
      case 1: P.pos.set(-0.52, 1.6, 2.35); P.tgt.set(-0.48, 0.98, 0.12); P.fov = 40; break;
      case 2: {
        const c = LOCKW.clone().add(V(0, 0.046, 0.015));
        P.pos.copy(orbit(c, -12, 5, 0.47)); P.tgt.copy(c); P.fov = 34; break;
      }
      case 3: {
        const s = this.waveSide;
        const c = ANTW.clone().lerp(WAVE_C, s);
        P.pos.copy(orbit(c, lerp(0, 64, s), lerp(2, 20, s), lerp(1.8, 2.25, s)));
        P.tgt.copy(c); P.fov = 40; break;
      }
      case N_SEC - 1: {
        const c = V(-0.25, 1.02, 0.1);
        P.pos.copy(orbit(c, -8, 6, 2.95)); P.tgt.copy(c); P.fov = 36; break;
      }
      default: {
        const c = LOCKW.clone().add(V(-0.06, 0.0, 0.0));
        P.pos.copy(orbit(c, -34 + (i - 4) * 6.5, 7, 1.45)); P.tgt.copy(c); P.fov = 32; break;
      }
    }
    void play;
    return { pos: P.pos.clone(), tgt: P.tgt.clone(), fov: P.fov };
  }

  // ---------------------------------------------------------------- kare güncellemesi
  update(p, dt, t, active) {
    const tl0 = active === 0 ? this.tl(0) : 99;
    const play0 = active === 0 && this.enter[0].play && !this.reduced;
    // sahne 1 zaman çizelgesi: telefon yanar → kilit açılır → oda aydınlanır
    const phoneOn = play0 ? smooth((tl0 - 0.6) / 0.35) : 1;
    if (play0 && tl0 > 1.7 && !this.unlockFired) { this.unlockFired = true; this.unlocked = true; this.onUnlock && this.onUnlock(); this.burstT = t; }
    if (!play0 && !this.unlocked) { this.unlocked = true; }
    const room = play0 ? smooth((tl0 - 1.9) / 1.6) : 1;

    // dalga sahnesi: önden görünüm → yandan görünüm
    if (active === 3) this.waveSide = this.enter[3].play && !this.reduced ? smooth((this.tl(3) - 3.2) / 2.6) : 1;
    else this.waveSide = active > 3 ? 1 : 0;

    // ---- kamera: komşu pozlar arasında yumuşak geçiş
    const i0 = Math.floor(p), i1 = Math.min(N_SEC - 1, i0 + 1);
    const f = smooth(p - i0);
    const A = this.pose(i0, active), B = this.pose(i1, active);
    const pos = A.pos.lerp(B.pos, f), tgt = A.tgt.lerp(B.tgt, f);
    let fov = lerp(A.fov, B.fov, f);
    if (!this.reduced) {
      pos.x += Math.sin(t * 0.21) * 0.012; pos.y += Math.sin(t * 0.17 + 1) * 0.008; // hafif nefes
    }
    const cam = this.camera;
    cam.position.copy(pos); cam.lookAt(tgt);
    // görsel bölgesine göre: içeriği görsel bölgesinin ortasına yerleştir
    const L = this.layout;
    if (L) {
      const vis = L.visual;
      const visAspect = vis.w / vis.h, design = 1.15;
      let tv = Math.tan((fov * D2R) / 2);
      if (visAspect < design) tv *= design / visAspect;
      const tf = tv * (L.H / vis.h);
      cam.fov = (2 * Math.atan(tf)) / D2R;
      const dx = vis.x + vis.w / 2 - L.W / 2, dy = vis.y + vis.h / 2 - L.H / 2;
      cam.setViewOffset(L.W, L.H, -dx, -dy, L.W, L.H);
    }
    cam.updateProjectionMatrix();

    // ---- ışık ruh hali
    const dark = lerp(room, 1, clamp01(p));
    const labby = clamp01(p - 3.5) * clamp01(N_SEC - 1.5 - p + 1);
    const close = tri(p, N_SEC - 1, 1);
    this.key.intensity = (8 + 62 * dark) * (1 - 0.45 * labby) * (1 + 0.15 * close);
    this.fill.intensity = (2 + 20 * dark) * (1 - 0.5 * labby);
    this.hemi.intensity = 0.05 + 0.25 * dark;
    this.scene.environmentIntensity = 0.06 + 0.28 * dark;
    this.rim.intensity = 0.4 + 1.6 * dark;
    this.renderer.toneMappingExposure = 0.95 + 0.1 * tri(p, 2, 1);

    // ---- cihaz ekranları ve LED'ler
    this.mScreen.emissiveIntensity = 1.25 * phoneOn * (1 - 0.35 * labby);
    this.mScreen.emissiveMap = this.screenTex[this.unlocked ? 1 : 0];
    this.phoneLight.intensity = 0.35 * phoneOn;
    const ledCol = this.unlocked ? CYAN : AMBER;
    this.mLed.emissive.setHex(ledCol);
    this.mLed.emissiveIntensity = this.unlocked ? 3.2 : 0.8 + 0.6 * Math.sin(t * 4) ** 2;
    this.lockLight.color.setHex(ledCol);
    this.lockLight.intensity = this.unlocked ? 0.25 : 0.08;
    const bt = this.burstT ? t - this.burstT : 99;
    this.mFace.emissiveIntensity = (this.unlocked ? 0.5 + 1.4 * Math.exp(-bt * 1.2) : 0.0) * 1.0;
    this.lever.rotation.z = (this.unlocked && bt < 1.4 ? Math.sin(clamp01(bt / 1.4) * Math.PI) * -0.45 : 0);
    this.mWatch.emissiveIntensity = 0.5 * dark;
    this.mBudsLed.color.setHex(Math.sin(t * 2.2) > 0.6 ? AMBER : 0x3a2a12);
    this.routerLeds.forEach((m, k) => m.color.setHex(Math.sin(t * (5 + k * 1.7) + k) > -0.2 ? CYAN : 0x0b2a2e));

    // ---- kasa: şeffaflaşır ve açılır (sahne 3), dalga başlarken yarı saydam
    const open = Math.max(tri(p, 2, 1), tri(p, 3, 1) * 0.65 * (1 - this.waveSide));
    this.mShell.opacity = 1 - 0.9 * open;
    this.mShell.depthWrite = open < 0.05;
    this.mFace.opacity = 1 - 0.95 * open;
    this.mFace.depthWrite = open < 0.05;
    this.face.position.z = 0.0315 + 0.05 * open;
    this.face.position.x = -0.03 * open;
    this.mHandle.opacity = 1 - 0.85 * open;
    this.mHandle.depthWrite = open < 0.05;
    this.mLed.opacity = 1 - 0.9 * open;
    for (const m of this.fadeMats) m.needsUpdate = m.needsUpdate || false;
    const s3 = tri(p, 2, 0.8);
    this.mCrystal.emissiveIntensity = s3 * (0.35 + 0.35 * Math.sin(t * 5.2));
    this.mAnt.emissiveIntensity = Math.max(s3 * 0.6, tri(p, 3, 1) * 1.4);

    // ---- yayın kabukları
    const s2 = tri(p, 1, 0.9);
    const wav = tri(p, 3, 0.9) * (1 - this.waveSide);
    const str = { phone: s2, lock: s2, buds: s2 * 0.55, watch: s2 * 0.55, router: s2 * 0.8, wave: wav * 1.4 };
    const tt = this.reduced ? 0.6 : t;
    for (const em of this.emitters) {
      const k = str[em.key] || 0;
      for (let i = 0; i < em.n; i++) {
        const m = em.shells[i];
        const r = ((tt * em.speed + (i * em.maxR) / em.n) % em.maxR) + 1e-3;
        m.visible = k > 0.01;
        if (!m.visible) continue;
        m.scale.setScalar(r);
        m.material.uniforms.uOpacity.value = k * Math.pow(1 - r / em.maxR, 1.3) * smooth(r / 0.06) * 0.9;
      }
    }
    // kilit açılış darbesi
    if (bt < 1.6 && active === 0) {
      this.burst.visible = true;
      const r = 0.02 + bt * 0.55;
      this.burst.scale.setScalar(r);
      this.burst.material.uniforms.uOpacity.value = 1.2 * (1 - bt / 1.6);
    } else this.burst.visible = false;

    // paketler
    this.linkLine.material.opacity = 0.32 * s2;
    for (let i = 0; i < this.packets.length; i++) {
      const trail = this.packets[i];
      const period = 2.4;
      const ph = ((tt + i * (period / this.packets.length)) % period) / period;
      const forward = i % 2 === 0;
      for (let k = 0; k < trail.length; k++) {
        const m = trail[k];
        const u = clamp01(ph * 1.25 - k * 0.012);
        const uu = forward ? u : 1 - u;
        m.position.copy(this.link.getPoint(uu));
        const vis = ph * 1.25 < 1.0 ? Math.sin(Math.PI * clamp01(ph * 1.25)) : 0;
        m.material.opacity = s2 * vis * (1 - k / trail.length) * 0.95;
        m.visible = s2 > 0.01;
      }
    }

    // ---- E/B dalgası
    const wv = tri(p, 3, 0.75) * smooth((this.waveSide - 0.25) / 0.6);
    this.wave.visible = wv > 0.01;
    if (this.wave.visible) {
      const k = (2 * Math.PI) / WAVE_LAMBDA, w = 2 * Math.PI * 0.45;
      const ph = this.reduced ? 0 : t * w;
      for (let n = 0; n <= 120; n++) {
        const z = (n / 120) * WAVE_L;
        const env = smooth(z / 0.18);
        const E = WAVE_A * env * Math.sin(k * z - ph);
        this.ePts[n * 3] = 0; this.ePts[n * 3 + 1] = E; this.ePts[n * 3 + 2] = z;
        // B = −x̂ yönünde ve E ile aynı fazda → E × B, +z (yayılma) yönünü verir
        this.bPts[n * 3] = -E; this.bPts[n * 3 + 1] = 0; this.bPts[n * 3 + 2] = z;
      }
      this.eLine.geometry.setPositions(this.ePts);
      this.bLine.geometry.setPositions(this.bPts);
      const ea = this.eStems.geometry.attributes.position.array, ba = this.bStems.geometry.attributes.position.array;
      for (let n = 0; n < this.nStems; n++) {
        const z = ((n + 0.5) / this.nStems) * WAVE_L;
        const E = WAVE_A * smooth(z / 0.18) * Math.sin(k * z - ph);
        ea.set([0, 0, z, 0, E, z], n * 6);
        ba.set([0, 0, z, -E, 0, z], n * 6);
      }
      this.eStems.geometry.attributes.position.needsUpdate = true;
      this.bStems.geometry.attributes.position.needsUpdate = true;
      this.lineMats[0].opacity = wv; this.lineMats[1].opacity = wv; this.lineMats[2].opacity = wv * 0.7;
      this.eStems.material.opacity = wv * 0.55; this.bStems.material.opacity = wv * 0.55;
      this.arrow.material.opacity = wv * 0.8;
    }

    // ---- derinlik alanı
    const foc = cam.position.distanceTo(tgt);
    this.bokeh.uniforms.focus.value = foc;
    this.bokeh.uniforms.aperture.value = (0.0016 * (1 - tri(p, 2, 1)) + 0.014 * tri(p, 2, 1)) * (1 - tri(p, 3, 1));
    this.bokeh.uniforms.maxblur.value = 0.006;

    // ---- etiketler
    this.labelItems = this.computeLabels(p);
  }

  project(v) {
    const L = this.layout;
    const q = v.clone().project(this.camera);
    return { x: ((q.x + 1) / 2) * L.W, y: ((1 - q.y) / 2) * L.H, vis: q.z < 1 && q.z > -1 };
  }

  computeLabels(p) {
    const out = [];
    const add = (id, w, a, text, sub, color, prio) => {
      if (a <= 0.01) return;
      const s = this.project(w);
      out.push({ id, x: s.x, y: s.y, vis: s.vis, a, text, sub, color, prio });
    };
    const a1 = smooth((1 - Math.abs(p - 1) * 2.6));
    add('l-phone', PHONEW.clone().add(V(0, 0.02, 0.01)), a1, 'Telefon', 'Bluetooth LE', '#ffb547', 0);
    add('l-lock', LOCKW.clone().add(V(0, 0.09, 0.03)), a1, 'Akıllı kilit', 'BLE · 2,4 GHz', '#ffb547', 1);
    add('l-router', ROUTERW.clone().add(V(0, 0.03, 0.02)), a1, 'Modem', 'Wi-Fi · 2,4 / 5 GHz', '#3fd0e0', 2);
    add('l-buds', BUDSW.clone().add(V(0, 0.012, 0)), a1, 'Kulaklık', 'Bluetooth', '#ece9e4', 3);
    add('l-watch', WATCHW.clone().add(V(0, 0.006, 0)), a1, 'Akıllı saat', 'Bluetooth LE', '#ece9e4', 4);
    const a2 = smooth((1 - Math.abs(p - 2) * 2.6));
    const LW = (x, y, z) => LOCKW.clone().add(V(x, y, z));
    add('l-xtal', LW(0.0185, 0.10, 0.0165), a2, 'Kristal osilatör', '32 MHz · çipin saati', '#ffb547', 0);
    add('l-chip', LW(0, 0.10, 0.014), a2, 'Bluetooth çipi', 'radyo + işlemci (SoC)', '#ece9e4', 1);
    add('l-ant', LW(0.012, 0.148, 0.013), a2, 'Anten izi', 'PCB üzerinde · ≈ λ/4', '#3fd0e0', 2);
    add('l-bat', LW(-0.012, -0.027, 0.023), a2, 'Pil', '4 × AA', '#ece9e4', 3);
    const a3 = tri(p, 3, 0.4) * smooth((this.waveSide - 0.7) / 0.3);
    const z0 = 0.5 * WAVE_L + WAVE_LAMBDA / 4 * 0; // tepe noktası yakınında sabit çapa
    add('l-e', ANTW.clone().add(V(0, WAVE_A, z0 + 0.0)), a3, 'E · elektrik alanı', 'dikey', '#ffb547', 0);
    add('l-b', ANTW.clone().add(V(-WAVE_A, 0, z0 + 0.0)), a3, 'B · manyetik alan', 'yatay · E ile aynı fazda', '#3fd0e0', 1);
    add('l-k', ANTW.clone().add(V(0, 0, WAVE_L + 0.08)), a3, 'Yayılma yönü', 'E ⟂ B ⟂ yayılma', '#ece9e4', 2);
    // dalga izlerinin ekrandaki kapladığı alan → etiket engeli
    this.labelObstacles = [];
    if (a3 > 0.01) {
      for (let n = 0; n <= 20; n++) {
        const z = (n / 20) * (WAVE_L + 0.1);
        const pts = [V(0, WAVE_A, z), V(0, -WAVE_A, z), V(-WAVE_A, 0, z), V(WAVE_A, 0, z)].map((q) => this.project(ANTW.clone().add(q)));
        const xs = pts.map((q) => q.x), ys = pts.map((q) => q.y);
        const x0 = Math.min(...xs), y0 = Math.min(...ys);
        this.labelObstacles.push({ x: x0 - 8, y: y0 - 8, w: Math.max(...xs) - x0 + 16, h: Math.max(...ys) - y0 + 16 });
      }
    }
    return out;
  }

  render() {
    if (this.quality === 0) this.renderer.render(this.scene, this.camera);
    else this.composer.render();
  }
}

export let N_SEC = 15;
export function setSectionCount(n) { N_SEC = n; }
