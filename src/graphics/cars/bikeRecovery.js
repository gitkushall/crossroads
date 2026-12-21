// Finish the free-roam pose after the walking and riding skeletons are posed.
// All transient state belongs to the model, never to the physics or save.
import * as T from 'three';
import { smooth01 } from '../../shared/layout.js';
import { settleBike } from './bikeClearance.js';
import { helmet } from './motorbike.js';
import { limb } from '../people/sitting.js';
import { HAND } from '../people/hands.js';

const target = new T.Vector3(), pole = new T.Vector3(), head = new T.Vector3();
const rotation = new T.Quaternion(), facing = new T.Quaternion(), upAxis = new T.Vector3(0,1,0);

function reach(B, side, weight) {
  const arm = side > 0 ? 12 : 10;
  limb(B[arm], B[arm+1], .28, -B[HAND.L].position.y, target, pole, 1, weight);
}

// Curl up from the ground, bring a knee under the body, then push up.
// The final fraction also works when the player skips the rest with E.
function getUp({grp,B}, p) {
  const t = p.tumble > 0 ? .7 * (1-smooth01(0,1,p.tumble)) : 1-.3*p.fallen;
  const fold = Math.sin(Math.PI*t);
  grp.rotation.z = 1.5*(1-smooth01(0,.85,t));
  const ground = grp.position.y-.14*smooth01(0,1,p.fallen);
  grp.position.y = ground+.14*(1-t);
  B[1].rotation.z -= .82*fold;
  B[2].rotation.z -= .52*fold;
  B[3].rotation.z -= .32*fold;
  for (const j of [4,7]) {
    const bend = fold*(j===4 ? 1.65 : 1.12);
    B[j].rotation.z += bend;
    B[j+1].rotation.z -= 1.25*bend;
  }
  B[10].rotation.z += .85*fold;
  B[12].rotation.z += 1.1*fold;
  // Settle the crouch onto the lower heel before straightening the legs.
  const heel = Math.min(B[6].getWorldPosition(target).y,B[9].getWorldPosition(target).y);
  grp.position.y += (ground+.09-heel)*smooth01(.05,.35,t)*(1-smooth01(.85,1,t));
}

function plant(bike, {grp,B}, weight) {
  const ground = bike.position.y-.08*(1-Math.cos(bike.rotation.x));
  grp.position.y = T.MathUtils.lerp(grp.position.y,ground,weight);
  grp.updateMatrixWorld(true);
  facing.setFromAxisAngle(upAxis,bike.rotation.y);
  for (const sign of [-1,1]) {
    const leg = sign > 0 ? 7 : 4;
    target.set(-.3+sign*.1,0,-.63+sign*.13).applyQuaternion(facing).add(bike.position);
    target.y = ground+.09;
    pole.set(1,.2,.3*sign).applyQuaternion(grp.quaternion);
    limb(B[leg],B[leg+1],.42,.42,target,pole,-1,weight);
    B[leg+2].quaternion.slerp(B[leg+1].getWorldQuaternion(rotation).invert().multiply(facing),weight);
  }
}

// Physics releases the lean when boarding starts, including the walk to
// the bike. Keep it down until the player is alongside and taking its weight.
function lift(bike, p, side, u) {
  const {grp,B} = p.m;
  const up = smooth01(.015,.32,u);
  const roll = T.MathUtils.lerp(1.25*side, bike.rotation.x, up);
  bike.position.y += .08*(Math.cos(bike.rotation.x)-Math.cos(roll));
  bike.rotation.x = roll;
  settleBike(p.seat.car,bike);
  const effort = smooth01(0,.075,u)*(1-up);
  if (!effort) return;
  B[1].position.y -= .26*effort;
  B[1].rotation.x += .57*effort;
  B[2].rotation.z -= .45*effort;
  plant(bike,p.m,effort);
  bike.updateMatrixWorld(true);
  for (const sign of [-1,1]) {
    target.set(sign>0 ? .15 : -.47,.78,-side*.18).applyMatrix4(bike.matrixWorld);
    pole.set(-.3,-.6,sign).applyQuaternion(grp.quaternion);
    reach(B,sign,effort);
  }
}

// The riding pose supplies its own helmet when seated. Use the same geometry
// for the parked helmet and the interval when there is no longer a seat.
function transfer(bike, p, shell, u) {
  const B = p.m.B;
  if (p.helmet) p.helmet.visible = u >= 1;
  if (u >= 1 && p.helmet) {
    shell.removeFromParent();
    return;
  }
  if (u >= 1) {
    if (shell.parent !== B[3]) B[3].add(shell);
    shell.position.set(.015,.145,0);
    shell.quaternion.identity();
    shell.scale.setScalar(.97);
    return;
  }
  if (shell.parent !== bike) bike.add(shell);
  shell.position.set(-.34,.995,0);
  shell.quaternion.identity();
  shell.scale.setScalar(.97*p.size);
  if (u <= 0) return;

  // Lift clear of the chin before lowering over the crown.
  const across = smooth01(0,.72,u);
  const arc = Math.sin(Math.PI*across);
  head.set(.015,.145,0);
  B[3].localToWorld(head);
  bike.worldToLocal(head);
  shell.position.lerp(head,across);
  shell.position.x += .32*arc;
  shell.position.y += .33*smooth01(.18,.7,u)*(1-smooth01(.72,1,u));
  bike.getWorldQuaternion(rotation).invert();
  shell.quaternion.slerp(rotation.multiply(B[3].getWorldQuaternion(facing)),across);
  shell.updateMatrixWorld(true);
  const grip = smooth01(0,.14,u)*(1-smooth01(.86,1,u));
  for (const sign of [-1,1]) {
    target.set(0,-.055,sign*.16).applyMatrix4(shell.matrixWorld);
    pole.set(-.15,-.7,sign).applyQuaternion(p.m.grp.quaternion);
    reach(B,sign,grip);
  }
}

let active;
export function drawBikeRecovery(player) {
  const c = player?.car, p = player?.me;
  const bike = c?.type === 'bike' && !c.path && p?.m && c.m?.grp;
  if (active && active.bike !== bike) {
    active.shell.removeFromParent();
    active = null;
  }
  if (!bike) return;
  if (!active) {
    active = {bike, shell:helmet(), side:0};
    active.shell.name = 'Bike helmet';
  }
  const a = active;
  const u = p.seat?.car === c ? p.seat.u : 0;
  if (c.fell) {
    a.side = c.fell;
    settleBike(c,bike);
    if (p.fallen && (!p.down || p.tumble > 0 && p.tumble < 1)) getUp(p.m,p);
  } else if (a.side) {
    if (!p.seat || u >= 1) a.side = 0;
    else if (u < .32) lift(bike,p,a.side,u);
  }
  if (!a.side && u>0 && u<.45) plant(bike,p.m,smooth01(0,.1,u)*(1-smooth01(.3,.45,u)));
  transfer(bike,p,a.shell,a.side ? 1 : smooth01(0,.4,u));
}
