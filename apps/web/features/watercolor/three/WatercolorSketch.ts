import * as THREE from 'three';
import gsap from 'gsap';
import {
  vertexShader,
  fboShader,
  paperOverlayShader,
  inkBrushVertexShader,
  inkBrushFragmentShader,
} from './shaders';

interface Stamp {
  mesh: THREE.Mesh;
  createdAt: number;
  duration: number;
}

interface TrailSphere {
  mesh: THREE.Mesh;
  createdAt: number;
}

export interface WatercolorSketchOptions {
  container: HTMLElement;
  stampUrl?: string;
  mapUrl?: string;
  paperUrl?: string;
  paperStrength?: number;
  introVideoUrl?: string;
  onIntroEnded?: () => void;
  inkEnabled?: boolean;
}

export interface WatercolorSketchApi {
  placeStamp: (position: THREE.Vector3, size?: number, rotation?: number) => THREE.Mesh | undefined;
  placeStampAtScreen: (screenX: number, screenY: number, size?: number, rotation?: number) => THREE.Mesh | undefined;
  placeStampAtIntroBounds: (rotation?: number) => THREE.Mesh | undefined;
  placeStampAtScreenBounds: (
    left: number,
    top: number,
    width: number,
    height: number,
    rotation?: number
  ) => THREE.Mesh | undefined;
  placeRectAtScreenBounds: (
    left: number,
    top: number,
    width: number,
    height: number,
    persistent?: boolean,
    borderRadius?: number
  ) => THREE.Mesh;
  removeRect: (rect: THREE.Mesh) => void;
  enableInk: () => void;
  disableInk: () => void;
  setMapInfluence: (value: number) => void;
  animateMapInfluence: (to: number, duration: number, delay?: number) => void;
  hideIntro: () => void;
  resize: () => void;
  dispose: () => void;
}

export class WatercolorSketch {
  private container: HTMLElement;
  private containerRect: DOMRect = new DOMRect();
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;

  private width: number;
  private height: number;
  private renderWidth: number;
  private renderHeight: number;
  private readonly maxPixelRatio: number;
  private readonly renderScale: number;
  private lastSimNow = 0;
  private readonly simulationSpeed = 3;
  private time = 0;
  private isPlaying = true;
  private rafId: number | null = null;
  private resizeRafId: number | null = null;
  private resizeObserver: ResizeObserver | null = null;

  private sourceTarget: THREE.WebGLRenderTarget;
  private readTarget: THREE.WebGLRenderTarget;
  private writeTarget: THREE.WebGLRenderTarget;

  private whiteScene: THREE.Scene;
  private whiteBackground: THREE.Mesh;

  private fboScene: THREE.Scene;
  private fboCamera: THREE.OrthographicCamera;
  private fboMaterial: THREE.ShaderMaterial;
  private fboQuad: THREE.Mesh;

  private finalScene: THREE.Scene;
  private finalQuadMaterial: THREE.MeshBasicMaterial;
  private finalQuad: THREE.Mesh;
  private introMaterial: THREE.MeshBasicMaterial;
  private introQuad: THREE.Mesh;
  private paperQuadMaterial: THREE.ShaderMaterial;
  private paperQuad: THREE.Mesh;

  private pointer = new THREE.Vector2();
  private prevPointer = new THREE.Vector2();
  private screenPointer = new THREE.Vector2();
  private pointerWorld = new THREE.Vector3();
  private pointerRay = new THREE.Vector3();
  private projectionPoint = new THREE.Vector3();

  private brushMaterial: THREE.ShaderMaterial;
  private brushMesh: THREE.Mesh;
  private trailSphereGeometry: THREE.SphereGeometry;
  private trailPool: THREE.Mesh[] = [];
  private readonly maxTrailPoolSize = 96;
  private mouseSpeed = 0;
  private smoothedSpeed = 0;
  private speedSmoothing = 0.3;
  private speedThresholdHigh = 0.008;
  private speedThresholdLow = 0.002;
  private readonly pointerMoveEpsilonSq = 0.00000001;
  private readonly pointerIdleTimeoutMs = 80;
  private lastPointerMotionAt = 0;
  private isInking = false;
  private currentScale = 0;
  private targetScale = 0;
  private scaleSpeed = 0.12;
  private lerpVector = new THREE.Vector3();
  private prevBrushPos = new THREE.Vector3();
  private brushPosInitialized = false;

  private trailSpheres: TrailSphere[] = [];
  private stamps: Stamp[] = [];
  private stampTexture: THREE.Texture | null = null;
  private stampSize = 1.5;

  private inkEnabled = true;
  private mapInfluence = 0.0;
  private repelMapTexture: THREE.Texture | null = null;
  private paperTexture: THREE.Texture | null = null;
  private introVideo: HTMLVideoElement | null = null;
  private introVideoTexture: THREE.VideoTexture | null = null;
  private introEnded = false;
  private introEndedNotified = false;
  private onIntroEnded: (() => void) | undefined;
  private introAspectRatio = 1.0;
  private readonly paperStrength: number;

