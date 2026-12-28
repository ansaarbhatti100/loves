import * as THREE from 'three';
import bouquetUrl from '../assets/characters/bouquet.png';
import boyBackUrl from '../assets/characters/boy-back.png';
import boyFrontUrl from '../assets/characters/boy-front.png';
import boyKneelUrl from '../assets/characters/boy-kneel.png';
import girlBackUrl from '../assets/characters/girl-back.png';
import girlBouquetUrl from '../assets/characters/girl-bouquet.png';
import girlCleanUrl from '../assets/characters/girl-clean.png';

export type CharacterPose = 'idle' | 'kneel' | 'receive' | 'stand_together' | 'walk';

const texLoader = new THREE.TextureLoader();

function loadSpriteTexture(url: string): THREE.Texture {
  const tex = texLoader.load(url);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createContactShadow(width = 0.85): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(26, 12, 18, 0.34)');
  grad.addColorStop(0.55, 'rgba(26, 12, 18, 0.14)');
  grad.addColorStop(1, 'rgba(26, 12, 18, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, width * 0.72), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.012;
  return mesh;
}

function createSpriteCard(url: string, width: number, height: number): THREE.Mesh {
  const tex = loadSpriteTexture(url);
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    emissiveMap: tex,
    emissive: 0xffffff,
    emissiveIntensity: 0.62,
    roughness: 0.9,
    metalness: 0.0,
    alphaTest: 0.38,
    transparent: false,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
  mesh.position.y = height * 0.5;
  mesh.castShadow = true;
  mesh.customDepthMaterial = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: tex,
    alphaTest: 0.38,
  });
  return mesh;
}

export class CoupleCharacters {
  public readonly group = new THREE.Group();
  public readonly boy = new THREE.Group();
  public readonly girl = new THREE.Group();

  private readonly boyPivot = new THREE.Group();
  private readonly girlPivot = new THREE.Group();

  private readonly boyFrontCard: THREE.Mesh;
  private readonly boyKneelCard: THREE.Mesh;
  private readonly boyBackCard: THREE.Mesh;

  private readonly girlCleanCard: THREE.Mesh;
  private readonly girlBouquetCard: THREE.Mesh;
  private readonly girlBackCard: THREE.Mesh;
  private readonly girlBackBouquet: THREE.Mesh;

  private boyHasKneelPose = false;
  private girlHasBouquet = false;
  private forceFrontDuringCutscene = false;
  private walkClock = 0;

  private readonly worldPos = new THREE.Vector3();
  private readonly forwardVec = new THREE.Vector3();
  private readonly toCamVec = new THREE.Vector3();

  constructor() {
    // Boy sprites matching exact reference image dimensions
    this.boy.add(createContactShadow(0.75));
    this.boyFrontCard = createSpriteCard(boyFrontUrl, 0.524, 1.74);
    this.boyKneelCard = createSpriteCard(boyKneelUrl, 0.863, 1.3);
    this.boyKneelCard.position.x = 0.08;
    this.boyBackCard = createSpriteCard(boyBackUrl, 0.52, 1.74);
    this.boyKneelCard.visible = false;
    this.boyBackCard.visible = false;
    this.boyPivot.add(this.boyFrontCard, this.boyKneelCard, this.boyBackCard);
    this.boy.add(this.boyPivot);

    // Girl sprites matching exact reference image dimensions
    this.girl.add(createContactShadow(0.72));
    this.girlCleanCard = createSpriteCard(girlCleanUrl, 0.528, 1.64);
    this.girlBouquetCard = createSpriteCard(girlBouquetUrl, 0.516, 1.64);
    this.girlBackCard = createSpriteCard(girlBackUrl, 0.478, 1.64);
    this.girlBouquetCard.visible = false;
    this.girlBackCard.visible = false;

    // Exact rose bouquet carried in Girl's right hand when walking away (visible from behind!)
    this.girlBackBouquet = createSpriteCard(bouquetUrl, 0.31, 0.34);
    this.girlBackBouquet.position.set(0.19, 1.06, -0.02);
    this.girlBackBouquet.rotation.z = -0.22;
    this.girlBackBouquet.visible = false;

    this.girlPivot.add(
      this.girlCleanCard,
      this.girlBouquetCard,
      this.girlBackCard,
      this.girlBackBouquet
    );
    this.girl.add(this.girlPivot);

    this.group.add(this.boy, this.girl);
  }

  public setBouquetHolder(holder: 'boy' | 'girl' | 'none'): void {
    this.girlHasBouquet = holder === 'girl';
  }

