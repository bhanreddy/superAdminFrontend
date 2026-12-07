import React, { useEffect, useRef } from 'react';
import type * as Three from 'three';
import type { WorkflowVariant, SalesTrackId } from './decks';
type WorkflowSceneProps = {
  track: SalesTrackId;
  variant: WorkflowVariant;
  reducedMotion: boolean;
  sharedRenderer?: RendererSlot;
};

type RendererSlot = { current: Three.WebGLRenderer | null };

function buildWorkflow(
  three: typeof Three,
  existing: boolean,
  variant: WorkflowVariant
) {
  const scene = new three.Scene();
  scene.background = new three.Color(existing ? '#F3E8DC' : '#E3EDE5');
  const materials = new Map<string, Three.MeshStandardMaterial>();
  const geometry: Three.BoxGeometry[] = [];

  const block = (
    parent: Three.Object3D,
    size: [number, number, number],
    color: string,
    x: number,
    y: number,
    z: number
  ) => {
    const shape = new three.BoxGeometry(...size);
    geometry.push(shape);
    let material = materials.get(color);
    if (!material) {
      material = new three.MeshStandardMaterial({ color, roughness: 0.62 });
      materials.set(color, material);
    }
    const mesh = new three.Mesh(shape, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
  };

  const green = existing ? '#8C502E' : '#174D42';
  const soft = existing ? '#E7B488' : '#95CDB5';
  block(
    scene,
    [6.45, 0.13, 2.43],
    existing ? '#D3BCA6' : '#BDCEC2',
    0,
    -0.17,
    0
  );
  block(
    scene,
    [6.24, 0.07, 2.25],
    existing ? '#E4D3C3' : '#D1E0D3',
    0,
    -0.06,
    0
  );
  block(scene, [4.7, 0.035, 0.08], green, 0, 0.005, 0);
  const tiles = [0, 1, 2].map((index) => {
    const tile = new three.Group();
    tile.position.x = (index - 1) * 2.02;
    const offset = variant === 'comparison' && index === 1 ? -0.38 : 0;
    scene.add(tile);
    block(tile, [1.58, 0.16, 1.67], green, 0, 0.085, 0);
    if (variant === 'records' && index < 2) {
      block(tile, [1.49, 0.055, 1.63], soft, 0, 0.168, 0.04);
      block(tile, [1.48, 0.055, 1.64], '#E7D4BF', 0, 0.21, -0.04);
      block(tile, [1.52, 0.06, 1.61], '#FFF7E7', 0, 0.26, 0);
    } else {
      block(
        tile,
        [1.52, 0.14, 1.61],
        index === 2 ? soft : '#FFF7E7',
        0,
        0.22,
        0
      );
    }
    block(
      tile,
      [0.85, 0.025, 0.2],
      index === 2 ? green : soft,
      -0.14,
      0.31,
      -0.37
    );
    [0.03, 0.26, 0.49].forEach((row, line) => {
      const review =
        variant === 'review' || (variant === 'comparison' && index === 2);
      if (review) block(tile, [0.12, 0.03, 0.12], green, -0.52, 0.31, row);
      const length = review ? 0.71 : 1.1 - line * 0.19;
      block(
        tile,
        [length, 0.025, 0.07],
        green,
        review ? 0.04 : (length - 1.1) / 2,
        0.31,
        row
      );
    });
    return { tile, offset };
  });

  scene.add(new three.HemisphereLight('#FFFFFF', '#AAA08B', 2.1));
  const key = new three.DirectionalLight('#FFF6E3', 2);
  key.position.set(-2, 7, 5);
  scene.add(key);

  return {
    scene,
    tiles,
    dispose() {
      geometry.forEach((shape) => shape.dispose());
      materials.forEach((material) => material.dispose());
    },
  };
}

function createRenderer(three: typeof Three) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { antialias: true });
  if (!context) return null;
  try {
    return new three.WebGLRenderer({ canvas, context, antialias: true });
  } catch {
    context.getExtension('WEBGL_lose_context')?.loseContext();
    return null;
  }
}

export function useWorkflowRenderer() {
  const shared = useRef<Three.WebGLRenderer | null>(null);
  useEffect(
    () => () => {
      const renderer = shared.current;
      shared.current = null;
      renderer?.dispose();
      renderer?.forceContextLoss();
    },
    []
  );
  return shared;
}

