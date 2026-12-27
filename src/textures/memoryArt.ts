import * as THREE from 'three';
import type { MemoryFrameConfig } from '../config/museumConfig';

/**
 * Auto-discovers any custom photos placed inside src/assets/photos/
 * Named e.g. 1.jpg, 2.png, frame-l3.jpg, photo-1.webp, etc.
 */
const bundledPhotos = import.meta.glob('../assets/photos/*.{jpg,jpeg,png,webp,avif}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

export function findBundledPhotoUrl(frame: MemoryFrameConfig, index: number): string | undefined {
  const keys = Object.keys(bundledPhotos);
  if (keys.length === 0) return undefined;
  const num = index + 1;
  const match = keys.find((k) => {
    const lower = k.toLowerCase();
    return (
      lower.includes(`/${frame.id}.`) ||
      lower.includes(`/photo-${num}.`) ||
      lower.includes(`/${num}.`)
    );
  });
  return match ? bundledPhotos[match] : undefined;
}

function drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.35);
  ctx.bezierCurveTo(-size * 0.5, -size * 0.25, -size, size * 0.2, 0, size);
  ctx.bezierCurveTo(size, size * 0.2, size * 0.5, -size * 0.25, 0, size * 0.35);
  ctx.fill();
  ctx.restore();
}

