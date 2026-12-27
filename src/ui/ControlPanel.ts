import {
  resetMuseumConfig,
  saveMuseumConfig,
  type MuseumConfig,
} from '../config/museumConfig';
import type { ActiveRoom, WorldPhase } from '../scene/MuseumWorld';

export interface ControlPanelCallbacks {
  onReplayCutscene: () => void;
  onJumpGallery: () => void;
  onJumpRoom2Walk: () => void;
  onJumpProposalScreen: () => void;
  onEnterFreeWalk: () => void;
  onOpenLetter: () => void;
  onOpenQr: () => void;
  onToggleAudio: () => void;
  onUploadAudio: (url: string) => void;
  onConfigChanged: (config: MuseumConfig) => void;
}

export class ControlPanel {
  private readonly drawer: HTMLElement;
  private readonly toggleBtn: HTMLButtonElement;
  private config: MuseumConfig;
  private readonly callbacks: ControlPanelCallbacks;
  private isOpen = false;
  private activeTab: 'controls' | 'photos' | 'letter' = 'controls';
  private phase: WorldPhase = 'cutscene';
  private room: ActiveRoom = 1;
  private audioPlaying = false;

  constructor(
    drawer: HTMLElement,
    toggleBtn: HTMLButtonElement,
    config: MuseumConfig,
    callbacks: ControlPanelCallbacks
  ) {
    this.drawer = drawer;
    this.toggleBtn = toggleBtn;
    this.config = config;
    this.callbacks = callbacks;

    this.toggleBtn.addEventListener('click', () => {
      this.setOpen(!this.isOpen);
    });
  }

  public setOpen(open: boolean): void {
    this.isOpen = open;
    this.toggleBtn.textContent = open ? 'Hide UI' : 'Show UI';
    this.toggleBtn.setAttribute('aria-expanded', String(open));
    if (open) {
      this.render();
      this.drawer.classList.remove('hidden');
    } else {
      this.drawer.classList.add('hidden');
    }
  }

  public updateWorldState(phase: WorldPhase, room: ActiveRoom): void {
    this.phase = phase;
    this.room = room;
    if (this.isOpen && this.activeTab === 'controls') {
      this.render();
    }
  }

  public updateAudioState(playing: boolean): void {
    this.audioPlaying = playing;
    if (this.isOpen && this.activeTab === 'controls') {
      this.render();
    }
  }

