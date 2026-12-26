import React, { useEffect, useRef } from 'react';
import { WaterTheme } from '../types/vessel';

interface WaterCanvasProps {
  theme: WaterTheme;
  splashCount: number;
  tiltEnabled: boolean;
  onDepthChange: (percent: number) => void;
}

interface Ripple {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
}

interface Bubble {
  x: number;
  y: number;
  r: number;
  speed: number;
  wobble: number;
  alpha: number;
}

export const WaterCanvas: React.FC<WaterCanvasProps> = ({
  theme,
  splashCount,
  tiltEnabled,
  onDepthChange,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onDepthChangeRef = useRef(onDepthChange);
  const splashPulseRef = useRef(0);
  const sloshEnergyRef = useRef(0);
  const tiltGammaRef = useRef(0);
  const ripplesRef = useRef<Ripple[]>([]);
  const lastDepthRef = useRef(-1);
  const prevSplashRef = useRef(splashCount);

  useEffect(() => {
    onDepthChangeRef.current = onDepthChange;
  }, [onDepthChange]);

  // Trigger splash pulse whenever splashCount increments
  useEffect(() => {
    if (splashCount !== prevSplashRef.current) {
      prevSplashRef.current = splashCount;
      splashPulseRef.current = 24;
      sloshEnergyRef.current += 18;
      ripplesRef.current.push({
        x: window.innerWidth * 0.5,
        y: window.innerHeight * 0.55,
        r: 6,
        maxR: 220,
        alpha: 0.55,
      });
    }
  }, [splashCount]);

  // Handle gyroscope tilt when enabled
  useEffect(() => {
    if (!tiltEnabled) {
      tiltGammaRef.current = 0;
      return;
    }

    const handleOrientation = (e: DeviceOrientationEvent) => {
      if (typeof e.gamma === 'number') {
        tiltGammaRef.current = Math.max(-1, Math.min(1, e.gamma / 30));
      }
    };

    window.addEventListener('deviceorientation', handleOrientation);
    return () => {
      window.removeEventListener('deviceorientation', handleOrientation);
    };
  }, [tiltEnabled]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cw = window.innerWidth;
    let ch = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let time = 0;
    let scrollProgress = 0;
    let smoothProgress = 0;
    let lastScrollY = window.scrollY;
    let smoothTilt = 0;
    let rafId = 0;

    const bubbles: Bubble[] = Array.from({ length: 30 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 1.5 + Math.random() * 4.5,
      speed: 0.014 + Math.random() * 0.032,
      wobble: Math.random() * Math.PI * 2,
      alpha: 0.14 + Math.random() * 0.25,
    }));

    const resizeCanvas = () => {
      cw = window.innerWidth;
      ch = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = cw * dpr;
      canvas.height = ch * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const updateScrollMetrics = () => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const y = window.scrollY;
      scrollProgress = Math.min(1, Math.max(0, y / maxScroll));
      const delta = y - lastScrollY;
      sloshEnergyRef.current = Math.max(-28, Math.min(28, sloshEnergyRef.current + delta * 0.24));
      lastScrollY = y;
      const pct = Math.round(scrollProgress * 100);
      if (pct !== lastDepthRef.current) {
        lastDepthRef.current = pct;
        onDepthChangeRef.current(pct);
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      ripplesRef.current.push({
        x: e.clientX,
        y: e.clientY,
        r: 6,
        maxR: 130,
        alpha: 0.55,
      });
    };

    const getThemeColors = () => {
      const s = getComputedStyle(document.body);
      return {
        top: s.getPropertyValue('--water-top').trim() || 'rgba(112, 148, 178, 0.36)',
        mid: s.getPropertyValue('--water-mid').trim() || 'rgba(52, 86, 114, 0.68)',
        deep: s.getPropertyValue('--water-deep').trim() || 'rgba(20, 38, 56, 0.94)',
        caustic: s.getPropertyValue('--caustic').trim() || 'rgba(226, 240, 252, 0.28)',
      };
    };

    const drawWaveLayer = (
      baseY: number,
      amp: number,
      freq: number,
      phase: number,
      color: string | CanvasGradient,
      totalTilt: number
    ) => {
      ctx.beginPath();
      const step = Math.max(12, Math.floor(cw / 60));
      for (let x = 0; x <= cw + step; x += step) {
        const normX = x / cw;
        const tiltOffset = (normX - 0.5) * totalTilt;
        const wave =
          Math.sin(x * freq + phase) * amp +
          Math.cos(x * freq * 1.85 - phase * 0.7) * (amp * 0.42);
        const y = baseY + wave + tiltOffset;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.lineTo(cw, ch + 50);
      ctx.lineTo(0, ch + 50);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    };

    const renderWater = () => {
      time += 0.018;
      smoothProgress += (scrollProgress - smoothProgress) * 0.085;
      smoothTilt += (tiltGammaRef.current - smoothTilt) * 0.08;
      sloshEnergyRef.current *= 0.92;
      splashPulseRef.current *= 0.91;

      ctx.clearRect(0, 0, cw, ch);

      const colors = getThemeColors();
      const minY = ch * 0.85;
      const maxY = ch * 0.07;
      const surfaceY = minY - smoothProgress * (minY - maxY);

      const amp = 8 + Math.abs(sloshEnergyRef.current) * 0.65 + splashPulseRef.current * 0.45;
      const totalTilt = sloshEnergyRef.current * 0.85 + smoothTilt * (ch * 0.16);

      // Back wave
      drawWaveLayer(surfaceY - 12, amp * 0.9, 0.0085, time * 1.05, colors.top, -totalTilt * 0.55);

      // Main water body gradient
      const grad = ctx.createLinearGradient(0, surfaceY, 0, ch);
      grad.addColorStop(0, colors.mid);
      grad.addColorStop(1, colors.deep);
      drawWaveLayer(surfaceY, amp, 0.0068, -time * 1.35 + 1.4, grad, totalTilt);

      // Caustic shimmer highlight along crest
      ctx.beginPath();
      const step = Math.max(14, Math.floor(cw / 56));
      for (let x = 0; x <= cw + step; x += step) {
        const normX = x / cw;
        const y =
          surfaceY +
          Math.sin(x * 0.0068 - time * 1.35 + 1.4) * amp +
          Math.cos(x * 0.0126 + time * 0.9) * (amp * 0.42) +
          (normX - 0.5) * totalTilt;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = colors.caustic;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Rising bubbles clipped under surface
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, surfaceY + 6, cw, ch - surfaceY);
      ctx.clip();
      for (const b of bubbles) {
        b.y -= b.speed * 0.06;
        if (b.y < 0) {
          b.y = 1.06;
          b.x = Math.random();
        }
        const bx = b.x * cw + Math.sin(time * 1.5 + b.wobble) * 14;
        const by = surfaceY + b.y * (ch - surfaceY + 60);
        ctx.beginPath();
        ctx.arc(bx, by, b.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${b.alpha})`;
        ctx.fill();
      }
      ctx.restore();

      // Tap/Click expanding ripples
      const ripples = ripplesRef.current;
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += 3.2;
        rp.alpha *= 0.955;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255,255,255,${rp.alpha * 0.7})`;
        ctx.lineWidth = 1.8;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r * 0.65, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255,255,255,${rp.alpha * 0.4})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();

        if (rp.alpha < 0.02 || rp.r > rp.maxR) ripples.splice(i, 1);
      }

      rafId = window.requestAnimationFrame(renderWater);
    };

    window.addEventListener('resize', resizeCanvas);
    window.addEventListener('scroll', updateScrollMetrics, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    resizeCanvas();
    updateScrollMetrics();
    renderWater();

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resizeCanvas);
      window.removeEventListener('scroll', updateScrollMetrics);
      window.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [theme]);

  return (
    <canvas
      ref={canvasRef}
      id="waterCanvas"
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-[1]"
    />
  );
};
