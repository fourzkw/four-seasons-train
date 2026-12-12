"""Offline integration tests for the adapted editions. Build with --all first."""
from pathlib import Path
from html import escape
from playwright.sync_api import sync_playwright
import json
import plistlib

ROOT = Path(__file__).resolve().parents[1]
THEMES = ROOT / 'plugins/four-seasons-train/skills/train-themes/assets'
errors = []

def open_local(browser, file, mobile=False):
    p = browser.new_page(offline=True, is_mobile=mobile, has_touch=mobile,
                         viewport=dict(width=852,height=393) if mobile else dict(width=1280,height=800))
    p.set_default_timeout(7000)
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('request', lambda req: errors.append(req.url) if req.url.startswith(('http:', 'https:')) else None)
    p.goto((ROOT / file).as_uri())
    return p

def swipe(page, turned):
    session=page.context.new_cdp_session(page)
    for i in range(6):
        x,y=510-i*45,143
        if turned:
            x,y=393-y,x
        session.send('Input.dispatchTouchEvent',{'type':'touchMove' if i else 'touchStart',
            'touchPoints':[{'x':x,'y':y,'id':1}]})
    session.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    session.detach()

def douyin(browser):
    p=open_local(browser,'out/douyin/index.html',True)
    assert p.locator('#songs button').count()==1
    p.locator('#whistle').tap()
    p.wait_for_function("!bgm.paused && TrainAudio.enabled")
    p.locator('#open').tap()
    p.locator('#rangeScroll').wait_for()
    p.locator('#close').tap()
    p.wait_for_timeout(340)
    for turned,destination in [(False,'winter'),(True,'spring')]:
        if turned:
            p.set_viewport_size({'width':393,'height':852})
            p.wait_for_function("document.documentElement.hasAttribute('data-turned')")
        swipe(p,turned)
        p.wait_for_function("season=>express.season===season",arg=destination)
        assert not p.locator('#ui').evaluate("el=>el.inert")
    p.close()
    print('PASS Douyin audio, settings, landscape and rotated swipes')

def wallpaper(browser):
    p=open_local(browser,'out/wallpaper/index.html')
    props=json.loads((ROOT/'out/wallpaper/project.json').read_text(encoding='utf-8'))['general']['properties']
    p.evaluate('props=>wallpaperPropertyListener.applyUserProperties(props)',props)
    assert p.evaluate("!TrainAudio.enabled && express.journey.loop==='smooth'")
    p.evaluate("""() => {
      wallpaperPropertyListener.applyGeneralProperties({fps:20});
      wallpaperPropertyListener.setPaused(true);
      wallpaperPropertyListener.applyUserProperties({season:{value:'summer'},loop:{value:'off'},
        clouds:{value:145},zoom:{value:60},fps:{value:45}});
    }""")
    assert p.evaluate("trainRenderBudget.fps===20 && express.params.zoom===.6 && express.params.clouds===1.45")
    assert p.evaluate("express.paused && express.season==='summer' && express.journey.loop==='off'")
    p.evaluate("wallpaperPropertyListener.setPaused(false)")
    p.evaluate("wallpaperPropertyListener.applyUserProperties({wind:{value:40}})")
    assert p.evaluate("!express.paused && express.season==='summer' && express.params.wind===.4")
    p.evaluate("wallpaperPropertyListener.applyUserProperties({season:{value:'winter'}})")
    p.wait_for_function("express.season==='winter'")
    assert p.evaluate("express.capture().toDataURL().length>50000")
    p.close()
    print('PASS wallpaper defaults, sparse properties, FPS, pause, resume, season')

def codex(browser):
    p=open_local(browser,THEMES/'index.html')
    view=p.frame_locator('#view').locator('#scene')
    view.wait_for()
    p.locator('#pause').click()
    for key in ('spring','summer','winter','autumn'):
        p.locator('[data-season="'+key+'"]').click()
        p.wait_for_timeout(160)
        assert view.evaluate("()=>express.season") == key
        assert p.locator('textarea').input_value()==(THEMES/'desktop'/f'{key}.txt').read_text().strip()
        palette=plistlib.loads((THEMES/'cli'/f'train-{key}.tmTheme').read_bytes())
        assert palette['name'].lower().endswith(key) and len(palette['settings'])>4
    p.set_viewport_size(dict(width=360,height=780))
    assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
    p.close()
    print('PASS theme picker, desktop codes and CLI plists')

