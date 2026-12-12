"""Local-only functional checks for the portable HTML."""
from pathlib import Path
from base64 import b64decode
from playwright.sync_api import sync_playwright
from time import perf_counter
from io import BytesIO
from PIL import Image, ImageStat, ImageChops
import tempfile
import shutil

root = Path(__file__).resolve().parents[1]
entry = root / '四季列车.html'
issues = []
events = []

def verify_seasons(page, mobile, fallback):
    buttons=page.locator('#seasons button[data-season]')
    assert sorted(buttons.evaluate_all("els => els.map(el => el.dataset.season)")) == [
        'autumn', 'spring', 'summer', 'winter'
    ]
    desktop_gl=not mobile and not fallback
    route=['spring','summer','winter','autumn'] if desktop_gl else ['summer','winter' if mobile else 'spring']
    for season in route:
        if desktop_gl and season=='summer':
            # Interrupt an in-progress trip and make sure the last click wins.
            page.locator('#seasons button[data-season=winter]').click()
            page.wait_for_function('express.transitioning === true')
        page.locator(f'#seasons button[data-season={season}]').click()
        page.wait_for_function('express.transitioning === true')
        if desktop_gl and season=='spring':
            page.wait_for_timeout(1250)
            page.screenshot(path=str(root/'qa/transition.png'))
        page.wait_for_function(
            'season => express.transitioning === false && express.season === season',
            arg=season, timeout=15000
        )
        assert page.locator('#seasons button[aria-pressed=true]').get_attribute('data-season')==season
        if season=='summer':
            # Test the artwork without the colored controls or the transition overlay.
            data=page.evaluate("express.capture().toDataURL().split(',')[1]")
            image=Image.open(BytesIO(b64decode(data))).convert('RGB')
            r,g,b=ImageStat.Stat(image).mean
            assert g>r+20 and g>b+20, (r,g,b)
            assert ImageStat.Stat(image.convert('L')).stddev[0]>28
        if desktop_gl:
            page.screenshot(path=str(root/'qa'/f'{season}.png'))

def check_panel_closed(page):
    assert page.locator('#open').get_attribute('aria-expanded')=='false'
    page.locator('#open').wait_for(state='visible')
    page.locator('#settings').wait_for(state='hidden')

def verify_music(page,mobile,full):
    assert page.locator('#musicPanel').is_hidden()
    # The preceding user gesture should have released any autoplay restriction.
    page.wait_for_function("!bgm.paused && bgm.currentTime>0 && bgm.readyState>=2")
    if mobile:
        page.locator('#musicToggle').tap()
    else:
        page.locator('#musicToggle').click()
    page.locator('#musicPanel').wait_for(state='visible')
    assert page.locator('#musicPanel').evaluate('p=>p.scrollWidth===p.clientWidth')
    assert page.locator('#songs button').count()==6
    assert page.locator('#songs [aria-pressed=true] .trackName').inner_text()=='四季列车'
    assert page.evaluate('Math.round(bgm.duration)===48 && TrainAudio.enabled')
    page.wait_for_function('bgm.volume===.38')
    page.screenshot(path=str(root/('qa/player-phone.png' if mobile else 'qa/player.png')))
    page.locator('#musicPlay').click()
    assert page.evaluate('bgm.paused && !express.paused')
    page.locator('#volume').press('ArrowRight')
    assert page.evaluate('bgm.volume')==.39
    page.locator('#musicMute').click()
    assert page.evaluate('bgm.volume')==0
    page.locator('#musicMute').click()
    assert page.evaluate('bgm.volume===.39 && bgm.paused')
    page.locator('#musicPlay').click()
    page.wait_for_function('!bgm.paused && bgm.volume===.39')
    page.locator('#next').click()
    page.wait_for_function('Math.round(bgm.duration)===186 && bgm.currentTime>.05')
    if full:
        for index,duration in enumerate([186,132,160,330,235,48]):
            page.locator('#songs button').nth(index).click()
            page.wait_for_function("""length=>bgm.src.startsWith('data:audio/mpeg;base64,') &&
                Math.round(bgm.duration)===length && !bgm.paused && bgm.currentTime>.1 &&
                !bgm.error && bgm.readyState>=2""",arg=duration)
        page.locator('#repeatSong').click()
        assert page.evaluate('bgm.loop')
        page.locator('#seek').evaluate("""el=>{
            el.value=47.7;el.dispatchEvent(new Event('input'));
        }""")
        assert page.evaluate('bgm.currentTime>46')
        page.wait_for_function('bgm.currentTime<2 && !bgm.paused && Math.round(bgm.duration)===48')
        page.locator('#repeatSong').click()
        page.evaluate('bgm.currentTime=47.7')
        page.wait_for_function('Math.round(bgm.duration)===186 && !bgm.paused')
        page.locator('#previous').click()
        page.wait_for_function('Math.round(bgm.duration)===48 && !bgm.paused')
    page.keyboard.press('Escape')
    page.locator('#musicPanel').wait_for(state='hidden')
    print('PASS offline music, play / pause, volume, mute, track controls', 'and repeat modes' if full else '')

