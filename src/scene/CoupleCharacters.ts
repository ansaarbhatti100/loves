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

interface DualRect {
  fx0: number;
  fx1: number;
  fy0: number;
  fy1: number;
  /** Optional bottom X shift for sheared standing leg crops in front photo */
  fxBot0?: number;
  fxBot1?: number;
  bx0: number;
  bx1: number;
  by0: number;
  by1: number;
  bxBot0?: number;
  bxBot1?: number;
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
 * Projects front-facing triangles (normal.z >= 0) onto the Front character half
 * and back-facing triangles (normal.z < 0) onto the Back character half of a
 * 1024x1024 atlas, compensating for vertical shear on leg crops.
 */
function projectDualAtlasUVs(
  sourceGeo: THREE.BufferGeometry,
  halfW: number,
  minY: number,
  maxY: number,
  rect: DualRect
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

  const fxB0 = rect.fxBot0 ?? rect.fx0;
  const fxB1 = rect.fxBot1 ?? rect.fx1;
  const bxB0 = rect.bxBot0 ?? rect.bx0;
  const bxB1 = rect.bxBot1 ?? rect.bx1;

  for (let i = 0; i < pos.count; i += 3) {
    vA.fromBufferAttribute(pos, i);
    vB.fromBufferAttribute(pos, i + 1);
    vC.fromBufferAttribute(pos, i + 2);
    cb.subVectors(vC, vB);
    ab.subVectors(vA, vB);
    cb.cross(ab); // Face normal

    const isFront = cb.z >= 0;

    for (let k = 0; k < 3; k++) {
      const vi = i + k;
      const vx = pos.getX(vi);
      const vy = pos.getY(vi);
      const tTop = THREE.MathUtils.clamp((vy - minY) / ySpan, 0, 1); // 0=bottom, 1=top
      const tBot = 1 - tTop;

      const normX = THREE.MathUtils.clamp((vx / halfW + 1) * 0.5, 0.03, 0.97);
      let px: number;
      let py: number;

      if (isFront) {
        const rx0 = THREE.MathUtils.lerp(rect.fx0, fxB0, tBot);
        const rx1 = THREE.MathUtils.lerp(rect.fx1, fxB1, tBot);
        px = THREE.MathUtils.lerp(rx0, rx1, normX);
        py = THREE.MathUtils.lerp(rect.fy1, rect.fy0, tTop);
      } else {
        // Mirror X horizontally on back view so anatomical left/right align cleanly
        const rx0 = THREE.MathUtils.lerp(rect.bx0, bxB0, tBot);
        const rx1 = THREE.MathUtils.lerp(rect.bx1, bxB1, tBot);
        px = THREE.MathUtils.lerp(rx0, rx1, 1 - normX);
        py = THREE.MathUtils.lerp(rect.by1, rect.by0, tTop);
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
 * Builds a single-region alpha-cutout curved card directly from the atlas
 * (used for exact hair bangs, cascading back hair curtain, and side curls).
 */
function createAtlasHairCard(options: {
  atlasMat: THREE.Material;
  width: number;
  height: number;
  px0: number;
  px1: number;
  py0: number;
  py1: number;
  curveDepth: number;
  waveAmp?: number;
  flipHorizontal?: boolean;
}): THREE.Mesh {
  const { width, height, px0, px1, py0, py1, curveDepth, waveAmp = 0, flipHorizontal = false } =
    options;
  const geo = new THREE.PlaneGeometry(width, height, 10, 14);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const nx = x / (width * 0.5); // -1..1
    const vNorm = 1 - (y + height * 0.5) / height; // 0 top .. 1 bottom

    // Curve gently around head/shoulders
    const zCurve = (1 - nx * nx) * curveDepth + Math.sin(vNorm * Math.PI * 2.5) * waveAmp;
    pos.setZ(i, zCurve);

    const uFrac = flipHorizontal ? 1 - (nx + 1) * 0.5 : (nx + 1) * 0.5;
    const px = THREE.MathUtils.lerp(px0, px1, uFrac);
    const py = THREE.MathUtils.lerp(py0, py1, vNorm);
    uv.setXY(i, px / ATLAS_SIZE, 1 - py / ATLAS_SIZE);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, options.atlasMat);
  mesh.castShadow = true;
  return mesh;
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
      x *= 1 - t * 0.16;
      z *= 1 - t * 0.16;
      y *= 1.05;
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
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

  // Crossed 3D planes using the exact isolated bouquet PNG from the reference photo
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

  // Inner solid core cone so looking straight down from above never looks hollow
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

  // Opaque atlas material (uses 16px RGB edge dilation for seamless 3D wrap)
  const solidAtlasMat = new THREE.MeshStandardMaterial({
    map: options.atlasTex,
    roughness: 0.62,
    emissive: 0x160e0d,
  });

  // Alpha-cutout atlas material for hair cards
  const cutoutAtlasMat = new THREE.MeshStandardMaterial({
    map: options.atlasTex,
    alphaTest: 0.42,
    transparent: false,
    side: THREE.DoubleSide,
    roughness: 0.56,
    emissive: 0x120a0b,
  });

  const skinMat = new THREE.MeshStandardMaterial({
    color: options.isGirl ? 0xfbe0d4 : 0xf6d5c4,
    roughness: 0.52,
    emissive: 0x1a0b08,
  });

  const sleeveMat = options.isGirl
    ? new THREE.MeshStandardMaterial({ map: createKnitTexture(), roughness: 0.74 })
    : new THREE.MeshStandardMaterial({ color: 0xf7f5f2, roughness: 0.66 });

  const pelvis = new THREE.Group();
  pelvis.position.y = 0.92;
  root.add(pelvis);

  // Hips / Waistband mapped directly from photo waist band
  const hipsGeo = projectDualAtlasUVs(
    createLatheGeometry([
      [0.142, -0.075],
      [0.135, 0.0],
      [0.128, 0.075],
    ]),
    0.142,
    -0.075,
    0.075,
    options.isGirl
      ? { fx0: 165, fx1: 328, fy0: 452, fy1: 525, bx0: 685, bx1: 856, by0: 452, by1: 525 }
      : { fx0: 189, fx1: 367, fy0: 432, fy1: 510, bx0: 660, bx1: 860, by0: 432, by1: 510 }
  );
  const hips = new THREE.Mesh(hipsGeo, solidAtlasMat);
  hips.scale.set(1.06, 1, 0.72);
  hips.castShadow = true;
  pelvis.add(hips);

  // Torso mapped directly from photo shirt+crossbody / sweater+bag
  const torso = new THREE.Group();
  torso.position.y = 0.075;
  pelvis.add(torso);

  const rawTorsoGeo = createLatheGeometry(
    options.isGirl
      ? [
          [0.128, 0],
          [0.118, 0.14],
          [0.142, 0.31],
          [0.136, 0.42],
          [0.088, 0.45],
        ]
      : [
          [0.138, 0],
          [0.14, 0.14],
          [0.166, 0.34],
          [0.162, 0.43],
          [0.095, 0.46],
        ]
  );
  const torsoHalfW = options.isGirl ? 0.142 : 0.166;
  const torsoGeo = projectDualAtlasUVs(
    rawTorsoGeo,
    torsoHalfW,
    0,
    0.45,
    options.isGirl
      ? { fx0: 175, fx1: 342, fy0: 205, fy1: 452, bx0: 678, bx1: 858, by0: 205, by1: 452 }
      : { fx0: 186, fx1: 334, fy0: 196, fy1: 432, bx0: 650, bx1: 855, by0: 198, by1: 436 }
  );
  const chest = new THREE.Mesh(torsoGeo, solidAtlasMat);
  chest.scale.set(1.06, 1, 0.7);
  chest.castShadow = true;
  torso.add(chest);

  // Neck + Sculpted Head mapped directly with exact photo Face & Hair
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.048, 0.1, 12), skinMat);
  neck.position.y = 0.485;
  torso.add(neck);

  const head = new THREE.Group();
  head.position.y = 0.625;
  torso.add(head);

  const headRadius = 0.126;
  const rawHeadGeo = createSculptedHeadGeometry(headRadius);
  const headGeo = projectDualAtlasUVs(
    rawHeadGeo,
    headRadius,
    -headRadius * 1.05,
    headRadius,
    options.isGirl
      ? { fx0: 180, fx1: 330, fy0: 16, fy1: 204, bx0: 690, bx1: 858, by0: 16, by1: 204 }
      : { fx0: 190, fx1: 330, fy0: 14, fy1: 200, bx0: 702, bx1: 842, by0: 20, by1: 200 }
  );
  const cranium = new THREE.Mesh(headGeo, solidAtlasMat);
  cranium.scale.set(0.96, 1.04, 0.94);
  cranium.castShadow = true;
  head.add(cranium);

  // Exact alpha-cutout hair silhouette cards from the reference photo & back view
  if (!options.isGirl) {
    // Boy front messy parted bangs crown card
    const frontHair = createAtlasHairCard({
      atlasMat: cutoutAtlasMat,
      width: 0.295,
      height: 0.185,
      px0: 184,
      px1: 336,
      py0: 12,
      py1: 118,
      curveDepth: 0.052,
    });
    frontHair.position.set(0, 0.068, 0.072);

    // Boy back layered hair card
    const backHair = createAtlasHairCard({
      atlasMat: cutoutAtlasMat,
      width: 0.295,
      height: 0.29,
      px0: 698,
      px1: 846,
      py0: 18,
      py1: 185,
      curveDepth: -0.052,
      flipHorizontal: true,
    });
    backHair.position.set(0, 0.025, -0.066);
    head.add(frontHair, backHair);
  } else {
    // Girl front wavy crown & face-framing pink side waves
    const leftSideCurl = createAtlasHairCard({
      atlasMat: cutoutAtlasMat,
      width: 0.135,
      height: 0.44,
      px0: 298,
      px1: 368,
      py0: 36,
      py1: 365,
      curveDepth: 0.032,
      waveAmp: 0.01,
    });
    leftSideCurl.position.set(0.105, -0.105, 0.032);
    leftSideCurl.rotation.y = 0.22;

    const rightSideCurl = createAtlasHairCard({
      atlasMat: cutoutAtlasMat,
      width: 0.135,
      height: 0.44,
      px0: 144,
      px1: 214,
      py0: 36,
      py1: 365,
      curveDepth: 0.032,
      waveAmp: 0.01,
    });
    rightSideCurl.position.set(-0.105, -0.105, 0.032);
    rightSideCurl.rotation.y = -0.22;

    const crownBangs = createAtlasHairCard({
      atlasMat: cutoutAtlasMat,
      width: 0.285,
      height: 0.165,
      px0: 170,
      px1: 342,
      py0: 14,
      py1: 120,
      curveDepth: 0.05,
    });
    crownBangs.position.set(0, 0.082, 0.068);

    // Girl back long wavy dusty-pink hair curtain directly from GirlBack image!
    const backHairCurtain = createAtlasHairCard({
      atlasMat: cutoutAtlasMat,
      width: 0.41,
      height: 0.68,
      px0: 642,
      px1: 902,
      py0: 16,
      py1: 448,
      curveDepth: -0.062,
      waveAmp: 0.016,
      flipHorizontal: true,
    });
    backHairCurtain.position.set(0, -0.175, -0.072);

    head.add(crownBangs, leftSideCurl, rightSideCurl, backHairCurtain);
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
      // Rolled-up 3/4 white shirt sleeve cuff + forearm skin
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

  // Legs + Sneakers factory mapped directly from photo front & back pants/jeans/sneakers!
  const makeLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.086, -0.04, 0);
    pelvis.add(hip);

    const isLeftAnatomical = side === 1;

    // Thigh UV box (compensates for subtle stance diagonal in front photo)
    const thighRect: DualRect = options.isGirl
      ? isLeftAnatomical
        ? {
            fx0: 247, fx1: 328, fxBot0: 262, fxBot1: 356, fy0: 510, fy1: 715,
            bx0: 685, bx1: 770, bxBot0: 672, bxBot1: 768, by0: 510, by1: 715,
          }
        : {
            fx0: 165, fx1: 247, fxBot0: 162, fxBot1: 256, fy0: 510, fy1: 715,
            bx0: 770, bx1: 856, bxBot0: 772, bxBot1: 868, by0: 510, by1: 715,
          }
      : isLeftAnatomical
      ? {
          fx0: 278, fx1: 367, fxBot0: 246, fxBot1: 346, fy0: 495, fy1: 715,
          bx0: 660, bx1: 760, bxBot0: 668, bxBot1: 762, by0: 495, by1: 715,
        }
      : {
          fx0: 189, fx1: 278, fxBot0: 152, fxBot1: 244, fy0: 495, fy1: 715,
          bx0: 760, bx1: 860, bxBot0: 762, bxBot1: 862, by0: 495, by1: 715,
        };

    const rawThighGeo = createLatheGeometry([
      [0.072, 0],
      [0.078, -0.18],
      [0.085, -0.42],
    ]);
    const thighGeo = projectDualAtlasUVs(rawThighGeo, 0.085, -0.42, 0, thighRect);
    const thigh = new THREE.Mesh(thighGeo, solidAtlasMat);
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.42;
    hip.add(knee);

    const kneeCapGeo = projectDualAtlasUVs(
      new THREE.SphereGeometry(0.083, 12, 10),
      0.083,
      -0.083,
      0.083,
      thighRect
    );
    knee.add(new THREE.Mesh(kneeCapGeo, solidAtlasMat));

    // Shin + Wide-leg hem UV box
    const shinRect: DualRect = options.isGirl
      ? isLeftAnatomical
        ? {
            fx0: 262, fx1: 356, fxBot0: 289, fxBot1: 416, fy0: 715, fy1: 950,
            bx0: 672, bx1: 768, bxBot0: 648, bxBot1: 766, by0: 715, by1: 950,
          }
        : {
            fx0: 162, fx1: 256, fxBot0: 161, fxBot1: 288, fy0: 715, fy1: 950,
            bx0: 772, bx1: 868, bxBot0: 767, bxBot1: 884, by0: 715, by1: 950,
          }
      : isLeftAnatomical
      ? {
          fx0: 246, fx1: 346, fxBot0: 228, fxBot1: 332, fy0: 715, fy1: 948,
          bx0: 668, bx1: 762, bxBot0: 656, bxBot1: 760, by0: 715, by1: 948,
        }
      : {
          fx0: 152, fx1: 244, fxBot0: 124, fxBot1: 227, fy0: 715, fy1: 948,
          bx0: 762, bx1: 862, bxBot0: 762, bxBot1: 866, by0: 715, by1: 948,
        };

    const rawShinGeo = createLatheGeometry([
      [0.084, 0],
      [0.095, -0.22],
      [0.112, -0.41],
      [0.116, -0.43],
    ]);
    const shinGeo = projectDualAtlasUVs(rawShinGeo, 0.116, -0.43, 0, shinRect);
    const shin = new THREE.Mesh(shinGeo, solidAtlasMat);
    shin.castShadow = true;
    knee.add(shin);

    // Chunky White Platform Sneaker mapped from photo shoe area
    const shoeRect: DualRect = options.isGirl
      ? isLeftAnatomical
        ? { fx0: 274, fx1: 396, fy0: 950, fy1: 1004, bx0: 656, bx1: 764, by0: 950, by1: 1004 }
        : { fx0: 170, fx1: 270, fy0: 950, fy1: 1004, bx0: 768, bx1: 876, by0: 950, by1: 1004 }
      : isLeftAnatomical
      ? { fx0: 245, fx1: 344, fy0: 948, fy1: 1004, bx0: 654, bx1: 758, by0: 948, by1: 1004 }
      : { fx0: 104, fx1: 230, fy0: 948, fy1: 1004, bx0: 766, bx1: 874, by0: 948, by1: 1004 };

    const foot = new THREE.Group();
    foot.position.set(0, -0.43, 0.04);
    const shoeBox = projectDualAtlasUVs(
      new THREE.BoxGeometry(0.116, 0.082, 0.232),
      0.058,
      -0.041,
      0.041,
      shoeRect
    );
    const shoeMesh = new THREE.Mesh(shoeBox, solidAtlasMat);
    shoeMesh.position.y = 0.005;
    shoeMesh.castShadow = true;

    const toeCapGeo = projectDualAtlasUVs(
      new THREE.SphereGeometry(0.056, 12, 8),
      0.056,
      -0.056,
      0.056,
      shoeRect
    );
    const toeCap = new THREE.Mesh(toeCapGeo, solidAtlasMat);
    toeCap.scale.set(1.0, 0.65, 1.05);
    toeCap.position.set(0, -0.002, 0.095);
    foot.add(shoeMesh, toeCap);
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
