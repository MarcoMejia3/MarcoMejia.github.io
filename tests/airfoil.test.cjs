// Run with node --test tests/airfoil.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const model = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../aerolab.html'),'utf8').split('<script id="model">')[1].split('</script>')[0],model);
const {generateGeometry, sectionArea, zeroLiftAngle, calculate} = model;
const base = {m:0.02, p:0.4, t:0.12, c:0.2, speed:30, alpha:5};
base.alpha0 = zeroLiftAngle(base);
function near(x,target,error=1e-8){
  assert.ok(Math.abs(x-target)<error, x+' vs '+target);
}
test('NACA 2412, 200 mm chord at 30 m/s',()=>{
  const out = calculate(base);
  near(out.q,551.25);
  near(out.re,406077.35,0.01);
  near(base.alpha0*180/Math.PI,-2.077,0.005);
  near(out.cl,0.776,0.001);
  near(out.lift, out.cl*551.25*0.2);
});
test('Symmetric airfoil has zero lift at zero incidence',()=>{
  const s={...base,m:0,alpha:0};
  s.alpha0=zeroLiftAngle(s);
  near(calculate(s).cl,0);
  const {upper,lower} = generateGeometry(s);
  upper.forEach((p,i)=>near(p.y,-lower[i].y));
  near(upper[0].y,0);
  near(upper[160].y,0);
});
test('Doubling speed doubles Reynolds number and quadruples dynamic pressure',()=>{
  const a=calculate(base), b=calculate({...base,speed:60});
  near(b.re/a.re,2);
  near(b.q/a.q,4);
});
test('Area of NACA 0012 agrees with integrated thickness equation',()=>{
  const exact=10*0.12*(0.2969*2/3-0.126/2-0.3516/3+0.2843/4-0.1036/5);
  near(sectionArea(generateGeometry({...base,m:0})),exact,0.00001);
});
test('Slider extremes give finite results and positive drag',()=>{
  for(const m of [0,.06]) for(const p of [.1,.8]) for(const t of [.06,.24]){
    const s={...base,m,p,t};
    s.alpha0=zeroLiftAngle(s);
    assert.ok(sectionArea(generateGeometry(s))>0);
    for(let alpha=-25;alpha<=25;alpha+=.5){
      const r=calculate({...s,alpha});
      assert.ok(Number.isFinite(r.lift)&&Number.isFinite(r.drag)&&r.cd>0);
    }
  }
});
