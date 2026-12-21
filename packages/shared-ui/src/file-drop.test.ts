import {describe, expect, it} from 'vitest';
import {formatSize} from './file-drop';

describe('rozmiar pliku', () => {
  it('jednostki i miejsca po przecinku', () => {
    expect(formatSize(512)).toBe('512 B');
    expect(formatSize(1536)).toBe('1,5 kB');
    expect(formatSize(2048)).toBe('2 kB');
    expect(formatSize(15 * 1024 * 1024)).toBe('15 MB');
    expect(formatSize(1.25 * 1024 ** 3, 'en')).toBe('1.3 GB');
  });
});
