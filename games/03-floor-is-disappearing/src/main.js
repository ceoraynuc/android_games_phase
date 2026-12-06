import '@fontsource/titan-one/latin-400.css';
import '@fontsource/baloo-2/latin-500.css';
import '@fontsource/baloo-2/latin-600.css';
import '@fontsource/baloo-2/latin-700.css';
import '@fontsource/baloo-2/latin-800.css';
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

let engine;
try {
  // adaptToDeviceRatio=false: render at CSS pixels; quality settings choose the scaling (never 2x by default)
  engine = new Engine(canvas, true, { preserveDrawingBuffer: false, stencil: true, antialias: true, powerPreference: 'high-performance' }, false);
} catch (e) {
  uiRoot.innerHTML = '<div class="card-wrap"><div class="cue-card"><h3>The show can\'t start</h3><p>This phone does not support WebGL, which the game needs.</p></div></div>';
  throw e;
}

let game;
const controls = new Controls(uiRoot, { onPause: () => game && game.pause(), onFirstInput: () => audio.unlock() });
game = new Game(engine, ui, audio, controls, save);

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
const startLoop = () => { if (running) return; running = true; engine.runRenderLoop(() => game.scene.render()); };
const stopLoop = () => { running = false; engine.stopRenderLoop(); };

window.addEventListener('resize', () => engine.resize());
window.addEventListener('orientationchange', () => setTimeout(() => engine.resize(), 200));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { game.onAppPause(); stopLoop(); } else { game.onAppResume(); startLoop(); }
});
window.addEventListener('blur', () => game.onAppPause());

if (Capacitor.isNativePlatform()) {
  StatusBar.hide().catch(() => {});
  StatusBar.setOverlaysWebView({ overlay: true }).catch(() => {});
  App.addListener('backButton', () => { if (!game.onBack()) App.exitApp(); });
  App.addListener('appStateChange', ({ isActive }) => {
    if (!isActive) { game.onAppPause(); stopLoop(); } else { game.onAppResume(); startLoop(); StatusBar.hide().catch(() => {}); }
  });
} else {
  window.addEventListener('keydown', (e) => { if (e.code === 'Escape' && game.state !== 'playing') game.onBack(); });
}

(async () => {
  ui.progress(0.1);
  try { await Promise.race([Promise.all([document.fonts.load('40px "Titan One"'), document.fonts.load('600 18px "Baloo 2"')]), new Promise((r) => setTimeout(r, 2500))]); } catch (e) { /* fonts optional */ }
  await game.boot((p) => ui.progress(p));
  game.showMenu();
  startLoop();
  ui.progress(1);
  setTimeout(() => ui.hideSplash(), 300);
})();
