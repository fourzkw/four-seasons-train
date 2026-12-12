using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Threading;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Interop;
using System.Windows.Threading;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.Wpf;
using Forms=System.Windows.Forms;

namespace FourSeasonsTrain
{
    internal sealed partial class Manager : IDisposable
    {
        readonly string file=Path.Combine(Program.Store,"settings.json");
        readonly Dictionary<string,EventWaitHandle> events=new Dictionary<string,EventWaitHandle>();
        readonly DispatcherTimer clock=new DispatcherTimer{Interval=TimeSpan.FromMilliseconds(80)};
        readonly DispatcherTimer save=new DispatcherTimer{Interval=TimeSpan.FromMilliseconds(320)};
        readonly Layer layer=new Layer();
        Native.OrderWatch orderWatch;
        bool orderPending;
        readonly Window panel=Program.Overlay ? null : new Window{
            Title="四季列车 · Codex", Width=416, Height=Math.Min(672,SystemParameters.WorkArea.Height-32),
            MinWidth=373, MinHeight=418, MaxWidth=540, MaxHeight=870,
            WindowStartupLocation=WindowStartupLocation.CenterScreen, Background=System.Windows.Media.Brushes.FloralWhite
        };
        readonly WebView2 controls=Program.Overlay ? null : new WebView2{AllowExternalDrop=false};
        readonly Forms.NotifyIcon tray=Program.Overlay ? null : new Forms.NotifyIcon();
        readonly Forms.ContextMenuStrip menu=Program.Overlay ? null : new Forms.ContextMenuStrip();
        readonly Forms.ToolStripMenuItem toggle=Program.Overlay ? null : new Forms.ToolStripMenuItem();
        readonly Forms.ToolStripMenuItem pause=Program.Overlay ? null : new Forms.ToolStripMenuItem();
        CoreWebView2Environment browser;
        SceneOptions prefs;
        bool alive=true,panelStarted,panelLoaded,layerLoaded,attached,dirty;
        string status="";
        IntPtr target,dialog,previousFocus;
        int targetPid;
        readonly Stopwatch lifetime=Stopwatch.StartNew();
        long nextProbe, lastSeen, lastDraw, nextStatus;
        bool sceneReady, reducedMotion;
        string drawnRevision;
        int frameLimit=60;
        double? drawFps;
        int EffectiveFps => Math.Min(prefs.fps,frameLimit);
        DateTime settingsTime;
        string revision;

        internal async Task Start(string action){
            prefs=Program.Testing ? new SceneOptions() : SceneOptions.Read(file);
            if(Program.Overlay){
                if(!ReadOverlaySettings()){Dispatch("quit");return;}
                events.Add("status",Program.Command("status"));
                events.Add("quit",Program.Command("quit"));
            }else if(!Program.Testing){
                foreach(var key in Program.Commands) events.Add(key,Program.Command(key));
                ConfigureTray();
            }
            if(!Program.Overlay) ConfigurePanel();
            if(Program.Overlay || Program.Testing) orderWatch=new Native.OrderWatch(QueueOrderCheck,Program.Testing);
            save.Tick+=(s,e)=>Flush();
            clock.Tick+=(s,e)=>Tick();
            clock.Start();
            if(!Program.Testing && !Program.Overlay) Dispatch(action);
            browser=await CoreWebView2Environment.CreateAsync(null,Path.Combine(Program.Store,"WebView2"));
            if(!alive) return;
            if(panel?.IsVisible==true) LoadPanel();
            // Initialize the scene hidden from view and keyboard focus.
            layer.Show();
            await layer.View.EnsureCoreWebView2Async(browser);
            if(!alive) return;
            Connect(layer.View.CoreWebView2,false);
            if(Program.Testing) await Test();
        }

