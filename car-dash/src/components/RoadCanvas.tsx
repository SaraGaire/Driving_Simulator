"use client";

import { useEffect, useMemo, useRef } from "react";

type Telemetry = {
  speedMs: number;
  steer: number;
  obstacleCm: number;
  redLight: boolean;
  action: "CRUISE" | "SLOW" | "STOP_OBSTACLE" | "STOP_RED" | "SEARCH";
  line: { lGuard: boolean; rIn: boolean; rEdge: boolean };
  confidence: number;
};

function clamp(n: number, a: number, b: number) {
  return Math.max(a, Math.min(b, n));
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

export default function RoadCanvas({
  telemetry,
  slowCm,
  stopCm,
  speedLimitDisplay,
  unit,
  signal,
}: {
  telemetry: Telemetry;
  slowCm: number;
  stopCm: number;
  speedLimitKmh: number;
  speedLimitDisplay: number;
  unit: "mph" | "kmh";
  signal: "GREEN" | "RED";
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;

  const scene = useMemo(
    () => ({
      w: 420,
      h: 520,
      horizonY: 70,
      bottomY: 505,
      centerX: 210,
      roadBottomLeft: 70,
      roadBottomRight: 350,
      roadTopLeft: 170,
      roadTopRight: 250,
      carY: 402,
      carW: 58,
      carH: 88,
    }),
    []
  );

  const anim = useRef({
    last: 0,
    dashPhase: 0,
  });

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;

    c.style.width = `${scene.w}px`;
    c.style.height = `${scene.h}px`;
    c.width = Math.floor(scene.w * dpr);
    c.height = Math.floor(scene.h * dpr);

    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let raf = 0;

    const frame = (now: number) => {
      const a = anim.current;
      if (!a.last) a.last = now;
      const dt = Math.min(0.05, (now - a.last) / 1000);
      a.last = now;

      const speed = Math.max(0, telemetry.speedMs);
      const speedNorm = clamp(speed / 2.2, 0, 1);
      const motion = 0.25 + speedNorm * 2.0;
      a.dashPhase += dt * 220 * motion;

      draw(ctx, a.dashPhase, speedNorm);

      raf = requestAnimationFrame(frame);
    };

    const draw = (ctx2: CanvasRenderingContext2D, dashPhase: number, speedNorm: number) => {
      ctx2.clearRect(0, 0, scene.w, scene.h);

      ctx2.fillStyle = "#0B0F14";
      ctx2.fillRect(0, 0, scene.w, scene.h);

      const haze = ctx2.createRadialGradient(scene.centerX, scene.h * 0.32, 20, scene.centerX, scene.h * 0.46, 360);
      haze.addColorStop(0, "rgba(255,255,255,0.06)");
      haze.addColorStop(1, "rgba(255,255,255,0.00)");
      ctx2.fillStyle = haze;
      ctx2.fillRect(0, 0, scene.w, scene.h);

      ctx2.beginPath();
      ctx2.moveTo(scene.roadBottomLeft, scene.bottomY);
      ctx2.lineTo(scene.roadTopLeft, scene.horizonY);
      ctx2.lineTo(scene.roadTopRight, scene.horizonY);
      ctx2.lineTo(scene.roadBottomRight, scene.bottomY);
      ctx2.closePath();

      const roadFill = ctx2.createLinearGradient(0, scene.horizonY, 0, scene.bottomY);
      roadFill.addColorStop(0, "rgba(255,255,255,0.04)");
      roadFill.addColorStop(1, "rgba(255,255,255,0.06)");
      ctx2.fillStyle = roadFill;
      ctx2.fill();

      ctx2.strokeStyle = "rgba(255,255,255,0.78)";
      ctx2.lineWidth = 2;
      ctx2.beginPath();
      ctx2.moveTo(scene.roadBottomLeft, scene.bottomY);
      ctx2.lineTo(scene.roadTopLeft, scene.horizonY);
      ctx2.stroke();
      ctx2.beginPath();
      ctx2.moveTo(scene.roadBottomRight, scene.bottomY);
      ctx2.lineTo(scene.roadTopRight, scene.horizonY);
      ctx2.stroke();

      const laneLBottom = lerp(scene.roadBottomLeft, scene.roadBottomRight, 0.45);
      const laneRBottom = lerp(scene.roadBottomLeft, scene.roadBottomRight, 0.55);
      const laneLTop = lerp(scene.roadTopLeft, scene.roadTopRight, 0.47);
      const laneRTop = lerp(scene.roadTopLeft, scene.roadTopRight, 0.53);

      ctx2.save();
      ctx2.strokeStyle = `rgba(255,255,255,${0.10 + speedNorm * 0.10})`;
      ctx2.lineWidth = 2;
      ctx2.setLineDash([14, 18]);
      ctx2.lineDashOffset = -dashPhase;

      ctx2.beginPath();
      ctx2.moveTo(laneLBottom, scene.bottomY);
      ctx2.lineTo(laneLTop, scene.horizonY + 8);
      ctx2.stroke();

      ctx2.beginPath();
      ctx2.moveTo(laneRBottom, scene.bottomY);
      ctx2.lineTo(laneRTop, scene.horizonY + 8);
      ctx2.stroke();
      ctx2.restore();

      const s = clamp(telemetry.steer, -1, 1);
      const curve = s * 110;

      const pathGrad = ctx2.createLinearGradient(scene.centerX, scene.carY, scene.centerX, scene.horizonY + 30);
      pathGrad.addColorStop(0, "rgba(255,255,255,0.18)");
      pathGrad.addColorStop(1, "rgba(120,170,255,0.40)");

      ctx2.strokeStyle = pathGrad;
      ctx2.lineWidth = 3;
      ctx2.beginPath();
      ctx2.moveTo(scene.centerX, scene.carY);
      ctx2.bezierCurveTo(
        scene.centerX + curve * 0.18,
        scene.carY - 70,
        scene.centerX + curve * 0.72,
        scene.carY - 210,
        scene.centerX + curve * 0.95,
        scene.horizonY + 70
      );
      ctx2.stroke();

      const d = telemetry.obstacleCm;
      const norm = clamp((d - stopCm) / Math.max(1, slowCm - stopCm), 0, 1);
      const arcAlpha = 0.06 + (1 - norm) * 0.20;
      ctx2.strokeStyle = `rgba(255,255,255,${arcAlpha.toFixed(3)})`;
      ctx2.lineWidth = 16;
      ctx2.lineCap = "round";
      ctx2.beginPath();
      ctx2.arc(scene.centerX, scene.carY + 18, 130, Math.PI * 1.07, Math.PI * 1.93);
      ctx2.stroke();

      const forward = clamp(1 - d / 220, 0, 1);
      const obsY = lerp(scene.carY - 120, scene.horizonY + 90, forward);
      const obsX = scene.centerX + curve * (0.45 + forward * 0.25);

      ctx2.fillStyle = "rgba(255,255,255,0.22)";
      ctx2.strokeStyle = "rgba(255,255,255,0.28)";
      ctx2.lineWidth = 2;
      ctx2.beginPath();
      ctx2.arc(obsX, obsY, 9, 0, Math.PI * 2);
      ctx2.fill();
      ctx2.stroke();

      ctx2.fillStyle = "rgba(255,255,255,0.72)";
      ctx2.font = "12px ui-sans-serif, system-ui";
      ctx2.fillText(`${telemetry.obstacleCm} cm`, obsX + 12, obsY + 4);

      const carX = scene.centerX - scene.carW / 2;
      const carY = scene.carY - scene.carH / 2;

      ctx2.fillStyle = "rgba(255,255,255,0.10)";
      ctx2.strokeStyle = "rgba(255,255,255,0.22)";
      ctx2.lineWidth = 2;
      roundRect(ctx2, carX, carY, scene.carW, scene.carH, 16);
      ctx2.fill();
      ctx2.stroke();

      ctx2.strokeStyle = "rgba(255,255,255,0.14)";
      ctx2.lineWidth = 2;
      ctx2.beginPath();
      ctx2.moveTo(carX + 10, carY + 26);
      ctx2.lineTo(carX + scene.carW - 10, carY + 26);
      ctx2.stroke();

      const dots = [
        { on: telemetry.line.lGuard, x: scene.centerX - 18 },
        { on: telemetry.line.rIn, x: scene.centerX },
        { on: telemetry.line.rEdge, x: scene.centerX + 18 },
      ];
      for (const dot of dots) {
        ctx2.beginPath();
        ctx2.fillStyle = dot.on ? "rgba(140,190,255,0.75)" : "rgba(255,255,255,0.14)";
        ctx2.arc(dot.x, scene.carY + scene.carH / 2 + 16, 4.8, 0, Math.PI * 2);
        ctx2.fill();
      }

      drawSpeedLimitSign(ctx2, 18, 16, speedLimitDisplay, unit);
      drawSignalDot(ctx2, scene.w - 22, 20, signal);

      ctx2.fillStyle = "rgba(255,255,255,0.35)";
      ctx2.font = "12px ui-sans-serif, system-ui";
      ctx2.fillText(`${Math.round(speedNorm * 100)}%`, 18, scene.h - 18);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [telemetry, slowCm, stopCm, speedLimitDisplay, unit, signal, scene, dpr]);

  return (
    <div className="overflow-hidden rounded-[18px]">
      <canvas ref={canvasRef} />
    </div>
  );
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function drawSpeedLimitSign(ctx: CanvasRenderingContext2D, x: number, y: number, limit: number, unit: "mph" | "kmh") {
  const w = 46;
  const h = 46;

  ctx.fillStyle = "rgba(255,255,255,0.94)";
  ctx.strokeStyle = "rgba(0,0,0,0.25)";
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.font = "9px ui-sans-serif, system-ui";
  ctx.fillText("LIMIT", x + 10, y + 16);

  ctx.fillStyle = "rgba(0,0,0,0.85)";
  ctx.font = "18px ui-sans-serif, system-ui";
  const txt = String(limit);
  const tw = ctx.measureText(txt).width;
  ctx.fillText(txt, x + w / 2 - tw / 2, y + 35);

  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.font = "8px ui-sans-serif, system-ui";
  ctx.fillText(unit.toUpperCase(), x + 10, y + 44);
}

function drawSignalDot(ctx: CanvasRenderingContext2D, x: number, y: number, signal: "GREEN" | "RED") {
  const r = 7;
  ctx.beginPath();
  ctx.fillStyle = signal === "RED" ? "rgba(255,95,95,0.92)" : "rgba(105,220,145,0.92)";
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.arc(x - 2.2, y - 2.8, 2.0, 0, Math.PI * 2);
  ctx.fill();
}
