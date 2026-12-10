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
