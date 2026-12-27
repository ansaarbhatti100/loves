import * as THREE from 'three';

interface CandleFlame {
  flame: THREE.Mesh;
  halo: THREE.Mesh;
  phase: number;
  baseY: number;
}

export interface ScreenScreenState {
  phase: 'question' | 'accepted';
  title: string;
  yesLabel: string;
  noLabel: string;
  noCount: number;
  subtext: string;
  continueLabel: string;
}

export class ProposalRoom {
  public readonly group = new THREE.Group();
  public readonly screenWidth = 5.8;
  public readonly screenHeight = 3.35;
  public readonly screenZ = -12.6;
  public readonly screenY = 2.4;
  public readonly deskEnvelopeMesh: THREE.Mesh;

  private readonly candles: CandleFlame[] = [];
  private readonly screenCanvas: HTMLCanvasElement;
  private readonly screenTexture: THREE.CanvasTexture;
  private readonly screenMesh: THREE.Mesh;
  private readonly flameGlowTex: THREE.Texture;

  constructor() {
    this.flameGlowTex = this.createGlowTexture();
    this.screenCanvas = document.createElement('canvas');
    this.screenCanvas.width = 1024;
    this.screenCanvas.height = 576;
    this.screenTexture = new THREE.CanvasTexture(this.screenCanvas);
    this.screenTexture.colorSpace = THREE.SRGBColorSpace;

    this.buildArchitecture();
    this.buildPetals();
    this.buildCandles();
    this.deskEnvelopeMesh = this.buildLetterDesk();
    this.screenMesh = this.buildCenterScreen();
    this.buildLighting();
  }

