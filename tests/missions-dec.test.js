// Giochi aggiunti dopo la prova di dicembre: La Mappa del Tesoro, La Torre di Pietre,
// Il Passaparola, La Sentinella.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REJECT } from '../js/engine/reducer.js';
import { A } from '../js/engine/actions.js';
import { viewFor, viewForMaster } from '../js/engine/view.js';
import { MISSIONS } from '../js/config/missions.js';
import { GAME } from '../js/config/game-config.js';
import { newGame, withRoles, ok, rejected, advance, seeRoles } from './helpers.js';
import { parseCell } from '../js/engine/missions/map.js';

const V = GAME.missionBaseValue;
const input = (s, playerId, payload) => ok(s, { type: A.MISSION_INPUT, playerId, payload });
const expire = (s) => ok(s, { type: A.TIMER_EXPIRED, payload: { key: s.phaseData.timer.key } });
// p1 Traditore; partita con un solo gioco al giorno, il gioco scelto, già in corso
function playing(n, id) {
  const s = seeRoles(withRoles(newGame(n, 1, { missions: true, missionsPerDay: 1 }), ['p1']));
  s.missionBag = [id];
  return advance(advance(s));
}

// ---------------- La Mappa del Tesoro ----------------

// Caselle che un indizio esclude (per controllare che quelli veri non escludano il tesoro)
function allowed(clue, cell) {
  const { r, c } = parseCell(cell);
  let m = clue.match(/non è nella riga ([A-D])/);
  if (m) return 'ABCD'[r] !== m[1];
  m = clue.match(/non è nella colonna (\d)/);
  if (m) return c + 1 !== Number(m[1]);
  m = clue.match(/metà (sinistra|destra|alta|bassa)/);
  if (m) return { sinistra: c < 2, destra: c >= 2, alta: r < 2, bassa: r >= 2 }[m[1]];
  throw new Error(`indizio sconosciuto: ${clue}`);
}

test('Mappa: i Leali hanno indizi veri, i Traditori falsi (e lo sanno); il tesoro non esce durante il gioco', () => {
  for (let n = 5; n <= 16; n++) {
    const s = playing(n, 'map');
    const { treasure } = s.phaseData.data;
    for (const pid of s.order) {
      const m = viewFor(s, pid).step.mission;
      assert.equal(m.fake, pid === 'p1', pid);
      assert.equal(allowed(m.clue, treasure), pid !== 'p1', `${pid}: ${m.clue}`);
      assert.ok(!JSON.stringify(viewFor(s, pid)).includes(`"${treasure}"`), 'il tesoro non arriva ai telefoni');
    }
    assert.ok(!JSON.stringify(viewForMaster(s)).includes(`"${treasure}"`), 'né allo schermo');
  }
});

test('Mappa: vale la casella della maggioranza; accanto vale metà, parità niente', () => {
  const near = (cell) => {
    const { r, c } = parseCell(cell);
    const r2 = r === 0 ? 1 : r - 1;
    return `${'ABCD'[r2]}${c + 1}`;
  };
  const far = (cell) => {
    const { r, c } = parseCell(cell);
    return `${'ABCD'[(r + 2) % 4]}${((c + 2) % 4) + 1}`;
  };
  const play = (cells) => {
    let s = playing(5, 'map');
    const t = s.phaseData.data.treasure;
    cells(t).forEach((cell, i) => { s = input(s, `p${i + 1}`, { cell }); });
    return s;
  };
  let s = play((t) => [t, t, t, far(t), near(t)]);
  assert.equal(s.phaseData.stage, 'result');
  assert.equal(s.phaseData.result.coins, V);
  assert.equal(s.phaseData.result.detail.outcome, 'found');
  assert.deepEqual(s.phaseData.result.detail.cells[3], { id: 'p4', cell: far(s.phaseData.data.treasure) });

  s = play((t) => [near(t), near(t), near(t), t, far(t)]);
  assert.equal(s.phaseData.result.detail.outcome, 'near');
  assert.equal(s.phaseData.result.coins, Math.round(V * MISSIONS.map.nearShare));

  s = play((t) => [t, t, far(t), far(t), near(t)]);
  assert.equal(s.phaseData.result.detail.outcome, 'none', 'parità tra le più votate');
  assert.equal(s.phaseData.result.coins, 0);

  s = play((t) => [far(t), far(t), far(t), t, t]);
  assert.equal(s.phaseData.result.detail.outcome, 'miss');
  assert.equal(s.phaseData.result.coins, 0);
});

