"""Film the local Toy in native 4K landscape with its own synthesized sound.

Run py -B qa/showcase.py after node build.mjs. Requires Chrome, Playwright
and ffmpeg. Use --proof for a quick review.
"""
import argparse
from base64 import b64decode
from pathlib import Path
from shutil import which
from subprocess import PIPE, Popen, run
from tempfile import TemporaryDirectory
from time import perf_counter
import wave

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / '四季列车.html'
MUSIC = ROOT / 'src/music'
LAYOUTS = {'wide': (1280, 720, 3, '横屏'), 'tall': (540, 960, 4, '竖屏')}
SAMPLES = {0, 64, 134, 185, 240, 371, 480, 551, 612, 644, 658, 690,
           717, 742, 779, 794, 826, 854, 881, 903, 953, 1005, 1110,
           1297, 1453, 1600, 1890, 2037, 2100}
RATE = 48000
FFMPEG = ['ffmpeg', '-y', '-loglevel', 'error', '-hide_banner']


def render_audio(page, folder, duration):
    page.evaluate('film.renderSound()')
    stems = [folder/'ambience.wav', folder/'whistle.wav']
    for index, path in enumerate(stems):
        with wave.open(str(path), 'wb') as dest:
            dest.setnchannels(2)
            dest.setsampwidth(2)
            dest.setframerate(RATE)
            for offset in range(0, RATE*duration, RATE*2):
                data = page.evaluate('film.pcm', {'bus': index, 'offset': offset})
                dest.writeframesraw(b64decode(data, validate=True))
    # Match the music selection at 46.83 s. Leave the wind and wheels running
    # under the cut, and preserve the naturally decaying glass and valve tails.
    graph = (
        '[0:a]volume=1.50[atmos];[1:a]volume=0.75[horn];'
        '[2:a]aresample=48000,aformat=channel_layouts=stereo,volume=1.45,'
        'afade=out:st=46.68:d=0.49[music];'
        '[3:a]aresample=48000,volume=1.25,afade=in:d=0.36,adelay=46980:all=1[piano];'
        '[atmos][horn][music][piano]amix=inputs=4:duration=first:normalize=0,'
        'alimiter=limit=0.86:level=0:latency=1,afade=in:d=0.24,'
        f'afade=out:st={duration-1.65}:d=1.65[out]'
    )
    run(FFMPEG+['-i', str(stems[0]), '-i', str(stems[1]),
                '-i', str(MUSIC/'cloud-express.mp3'),'-i',str(MUSIC/'forget-me-not.mp3'),
                '-filter_complex', graph, '-map', '[out]', str(folder/'mix.wav')], check=True)