  private createGlowTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    grad.addColorStop(0, 'rgba(255, 240, 185, 0.95)');
    grad.addColorStop(0.32, 'rgba(255, 178, 82, 0.48)');
    grad.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(canvas);
  }

  private buildArchitecture(): void {
    const width = 14.5;
    const length = 24;
    const height = 5.6;
    const centerZ = -1.2;

    // Dark rose-wine marble floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(width, length),
      new THREE.MeshStandardMaterial({
        color: 0x3b1526,
        roughness: 0.45,
        metalness: 0.08,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, centerZ);
    floor.receiveShadow = true;
    this.group.add(floor);

    // Vibrant pink carpet runner down the aisle (matches video 00:15)
    const carpet = new THREE.Mesh(
      new THREE.BoxGeometry(3.6, 0.025, 21.5),
      new THREE.MeshStandardMaterial({ color: 0xe64d80, roughness: 0.85 })
    );
    carpet.position.set(0, 0.014, -0.8);
    carpet.receiveShadow = true;
    this.group.add(carpet);

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xc69e4c,
      roughness: 0.35,
      metalness: 0.65,
    });

    // Gold edge trim along the pink carpet
    [-1.83, 1.83].forEach((x) => {
      const border = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 21.5), goldMat);
      border.position.set(x, 0.015, -0.8);
      this.group.add(border);
    });

    // Burgundy walls
    const burgundyMat = new THREE.MeshStandardMaterial({ color: 0x520d30, roughness: 0.78 });
    const darkPanelMat = new THREE.MeshStandardMaterial({ color: 0x260917, roughness: 0.68 });

    const frontWall = new THREE.Mesh(new THREE.PlaneGeometry(width, height), burgundyMat);
    frontWall.position.set(0, height / 2, this.screenZ - 0.35);

    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(width, height), burgundyMat);
    backWall.rotation.y = Math.PI;
    backWall.position.set(0, height / 2, 10.8);

    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(length, height), burgundyMat);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-width / 2, height / 2, centerZ);

    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(length, height), burgundyMat);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(width / 2, height / 2, centerZ);

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(width, length),
      new THREE.MeshStandardMaterial({ color: 0x140d13, roughness: 0.9 })
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, height, centerZ);

    this.group.add(frontWall, backWall, leftWall, rightWall, ceiling);

    // Gold baseboards + dark wall alcove panels framed in gold (matching video 00:15-00:16)
    [-width / 2 + 0.04, width / 2 - 0.04].forEach((x) => {
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, length), goldMat);
      base.position.set(x, 0.12, centerZ);
      this.group.add(base);
    });

    const panelZs = [4.5, -2.5, -8.8];
    for (const pz of panelZs) {
      for (const side of [-1, 1]) {
        const px = side * (width / 2 - 0.06);
        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.6, 3.4), goldMat);
        frame.position.set(px, 2.35, pz);
        const panel = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3.4, 3.2), darkPanelMat);
        panel.position.set(px, 2.35, pz);
        this.group.add(frame, panel);
      }
    }

    // Overhead warm light strip above the main screen
    const topLightBar = new THREE.Mesh(
      new THREE.BoxGeometry(this.screenWidth + 0.8, 0.08, 0.16),
      new THREE.MeshBasicMaterial({ color: 0xffe4aa })
    );
    topLightBar.position.set(0, height - 0.12, this.screenZ + 0.1);
    this.group.add(topLightBar);
  }

  private buildPetals(): void {
    const count = 120;
    const geo = new THREE.CircleGeometry(0.07, 6);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
    });
    const inst = new THREE.InstancedMesh(geo, mat, count);
    const dummy = new THREE.Object3D();
    const palette = [
      new THREE.Color(0xffb5c8),
      new THREE.Color(0xf683a4),
      new THREE.Color(0xffdce6),
      new THREE.Color(0xd93864),
    ];

    for (let i = 0; i < count; i++) {
      // Deterministic pseudo-random distribution along the pink carpet
      const r1 = ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1;
      const r2 = ((Math.sin(i * 78.233) * 43758.5453) % 1 + 1) % 1;
      const r3 = ((Math.sin(i * 39.425) * 43758.5453) % 1 + 1) % 1;

      dummy.position.set((r1 - 0.5) * 3.2, 0.032 + (i % 3) * 0.002, 8.2 - r2 * 18.6);
      dummy.rotation.set(0, r3 * Math.PI * 2, 0);
      dummy.scale.set(0.8 + r1 * 0.7, 1, 0.6 + r3 * 0.5);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      inst.setColorAt(i, palette[i % palette.length]);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    this.group.add(inst);
  }

  private buildCandles(): void {
    const waxMat = new THREE.MeshStandardMaterial({
      color: 0xfff8ed,
      roughness: 0.6,
      emissive: 0x331d0c,
    });
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xffe49c });
    const haloMat = new THREE.SpriteMaterial({
      map: this.flameGlowTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const candleZs = [7.6, 5.1, 2.6, 0.1, -2.4, -4.9, -7.4, -9.8];
    candleZs.forEach((cz, idx) => {
      for (const side of [-1, 1]) {
        const cx = side * (2.15 + (idx % 2) * 0.16);
        const h = 0.28 + ((idx + (side > 0 ? 1 : 0)) % 3) * 0.11;

        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, h, 10), waxMat);
        body.position.set(cx, h / 2, cz);
        body.castShadow = true;
        this.group.add(body);

        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.11, 8), flameMat);
        flame.position.set(cx, h + 0.06, cz);
        this.group.add(flame);

        const sprite = new THREE.Sprite(haloMat);
        sprite.position.set(cx, h + 0.08, cz);
        sprite.scale.set(0.7, 0.7, 1);
        this.group.add(sprite);

        this.candles.push({
          flame,
          halo: sprite as unknown as THREE.Mesh,
          phase: idx * 1.3 + side,
          baseY: h + 0.06,
        });
      }
    });
  }

  private buildLetterDesk(): THREE.Mesh {
    const deskGroup = new THREE.Group();
    deskGroup.position.set(4.55, 0, -10.5);

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 0.96, 1.15),
      new THREE.MeshStandardMaterial({ color: 0xf4eee5, roughness: 0.7 })
    );
    body.position.y = 0.48;
    body.castShadow = true;
    body.receiveShadow = true;

    const topTrim = new THREE.Mesh(
      new THREE.BoxGeometry(2.42, 0.08, 1.24),
      new THREE.MeshStandardMaterial({ color: 0xc59d4a, roughness: 0.35, metalness: 0.6 })
    );
    topTrim.position.y = 0.98;

    // Cream envelope with crimson wax seal on top of the desk
    const envelope = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.025, 0.36),
      new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.55 })
    );
    envelope.position.set(-0.08, 1.035, 0.05);
    envelope.rotation.y = -0.18;
    envelope.userData = { isLetterDesk: true };

    const seal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.048, 0.014, 12),
      new THREE.MeshStandardMaterial({ color: 0xb01e3a, roughness: 0.4 })
    );
    seal.position.set(0, 0.018, 0.02);
    envelope.add(seal);

    deskGroup.add(body, topTrim, envelope);
    this.group.add(deskGroup);
    return envelope;
  }

  private buildCenterScreen(): THREE.Mesh {
    const goldFrame = new THREE.Mesh(
      new THREE.BoxGeometry(this.screenWidth + 0.28, this.screenHeight + 0.28, 0.14),
      new THREE.MeshStandardMaterial({
        color: 0xc8a04b,
        roughness: 0.32,
        metalness: 0.65,
      })
    );
    goldFrame.position.set(0, this.screenY, this.screenZ - 0.18);

    const screenMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(this.screenWidth, this.screenHeight),
      new THREE.MeshBasicMaterial({ map: this.screenTexture })
    );
    screenMesh.position.set(0, this.screenY, this.screenZ - 0.08);
    this.group.add(goldFrame, screenMesh);
    return screenMesh;
  }

  /**
   * Renders the current screen state onto the 3D wall screen texture so it looks
   * completely integrated in 3D space even before/after zooming in.
   */
  public drawScreenTexture(state: ScreenScreenState): void {
    const ctx = this.screenCanvas.getContext('2d')!;
    const w = this.screenCanvas.width;
    const h = this.screenCanvas.height;

    ctx.fillStyle = '#fff3f6';
    ctx.fillRect(0, 0, w, h);

    // Cute line-art cat doodle
    ctx.save();
    ctx.translate(w / 2, h * 0.24);
    ctx.strokeStyle = '#1d181b';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    ctx.beginPath();
    ctx.moveTo(-48, 22);
    ctx.lineTo(-42, -32);
    ctx.lineTo(-16, -10);
    ctx.lineTo(16, -10);
    ctx.lineTo(42, -32);
    ctx.lineTo(48, 22);
    ctx.stroke();

    // Eyes & little ":3" mouth
    ctx.fillStyle = '#1d181b';
    ctx.beginPath();
    ctx.arc(-20, 6, 7, 0, Math.PI * 2);
    ctx.arc(20, 6, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(-5, 16, 6, 0, Math.PI);
    ctx.arc(5, 16, 6, 0, Math.PI);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#2c1721';
    ctx.font = '600 42px "DM Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.title, w / 2, h * 0.48);

    if (state.phase === 'question') {
      const yesScale = 1 + state.noCount * 0.28;
      const noScale = Math.max(0.32, 1 - state.noCount * 0.11);

      const yesW = 165 * yesScale;
      const yesH = 66 * (1 + state.noCount * 0.14);
      const noW = 165 * noScale;
      const noH = 66 * noScale;

      const gap = 36;
      const totalW = yesW + gap + noW;
      const yesX = w / 2 - totalW / 2;
      const noX = yesX + yesW + gap;
      const centerY = h * 0.68;

      ctx.fillStyle = '#68c894';
      ctx.beginPath();
      ctx.roundRect(yesX, centerY - yesH / 2, yesW, yesH, 14);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 ${Math.round(28 + state.noCount * 3)}px "DM Sans", sans-serif`;
      ctx.fillText(state.yesLabel, yesX + yesW / 2, centerY + 10);

      ctx.fillStyle = '#e25c5c';
      ctx.beginPath();
      ctx.roundRect(noX, centerY - noH / 2, noW, noH, 12);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 ${Math.max(12, Math.round(28 * noScale))}px "DM Sans", sans-serif`;
      ctx.fillText(state.noLabel, noX + noW / 2, centerY + Math.max(4, Math.round(10 * noScale)));
    } else {
      ctx.fillStyle = '#735763';
      ctx.font = '400 22px "DM Sans", sans-serif';
      ctx.fillText(state.subtext, w / 2, h * 0.56);

      ctx.fillStyle = '#7d1e3e';
      ctx.beginPath();
      ctx.roundRect(w / 2 - 115, h * 0.65, 230, 60, 12);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 24px "DM Sans", sans-serif';
      ctx.fillText(state.continueLabel, w / 2, h * 0.65 + 39);
    }

    this.screenTexture.needsUpdate = true;
  }

  /**
   * Projects the 3D screen's rectangle into normalized viewport pixels so the
   * HTML interactive overlay fits snugly inside the 3D gold frame.
   */
  public getScreenViewportBounds(
    camera: THREE.Camera,
    viewportW: number,
    viewportH: number
  ): { left: number; top: number; width: number; height: number; visible: boolean } {
    this.screenMesh.updateMatrixWorld();
    const hw = this.screenWidth / 2;
    const hh = this.screenHeight / 2;
    const topLeft = new THREE.Vector3(-hw, hh, 0).applyMatrix4(this.screenMesh.matrixWorld);
    const bottomRight = new THREE.Vector3(hw, -hh, 0).applyMatrix4(this.screenMesh.matrixWorld);

    topLeft.project(camera);
    bottomRight.project(camera);

    const visible = topLeft.z < 1 && bottomRight.z < 1;
    const x1 = ((topLeft.x + 1) / 2) * viewportW;
    const y1 = ((-topLeft.y + 1) / 2) * viewportH;
    const x2 = ((bottomRight.x + 1) / 2) * viewportW;
    const y2 = ((-bottomRight.y + 1) / 2) * viewportH;

    return {
      left: x1,
      top: y1,
      width: Math.max(0, x2 - x1),
      height: Math.max(0, y2 - y1),
      visible,
    };
  }

  public getDeskPromptScreenPos(
    camera: THREE.Camera,
    viewportW: number,
    viewportH: number
  ): { x: number; y: number; visible: boolean } {
    const p = new THREE.Vector3(4.55, 2.02, -10.5);
    p.project(camera);
    const visible = p.z < 1 && p.x > -0.95 && p.x < 0.96 && p.y > -0.95 && p.y < 0.95;
    return {
      x: ((p.x + 1) / 2) * viewportW,
      y: ((-p.y + 1) / 2) * viewportH,
      visible,
    };
  }

  private buildLighting(): void {
    const hemi = new THREE.HemisphereLight(0xffdae3, 0x3b1224, 1.15);
    this.group.add(hemi);

    const aisleLight = new THREE.PointLight(0xffcca0, 20, 26, 1.3);
    aisleLight.position.set(0, 4.4, -1.5);
    aisleLight.castShadow = true;
    aisleLight.shadow.mapSize.set(1024, 1024);

    const screenWarmLight = new THREE.PointLight(0xffe0c4, 24, 22, 1.3);
    screenWarmLight.position.set(0, 4.5, -10.0);

    this.group.add(aisleLight, screenWarmLight);
  }

  public update(time: number): void {
    for (const c of this.candles) {
      const flicker =
        1 +
        Math.sin(time * 7.5 + c.phase) * 0.08 +
        Math.cos(time * 13.1 + c.phase * 2) * 0.05;
      c.flame.scale.set(1, flicker, 1);
      c.flame.position.y = c.baseY + (flicker - 1) * 0.04;
      c.halo.scale.set(0.65 * flicker, 0.65 * flicker, 1);
    }
  }
}
