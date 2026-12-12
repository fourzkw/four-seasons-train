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
    p=browser.new_page(offline=True,viewport=dict(width=1200,height=900))
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.route('https://theme.test/',lambda r:r.fulfill(content_type='text/html',
        body='<div id="root"><input id="message"></div><div class="we-layer"></div>'))
    p.goto('https://theme.test/')
    p.set_default_timeout(5000)
    p.evaluate("""() => {
      localStorage.setItem('four-seasons-train:v1',JSON.stringify({
        speed:115,strength:40,season:'summer',zoom:999,detail:6.3,manual:'invalid',ambience:true
      }));
      window.saved=()=>JSON.parse(localStorage.getItem('four-seasons-train:v1'));
      window.focused=true;
      document.hasFocus=()=>focused;
      // Inspect the master gain without routing any sound to the computer.
      const Audio=window.AudioContext;
      window.audios=[];
      window.AudioContext=class extends Audio {
        constructor(){
          super();
          audios.push(this);
          const master=super.createGain();
          this.master=master;
          const mute=super.createGain();
          mute.gain.value=0;
          mute.connect(this.destination);
          master.connect(mute);
          master.connect=()=>mute;
          this.createGain=()=>{delete this.createGain;return master};
        }
      };
      const slots=new Map(), effects=[];
      const react={
        createElement:(tag,props={})=>typeof tag==='function'?tag(props):{tag,props},
        useMemo:fn=>fn()
      };
      const ctx={
        effect(fn){effects.push(fn())},
        slots:{
          inject(name,fn){ctx.effect(fn)},
          register(meta,view){
            if(slots.has(meta.name)) throw Error('Duplicate slot '+meta.name);
            slots.set(meta.name,{meta,view});
            return ()=>slots.delete(meta.name);
          }
        },
        get(name){
          if(name!=='sidebarRightTabs') throw Error('Unexpected service '+name);
          return {register(tab){window.trainTab=tab;return ()=>{delete window.trainTab}}};
        },
        inject(names,fn){if(names.includes('sidebarRightTabs')) fn(ctx)}
      };
      window.__ModuleLoader__={load:entry=>entry.factory(name=>{
        if(name==='react') return react;
        throw Error('Unexpected module '+name)
      }).apply(ctx)};
      window.openTrain=(side=false)=>{
        const {meta,view}=slots.get(side?'sidebar.right.pane.tab':'settings.section');
        if(side){
          if(meta.key!==trainTab.id || !trainTab.guide.length) throw Error('Invalid tab');
        }else{
          const icon=slots.get('settings.section.icon');
          if(meta.id!==icon.meta.id || icon.view({size:16}).tag!=='svg') throw Error('Missing icon');
        }
        const {tag,props}=view({});
        const host=document.createElement(tag);
        host.className=props.className;
        host.style.cssText='display:inline-block;vertical-align:top;width:'+(side?320:560)+'px';
        document.body.append(host);
        props.ref(host);
        window[side?'closeSide':'closeSettings']=()=>{props.ref(null);host.remove()};
        return side?trainTab.title():meta.label();
      };
      window.disposeTrain=()=>{while(effects.length) effects.pop()?.()};
    }""")
    script=(ROOT/'out/dsh/client.js').read_text(encoding='utf-8')
    p.add_script_tag(content=script)
    sky=p.locator('#fst-sky')
    def scene():
        p.frame_locator('#fst-sky').locator('#scene').wait_for()
        return sky.element_handle().content_frame()
    frame=scene()
    assert not p.locator('#fst-toggle,#fst-dock,.fst-controls').count()
    assert p.evaluate('openTrain()')==p.evaluate('openTrain(true)')=='四季列车'
    main=p.locator('.fst-settings')
    side=p.locator('.fst-side')
    assert sky.count()==1 and p.locator('.fst-controls').count()==2
    assert p.evaluate("() => {const ids=[...document.querySelectorAll('[id]')].map(e=>e.id);return ids.length===new Set(ids).size}")
    assert main.locator('[name=speed]').input_value()=='115'
    assert side.locator('[name=manual][value=smooth]').is_checked()
    assert not p.evaluate('audios.length')
    frame.wait_for_function("express.params.zoom===1.45 && express.params.detail===6.3 && express.season==='summer'")
    main.locator('[name=loop][value=off]').check()
    assert side.locator('[name=stay]').is_disabled()
    side.locator('[name=loop][value=gate]').check()
    main.locator('[name=stay]').fill('90')
    main.locator('[name=speed]').fill('255')
    main.locator('[name=manual][value=instant]').check()
    side.locator('[data-season=winter]').click()
    frame.wait_for_function("express.season==='winter' && !express.transitioning")
    side.locator('[name=manual][value=gate]').check()
    main.locator('[name=loop][value=smooth]').check()
    frame.wait_for_function("express.journey.manual==='gate' && express.journey.loop==='smooth' && express.journey.stay===90")
    assert side.locator('[name=speed]').input_value()=='255'
    assert main.locator('[data-season=winter]').get_attribute('aria-pressed')=='true'

    side.locator('[data-group=scene]').click()
    assert main.locator('[data-page=ride]').is_visible()
    for key,value in [('zoom','90'),('height','-8'),('wind','120'),('clouds','125'),('detail','5.4')]:
        side.locator(f'[name={key}]').fill(value)
    frame.wait_for_function("""() => {
      const {speed,zoom,height,wind,clouds,detail}=express.params;
      return speed===2.55 && zoom===.9 && height===-.08 && wind===1.2 && clouds===1.25 && detail===5.4;
    }""")
    side.locator('[data-group=scene]').press('ArrowRight')
    side.locator('[name=strength]').fill('55')
    side.locator('[name=protect]').check()
    side.locator('[name=blur]').fill('4')
    assert sky.evaluate("e=>e.style.opacity==='0.55' && e.classList.contains('fst-protect') && e.style.filter.includes('blur(4px)')")
    main.locator('[data-group=play]').click()
    main.locator('[name=fps]').fill('45')
    main.locator('[name=eco]').check()
    p.evaluate("focused=false; window.dispatchEvent(new Event('blur'))")
    frame.wait_for_function('trainRenderBudget.fps===12')
    p.evaluate("focused=true; window.dispatchEvent(new Event('focus'))")
    frame.wait_for_function('trainRenderBudget.fps===45')
    main.locator('[name=volume]').fill('70')
    main.locator('[name=ambience]').check()
    p.wait_for_function('audios.length===1 && audios[0].master.gain.value>.4')
    main.locator('[name=volume]').fill('0')
    p.wait_for_function("audios[0].state==='suspended'")
    main.locator('[name=volume]').fill('35')
    p.wait_for_function("audios[0].state==='running'")
    assert p.evaluate("saved().volume===35 && saved().detail===5.4 && !saved().ambience")
    side.locator('.fst-pause').click()
    frame.wait_for_function('express.paused')
    assert main.locator('.fst-pause').inner_text()=='继续行驶'
    p.evaluate('closeSettings()')
    assert p.locator('.fst-controls').count()==1 and sky.count()==1
    p.evaluate('openTrain()')
    assert main.locator('[name=stay]').input_value()=='90'
    side.locator('.fst-reset').click()
    assert sky.evaluate("e=>e.style.opacity==='0.4' && !e.classList.contains('fst-protect')")
    assert main.locator('[name=speed]').input_value()=='255'
    main.locator('[name=enabled]').uncheck()
    assert not sky.count() and not side.locator('[name=enabled]').is_checked()
    assert p.locator('.we-layer').evaluate("e=>getComputedStyle(e).visibility==='visible'")
    p.wait_for_function("audios[0].state==='closed'")
    side.locator('[name=enabled]').check()
    scene().wait_for_function("express.paused && express.params.detail===5.4 && express.season==='winter'")
    assert sky.count()==1 and p.locator('.we-layer').evaluate("e=>getComputedStyle(e).visibility==='hidden'")
    p.evaluate('disposeTrain()')
    assert not p.locator('.fst-controls,#fst-sky,body.fst-active').count()
    assert p.evaluate("!window.trainTab")
    p.locator('#message').fill('ok')
    p.close()
    print('PASS DSH simultaneous settings and sidebar, shared scene, preferences, audio, focus and cleanup')

