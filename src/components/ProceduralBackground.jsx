import { useEffect, useRef } from "react";

export default function ProceduralBackground({ children }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    let animId;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    const mouse = { x: canvas.width / 2, y: canvas.height / 2 };
    const handleMouse = (e) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    };
    window.addEventListener("mousemove", handleMouse);

    // Instanced procedural nodes (layered depth)
    const count = 65;
    const nodes = Array.from({ length: count }, (_, i) => {
      const depth = 0.4 + Math.random() * 0.9; // parallax layer
      return {
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 0.35 * depth,
        vy: (Math.random() - 0.5) * 0.35 * depth,
        size: (1.2 + Math.random() * 2.2) * depth,
        depth,
        // Warm amber vs cool teal split-tone
        tone: i % 3 === 0 ? "245, 158, 11" : i % 3 === 1 ? "45, 212, 191" : "228, 228, 231",
        isDiamond: i % 4 === 0,
      };
    });

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Subtle procedural horizon grid
      ctx.strokeStyle = "rgba(255, 255, 255, 0.025)";
      ctx.lineWidth = 1;
      const gridSize = 72;
      for (let x = 0; x < canvas.width; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
      }
      for (let y = 0; y < canvas.height; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
      }

      // Connect nearby nodes (procedural mesh)
      for (let i = 0; i < count; i++) {
        const a = nodes[i];
        a.x += a.vx;
        a.y += a.vy;

        if (a.x < 0 || a.x > canvas.width) a.vx *= -1;
        if (a.y < 0 || a.y > canvas.height) a.vy *= -1;

        const px = a.x + (mouse.x - canvas.width / 2) * 0.02 * a.depth;
        const py = a.y + (mouse.y - canvas.height / 2) * 0.02 * a.depth;

        for (let j = i + 1; j < count; j++) {
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);

          if (dist < 135) {
            const alpha = (1 - dist / 135) * 0.14;
            ctx.strokeStyle = `rgba(245, 158, 11, ${alpha})`;
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(
              b.x + (mouse.x - canvas.width / 2) * 0.02 * b.depth,
              b.y + (mouse.y - canvas.height / 2) * 0.02 * b.depth
            );
            ctx.stroke();
          }
        }

        // Draw instanced particle (circle or rotated diamond)
        ctx.save();
        ctx.translate(px, py);
        ctx.fillStyle = `rgba(${a.tone}, ${0.35 + a.depth * 0.35})`;
        if (a.isDiamond) {
          ctx.rotate(Math.PI / 4);
          ctx.fillRect(-a.size, -a.size, a.size * 2, a.size * 2);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, a.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      animId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", handleMouse);
    };
  }, []);

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#06070a]">
      <canvas
        ref={canvasRef}
        className="pointer-events-none fixed inset-0 z-0"
      />
      <div className="cinematic-vignette pointer-events-none fixed inset-0 z-0" />
      <div className="relative z-10">{children}</div>
    </div>
  );
}