  /**
   * Keeps 2.5D character cards smoothly Y-billboarded toward the camera (zero flat edge
   * disappearance) and switches cleanly between Front, Kneeling, and Back poses.
   */
  public updateCameraFacing(camera: THREE.Camera): void {
    const updateCharacter = (
      charRoot: THREE.Group,
      pivot: THREE.Group,
      isBoy: boolean
    ) => {
      charRoot.getWorldPosition(this.worldPos);
      const dx = camera.position.x - this.worldPos.x;
      const dz = camera.position.z - this.worldPos.z;
      const worldYawToCam = Math.atan2(dx, dz);
      pivot.rotation.y = worldYawToCam - charRoot.rotation.y;

      this.forwardVec.set(Math.sin(charRoot.rotation.y), 0, Math.cos(charRoot.rotation.y));
      this.toCamVec.set(dx, 0, dz).normalize();
      const showFront = this.forceFrontDuringCutscene || this.forwardVec.dot(this.toCamVec) >= 0.08;

      if (isBoy) {
        if (this.boyHasKneelPose) {
          this.boyFrontCard.visible = false;
          this.boyKneelCard.visible = true;
          this.boyBackCard.visible = false;
        } else {
          this.boyFrontCard.visible = showFront;
          this.boyKneelCard.visible = false;
          this.boyBackCard.visible = !showFront;
        }
      } else {
        if (showFront) {
          this.girlCleanCard.visible = !this.girlHasBouquet;
          this.girlBouquetCard.visible = this.girlHasBouquet;
          this.girlBackCard.visible = false;
          this.girlBackBouquet.visible = false;
        } else {
          this.girlCleanCard.visible = false;
          this.girlBouquetCard.visible = false;
          this.girlBackCard.visible = true;
          this.girlBackBouquet.visible = this.girlHasBouquet;
        }
      }
    };

    updateCharacter(this.boy, this.boyPivot, true);
    updateCharacter(this.girl, this.girlPivot, false);
  }

  public applyCutscenePose(options: {
    kneelAmount: number;
    offerAmount: number;
    girlReachAmount: number;
    holdHandsAmount: number;
    time: number;
  }): void {
    const { kneelAmount, girlReachAmount, holdHandsAmount, time } = options;

    this.forceFrontDuringCutscene = holdHandsAmount < 0.45;
    this.boyHasKneelPose = kneelAmount > 0.32;

    const breathBoy = 1 + Math.sin(time * 2.3) * 0.006;
    const breathGirl = 1 + Math.sin(time * 2.3 + 1.1) * 0.006;

    this.boyPivot.position.y = 0;
    this.boyPivot.rotation.z = THREE.MathUtils.lerp(0, -0.025, kneelAmount * (1 - holdHandsAmount));
    this.boyPivot.scale.set(1, breathBoy, 1);

    // Girl gently leans forward slightly when accepting bouquet
    this.girlPivot.position.y = 0;
    this.girlPivot.rotation.z = THREE.MathUtils.lerp(0, 0.04, girlReachAmount * (1 - holdHandsAmount));
    this.girlPivot.scale.set(1, breathGirl, 1);
  }

  public applyWalkCycle(
    dt: number,
    speedRatio: number,
    holdingBouquet = true,
    keepFront = false
  ): void {
    this.forceFrontDuringCutscene = keepFront;
    this.boyHasKneelPose = false;
    this.girlHasBouquet = holdingBouquet;

    const active = speedRatio > 0.03;
    if (active) {
      this.walkClock += dt * (5.6 + speedRatio * 2.0);
    } else {
      this.walkClock += dt * 1.8;
    }

    const amp = active ? Math.min(1, speedRatio) : 0;

    // Lively 2.5D step bounce + gentle alternating walk sway
    const boyStep = Math.abs(Math.sin(this.walkClock));
    const boySway = Math.cos(this.walkClock);
    this.boyPivot.position.y = boyStep * 0.042 * amp;
    this.boyPivot.rotation.z = boySway * 0.028 * amp;
    this.boyPivot.scale.set(1, 1 + (active ? boyStep * 0.014 : Math.sin(this.walkClock) * 0.006), 1);

    const girlStep = Math.abs(Math.sin(this.walkClock + 0.55));
    const girlSway = Math.cos(this.walkClock + 0.55);
    this.girlPivot.position.y = girlStep * 0.038 * amp;
    this.girlPivot.rotation.z = girlSway * 0.026 * amp;
    this.girlPivot.scale.set(1, 1 + (active ? girlStep * 0.014 : Math.sin(this.walkClock + 1) * 0.006), 1);
  }
}
