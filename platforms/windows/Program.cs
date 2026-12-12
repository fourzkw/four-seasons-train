using System;
using System.Diagnostics;
using System.IO;
using System.Threading;
using System.Windows;

namespace FourSeasonsTrain
{
    internal static class Program
    {
        static readonly string Key=@"Local\FourSeasonsTrain.Codex.";
        internal static readonly string[] Commands={"show","enable","disable","pause","resume","spring","summer","autumn","winter","quit","status"};
        internal static string Store;
        internal static bool Testing;
        internal static bool Overlay;
        internal static EventWaitHandle Command(string name) => new EventWaitHandle(false,EventResetMode.AutoReset,Key+name);

        [STAThread]
        public static int Main(string[] args){
            string command=args.Length==0?"show":args[0].TrimStart('-').ToLowerInvariant();
            Testing=command=="self-test";
            Overlay=command=="overlay";
            if(!Testing && !Overlay && Array.IndexOf(Commands,command)<0) return 2;
            Store=Testing ? Path.Combine(Environment.CurrentDirectory,"test-results") :
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"FourSeasonsTrain");
            if(Overlay) Store=Path.Combine(Store,"overlay");
            Directory.CreateDirectory(Store);
            if(Testing) File.WriteAllText(Path.Combine(Store,"checks.txt"),"");
            using(var mutex=new Mutex(true,Key+(Testing?"Test":"Manager"),out bool first)){
                if(!first){
                    if(Testing) return 2;
                    if(Overlay) return 0;
                    using(var signal=Command(command)) signal.Set();
                    return 0;
                }
                if(command=="quit" || command=="disable" || command=="status") return 0;
                var app=new Application{ShutdownMode=ShutdownMode.OnExplicitShutdown};
                Manager manager=null;
                app.Startup+=async (s,e)=>{
                    try{
                        manager=new Manager();
                        await manager.Start(command);
                    }catch(Exception ex){Fail(ex);}
                };
                app.DispatcherUnhandledException+=(s,e)=>{ e.Handled=true; Fail(e.Exception); };
                app.Exit+=(s,e)=>manager?.Dispose();
                var result=app.Run();
                GC.KeepAlive(mutex);
                return result;
            }
        }

        static bool failing;
        internal static void Fail(Exception ex){
            if(failing) return;
            failing=true;
            try{File.WriteAllText(Path.Combine(Store,"error.log"),ex.ToString());}catch(IOException){}
            if(!Testing && !Overlay) MessageBox.Show("已停止主题。请检查 Microsoft Edge WebView2 运行时。\n"+ex.Message,
                "四季列车",MessageBoxButton.OK,MessageBoxImage.Information);
            Application.Current.Shutdown(1);
        }
    }
}