def dsh(browser):
    p=browser.new_page(offline=True)
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.route('https://theme.test/',lambda r:r.fulfill(content_type='text/html',
        body='<div id="root"><input id="message"></div>'))
    p.goto('https://theme.test/')
    p.evaluate("""window.__ModuleLoader__={load:entry=>entry.factory().apply({
        effect:fn=>{window.disposeTrain=fn()}
    })}""")
    p.add_script_tag(content=(ROOT/'out/dsh/client.js').read_text(encoding='utf-8'))
    p.locator('#fst-toggle').click()
    p.locator('#fst-pause').click()
    p.locator('#fst-controls [data-season=winter]').click()
    p.wait_for_timeout(280)
    assert p.frame_locator('#fst-sky').locator('#scene').evaluate("()=>express.paused && express.season==='winter'")
    p.locator('#fst-controls [name=enabled]').uncheck()
    assert p.locator('#fst-sky').count()==0
    p.locator('#fst-controls [name=enabled]').check()
    p.frame_locator('#fst-sky').locator('#scene').wait_for()
    p.evaluate("disposeTrain()")
    assert p.locator('#fst-dock,#fst-sky,body.fst-active').count()==0
    p.locator('#message').fill('ok')
    p.close()
    print('PASS DSH mount, settings, disable and dispose')

def sidebar(browser):
    p=open_local(browser, THEMES/'panel.html')
    p.wait_for_function("window.express && !express.paused")
    assert p.evaluate("express.season==='autumn' && express.journey.loop==='smooth'")
    p.locator('#loop [value=off]').click()
    assert p.locator('#stay').is_disabled()
    p.locator('#manual').select_option('gate')
    p.locator('[data-season=winter]').click()
    assert p.evaluate("express.transitioning && express.destination==='winter' && !crossing.hidden")
    p.wait_for_function("express.season==='winter'")
    p.locator('#pause').click()
    p.locator('[data-season=summer]').click()
    assert p.evaluate("express.paused && express.season==='summer'")
    p.locator('#pause').click()
    p.locator('#clouds').fill('1.4')
    assert p.evaluate("express.params.clouds===1.4")
    p.wait_for_timeout(270)
    p.reload()
    p.wait_for_function("window.express && express.params.clouds===1.4")
    for w,h in [(320,500),(422,740),(1260,768)]:
        p.set_viewport_size(dict(width=w,height=h))
        assert p.evaluate("settings.scrollWidth===settings.clientWidth && document.body.scrollWidth<=innerWidth")
        p.locator('#close').click()
        assert p.evaluate("landscape.clientWidth===innerWidth && landscape.clientHeight===innerHeight")
        p.locator('#open').click()
    p.keyboard.down('w')
    assert p.locator('#whistle').evaluate("b=>b.classList.contains('active')")
    p.keyboard.up('w')
    assert not p.locator('#whistle').evaluate("b=>b.classList.contains('active')")
    p.locator('summary').click()
    p.locator('#reset').click()
    assert p.evaluate("express.season==='autumn' && express.params.clouds===1 && express.params.zoom===.75")
    p.close()

    # MCP Apps may isolate the document in an origin-less sandbox.
    p=browser.new_page(offline=True)
    p.on('pageerror', lambda e: errors.append(str(e)))
    html="""<script>
        addEventListener('message',({source,data})=>{
          if(data.method==='ui/initialize') source.postMessage({
            jsonrpc:'2.0',id:data.id,result:{protocolVersion:'2026-01-26',hostContext:{displayMode:'inline'}}
          },'*');
          if(data.method==='ui/notifications/initialized') window.didInit=true;
          if(data.method==='ui/notifications/size-changed') window.receivedHeight=data.params.height;
        });
      </script><iframe sandbox="allow-scripts" width="430" height="620" srcdoc="PANEL"></iframe>"""
    html=html.replace('PANEL',escape((THEMES/'panel.html').read_text(encoding='utf-8')))
    # Supply a parent origin for the sandbox without opening a network connection.
    origin='https://train-panel.test/'
    p.route(origin,lambda route: route.fulfill(body=html,content_type='text/html;charset=utf-8'))
    p.goto(origin)
    p.wait_for_function("window.didInit && window.receivedHeight>300",timeout=5500)
    f=p.frame_locator('iframe')
    f.locator('#pause').click()
    f.locator('[data-season=spring]').click()
    assert f.locator('[data-season=spring]').get_attribute('aria-pressed')=='true'
    p.close()
    print('PASS Codex panel, resizing, whistle, settings and sandboxed MCP Apps handshake')

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome')
    douyin(browser)
    wallpaper(browser)
    codex(browser)
    sidebar(browser)
    dsh(browser)
    browser.close()
assert not errors,errors