  constructor(options: WatercolorSketchOptions) {
    this.container = options.container;

    const { width, height } = this.getContainerSize();
    const isCoarsePointer = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
    const hardwareConcurrency = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency ?? 8 : 8;
    const lowPowerMode = isCoarsePointer || hardwareConcurrency <= 4;

    this.maxPixelRatio = lowPowerMode ? 1 : 1.5;
    this.renderScale = lowPowerMode ? 0.85 : 1;
    this.width = width;
    this.height = height;
    this.renderWidth = Math.max(1, Math.round(this.width * this.renderScale));
    this.renderHeight = Math.max(1, Math.round(this.height * this.renderScale));
    this.paperStrength = options.paperStrength ?? 1.0;
    this.onIntroEnded = options.onIntroEnded;

    this.inkEnabled = options.inkEnabled ?? true;

    this.scene = new THREE.Scene();

    try {
      this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    } catch {
      this.renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false });
    }
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.maxPixelRatio));
    this.renderer.setSize(this.width, this.height);
    this.container.appendChild(this.renderer.domElement);
    this.updateContainerRect();

    this.camera = new THREE.PerspectiveCamera(70, this.width / this.height, 0.01, 1000);
    this.camera.position.set(0, 0, 2);

    this.sourceTarget = this.createRenderTarget(this.renderWidth, this.renderHeight);
    this.readTarget = this.createRenderTarget(this.renderWidth, this.renderHeight);
    this.writeTarget = this.createRenderTarget(this.renderWidth, this.renderHeight);

    this.whiteScene = new THREE.Scene();
    this.whiteBackground = new THREE.Mesh(
      new THREE.PlaneGeometry(100, 100),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    this.whiteBackground.position.z = -1;
    this.whiteScene.add(this.whiteBackground);

    this.fboScene = new THREE.Scene();
    this.fboCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.fboMaterial = new THREE.ShaderMaterial({
      uniforms: {
        time: { value: 0 },
        tDiffuse: { value: null },
        tPrev: { value: null },
        tRepelMap: { value: null },
        repelStrength: { value: 1.0 },
        edgeStrength: { value: 1.0 },
        mapInfluence: { value: this.mapInfluence },
        mapTextureAspectRatio: { value: 1.0 },
        resolution: { value: new THREE.Vector4(this.renderWidth, this.renderHeight, 1, 1) },
      },
      precision: 'mediump',
      vertexShader,
      fragmentShader: fboShader,
    });
    this.fboQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.fboMaterial);
    this.fboScene.add(this.fboQuad);

    this.finalScene = new THREE.Scene();
    this.finalQuadMaterial = new THREE.MeshBasicMaterial({
      map: this.readTarget.texture,
      depthTest: false,
      depthWrite: false,
    });
    this.finalQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.finalQuadMaterial);
    this.finalQuad.renderOrder = 0;
    this.finalScene.add(this.finalQuad);

    this.introMaterial = new THREE.MeshBasicMaterial({
      map: null,
      transparent: true,
      premultipliedAlpha: true,
      blending: THREE.MultiplyBlending,
      depthTest: false,
      depthWrite: false,
    });
    this.introQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.introMaterial);
    this.introQuad.renderOrder = 1;
    this.introQuad.visible = false;
    this.finalScene.add(this.introQuad);

    this.paperQuadMaterial = new THREE.ShaderMaterial({
      uniforms: {
        tPaper: { value: null },
        paperRepeat: { value: new THREE.Vector2(this.width / 680, this.height / 680) },
        paperStrength: { value: this.paperStrength },
      },
      precision: 'mediump',
      vertexShader,
      fragmentShader: paperOverlayShader,
      transparent: true,
      premultipliedAlpha: true,
      blending: THREE.MultiplyBlending,
      depthTest: false,
      depthWrite: false,
    });
    this.paperQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.paperQuadMaterial);
    this.paperQuad.renderOrder = 2;
    this.finalScene.add(this.paperQuad);

    this.brushMaterial = new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 } },
      vertexShader: inkBrushVertexShader,
      fragmentShader: inkBrushFragmentShader,
    });
    this.trailSphereGeometry = new THREE.SphereGeometry(0.04, 10, 8);
    this.brushMesh = new THREE.Mesh(this.trailSphereGeometry, this.brushMaterial);
    this.brushMesh.visible = false;
    this.scene.add(this.brushMesh);

    this.setupPipeline();

    if (options.stampUrl) {
      this.loadStamp(options.stampUrl);
    }

    if (options.mapUrl) {
      this.loadRepelMap(options.mapUrl);
    }

    this.loadPaperTexture(options.paperUrl ?? '/images/ui/paper-texture-seamless.jpeg');
    this.loadIntroVideo(options.introVideoUrl ?? '/watercolor/intro.mp4');

    window.addEventListener('mousemove', this.handleMouseMove, { passive: true });
    this.renderer.domElement.addEventListener('touchstart', this.handleTouchStart, { passive: false });
    this.renderer.domElement.addEventListener('touchmove', this.handleTouchMove, { passive: false });
    this.renderer.domElement.addEventListener('touchend', this.handleTouchEnd, { passive: false });
    this.renderer.domElement.addEventListener('touchcancel', this.handleTouchEnd, { passive: false });
    window.addEventListener('resize', this.scheduleResize);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.updateContainerRect();
        this.scheduleResize();
      });
      this.resizeObserver.observe(this.container);
    }

    this.rafId = requestAnimationFrame(this.render);
  }

  private updateContainerRect = (): void => {
    this.containerRect = this.container.getBoundingClientRect();
  };

  private handleVisibilityChange = (): void => {
    if (!this.isPlaying) {
      return;
    }

    if (document.hidden) {
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      return;
    }

    this.lastSimNow = 0;
    this.tryStartIntroPlayback();
    if (this.rafId === null) {
      this.rafId = requestAnimationFrame(this.render);
    }
  };

  private createRenderTarget(width: number, height: number): THREE.WebGLRenderTarget {
    return new THREE.WebGLRenderTarget(width, height, {
      depthBuffer: false,
      stencilBuffer: false,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      generateMipmaps: false,
    });
  }

  private projectPointerToWorld(pointer: THREE.Vector2, out: THREE.Vector3): boolean {
    this.projectionPoint.set(pointer.x, pointer.y, 0.5).unproject(this.camera);
    this.pointerRay.copy(this.projectionPoint).sub(this.camera.position);
    const dz = this.pointerRay.z;
    if (Math.abs(dz) < 1e-6) {
      return false;
    }

    const t = -this.camera.position.z / dz;
    if (t <= 0) {
      return false;
    }

    out.copy(this.camera.position).addScaledVector(this.pointerRay, t);
    return true;
  }

  private scheduleResize = (): void => {
    if (this.resizeRafId !== null) {
      return;
    }

    this.resizeRafId = requestAnimationFrame(() => {
      this.resizeRafId = null;
      this.resize();
    });
  };

  private getContainerSize(): { width: number; height: number } {
    const width = Math.max(1, this.container.clientWidth || this.container.offsetWidth || 1);
    const height = Math.max(1, this.container.clientHeight || this.container.offsetHeight || 1);
    return { width, height };
  }

  private setupPipeline(): void {
    this.renderer.setRenderTarget(this.readTarget);
    this.renderer.render(this.whiteScene, this.camera);

    this.renderer.setRenderTarget(this.writeTarget);
    this.renderer.render(this.whiteScene, this.camera);

    this.renderer.setRenderTarget(null);

    this.repelMapTexture = this.createNeutralRepelMap();
    this.fboMaterial.uniforms.tRepelMap.value = this.repelMapTexture;
    this.fboMaterial.uniforms.tPrev.value = this.readTarget.texture;
    // Match the page's #d7d7d7 paper fallback until the texture loads.
    this.paperTexture = this.createSolidTexture(215);
    this.paperQuadMaterial.uniforms.tPaper.value = this.paperTexture;
    this.introMaterial.map = this.createSolidTexture(255);
    this.introMaterial.needsUpdate = true;
  }

  private createNeutralRepelMap(): THREE.DataTexture {
    const size = 64;
    const data = new Uint8Array(size * size * 4);

    for (let i = 0; i < size * size; i++) {
      data[i * 4 + 0] = 128;
      data[i * 4 + 1] = 128;
      data[i * 4 + 2] = 128;
      data[i * 4 + 3] = 255;
    }

    const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    texture.needsUpdate = true;
    return texture;
  }

  private createSolidTexture(gray: number): THREE.DataTexture {
    const data = new Uint8Array([gray, gray, gray, 255]);
    const texture = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
    texture.colorSpace = THREE.NoColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(this.width / 680, this.height / 680);
    texture.needsUpdate = true;
    return texture;
  }

  private loadStamp(url: string): void {
    const textureLoader = new THREE.TextureLoader();
    textureLoader.load(url, (texture) => {
      this.stampTexture = texture;
      this.stampTexture.minFilter = THREE.LinearFilter;
      this.stampTexture.magFilter = THREE.LinearFilter;
    });
  }

  private loadRepelMap(url: string): void {
    const textureLoader = new THREE.TextureLoader();

    textureLoader.load(url, (texture) => {
      this.repelMapTexture = texture;
      this.repelMapTexture.minFilter = THREE.LinearFilter;
      this.repelMapTexture.magFilter = THREE.LinearFilter;
      this.repelMapTexture.wrapS = THREE.ClampToEdgeWrapping;
      this.repelMapTexture.wrapT = THREE.ClampToEdgeWrapping;

      const mapAspectRatio = texture.image ? texture.image.width / texture.image.height : 1.0;
      this.fboMaterial.uniforms.tRepelMap.value = this.repelMapTexture;
      this.fboMaterial.uniforms.mapTextureAspectRatio.value = mapAspectRatio;
    });
  }

  private loadPaperTexture(url: string): void {
    const textureLoader = new THREE.TextureLoader();

    textureLoader.load(url, (texture) => {
      this.paperTexture?.dispose();
      this.paperTexture = texture;
      this.paperTexture.colorSpace = THREE.NoColorSpace;
      this.paperTexture.minFilter = THREE.LinearFilter;
      this.paperTexture.magFilter = THREE.LinearFilter;
      this.paperTexture.wrapS = THREE.RepeatWrapping;
      this.paperTexture.wrapT = THREE.RepeatWrapping;
      this.paperTexture.repeat.set(this.width / 680, this.height / 680);
      this.paperTexture.needsUpdate = true;
      this.paperQuadMaterial.uniforms.tPaper.value = this.paperTexture;
    });
  }

  private handleIntroEnded = (): void => {
    if (this.introEnded) {
      return;
    }

    this.introEnded = true;
    if (this.introVideo) {
      const duration = this.introVideo.duration;
      if (Number.isFinite(duration) && duration > 0) {
        try {
          this.introVideo.currentTime = Math.max(0, duration - 1 / 60);
        } catch {
          // Ignore seek issues from some mobile browsers.
        }
      }
      this.introVideo.pause();
    }

    this.introQuad.visible = true;
    if (this.introVideoTexture) {
      this.introVideoTexture.needsUpdate = true;
    }

    if (!this.introEndedNotified) {
      this.introEndedNotified = true;
      this.onIntroEnded?.();
    }
  };

  private tryStartIntroPlayback = (): void => {
    if (!this.introVideo || this.introEnded) {
      return;
    }

    const playPromise = this.introVideo.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Browser policy may block autoplay until user interaction.
      });
    }
  };

  private updateIntroQuadLayout(): void {
    const introWidthPx =
      this.width <= 768 ? Math.min(420, this.width * 0.8) : Math.min(560, this.width * 0.56);
    const introHeightPx = introWidthPx / Math.max(this.introAspectRatio, 0.0001);
    const scaleX = introWidthPx / Math.max(this.width, 1);
    const scaleY = introHeightPx / Math.max(this.height, 1);
    this.introQuad.scale.set(scaleX, scaleY, 1);
    this.introQuad.position.set(0, 0, 0);
  }

  private loadIntroVideo(url: string): void {
    if (typeof document === 'undefined') {
      return;
    }

    const video = document.createElement('video');
    video.src = url;
    video.preload = 'auto';
    video.loop = false;
    video.muted = true;
    video.playsInline = true;
    video.crossOrigin = 'anonymous';
    video.setAttribute('playsinline', 'true');
    video.setAttribute('webkit-playsinline', 'true');

    video.addEventListener('loadedmetadata', () => {
      const width = video.videoWidth || 1;
      const height = video.videoHeight || 1;
      this.introAspectRatio = width / height;
      this.updateIntroQuadLayout();
    });

    video.addEventListener('canplay', () => {
      if (!this.introEnded) {
        this.introQuad.visible = true;
      }
      this.tryStartIntroPlayback();
    });

    video.addEventListener('ended', this.handleIntroEnded);
    video.addEventListener('error', this.handleIntroEnded);
    video.addEventListener('abort', this.handleIntroEnded);

    this.introVideo = video;
    this.introVideoTexture = new THREE.VideoTexture(video);
    this.introVideoTexture.colorSpace = THREE.SRGBColorSpace;
    this.introVideoTexture.minFilter = THREE.LinearFilter;
    this.introVideoTexture.magFilter = THREE.LinearFilter;
    this.introVideoTexture.generateMipmaps = false;
    this.introMaterial.map = this.introVideoTexture;
    this.introMaterial.needsUpdate = true;

    this.updateIntroQuadLayout();
    video.load();
    this.tryStartIntroPlayback();
  }

  private stopInking(resetBrushPosition = true): void {
    this.isInking = false;
    this.targetScale = 0;
    this.currentScale = 0;
    this.mouseSpeed = 0;
    this.smoothedSpeed = 0;
    this.brushMesh.visible = false;
    this.brushMesh.scale.setScalar(0);
    if (resetBrushPosition) {
      this.brushPosInitialized = false;
    }
  }

  private updatePointerFromClient(clientX: number, clientY: number, forceInk: boolean): void {
    const rect = this.containerRect;
    if (rect.width <= 0 || rect.height <= 0) return;

    const localX = clientX - rect.left;
    const localY = clientY - rect.top;

    if (localX < 0 || localY < 0 || localX > rect.width || localY > rect.height) {
      this.stopInking();
      return;
    }

    this.pointer.x = (localX / rect.width) * 2 - 1;
    this.pointer.y = -(localY / rect.height) * 2 + 1;

    if (!this.inkEnabled) {
      this.prevPointer.copy(this.pointer);
      this.stopInking(false);
      return;
    }

    const dx = this.pointer.x - this.prevPointer.x;
    const dy = this.pointer.y - this.prevPointer.y;
    const deltaSq = dx * dx + dy * dy;
    const hasPointerMovement = deltaSq > this.pointerMoveEpsilonSq;
    this.prevPointer.copy(this.pointer);

    if (!hasPointerMovement) {
      this.stopInking(false);
      return;
    }

    this.mouseSpeed = Math.sqrt(deltaSq);
    this.smoothedSpeed =
      this.smoothedSpeed * (1 - this.speedSmoothing) + this.mouseSpeed * this.speedSmoothing;
    this.lastPointerMotionAt = typeof performance !== 'undefined' ? performance.now() : Date.now();

    this.isInking = forceInk || hasPointerMovement;

    if (!this.projectPointerToWorld(this.pointer, this.pointerWorld)) {
      return;
    }

    const currentPos = this.pointerWorld;
    const dist = this.camera.position.distanceTo(currentPos);
    const baseScale = dist / 2.0;

    if (this.isInking) {
      this.targetScale = baseScale * 0.2;
      this.brushMesh.visible = true;

      if (this.brushPosInitialized) {
        const moveDistance = this.prevBrushPos.distanceTo(currentPos);
        const sphereRadius = 0.04 * this.currentScale;
        const stepSize = Math.max(sphereRadius * 0.3, 0.001);

        if (moveDistance > stepSize && stepSize > 0) {
          const steps = Math.min(28, Math.ceil(moveDistance / stepSize));
          for (let i = 1; i < steps; i++) {
            const t = i / steps;
            const interpPos = this.lerpVector.lerpVectors(this.prevBrushPos, currentPos, t);
            this.createTrailSphere(interpPos, this.currentScale);
          }
        }
      }
    } else {
      this.stopInking(false);
    }

    this.brushMesh.position.copy(currentPos);
    this.prevBrushPos.copy(currentPos);
    this.brushPosInitialized = true;
  }

  private handleMouseMove = (e: MouseEvent): void => {
    this.tryStartIntroPlayback();
    this.updatePointerFromClient(e.clientX, e.clientY, false);
  };

  private handleTouchStart = (event: TouchEvent): void => {
    const touch = event.touches[0];
    if (!touch) return;

    if (event.cancelable) {
      event.preventDefault();
    }

    this.tryStartIntroPlayback();
    this.updatePointerFromClient(touch.clientX, touch.clientY, true);
  };

  private handleTouchMove = (event: TouchEvent): void => {
    const touch = event.touches[0];
    if (!touch) return;

    if (event.cancelable) {
      event.preventDefault();
    }

    this.updatePointerFromClient(touch.clientX, touch.clientY, true);
  };

  private handleTouchEnd = (event: TouchEvent): void => {
    if (event.cancelable) {
      event.preventDefault();
    }

    const touch = event.touches[0];
    if (!touch) {
      this.stopInking();
      return;
    }

    this.updatePointerFromClient(touch.clientX, touch.clientY, true);
  };

  private acquireTrailSphere(): THREE.Mesh {
    const pooled = this.trailPool.pop();
    if (pooled) {
      pooled.visible = true;
      return pooled;
    }

    const mesh = new THREE.Mesh(this.trailSphereGeometry, this.brushMaterial);
    this.scene.add(mesh);
    return mesh;
  }

  private releaseTrailSphere(mesh: THREE.Mesh): void {
    if (this.trailPool.length >= this.maxTrailPoolSize) {
      this.scene.remove(mesh);
      return;
    }

    mesh.visible = false;
    this.trailPool.push(mesh);
  }

  private createTrailSphere(position: THREE.Vector3, scale: number): void {
    const trailSphere = this.acquireTrailSphere();
    trailSphere.position.copy(position);
    trailSphere.scale.setScalar(scale);

    this.trailSpheres.push({
      mesh: trailSphere,
      createdAt: this.time,
    });
  }

  public resize = (): void => {
    this.updateContainerRect();

    const { width, height } = this.getContainerSize();
    if (width === this.width && height === this.height) {
      return;
    }

    this.width = width;
    this.height = height;
    this.renderWidth = Math.max(1, Math.round(this.width * this.renderScale));
    this.renderHeight = Math.max(1, Math.round(this.height * this.renderScale));

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.maxPixelRatio));
    this.renderer.setSize(this.width, this.height);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();

    this.sourceTarget.setSize(this.renderWidth, this.renderHeight);
    this.readTarget.setSize(this.renderWidth, this.renderHeight);
    this.writeTarget.setSize(this.renderWidth, this.renderHeight);

    this.fboMaterial.uniforms.resolution.value.set(this.renderWidth, this.renderHeight, 1, 1);
    this.paperTexture?.repeat.set(this.width / 680, this.height / 680);
    this.paperQuadMaterial.uniforms.paperRepeat.value.set(this.width / 680, this.height / 680);
    this.updateIntroQuadLayout();

    // Reset simulation buffers to white on resize to avoid stretched feedback state.
    this.renderer.setRenderTarget(this.readTarget);
    this.renderer.render(this.whiteScene, this.camera);

    this.renderer.setRenderTarget(this.writeTarget);
    this.renderer.render(this.whiteScene, this.camera);

    this.renderer.setRenderTarget(null);
  };

  private render = (now: number): void => {
    if (!this.isPlaying) {
      return;
    }

    this.rafId = requestAnimationFrame(this.render);

    if (this.lastSimNow === 0) {
      this.lastSimNow = now;
    }

    const dt = Math.min((now - this.lastSimNow) / 1000, 0.05);
    this.lastSimNow = now;
    this.time += dt * this.simulationSpeed;
    this.brushMaterial.uniforms.time.value = this.time;

    if (this.isInking && this.lastPointerMotionAt > 0 && now - this.lastPointerMotionAt > this.pointerIdleTimeoutMs) {
      this.stopInking(false);
    }

    if (this.introVideo && !this.introEnded) {
      const duration = this.introVideo.duration;
      if (Number.isFinite(duration) && duration > 0 && this.introVideo.currentTime >= duration - 0.02) {
        this.handleIntroEnded();
      }
    }

    this.currentScale += (this.targetScale - this.currentScale) * this.scaleSpeed;
    if (this.currentScale < 0.001) {
      this.currentScale = 0;
      this.brushMesh.visible = false;
    }
    this.brushMesh.scale.setScalar(this.currentScale);

    for (let i = this.stamps.length - 1; i >= 0; i -= 1) {
      const stamp = this.stamps[i];
      const age = this.time - stamp.createdAt;
      if (age <= stamp.duration) {
        continue;
      }

      this.scene.remove(stamp.mesh);
      stamp.mesh.geometry.dispose();
      if (stamp.mesh.material instanceof THREE.Material) {
        stamp.mesh.material.dispose();
      }
      this.stamps.splice(i, 1);
    }

    for (let i = this.trailSpheres.length - 1; i >= 0; i -= 1) {
      const trail = this.trailSpheres[i];
      const age = this.time - trail.createdAt;
      if (age <= 0.1) {
        continue;
      }

      this.releaseTrailSphere(trail.mesh);
      this.trailSpheres.splice(i, 1);
    }

    this.renderer.setRenderTarget(this.sourceTarget);
    this.renderer.render(this.scene, this.camera);

    this.fboMaterial.uniforms.tDiffuse.value = this.sourceTarget.texture;
    this.fboMaterial.uniforms.tPrev.value = this.readTarget.texture;
    this.fboMaterial.uniforms.time.value = this.time;
    this.fboMaterial.uniforms.mapInfluence.value = this.mapInfluence;

    this.renderer.setRenderTarget(this.writeTarget);
    this.renderer.render(this.fboScene, this.fboCamera);

    this.finalQuadMaterial.map = this.writeTarget.texture;

    this.renderer.setRenderTarget(null);
    this.renderer.render(this.finalScene, this.fboCamera);

    const temp = this.readTarget;
    this.readTarget = this.writeTarget;
    this.writeTarget = temp;
  };

  public placeStamp(position: THREE.Vector3, size?: number, rotation = 0): THREE.Mesh | undefined {
    if (!this.stampTexture) {
      return;
    }

    const stampSize = size || this.stampSize;

    const stampMaterial = new THREE.MeshBasicMaterial({
      map: this.stampTexture,
      transparent: true,
    });

    const stampGeometry = new THREE.PlaneGeometry(stampSize, stampSize);
    const stamp = new THREE.Mesh(stampGeometry, stampMaterial);

    stamp.position.copy(position);
    stamp.rotation.z = rotation;

    this.stamps.push({
      mesh: stamp,
      createdAt: this.time,
      duration: 0.5,
    });

    this.scene.add(stamp);
    return stamp;
  }

  public placeStampAtScreen(
    screenX: number,
    screenY: number,
    size?: number,
    rotation?: number
  ): THREE.Mesh | undefined {
    this.updateContainerRect();
    const rect = this.containerRect;
    const localX = screenX - rect.left;
    const localY = screenY - rect.top;

    this.screenPointer.set(
      (localX / Math.max(rect.width, 1)) * 2 - 1,
      -(localY / Math.max(rect.height, 1)) * 2 + 1
    );

    if (!this.projectPointerToWorld(this.screenPointer, this.pointerWorld)) {
      return;
    }

    const dist = this.camera.position.distanceTo(this.pointerWorld);
    const scaledSize = (size || this.stampSize) * (dist / 2.0);
    return this.placeStamp(this.pointerWorld, scaledSize, rotation);
  }

  public placeStampAtScreenBounds(
    left: number,
    top: number,
    width: number,
    height: number,
    rotation = 0
  ): THREE.Mesh | undefined {
    if (!this.stampTexture) {
      return;
    }

    this.updateContainerRect();
    const rect = this.containerRect;
    const localLeft = left - rect.left;
    const localTop = top - rect.top;
    const rectWidth = Math.max(rect.width, 1);
    const rectHeight = Math.max(rect.height, 1);
    const fov = THREE.MathUtils.degToRad(this.camera.fov);
    const distance = Math.abs(this.camera.position.z);
    const visibleHeight = 2 * Math.tan(fov / 2) * distance;
    const visibleWidth = visibleHeight * this.camera.aspect;

    const worldWidth = (width / rectWidth) * visibleWidth;
    const worldHeight = (height / rectHeight) * visibleHeight;

    const centerX = localLeft + width / 2;
    const centerY = localTop + height / 2;
    const worldX = (centerX / rectWidth - 0.5) * visibleWidth;
    const worldY = -((centerY / rectHeight - 0.5) * visibleHeight);

    const stampMaterial = new THREE.MeshBasicMaterial({
      map: this.stampTexture,
      transparent: true,
    });

    const stampGeometry = new THREE.PlaneGeometry(worldWidth, worldHeight);
    const stamp = new THREE.Mesh(stampGeometry, stampMaterial);
    stamp.position.set(worldX, worldY, 0);
    stamp.rotation.z = rotation;

    this.stamps.push({
      mesh: stamp,
      createdAt: this.time,
      duration: 0.5,
    });

    this.scene.add(stamp);
    return stamp;
  }

  public placeStampAtIntroBounds(rotation = 0): THREE.Mesh | undefined {
    this.updateContainerRect();
    const rect = this.containerRect;

    const introWidthPx = this.width <= 768 ? Math.min(420, this.width * 0.8) : Math.min(560, this.width * 0.56);
    const introHeightPx = introWidthPx / Math.max(this.introAspectRatio, 0.0001);
    const left = rect.left + (rect.width - introWidthPx) * 0.5;
    const top = rect.top + (rect.height - introHeightPx) * 0.5;

    return this.placeStampAtScreenBounds(left, top, introWidthPx, introHeightPx, rotation);
  }

  private createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
    const shape = new THREE.Shape();
    const x = -width / 2;
    const y = -height / 2;
    const r = Math.min(radius, width / 2, height / 2);

    shape.moveTo(x + r, y);
    shape.lineTo(x + width - r, y);
    shape.quadraticCurveTo(x + width, y, x + width, y + r);
    shape.lineTo(x + width, y + height - r);
    shape.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    shape.lineTo(x + r, y + height);
    shape.quadraticCurveTo(x, y + height, x, y + height - r);
    shape.lineTo(x, y + r);
    shape.quadraticCurveTo(x, y, x + r, y);

    return shape;
  }

  public placeRectAtScreenBounds(
    left: number,
    top: number,
    width: number,
    height: number,
    persistent = false,
    borderRadius = 0
  ): THREE.Mesh {
    this.updateContainerRect();
    const rect = this.containerRect;

    const localLeft = left - rect.left;
    const localTop = top - rect.top;

    const fov = (70 * Math.PI) / 180;
    const distance = 2;
    const visibleHeight = 2 * Math.tan(fov / 2) * distance;
    const visibleWidth = visibleHeight * (this.width / this.height);

    const worldWidth = (width / this.width) * visibleWidth;
    const worldHeight = (height / this.height) * visibleHeight;
    const worldRadius = (borderRadius / this.height) * visibleHeight;

    const centerX = localLeft + width / 2;
    const centerY = localTop + height / 2;
    const worldX = (centerX / this.width - 0.5) * visibleWidth;
    const worldY = -((centerY / this.height - 0.5) * visibleHeight);

    const rectMaterial = new THREE.MeshBasicMaterial({
      color: 0xd9d9d9,
      transparent: false,
      side: THREE.DoubleSide,
    });

    let rectGeometry: THREE.BufferGeometry;
    if (borderRadius > 0) {
      const shape = this.createRoundedRectShape(worldWidth, worldHeight, worldRadius);
      rectGeometry = new THREE.ShapeGeometry(shape);
    } else {
      rectGeometry = new THREE.PlaneGeometry(worldWidth, worldHeight);
    }

    const stampRect = new THREE.Mesh(rectGeometry, rectMaterial);
    stampRect.position.set(worldX, worldY, 0);

    this.scene.add(stampRect);

    if (!persistent) {
      this.stamps.push({
        mesh: stampRect,
        createdAt: this.time,
        duration: 0.5,
      });
    }

    return stampRect;
  }

  public removeRect(rect: THREE.Mesh): void {
    this.scene.remove(rect);
    rect.geometry.dispose();

    if (rect.material instanceof THREE.Material) {
      rect.material.dispose();
    }
  }

  public enableInk(): void {
    this.inkEnabled = true;
  }

  public disableInk(): void {
    this.inkEnabled = false;
    this.stopInking();
  }

  public setMapInfluence(value: number): void {
    this.mapInfluence = value;
  }

  public animateMapInfluence(to: number, duration: number, delay = 0): void {
    gsap.to(this, {
      mapInfluence: to,
      duration,
      delay,
      ease: 'power2.inOut',
    });
  }

  public hideIntro(): void {
    this.introEnded = true;
    this.introQuad.visible = false;
    this.introVideo?.pause();
  }

  public dispose(): void {
    if (!this.isPlaying) {
      return;
    }

    this.isPlaying = false;

    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    if (this.resizeRafId !== null) {
      cancelAnimationFrame(this.resizeRafId);
      this.resizeRafId = null;
    }

    window.removeEventListener('mousemove', this.handleMouseMove);
    this.renderer.domElement.removeEventListener('touchstart', this.handleTouchStart);
    this.renderer.domElement.removeEventListener('touchmove', this.handleTouchMove);
    this.renderer.domElement.removeEventListener('touchend', this.handleTouchEnd);
    this.renderer.domElement.removeEventListener('touchcancel', this.handleTouchEnd);
    window.removeEventListener('resize', this.scheduleResize);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;

    this.renderer.domElement.remove();

    gsap.killTweensOf(this);

    this.stampTexture?.dispose();
    this.repelMapTexture?.dispose();
    this.paperTexture?.dispose();
    this.introVideoTexture?.dispose();
    this.introVideoTexture = null;
    if (this.introVideo) {
      this.introVideo.pause();
      this.introVideo.removeAttribute('src');
      this.introVideo.load();
      this.introVideo = null;
    }

    this.sourceTarget.dispose();
    this.readTarget.dispose();
    this.writeTarget.dispose();

    const disposedGeometries = new Set<THREE.BufferGeometry>();
    const disposedMaterials = new Set<THREE.Material>();
    this.scene.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        if (!disposedGeometries.has(object.geometry)) {
          object.geometry.dispose();
          disposedGeometries.add(object.geometry);
        }

        if (Array.isArray(object.material)) {
          object.material.forEach((material) => {
            if (!disposedMaterials.has(material)) {
              material.dispose();
              disposedMaterials.add(material);
            }
          });
        } else if (object.material instanceof THREE.Material && !disposedMaterials.has(object.material)) {
          object.material.dispose();
          disposedMaterials.add(object.material);
        }
      }
    });

    if (!disposedGeometries.has(this.trailSphereGeometry)) {
      this.trailSphereGeometry.dispose();
    }

    this.whiteBackground.geometry.dispose();
    (this.whiteBackground.material as THREE.Material).dispose();

    this.fboQuad.geometry.dispose();
    this.fboMaterial.dispose();

    this.finalQuad.geometry.dispose();
    this.finalQuadMaterial.dispose();
    this.introQuad.geometry.dispose();
    this.introMaterial.dispose();
    this.paperQuad.geometry.dispose();
    this.paperQuadMaterial.dispose();

    this.renderer.dispose();
  }

  public getApi(): WatercolorSketchApi {
    return {
      placeStamp: this.placeStamp.bind(this),
      placeStampAtScreen: this.placeStampAtScreen.bind(this),
      placeStampAtIntroBounds: this.placeStampAtIntroBounds.bind(this),
      placeStampAtScreenBounds: this.placeStampAtScreenBounds.bind(this),
      placeRectAtScreenBounds: this.placeRectAtScreenBounds.bind(this),
      removeRect: this.removeRect.bind(this),
      enableInk: this.enableInk.bind(this),
      disableInk: this.disableInk.bind(this),
      setMapInfluence: this.setMapInfluence.bind(this),
      animateMapInfluence: this.animateMapInfluence.bind(this),
      hideIntro: this.hideIntro.bind(this),
      resize: this.resize.bind(this),
      dispose: this.dispose.bind(this),
    };
  }
}