        void ConfigurePanel(){
            panel.Content=controls;
            panel.Closing+=(s,e)=>{if(alive){e.Cancel=true;panel.Hide();}};
            panel.StateChanged+=(s,e)=>{if(panel.WindowState==WindowState.Minimized) panel.Hide();};
            panel.IsVisibleChanged+=(s,e)=>{
                if(!alive) return;
                if(panelLoaded) Send(controls.CoreWebView2,"suspend",!panel.IsVisible);
                if(panel.IsVisible && browser!=null) LoadPanel();
            };
        }

        void ConfigureTray(){
            tray.Icon=System.Drawing.Icon.ExtractAssociatedIcon(Assembly.GetExecutingAssembly().Location);
            tray.Text="四季列车 · Codex";
            tray.MouseClick+=(s,e)=>{if(e.Button==Forms.MouseButtons.Left) OpenPanel();};
            menu.Items.Add("打开场景参数",null,(s,e)=>OpenPanel());
            menu.Items.Add(new Forms.ToolStripSeparator());
            var labels=new[]{"春樱","夏林","秋日","冬夜"};
            for(int i=0;i<labels.Length;i++){
                string season=SceneOptions.Seasons[i];
                menu.Items.Add(labels[i],null,(s,e)=>Dispatch(season));
            }
            menu.Items.Add(new Forms.ToolStripSeparator());
            toggle.Click+=(s,e)=>Dispatch(prefs.enabled?"disable":"enable");
            pause.Click+=(s,e)=>Dispatch(prefs.paused?"resume":"pause");
            menu.Items.Add(pause);
            menu.Items.Add(toggle);
            menu.Items.Add("还原并退出",null,(s,e)=>Dispatch("quit"));
            tray.ContextMenuStrip=menu;
            tray.Visible=true;
            UpdateTray();
        }
        void UpdateTray(){
            toggle.Text=prefs.enabled?"关闭主题":"开启主题";
            pause.Text=prefs.paused?"继续行驶":"暂停行驶";
        }
        void OpenPanel(){
            if(!panel.IsVisible){
                panel.WindowState=WindowState.Normal;
                panel.Show();
                dialog=new WindowInteropHelper(panel).Handle;
            }
            panel.Activate();
        }
        async void LoadPanel(){
            if(panelStarted) return;
            panelStarted=true;
            try{
                await controls.EnsureCoreWebView2Async(browser);
                if(alive) Connect(controls.CoreWebView2,true);
            }catch(Exception e){if(alive) Program.Fail(e);}
        }
        static string Resource(string name){
            using(var stream=Assembly.GetExecutingAssembly().GetManifestResourceStream(name))
            using(var reader=new StreamReader(stream)) return reader.ReadToEnd();
        }
        void Connect(CoreWebView2 web,bool isPanel){
            string name=isPanel?"panel.html":"scene.html";
            string address="https://four-seasons.invalid/"+name;
            var options=web.Settings;
            options.AreDevToolsEnabled=false;
            options.AreHostObjectsAllowed=false;
            options.AreDefaultContextMenusEnabled=false;
            options.IsZoomControlEnabled=false;
            options.AreBrowserAcceleratorKeysEnabled=false;
            options.IsStatusBarEnabled=false;
            web.IsMuted=true;
            web.NavigationStarting+=(s,e)=>{if(e.Uri!=address) e.Cancel=true;};
            web.NavigationCompleted+=(s,e)=>{
                if(alive && !e.IsSuccess) Program.Fail(new InvalidOperationException("内置页面无法加载 · "+e.WebErrorStatus));
            };
            web.NewWindowRequested+=(s,e)=>e.Handled=true;
            web.PermissionRequested+=(s,e)=>e.State=CoreWebView2PermissionState.Deny;
            web.DownloadStarting+=(s,e)=>e.Cancel=true;
            web.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All);
            web.WebResourceRequested+=(s,e)=>{
                if(e.Request.Uri==address && e.ResourceContext==CoreWebView2WebResourceContext.Document){
                    var bytes=System.Text.Encoding.UTF8.GetBytes(Resource(name));
                    const string headers="Content-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\n"+
                        "Content-Security-Policy: default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:";
                    e.Response=browser.CreateWebResourceResponse(new MemoryStream(bytes),200,"OK",headers);
                }else e.Response=browser.CreateWebResourceResponse(null,403,"Offline","");
            };
            web.ProcessFailed+=(s,e)=>{
                if(alive && (e.ProcessFailedKind==CoreWebView2ProcessFailedKind.BrowserProcessExited ||
                    e.ProcessFailedKind==CoreWebView2ProcessFailedKind.RenderProcessExited))
                    Program.Fail(new InvalidOperationException("本地场景进程已退出。"));
            };
            web.WebMessageReceived+=(s,e)=>{
                if(!alive || e.Source!=address || e.WebMessageAsJson.Length>4096) return;
                var data=SceneOptions.Json.Deserialize<Dictionary<string,object>>(e.WebMessageAsJson);
                if(!data.TryGetValue("type",out var type) || !data.TryGetValue("value",out var value)) return;
                switch(type as string){
                    case "ready":
                        if(isPanel) panelLoaded=true;
                        else sceneReady=true;
                        Send(web,"settings",prefs,true,isPanel?null:revision);
                        if(isPanel){
                            Send(web,"status",status);
                            Send(web,"suspend",!panel.IsVisible);
                        }
                        break;
                    case "paint":
                        if(!isPanel && (value as string)==revision){
                            bool first=!layerLoaded,changed=drawnRevision!=revision;
                            bool hadSample=drawFps.HasValue;
                            if(data.TryGetValue("effectiveFps",out var cap) && cap is int rate && rate==EffectiveFps){
                                drawFps=null;
                                if(data.TryGetValue("drawFps",out var sample) &&
                                    (sample is decimal || sample is double || sample is int)){
                                    double fps=Convert.ToDouble(sample);
                                    if(fps>0 && fps<=120) drawFps=fps;
                                }
                            }
                            lastDraw=lifetime.ElapsedMilliseconds;
                            drawnRevision=revision;
                            layerLoaded=true;
                            if(first){
                                Tick();
                                if(!attached) Send(web,"suspend",true);
                            }else if(Program.Overlay && (changed || hadSample!=drawFps.HasValue)) WriteStatus();
                        }
                        break;
                    case "reducedMotion" when !isPanel:
                        reducedMotion=value is bool reduced && reduced;
                        drawFps=null;
                        break;
                    case "season" when !isPanel:
                        if(value is string name && Array.IndexOf(SceneOptions.Seasons,name)>=0){
                            prefs.season=name;
                            if(panelLoaded) Send(controls.CoreWebView2,"settings",prefs);
                            if(Program.Overlay) WriteStatus();
                        }
                        break;
                    case "change" when isPanel:
                        prefs=SceneOptions.Parse(SceneOptions.Json.Serialize(value));
                        Apply();
                        break;
                    case "reset" when isPanel:
                        prefs=new SceneOptions();
                        Apply(true);
                        break;
                    case "hide" when isPanel: panel.Hide(); break;
                    case "exit" when isPanel: Dispatch("quit"); break;
                }
            };
            web.Navigate(address);
        }