function drawSoftCoupleSilhouettes(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  variant: MemoryFrameConfig['theme']
) {
  if (variant === 'selfie') {
    // Cozy close-up dual portrait inspired by the wide entrance frame
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#f3ded2');
    bg.addColorStop(0.55, '#e8c4b8');
    bg.addColorStop(1, '#d39f9a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle bokeh light circles
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = `rgba(255,250,244,${0.12 + (i % 4) * 0.06})`;
      ctx.beginPath();
      ctx.arc((i * 197) % w, (i * 131) % h, 28 + (i % 5) * 18, 0, Math.PI * 2);
      ctx.fill();
    }

    // Boy portrait (left)
    ctx.fillStyle = '#201e24';
    ctx.beginPath();
    ctx.ellipse(w * 0.35, h * 0.92, w * 0.2, h * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2cbb8';
    ctx.beginPath();
    ctx.ellipse(w * 0.36, h * 0.5, w * 0.12, h * 0.22, -0.06, 0, Math.PI * 2);
    ctx.fill();
    // Hair
    ctx.fillStyle = '#1b181d';
    ctx.beginPath();
    ctx.ellipse(w * 0.35, h * 0.35, w * 0.135, h * 0.13, -0.1, 0, Math.PI * 2);
    ctx.fill();
    // Smile & eyes
    ctx.fillStyle = '#2b1e1f';
    ctx.beginPath();
    ctx.arc(w * 0.32, h * 0.49, 7, 0, Math.PI * 2);
    ctx.arc(w * 0.4, h * 0.48, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#994c4c';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(w * 0.36, h * 0.55, 16, 0.15, Math.PI - 0.15);
    ctx.stroke();

    // Girl portrait (right, leaning in warmly)
    ctx.fillStyle = '#dcd4cc';
    ctx.beginPath();
    ctx.ellipse(w * 0.65, h * 0.94, w * 0.22, h * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    // Pink hair behind
    ctx.fillStyle = '#d1788c';
    ctx.beginPath();
    ctx.ellipse(w * 0.64, h * 0.52, w * 0.18, h * 0.3, 0.12, 0, Math.PI * 2);
    ctx.fill();
    // Face
    ctx.fillStyle = '#f8d8c8';
    ctx.beginPath();
    ctx.ellipse(w * 0.62, h * 0.5, w * 0.125, h * 0.21, 0.08, 0, Math.PI * 2);
    ctx.fill();
    // Hair fringe
    ctx.fillStyle = '#cc6f85';
    ctx.beginPath();
    ctx.ellipse(w * 0.62, h * 0.34, w * 0.135, h * 0.11, 0.08, Math.PI, Math.PI * 2);
    ctx.fill();
    // Rosy cheeks & happy smile
    ctx.fillStyle = 'rgba(235, 118, 130, 0.35)';
    ctx.beginPath();
    ctx.arc(w * 0.56, h * 0.54, 15, 0, Math.PI * 2);
    ctx.arc(w * 0.67, h * 0.55, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2b1e1f';
    ctx.beginPath();
    ctx.arc(w * 0.58, h * 0.48, 7, 0, Math.PI * 2);
    ctx.arc(w * 0.66, h * 0.49, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#a84452';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(w * 0.62, h * 0.54, 18, 0.1, Math.PI - 0.1);
    ctx.stroke();

    drawHeart(ctx, w * 0.5, h * 0.18, 22, 'rgba(182, 54, 88, 0.55)');
    return;
  }

  if (variant === 'chaos') {
    // Sunny adventure with matching straw hats ("Partners in Chaos")
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#88c9e8');
    sky.addColorStop(0.65, '#f6dfc2');
    sky.addColorStop(1, '#e8b698');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Sun glow
    ctx.fillStyle = 'rgba(255, 245, 200, 0.6)';
    ctx.beginPath();
    ctx.arc(w * 0.78, h * 0.2, 85, 0, Math.PI * 2);
    ctx.fill();

    // Two joyful characters with straw hats
    const drawHattedPerson = (cx: number, cy: number, hatTilt: number, shirt: string, hair: string) => {
      ctx.save();
      ctx.translate(cx, cy);
      // Shoulders
      ctx.fillStyle = shirt;
      ctx.beginPath();
      ctx.ellipse(0, h * 0.28, w * 0.15, h * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      // Hair back
      ctx.fillStyle = hair;
      ctx.beginPath();
      ctx.ellipse(0, 18, w * 0.11, h * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();
      // Face
      ctx.fillStyle = '#f5cfb9';
      ctx.beginPath();
      ctx.ellipse(0, 0, w * 0.095, h * 0.115, 0, 0, Math.PI * 2);
      ctx.fill();
      // Straw hat brim + crown
      ctx.save();
      ctx.rotate(hatTilt);
      ctx.fillStyle = '#dfb577';
      ctx.beginPath();
      ctx.ellipse(0, -h * 0.085, w * 0.19, h * 0.05, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c89b58';
      ctx.beginPath();
      ctx.ellipse(0, -h * 0.125, w * 0.1, h * 0.055, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // Laughing eyes + big smile
      ctx.strokeStyle = '#2d2122';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(-26, -12, 10, Math.PI, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(26, -12, 10, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = '#9f3b49';
      ctx.beginPath();
      ctx.arc(0, 22, 20, 0, Math.PI);
      ctx.fill();
      ctx.restore();
    };

    drawHattedPerson(w * 0.34, h * 0.56, -0.18, '#28272c', '#c87084');
    drawHattedPerson(w * 0.66, h * 0.52, 0.14, '#f4efe8', '#1d1b20');
    return;
  }

  // Generic warm romantic scene templates tailored per theme
  const palettes: Record<string, [string, string, string]> = {
    coffee: ['#3e202b', '#b86f68', '#f6d5ba'],
    moonlight: ['#0e1329', '#2b2450', '#d192a8'],
    sunset: ['#5a1c3f', '#d46a6c', '#ffd39b'],
    umbrella: ['#1d2438', '#48597a', '#f2a49c'],
    picnic: ['#7c9d78', '#f3e1bf', '#e27d8b'],
    lanterns: ['#151126', '#4a1d42', '#ffbb6b'],
  };
  const [c1, c2, c3] = palettes[variant] ?? palettes.sunset;
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, c1);
  g.addColorStop(0.55, c2);
  g.addColorStop(1, c3);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Stars or glowing lanterns/sparkles
  for (let i = 0; i < 24; i++) {
    const sx = ((i * 173) % (w - 80)) + 40;
    const sy = ((i * 97) % (h * 0.55)) + 30;
    ctx.fillStyle = variant === 'lanterns' ? 'rgba(255, 200, 110, 0.78)' : 'rgba(255, 248, 240, 0.65)';
    ctx.beginPath();
    if (variant === 'lanterns') {
      ctx.roundRect(sx - 8, sy - 11, 16, 22, 4);
    } else {
      ctx.arc(sx, sy, 2 + (i % 4), 0, Math.PI * 2);
    }
    ctx.fill();
  }

  if (variant === 'moonlight' || variant === 'lanterns') {
    // Full moon / glow
    ctx.fillStyle = 'rgba(255, 246, 225, 0.9)';
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.28, 66, 0, Math.PI * 2);
    ctx.fill();
  }

  if (variant === 'umbrella') {
    // Red umbrella canopy over silhouettes
    ctx.fillStyle = '#b92b49';
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.54, 150, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = '#ffd5d0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.54);
    ctx.lineTo(w * 0.5, h * 0.8);
    ctx.stroke();
  }

  // Holding-hands couple silhouettes in foreground
  const sillColor = variant === 'picnic' ? '#4f2433' : '#1b1019';
  ctx.fillStyle = sillColor;
  // Boy silhouette
  ctx.beginPath();
  ctx.arc(w * 0.43, h * 0.64, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(w * 0.39, h * 0.68, w * 0.08, h * 0.28, 16);
  ctx.fill();
  // Girl silhouette
  ctx.beginPath();
  ctx.arc(w * 0.57, h * 0.66, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(w * 0.53, h * 0.7, w * 0.08, h * 0.26, 16);
  ctx.fill();
  // Joined arms
  ctx.strokeStyle = sillColor;
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(w * 0.46, h * 0.75);
  ctx.lineTo(w * 0.54, h * 0.76);
  ctx.stroke();

  drawHeart(ctx, w * 0.5, h * 0.55, 16, 'rgba(255, 224, 232, 0.85)');
}

export function createIllustratedMemoryTexture(frame: MemoryFrameConfig): THREE.CanvasTexture {
  const aspect = frame.width / frame.height;
  const w = aspect >= 1.2 ? 1024 : 768;
  const h = Math.round(w / aspect);

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  drawSoftCoupleSilhouettes(ctx, w, h, frame.theme);

  // Subtle cream gallery mat border
  ctx.strokeStyle = 'rgba(252, 246, 238, 0.85)';
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, w - 18, h - 18);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function loadMemoryTexture(
  frame: MemoryFrameConfig,
  index: number,
  onReady: (tex: THREE.Texture) => void
): THREE.Texture {
  const fallback = createIllustratedMemoryTexture(frame);
  const url = frame.imageUrl || findBundledPhotoUrl(frame, index);
  if (!url) return fallback;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    // Center-crop ("cover") onto an offscreen canvas matching the frame aspect ratio
    const targetAspect = frame.width / frame.height;
    const outW = targetAspect >= 1.1 ? 1024 : 768;
    const outH = Math.round(outW / targetAspect);

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d')!;

    const srcAspect = img.naturalWidth / img.naturalHeight;
    let sx = 0;
    let sy = 0;
    let sw = img.naturalWidth;
    let sh = img.naturalHeight;

    if (srcAspect > targetAspect) {
      sw = img.naturalHeight * targetAspect;
      sx = (img.naturalWidth - sw) / 2;
    } else if (srcAspect < targetAspect) {
      sh = img.naturalWidth / targetAspect;
      sy = (img.naturalHeight - sh) / 2;
    }

    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    onReady(tex);
  };
  img.src = url;
  return fallback;
}
