import * as THREE from 'three';
import { TOPICS, type Question } from './data';

export type RunnerSound = 'pass' | 'bonk' | 'grab' | 'whoosh' | 'slam' | 'choose' | 'drop';

export interface RunnerHooks {
  root: HTMLElement;
  mount: HTMLElement;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  pickQuestion: () => Question | null;
  record: (q: Question, ok: boolean, missedTerm: string) => void;
  sound: (kind: RunnerSound, n?: number) => void;
  random: () => number;
  onRestart: () => void;
  onDead: (score: number) => string;
  hudTag: () => string;
}

interface GateSide {
  x: number;
  leafL: THREE.Group;
  leafR: THREE.Group;
  faces: THREE.MeshBasicMaterial[];
  open: number;
}

interface Gate {
  group: THREE.Group;
  z: number;
  q: Question;
  terms: [string, string];
  correct: 0 | 1;
  sides: [GateSide, GateSide];
  tex: THREE.Texture[];
  locked: boolean;
  choice: -1 | 0 | 1;
  done: boolean;
}

interface Dude {
  root: THREE.Group;
  body: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  tails: THREE.Group;
  stars: THREE.Group;
}

interface Hand {
  root: THREE.Group;
  fingers: { a: THREE.Group; b: THREE.Group }[];
  thumb: { a: THREE.Group; b: THREE.Group };
  shadow: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>;
}

interface Slaughter {
  group: THREE.Group;
  shutter: THREE.Mesh;
  signMat: THREE.MeshBasicMaterial;
  doorLight: THREE.PointLight;
  smoke: THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>[];
}

interface Corridor {
  group: THREE.Group;
  floorTex: THREE.CanvasTexture;
  wallL: THREE.CanvasTexture;
  wallR: THREE.CanvasTexture;
  pillars: THREE.Object3D[];
}

const SAVE_KEY = 'anatomy_itog10_runner_v1';
const LANE_X = 2.65;
const DOOR_W = 4.5;
const DOOR_H = 4.7;
const LOCK_Z = -5.5;
const HIT_Z = -0.95;
const PASS_Z = 0.5;
const CUT = 2.75;
const GRAB = new THREE.Vector3(0, -1.2, -1.1);
const HAND_SCALE = 1.25;
const HAND_PITCH = -1.1;

const CORRIDOR_HAND = new THREE.Euler(HAND_PITCH, 0, 0, 'YXZ');
const CARRY_HAND = new THREE.Euler(-0.6, -Math.PI / 2, 0, 'YXZ');

function grabOffset(rot: THREE.Euler): THREE.Vector3 {
  return GRAB.clone().multiplyScalar(HAND_SCALE).applyEuler(rot);
}

const STYLE = `
.an-ui.running .an-hud,.an-ui.running .an-trail{display:none}
.rn-layer{position:absolute;inset:0;display:none;pointer-events:none}
.rn-layer.show{display:block}
.rn-top{position:absolute;left:0;right:0;top:0;display:flex;gap:12px;align-items:flex-start;padding:calc(10px + env(safe-area-inset-top)) calc(64px + env(safe-area-inset-right)) 10px calc(14px + env(safe-area-inset-left))}
.rn-stat{font-weight:800;font-size:15px;line-height:1.35;min-width:100px;text-shadow:0 2px 6px #000}
.rn-stat.right{text-align:right}
.rn-stat .big{font-size:24px}
.rn-q{flex:1;max-width:700px;margin:0 auto;text-align:center;background:rgba(10,14,30,.8);border:2px solid var(--c,#4bcffa);border-radius:14px;padding:6px 12px;box-shadow:0 0 18px color-mix(in srgb,var(--c,#4bcffa) 40%,transparent)}
.rn-q small{display:block;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--c,#4bcffa);font-weight:800}
.rn-q b{display:block;font-size:clamp(16px,2vw,21px);line-height:1.2}
.rn-q i{display:block;font-style:normal;font-size:12px;color:#b9c4e6;margin-top:2px}
.rn-choices{position:absolute;left:calc(10px + env(safe-area-inset-left));right:calc(10px + env(safe-area-inset-right));bottom:calc(10px + env(safe-area-inset-bottom));display:flex;gap:10px;transition:opacity .3s}
.rn-ch{flex:1;min-width:0;padding:8px 12px 10px;border-radius:14px;background:rgba(12,16,34,.88);border:2.5px solid #ffffff33;text-align:center;transition:transform .12s,opacity .2s,border-color .12s,background .2s}
.rn-ch .k{font-size:12px;font-weight:900;color:#9fb0de;letter-spacing:.08em}
.rn-ch b{display:block;font-size:clamp(14px,1.8vw,19px);line-height:1.2;margin-top:2px}
.rn-ch em{display:block;font-family:Georgia,serif;color:#9fd8ff;font-size:13px;margin-top:2px}
.rn-ch.sel{border-color:#ffd166;box-shadow:0 0 22px #ffd16688;transform:translateY(-5px)}
.rn-ch.ok{border-color:#2ed573;background:rgba(18,64,38,.92);box-shadow:0 0 22px #2ed57388}
.rn-ch.bad{border-color:#ff4757;background:rgba(74,20,34,.92)}
.rn-choices.locked .rn-ch:not(.sel):not(.ok){opacity:.4}
.rn-choices.hide{opacity:0}
.rn-help{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(118px + env(safe-area-inset-bottom));max-width:92%;text-align:center;font-size:13px;color:#cdd6f4;text-shadow:0 2px 6px #000;transition:opacity .4s}
.rn-shout{position:absolute;left:50%;top:40%;transform:translate(-50%,-50%);font:900 clamp(44px,9vw,104px) Impact,"Arial Black",sans-serif;color:#ffd166;-webkit-text-stroke:3px #2b0a0a;text-shadow:0 6px 0 #2b0a0a,0 0 30px #ff4757;opacity:0;white-space:nowrap}
.rn-shout.go{animation:rnshout 1s ease-out forwards}
@keyframes rnshout{0%{opacity:0;transform:translate(-50%,-50%) scale(2.2) rotate(-8deg)}14%{opacity:1;transform:translate(-50%,-50%) scale(1) rotate(-4deg)}72%{opacity:1}100%{opacity:0;transform:translate(-50%,-62%) scale(1.05) rotate(-4deg)}}
.rn-caption{position:absolute;left:50%;top:15%;transform:translateX(-50%);max-width:92%;text-align:center;padding:8px 18px;background:#f3e6c4;color:#3a1010;border:3px solid #3a1010;border-radius:6px;font:900 clamp(16px,2.4vw,24px) Georgia,serif;letter-spacing:.04em;box-shadow:6px 6px 0 #0008;opacity:0;transition:opacity .3s}
.rn-caption.show{opacity:1}
.rn-fade{position:absolute;inset:0;background:#000;opacity:0}
.rn-red{position:absolute;inset:0;background:radial-gradient(ellipse at center,rgba(255,20,40,.15) 30%,rgba(160,0,20,.75));opacity:0}
.rn-panel h1{color:#ff6b81}
@media (max-width:640px){
.rn-top{flex-wrap:wrap;gap:6px 10px;justify-content:space-between}
.rn-q{order:3;flex-basis:100%;max-width:none}
.rn-stat{min-width:0;font-size:14px}
.rn-stat .big{font-size:20px}
.rn-ch{padding:8px 8px 10px}
.rn-ch b{font-size:15px}
.rn-ch em{font-size:12px}
.rn-help{bottom:calc(150px + env(safe-area-inset-bottom))}
.rn-shout{font-size:clamp(40px,13vw,72px)}
}
`;

function std(color: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.05, ...extra });
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function seg(t: number, a: number, b: number): number {
  return clamp01((t - a) / (b - a));
}

function smooth(k: number): number {
  return k * k * (3 - 2 * k);
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch] ?? ch);
}

