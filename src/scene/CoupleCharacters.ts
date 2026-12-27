import * as THREE from 'three';

export type CharacterPose = 'idle' | 'kneel' | 'receive' | 'stand_together' | 'walk';

interface LimbRig {
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  pelvis: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  bouquetMount: THREE.Group;
}

function createContactShadow(): THREE.Mesh {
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
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.012;
  return mesh;
}

export function createRoseBouquet(): THREE.Group {
  const bouquet = new THREE.Group();

  // Cream paper wrap cone
  const wrapMat = new THREE.MeshStandardMaterial({
    color: 0xf7efe6,
    roughness: 0.72,
  });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 12, 1, true), wrapMat);
  cone.rotation.x = Math.PI;
  cone.position.y = 0.17;
  cone.castShadow = true;
  bouquet.add(cone);

  // Inner wrap sheet back flair
  const backSheet = new THREE.Mesh(new THREE.ConeGeometry(0.155, 0.24, 10), wrapMat);
  backSheet.rotation.x = Math.PI;
  backSheet.position.set(0, 0.23, -0.02);
  bouquet.add(backSheet);

  // Burgundy ribbon around stem
  const ribbonMat = new THREE.MeshStandardMaterial({ color: 0x7b1836, roughness: 0.45 });
  const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.013, 8, 16), ribbonMat);
  ribbon.rotation.x = Math.PI / 2;
  ribbon.position.y = 0.14;
  bouquet.add(ribbon);

  // Green leaves
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f6336, roughness: 0.65 });
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), leafMat);
    leaf.scale.set(1.3, 0.25, 0.75);
    leaf.position.set(Math.cos(angle) * 0.1, 0.31, Math.sin(angle) * 0.1);
    leaf.rotation.y = -angle;
    leaf.rotation.z = 0.35;
    bouquet.add(leaf);
  }

  // Cluster of red roses
  const roseMat = new THREE.MeshStandardMaterial({
    color: 0xc81c38,
    roughness: 0.48,
    emissive: 0x2a030a,
  });
  const innerRoseMat = new THREE.MeshStandardMaterial({
    color: 0xa2102a,
    roughness: 0.45,
  });
  const roseOffsets: Array<[number, number, number, number]> = [
    [0, 0.38, 0, 0.056],
    [-0.065, 0.35, 0.045, 0.048],
    [0.065, 0.35, 0.045, 0.048],
    [-0.065, 0.34, -0.05, 0.048],
    [0.065, 0.34, -0.05, 0.048],
    [0, 0.36, 0.075, 0.047],
    [0, 0.36, -0.07, 0.047],
  ];
  roseOffsets.forEach(([x, y, z, r], idx) => {
    const rose = new THREE.Mesh(
      new THREE.DodecahedronGeometry(r, 1),
      idx % 2 === 0 ? roseMat : innerRoseMat
    );
    rose.position.set(x, y, z);
    rose.castShadow = true;
    bouquet.add(rose);
  });

  return bouquet;
}

