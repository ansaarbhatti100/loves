import QRCode from 'qrcode';
import type { MuseumConfig } from '../config/museumConfig';

function insideHeart(nx: number, ny: number): boolean {
  // Normalized heart equation: (x^2 + y^2 - 1)^3 - x^2 * y^3 <= 0
  const x = nx;
  const y = -ny;
  const a = x * x + y * y - 1;
  return a * a * a - x * x * y * y * y <= 0;
}

export function renderHeartQrToCanvas(canvas: HTMLCanvasElement, url: string): void {
  const size = 640;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);

  const qr = QRCode.create(url || window.location.href, {
    errorCorrectionLevel: 'H',
  });
  const modules = qr.modules;
  const count = modules.size;

  // Rotate QR +135deg so its 3 finder corners nest into left lobe, right lobe & bottom V-tip
  const qrDisplaySize = 236;
  const cell = qrDisplaySize / count;
  const cx = size / 2;
  const cy = size / 2 + 24;
  const rotAngle = (3 * Math.PI) / 4;
  const cosA = Math.cos(rotAngle);
  const sinA = Math.sin(rotAngle);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotAngle);

  const gridRange = Math.ceil((size * 0.72) / cell);
  const quietHalf = qrDisplaySize / 2 + cell * 2.1;

  for (let gx = -gridRange; gx <= gridRange; gx++) {
    for (let gy = -gridRange; gy <= gridRange; gy++) {
      const px = gx * cell;
      const py = gy * cell;

      // Leave a clean white quiet zone around the real QR matrix so phones scan reliably
      if (Math.abs(px) < quietHalf && Math.abs(py) < quietHalf) {
        continue;
      }

      // Exact screen-space offset (upright heart)
      const dx = px * cosA - py * sinA;
      const dy = px * sinA + py * cosA;
      const nx = dx / 252;
      const ny = (dy + 34) / 242;

      if (insideHeart(nx, ny)) {
        const hash = Math.abs(Math.sin(gx * 12.9898 + gy * 78.233) * 43758.5453) % 1;
        if (hash > 0.42) {
          ctx.fillStyle = '#da2874';
          ctx.fillRect(px - cell * 0.48, py - cell * 0.48, cell * 0.96, cell * 0.96);
        }
      }
    }
  }

  // Draw the real scannable QR code at the heart's core
  const offset = -qrDisplaySize / 2;
  ctx.fillStyle = '#d8226f';
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (modules.get(r, c)) {
        ctx.fillRect(
          offset + c * cell,
          offset + r * cell,
          Math.ceil(cell),
          Math.ceil(cell)
        );
      }
    }
  }

  ctx.restore();
}

export class HeartQrModal {
  private readonly modal: HTMLElement;
  private config: MuseumConfig;

  constructor(modal: HTMLElement, config: MuseumConfig) {
    this.modal = modal;
    this.config = config;

    this.modal.addEventListener('click', (e) => {
      if (e.target === this.modal) this.close();
    });
  }

  public updateConfig(config: MuseumConfig): void {
    this.config = config;
  }

  public open(): void {
    const currentUrl = window.location.href;
    this.modal.innerHTML = `
      <div class="qr-dialog">
        <button type="button" class="qr-close" id="qr-close-btn" aria-label="Close QR Modal">✕</button>
        <h3>Shareable Heart QR Code</h3>
        <p class="qr-subtitle">
          Apna live Vercel / GitHub URL yahan daalein — phir PNG download karke WhatsApp par bhej dein!
        </p>

        <label class="qr-label">
          Website URL
          <input type="url" id="qr-url-input" value="${this.escape(currentUrl)}" placeholder="https://your-site.vercel.app" />
        </label>

        <div class="whatsapp-preview">
          <div class="wa-bubble">${this.escape(this.config.whatsappGreeting)}</div>
          <div class="wa-qr-card">
            <canvas id="heart-qr-canvas"></canvas>
          </div>
          <div class="wa-bubble">${this.escape(this.config.whatsappHint)}</div>
        </div>

        <div class="qr-actions">
          <button type="button" class="btn-primary" id="qr-download-btn">Download Heart QR PNG</button>
          <button type="button" class="btn-secondary" id="qr-copy-btn">Copy Link</button>
        </div>
      </div>
    `;

    this.modal.classList.remove('hidden');
    const canvas = this.modal.querySelector('#heart-qr-canvas') as HTMLCanvasElement;
    const urlInput = this.modal.querySelector('#qr-url-input') as HTMLInputElement;

    const refresh = () => renderHeartQrToCanvas(canvas, urlInput.value.trim() || window.location.href);
    refresh();
    urlInput.addEventListener('input', refresh);

    this.modal.querySelector('#qr-close-btn')?.addEventListener('click', () => this.close());

    this.modal.querySelector('#qr-download-btn')?.addEventListener('click', () => {
      const link = document.createElement('a');
      link.download = 'museum-of-us-heart-qr.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
    });

    const copyBtn = this.modal.querySelector('#qr-copy-btn') as HTMLButtonElement;
    copyBtn?.addEventListener('click', () => {
      void navigator.clipboard.writeText(urlInput.value.trim() || window.location.href).then(() => {
        copyBtn.textContent = 'Copied ✓';
        window.setTimeout(() => {
          copyBtn.textContent = 'Copy Link';
        }, 1800);
      });
    });
  }

  public close(): void {
    this.modal.classList.add('hidden');
  }

  private escape(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}
