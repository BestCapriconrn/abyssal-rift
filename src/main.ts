import { loadReconstructedActors } from './engine/reconstructedActors';
import './style.css';
import './foundry.css';
import './sanctuary.css';
import './refinement.css';
import './chronicle.css';
import './citadel.css';
import './mobile.css';
import './eastern.css';
import { SoundEngine } from './engine/audio';
import { DioramaRenderer } from './engine/dioramaRenderer';
import { VfxManager } from './engine/vfx';
import { CombatWorld } from './game/combatWorld';
import { loadSaveData, persistSaveData } from './state/saveState';
import { GameUI } from './ui/hud';

function bootstrap(): void {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const floatingLayer = document.getElementById('floating-layer') as HTMLElement;
  const uiRoot = document.getElementById('ui-root') as HTMLElement;

  const save = loadSaveData();
  const renderer = new DioramaRenderer(canvas);
  const sound = new SoundEngine();
  sound.applySettings(save.settings);
  const vfx = new VfxManager(renderer, floatingLayer);
  const ui = new GameUI(uiRoot);

  const world = new CombatWorld(save, renderer, sound, vfx, floatingLayer, {
    onStateChanged: () => ui.onStateChanged(),
    onToast: (msg, tone) => ui.showToast(msg, tone),
    onOpenInventory: () => ui.toggleModal('inventory'),
    onOpenBlacksmith: () => ui.toggleModal('blacksmith'),
    onOpenReforge: () => ui.toggleModal('reforge'),
    onOpenPets: () => ui.toggleModal('pets'),
    onOpenTalents: () => ui.toggleModal('talents'),
    onOpenStash: () => ui.toggleModal('stash'),
    onOpenDifficulty: () => ui.toggleModal('difficulty'),
    onPromptRuneChoices: (choices) => ui.promptRunes(choices),
  });

  ui.attachWorld(world);
  world.checkStartupNotices();

  // Expose debug helper in dev console if player wants to test drops
  (window as unknown as { abyssalWorld: CombatWorld }).abyssalWorld = world;

  // ===== Auto-save: every 10s + when tab is hidden/closed/refreshed =====
  const saveNow = () => persistSaveData(world.save);
  setInterval(saveNow, 10000);
  window.addEventListener('beforeunload', saveNow);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') saveNow();
  });

  // ===== New-version notice: poll /version.json, show banner instead of auto-reloading =====
  let loadedVersion: string | null = null;
  let bannerShown = false;
  const checkVersion = async () => {
    try {
      const res = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const v = String((await res.json()).v);
      if (loadedVersion === null) {
        loadedVersion = v;
      } else if (v !== loadedVersion && !bannerShown) {
        bannerShown = true;
        const saved = saveNow();
        const bar = document.createElement('div');
        bar.className = 'update-banner';
        bar.innerHTML = `🆕 游戏已更新到新版本！${saved ? '进度已保存，刷新即可体验' : '浏览器未能写入存档，请先在设置中导出备份'} <button id="btn-update-reload">🔄 立即刷新</button> <button id="btn-update-later">稍后</button>`;
        document.body.appendChild(bar);
        bar.querySelector('#btn-update-reload')?.addEventListener('click', () => {
          if (saveNow()) location.reload();
          else bar.querySelector('#btn-update-reload')!.textContent = '存档失败 · 请先导出备份';
        });
        bar.querySelector('#btn-update-later')?.addEventListener('click', () => bar.remove());
      }
    } catch {
      // server offline; ignore
    }
  };
  checkVersion();
  setInterval(checkVersion, 5000);

  let contextLost = false;
  const recovery = document.createElement('div');
  recovery.className = 'update-banner';
  recovery.textContent = '画面暂时中断，游戏已暂停并存档，正在等待浏览器恢复渲染。';
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    contextLost = true;
    world.clearInput();
    saveNow();
    document.body.appendChild(recovery);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    renderer.onResize();
    recovery.remove();
  });
  window.addEventListener('pagehide', saveNow);

  let lastTime = performance.now();
  function frame(now: number): void {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    requestAnimationFrame(frame);
    if (contextLost || document.hidden) return;
    world.update(dt);
    renderer.render();
    ui.updateFrame();
  }

  requestAnimationFrame(frame);
}

const loading = document.createElement('div');
loading.className = 'actor-loading';
loading.setAttribute('role','status');
loading.textContent = '正在载入微体素模型…';
document.body.append(loading);
void loadReconstructedActors((loaded, total) => {
  loading.textContent = `正在载入微体素模型 ${loaded}/${total}`;
}).then(() => {
  loading.remove();
  bootstrap();
});
