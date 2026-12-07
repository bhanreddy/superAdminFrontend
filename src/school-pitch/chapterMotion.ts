import * as three from 'three';
export { three };

type Box = { left: number; top: number; width: number; height: number };

// Keep the picture’s aspect ratio at each end. The live panel is visible underneath the handoff.
export function fitPreview(bounds: Box, ratio: number): Box {
  const width = Math.min(bounds.width, bounds.height * ratio);
  const height = width / ratio;
  return {
    left: bounds.left + (bounds.width - width) / 2,
    top: bounds.top + (bounds.height - height) / 2,
    width,
    height,
  };
}

const camera = new three.PerspectiveCamera(40, 1, 0.01, 100);
const distance = 1 / Math.tan(Math.PI / 9);
camera.position.z = distance;
camera.updateMatrixWorld();
const point = new three.Vector3();

export function previewPath(
  tile: Box,
  panel: Box,
  reverse: boolean
): Keyframe[] {
  const dx = tile.left + tile.width / 2 - panel.left - panel.width / 2;
  const dy = tile.top + tile.height / 2 - panel.top - panel.height / 2;
  const from = tile.width / panel.width;
  const steps = 16;
  return Array.from({ length: steps + 1 }, (_, index) => {
    const progress = index / steps;
    const t = reverse ? 1 - progress : progress;
    const curve = Math.sin(Math.PI * t);
    const z = curve * 0.025;
    point
      .set(
        (2 * dx * (1 - t)) / panel.width,
        (-2 * (dy * (1 - t) - curve * 10)) / panel.height,
        z
      )
      .project(camera);
    const scale = ((from + (1 - from) * t) * distance) / (distance - z);
    return {
      offset: progress,
      transform: `translate3d(${(point.x * panel.width) / 2}px,${
        (-point.y * panel.height) / 2
      }px,0) scale(${scale})`,
      opacity: Math.min(1, (1 - t) / 0.24),
    };
  });
}
