import '@fontsource/cinzel/500.css';
import '@fontsource/cinzel/700.css';
import '@fontsource/source-sans-3/400.css';
import '@fontsource/source-sans-3/600.css';
import '@fontsource/source-sans-3/400-italic.css';
import { Engine } from '@babylonjs/core';
import { App } from '@capacitor/app';
import { StatusBar } from '@capacitor/status-bar';
import { Capacitor } from '@capacitor/core';
import { SaveData } from './save.js';
import { AudioManager } from './audio.js';
import { Controls } from './controls.js';
import { UI } from './ui.js';
import { Game } from './game.js';

const canvas = document.getElementById('renderCanvas');
const uiRoot = document.getElementById('ui');

const save = new SaveData();
const audio = new AudioManager(save.settings);
const ui = new UI(uiRoot, audio);
ui.loading();

function fatal(msg) {
  uiRoot.innerHTML = `<div class="screen dim center"><div class="stele"><h2 class="engrave">The game can't start</h2><p>${msg}</p></div></div>`;
}

let engine;
try {
  engine = new Engine(canvas, true, { preserveDrawingBuffer: false, stencil: true, antialias: false, powerPreference: 'high-performance' }, true);
  engine.enableOfflineSupport = false;
} catch (e) {
  fatal('This device does not support WebGL, which the game needs.');
  throw e;
}

let game;
const controls = new Controls(uiRoot, {
  onPause: () => game && game.pause(),
  onFirstInput: () => audio.unlock(),
});
game = new Game(engine, ui, audio, controls, save);

// Unlock audio + go fullscreen on the first touch (browser builds; the APK is already fullscreen).
const firstGesture = () => {
  audio.unlock();
  if (!Capacitor.isNativePlatform()) {
    const de = document.documentElement;
    if (!document.fullscreenElement && de.requestFullscreen && matchMedia('(pointer: coarse)').matches) {
      de.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {});
    }
  }
};
window.addEventListener('pointerdown', firstGesture, { capture: true });

let running = false;
function startLoop() {
  if (running) return;
  running = true;
  engine.runRenderLoop(() => game.scene.render());
}
function stopLoop() {
  running = false;
  engine.stopRenderLoop();
}

window.addEventListener('resize', () => engine.resize());
window.addEventListener('orientationchange', () => setTimeout(() => engine.resize(), 200));

// Auto-pause when the app loses focus.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { game.onAppPause(); stopLoop(); }
  else { game.onAppResume(); startLoop(); }
});
window.addEventListener('blur', () => game.onAppPause());
window.addEventListener('focus', () => game.onAppResume());

// Native (Capacitor) hooks: back button, app state, status bar.
if (Capacitor.isNativePlatform()) {
  StatusBar.hide().catch(() => {});
  StatusBar.setOverlaysWebView({ overlay: true }).catch(() => {});
  App.addListener('backButton', () => {
    const handled = game.onBack();
    if (!handled) App.exitApp();
  });
  App.addListener('appStateChange', ({ isActive }) => {
    if (!isActive) { game.onAppPause(); stopLoop(); }
    else { game.onAppResume(); startLoop(); StatusBar.hide().catch(() => {}); }
  });
} else {
  // Browser: Escape acts like the back button for menus.
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && game.state !== 'playing' && game.state !== 'countdown') game.onBack();
  });
}

// Boot: fonts + hero model, then the menu over the live 3D scene.
(async () => {
  ui.progress(0.1);
  try { await Promise.race([Promise.all([document.fonts.load('700 40px "Cinzel"'), document.fonts.load('400 16px "Source Sans 3"')]), new Promise((r) => setTimeout(r, 2500))]); } catch (e) { /* fonts optional */ }
  await game.boot((p) => ui.progress(p));
  game.showMenu();
  // keep the loading screen up until every shader of the menu scene has compiled (no pop-in)
  ui.progress(0.9);
  // (render a few frames behind the splash so every shader is compiled; at most 8 s)
  const t0 = performance.now();
  for (let f = 0; performance.now() - t0 < 8000; f++) {
    game.scene.render();
    if (f >= 4 && game._shadersReady()) break;
    await new Promise((r) => setTimeout(r, 30));
  }
  startLoop();
  ui.progress(1);
  setTimeout(() => ui.hideSplash(), 250);
})();