def verify_whistle(page, mobile):
    # The ambient output is already connected. Meter only the new whistle.
    page.evaluate("""() => {
        window.calls={whistle:0,gate:0,burst:0};
        for (const method in calls) {
            const fn=TrainAudio[method];
            TrainAudio[method]=(...args)=>{calls[method]++; return fn(...args)};
        }
        const connect=AudioNode.prototype.connect;
        AudioNode.prototype.connect=function(output,...args){
            if(output===this.context.destination && !window.meter){
                window.meter=this.context.createAnalyser();
                connect.call(this,meter);
            }
            return connect.call(this,output,...args);
        };
        window.level=()=>{
            if(!window.meter) return 0;
            const samples=new Float32Array(meter.fftSize);
            meter.getFloatTimeDomainData(samples);
            return Math.max(...samples.map(Math.abs));
        };
    }""")
    if mobile:
        page.locator('#cab').tap()
    else:
        page.locator('#cab').click()
    page.wait_for_function('level()>.025')
    check_panel_closed(page)
    assert page.locator('#sound').get_attribute('aria-pressed')=='true'
    page.wait_for_function('ambientLevel()>.003')
    assert page.evaluate('calls.whistle')==1
    page.locator('#whistle').hover()
    page.mouse.down()
    page.wait_for_timeout(650)
    assert page.locator('#whistle.blowing').count()==1
    assert page.evaluate('level()')>.035
    page.mouse.move(61,245)
    page.mouse.up()
    assert page.locator('#whistle.blowing').count()==0
    page.keyboard.down('w')
    assert page.locator('#whistle.blowing').count()==1
    page.keyboard.up('w')
    assert page.locator('#whistle.blowing').count()==0
    assert page.evaluate('calls')=={'whistle':3,'gate':0,'burst':0}
    assert page.evaluate("!express.transitioning && express.season==='autumn'")
    assert page.locator('#ui[inert]').count()==0
    page.wait_for_function('level()<.0001')
    print('PASS tap, hold, slide off, keyboard and independent whistle audio')