def render_frames(browser, layout, folder, proof=False, first=0, stop=None):
    """Replay from the start for continuity, optionally encoding only a single shot."""
    width, height, scale, _ = LAYOUTS[layout]
    page = browser.new_page(offline=True, viewport={'width': width, 'height': height},
                            device_scale_factor=1 if proof else scale,
                            reduced_motion='no-preference')
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('console', lambda msg: print(layout, msg.text, flush=True)
            if msg.text.startswith('WebGL recording') else None)
    page.add_init_script(path=str(ROOT/'qa/showcase.js'))
    page.goto(SOURCE.as_uri())
    page.evaluate('document.fonts.ready.then(()=>true)')
    fps, duration = page.evaluate('[film.fps,film.duration]')
    if stop is None:
        stop = duration*fps
    if not 0 <= first < stop <= duration*fps:
        raise ValueError('Invalid frame interval')
    raw = folder/(layout+'.mp4')
    command = FFMPEG + [
        '-f','image2pipe','-framerate',str(fps),'-c:v','mjpeg','-i','pipe:0',
        '-an','-vf','scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709',
        '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
        '-c:v','libx264','-threads','8','-preset','fast','-crf','16','-maxrate','60M','-bufsize','120M',
        '-pix_fmt','yuv420p',str(raw)
    ]
    encoder = None if proof else Popen(command, stdin=PIPE)
    start = perf_counter()
    try:
        for frame in range(stop):
            if not frame % (fps*4):
                print(f'{layout}   {frame/fps:4.0f}/{stop/fps:g}s   wall time {perf_counter()-start:.1f}s', flush=True)
            event = page.evaluate("""([frame,encode])=>{
                const event=film.prepare(frame);
                if(event) return event;
                const clean=film.paint(frame);
                if(encode && clean){
                    const surface=document.querySelector('#crossing:not([hidden])')||document.querySelector('#scene');
                    return surface.toDataURL('image/jpeg',.96).split(',')[1];
                }
            }""", [frame,not proof and frame>=first])
            if errors:
                raise RuntimeError(f'Frame {frame} failed. {errors}')
            if isinstance(event,str):
                encoder.stdin.write(b64decode(event,validate=True))
                continue
            if event:
                action, x, y, target = event
                if action!='drag':
                    print(f'  {frame/fps:.2f}s  {action} {target}', flush=True)
                if action == 'down':
                    page.mouse.move(x,y)
                    page.mouse.down()
                elif action == 'drag':
                    page.mouse.move(x,y)
                elif action == 'stay':
                    page.select_option(target, '15')
                elif action == 'up':
                    page.mouse.move(x,y)
                    page.mouse.up()
                else:
                    page.mouse.click(x,y)
                if action not in ('down','drag'):
                    page.mouse.move(0,0)
                page.evaluate('film.paint', frame)
            if errors:
                raise RuntimeError(f'Frame {frame} failed. {errors}')
            if frame < first:
                continue
            if proof:
                if frame in SAMPLES:
                    page.screenshot(path=str(folder/f'{layout}-proof-{frame:04}.jpg'),quality=93)
            else:
                data = page.screenshot(type='jpeg',quality=96)
                encoder.stdin.write(data)
                if frame==2100 and layout=='wide':
                    (folder/'cover.jpg').write_bytes(data)
    finally:
        if encoder:
            encoder.stdin.close()
            encoder.wait()
    if encoder and encoder.returncode:
        raise RuntimeError(f'Video encoding failed with code {encoder.returncode}')
    return page,raw,duration


def record(browser, layout, folder, proof):
    start=perf_counter()
    label=LAYOUTS[layout][3]
    page,raw,duration=render_frames(browser,layout,folder,proof)
    if not (folder/'mix.wav').exists() or proof:
        render_audio(page,folder,duration)
    page.close()
    if not proof:
        movie = folder/f'四季列车-{label}-4K.mp4'
        run(FFMPEG+['-i',str(raw),'-i',str(folder/'mix.wav'),'-c:v','copy','-c:a','aac',
                    '-b:a','224k','-movflags','+faststart','-metadata','title=四季列车 · Four Seasons Train',
                    '-shortest',str(movie)],check=True)
        movie.replace(ROOT/movie.name)
        if layout=='wide':
            (folder/'cover.jpg').replace(ROOT/'四季列车-封面-4K.jpg')
    print(f'{layout} ready in {perf_counter()-start:.1f}s',flush=True)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--proof',action='store_true')
    parser.add_argument('--format',choices=LAYOUTS,default='wide')
    args=parser.parse_args()
    if not which('ffmpeg') or not SOURCE.is_file():
        raise RuntimeError('Install ffmpeg and build the portable HTML with node build.mjs first')
    with TemporaryDirectory(dir=ROOT) as temp, sync_playwright() as pw:
        folder = ROOT/'qa/review' if args.proof else Path(temp)
        folder.mkdir(exist_ok=True)
        browser=pw.chromium.launch(channel='chrome')
        try:
            record(browser,args.format,folder,args.proof)
        finally:
            browser.close()


if __name__=='__main__':
    main()
