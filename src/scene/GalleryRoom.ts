import * as THREE from 'three';
import type { MemoryFrameConfig, MuseumConfig } from '../config/museumConfig';
import { loadMemoryTexture } from '../textures/memoryArt';

export interface InteractiveFrameHandle {
  config: MemoryFrameConfig;
  mesh: THREE.Mesh;
  artMaterial: THREE.MeshStandardMaterial;
  inspectWorldPos: THREE.Vector3;
  lookWorldPos: THREE.Vector3;
}

export class GalleryRoom {
  public readonly group = new THREE.Group();
  public readonly frames: InteractiveFrameHandle[] = [];
  public readonly doorwayZ = -29.8;

  private doorwayLabelMesh!: THREE.Mesh;
  private readonly roomWidth = 13.2;
  private readonly roomHeight = 5.6;
  private readonly startZ = 9.5;
  private readonly endZ = -30.5;

  constructor(config: MuseumConfig) {
    this.buildArchitecture(config.doorwayTitle);
    this.buildFrames(config.memories);
    this.buildLighting();
  }

  private buildArchitecture(doorwayTitle: string): void {
    const length = this.startZ - this.endZ;
    const centerZ = (this.startZ + this.endZ) / 2;

    // Cream marble gallery floor
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xf0e6d4,
      roughness: 0.42,
      metalness: 0.05,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(this.roomWidth, length), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, centerZ);
    floor.receiveShadow = true;
    this.group.add(floor);