function splitTerm(term: string): { ru: string; la: string } {
  const [ru, la] = term.split('|');
  return { ru: ru ?? term, la: la ?? '' };
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const probe = line ? `${line} ${word}` : word;
    if (ctx.measureText(probe).width <= maxWidth || !line) line = probe;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function canvasTex(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function doorTexture(term: string, key: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, 1024);
  grad.addColorStop(0, '#3a4675');
  grad.addColorStop(1, '#1a2042');
  g.fillStyle = grad;
  g.fillRect(0, 0, 1024, 1024);
  g.lineWidth = 22;
  g.strokeStyle = accent;
  g.strokeRect(22, 22, 980, 980);
  g.fillStyle = '#00000066';
  g.fillRect(508, 34, 8, 956);
  g.fillStyle = '#c9d2f0';
  for (const [x, y] of [[70, 70], [954, 70], [70, 954], [954, 954], [460, 70], [564, 70], [460, 954], [564, 954]]) {
    g.beginPath();
    g.arc(x, y, 12, 0, Math.PI * 2);
    g.fill();
  }
  const { ru, la } = splitTerm(term);
  let size = 100;
  let lines: string[] = [];
  while (size > 44) {
    g.font = `800 ${size}px "Segoe UI",system-ui,sans-serif`;
    lines = wrap(g, ru, 860);
    if (lines.length <= 4 && lines.length * size * 1.12 <= 470 && lines.every((l) => g.measureText(l).width <= 900)) break;
    size -= 6;
  }
  g.font = `italic 600 52px Georgia,serif`;
  const laLines = la ? wrap(g, la, 860).slice(0, 2) : [];
  const blockH = lines.length * size * 1.12 + laLines.length * 60 + (laLines.length ? 24 : 0);
  const top = 450 - blockH / 2;
  g.fillStyle = 'rgba(6,8,22,.72)';
  g.beginPath();
  g.roundRect(60, top - 40, 904, blockH + 80, 36);
  g.fill();
  g.textAlign = 'center';
  g.textBaseline = 'top';
  g.fillStyle = '#ffffff';
  g.font = `800 ${size}px "Segoe UI",system-ui,sans-serif`;
  lines.forEach((l, i) => g.fillText(l, 512, top + i * size * 1.12));
  g.fillStyle = '#9fd8ff';
  g.font = `italic 600 52px Georgia,serif`;
  laLines.forEach((l, i) => g.fillText(l, 512, top + lines.length * size * 1.12 + 24 + i * 60));
  g.fillStyle = accent;
  g.beginPath();
  g.arc(512, 860, 70, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#0b1020';
  g.font = '900 84px "Segoe UI",system-ui,sans-serif';
  g.textBaseline = 'middle';
  g.fillText(key, 512, 864);
  return canvasTex(c);
}

function stripeTexture(draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, w: number, h: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!, w, h);
  const tex = canvasTex(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function buildDude(): Dude {
  const root = new THREE.Group();
  root.name = 'Dude';
  const body = new THREE.Group();
  root.add(body);
  const coat = std('#f4f6fb');
  const coatIn = std('#e6e9f2', { side: THREE.DoubleSide });
  const pants = std('#27325e');
  const skin = std('#f2c49b');
  const band = std('#ff3b4f', { emissive: '#5a0010' });
  const shoe = std('#17171f');
  const hair = std('#2a1a12');
  const dark = new THREE.MeshBasicMaterial({ color: '#111' });

  const mkLeg = (x: number): THREE.Group => {
    const p = new THREE.Group();
    p.position.set(x, 1.0, 0);
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.6, 4, 10), pants);
    m.position.y = -0.45;
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.44), shoe);
    s.position.set(0, -0.9, -0.08);
    p.add(m, s);
    body.add(p);
    return p;
  };
  const legL = mkLeg(-0.18);
  const legR = mkLeg(0.18);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.5, 4, 12), coat);
  torso.position.y = 1.52;
  torso.scale.set(1, 1, 0.72);
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.47, 0.55, 14, 1, true), coatIn);
  skirt.position.y = 1.02;
  skirt.scale.z = 0.8;
  body.add(torso, skirt);

  const head = new THREE.Group();
  head.position.y = 2.2;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 14), skin);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.315, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.45), hair);
  cap.position.y = 0.02;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.305, 0.055, 8, 28), band);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.08;
  for (const x of [-0.1, 0.1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), dark);
    eye.position.set(x, 0.0, -0.27);
    head.add(eye);
  }
  const tails = new THREE.Group();
  tails.position.set(0, 0.08, 0.3);
  for (const x of [-0.06, 0.07]) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.03, 0.5), band);
    t.position.set(x, 0, 0.25);
    t.rotation.y = x * 2;
    tails.add(t);
  }
  head.add(skull, cap, ring, tails);
  body.add(head);

  const mkArm = (x: number): THREE.Group => {
    const p = new THREE.Group();
    p.position.set(x, 1.88, 0);
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.5, 4, 8), coat);
    m.position.y = -0.36;
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), skin);
    h.position.y = -0.76;
    p.add(m, h);
    body.add(p);
    return p;
  };
  const armL = mkArm(-0.47);
  const armR = mkArm(0.47);

  const stars = new THREE.Group();
  stars.position.y = 2.75;
  const starMat = new THREE.MeshBasicMaterial({ color: '#ffe066' });
  for (let i = 0; i < 4; i += 1) {
    const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.11), starMat);
    s.position.set(Math.cos((i / 4) * Math.PI * 2) * 0.5, 0, Math.sin((i / 4) * Math.PI * 2) * 0.5);
    stars.add(s);
  }
  stars.visible = false;
  body.add(stars);

  const blob = new THREE.Mesh(
    new THREE.CircleGeometry(0.55, 24),
    new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.35, depthWrite: false }),
  );
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.02;
  blob.name = 'DudeShadow';
  root.add(blob);
  return { root, body, legL, legR, armL, armR, tails, stars };
}

function buildHand(): Hand {
  const root = new THREE.Group();
  root.name = 'GiantHand';
  const skin = std('#f0bf98', { roughness: 0.6 });
  const nail = std('#f7dccb', { roughness: 0.3 });
  const cuffMat = std('#eae6dc');
  const blood = std('#8a0f1c', { roughness: 0.4 });
  const palm = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.9, 2.9), skin);
  palm.geometry.translate(0, 0, 0.05);
  const back = new THREE.Mesh(new THREE.SphereGeometry(1.5, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), skin);
  back.scale.set(0.95, 0.35, 1.05);
  back.position.y = 0.4;
  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.15, 1.6, 20), skin);
  wrist.rotation.x = Math.PI / 2;
  wrist.position.z = 2.0;
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.45, 3.2, 22), cuffMat);
  cuff.rotation.x = Math.PI / 2;
  cuff.position.z = 4.2;
  const stain = new THREE.Mesh(new THREE.CylinderGeometry(1.37, 1.37, 0.35, 22), blood);
  stain.rotation.x = Math.PI / 2;
  stain.position.z = 3.1;
  root.add(palm, back, wrist, cuff, stain);
  const fingers: { a: THREE.Group; b: THREE.Group }[] = [];
  const mkFinger = (len: number): { a: THREE.Group; b: THREE.Group } => {
    const a = new THREE.Group();
    const s1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.29, len, 4, 10), skin);
    s1.rotation.x = Math.PI / 2;
    s1.position.z = -len / 2 - 0.1;
    const b = new THREE.Group();
    b.position.z = -len - 0.2;
    const s2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.27, len * 0.8, 4, 10), skin);
    s2.rotation.x = Math.PI / 2;
    s2.position.z = -len * 0.4 - 0.1;
    const n = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.36), nail);
    n.position.set(0, 0.24, -len * 0.8 - 0.05);
    b.add(s2, n);
    a.add(s1, b);
    return { a, b };
  };
  [-0.98, -0.33, 0.33, 0.98].forEach((x, i) => {
    const f = mkFinger([0.9, 1.05, 1.0, 0.8][i]);
    f.a.position.set(x, 0, -1.35);
    root.add(f.a);
    fingers.push(f);
  });
  const thumb = mkFinger(0.85);
  thumb.a.position.set(1.4, -0.1, 0.4);
  thumb.a.rotation.y = -1.25;
  root.add(thumb.a);
  root.scale.setScalar(HAND_SCALE);
  root.visible = false;
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(2.2, 32),
    new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  shadow.name = 'HandShadow';
  return { root, fingers, thumb, shadow };
}

