import { useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react';
import { cropSquare, getPeople, newPerson, PHOTO_SIZE, savePeople, type KnownPerson, type SaveResult } from '../lib/people';
import { useSettings } from '../lib/settings';

const PROBLEM: Record<Exclude<SaveResult, 'ok'>, string> = {
  full: 'There is no room for more photos on this device. Remove some photos first.',
  failed: 'This browser could not save the photo. It may be a private window, or its storage may be full.',
};

/** Add, rename and remove photos of people this patient knows. Used in settings and in Names and Faces. */
export function KnownPeopleEditor({ onChange }: { onChange?: (people: KnownPerson[]) => void }) {
  const { activeId } = useSettings();
  const [people, setPeople] = useState(() => getPeople(activeId));
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [name, setName] = useState('');
  const [who, setWho] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    setPeople(getPeople(activeId));
    setImage(null);
    setMessage(null);
  }, [activeId]);

  function save(next: KnownPerson[]): boolean {
    const result = savePeople(activeId, next);
    if (result !== 'ok') {
      setMessage(PROBLEM[result]);
      return false;
    }
    setMessage(null);
    setPeople(next);
    onChange?.(next);
    return true;
  }

  function open(file: File) {
    setMessage(null);
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      setImage(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setMessage('That file can’t be opened as a photo. Try a JPG or PNG.');
    };
    img.src = url;
  }

  function add() {
    if (!canvas.current || !name.trim()) return;
    if (save([...people, newPerson(name, who, canvas.current.toDataURL('image/jpeg', 0.75))])) {
      setImage(null);
      setName('');
      setWho('');
    }
  }

  const edit = (id: string, patch: Partial<KnownPerson>) => setPeople(people.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  // Saved when the box is left, so an empty name never sticks.
  const keepEdit = () => {
    const before = getPeople(activeId);
    const next = people.map((p) => (p.name.trim() ? { ...p, name: p.name.trim(), who: p.who.trim() } : (before.find((b) => b.id === p.id) ?? p)));
    if (JSON.stringify(next) === JSON.stringify(before)) setPeople(before);
    else save(next);
  };

  return (
    <div className="known-people">
      {people.map((p) => (
        <div key={p.id} className="known-row">
          <img src={p.photo} alt={p.name} />
          <input className="text-input" maxLength={30} value={p.name} onChange={(e) => edit(p.id, { name: e.target.value })} onBlur={keepEdit} aria-label="Name" />
          <input className="text-input" maxLength={40} value={p.who} placeholder="Who they are" onChange={(e) => edit(p.id, { who: e.target.value })} onBlur={keepEdit} aria-label="Who they are" />
          <button
            className="button"
            onClick={() => {
              if (window.confirm(`Remove the photo of ${p.name}?`)) save(people.filter((x) => x.id !== p.id));
            }}
          >
            Remove
          </button>
        </div>
      ))}

      {image ? (
        <div className="known-add">
          <Cropper image={image} canvas={canvas} />
          <div className="known-fields">
            <label>
              First name
              <input className="text-input" maxLength={30} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Linda" autoFocus />
            </label>
            <label>
              Who they are (used as the first hint)
              <input className="text-input" maxLength={40} value={who} onChange={(e) => setWho(e.target.value)} placeholder="e.g. daughter" />
            </label>
            <div className="button-row">
              <button className="primary" disabled={!name.trim()} onClick={add}>
                Save this person
              </button>
              <button className="button" onClick={() => setImage(null)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      ) : (
        <label className="button file-button">
          📷 Add a photo
          <input
            type="file"
            accept="image/*"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) open(file);
            }}
          />
        </label>
      )}
      {message && (
        <p className="feedback bad" role="alert">
          {message}
        </p>
      )}
      <p className="muted small">Photos stay in this browser on this device. They are never sent or put on the website. Use first names only, and get permission first.</p>
    </div>
  );
}

/** Drag the picture and zoom in until the face fills the square. */
function Cropper({ image, canvas }: { image: HTMLImageElement; canvas: RefObject<HTMLCanvasElement> }) {
  const [zoom, setZoom] = useState(1);
  // Faces are usually above the middle of a photo.
  const [at, setAt] = useState({ x: 0.5, y: 0.4 });
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null);
  const [w, h] = [image.naturalWidth, image.naturalHeight];
  const crop = cropSquare(w, h, zoom, at.x, at.y);

  useEffect(() => {
    setZoom(1);
    setAt({ x: 0.5, y: 0.4 });
  }, [image]);

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, PHOTO_SIZE, PHOTO_SIZE);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, crop.x, crop.y, crop.side, crop.side, 0, 0, PHOTO_SIZE, PHOTO_SIZE);
  }, [image, canvas, crop.x, crop.y, crop.side]);

  function down(e: PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    // Start from the square on screen, so a drag back from an edge responds at once.
    drag.current = { px: e.clientX, py: e.clientY, x: (crop.x + crop.side / 2) / w, y: (crop.y + crop.side / 2) / h };
  }
  function move(e: PointerEvent<HTMLCanvasElement>) {
    const d = drag.current;
    if (!d) return;
    const perPixel = crop.side / e.currentTarget.clientWidth;
    setAt({ x: d.x - ((e.clientX - d.px) * perPixel) / w, y: d.y - ((e.clientY - d.py) * perPixel) / h });
  }
  const up = () => (drag.current = null);

  return (
    <div className="cropper">
      <canvas ref={canvas} width={PHOTO_SIZE} height={PHOTO_SIZE} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-label="Photo preview. Drag to move it." />
      <label>
        Zoom
        <input type="range" min={1} max={6} step={0.1} value={zoom} onChange={(e) => {
          // Keep zooming around what is in the middle now.
          setAt({ x: (crop.x + crop.side / 2) / w, y: (crop.y + crop.side / 2) / h });
          setZoom(Number(e.target.value));
        }} />
      </label>
      <p className="muted small">Drag the photo and zoom in until the face fills the square.</p>
    </div>
  );
}
