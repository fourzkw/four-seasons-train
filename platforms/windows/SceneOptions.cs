using System;
using System.IO;
using System.Web.Script.Serialization;

namespace FourSeasonsTrain
{
    internal sealed class SceneOptions
    {
        public bool enabled=true, paused=false, protect=true;
        public string season="autumn", loop="smooth", manual="smooth";
        public int stay=60, strength=24, fps=24;
        public double speed=1, zoom=.75, height=0, clouds=1, detail=7, wind=1;
        public static readonly string[] Seasons={"spring","summer","autumn","winter"};
        static double Limit(double x,double lo,double hi) => Math.Min(hi,Math.Max(lo,x));
        public void Validate(){
            if(Array.IndexOf(Seasons,season)<0) season="autumn";
            if(manual!="gate") manual="smooth";
            if(loop!="off" && loop!="gate") loop="smooth";
            stay=(int)Limit(stay,15,300);
            strength=(int)Limit(strength,5,48);
            fps=(int)Limit(fps,8,40);
            speed=Limit(speed,0,3); zoom=Limit(zoom,.5,1.45); height=Limit(height,-.18,.13);
            clouds=Limit(clouds,.1,1.55); detail=Limit(detail,0,8); wind=Limit(wind,0,2);
        }
        public static readonly JavaScriptSerializer Json=new JavaScriptSerializer{MaxJsonLength=8192};
        public static SceneOptions Parse(string raw){
            var options=Json.Deserialize<SceneOptions>(raw) ?? new SceneOptions();
            options.Validate();
            return options;
        }
        public static SceneOptions Read(string file){
            try{if(File.Exists(file) && new FileInfo(file).Length<8192) return Parse(File.ReadAllText(file));}
            catch(Exception e) when(e is IOException || e is ArgumentException || e is InvalidOperationException || e is UnauthorizedAccessException){}
            return new SceneOptions();
        }
        public void Write(string file){
            var tmp=file+".new";
            File.WriteAllText(tmp,Json.Serialize(this));
            if(File.Exists(file)) File.Replace(tmp,file,null);
            else File.Move(tmp,file);
        }
    }
}
