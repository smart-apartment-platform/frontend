import { beforeEach, describe, expect, it, vi } from 'vitest';
import { luuFile } from './luuFile';

const { FakeFile, shareAsync, state } = vi.hoisted(() => {
  const files = new Map<string, { exists: boolean; size: number; uri: string }>();
  const state = { truncate: false, corrupt: false, files };

  class FakeFile {
    readonly uri: string;
    exists = false;
    size = 0;
    private encoded = '';

    constructor(_directory: string, name: string) {
      this.uri = `file://cache/${name}`;
      files.set(this.uri, this);
    }

    create() {
      this.exists = true;
    }

    delete() {
      this.exists = false;
      files.set(this.uri, this);
    }

    async write(base64: string) {
      await Promise.resolve();
      this.size = Math.max(0, atob(base64).length - (state.truncate ? 1 : 0));
      this.exists = true;
      this.encoded = state.corrupt ? btoa('xyz') : base64;
    }

    async base64() { return this.encoded; }
  }

  return { FakeFile, shareAsync: vi.fn(), state };
});

vi.mock('expo-file-system', () => ({ File: FakeFile, Paths: { cache: 'cache' } }));
vi.mock('expo-sharing', () => ({ shareAsync }));

class FakeReader {
  result: string | null = null;
  onload: (() => void) | null = null;
  onerror: ((error: unknown) => void) | null = null;

  readAsDataURL(blob: Blob) {
    void blob.arrayBuffer().then(buffer => {
      let binary = '';
      for (const byte of new Uint8Array(buffer)) binary += String.fromCharCode(byte);
      this.result = `data:${blob.type};base64,${btoa(binary)}`;
      this.onload?.();
    }).catch(error => this.onerror?.(error));
  }
}

describe('luuFile mobile file handoff', () => {
  beforeEach(() => {
    state.truncate = false;
    state.corrupt = false;
    state.files.clear();
    shareAsync.mockReset();
    vi.stubGlobal('FileReader', FakeReader);
  });

  it('awaits a complete cache write before opening native share', async () => {
    const blob = new Blob(['abc'], { type: 'text/csv' });

    await luuFile(blob, 'report.csv');

    const file = state.files.get('file://cache/report.csv');
    expect(file).toMatchObject({ exists: true, size: 3 });
    expect(shareAsync).toHaveBeenCalledWith('file://cache/report.csv', {
      mimeType: 'text/csv',
      dialogTitle: 'report.csv',
    });
  });

  it('refuses to share a truncated cache file', async () => {
    state.truncate = true;
    const blob = new Blob(['abc'], { type: 'application/pdf' });

    await expect(luuFile(blob, 'report.pdf')).rejects.toThrow('Không ghi đủ dữ liệu');

    expect(shareAsync).not.toHaveBeenCalled();
    expect(state.files.get('file://cache/report.pdf')).toMatchObject({ exists: false });
  });

  it('detects native content corruption even when the file size is correct', async () => {
    state.corrupt = true;
    await expect(luuFile(new Blob(['abc'], { type: 'application/pdf' }), 'report.pdf'))
      .rejects.toThrow('không khớp');
    expect(shareAsync).not.toHaveBeenCalled();
    expect(state.files.get('file://cache/report.pdf')).toMatchObject({ exists: false, size: 3 });
  });
});