def verify_cycle(browser, url):
    # Advance the actual animation clock in 100 ms increments, keeping the
    # same pause, dwell and rendering paths as the installed HTML.
    page=browser.new_page(offline=True, viewport={'width':480,'height':300})
    page.on('pageerror',lambda e:issues.append(str(e)))
    page.add_init_script("""let stamp=1000, tick;
        const raf=window.requestAnimationFrame.bind(window);
        window.requestAnimationFrame=fn=>{
          if(fn.name!=='frame') return raf(fn);
          tick=fn;return -1;
        };
        window.runSeconds=s=>{for(let i=0;i<Math.round(s*10);++i) tick(stamp+=100)};
    """)
    page.goto(url)
    page.evaluate("""() => {
        window.click=id=>document.querySelector(id).click();
        window.sounds=[];
        for (const k of ['gate','burst','whistle']) TrainAudio[k]=()=>sounds.push(k);
        const draw=drawRailway;
        window.drawRailway=(g,s)=>{
          window.state={weights:s.weights, offset:s.weather, distance:s.distance, x:s.engineX, width:s.width};
          draw(g,s);
        };
        runSeconds(.1);
        click('#cycle');
    }""")
    assert page.evaluate('express.journey')=={'manual':'gate','loop':'smooth','stay':30}
    page.evaluate("""() => {
        click('#open');
        const stay=document.querySelector('#stay');
        stay.value='15';
        stay.dispatchEvent(new Event('change'));
        click('#close');
        click('#hide');
    }""")
    assert page.evaluate('express.journey.stay')==15
    for index,season in [(3,'winter'),(0,'spring'),(1,'summer'),(2,'autumn')]:
        page.evaluate('runSeconds(14)')
        assert not page.evaluate('express.transitioning')
        before=page.evaluate('state')
        page.evaluate('runSeconds(6)')
        assert page.evaluate('express.transitioning && document.querySelector("#crossing").hidden')
        mid=page.evaluate('state')
        assert .44<mid['weights'][index]<.56
        assert mid['x']==before['x'] and mid['offset']==before['offset']
        assert abs(mid['distance']-before['distance']-600)<.01
        if index==3:
            page.evaluate('express.pause(true); runSeconds(17); express.capture()')
            assert page.evaluate('state')==mid
            page.evaluate('express.pause(false)')
        page.evaluate('runSeconds(5.2)')
        assert page.evaluate('express.season')==season
        assert not page.evaluate('express.transitioning')
    assert page.evaluate('sounds')==[]
    page.evaluate("""() => {
      document.querySelector('#scene').click();
      click('#cycle');
      runSeconds(36);
      click('#open');
      click('#manual [data-mode=smooth]');
      click('#close');
      click('button[data-season=spring]');
      runSeconds(1.3);
    }""")
    assert page.evaluate('express.journey.loop')=='off'
    assert page.evaluate('express.season')=='autumn'
    page.evaluate("""click('button[data-season=summer]');runSeconds(3.8)""")
    assert page.evaluate('express.season')=='summer'
    assert page.evaluate('sounds')==[]
    page.evaluate("""click('#open');click('#loop [data-mode=gate]');runSeconds(18)""")
    assert page.evaluate('express.season')=='autumn'
    assert page.evaluate('sounds')==['gate','burst']
    page.evaluate("click('#reset')")
    assert page.evaluate('express.journey')=={'manual':'gate','loop':'off','stay':30}
    print('PASS four seasons, pause, loop stop, manual retarget, portal, reset')
    verify_framing(page)
    page.close()

def verify_framing(page):
    # Sample the locomotive's front at the renderer, not the middle of its hit target.
    def nose(seconds):
        return page.evaluate('s=>{runSeconds(s);return state.x/state.width}', seconds)

    assert abs(nose(.1)-.354)<1e-6
    page.set_viewport_size({'width':360,'height':640})
    # The browser delivers resize before its next animation frame. Advance the
    # manually driven scene clock there so draw() can apply the queued size.
    page.evaluate("""() => new Promise(resolve => requestAnimationFrame(() => {
        runSeconds(.1);
        resolve(true);
    }))""")
    assert page.evaluate('scene.width < scene.height')
    for zoom in [.5, .75, 1.45]:
        page.evaluate('zoom=>express.params.zoom=zoom', zoom)
        assert abs(nose(.1)-.48)<1e-6
    page.evaluate("express.select('winter')")
    assert nose(1.5)>.5
    assert abs(nose(1.3)-.48)<1e-6
    page.evaluate("express.configure({manual:'smooth'});express.select('spring')")
    assert abs(nose(1.8)-.48)<1e-6
    assert abs(nose(2)-.48)<1e-6
    print('PASS narrow desktop window, zoom limits, gate overshoot and return, smooth switch')

