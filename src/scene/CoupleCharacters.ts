import * as THREE from 'three';
import bouquetUrl from '../assets/characters/bouquet.png';
import boyAtlasUrl from '../assets/characters/boy-atlas.png';
import girlAtlasUrl from '../assets/characters/girl-atlas.png';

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

interface TriZoneUV {
  front: { x0: number; x1: number; y0: number; y1: number };
  back: { x0: number; x1: number; y0: number; y1: number };
  side: { x0: number; x1: number; y0: number; y1: number };
  /** Minimum |normal.z| threshold to count as front/back instead of side */
  zThreshold?: number;
}

const ATLAS_SIZE = 1024;
const texLoader = new THREE.TextureLoader();

function loadAtlasTexture(url: string): THREE.Texture {
  const tex = texLoader.load(url);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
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

/**
 * Projects front-facing triangles onto `zone.front`, back-facing triangles onto
 * `zone.back`, and side-facing triangles cleanly onto `zone.side` (pure interior
 * garment/skin swatch) so side views NEVER sample edge/background pixels.
 */
function projectTriZoneUVs(
  sourceGeo: THREE.BufferGeometry,
  halfW: number,
  minY: number,
  maxY: number,
  zone: TriZoneUV
): THREE.BufferGeometry {
  const geo = sourceGeo.index ? sourceGeo.toNonIndexed() : sourceGeo.clone();
  const pos = geo.attributes.position;
  const uv = new Float32Array(pos.count * 2);

  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const cb = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ySpan = Math.max(0.001, maxY - minY);
  const zThresh = zone.zThreshold ?? 0.42;

  for (let i = 0; i < pos.count; i += 3) {
    vA.fromBufferAttribute(pos, i);
    vB.fromBufferAttribute(pos, i + 1);
    vC.fromBufferAttribute(pos, i + 2);
    cb.subVectors(vC, vB);
    ab.subVectors(vA, vB);
    cb.cross(ab).normalize();

    const mode: 'front' | 'back' | 'side' =
      cb.z >= zThresh ? 'front' : cb.z <= -zThresh ? 'back' : 'side';

    for (let k = 0; k < 3; k++) {
      const vi = i + k;
      const vx = pos.getX(vi);
      const vy = pos.getY(vi);
      const vz = pos.getZ(vi);
      const tTop = THREE.MathUtils.clamp((vy - minY) / ySpan, 0, 1);

      let px: number;
      let py: number;

      if (mode === 'front') {
        const normX = THREE.MathUtils.clamp((vx / halfW + 1) * 0.5, 0.02, 0.98);
        px = THREE.MathUtils.lerp(zone.front.x0, zone.front.x1, normX);
        py = THREE.MathUtils.lerp(zone.front.y1, zone.front.y0, tTop);
      } else if (mode === 'back') {
        const normX = THREE.MathUtils.clamp(1 - (vx / halfW + 1) * 0.5, 0.02, 0.98);
        px = THREE.MathUtils.lerp(zone.back.x0, zone.back.x1, normX);
        py = THREE.MathUtils.lerp(zone.back.y1, zone.back.y0, tTop);
      } else {
        // Side triangles sample cleanly inside pure garment/skin swatch using Z
        const normZ = THREE.MathUtils.clamp((vz / halfW + 1) * 0.5, 0.1, 0.9);
        px = THREE.MathUtils.lerp(zone.side.x0, zone.side.x1, normZ);
        py = THREE.MathUtils.lerp(zone.side.y1, zone.side.y0, tTop);
      }

      uv[vi * 2] = px / ATLAS_SIZE;
      uv[vi * 2 + 1] = 1 - py / ATLAS_SIZE;
    }
  }

  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Projects the pure front face oval strictly onto the front face area of the head
 * while keeping cheeks, sides, ears, and back cleanly on pure skin swatch.
 */
function projectHeadFaceUVs(
  sourceGeo: THREE.BufferGeometry,
  radius: number,
  faceBox: { x0: number; x1: number; y0: number; y1: number },
  skinSwatch: { x0: number; x1: number; y0: number; y1: number }
): THREE.BufferGeometry {
  const geo = sourceGeo.index ? sourceGeo.toNonIndexed() : sourceGeo.clone();
  const pos = geo.attributes.position;
  const uv = new Float32Array(pos.count * 2);

  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const cb = new THREE.Vector3();
  const ab = new THREE.Vector3();

  const faceW = radius * 0.68;
  const faceMinY = -radius * 0.85;
  const faceMaxY = radius * 0.58;

  for (let i = 0; i < pos.count; i += 3) {
    vA.fromBufferAttribute(pos, i);
    vB.fromBufferAttribute(pos, i + 1);
    vC.fromBufferAttribute(pos, i + 2);
    cb.subVectors(vC, vB);
    ab.subVectors(vA, vB);
    cb.cross(ab).normalize();

    const avgX = (vA.x + vB.x + vC.x) / 3;
    const avgY = (vA.y + vB.y + vC.y) / 3;
    const isFrontFace =
      cb.z > 0.36 &&
      Math.abs(avgX) < faceW * 1.15 &&
      avgY > faceMinY - 0.02 &&
      avgY < faceMaxY + 0.02;

    for (let k = 0; k < 3; k++) {
      const vi = i + k;
      const vx = pos.getX(vi);
      const vy = pos.getY(vi);

      let px: number;
      let py: number;
      if (isFrontFace) {
        const nx = THREE.MathUtils.clamp((vx / faceW + 1) * 0.5, 0, 1);
        const ny = THREE.MathUtils.clamp((vy - faceMinY) / (faceMaxY - faceMinY), 0, 1);
        px = THREE.MathUtils.lerp(faceBox.x0, faceBox.x1, nx);
        py = THREE.MathUtils.lerp(faceBox.y1, faceBox.y0, ny);
      } else {
        px = (skinSwatch.x0 + skinSwatch.x1) * 0.5;
        py = (skinSwatch.y0 + skinSwatch.y1) * 0.5;
      }

      uv[vi * 2] = px / ATLAS_SIZE;
      uv[vi * 2 + 1] = 1 - py / ATLAS_SIZE;
    }
  }

  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Maps a single pure interior atlas rectangle (no white background edges) around a 3D mesh.
 */
function projectSwatchUVs(
  sourceGeo: THREE.BufferGeometry,
  swatch: { x0: number; x1: number; y0: number; y1: number },
  minY: number,
  maxY: number
): THREE.BufferGeometry {
  const geo = sourceGeo.index ? sourceGeo.toNonIndexed() : sourceGeo.clone();
  const pos = geo.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  const span = Math.max(0.001, maxY - minY);

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const angle = (Math.atan2(vx, vz) / (Math.PI * 2)) + 0.5;
    const tTop = THREE.MathUtils.clamp((vy - minY) / span, 0, 1);

    const px = THREE.MathUtils.lerp(swatch.x0, swatch.x1, angle);
    const py = THREE.MathUtils.lerp(swatch.y1, swatch.y0, tTop);
    uv[i * 2] = px / ATLAS_SIZE;
    uv[i * 2 + 1] = 1 - py / ATLAS_SIZE;
  }

  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

function createLatheGeometry(points: Array<[number, number]>): THREE.LatheGeometry {
  const vecs = points.map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(vecs, 20);
}

function createSculptedHeadGeometry(radius: number): THREE.SphereGeometry {
  const geo = new THREE.SphereGeometry(radius, 28, 22);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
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

function createHairCurlMesh(
  points: THREE.Vector3[],
  baseRadius: number,
  mat: THREE.Material
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points);
  const segs = 16;
  const radSegs = 8;
  const geo = new THREE.TubeGeometry(curve, segs, baseRadius, radSegs, false);

  const pos = geo.attributes.position;
  const center = new THREE.Vector3();
  const vertex = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    curve.getPointAt(t, center);
    const taper =
      Math.sin(Math.min(1, t * 1.1) * Math.PI * 0.5) * (1 - t * 0.72) + 0.18 * (1 - t);
    for (let j = 0; j <= radSegs; j++) {
      const idx = i * (radSegs + 1) + j;
      vertex.fromBufferAttribute(pos, idx);
      vertex.sub(center);
      vertex.x *= taper * 1.12;
      vertex.y *= taper;
      vertex.z *= taper * 0.78;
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
 * Thick sculpted 3D wavy pink hair shell for Girl's back (solid 3D volume, zero thin planes).
 */
function createGirlBackHairShell(
  atlasTex: THREE.Texture,
  swatch: { x0: number; x1: number; y0: number; y1: number }
): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(-0.145, 0.04);
  shape.quadraticCurveTo(0, 0.08, 0.145, 0.04);
  shape.bezierCurveTo(0.165, -0.14, 0.155, -0.34, 0.115, -0.46);
  shape.quadraticCurveTo(0, -0.52, -0.115, -0.46);
  shape.bezierCurveTo(-0.155, -0.34, -0.165, -0.14, -0.145, 0.04);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.07,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 3,
    curveSegments: 14,
  });

  // Bend gently around head & shoulders and add soft horizontal S-wave ripples
  const pos = geo.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);

    const vNorm = THREE.MathUtils.clamp((0.06 - y) / 0.56, 0, 1);
    const uNorm = THREE.MathUtils.clamp((x + 0.16) / 0.32, 0, 1);

    // Curve inward at sides to hug head/shoulders cleanly
    const wrap = (x / 0.16) * (x / 0.16) * 0.045;
    const wave = Math.sin(vNorm * Math.PI * 3.0) * 0.012 * (0.25 + vNorm * 0.75);
    z = -0.12 + z + wrap + wave;
    pos.setZ(i, z);

    const px = THREE.MathUtils.lerp(swatch.x0, swatch.x1, uNorm);
    const py = THREE.MathUtils.lerp(swatch.y0, swatch.y1, vNorm);
    uv[i * 2] = px / ATLAS_SIZE;
    uv[i * 2 + 1] = 1 - py / ATLAS_SIZE;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    map: atlasTex,
    roughness: 0.48,
    emissive: 0x1a080c,
  });
  const mesh = new THREE.Mesh(geo, mat);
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

function createKnitTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f5eee4';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = 'rgba(180, 164, 148, 0.11)';
  for (let x = 0; x < 128; x += 5) {
    ctx.fillRect(x, 0, 1.5, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createRoseBouquet(bouquetTex: THREE.Texture): THREE.Group {
  const bouquet = new THREE.Group();
  const cardMat = new THREE.MeshStandardMaterial({
    map: bouquetTex,
    alphaTest: 0.42,
    transparent: false,
    side: THREE.DoubleSide,
    roughness: 0.55,
    emissive: 0x160a0c,
  });

  const planeA = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.42), cardMat);
  planeA.position.y = 0.21;
  planeA.castShadow = true;

  const planeB = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.41), cardMat);
  planeB.position.y = 0.21;
  planeB.rotation.y = Math.PI * 0.36;
  planeB.castShadow = true;

  const planeC = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.41), cardMat);
  planeC.position.y = 0.21;
  planeC.rotation.y = -Math.PI * 0.36;
  planeC.castShadow = true;

  const innerCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.085, 0.26, 10),
    new THREE.MeshStandardMaterial({ color: 0xd5b696, roughness: 0.8 })
  );
  innerCone.rotation.x = Math.PI;
  innerCone.position.y = 0.17;

  bouquet.add(innerCone, planeA, planeB, planeC);
  return bouquet;
}

