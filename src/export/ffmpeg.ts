import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ExportError, type Frames } from './frames.ts';

export type VideoFormat = 'gif' | 'mp4';

const OUTPUT: Record<VideoFormat, string[]> = {
  gif: ['-vf', 'split[a][b];[a]palettegen[p];[b][p]paletteuse'],
  mp4: ['-c:v', 'libx264', '-pix_fmt', 'yuv420p'],
};

/** The same video through the ffmpeg the user has installed. */
export function encodeFfmpeg({ pngs }: Frames, fps: number, format: VideoFormat): Buffer {
  const dir = mkdtempSync(join(tmpdir(), 'figure-frames-'));
  try {
    pngs.forEach((png, i) => writeFileSync(join(dir, `${String(i).padStart(5, '0')}.png`), png));
    const file = join(dir, `out.${format}`);
    // no shell: paths are passed as they are
    const done = spawnSync('ffmpeg', ['-loglevel', 'error', '-framerate', String(fps), '-i', join(dir, '%05d.png'),
      ...OUTPUT[format], '-fflags', '+bitexact', '-flags:v', '+bitexact', file], { encoding: 'utf8' });
    if (done.error) throw new ExportError('ffmpeg is not on PATH; install it or use --encoder builtin');
    if (done.status !== 0) throw new ExportError(`ffmpeg failed: ${done.stderr.trim()}`);
    return readFileSync(file);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