        static void Send(CoreWebView2 web,string type,object value,bool instant=false,string revision=null){
            web.PostWebMessageAsJson(SceneOptions.Json.Serialize(new {type,value,instant,revision}));
        }
        void Dispatch(string action){
            switch(action){
                case "quit": Dispose(); Application.Current.Shutdown(); return;
                case "status": WriteStatus();return;
                case "show": OpenPanel(); return;
                case "enable": prefs.enabled=true;break;
                case "disable":prefs.enabled=false;break;
                case "pause":prefs.paused=true;break;
                case "resume":prefs.paused=false;break;
                default:
                    if(Array.IndexOf(SceneOptions.Seasons,action)<0) return;
                    prefs.season=action;
                    prefs.enabled=true;
                    break;
            }
            Apply();
        }
        void Apply(bool instant=false){
            UpdateTray();
            if(layerLoaded) Send(layer.View.CoreWebView2,"settings",prefs,instant);
            if(panelLoaded) Send(controls.CoreWebView2,"settings",prefs,instant);
            dirty=true;save.Stop();save.Start();
            Follow();
        }
        void Flush(){
            save.Stop();
            if(!dirty || Program.Testing) return;
            prefs.Write(file);
            dirty=false;
            WriteStatus();
        }
        // The plugin is the sole writer of the opt-in and settings. The renderer
        // only publishes runtime status, so a late frame cannot undo an edit.
        bool ReadOverlaySettings(){
            try{
                var info=new FileInfo(file);
                if(!info.Exists || info.Length>8192) return false;
                if(info.LastWriteTimeUtc==settingsTime) return prefs.enabled;
                string raw=File.ReadAllText(file);
                SceneOptions requested=SceneOptions.Parse(raw);
                var data=SceneOptions.Json.Deserialize<Dictionary<string,object>>(raw);
                if(data==null || !data.TryGetValue("enabled",out var enabled) || !(enabled is bool on) || !on) return false;
                revision=data.TryGetValue("revision",out var rev)?rev as string:null;
                prefs=requested;
                drawFps=null;
                settingsTime=info.LastWriteTimeUtc;
                if(sceneReady) Send(layer.View.CoreWebView2,"settings",prefs,false,revision);
                WriteStatus();
                return true;
            }catch(IOException){return settingsTime!=default;}
             catch(Exception e) when(e is ArgumentException || e is InvalidOperationException || e is UnauthorizedAccessException){return false;}
        }
        bool OverlayActive(){
            long now=lifetime.ElapsedMilliseconds;
            if(now<nextProbe) return true;
            nextProbe=now+180;
            if(!ReadOverlaySettings()) return false;
            if(target==IntPtr.Zero || !Native.IsWindowVisible(target) || targetPid!=Native.ProcessId(target)){
                target=Native.FindCodex();
                targetPid=Native.ProcessId(target);
            }
            if(target!=IntPtr.Zero) lastSeen=now;
            // Give Electron a short grace period for window recreation at startup.
            return now-lastSeen<(lastSeen==0?10000:3500);
        }
        void Tick(){
            if(!alive) return;
            if(Program.Overlay && !OverlayActive()){Dispatch("quit");return;}
            foreach(var pair in events){
                if(!pair.Value.WaitOne(0)) continue;
                Dispatch(pair.Key);
                if(!alive) return;
            }
            Follow();
        }

