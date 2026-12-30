"use client";

import { useEffect, useRef } from "react";
import { useTheme } from "@/components/ThemeProvider";

/**
 * Background 3D ringan berbasis HTML5 Canvas (wave grid perspektif 3D + partikel melayang)
 * yang dioptimalkan dengan batched draw calls, FPS throttling di perangkat mobile/low-spec,
 * serta pause otomatis saat tab tidak aktif atau prefers-reduced-motion aktif.
 */
export function Animated3DBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { theme } = useTheme();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const isLowPower =
      typeof window !== "undefined" &&
      (window.innerWidth < 768 ||
        (typeof navigator !== "undefined" &&
          navigator.hardwareConcurrency > 0 &&
          navigator.hardwareConcurrency <= 4));

    const isDark = theme === "dark";
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);
    let rafId = 0;
    let time = 0;
    let lastFrameTime = 0;
    const frameInterval = isLowPower ? 1000 / 28 : 1000 / 45;

    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    const handlePointerMove = (e: MouseEvent) => {
      mouse.tx = (e.clientX / width - 0.5) * 2;
      mouse.ty = (e.clientY / height - 0.5) * 2;
    };

    window.addEventListener("resize", handleResize);
    if (!isLowPower) {
      window.addEventListener("mousemove", handlePointerMove, { passive: true });
    }

    // Jumlah grid & partikel adaptif sesuai kemampuan perangkat
    const cols = isLowPower ? 12 : 18;
    const rows = isLowPower ? 8 : 12;
    const spacing = isLowPower ? 155 : 130;
    const fov = 560;
    const particleCount = isLowPower ? 16 : 30;

    const particles = Array.from({ length: particleCount }, () => ({
      x: (Math.random() - 0.5) * 1800,
      y: (Math.random() - 0.5) * 1000,
      z: Math.random() * 1200 + 200,
      r: Math.random() * 1.9 + 0.8,
      speed: Math.random() * 0.35 + 0.15,
      accent: Math.random() > 0.72,
    }));

    const renderFrame = (now: number) => {
      if (document.hidden) {
        rafId = requestAnimationFrame(renderFrame);
        return;
      }

      if (now - lastFrameTime < frameInterval && lastFrameTime !== 0) {
        rafId = requestAnimationFrame(renderFrame);
        return;
      }
      lastFrameTime = now;

      time += isLowPower ? 0.016 : 0.012;
      mouse.x += (mouse.tx - mouse.x) * 0.05;
      mouse.y += (mouse.ty - mouse.y) * 0.05;

      ctx.clearRect(0, 0, width, height);

      // Subtle atmospheric glow
      const grad = ctx.createRadialGradient(
        width * (0.5 + mouse.x * 0.08),
        height * (0.35 + mouse.y * 0.06),
        40,
        width * 0.5,
        height * 0.4,
        Math.max(width, height) * 0.65
      );
      if (isDark) {
        grad.addColorStop(0, "rgba(59, 130, 246, 0.13)");
        grad.addColorStop(0.55, "rgba(234, 179, 147, 0.04)");
        grad.addColorStop(1, "rgba(2, 6, 23, 0)");
      } else {
        grad.addColorStop(0, "rgba(59, 130, 246, 0.09)");
        grad.addColorStop(0.55, "rgba(234, 179, 147, 0.05)");
        grad.addColorStop(1, "rgba(248, 250, 252, 0)");
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      const cx = width / 2;
      const cy = height * 0.62;
      const camRotX = 0.58 + mouse.y * 0.06;
      const camRotY = mouse.x * 0.14;
      const cosX = Math.cos(camRotX);
      const sinX = Math.sin(camRotX);
      const cosY = Math.cos(camRotY);
      const sinY = Math.sin(camRotY);

      const project = (x: number, y: number, z: number) => {
        const rx = x * cosY - z * sinY;
        const rz1 = x * sinY + z * cosY;
        const ry = y * cosX - rz1 * sinX;
        const rz = y * sinX + rz1 * cosX + 900;
        if (rz <= 60) return null;
        const scale = fov / rz;
        return {
          px: cx + rx * scale,
          py: cy + ry * scale,
          scale,
          depth: rz,
        };
      };

      const gridPoints: Array<Array<ReturnType<typeof project>>> = [];
      for (let r = 0; r < rows; r++) {
        const rowArr: Array<ReturnType<typeof project>> = [];
        for (let c = 0; c < cols; c++) {
          const x = (c - (cols - 1) / 2) * spacing;
          const z = (r - (rows - 1) / 2) * spacing + 140;
          const y =
            165 +
            Math.sin(c * 0.42 + time * 1.4) * 32 +
            Math.cos(r * 0.48 + time * 1.1) * 26;
          rowArr.push(project(x, y, z));
        }
        gridPoints.push(rowArr);
      }

      // Batched wireframe lines (2 stroke calls total instead of ~600)
      ctx.lineWidth = 1;
      ctx.strokeStyle = isDark
        ? "rgba(148, 163, 184, 0.13)"
        : "rgba(59, 130, 246, 0.11)";
      ctx.beginPath();
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols - 1; c++) {
          const p = gridPoints[r][c];
          const right = gridPoints[r][c + 1];
          if (p && right) {
            ctx.moveTo(p.px, p.py);
            ctx.lineTo(right.px, right.py);
          }
        }
      }
      ctx.stroke();

      ctx.strokeStyle = isDark
        ? "rgba(59, 130, 246, 0.15)"
        : "rgba(100, 116, 139, 0.09)";
      ctx.beginPath();
      for (let r = 0; r < rows - 1; r++) {
        for (let c = 0; c < cols; c++) {
          const p = gridPoints[r][c];
          const down = gridPoints[r + 1][c];
          if (p && down) {
            ctx.moveTo(p.px, p.py);
            ctx.lineTo(down.px, down.py);
          }
        }
      }
      ctx.stroke();

      // Batched node dots (1 fill call)
      ctx.fillStyle = isDark
        ? "rgba(59, 130, 246, 0.28)"
        : "rgba(37, 99, 235, 0.22)";
      ctx.beginPath();
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const p = gridPoints[r][c];
          if (!p) continue;
          const radius = Math.max(0.8, 1.6 * p.scale);
          ctx.moveTo(p.px + radius, p.py);
          ctx.arc(p.px, p.py, radius, 0, Math.PI * 2);
        }
      }
      ctx.fill();

      // Batched particles (2 fill calls: primary + accent)
      ctx.fillStyle = isDark
        ? "rgba(59, 130, 246, 0.34)"
        : "rgba(59, 130, 246, 0.24)";
      ctx.beginPath();
      for (const pt of particles) {
        if (pt.accent) continue;
        pt.y -= pt.speed;
        if (pt.y < -520) pt.y = 520;
        const proj = project(pt.x, pt.y, pt.z - 600);
        if (!proj) continue;
        const radius = Math.max(1, pt.r * proj.scale * 1.35);
        ctx.moveTo(proj.px + radius, proj.py);
        ctx.arc(proj.px, proj.py, radius, 0, Math.PI * 2);
      }
      ctx.fill();

      ctx.fillStyle = isDark
        ? "rgba(234, 179, 147, 0.34)"
        : "rgba(217, 119, 6, 0.24)";
      ctx.beginPath();
      for (const pt of particles) {
        if (!pt.accent) continue;
        pt.y -= pt.speed;
        if (pt.y < -520) pt.y = 520;
        const proj = project(pt.x, pt.y, pt.z - 600);
        if (!proj) continue;
        const radius = Math.max(1, pt.r * proj.scale * 1.35);
        ctx.moveTo(proj.px + radius, proj.py);
        ctx.arc(proj.px, proj.py, radius, 0, Math.PI * 2);
      }
      ctx.fill();

      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("mousemove", handlePointerMove);
    };
  }, [theme]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  );
}
