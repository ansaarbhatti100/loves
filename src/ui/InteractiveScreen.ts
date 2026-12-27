import type { QuestionConfig } from '../config/museumConfig';
import type { ScreenScreenState } from '../scene/ProposalRoom';

function getCatSvg(happy: boolean): string {
  if (happy) {
    // Happy crying/hugging cat doodle matching video frame 00:23
    return `
      <svg class="cat-doodle" viewBox="0 0 120 90" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M26 76 C22 46, 32 22, 58 20 C84 18, 95 40, 92 76" stroke="#1f181c" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="#fff"/>
        <path d="M35 28 L29 10 L48 21" stroke="#1f181c" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round" fill="#fff"/>
        <path d="M71 21 L88 10 L83 29" stroke="#1f181c" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round" fill="#fff"/>
        <path d="M44 45 Q50 39 55 45" stroke="#1f181c" stroke-width="3.4" stroke-linecap="round"/>
        <path d="M65 45 Q71 39 76 45" stroke="#1f181c" stroke-width="3.4" stroke-linecap="round"/>
        <path d="M46 51 Q43 61 48 68" stroke="#6aaee6" stroke-width="3.5" stroke-linecap="round"/>
        <path d="M74 51 Q77 61 72 68" stroke="#6aaee6" stroke-width="3.5" stroke-linecap="round"/>
        <path d="M55 53 Q60 59 65 53" stroke="#1f181c" stroke-width="3.2" stroke-linecap="round"/>
        <ellipse cx="42" cy="51" rx="5" ry="3" fill="#f7a2b5" opacity="0.7"/>
        <ellipse cx="78" cy="51" rx="5" ry="3" fill="#f7a2b5" opacity="0.7"/>
      </svg>
    `;
  }

  // Cute sitting cat face doodle matching video frames 00:17–00:22
  return `
    <svg class="cat-doodle" viewBox="0 0 120 88" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M24 78 L28 32 L18 10 L44 24 Q60 19 76 24 L102 10 L92 32 L96 78" stroke="#1f181c" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="#fff"/>
      <circle cx="44" cy="48" r="5.5" fill="#1f181c"/>
      <circle cx="42.5" cy="46.2" r="1.6" fill="#fff"/>
      <circle cx="76" cy="48" r="5.5" fill="#1f181c"/>
      <circle cx="74.5" cy="46.2" r="1.6" fill="#fff"/>
      <ellipse cx="36" cy="55" rx="5" ry="3" fill="#f7a4b7" opacity="0.75"/>
      <ellipse cx="84" cy="55" rx="5" ry="3" fill="#f7a4b7" opacity="0.75"/>
      <path d="M53 54 Q56.5 60 60 55 Q63.5 60 67 54" stroke="#1f181c" stroke-width="3" stroke-linecap="round" fill="none"/>
    </svg>
  `;
}

export class InteractiveScreen {
  private readonly container: HTMLElement;
  private config: QuestionConfig;
  private noCount = 0;
  private accepted = false;
  private readonly onTextureSync: (state: ScreenScreenState) => void;
  private readonly onYesClick: () => void;
  private readonly onNoClick: (count: number) => void;
  private readonly onContinue: () => void;

  constructor(
    container: HTMLElement,
    config: QuestionConfig,
    callbacks: {
      onTextureSync: (state: ScreenScreenState) => void;
      onYesClick: () => void;
      onNoClick: (count: number) => void;
      onContinue: () => void;
    }
  ) {
    this.container = container;
    this.config = config;
    this.onTextureSync = callbacks.onTextureSync;
    this.onYesClick = callbacks.onYesClick;
    this.onNoClick = callbacks.onNoClick;
    this.onContinue = callbacks.onContinue;
    this.render();
  }

  public updateConfig(config: QuestionConfig): void {
    this.config = config;
    this.render();
  }

  public reset(): void {
    this.noCount = 0;
    this.accepted = false;
    this.render();
  }

  public setProjection(
    bounds: { left: number; top: number; width: number; height: number; visible: boolean },
    active: boolean
  ): void {
    if (!active || !bounds.visible || bounds.width < 120) {
      this.container.classList.add('hidden');
      return;
    }
    this.container.classList.remove('hidden');
    this.container.style.left = `${bounds.left}px`;
    this.container.style.top = `${bounds.top}px`;
    this.container.style.width = `${bounds.width}px`;
    this.container.style.height = `${bounds.height}px`;
    // Scale font & layout smoothly relative to the projected 3D frame width
    const scale = Math.max(0.45, Math.min(1.25, bounds.width / 640));
    this.container.style.setProperty('--screen-scale', scale.toFixed(3));
  }

  private getState(): ScreenScreenState {
    if (this.accepted) {
      return {
        phase: 'accepted',
        title: this.config.yesHeading,
        yesLabel: 'YES',
        noLabel: 'NO',
        noCount: this.noCount,
        subtext: this.config.yesSubtext,
        continueLabel: this.config.continueLabel,
      };
    }

    const title =
      this.noCount === 0
        ? this.config.prompt
        : this.config.noSteps[Math.min(this.noCount - 1, this.config.noSteps.length - 1)];

    return {
      phase: 'question',
      title,
      yesLabel: 'YES',
      noLabel: 'NO',
      noCount: this.noCount,
      subtext: '',
      continueLabel: this.config.continueLabel,
    };
  }

  private render(): void {
    const state = this.getState();
    this.onTextureSync(state);

    if (state.phase === 'accepted') {
      this.container.innerHTML = `
        <div class="proposal-card accepted">
          ${getCatSvg(true)}
          <h2 class="proposal-title">${this.escape(state.title)}</h2>
          <p class="proposal-subtext">${this.escape(state.subtext)}</p>
          <button type="button" class="btn-continue" id="screen-continue-btn">
            ${this.escape(state.continueLabel)}
          </button>
        </div>
      `;
      this.container.querySelector('#screen-continue-btn')?.addEventListener('click', () => {
        this.onContinue();
      });
      return;
    }

    const maxClicks = this.config.noSteps.length;
    const yesScaleX = 1 + this.noCount * 0.34;
    const yesScaleY = 1 + this.noCount * 0.16;
    const noScale = Math.max(0.32, 1 - this.noCount * 0.115);
    const noGone = this.noCount > maxClicks;

    this.container.innerHTML = `
      <div class="proposal-card">
        ${getCatSvg(false)}
        <h2 class="proposal-title">${this.escape(state.title)}</h2>
        <div class="proposal-actions">
          <button
            type="button"
            class="btn-yes"
            id="screen-yes-btn"
            style="padding: ${11 * yesScaleY}px ${28 * yesScaleX}px; font-size: ${Math.round(16 + this.noCount * 2.2)}px;"
          >
            YES
          </button>
          ${
            noGone
              ? ''
              : `<button
                  type="button"
                  class="btn-no"
                  id="screen-no-btn"
                  style="transform: scale(${noScale.toFixed(2)});"
                >
                  NO
                </button>`
          }
        </div>
      </div>
    `;

    this.container.querySelector('#screen-yes-btn')?.addEventListener('click', () => {
      this.accepted = true;
      this.render();
      this.onYesClick();
    });

    this.container.querySelector('#screen-no-btn')?.addEventListener('click', () => {
      this.noCount += 1;
      this.render();
      this.onNoClick(this.noCount);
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