def verify_settings_scroll(page, turned):
    page.locator('#open').tap()
    page.wait_for_timeout(320)
    bar=page.locator('#rangeScroll')
    box=bar.bounding_box()
    cross,axis=('height','width') if turned else ('width','height')
    thumb=bar.locator('span').bounding_box()
    assert box[cross]>=40 and thumb[cross]>=10 and thumb[axis]>=44
    initial=page.evaluate('express.params')
    session=page.context.new_cdp_session(page)

    def drag(start,end):
        # Start in the touch padding, outside the visible thumb.
        for i in range(6):
            fraction=start+(end-start)*i/5
            x,y=(box['width']*(1-fraction),6) if turned else (6,box['height']*fraction)
            session.send('Input.dispatchTouchEvent',{
                'type':'touchMove' if i else 'touchStart',
                'touchPoints':[{'x':box['x']+x,'y':box['y']+y,'id':1}]
            })
        session.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})

    drag(.08,.98)
    page.wait_for_function("rangeScroll.getAttribute('aria-valuenow')==='100'")
    assert page.locator('#ranges').evaluate('l=>l.scrollTop===l.scrollHeight-l.clientHeight && l.scrollTop>0')
    drag(.94,.02)
    page.wait_for_function("rangeScroll.getAttribute('aria-valuenow')==='0'")
    assert page.locator('#ranges').evaluate('l=>l.scrollTop===0')
    assert page.evaluate('express.params')==initial
    session.detach()
    page.locator('#close').tap()
    page.wait_for_timeout(300)
    print('PASS phone settings scrollbar, rotated' if turned else 'PASS phone settings scrollbar, landscape')

def verify_phone_display(browser, url):
    # Model a host that resolves its request before it rotates the real viewport.
    page=browser.new_page(offline=True, viewport={'width':393,'height':852},
                          is_mobile=True,has_touch=True)
    page.set_default_timeout(6000)
    page.on('pageerror',lambda e:issues.append(str(e)))
    page.add_init_script("""window.modes=[];
        window.toy={
          isSupport:async key=>key==='setContainerMode',
          onContainerChange:fn=>{window.hostState=fn;fn({immersive:false});return ()=>{}},
          setContainerMode:async mode=>modes.push(mode)
        };""")
    page.goto(url)
    page.wait_for_function("modes.length===1 && scene.width>scene.height")
    assert page.evaluate('modes[0]')=={'orientation':'landscape','immersive':True}
    assert page.evaluate("document.documentElement.hasAttribute('data-turned') && !trainDisplay.immersed")
    verify_settings_scroll(page, turned=True)
    page.evaluate("hostState({orientation:'landscape',immersive:true})")
    page.set_viewport_size({'width':852,'height':393})
    page.wait_for_function("!document.documentElement.hasAttribute('data-turned') && scene.width>scene.height")
    assert page.locator('#full').get_attribute('aria-label')=='退出全屏'
    verify_settings_scroll(page, turned=False)
    page.locator('#full').tap()
    assert page.evaluate("modes[1]")=={'orientation':'auto','immersive':False}
    page.evaluate("hostState({orientation:'portrait',immersive:false})")
    page.set_viewport_size({'width':393,'height':852})
    page.wait_for_function("document.documentElement.hasAttribute('data-turned') && scene.width>scene.height")
    assert page.evaluate('modes.length')==2
    print('PASS simulated Toy landscape request, delayed rotation and immersive exit')
    page.close()

