using System;
using System.Diagnostics;
using System.IO;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using Microsoft.Web.WebView2.Core;

namespace FourSeasonsTrain
{
    internal sealed partial class Manager
    {
        IntPtr sampleHandle;
        static void TraceTest(string message){
            if(Program.Testing) File.AppendAllText(Path.Combine(Program.Store,"checks.txt"),message+Environment.NewLine);
        }
        static void Assert(bool ok,string why){
            if(!ok) throw new InvalidOperationException("检查未通过 · "+why);
            File.AppendAllText(Path.Combine(Program.Store,"checks.txt"),"PASS "+why+Environment.NewLine);
        }
        static async Task WaitFor(Func<bool> check,string name){
            var elapsed=Stopwatch.StartNew();
            while(!check() && elapsed.ElapsedMilliseconds<6500) await Task.Delay(100);
            Assert(check(),name);
        }
        async Task<bool> SceneMatches(string expression){
            return await layer.View.CoreWebView2.ExecuteScriptAsync(expression)=="true";
        }
        // Only this process's test visual is rendered. No screenshot of other windows.
        void TestPicture(Window sample){
            var target=new RenderTargetBitmap((int)sample.ActualWidth,(int)sample.ActualHeight,96,96,PixelFormats.Pbgra32);
            target.Render(sample);
            target.Render(layer);
            var png=new PngBitmapEncoder();
            png.Frames.Add(BitmapFrame.Create(target));
            using(var f=File.Create(Path.Combine(Program.Store,"sample.png"))) png.Save(f);
        }
        async Task Test(){
            var stack=new StackPanel{Margin=new Thickness(56,66,56,0)};
            stack.Children.Add(new TextBlock{Text="四季列车   /   画面测试",FontSize=25,FontWeight=FontWeights.SemiBold});
            stack.Children.Add(new TextBlock{Text="暂时停靠，等一阵风。",Margin=new Thickness(0,28,0,20),FontSize=17});
            stack.Children.Add(new TextBox{Text="下一站，开往哪一季？",FontSize=16,Padding=new Thickness(14),Margin=new Thickness(0,193,0,0)});
            var sample=new Window{Width=730,Height=460,WindowStartupLocation=WindowStartupLocation.CenterScreen,
                WindowStyle=WindowStyle.None, ResizeMode=ResizeMode.NoResize,Background=Brushes.White,
                Title="四季列车 · 场景测试",Content=stack,ShowInTaskbar=false};
            sample.Show();
            sampleHandle=new WindowInteropHelper(sample).Handle;
            await Task.Delay(1500);
            TraceTest($"Codex window detected: {Native.FindCodex()!=IntPtr.Zero}");
            await WaitFor(()=>attached,"attached");
            await Task.Delay(520);
            Assert(Native.GetWindowRect(layer.Hwnd,out var r) && Native.Bounds(sampleHandle,out var t) && t.Equals(r),"initial bounds");
            var center=new Native.Point{X=r.Left+r.Width/2,Y=r.Top+r.Height/2};
            var hit=Native.GetAncestor(Native.WindowFromPoint(center),2);
            var above=Native.GetWindow(sampleHandle,3);
            for(int i=0;i<256 && above!=IntPtr.Zero && above!=layer.Hwnd;i++){
                Assert(!Native.Occludes(above,r),"intermediate window does not cover sample");
                above=Native.GetWindow(above,3);
            }
            Assert(above==layer.Hwnd && Native.IsWindowVisible(above),"first visible layer above target");
            Assert(Native.PassesInput(layer.Hwnd),"transparent window styles and hit test response");
            Assert(hit!=layer.Hwnd,"layer ignores hit tests");
            if(Native.GetForegroundWindow()==sampleHandle) Assert(hit==sampleHandle,"click through");
            Assert(Native.GetForegroundWindow()!=layer.Hwnd,"no focus");
            Assert(await SceneMatches("express.season==='autumn' && !express.paused"),"autumn");
            Assert(prefs.fps==60 && await SceneMatches("trainRenderBudget.fps===60"),"foreground default");
            clock.Stop();
            UpdateFrameLimit(false);
            Assert(await SceneMatches("trainRenderBudget.fps===30") && prefs.fps==60,"background cap preserves preference");
            UpdateFrameLimit(true);
            Assert(await SceneMatches("trainRenderBudget.fps===60"),"foreground cap restored");
            clock.Start();
            TestPicture(sample);
            // Reproduce a click that pushes the unfocusable scene behind its host.
            Dispatch("summer");
            clock.Stop();
            Assert(orderWatch.Active,"desktop order notifications installed");
            Assert(Native.SetWindowPos(layer.Hwnd,new IntPtr(1),0,0,0,0,0x213) &&
                !Native.InFront(layer.Hwnd,sampleHandle,r),"simulate covered layer on manual season change");
            WriteStatus();
            var covered=SceneOptions.Json.Deserialize<System.Collections.Generic.Dictionary<string,object>>(
                File.ReadAllText(Path.Combine(Program.Store,"status.json")));
            Assert(!(bool)covered["attached"] && !(bool)covered["aboveHost"],"covered layer not reported as attached");
            await WaitFor(()=>attached && Native.InFront(layer.Hwnd,sampleHandle,r) && Drawn(),"restore order without waiting for the polling timer");
            clock.Start();
            Assert(Native.PassesInput(layer.Hwnd),"no input interception after recovery");
            sample.Width=626;sample.Height=412;sample.Left+=24;
            await Task.Delay(300);
            Assert(Native.GetWindowRect(layer.Hwnd,out var b) && Native.Bounds(sampleHandle,out var a) && a.Equals(b),"move and resize");
            sample.WindowState=WindowState.Minimized;
            await WaitFor(()=>!attached && !layer.IsVisible,"minimize");
            sample.WindowState=WindowState.Normal;
            await WaitFor(()=>attached,"restore");
            Dispatch("pause");
            Dispatch("winter");
            await Task.Delay(200);
            Assert(await SceneMatches("express.paused && express.season==='winter'"),"pause and select");
            Dispatch("resume");
            Dispatch("disable");
            Assert(!layer.IsVisible,"disable");
            Dispatch("enable");
            await WaitFor(()=>attached,"enable");
            OpenPanel();
            await WaitFor(()=>panelLoaded,"panel");
            await Task.Delay(450);
            using(var capture=File.Create(Path.Combine(Program.Store,"panel.png"))){
                await controls.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,capture);
            }
            await controls.CoreWebView2.ExecuteScriptAsync(
                "document.getElementById('manual').value='gate';document.getElementById('manual').onchange();"+
                "document.querySelector('[data-season=spring]').click()");
            await Task.Delay(280);
            Assert(await SceneMatches("express.destination==='spring' && express.transitioning && express.journey.manual==='gate'"),"gate");
            await Task.Delay(3000);
            Assert(await SceneMatches("express.season==='spring'"),"arrive");
            await controls.CoreWebView2.ExecuteScriptAsync(
                "document.getElementById('clouds').value=1.4;document.getElementById('clouds').oninput();"+
                "document.getElementById('strength').value=30;document.getElementById('strength').oninput()");
            await Task.Delay(300);
            Assert(prefs.strength==30 && await SceneMatches("express.params.clouds===1.4"),"parameters");
            // Check real client geometry without activating, capturing or painting over the app.
            var codex=Native.FindCodex();
            if(codex!=IntPtr.Zero && Native.Bounds(codex,out var bounds)){
                clock.Stop();
                Dispatch("disable");
                layer.Opacity=0;
                bool attachedToCodex=false;
                for(int i=0;i<8;i++){
                    if(!Native.Bounds(codex,out bounds)) break;
                    bool following=layer.Follow(codex,bounds);
                    await Task.Delay(100);
                    var located=Native.GetWindowRect(layer.Hwnd,out var actual);
                    var transparent=Native.PassesInput(layer.Hwnd);
                    if(!following) TraceTest($"Alignment retry {Native.LastPositionError}");
                    if(following && located && actual.Equals(bounds) && transparent){attachedToCodex=true;break;}
                }
                Assert(attachedToCodex,"transparent alignment on Codex");
                layer.Hide();
            }
            sample.Close();
            sampleHandle=IntPtr.Zero;
            Dispatch("quit");
        }
    }
}
