import { useEffect, useRef } from 'react';

const TAP_DISTANCE = 6;
const MAX_DROP = 42;
const SWING_DEGREES_PER_PIXEL = .085;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export function useWorkspaceLanyard(brand: string, reducedMotion: boolean) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lanyardRef = useRef<HTMLDivElement>(null);
  const tiltRef = useRef<HTMLDivElement>(null);
  const gripRef = useRef<HTMLButtonElement>(null);
  const wasDragged = useRef(false);

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    const lanyard = lanyardRef.current;
    const badge = tiltRef.current;
    const grip = gripRef.current;
    const ink = canvas?.getContext('2d');
    if (reducedMotion || !stage || !canvas || !lanyard || !badge || !grip || !ink) return;

    const still = window.matchMedia('(prefers-reduced-motion: reduce), (max-height: 480px)');
    const letters = Array.from(brand);
    const position = { x: 0, y: 0, vx: 0, vy: 0 };
    const target = { x: 0, y: 0, tiltX: 0, tiltY: 0 };
    let tiltX = 0;
    let tiltY = 0;
    let width = 0;
    let height = 0;
    let anchorY = 0;
    let maxSwing = 0;
    let frame = 0;
    let lastTime = 0;
    let hoverBounds: DOMRect | null = null;
    let drag: { id: number; startX: number; startY: number; x: number; y: number } | null = null;

    const drawRibbons = () => {
      const center = width / 2;
      const endX = center + position.x;
      const endY = anchorY + position.y;
      ink.clearRect(0, 0, width, height);
      for (const side of [-1, 1]) {
        const startX = center + side * 35;
        const controlX = (startX + endX) / 2 + side * 9 - position.x * .18;
        const controlY = endY * .51;
        ink.beginPath();
        ink.moveTo(startX, 0);
        ink.quadraticCurveTo(controlX, controlY, endX, endY);
        ink.strokeStyle = '#53506c';
        ink.lineWidth = 19;
        ink.stroke();
        ink.strokeStyle = '#232037';
        ink.lineWidth = 17;
        ink.stroke();

        ink.fillStyle = '#e8e0ff';
        letters.forEach((letter, index) => {
          const t = .18 + .62 * index / (letters.length - 1);
          const u = 1 - t;
          const x = u * u * startX + 2 * u * t * controlX + t * t * endX;
          const y = 2 * u * t * controlY + t * t * endY;
          const dx = u * (controlX - startX) + t * (endX - controlX);
          const dy = u * controlY + t * (endY - controlY);
          ink.save();
          ink.translate(x, y);
          ink.rotate(Math.atan2(dy, dx) - Math.PI / 2);
          ink.fillText(letter, 0, 0);
          ink.restore();
        });
      }

      const rotation = -position.x * SWING_DEGREES_PER_PIXEL;
      lanyard.style.transform = `translate3d(${position.x}px, ${position.y}px, 0) rotate(${rotation}deg)`;
    };

    const tick = (time: number) => {
      const elapsed = lastTime ? Math.min((time - lastTime) / 1000, 1 / 30) : 1 / 60;
      lastTime = time;
      const oldX = position.x;
      const oldY = position.y;
      const stiffness = drag && wasDragged.current ? 440 : 210;
      const damping = drag && wasDragged.current ? 32 : 20;
      // Small integration steps keep the spring stable on different refresh rates.
      const steps = Math.max(1, Math.ceil(elapsed * 120));
      const step = elapsed / steps;
      for (let i = 0; i < steps; i++) {
        position.vx += ((target.x - position.x) * stiffness - position.vx * damping) * step;
        position.vy += ((target.y - position.y) * stiffness - position.vy * damping) * step;
        position.x += position.vx * step;
        position.y += position.vy * step;
      }

      const swinging = Math.hypot(position.x - target.x, position.y - target.y) > .08 ||
        Math.hypot(position.vx, position.vy) > .8;
      if (!swinging) {
        position.x = target.x;
        position.y = target.y;
        position.vx = position.vy = 0;
      }
      if (position.x !== oldX || position.y !== oldY) drawRibbons();

      const tiltAmount = 1 - Math.exp(-elapsed * 22);
      const tilting = Math.hypot(target.tiltX - tiltX, target.tiltY - tiltY) > .05;
      const nextX = tilting ? tiltX + (target.tiltX - tiltX) * tiltAmount : target.tiltX;
      const nextY = tilting ? tiltY + (target.tiltY - tiltY) * tiltAmount : target.tiltY;
      if (nextX !== tiltX || nextY !== tiltY) {
        tiltX = nextX;
        tiltY = nextY;
        badge.style.transform = tiltX || tiltY ? `rotateX(${tiltX}deg) rotateY(${tiltY}deg)` : '';
      }

      frame = swinging || tilting ? requestAnimationFrame(tick) : 0;
      if (!frame) lastTime = 0;
    };

    const wake = () => { if (!frame) frame = requestAnimationFrame(tick); };

    const resize = () => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      ink.setTransform(scale, 0, 0, scale, 0, 0);
      ink.font = '700 8px system-ui, sans-serif';
      ink.textAlign = 'center';
      ink.textBaseline = 'middle';
      anchorY = lanyard.offsetTop + 7;
      const drawerWidth = stage.parentElement?.clientWidth ?? width;
      const edge = (drawerWidth - lanyard.offsetWidth) / 2 - 10;
      const cardTravel = 1 + badge.offsetHeight * SWING_DEGREES_PER_PIXEL * Math.PI / 180;
      maxSwing = clamp(edge / cardTravel, 0, 58);
      target.x = clamp(target.x, -maxSwing, maxSwing);
      hoverBounds = null;
      drawRibbons();
    };

    const resetTilt = () => {
      hoverBounds = null;
      target.tiltX = target.tiltY = 0;
    };
    const onLeave = () => {
      resetTilt();
      if (!still.matches) wake();
    };

    const onDown = (event: PointerEvent) => {
      if (!event.isPrimary || event.button !== 0) return;
      wasDragged.current = false;
      if (still.matches) return;
      drag = { id: event.pointerId, startX: event.clientX, startY: event.clientY, x: position.x, y: position.y };
      grip.setPointerCapture(event.pointerId);
    };

    const onMove = (event: PointerEvent) => {
      if (still.matches) return;
      if (!drag) {
        if (event.pointerType === 'touch') return;
        hoverBounds ??= grip.getBoundingClientRect();
        const x = clamp((event.clientX - hoverBounds.left) / hoverBounds.width, 0, 1);
        const y = clamp((event.clientY - hoverBounds.top) / hoverBounds.height, 0, 1);
        target.tiltX = (.5 - y) * 12;
        target.tiltY = (x - .5) * 14;
        wake();
        return;
      }
      if (event.pointerId !== drag.id) return;
      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      if (!wasDragged.current && Math.hypot(dx, dy) < TAP_DISTANCE) return;
      if (!wasDragged.current) lanyard.dataset.dragging = 'true';
      wasDragged.current = true;
      resetTilt();
      target.x = clamp(drag.x + dx, -maxSwing, maxSwing);
      target.y = clamp(drag.y + dy, -20, MAX_DROP);
      wake();
    };

    const onRelease = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) return;
      drag = null;
      delete lanyard.dataset.dragging;
      target.x = target.y = 0;
      resetTilt();
      wake();
    };

    const syncMotion = () => {
      cancelAnimationFrame(frame);
      frame = lastTime = 0;
      if (drag && grip.hasPointerCapture(drag.id)) grip.releasePointerCapture(drag.id);
      drag = null;
      resetTilt();
      tiltX = tiltY = target.x = target.y = position.vx = position.vy = 0;
      badge.style.removeProperty('transform');
      lanyard.style.removeProperty('transform');
      delete lanyard.dataset.dragging;
      stage.dataset.moving = String(!still.matches);
      if (still.matches) return;
      position.x = -12;
      position.y = -14;
      resize();
      wake();
    };

    const observer = new ResizeObserver(() => { if (!still.matches) { resize(); wake(); } });
    observer.observe(canvas);
    observer.observe(badge);
    grip.addEventListener('pointerdown', onDown);
    grip.addEventListener('pointermove', onMove);
    grip.addEventListener('pointerleave', onLeave);
    grip.addEventListener('pointerup', onRelease);
    grip.addEventListener('pointercancel', onRelease);
    grip.addEventListener('lostpointercapture', onRelease);
    still.addEventListener('change', syncMotion);
    syncMotion();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      delete stage.dataset.moving;
      delete lanyard.dataset.dragging;
      badge.style.removeProperty('transform');
      lanyard.style.removeProperty('transform');
      grip.removeEventListener('pointerdown', onDown);
      grip.removeEventListener('pointermove', onMove);
      grip.removeEventListener('pointerleave', onLeave);
      grip.removeEventListener('pointerup', onRelease);
      grip.removeEventListener('pointercancel', onRelease);
      grip.removeEventListener('lostpointercapture', onRelease);
      still.removeEventListener('change', syncMotion);
    };
  }, [brand, reducedMotion]);

  return { stageRef, canvasRef, lanyardRef, tiltRef, gripRef, wasDragged };
}
