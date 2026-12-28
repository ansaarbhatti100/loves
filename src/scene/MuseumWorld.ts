import * as THREE from 'three';
import type { MemoryFrameConfig, MuseumConfig } from '../config/museumConfig';
import { CoupleCharacters } from './CoupleCharacters';
import { GalleryRoom } from './GalleryRoom';
import { ProposalRoom, type ScreenScreenState } from './ProposalRoom';

export type WorldPhase =
  | 'cutscene'
  | 'gallery_walk'
  | 'gallery_inspect'
  | 'room2_walk'
  | 'room2_screen'
  | 'free_walk';

export type ActiveRoom = 1 | 2;

export interface WorldCallbacks {
  onSubtitle: (title: string | null, text: string | null) => void;
  onFadeChange: (faded: boolean) => void;
  onScreenProjectUpdate: (
    bounds: { left: number; top: number; width: number; height: number; visible: boolean },
    deskPos: { x: number; y: number; visible: boolean },
    showInteractiveScreen: boolean
  ) => void;
  onOpenLetter: () => void;
  onPhaseChange: (phase: WorldPhase, room: ActiveRoom) => void;
}

export class MuseumWorld {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly galleryRoom: GalleryRoom;
  public readonly proposalRoom: ProposalRoom;
  public readonly couple: CoupleCharacters;

  private config: MuseumConfig;
  private readonly callbacks: WorldCallbacks;

  private phase: WorldPhase = 'cutscene';
  private activeRoom: ActiveRoom = 1;
  private phaseTime = 0;
  private elapsed = 0;
  private rafId = 0;
  private lastTimestamp = 0;
  private inspectedChaosAlready = false;
  private transitioning = false;

  // Free walk state
  private readonly keys = new Set<string>();
  private readonly dpad = { up: false, down: false, left: false, right: false };
  private yaw = 0; // 0 faces -Z
  private pitch = -0.06;
  private isDragging = false;
  private pointerDownPos = { x: 0, y: 0 };
  private lastPointer = { x: 0, y: 0 };
  private readonly couplePos = new THREE.Vector3(0, 0, 5.2);
  private coupleYaw = 0;
  private galleryWalkYaw = 0;
  private inspectStartZ = -9.5;

  // Camera smoothing
  private readonly camPos = new THREE.Vector3(-0.7, 1.9, 9.0);
  private readonly camTarget = new THREE.Vector3(0.2, 1.4, 5.0);
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNDC = new THREE.Vector2();

  private activeInspectFrame: MemoryFrameConfig | null = null;

  constructor(canvas: HTMLCanvasElement, config: MuseumConfig, callbacks: WorldCallbacks) {
    this.config = config;
    this.callbacks = callbacks;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x160b12);

    this.camera = new THREE.PerspectiveCamera(
      52,
      window.innerWidth / window.innerHeight,
      0.1,
      85
    );
    this.updateResponsiveFov();

    this.galleryRoom = new GalleryRoom(config);
    this.proposalRoom = new ProposalRoom();
    this.proposalRoom.group.visible = false;

    this.couple = new CoupleCharacters();
    this.scene.add(this.galleryRoom.group, this.proposalRoom.group, this.couple.group);