test('Mappa: un voto solo, caselle valide, a tempo scaduto si chiude', () => {
  let s = playing(5, 'map');
  assert.equal(rejected(s, { type: A.MISSION_INPUT, playerId: 'p2', payload: { cell: 'E1' } }), REJECT.INVALID_PAYLOAD);
  assert.equal(rejected(s, { type: A.MISSION_INPUT, playerId: 'p2', payload: { cell: 'A5' } }), REJECT.INVALID_PAYLOAD);
  s = input(s, 'p2', { cell: 'A1' });
  assert.equal(rejected(s, { type: A.MISSION_INPUT, playerId: 'p2', payload: { cell: 'B1' } }), REJECT.ALREADY_DONE);
  assert.equal(viewFor(s, 'p2').step.mission.myCell, 'A1');
  assert.equal(viewForMaster(s).step.mission.votedCount, 1);
  s = expire(s);
  assert.equal(s.phaseData.stage, 'result');
  assert.equal(s.phaseData.result.detail.groupCell, 'A1');
});

// ---------------- La Torre di Pietre ----------------

import { riskFor } from '../js/engine/missions/tower.js';
const T = MISSIONS.tower;
const everyone = (s, payload) => {
  for (const id of s.phaseData.data.players) s = input(s, id, typeof payload === 'function' ? payload(id) : payload);
  return s;
};

test('Torre: il rischio cresce con i piani e con i tremori, fino a un massimo', () => {
  assert.equal(riskFor(0, 0), T.baseRisk);
  assert.ok(riskFor(2, 0) > riskFor(1, 0));
  assert.ok(Math.abs(riskFor(1, 2) - (T.baseRisk + T.riskPerFloor + 2 * T.riskPerShake)) < 1e-9);
  assert.equal(riskFor(10, 10), T.maxRisk);
});

test('Torre: tutti con cura e sempre su fino in cima; ogni piano vale la sua parte', () => {
  // Con tutti i piani "con cura" il rischio resta basso, ma può crollare: si prova su più semi
  let reached = 0;
  for (let seed = 1; seed <= 30; seed++) {
    let s = seeRoles(withRoles(newGame(5, seed, { missions: true, missionsPerDay: 1 }), ['p1']));
    s.missionBag = ['tower'];
    s = advance(advance(s));
    while (s.phaseData.stage === 'play') {
      const d = s.phaseData.data;
      if (d.sub === 'build') s = everyone(s, { stone: 'care' });
      else if (d.sub === 'shown') s = advance(s);
      else s = everyone(s, { climb: true });
    }
    const r = s.phaseData.result;
    const det = r.detail;
    assert.ok(det.rounds.every((x) => x.shakes === 0));
    if (det.fell) assert.equal(r.coins, 0);
    else {
      assert.equal(det.floor, T.floors);
      assert.equal(r.coins, V);
      reached++;
    }
  }
  assert.ok(reached > 0, 'almeno una torre arriva in cima');
});

