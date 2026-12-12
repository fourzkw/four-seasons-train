using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;

namespace FourSeasonsTrain
{
    // All style and z-order writes are limited to the manager's own window.
    internal static class Native
    {
        [StructLayout(LayoutKind.Sequential)]
        internal struct Rect
        {
            public int Left, Top, Right, Bottom;
            public int Width => Right-Left;
            public int Height => Bottom-Top;
        }
        [StructLayout(LayoutKind.Sequential)]
        internal struct Point { public int X, Y; }

        [DllImport("user32.dll")] internal static extern IntPtr GetForegroundWindow();
        [DllImport("user32.dll")] static extern IntPtr GetDesktopWindow();
        delegate void WindowEvent(IntPtr hook,uint type,IntPtr window,int obj,int child,uint thread,uint stamp);
        [DllImport("user32.dll")] static extern IntPtr SetWinEventHook(uint first,uint last,IntPtr module,
            WindowEvent callback,uint process,uint thread,uint flags);
        [DllImport("user32.dll")] static extern bool UnhookWinEvent(IntPtr hook);
        delegate bool WindowVisitor(IntPtr window, IntPtr context);
        [DllImport("user32.dll")] static extern bool EnumWindows(WindowVisitor visit,IntPtr context);
        [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(uint access,bool inherit,int id);
        [DllImport("kernel32.dll",CharSet=CharSet.Unicode)] static extern bool QueryFullProcessImageName(IntPtr proc,uint flags,StringBuilder path,ref int size);
        [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr handle);
        [DllImport("user32.dll")] internal static extern bool IsWindowVisible(IntPtr h);
        [DllImport("user32.dll")] internal static extern bool IsIconic(IntPtr h);
        [DllImport("user32.dll")] internal static extern bool GetWindowRect(IntPtr h, out Rect r);
        [DllImport("user32.dll")] internal static extern IntPtr WindowFromPoint(Point p);
        [DllImport("user32.dll")] internal static extern IntPtr GetAncestor(IntPtr h, int which);
        [DllImport("user32.dll")] static extern bool GetClientRect(IntPtr h, out Rect r);
        [DllImport("user32.dll")] static extern bool ClientToScreen(IntPtr h, ref Point p);
        [DllImport("user32.dll")] internal static extern IntPtr GetWindow(IntPtr h, int relation);
        [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out int id);
        [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int index);
        [DllImport("user32.dll")] static extern int SetWindowLong(IntPtr h, int index, int value);
        [DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr h, int message, IntPtr w, IntPtr l);
        [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int limit);
        [DllImport("user32.dll",SetLastError=true)] internal static extern bool SetWindowPos(IntPtr h, IntPtr after, int x,int y,int width,int height,uint flags);
        [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int attribute, out int value, int size);
        [DllImport("dwmapi.dll",EntryPoint="DwmGetWindowAttribute")]
        static extern int GetFrameBounds(IntPtr h,int attribute,out Rect value,int size);

        const int Style=-20, Layered=0x80000, Transparent=0x20, NoActivate=0x8000000, ToolWindow=0x80, Topmost=8;
        const int Previous=3, Owner=4;
        const uint NoSize=1, NoMove=2, NoZOrder=4, NoFocus=0x10, NoOwnerOrder=0x200;
        internal static int ProcessId(IntPtr window){
            GetWindowThreadProcessId(window, out int id);
            return id;
        }

        internal static bool IsCodex(IntPtr hwnd){
            if(hwnd==IntPtr.Zero || GetWindow(hwnd,Owner)!=IntPtr.Zero) return false;
            var cls=new StringBuilder(128);
            GetClassName(hwnd,cls,cls.Capacity);
            if(!cls.ToString().StartsWith("Chrome_WidgetWin_",StringComparison.Ordinal)) return false;
            var proc=OpenProcess(0x1000,false,ProcessId(hwnd)); // PROCESS_QUERY_LIMITED_INFORMATION
            if(proc==IntPtr.Zero) return false;
            try{
                var image=new StringBuilder(1024);
                int length=image.Capacity;
                if(!QueryFullProcessImageName(proc,0,image,ref length)) return false;
                var path=image.ToString();
                var file=Path.GetFileName(path);
                if(file.Equals("Codex.exe",StringComparison.OrdinalIgnoreCase)) return true;
                return file.Equals("ChatGPT.exe",StringComparison.OrdinalIgnoreCase) &&
                    path.IndexOf(@"\OpenAI.Codex_",StringComparison.OrdinalIgnoreCase)>=0;
            }finally{CloseHandle(proc);}
        }

        internal static IntPtr FindCodex(){
            var found=IntPtr.Zero;
            EnumWindows((h,context)=>{
                if(!IsWindowVisible(h) || !IsCodex(h)) return true;
                found=h;
                return false;
            },IntPtr.Zero);
            return found;
        }
        internal static bool Bounds(IntPtr hwnd,out Rect rect){
            rect=default;
            if(!IsWindowVisible(hwnd) || IsIconic(hwnd)) return false;
            if(DwmGetWindowAttribute(hwnd,14,out int cloaked,4)==0 && cloaked!=0) return false;
            if(!GetClientRect(hwnd,out rect) || rect.Width<360 || rect.Height<240) return false;
            var origin=new Point();
            if(!ClientToScreen(hwnd,ref origin)) return false;
            rect.Left+=origin.X; rect.Right+=origin.X; rect.Top+=origin.Y; rect.Bottom+=origin.Y;
            return true;
        }

        internal static void MakeClickThrough(IntPtr layer){
            int bits=Layered|Transparent|NoActivate|ToolWindow;
            SetWindowLong(layer,Style,GetWindowLong(layer,Style)|bits);
            if((GetWindowLong(layer,Style)&bits)!=bits) throw new InvalidOperationException("无法启用鼠标穿透");
        }
        internal static bool PassesInput(IntPtr layer){
            const int bits=Transparent|Layered|NoActivate|ToolWindow;
            return layer!=IntPtr.Zero && (GetWindowLong(layer,Style)&bits)==bits &&
                SendMessage(layer,0x84,IntPtr.Zero,IntPtr.Zero)==new IntPtr(-1);
        }
        internal static bool CanWaitForOrder(IntPtr layer) =>
            (GetWindowLong(layer,Style)&Topmost)==0 && PassesInput(layer);

        internal static string LastPositionError {get;private set;}
        internal static bool Occludes(IntPtr hwnd,Rect scene){
            if(!IsWindowVisible(hwnd) || IsIconic(hwnd)) return false;
            // A transparent, click-through HUD can span the entire virtual
            // desktop. Its bounding box says nothing about chat visibility.
            const int passive=Layered|Transparent|NoActivate;
            if((GetWindowLong(hwnd,Style)&passive)==passive) return false;
            if(DwmGetWindowAttribute(hwnd,14,out int cloaked,4)==0 && cloaked!=0) return false;
            // DWMWA_EXTENDED_FRAME_BOUNDS excludes invisible resize handles that
            // cross the monitor edge even for maximized windows on another screen.
            if(GetFrameBounds(hwnd,9,out Rect r,16)!=0 && !GetWindowRect(hwnd,out r)) return false;
            return r.Left<scene.Right && r.Right>scene.Left &&
                r.Top<scene.Bottom && r.Bottom>scene.Top;
        }
        internal static bool Uncovered(IntPtr host,IntPtr layer,Rect scene){
            // A visible chat on a second monitor can keep playing without focus.
            // Exclude this layer and narrow shell borders around otherwise empty monitors.
            Rect inner=scene;
            inner.Left+=4;inner.Right-=4;inner.Top+=4;inner.Bottom-=4;
            var h=GetWindow(host,Previous);
            for(int i=0;i<256 && h!=IntPtr.Zero;i++){
                if(h!=layer && Occludes(h,inner)) return false;
                h=GetWindow(h,Previous);
            }
            return h==IntPtr.Zero;
        }
        // Get the nearest window in front of the chat that can actually cover it.
        // Skip invisible windows and applications on a different monitor.
        static IntPtr Above(IntPtr target,IntPtr layer,Rect rect){
            var h=GetWindow(target,Previous);
            for(int i=0;i<256 && h!=IntPtr.Zero && h!=layer;i++){
                if(Occludes(h,rect)) break;
                h=GetWindow(h,Previous);
            }
            return h;
        }
        internal static bool InFront(IntPtr layer,IntPtr target,Rect rect){
            return layer!=IntPtr.Zero && target!=IntPtr.Zero && IsWindowVisible(layer) &&
                (GetWindowLong(layer,Style)&Topmost)==0 && Above(target,layer,rect)==layer;
        }
        // Only a change to the desktop's own child order is relevant. Use an
        // out-of-process notification on the dispatcher's thread, not input hooks.
        internal sealed class OrderWatch : IDisposable
        {
            readonly WindowEvent callback;
            IntPtr handle;
            internal OrderWatch(Action changed,bool includeSelf){
                const uint ObjectReorder=0x8004, SkipOwnProcess=2;
                const int Client=-4;
                var desktop=GetDesktopWindow();
                callback=(hook,type,window,obj,child,thread,stamp)=>{
                    if(window==desktop && obj==Client && child==0) changed();
                };
                // The test window and scene share a process. In normal use ignore
                // our own repairs. The regular timer still works if setup fails.
                handle=SetWinEventHook(ObjectReorder,ObjectReorder,IntPtr.Zero,callback,0,0,includeSelf?0u:SkipOwnProcess);
            }
            internal bool Active => handle!=IntPtr.Zero;
            public void Dispose(){
                if(Active) UnhookWinEvent(handle);
                handle=IntPtr.Zero;
                GC.KeepAlive(callback);
            }
        }
        const uint Reorder=NoFocus|NoOwnerOrder|NoMove|NoSize;
        static bool NormalBand(IntPtr layer){
            if((GetWindowLong(layer,Style)&Topmost)==0) return true;
            return SetWindowPos(layer,new IntPtr(-2),0,0,0,0,Reorder) &&
                (GetWindowLong(layer,Style)&Topmost)==0;
        }
        internal static bool Attach(IntPtr layer, IntPtr target, Rect rect){
            LastPositionError="style";
            if((GetWindowLong(layer,Style)&(Transparent|NoActivate))!=(Transparent|NoActivate)) return false;
            // WPF may resize the window again on WM_DPICHANGED. Reconcile the
            // physical pixels before making the scene visible on a new screen.
            for(int pass=0;pass<3;pass++){
                if(GetWindowRect(layer,out Rect actual) && rect.Equals(actual)) break;
                if(pass==2) return false;
                if(!SetWindowPos(layer,IntPtr.Zero,rect.Left,rect.Top,rect.Width,rect.Height,NoFocus|NoOwnerOrder|NoZOrder)){
                    LastPositionError="move "+Marshal.GetLastWin32Error();
                }else LastPositionError="bounds";
            }
            if(!NormalBand(layer)) return false;
            var previous=Above(target,layer,rect);
            if(previous==layer) return IsWindowVisible(layer);
            // Windows can accept HWND_TOP but leave a no-activate overlay behind
            // the foreground app. Always check the resulting order.
            if(previous!=IntPtr.Zero && (GetWindowLong(previous,Style)&Topmost)!=0) previous=IntPtr.Zero;
            SetWindowPos(layer,previous,0,0,0,0,Reorder);
            if(InFront(layer,target,rect)) return true;
            LastPositionError="order";
            // Re-enter the ordinary window band at its front. Only touch our
            // own window, never activate it or leave it pinned over other apps.
            if(!Uncovered(target,layer,rect) || (GetWindowLong(target,Style)&Topmost)!=0) return false;
            if(!SetWindowPos(layer,new IntPtr(-1),0,0,0,0,Reorder)) return false;
            if(!NormalBand(layer)){NormalBand(layer);return false;}
            return InFront(layer,target,rect);
        }
    }
}