def sidebar(browser):
    p=open_local(browser, THEMES/'panel.html')
    assert p.locator('canvas,video,iframe').count()==0
    assert p.locator('#enabled').is_disabled()
    assert p.locator('#fps').input_value()=='60'
    assert p.locator('#fps option').evaluate_all('options=>options.map(o=>Number(o.value))')==[15,20,30,60]
    assert p.locator('#launch').get_attribute('href')=='codex://plugins/four-seasons-train@fourzkw/app/train_home'
    p.close()

    # Emulate only the MCP Apps bridge. No real background process or settings.
    p=browser.new_page(offline=True)
    p.set_default_timeout(5500)
    p.on('pageerror', lambda e: errors.append(str(e)))
    html="""<script>
        window.prefs={enabled:false,paused:false,protect:true,season:'autumn',
          loop:'smooth',manual:'smooth',stay:60,strength:26,fps:24,speed:1,clouds:1,
          zoom:.75,height:0,detail:7,wind:1};
        window.reads=0;
        window.writes=[];
        window.attached=true;
        window.background=false;
        addEventListener('message',({source,data})=>{
          if(source!==document.querySelector('iframe').contentWindow || data.jsonrpc!=='2.0') return;
          if(data.id==='close'){window.didClose=true;return;}
          const reply=result=>source.postMessage({jsonrpc:'2.0',id:data.id,result},'*');
          if(data.method==='ui/initialize') return reply({protocolVersion:'2026-01-26',
            hostCapabilities:{serverTools:{}},hostContext:{displayMode:'inline'}});
          if(data.method==='ui/notifications/initialized') window.didInit=true;
          if(data.method!=='tools/call') return;
          if(window.releaseRead) throw Error('overlapping background requests');
          const {name,arguments:patch}=data.params;
          if(name==='get_train_background') ++reads;
          else if(name==='set_train_background'){
            if(!Object.keys(patch).length || Object.keys(patch).some(k=>!(k in prefs))) throw Error('invalid patch');
            writes.push(patch);
            if(window.rejectNext){
              window.rejectNext=false;
              return reply({isError:true,content:[{type:'text',text:'测试写入失败'}]});
            }
            Object.assign(prefs,patch);
          }else throw Error('unexpected tool '+name);
          const cap=background?Math.min(30,prefs.fps):prefs.fps;
          const result={content:[],structuredContent:{available:true,enabled:prefs.enabled,
            drawFps:window.sampling?null:cap-.1,effectiveFps:cap,
            ready:prefs.enabled,attached:prefs.enabled && attached,settings:{...prefs},
            status:!prefs.enabled?'已关闭':attached?'已贴合聊天窗口':'等待窗口恢复'}};
          if(name==='get_train_background' && window.holdNext){
            window.holdNext=false;
            window.releaseRead=()=>{delete window.releaseRead;reply(result);};
          }else reply(result);
        });
      </script><iframe sandbox="allow-scripts" width="430" height="620" srcdoc="PANEL"></iframe>"""
    html=html.replace('PANEL',escape((THEMES/'panel.html').read_text(encoding='utf-8')))
    # Supply a parent origin for the sandbox without opening a network connection.
    origin='https://train-panel.test/'
    p.route(origin,lambda route: route.fulfill(body=html,content_type='text/html;charset=utf-8'))
    p.goto(origin)
    p.wait_for_function("window.didInit && reads>0")
    f=p.frame_locator('iframe')
    assert f.locator('canvas,video,iframe').count()==0
    assert not f.locator('#enabled').is_checked()
    assert f.locator('#rates').is_hidden()
    assert f.locator('#fps').input_value()=='24'  # Preserve a saved legacy cap.
    assert p.evaluate('writes.length===0')
    for w,h in [(320,500),(422,740),(1250,730)]:
        p.locator('iframe').evaluate('(el,[w,h])=>{el.width=w;el.height=h}',[w,h])
        assert f.locator('body').evaluate("()=>document.documentElement.scrollWidth<=innerWidth")
    f.locator('#enabled').click()
    p.wait_for_function("prefs.enabled && writes.length>0")
    f.locator('#status[data-state=on]').wait_for()
    assert f.locator('#rates').inner_text()=='绘制 23.9 FPS · 上限 24 FPS'
    # A season can change automatically or the overlay can detach without a user action.
    p.evaluate("()=>{prefs.season='summer';window.attached=false}")
    f.locator('#status[data-state=waiting]').filter(has_text='等待窗口恢复').wait_for()
    assert f.locator('#rates').is_hidden()
    f.locator('[data-season=summer][aria-pressed=true]').wait_for()
    assert p.evaluate('writes.length===1')

    # Stop polling an offscreen inline card, and refresh immediately on return.
    def show_card(visible):
        p.locator('iframe').evaluate("""(el,visible)=>new Promise(resolve=>{
          el.style.transform=visible?'':'translateY(2000px)';
          const observer=new IntersectionObserver(([entry])=>{
            if(entry.isIntersecting===visible){observer.disconnect();resolve();}
          });
          observer.observe(el);
        })""",visible)
    show_card(False)
    reads=p.evaluate('reads')
    # The sandboxed srcdoc runs on its own clock. Wait past one real poll.
    p.wait_for_timeout(3400)
    assert p.evaluate('reads')==reads
    p.evaluate("window.attached=true")
    show_card(True)
    f.locator('#status[data-state=on]').wait_for()

    # Delay one poll past an edit. The stale reply must not replace the new value.
    p.evaluate("window.holdNext=true")
    p.wait_for_function('!!window.releaseRead')
    f.locator('#strength').fill('32')
    p.wait_for_timeout(200)
    assert f.locator('#strength').input_value()=='32' and p.evaluate('writes.length===1')
    p.evaluate('releaseRead()')
    p.wait_for_function('prefs.strength===32')
    f.locator('#status[data-state=on]').wait_for()
    assert f.locator('#strength').input_value()=='32'
    f.locator('summary').click()
    p.evaluate('window.background=true')
    f.locator('#fps').select_option('60')
    f.locator('#rates').filter(has_text='绘制 29.9 FPS · 后台上限 30 FPS').wait_for()
    assert p.evaluate('prefs.fps===60') and f.locator('#fps').input_value()=='60'
    for w in [320,422,1250]:
        p.locator('iframe').evaluate('(el,w)=>el.width=w',w)
        assert f.locator('body').evaluate("()=>document.documentElement.scrollWidth<=innerWidth")
    p.evaluate('()=>{window.sampling=true;window.background=false}')
    f.locator('#fps').select_option('20')
    f.locator('#rates').filter(has_text='上限 20 FPS').wait_for()
    assert f.locator('#rates').inner_text()=='上限 20 FPS'
    p.evaluate('window.sampling=false')
    f.locator('summary').click()
    f.locator('#loop [value=off]').click()
    p.wait_for_function("prefs.loop==='off'")
    assert f.locator('#stay').is_disabled()
    f.locator('#manual').select_option('gate')
    p.wait_for_function("prefs.manual==='gate'")
    f.locator('[data-season=winter]').click()
    p.wait_for_function("prefs.season==='winter'")
    assert f.locator('[data-season=winter]').get_attribute('aria-pressed')=='true'
    f.locator('#pause').click()
    p.wait_for_function('prefs.paused')
    f.locator('#rates').wait_for(state='hidden')
    f.locator('#strength').fill('30')
    f.locator('#clouds').fill('1.4')
    p.wait_for_function('prefs.strength===30 && prefs.clouds===1.4')
    assert p.evaluate('prefs.enabled && prefs.paused && prefs.season==="winter"')
    p.evaluate('window.rejectNext=true')
    f.locator('[data-season=spring]').click()
    f.locator('#status').filter(has_text='测试写入失败').wait_for()
    reads=p.evaluate('window.reads')
    f.locator('#retry').click()
    p.wait_for_function('n=>reads>n',arg=reads)
    f.locator('[data-season=winter][aria-pressed=true]').wait_for()
    assert p.evaluate('prefs.season==="winter"')
    if not f.locator('#reset').is_visible():
        f.locator('summary').click()
    f.locator('#reset').click()
    p.wait_for_function('prefs.enabled && !prefs.paused && prefs.season==="autumn" && prefs.clouds===1 && prefs.strength===26 && prefs.fps===60')
    f.locator('#rates').filter(has_text='绘制 59.9 FPS · 上限 60 FPS').wait_for()
    f.locator('#enabled').click()
    p.wait_for_function('!prefs.enabled')
    f.locator('#status').filter(has_text='已关闭').wait_for()
    reads=p.evaluate('reads')
    p.wait_for_timeout(3400)
    assert p.evaluate('reads')==reads
    f.locator('#enabled').click()
    f.locator('#status[data-state=on]').wait_for()
    p.evaluate("""document.querySelector('iframe').contentWindow.postMessage({
      jsonrpc:'2.0',id:'close',method:'ui/resource-teardown',params:{}},'*')""")
    p.wait_for_function('window.didClose')
    reads=p.evaluate('reads')
    p.wait_for_timeout(3400)
    assert p.evaluate('reads')==reads
    p.close()
    print('PASS Codex controls, live background status, queued edits, visibility, retry and teardown')

