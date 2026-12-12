"""Record a silent tour from the standalone HTML. Run with py qa/preview.py."""
from base64 import b64decode
from pathlib import Path
from shutil import which
from subprocess import PIPE, Popen
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / '四季列车.html'
OUTPUT = ROOT / '四季穿行.mp4'
WIDTH, HEIGHT, FPS = 1280, 800, 30
HOLD = round(1.8 * FPS)
CROSSING = round(2.65 * FPS)
ROUTE = ['winter', 'spring', 'summer', 'autumn']

# Keep the simulated frame interval below the 36 ms adaptive-quality threshold.
# A nonzero initial timestamp lets the scene count the first interval correctly.
CLOCK = """
(() => {
  const pending = new Map();
  let serial = 0, now = 1000;
  performance.now = () => now;
  window.requestAnimationFrame = fn => {
    pending.set(++serial, fn);
    return serial;
  };
  window.cancelAnimationFrame = id => pending.delete(id);
  window.advanceScene = (stamp, target) => {
    if (target) window.express.select(target);
    now = stamp;
    for (const id of Array.from(pending.keys())) {
      const fn = pending.get(id);
      pending.delete(id);
      if (fn) fn(now);
    }
    const image = window.express.capture();
    if (image.width !== innerWidth || image.height !== innerHeight)
      throw new Error('Scene resolution changed during capture');
    return image.toDataURL('image/jpeg', .96).split(',')[1];
  };
})();
"""


def record(page, pipe):
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.add_init_script(CLOCK)
    page.goto(SOURCE.as_uri())
    if not page.evaluate("window.express?.season === 'autumn' && !express.paused"):
        raise RuntimeError(f'Expected the updated autumn start scene. {errors}')

    frame = 0
    for target in [None, *ROUTE]:
        print(f'{frame / FPS:5.2f}s  {target or "autumn"}', flush=True)
        for i in range(HOLD + (CROSSING if target else 0)):
            data = page.evaluate('args => window.advanceScene(...args)',
                                 [1000 + frame * 1000 / FPS, target if i == 0 else None])
            if errors:
                raise RuntimeError(f'Frame {frame} failed. {errors}')
            pipe.write(b64decode(data, validate=True))
            frame += 1
        if target and not page.evaluate(
            's => express.season === s && !express.transitioning', target
        ):
            raise RuntimeError(f'Failed to reach {target} by frame {frame}')
    print(f'{frame} frames, {frame / FPS:.2f}s', flush=True)


def main():
    ffmpeg = which('ffmpeg')
    if not ffmpeg:
        raise RuntimeError('ffmpeg with libx264 is required on PATH')
    if not SOURCE.is_file():
        raise FileNotFoundError('Build the standalone HTML first with node build.mjs')
    with TemporaryDirectory(dir=ROOT) as tmp, sync_playwright() as pw:
        movie = Path(tmp) / OUTPUT.name
        command = [
            ffmpeg, '-hide_banner', '-loglevel', 'error',
            '-f', 'image2pipe', '-framerate', str(FPS), '-c:v', 'mjpeg', '-i', 'pipe:0',
            '-an', '-vf', 'scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709',
            '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
            '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p',
            '-movflags', '+faststart', str(movie)
        ]
        browser = pw.chromium.launch(channel='chrome')
        try:
            page = browser.new_page(viewport={'width': WIDTH, 'height': HEIGHT},
                                    device_scale_factor=1, reduced_motion='no-preference',
                                    offline=True)
            with Popen(command, stdin=PIPE) as encoder:
                record(page, encoder.stdin)
            if encoder.returncode:
                raise RuntimeError(f'ffmpeg exited with code {encoder.returncode}')
        finally:
            browser.close()
        # Publish only a complete file, leaving a previous render intact on error.
        movie.replace(OUTPUT)
    print(OUTPUT)


if __name__ == '__main__':
    main()