        void Track(IntPtr focus){
            if(Program.Testing){target=sampleHandle;targetPid=Native.ProcessId(target);return;}
            if(focus==previousFocus) return;
            previousFocus=focus;
            if(Native.IsCodex(focus)){
                target=focus;
                targetPid=Native.ProcessId(focus);
            }else if(target==IntPtr.Zero || targetPid!=Native.ProcessId(target)){
                target=Native.FindCodex();
                targetPid=Native.ProcessId(target);
            }
        }
        // Keep focus changes independent of user settings and the season clock.
        void UpdateFrameLimit(bool focused){
            int limit=focused?60:30;
            if(frameLimit==limit) return;
            int previous=EffectiveFps;
            frameLimit=limit;
            if(previous!=EffectiveFps) drawFps=null;
            Send(layer.View.CoreWebView2,"frameLimit",frameLimit);
            nextStatus=0;
        }
        // A click can lift the host above the scene without a focus change.
        // Coalesce notifications and leave the native callback before moving
        // the layer. A full timer interval would expose several unpainted frames.
        void QueueOrderCheck(){
            if(!alive || !attached || orderPending) return;
            orderPending=true;
            layer.Dispatcher.BeginInvoke(DispatcherPriority.Send,new Action(()=>{
                try{
                    if(alive && attached && Native.GetWindowRect(layer.Hwnd,out var bounds) &&
                        !Native.InFront(layer.Hwnd,target,bounds)) Follow();
                }finally{orderPending=false;}
            }));
        }
        void Follow(){
            IntPtr focus=Native.GetForegroundWindow();
            Track(focus);
            bool focused=Program.Testing || (focus!=IntPtr.Zero && (focus==target || focus==dialog));
            Native.Rect rect=default;
            bool matches=target!=IntPtr.Zero && targetPid==Native.ProcessId(target);
            bool show=layerLoaded && prefs.enabled && matches && Native.Bounds(target,out rect);
            if(show && !focused) show=Program.Overlay && Native.Uncovered(target,layer.Hwnd,rect);
            bool waitingForOrder=show && !layer.Follow(target,rect);
            show=show && !waitingForOrder;
            if(show){
                UpdateFrameLimit(focused);
                layer.Paint(prefs);
            }
            else if(!waitingForOrder && layerLoaded && layer.IsVisible) layer.Hide();
            if(attached!=show){
                attached=show;
                drawFps=null;
                if(layerLoaded) Send(layer.View.CoreWebView2,"suspend",!show);
            }
            string next=!prefs.enabled?"主题已关闭 · 已恢复原貌":!layerLoaded?"正在准备画面":
                waitingForOrder?"正在恢复聊天窗口图层":
                attached && !Drawn()?"正在等待场景绘制":
                attached?(prefs.paused || reducedMotion?"已贴合 Codex · 已暂停":"已贴合 Codex · 正在行驶"):"切回 Codex 后自动显示";
            if(status!=next){
                status=next;
                if(panelLoaded) Send(controls.CoreWebView2,"status",next);
                WriteStatus();
            }else if(Program.Overlay && lifetime.ElapsedMilliseconds>=nextStatus) WriteStatus();
        }

