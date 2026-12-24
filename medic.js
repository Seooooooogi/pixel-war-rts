// Medics: two men who hardly fight. Standing near the line they dress wounds, and bring back men who have just fallen, so a squad need not walk home for every loss.
// They work only while they stand still and are not pinned, and only on squads that have been out of the fire for a moment.
'use strict';
const MEDIC = {
  reach: 8,                        // how far from them the wounded and the fallen may be
  heal: 12, calm: 2,               // health a second, to one man at a time; seconds his squad must have been out of the fire
  late: 35,                        // seconds after which a fallen man is lost
  carry: 3, wait: 6, hp: 50,      // seconds of work for one of them, rest before the next, and the health he gets up with
  near: 14,                        // his squad must be this close to him
  worth: .5,                       // experience for the work, as a share of what the enemy would get for the same damage
};
WEAPONS.medic = { range: 9, near: .3, far: .1, damage: 22, fear: 1, every: [1.5, 2.5], burst: 1 }; // a pistol
UNITS.medic = { name: '의무반', size: 2, manpower: 170, fuel: 0, refill: 30, time: 16 };
const MEDIC_LOOK = TEAMS.length;
TEAMS.push(
  { coat: [206, 176, 98], legs: [152, 122, 78], helmet: [246, 240, 222], pack: [246, 240, 222], skin: [240, 190, 150], aid: [248, 244, 232] },
  { coat: [150, 168, 160], legs: [92, 104, 116], helmet: [234, 236, 238], pack: [234, 236, 238], skin: [240, 190, 150], pot: true, aid: [240, 242, 244] });
LOUD.aid = [.2, .4];
RECIPES.aid = [1, () => notes([[0, 523, .08], [.11, 659, .16]], { edge: .7 })];
todo.push('aid');

const patientOk = (s, o) => o.team === s.team && o !== s && o.men.length > 0 && !armored(o) && !o.riding && !o.convoy;
const helpers = s => s.type === 'medic' && s.men.length > 0 && s.state === 'hold' && !s.riding && mood(s) < 2 && !s.men.some(m => m.moving);
function fallenFor(s) { // the last man down that they can still help
  for (let k = fallen.length - 1; k >= 0; k--) {
    const f = fallen[k];
    if (battle.time - f.at > MEDIC.late) break;
    if (f.who === undefined || battle.time - f.at < 1.5 || f.claim > battle.time || Math.hypot(f.x - s.x, f.y - s.y) > MEDIC.reach) continue;
    const q = squads.find(o => o.id === f.who);
    if (q && patientOk(s, q) && q.men.length < q.size && !q.inside && q.state !== 'retreat' && q.hitAgo > 1.5 && Math.hypot(q.x - f.x, q.y - f.y) < MEDIC.near) return f;
  }
  return null;
}
function stepMedics(dt) { // called once a step, after every man has moved and chosen his pose
  for (const s of squads) {
    if (s.type !== 'medic') continue;
    const ok = helpers(s);
    s.rested = (s.rested || 0) - dt; s.tends = null;
    if (!ok) { s.saves = null; continue; }
    // one of the fallen comes first
    if (!s.saves && s.rested <= 0) { const f = fallenFor(s); if (f) s.saves = { f, left: medicOf(s).carry }; }
    if (s.saves) {
      const { f } = s.saves, q = squads.find(o => o.id === f.who);
      if (!fallen.includes(f) || !q || !q.men.length || q.men.length >= q.size || q.inside || q.riding || q.state === 'retreat') s.saves = null;
      else {
        f.claim = battle.time + .5; s.tends = { x: f.x, y: f.y }; kneelTo(s, f);
        if ((s.saves.left -= dt) <= 0) {
          fallen.splice(fallen.indexOf(f), 1); s.saves = null; s.rested = medicOf(s).wait;
          const m = addMan(q, ...freeNear(f.x, f.y)); m.hp = MEDIC.hp; m.raised = battle.time;
          earn(s, prize(q) / q.size * MEDIC.worth); s.helped = (s.helped || 0) + 1;
          if (s.team === me) { hear('aid', f.x, f.y); tell(`${s.name}: ${q.name}의 병사를 살렸습니다`); }
        }
      }
      continue;
    }
    let worst = null, least = 1;
    for (const o of men) {
      if (!patientOk(s, o.squad) || o.hp >= o.max - 1 || o.squad.hitAgo < MEDIC.calm || o.squad.state === 'retreat' || o.moving || Math.hypot(o.x - s.x, o.y - s.y) > MEDIC.reach || (o.cared > battle.time && o.carer !== s.id)) continue;
      const v = o.hp / o.max - (o.carer === s.id ? .15 : 0);
      if (v < least) { least = v; worst = o; }
    }
    if (!worst) { for (const m of s.men) if (s.hitAgo > MEDIC.calm) m.hp = Math.min(m.max, m.hp + medicOf(s).heal / 2 * dt); continue; } // then they see to themselves
    const more = Math.min(worst.max - worst.hp, medicOf(s).heal * paceOf(s) * dt);
    worst.hp += more; worst.cared = battle.time + .3; worst.carer = s.id;
    earn(s, more / worst.max * prize(worst.squad) / worst.squad.size * MEDIC.worth);
    s.tends = { x: worst.x, y: worst.y, m: worst }; kneelTo(s, worst);
  }
}
function kneelTo(s, p) { for (const m of s.men) if (!m.target && !m.rival) { m.yaw += turnBy(m.yaw, angleTo(m, p)) * .2; m.pose = POSE_KNEEL; } }

