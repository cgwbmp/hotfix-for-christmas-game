import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('toolchain', () => {
  it('exports the root component', () => {
    expect(typeof App).toBe('function');
  });
});
