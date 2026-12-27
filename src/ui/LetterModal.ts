import type { LetterConfig } from '../config/museumConfig';

export class LetterModal {
  private readonly backdrop: HTMLElement;
  private config: LetterConfig;
  private readonly onHeartBurst: () => void;

  constructor(backdrop: HTMLElement, config: LetterConfig, onHeartBurst: () => void) {
    this.backdrop = backdrop;
    this.config = config;
    this.onHeartBurst = onHeartBurst;

    this.backdrop.addEventListener('click', (e) => {
      if (e.target === this.backdrop) {
        this.close();
      }
    });
  }

  public updateConfig(config: LetterConfig): void {
    this.config = config;
    if (!this.backdrop.classList.contains('hidden')) {
      this.render();
    }
  }

  public open(): void {
    this.render();
    this.backdrop.classList.remove('hidden');
    requestAnimationFrame(() => {
      this.backdrop.classList.add('open');
    });
  }

  public close(): void {
    this.backdrop.classList.remove('open');
    window.setTimeout(() => {
      this.backdrop.classList.add('hidden');
    }, 240);
  }

  private render(): void {
    const l = this.config;
    const paragraphsHtml = l.paragraphs
      .map((p) => `<p class="letter-paragraph">${this.escape(p)}</p>`)
      .join('');

    this.backdrop.innerHTML = `
      <article class="letter-card">
        <button type="button" class="letter-close" id="letter-close-btn" aria-label="Close letter">✕</button>
        <header class="letter-header">
          <div class="monogram-badge" aria-hidden="true">
            <span>M</span>
            <span class="monogram-u">U</span>
          </div>
          <div class="letter-meta">
            <div class="letter-org">${this.escape(l.organization)}</div>
            <div class="letter-issue">${this.escape(l.issueNumber)}</div>
          </div>
        </header>

        <div class="letter-divider"></div>

        <div class="letter-eyebrow">${this.escape(l.eyebrow)}</div>
        <h1 class="letter-heading" id="letter-heading">${this.escape(l.heading)}</h1>

        <div class="letter-body">
          <p class="letter-salutation">${this.escape(l.salutation)}</p>
          ${paragraphsHtml}
          <p class="letter-signoff">${this.escape(l.signOff)}</p>
        </div>

        <footer class="letter-footer">
          <div class="letter-signature">${this.escape(l.signature)}</div>
          <button type="button" class="letter-heart-btn" id="letter-heart-btn" title="Send Love">
            ♡
          </button>
        </footer>
      </article>
    `;

    this.backdrop.querySelector('#letter-close-btn')?.addEventListener('click', () => this.close());
    this.backdrop.querySelector('#letter-heart-btn')?.addEventListener('click', () => {
      this.onHeartBurst();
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
