const test=require("node:test"), assert=require("node:assert/strict");
const html=require("node:fs").readFileSync(__dirname+"/../aeroflight.html","utf8");
const {design,initial,step,axes,powerAt}=require("node:vm").runInNewContext(html.split('<script id="physics">')[1].split('</script>')[0]+';({design,initial,step,axes,powerAt})');
test("Centered design stays level at hover",()=>{
 const d=design(100,-40),s=initial();
 assert.equal(d.cg,0);assert.equal(d.front,d.rear);
 s.h=5;for(let i=0;i<300;i++)step(s,d,d.hover);
 assert.ok(Math.abs(s.h-5)<1e-8);assert.equal(s.hold,300);
});
test("Guided demo clears the target and lands softly",()=>{
 const d=design(100,-40),s=initial();
 for(let i=0;i<6000&&!s.done;i++)step(s,d,null);
 assert.equal(s.done,"Mission complete");assert.ok(s.v<0&&s.v>-1);assert.equal(s.h,0);
});
test("Full payload and forward battery prevent liftoff",()=>{
 const d=design(700,120),s=initial();
 assert.ok(d.front>5&&d.hover>100);
 for(let i=0;i<100;i++)step(s,d,100);
 assert.equal(s.h,0);
});
test("Rotor loads balance weight and moment across all slider settings",()=>{
 for(let p=0;p<=700;p+=10)for(let b=-120;b<=120;b+=5){
 const d=design(p,b);
 assert.ok(Math.abs(2*(d.front+d.rear)-9.81*d.mass)<1e-9);
 assert.ok(Math.abs(130*(d.front-d.rear)/(d.front+d.rear)-d.cg)<1e-9);
 }
});
test("Cutting thrust produces a hard landing",()=>{
 const s=initial(),d=design(100,-40);s.h=3;
 for(let i=0;i<200&&!s.done;i++)step(s,d,0);
 assert.equal(s.done,"Hard landing");
});
function fly(env){
 const s=initial(),d=design(100,-40);
 for(let i=0;i<6000&&!s.done;i++)step(s,d,null,env);
 return s;
}
test("Heading rotates forward tilt from north to east without changing altitude",()=>{
 const n=fly({pitch:10}),e=fly({pitch:10,yaw:90});
 assert.ok(n.y>0&&e.x>0&&Math.abs(e.y)<1e-6);
 assert.ok(Math.abs(n.y-e.x)<1e-6);
 assert.equal(n.ticks,e.ticks);assert.equal(n.peak,e.peak);
});
test("A light crosswind permits soft touchdown outside the target",()=>{
 const s=fly({wind:1});
 assert.ok(s.x>2);
 assert.equal(s.done,"Off target");
 assert.equal(fly({wind:-1}).x,-s.x);
});
test("Energy accounting matches steady hover",()=>{
 const d=design(100,-40),s=initial();
 s.h=5;
 for(let i=0;i<100;i++)step(s,d,d.hover);
 assert.ok(s.wh<40&&Math.abs(40-s.wh-powerAt(d.mass*9.81,d)/3600)<1e-9);
});
test("Body transform preserves orthogonal axes at combined angles",()=>{
 const {right,front,up}=axes({roll:15,pitch:-16,yaw:21});
 for(const a of [right,front,up])for(const b of [right,front,up]){
  const dot=a.reduce((sum,v,i)=>sum+v*b[i],0);
  assert.ok(Math.abs(dot-(a===b?1:0))<1e-9);
 }
});
