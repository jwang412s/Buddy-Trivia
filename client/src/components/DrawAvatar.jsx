import { useRef, useState, useCallback, useEffect } from "react";

const CANVAS_SIZE = 200;
const EXPORT_SIZE = 96;
const COLORS = ["#ffffff", "#ec4899", "#8b5cf6", "#3b82f6", "#10b981", "#f59e0b", "#ef4444"];

export default function DrawAvatar({ onSave }) {
  const canvasRef = useRef(null);
  const [drawing, setDrawing] = useState(false);
  const [color, setColor] = useState(COLORS[0]);
  const lastPos = useRef(null);

  // Fill with dark background on mount
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#1a1a2e";
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
  }, []);

  const getPos = useCallback((e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const scale = CANVAS_SIZE / rect.width;
    const touch = e.touches?.[0] || e;
    return {
      x: (touch.clientX - rect.left) * scale,
      y: (touch.clientY - rect.top) * scale,
    };
  }, []);

  const startDraw = useCallback((e) => {
    e.preventDefault();
    setDrawing(true);
    lastPos.current = getPos(e);
  }, [getPos]);

  const draw = useCallback((e) => {
    e.preventDefault();
    if (!drawing) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const pos = getPos(e);
    const prev = lastPos.current;

    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();

    lastPos.current = pos;
  }, [drawing, color, getPos]);

  const stopDraw = useCallback(() => {
    setDrawing(false);
    lastPos.current = null;
  }, []);

  const clearCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#1a1a2e";
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
  }, []);

  const handleSave = useCallback(() => {
    const canvas = canvasRef.current;
    // Export at smaller size
    const exportCanvas = document.createElement("canvas");
    exportCanvas.width = EXPORT_SIZE;
    exportCanvas.height = EXPORT_SIZE;
    const ctx = exportCanvas.getContext("2d");
    ctx.drawImage(canvas, 0, 0, EXPORT_SIZE, EXPORT_SIZE);
    const dataUrl = exportCanvas.toDataURL("image/png", 0.8);
    onSave(dataUrl);
  }, [onSave]);

  return (
    <div className="flex flex-col items-center gap-4">
      <p className="text-lg font-semibold text-white">Draw Your Avatar</p>
      <p className="text-sm text-white/40">Use your finger to draw yourself!</p>

      {/* Canvas */}
      <div className="rounded-full overflow-hidden border-4 border-brand-500/50 shadow-lg shadow-brand-500/20 touch-none">
        <canvas
          ref={canvasRef}
          width={CANVAS_SIZE}
          height={CANVAS_SIZE}
          className="w-[200px] h-[200px] cursor-crosshair"
          onMouseDown={startDraw}
          onMouseMove={draw}
          onMouseUp={stopDraw}
          onMouseLeave={stopDraw}
          onTouchStart={startDraw}
          onTouchMove={draw}
          onTouchEnd={stopDraw}
        />
      </div>

      {/* Color Palette */}
      <div className="flex gap-2">
        {COLORS.map((c) => (
          <button
            key={c}
            onClick={() => setColor(c)}
            className={`w-8 h-8 rounded-full border-2 transition-transform ${
              color === c ? "border-white scale-110" : "border-white/20"
            }`}
            style={{ backgroundColor: c }}
          />
        ))}
      </div>

      {/* Actions */}
      <div className="flex gap-3 w-full max-w-xs">
        <button onClick={clearCanvas} className="btn-ghost flex-1">
          Clear
        </button>
        <button onClick={handleSave} className="btn-primary flex-1">
          Done
        </button>
      </div>
    </div>
  );
}
