// La Mappa del Tesoro: una griglia sullo schermo, il tesoro in una casella.
// Ognuno riceve un indizio; i Traditori un indizio falso (e sanno che è falso).
// Ognuno vota una casella: vale quella della maggioranza (parità = nessuna).
// Tesoro trovato: monete piene; casella accanto (anche in diagonale): una parte.
//
// Come nella Cripta, l'indizio di un Leale non dipende dai ruoli altrui: a ognuno tocca
// un posto estratto senza guardare i ruoli, e per ogni posto ci sono versione vera e falsa.

import { MISSIONS } from '../../config/missions.js';
import { REJECT, check } from '../errors.js';
import { aliveIdList, setTimer, mData } from './common.js';
import { isTraitorRole } from '../roles.js';

const C = MISSIONS.map;
const ROWS = 'ABCDEFGH'.slice(0, C.rows);

export const cellName = (r, c) => `${ROWS[r]}${c + 1}`;
export function parseCell(cell) {
  if (typeof cell !== 'string' || cell.length !== 2) return null;
  const r = ROWS.indexOf(cell[0]);
  const c = Number(cell[1]) - 1;
  return r >= 0 && Number.isInteger(c) && c >= 0 && c < C.cols ? { r, c } : null;
}

// Indizi veri (escludono caselle senza toccare il tesoro) e falsi (escludono il tesoro)
function clueSets(tr, tc) {
  const halfCol = tc < C.cols / 2 ? 'sinistra' : 'destra';
  const halfRow = tr < C.rows / 2 ? 'alta' : 'bassa';
  const truths = [];
  for (let r = 0; r < C.rows; r++) if (r !== tr) truths.push(`Il tesoro non è nella riga ${ROWS[r]}.`);
  for (let c = 0; c < C.cols; c++) if (c !== tc) truths.push(`Il tesoro non è nella colonna ${c + 1}.`);
  truths.push(`Il tesoro è nella metà ${halfCol} della mappa.`, `Il tesoro è nella metà ${halfRow} della mappa.`);
  const lies = [
    `Il tesoro non è nella riga ${ROWS[tr]}.`,
    `Il tesoro non è nella colonna ${tc + 1}.`,
    `Il tesoro è nella metà ${halfCol === 'sinistra' ? 'destra' : 'sinistra'} della mappa.`,
    `Il tesoro è nella metà ${halfRow === 'alta' ? 'bassa' : 'alta'} della mappa.`,
  ];
  return { truths, lies };
}

// La casella della maggioranza (null in parità o senza voti)
function groupCell(d) {
  const counts = {};
  for (const id of d.players) {
    const c = d.votes[id];
    if (c) counts[c] = (counts[c] || 0) + 1;
  }
  const max = Math.max(0, ...Object.values(counts));
  const top = Object.keys(counts).filter((c) => counts[c] === max);
  return max > 0 && top.length === 1 ? top[0] : null;
}

export default {
  id: 'map',

  setup(s, rng) {
    const players = aliveIdList(s);
    const tr = rng.int(C.rows);
    const tc = rng.int(C.cols);
    const { truths, lies } = clueSets(tr, tc);
    const order = rng.shuffle(truths);
    const clues = players.map((_, k) => ({ truth: order[k % order.length], lie: lies[rng.int(lies.length)] }));
    const slots = rng.shuffle(players.map((_, k) => k));
    const slotOf = {};
    players.forEach((id, n) => { slotOf[id] = slots[n]; });
    return { players, treasure: cellName(tr, tc), clues, slotOf, votes: {} };
  },

  start(s) {
    setTimer(s, C.pickMs);
  },

  // payload: { cell: 'B3' }
  input(s, p, payload) {
    const d = mData(s);
    check(d.players.includes(p.id), REJECT.NOT_ALLOWED);
    check(parseCell(payload.cell) !== null, REJECT.INVALID_PAYLOAD);
    check(d.votes[p.id] === undefined, REJECT.ALREADY_DONE);
    d.votes[p.id] = payload.cell;
    return d.players.every((id) => d.votes[id] !== undefined);
  },

  advance() {
    return true;
  },

  result(s) {
    const d = mData(s);
    const group = groupCell(d);
    const t = parseCell(d.treasure);
    const g = group ? parseCell(group) : null;
    const dist = g ? Math.max(Math.abs(g.r - t.r), Math.abs(g.c - t.c)) : null;
    const outcome = g === null ? 'none' : dist === 0 ? 'found' : dist === 1 ? 'near' : 'miss';
    const coins = outcome === 'found' ? s.phaseData.value : outcome === 'near' ? Math.round(s.phaseData.value * C.nearShare) : 0;
    return {
      success: outcome === 'found',
      coins,
      // Tracce: la casella votata da ognuno (mai gli indizi: quelli falsi svelerebbero i Traditori)
      detail: { treasure: d.treasure, groupCell: group, outcome, rows: C.rows, cols: C.cols, cells: d.players.map((id) => ({ id, cell: d.votes[id] ?? null })) },
    };
  },

  masterView(s) {
    const d = mData(s);
    return { rows: C.rows, cols: C.cols, votedCount: d.players.filter((id) => d.votes[id] !== undefined).length, playerCount: d.players.length };
  },

  playerView(s, p) {
    const d = mData(s);
    const plays = d.players.includes(p.id);
    const clue = plays ? d.clues[d.slotOf[p.id]] : null;
    // Il Traditore sa che il suo indizio è falso
    const fake = plays && isTraitorRole(p.role);
    return {
      plays,
      clue: clue ? (fake ? clue.lie : clue.truth) : null,
      fake,
      rows: C.rows,
      cols: C.cols,
      canPick: s.phaseData.stage === 'play' && plays && d.votes[p.id] === undefined,
      myCell: d.votes[p.id] ?? null,
    };
  },
};
