import '@fontsource/cinzel-decorative/latin-700.css';
import '@fontsource/cinzel-decorative/latin-900.css';
import '@fontsource/alegreya-sans/latin-400.css';
import '@fontsource/alegreya-sans/latin-400-italic.css';
import '@fontsource/alegreya-sans/latin-500.css';
import '@fontsource/alegreya-sans/latin-500-italic.css';
import '@fontsource/alegreya-sans/latin-700.css';
import { Engine } from '@babylonjs/core';
import { App } from '@capacitor/app';
import { StatusBar } from '@capacitor/status-bar';
import { Capacitor } from '@capacitor/core';
import { SaveData } from './save.js';
import { AudioManager } from './audio.js';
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
  // CSS pixels (adaptToDeviceRatio false): the quality setting picks the scaling, never 2x by default
  engine = new Engine(canvas, false, { preserveDrawingBuffer: false, stencil: true, antialias: false, powerPreference: 'high-performance' }, false);
} catch (e) {
  uiRoot.innerHTML = '<div class="splash"><div class="splash-cloth"><h1>Tower Climber</h1><p>This phone cannot draw the tower: the game needs WebGL.</p></div></div>';
  throw e;
}
const game = new Game(engine, ui, audio, save);
ui.bind(game);

window.addEventListener('pointerdown', () => {
  audio.unlock();
  if (!Capacitor.isNativePlatform()) {
    const de = document.documentElement;
    if (!document.fullscreenElement && de.requestFullscreen && matchMedia('(pointer: coarse)').matches) {
      de.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {});
    }
  }
}, { capture: true });

let running = false;
const startLoop = () => { if (running) return; running = true; engine.runRenderLoop(() => game.scene.render()); };
const stopLoop = () => { running = false; engine.stopRenderLoop(); };
window.addEventListener('resize', () => engine.resize());
window.addEventListener('orientationchange', () => setTimeout(() => engine.resize(), 200));
document.addEventListener('visibilitychange', () => { if (document.hidden) { game.onAppPause(); stopLoop(); } else { game.onAppResume(); startLoop(); } });

if (Capacitor.isNativePlatform()) {
  StatusBar.hide().catch(() => {});
  StatusBar.setOverlaysWebView({ overlay: true }).catch(() => {});
  App.addListener('backButton', () => { if (!game.onBack()) App.exitApp(); });
  App.addListener('appStateChange', ({ isActive }) => { if (!isActive) { game.onAppPause(); stopLoop(); } else { startLoop(); StatusBar.hide().catch(() => {}); } });
}

(async () => {
  ui.progress(0.1);
  try { await Promise.race([Promise.all([document.fonts.load('900 40px "Cinzel Decorative"'), document.fonts.load('700 16px "Alegreya Sans"')]), new Promise((r) => setTimeout(r, 2500))]); } catch (e) { /* fonts optional */ }
  ui.progress(0.3);
  await game.boot((p) => ui.progress(p));
  game.showMenu();
  game._snapCam = true;
  startLoop();
  ui.progress(1);
  setTimeout(() => ui.hideSplash(), 350);
})();
