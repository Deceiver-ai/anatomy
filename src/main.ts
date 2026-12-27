import * as THREE from 'three';
import { attachSummerBridge, type ViewportMode } from '@summer/bridge';
import { Game } from './game';

const mount = document.getElementById('app') ?? document.body;
if (getComputedStyle(mount).position === 'static') mount.style.position = 'relative';

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
const coarsePointer = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarsePointer ? 1.5 : 2));
renderer.setSize(mount.clientWidth || window.innerWidth, mount.clientHeight || window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
mount.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.name = 'AnatoNinjaScene';

const playCamera = new THREE.PerspectiveCamera(
  50,
  (mount.clientWidth || window.innerWidth) / Math.max(1, mount.clientHeight || window.innerHeight),
  0.1,
  300,
);
playCamera.name = 'PlayCamera';
playCamera.position.set(0, 0, 16);

const playTarget = new THREE.Vector3(0, 0, 0);
const playControlsAdapter = {
  target: playTarget,
  update(): void {
    playCamera.lookAt(playTarget);
  },
};

let game: Game | null = null;

const bridge = attachSummerBridge({
  scene,
  camera: playCamera,
  renderer,
  controls: playControlsAdapter,
  activeScene: 'levels/main.level.json',
  getState: () => game?.getState() ?? { phase: 'loading' },
  setMode: (nextMode: ViewportMode) => {
    game?.setPlaying(nextMode === 'play');
  },
  loadScene: async () => {},
});

game = new Game({
  scene,
  camera: playCamera,
  renderer,
  mount,
  isPlaying: () => bridge.getMode() === 'play',
});
game.setPlaying(bridge.getMode() === 'play');

const handleResize = (): void => {
  const width = Math.max(1, mount.clientWidth || window.innerWidth);
  const height = Math.max(1, mount.clientHeight || window.innerHeight);
  renderer.setSize(width, height, false);
  playCamera.aspect = width / height;
  playCamera.updateProjectionMatrix();
  game?.resize();
};
handleResize();
window.addEventListener('resize', handleResize);
let resizeObserver: ResizeObserver | null = null;
if (typeof ResizeObserver !== 'undefined') {
  resizeObserver = new ResizeObserver(handleResize);
  resizeObserver.observe(mount);
}

let lastFrameTs = performance.now();
let rafId = 0;
let disposed = false;
let firstFrameRendered = false;

function dismissSummerLoader(): void {
  const loader = document.getElementById('summer-loader');
  if (!loader) return;
  loader.classList.add('is-hidden');
  loader.setAttribute('aria-hidden', 'true');
  const remove = (): void => {
    if (loader.parentNode) loader.remove();
  };
  loader.addEventListener('transitionend', remove, { once: true });
  window.setTimeout(remove, 320);
}

function animate(now: number): void {
  if (disposed) return;
  rafId = requestAnimationFrame(animate);
  const rawDt = Math.min(0.1, (now - lastFrameTs) / 1000);
  lastFrameTs = now;

  bridge.tick(rawDt, (dt) => {
    game?.update(dt);
  });

  if (!firstFrameRendered) {
    firstFrameRendered = true;
    dismissSummerLoader();
  }
}

rafId = requestAnimationFrame(animate);

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    disposed = true;
    cancelAnimationFrame(rafId);
    game?.dispose();
    game = null;
    bridge.dispose();
    resizeObserver?.disconnect();
    window.removeEventListener('resize', handleResize);
    renderer.dispose();
    renderer.domElement.remove();
  });
}