function buildCorridor(): Corridor {
  const group = new THREE.Group();
  group.name = 'Corridor';
  const floorTex = stripeTexture((g, w, h) => {
    g.fillStyle = '#161c3a';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#1c2448';
    g.fillRect(8, 8, w - 16, h - 16);
    g.strokeStyle = '#4bcffa55';
    g.lineWidth = 4;
    g.strokeRect(2, 2, w - 4, h - 4);
  }, 128, 128);
  floorTex.repeat.set(3, 30);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12.4, 140), std('#ffffff', { map: floorTex, roughness: 0.55 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = -55;
  group.add(floor);
  const lane = new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0.25 });
  for (const x of [-LANE_X, LANE_X]) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 140), lane);
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(x, 0.01, -55);
    group.add(strip);
  }
  const wallDraw = (g: CanvasRenderingContext2D, w: number, h: number): void => {
    g.fillStyle = '#0e1430';
    g.fillRect(0, 0, w, h);
    const vessels: [string, number, number, number][] = [
      ['#ff4d6d', 0.22, 2, 7],
      ['#4d7cff', 0.42, 3, 6],
      ['#ffd23f', 0.6, 1, 3],
      ['#4ef08a', 0.78, 4, 3],
    ];
    for (const [color, yy, periods, width] of vessels) {
      g.strokeStyle = color;
      g.globalAlpha = 0.7;
      g.lineWidth = width;
      g.beginPath();
      for (let x = 0; x <= w; x += 4) {
        const y = yy * h + Math.sin((x / w) * Math.PI * 2 * periods) * h * 0.05;
        if (x === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
    }
    g.globalAlpha = 1;
  };
  const wallL = stripeTexture(wallDraw, 512, 256);
  const wallR = stripeTexture(wallDraw, 512, 256);
  for (const [tex, side] of [[wallL, -1], [wallR, 1]] as const) {
    tex.repeat.set(14, 1);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(140, 9), std('#ffffff', { map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.35 }));
    wall.rotation.y = -side * Math.PI / 2;
    wall.position.set(side * 6.2, 4.5, -55);
    group.add(wall);
  }
  const pillarMat = std('#2c3566');
  const capMat = new THREE.MeshBasicMaterial({ color: '#4bcffa' });
  const pillars: THREE.Object3D[] = [];
  for (let i = 0; i < 9; i += 1) {
    for (const side of [-1, 1]) {
      const p = new THREE.Group();
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.7, 8, 0.7), pillarMat);
      col.position.y = 4;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.2, 0.76), capMat);
      cap.position.y = 2.6;
      p.add(col, cap);
      p.position.set(side * 5.85, 0, -i * 10);
      group.add(p);
      pillars.push(p);
    }
  }
  return { group, floorTex, wallL, wallR, pillars };
}

