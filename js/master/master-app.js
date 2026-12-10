// Avvio della modalità master: Home -> Sala d'attesa -> Partita.

import { Host, loadSavedRoom } from '../net/host.js';
import { peerAvailable } from '../net/peer-common.js';
import { parsePeerServer, formatPeerServer } from '../net/room-code.js';
import { local, KEYS } from '../platform/storage.js';
import { keepAwake, onWakeLockChange } from '../platform/wake-lock.js';
import { renderHome } from './home.js';
import { mountLobby } from './lobby.js';
import { mountGame } from './game.js';
import { createShow } from './show.js';
import { errorText } from '../ui/messages.js';
import { esc } from '../ui/dom.js';

export function startMaster(root, { debug }) {
  if (!peerAvailable()) return renderFatal(root, 'browser-incompatible');

  let host = null;
  let update = () => {};
  const show = createShow();
  // Una schermata alla volta: quella nuova toglie gestori e timer della vecchia
  // (senza, dalla seconda partita i tasti scattavano due volte e i timer si sovrapponevano)
  let screenAbort = null;
  function freshScreen() {
    if (screenAbort) screenAbort.abort();
    screenAbort = new AbortController();
    return screenAbort.signal;
  }
  // Voce e audio si sbloccano solo dentro un tocco (Safari, Chrome)
  root.addEventListener('pointerdown', () => show.unlock());

  function showHome() {
    renderHome(root, {
      signal: freshScreen(),
      saved: loadSavedRoom(),
      peerServerText: formatPeerServer(local.get(KEYS.peerServer)),
      onNew: () => openRoom(null),
      onResume: () => openRoom(loadSavedRoom()),
      onSaveServer: (text) => {
        if (!text.trim()) {
          local.remove(KEYS.peerServer);
          return true;
        }
        const ps = parsePeerServer(text);
        if (!ps) return false;
        local.set(KEYS.peerServer, ps);
        return true;
      },
    });
  }

  function openRoom(saved) {
    keepAwake(); // dentro il tocco dell'utente
    show.unlock();
    if (saved) {
      host = new Host({
        roomCode: saved.roomCode,
        peerServer: saved.peerServer,
        roster: saved.roster,
        game: saved.game,
        photos: saved.photos,
        timer: saved.timer || null,
        resuming: true,
        onChange: () => update(),
      });
    } else {
      const prev = loadSavedRoom();
      if (prev) local.remove(KEYS.room(prev.roomCode));
      host = new Host({ peerServer: local.get(KEYS.peerServer), onChange: () => update() });
    }
    show.setRoom(host.roomCode);
    const opts = {
      debug,
      show,
      onClose: () => {
        show.stop();
        host.close({ forget: true });
        host = null;
        update = () => {};
        showHome();
      },
    };
    // Sala d'attesa o partita, secondo lo stato del master
    let mounted = null;
    let screenUpdate = () => {};
    update = () => {
      if (!host) return;
      const want = host.game ? 'game' : 'lobby';
      if (want !== mounted) {
        mounted = want;
        const o = { ...opts, signal: freshScreen() };
        screenUpdate = want === 'game' ? mountGame(root, host, o) : mountLobby(root, host, o);
      } else {
        screenUpdate();
      }
    };
    host.start();
    update();
  }

  onWakeLockChange(() => update());
  showHome();
}

function renderFatal(root, code) {
  const e = errorText(code);
  root.innerHTML = `<section class="fatal"><h1>${esc(e.title)}</h1><p>${esc(e.text)}</p></section>`;
}