  private render(): void {
    const phaseLabel: Record<WorldPhase, string> = {
      cutscene: 'Opening Rose Cutscene',
      gallery_walk: 'Room 1 · Guided Gallery Tour',
      gallery_inspect: 'Room 1 · Admiring Memory',
      room2_walk: 'Room 2 · Candlelit Walk',
      room2_screen: 'Room 2 · Question Screen',
      free_walk: `Room ${this.room} · Free Walk Mode`,
    };

    this.drawer.innerHTML = `
      <div class="drawer-head">
        <div>
          <div class="drawer-eyebrow">THE MUSEUM OF US</div>
          <div class="drawer-status">${phaseLabel[this.phase]}</div>
        </div>
      </div>

      <div class="drawer-tabs" role="tablist">
        <button type="button" class="tab-btn ${this.activeTab === 'controls' ? 'active' : ''}" data-tab="controls">Controls</button>
        <button type="button" class="tab-btn ${this.activeTab === 'photos' ? 'active' : ''}" data-tab="photos">Photos</button>
        <button type="button" class="tab-btn ${this.activeTab === 'letter' ? 'active' : ''}" data-tab="letter">Letter</button>
      </div>

      <div class="drawer-body" id="drawer-body"></div>
    `;

    this.drawer.querySelectorAll<HTMLButtonElement>('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeTab = btn.dataset.tab as typeof this.activeTab;
        this.render();
      });
    });

    const body = this.drawer.querySelector('#drawer-body')!;
    if (this.activeTab === 'controls') {
      this.renderControlsTab(body);
    } else if (this.activeTab === 'photos') {
      this.renderPhotosTab(body);
    } else {
      this.renderLetterTab(body);
    }
  }

  private renderControlsTab(container: Element): void {
    container.innerHTML = `
      <div class="ctrl-section">
        <div class="ctrl-title">Scenes & Playback</div>
        <div class="ctrl-grid">
          <button type="button" class="ctrl-btn" id="act-replay">↺ Replay Cutscene</button>
          <button type="button" class="ctrl-btn" id="act-gallery">🖼️ Room 1 Tour</button>
          <button type="button" class="ctrl-btn" id="act-room2">🕯️ Room 2 Walk</button>
          <button type="button" class="ctrl-btn" id="act-screen">❤️ Proposal Screen</button>
          <button type="button" class="ctrl-btn ${this.phase === 'free_walk' ? 'active' : ''}" id="act-freewalk">🚶 Free Walk (WASD)</button>
          <button type="button" class="ctrl-btn" id="act-letter">✉️ Open Letter</button>
        </div>
      </div>

      <div class="ctrl-section">
        <div class="ctrl-title">Music & Share</div>
        <div class="ctrl-stack">
          <button type="button" class="ctrl-btn" id="act-audio">
            ${this.audioPlaying ? '⏸ Pause Music' : '▶ Play Romantic Music'}
          </button>
          <label class="ctrl-file-btn">
            🎵 Upload Custom Song (MP3/WAV)
            <input type="file" accept="audio/*" id="act-audio-file" hidden />
          </label>
          <button type="button" class="ctrl-btn highlight" id="act-qr">
            💗 Generate Heart QR Code
          </button>
        </div>
      </div>

      <p class="ctrl-note">
        Tip: Drag anywhere to look around in Free Walk mode, use WASD / Arrow keys (or mobile D-Pad) to walk, and click any framed painting or the desk envelope.
      </p>
    `;

    container.querySelector('#act-replay')?.addEventListener('click', () => this.callbacks.onReplayCutscene());
    container.querySelector('#act-gallery')?.addEventListener('click', () => this.callbacks.onJumpGallery());
    container.querySelector('#act-room2')?.addEventListener('click', () => this.callbacks.onJumpRoom2Walk());
    container.querySelector('#act-screen')?.addEventListener('click', () => this.callbacks.onJumpProposalScreen());
    container.querySelector('#act-freewalk')?.addEventListener('click', () => this.callbacks.onEnterFreeWalk());
    container.querySelector('#act-letter')?.addEventListener('click', () => this.callbacks.onOpenLetter());
    container.querySelector('#act-audio')?.addEventListener('click', () => this.callbacks.onToggleAudio());
    container.querySelector('#act-qr')?.addEventListener('click', () => this.callbacks.onOpenQr());

    const audioInput = container.querySelector('#act-audio-file') as HTMLInputElement;
    audioInput?.addEventListener('change', () => {
      const file = audioInput.files?.[0];
      if (!file) return;
      const url = URL.createObjectURL(file);
      this.callbacks.onUploadAudio(url);
    });
  }

  private renderPhotosTab(container: Element): void {
    const itemsHtml = this.config.memories
      .map(
        (m, idx) => `
      <div class="photo-item" data-idx="${idx}">
        <div class="photo-item-head">
          <strong>#${idx + 1} (${m.side.toUpperCase()})</strong>
          <label class="mini-upload">
            Replace Photo
            <input type="file" accept="image/*" id="mem-file-${idx}" name="mem-file-${idx}" class="mem-file" data-idx="${idx}" hidden />
          </label>
        </div>
        <input type="text" id="mem-title-${idx}" name="mem-title-${idx}" class="mem-title" data-idx="${idx}" value="${this.escape(m.title)}" placeholder="Frame title" />
        <input type="text" id="mem-caption-${idx}" name="mem-caption-${idx}" class="mem-caption" data-idx="${idx}" value="${this.escape(m.caption)}" placeholder="Romantic caption" />
      </div>
    `
      )
      .join('');

    container.innerHTML = `
      <p class="ctrl-note">
        Upload your photos right here for instant preview, or put files named <code>1.jpg</code>..<code>8.jpg</code> in <code>src/assets/photos/</code> before pushing to GitHub &amp; Vercel.
      </p>
      <div class="photo-list">${itemsHtml}</div>
      <button type="button" class="ctrl-btn danger" id="reset-photos-btn">Reset All Customizations</button>
    `;

    container.querySelectorAll<HTMLInputElement>('.mem-file').forEach((input) => {
      input.addEventListener('change', () => {
        const idx = Number(input.dataset.idx);
        const file = input.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          this.config.memories[idx].imageUrl = String(reader.result);
          saveMuseumConfig(this.config);
          this.callbacks.onConfigChanged(this.config);
        };
        reader.readAsDataURL(file);
      });
    });

    const commitText = () => {
      container.querySelectorAll<HTMLInputElement>('.mem-title').forEach((el) => {
        this.config.memories[Number(el.dataset.idx)].title = el.value;
      });
      container.querySelectorAll<HTMLInputElement>('.mem-caption').forEach((el) => {
        this.config.memories[Number(el.dataset.idx)].caption = el.value;
      });
      saveMuseumConfig(this.config);
      this.callbacks.onConfigChanged(this.config);
    };

    container.querySelectorAll('.mem-title, .mem-caption').forEach((el) => {
      el.addEventListener('change', commitText);
    });

    container.querySelector('#reset-photos-btn')?.addEventListener('click', () => {
      this.config = resetMuseumConfig();
      this.callbacks.onConfigChanged(this.config);
      this.render();
    });
  }

  private renderLetterTab(container: Element): void {
    const l = this.config.letter;
    container.innerHTML = `
      <div class="letter-editor">
        <label>Heading
          <input type="text" id="ed-heading" name="ed-heading" value="${this.escape(l.heading)}" />
        </label>
        <label>Salutation
          <input type="text" id="ed-salutation" name="ed-salutation" value="${this.escape(l.salutation)}" />
        </label>
        <label>Letter Paragraphs (blank line separates paragraphs)
          <textarea id="ed-body" name="ed-body" rows="6">${this.escape(l.paragraphs.join('\n\n'))}</textarea>
        </label>
        <label>Sign-off
          <input type="text" id="ed-signoff" name="ed-signoff" value="${this.escape(l.signOff)}" />
        </label>
        <label>Signature
          <input type="text" id="ed-signature" name="ed-signature" value="${this.escape(l.signature)}" />
        </label>
        <label>Doorway Sign (Room 1 End)
          <input type="text" id="ed-doorway" name="ed-doorway" value="${this.escape(this.config.doorwayTitle)}" />
        </label>
        <button type="button" class="ctrl-btn highlight" id="save-letter-btn">Save & Preview Letter</button>
      </div>
    `;

    container.querySelector('#save-letter-btn')?.addEventListener('click', () => {
      this.config.letter.heading = (container.querySelector('#ed-heading') as HTMLInputElement).value;
      this.config.letter.salutation = (container.querySelector('#ed-salutation') as HTMLInputElement).value;
      this.config.letter.paragraphs = (container.querySelector('#ed-body') as HTMLTextAreaElement).value
        .split(/\n\s*\n/)
        .map((s) => s.trim())
        .filter(Boolean);
      this.config.letter.signOff = (container.querySelector('#ed-signoff') as HTMLInputElement).value;
      this.config.letter.signature = (container.querySelector('#ed-signature') as HTMLInputElement).value;
      this.config.doorwayTitle = (container.querySelector('#ed-doorway') as HTMLInputElement).value;
      saveMuseumConfig(this.config);
      this.callbacks.onConfigChanged(this.config);
      this.callbacks.onOpenLetter();
    });
  }

  private escape(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}