function buildSlaughter(): Slaughter {
  const group = new THREE.Group();
  group.name = 'Slaughterhouse';
  group.visible = false;
  const skyMat = new THREE.ShaderMaterial({
    depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec2 vUv; void main(){
      vec3 top = vec3(0.12,0.04,0.12); vec3 mid = vec3(0.55,0.12,0.12); vec3 hor = vec3(1.0,0.55,0.25);
      float y = vUv.y;
      vec3 c = mix(hor, mid, smoothstep(0.0,0.35,y)); c = mix(c, top, smoothstep(0.35,1.0,y));
      float sun = smoothstep(0.09,0.085,length((vUv-vec2(0.72,0.2))*vec2(2.2,1.0)));
      c = mix(c, vec3(1.0,0.85,0.6), sun);
      gl_FragColor = vec4(c,1.0); }`,
  });
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(260, 110), skyMat);
  sky.position.set(0, 38, -80);
  group.add(sky);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(300, 200), std('#3b2a22', { roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.z = -40;
  group.add(ground);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(6, 60), std('#2a1d18', { roughness: 1 }));
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.01, 30);
  group.add(road);

  const wallTex = stripeTexture((g, w, h) => {
    g.fillStyle = '#7d6f62';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) {
      for (let x = (y / 32) % 2 ? -32 : 0; x < w; x += 64) {
        g.fillStyle = `hsl(20,${10 + Math.random() * 12}%,${34 + Math.random() * 10}%)`;
        g.fillRect(x + 2, y + 2, 60, 28);
      }
    }
    g.fillStyle = '#4a1010';
    for (let i = 0; i < 14; i += 1) {
      const x = Math.random() * w;
      g.globalAlpha = 0.25 + Math.random() * 0.3;
      g.fillRect(x, h * 0.55 + Math.random() * 40, 4 + Math.random() * 6, 40 + Math.random() * 120);
    }
    g.globalAlpha = 1;
  }, 512, 512);
  wallTex.repeat.set(3, 1.4);
  const wallMat = std('#ffffff', { map: wallTex, roughness: 0.95 });
  const house = new THREE.Mesh(new THREE.BoxGeometry(18, 8, 10), wallMat);
  house.position.set(0, 4, -5);
  group.add(house);
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-9.8, 0);
  roofShape.lineTo(9.8, 0);
  roofShape.lineTo(0, 3.6);
  roofShape.closePath();
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(roofShape, { depth: 11, bevelEnabled: false }), std('#5a1e18', { roughness: 0.8 }));
  roof.position.set(0, 8, -10.5);
  group.add(roof);
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.4, 5, 1.4), std('#4a3a33'));
  chimney.position.set(5.5, 11, -7);
  group.add(chimney);

  const hole = new THREE.Mesh(new THREE.PlaneGeometry(5, 5.2), new THREE.MeshBasicMaterial({ color: '#120203' }));
  hole.position.set(0, 2.6, 0.02);
  group.add(hole);
  const frame = std('#2a2523', { metalness: 0.5, roughness: 0.5 });
  for (const x of [-2.75, 2.75]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.5, 5.6, 0.5), frame);
    post.position.set(x, 2.8, 0.2);
    group.add(post);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(6, 0.6, 0.6), frame);
  lintel.position.set(0, 5.6, 0.2);
  group.add(lintel);
  const shutterTex = stripeTexture((g, w, h) => {
    for (let y = 0; y < h; y += 16) {
      const grad = g.createLinearGradient(0, y, 0, y + 16);
      grad.addColorStop(0, '#9aa0a6');
      grad.addColorStop(0.5, '#6b7177');
      grad.addColorStop(1, '#3c4146');
      g.fillStyle = grad;
      g.fillRect(0, y, w, 16);
    }
    g.fillStyle = '#7a0d14';
    g.globalAlpha = 0.55;
    g.beginPath();
    g.ellipse(w * 0.4, h * 0.75, 50, 26, 0.3, 0, Math.PI * 2);
    g.fill();
    g.fillRect(w * 0.38, h * 0.75, 6, 50);
    g.globalAlpha = 1;
  }, 256, 256);
  const shutter = new THREE.Mesh(new THREE.BoxGeometry(5, 5.2, 0.18), std('#ffffff', { map: shutterTex, metalness: 0.6, roughness: 0.45 }));
  shutter.position.set(0, 2.6, 0.12);
  shutter.name = 'Shutter';
  group.add(shutter);

  const sign = document.createElement('canvas');
  sign.width = 1536;
  sign.height = 256;
  const g = sign.getContext('2d')!;
  g.fillStyle = '#f1e3bf';
  g.fillRect(0, 0, 1536, 256);
  g.strokeStyle = '#3a1010';
  g.lineWidth = 16;
  g.strokeRect(8, 8, 1520, 240);
  g.fillStyle = '#a3101e';
  g.font = '900 150px Impact,"Arial Black",sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('СКОТОБОЙНИЩЕ', 768, 136, 1400);
  g.fillStyle = '#ffd66b';
  for (let x = 40; x < 1536; x += 72) {
    for (const y of [26, 230]) {
      g.beginPath();
      g.arc(x, y, 11, 0, Math.PI * 2);
      g.fill();
    }
  }
  const signMat = new THREE.MeshBasicMaterial({ map: canvasTex(sign) });
  const board = new THREE.Mesh(new THREE.PlaneGeometry(14, 2.35), signMat);
  board.position.set(0, 9.5, 0.55);
  group.add(board);
  for (const x of [-5.5, 5.5]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.8, 0.25), frame);
    leg.position.set(x, 8.2, 0.4);
    group.add(leg);
  }

  const glow = new THREE.MeshBasicMaterial({ color: '#ff4422' });
  for (const x of [-6.5, -3.9, 3.9, 6.5]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.2), glow);
    win.position.set(x, 5.3, 0.02);
    group.add(win);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.2, 0.05), frame);
    bar.position.set(x, 5.3, 0.06);
    group.add(bar);
  }
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 6, 8), frame);
  rail.rotation.z = Math.PI / 2;
  rail.position.set(-6, 4.2, 1.4);
  group.add(rail);
  const hookMat = std('#9aa3ad', { metalness: 0.9, roughness: 0.3 });
  for (const x of [-8, -6.5, -5, -3.6]) {
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6), hookMat);
    chain.position.set(x, 3.75, 1.4);
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.05, 6, 14, Math.PI * 1.4), hookMat);
    hook.position.set(x, 3.1, 1.4);
    hook.rotation.z = Math.PI * 0.9;
    group.add(chain, hook);
  }
  const fenceMat = std('#3a2a20');
  for (let i = 0; i < 9; i += 1) {
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.6, 0.22), fenceMat);
      post.position.set(side * (10.5 + i * 1.6), 0.8, 2 + i * 0.4);
      group.add(post);
    }
  }
  for (const side of [-1, 1]) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(14, 0.18, 0.12), fenceMat);
    plank.position.set(side * 17, 1.1, 3.6);
    plank.rotation.y = -side * 0.25;
    group.add(plank);
  }
  const smokeMat = std('#3d3636', { transparent: true, opacity: 0.6, roughness: 1 });
  const smoke: THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>[] = [];
  for (let i = 0; i < 9; i += 1) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.8, 10, 8), smokeMat.clone());
    puff.userData.t = i / 9;
    group.add(puff);
    smoke.push(puff);
  }
  const doorLight = new THREE.PointLight('#ff3020', 0, 14, 1.5);
  doorLight.position.set(0, 2.5, -1.5);
  group.add(doorLight);
  group.add(new THREE.HemisphereLight('#ff9a7a', '#2a1010', 0.9));
  const sun = new THREE.DirectionalLight('#ffb07a', 1.6);
  sun.position.set(14, 12, 18);
  group.add(sun);
  return { group, shutter, signMat, doorLight, smoke };
}

export class RunnerMode {
  private hooks: RunnerHooks;
  private root = new THREE.Group();
  private corridor: Corridor;
  private slaughter: Slaughter;
  private dude: Dude;
  private hand: Hand;
  private lights: THREE.Group;
  private gates: Gate[] = [];
  private gate: Gate | null = null;
  private active = false;
  private phase: 'run' | 'fail' | 'dead' = 'run';
  private lane: -1 | 0 | 1 = 0;
  private recenter = 0;
  private speed = 12;
  private score = 0;
  private best = 0;
  private time = 0;
  private stride = 0;
  private failT = 0;
  private failReason: 'wrong' | 'pillar' = 'wrong';
  private fired = new Set<string>();
  private inSlaughter = false;
  private shake = 0;
  private handFrom = new THREE.Vector3();
  private grabbed = false;
  private camPos = new THREE.Vector3(0, 3.6, 7.5);
  private camLook = new THREE.Vector3(0, 1.9, -8);
  private prevBg: THREE.Color | THREE.Texture | null = null;
  private prevFog: THREE.Fog | THREE.FogExp2 | null = null;
  private confetti: THREE.Points;
  private cPos: Float32Array;
  private cVel: Float32Array;
  private cLife: Float32Array;
  private cNext = 0;
  private layer: HTMLDivElement;
  private qEl: HTMLDivElement;
  private leftStat: HTMLDivElement;
  private rightStat: HTMLDivElement;
  private choicesEl: HTMLDivElement;
  private chEls: HTMLDivElement[];
  private helpEl: HTMLDivElement;
  private shoutEl: HTMLDivElement;
  private captionEl: HTMLDivElement;
  private fadeEl: HTMLDivElement;
  private redEl: HTMLDivElement;
  private panelEl: HTMLDivElement;

  constructor(hooks: RunnerHooks) {
    this.hooks = hooks;
    try {
      this.best = Number(JSON.parse(localStorage.getItem(SAVE_KEY) ?? '{}').best) || 0;
    } catch {
      this.best = 0;
    }
    this.root.name = 'GateRunner';
    this.root.visible = false;
    this.corridor = buildCorridor();
    this.slaughter = buildSlaughter();
    this.dude = buildDude();
    this.hand = buildHand();
    this.lights = new THREE.Group();
    this.lights.add(new THREE.HemisphereLight('#b8ccff', '#2a1830', 1.3));
    const key = new THREE.DirectionalLight('#ffffff', 1.7);
    key.position.set(4, 10, 8);
    this.lights.add(key);
    this.corridor.group.add(this.lights);
    this.root.add(this.corridor.group, this.slaughter.group, this.dude.root, this.hand.root, this.hand.shadow);

    const n = 260;
    this.cPos = new Float32Array(n * 3).fill(-999);
    this.cVel = new Float32Array(n * 3);
    this.cLife = new Float32Array(n);
    const col = new Float32Array(n * 3);
    const palette = ['#ffd166', '#2ed573', '#4bcffa', '#ff6b81', '#c56cf0'].map((c) => new THREE.Color(c));
    for (let i = 0; i < n; i += 1) palette[i % palette.length].toArray(col, i * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.cPos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.confetti = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.16, vertexColors: true }));
    this.confetti.frustumCulled = false;
    this.root.add(this.confetti);
    hooks.scene.add(this.root);

    if (!document.getElementById('rn-style')) {
      const style = document.createElement('style');
      style.id = 'rn-style';
      style.textContent = STYLE;
      document.head.appendChild(style);
    }
    const layer = document.createElement('div');
    layer.className = 'rn-layer';
    layer.innerHTML = `
      <div class="rn-top"><div class="rn-stat"></div><div class="rn-q"></div><div class="rn-stat right"></div></div>
      <div class="rn-help"><span class="kb">A / ← или клик слева · D / → или клик справа</span><span class="tch">Тапни по левой или правой половине экрана</span></div>
      <div class="rn-choices"><div class="rn-ch"></div><div class="rn-ch"></div></div>
      <div class="rn-shout"></div>
      <div class="rn-caption">Тем временем, на СКОТОБОЙНИЩЕ…</div>
      <div class="rn-red"></div>
      <div class="rn-fade"></div>
      <div class="an-panel rn-panel"></div>`;
    hooks.root.appendChild(layer);
    this.layer = layer;
    const stats = layer.querySelectorAll<HTMLDivElement>('.rn-stat');
    this.leftStat = stats[0];
    this.rightStat = stats[1];
    this.qEl = layer.querySelector('.rn-q')!;
    this.choicesEl = layer.querySelector('.rn-choices')!;
    this.chEls = Array.from(layer.querySelectorAll<HTMLDivElement>('.rn-ch'));
    this.helpEl = layer.querySelector('.rn-help')!;
    this.shoutEl = layer.querySelector('.rn-shout')!;
    this.captionEl = layer.querySelector('.rn-caption')!;
    this.fadeEl = layer.querySelector('.rn-fade')!;
    this.redEl = layer.querySelector('.rn-red')!;
    this.panelEl = layer.querySelector('.rn-panel')!;
  }

  get isDead(): boolean {
    return this.phase === 'dead';
  }

  start(): void {
    if (!this.active) {
      const scene = this.hooks.scene;
      this.prevBg = scene.background as THREE.Color | THREE.Texture | null;
      this.prevFog = scene.fog;
    }
    this.active = true;
    this.root.visible = true;
    this.layer.classList.add('show');
    this.restart();
  }

  stop(): void {
    if (!this.active) return;
    this.active = false;
    this.root.visible = false;
    this.layer.classList.remove('show');
    this.clearGates();
    this.hooks.scene.background = this.prevBg;
    this.hooks.scene.fog = this.prevFog;
  }

  restart(): void {
    this.hooks.onRestart();
    this.clearGates();
    this.phase = 'run';
    this.score = 0;
    this.speed = 12;
    this.lane = 0;
    this.recenter = 0;
    this.failT = 0;
    this.fired.clear();
    this.grabbed = false;
    this.setSlaughter(false);
    this.resetDude();
    this.hand.root.visible = false;
    this.hand.shadow.material.opacity = 0;
    this.slaughter.shutter.position.y = 2.6;
    this.slaughter.doorLight.intensity = 0;
    this.panelEl.classList.remove('show');
    this.captionEl.classList.remove('show');
    this.choicesEl.classList.remove('hide', 'locked');
    this.helpEl.style.opacity = '1';
    this.fadeEl.style.opacity = '0';
    this.redEl.style.opacity = '0';
    this.camPos.set(0, 3.6, 7.5);
    this.camLook.set(0, 1.9, -8);
    this.spawnGate(-70);
    this.updateHud();
  }

  private setSlaughter(on: boolean): void {
    this.inSlaughter = on;
    this.corridor.group.visible = !on;
    for (const g of this.gates) g.group.visible = !on;
    this.slaughter.group.visible = on;
    const scene = this.hooks.scene;
    if (on) {
      scene.background = new THREE.Color('#3a1016');
      scene.fog = new THREE.Fog('#3a1016', 40, 140);
    } else {
      scene.background = new THREE.Color('#0a0e22');
      scene.fog = new THREE.Fog('#0a0e22', 32, 92);
    }
  }

  private resetDude(): void {
    const d = this.dude;
    d.root.visible = true;
    d.root.position.set(0, 0, 0);
    d.root.rotation.set(0, 0, 0);
    d.body.position.set(0, 0, 0);
    d.body.rotation.set(0, 0, 0);
    for (const limb of [d.legL, d.legR, d.armL, d.armR]) limb.rotation.set(0, 0, 0);
    d.stars.visible = false;
    (d.root.getObjectByName('DudeShadow') as THREE.Mesh).visible = true;
  }

  private gateTime(): number {
    return Math.max(3.4, 6.2 - this.score * 0.14);
  }

  private spawnGate(z?: number): void {
    const q = this.hooks.pickQuestion();
    if (!q) return;
    const rnd = this.hooks.random;
    const right = q.correct[Math.floor(rnd() * q.correct.length)];
    const wrong = q.distractors[Math.floor(rnd() * q.distractors.length)];
    const correct: 0 | 1 = rnd() < 0.5 ? 0 : 1;
    const terms: [string, string] = correct === 0 ? [right, wrong] : [wrong, right];
    const accent = TOPICS.find((t) => t.id === q.topic)?.color ?? '#4bcffa';
    const group = new THREE.Group();
    group.name = 'Gate';
    const frameMat = std('#323d72', { metalness: 0.3, roughness: 0.5 });
    const stripe = new THREE.MeshBasicMaterial({ color: accent });
    for (const x of [-5.25, 0, 5.25]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(x === 0 ? 0.8 : 0.9, DOOR_H + 0.9, 0.9), frameMat);
      post.position.set(x, (DOOR_H + 0.9) / 2, 0);
      group.add(post);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.9, 0.95), frameMat);
    lintel.position.y = DOOR_H + 0.45;
    const band = new THREE.Mesh(new THREE.BoxGeometry(11.42, 0.18, 0.97), stripe);
    band.position.y = DOOR_H + 0.45;
    group.add(lintel, band);
    const tex: THREE.Texture[] = [];
    const leafMat = std('#222a52', { metalness: 0.4, roughness: 0.5 });
    const sides = ([-1, 1] as const).map((s, i) => {
      const x = s * LANE_X;
      const t = doorTexture(terms[i], i === 0 ? 'A' : 'D', accent);
      tex.push(t);
      const faces: THREE.MeshBasicMaterial[] = [];
      const mkLeaf = (left: boolean): THREE.Group => {
        const pivot = new THREE.Group();
        pivot.position.set(x + (left ? -DOOR_W / 2 : DOOR_W / 2), 0, 0);
        const w = DOOR_W / 2;
        const box = new THREE.Mesh(new THREE.BoxGeometry(w, DOOR_H, 0.16), leafMat);
        box.position.set(left ? w / 2 : -w / 2, DOOR_H / 2, 0);
        const fg = new THREE.PlaneGeometry(w, DOOR_H);
        const uv = fg.attributes.uv as THREE.BufferAttribute;
        for (let k = 0; k < uv.count; k += 1) uv.setX(k, left ? uv.getX(k) * 0.5 : 0.5 + uv.getX(k) * 0.5);
        const mat = new THREE.MeshBasicMaterial({ map: t });
        faces.push(mat);
        const face = new THREE.Mesh(fg, mat);
        face.position.set(left ? w / 2 : -w / 2, DOOR_H / 2, 0.09);
        pivot.add(box, face);
        group.add(pivot);
        return pivot;
      };
      return { x, leafL: mkLeaf(true), leafR: mkLeaf(false), faces, open: 0 } as GateSide;
    }) as [GateSide, GateSide];
    const startZ = z ?? -this.speed * this.gateTime();
    group.position.z = startZ;
    group.visible = !this.inSlaughter;
    this.corridor.group.parent?.add(group);
    const gate: Gate = { group, z: startZ, q, terms, correct, sides, tex, locked: false, choice: 0, done: false };
    this.gates.push(gate);
    this.gate = gate;
    this.renderChoices();
  }

  private disposeGate(g: Gate): void {
    g.group.parent?.remove(g.group);
    g.group.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
    });
    for (const s of g.sides) for (const m of s.faces) m.dispose();
    for (const t of g.tex) t.dispose();
  }

  private clearGates(): void {
    for (const g of this.gates) this.disposeGate(g);
    this.gates = [];
    this.gate = null;
  }

  private renderChoices(): void {
    const g = this.gate;
    if (!g) return;
    const topic = TOPICS.find((t) => t.id === g.q.topic);
    this.qEl.style.setProperty('--c', topic?.color ?? '#4bcffa');
    this.qEl.innerHTML = `<small>${escapeHtml(topic?.title ?? '')}</small><b>${escapeHtml(g.q.prompt)}</b><i>Беги в ворота с верным ответом</i>`;
    this.chEls.forEach((el, i) => {
      const { ru, la } = splitTerm(g.terms[i]);
      el.className = 'rn-ch';
      el.innerHTML = `<div class="k"><span class="kb">${i === 0 ? '← A' : 'D →'}</span><span class="tch">${i === 0 ? '◀ СЛЕВА' : 'СПРАВА ▶'}</span></div><b>${escapeHtml(ru)}</b>${la ? `<em>${escapeHtml(la)}</em>` : ''}`;
    });
    this.choicesEl.classList.remove('locked');
    this.helpEl.style.opacity = this.score < 2 ? '1' : '0';
  }

  private markChoices(): void {
    const g = this.gate;
    this.chEls.forEach((el, i) => {
      el.classList.toggle('sel', !!g && g.choice === (i === 0 ? -1 : 1) && !(g.done || this.phase !== 'run'));
    });
  }

  choose(dir: -1 | 1): void {
    if (!this.active || this.phase !== 'run' || !this.gate || this.gate.locked) return;
    if (this.lane !== dir) this.hooks.sound('choose');
    this.lane = dir;
    this.recenter = 0;
    this.gate.choice = dir;
    this.markChoices();
  }

  pointerDown(p: { x: number; y: number }): void {
    if (this.phase === 'run') {
      const w = this.hooks.mount.getBoundingClientRect().width;
      this.choose(p.x < w / 2 ? -1 : 1);
    } else if (this.phase === 'fail') this.skip();
  }

  action(): void {
    if (this.phase === 'dead') this.restart();
    else if (this.phase === 'fail') this.skip();
  }

  private skip(): void {
    if (this.failT < 0.6) return;
    for (const key of ['hand', 'grab', 'cut', 'fly', 'drop', 'slam', 'away']) this.fired.add(key);
    if (!this.inSlaughter) this.enterSlaughter();
    this.failT = Math.max(this.failT, CUT + 4.3);
    this.captionEl.classList.remove('show');
    this.fadeEl.style.opacity = '0';
  }

  private shout(text: string): void {
    this.shoutEl.textContent = text;
    this.shoutEl.classList.remove('go');
    void this.shoutEl.offsetWidth;
    this.shoutEl.classList.add('go');
  }

  private fire(key: string): boolean {
    if (this.fired.has(key)) return false;
    this.fired.add(key);
    return true;
  }

  private setOpen(side: GateSide, k: number): void {
    side.open = k;
    side.leafL.rotation.y = k * 1.75;
    side.leafR.rotation.y = -k * 1.75;
  }

  private pendingSpawn = 0;
  private failX = 0;

  update(dt: number): void {
    if (!this.active) return;
    this.time += dt;
    if (this.phase === 'run') this.updateRun(dt);
    else this.updateFail(dt);
    this.updateConfetti(dt);
    if (this.inSlaughter) this.updateSmoke();
    this.updateCamera(dt);
  }

  private scrollWorld(dz: number): void {
    const c = this.corridor;
    c.floorTex.offset.y += dz / (140 / 30);
    c.wallL.offset.x += dz / 10;
    c.wallR.offset.x -= dz / 10;
    for (const p of c.pillars) {
      p.position.z += dz;
      if (p.position.z > 8) p.position.z -= 90;
    }
  }

  private animateRun(dt: number, sp: number): void {
    const d = this.dude;
    this.stride += dt * sp * 0.75;
    const s = Math.sin(this.stride);
    d.legL.rotation.x = s * 0.85;
    d.legR.rotation.x = -s * 0.85;
    d.armL.rotation.x = -s * 0.75;
    d.armR.rotation.x = s * 0.75;
    d.armL.rotation.z = -0.12;
    d.armR.rotation.z = 0.12;
    d.body.position.y = Math.abs(Math.cos(this.stride)) * 0.12;
    d.body.rotation.x = -0.12;
    d.tails.rotation.x = -0.3 + Math.sin(this.time * 22) * 0.18;
  }

  private updateRun(dt: number): void {
    const sp = this.speed;
    this.scrollWorld(dt * sp);
    if (this.pendingSpawn > 0) {
      this.pendingSpawn -= dt;
      if (this.pendingSpawn <= 0) this.spawnGate();
    }
    if (this.recenter > 0) {
      this.recenter -= dt;
      if (this.recenter <= 0) this.lane = 0;
    }
    const d = this.dude;
    const tx = this.lane * LANE_X;
    const x = d.root.position.x;
    d.root.position.x += (tx - x) * Math.min(1, dt * 11);
    d.root.rotation.z = THREE.MathUtils.clamp((x - tx) * 0.08, -0.25, 0.25);
    this.animateRun(dt, sp);
    for (const g of this.gates) {
      g.z += sp * dt;
      g.group.position.z = g.z;
    }
    const g = this.gate;
    if (g && !g.done) {
      if (!g.locked && g.z >= LOCK_Z) {
        g.locked = true;
        g.choice = this.lane;
        this.choicesEl.classList.add('locked');
        this.markChoices();
      }
      const side = g.choice === -1 ? 0 : g.choice === 1 ? 1 : -1;
      if (g.locked && side === g.correct) {
        this.setOpen(g.sides[side], smooth(seg(g.z, LOCK_Z, -2.4)));
        if (g.z >= PASS_Z) this.pass(g);
      } else if (g.locked && g.z >= HIT_Z) {
        g.z = HIT_Z;
        g.group.position.z = HIT_Z;
        this.fail(side === -1 ? 'pillar' : 'wrong');
      }
    }
    const old = this.gates.filter((o) => o.z > 16);
    for (const o of old) this.disposeGate(o);
    if (old.length) this.gates = this.gates.filter((o) => o.z <= 16);
  }

  private pass(g: Gate): void {
    g.done = true;
    this.score += 1;
    if (this.score > this.best) {
      this.best = this.score;
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify({ best: this.best }));
      } catch {
        /* storage may be unavailable */
      }
    }
    this.speed = Math.min(21, 12 + this.score * 0.45);
    this.hooks.sound('pass', this.score);
    this.hooks.record(g.q, true, '');
    this.burstConfetti(g.sides[g.correct].x, 2.4, g.z - 0.6);
    this.chEls[g.correct].classList.add('ok');
    this.chEls.forEach((el) => el.classList.remove('sel'));
    if (this.score % 5 === 0) this.shout(`${this.score}!`);
    this.recenter = 0.5;
    this.pendingSpawn = 0.4;
    this.updateHud();
  }

  private fail(reason: 'wrong' | 'pillar'): void {
    const g = this.gate!;
    g.done = true;
    this.phase = 'fail';
    this.failT = 0;
    this.failReason = reason;
    this.failX = this.dude.root.position.x;
    this.fired.clear();
    this.grabbed = false;
    this.hooks.record(g.q, false, g.terms[g.correct]);
    this.hooks.sound('bonk');
    this.shout('БУМ!');
    this.shake = 1;
    const wrongSide = 1 - g.correct;
    if (reason === 'wrong') for (const m of g.sides[wrongSide].faces) m.color.set('#ff8f8f');
    for (const m of g.sides[g.correct].faces) m.color.set('#a8ffbf');
    this.chEls.forEach((el) => el.classList.remove('sel'));
    this.chEls[g.correct].classList.add('ok');
    if (reason === 'wrong') this.chEls[wrongSide].classList.add('bad');
    this.choicesEl.classList.add('locked');
    this.helpEl.style.opacity = '0';
  }

  private placeHand(pos: THREE.Vector3, rot: THREE.Euler, wobble = 0): void {
    const h = this.hand.root;
    h.position.copy(pos);
    h.rotation.copy(rot);
    h.rotation.z += wobble;
    h.updateMatrixWorld(true);
  }

  private curl(k: number, open = 0): void {
    for (const f of this.hand.fingers) {
      f.a.rotation.x = THREE.MathUtils.lerp(0.25, -1.2, k) + open * 0.3;
      f.b.rotation.x = THREE.MathUtils.lerp(0.1, -1.35, k);
    }
    const t = this.hand.thumb;
    t.a.rotation.order = 'YXZ';
    t.a.rotation.x = THREE.MathUtils.lerp(0.2, -1.3, k);
    t.b.rotation.x = THREE.MathUtils.lerp(0, -1.0, k);
  }

  private dangle(t: number): void {
    const d = this.dude;
    d.root.rotation.set(0, 0, Math.sin(t * 5) * 0.12);
    d.body.position.set(0, 0, 0);
    d.body.rotation.set(0, 0, 0);
    d.legL.rotation.set(Math.sin(t * 22) * 0.9, 0, -0.15);
    d.legR.rotation.set(-Math.sin(t * 22) * 0.9, 0, 0.15);
    d.armL.rotation.set(Math.sin(t * 17) * 0.4, 0, -2.5 + Math.sin(t * 19) * 0.35);
    d.armR.rotation.set(-Math.sin(t * 17) * 0.4, 0, 2.5 - Math.sin(t * 19) * 0.35);
    d.tails.rotation.x = Math.sin(t * 25) * 0.4;
    d.stars.visible = false;
    (d.root.getObjectByName('DudeShadow') as THREE.Mesh).visible = false;
  }

  private followGrab(): void {
    const p = this.hand.root.localToWorld(GRAB.clone());
    this.dude.root.position.set(p.x, p.y - 1.52, p.z);
  }

  private updateFail(dt: number): void {
    this.failT += dt;
    const t = this.failT;
    if (!this.inSlaughter && t < CUT) this.corridorStage(t);
    else {
      if (!this.inSlaughter) this.enterSlaughter();
      this.slaughterStage(t - CUT);
    }
  }

  private corridorStage(t: number): void {
    const d = this.dude;
    const g = this.gate!;
    const rx = this.failX;
    this.setOpen(g.sides[g.correct], smooth(seg(t, 0.35, 1.2)) * 0.9);
    g.group.position.x = Math.sin(t * 40) * 0.1 * Math.max(0, 1 - t * 2.5);
    const kb = seg(t, 0, 0.5);
    const ks = smooth(seg(t, 0.45, 0.85));
    const sitZ = 1.1;
    const torsoY = 1.52 - 0.55;
    const target = new THREE.Vector3(rx, torsoY, sitZ).sub(grabOffset(CORRIDOR_HAND));
    if (t >= 1.75) this.grabbed = true;
    if (!this.grabbed) {
      d.root.position.set(rx, Math.sin(kb * Math.PI) * 0.6, sitZ * (1 - (1 - kb) * (1 - kb)));
      d.root.rotation.set(kb < 1 ? kb * 0.9 : 0.9 - ks * 0.65, 0, 0);
      d.body.position.y = -0.55 * ks;
      d.body.rotation.x = 0;
      d.legL.rotation.set(1.45 * ks, 0, -0.25 * ks);
      d.legR.rotation.set(1.45 * ks, 0, 0.25 * ks);
      d.armL.rotation.set(0, 0, -0.7 * ks);
      d.armR.rotation.set(0, 0, 0.7 * ks);
      d.stars.visible = t > 0.35;
      d.stars.rotation.y = t * 7;
    }
    const sh = this.hand.shadow;
    const ksh = seg(t, 0.55, 1.55);
    sh.material.opacity = 0.55 * ksh * (1 - seg(t, 2.0, 2.6));
    sh.scale.setScalar(0.3 + ksh * 0.9);
    sh.position.set(rx, 0.03, target.z - 0.6);
    if (t >= 0.85) {
      if (this.fire('hand')) this.hooks.sound('whoosh');
      this.hand.root.visible = true;
      const kd = seg(t, 0.85, 1.55);
      const kr = seg(t, 1.95, 2.75);
      const settle = t > 1.55 && t < 1.8 ? Math.sin(seg(t, 1.55, 1.8) * Math.PI) * -0.25 : 0;
      const pos = target.clone();
      pos.y += 22 * (1 - kd * kd) + settle + 16 * kr * kr;
      this.placeHand(pos, CORRIDOR_HAND, Math.sin(t * 8) * 0.05 * kr);
      this.curl(smooth(seg(t, 1.6, 1.9)));
      if (t >= 1.6 && this.fire('grab')) {
        this.hooks.sound('grab');
        this.shake = 0.5;
      }
    }
    if (this.grabbed) {
      this.dangle(t);
      this.followGrab();
    }
    this.fadeEl.style.opacity = String(seg(t, 2.45, 2.75));
    const k = smooth(seg(t, 0.55, 1.2));
    const dir = rx > 0.1 ? -1 : 1;
    const rise = Math.max(0, this.hand.root.position.y - target.y) * (t > 1.95 ? 1 : 0);
    const chasePos = new THREE.Vector3(rx * 0.5, 3.6, 7.5);
    const chaseLook = new THREE.Vector3(rx * 0.3, 1.9, -8);
    const sidePos = new THREE.Vector3(rx + dir * 4.8, 3.4 + rise * 0.6, 8.6);
    const sideLook = new THREE.Vector3(rx, 2.6 + rise * 0.9, 0.6);
    this.camPos.lerpVectors(chasePos, sidePos, k);
    this.camLook.lerpVectors(chaseLook, sideLook, k);
  }

  private enterSlaughter(): void {
    this.fired.add('cut');
    this.setSlaughter(true);
    this.grabbed = true;
    this.hand.root.visible = true;
    this.hand.shadow.material.opacity = 0;
    this.captionEl.classList.add('show');
    this.choicesEl.classList.add('hide');
    this.handFrom.set(-24, 8, 5);
    this.curl(1);
  }

  private slaughterStage(s: number): void {
    const sl = this.slaughter;
    this.fadeEl.style.opacity = String(1 - seg(s, 0, 0.4));
    if (s > 2.3) this.captionEl.classList.remove('show');
    if (this.fire('fly')) this.hooks.sound('whoosh');
    const kf = smooth(seg(s, 0, 2.2));
    const p0 = this.handFrom;
    const p1 = new THREE.Vector3(-10, 10.5, 6);
    const p2 = new THREE.Vector3(-1, 7.5, 4);
    const pos = new THREE.Vector3()
      .addScaledVector(p0, (1 - kf) * (1 - kf))
      .addScaledVector(p1, 2 * kf * (1 - kf))
      .addScaledVector(p2, kf * kf);
    const low = new THREE.Vector3(0, 2.7, 2.0).sub(grabOffset(CARRY_HAND));
    pos.lerp(low, smooth(seg(s, 2.2, 2.8)));
    const ka = seg(s, 3.9, 4.9);
    pos.x += ka * ka * 8;
    pos.y += ka * ka * 18;
    this.placeHand(pos, CARRY_HAND, Math.sin(s * 5) * 0.08 * (1 - seg(s, 2.2, 2.6)));
    this.curl(1 - smooth(seg(s, 2.85, 3.05)), seg(s, 2.85, 3.05));
    const d = this.dude;
    if (s < 2.9) {
      this.dangle(this.failT);
      this.followGrab();
      d.root.visible = true;
    } else {
      if (this.fire('drop')) this.hooks.sound('drop');
      const kf = seg(s, 2.9, 3.2);
      const ki = seg(s, 3.2, 3.55);
      d.root.position.set(0, 1.2 * (1 - kf * kf), 2.0 - kf * 0.6 - ki * ki * 5);
      d.root.rotation.set(-ki * 1.6, 0, Math.sin(s * 30) * 0.1 * (1 - ki));
      d.legL.rotation.set(Math.sin(s * 26) * 0.9, 0, -0.2);
      d.legR.rotation.set(-Math.sin(s * 26) * 0.9, 0, 0.2);
      d.root.visible = s < 3.55;
    }
    const up = smooth(seg(s, 2.0, 2.7));
    const down = seg(s, 3.55, 3.7);
    sl.shutter.position.y = 2.6 + up * 5.0 * (1 - down * down);
    sl.doorLight.intensity = 40 * up * (1 - seg(s, 3.6, 3.75));
    if (s >= 3.62 && this.fire('slam')) {
      this.hooks.sound('slam');
      this.shake = 1.3;
      this.shout('ХРЯСЬ!');
    }
    this.redEl.style.opacity = s >= 3.62 ? String(0.9 * (1 - seg(s, 3.62, 4.6))) : '0';
    const flicker = s > 3.62 && s < 4.7 && Math.random() < 0.35;
    sl.signMat.color.setScalar(flicker ? 0.3 : 1);
    if (s >= 4.3 && this.phase !== 'dead') this.showPanel();
    const hx = this.hand.root.position.x;
    this.camPos.set(1.5 + hx * 0.08, 5.4, 17.5);
    this.camLook.set(hx * 0.1, 4.8, 0);
  }

  private updateSmoke(): void {
    for (const puff of this.slaughter.smoke) {
      const t = ((puff.userData.t as number) + this.time * 0.14) % 1;
      puff.position.set(5.5 + t * 3.5, 13.6 + t * 7, -7 + t);
      puff.scale.setScalar(0.5 + t * 2.2);
      puff.material.opacity = 0.6 * (1 - t);
    }
  }

  private burstConfetti(x: number, y: number, z: number): void {
    const n = this.cLife.length;
    for (let k = 0; k < 90; k += 1) {
      const i = this.cNext;
      this.cNext = (this.cNext + 1) % n;
      this.cPos.set([x + (Math.random() - 0.5) * 3, y + Math.random() * 2, z], i * 3);
      const a = Math.random() * Math.PI * 2;
      const sp = 2 + Math.random() * 5;
      this.cVel.set([Math.cos(a) * sp, 3 + Math.random() * 5, Math.sin(a) * sp * 0.5], i * 3);
      this.cLife[i] = 0.8 + Math.random() * 0.6;
    }
  }

  private updateConfetti(dt: number): void {
    const drift = this.phase === 'run' ? this.speed * dt : 0;
    for (let i = 0; i < this.cLife.length; i += 1) {
      if (this.cLife[i] <= 0) continue;
      this.cLife[i] -= dt;
      this.cVel[i * 3 + 1] -= 9 * dt;
      this.cPos[i * 3] += this.cVel[i * 3] * dt;
      this.cPos[i * 3 + 1] += this.cVel[i * 3 + 1] * dt;
      this.cPos[i * 3 + 2] += this.cVel[i * 3 + 2] * dt + drift;
      if (this.cLife[i] <= 0) this.cPos[i * 3 + 1] = -999;
    }
    this.confetti.geometry.attributes.position.needsUpdate = true;
  }

  private updateCamera(dt: number): void {
    const cam = this.hooks.camera;
    if (this.phase === 'run') {
      const rx = this.dude.root.position.x;
      const k = Math.min(1, dt * 6);
      this.camPos.lerp(new THREE.Vector3(rx * 0.5, 3.6, 7.5), k);
      this.camLook.lerp(new THREE.Vector3(rx * 0.3, 1.9, -8), k);
    }
    const fov = this.fov();
    if (cam.fov !== fov) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    this.shake = Math.max(0, this.shake - dt * 1.8);
    const s = this.shake * this.shake * 0.5;
    cam.position.set(
      this.camPos.x + THREE.MathUtils.randFloatSpread(s),
      this.camPos.y + THREE.MathUtils.randFloatSpread(s),
      this.camPos.z,
    );
    cam.lookAt(this.camLook);
  }

  resize(): void {
    if (!this.active) return;
    const cam = this.hooks.camera;
    cam.fov = this.fov();
    cam.updateProjectionMatrix();
  }

  private fov(): number {
    const base = this.inSlaughter ? 55 : 60;
    const aspect = Math.max(0.3, this.hooks.camera.aspect || 1);
    const minHalfH = THREE.MathUtils.degToRad(this.inSlaughter ? 30 : 29);
    const needed = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(minHalfH) / aspect));
    return Math.round(Math.min(100, Math.max(base, needed)) * 10) / 10;
  }

  private updateHud(): void {
    const tag = this.hooks.hudTag();
    this.leftStat.innerHTML = `<span class="big">🚪 ${this.score}</span><br>${tag || `Рекорд: ${this.best}`}`;
    this.rightStat.innerHTML = `Скорость ×${(this.speed / 12).toFixed(2)}<span class="kb"><br><span style="color:#aab6da;font-size:12px">Esc — меню</span></span>`;
  }

  private showPanel(): void {
    this.phase = 'dead';
    const g = this.gate!;
    const q = g.q;
    const gateRight = g.terms[g.correct];
    const chosen = this.failReason === 'wrong' ? g.terms[1 - g.correct] : null;
    const li = (term: string, cls: string, mark: string, extra = ''): string => {
      const { ru, la } = splitTerm(term);
      return `<li class="${cls}">${mark} ${escapeHtml(ru)} <em>${escapeHtml(la)}</em>${extra}</li>`;
    };
    const items = [
      ...(chosen ? [li(chosen, 'bad', '✗')] : []),
      ...q.correct.map((t) => li(t, t === gateRight ? 'ok' : '', t === gateRight ? '✓' : '•', t === gateRight ? ' <b style="color:#5dff9b">← эти ворота открывались</b>' : '')),
    ].join('');
    const reason = chosen
      ? `Ворота «${escapeHtml(splitTerm(chosen).ru)}» не открылись — это ловушка.`
      : 'Ты не выбрал ворота и влетел в колонну.';
    const record = this.score > 0 && this.score >= this.best ? ' 🏆 рекорд!' : '';
    const duel = this.hooks.onDead(this.score);
    this.panelEl.innerHTML = `<h1>🔪 Унесли на СКОТОБОЙНИЩЕ</h1>
      <p class="an-sub">${reason}</p>
      <div class="an-big">${this.score} <span style="font-size:16px;color:#ffd166">ворот${record}</span></div>
      <p class="an-sub">Рекорд: ${this.best}</p>
      ${duel}
      <h3>${escapeHtml(q.prompt)}</h3>
      <p class="an-sub" style="margin:0">Все верные ответы на этот вопрос:</p>
      <ul class="an-list">${items}</ul>
      <div class="an-note">📖 ${escapeHtml(q.note)}</div>
      <div class="an-row"><button class="an-btn ${duel ? '' : 'main'}" data-act="runAgain">${duel ? 'Бежать снова (вне зачёта)' : 'Бежать снова ▶'}</button>
      <button class="an-btn small" data-act="menu">Меню</button></div>
      <div class="an-hint"><span class="kb">Space — заново · Esc — меню. </span>Этот вопрос теперь будет попадаться чаще.</div>`;
    this.panelEl.classList.add('show');
  }

  getState(): Record<string, unknown> {
    const g = this.gate;
    return {
      phase: this.phase,
      score: this.score,
      best: this.best,
      lane: this.lane,
      speed: Number(this.speed.toFixed(2)),
      failT: Number(this.failT.toFixed(2)),
      inSlaughter: this.inSlaughter,
      gate: g
        ? {
            z: Number(g.z.toFixed(2)),
            prompt: g.q.prompt,
            left: splitTerm(g.terms[0]).ru,
            right: splitTerm(g.terms[1]).ru,
            correct: g.correct === 0 ? 'left' : 'right',
            locked: g.locked,
            choice: g.choice,
            done: g.done,
          }
        : null,
    };
  }

  dispose(): void {
    this.stop();
    this.hooks.scene.remove(this.root);
    this.root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      mesh.geometry?.dispose();
      const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
      for (const m of mats) {
        (m as THREE.MeshStandardMaterial).map?.dispose();
        m.dispose();
      }
    });
    this.layer.remove();
  }
}