function buildHumanRig(options: {
  atlasTex: THREE.Texture;
  isGirl: boolean;
  scale: number;
}): { root: THREE.Group; rig: LimbRig } {
  const root = new THREE.Group();
  root.scale.setScalar(options.scale);
  root.add(createContactShadow());

  const solidAtlasMat = new THREE.MeshStandardMaterial({
    map: options.atlasTex,
    roughness: 0.62,
    emissive: 0x150d0c,
  });

  const skinMat = new THREE.MeshStandardMaterial({
    color: options.isGirl ? 0xfbe0d4 : 0xf6d5c4,
    roughness: 0.52,
    emissive: 0x1a0b08,
  });

  const sleeveMat = options.isGirl
    ? new THREE.MeshStandardMaterial({ map: createKnitTexture(), roughness: 0.74 })
    : new THREE.MeshStandardMaterial({ color: 0xf7f5f2, roughness: 0.66 });

  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf9f7f4, roughness: 0.42 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0xe9e5df, roughness: 0.58 });

  const hairSwatch = options.isGirl
    ? { x0: 716, x1: 832, y0: 68, y1: 310 }
    : { x0: 735, x1: 810, y0: 42, y1: 118 };

  const hairMat = new THREE.MeshStandardMaterial({
    map: options.atlasTex,
    roughness: 0.48,
    emissive: options.isGirl ? 0x18080c : 0x050506,
  });

  const pelvis = new THREE.Group();
  pelvis.position.y = 0.92;
  root.add(pelvis);

  // Hips / Waistband (pure interior pants swatches so zero white stripes appear)
  const boyPantsSwatch = { x0: 695, x1: 750, y0: 520, y1: 860 };
  const girlDenimFrontSwatch = { x0: 186, x1: 238, y0: 525, y1: 860 };
  const girlDenimBackSwatch = { x0: 694, x1: 760, y0: 485, y1: 740 };

  const hipsGeo = projectTriZoneUVs(
    createLatheGeometry([
      [0.144, -0.075],
      [0.136, 0.0],
      [0.13, 0.075],
    ]),
    0.144,
    -0.075,
    0.075,
    options.isGirl
      ? {
          front: { x0: 180, x1: 320, y0: 458, y1: 525 },
          back: { x0: 692, x1: 848, y0: 458, y1: 525 },
          side: girlDenimFrontSwatch,
        }
      : {
          front: boyPantsSwatch,
          back: boyPantsSwatch,
          side: boyPantsSwatch,
        }
  );
  const hips = new THREE.Mesh(hipsGeo, solidAtlasMat);
  hips.scale.set(1.04, 1, 0.86);
  hips.castShadow = true;
  pelvis.add(hips);

  // Torso (fuller 3D depth; front/back use photo shirt/sweater, sides use pure fabric swatch)
  const torso = new THREE.Group();
  torso.position.y = 0.075;
  pelvis.add(torso);

  const rawTorsoGeo = createLatheGeometry(
    options.isGirl
      ? [
          [0.128, 0],
          [0.122, 0.14],
          [0.144, 0.31],
          [0.138, 0.42],
          [0.088, 0.45],
        ]
      : [
          [0.138, 0],
          [0.142, 0.14],
          [0.166, 0.34],
          [0.162, 0.43],
          [0.095, 0.46],
        ]
  );
  const torsoHalfW = options.isGirl ? 0.144 : 0.166;
  const torsoGeo = projectTriZoneUVs(
    rawTorsoGeo,
    torsoHalfW,
    0,
    0.45,
    options.isGirl
      ? {
          front: { x0: 200, x1: 312, y0: 208, y1: 444 },
          back: { x0: 708, x1: 830, y0: 220, y1: 440 },
          side: { x0: 212, x1: 236, y0: 290, y1: 360 },
        }
      : {
          front: { x0: 206, x1: 314, y0: 200, y1: 430 },
          back: { x0: 696, x1: 836, y0: 202, y1: 432 },
          side: { x0: 220, x1: 242, y0: 300, y1: 360 },
        }
  );
  const chest = new THREE.Mesh(torsoGeo, solidAtlasMat);
  chest.scale.set(1.04, 1, 0.86);
  chest.castShadow = true;
  torso.add(chest);

  // Sculpted 3D bags matching the photo (Boy satchel + Girl mini shoulder bag)
  const bagMat = new THREE.MeshStandardMaterial({ color: 0x17171b, roughness: 0.48 });
  if (!options.isGirl) {
    const satchel = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.13), bagMat);
    satchel.position.set(0.175, 0.01, -0.02);
    satchel.rotation.z = -0.1;
    satchel.castShadow = true;
    torso.add(satchel);
  } else {
    const purse = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.13, 0.085), bagMat);
    purse.position.set(0.145, 0.04, -0.08);
    purse.rotation.y = 0.25;
    purse.castShadow = true;
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.36, 0.18), bagMat);
    strap.position.set(0.115, 0.24, -0.01);
    torso.add(purse, strap);
  }

  // Neck + Sculpted Head with exact Front Face Oval & clean side skin
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.048, 0.1, 12), skinMat);
  neck.position.y = 0.485;
  torso.add(neck);

  const head = new THREE.Group();
  head.position.y = 0.625;
  torso.add(head);

  const headRadius = 0.125;
  const rawHeadGeo = createSculptedHeadGeometry(headRadius);
  const headGeo = projectHeadFaceUVs(
    rawHeadGeo,
    headRadius,
    options.isGirl
      ? { x0: 218, x1: 294, y0: 78, y1: 180 }
      : { x0: 222, x1: 302, y0: 72, y1: 178 },
    options.isGirl
      ? { x0: 242, x1: 266, y0: 136, y1: 148 }
      : { x0: 250, x1: 274, y0: 132, y1: 144 }
  );
  const cranium = new THREE.Mesh(headGeo, solidAtlasMat);
  cranium.scale.set(0.95, 1.05, 0.96);
  cranium.castShadow = true;
  head.add(cranium);

  const earL = new THREE.Mesh(new THREE.SphereGeometry(0.023, 8, 8), skinMat);
  earL.scale.set(0.55, 1.1, 0.65);
  earL.position.set(0.116, -0.012, 0);
  const earR = earL.clone();
  earR.position.x = -0.116;
  head.add(earL, earR);

  // Pure 3D Volumetric Sculpted Hair (NO flat paper cards sticking out!)
  if (!options.isGirl) {
    const crownGeo = projectSwatchUVs(
      new THREE.SphereGeometry(0.132, 18, 14),
      hairSwatch,
      -0.132,
      0.132
    );
    const crown = new THREE.Mesh(crownGeo, hairMat);
    crown.position.set(0, 0.036, -0.015);
    crown.scale.set(1.03, 0.92, 1.04);
    crown.castShadow = true;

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

    const napeGeo = projectSwatchUVs(
      new THREE.SphereGeometry(0.12, 14, 12),
      hairSwatch,
      -0.12,
      0.12
    );
    const backNape = new THREE.Mesh(napeGeo, hairMat);
    backNape.scale.set(1.02, 0.92, 0.72);
    backNape.position.set(0, -0.02, -0.065);
    head.add(crown, bangL, bangR, backNape);
  } else {
    const crownGeo = projectSwatchUVs(
      new THREE.SphereGeometry(0.134, 18, 14),
      hairSwatch,
      -0.134,
      0.134
    );
    const crown = new THREE.Mesh(crownGeo, hairMat);
    crown.position.set(0, 0.036, -0.016);
    crown.scale.set(1.06, 0.96, 1.05);
    crown.castShadow = true;

    const sideBangL = createHairCurlMesh(
      [
        new THREE.Vector3(0.01, 0.128, 0.065),
        new THREE.Vector3(0.078, 0.092, 0.105),
        new THREE.Vector3(0.115, 0.01, 0.088),
        new THREE.Vector3(0.108, -0.08, 0.068),
      ],
      0.033,
      hairMat
    );
    const sideBangR = createHairCurlMesh(
      [
        new THREE.Vector3(-0.01, 0.128, 0.065),
        new THREE.Vector3(-0.078, 0.092, 0.105),
        new THREE.Vector3(-0.115, 0.01, 0.088),
        new THREE.Vector3(-0.108, -0.08, 0.068),
      ],
      0.033,
      hairMat
    );

    const makeSlimWave = (x0: number, z0: number, amp: number, len: number): THREE.Vector3[] => [
      new THREE.Vector3(x0, 0.04, z0),
      new THREE.Vector3(x0 + amp, -0.08, z0 + 0.015),
      new THREE.Vector3(x0 - amp * 0.8, -0.2, z0 - 0.01),
      new THREE.Vector3(x0 + amp * 0.7, -len, z0 + 0.012),
    ];

    const backHairShell = createGirlBackHairShell(options.atlasTex, {
      x0: 694,
      x1: 848,
      y0: 42,
      y1: 390,
    });

    head.add(
      crown,
      sideBangL,
      sideBangR,
      backHairShell,
      createHairCurlMesh(makeSlimWave(0.116, 0.032, 0.018, 0.36), 0.024, hairMat),
      createHairCurlMesh(makeSlimWave(-0.116, 0.032, -0.018, 0.36), 0.024, hairMat)
    );
  }

  // Arms factory (anatomical left = +X, anatomical right = -X)
  const makeArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * (options.isGirl ? 0.16 : 0.184), 0.41, 0);
    torso.add(shoulder);

    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.046, 12, 10), sleeveMat);
    shoulderCap.castShadow = true;
    shoulder.add(shoulderCap);

    const upperArm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.041, 0.24, 12),
      sleeveMat
    );
    upperArm.position.y = -0.12;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.y = -0.24;
    shoulder.add(elbow);

    const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.041, 10, 8), sleeveMat);
    elbow.add(elbowCap);

    if (!options.isGirl) {
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.056, 12), sleeveMat);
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
        new THREE.CylinderGeometry(0.039, 0.034, 0.22, 12),
        sleeveMat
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

  // Legs + Chunky White Sneakers (pure interior swatches — zero white streaks or knee blobs!)
  const makeLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.086, -0.04, 0);
    pelvis.add(hip);

    const thighZone: TriZoneUV = options.isGirl
      ? { front: girlDenimFrontSwatch, back: girlDenimBackSwatch, side: girlDenimFrontSwatch }
      : { front: boyPantsSwatch, back: boyPantsSwatch, side: boyPantsSwatch };

    const rawThighGeo = createLatheGeometry([
      [0.074, 0],
      [0.08, -0.18],
      [0.087, -0.42],
    ]);
    const thighGeo = projectTriZoneUVs(rawThighGeo, 0.087, -0.42, 0, thighZone);
    const thigh = new THREE.Mesh(thighGeo, solidAtlasMat);
    thigh.scale.set(1.0, 1, 0.94);
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.42;
    hip.add(knee);

    const kneeCapGeo = projectSwatchUVs(
      new THREE.SphereGeometry(0.084, 12, 10),
      options.isGirl ? girlDenimFrontSwatch : boyPantsSwatch,
      -0.084,
      0.084
    );
    knee.add(new THREE.Mesh(kneeCapGeo, solidAtlasMat));

    const shinZone: TriZoneUV = options.isGirl
      ? {
          front: { x0: 186, x1: 238, y0: 680, y1: 940 },
          back: { x0: 694, x1: 758, y0: 680, y1: 940 },
          side: girlDenimFrontSwatch,
        }
      : { front: boyPantsSwatch, back: boyPantsSwatch, side: boyPantsSwatch };

    const rawShinGeo = createLatheGeometry([
      [0.085, 0],
      [0.096, -0.22],
      [0.112, -0.41],
      [0.116, -0.43],
    ]);
    const shinGeo = projectTriZoneUVs(rawShinGeo, 0.116, -0.43, 0, shinZone);
    const shin = new THREE.Mesh(shinGeo, solidAtlasMat);
    shin.scale.set(1.0, 1, 0.94);
    shin.castShadow = true;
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
    const boyAtlas = loadAtlasTexture(boyAtlasUrl);
    const girlAtlas = loadAtlasTexture(girlAtlasUrl);
    const bouquetTex = loadAtlasTexture(bouquetUrl);

    const builtBoy = buildHumanRig({
      atlasTex: boyAtlas,
      isGirl: false,
      scale: 1.0,
    });
    const builtGirl = buildHumanRig({
      atlasTex: girlAtlas,
      isGirl: true,
      scale: 0.935,
    });

    this.boy = builtBoy.root;
    this.boyRig = builtBoy.rig;
    this.girl = builtGirl.root;
    this.girlRig = builtGirl.rig;

    this.bouquet = createRoseBouquet(bouquetTex);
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

  public applyCutscenePose(options: {
    kneelAmount: number;
    offerAmount: number;
    girlReachAmount: number;
    holdHandsAmount: number;
    time: number;
  }): void {
    const { kneelAmount, offerAmount, girlReachAmount, holdHandsAmount, time } = options;
    const breath = Math.sin(time * 2.2) * 0.012;

    this.boyRig.pelvis.position.y = THREE.MathUtils.lerp(0.92, 0.56, kneelAmount) + breath * 0.5;
    this.boyRig.torso.rotation.x = THREE.MathUtils.lerp(0, 0.1, kneelAmount);
    this.boyRig.torso.rotation.y = 0;
    this.boyRig.head.rotation.x = THREE.MathUtils.lerp(0, -0.12, kneelAmount);

    this.boyRig.leftHip.rotation.x = THREE.MathUtils.lerp(0, -1.32, kneelAmount);
    this.boyRig.leftKnee.rotation.x = THREE.MathUtils.lerp(0, 1.35, kneelAmount);
    this.boyRig.rightHip.rotation.x = THREE.MathUtils.lerp(0, 0.2, kneelAmount);
    this.boyRig.rightKnee.rotation.x = THREE.MathUtils.lerp(0, 1.42, kneelAmount);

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
