import { isLanguage, type Language } from '../i18n/languages';
import { isStationId, type StationId } from './stationIds';

export const SAVE_KEY = 'hotfix-xmas/save';
export const BACKUP_KEY = 'hotfix-xmas/save-backup';
export const SAVE_VERSION = 1;

/** The persisted part of the game state. Player position is never saved (spec). */
export interface SaveData {
  progress: {
    solved: StationId[];
    fragments: string[];
    coldOpenDone: boolean;
    fixApproved: boolean;
    ended: boolean;
  };
  /** Per-station in-progress puzzle state; opaque JSON owned by each puzzle module. */
  puzzles: Partial<Record<StationId, unknown>>;
  settings: { language: Language | null; muted: boolean };
  chat: { delivered: string[] };
}

export interface SaveEnvelope {
  version: number;
  data: unknown;
}

/** Minimal Storage surface, so tests can pass a fake and the game can run without one. */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** `migrations[n]` upgrades data from version n to n + 1. */
export type Migrations = Readonly<Record<number, (data: unknown) => unknown>>;

/** v1 is the first schema; add `1: (d) => …` here when v2 lands. */
export const MIGRATIONS: Migrations = {};

export type LoadStatus = 'fresh' | 'loaded' | 'migrated' | 'corrupt' | 'future' | 'unavailable';

export interface LoadResult {
  data: SaveData;
  status: LoadStatus;
}

export function emptySave(): SaveData {
  return {
    progress: { solved: [], fragments: [], coldOpenDone: false, fixApproved: false, ended: false },
    puzzles: {},
    settings: { language: null, muted: false },
    chat: { delivered: [] },
  };
}

/** Returns localStorage if it works (reads and writes), else null: the game then runs in memory. */
export function getBrowserStorage(): KeyValueStorage | null {
  try {
    const storage = globalThis.localStorage;
    if (!storage) return null;
    const probe = `${SAVE_KEY}/probe`;
    storage.setItem(probe, '1');
    storage.removeItem(probe);
    return storage;
  } catch {
    return null;
  }
}

export function migrate(
  fromVersion: number,
  data: unknown,
  migrations: Migrations = MIGRATIONS,
  toVersion: number = SAVE_VERSION,
): unknown {
  let current = data;
  for (let v = fromVersion; v < toVersion; v++) {
    const step = migrations[v];
    if (!step) throw new Error(`No save migration from v${v}`);
    current = step(current);
  }
  return current;
}

function backup(storage: KeyValueStorage, raw: string): void {
  try {
    storage.setItem(BACKUP_KEY, raw);
  } catch {
    // Backup is best effort; a full quota must not stop the game.
  }
}

export function loadSave(
  storage: KeyValueStorage | null,
  options: { version?: number; migrations?: Migrations } = {},
): LoadResult {
  const version = options.version ?? SAVE_VERSION;
  const migrations = options.migrations ?? MIGRATIONS;
  if (!storage) return { data: emptySave(), status: 'unavailable' };

  let raw: string | null;
  try {
    raw = storage.getItem(SAVE_KEY);
  } catch {
    return { data: emptySave(), status: 'unavailable' };
  }
  if (raw === null) return { data: emptySave(), status: 'fresh' };

  let envelope: SaveEnvelope;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      !isRecord(parsed) ||
      typeof parsed.version !== 'number' ||
      !Number.isInteger(parsed.version)
    ) {
      throw new Error('bad envelope');
    }
    envelope = { version: parsed.version, data: parsed.data };
  } catch {
    backup(storage, raw);
    return { data: emptySave(), status: 'corrupt' };
  }

  if (envelope.version > version) {
    backup(storage, raw);
    return { data: emptySave(), status: 'future' };
  }
  if (envelope.version < 1) {
    backup(storage, raw);
    return { data: emptySave(), status: 'corrupt' };
  }

  try {
    const upgraded = migrate(envelope.version, envelope.data, migrations, version);
    return {
      data: normalize(upgraded),
      status: envelope.version === version ? 'loaded' : 'migrated',
    };
  } catch {
    backup(storage, raw);
    return { data: emptySave(), status: 'corrupt' };
  }
}

/** Writes the save; returns false if storage is missing or throws (quota, blocked). */
export function writeSave(storage: KeyValueStorage | null, data: SaveData): boolean {
  if (!storage) return false;
  try {
    const envelope: SaveEnvelope = { version: SAVE_VERSION, data };
    storage.setItem(SAVE_KEY, JSON.stringify(envelope));
    return true;
  } catch {
    return false;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
}

function unique<T>(values: T[]): T[] {
  return [...new Set(values)];
}

/** Coerces any parsed JSON into a valid SaveData, dropping unknown or malformed fields. */
export function normalize(raw: unknown): SaveData {
  const out = emptySave();
  if (!isRecord(raw)) return out;

  const progress = isRecord(raw.progress) ? raw.progress : {};
  out.progress.solved = unique(stringArray(progress.solved).filter(isStationId));
  out.progress.fragments = unique(stringArray(progress.fragments));
  out.progress.coldOpenDone = progress.coldOpenDone === true;
  out.progress.fixApproved = progress.fixApproved === true;
  out.progress.ended = progress.ended === true;

  if (isRecord(raw.puzzles)) {
    for (const [id, value] of Object.entries(raw.puzzles)) {
      if (isStationId(id) && value !== undefined) out.puzzles[id] = value;
    }
  }

  const settings = isRecord(raw.settings) ? raw.settings : {};
  out.settings.language = isLanguage(settings.language) ? settings.language : null;
  out.settings.muted = settings.muted === true;

  const chat = isRecord(raw.chat) ? raw.chat : {};
  out.chat.delivered = unique(stringArray(chat.delivered));
  return out;
}
