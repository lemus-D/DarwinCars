// Candidate drift tunings. Each: tune overrides on TUNE, optional model(k, steer, rel, e, S, dt, track) -> { charge, steer, mul }
import { TUNE } from './physx.js';
import { curv } from './lib.mjs';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// asymmetric steer map: neutral = base, full into = base + rangeIn, full away = base - rangeOut; charge by time (chargeRel weight on rel)
export function asymModel(k, steer, rel, e, S, dt) {
  const frac = TUNE.driftBase + (rel >= 0 ? TUNE.driftRangeIn : TUNE.driftRangeOut) * rel;
  const charge = dt * (1 + (TUNE.driftChargeRel ?? 0.2) * rel) * S.driftRate * TUNE.driftChargeRate * (0.4 + 0.6 * e);
  const target = k.driftDir * frac;
  return { charge, steer: steer + (target - steer) * e, mul: 1 + (S.driftTurnMul - 1) * e };
}
// entry-steer scaled arc: base slides from driftBaseLo (entry 0.3) to driftBase (entry 1.0)
export function entryModel(k, steer, rel, e, S, dt) {
  const u = clamp(((k.driftEntry ?? 1) - 0.3) / 0.7, 0, 1);
  const base = TUNE.driftBaseLo + (TUNE.driftBase - TUNE.driftBaseLo) * u;
  const charge = dt * (1 + 0.2 * rel) * S.driftRate * TUNE.driftChargeRate * (0.4 + 0.6 * e);
  return { charge, steer: steer + (k.driftDir * (base + TUNE.driftRange * rel) - steer) * e, mul: 1 + (S.driftTurnMul - 1) * e };
}
// road-relative cap: the drift's yaw is limited to capMul x the yaw the road needs ahead (plus a floor), steering still adds/removes
const KC = new WeakMap();
export function capModel(k, steer, rel, e, S, dt, track) {
  let kc = KC.get(track); if (!kc) { kc = curv(track); KC.set(track, kc); }
  const look = Math.max(6, Math.round(Math.abs(k.speed) * 0.5 / 14));
  let s = 0; for (let o = 0; o < look; o++) s += kc[(k.idx + o) % track.N];
  const roadYaw = Math.max(0, s * k.driftDir) / look * Math.abs(k.speed) / 14; // rad/s the road needs, toward the drift
  const hs = 1 - TUNE.highSpeedCut * clamp((Math.abs(k.speed) - 180 * S.cls) / (220 * S.cls), 0, 1);
  const unit = S.turnRate * Math.min(1, Math.abs(k.speed) / 140) * hs * S.driftTurnMul; // yaw per unit of steer while drifting
  const neutral = clamp(TUNE.driftCapMul * roadYaw / unit, TUNE.driftCapFloor, TUNE.driftBase);
  const frac = neutral + (rel >= 0 ? TUNE.driftRangeIn : TUNE.driftRangeOut) * rel;
  const charge = dt * (1 + (TUNE.driftChargeRel ?? 0.2) * rel) * S.driftRate * TUNE.driftChargeRate * (0.4 + 0.6 * e);
  return { charge, steer: steer + (k.driftDir * Math.max(0.03, frac) - steer) * e, mul: 1 + (S.driftTurnMul - 1) * e };
}

