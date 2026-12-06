import assert from 'node:assert/strict';
import { sampleWalk, solveLeg, STANCE } from '../web/src/pet-journey/四足步态.ts';

// Reachable, unreachable and coincident targets must all keep the two bone lengths fixed.
for (const target of [{x:20,y:50},{x:200,y:200},{x:0,y:0}]) {
  const { hip, joint, foot } = solveLeg({x:0,y:0},target,36,33,1);
  assert.ok(Math.abs(Math.hypot(joint.x-hip.x,joint.y-hip.y)-36)<1e-6);
  assert.ok(Math.abs(Math.hypot(foot.x-joint.x,foot.y-joint.y)-33)<1e-6);
}
for (const rig of [
  {rear:86,front:182,hip:218,ground:279,stride:46,upper:36,lower:33},
  {rear:46,front:183,hip:236,ground:279,stride:36,upper:26,lower:24},
  {rear:55,front:181,hip:253,ground:280,stride:25,upper:18,lower:16},
]) {
  const foot = p => sampleWalk(rig,p).legs[0].foot;
  // Paw + world travel stays fixed during stance, including body weight transfer.
  const p0=.1, p1=.4;
  assert.ok(Math.abs(foot(p1).x-foot(p0).x+(p1-p0)*rig.stride/STANCE)<1e-6);
  assert.equal(foot(p0).y,rig.ground);
  assert.equal(foot(p1).y,rig.ground);
  // Position AND velocity are continuous at toe-off and touchdown (no hitch at frame wrap).
  const h=1e-5;
  for (const boundary of [STANCE,1]) {
    const at=foot(boundary),left=foot(boundary-h),right=foot(boundary+h);
    for (const axis of ['x','y']) assert.ok(Math.abs((at[axis]-left[axis])/h-(right[axis]-at[axis])/h)<.05);
  }
  for(let i=0;i<128;i++) {
    const {legs}=sampleWalk(rig,i/128);
    assert.ok(legs.filter(l=>l.support).length>=2);
    for (const l of legs) {
      assert.ok(Math.abs(Math.hypot(l.joint.x-l.hip.x,l.joint.y-l.hip.y)-rig.upper)<1e-6);
      assert.ok(Math.abs(Math.hypot(l.foot.x-l.joint.x,l.foot.y-l.joint.y)-rig.lower)<1e-6);
    }
  }
}
console.log('PASS: fixed bones, planted feet, continuous toe-off/touchdown, four-beat support');
