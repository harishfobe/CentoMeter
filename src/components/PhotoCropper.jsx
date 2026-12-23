import useOverlayBack from "../OverlayHistory";
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Minus, Plus, X } from "lucide-react";
import "../styles/photo-cropper.css";

const OUT = 512;
const MAX_ZOOM = 4;

/**
 * Square crop with a circle guide. Drag to move, pinch or use the slider to
 * zoom. Returns a JPEG File of the area inside the square (shown as a circle).
 */
export default function PhotoCropper({ file, onCancel, onDone }) {
  const [url] = useState(() => URL.createObjectURL(file));
  const [natural, setNatural] = useState(null);
  const [stage, setStage] = useState(320);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [busy, setBusy] = useState(false);
  useOverlayBack(true, onCancel);
  const box = useRef(null);
  const img = useRef(null);
  const pointers = useRef(new Map());
  const pinch = useRef(null);

  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  useEffect(() => {
    const measure = () =>
      setStage(Math.min(window.innerWidth - 32, window.innerHeight - 260, 380));
    measure();
    window.addEventListener("resize", measure);
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const key = (e) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("keydown", key);
      document.body.style.overflow = before;
    };
  }, [onCancel]);

  // Base scale makes the photo just cover the square.
  const base = natural ? Math.max(stage / natural.w, stage / natural.h) : 1;
  const dw = natural ? natural.w * base * zoom : stage;
  const dh = natural ? natural.h * base * zoom : stage;
  // Keep the square fully covered by the photo.
  const clamp = (p, w = dw, h = dh) => ({
    x: Math.min((w - stage) / 2, Math.max(-(w - stage) / 2, p.x)),
    y: Math.min((h - stage) / 2, Math.max(-(h - stage) / 2, p.y)),
  });
  const setZoomTo = (z) => {
    const next = Math.min(MAX_ZOOM, Math.max(1, z));
    setZoom(next);
    if (natural)
      setPos((p) => clamp(p, natural.w * base * next, natural.h * base * next));
  };

  const down = (e) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), zoom };
    }
  };
  const move = (e) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const next = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, next);
    if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      setZoomTo(pinch.current.zoom * (d / pinch.current.d));
      return;
    }
    setPos((p) =>
      clamp({ x: p.x + next.x - prev.x, y: p.y + next.y - prev.y }),
    );
  };
  const up = (e) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
  };

  const save = () => {
    // If the photo could not be measured, keep it as it is (centre crop later).
    if (!natural) return onDone(file);
    setBusy(true);
    const scale = base * zoom;
    const left = stage / 2 + pos.x - dw / 2;
    const top = stage / 2 + pos.y - dh / 2;
    const sx = -left / scale;
    const sy = -top / scale;
    const size = stage / scale;
    try {
      const canvas = document.createElement("canvas");
      canvas.width = OUT;
      canvas.height = OUT;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img.current, sx, sy, size, size, 0, 0, OUT, OUT);
      canvas.toBlob(
        (blob) =>
          onDone(
            blob
              ? new File([blob], "profile.jpg", { type: "image/jpeg" })
              : file,
          ),
        "image/jpeg",
        0.9,
      );
    } catch {
      onDone(file);
    }
  };

  return createPortal(
    <div
      className="crop"
      role="dialog"
      aria-modal="true"
      aria-label="Crop photo"
    >
      <div className="crop-top">
        <button
          type="button"
          className="crop-icon"
          aria-label="Cancel"
          onClick={onCancel}
        >
          <X size={20} aria-hidden="true" />
        </button>
        <p>Move and zoom</p>
        <span />
      </div>
      <div
        className="crop-stage"
        ref={box}
        style={{ width: stage, height: stage }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onWheel={(e) => setZoomTo(zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08))}
      >
        <img
          ref={img}
          src={url}
          alt="Photo to crop"
          draggable={false}
          onLoad={(e) =>
            setNatural({
              w: e.currentTarget.naturalWidth,
              h: e.currentTarget.naturalHeight,
            })
          }
          style={{
            width: dw,
            height: dh,
            transform: `translate(${pos.x - dw / 2 + stage / 2}px, ${
              pos.y - dh / 2 + stage / 2
            }px)`,
          }}
        />
        <span className="crop-mask" aria-hidden="true" />
      </div>
      <div className="crop-zoom">
        <button
          type="button"
          className="crop-icon"
          aria-label="Zoom out"
          onClick={() => setZoomTo(zoom - 0.25)}
        >
          <Minus size={18} aria-hidden="true" />
        </button>
        <input
          type="range"
          aria-label="Zoom"
          min="1"
          max={MAX_ZOOM}
          step="0.01"
          value={zoom}
          style={{ "--fill": ((zoom - 1) / (MAX_ZOOM - 1)) * 100 + "%" }}
          onChange={(e) => setZoomTo(Number(e.target.value))}
        />
        <button
          type="button"
          className="crop-icon"
          aria-label="Zoom in"
          onClick={() => setZoomTo(zoom + 0.25)}
        >
          <Plus size={18} aria-hidden="true" />
        </button>
      </div>
      <div className="crop-actions">
        <button type="button" className="crop-cancel" onClick={onCancel}>
          Cancel
        </button>
        <button
          type="button"
          className="crop-save"
          disabled={busy}
          onClick={save}
        >
          {busy ? "Saving…" : "Use photo"}
        </button>
      </div>
    </div>,
    document.body,
  );
}
