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
  grad.addColorStop(0, 'rgba(26, 12, 18, 0.32)');
  grad.addColorStop(0.55, 'rgba(26, 12, 18, 0.13)');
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

/**
 * 2:1 equirectangular face texture (1024x512) so horizontal features render at true
 * 1:1 visual proportions on a sphere without horizontal compression.
 */
function createFaceTexture(isGirl: boolean): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Smooth porcelain-peach skin gradient
  const skinGrad = ctx.createRadialGradient(512, 265, 25, 512, 265, 260);
  skinGrad.addColorStop(0, isGirl ? '#fde5da' : '#fadccd');
  skinGrad.addColorStop(0.65, isGirl ? '#f7d5c6' : '#f2cbb9');
  skinGrad.addColorStop(1, isGirl ? '#eec4b3' : '#e6baa5');
  ctx.fillStyle = skinGrad;
  ctx.fillRect(0, 0, w, h);

  const cx = 512; // Exact front center (+Z after rotation.y = -PI/2)
  const eyeY = 260;
  const eyeSpread = isGirl ? 78 : 82;

  // Soft rosy cheek blush (2:1 horizontal width compensated)
  const drawBlush = (bx: number, by: number) => {
    ctx.save();
    ctx.translate(bx, by);
    ctx.scale(1.85, 1.0);
    const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, 32);
    grad.addColorStop(0, isGirl ? 'rgba(244, 118, 144, 0.45)' : 'rgba(232, 128, 132, 0.28)');
    grad.addColorStop(1, 'rgba(244, 118, 144, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  drawBlush(cx - 108, eyeY + 30);
  drawBlush(cx + 108, eyeY + 30);

  // Expressive stylized Zepeto-like eyes (2x horizontal scale for true sphere aspect)
  const drawEye = (ex: number, side: -1 | 1) => {
    ctx.save();
    ctx.translate(ex, eyeY);
    ctx.scale(1.9, 1.0);

    // Subtle upper lid crease shadow
    ctx.strokeStyle = 'rgba(155, 98, 92, 0.45)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 3, 21, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();

    // Sclera
    ctx.fillStyle = '#fffcfb';
    ctx.beginPath();
    ctx.ellipse(0, 0, 17, isGirl ? 13.5 : 11.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Large warm dark-brown iris
    const irisGrad = ctx.createLinearGradient(0, -12, 0, 12);
    irisGrad.addColorStop(0, '#18100f');
    irisGrad.addColorStop(0.65, '#3b241f');
    irisGrad.addColorStop(1, '#5d3b32');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0.8, 12.2, isGirl ? 12.2 : 10.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pupil
    ctx.fillStyle = '#0e0808';
    ctx.beginPath();
    ctx.arc(0, 1.2, 6, 0, Math.PI * 2);
    ctx.fill();

    // Glossy dual catchlights
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-4.2, -4.2, 3.6, 0, Math.PI * 2);
    ctx.arc(4.2, 4.0, 1.9, 0, Math.PI * 2);
    ctx.fill();

    // Rich curved upper lash line
    ctx.strokeStyle = '#170f0f';
    ctx.lineWidth = isGirl ? 4.4 : 3.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 3, 18.2, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();

    if (isGirl) {
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(side * 16, -4);
      ctx.lineTo(side * 22.5, -8.5);
      ctx.stroke();
    }

    // Soft lower lid hint
    ctx.strokeStyle = 'rgba(135, 86, 82, 0.35)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, -1, 15.5, Math.PI * 0.2, Math.PI * 0.8);
    ctx.stroke();

    // Eyebrow
    ctx.strokeStyle = isGirl ? '#b05b70' : '#241d1f';
    ctx.lineWidth = isGirl ? 3.4 : 4.8;
    ctx.beginPath();
    ctx.moveTo(-16, -24);
    ctx.quadraticCurveTo(0, -29.5, 16, -24);
    ctx.stroke();

    ctx.restore();
  };

  drawEye(cx - eyeSpread, -1);
  drawEye(cx + eyeSpread, 1);

  // Cute subtle nose bridge + tip shadow
  ctx.save();
  ctx.translate(cx, eyeY + 25);
  ctx.scale(1.8, 1.0);
  ctx.fillStyle = 'rgba(195, 126, 112, 0.38)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 4.5, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Sweet soft smile lips
  ctx.save();
  ctx.translate(cx, eyeY + 49);
  ctx.scale(1.9, 1.0);
  ctx.fillStyle = isGirl ? '#e47b88' : '#d58984';
  ctx.beginPath();
  ctx.ellipse(0, 0, isGirl ? 13 : 12, isGirl ? 5.2 : 4.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = isGirl ? '#b34d5b' : '#9f5d58';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(-13, -0.8);
  ctx.quadraticCurveTo(0, 3.2, 13, -0.8);
  ctx.stroke();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHairTexture(baseHex: string, highlightHex: string, shadowHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, shadowHex);
  grad.addColorStop(0.35, highlightHex);
  grad.addColorStop(0.7, baseHex);
  grad.addColorStop(1, shadowHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Fine silky vertical hair strands
  for (let x = 0; x < 256; x += 3) {
    ctx.fillStyle = x % 6 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, 0, 1.4, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createShirtTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#faf8f5';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle fabric shading & crisp front button placket (at u=0.5 / x=128)
  ctx.fillStyle = 'rgba(210, 204, 198, 0.25)';
  ctx.fillRect(123, 0, 10, 256);
  ctx.fillStyle = '#e2ddd6';
  for (let y = 36; y < 230; y += 36) {
    ctx.beginPath();
    ctx.arc(128, y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createKnitTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f6efe5';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = 'rgba(180, 165, 150, 0.1)';
  for (let x = 0; x < 256; x += 6) {
    ctx.fillRect(x, 0, 2, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createDenimTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#323f56');
  grad.addColorStop(0.5, '#41516c');
  grad.addColorStop(1, '#2b364a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
  for (let i = 0; i < 256; i += 4) {
    ctx.fillRect(i, 0, 1.2, 256);
  }
  ctx.fillStyle = 'rgba(10, 15, 26, 0.08)';
  for (let j = 0; j < 256; j += 4) {
    ctx.fillRect(0, j, 256, 1.2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createRoseBouquet(): THREE.Group {
  const bouquet = new THREE.Group();

  const kraftMat = new THREE.MeshStandardMaterial({ color: 0xd6b798, roughness: 0.76 });
  const tissueMat = new THREE.MeshStandardMaterial({ color: 0xf8f0e8, roughness: 0.7 });

  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 14, 1, true), kraftMat);
  cone.rotation.x = Math.PI;
  cone.position.y = 0.17;
  cone.castShadow = true;
  bouquet.add(cone);

  const innerSheet = new THREE.Mesh(new THREE.ConeGeometry(0.148, 0.25, 12), tissueMat);
  innerSheet.rotation.x = Math.PI;
  innerSheet.position.set(0, 0.24, -0.015);
  bouquet.add(innerSheet);

  // Dusty-pink satin bow + ribbon tails (matching character reference photo)
  const ribbonMat = new THREE.MeshStandardMaterial({ color: 0xe38ea5, roughness: 0.4 });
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
  const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.095, 0.008), ribbonMat);
  tailL.position.set(-0.02, 0.09, 0.06);
  tailL.rotation.z = -0.2;
  const tailR = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.095, 0.008), ribbonMat);
  tailR.position.set(0.02, 0.09, 0.06);
  tailR.rotation.z = 0.2;
  bouquet.add(bowL, bowR, tailL, tailR);

  // Leaves
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f6838, roughness: 0.6 });
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 6), leafMat);
    leaf.scale.set(1.3, 0.24, 0.75);
    leaf.position.set(Math.cos(angle) * 0.105, 0.31, Math.sin(angle) * 0.105);
    leaf.rotation.y = -angle;
    leaf.rotation.z = 0.36;
    bouquet.add(leaf);
  }

  // Red & soft pink roses
  const redRoseMat = new THREE.MeshStandardMaterial({
    color: 0xc21834,
    roughness: 0.44,
    emissive: 0x240207,
  });
  const deepRedMat = new THREE.MeshStandardMaterial({ color: 0x990e26, roughness: 0.44 });
  const pinkRoseMat = new THREE.MeshStandardMaterial({ color: 0xe69eb2, roughness: 0.48 });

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
  const geo = new THREE.SphereGeometry(radius, 28, 20);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    if (y < 0) {
      const t = Math.min(1, -y / radius);
      x *= 1 - t * 0.2;
      z *= 1 - t * 0.2;
      y *= 1.07;
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a smooth continuous hair curl lock using CatmullRomCurve3 + TubeGeometry
 * with smooth taper at tip so hair flows like silky anime strands (never bumpy balls).
 */
function createHairCurlMesh(
  points: THREE.Vector3[],
  baseRadius: number,
  mat: THREE.Material
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points);
  const segs = 16;
  const radSegs = 8;
  const geo = new THREE.TubeGeometry(curve, segs, baseRadius, radSegs, false);

  // Taper radius smoothly from root to soft tip
  const pos = geo.attributes.position;
  const center = new THREE.Vector3();
  const vertex = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    curve.getPointAt(t, center);
    // Gentle swell in upper-middle, tapered point at tip
    const taper = Math.sin(Math.min(1, t * 1.1) * Math.PI * 0.5) * (1 - t * 0.72) + 0.18 * (1 - t);
    for (let j = 0; j <= radSegs; j++) {
      const idx = i * (radSegs + 1) + j;
      vertex.fromBufferAttribute(pos, idx);
      vertex.sub(center);
      // Slightly flatten depth (Z) for natural ribbon-like curl thickness
      vertex.x *= taper * 1.15;
      vertex.y *= taper;
      vertex.z *= taper * 0.72;
      vertex.add(center);
      pos.setXYZ(idx, vertex.x, vertex.y, vertex.z);
    }
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  return mesh;
}

/**
 * Smooth, silky curved back hair sheet with gentle natural S-waves and tapered bottom
 * so hair flows gracefully from behind instead of chunky braids.
 */
function createSilkyHairCurtain(mat: THREE.Material): THREE.Mesh {
  const widthSegs = 14;
  const heightSegs = 18;
  const geo = new THREE.PlaneGeometry(0.28, 0.49, widthSegs, heightSegs);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const x0 = pos.getX(i); // -0.14 .. +0.14
    const y0 = pos.getY(i); // -0.245 .. +0.245
    const u = x0 / 0.14; // -1 .. +1
    const v = 1 - (y0 + 0.245) / 0.49; // 0 at top -> 1 at bottom tip

    // Gentle U-shaped wrap around back of head & shoulders
    const wrapCurve = Math.cos(u * 1.15);
    const widthScale = 0.88 + Math.sin(v * Math.PI * 0.75) * 0.22 - v * 0.14;
    const x = x0 * widthScale;

    // Taper bottom hem into soft natural V/U point
    const edgeDrop = (1 - u * u) * 0.045 * v;
    const y = 0.02 - v * 0.48 - edgeDrop;

    // Gentle S-wave ripples along vertical fall
    const waveZ = Math.sin(v * Math.PI * 3.2 + Math.abs(u) * 0.8) * 0.015 * (0.3 + v * 0.7);
    const z = -0.068 - wrapCurve * 0.065 - v * 0.022 + waveZ;

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  const sheetMat = (mat as THREE.MeshStandardMaterial).clone();
  sheetMat.side = THREE.DoubleSide;
  const mesh = new THREE.Mesh(geo, sheetMat);
  mesh.castShadow = true;
  return mesh;
}

/**
 * Smooth flared trouser/jeans leg mesh using LatheGeometry so pants drape cleanly
 * with subtle folds over sneakers instead of harsh straight cylinders.
 */
function createLatheGeometry(points: Array<[number, number]>): THREE.LatheGeometry {
  const vecs = points.map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(vecs, 16);
}

function createTailoredLegMesh(
  points: Array<[number, number]>,
  mat: THREE.Material
): THREE.Mesh {
  const mesh = new THREE.Mesh(createLatheGeometry(points), mat);
  mesh.castShadow = true;
  return mesh;
}

function buildSneaker(shoeMat: THREE.Material, soleMat: THREE.Material): THREE.Group {
  const foot = new THREE.Group();

  const sole = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.04, 0.238), soleMat);
  sole.position.y = -0.015;
  sole.castShadow = true;

  const upper = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.064, 0.21), shoeMat);
  upper.position.set(0, 0.024, -0.01);
  upper.castShadow = true;

  const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 8), shoeMat);
  toeCap.scale.set(1.0, 0.62, 1.05);
  toeCap.position.set(0, 0.018, 0.082);

  const laceMat = new THREE.MeshStandardMaterial({ color: 0xe3dfd9, roughness: 0.7 });
  for (let i = 0; i < 3; i++) {
    const lace = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.007, 0.012), laceMat);
    lace.position.set(0, 0.058, 0.044 - i * 0.024);
    foot.add(lace);
  }

  foot.add(sole, upper, toeCap);
  return foot;
}