function mountScene(
  host: HTMLDivElement,
  three: typeof Three,
  track: SalesTrackId,
  variant: WorkflowVariant,
  shared?: RendererSlot
) {
  const renderer = shared?.current ?? createRenderer(three);
  if (!renderer) return;
  if (shared) shared.current = renderer;
  const canvas = renderer.domElement;
  const { scene, tiles, dispose } = buildWorkflow(
    three,
    track === 'existing',
    variant
  );
  const camera = new three.OrthographicCamera();
  camera.position.set(3.8, 6.6, 7.7);
  camera.lookAt(0, 0, 0);
  camera.near = 0.1;
  camera.far = 40;

  let frame = 0;
  let observer: ResizeObserver | undefined;
  let lost = renderer.getContext().isContextLost();
  const start = performance.now();
  let previousFrame = start;
  let frameScale = 1;
  const draw = (now: number) => {
    if (lost) return;
    tiles.forEach(({ tile, offset }, index) => {
      const progress = Math.min(
        1,
        Math.max(0, (now - start - index * 80) / 690)
      );
      const remaining = (1 - progress) ** 3;
      tile.position.y = remaining * 0.68;
      tile.position.z = offset + remaining * (index - 1) * 0.28;
      tile.rotation.y = remaining * (index - 1) * 0.21;
    });
    renderer.render(scene, camera);
  };
  const resize = () => {
    const { clientWidth: width, clientHeight: height } = host;
    if (!width || !height || lost) return;
    const aspect = width / height;
    const halfWidth = Math.max(3.74, aspect * 2.32);
    camera.left = -halfWidth;
    camera.right = halfWidth;
    camera.top = halfWidth / aspect;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    const limit = Math.min(1.5, Math.sqrt(360_000 / (width * height)));
    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, limit) * frameScale
    );
    renderer.setSize(width, height, false);
    draw(performance.now());
  };
  const animate = (now: number) => {
    if (
      frameScale === 1 &&
      now - previousFrame > 29 &&
      now - start > 60 &&
      now - start < 500
    ) {
      frameScale = 0.8;
      resize();
    } else draw(now);
    previousFrame = now;
    if (!lost && now - start < 850)
      frame = window.requestAnimationFrame(animate);
  };
  const lose = (event: Event) => {
    event.preventDefault();
    lost = true;
    window.cancelAnimationFrame(frame);
    canvas.style.visibility = 'hidden';
  };
  const restore = () => {
    lost = false;
    resize();
    canvas.style.visibility = 'visible';
  };

  canvas.style.cssText = 'display:block;width:100%;height:100%;';
  if (lost) canvas.style.visibility = 'hidden';
  canvas.addEventListener('webglcontextlost', lose);
  canvas.addEventListener('webglcontextrestored', restore);
  host.appendChild(canvas);
  if (typeof ResizeObserver === 'function') {
    observer = new ResizeObserver(resize);
    observer.observe(host);
  } else {
    window.addEventListener('resize', resize);
  }
  resize();
  frame = window.requestAnimationFrame(animate);
  return () => {
    window.cancelAnimationFrame(frame);
    observer?.disconnect();
    window.removeEventListener('resize', resize);
    canvas.removeEventListener('webglcontextlost', lose);
    canvas.removeEventListener('webglcontextrestored', restore);
    dispose();
    renderer.renderLists.dispose();
    if (!shared) {
      renderer.dispose();
      if (!lost) renderer.forceContextLoss();
    }
    canvas.remove();
  };
}

export default function WorkflowScene({
  track,
  variant,
  reducedMotion,
  sharedRenderer,
}: WorkflowSceneProps) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (reducedMotion || !host) return;

    let cancelled = false;
    let dispose: (() => void) | undefined;
    void import('./chapterMotion')
      .then(({ three }) => {
        if (!cancelled)
          dispose = mountScene(host, three, track, variant, sharedRenderer);
      })
      .catch(() => {
        /* The static workflow and its labels remain visible. */
      });
    return () => {
      cancelled = true;
      dispose?.();
    };
  }, [track, variant, reducedMotion, sharedRenderer]);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
    />
  );
}
