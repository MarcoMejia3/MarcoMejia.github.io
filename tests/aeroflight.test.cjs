const test=require("node:test"), assert=require("node:assert/strict");
const html=require("node:fs").readFileSync(__dirname+"/../aeroflight.html","utf8");
const {design,initial,step}=require("node:vm").runInNewContext(html.split('<script id="physics">')[1].split('</script>')[0]+';({design,initial,step})');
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
