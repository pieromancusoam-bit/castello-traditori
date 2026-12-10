// La Sentinella: sui telefoni passano in fretta stemmi e teschi, uguali per tutti.
// Si toccano solo gli stemmi. Il telefono tiene il tempo da sé (come le Torce) e alla fine
// manda quali apparizioni ha toccato. Conta la precisione media del gruppo:
// giusto = stemma toccato o teschio lasciato stare. Chi non manda nulla non ha toccato niente.
// Traccia: per ognuno teschi toccati e stemmi mancati. I Traditori possono sbagliare apposta.

import { MISSIONS } from '../../config/missions.js';
import { REJECT, check } from '../errors.js';
import { aliveIdList, setTimer, clearTimer, mData, isObj } from './common.js';

const C = MISSIONS.sentinel;

// Durata della sequenza sul telefono, conto alla rovescia compreso
export const runMs = () => C.countdownMs + C.items * (C.showMs + C.gapMs);

// Sequenza: 1 = stemma, 0 = teschio; almeno due teschi e due stemmi
function makeSeq(rng) {
  for (;;) {
    const seq = Array.from({ length: C.items }, () => (rng.next() < C.crestShare ? 1 : 0));
    const crests = seq.filter((x) => x === 1).length;
    if (crests >= 2 && C.items - crests >= 2) return seq;
  }
}

// Esito di un giocatore: giusti, teschi toccati, stemmi mancati
export function scoreOf(seq, taps) {
  const hit = new Set(taps || []);
  let correct = 0;
  let wrong = 0;
  let missed = 0;
  seq.forEach((crest, i) => {
    const tapped = hit.has(i);
    if (crest ? tapped : !tapped) correct++;
    if (!crest && tapped) wrong++;
    if (crest && !tapped) missed++;
  });
  return { correct, wrong, missed, pct: Math.round((correct / seq.length) * 100) };
}

export default {
  id: 'sentinel',

  setup(s, rng) {
    return { players: aliveIdList(s), seq: makeSeq(rng), taps: {} };
  },

  start(s) {
    setTimer(s, runMs() + C.slackMs);
  },

  // payload: { taps: [indici delle apparizioni toccate] }
  input(s, p, payload) {
    const d = mData(s);
    check(d.players.includes(p.id), REJECT.NOT_ALLOWED);
    check(isObj(payload) && Array.isArray(payload.taps) && payload.taps.length <= d.seq.length, REJECT.INVALID_PAYLOAD);
    check(payload.taps.every((i) => Number.isInteger(i) && i >= 0 && i < d.seq.length), REJECT.INVALID_PAYLOAD);
    check(new Set(payload.taps).size === payload.taps.length, REJECT.INVALID_PAYLOAD);
    check(d.taps[p.id] === undefined, REJECT.ALREADY_DONE);
    d.taps[p.id] = [...payload.taps].sort((a, b) => a - b);
    return d.players.every((id) => d.taps[id] !== undefined);
  },

  // Tempo scaduto o "Avanti": si chiude, chi non ha mandato nulla non ha toccato niente
  advance(s) {
    clearTimer(s);
    return true;
  },

  result(s) {
    const d = mData(s);
    const ranking = d.players.map((id) => ({ id, ...scoreOf(d.seq, d.taps[id]), sent: d.taps[id] !== undefined }))
      .sort((a, b) => b.pct - a.pct);
    const avg = ranking.length ? ranking.reduce((n, x) => n + x.correct, 0) / (ranking.length * d.seq.length) : 0;
    const value = s.phaseData.value;
    const coins = avg >= C.fullFrom ? value : avg >= C.halfFrom ? Math.round(value / 2) : 0;
    return {
      success: coins > 0,
      coins,
      detail: { avgPct: Math.round(avg * 100), fullPct: Math.round(C.fullFrom * 100), halfPct: Math.round(C.halfFrom * 100), ranking },
    };
  },

  masterView(s) {
    const d = mData(s);
    return {
      items: d.seq.length,
      fullPct: Math.round(C.fullFrom * 100),
      halfPct: Math.round(C.halfFrom * 100),
      sentCount: d.players.filter((id) => d.taps[id] !== undefined).length,
      playerCount: d.players.length,
    };
  },

  playerView(s, p) {
    const d = mData(s);
    const plays = d.players.includes(p.id);
    return {
      plays,
      // La sequenza è la stessa per tutti: non è un segreto
      seq: [...d.seq],
      canPlay: s.phaseData.stage === 'play' && plays && d.taps[p.id] === undefined,
      sent: d.taps[p.id] !== undefined,
      showMs: C.showMs,
      gapMs: C.gapMs,
      countdownMs: C.countdownMs,
    };
  },
};