test('Torre: lo schermo dice quanti tremori, mai chi; incassare a metà vale la parte costruita', () => {
  let s = playing(6, 'tower');
  s = input(s, 'p1', { stone: 'shake' });
  assert.equal(rejected(s, { type: A.MISSION_INPUT, playerId: 'p1', payload: { stone: 'care' } }), REJECT.ALREADY_DONE);
  assert.equal(viewFor(s, 'p1').step.mission.myStone, 'shake');
  assert.equal(viewFor(s, 'p2').step.mission.myStone, null);
  assert.equal(viewForMaster(s).step.mission.placedCount, 1);
  s = expire(s); // gli altri posano con cura
  const m = viewForMaster(s).step.mission;
  assert.equal(m.sub, 'shown');
  assert.equal(m.last.shakes, 1);
  assert.ok(!JSON.stringify(viewForMaster(s)).includes('"stones"'));
  if (m.last.fell) {
    s = advance(s);
    assert.equal(s.phaseData.result.coins, 0);
    return;
  }
  s = advance(s);
  assert.equal(s.phaseData.data.sub, 'decide');
  assert.equal(rejected(s, { type: A.MISSION_INPUT, playerId: 'p2', payload: { stone: 'care' } }), REJECT.INVALID_PAYLOAD);
  // 3 per salire, 3 per incassare: in parità si incassa
  s = everyone(s, (id) => ({ climb: ['p1', 'p2', 'p3'].includes(id) }));
  assert.equal(s.phaseData.stage, 'result');
  const det = s.phaseData.result.detail;
  assert.equal(s.phaseData.result.coins, Math.round(V / T.floors));
  assert.deepEqual(det.rounds[0].climbIds, ['p1', 'p2', 'p3']);
  assert.deepEqual(det.rounds[0].stayIds, ['p4', 'p5', 'p6']);
});

// ---------------- Il Passaparola ----------------

import { chainLength } from '../js/engine/missions/whisper.js';

test('Passaparola: almeno due indovinano, al massimo sei nella catena', () => {
  assert.equal(chainLength(5), 3);
  assert.equal(chainLength(8), 6);
  assert.equal(chainLength(16), MISSIONS.whisper.chainMax);
});

test('Passaparola: ognuno vede solo la parola o l\'indizio precedente; lo schermo non vede indizi', () => {
  let s = playing(7, 'whisper');
  const d = s.phaseData.data;
  const [a, b, c] = d.chain;
  const g = d.guessers[0];
  assert.equal(viewFor(s, a).step.mission.secret, d.word);
  for (const id of s.order.filter((x) => x !== a)) {
    assert.ok(!JSON.stringify(viewFor(s, id).step.mission).includes(`"${d.word}"`), `${id} non vede la parola`);
  }
  // Solo chi è di turno scrive; niente parola segreta né frasi
  assert.equal(rejected(s, { type: A.MISSION_INPUT, playerId: b, payload: { clue: 'Bosco' } }), REJECT.NOT_ALLOWED);
  assert.equal(rejected(s, { type: A.MISSION_INPUT, playerId: a, payload: { clue: 'due parole' } }), REJECT.INVALID_PAYLOAD);
  assert.equal(rejected(s, { type: A.MISSION_INPUT, playerId: a, payload: { clue: d.word.toUpperCase() } }), REJECT.INVALID_PAYLOAD);
  s = input(s, a, { clue: 'Bosco' });
  assert.equal(viewFor(s, b).step.mission.seen, 'Bosco');
  assert.equal(viewFor(s, c).step.mission.seen, null);
  assert.equal(viewFor(s, a).step.mission.myClue, 'Bosco');
  assert.ok(!JSON.stringify(viewForMaster(s)).includes('Bosco'), 'lo schermo non vede gli indizi');
  assert.ok(!JSON.stringify(viewFor(s, g)).includes('Bosco'), 'chi indovina non vede gli indizi di mezzo');
  s = expire(s); // b non scrive: indizio vuoto
  assert.equal(viewFor(s, c).step.mission.seen, null);
  while (s.phaseData.data.sub === 'write') s = input(s, s.phaseData.data.chain[s.phaseData.data.at], { clue: 'Ferro' });
  assert.equal(viewFor(s, g).step.mission.lastClue, 'Ferro');
  assert.equal(viewFor(s, a).step.mission.lastClue, null);
  assert.equal(viewForMaster(s).step.mission.options.length, MISSIONS.whisper.options);
});

