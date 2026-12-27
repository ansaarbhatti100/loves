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
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.012;
  return mesh;
}

function createFaceTexture(isGirl: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Smooth porcelain-peach skin base
  ctx.fillStyle = isGirl ? '#fae0d3' : '#f7d9c9';
  ctx.fillRect(0, 0, 512, 512);

  const cx = 256; // Center of front face (after headMesh.rotation.y = -Math.PI/2)
  const eyeY = 262;
  const eyeSpread = isGirl ? 30 : 32;

  // Soft rosy cheek blush
  const drawBlush = (bx: number, by: number) => {
    const grad = ctx.createRadialGradient(bx, by, 2, bx, by, 26);
    grad.addColorStop(0, isGirl ? 'rgba(242, 128, 148, 0.42)' : 'rgba(235, 134, 136, 0.25)');
    grad.addColorStop(1, 'rgba(242, 128, 148, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(bx, by, 26, 0, Math.PI * 2);
    ctx.fill();
  };
  drawBlush(cx - 42, eyeY + 26);
  drawBlush(cx + 42, eyeY + 26);

  // Expressive Zepeto / stylized eyes
  const drawEye = (ex: number, side: -1 | 1) => {
    // Soft upper eyelid shadow
    ctx.fillStyle = 'rgba(165, 110, 100, 0.2)';
    ctx.beginPath();
    ctx.ellipse(ex, eyeY - 3, 17, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sclera
    ctx.fillStyle = '#fffaf8';
    ctx.beginPath();
    ctx.ellipse(ex, eyeY, 15, isGirl ? 11.5 : 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Large warm dark iris
    ctx.fillStyle = '#241816';
    ctx.beginPath();
    ctx.ellipse(ex, eyeY + 0.5, 10.5, isGirl ? 10.5 : 9.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Inner pupil depth
    ctx.fillStyle = '#110b0a';
    ctx.beginPath();
    ctx.arc(ex, eyeY + 1, 5.5, 0, Math.PI * 2);
    ctx.fill();

    // Glossy white catchlights
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 3.8, eyeY - 3.5, 3.2, 0, Math.PI * 2);
    ctx.arc(ex + 3.5, eyeY + 3.2, 1.7, 0, Math.PI * 2);
    ctx.fill();

    // Curved upper lash line
    ctx.strokeStyle = '#1c1211';
    ctx.lineWidth = isGirl ? 3.8 : 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(ex, eyeY + 3, 16, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();

    if (isGirl) {
      // Subtle outer wing lash
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(ex + side * 14, eyeY - 4);
      ctx.lineTo(ex + side * 20, eyeY - 8);
      ctx.stroke();
    }

    // Eyebrow
    ctx.strokeStyle = isGirl ? '#b76277' : '#262022';
    ctx.lineWidth = isGirl ? 3.2 : 4.2;
    ctx.beginPath();
    ctx.moveTo(ex - 14, eyeY - 21);
    ctx.quadraticCurveTo(ex, eyeY - 26, ex + 14, eyeY - 21);
    ctx.stroke();
  };

  drawEye(cx - eyeSpread, -1);
  drawEye(cx + eyeSpread, 1);

  // Delicate nose hint
  ctx.fillStyle = 'rgba(205, 138, 120, 0.45)';
  ctx.beginPath();
  ctx.ellipse(cx, eyeY + 25, 3.5, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Sweet soft smile lips
  ctx.fillStyle = isGirl ? '#e4858d' : '#d98f88';
  ctx.beginPath();
  ctx.ellipse(cx, eyeY + 45, isGirl ? 12 : 11, isGirl ? 4.8 : 3.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = isGirl ? '#b95a66' : '#a96862';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 12, eyeY + 44);
  ctx.quadraticCurveTo(cx, eyeY + 47, cx + 12, eyeY + 44);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDenimTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#36445b');
  grad.addColorStop(0.5, '#42526d');
  grad.addColorStop(1, '#2f3c50');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle denim diagonal weave grain
  ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
  for (let i = 0; i < 256; i += 4) {
    ctx.fillRect(i, 0, 1, 256);
  }
  ctx.fillStyle = 'rgba(15, 20, 32, 0.06)';
  for (let j = 0; j < 256; j += 4) {
    ctx.fillRect(0, j, 256, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createRoseBouquet(): THREE.Group {
  const bouquet = new THREE.Group();

  // Warm kraft-paper outer wrap cone (matches reference character image)
  const kraftMat = new THREE.MeshStandardMaterial({
    color: 0xd5b698,
    roughness: 0.78,
  });
  const tissueMat = new THREE.MeshStandardMaterial({
    color: 0xf7efe7,
    roughness: 0.72,
  });

  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 14, 1, true), kraftMat);
  cone.rotation.x = Math.PI;
  cone.position.y = 0.17;
  cone.castShadow = true;
  bouquet.add(cone);

  const innerSheet = new THREE.Mesh(new THREE.ConeGeometry(0.148, 0.25, 12), tissueMat);
  innerSheet.rotation.x = Math.PI;
  innerSheet.position.set(0, 0.24, -0.015);
  bouquet.add(innerSheet);

  // Soft dusty-pink satin ribbon & bow
  const ribbonMat = new THREE.MeshStandardMaterial({ color: 0xe38fa5, roughness: 0.42 });
  const ribbonBand = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.014, 8, 16), ribbonMat);
  ribbonBand.rotation.x = Math.PI / 2;
  ribbonBand.position.y = 0.14;
  bouquet.add(ribbonBand);

  const bowL = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), ribbonMat);
  bowL.scale.set(1.4, 0.7, 0.5);
  bowL.position.set(-0.032, 0.138, 0.058);
  bowL.rotation.z = 0.35;
  const bowR = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), ribbonMat);
  bowR.scale.set(1.4, 0.7, 0.5);
  bowR.position.set(0.032, 0.138, 0.058);
  bowR.rotation.z = -0.35;
  const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.09, 0.008), ribbonMat);
  tailL.position.set(-0.02, 0.09, 0.06);
  tailL.rotation.z = -0.2;
  const tailR = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.09, 0.008), ribbonMat);
  tailR.position.set(0.02, 0.09, 0.06);
  tailR.rotation.z = 0.2;
  bouquet.add(bowL, bowR, tailL, tailR);

  // Green leaves
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f6838, roughness: 0.62 });
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 6), leafMat);
    leaf.scale.set(1.3, 0.24, 0.75);
    leaf.position.set(Math.cos(angle) * 0.105, 0.31, Math.sin(angle) * 0.105);
    leaf.rotation.y = -angle;
    leaf.rotation.z = 0.36;
    bouquet.add(leaf);
  }

  // Mix of crimson red roses and soft pastel pink roses (matching reference photo!)
  const redRoseMat = new THREE.MeshStandardMaterial({
    color: 0xc21834,
    roughness: 0.45,
    emissive: 0x260208,
  });
  const deepRedMat = new THREE.MeshStandardMaterial({ color: 0x9b0f27, roughness: 0.44 });
  const pinkRoseMat = new THREE.MeshStandardMaterial({ color: 0xe69eb2, roughness: 0.5 });

  const roseOffsets: Array<[number, number, number, number, THREE.Material]> = [
    [0, 0.38, 0, 0.056, redRoseMat],
    [-0.062, 0.35, 0.048, 0.048, pinkRoseMat],
    [0.062, 0.35, 0.048, 0.048, deepRedMat],
    [-0.062, 0.34, -0.05, 0.048, deepRedMat],
    [0.062, 0.34, -0.05, 0.048, redRoseMat],
    [0, 0.36, 0.075, 0.046, redRoseMat],
    [0, 0.36, -0.072, 0.046, pinkRoseMat],
  ];
  roseOffsets.forEach(([x, y, z, r, mat]) => {
    const rose = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), mat);
    rose.position.set(x, y, z);
    rose.castShadow = true;
    bouquet.add(rose);
  });

  return bouquet;
}