def verify(browser, url, mobile=False, fallback=False):
    ctx=browser.new_context(offline=True, accept_downloads=True, viewport={'width':393,'height':852} if mobile else {'width':1440,'height':900},is_mobile=mobile,has_touch=mobile)
    page=ctx.new_page()
    page.set_default_timeout(6000)
    page.on('pageerror',lambda e:issues.append(str(e)))
    page.on('request',lambda req:events.append(req.url) if req.url.startswith(('http:','https:')) else None)
    page.add_init_script("""window.ticks=0;
    const connect=AudioNode.prototype.connect;
    AudioNode.prototype.connect=function(output,...args){
        if(output===this.context.destination && !window.ambientMeter){
            window.ambientMeter=this.context.createAnalyser();
            connect.call(this,ambientMeter);
            AudioNode.prototype.connect=connect;
        }
        return connect.call(this,output,...args);
    };
    window.ambientLevel=()=>{
        if(!window.ambientMeter) return 0;
        const samples=new Float32Array(ambientMeter.fftSize);
        ambientMeter.getFloatTimeDomainData(samples);
        return Math.max(...samples.map(Math.abs));
    };
    const raf=window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame=cb=>raf(t=>{if(cb.name==='frame')window.ticks++;cb(t)});""")
    page.goto(url)
    page.wait_for_function("window.ticks>=10")
    assert page.title()=='四季列车 · Four Seasons Train'
    assert page.locator('#wordmark h1').inner_text()=='四季列车'
    assert page.locator('#wordmark .subtitle').inner_text()=='FOUR SEASONS TRAIN'
    if mobile:
        assert page.evaluate("scene.width>scene.height && document.documentElement.hasAttribute('data-turned')")
    assert page.evaluate('scene.width*scene.height <= 2353000')
    assert page.evaluate("express.season === 'autumn' && express.transitioning === false")
    assert page.evaluate('express.params.zoom')==.75
    assert page.locator('#zoomNum').text_content()=='0.75'
    assert page.locator('#settings input[type="range"]').evaluate_all(
        "inputs => inputs.map(input => input.id)"
    ) == ['speed', 'zoom', 'height', 'clouds', 'detail', 'wind']
    check_panel_closed(page)
    if not fallback and not mobile:
        t0=perf_counter()
        f0=page.evaluate("window.ticks")
        page.wait_for_timeout(1250)
        print('local fps',round((page.evaluate("window.ticks")-f0)/(perf_counter()-t0),1))
        page.screenshot(path=str(root/'qa/desktop.png'))
    verify_whistle(page, mobile)
    verify_music(page,mobile,not mobile and not fallback)
    if mobile:
        page.locator('#open').tap()
    else:
        page.locator('#open').click()
    page.wait_for_timeout(350)
    assert page.locator('#open').get_attribute('aria-expanded')=='true'
    assert page.locator('#settings').is_visible()
    assert page.evaluate("document.querySelector('#settings').offsetWidth>220")
    if mobile or fallback:
        page.screenshot(path=str(root/('qa/touch.png' if mobile else 'qa/backup.png')))
    page.locator('#play').click()
    page.wait_for_timeout(150)
    assert page.evaluate('express.paused && bgm.paused')
    pixels1=Image.open(BytesIO(page.screenshot())).convert("RGB")
    page.wait_for_timeout(180)
    pixels2=Image.open(BytesIO(page.screenshot())).convert("RGB")
    diff=ImageChops.difference(pixels1,pixels2)
    print("pause difference",diff.getbbox(),ImageStat.Stat(diff).mean)
    assert max(ImageStat.Stat(diff).mean)<.015
    page.locator('#lang').click()
    assert page.locator('#heading').inner_text()=='Scene'
    page.locator('#lang').click()
    page.locator('#speed').press("ArrowRight")
    assert page.evaluate("express.params.speed")==1.01
    page.locator('#zoom').press('Home')
    assert page.evaluate('express.params.zoom')==.5
    assert page.locator('#zoomNum').text_content()=='0.50'
    page.locator('#clouds').press("Home")
    page.locator('#detail').press("Home")
    assert page.evaluate("express.params.detail")==0
    page.locator('#wind').press("End")
    assert page.evaluate("express.params.wind")==2
    page.locator('#reset').click()
    assert page.evaluate('express.params.zoom')==.75
    assert page.evaluate("express.params.detail")==7 and page.evaluate("express.params.speed")==1
    assert page.evaluate("express.params.wind")==1
    page.locator('#play').click()
    page.wait_for_function('!bgm.paused')
    page.locator('#close').click()
    page.locator('#musicToggle').click()
    page.locator('#sound').click()
    assert page.locator('#sound').get_attribute('aria-pressed')=='false'
    page.wait_for_function("ambientMeter.context.state==='closed' && !bgm.paused")
    page.locator('#sound').click()
    page.wait_for_selector('#sound[aria-pressed=true]')
    page.locator('#closeMusic').click()
    page.locator('#musicPanel').wait_for(state='hidden')
    assert page.locator('#themes, .swatch').count()==0
    if mobile:
        page.locator('#settings').wait_for(state='hidden')
        page.screenshot(path=str(root/'qa/phone.png'))
        page.locator('#camera').tap()
        page.wait_for_function("document.querySelector('#photo img').naturalWidth>200")
        page.locator('#dismiss').tap()
    else:
        with page.expect_download() as d:
            page.locator('#camera').click()
        assert d.value.suggested_filename=='四季列车-秋.png'
        img=Image.open(d.value.path())
        print('PNG',img.size, ImageStat.Stat(img.convert('L')).stddev[0])
        assert img.width>600 and ImageStat.Stat(img.convert('L')).stddev[0]>22
    verify_seasons(page,mobile,fallback)
    assert page.evaluate('calls.whistle')==3
    page.locator('#open').click()
    page.locator('#settings').wait_for(state='visible')
    page.locator('#hide').click()
    assert page.locator('#ui').evaluate("el=>el.hasAttribute('inert')")
    page.locator('#ui').wait_for(state='hidden')
    assert page.locator('#toast.show').count()==0
    page.mouse.click(100,200)
    assert not page.locator('#ui').evaluate("el=>el.hasAttribute('inert')")
    check_panel_closed(page)
    if not mobile and not fallback:
        page.locator('#full').click()
        page.wait_for_function("!!document.fullscreenElement")
        page.locator('#full').click()
        page.wait_for_function("!document.fullscreenElement")
        page.evaluate("""() => {
            window.oldSky=document.querySelector('#scene');
            window.lose=oldSky.getContext('webgl').getExtension('WEBGL_lose_context');
            lose.loseContext();
        }""")
        page.wait_for_function("document.querySelector('#scene')!==oldSky")
        page.wait_for_timeout(180)
        assert page.evaluate('express.capture().toDataURL().length>100000')
        page.evaluate("lose.restoreContext()")
        page.wait_for_function("document.querySelector('#scene')===oldSky")
        page.wait_for_timeout(300)
        assert page.evaluate('express.capture().toDataURL().length>100000')
        print('WebGL lost and restored')
    print("PASS", "mobile" if mobile else "desktop","2D" if fallback else "WebGL")
    ctx.close()

with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    standalone = Path(tmp)/entry.name
    shutil.copyfile(entry,standalone)
    browser=pw.chromium.launch(channel='chrome')
    verify(browser,standalone.as_uri())
    verify(browser,standalone.as_uri(),mobile=True)
    verify_phone_display(browser,standalone.as_uri())
    verify_cycle(browser,standalone.as_uri())
    browser.close()
    browser=pw.chromium.launch(channel='chrome',args=['--disable-webgl'])
    verify(browser,standalone.as_uri(),fallback=True)
    verify_cycle(browser,standalone.as_uri())
    browser.close()
print('JS exceptions',issues,'HTTP',events)
assert not issues and not events