def windows_scene(browser):
    # Use the built WebView page, with no connection to a real desktop window.
    p=browser.new_page(offline=True,viewport=dict(width=900,height=530))
    p.set_default_timeout(7500)
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.add_init_script("""window.reports=[];
      window.chrome.webview={
        addEventListener(){},
        postMessage(m){if(m.type==='paint') reports.push(m)}
      };""")
    p.goto((ROOT/'out/manager-web/scene.html').as_uri())
    def send(kind,value,revision='r1'):
        p.evaluate("m=>trainManager.receive(m)",dict(type=kind,value=value,revision=revision))
    def sample(cap,revision='r1'):
        p.wait_for_function("""([fps,rev])=>{
            const r=reports.at(-1);
            return r && r.value===rev && r.effectiveFps===fps && r.drawFps>0;
        }""",arg=[cap,revision])
        return p.evaluate('reports.at(-1).drawFps')
    assert p.evaluate('trainRenderBudget.fps')==60
    send('settings',dict(fps=60,season='summer',loop='off',paused=False))
    foreground=sample(60)
    send('frameLimit',30)
    background=sample(30)
    assert p.evaluate("express.season==='summer' && express.journey.loop==='off'")
    send('settings',dict(fps=20,paused=False),revision='r2')
    send('frameLimit',60)
    assert p.evaluate('trainRenderBudget.fps')==20
    send('suspend',True)
    assert p.evaluate('express.paused')
    send('suspend',False)
    assert not p.evaluate('express.paused')
    p.wait_for_function("reports.at(-1).value==='r2'")
    assert p.evaluate("reports.at(-1).drawFps===null")
    send('settings',dict(fps=60,paused=False),revision='r3')
    resumed=sample(60,'r3')
    p.close()
    print('PASS Windows scene draw reports and focus changes',foreground,background,resumed)

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome')
    douyin(browser)
    wallpaper(browser)
    codex(browser)
    windows_scene(browser)
    sidebar(browser)
    dsh(browser)
    browser.close()
assert not errors,errors