function createSculptedHeadGeometry(radius: number): THREE.SphereGeometry {
  const geo = new THREE.SphereGeometry(radius, 24, 18);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    // Taper lower cheeks & chin into a clean anime/Zepeto V-jawline
    if (y < 0) {
      const t = Math.min(1, -y / radius);
      x *= 1 - t * 0.18;
      z *= 1 - t * 0.18;
      y *= 1.06;
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function buildSneaker(shoeMat: THREE.Material, soleMat: THREE.Material): THREE.Group {
  const foot = new THREE.Group();

  const sole = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.042, 0.24), soleMat);
  sole.position.y = -0.014;
  sole.castShadow = true;

  const upper = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.068, 0.215), shoeMat);
  upper.position.set(0, 0.025, -0.008);
  upper.castShadow = true;

  const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 8), shoeMat);
  toeCap.scale.set(1.0, 0.65, 1.05);
  toeCap.position.set(0, 0.02, 0.082);

  // Subtle lace lines
  const laceMat = new THREE.MeshStandardMaterial({ color: 0xe6e3de, roughness: 0.7 });
  for (let i = 0; i < 3; i++) {
    const lace = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.008, 0.012), laceMat);
    lace.position.set(0, 0.06, 0.045 - i * 0.025);
    foot.add(lace);
  }

  foot.add(sole, upper, toeCap);
  return foot;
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

  const skinMat = new THREE.MeshStandardMaterial({ color: options.skinColor, roughness: 0.58 });
  const faceMat = new THREE.MeshStandardMaterial({
    map: createFaceTexture(options.isGirl),
    roughness: 0.55,
  });
  const topMat = new THREE.MeshStandardMaterial({ color: options.topColor, roughness: 0.72 });
  const pantsMat = options.isGirl
    ? new THREE.MeshStandardMaterial({ map: createDenimTexture(), roughness: 0.8 })
    : new THREE.MeshStandardMaterial({ color: options.pantsColor, roughness: 0.82 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf8f6f2, roughness: 0.45 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0xe8e4de, roughness: 0.62 });
  const hairMat = new THREE.MeshStandardMaterial({ color: options.hairColor, roughness: 0.56 });

  const pelvis = new THREE.Group();
  pelvis.position.y = 0.92;
  root.add(pelvis);

  // Hips
  const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.155, 0.16, 14), pantsMat);
  hips.scale.set(1.06, 1, 0.74);
  hips.castShadow = true;
  pelvis.add(hips);

  // Torso
  const torso = new THREE.Group();
  torso.position.y = 0.08;
  pelvis.add(torso);

  const chest = new THREE.Mesh(
    new THREE.CylinderGeometry(
      options.isGirl ? 0.135 : 0.164,
      options.isGirl ? 0.114 : 0.138,
      0.44,
      16
    ),
    topMat
  );
  chest.scale.set(1.08, 1, 0.72);
  chest.position.y = 0.23;
  chest.castShadow = true;
  torso.add(chest);

  if (!options.isGirl) {
    // Open V-collar & button placket on Boy's white shirt
    const collarL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.045, 0.055), topMat);
    collarL.position.set(-0.048, 0.445, 0.065);
    collarL.rotation.set(0.28, 0.25, 0.35);
    const collarR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.045, 0.055), topMat);
    collarR.position.set(0.048, 0.445, 0.065);
    collarR.rotation.set(0.28, -0.25, -0.35);

    const chestSkin = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.11, 8), skinMat);
    chestSkin.rotation.x = Math.PI;
    chestSkin.scale.set(1, 1, 0.4);
    chestSkin.position.set(0, 0.41, 0.095);
    torso.add(collarL, collarR, chestSkin);

    // Black crossbody strap from Boy's right shoulder (-X) to left hip (+X) + metallic buckle + hip satchel
    const bagMat = new THREE.MeshStandardMaterial({ color: 0x151518, roughness: 0.48 });
    const metalMat = new THREE.MeshStandardMaterial({
      color: 0xc8ccd4,
      roughness: 0.25,
      metalness: 0.85,
    });
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.56, 0.235), bagMat);
    strap.position.set(0, 0.22, 0);
    strap.rotation.z = -0.52;
    torso.add(strap);

    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.025, 0.015), metalMat);
    buckle.position.set(0.02, 0.22, 0.116);
    buckle.rotation.z = -0.52;
    torso.add(buckle);

    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.15, 0.14), bagMat);
    pouch.position.set(0.175, 0.01, -0.02);
    pouch.rotation.z = -0.1;
    pouch.castShadow = true;
    torso.add(pouch);
  } else {
    // Girl: square-neck cream sweater collar skin + delicate necklace + small black backpack/shoulder bag
    const neckLineSkin = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.08, 0.04), skinMat);
    neckLineSkin.position.set(0, 0.42, 0.088);
    torso.add(neckLineSkin);

    const chainMat = new THREE.MeshStandardMaterial({
      color: 0xe6d6c2,
      roughness: 0.25,
      metalness: 0.85,
    });
    const necklace = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.004, 6, 16), chainMat);
    necklace.rotation.x = Math.PI / 2 + 0.35;
    necklace.position.set(0, 0.44, 0.03);
    torso.add(necklace);

    // Small black mini bag at her left/back hip (visible in reference character photo!)
    const purseMat = new THREE.MeshStandardMaterial({ color: 0x18181c, roughness: 0.52 });
    const purse = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.09), purseMat);
    purse.position.set(0.14, 0.05, -0.1);
    purse.rotation.y = 0.25;
    purse.castShadow = true;
    const purseStrap = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.38, 0.18), purseMat);
    purseStrap.position.set(0.11, 0.25, -0.01);
    torso.add(purse, purseStrap);
  }

  // Neck + Head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.05, 0.1, 12), skinMat);
  neck.position.y = 0.49;
  torso.add(neck);

  const head = new THREE.Group();
  head.position.y = 0.625;
  torso.add(head);

  const headGeo = createSculptedHeadGeometry(0.124);
  const cranium = new THREE.Mesh(headGeo, faceMat);
  cranium.rotation.y = -Math.PI / 2; // Aligns canvas center (u=0.5) to +Z front!
  cranium.scale.set(0.95, 1.05, 0.96);
  cranium.castShadow = true;
  head.add(cranium);

  // Ears
  const earL = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), skinMat);
  earL.scale.set(0.55, 1.1, 0.65);
  earL.position.set(0.118, -0.012, 0);
  const earR = earL.clone();
  earR.position.x = -0.118;
  head.add(earL, earR);

  // Hairstyles matching reference image
  if (!options.isGirl) {
    // Boy: layered parted curtain dark hair
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.132, 18, 14), hairMat);
    crown.position.set(0, 0.036, -0.014);
    crown.scale.set(1.03, 0.92, 1.04);
    crown.castShadow = true;
    head.add(crown);

    // Swept middle-part bangs curving down over temples
    const bangCurveL = new THREE.Mesh(new THREE.CapsuleGeometry(0.034, 0.085, 6, 10), hairMat);
    bangCurveL.position.set(0.055, 0.058, 0.088);
    bangCurveL.rotation.set(0.32, 0.15, -0.62);
    const bangCurveR = new THREE.Mesh(new THREE.CapsuleGeometry(0.034, 0.085, 6, 10), hairMat);
    bangCurveR.position.set(-0.055, 0.058, 0.088);
    bangCurveR.rotation.set(0.32, -0.15, 0.62);

    // Fluffy side layers & nape hair
    const sideLockL = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.075, 6, 8), hairMat);
    sideLockL.position.set(0.102, 0.005, 0.02);
    sideLockL.rotation.z = -0.12;
    const sideLockR = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.075, 6, 8), hairMat);
    sideLockR.position.set(-0.102, 0.005, 0.02);
    sideLockR.rotation.z = 0.12;

    const backNape = new THREE.Mesh(new THREE.SphereGeometry(0.118, 14, 10), hairMat);
    backNape.scale.set(1.0, 0.9, 0.72);
    backNape.position.set(0, -0.018, -0.062);
    head.add(bangCurveL, bangCurveR, sideLockL, sideLockR, backNape);
  } else {
    // Girl: voluminous wavy dusty-rose pink hair
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.136, 18, 14), hairMat);
    crown.position.set(0, 0.034, -0.014);
    crown.scale.set(1.06, 0.96, 1.04);
    crown.castShadow = true;
    head.add(crown);

    // Parted wavy bangs framing cheeks
    const cheekWaveL = new THREE.Mesh(new THREE.CapsuleGeometry(0.034, 0.14, 6, 10), hairMat);
    cheekWaveL.position.set(0.095, -0.015, 0.056);
    cheekWaveL.rotation.set(0.1, 0.15, -0.22);
    const cheekWaveR = new THREE.Mesh(new THREE.CapsuleGeometry(0.034, 0.14, 6, 10), hairMat);
    cheekWaveR.position.set(-0.095, -0.015, 0.056);
    cheekWaveR.rotation.set(0.1, -0.15, 0.22);
    head.add(cheekWaveL, cheekWaveR);

    // Long wavy curls cascading over front shoulders & down the back
    const buildWavyStrand = (xBase: number, zBase: number, lengthSegs: number, radius: number) => {
      for (let i = 0; i < lengthSegs; i++) {
        const t = i / (lengthSegs - 1);
        const waveX = Math.sin(i * 1.45) * 0.018 * (xBase >= 0 ? 1 : -1);
        const waveZ = Math.cos(i * 1.3) * 0.012;
        const lock = new THREE.Mesh(
          new THREE.SphereGeometry(radius * (1 - t * 0.25), 10, 8),
          hairMat
        );
        lock.scale.set(1.0, 1.45, 0.72);
        lock.position.set(xBase + waveX, -0.07 - i * 0.078, zBase + waveZ);
        lock.castShadow = true;
        head.add(lock);
      }
    };

    // Front-shoulder cascading pink locks + rich wavy back curtain
    buildWavyStrand(0.115, 0.025, 5, 0.042);
    buildWavyStrand(-0.115, 0.025, 5, 0.042);
    buildWavyStrand(0.065, -0.092, 6, 0.056);
    buildWavyStrand(-0.065, -0.092, 6, 0.056);
    buildWavyStrand(0, -0.105, 6, 0.064);

    // Delicate bow/clip detail at back
    const clipMat = new THREE.MeshStandardMaterial({ color: 0xab3b5d, roughness: 0.42 });
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.024, 0.026), clipMat);
    clip.position.set(0, 0.015, -0.135);
    head.add(clip);
  }

  // Arms factory (anatomical left = +X, anatomical right = -X)
  const makeArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * (options.isGirl ? 0.165 : 0.19), 0.41, 0);
    torso.add(shoulder);

    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), topMat);
    shoulderCap.castShadow = true;
    shoulder.add(shoulderCap);

    const upperArm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.046, 0.042, 0.24, 12),
      topMat
    );
    upperArm.position.y = -0.12;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.y = -0.24;
    shoulder.add(elbow);

    if (!options.isGirl) {
      // Boy has stylish rolled-up 3/4 white sleeves showing forearm skin!
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.045, 12), topMat);
      cuff.position.y = -0.02;
      elbow.add(cuff);

      const forearmSkin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.029, 0.2, 12),
        skinMat
      );
      forearmSkin.position.y = -0.125;
      forearmSkin.castShadow = true;
      elbow.add(forearmSkin);
    } else {
      const forearm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.034, 0.22, 12),
        topMat
      );
      forearm.position.y = -0.11;
      forearm.castShadow = true;
      elbow.add(forearm);
    }

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), skinMat);
    hand.scale.set(0.95, 1.15, 0.8);
    hand.position.y = -0.238;
    elbow.add(hand);

    return { shoulder, elbow, hand };
  };

  const leftArm = makeArm(1);
  const rightArm = makeArm(-1);

  // Legs factory (flared wide-leg trousers / jeans + platform white sneakers)
  const makeLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.088, -0.04, 0);
    pelvis.add(hip);

    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.088, 0.42, 14),
      pantsMat
    );
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.42;
    hip.add(knee);

    const shin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.114, 0.43, 14),
      pantsMat
    );
    shin.position.y = -0.215;
    shin.castShadow = true;
    knee.add(shin);

    const foot = buildSneaker(shoeMat, soleMat);
    foot.position.set(0, -0.43, 0.042);
    knee.add(foot);

    return { hip, knee };
  };

  const leftLeg = makeLeg(1);
  const rightLeg = makeLeg(-1);

  // Mount point for carrying/offering bouquet
  const bouquetMount = new THREE.Group();
  if (!options.isGirl) {
    bouquetMount.position.set(0, 0.19, 0.34);
    torso.add(bouquetMount);
  } else {
    bouquetMount.position.set(-0.02, -0.21, 0.05);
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
      skinColor: 0xf7d9c9,
      topColor: 0xfaf8f5,
      pantsColor: 0x16161a,
      hairColor: 0x19171c,
      isGirl: false,
      scale: 1.0,
    });
    const builtGirl = buildHumanRig({
      skinColor: 0xfae0d3,
      topColor: 0xf6efe6,
      pantsColor: 0x3b4960,
      hairColor: 0xd67890,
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
      this.bouquet.position.set(0.02, -0.04, 0.08);
      this.bouquet.rotation.set(0.55, 0.18, -0.18);
    }
  }

  /**
   * Smoothly poses both characters for the opening cutscene.
   */
  public applyCutscenePose(options: {
    kneelAmount: number;
    offerAmount: number;
    girlReachAmount: number;
    holdHandsAmount: number;
    time: number;
  }): void {
    const { kneelAmount, offerAmount, girlReachAmount, holdHandsAmount, time } = options;
    const breath = Math.sin(time * 2.2) * 0.012;

    // Boy kneeling cleanly with back knee close to ground and front foot planted flat
    this.boyRig.pelvis.position.y = THREE.MathUtils.lerp(0.92, 0.56, kneelAmount) + breath * 0.5;
    this.boyRig.torso.rotation.x = THREE.MathUtils.lerp(0, 0.12, kneelAmount);
    this.boyRig.torso.rotation.y = 0;
    this.boyRig.head.rotation.x = THREE.MathUtils.lerp(0, -0.12, kneelAmount);

    this.boyRig.leftHip.rotation.x = THREE.MathUtils.lerp(0, -1.25, kneelAmount);
    this.boyRig.leftKnee.rotation.x = THREE.MathUtils.lerp(0, 1.32, kneelAmount);
    this.boyRig.rightHip.rotation.x = THREE.MathUtils.lerp(0, 0.28, kneelAmount);
    this.boyRig.rightKnee.rotation.x = THREE.MathUtils.lerp(0, 1.48, kneelAmount);

    const offerArmX = THREE.MathUtils.lerp(0.05, -1.1, offerAmount);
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

    // Girl
    this.girlRig.pelvis.position.y = 0.92 + Math.sin(time * 2.2 + 1) * 0.01;
    this.girlRig.torso.rotation.set(THREE.MathUtils.lerp(0, 0.08, girlReachAmount), 0, 0);
    this.girlRig.head.rotation.set(0.04, 0, 0);
    this.girlRig.leftHip.rotation.x = 0;
    this.girlRig.leftKnee.rotation.x = 0;
    this.girlRig.rightHip.rotation.x = 0;
    this.girlRig.rightKnee.rotation.x = 0;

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
      this.walkClock += dt * 1.4;
    }

    const amp = active ? 0.42 * Math.min(1, speedRatio) : 0.03;
    const s = Math.sin(this.walkClock);
    const c = Math.cos(this.walkClock);
    const bob = active ? Math.abs(c) * 0.035 * Math.min(1, speedRatio) : Math.sin(this.walkClock) * 0.008;

    // Boy stride
    this.boyRig.pelvis.position.y = 0.92 + bob;
    this.boyRig.torso.rotation.x = active ? 0.04 : 0;
    this.boyRig.torso.rotation.y = s * 0.05 * (active ? 1 : 0.2);
    this.boyRig.leftHip.rotation.x = s * amp;
    this.boyRig.leftKnee.rotation.x = Math.max(0, -c * amp * 1.15);
    this.boyRig.rightHip.rotation.x = -s * amp;
    this.boyRig.rightKnee.rotation.x = Math.max(0, c * amp * 1.15);

    this.boyRig.leftShoulder.rotation.set(-s * amp * 0.72, 0, 0.09);
    this.boyRig.leftElbow.rotation.set(-0.2 - Math.max(0, s) * 0.18, 0, 0);
    this.boyRig.rightShoulder.rotation.set(-0.2 + s * 0.07, 0, -0.27);
    this.boyRig.rightElbow.rotation.set(-0.24, 0, 0);

    // Girl stride
    const gs = Math.sin(this.walkClock + 0.35);
    const gc = Math.cos(this.walkClock + 0.35);
    const gbob = active ? Math.abs(gc) * 0.032 * Math.min(1, speedRatio) : Math.sin(this.walkClock + 1) * 0.008;

    this.girlRig.pelvis.position.y = 0.92 + gbob;
    this.girlRig.torso.rotation.x = active ? 0.03 : 0;
    this.girlRig.torso.rotation.y = gs * 0.045 * (active ? 1 : 0.2);
    this.girlRig.leftHip.rotation.x = gs * amp;
    this.girlRig.leftKnee.rotation.x = Math.max(0, -gc * amp * 1.15);
    this.girlRig.rightHip.rotation.x = -gs * amp;
    this.girlRig.rightKnee.rotation.x = Math.max(0, gc * amp * 1.15);

    this.girlRig.leftShoulder.rotation.set(-0.2 + s * 0.07, 0, 0.27);
    this.girlRig.leftElbow.rotation.set(-0.24, 0, 0);
    if (holdingBouquet) {
      this.girlRig.rightShoulder.rotation.set(-0.56 + gs * 0.06, 0, -0.1);
      this.girlRig.rightElbow.rotation.set(-0.9, 0, 0);
    } else {
      this.girlRig.rightShoulder.rotation.set(-gs * amp * 0.72, 0, -0.09);
      this.girlRig.rightElbow.rotation.set(-0.2, 0, 0);
    }
  }
}
