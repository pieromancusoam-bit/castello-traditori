// Sala d'attesa del master: QR, codice stanza, elenco live dei telefoni collegati.

import { esc, on } from '../ui/dom.js';
import { qrSvg } from '../ui/qr.js';
import { errorText } from '../ui/messages.js';
import { wakeLockStatus } from '../platform/wake-lock.js';
import { GAME } from '../config/game-config.js';
import { loadChoices, saveChoices, resetChoices, settingsPanelHtml, readSettingsForm, settingsSummary } from './settings.js';
import { choicesToSettings } from './settings-map.js';
import { openAudioPanel } from './audio-panel.js';
import { avatarSvg } from '../ui/heraldry.js';
import { openRulesIntro } from './rules-intro.js';
import { resolveSettings } from '../engine/state.js';

const STATUS_LABEL = {
  opening: 'Apro il castello…',
  open: 'Castello aperto',
  reopening: 'Riapro il castello…',
  'signal-lost': 'Servizio di aggancio perso',
  error: 'Problema',
};

// Monta la schermata e restituisce la funzione che la aggiorna
export function mountLobby(root, host, { debug, onClose, show, signal }) {
  show.toLobby();
  root.innerHTML = `
    <section class="master-lobby">
      <div class="lobby-join">
        <div class="qr" aria-hidden="false"></div>
        <p class="room-label">Codice stanza</p>
        <p class="room-code"></p>
        <p class="join-url"></p>
      </div>
      <div class="lobby-side">
        <div class="status-line" aria-live="polite"></div>
        <h2 class="players-title"></h2>
        <ul class="players"></ul>
        <div class="settings-line">
          <span class="settings-summary"></span>
          <button class="btn btn-small btn-secondary" data-act="settings">Impostazioni partita</button>
        </div>
        <button class="btn btn-primary btn-start" data-act="start"></button>
        <div class="lobby-footer">
          <span class="wake"></span>
          <button class="btn btn-small btn-ghost" data-act="retry" hidden>Riprova</button>
          <button class="btn btn-small btn-ghost" data-act="audio">Audio</button>
          <button class="btn btn-small btn-ghost" data-act="close">Chiudi stanza</button>
        </div>
      </div>
      <div class="settings-overlay" hidden></div>
      ${debug ? '<pre class="debug-panel"></pre>' : ''}
    </section>`;

  const el = (s) => root.querySelector(s);
  const lo = { signal }; // gestori tolti quando la sala d'attesa lascia il posto alla partita
  let shownUrl = null;
  let choices = loadChoices();

  // ---- Impostazioni partita: pannello sopra la sala d'attesa ----
  const overlay = el('.settings-overlay');
  function openSettings() {
    overlay.innerHTML = settingsPanelHtml(choices, host.publicPlayers().length);
    overlay.hidden = false;
  }
  on(root, '[data-act="settings"]', 'click', openSettings, lo);
  on(root, '[data-act="settings-reset"]', 'click', () => {
    choices = resetChoices();
    openSettings();
    update();
  }, lo);
  root.addEventListener('submit', (e) => {
    if (!e.target.matches('[data-act="settings-form"]')) return;
    e.preventDefault();
    choices = readSettingsForm(e.target);
    saveChoices(choices);
    overlay.hidden = true;
    update();
  }, lo);

  on(root, '[data-act="retry"]', 'click', () => host.retryNow(), lo);
  on(root, '[data-act="audio"]', 'click', () => openAudioPanel(show), lo);
  on(root, '[data-act="remove"]', 'click', (e, btn) => {
    const p = host.publicPlayers().find((x) => x.id === btn.dataset.id);
    if (p && confirm(`Togliere ${p.name} dalla stanza?`)) host.removePlayer(p.id);
  }, lo);
  on(root, '[data-act="start"]', 'click', () => {
    const off = host.publicPlayers().filter((p) => !p.connected).length;
    if (off && !confirm(`${off} giocatori risultano disconnessi. Iniziare lo stesso?`)) return;
    // Prima la spiegazione delle regole (si può saltare), poi la partita
    const settings = choicesToSettings(choices);
    if (closeRules) return; // regole già aperte: mai due spiegazioni una sopra l'altra
    closeRules = openRulesIntro(show, resolveSettings(Math.max(GAME.minPlayers, host.publicPlayers().length), settings), (start) => {
      closeRules = null;
      if (start && host.canStart) host.startGame(settings);
    });
  }, lo);
  // La sala d'attesa lascia il posto (partita iniziata, stanza chiusa): via anche le regole
  let closeRules = null;
  signal?.addEventListener('abort', () => closeRules && closeRules());
  on(root, '[data-act="close"]', 'click', () => {
    if (confirm('Chiudere la stanza? I telefoni collegati verranno scollegati.')) onClose();
  }, lo);

  function update() {
    const url = host.joinUrl;
    if (url !== shownUrl) {
      shownUrl = url;
      el('.qr').innerHTML = qrSvg(url);
      el('.room-code').textContent = host.roomCode;
      el('.join-url').textContent = url.replace(/^https?:\/\//, '');
    }

    const err = host.errorCode && host.status !== 'open' ? errorText(host.errorCode) : null;
    el('.status-line').className = `status-line status-${host.status}`;
    el('.status-line').innerHTML = `<strong>${esc(STATUS_LABEL[host.status] || host.status)}</strong>` +
      (err ? `<span>${esc(err.text)}</span>` : '');
    el('[data-act="retry"]').hidden = host.status === 'open' || host.status === 'opening';

    const players = host.publicPlayers();
    const online = players.filter((p) => p.connected).length;
    el('.players-title').textContent = players.length
      ? `${online} ${online === 1 ? 'collegato' : 'collegati'} su ${players.length}`
      : 'In attesa dei giocatori…';
    el('.players').innerHTML = players.map((p) => `
      <li class="player ${p.connected ? 'is-on' : 'is-off'} ${p.wavedRecently ? 'is-waving' : ''}">
        <span class="dot" aria-hidden="true"></span>
        <span class="thumb">${host.photoOf(p.id) ? `<img src="${esc(host.photoOf(p.id))}" alt="">` : avatarSvg(p.avatar) || ''}</span>
        <span class="name">${esc(p.name)}</span>
        <span class="state">${p.wavedRecently ? 'saluta!' : p.connected ? 'collegato' : 'disconnesso'}</span>
        ${p.connected ? '' : `<button class="btn btn-small btn-ghost btn-remove" data-act="remove" data-id="${esc(p.id)}">Rimuovi</button>`}
      </li>`).join('');

    el('.settings-summary').textContent = settingsSummary(choices);
    const start = el('[data-act="start"]');
    start.disabled = !host.canStart;
    start.textContent = host.canStart
      ? 'Inizia la partita'
      : `Servono almeno ${GAME.minPlayers} giocatori`;

    const wl = wakeLockStatus();
    el('.wake').textContent = wl === 'active' ? 'Schermo sempre acceso' : wl === 'unsupported' ? 'Schermo: blocco non supportato' : 'Schermo: blocco non attivo';

    // Pannello di debug: solo sul master, mai sui telefoni
    const dbg = el('.debug-panel');
    if (dbg) dbg.textContent = JSON.stringify({ status: host.status, errorCode: host.errorCode, roster: host.roster }, null, 2);
  }

  update();
  return update;
}