function buildHumanRig(options: {
  skinColor: number;
  topColor: number;
  pantsColor: number;
  hairColor: number;
  isGirl: boolean;
  scale: number;
}): { root: THREE.Group; rig: LimbRig } {
  const root = new THREE.Group();
  root.scale.setScalar(options.scale);
  root.add(createContactShadow());

  const skinMat = new THREE.MeshStandardMaterial({ color: options.skinColor, roughness: 0.65 });
  const topMat = new THREE.MeshStandardMaterial({ color: options.topColor, roughness: 0.72 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: options.pantsColor, roughness: 0.82 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf7f5f2, roughness: 0.55 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0xe2ded8, roughness: 0.7 });
  const hairMat = new THREE.MeshStandardMaterial({ color: options.hairColor, roughness: 0.62 });

  const pelvis = new THREE.Group();
  pelvis.position.y = 0.92;
  root.add(pelvis);

  // Pelvis / hips block
  const hips = new THREE.Mesh(
    new THREE.CylinderGeometry(0.145, 0.155, 0.16, 12),
    pantsMat
  );
  hips.scale.set(1.08, 1, 0.76);
  hips.castShadow = true;
  pelvis.add(hips);

  // Torso
  const torso = new THREE.Group();
  torso.position.y = 0.08;
  pelvis.add(torso);

  const chest = new THREE.Mesh(
    new THREE.CylinderGeometry(
      options.isGirl ? 0.142 : 0.168,
      options.isGirl ? 0.122 : 0.145,
      0.44,
      14
    ),
    topMat
  );
  chest.scale.set(1.08, 1, 0.72);
  chest.position.y = 0.23;
  chest.castShadow = true;
  torso.add(chest);

  // Shirt collar or sweater neckline
  if (!options.isGirl) {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.018, 8, 14), topMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.44;
    torso.add(collar);

    // Black crossbody bag strap & side pouch (seen clearly in the video)
    const bagMat = new THREE.MeshStandardMaterial({ color: 0x17171a, roughness: 0.55 });
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.56, 0.23), bagMat);
    strap.position.set(0.01, 0.22, 0);
    strap.rotation.z = 0.55;
    torso.add(strap);

    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.15, 0.08), bagMat);
    pouch.position.set(-0.18, 0.02, -0.02);
    pouch.rotation.z = 0.1;
    pouch.castShadow = true;
    torso.add(pouch);
  } else {
    // Subtle dark crossbody/belt waist accent
    const beltMat = new THREE.MeshStandardMaterial({ color: 0x262936, roughness: 0.7 });
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.135, 0.04, 12), beltMat);
    belt.scale.set(1.06, 1, 0.75);
    belt.position.y = 0.02;
    torso.add(belt);
  }

  // Neck + Head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.054, 0.1, 10), skinMat);
  neck.position.y = 0.49;
  torso.add(neck);

  const head = new THREE.Group();
  head.position.y = 0.62;
  torso.add(head);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.125, 16, 14), skinMat);
  cranium.scale.set(0.95, 1.06, 0.96);
  cranium.castShadow = true;
  head.add(cranium);

  // Cute minimal eyes
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1e1819 });
  const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), eyeMat);
  leftEye.position.set(-0.042, 0.005, 0.112);
  const rightEye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), eyeMat);
  rightEye.position.set(0.042, 0.005, 0.112);
  head.add(leftEye, rightEye);

  // Hair
  if (!options.isGirl) {
    // Boy dark parted hairstyle
    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.134, 14, 12), hairMat);
    hairCap.position.set(0, 0.032, -0.01);
    hairCap.scale.set(1.02, 0.92, 1.02);
    head.add(hairCap);

    const bangsL = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), hairMat);
    bangsL.scale.set(1, 0.65, 0.7);
    bangsL.position.set(-0.048, 0.065, 0.088);
    bangsL.rotation.z = 0.35;
    const bangsR = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), hairMat);
    bangsR.scale.set(1, 0.65, 0.7);
    bangsR.position.set(0.048, 0.065, 0.088);
    bangsR.rotation.z = -0.35;
    head.add(bangsL, bangsR);
  } else {
    // Girl long wavy pink hair
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 12), hairMat);
    crown.position.set(0, 0.03, -0.012);
    head.add(crown);

    // Side bangs framing face
    const sideL = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.14, 6, 8), hairMat);
    sideL.position.set(-0.1, -0.04, 0.05);
    sideL.rotation.z = 0.12;
    const sideR = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.14, 6, 8), hairMat);
    sideR.position.set(0.1, -0.04, 0.05);
    sideR.rotation.z = -0.12;
    head.add(sideL, sideR);

    // Flowing hair cascading smoothly down back
    const backFlow = new THREE.Mesh(new THREE.CapsuleGeometry(0.112, 0.42, 8, 12), hairMat);
    backFlow.scale.set(1.22, 1, 0.52);
    backFlow.position.set(0, -0.22, -0.075);
    backFlow.rotation.x = 0.08;
    backFlow.castShadow = true;
    head.add(backFlow);

    // Small clip/bow accent
    const clipMat = new THREE.MeshStandardMaterial({ color: 0xa43f60, roughness: 0.4 });
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.025, 0.025), clipMat);
    clip.position.set(0, 0.02, -0.128);
    head.add(clip);
  }

  // Arms factory
  const makeArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * (options.isGirl ? 0.172 : 0.195), 0.41, 0);
    torso.add(shoulder);

    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), topMat);
    shoulderCap.castShadow = true;
    shoulder.add(shoulderCap);

    const upperArm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.042, 0.25, 10),
      topMat
    );
    upperArm.position.y = -0.125;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.y = -0.25;
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.033, 0.23, 10),
      topMat
    );
    forearm.position.y = -0.115;
    forearm.castShadow = true;
    elbow.add(forearm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), skinMat);
    hand.position.y = -0.245;
    elbow.add(hand);

    return { shoulder, elbow, hand };
  };

  const leftArm = makeArm(1);
  const rightArm = makeArm(-1);

  // Legs factory (wide-leg trousers / jeans + chunky white sneakers)
  const makeLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.092, -0.04, 0);
    pelvis.add(hip);

    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.074, 0.082, 0.42, 12),
      pantsMat
    );
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.42;
    hip.add(knee);

    const shin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.082, 0.098, 0.42, 12),
      pantsMat
    );
    shin.position.y = -0.21;
    shin.castShadow = true;
    knee.add(shin);

    // Chunky sneaker
    const foot = new THREE.Group();
    foot.position.set(0, -0.43, 0.045);
    knee.add(foot);

    const shoeUpper = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.075, 0.22), shoeMat);
    shoeUpper.position.y = 0.025;
    shoeUpper.castShadow = true;
    const shoeSole = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.032, 0.232), soleMat);
    shoeSole.position.y = -0.015;
    foot.add(shoeUpper, shoeSole);

    return { hip, knee };
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // Mount point for carrying/offering bouquet
  const bouquetMount = new THREE.Group();
  if (!options.isGirl) {
    bouquetMount.position.set(0, 0.2, 0.34);
    torso.add(bouquetMount);
  } else {
    bouquetMount.position.set(0, -0.22, 0.06);
    rightArm.elbow.add(bouquetMount);
  }

  return {
    root,
    rig: {
      leftShoulder: leftArm.shoulder,
      leftElbow: leftArm.elbow,
      rightShoulder: rightArm.shoulder,
      rightElbow: rightArm.elbow,
      leftHip: leftLeg.hip,
      leftKnee: leftLeg.knee,
      rightHip: rightLeg.hip,
      rightKnee: rightLeg.knee,
      pelvis,
      torso,
      head,
      bouquetMount,
    },
  };
}