/* ---------- the picture ---------- */
const AID_GREEN = rgb(72, 158, 84);
function aidCross(x, y, grow = 0) { // white on a dark edge, a green heart
  flat(x - 2 - grow, y - 4 - grow, 5 + grow * 2, 9 + grow * 2, INK); flat(x - 4 - grow, y - 2 - grow, 9 + grow * 2, 5 + grow * 2, INK);
  flat(x - 1 - grow, y - 3 - grow, 3 + grow * 2, 7 + grow * 2, WHITE); flat(x - 3 - grow, y - 1 - grow, 7 + grow * 2, 3 + grow * 2, WHITE); flat(x - grow, y - 2 - grow, 1 + grow * 2, 5 + grow * 2, AID_GREEN); flat(x - 2 - grow, y - grow, 5 + grow * 2, 1 + grow * 2, AID_GREEN);
}
function drawAid(left, top) {
  for (const s of squads) if (s.tends && s.men.length && shown(s)) { // a small cross rises from whoever is being helped
    const p = project(s.tends.x, s.tends.y, s.tends.m ? 2.2 : .8), t = STILL ? .4 : (clock * .8 + s.id * .3) % 1;
    aidCross(Math.round(p.sx) - left, Math.round(p.sy) - top - Math.round(t * 9));
    if (s.saves) { const q = 1 - s.saves.left / medicOf(s).carry, x = Math.round(p.sx) - left - 8, y = Math.round(p.sy) - top + 9; flat(x - 1, y - 1, 18, 4, INK); flat(x, y, Math.round(16 * q), 2, WHITE); }
  }
  for (const m of men) if (m.raised && battle.time - m.raised < 1.4 && shown(m.squad)) { const p = project(m.x, m.y, 2.6), t = battle.time - m.raised; aidCross(Math.round(p.sx) - left, Math.round(p.sy) - top - (STILL ? 8 : Math.round(t * 12)), 1); }
}

/* ---------- the computer ---------- */
const hurtMen = s => s.size - s.men.length + s.men.filter(m => m.hp < 60).length * .6;
function robotAid(own, foes, want) { // one team once there is a line that bleeds
  const line = own.filter(s => !armored(s) && s.type !== 'medic');
  if (line.length < 4 || battle.time < 150 || own.some(s => s.type === 'medic') || line.reduce((a, s) => a + hurtMen(s), 0) < 3) return want;
  const t = own[0].team, had = battle.aid = battle.aid || [0, 0];
  return battle.time < had[t] ? want : 'medic';
}
const medicMade = t => { battle.aid[t] = battle.time + 140; };
function robotMedic(s, own, foes) { // true when there is nothing else to decide: they never go for flags
  if (s.type !== 'medic') return false;
  const near = foes.filter(o => !o.ghost && Math.hypot(o.x - s.x, o.y - s.y) < 9), line = own.filter(o => o !== s && patientOk(s, o) && !rear(o.type) && o.state !== 'retreat' && !atBase(o));
  if (near.length && !line.some(o => Math.hypot(o.x - s.x, o.y - s.y) < 9)) { if (!atBase(s)) orderRetreat(s); return true; }
  if (atBase(s) && s.men.length < s.size) return true;
  if (s.saves || (s.state === 'move' && battle.time - (s.movedAt || 0) < 7)) return true;
  let best = null, top = -1e9;
  for (const o of line) {
    const v = hurtMen(o) * 1.6 + line.filter(q => q !== o && Math.hypot(q.x - o.x, q.y - o.y) < 8).length * 1.2 - Math.hypot(o.x - s.x, o.y - s.y) * .11 - (o.state === 'move' ? 1 : 0);
    if (v > top) { top = v; best = o; }
  }
  if (!best) return true;
  const home = chart.front[s.team], x = clamp(best.x - Math.cos(home) * 3.5, -32, 32), y = clamp(best.y - Math.sin(home) * 3.5, -32, 32);
  if (Math.hypot(x - s.x, y - s.y) > (s.tends ? 7 : 5.5)) { s.movedAt = battle.time; sendTo(s, x, y, angleTo(s, best)); }
  return true;
}
