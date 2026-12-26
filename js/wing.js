const byId = id => document.getElementById(id);

// NACA 2412 with a closed trailing edge. Coordinates in millimeters.
const canvas = byId('wing'), ctx = canvas.getContext('2d');
const topSide = [], bottomSide = [];
for (let i=0; i<=96; i++) {
  const x = (1-Math.cos(i*Math.PI/96))/2;
  const k = .02 / (x < .4 ? .16 : .36);
  const c = .02 - k*(x-.4)**2;
  const a = Math.atan(2*k*(.4-x));
  const t = .6*(.2969*Math.sqrt(x)-.126*x-.3516*x*x+.2843*x**3-.1036*x**4);
  for (const s of [1,-1]) {
    (s===1?topSide:bottomSide).push([200*(x-s*t*Math.sin(a)-.5),200*(c+s*t*Math.cos(a))]);
  }
}
const profile = topSide.concat(bottomSide.reverse().slice(1,-1));
let yaw, pitch, zoom, time=0, drag=null, cursor=null;
let moving = !matchMedia('(prefers-reduced-motion: reduce)').matches;
let visible = true, dirty = true;
function reset() {
  yaw=.55; pitch=.46; zoom=1; time=0; dirty=true;
}
reset();
byId('reset-wing').onclick = reset;
function motionLabel(){ byId('pause-wing').textContent = moving?'Pause motion':'Resume motion'; }
motionLabel();
byId('pause-wing').onclick = () => { moving=!moving; motionLabel(); dirty=true; };
function rotate(dx,dy) {
  yaw+=dx;
  pitch=Math.max(-1.55,Math.min(1.55,pitch+dy));
  dirty=true;
}
function scale(f){ zoom=Math.min(2.4,Math.max(.55,zoom*f)); dirty=true; }
canvas.onpointerdown = e => {
  canvas.setPointerCapture(e.pointerId);
  drag=[e.clientX,e.clientY];
};
canvas.onpointermove = e => {
  const bounds=canvas.getBoundingClientRect();
  cursor=[e.clientX-bounds.left,e.clientY-bounds.top];
  if (drag) {
    rotate((e.clientX-drag[0])*.01,(e.clientY-drag[1])*.01);
    drag=[e.clientX,e.clientY];
  }
};
canvas.onlostpointercapture = () => { drag=null; cursor=null; };
canvas.onpointerleave = () => cursor=null;
canvas.addEventListener('wheel',e=>{
  e.preventDefault(); scale(Math.exp(-e.deltaY*.001));
},{passive:false});
canvas.onkeydown = e => {
  const keys={ArrowLeft:()=>rotate(-.1,0),ArrowRight:()=>rotate(.1,0),ArrowUp:()=>rotate(0,-.1),ArrowDown:()=>rotate(0,.1),'+':()=>scale(1.1),'-':()=>scale(.9),Home:reset};
  if(Object.prototype.hasOwnProperty.call(keys,e.key)){e.preventDefault();keys[e.key]();}
};
const stars=Array.from({length:850},()=>[135+Math.random()*130,Math.random()*6.283,Math.random()*240-120,.06+Math.random()*.26]);
let w,h;
function resize() {
  w=canvas.clientWidth;h=canvas.clientHeight;
  const d=Math.min(devicePixelRatio||1,2);
  canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
  ctx.setTransform(d,0,0,d,0,0);dirty=true;
}
new ResizeObserver(resize).observe(canvas);
resize();
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;dirty=true;}).observe(canvas);

// Rotate points in 3D, then project them into the canvas.
function draw() {
  ctx.clearRect(0,0,w,h);
  const ca=Math.cos(yaw),sa=Math.sin(yaw),cb=Math.cos(pitch),sb=Math.sin(pitch);
  const factor=Math.min(w/325,h/258)*zoom;
  function project(x,y,z) {
    const depth=z*ca-x*sa;
    const d=depth*cb+y*sb;
    const f=factor*640/(640-d);
    return [w/2+(x*ca+z*sa)*f,h/2-(y*cb-depth*sb)*f,d];
  }
  const cloud=stars.map(([r,a,y,v])=>{
    const angle=a+time*v;
    const q=project(r*Math.cos(angle),y,r*Math.sin(angle));
    if(cursor && moving){
      const dx=cursor[0]-q[0],dy=cursor[1]-q[1];
      const pull=.78/(1+(dx*dx+dy*dy)/2400);
      q[0]+=dx*pull;q[1]+=dy*pull;
    }
    return q;
  });
  function dots(front) {
    ctx.fillStyle=front?'#ecd1a2':'#c0c4ca';
    for(const [x,y,d] of cloud){
      if((d>0)!==front)continue;
      ctx.globalAlpha=.44+d/1000;
      const size=1.45+d/380;
      ctx.fillRect(x,y,size,size);
    }
    ctx.globalAlpha=1;
  }
  dots(false);
  const ribs=Array.from({length:11},(_,j)=>profile.map(([x,y])=>project(x,y,j*15-75)));
  function path(points,fill,stroke) {
    ctx.beginPath();
    for(const q of points)ctx.lineTo(q[0],q[1]);
    ctx.closePath();
    if(fill){ctx.fillStyle=fill;ctx.fill();}
    if(stroke){ctx.strokeStyle=stroke;ctx.stroke();}
  }
  const near=ca>=0?10:0,far=10-near;
  const faces=[];
  for(let i=0;i<profile.length;i++){
    const j=(i+1)%profile.length;
    const [x,y]=profile[i],dx=profile[j][0]-x,dy=profile[j][1]-y;
    const nx=-dy,ny=dx;
    if(-nx*sa*cb+ny*sb-(x*nx+y*ny)/640<=0)continue;
    const light=Math.max(0,(ny*.75-nx*.4)/Math.hypot(nx,ny));
    const color='hsl(218, 7%, '+(32+55*light)+'%)';
    const face=[ribs[far][i],ribs[far][j],ribs[near][j],ribs[near][i]];
    faces.push({face,color,depth:face.reduce((a,b)=>a+b[2],0)});
  }
  ctx.lineWidth=.75;
  for(const {face,color} of faces.sort((a,b)=>a.depth-b.depth))path(face,color,color);
  for(const rib of ribs)path(rib,null,'#fff6de55');
  if(Math.abs(ca*cb)>75/640){
    ctx.lineWidth=1.6;
    path(ribs[near],'#424348','#f2c986');
    const left=ribs[near][0],right=ribs[near][96];
    ctx.setLineDash([5,4]);ctx.lineWidth=1;
    ctx.beginPath();ctx.moveTo(left[0],left[1]);ctx.lineTo(right[0],right[1]);ctx.stroke();ctx.setLineDash([]);
  }
  dots(true);
}
let last=0;
function tick(now){
  const dt=Math.min((now-last)/1000,.05);last=now;
  if(visible && (dirty||moving)){
    if(moving){time+=dt;if(!drag)yaw+=dt*.11;}
    draw();dirty=false;
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

draw();
byId('wing-fallback').hidden = true;
document.querySelector('.viewer-controls').hidden = false;
