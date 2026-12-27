import './style.css';
import { SoundEngine } from './audio/soundEngine';
import { loadMuseumConfig, type MuseumConfig } from './config/museumConfig';
import { MuseumWorld } from './scene/MuseumWorld';
import { ControlPanel } from './ui/ControlPanel';
import { HeartQrModal } from './ui/HeartQR';
import { InteractiveScreen } from './ui/InteractiveScreen';
import { LetterModal } from './ui/LetterModal';

const canvas = document.getElementById('museum-canvas') as HTMLCanvasElement;
const fadeCurtain = document.getElementById('fade-curtain') as HTMLElement;
const toggleUiBtn = document.getElementById('toggle-ui-btn') as HTMLButtonElement;
const soundPill = document.getElementById('sound-pill') as HTMLButtonElement;
const soundLabel = document.getElementById('sound-label') as HTMLElement;
const subtitleContainer = document.getElementById('subtitle-container') as HTMLElement;
const subtitleTitle = document.getElementById('subtitle-title') as HTMLElement;
const subtitleText = document.getElementById('subtitle-text') as HTMLElement;
const screenOverlay = document.getElementById('screen-overlay') as HTMLElement;
const deskPrompt = document.getElementById('desk-letter-prompt') as HTMLButtonElement;
const walkHud = document.getElementById('walk-hud') as HTMLElement;
const letterBackdrop = document.getElementById('letter-backdrop') as HTMLElement;
const uiDrawer = document.getElementById('ui-drawer') as HTMLElement;
const qrModalEl = document.getElementById('qr-modal') as HTMLElement;
const heartsLayer = document.getElementById('hearts-layer') as HTMLElement;

let config: MuseumConfig = loadMuseumConfig();
const sound = new SoundEngine();

function spawnFloatingHearts(count = 16): void {
  const symbols = ['♡', '♥', '❤'];
  for (let i = 0; i < count; i++) {
    const el = document.createElement('span');
    el.className = 'floating-heart';
    el.textContent = symbols[i % symbols.length];
    el.style.left = `${15 + Math.random() * 70}%`;
    el.style.bottom = `${10 + Math.random() * 25}%`;
    el.style.fontSize = `${16 + Math.random() * 18}px`;
    el.style.animationDelay = `${Math.random() * 0.5}s`;
    el.style.color = i % 2 === 0 ? '#e3497a' : '#ff99b8';
    heartsLayer.appendChild(el);
    window.setTimeout(() => el.remove(), 2600);
  }
}

let controlPanel: ControlPanel;
let interactiveScreen: InteractiveScreen;

function syncAudioLabel(): void {
  soundLabel.textContent = sound.playing ? 'Music On ♪' : 'Tap for Music ♪';
  soundPill.classList.toggle('playing', sound.playing);
  controlPanel?.updateAudioState(sound.playing);
}

const letterModal = new LetterModal(letterBackdrop, config.letter, () => {
  sound.playPop(true);
  spawnFloatingHearts(18);
});

const qrModal = new HeartQrModal(qrModalEl, config);

const world = new MuseumWorld(canvas, config, {
  onSubtitle: (title, text) => {
    if (!text) {
      subtitleContainer.classList.add('hidden');
      return;
    }
    if (title) {
      subtitleTitle.textContent = title;
      subtitleTitle.classList.remove('hidden');
    } else {
      subtitleTitle.classList.add('hidden');
    }
    subtitleText.textContent = text;
    subtitleContainer.classList.remove('hidden');
  },
  onFadeChange: (faded) => {
    fadeCurtain.classList.toggle('active', faded);
  },
  onScreenProjectUpdate: (bounds, deskPos, showInteractive) => {
    interactiveScreen?.setProjection(bounds, showInteractive);

    const state = world.getState();
    const showDeskPrompt =
      state.room === 2 &&
      (state.phase === 'room2_walk' ||
        state.phase === 'room2_screen' ||
        state.phase === 'free_walk') &&
      deskPos.visible;

    if (showDeskPrompt) {
      deskPrompt.classList.remove('hidden');
      deskPrompt.style.left = `${Math.min(window.innerWidth - 110, Math.max(110, deskPos.x))}px`;
      deskPrompt.style.top = `${Math.min(window.innerHeight - 80, Math.max(90, deskPos.y))}px`;
    } else {
      deskPrompt.classList.add('hidden');
    }
  },
  onOpenLetter: () => {
    sound.playPop(true);
    letterModal.open();
  },
  onPhaseChange: (phase, room) => {
    walkHud.classList.toggle('hidden', phase !== 'free_walk');
    controlPanel?.updateWorldState(phase, room);
  },
});