        bool Drawn() => layerLoaded && drawnRevision==revision &&
            (prefs.paused || reducedMotion || lifetime.ElapsedMilliseconds-lastDraw<6000);
        void WriteStatus(){
            if(!alive) return;
            var layerRect=default(Native.Rect);
            bool aligned=attached && Native.GetWindowRect(layer.Hwnd,out layerRect) &&
                Native.Bounds(target,out var rect) && layerRect.Equals(rect);
            bool pass=false;
            if(aligned){
                var p=new Native.Point{X=layerRect.Left+layerRect.Width/2,Y=layerRect.Top+layerRect.Height/2};
                pass=Native.GetAncestor(Native.WindowFromPoint(p),2)==target;
            }
            bool detected=target!=IntPtr.Zero && targetPid==Native.ProcessId(target);
            bool aboveHost=aligned && Native.InFront(layer.Hwnd,target,layerRect);
            bool drawn=Drawn();
            bool playing=aboveHost && drawn && !prefs.paused && !reducedMotion;
            var result=new {pid=Process.GetCurrentProcess().Id,revision,ready=layerLoaded,detected,
                attached=attached && aboveHost && drawn,aligned,aboveHost,drawn,reducedMotion,inputTransparent=Native.PassesInput(layer.Hwnd),
                effectiveFps=playing?(int?)EffectiveFps:null,drawFps=playing?drawFps:null,
                centerHitsCodex=pass,settings=prefs,status};
            try{
                var path=Path.Combine(Program.Store,"status.json");
                File.WriteAllText(path+".new",SceneOptions.Json.Serialize(result));
                if(File.Exists(path)) File.Replace(path+".new",path,null);
                else File.Move(path+".new",path);
                nextStatus=lifetime.ElapsedMilliseconds+3000;
            }catch(IOException){} // A concurrent status reader must not stop the scene.
        }
        public void Dispose(){
            if(!alive) return;
            alive=false;
            orderWatch?.Dispose();
            clock.Stop();
            layer.Hide();
            if(tray!=null){tray.Visible=false;tray.Dispose();menu.Dispose();}
            foreach(var ev in events.Values) ev.Dispose();
            controls?.Dispose();
            layer.View.Dispose();
            panel?.Close();layer.Close();
            Flush();
            var path=Path.Combine(Program.Store,"status.json");
            if(File.Exists(path)) File.Delete(path);
        }
    }
}
