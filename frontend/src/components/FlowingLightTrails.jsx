import React, { useRef, useEffect } from 'react';

export default function FlowingLightTrails() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let animationFrameId;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    // Particle streams flowing along bottom undulating curve ribbons
    const particles = Array.from({ length: 85 }, () => ({
      x: Math.random() * window.innerWidth,
      y: window.innerHeight * 0.74 + (Math.random() - 0.5) * 110,
      radius: Math.random() * 2.2 + 0.6,
      vx: Math.random() * 0.9 + 0.35,
      baseAlpha: Math.random() * 0.6 + 0.25,
      isGold: Math.random() > 0.42,
      phase: Math.random() * Math.PI * 2,
    }));

    let t = 0;
    const render = () => {
      t += 0.018;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      particles.forEach((p) => {
        p.x += p.vx;
        // Undulating wave path across bottom
        const waveOffset = Math.sin(p.x * 0.0028 + t) * 16 + Math.cos(p.x * 0.0016) * 10;
        const currentY = p.y + waveOffset;

        if (p.x > canvas.width + 15) {
          p.x = -15;
          p.y = canvas.height * 0.74 + (Math.random() - 0.5) * 110;
        }

        const alpha = p.baseAlpha * (0.65 + 0.35 * Math.sin(t * 1.6 + p.phase));

        if (p.isGold) {
          ctx.fillStyle = `rgba(240, 205, 125, ${alpha})`;
          ctx.shadowColor = 'rgba(235, 195, 110, 0.7)';
        } else {
          ctx.fillStyle = `rgba(115, 217, 232, ${alpha})`;
          ctx.shadowColor = 'rgba(115, 217, 232, 0.8)';
        }
        ctx.shadowBlur = 6;

        ctx.beginPath();
        ctx.arc(p.x, currentY, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      });

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return (
    <div className="absolute inset-0 pointer-events-none select-none z-10 overflow-hidden">
      {/* 1. Underlying SVG Continuous Flowing Light Ribbons */}
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none"
        viewBox="0 0 1920 1080"
        preserveAspectRatio="none"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="ribbonGold" x1="0" y1="800" x2="1920" y2="820" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F0CD7D" stopOpacity="0.1" />
            <stop offset="25%" stopColor="#F0CD7D" stopOpacity="0.75" />
            <stop offset="50%" stopColor="#FFE082" stopOpacity="0.85" />
            <stop offset="75%" stopColor="#73D9E8" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#73D9E8" stopOpacity="0.1" />
          </linearGradient>

          <linearGradient id="ribbonCyan" x1="0" y1="820" x2="1920" y2="840" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#73D9E8" stopOpacity="0.1" />
            <stop offset="30%" stopColor="#73D9E8" stopOpacity="0.8" />
            <stop offset="65%" stopColor="#43BFC7" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#73D9E8" stopOpacity="0.1" />
          </linearGradient>

          <filter id="ribbonGlow" x="-10%" y="-30%" width="120%" height="160%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>

        {/* Primary Golden Ribbon Path */}
        <path
          d="M -50 820 C 350 780, 700 870, 1100 810 C 1450 760, 1750 840, 2000 810"
          stroke="url(#ribbonGold)"
          strokeWidth="2.2"
          strokeLinecap="round"
          filter="url(#ribbonGlow)"
        />
        {/* Animated Dashed Pulse along Golden Ribbon */}
        <path
          d="M -50 820 C 350 780, 700 870, 1100 810 C 1450 760, 1750 840, 2000 810"
          stroke="#FFFFFF"
          strokeWidth="1.2"
          strokeOpacity="0.85"
          className="animate-stream-flow"
        />

        {/* Secondary Cyan Ribbon Path */}
        <path
          d="M -50 845 C 380 810, 750 890, 1150 835 C 1500 785, 1780 860, 2000 830"
          stroke="url(#ribbonCyan)"
          strokeWidth="2"
          strokeLinecap="round"
          filter="url(#ribbonGlow)"
        />
        {/* Animated Dashed Pulse along Cyan Ribbon */}
        <path
          d="M -50 845 C 380 810, 750 890, 1150 835 C 1500 785, 1780 860, 2000 830"
          stroke="#73D9E8"
          strokeWidth="1"
          strokeOpacity="0.7"
          className="animate-stream-flow"
          style={{ animationDuration: '2.5s' }}
        />
      </svg>

      {/* 2. Interactive Gold & Cyan Canvas Particles */}
      <canvas ref={canvasRef} className="absolute inset-0 pointer-events-none" />
    </div>
  );
}
