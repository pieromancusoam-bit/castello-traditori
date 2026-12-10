// Il Passaparola: una catena di giocatori (estratta senza guardare i ruoli).
// Il primo vede una parola segreta e scrive un indizio di una parola sola; ognuno dopo
// vede solo l'indizio precedente e ne scrive un altro. Chi è fuori dalla catena vede
// l'ultimo indizio e sceglie la parola tra sei della stessa famiglia.
// Durante il gioco nessuno vede gli indizi altrui (lo schermo dice solo chi sta scrivendo);
// alla fine si vede tutta la catena con i nomi. I Traditori possono sviare con indizi storti.

import { MISSIONS, WHISPER_WORDS } from '../../config/missions.js';
import { REJECT, check } from '../errors.js';
import { aliveIdList, setTimer, clearTimer, mData, isObj } from './common.js';

const C = MISSIONS.whisper;

// Lunghezza della catena: almeno 2 a indovinare, al massimo chainMax nella catena
export const chainLength = (n) => Math.max(1, Math.min(C.chainMax, n - 2));

// Per confrontare parole: minuscole, senza accenti
const plain = (w) => w.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
// Una parola sola: solo lettere (anche accentate)
export const isClue = (w) => typeof w === 'string' && new RegExp(`^\\p{L}{1,${C.clueMaxChars}}$`, 'u').test(w);

function nextWriter(s) {
  const d = mData(s);
  d.at++;
  if (d.at < d.chain.length) {
    setTimer(s, C.writeMs);
    return false;
  }
  d.sub = 'guess';
  setTimer(s, C.guessMs);
  return false;
}

// La parola scelta da più indovini (null in parità o se nessuno ha scelto)
function groupPick(d) {
  const counts = {};
  for (const id of d.guessers) if (d.picks[id] !== undefined) counts[d.picks[id]] = (counts[d.picks[id]] || 0) + 1;
  const max = Math.max(0, ...Object.values(counts));
  const top = Object.keys(counts).filter((k) => counts[k] === max);
  return max > 0 && top.length === 1 ? d.options[Number(top[0])] : null;
}

export default {
  id: 'whisper',

  setup(s, rng) {
    const players = aliveIdList(s);
    const shuffled = rng.shuffle([...players]);
    const n = chainLength(players.length);
    const family = WHISPER_WORDS[rng.int(WHISPER_WORDS.length)];
    const options = rng.shuffle([...family]).slice(0, C.options);
    const word = options[rng.int(options.length)];
    return {
      players,
      chain: shuffled.slice(0, n),
      guessers: players.filter((id) => !shuffled.slice(0, n).includes(id)),
      word,
      options,
      clues: [],
      at: 0,
      sub: 'write',
      picks: {},
    };
  },

  start(s) {
    setTimer(s, C.writeMs);
  },

  // payload: { clue: 'Parola' } per chi scrive, { pick: indice } per chi indovina
  input(s, p, payload) {
    const d = mData(s);
    check(isObj(payload), REJECT.INVALID_PAYLOAD);
    if (d.sub === 'write') {
      check(d.chain[d.at] === p.id, REJECT.NOT_ALLOWED);
      const clue = typeof payload.clue === 'string' ? payload.clue.trim() : null;
      check(isClue(clue), REJECT.INVALID_PAYLOAD);
      // Solo il primo conosce la parola: a lui non si permette di scriverla
      // (agli altri no, altrimenti il rifiuto la rivelerebbe)
      check(d.at > 0 || !plain(clue).includes(plain(d.word)), REJECT.INVALID_PAYLOAD);
      d.clues[d.at] = clue;
      return nextWriter(s);
    }
    check(d.guessers.includes(p.id), REJECT.NOT_ALLOWED);
    check(Number.isInteger(payload.pick) && payload.pick >= 0 && payload.pick < d.options.length, REJECT.INVALID_PAYLOAD);
    check(d.picks[p.id] === undefined, REJECT.ALREADY_DONE);
    d.picks[p.id] = payload.pick;
    return d.guessers.every((id) => d.picks[id] !== undefined);
  },

  // "Avanti" o tempo scaduto: chi sta scrivendo passa un indizio vuoto; poi si chiude
  advance(s) {
    const d = mData(s);
    if (d.sub === 'write') {
      d.clues[d.at] = null;
      return nextWriter(s);
    }
    clearTimer(s);
    return true;
  },

  result(s) {
    const d = mData(s);
    const group = groupPick(d);
    const success = group === d.word;
    return {
      success,
      coins: success ? s.phaseData.value : 0,
      detail: {
        word: d.word,
        groupWord: group,
        links: d.chain.map((id, i) => ({ id, clue: d.clues[i] ?? null })),
        guessed: d.guessers.map((id) => ({ id, word: d.picks[id] === undefined ? null : d.options[d.picks[id]] })),
      },
    };
  },

  masterView(s) {
    const d = mData(s);
    return {
      sub: d.sub,
      at: d.at,
      chainIds: [...d.chain],
      writerId: d.sub === 'write' ? d.chain[d.at] : null,
      options: d.sub === 'guess' ? [...d.options] : null,
      guessedCount: d.guessers.filter((id) => d.picks[id] !== undefined).length,
      guesserCount: d.guessers.length,
    };
  },

  playerView(s, p) {
    const d = mData(s);
    const playing = s.phaseData.stage === 'play';
    const myIndex = d.chain.indexOf(p.id);
    const myTurn = playing && d.sub === 'write' && myIndex === d.at;
    const guesser = d.guessers.includes(p.id);
    const last = d.clues[d.chain.length - 1] ?? null;
    return {
      sub: d.sub,
      // "index" cambia a ogni anello: il telefono riparte con il campo vuoto
      index: d.at,
      chainLength: d.chain.length,
      writerId: d.sub === 'write' ? d.chain[d.at] : null,
      inChain: myIndex >= 0,
      myPlace: myIndex >= 0 ? myIndex + 1 : null,
      guesser,
      myTurn,
      // Il primo vede la parola, gli altri solo l'indizio di chi li precede
      secret: myTurn && myIndex === 0 ? d.word : null,
      seen: myTurn && myIndex > 0 ? d.clues[myIndex - 1] ?? null : null,
      myClue: myIndex >= 0 && myIndex < d.at ? d.clues[myIndex] ?? null : null,
      wrote: myIndex >= 0 && myIndex < d.at,
      lastClue: guesser && d.sub === 'guess' ? last : null,
      options: guesser && d.sub === 'guess' ? [...d.options] : null,
      canPick: playing && guesser && d.sub === 'guess' && d.picks[p.id] === undefined,
      myPick: guesser && d.picks[p.id] !== undefined ? d.options[d.picks[p.id]] : null,
      maxChars: C.clueMaxChars,
    };
  },
};