    this.bindEvents(canvas);
  }

  private updateResponsiveFov(): void {
    const aspect = window.innerWidth / window.innerHeight;
    // Widen FOV slightly on narrow/portrait mobile screens so 3D frames & big screen stay visible
    this.camera.fov = aspect < 0.85 ? 68 : aspect < 1.15 ? 58 : 50;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  private bindEvents(canvas: HTMLCanvasElement): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    canvas.addEventListener('pointerdown', (e) => {
      this.isDragging = true;
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
      this.lastPointer = { x: e.clientX, y: e.clientY };
    });

    window.addEventListener('pointermove', (e) => {
      if (!this.isDragging) return;
      if (this.phase === 'free_walk') {
        const dx = e.clientX - this.lastPointer.x;
        const dy = e.clientY - this.lastPointer.y;
        this.yaw -= dx * 0.0045;
        this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.0035, -0.35, 0.45);
      }
      this.lastPointer = { x: e.clientX, y: e.clientY };
    });

    window.addEventListener('pointerup', (e) => {
      if (!this.isDragging) return;
      this.isDragging = false;
      const dist = Math.hypot(
        e.clientX - this.pointerDownPos.x,
        e.clientY - this.pointerDownPos.y
      );
      if (dist < 8 && e.target === canvas) {
        this.handleCanvasTap(e.clientX, e.clientY);
      }
    });
  }

  private handleResize = (): void => {
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.updateResponsiveFov();
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    const code = e.code;
    this.keys.add(code);

    if (
      this.phase === 'gallery_walk' ||
      this.phase === 'gallery_inspect' ||
      this.phase === 'room2_walk'
    ) {
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
        this.enterFreeWalk();
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  public setDpadDirection(dir: 'up' | 'down' | 'left' | 'right', pressed: boolean): void {
    this.dpad[dir] = pressed;
    if (pressed && this.phase !== 'free_walk' && this.phase !== 'room2_screen') {
      this.enterFreeWalk();
    }
  }

  private handleCanvasTap(clientX: number, clientY: number): void {
    this.pointerNDC.x = (clientX / window.innerWidth) * 2 - 1;
    this.pointerNDC.y = -(clientY / window.innerHeight) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);

    if (this.activeRoom === 1) {
      const frameMeshes = this.galleryRoom.frames.map((f) => f.mesh);
      const hits = this.raycaster.intersectObjects(frameMeshes, false);
      if (hits.length > 0) {
        const frameId = hits[0].object.userData.frameId as string;
        const found = this.galleryRoom.frames.find((f) => f.config.id === frameId);
        if (found) {
          this.activeInspectFrame = found.config;
          this.callbacks.onSubtitle(found.config.title, found.config.caption);
          return;
        }
      }
    } else {
      const deskHits = this.raycaster.intersectObject(this.proposalRoom.deskEnvelopeMesh, true);
      if (deskHits.length > 0) {
        this.callbacks.onOpenLetter();
        return;
      }
    }

    if (this.activeInspectFrame && this.phase === 'free_walk') {
      this.activeInspectFrame = null;
      this.callbacks.onSubtitle(null, null);
    }
  }

  public updateConfig(newConfig: MuseumConfig): void {
    this.config = newConfig;
    this.galleryRoom.updateDoorwayTitle(newConfig.doorwayTitle);
    this.galleryRoom.refreshFrameTextures(newConfig.memories);
  }

  public updateScreenTexture(state: ScreenScreenState): void {
    this.proposalRoom.drawScreenTexture(state);
  }

  public start(): void {
    this.startOpeningCutscene();
    this.lastTimestamp = performance.now();
    const loop = (now: number) => {
      const dt = Math.min((now - this.lastTimestamp) / 1000, 0.05);
      this.lastTimestamp = now;
      this.tick(dt);
      this.renderer.render(this.scene, this.camera);
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.renderer.dispose();
  }

  public startOpeningCutscene(): void {
    this.transitioning = false;
    this.callbacks.onFadeChange(false);
    this.activeRoom = 1;
    this.galleryRoom.group.visible = true;
    this.proposalRoom.group.visible = false;
    this.couple.group.visible = true;

    this.phase = 'cutscene';
    this.phaseTime = 0;
    this.inspectedChaosAlready = false;
    this.activeInspectFrame = null;
    this.callbacks.onSubtitle(null, null);

    // Position couple facing each other near gallery start (left wall shows portrait + wide selfie)
    this.couple.boy.position.set(0, 0, 2.52);
    this.couple.boy.rotation.set(0, Math.PI, 0);
    this.couple.girl.position.set(0, 0, 1.08);
    this.couple.girl.rotation.set(0, 0, 0);
    this.couple.setBouquetHolder('boy');

    this.couplePos.set(0, 0, 1.8);
    this.coupleYaw = 0;
    this.galleryWalkYaw = 0;
    this.yaw = 0;

    // Framing matching video frame 00:05.0 (showing both characters cleanly with gallery photos behind)
    this.camPos.set(4.1, 1.72, 1.9);
    this.camTarget.set(-0.9, 1.32, 1.8);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);
    this.callbacks.onPhaseChange('cutscene', 1);
  }

  public jumpToGalleryWalk(): void {
    this.transitioning = false;
    this.callbacks.onFadeChange(false);
    this.activeRoom = 1;
    this.galleryRoom.group.visible = true;
    this.proposalRoom.group.visible = false;
    this.couple.group.visible = true;
    this.couple.setBouquetHolder('girl');

    this.couplePos.set(0, 0, 4.5);
    this.coupleYaw = 0;
    this.galleryWalkYaw = 0;
    this.yaw = 0;
    this.inspectedChaosAlready = false;
    this.phase = 'gallery_walk';
    this.phaseTime = 0;
    this.callbacks.onSubtitle(null, null);

    this.placeCoupleSideBySide(0, 4.5, 0);
    this.camPos.set(0, 2.35, 8.9);
    this.camTarget.set(0, 1.55, -2.0);
    this.callbacks.onPhaseChange('gallery_walk', 1);
  }

  public jumpToRoom2(focusScreenImmediately = false): void {
    this.transitioning = false;
    this.callbacks.onFadeChange(false);
    this.activeRoom = 2;
    this.galleryRoom.group.visible = false;
    this.proposalRoom.group.visible = true;
    this.couple.group.visible = true;
    this.couple.setBouquetHolder('girl');
    this.callbacks.onSubtitle(null, null);

    if (focusScreenImmediately) {
      this.couplePos.set(0, 0, -4.8);
      this.placeCoupleSideBySide(0, -4.8, 0);
      this.couple.group.visible = false;
      this.phase = 'room2_screen';
      this.phaseTime = 0;
      const isPortrait = window.innerWidth / window.innerHeight < 0.85;
      this.camPos.set(isPortrait ? 0 : 0.6, 2.36, isPortrait ? -4.1 : -4.45);
      this.camTarget.set(isPortrait ? 0 : 0.72, 2.28, this.proposalRoom.screenZ);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camTarget);
      this.callbacks.onPhaseChange('room2_screen', 2);
    } else {
      this.couplePos.set(0, 0, 7.6);
      this.placeCoupleSideBySide(0, 7.6, 0);
      this.coupleYaw = 0;
      this.yaw = 0;
      this.phase = 'room2_walk';
      this.phaseTime = 0;
      this.camPos.set(0, 2.35, 11.4);
      this.camTarget.set(0, 1.7, 0);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camTarget);
      this.callbacks.onPhaseChange('room2_walk', 2);
    }
  }

  public enterFreeWalk(): void {
    if (this.phase === 'free_walk') return;
    if (this.phase === 'cutscene') {
      this.couple.setBouquetHolder('girl');
      this.placeCoupleSideBySide(this.couplePos.x, this.couplePos.z, 0);
    }
    this.couple.group.visible = true;
    this.phase = 'free_walk';
    this.phaseTime = 0;
    this.callbacks.onSubtitle(null, null);
    this.callbacks.onPhaseChange('free_walk', this.activeRoom);
  }

  public getState(): { phase: WorldPhase; room: ActiveRoom } {
    return { phase: this.phase, room: this.activeRoom };
  }

  private placeCoupleSideBySide(cx: number, cz: number, yaw: number): void {
    // Facing -Z when yaw = 0 -> boy faces Math.PI, girl faces Math.PI
    const rot = Math.PI + yaw;
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);
    const halfGap = 0.28;

    this.couple.boy.position.set(cx - rightX * halfGap, 0, cz - rightZ * halfGap);
    this.couple.boy.rotation.set(0, rot, 0);

    this.couple.girl.position.set(cx + rightX * halfGap, 0, cz + rightZ * halfGap);
    this.couple.girl.rotation.set(0, rot, 0);
  }

  private transitionToRoom2(): void {
    if (this.transitioning) return;
    this.transitioning = true;
    this.callbacks.onSubtitle(null, null);
    this.callbacks.onFadeChange(true);

    window.setTimeout(() => {
      this.activeRoom = 2;
      this.galleryRoom.group.visible = false;
      this.proposalRoom.group.visible = true;
      this.couple.group.visible = true;
      this.couple.setBouquetHolder('girl');

      this.couplePos.set(0, 0, 7.6);
      this.coupleYaw = 0;
      this.yaw = 0;
      this.placeCoupleSideBySide(0, 7.6, 0);

      this.camPos.set(0, 2.35, 11.4);
      this.camTarget.set(0, 1.85, -1.0);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camTarget);

      if (this.phase !== 'free_walk') {
        this.phase = 'room2_walk';
        this.phaseTime = 0;
      }
      this.callbacks.onPhaseChange(this.phase, 2);
      this.callbacks.onFadeChange(false);
      this.transitioning = false;
    }, 520);
  }

  private tick(dt: number): void {
    this.elapsed += dt;
    this.phaseTime += dt;

    if (this.activeRoom === 2) {
      this.proposalRoom.update(this.elapsed);
    }

    switch (this.phase) {
      case 'cutscene':
        this.tickCutscene(dt);
        break;
      case 'gallery_walk':
        this.tickGalleryWalk(dt);
        break;
      case 'gallery_inspect':
        this.tickGalleryInspect(dt);
        break;
      case 'room2_walk':
        this.tickRoom2Walk(dt);
        break;
      case 'room2_screen':
        this.tickRoom2Screen(dt);
        break;
      case 'free_walk':
        this.tickFreeWalk(dt);
        break;
    }

    this.couple.updateCameraFacing(this.camera);

    const showInteractiveScreen =
      this.activeRoom === 2 && (this.phase === 'room2_screen' || this.phase === 'free_walk');
    const bounds = this.proposalRoom.getScreenViewportBounds(
      this.camera,
      window.innerWidth,
      window.innerHeight
    );
    const deskPos = this.proposalRoom.getDeskPromptScreenPos(
      this.camera,
      window.innerWidth,
      window.innerHeight
    );

    this.callbacks.onScreenProjectUpdate(
      bounds,
      deskPos,
      this.activeRoom === 2 && showInteractiveScreen && this.phase === 'room2_screen'
    );
  }

  private tickCutscene(dt: number): void {
    const t = this.phaseTime;
    const smooth = (a: number, b: number, v: number) =>
      THREE.MathUtils.smoothstep(v, a, b);

    // 0 -> 1.1s: boy walks closer to girl
    const approach = smooth(0, 1.05, t);
    // 1.05 -> 2.0s: kneels down & offers bouquet
    const kneelDown = smooth(1.05, 1.95, t);
    // 3.55 -> 4.55s: stands back up smoothly right after handing over bouquet
    const standUp = smooth(3.55, 4.55, t);
    const kneelAmount = kneelDown * (1 - standUp);
    const offerAmount = smooth(1.0, 1.85, t) * (1 - smooth(3.5, 4.4, t));

    // 2.6 -> 4.0s: girl reaches out and takes bouquet
    const girlReach = smooth(2.6, 3.3, t) * (1 - smooth(3.9, 4.6, t));
    // 4.8 -> 6.1s: both turn to face down the hall & hold hands
    const turnToHall = smooth(4.8, 6.1, t);

    if (t < 3.35) {
      this.couple.setBouquetHolder('boy');
    } else {
      this.couple.setBouquetHolder('girl');
    }

    // Subtitle cues matching video timestamps
    if (t >= 1.55 && t < 3.25) {
      this.callbacks.onSubtitle(null, this.config.cutsceneLines.offering);
    } else if (t >= 3.25 && t < 4.55) {
      this.callbacks.onSubtitle(null, this.config.cutsceneLines.receiving);
    } else if (t >= 4.55 && t < 5.8) {
      this.callbacks.onSubtitle(null, this.config.cutsceneLines.standing);
    } else {
      this.callbacks.onSubtitle(null, null);
    }

    // Position and turn choreography
    if (t < 4.8) {
      const boyZ = THREE.MathUtils.lerp(2.52, 2.15, approach);
      const girlZ = 1.08;
      this.couple.boy.position.set(0, 0, boyZ);
      this.couple.boy.rotation.set(0, Math.PI, 0);
      this.couple.girl.position.set(0, 0, girlZ);
      this.couple.girl.rotation.set(0, 0, 0);

      if (t < 1.05) {
        this.couple.applyWalkCycle(dt, 0.7, false, true);
      } else {
        this.couple.applyCutscenePose({
          kneelAmount,
          offerAmount,
          girlReachAmount: girlReach,
          holdHandsAmount: 0,
          time: this.elapsed,
        });
      }
    } else {
      const boyX = THREE.MathUtils.lerp(0, -0.28, turnToHall);
      const boyZ = THREE.MathUtils.lerp(2.15, 1.8, turnToHall);
      const girlX = THREE.MathUtils.lerp(0, 0.28, turnToHall);
      const girlZ = THREE.MathUtils.lerp(1.08, 1.8, turnToHall);
      this.couple.boy.position.set(boyX, 0, boyZ);
      this.couple.girl.position.set(girlX, 0, girlZ);
      this.couple.boy.rotation.y = Math.PI;
      this.couple.girl.rotation.y = THREE.MathUtils.lerp(0, Math.PI, turnToHall);

      this.couple.applyCutscenePose({
        kneelAmount: 0,
        offerAmount: 0,
        girlReachAmount: 0,
        holdHandsAmount: turnToHall,
        time: this.elapsed,
      });
    }

    // Cinematic camera sweep clockwise behind them as they turn down the hall
    const arcBoost = Math.sin(turnToHall * Math.PI) * 1.1;
    const targetCamPos = new THREE.Vector3(
      THREE.MathUtils.lerp(4.1, 0, turnToHall),
      THREE.MathUtils.lerp(1.72, 2.35, turnToHall),
      THREE.MathUtils.lerp(1.9, 6.1, turnToHall) + arcBoost
    );
    const targetLook = new THREE.Vector3(
      THREE.MathUtils.lerp(-0.9, 0, turnToHall),
      THREE.MathUtils.lerp(1.32, 1.62, turnToHall),
      THREE.MathUtils.lerp(1.8, -5.0, turnToHall)
    );
    this.camPos.lerp(targetCamPos, Math.min(1, dt * 4.5));
    this.camTarget.lerp(targetLook, Math.min(1, dt * 4.5));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);

    if (t >= 6.25) {
      this.couplePos.set(0, 0, 1.8);
      this.galleryWalkYaw = 0;
      this.phase = 'gallery_walk';
      this.phaseTime = 0;
      this.callbacks.onPhaseChange('gallery_walk', 1);
    }
  }

  private tickGalleryWalk(dt: number): void {
    const walkSpeed = 3.25;
    this.couplePos.z -= walkSpeed * dt;
    this.couplePos.x = THREE.MathUtils.lerp(this.couplePos.x, 0, Math.min(1, dt * 1.9));
    this.galleryWalkYaw = THREE.MathUtils.lerp(this.galleryWalkYaw, 0, Math.min(1, dt * 3.2));

    this.placeCoupleSideBySide(this.couplePos.x, this.couplePos.z, this.galleryWalkYaw);
    this.couple.applyWalkCycle(dt, 1.0, true);

    const desiredCam = new THREE.Vector3(
      this.couplePos.x * 0.45,
      2.35,
      this.couplePos.z + 4.35
    );
    const desiredLook = new THREE.Vector3(
      this.couplePos.x * 0.3,
      1.65,
      this.couplePos.z - 8.5
    );
    this.camPos.lerp(desiredCam, Math.min(1, dt * 5));
    this.camTarget.lerp(desiredLook, Math.min(1, dt * 5));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);

    // Walk over toward left wall and pause cleanly facing "Partners in Chaos" (like video 00:12.5-00:13.6)
    const chaosFrame = this.galleryRoom.frames.find((f) => f.config.id === 'frame-l3');
    if (!this.inspectedChaosAlready && chaosFrame && this.couplePos.z <= chaosFrame.config.z + 2.5) {
      this.inspectedChaosAlready = true;
      this.activeInspectFrame = chaosFrame.config;
      this.inspectStartZ = this.couplePos.z;
      this.phase = 'gallery_inspect';
      this.phaseTime = 0;
      this.callbacks.onPhaseChange('gallery_inspect', 1);
      return;
    }

    if (this.couplePos.z <= this.galleryRoom.doorwayZ + 0.8) {
      this.transitionToRoom2();
    }
  }

  private tickGalleryInspect(dt: number): void {
    const chaosFrame = this.activeInspectFrame;
    const frameZ = chaosFrame?.z ?? -12.0;

    // 0 -> 1.15s: walk diagonally toward left painting and turn directly toward it (~78 deg)
    const approach = THREE.MathUtils.smoothstep(this.phaseTime, 0, 1.15);
    const turn = THREE.MathUtils.smoothstep(this.phaseTime, 0.2, 1.25);

    this.couplePos.x = THREE.MathUtils.lerp(0, -3.55, approach);
    this.couplePos.z = THREE.MathUtils.lerp(this.inspectStartZ, frameZ + 0.15, approach);
    this.galleryWalkYaw = THREE.MathUtils.lerp(0, 1.36, turn);

    this.placeCoupleSideBySide(this.couplePos.x, this.couplePos.z, this.galleryWalkYaw);
    this.couple.applyWalkCycle(dt, approach < 0.96 ? 0.85 : 0, true);

    if (this.phaseTime >= 1.0 && chaosFrame) {
      this.callbacks.onSubtitle(chaosFrame.title, chaosFrame.caption);
    }

    const targetCam = new THREE.Vector3(
      THREE.MathUtils.lerp(0, -0.72, turn),
      THREE.MathUtils.lerp(2.35, 2.08, turn),
      THREE.MathUtils.lerp(this.couplePos.z + 4.35, frameZ + 1.05, turn)
    );
    const targetLook = new THREE.Vector3(
      THREE.MathUtils.lerp(0, -6.35, turn),
      THREE.MathUtils.lerp(1.65, 2.15, turn),
      THREE.MathUtils.lerp(this.couplePos.z - 8.5, frameZ, turn)
    );
    this.camPos.lerp(targetCam, Math.min(1, dt * 4.2));
    this.camTarget.lerp(targetLook, Math.min(1, dt * 4.2));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);

    if (this.phaseTime >= 3.45) {
      this.callbacks.onSubtitle(null, null);
      this.activeInspectFrame = null;
      this.phase = 'gallery_walk';
      this.phaseTime = 0;
      this.callbacks.onPhaseChange('gallery_walk', 1);
    }
  }

  private tickRoom2Walk(dt: number): void {
    const walkSpeed = 3.05;
    this.couplePos.z -= walkSpeed * dt;
    this.placeCoupleSideBySide(this.couplePos.x, this.couplePos.z, 0);
    this.couple.applyWalkCycle(dt, 1.0, true);

    const desiredCam = new THREE.Vector3(0, 2.35, this.couplePos.z + 4.1);
    const desiredLook = new THREE.Vector3(0.2, 2.1, this.proposalRoom.screenZ);
    this.camPos.lerp(desiredCam, Math.min(1, dt * 4.5));
    this.camTarget.lerp(desiredLook, Math.min(1, dt * 4.5));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);

    if (this.couplePos.z <= -4.4) {
      this.phase = 'room2_screen';
      this.phaseTime = 0;
      this.callbacks.onPhaseChange('room2_screen', 2);
    }
  }

  private tickRoom2Screen(dt: number): void {
    // Gently zoom into the center screen + keep right-side desk & prompt clearly visible (matches 00:17.0)
    const isPortrait = window.innerWidth / window.innerHeight < 0.85;
    const focusZ = isPortrait ? -4.1 : -4.45;
    const desiredCam = new THREE.Vector3(isPortrait ? 0.0 : 0.6, 2.36, focusZ);
    const desiredLook = new THREE.Vector3(isPortrait ? 0.0 : 0.72, 2.28, this.proposalRoom.screenZ);

    this.camPos.lerp(desiredCam, Math.min(1, dt * 3.2));
    this.camTarget.lerp(desiredLook, Math.min(1, dt * 3.2));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);

    // Hide avatars once camera steps ahead of them so they don't block the screen
    this.couple.group.visible = this.camPos.z > -3.7;
    this.couple.applyWalkCycle(dt, 0, true);
  }

  private tickFreeWalk(dt: number): void {
    let forward = 0;
    let strafe = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.dpad.up) forward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.dpad.down) forward -= 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.dpad.left) strafe -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.dpad.right) strafe += 1;

    // Turning with A/D if not dragging, or clean camera-relative movement
    if (strafe !== 0 && !this.isDragging && (this.dpad.left || this.dpad.right)) {
      this.yaw -= strafe * 1.8 * dt;
      strafe = 0;
    }

    const moveSpeed = 4.2;
    let moving = false;
    if (forward !== 0 || strafe !== 0) {
      moving = true;
      const fwdVec = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const rightVec = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      const delta = new THREE.Vector3()
        .addScaledVector(fwdVec, forward)
        .addScaledVector(rightVec, strafe)
        .normalize()
        .multiplyScalar(moveSpeed * dt);

      this.couplePos.add(delta);
      this.coupleYaw = THREE.MathUtils.lerp(
        this.coupleYaw,
        Math.atan2(-delta.x, -delta.z),
        Math.min(1, dt * 8)
      );
    }

    // Clamp bounds inside active room
    if (this.activeRoom === 1) {
      this.couplePos.x = THREE.MathUtils.clamp(this.couplePos.x, -5.2, 5.2);
      this.couplePos.z = THREE.MathUtils.clamp(this.couplePos.z, -30.0, 8.2);
      if (this.couplePos.z <= this.galleryRoom.doorwayZ + 0.5 && Math.abs(this.couplePos.x) < 2.4) {
        this.transitionToRoom2();
      }
      // Auto-display nearest close painting caption when nearby
      let nearest: MemoryFrameConfig | null = null;
      let bestDist = 4.2;
      for (const f of this.galleryRoom.frames) {
        const d = this.couplePos.distanceTo(f.inspectWorldPos);
        if (d < bestDist) {
          bestDist = d;
          nearest = f.config;
        }
      }
      if (nearest && nearest !== this.activeInspectFrame) {
        this.activeInspectFrame = nearest;
        this.callbacks.onSubtitle(nearest.title, nearest.caption);
      } else if (!nearest && this.activeInspectFrame && !moving) {
        // Keep clicked frame visible until walking away
      } else if (!nearest && moving && this.activeInspectFrame) {
        this.activeInspectFrame = null;
        this.callbacks.onSubtitle(null, null);
      }
    } else {
      this.couplePos.x = THREE.MathUtils.clamp(this.couplePos.x, -5.8, 5.8);
      this.couplePos.z = THREE.MathUtils.clamp(this.couplePos.z, -10.5, 9.2);
    }

    this.placeCoupleSideBySide(this.couplePos.x, this.couplePos.z, this.yaw);
    this.couple.applyWalkCycle(dt, moving ? 1.0 : 0, true);

    const camOffset = new THREE.Vector3(
      Math.sin(this.yaw) * 4.1,
      2.35 - this.pitch * 1.4,
      Math.cos(this.yaw) * 4.1
    );
    const desiredCam = this.couplePos.clone().add(camOffset);
    const desiredLook = this.couplePos
      .clone()
      .add(new THREE.Vector3(-Math.sin(this.yaw) * 4.5, 1.55 + this.pitch * 2.2, -Math.cos(this.yaw) * 4.5));

    this.camPos.lerp(desiredCam, Math.min(1, dt * 7));
    this.camTarget.lerp(desiredLook, Math.min(1, dt * 7));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);
  }
}
