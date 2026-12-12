using System;
using System.Windows;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Controls;
using Microsoft.Web.WebView2.Wpf;

namespace FourSeasonsTrain
{
    // Transparent WPF visual. CompositionControl avoids an opaque child HWND.
    internal sealed class Layer : Window
    {
        internal readonly WebView2CompositionControl View=new WebView2CompositionControl{
            IsHitTestVisible=false, Focusable=false, AllowExternalDrop=false
        };
        internal IntPtr Hwnd {get;private set;}
        readonly Border visual=new Border{Opacity=0};
        bool? protectedText;
        public Layer(){
            Title="四季列车 · 风景";
            AllowsTransparency=true;
            WindowStyle=WindowStyle.None;
            Background=Brushes.Transparent;
            ResizeMode=ResizeMode.NoResize;
            ShowInTaskbar=false;
            ShowActivated=false;
            IsHitTestVisible=false;
            Focusable=false;
            WindowStartupLocation=WindowStartupLocation.Manual;
            Width=640; Height=360; Left=0; Top=0;
            visual.Child=View;
            Content=visual;
            SourceInitialized+=(s,e)=>{
                Hwnd=new WindowInteropHelper(this).Handle;
                HwndSource.FromHwnd(Hwnd).AddHook(ClickThrough);
                Native.MakeClickThrough(Hwnd);
            };
        }
        static IntPtr ClickThrough(IntPtr hwnd,int message,IntPtr wParam,IntPtr lParam,ref bool handled){
            if(message==0x84){handled=true;return new IntPtr(-1);} // WM_NCHITTEST, HTTRANSPARENT
            return IntPtr.Zero;
        }
        internal void Paint(SceneOptions prefs){
            var opacity=prefs.strength/100.0;
            if(visual.Opacity!=opacity) visual.Opacity=opacity;
            if(protectedText==prefs.protect) return;
            protectedText=prefs.protect;
            if(!prefs.protect){visual.OpacityMask=null;return;}
            var mask=new LinearGradientBrush{StartPoint=new Point(0,0),EndPoint=new Point(0,1)};
            foreach(var stop in new (double offset,byte alpha)[]{
                (0,22),(.06,80),(.21,180),(.47,125),(.61,177),(.715,255),(.79,183),(.92,45),(1,18)
            }) mask.GradientStops.Add(new GradientStop(Color.FromArgb(stop.alpha,0,0,0),stop.offset));
            mask.Freeze();
            visual.OpacityMask=mask;
        }
        internal bool Follow(IntPtr target,Native.Rect bounds){
            if(!IsVisible){
                visual.Opacity=0;
                Show();
                Native.MakeClickThrough(Hwnd);
            }
            if(Native.Attach(Hwnd,target,bounds)) return true;
            // Keep the composition surface across a transient reorder, but
            // never leave an interactive or pinned window over another app.
            visual.Opacity=0;
            if(!Native.CanWaitForOrder(Hwnd)) Hide();
            return false;
        }
    }
}