interactiveScreen = new InteractiveScreen(screenOverlay, config.question, {
  onTextureSync: (state) => {
    world.updateScreenTexture(state);
  },
  onNoClick: () => {
    sound.playPop(false);
  },
  onYesClick: () => {
    sound.playPop(true);
    spawnFloatingHearts(22);
  },
  onContinue: () => {
    sound.playPop(true);
    letterModal.open();
  },
});

controlPanel = new ControlPanel(uiDrawer, toggleUiBtn, config, {
  onReplayCutscene: () => {
    interactiveScreen.reset();
    world.startOpeningCutscene();
    controlPanel.setOpen(false);
  },
  onJumpGallery: () => {
    interactiveScreen.reset();
    world.jumpToGalleryWalk();
    controlPanel.setOpen(false);
  },
  onJumpRoom2Walk: () => {
    interactiveScreen.reset();
    world.jumpToRoom2(false);
    controlPanel.setOpen(false);
  },
  onJumpProposalScreen: () => {
    interactiveScreen.reset();
    world.jumpToRoom2(true);
    controlPanel.setOpen(false);
  },
  onEnterFreeWalk: () => {
    world.enterFreeWalk();
    controlPanel.setOpen(false);
  },
  onOpenLetter: () => {
    letterModal.open();
  },
  onOpenQr: () => {
    qrModal.open();
  },
  onToggleAudio: () => {
    sound.toggle();
    syncAudioLabel();
  },
  onUploadAudio: (url) => {
    sound.setCustomTrack(url);
    sound.start();
    syncAudioLabel();
  },
  onConfigChanged: (updated) => {
    config = updated;
    world.updateConfig(updated);
    interactiveScreen.updateConfig(updated.question);
    letterModal.updateConfig(updated.letter);
    qrModal.updateConfig(updated);
  },
});

deskPrompt.addEventListener('click', () => {
  sound.playPop(true);
  letterModal.open();
});

let userInteracted = false;

soundPill.addEventListener('click', () => {
  userInteracted = true;
  sound.toggle();
  syncAudioLabel();
});

// Try starting soundtrack immediately; if browser blocks unmuted autoplay, start on first tap/key
sound.tryAutoplay(() => {
  syncAudioLabel();
});

const unlockAudio = (e: Event) => {
  if (userInteracted) return;
  if ((e.target as HTMLElement)?.closest('#sound-pill')) return;
  userInteracted = true;
  sound.start();
  syncAudioLabel();
};

window.addEventListener('pointerdown', unlockAudio, { passive: true });
window.addEventListener('keydown', unlockAudio, { passive: true });

// Mobile D-Pad touch/mouse handlers
document.querySelectorAll<HTMLButtonElement>('#mobile-dpad button[data-dir]').forEach((btn) => {
  const dir = btn.dataset.dir as 'up' | 'down' | 'left' | 'right';
  const startMove = (e: Event) => {
    e.preventDefault();
    world.setDpadDirection(dir, true);
  };
  const stopMove = () => world.setDpadDirection(dir, false);
  btn.addEventListener('pointerdown', startMove);
  btn.addEventListener('pointerup', stopMove);
  btn.addEventListener('pointerleave', stopMove);
  btn.addEventListener('pointercancel', stopMove);
});

world.start();