function buildHumanRig(options: {
  skinColor: number;
  isGirl: boolean;
  scale: number;
}): { root: THREE.Group; rig: LimbRig } {
  const root = new THREE.Group();
  root.scale.setScalar(options.scale);
  root.add(createContactShadow());

  // Soft warm emissive skin tint prevents muddy shadow flattening on faces
  const skinMat = new THREE.MeshStandardMaterial({
    color: options.skinColor,
    roughness: 0.52,
    emissive: 0x1a0b08,
  });
  const faceMat = new THREE.MeshStandardMaterial({
    map: createFaceTexture(options.isGirl),
    roughness: 0.5,
    emissive: 0x1b0c09,
  });

  const topMat = options.isGirl
    ? new THREE.MeshStandardMaterial({ map: createKnitTexture(), roughness: 0.75 })
    : new THREE.MeshStandardMaterial({ map: createShirtTexture(), roughness: 0.68 });

  const pantsMat = options.isGirl
    ? new THREE.MeshStandardMaterial({ map: createDenimTexture(), roughness: 0.78 })
    : new THREE.MeshStandardMaterial({ color: 0x16161a, roughness: 0.82 });

  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf9f7f4, roughness: 0.42 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0xe9e5df, roughness: 0.58 });

  const hairMat = options.isGirl
    ? new THREE.MeshStandardMaterial({
        map: createHairTexture('#cb6c83', '#e28da1', '#a0495f'),
        roughness: 0.48,
      })
    : new THREE.MeshStandardMaterial({
        map: createHairTexture('#1a181d', '#343039', '#0e0d10'),
        roughness: 0.5,
      });

  const pelvis = new THREE.Group();
  pelvis.position.y = 0.92;
  root.add(pelvis);

  // Hips / Waistband
  const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.148, 0.16, 16), pantsMat);
  hips.scale.set(1.06, 1, 0.74);
  hips.castShadow = true;
  pelvis.add(hips);

  // Torso
  const torso = new THREE.Group();
  torso.position.y = 0.08;
  pelvis.add(torso);

  const chest = new THREE.Mesh(
    createLatheGeometry(
      options.isGirl
        ? [
            [0.125, 0],
            [0.11, 0.14],
            [0.138, 0.32],
            [0.132, 0.42],
            [0.085, 0.45],
          ]
        : [
            [0.138, 0],
            [0.136, 0.14],
            [0.164, 0.34],
            [0.16, 0.43],
            [0.095, 0.46],
          ]
    ),
    topMat
  );
  chest.rotation.y = Math.PI; // Places u=0.5 button placket on +Z front
  chest.scale.set(1.06, 1, 0.7);
  chest.castShadow = true;
  torso.add(chest);

  if (!options.isGirl) {
    // Boy: Open V-collar + skin neckline + crossbody strap (right shoulder -> left hip)
    const collarL = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.042, 0.054), topMat);
    collarL.position.set(-0.046, 0.445, 0.064);
    collarL.rotation.set(0.28, 0.25, 0.35);
    const collarR = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.042, 0.054), topMat);
    collarR.position.set(0.046, 0.445, 0.064);
    collarR.rotation.set(0.28, -0.25, -0.35);

    const chestSkin = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.105, 8), skinMat);
    chestSkin.rotation.x = Math.PI;
    chestSkin.scale.set(1, 1, 0.4);
    chestSkin.position.set(0, 0.405, 0.095);
    torso.add(collarL, collarR, chestSkin);

    const bagMat = new THREE.MeshStandardMaterial({ color: 0x151518, roughness: 0.46 });
    const metalMat = new THREE.MeshStandardMaterial({
      color: 0xcfd3db,
      roughness: 0.24,
      metalness: 0.85,
    });
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.54, 0.228), bagMat);
    strap.position.set(0, 0.22, 0);
    strap.rotation.z = -0.52;
    torso.add(strap);

    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.024, 0.015), metalMat);
    buckle.position.set(0.02, 0.22, 0.112);
    buckle.rotation.z = -0.52;
    torso.add(buckle);

    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.15, 0.14), bagMat);
    pouch.position.set(0.172, 0.01, -0.02);
    pouch.rotation.z = -0.1;
    pouch.castShadow = true;
    torso.add(pouch);
  } else {
    // Girl: Square-neck skin cutout + silver pendant + black shoulder mini-bag
    const neckLineSkin = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.085, 0.04), skinMat);
    neckLineSkin.position.set(0, 0.415, 0.084);
    torso.add(neckLineSkin);

    const chainMat = new THREE.MeshStandardMaterial({
      color: 0xead8c4,
      roughness: 0.24,
      metalness: 0.85,
    });
    const necklace = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.004, 6, 16), chainMat);
    necklace.rotation.x = Math.PI / 2 + 0.35;
    necklace.position.set(0, 0.44, 0.03);
    torso.add(necklace);

    const purseMat = new THREE.MeshStandardMaterial({ color: 0x17171b, roughness: 0.5 });
    const purse = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.09), purseMat);
    purse.position.set(0.138, 0.05, -0.1);
    purse.rotation.y = 0.25;
    purse.castShadow = true;
    const purseStrap = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.38, 0.17), purseMat);
    purseStrap.position.set(0.108, 0.25, -0.01);
    torso.add(purse, purseStrap);
  }

  // Neck + Sculpted Head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.048, 0.1, 12), skinMat);
  neck.position.y = 0.49;
  torso.add(neck);

  const head = new THREE.Group();
  head.position.y = 0.625;
  torso.add(head);

  const cranium = new THREE.Mesh(createSculptedHeadGeometry(0.122), faceMat);
  cranium.rotation.y = -Math.PI / 2;
  cranium.scale.set(0.94, 1.05, 0.96);
  cranium.castShadow = true;
  head.add(cranium);

  const earL = new THREE.Mesh(new THREE.SphereGeometry(0.023, 8, 8), skinMat);
  earL.scale.set(0.55, 1.1, 0.65);
  earL.position.set(0.115, -0.012, 0);
  const earR = earL.clone();
  earR.position.x = -0.115;
  head.add(earL, earR);

  // Sculpted Hairstyles matching reference photo
  if (!options.isGirl) {
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 14), hairMat);
    crown.position.set(0, 0.036, -0.014);
    crown.scale.set(1.03, 0.92, 1.04);
    crown.castShadow = true;
    head.add(crown);

    // Swept parted curtain bangs curving softly over forehead & temples
    const bangL = createHairCurlMesh(
      [
        new THREE.Vector3(0.012, 0.125, 0.065),
        new THREE.Vector3(0.055, 0.102, 0.112),
        new THREE.Vector3(0.098, 0.045, 0.106),
        new THREE.Vector3(0.115, -0.01, 0.062),
      ],
      0.032,
      hairMat
    );
    const bangR = createHairCurlMesh(
      [
        new THREE.Vector3(-0.012, 0.125, 0.065),
        new THREE.Vector3(-0.055, 0.102, 0.112),
        new THREE.Vector3(-0.098, 0.045, 0.106),
        new THREE.Vector3(-0.115, -0.01, 0.062),
      ],
      0.032,
      hairMat
    );

    // Soft side/back hair locks
    const backNape = new THREE.Mesh(new THREE.SphereGeometry(0.118, 14, 12), hairMat);
    backNape.scale.set(1.02, 0.92, 0.72);
    backNape.position.set(0, -0.02, -0.064);
    head.add(bangL, bangR, backNape);
  } else {
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.132, 18, 14), hairMat);
    crown.position.set(0, 0.036, -0.016);
    crown.scale.set(1.06, 0.96, 1.05);
    crown.castShadow = true;
    head.add(crown);

    // Center-parted front face-framing waves
    const sideBangL = createHairCurlMesh(
      [
        new THREE.Vector3(0.01, 0.128, 0.065),
        new THREE.Vector3(0.078, 0.092, 0.105),
        new THREE.Vector3(0.115, 0.01, 0.088),
        new THREE.Vector3(0.108, -0.08, 0.068),
      ],
      0.034,
      hairMat
    );
    const sideBangR = createHairCurlMesh(
      [
        new THREE.Vector3(-0.01, 0.128, 0.065),
        new THREE.Vector3(-0.078, 0.092, 0.105),
        new THREE.Vector3(-0.115, 0.01, 0.088),
        new THREE.Vector3(-0.108, -0.08, 0.068),
      ],
      0.034,
      hairMat
    );
    head.add(sideBangL, sideBangR);

    // Silky curved back hair curtain + delicate slim wavy shoulder curls in front
    const makeSlimWave = (x0: number, z0: number, amp: number, len: number): THREE.Vector3[] => [
      new THREE.Vector3(x0, 0.04, z0),
      new THREE.Vector3(x0 + amp, -0.08, z0 + 0.015),
      new THREE.Vector3(x0 - amp * 0.8, -0.2, z0 - 0.01),
      new THREE.Vector3(x0 + amp * 0.7, -len, z0 + 0.012),
    ];

    head.add(
      createSilkyHairCurtain(hairMat),
      createHairCurlMesh(makeSlimWave(0.116, 0.032, 0.018, 0.38), 0.025, hairMat),
      createHairCurlMesh(makeSlimWave(-0.116, 0.032, -0.018, 0.38), 0.025, hairMat)
    );

    const clipMat = new THREE.MeshStandardMaterial({ color: 0xa6395b, roughness: 0.42 });
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.022, 0.024), clipMat);
    clip.position.set(0, 0.018, -0.132);
    head.add(clip);
  }

  // Arms factory (anatomical left = +X, anatomical right = -X)
  const makeArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * (options.isGirl ? 0.16 : 0.185), 0.41, 0);
    torso.add(shoulder);

    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.046, 12, 10), topMat);
    shoulderCap.castShadow = true;
    shoulder.add(shoulderCap);

    const upperArm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.041, 0.24, 12),
      topMat
    );
    upperArm.position.y = -0.12;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.y = -0.24;
    shoulder.add(elbow);

    const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.041, 10, 8), topMat);
    elbow.add(elbowCap);

    if (!options.isGirl) {
      // Rolled-up 3/4 white sleeve cuff covering past elbow + bare forearm skin
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.058, 12), topMat);
      cuff.position.y = -0.024;
      elbow.add(cuff);

      const forearmSkin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.028, 0.2, 12),
        skinMat
      );
      forearmSkin.position.y = -0.125;
      forearmSkin.castShadow = true;
      elbow.add(forearmSkin);
    } else {
      const forearm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.039, 0.033, 0.22, 12),
        topMat
      );
      forearm.position.y = -0.11;
      forearm.castShadow = true;
      elbow.add(forearm);
    }

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), skinMat);
    hand.scale.set(0.92, 1.15, 0.78);
    hand.position.y = -0.236;
    elbow.add(hand);

    return { shoulder, elbow, hand };
  };

  const leftArm = makeArm(1);
  const rightArm = makeArm(-1);

  // Tailored wide-leg flare trousers / jeans + platform white sneakers
  const makeLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.086, -0.04, 0);
    pelvis.add(hip);

    const thigh = createTailoredLegMesh(
      [
        [0.072, 0],
        [0.078, -0.18],
        [0.085, -0.42],
      ],
      pantsMat
    );
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.42;
    hip.add(knee);

    // Smooth knee joint cap so kneeling never opens a gap
    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.083, 12, 10), pantsMat);
    knee.add(kneeCap);

    const shin = createTailoredLegMesh(
      [
        [0.084, 0],
        [0.095, -0.22],
        [0.112, -0.41],
        [0.116, -0.43],
      ],
      pantsMat
    );
    knee.add(shin);

    const foot = buildSneaker(shoeMat, soleMat);
    foot.position.set(0, -0.43, 0.042);
    knee.add(foot);

    return { hip, knee };
  };

  const leftLeg = makeLeg(1);
  const rightLeg = makeLeg(-1);

  const bouquetMount = new THREE.Group();
  if (!options.isGirl) {
    bouquetMount.position.set(0, 0.14, 0.36);
    torso.add(bouquetMount);
  } else {
    bouquetMount.position.set(-0.01, -0.21, 0.05);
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
      skinColor: 0xf7d8c7,
      isGirl: false,
      scale: 1.0,
    });
    const builtGirl = buildHumanRig({
      skinColor: 0xfbe0d4,
      isGirl: true,
      scale: 0.935,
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
      this.bouquet.position.set(0, -0.04, 0);
      this.bouquet.rotation.set(0.24, 0, 0);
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

    // Boy kneeling cleanly (back knee rests gently at floor, front sole flat at y=0)
    this.boyRig.pelvis.position.y = THREE.MathUtils.lerp(0.92, 0.56, kneelAmount) + breath * 0.5;
    this.boyRig.torso.rotation.x = THREE.MathUtils.lerp(0, 0.1, kneelAmount);
    this.boyRig.torso.rotation.y = 0;
    this.boyRig.head.rotation.x = THREE.MathUtils.lerp(0, -0.12, kneelAmount);

    this.boyRig.leftHip.rotation.x = THREE.MathUtils.lerp(0, -1.32, kneelAmount);
    this.boyRig.leftKnee.rotation.x = THREE.MathUtils.lerp(0, 1.35, kneelAmount);
    this.boyRig.rightHip.rotation.x = THREE.MathUtils.lerp(0, 0.2, kneelAmount);
    this.boyRig.rightKnee.rotation.x = THREE.MathUtils.lerp(0, 1.42, kneelAmount);

    // Boy arms reach inward together around bouquet when offering, then right arm holds Girl's hand
    const offerArmX = THREE.MathUtils.lerp(0.04, -0.96, offerAmount);
    const offerElbowX = THREE.MathUtils.lerp(-0.15, -0.45, offerAmount);
    this.boyRig.leftShoulder.rotation.set(
      offerArmX,
      0,
      THREE.MathUtils.lerp(0.08, -0.22, offerAmount)
    );
    this.boyRig.leftElbow.rotation.set(offerElbowX, 0, 0);

    const boyRightHandX = THREE.MathUtils.lerp(offerArmX, -0.22, holdHandsAmount);
    const boyRightHandZ = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(-0.08, 0.22, offerAmount),
      -0.27,
      holdHandsAmount
    );
    this.boyRig.rightShoulder.rotation.set(boyRightHandX, 0, boyRightHandZ);
    this.boyRig.rightElbow.rotation.set(
      THREE.MathUtils.lerp(offerElbowX, -0.22, holdHandsAmount),
      0,
      0
    );

    // Girl
    this.girlRig.pelvis.position.y = 0.92 + Math.sin(time * 2.2 + 1) * 0.01;
    this.girlRig.torso.rotation.set(THREE.MathUtils.lerp(0, 0.07, girlReachAmount), 0, 0);
    this.girlRig.head.rotation.set(0.04, 0, 0);
    this.girlRig.leftHip.rotation.x = 0;
    this.girlRig.leftKnee.rotation.x = 0;
    this.girlRig.rightHip.rotation.x = 0;
    this.girlRig.rightKnee.rotation.x = 0;

    this.girlRig.leftShoulder.rotation.set(
      THREE.MathUtils.lerp(0.04, -0.78, girlReachAmount) * (1 - holdHandsAmount) +
        holdHandsAmount * -0.22,
      0,
      THREE.MathUtils.lerp(
        THREE.MathUtils.lerp(0.08, -0.18, girlReachAmount),
        0.27,
        holdHandsAmount
      )
    );
    this.girlRig.leftElbow.rotation.set(
      THREE.MathUtils.lerp(-0.15, -0.45, girlReachAmount) * (1 - holdHandsAmount) +
        holdHandsAmount * -0.22,
      0,
      0
    );

    this.girlRig.rightShoulder.rotation.set(
      THREE.MathUtils.lerp(-0.08, -0.64, Math.max(girlReachAmount, holdHandsAmount)),
      0,
      THREE.MathUtils.lerp(-0.08, 0.14, girlReachAmount) * (1 - holdHandsAmount) +
        holdHandsAmount * -0.1
    );
    this.girlRig.rightElbow.rotation.set(
      THREE.MathUtils.lerp(-0.2, -0.88, Math.max(girlReachAmount, holdHandsAmount)),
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
    const bob = active
      ? Math.abs(c) * 0.035 * Math.min(1, speedRatio)
      : Math.sin(this.walkClock) * 0.008;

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
    const gbob = active
      ? Math.abs(gc) * 0.032 * Math.min(1, speedRatio)
      : Math.sin(this.walkClock + 1) * 0.008;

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