    // Off-white / warm greige side walls
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0xd5cdc4,
      roughness: 0.85,
    });
    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(length, this.roomHeight), wallMat);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-this.roomWidth / 2, this.roomHeight / 2, centerZ);
    leftWall.receiveShadow = true;

    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(length, this.roomHeight), wallMat);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(this.roomWidth / 2, this.roomHeight / 2, centerZ);
    rightWall.receiveShadow = true;
    this.group.add(leftWall, rightWall);

    // Back entrance wall (burgundy like the video)
    const burgundyMat = new THREE.MeshStandardMaterial({
      color: 0x4f0d2f,
      roughness: 0.78,
    });
    const backWall = new THREE.Mesh(
      new THREE.PlaneGeometry(this.roomWidth, this.roomHeight),
      burgundyMat
    );
    backWall.position.set(0, this.roomHeight / 2, this.startZ);
    this.group.add(backWall);

    // Gold baseboard trim along both side walls
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xc29a48,
      roughness: 0.35,
      metalness: 0.65,
    });
    [-this.roomWidth / 2 + 0.04, this.roomWidth / 2 - 0.04].forEach((x) => {
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, length), goldMat);
      trim.position.set(x, 0.12, centerZ);
      this.group.add(trim);
    });

    // Burgundy structural pillars & gold plinths between gallery bays
    const pillarZs = [8.2, 1.7, -8.8, -18.5, -28.0];
    const pillarGeo = new THREE.BoxGeometry(0.55, this.roomHeight, 0.72);
    const plinthGeo = new THREE.BoxGeometry(0.68, 0.32, 0.84);
    for (const pz of pillarZs) {
      for (const side of [-1, 1]) {
        const px = side * (this.roomWidth / 2 - 0.22);
        const pillar = new THREE.Mesh(pillarGeo, burgundyMat);
        pillar.position.set(px, this.roomHeight / 2, pz);
        pillar.castShadow = true;
        pillar.receiveShadow = true;

        const plinth = new THREE.Mesh(plinthGeo, goldMat);
        plinth.position.set(px, 0.16, pz);

        const cap = new THREE.Mesh(plinthGeo, goldMat);
        cap.scale.set(1, 0.55, 1);
        cap.position.set(px, this.roomHeight - 0.09, pz);

        this.group.add(pillar, plinth, cap);
      }
    }

    // Dark ceiling + warm golden linear ceiling strips (matching video 00:10-00:12)
    const ceilingMat = new THREE.MeshStandardMaterial({ color: 0x151216, roughness: 0.9 });
    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(this.roomWidth, length), ceilingMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, this.roomHeight, centerZ);
    this.group.add(ceiling);

    const lightStripMat = new THREE.MeshBasicMaterial({ color: 0xffe4a8 });
    [-4.3, 4.3].forEach((x) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, length - 1.5), lightStripMat);
      strip.position.set(x, this.roomHeight - 0.03, centerZ);
      this.group.add(strip);
    });
    for (let z = 6; z >= -28; z -= 6.5) {
      const crossStrip = new THREE.Mesh(
        new THREE.BoxGeometry(this.roomWidth - 1.4, 0.05, 0.14),
        lightStripMat
      );
      crossStrip.position.set(0, this.roomHeight - 0.03, z);
      this.group.add(crossStrip);
    }

    // Far burgundy wall with wide framed doorway leading into Room 2
    const doorWidth = 4.5;
    const doorHeight = 3.85;
    const sideWallW = (this.roomWidth - doorWidth) / 2;

    const endLeft = new THREE.Mesh(
      new THREE.BoxGeometry(sideWallW, this.roomHeight, 0.4),
      burgundyMat
    );
    endLeft.position.set(-(doorWidth / 2 + sideWallW / 2), this.roomHeight / 2, this.endZ);

    const endRight = new THREE.Mesh(
      new THREE.BoxGeometry(sideWallW, this.roomHeight, 0.4),
      burgundyMat
    );
    endRight.position.set(doorWidth / 2 + sideWallW / 2, this.roomHeight / 2, this.endZ);

    const endTop = new THREE.Mesh(
      new THREE.BoxGeometry(doorWidth, this.roomHeight - doorHeight, 0.4),
      burgundyMat
    );
    endTop.position.set(0, doorHeight + (this.roomHeight - doorHeight) / 2, this.endZ);
    this.group.add(endLeft, endRight, endTop);

    // Gold doorway arch trim
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorWidth + 0.3, 0.16, 0.48), goldMat);
    lintel.position.set(0, doorHeight + 0.04, this.endZ);
    const jambL = new THREE.Mesh(new THREE.BoxGeometry(0.16, doorHeight, 0.48), goldMat);
    jambL.position.set(-doorWidth / 2 - 0.04, doorHeight / 2, this.endZ);
    const jambR = new THREE.Mesh(new THREE.BoxGeometry(0.16, doorHeight, 0.48), goldMat);
    jambR.position.set(doorWidth / 2 + 0.04, doorHeight / 2, this.endZ);
    this.group.add(lintel, jambL, jambR);

    // Glowing preview vestibule inside doorway so you see Room 2's warm pink glow ahead!
    const portalBackdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(doorWidth + 1.2, doorHeight + 0.4),
      new THREE.MeshBasicMaterial({ color: 0x3b0b24 })
    );
    portalBackdrop.position.set(0, doorHeight / 2, this.endZ - 1.8);
    const miniCarpet = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 2.4),
      new THREE.MeshBasicMaterial({ color: 0xe35483 })
    );
    miniCarpet.rotation.x = -Math.PI / 2;
    miniCarpet.position.set(0, 0.02, this.endZ - 1.0);

    const miniFrame = new THREE.Mesh(
      new THREE.BoxGeometry(2.74, 1.54, 0.06),
      goldMat
    );
    miniFrame.position.set(0, 2.05, this.endZ - 1.76);

    const miniScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 1.4),
      new THREE.MeshBasicMaterial({ map: this.makeMiniScreenTexture() })
    );
    miniScreen.position.set(0, 2.05, this.endZ - 1.71);
    this.group.add(portalBackdrop, miniCarpet, miniFrame, miniScreen);

    // Mini glowing candles flanking doorway carpet preview
    const miniCandleMat = new THREE.MeshBasicMaterial({ color: 0xfff5e0 });
    const miniFlameMat = new THREE.MeshBasicMaterial({ color: 0xffd578 });
    [-0.82, 0.82].forEach((cx) => {
      [-0.5, -1.2].forEach((czOffset) => {
        const mc = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.22, 8), miniCandleMat);
        mc.position.set(cx, 0.11, this.endZ + czOffset);
        const mf = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.07, 6), miniFlameMat);
        mf.position.set(cx, 0.25, this.endZ + czOffset);
        this.group.add(mc, mf);
      });
    });

    // Overhead dark sign plaque above doorway
    const signBack = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.56, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x161217, roughness: 0.6 })
    );
    signBack.position.set(0, doorHeight + 0.72, this.endZ + 0.18);
    const signBorder = new THREE.Mesh(new THREE.BoxGeometry(3.32, 0.66, 0.08), goldMat);
    signBorder.position.set(0, doorHeight + 0.72, this.endZ + 0.16);

    this.doorwayLabelMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(3.05, 0.46),
      new THREE.MeshBasicMaterial({ map: this.makeSignTexture(doorwayTitle) })
    );
    this.doorwayLabelMesh.position.set(0, doorHeight + 0.72, this.endZ + 0.25);
    this.group.add(signBorder, signBack, this.doorwayLabelMesh);
  }

  private makeMiniScreenTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 288;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fff3f6';
    ctx.fillRect(0, 0, 512, 288);
    ctx.fillStyle = '#2c1721';
    ctx.font = '600 24px "DM Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Do you love me? ♥', 256, 118);
    ctx.fillStyle = '#67c893';
    ctx.beginPath();
    ctx.roundRect(148, 150, 96, 42, 8);
    ctx.fill();
    ctx.fillStyle = '#e15c5c';
    ctx.beginPath();
    ctx.roundRect(268, 150, 96, 42, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '700 18px "DM Sans", sans-serif';
    ctx.fillText('YES', 196, 177);
    ctx.fillText('NO', 316, 177);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private makeSignTexture(text: string): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 768;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#171219';
    ctx.fillRect(0, 0, 768, 128);
    ctx.fillStyle = '#f2dcb0';
    ctx.font = '600 40px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 384, 64);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  public updateDoorwayTitle(title: string): void {
    const mat = this.doorwayLabelMesh.material as THREE.MeshBasicMaterial;
    mat.map?.dispose();
    mat.map = this.makeSignTexture(title);
    mat.needsUpdate = true;
  }

  private buildFrames(memories: MemoryFrameConfig[]): void {
    const goldFrameMat = new THREE.MeshStandardMaterial({
      color: 0xc59d4a,
      roughness: 0.34,
      metalness: 0.65,
    });
    const matBoardMat = new THREE.MeshStandardMaterial({
      color: 0xfbf7f0,
      roughness: 0.85,
    });

    memories.forEach((mem, idx) => {
      const isLeft = mem.side === 'left';
      const wallX = isLeft ? -this.roomWidth / 2 + 0.06 : this.roomWidth / 2 - 0.06;
      const rotY = isLeft ? Math.PI / 2 : -Math.PI / 2;

      const frameGroup = new THREE.Group();
      frameGroup.position.set(wallX, 2.35, mem.z);
      frameGroup.rotation.y = rotY;

      // Outer gold frame box
      const outer = new THREE.Mesh(
        new THREE.BoxGeometry(mem.width + 0.28, mem.height + 0.28, 0.12),
        goldFrameMat
      );
      outer.castShadow = true;
      frameGroup.add(outer);

      // Inner cream mat
      const matBoard = new THREE.Mesh(
        new THREE.BoxGeometry(mem.width + 0.1, mem.height + 0.1, 0.135),
        matBoardMat
      );
      frameGroup.add(matBoard);

      // Artwork plane
      const artMat = new THREE.MeshStandardMaterial({
        roughness: 0.52,
        metalness: 0.02,
      });
      const initialTex = loadMemoryTexture(mem, idx, (loadedTex) => {
        artMat.map = loadedTex;
        artMat.needsUpdate = true;
      });
      artMat.map = initialTex;

      const artMesh = new THREE.Mesh(new THREE.PlaneGeometry(mem.width, mem.height), artMat);
      artMesh.position.z = 0.075;
      artMesh.userData = { frameId: mem.id };
      frameGroup.add(artMesh);

      this.group.add(frameGroup);

      // Compute inspect camera/couple target in world space
      const inwardOffset = isLeft ? 3.2 : -3.2;
      const inspectWorldPos = new THREE.Vector3(wallX + inwardOffset, 0, mem.z);
      const lookWorldPos = new THREE.Vector3(wallX, 2.25, mem.z);

      this.frames.push({
        config: mem,
        mesh: artMesh,
        artMaterial: artMat,
        inspectWorldPos,
        lookWorldPos,
      });
    });
  }

  public refreshFrameTextures(memories: MemoryFrameConfig[]): void {
    memories.forEach((mem, idx) => {
      const handle = this.frames.find((f) => f.config.id === mem.id);
      if (!handle) return;
      handle.config = mem;
      const tex = loadMemoryTexture(mem, idx, (loadedTex) => {
        handle.artMaterial.map = loadedTex;
        handle.artMaterial.needsUpdate = true;
      });
      handle.artMaterial.map = tex;
      handle.artMaterial.needsUpdate = true;
    });
  }

  private buildLighting(): void {
    const hemi = new THREE.HemisphereLight(0xfff5e4, 0x5c3645, 1.35);
    this.group.add(hemi);

    const keyDir = new THREE.DirectionalLight(0xfff3de, 1.35);
    keyDir.position.set(3.5, 5.2, 6);
    keyDir.castShadow = true;
    keyDir.shadow.mapSize.set(1024, 1024);
    keyDir.shadow.camera.near = 0.5;
    keyDir.shadow.camera.far = 42;
    keyDir.shadow.camera.left = -9;
    keyDir.shadow.camera.right = 9;
    keyDir.shadow.camera.top = 18;
    keyDir.shadow.camera.bottom = -28;
    keyDir.shadow.bias = -0.0005;
    this.group.add(keyDir);

    // Warm gallery fill lights down the hall (lightweight, 2 point lights total)
    const midLight = new THREE.PointLight(0xffe9c7, 22, 26, 1.4);
    midLight.position.set(0, 4.7, -8);
    const farLight = new THREE.PointLight(0xffe9c7, 22, 26, 1.4);
    farLight.position.set(0, 4.7, -23);
    this.group.add(midLight, farLight);
  }
}