export function asymClassModel(k, steer, rel, e, S, dt) {
  const frac = (TUNE.driftBase + (rel >= 0 ? TUNE.driftRangeIn : TUNE.driftRangeOut) * rel) * Math.pow(S.cls, -TUNE.driftClassExp);
  const charge = dt * (1 + (TUNE.driftChargeRel ?? 0.2) * rel) * S.driftRate * TUNE.driftChargeRate * (0.4 + 0.6 * e);
  return { charge, steer: steer + (k.driftDir * frac - steer) * e, mul: 1 + (S.driftTurnMul - 1) * e };
}
export const SETS = {
  CUR: { name: 'current', tune: {} },
  A: { name: 'A base.50 rng.45 grip4.5', tune: { driftBase: 0.5, driftRange: 0.45, driftGrip: 4.5 } },
  B: { name: 'B base.45 rng.40 grip4.5 chg.95', tune: { driftBase: 0.45, driftRange: 0.4, driftGrip: 4.5, driftChargeRate: 0.95 } },
  C: { name: 'C asym .42 +.55/-.32 grip4.5 chg.9 time', tune: { driftBase: 0.42, driftRangeIn: 0.55, driftRangeOut: 0.32, driftGrip: 4.5, driftChargeRate: 0.9, driftChargeRel: 0 }, model: asymModel },
  D: { name: 'D asym .40 +.55/-.30 grip4.0 chg.95 time', tune: { driftBase: 0.40, driftRangeIn: 0.55, driftRangeOut: 0.30, driftGrip: 4.0, driftChargeRate: 0.95, driftChargeRel: 0 }, model: asymModel },
  E: { name: 'E road cap 1.3x, floor .2, +.40/-.20', tune: { driftBase: 0.72, driftCapMul: 1.3, driftCapFloor: 0.2, driftRangeIn: 0.4, driftRangeOut: 0.2, driftGrip: 4.5, driftChargeRate: 0.9, driftChargeRel: 0 }, model: capModel },
  F: { name: 'F entry-scaled base .30..60 rng.40 grip4.5', tune: { driftBaseLo: 0.3, driftBase: 0.6, driftRange: 0.4, driftGrip: 4.5 }, model: entryModel },
  G: { name: 'G asym .38 +.58/-.26 grip4.0 chg.85 time', tune: { driftBase: 0.38, driftRangeIn: 0.58, driftRangeOut: 0.26, driftGrip: 4.0, driftChargeRate: 0.85, driftChargeRel: 0 }, model: asymModel },
  L: { name: 'L linear .40 rng.34 grip4.0 chg.85 (TUNE only)', tune: { driftBase: 0.40, driftRange: 0.34, driftGrip: 4.0, driftChargeRate: 0.85 } },
  L2: { name: 'L2 linear .42 rng.40 grip3.4 chg.85 (TUNE only)', tune: { driftBase: 0.42, driftRange: 0.40, driftChargeRate: 0.85 } },
  R: { name: 'R asym .35 +.50/-.32 grip3.4 chg.85 time', tune: { driftBase: 0.35, driftRangeIn: 0.50, driftRangeOut: 0.32, driftChargeRate: 0.85, driftChargeRel: 0 }, model: asymModel },
  R75: { name: 'R75 = R with current charge (rate .75, rel .2)', tune: { driftBase: 0.35, driftRangeIn: 0.50, driftRangeOut: 0.32, driftChargeRate: 0.75, driftChargeRel: 0.2 }, model: asymModel },
  R0: { name: 'R0 asym .35 +.50/-.35 grip3.4 chg.85 time', tune: { driftBase: 0.35, driftRangeIn: 0.50, driftRangeOut: 0.35, driftChargeRate: 0.85, driftChargeRel: 0 }, model: asymModel },
  R0c: { name: 'R0 + drift arc x cls^-0.35', tune: { driftBase: 0.35, driftRangeIn: 0.50, driftRangeOut: 0.35, driftChargeRate: 0.85, driftChargeRel: 0, driftClassExp: 0.35 }, model: asymClassModel },
};
export const COMBOS = {
  'shelby/zipper 100': ['shelby', 'zipper', 100],
  'shelby/zipper 200': ['shelby', 'zipper', 200],
  'ribbit/zipper 100 (light)': ['ribbit', 'zipper', 100],
  'ribbit/zipper 200 (light)': ['ribbit', 'zipper', 200],
  'rumble/tubby 100 (heavy)': ['rumble', 'tubby', 100],
  'rumble/tubby 200 (heavy)': ['rumble', 'tubby', 200],
};
