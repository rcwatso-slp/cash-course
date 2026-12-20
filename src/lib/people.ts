// Photos the clinician adds of people a patient really knows. Kept only in this browser, per patient.
import { readJSON, removeKey } from './storage';

export interface KnownPerson {
  id: string;
  name: string;
  /** How the patient knows them: "daughter", "roommate". May be empty. */
  who: string;
  /** A small square JPEG as a data URL. */
  photo: string;
}

export type PeopleStore = Record<string, KnownPerson[]>;

export const PEOPLE_KEY = 'hub.people.v1';
/** Side of a saved photo, in pixels. */
export const PHOTO_SIZE = 320;
/**
 * Most characters all photos on the device may use together. The browser gives the whole app only a few
 * million, and session data must never fail to save because photos filled it up.
 */
export const PHOTO_ROOM = 1_200_000;

export type SaveResult = 'ok' | 'full' | 'failed';

export const allPeople = (): PeopleStore => readJSON<PeopleStore>(PEOPLE_KEY, {});
export const getPeople = (patientId: string): KnownPerson[] => allPeople()[patientId] ?? [];

export const photoChars = (store: PeopleStore): number =>
  Object.values(store).reduce((t, list) => t + list.reduce((n, p) => n + p.photo.length, 0), 0);

/** Unlike other saves, this reports failure, so the clinician knows when a photo was not kept. */
export function savePeopleStore(store: PeopleStore): SaveResult {
  // Making things smaller is always allowed, even when over the limit.
  if (photoChars(store) > PHOTO_ROOM && photoChars(store) > photoChars(allPeople())) return 'full';
  try {
    localStorage.setItem(PEOPLE_KEY, JSON.stringify(store));
    return 'ok';
  } catch {
    return 'failed';
  }
}

export const savePeople = (patientId: string, people: KnownPerson[]): SaveResult => {
  const store = { ...allPeople() };
  if (people.length) store[patientId] = people;
  else delete store[patientId];
  return savePeopleStore(store);
};

export const clearPeople = () => removeKey(PEOPLE_KEY);

export const newPerson = (name: string, who: string, photo: string): KnownPerson => ({
  id: `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
  name: name.trim(),
  who: who.trim(),
  photo,
});

const valid = (p: KnownPerson | null | undefined): p is KnownPerson =>
  !!p && typeof p.id === 'string' && typeof p.name === 'string' && !!p.name.trim() && typeof p.photo === 'string' && p.photo.startsWith('data:image/');

/** Adds people from a backup. Anyone already on this device stays as they are here. */
export function mergePeople(mine: PeopleStore, backup: PeopleStore): PeopleStore {
  const out: PeopleStore = { ...mine };
  for (const [patient, list] of Object.entries(backup)) {
    if (!Array.isArray(list)) continue;
    const here = out[patient] ?? [];
    const add = list.filter((p) => valid(p) && !here.some((h) => h.id === p.id)).map((p) => ({ ...p, who: typeof p.who === 'string' ? p.who : '' }));
    if (here.length + add.length) out[patient] = [...here, ...add];
  }
  return out;
}

export interface Crop {
  x: number;
  y: number;
  side: number;
}

/** The square of the picture to keep. zoom 1 = as much as fits; cx and cy (0–1) are its middle. */
export function cropSquare(width: number, height: number, zoom: number, cx: number, cy: number): Crop {
  const side = Math.min(width, height) / Math.max(1, zoom);
  const clamp = (v: number, max: number) => Math.max(0, Math.min(max, v));
  return { x: clamp(cx * width - side / 2, width - side), y: clamp(cy * height - side / 2, height - side), side };
}
