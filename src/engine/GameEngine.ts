import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ZoneDefinition } from '../types/curriculum';
import {
  AvatarCustomization,
  EngineHudSnapshot,
  GraphicsPreset,
  InputMoveVector,
  NearbyInteractable,
  Vec3Tuple,
} from '../types/game';
import { ProceduralAudio } from './audio';
import { clampToPlayableRadius, groundHeightAt, resolveCircleCollisions } from './collision';
import { detectSoftwareGl } from './isSoftwareGl';
import { CharacterRig, createCharacterRig, updateCharacterRigColors } from './models';
import { LoadedZoneHandle, loadZoneIntoScene } from './ZoneLoader';

export interface GameEngineCallbacks {
  onHudUpdate: (snapshot: EngineHudSnapshot) => void;
  onInteractRequest: (target: NearbyInteractable) => void;
  onContextLost: (lost: boolean) => void;
  onPositionCheckpoint: (pos: Vec3Tuple) => void;
}

const _camTarget = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

const PLAYER_RADIUS = 0.45;
const WALK_SPEED = 5.4;
const SPRINT_SPEED = 8.6;
const GRAVITY = 21.0;
const JUMP_VELOCITY = 7.8;
const COYOTE_TIME = 0.11;
const JUMP_BUFFER_TIME = 0.13;
const INTERACT_DISTANCE = 3.4;