export class CoupleCharacters {
  public readonly group = new THREE.Group();
  public readonly boy: THREE.Group;
  public readonly girl: THREE.Group;
  public readonly bouquet: THREE.Group;

  private readonly boyRig: LimbRig;
  private readonly girlRig: LimbRig;
  private walkClock = 0;

  constructor() {
    const builtBoy = buildHumanRig({
      skinColor: 0xf1cab5,
      topColor: 0xf6f4f0,
      pantsColor: 0x16161a,
      hairColor: 0x18171c,
      isGirl: false,
      scale: 1.0,
    });
    const builtGirl = buildHumanRig({
      skinColor: 0xf6d3c1,
      topColor: 0xf5efe8,
      pantsColor: 0x45566f,
      hairColor: 0xc5748a,
      isGirl: true,
      scale: 0.94,
    });

    this.boy = builtBoy.root;
    this.boyRig = builtBoy.rig;
    this.girl = builtGirl.root;
    this.girlRig = builtGirl.rig;

    this.bouquet = createRoseBouquet();
    this.boyRig.bouquetMount.add(this.bouquet);

    this.group.add(this.boy, this.girl);
  }

  public setBouquetHolder(holder: 'boy' | 'girl' | 'none'): void {
    this.bouquet.visible = holder !== 'none';
    if (holder === 'boy') {
      if (this.bouquet.parent !== this.boyRig.bouquetMount) {
        this.boyRig.bouquetMount.add(this.bouquet);
      }
      this.bouquet.position.set(0, -0.05, 0);
      this.bouquet.rotation.set(0.28, 0, 0);
    } else if (holder === 'girl') {
      if (this.bouquet.parent !== this.girlRig.bouquetMount) {
        this.girlRig.bouquetMount.add(this.bouquet);
      }
      this.bouquet.position.set(0.03, -0.06, 0.09);
      this.bouquet.rotation.set(0.55, 0.2, -0.22);
    }
  }

