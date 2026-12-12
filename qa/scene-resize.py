"""Check the composited Windows scene between a resize and its next draw."""
from io import BytesIO
from pathlib import Path

from PIL import Image, ImageStat
from playwright.sync_api import sync_playwright

SCENE = Path(__file__).resolve().parents[1] / 'out/manager-web/scene.html'


def check(browser):
    page = browser.new_page(offline=True, viewport=dict(width=800, height=450))
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    # Hold the scene's RAF callbacks without stopping native layout, observers or paints.
    page.add_init_script("""{
        const raf = window.requestAnimationFrame.bind(window);
        const queue = [];
        window.requestAnimationFrame = callback => queue.push(callback);
        window.present = draw => new Promise(done => raf(stamp => {
            if (draw) for (const callback of queue.splice(0)) callback(stamp);
            raf(() => done(true));
        }));
    }""")
    page.goto(SCENE.as_uri())
    page.evaluate("""() => {
        window.resets = 0;
        new MutationObserver(changes => resets += changes.length)
          .observe(document.querySelector('#scene'), {attributeFilter:['width','height']});
        trainManager.receive({type:'settings',value:{season:'summer',loop:'off',fps:60}});
    }""")

    def sample(label, width, height, draw):
        page.evaluate('draw => present(draw)', draw)
        # Read the browser's presented pixels, not a discarded WebGL drawing buffer.
        png = page.screenshot(clip=dict(x=0, y=0, width=width, height=height))
        pixels = ImageStat.Stat(Image.open(BytesIO(png)).convert('L'))
        if pixels.mean[0] < 60 or pixels.stddev[0] < 10:
            errors.append(f'{label}: blank scene (mean {pixels.mean[0]:.1f}, std {pixels.stddev[0]:.1f})')
        if draw:
            size = page.eval_on_selector('#scene', 'c => [c.width, c.height]')
            if size != [width, height]:
                errors.append(f'{label}: drawing buffer {size}, expected {[width, height]}')

    sample('initial', 800, 450, True)
    page.evaluate("() => {resets = 0; dispatchEvent(new Event('resize'));}")
    sample('redundant resize before draw', 800, 450, False)
    sample('redundant resize after draw', 800, 450, True)
    if page.evaluate('resets'):
        errors.append('redundant resize reset the canvas dimensions')

    page.set_viewport_size(dict(width=720, height=450))
    sample('viewport before draw', 720, 450, False)
    sample('viewport after draw', 720, 450, True)
    page.evaluate('express.pause(true)')
    sample('paused', 720, 450, True)
    # Only ResizeObserver fires when the stage changes independently of the window.
    for label, width, height in [('same aspect', 640, 400), ('new aspect', 512, 400)]:
        page.eval_on_selector('#landscape', '(el, size) => Object.assign(el.style, size)',
                              dict(width=f'{width}px', height=f'{height}px'))
        sample(label + ' before draw', width, height, False)
        sample(label + ' after draw', width, height, True)
    assert page.evaluate('express.paused')
    page.close()
    assert not errors, errors


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', headless=True)
        check(browser)
        browser.close()
    print('PASS scene pixels across redundant, viewport and paused stage resizes')
