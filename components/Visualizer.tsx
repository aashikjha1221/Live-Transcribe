import React, { useEffect, useRef } from 'react';

interface VisualizerProps {
  volume: number;
  isActive: boolean;
}

export const Visualizer: React.FC<VisualizerProps> = ({ volume, isActive }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Animation frame logic
    let animationId: number;

    const draw = () => {
      const width = canvas.width;
      const height = canvas.height;
      ctx.clearRect(0, 0, width, height);

      if (!isActive) return;

      const centerX = width / 2;
      const centerY = height / 2;
      
      // Dynamic radius based on volume (0-255)
      // Normalize volume mostly sits around 0-50 for silence/noise, peaks at 150+
      const normalizedVolume = Math.min(volume, 150) / 150; 
      const maxRadius = Math.min(width, height) / 2 - 10;
      const radius = 20 + (normalizedVolume * (maxRadius - 20));

      // Draw glow
      const gradient = ctx.createRadialGradient(centerX, centerY, radius * 0.5, centerX, centerY, radius);
      gradient.addColorStop(0, 'rgba(99, 102, 241, 0.8)'); // Indigo-500
      gradient.addColorStop(1, 'rgba(99, 102, 241, 0)');

      ctx.beginPath();
      ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
      ctx.fillStyle = gradient;
      ctx.fill();

      // Draw core
      ctx.beginPath();
      ctx.arc(centerX, centerY, 15 + (normalizedVolume * 10), 0, 2 * Math.PI);
      ctx.fillStyle = '#818cf8'; // Indigo-400
      ctx.fill();

      animationId = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      cancelAnimationFrame(animationId);
    };
  }, [volume, isActive]);

  return (
    <canvas 
      ref={canvasRef} 
      width={200} 
      height={200} 
      className={`w-24 h-24 transition-opacity duration-300 ${isActive ? 'opacity-100' : 'opacity-20'}`}
    />
  );
};