  /**
   * Smoothly poses both characters for the opening cutscene or walking tour.
   * kneelAmount: 0 (standing) -> 1 (down on one knee)
   * reachAmount: 0 (neutral) -> 1 (girl reaching forward for flowers)
   */
  public applyCutscenePose(options: {
    kneelAmount: number;
    offerAmount: number;
    girlReachAmount: number;
    holdHandsAmount: number;
    time: number;
  }): void {
    const { kneelAmount, offerAmount, girlReachAmount, holdHandsAmount, time } = options;
    const breath = Math.sin(time * 2.2) * 0.015;

    // Reset Boy
    this.boyRig.pelvis.position.y = THREE.MathUtils.lerp(0.92, 0.56, kneelAmount) + breath * 0.5;
    this.boyRig.torso.rotation.x = THREE.MathUtils.lerp(0, 0.14, kneelAmount);
    this.boyRig.torso.rotation.y = 0;
    this.boyRig.head.rotation.x = THREE.MathUtils.lerp(0, -0.14, kneelAmount);

    // Boy legs (kneeling on right knee, left foot planted forward)
    this.boyRig.leftHip.rotation.x = THREE.MathUtils.lerp(0, -1.25, kneelAmount);
    this.boyRig.leftKnee.rotation.x = THREE.MathUtils.lerp(0, 1.32, kneelAmount);
    this.boyRig.rightHip.rotation.x = THREE.MathUtils.lerp(0, 0.28, kneelAmount);
    this.boyRig.rightKnee.rotation.x = THREE.MathUtils.lerp(0, 1.48, kneelAmount);

    // Boy arms (offering bouquet or resting / holding hands)
    const offerArmX = THREE.MathUtils.lerp(0.05, -1.12, offerAmount);
    const offerElbowX = THREE.MathUtils.lerp(-0.15, -0.35, offerAmount);
    this.boyRig.leftShoulder.rotation.set(offerArmX, 0, 0.1);
    this.boyRig.leftElbow.rotation.set(offerElbowX, 0, 0);

    const boyRightHandX = THREE.MathUtils.lerp(offerArmX, -0.22, holdHandsAmount);
    const boyRightHandZ = THREE.MathUtils.lerp(-0.1, -0.27, holdHandsAmount);
    this.boyRig.rightShoulder.rotation.set(boyRightHandX, 0, boyRightHandZ);
    this.boyRig.rightElbow.rotation.set(
      THREE.MathUtils.lerp(offerElbowX, -0.22, holdHandsAmount),
      0,
      0
    );

    // Reset Girl
    this.girlRig.pelvis.position.y = 0.92 + Math.sin(time * 2.2 + 1) * 0.012;
    this.girlRig.torso.rotation.set(THREE.MathUtils.lerp(0, 0.08, girlReachAmount), 0, 0);
    this.girlRig.head.rotation.set(0.04, 0, 0);
    this.girlRig.leftHip.rotation.x = 0;
    this.girlRig.leftKnee.rotation.x = 0;
    this.girlRig.rightHip.rotation.x = 0;
    this.girlRig.rightKnee.rotation.x = 0;

    // Girl left arm (reaches forward or holds boy's right hand)
    this.girlRig.leftShoulder.rotation.set(
      THREE.MathUtils.lerp(0.05, -0.82, girlReachAmount) * (1 - holdHandsAmount) +
        holdHandsAmount * -0.22,
      0,
      THREE.MathUtils.lerp(0.08, 0.27, holdHandsAmount)
    );
    this.girlRig.leftElbow.rotation.set(
      THREE.MathUtils.lerp(-0.15, -0.45, girlReachAmount) * (1 - holdHandsAmount) +
        holdHandsAmount * -0.22,
      0,
      0
    );

    // Girl right arm (holds bouquet nicely at outer right chest/waist)
    this.girlRig.rightShoulder.rotation.set(
      THREE.MathUtils.lerp(-0.1, -0.64, Math.max(girlReachAmount, holdHandsAmount)),
      0,
      -0.1
    );
    this.girlRig.rightElbow.rotation.set(
      THREE.MathUtils.lerp(-0.2, -0.85, Math.max(girlReachAmount, holdHandsAmount)),
      0,
      0
    );
  }

