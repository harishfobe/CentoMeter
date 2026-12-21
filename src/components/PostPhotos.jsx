import React, { useEffect, useRef, useState } from "react";
import { backendEnabled } from "../lib/supabase";
import {
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ImageIcon,
  Info,
  Lightbulb,
  Plus,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { publicAsset } from "../lib/publicAsset";
import "../styles/post-photos.css";

export const MAX_POST_PHOTOS = 6;
const ACCEPT = "image/jpeg,image/png,image/webp";

/**
 * Photo step of Post property: cover + grid, one-tap delete with undo,
 * per-photo options (cover, reorder, replace, delete) and add from camera or gallery.
 */
export default function PostPhotos({
  photos,
  onChange,
  onFiles,
  uploading = false,
  disabled = false,
}) {
  const [sheet, setSheet] = useState(null); // { kind: "photo", index } | { kind: "add" }
  const [undo, setUndo] = useState(null); // { photo, index, cover }
  const [status, setStatus] = useState("");
  const gallery = useRef(null);
  const camera = useRef(null);
  const replaceAt = useRef(null);
  const count = photos.length;
  const free = MAX_POST_PHOTOS - count;

  useEffect(() => {
    if (!undo) return undefined;
    const timer = setTimeout(() => setUndo(null), 5000);
    return () => clearTimeout(timer);
  }, [undo]);
  useEffect(() => {
    if (!sheet) return undefined;
    const close = (e) => e.key === "Escape" && setSheet(null);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [sheet]);

  const remove = (index) => {
    const photo = photos[index];
    onChange(photos.filter((_, i) => i !== index));
    setSheet(null);
    setUndo({ photo, index, cover: index === 0 && count > 1 });
    setStatus(`Photo ${index + 1} deleted.`);
  };
  const restore = () => {
    if (!undo) return;
    const next = [...photos];
    next.splice(Math.min(undo.index, next.length), 0, undo.photo);
    onChange(next.slice(0, MAX_POST_PHOTOS));
    setUndo(null);
    setStatus("Photo restored.");
  };
  const move = (from, to) => {
    const next = [...photos];
    const [photo] = next.splice(from, 1);
    next.splice(to, 0, photo);
    onChange(next);
    setSheet(null);
    setStatus(
      to === 0 ? "Cover photo updated." : `Photo moved to position ${to + 1}.`,
    );
  };
  const pick = (input, replace = null) => {
    replaceAt.current = replace;
    setSheet(null);
    input.current?.click();
  };
  const filesChosen = async (e) => {
    const input = e.target;
    const files = [...(input.files || [])];
    const at = replaceAt.current;
    replaceAt.current = null;
    input.value = "";
    if (files.length) await onFiles(files, at);
  };

  return (
    <div className="post-photos">
      <p className="pp-sr" role="status" aria-live="polite">
        {uploading ? "Preparing photos…" : status}
      </p>
      {count === 0 ? (
        <div className="pp-empty">
          <span className="pp-empty-icon">
            <Camera size={30} aria-hidden="true" />
          </span>
          <b>{uploading ? "Preparing photos…" : "Add property photos"}</b>
          <p>1–6 photos · JPG, PNG or WebP · up to 10 MB each</p>
          <div className="pp-empty-actions">
            <button
              type="button"
              className="pp-primary"
              disabled={disabled}
              onClick={() => pick(camera)}
            >
              <Camera size={18} aria-hidden="true" />
              Take photo
            </button>
            <button
              type="button"
              className="pp-secondary"
              disabled={disabled}
              onClick={() => pick(gallery)}
            >
              <ImageIcon size={18} aria-hidden="true" />
              Gallery
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="pp-meta">
            <span>
              <b>
                {count} of {MAX_POST_PHOTOS} photos
              </b>
              <span className="pp-dots" aria-hidden="true">
                {Array.from({ length: MAX_POST_PHOTOS }, (_, i) => (
                  <i key={i} className={i < count ? "on" : ""} />
                ))}
              </span>
            </span>
            <small>Tap a photo for options</small>
          </div>
          <ul className="pp-list" aria-label="Property photos">
            {photos.map((photo, i) => (
              <li
                key={`${i}-${photo.slice(-24)}`}
                className={i === 0 ? "pp-cover" : "pp-tile"}
              >
                <img
                  src={publicAsset(photo)}
                  alt={`Property photo ${i + 1}${i === 0 ? ", cover" : ""}`}
                  width={i === 0 ? 400 : 200}
                  height={i === 0 ? 300 : 200}
                />
                <button
                  type="button"
                  className="pp-open"
                  aria-label={`Options for photo ${i + 1}`}
                  aria-haspopup="dialog"
                  disabled={disabled}
                  onClick={() => setSheet({ kind: "photo", index: i })}
                />
                {i === 0 ? (
                  <>
                    <span className="pp-badge">
                      <Star size={13} fill="currentColor" aria-hidden="true" />
                      Cover photo
                    </span>
                    <span className="pp-count" aria-hidden="true">
                      1/{count}
                    </span>
                  </>
                ) : (
                  <span className="pp-num" aria-hidden="true">
                    {i + 1}
                  </span>
                )}
                <button
                  type="button"
                  className="pp-delete"
                  aria-label={`Delete photo ${i + 1}`}
                  disabled={disabled}
                  onClick={() => remove(i)}
                >
                  <span>
                    {i === 0 ? (
                      <Trash2 size={16} aria-hidden="true" />
                    ) : (
                      <X size={14} strokeWidth={2.8} aria-hidden="true" />
                    )}
                  </span>
                </button>
              </li>
            ))}
            {free > 0 && (
              <li className="pp-tile">
                <button
                  type="button"
                  className="pp-add"
                  aria-label={`Add photos, ${free} more allowed`}
                  aria-haspopup="dialog"
                  disabled={disabled}
                  onClick={() => setSheet({ kind: "add" })}
                >
                  <i>
                    <Plus size={16} strokeWidth={2.6} aria-hidden="true" />
                  </i>
                  {uploading ? "Preparing…" : "Add photo"}
                  <small>{free} more</small>
                </button>
              </li>
            )}
          </ul>
          {free === 0 && (
            <p className="pp-full">
              All 6 photos added. Delete one to add another.
            </p>
          )}
        </>
      )}

      <details className="pp-tips">
        <summary>
          <i>
            <Lightbulb size={16} aria-hidden="true" />
          </i>
          Tips for great photos
          <ChevronDown className="pp-chev" size={18} aria-hidden="true" />
        </summary>
        <ul>
          <li>Shoot in daylight with lights on and curtains open.</li>
          <li>Hold the phone sideways for wider shots.</li>
          <li>
            Start with the front view, then living room, kitchen and bedrooms.
          </li>
          <li>
            For plots, show the road access, boundary and nearby landmarks.
          </li>
        </ul>
      </details>
      <p className="pp-note">
        <Info size={15} aria-hidden="true" />
        {backendEnabled
          ? "Photos are uploaded to your account when you post the listing."
          : "Photos are stored on this device. No upload or publication service is connected."}
      </p>

      <input
        ref={gallery}
        type="file"
        accept={ACCEPT}
        multiple
        hidden
        aria-label="Upload property photos"
        onChange={filesChosen}
      />
      <input
        ref={camera}
        type="file"
        accept={ACCEPT}
        capture="environment"
        hidden
        aria-label="Take a property photo"
        onChange={filesChosen}
      />

      {sheet && (
        <>
          <div className="pp-scrim" onClick={() => setSheet(null)} />
          <div
            className="pp-sheet"
            role="dialog"
            aria-modal="true"
            aria-label={sheet.kind === "add" ? "Add photos" : "Photo options"}
          >
            <div className="pp-grab" aria-hidden="true" />
            {sheet.kind === "add" ? (
              <>
                <div className="pp-shead">
                  <div>
                    <b>Add photos</b>
                    <small>
                      {free} more allowed · JPG, PNG or WebP · up to 10 MB each
                    </small>
                  </div>
                </div>
                <button
                  type="button"
                  className="pp-act"
                  autoFocus
                  onClick={() => pick(camera)}
                >
                  <i>
                    <Camera size={18} aria-hidden="true" />
                  </i>
                  Take photo
                </button>
                <button
                  type="button"
                  className="pp-act"
                  onClick={() => pick(gallery)}
                >
                  <i>
                    <ImageIcon size={18} aria-hidden="true" />
                  </i>
                  Choose from gallery
                </button>
              </>
            ) : (
              <>
                <div className="pp-shead">
                  <img src={publicAsset(photos[sheet.index])} alt="" />
                  <div>
                    <b>
                      Photo {sheet.index + 1} of {count}
                    </b>
                    <small>
                      {sheet.index === 0
                        ? "Cover photo"
                        : "Shown after the cover"}
                    </small>
                  </div>
                </div>
                <button
                  type="button"
                  className="pp-act"
                  autoFocus
                  disabled={sheet.index === 0}
                  onClick={() => move(sheet.index, 0)}
                >
                  <i>
                    <Star size={16} aria-hidden="true" />
                  </i>
                  {sheet.index === 0 ? "This is the cover" : "Make cover photo"}
                </button>
                <button
                  type="button"
                  className="pp-act"
                  disabled={sheet.index === 0}
                  onClick={() => move(sheet.index, sheet.index - 1)}
                >
                  <i>
                    <ChevronLeft size={16} aria-hidden="true" />
                  </i>
                  Move earlier
                </button>
                <button
                  type="button"
                  className="pp-act"
                  disabled={sheet.index === count - 1}
                  onClick={() => move(sheet.index, sheet.index + 1)}
                >
                  <i>
                    <ChevronRight size={16} aria-hidden="true" />
                  </i>
                  Move later
                </button>
                <button
                  type="button"
                  className="pp-act"
                  onClick={() => pick(gallery, sheet.index)}
                >
                  <i>
                    <ImageIcon size={16} aria-hidden="true" />
                  </i>
                  Replace photo
                </button>
                <button
                  type="button"
                  className="pp-act pp-danger"
                  onClick={() => remove(sheet.index)}
                >
                  <i>
                    <Trash2 size={16} aria-hidden="true" />
                  </i>
                  Delete photo
                </button>
              </>
            )}
          </div>
        </>
      )}

      {undo && (
        <div className="pp-snack">
          <span>
            {undo.cover
              ? "Cover photo deleted · next photo is now the cover"
              : "Photo deleted"}
          </span>
          <button type="button" onClick={restore}>
            Undo
          </button>
        </div>
      )}
    </div>
  );
}
