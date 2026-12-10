// La Torre di Pietre: un piano alla volta, ogni piano vale una parte del premio.
// A ogni piano ognuno posa in segreto la pietra "con cura" o "facendola tremare";
// il rischio di crollo cresce con i piani e con i tremori. Lo schermo dice solo quanti
// tremori (come il Forziere). Se la torre regge, il gruppo vota: salire ancora o incassare.
// Crollo = niente monete. Traccia finale: tremori per piano (anonimi) e chi voleva salire.

import { MISSIONS } from '../../config/missions.js';
import { REJECT, check } from '../errors.js';
import { aliveIdList, setTimer, clearTimer, mData } from './common.js';

const C = MISSIONS.tower;
export const STONE = Object.freeze({ CARE: 'care', SHAKE: 'shake' });

export const riskFor = (floor, shakes) => Math.min(C.maxRisk, C.baseRisk + C.riskPerFloor * floor + C.riskPerShake * shakes);

// Tutte le pietre posate (chi non ha scelto posa con cura): la torre regge o crolla
function settle(s, rng) {
  const d = mData(s);
  const shakes = d.players.filter((id) => d.stones[id] === STONE.SHAKE).length;
  const risk = riskFor(d.floor, shakes);
  const fell = rng.next() < risk;
  d.rounds.push({ shakes, risk: Math.round(risk * 100), fell, climbIds: [], stayIds: [] });
  if (fell) d.fell = true;
  else d.floor++;
  d.stones = {};
  d.sub = 'shown';
  clearTimer(s);
}

// Fine del voto: salire (maggioranza dei votanti) o incassare (anche in parità)
function decide(s) {
  const d = mData(s);
  const round = d.rounds[d.rounds.length - 1];
  round.climbIds = d.players.filter((id) => d.climb[id] === true);
  round.stayIds = d.players.filter((id) => d.climb[id] === false);
  d.climb = {};
  if (round.climbIds.length > round.stayIds.length) {
    d.sub = 'build';
    setTimer(s, C.buildMs);
    return false;
  }
  return true;
}

function startDecision(s) {
  const d = mData(s);
  // Torre crollata o finita: si chiude il gioco
  if (d.fell || d.floor >= C.floors) return true;
  d.sub = 'decide';
  setTimer(s, C.decideMs);
  return false;
}

export default {
  id: 'tower',

  setup(s) {
    return { players: aliveIdList(s), floor: 0, sub: 'build', stones: {}, climb: {}, rounds: [], fell: false };
  },

  start(s) {
    setTimer(s, C.buildMs);
  },

  // payload: { stone: 'care' | 'shake' } mentre si costruisce, { climb: true | false } al voto
  input(s, p, payload, rng) {
    const d = mData(s);
    check(d.players.includes(p.id), REJECT.NOT_ALLOWED);
    if (d.sub === 'build') {
      check(payload.stone === STONE.CARE || payload.stone === STONE.SHAKE, REJECT.INVALID_PAYLOAD);
      check(d.stones[p.id] === undefined, REJECT.ALREADY_DONE);
      d.stones[p.id] = payload.stone;
      if (d.players.every((id) => d.stones[id] !== undefined)) settle(s, rng);
      return false;
    }
    check(d.sub === 'decide', REJECT.WRONG_PHASE);
    check(typeof payload.climb === 'boolean', REJECT.INVALID_PAYLOAD);
    check(d.climb[p.id] === undefined, REJECT.ALREADY_DONE);
    d.climb[p.id] = payload.climb;
    return d.players.every((id) => d.climb[id] !== undefined) ? decide(s) : false;
  },

  // "Avanti" o tempo scaduto: pietre posate -> esito del piano -> voto -> piano dopo o fine
  advance(s, rng) {
    const d = mData(s);
    if (d.sub === 'build') {
      settle(s, rng);
      return false;
    }
    if (d.sub === 'shown') return startDecision(s);
    return decide(s);
  },

  result(s) {
    const d = mData(s);
    const coins = d.fell ? 0 : Math.round((s.phaseData.value * d.floor) / C.floors);
    return {
      success: !d.fell && d.floor > 0,
      coins,
      detail: { floor: d.floor, floors: C.floors, fell: d.fell, rounds: structuredClone(d.rounds) },
    };
  },

  masterView(s) {
    const d = mData(s);
    const last = d.rounds[d.rounds.length - 1];
    return {
      sub: d.sub,
      floor: d.floor,
      floors: C.floors,
      fell: d.fell,
      last: last ? { shakes: last.shakes, fell: last.fell } : null,
      // Rischio del prossimo piano senza tremori (per decidere se salire)
      nextRisk: Math.round(riskFor(d.floor, 0) * 100),
      placedCount: d.players.filter((id) => d.stones[id] !== undefined).length,
      decidedCount: d.players.filter((id) => d.climb[id] !== undefined).length,
      playerCount: d.players.length,
    };
  },

  playerView(s, p) {
    const d = mData(s);
    const plays = d.players.includes(p.id);
    const playing = s.phaseData.stage === 'play' && plays;
    const last = d.rounds[d.rounds.length - 1];
    return {
      sub: d.sub,
      floor: d.floor,
      floors: C.floors,
      fell: d.fell,
      last: last ? { shakes: last.shakes, fell: last.fell } : null,
      plays,
      canPlace: playing && d.sub === 'build' && d.stones[p.id] === undefined,
      myStone: d.stones[p.id] ?? null,
      canDecide: playing && d.sub === 'decide' && d.climb[p.id] === undefined,
      myClimb: d.climb[p.id] ?? null,
    };
  },
};