  public applyWalkCycle(dt: number, speedRatio: number, holdingBouquet = true): void {
    const active = speedRatio > 0.03;
    if (active) {
      this.walkClock += dt * (4.6 + speedRatio * 2.2);
    } else {
      // Smoothly damp phase back to neutral stride
      this.walkClock += dt * 1.4;
    }

    const amp = active ? 0.44 * Math.min(1, speedRatio) : 0.03;
    const s = Math.sin(this.walkClock);
    const c = Math.cos(this.walkClock);
    const bob = active ? Math.abs(c) * 0.038 * Math.min(1, speedRatio) : Math.sin(this.walkClock) * 0.008;

    // Boy stride
    this.boyRig.pelvis.position.y = 0.92 + bob;
    this.boyRig.torso.rotation.x = active ? 0.04 : 0;
    this.boyRig.torso.rotation.y = s * 0.06 * (active ? 1 : 0.2);
    this.boyRig.leftHip.rotation.x = s * amp;
    this.boyRig.leftKnee.rotation.x = Math.max(0, -c * amp * 1.15);
    this.boyRig.rightHip.rotation.x = -s * amp;
    this.boyRig.rightKnee.rotation.x = Math.max(0, c * amp * 1.15);

    // Boy outer (left) arm swings; inner (right) arm holds Girl's hand
    this.boyRig.leftShoulder.rotation.set(-s * amp * 0.75, 0, 0.09);
    this.boyRig.leftElbow.rotation.set(-0.22 - Math.max(0, s) * 0.2, 0, 0);
    this.boyRig.rightShoulder.rotation.set(-0.2 + s * 0.08, 0, -0.27);
    this.boyRig.rightElbow.rotation.set(-0.24, 0, 0);

    // Girl stride (slightly out of phase for organic feel)
    const gs = Math.sin(this.walkClock + 0.35);
    const gc = Math.cos(this.walkClock + 0.35);
    const gbob = active ? Math.abs(gc) * 0.034 * Math.min(1, speedRatio) : Math.sin(this.walkClock + 1) * 0.008;

    this.girlRig.pelvis.position.y = 0.92 + gbob;
    this.girlRig.torso.rotation.x = active ? 0.03 : 0;
    this.girlRig.torso.rotation.y = gs * 0.05 * (active ? 1 : 0.2);
    this.girlRig.leftHip.rotation.x = gs * amp;
    this.girlRig.leftKnee.rotation.x = Math.max(0, -gc * amp * 1.15);
    this.girlRig.rightHip.rotation.x = -gs * amp;
    this.girlRig.rightKnee.rotation.x = Math.max(0, gc * amp * 1.15);

    // Girl inner (left) arm holds Boy's hand; outer (right) arm cradles bouquet
    this.girlRig.leftShoulder.rotation.set(-0.2 + s * 0.08, 0, 0.27);
    this.girlRig.leftElbow.rotation.set(-0.24, 0, 0);
    if (holdingBouquet) {
      this.girlRig.rightShoulder.rotation.set(-0.58 + gs * 0.06, 0, -0.1);
      this.girlRig.rightElbow.rotation.set(-0.92, 0, 0);
    } else {
      this.girlRig.rightShoulder.rotation.set(-gs * amp * 0.75, 0, -0.09);
      this.girlRig.rightElbow.rotation.set(-0.2, 0, 0);
    }
  }
}
