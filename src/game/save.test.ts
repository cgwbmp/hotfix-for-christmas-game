import { describe, expect, it } from 'vitest';
import {
  BACKUP_KEY,
  SAVE_KEY,
  SAVE_VERSION,
  emptySave,
  loadSave,
  migrate,
  normalize,
  writeSave,
  type KeyValueStorage,
} from './save';

class MemoryStorage implements KeyValueStorage {
  map = new Map<string, string>();
  getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.map.set(key, value);
  }
}

class ThrowingStorage implements KeyValueStorage {
  constructor(private readonly on: 'get' | 'set') {}
  getItem(): string | null {
    if (this.on === 'get') throw new Error('SecurityError');
    return null;
  }
  setItem(): void {
    throw new Error('QuotaExceededError');
  }
}

describe('save', () => {
  it('round-trips', () => {
    const storage = new MemoryStorage();
    const data = emptySave();
    data.progress.solved = ['engine', 'comms'];
    data.progress.fragments = ['fragment.engine'];
    data.progress.coldOpenDone = true;
    data.puzzles.engine = { rotations: [0, 1, 2, 3] };
    data.settings = { language: 'ru', muted: true };
    data.chat.delivered = ['coldOpen.added'];
    expect(writeSave(storage, data)).toBe(true);
    expect(loadSave(storage)).toEqual({ data, status: 'loaded' });
  });

  it('starts fresh with no save', () => {
    expect(loadSave(new MemoryStorage())).toEqual({ data: emptySave(), status: 'fresh' });
  });

  it('migrates v1 → v2 with a fixture migration', () => {
    const storage = new MemoryStorage();
    // A v1 save as it would look if v2 renamed `progress.solved` from a hypothetical `done` field.
    storage.setItem(
      SAVE_KEY,
      JSON.stringify({ version: 1, data: { progress: { done: ['route'] } } }),
    );
    const migrations = {
      1: (d: unknown) => {
        const old = d as { progress: { done: string[] } };
        return { progress: { solved: old.progress.done } };
      },
    };
    const result = loadSave(storage, { version: 2, migrations });
    expect(result.status).toBe('migrated');
    expect(result.data.progress.solved).toEqual(['route']);
  });

  it('throws on a missing migration step', () => {
    expect(() => migrate(1, {}, {}, 3)).toThrow(/v1/);
  });

  it('treats a missing migration as corrupt and backs up', () => {
    const storage = new MemoryStorage();
    const raw = JSON.stringify({ version: 1, data: {} });
    storage.setItem(SAVE_KEY, raw);
    const result = loadSave(storage, { version: 2, migrations: {} });
    expect(result.status).toBe('corrupt');
    expect(storage.getItem(BACKUP_KEY)).toBe(raw);
  });

  it('backs up corrupt JSON and starts fresh', () => {
    const storage = new MemoryStorage();
    storage.setItem(SAVE_KEY, '{not json');
    const result = loadSave(storage);
    expect(result).toEqual({ data: emptySave(), status: 'corrupt' });
    expect(storage.getItem(BACKUP_KEY)).toBe('{not json');
  });

  it('backs up a valid-JSON but wrong-shape envelope', () => {
    const storage = new MemoryStorage();
    storage.setItem(SAVE_KEY, '[1,2]');
    expect(loadSave(storage).status).toBe('corrupt');
    expect(storage.getItem(BACKUP_KEY)).toBe('[1,2]');
  });

  it('keeps a future version as backup and starts fresh', () => {
    const storage = new MemoryStorage();
    const raw = JSON.stringify({ version: SAVE_VERSION + 5, data: { anything: true } });
    storage.setItem(SAVE_KEY, raw);
    expect(loadSave(storage)).toEqual({ data: emptySave(), status: 'future' });
    expect(storage.getItem(BACKUP_KEY)).toBe(raw);
  });

  it('runs in memory when storage throws on get', () => {
    expect(loadSave(new ThrowingStorage('get')).status).toBe('unavailable');
  });

  it('reports a failed write when storage throws on set', () => {
    expect(writeSave(new ThrowingStorage('set'), emptySave())).toBe(false);
  });

  it('runs with no storage at all', () => {
    expect(loadSave(null).status).toBe('unavailable');
    expect(writeSave(null, emptySave())).toBe(false);
  });

  it('normalizes malformed fields', () => {
    const data = normalize({
      progress: { solved: ['engine', 'rudolph', 'engine', 3], ended: 'yes' },
      puzzles: { engine: { a: 1 }, nope: 1 },
      settings: { language: 'de', muted: true },
      chat: 'x',
    });
    expect(data.progress.solved).toEqual(['engine']);
    expect(data.progress.ended).toBe(false);
    expect(data.puzzles).toEqual({ engine: { a: 1 } });
    expect(data.settings).toEqual({ language: null, muted: true });
    expect(data.chat.delivered).toEqual([]);
  });
});