export class GameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private pmrem: THREE.PMREMGenerator;
  private envTex: THREE.Texture;
  private isSoftwareGl: boolean;
  private resizeObserver: ResizeObserver;
  private callbacks: GameEngineCallbacks;
  public audio: ProceduralAudio;

  private loadedZone: LoadedZoneHandle | null = null;
  private playerRig: CharacterRig | null = null;
  private currentZoneDef: ZoneDefinition;
  private currentAvatar: AvatarCustomization;
  private graphicsPreset: GraphicsPreset;
  private cameraSensitivity = 1.0;

  private completedEncounters = new Set<string>();
  private inspectedObjects = new Set<string>();

  // Mode & loop control
  private mode: 'title' | 'playing' | 'paused' = 'title';
  private modalBlockingInput = false;
  private frameId = 0;
  private isTimeoutFrame = false;
  private lastTimeMs = 0;
  private elapsed = 0;
  private hudTimer = 0;
  private checkpointTimer = 0;
  private fpsSamples = 60;
  private disposed = false;

  // Player kinematics
  private playerPos = new THREE.Vector3(0, 0, 17.5);
  private playerVelY = 0;
  private playerYaw = Math.PI;
  private isGrounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private gaitPhase = 0;
  private footstepAccum = 0;
  private scaleX = 1;
  private scaleY = 1;
  private isSprinting = false;

  // Camera orbit
  private camYaw = 0; // behind player looking north (-Z)
  private camPitch = 0.34;
  private camDistance = 9.2;
  private pointerDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private activePointerId: number | null = null;

  // Input states
  private keysHeld = new Set<string>();
  private touchMove: InputMoveVector = { x: 0, z: 0, sprint: false };
  private lastNearby: NearbyInteractable | null = null;

  constructor(
    container: HTMLElement,
    initialZone: ZoneDefinition,
    initialAvatar: AvatarCustomization,
    initialPosition: Vec3Tuple,
    graphicsPreset: GraphicsPreset,
    callbacks: GameEngineCallbacks
  ) {
    this.container = container;
    this.currentZoneDef = initialZone;
    this.currentAvatar = initialAvatar;
    this.graphicsPreset = graphicsPreset;
    this.callbacks = callbacks;
    this.audio = new ProceduralAudio();
    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && graphicsPreset === 'high',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = initialZone.palette.exposure;
    this.applyRendererQuality();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.renderer.setSize(width, height);
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(54, width / height, 0.15, 220);

    // Zero-dependency procedural studio environment map for metallic/glass PBR
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTex = this.pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTex;

    this.playerPos.set(
      initialPosition.x,
      groundHeightAt(initialPosition.x, initialPosition.z),
      initialPosition.z
    );
    this.playerYaw = initialZone.spawn.facingYaw;
    this.camYaw = 0;

    this.loadZone(initialZone, false);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.bindEvents();
    this.lastTimeMs = performance.now();
    this.scheduleNextFrame();
  }

  private applyRendererQuality(): void {
    const isLow = this.graphicsPreset === 'low';
    const dpr = this.isSoftwareGl
      ? 1
      : isLow
      ? Math.min(window.devicePixelRatio || 1, 1.0)
      : Math.min(window.devicePixelRatio || 1, 2.0);
    this.renderer.setPixelRatio(dpr);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && !isLow;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }

  public loadZone(zone: ZoneDefinition, resetToSpawn = true): void {
    this.currentZoneDef = zone;

    if (this.playerRig) {
      this.scene.remove(this.playerRig.root);
      this.playerRig.root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          const ms = Array.isArray(obj.material) ? obj.material : [obj.material];
          ms.forEach((m) => m.dispose());
        }
      });
      this.playerRig = null;
    }

    if (this.loadedZone) {
      this.loadedZone.dispose();
      this.loadedZone = null;
    }

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.loadedZone = loadZoneIntoScene(this.scene, zone, {
      isLowQuality: this.graphicsPreset === 'low',
      isSoftwareGl: this.isSoftwareGl,
      maxAnisotropy: maxAniso,
    });

    this.renderer.toneMappingExposure = zone.palette.exposure;

    this.playerRig = createCharacterRig(
      this.currentAvatar,
      this.loadedZone.textures.contactShadow
    );
    this.scene.add(this.playerRig.root);

    if (resetToSpawn) {
      this.resetPlayerToSpawn();
    } else {
      const clamped = clampToPlayableRadius(this.playerPos.x, this.playerPos.z, zone.playableRadius, PLAYER_RADIUS);
      this.playerPos.set(clamped.x, groundHeightAt(clamped.x, clamped.z), clamped.z);
    }

    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.updateMarkerStates();
  }

  public resetPlayerToSpawn(): void {
    const sp = this.currentZoneDef.spawn;
    this.playerPos.set(sp.x, groundHeightAt(sp.x, sp.z), sp.z);
    this.playerVelY = 0;
    this.isGrounded = true;
    this.playerYaw = sp.facingYaw;
    this.camYaw = 0;
    this.camPitch = 0.34;
    if (this.playerRig) {
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.root.rotation.y = this.playerYaw;
    }
  }

  public setMode(mode: 'title' | 'playing' | 'paused'): void {
    this.mode = mode;
    if (mode !== 'playing') {
      this.keysHeld.clear();
      this.touchMove = { x: 0, z: 0, sprint: false };
    } else {
      this.audio.unlock();
    }
  }

  public setModalBlocking(blocking: boolean): void {
    this.modalBlockingInput = blocking;
    if (blocking) {
      this.keysHeld.clear();
      this.touchMove = { x: 0, z: 0, sprint: false };
      this.pointerDragging = false;
    }
  }

  public setAvatar(avatar: AvatarCustomization): void {
    this.currentAvatar = avatar;
    if (this.playerRig) {
      updateCharacterRigColors(this.playerRig, avatar);
    }
  }

  public setGraphicsPreset(preset: GraphicsPreset): void {
    if (this.graphicsPreset === preset) return;
    this.graphicsPreset = preset;
    this.applyRendererQuality();
    this.loadZone(this.currentZoneDef, false);
  }

  public setCameraSensitivity(sens: number): void {
    this.cameraSensitivity = Math.max(0.3, Math.min(2.0, sens));
  }

  public setAudioConfig(enabled: boolean, volume: number): void {
    this.audio.configure(enabled, volume);
  }

  public setCompletionState(completedEncIds: string[], inspectedObjIds: string[]): void {
    this.completedEncounters = new Set(completedEncIds);
    this.inspectedObjects = new Set(inspectedObjIds);
    this.updateMarkerStates();
  }

  private updateMarkerStates(): void {
    if (!this.loadedZone) return;
    for (const npc of this.loadedZone.npcs) {
      const allDone =
        npc.data.encounterIds.length > 0 &&
        npc.data.encounterIds.every((id) => this.completedEncounters.has(id));
      const mat = npc.marker.material as THREE.MeshStandardMaterial;
      if (allDone) {
        mat.color.set('#5fa078');
        mat.emissive.set('#225437');
      } else {
        mat.color.set('#e5b24d');
        mat.emissive.set('#9b6414');
      }
    }
    for (const obj of this.loadedZone.objects) {
      const encDone = !obj.data.encounterId || this.completedEncounters.has(obj.data.encounterId);
      const done = this.inspectedObjects.has(obj.data.id) && encDone;
      const mat = obj.ring.material as THREE.MeshStandardMaterial;
      if (done) {
        mat.color.set('#5fa078');
        mat.emissive.set('#225437');
      } else {
        mat.color.set('#e0ad58');
        mat.emissive.set('#784c14');
      }
    }
  }

  public setTouchMove(x: number, z: number, sprint: boolean): void {
    this.touchMove.x = Math.max(-1, Math.min(1, x));
    this.touchMove.z = Math.max(-1, Math.min(1, z));
    this.touchMove.sprint = sprint;
  }

  public triggerJump(): void {
    if (this.mode !== 'playing' || this.modalBlockingInput) return;
    this.audio.unlock();
    this.jumpBufferTimer = JUMP_BUFFER_TIME;
  }

  public triggerInteract(): void {
    if (this.mode !== 'playing' || this.modalBlockingInput) return;
    this.audio.unlock();
    if (this.lastNearby) {
      this.audio.playInteract();
      this.callbacks.onInteractRequest(this.lastNearby);
    }
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      if (this.mode === 'playing' && !this.modalBlockingInput) {
        e.preventDefault();
      }
    }

    if (this.mode !== 'playing' || this.modalBlockingInput) return;

    if (!this.keysHeld.has(code)) {
      if (code === 'Space') {
        this.triggerJump();
      } else if (code === 'KeyE') {
        this.triggerInteract();
      }
    }
    this.keysHeld.add(code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    const code = e.code;
    this.keysHeld.delete(code);
    // Variable jump cut when releasing Space while ascending
    if (code === 'Space' && this.playerVelY > 2.0) {
      this.playerVelY *= 0.48;
    }
  };

  private onBlur = (): void => {
    this.keysHeld.clear();
    this.touchMove = { x: 0, z: 0, sprint: false };
    this.pointerDragging = false;
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (this.mode !== 'playing' || this.modalBlockingInput) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    this.pointerDragging = true;
    this.activePointerId = e.pointerId;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.audio.unlock();
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.pointerDragging || e.pointerId !== this.activePointerId) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    const s = 0.0055 * this.cameraSensitivity;
    this.camYaw -= dx * s;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * s * 0.8, 0.14, 1.05);
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (e.pointerId === this.activePointerId) {
      this.pointerDragging = false;
      this.activePointerId = null;
    }
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.mode !== 'playing' || this.modalBlockingInput) return;
    this.camDistance = THREE.MathUtils.clamp(this.camDistance + e.deltaY * 0.008, 5.2, 16.0);
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onContextLost(true);
  };

  private onContextRestored = (): void => {
    this.callbacks.onContextLost(false);
  };

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onBlur);
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    dom.addEventListener('wheel', this.onWheel, { passive: true });
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  private unbindEvents(): void {
    const dom = this.renderer.domElement;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onBlur);
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    dom.removeEventListener('wheel', this.onWheel);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);
  }

  private cancelScheduledFrame(): void {
    if (this.frameId) {
      if (this.isTimeoutFrame) {
        window.clearTimeout(this.frameId);
      } else {
        cancelAnimationFrame(this.frameId);
      }
      this.frameId = 0;
    }
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.isTimeoutFrame = true;
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.isTimeoutFrame = true;
          this.frameId = window.setTimeout(() => this.tick(), 80);
        }
      };
      this.isTimeoutFrame = true;
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.isTimeoutFrame = false;
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private stepSimulation(dt: number): void {
    this.elapsed += dt;

    // Ambient zone animation (spinning fountain astrolabe & quest markers)
    if (this.loadedZone) {
      for (const obj of this.loadedZone.animatedObjects) {
        obj.rotation.y += dt * 0.55;
        obj.rotation.x = Math.sin(this.elapsed * 0.8) * 0.16;
      }
      for (let i = 0; i < this.loadedZone.npcs.length; i++) {
        const npc = this.loadedZone.npcs[i];
        npc.marker.position.y = 2.35 + Math.sin(this.elapsed * 2.5 + i) * 0.12;
        npc.marker.rotation.y += dt * 1.4;
        npc.rig.body.scale.y = 1 + Math.sin(this.elapsed * 2.0 + i * 1.3) * 0.015;
      }
      for (let i = 0; i < this.loadedZone.objects.length; i++) {
        const obj = this.loadedZone.objects[i];
        const s = 1 + Math.sin(this.elapsed * 2.1 + i) * 0.08;
        obj.ring.scale.set(s, s, 1);
      }
    }

    if (this.mode === 'title') {
      // Live sunlit Village camera flyover tour
      const angle = this.elapsed * 0.12 + 0.35;
      const radius = 19.5;
      this.camera.position.set(Math.sin(angle) * radius, 7.6 + Math.sin(this.elapsed * 0.28) * 0.9, Math.cos(angle) * radius);
      this.camera.lookAt(0, 3.2, 0);
      if (this.playerRig) {
        this.playerRig.root.position.set(0, 0, 14.5);
        this.playerRig.root.rotation.y = Math.PI;
        this.playerRig.body.scale.y = 1 + Math.sin(this.elapsed * 2.0) * 0.015;
      }
      return;
    }

    if (this.mode === 'paused') {
      return;
    }

    // Active playing input
    let moveX = this.touchMove.x;
    let moveZ = this.touchMove.z;
    if (!this.modalBlockingInput) {
      if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) moveX -= 1;
      if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) moveX += 1;
      if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) moveZ -= 1;
      if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) moveZ += 1;
    }

    const inputLen = Math.hypot(moveX, moveZ);
    const hasInput = inputLen > 0.05;
    if (inputLen > 1) {
      moveX /= inputLen;
      moveZ /= inputLen;
    }

    const shiftHeld = this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight') || this.touchMove.sprint;
    this.isSprinting = hasInput && shiftHeld;
    const speed = this.isSprinting ? SPRINT_SPEED : WALK_SPEED;

    // Camera-relative horizontal movement vectors (zero-GC)
    _forward.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    _right.crossVectors(_forward, _up).normalize();

    let worldDx = 0;
    let worldDz = 0;
    if (hasInput) {
      worldDx = _right.x * moveX + _forward.x * -moveZ;
      worldDz = _right.z * moveX + _forward.z * -moveZ;
      const len = Math.hypot(worldDx, worldDz);
      if (len > 1e-4) {
        worldDx = (worldDx / len) * speed * Math.min(1, inputLen);
        worldDz = (worldDz / len) * speed * Math.min(1, inputLen);
      }

      const targetYaw = Math.atan2(worldDx, worldDz);
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * (1 - Math.exp(-12 * dt));
    }

    let nextX = this.playerPos.x + worldDx * dt;
    let nextZ = this.playerPos.z + worldDz * dt;

    if (this.loadedZone) {
      const resolved = resolveCircleCollisions(nextX, nextZ, PLAYER_RADIUS, this.loadedZone.colliders);
      const clamped = clampToPlayableRadius(resolved.x, resolved.z, this.currentZoneDef.playableRadius, PLAYER_RADIUS);
      nextX = clamped.x;
      nextZ = clamped.z;
    }

    const movedDist = Math.hypot(nextX - this.playerPos.x, nextZ - this.playerPos.z);
    this.playerPos.x = nextX;
    this.playerPos.z = nextZ;

    // Vertical physics + coyote time + jump buffering
    const groundY = groundHeightAt(this.playerPos.x, this.playerPos.z);
    if (this.isGrounded) {
      this.coyoteTimer = COYOTE_TIME;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
      if (this.coyoteTimer > 0) {
        this.playerVelY = JUMP_VELOCITY;
        this.isGrounded = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        this.scaleX = 0.86;
        this.scaleY = 1.18;
        this.audio.playJump();
      }
    }

    const wasGrounded = this.isGrounded;
    this.playerVelY -= GRAVITY * dt;
    this.playerPos.y += this.playerVelY * dt;
    if (this.playerPos.y <= groundY) {
      this.playerPos.y = groundY;
      if (!wasGrounded && this.playerVelY < -3.5) {
        this.scaleX = 1.2;
        this.scaleY = 0.8;
        this.audio.playLand();
      }
      this.playerVelY = 0;
      this.isGrounded = true;
    } else {
      this.isGrounded = false;
    }

    // Damped squash-and-stretch recovery
    this.scaleX = THREE.MathUtils.damp(this.scaleX, 1, 14, dt);
    this.scaleY = THREE.MathUtils.damp(this.scaleY, 1, 14, dt);

    // Expressive gait & limb animation synced to distance traveled
    if (this.playerRig) {
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.root.rotation.y = this.playerYaw;
      this.playerRig.body.scale.set(this.scaleX, this.scaleY, this.scaleX);

      if (hasInput && this.isGrounded) {
        this.gaitPhase += movedDist * 1.9;
        const swing = Math.sin(this.gaitPhase) * (this.isSprinting ? 0.8 : 0.56);
        this.playerRig.leftLeg.rotation.x = swing;
        this.playerRig.rightLeg.rotation.x = -swing;
        this.playerRig.leftArm.rotation.x = -swing * 0.82;
        this.playerRig.rightArm.rotation.x = swing * 0.82;
        this.playerRig.body.position.y = Math.abs(Math.sin(this.gaitPhase)) * 0.08;
        this.playerRig.cloak.rotation.x = 0.22 + (this.isSprinting ? 0.34 : 0.16) + Math.sin(this.gaitPhase * 2) * 0.06;

        this.footstepAccum += movedDist;
        const strideLen = this.isSprinting ? 2.15 : 1.75;
        if (this.footstepAccum >= strideLen) {
          this.footstepAccum = 0;
          this.audio.playFootstep(this.isSprinting);
        }
      } else {
        this.playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.leftLeg.rotation.x, 0, 12, dt);
        this.playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.rightLeg.rotation.x, 0, 12, dt);
        this.playerRig.leftArm.rotation.x = THREE.MathUtils.damp(this.playerRig.leftArm.rotation.x, 0, 12, dt);
        this.playerRig.rightArm.rotation.x = THREE.MathUtils.damp(this.playerRig.rightArm.rotation.x, 0, 12, dt);
        this.playerRig.body.position.y = THREE.MathUtils.damp(this.playerRig.body.position.y, 0, 12, dt);
        this.playerRig.cloak.rotation.x = THREE.MathUtils.damp(
          this.playerRig.cloak.rotation.x,
          this.isGrounded ? 0.18 : 0.42,
          10,
          dt
        );
      }
    }

    // Smooth third-person chase camera with exponential damping
    const horizDist = Math.cos(this.camPitch) * this.camDistance;
    const vertDist = Math.sin(this.camPitch) * this.camDistance;
    _desiredCamPos.set(
      this.playerPos.x + Math.sin(this.camYaw) * horizDist,
      this.playerPos.y + 1.9 + vertDist,
      this.playerPos.z + Math.cos(this.camYaw) * horizDist
    );
    const camGroundFloor = groundHeightAt(_desiredCamPos.x, _desiredCamPos.z) + 1.0;
    if (_desiredCamPos.y < camGroundFloor) {
      _desiredCamPos.y = camGroundFloor;
    }

    const camAlpha = 1 - Math.exp(-9.0 * dt);
    this.camera.position.lerp(_desiredCamPos, camAlpha);
    _camTarget.set(this.playerPos.x, this.playerPos.y + 1.55, this.playerPos.z);
    this.camera.lookAt(_camTarget);

    // Subtle FOV widen on sprint
    const targetFov = this.isSprinting ? 59 : 54;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }

    // Detect closest interactable NPC or object
    this.lastNearby = this.findNearestInteractable();

    // Checkpoint position periodically (low frequency)
    this.checkpointTimer += dt;
    if (this.checkpointTimer >= 5) {
      this.checkpointTimer = 0;
      this.callbacks.onPositionCheckpoint({
        x: Number(this.playerPos.x.toFixed(2)),
        y: Number(this.playerPos.y.toFixed(2)),
        z: Number(this.playerPos.z.toFixed(2)),
      });
    }

    // Throttle HUD React updates to ~10Hz
    this.hudTimer += dt;
    if (this.hudTimer >= 0.1) {
      this.hudTimer = 0;
      this.callbacks.onHudUpdate({
        nearby: this.lastNearby,
        playerX: this.playerPos.x,
        playerZ: this.playerPos.z,
        playerYaw: this.playerYaw,
        isGrounded: this.isGrounded,
        isSprinting: this.isSprinting,
        isSoftwareGl: this.isSoftwareGl,
        fpsEstimate: Math.round(this.fpsSamples),
        activeZoneId: this.currentZoneDef.id,
      });
    }
  }

  private findNearestInteractable(): NearbyInteractable | null {
    if (!this.loadedZone) return null;
    let best: NearbyInteractable | null = null;

    for (const npc of this.loadedZone.npcs) {
      const dist = Math.hypot(npc.data.x - this.playerPos.x, npc.data.z - this.playerPos.z);
      if (dist <= INTERACT_DISTANCE && (!best || dist < best.distance)) {
        const done =
          npc.data.encounterIds.length > 0 &&
          npc.data.encounterIds.every((id) => this.completedEncounters.has(id));
        best = {
          id: npc.data.id,
          kind: 'npc',
          nameAr: npc.data.nameAr,
          nameEn: npc.data.nameEn,
          subtitleAr: npc.data.roleAr,
          distance: dist,
          completed: done,
        };
      }
    }

    for (const obj of this.loadedZone.objects) {
      const dist = Math.hypot(obj.data.x - this.playerPos.x, obj.data.z - this.playerPos.z);
      if (dist <= INTERACT_DISTANCE && (!best || dist < best.distance)) {
        const encDone = !obj.data.encounterId || this.completedEncounters.has(obj.data.encounterId);
        const done = this.inspectedObjects.has(obj.data.id) && encDone;
        best = {
          id: obj.data.id,
          kind: 'object',
          nameAr: obj.data.nameAr,
          nameEn: obj.data.nameEn,
          subtitleAr: obj.data.inspectTitleAr,
          distance: dist,
          completed: done,
        };
      }
    }

    return best;
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = Math.max(0.001, (now - this.lastTimeMs) / 1000);
    this.lastTimeMs = now;
    const dt = Math.min(rawDt, 0.05);
    this.fpsSamples = this.fpsSamples * 0.9 + (1 / rawDt) * 0.1;

    this.stepSimulation(dt);
    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  }

  public dispose(): void {
    this.disposed = true;
    this.cancelScheduledFrame();
    this.unbindEvents();
    this.resizeObserver.disconnect();
    if (this.loadedZone) {
      this.loadedZone.dispose();
      this.loadedZone = null;
    }
    if (this.playerRig) {
      this.scene.remove(this.playerRig.root);
      this.playerRig = null;
    }
    this.envTex.dispose();
    this.pmrem.dispose();
    this.audio.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
