let order=0;
const combo=(text,value,options)=>({
  order:++order,type:'combo',text,value,
  options:Object.entries(options).map(([value,label])=>({label,value}))
});
const slider=(text,value,min,max)=>({order:++order,type:'slider',text,value,min,max,precision:0});
export default {
  title:'四季列车 · Four Seasons Train',
  type:'web',file:'index.html',preview:'preview.png',
  description:'云海、蒸汽列车与四季。可固定季节、无感换季或破壁穿越。\nAn offline steam train crossing four seasons.',
  general:{properties:{
    season:combo('起始季节 · Season','autumn',{spring:'春 · Spring',summer:'夏 · Summer',autumn:'秋 · Autumn',winter:'冬 · Winter'}),
    loop:combo('四季循环 · Cycle','smooth',{off:'固定 · Off',smooth:'无感 · Blend',gate:'破壁 · Portal'}),
    stay:slider('每季停留 · Seconds',60,15,600),
    speed:slider('列车速度 · Speed %',100,0,300),
    zoom:slider('视角缩放 · Zoom %',75,50,145),
    height:slider('垂直位置 · Offset %',0,-18,13),
    clouds:slider('云层起伏 · Clouds %',100,10,155),
    detail:slider('云层细节 · Detail',7,0,8),
    wind:slider('风速 · Wind %',100,0,200),
    fps:slider('帧率上限 · FPS',30,10,60),
    ambience:{order:++order,type:'bool',text:'环境声 · Ambience',value:false},
    schemecolor:{order:++order,type:'color',text:'ui_browse_properties_scheme_color',value:'0.25 0.15 0.24'}
  }}
};
