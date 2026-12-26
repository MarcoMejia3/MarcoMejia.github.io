const $ = id => document.getElementById(id);
const views = [
  ["Front right","front-right",1.4,55,50,"The front rollers span the intake. Clear side panels reveal the internal guides beneath the elevated shooter."],
  ["Rear right","rear-right",1.55,44,54,"From behind, the shooter sits above the frame. The extended intake is visible at the far left."],
  ["Front left","front-left",1.74,44,60,"This angle shows the intake extended beyond the chassis and the roller bank behind it."],
  ["Top","top",1.68,44,49,"The intake is at the bottom. Follow markers 1–3 toward the shooter. Marker 4 identifies a corner drive module."]
];
const systems = [
  ["Intake",1080,775,"The front roller is designed to collect balls and move them inward to the next set of rollers."],
  ["Ball transport",1090,450,"The central rows of rollers and side guides define the transfer path toward the shooter."],
  ["Shooter",1110,202,"The angled upper assembly sits above the feed path. Its wheels are intended to accelerate the ball toward the scoring target."],
  ["Swerve drive",883,164,"This corner module is one of four. Each wheel can steer and drive independently so the chassis can translate while turning."]
];
let current = 0;
function button(parent,label,action){
  const b=document.createElement("button");
  b.textContent=label;
  b.onclick=action;
  $(parent).append(b);
  return b;
}
const angles=views.map(([name],i)=>button("angles",name,()=>show(i)));
const parts=systems.map(([name],i)=>button("parts",(i+1)+"  /  "+name,()=>show(3,i)));
const pins=systems.map(([name],i)=>{
  const b=button("stage",i+1,()=>show(3,i));
  b.className="pin";
  b.setAttribute("aria-label",name);
  return b;
});
function layout(){
  const w=$("stage").clientWidth,h=$("stage").clientHeight;
  const [,,zoom,x,y]=views[current];
  const scale=Math.min(w/2048,h/994)*zoom;
  const left=(w-2048*scale)*x/100,top=(h-994*scale)*y/100;
  Object.assign($("view").style,{width:2048*scale+"px",height:994*scale+"px",left:left+"px",top:top+"px"});
  pins.forEach((pin,i)=>{
    pin.hidden=current!==3;
    pin.style.left=left+systems[i][1]*scale+"px";
    pin.style.top=top+systems[i][2]*scale+"px";
  });
}
function show(i,part=-1){
  current=i;
  const [name,file,,,,caption]=views[i];
  const src="photos/"+file+".webp";
  $("view").src=src;
  $("view").alt=name+" CAD render. "+caption;
  $("full").href=src;
  $("caption").textContent=caption;
  $("number").textContent="FIG. 02 / "+(i+1)+" OF 4";
  $("description").textContent=part<0?"":systems[part][3];
  angles.forEach((b,n)=>b.setAttribute("aria-pressed",n===i));
  parts.forEach((b,n)=>{
    b.setAttribute("aria-pressed",n===part);
    pins[n].setAttribute("aria-pressed",n===part);
  });
  layout();
}
show(0);
new ResizeObserver(layout).observe($("stage"));
