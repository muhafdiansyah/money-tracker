"use client";

import { useEffect, useRef } from "react";
import { useTheme } from "@/components/ThemeProvider";

/**
 * Background 3D ringan berbasis HTML5 Canvas (wave grid perspektif 3D + partikel melayang)
 * yang menyesuaikan warna tema light/dark dan berjalan halus di GPU.
 */
export function Animated3DBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { theme } = useTheme();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const isDark = theme === "dark";
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);
    let rafId = 0;
    let time = 0;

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
    window.addEventListener("mousemove", handlePointerMove, { passive: true });

    // Precompute floating 3D dust particles
    const particleCount = 42;
    const particles = Array.from({ length: particleCount }, () => ({
      x: (Math.random() - 0.5) * 1800,
      y: (Math.random() - 0.5) * 1000,
      z: Math.random() * 1200 + 200,
      r: Math.random() * 2 + 0.8,
      speed: Math.random() * 0.4 + 0.15,
      accent: Math.random() > 0.72,
    }));

    const cols = 22;
    const rows = 14;
    const spacing = 120;
    const fov = 560;

    const draw = () => {
      time += 0.012;
      mouse.x += (mouse.tx - mouse.x) * 0.05;
      mouse.y += (mouse.ty - mouse.y) * 0.05;

      ctx.clearRect(0, 0, width, height);

      // Subtle atmospheric radial glow behind the 3D scene
      const grad = ctx.createRadialGradient(
        width * (0.5 + mouse.x * 0.08),
        height * (0.35 + mouse.y * 0.06),
        40,
        width * 0.5,
        height * 0.4,
        Math.max(width, height) * 0.7
      );
      if (isDark) {
        grad.addColorStop(0, "rgba(59, 130, 246, 0.14)");
        grad.addColorStop(0.55, "rgba(234, 179, 147, 0.045)");
        grad.addColorStop(1, "rgba(2, 6, 23, 0)");
      } else {
        grad.addColorStop(0, "rgba(59, 130, 246, 0.1)");
        grad.addColorStop(0.55, "rgba(234, 179, 147, 0.06)");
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
        // Rotate Y then X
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

      // Draw 3D undulating wireframe wave grid
      const gridPoints: Array<Array<ReturnType<typeof project>>> = [];
      for (let r = 0; r < rows; r++) {
        const rowArr: Array<ReturnType<typeof project>> = [];
        for (let c = 0; c < cols; c++) {
          const x = (c - (cols - 1) / 2) * spacing;
          const z = (r - (rows - 1) / 2) * spacing + 140;
          const y =
            165 +
            Math.sin(c * 0.42 + time * 1.4) * 34 +
            Math.cos(r * 0.48 + time * 1.1) * 28;
          rowArr.push(project(x, y, z));
        }
        gridPoints.push(rowArr);
      }

      ctx.lineWidth = 1;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const p = gridPoints[r][c];
          if (!p) continue;
          const alpha = Math.max(0.02, Math.min(0.26, 1 - p.depth / 2200));

          if (c < cols - 1) {
            const right = gridPoints[r][c + 1];
            if (right) {
              ctx.strokeStyle = isDark
                ? `rgba(148, 163, 184, ${alpha * 0.65})`
                : `rgba(59, 130, 246, ${alpha * 0.55})`;
              ctx.beginPath();
              ctx.moveTo(p.px, p.py);
              ctx.lineTo(right.px, right.py);
              ctx.stroke();
            }
          }
          if (r < rows - 1) {
            const down = gridPoints[r + 1][c];
            if (down) {
              ctx.strokeStyle = isDark
                ? `rgba(59, 130, 246, ${alpha * 0.7})`
                : `rgba(100, 116, 139, ${alpha * 0.45})`;
              ctx.beginPath();
              ctx.moveTo(p.px, p.py);
              ctx.lineTo(down.px, down.py);
              ctx.stroke();
            }
          }

          // Node dot
          ctx.fillStyle = isDark
            ? `rgba(59, 130, 246, ${alpha * 1.4})`
            : `rgba(37, 99, 235, ${alpha * 1.05})`;
          ctx.beginPath();
          ctx.arc(p.px, p.py, Math.max(0.8, 1.8 * p.scale), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Draw floating 3D particles
      for (const pt of particles) {
        pt.y -= pt.speed;
        if (pt.y < -520) pt.y = 520;
        const proj = project(pt.x, pt.y, pt.z - 600);
        if (!proj) continue;
        const pAlpha = Math.max(0.06, Math.min(0.45, 1 - proj.depth / 2000));
        ctx.fillStyle = pt.accent
          ? isDark
            ? `rgba(234, 179, 147, ${pAlpha})`
            : `rgba(217, 119, 6, ${pAlpha * 0.65})`
          : isDark
            ? `rgba(59, 130, 246, ${pAlpha})`
            : `rgba(59, 130, 246, ${pAlpha * 0.65})`;
        ctx.beginPath();
        ctx.arc(proj.px, proj.py, Math.max(1, pt.r * proj.scale * 1.4), 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);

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