test('Passaparola: vince la parola più scelta da chi indovina; alla fine la catena con i nomi', () => {
  const finish = (pickOf) => {
    let s = playing(10, 'whisper');
    while (s.phaseData.data.sub === 'write') s = input(s, s.phaseData.data.chain[s.phaseData.data.at], { clue: 'Fuoco' });
    const d = s.phaseData.data;
    const right = d.options.indexOf(d.word);
    d.guessers.forEach((id, i) => { if (s.phaseData.stage === 'play') s = input(s, id, { pick: pickOf(i, right) }); });
    return s;
  };
  let s = finish((i, right) => (i < 3 ? right : (right + 1) % 6)); // 10 giocatori: 6 in catena, 4 indovini, 3 giusti
  assert.equal(s.phaseData.stage, 'result');
  assert.equal(s.phaseData.result.coins, V);
  const det = s.phaseData.result.detail;
  assert.equal(det.links.length, chainLength(10));
  assert.ok(det.links.every((x) => x.clue === 'Fuoco'));
  assert.equal(det.guessed.filter((x) => x.word === det.word).length, 3);

  s = finish((i, right) => (i < 2 ? right : (right + 1) % 6)); // 2 a 2: parità
  assert.equal(s.phaseData.result.detail.groupWord, null);
  assert.equal(s.phaseData.result.coins, 0);
});

// ---------------- La Sentinella ----------------

import { scoreOf, runMs } from '../js/engine/missions/sentinel.js';
const S = MISSIONS.sentinel;

test('Sentinella: giusto è toccare uno stemma o lasciar stare un teschio', () => {
  const seq = [1, 0, 1, 1, 0];
  assert.deepEqual(scoreOf(seq, [0, 2, 3]), { correct: 5, wrong: 0, missed: 0, pct: 100 });
  assert.deepEqual(scoreOf(seq, [0, 1]), { correct: 2, wrong: 1, missed: 2, pct: 40 });
  assert.deepEqual(scoreOf(seq, undefined), { correct: 2, wrong: 0, missed: 3, pct: 40 });
});

test('Sentinella: stessa sequenza per tutti, tempo del master con margine; premio per precisione media', () => {
  let s = playing(5, 'sentinel');
  const seq = s.phaseData.data.seq;
  assert.equal(seq.length, S.items);
  for (const id of s.order) assert.deepEqual(viewFor(s, id).step.mission.seq, seq);
  assert.equal(s.phaseData.timer.ms, runMs() + S.slackMs);
  const perfect = seq.map((x, i) => i).filter((i) => seq[i] === 1);
  assert.equal(rejected(s, { type: A.MISSION_INPUT, playerId: 'p2', payload: { taps: [0, 0] } }), REJECT.INVALID_PAYLOAD);
  assert.equal(rejected(s, { type: A.MISSION_INPUT, playerId: 'p2', payload: { taps: [S.items] } }), REJECT.INVALID_PAYLOAD);
  for (const id of ['p1', 'p2', 'p3', 'p4']) s = input(s, id, { taps: perfect });
  assert.equal(viewForMaster(s).step.mission.sentCount, 4);
  assert.equal(viewFor(s, 'p1').step.mission.canPlay, false);
  // p5 non manda nulla: tocca a lui solo i teschi lasciati stare
  s = expire(s);
  const r = s.phaseData.result;
  const p5 = r.detail.ranking.find((x) => x.id === 'p5');
  assert.equal(p5.sent, false);
  assert.equal(p5.missed, perfect.length);
  const avg = (4 * S.items + (S.items - perfect.length)) / (5 * S.items);
  const expected = avg >= S.fullFrom ? V : avg >= S.halfFrom ? Math.round(V / 2) : 0;
  assert.equal(r.coins, expected);
  assert.equal(r.detail.avgPct, Math.round(avg * 100));
});
