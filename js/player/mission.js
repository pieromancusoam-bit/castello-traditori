// Schermate del telefono durante la missione. Il telefono vede solo le proprie scelte
// e i risultati aggregati. Oro/Piombo e il voto della prova chiedono conferma.

import { esc } from '../ui/dom.js';
import { coins, seconds, LETTERS } from '../ui/format.js';
import { MISSIONS } from '../config/missions.js';
import { symbolSvg, symbolName, sentinelSvg } from '../ui/symbols.js';

const watch = '<p class="muted">Guarda lo schermo principale.</p>';

export function missionHtml(v, ui, nameOf, confirmHtml) {
  const st = v.step;
  const def = MISSIONS[st.id];
  // Telefono con la versione vecchia in cache: non conosce il gioco nuovo
  if (!def) return '<h1>Gioco nuovo</h1><p class="big">Questo telefono ha una versione vecchia del castello.</p><p>Ricarica la pagina per giocare.</p>';
  const m = st.mission;
  const alive = v.me.status === 'alive';
  const head = `<p class="kicker">Gioco ${st.slot} di ${st.perDay}${st.double ? ' · Doppia posta' : ''}</p><h1>${esc(def.title)}</h1>`;

  if (st.stage === 'intro') {
    let mine = '';
    if (st.id === 'chest') mine = m.inGroup ? '<p class="big">Sei nel gruppo del forziere.</p>' : '<p class="big">Non sei nel gruppo: osserva bene chi sceglie.</p>';
    if (st.id === 'trial') mine = `<div class="trial-card"><h2>${esc(m.title)}</h2><p>${esc(m.text)}</p></div>`;
    if (st.id === 'messenger') mine = m.isMessenger ? '<p class="big">Sei tu il messaggero!</p>' : `<p class="big">Il messaggero è ${esc(nameOf(m.messengerId))}.</p>`;
    if (st.id === 'bridge') mine = m.inPair ? '<p class="big">Sei sul ponte!</p>' : `<p class="big">Sul ponte: ${m.pair.map((id) => esc(nameOf(id))).join(' e ')}.</p>`;
    if (st.id === 'whisper') mine = m.inChain ? `<p class="big">Sei il numero ${m.myPlace} della catena.</p>` : '<p class="big">Tu indovini: aspetta l\'ultimo indizio.</p>';
    if (st.id === 'letter') mine = m.isKeeper ? '<p class="big">La lettera è per te.</p>' : `<p class="big">La lettera è per ${esc(nameOf(m.keeperId))}.</p>`;
    let stake = `<p class="stake">In palio ${coins(st.value)} monete</p>`;
    if (st.id === 'auction') stake = '<p class="stake">All\'asta: uno Scudo</p>';
    if (st.id === 'letter') stake = `<p class="stake">Rinuncia +${coins(st.value)} · Apre −${coins(m.cost)}</p>`;
    return `${head}<p>${esc(def.playerRules)}</p>${mine}${stake}${watch}`;
  }
  if (st.stage === 'result') return head + resultHtml(st, def, v, nameOf);
  if (st.stage === 'board') return `<h1>Tabellone</h1><p class="big">Montepremi: ${coins(v.pot)} monete</p>${watch}`;
  if (!alive) return `${head}<p class="muted">Sei fuori dal gioco: segui la missione sullo schermo principale.</p>`;

  switch (st.id) {
    case 'chest': return head + chestHtml(m, ui, confirmHtml);
    case 'riddle': return head + riddleHtml(m, ui);
    case 'torches': return head + torchHtml(m, ui);
    case 'trial': return head + trialHtml(m, ui, confirmHtml);
    case 'estimate': return head + estimateHtml(m, ui);
    case 'memory': return head + memoryHtml(m, ui);
    case 'chronology': return head + chronologyHtml(m, ui, confirmHtml);
    case 'messenger': return head + messengerHtml(m, ui, nameOf, confirmHtml);
    case 'crypt': return head + cryptHtml(m, ui);
    case 'bridge': return head + bridgeHtml(m, ui, nameOf, confirmHtml);
    case 'auction': return head + auctionHtml(m, ui, v);
    case 'letter': return head + letterHtml(m, ui, nameOf, confirmHtml);
    case 'map': return head + mapHtml(m, ui, confirmHtml);
    case 'tower': return head + towerHtml(m, ui, confirmHtml);
    case 'sentinel': return head + sentinelHtml(m, ui);
    case 'whisper': return head + whisperHtml(m, ui, nameOf, confirmHtml);
    default: return head;
  }
}

// ---- Dopo la prova di dicembre ----

function mapHtml(m, ui, confirmHtml) {
  if (!m.plays) return '<p class="big">Il gruppo sta cercando il tesoro.</p>';
  const card = `<div class="trial-card ${m.fake ? 'is-fake' : ''}"><p class="kicker">Il tuo indizio${m.fake ? ' · FALSO' : ''}</p><h2>${esc(m.clue)}</h2></div>
    ${m.fake ? '<p class="turned small">Sei un Traditore: questo indizio è falso. Leggilo o cambialo, come ti conviene.</p>' : '<p class="muted small">Leggilo agli altri. Attenzione: qualcuno ha un indizio falso.</p>'}`;
  if (!m.canPick) return `${card}<p class="big">Hai votato ${esc(m.myCell)}.</p><p class="muted">In attesa degli altri…</p>`;
  const letters = 'ABCDEFGH'.slice(0, m.rows);
  const cells = [...letters].map((l) => Array.from({ length: m.cols }, (_, c) => {
    const cell = `${l}${c + 1}`;
    return `<button class="btn pick ${ui.pending?.value === cell ? 'is-pending' : ''}" data-pick="${cell}" data-kind="map">${cell}</button>`;
  }).join('')).join('');
  return `${card}<p>Dove scaviamo?</p>
    <div class="pos-grid map-picks" style="--cols:${m.cols}">${cells}</div>
    ${ui.pending ? confirmHtml(ui, `Votare la casella <strong>${esc(ui.pending.value)}</strong>?`) : ''}`;
}

function sentinelHtml(m, ui) {
  if (!m.plays) return '<p class="big">Gli altri fanno la guardia.</p>';
  const t = ui.sentinel;
  if (!t || t.phase === 'done' || !m.canPlay) {
    const score = t && t.score ? `<p class="big">${t.score.pct}% giusti</p>` : '<p class="big">Guardia finita.</p>';
    return `${score}<p class="muted">In attesa degli altri…</p>`;
  }
  if (t.phase === 'count') return `<div class="sentinel-pad"><span class="sentinel-count">Pronti…</span></div><p class="muted">Tocca solo gli stemmi, mai i teschi.</p>`;
  const i = t.current;
  if (i === null) return `<div class="sentinel-pad" data-sentinel></div><p class="muted">${t.shown} di ${m.seq.length}</p>`;
  const crest = m.seq[i] === 1;
  const mark = t.taps.has(i) ? (crest ? 'is-hit' : 'is-wrong') : '';
  return `<div class="sentinel-pad ${crest ? 'is-crest' : 'is-skull'} ${mark}" data-sentinel>${sentinelSvg(crest)}</div>
    <p class="muted">${t.shown} di ${m.seq.length}</p>`;
}

function whisperHtml(m, ui, nameOf, confirmHtml) {
  if (m.sub === 'write') {
    if (m.myTurn) {
      const seen = m.secret
        ? `<p class="kicker">La parola segreta</p><p class="whisper-seen">${esc(m.secret)}</p><p class="muted small">Non scriverla: dai un indizio di una parola sola.</p>`
        : `<p class="kicker">L'indizio che ti arriva</p><p class="whisper-seen">${m.seen ? esc(m.seen) : '(nessun indizio)'}</p><p class="muted small">Indovina la parola e passa un nuovo indizio, di una parola sola.</p>`;
      return `${seen}<form class="estimate-form" data-act="whisper" autocomplete="off">
          <input type="text" maxlength="${m.maxChars}" required placeholder="Il tuo indizio" autocapitalize="sentences" autocorrect="off" spellcheck="false">
          <button class="btn btn-primary" type="submit" ${ui.busy ? 'disabled' : ''}>Passa</button>
        </form>`;
    }
    if (m.wrote) return `<p class="big">Hai passato: ${m.myClue ? esc(m.myClue) : '(nessun indizio)'}.</p><p class="muted">Ora sta scrivendo ${esc(nameOf(m.writerId))}.</p>`;
    if (m.inChain) return `<p class="big">Sei il numero ${m.myPlace} della catena.</p><p class="muted">Ora sta scrivendo ${esc(nameOf(m.writerId))}. Tieniti pronto.</p>`;
    return `<p class="big">Sta scrivendo ${esc(nameOf(m.writerId))}.</p><p class="muted">Quando la catena finisce, tocca a te indovinare.</p>`;
  }
  if (!m.guesser) return '<p class="big">Gli altri stanno indovinando la parola.</p><p class="muted">Alla fine si vedrà tutta la catena.</p>';
  const clue = `<p class="kicker">L'ultimo indizio</p><p class="whisper-seen">${m.lastClue ? esc(m.lastClue) : '(nessun indizio)'}</p>`;
  if (!m.canPick) return `${clue}<p class="big">Hai scelto: ${esc(m.myPick || '—')}.</p><p class="muted">In attesa degli altri…</p>`;
  return `${clue}<p>Qual era la parola?</p>
    <div class="final-choices">${m.options.map((w, i) => `<button class="btn btn-secondary btn-block ${ui.pending?.value === String(i) ? 'is-pending' : ''}" data-pick="${i}" data-kind="whisper">${esc(w)}</button>`).join('')}</div>
    ${ui.pending ? confirmHtml(ui, `La parola era <strong>${esc(m.options[Number(ui.pending.value)])}</strong>?`) : ''}`;
}

function towerHtml(m, ui, confirmHtml) {
  if (!m.plays) return '<p class="big">Il gruppo sta costruendo la torre.</p>';
  // Mentre si costruisce: il piano in corso; dopo: i piani già in piedi
  const now = m.sub === 'build'
    ? `<p class="q-index">Piano ${m.floor + 1} di ${m.floors}</p>`
    : `<p class="q-index">Torre: ${m.floor} ${m.floor === 1 ? 'piano' : 'piani'} su ${m.floors}</p>`;
  if (m.sub === 'build') {
    if (!m.canPlace) return `${now}<p class="big">Hai posato la pietra ${m.myStone === 'shake' ? 'facendola tremare' : 'con cura'}.</p><p class="muted">Nessuno saprà cosa hai scelto.</p>`;
    const label = ui.pending && (ui.pending.value === 'shake' ? 'Far <strong>tremare</strong> la pietra? La torre rischia di crollare.' : 'Posare la pietra <strong>con cura</strong>?');
    return `${now}<p>Posa la tua pietra in segreto. Ogni tremore aumenta il rischio di crollo.</p>
      <div class="final-choices">
        <button class="btn btn-secondary btn-block" data-pick="care" data-kind="tower">Con cura</button>
        <button class="btn btn-primary btn-block" data-pick="shake" data-kind="tower">Fai tremare</button>
      </div>
      ${ui.pending ? confirmHtml(ui, label) : ''}`;
  }
  if (m.sub === 'shown') return `${now}<p class="big">${m.last && m.last.fell ? 'La torre è crollata!' : 'La torre regge.'}</p><p class="muted">Guarda lo schermo principale.</p>`;
  if (!m.canDecide) return `${now}<p class="big">Hai votato: ${m.myClimb ? 'salire' : 'incassare'}.</p><p class="muted">Alla fine si vedrà chi voleva salire.</p>`;
  const label = ui.pending && (ui.pending.value === 'up' ? '<strong>Salire</strong> ancora?' : '<strong>Incassare</strong> adesso?');
  return `${now}<p>La torre ha ${m.floor} ${m.floor === 1 ? 'piano' : 'piani'}. Salire ancora o incassare?</p>
    <div class="final-choices">
      <button class="btn btn-primary btn-block" data-pick="up" data-kind="tower-vote">Sali ancora</button>
      <button class="btn btn-secondary btn-block" data-pick="stay" data-kind="tower-vote">Incassa</button>
    </div>
    ${ui.pending ? confirmHtml(ui, label) : ''}`;
}

// ---- Fase 3 ----

function cryptHtml(m, ui) {
  if (!m.plays) return '<p class="big">Il gruppo sta ricostruendo il codice.</p>';
  const card = `<div class="trial-card ${m.fake ? 'is-fake' : ''}"><p class="kicker">Il tuo frammento${m.fake ? ' · FALSO' : ''}</p><h2>${esc(m.fragment)}</h2></div>
    ${m.fake ? '<p class="turned small">Sei un Traditore: questo frammento è falso. Leggilo o cambialo, come ti conviene.</p>' : '<p class="muted small">Leggilo agli altri. Attenzione: qualcuno ha un frammento falso.</p>'}`;
  if (!m.canEnter) return `${card}<p class="big">Hai scritto: ${esc(m.myCode)}.</p><p class="muted">In attesa degli altri…</p>`;
  return `${card}<form class="estimate-form" data-act="crypt" autocomplete="off">
      <input type="text" inputmode="numeric" pattern="[0-9]{${m.digits}}" maxlength="${m.digits}" required placeholder="Codice di ${m.digits} cifre">
      <button class="btn btn-primary" type="submit" ${ui.busy ? 'disabled' : ''}>Invia</button>
    </form>`;
}

function bridgeHtml(m, ui, nameOf, confirmHtml) {
  if (!m.inPair) return `<p class="big">${m.pair.map((id) => esc(nameOf(id))).join(' e ')} sono sul ponte.</p><p class="muted">Osservateli bene.</p>`;
  if (!m.canChoose) return `<p class="big">Hai scelto: ${m.myChoice === 'trust' ? 'Fidarsi' : 'Tradire'}.</p><p class="muted">Alla fine tutti vedranno le due scelte.</p>`;
  const label = ui.pending && (ui.pending.value === 'trust' ? '<strong>Fidarti</strong>?' : '<strong>Tradire</strong>? Se l\'altro si fida, prendi un oggetto.');
  return `<p>Se vi fidate entrambi, monete per tutti. Se tradisci solo tu, prendi un oggetto. Alla fine le scelte si vedono.</p>
    <div class="final-choices">
      <button class="btn btn-secondary btn-block" data-pick="trust" data-kind="bridge">Fidarsi</button>
      <button class="btn btn-primary btn-block" data-pick="betray" data-kind="bridge">Tradire</button>
    </div>
    ${ui.pending ? confirmHtml(ui, label) : ''}`;
}

function auctionHtml(m, ui, v) {
  if (!m.plays) return '<p class="big">Si fanno le offerte per lo Scudo.</p>';
  if (!m.canBid) return `<p class="big">La tua offerta: ${coins(m.myBid)} monete.</p><p class="muted">Nessuno saprà chi ha vinto.</p>`;
  return `<p>Quante monete del montepremi offri per lo Scudo? (da 0 a ${coins(m.maxBid)})</p>
    <form class="estimate-form" data-act="auction" autocomplete="off">
      <input type="number" inputmode="numeric" min="0" max="${m.maxBid}" step="1" required placeholder="0 = nessuna offerta">
      <button class="btn btn-primary" type="submit" ${ui.busy ? 'disabled' : ''}>Offri</button>
    </form>
    <p class="muted small">Chi vince paga con le monete di tutti: il montepremi è ${coins(v.pot)}.</p>`;
}

function letterHtml(m, ui, nameOf, confirmHtml) {
  if (!m.isKeeper) return `<p class="big">${esc(nameOf(m.keeperId))} decide se aprire la lettera.</p>`;
  if (!m.canChoose) return `<p class="big">${m.myChoice ? 'Hai aperto la lettera.' : 'Hai rinunciato alla lettera.'}</p>`;
  const label = ui.pending && (ui.pending.value === 'open' ? `<strong>Aprire</strong> la lettera? Il gruppo perde ${coins(m.cost)} monete.` : '<strong>Rinunciare</strong> alla lettera?');
  return `<div class="letter-seal" aria-hidden="true"></div>
    <p>Se la apri ricevi un oggetto segreto, ma il gruppo perde ${coins(m.cost)} monete. Tutti sapranno cosa hai scelto.</p>
    <div class="final-choices">
      <button class="btn btn-primary btn-block" data-pick="open" data-kind="letter">Apro la lettera</button>
      <button class="btn btn-secondary btn-block" data-pick="keep" data-kind="letter">Rinuncio</button>
    </div>
    ${ui.pending ? confirmHtml(ui, label) : ''}`;
}

function chestHtml(m, ui, confirmHtml) {
  if (!m.inGroup) return '<p class="big">Il gruppo sta scegliendo…</p><p class="muted">Non sei nel gruppo del forziere.</p>';
  if (!m.canChoose) {
    return `<p class="big">Hai messo ${m.myChoice === 'lead' ? 'Piombo' : 'Oro'} nel forziere.</p><p class="muted">Nessuno saprà cosa hai scelto.</p>`;
  }
  const label = ui.pending && (ui.pending.value === 'lead' ? 'Mettere <strong>Piombo</strong>?' : 'Mettere <strong>Oro</strong>?');
  return `<p>Scegli in segreto. Con ${m.leadToFail} Piombo il forziere resta vuoto.</p>
    <div class="chest-choices">
      <button class="btn coin coin-gold ${ui.pending?.value === 'gold' ? 'is-pending' : ''}" data-pick="gold" data-kind="chest">Oro</button>
      <button class="btn coin coin-lead ${ui.pending?.value === 'lead' ? 'is-pending' : ''}" data-pick="lead" data-kind="chest">Piombo</button>
    </div>
    ${ui.pending ? confirmHtml(ui, label) : ''}`;
}

function riddleHtml(m, ui) {
  const reveal = m.sub === 'reveal';
  const opts = m.options.map((o, i) => {
    let cls = '';
    if (reveal) cls = i === m.correctIndex ? 'is-right' : i === m.myAnswer ? 'is-wrong' : 'is-dim';
    else if (m.myAnswer === i) cls = 'is-mine';
    const dis = !m.canAnswer || ui.busy ? 'disabled' : '';
    return `<button class="btn option ${cls}" data-answer="${i}" data-index="${m.index}" ${dis}><span class="opt-letter">${LETTERS[i]}</span>${esc(o)}</button>`;
  }).join('');
  let foot = '';
  if (reveal) {
    const mine = m.myAnswer === null ? 'Non hai risposto.' : m.myAnswer === m.correctIndex ? 'Hai risposto giusto!' : 'Hai sbagliato.';
    const group = m.reveal.groupAnswer === null ? 'Nessuna maggioranza.' : m.reveal.correct ? 'Il gruppo ha indovinato.' : 'Il gruppo ha sbagliato.';
    foot = `<p class="big">${mine}</p><p class="muted">${group}</p>`;
  } else if (!m.canAnswer && m.myAnswer !== null) {
    foot = '<p class="muted">Risposta inviata. In attesa degli altri…</p>';
  }
  return `<p class="q-index">Domanda ${m.index + 1} di ${m.total}</p>
    <p class="question">${esc(m.text)}</p>
    <div class="options">${opts}</div>${foot}`;
}

function torchHtml(m, ui) {
  const t = ui.torch;
  const round = `<p class="q-index">Torcia ${m.round + 1} di ${m.rounds}</p>`;
  const last = m.myTimes.length ? m.myTimes.at(-1) : undefined;
  const lastText = last === undefined ? '' : last === null ? 'Torcia precedente: mancata.' : `Torcia precedente: ${seconds(last)}`;
  if (!t || t.phase === 'done') {
    let msg = 'In attesa degli altri…';
    if (t && t.result === 'early') msg = 'Troppo presto! Torcia persa.';
    else if (t && t.result === 'miss') msg = 'Troppo tardi: la torcia si è spenta.';
    else if (t && typeof t.result === 'number') msg = `${seconds(t.result)}`;
    return `${round}<div class="torch-pad is-done"><div class="torch"><span class="torch-stick"></span></div></div>
      <p class="big">${msg}</p><p class="muted">Aspetta la prossima torcia.</p>`;
  }
  const lit = t.phase === 'lit';
  return `${round}
    <button class="torch-pad ${lit ? 'is-lit' : 'is-wait'}" data-torch aria-label="${lit ? 'Tocca ora!' : 'Aspetta'}">
      <div class="torch ${lit ? 'is-lit' : ''}"><span class="torch-flame"></span><span class="torch-stick"></span></div>
      <span class="torch-label">${lit ? 'TOCCA!' : 'Aspetta la fiamma…'}</span>
    </button>
    <p class="muted small">${esc(lastText)}</p>`;
}

function trialHtml(m, ui, confirmHtml) {
  const card = `<div class="trial-card"><h2>${esc(m.title)}</h2><p>${esc(m.text)}</p></div>`;
  if (m.sub === 'doing') return `${card}<p class="big">Fate la prova insieme!</p>`;
  if (!m.canVote) return `${card}<p class="big">Hai votato: ${m.myVote ? 'riuscita' : 'fallita'}.</p><p class="muted">In attesa degli altri…</p>`;
  const label = ui.pending && (ui.pending.value === 'yes' ? 'La prova è <strong>riuscita</strong>?' : 'La prova è <strong>fallita</strong>?');
  return `${card}<p>La prova è riuscita?</p>
    <div class="final-choices">
      <button class="btn btn-secondary btn-block" data-pick="yes" data-kind="trial">Riuscita</button>
      <button class="btn btn-primary btn-block" data-pick="no" data-kind="trial">Fallita</button>
    </div>
    ${ui.pending ? confirmHtml(ui, label) : ''}`;
}

function estimateHtml(m, ui) {
  if (m.sub === 'look') return `<p class="big">Conta le ${esc(m.object)} sullo schermo!</p>`;
  if (!m.canGuess) return `<p class="big">La tua stima: ${m.myGuess ?? '—'}.</p><p class="muted">In attesa degli altri…</p>`;
  return `<p>Quante ${esc(m.object)} c'erano?</p>
    <form class="estimate-form" data-act="estimate" autocomplete="off">
      <input type="number" inputmode="numeric" min="1" max="${m.maxGuess}" required placeholder="Il tuo numero">
      <button class="btn btn-primary" type="submit" ${ui.busy ? 'disabled' : ''}>Invia</button>
    </form>
    <p class="muted small">A fine gioco tutti vedranno la tua stima.</p>`;
}

function memoryHtml(m, ui) {
  if (m.sub === 'show') return '<p class="big">Guarda lo schermo: aspetta il tuo nome e ricorda il simbolo.</p>';
  if (!m.canPick) return `<p class="big">Hai scelto: ${m.myPick === null ? '—' : esc(symbolName(m.myPick))}.</p><p class="muted">In attesa degli altri…</p>`;
  return `<p>Qual era il tuo simbolo?</p>
    <div class="symbol-grid">${[0, 1, 2, 3, 4, 5].map((i) => `
      <button class="btn symbol-btn" data-symbol="${i}" ${ui.busy ? 'disabled' : ''}>${symbolSvg(i)}<span>${esc(symbolName(i))}</span></button>`).join('')}</div>`;
}

function chronologyHtml(m, ui, confirmHtml) {
  if (!m.plays) return '<p class="big">Il gruppo sta mettendo in fila gli eventi.</p>';
  const card = `<div class="trial-card"><p class="kicker">Il tuo evento</p><h2>${esc(m.event)}</h2></div>`;
  if (!m.canPlace) return `${card}<p class="big">Hai scelto il posto ${m.myPosition}.</p><p class="muted">In attesa degli altri…</p>`;
  const nums = Array.from({ length: m.playerCount }, (_, i) => i + 1);
  return `${card}<p>Leggilo agli altri. Che posto ha nella fila, dal più antico?</p>
    <div class="pos-grid">${nums.map((n) => `<button class="btn pick ${ui.pending?.value === String(n) ? 'is-pending' : ''}" data-pick="${n}" data-kind="chrono">${n}</button>`).join('')}</div>
    ${ui.pending ? confirmHtml(ui, `Il tuo evento al posto <strong>${esc(ui.pending.value)}</strong>?`) : ''}`;
}

function messengerHtml(m, ui, nameOf, confirmHtml) {
  if (m.isMessenger) {
    return `<p class="big">Descrivi questa scena:</p>
      <div class="trial-card"><h2>${esc(m.scene.title)}</h2></div>
      <p class="banned">Parole proibite: ${m.scene.banned.map((w) => `<strong>${esc(w)}</strong>`).join(', ')}</p>`;
  }
  const head = `<p>Ascolta ${esc(nameOf(m.messengerId))} e scegli la scena.</p>`;
  if (!m.canChoose) return `${head}<p class="big">Hai scelto: ${m.myChoice === null ? '—' : esc(m.options[m.myChoice])}.</p>`;
  return `${head}<div class="options">${m.options.map((o, i) => `
      <button class="btn option ${ui.pending?.value === String(i) ? 'is-mine' : ''}" data-pick="${i}" data-kind="messenger"><span class="opt-letter">${i + 1}</span>${esc(o)}</button>`).join('')}</div>
    ${ui.pending ? confirmHtml(ui, `Scegli <strong>${esc(m.options[Number(ui.pending.value)])}</strong>?`) : ''}`;
}

// Esito per il telefono: monete, riga di sintesi e la propria traccia
function resultHtml(st, def, v, nameOf) {
  const r = st.result;
  const d = r.detail;
  const me = v.me.id;
  const lines = {
    chest: () => (d.leadCount === 0 ? 'Solo oro nel forziere.' : `${d.leadCount} Piombo nel forziere.`),
    riddle: () => `${d.correct} risposte giuste su ${d.total}.`,
    torches: () => `Media del gruppo: ${seconds(d.avgMs)}.`,
    trial: () => `${d.yes} riuscita, ${d.no} fallita.`,
    estimate: () => `Erano ${d.count} ${d.object}; media del gruppo ${d.avg}.`,
    memory: () => `${d.correct} ${d.correct === 1 ? "simbolo ricordato" : "simboli ricordati"} su ${d.total}.`,
    chronology: () => `${d.correct} eventi al posto giusto su ${d.total}.`,
    messenger: () => `${d.correct} su ${d.total} hanno riconosciuto «${d.options[d.correctIndex]}».`,
    crypt: () => `Il codice era ${d.solution}: ${d.correct} cifre giuste su ${d.total}.`,
    bridge: () => (d.betrayerId ? `${nameOf(d.betrayerId)} ha tradito.` : d.pair.every((x) => x.trust) ? 'Si sono fidati entrambi.' : 'Hanno tradito entrambi.'),
    auction: () => (d.sold ? `Scudo venduto per ${coins(d.price)} monete.` : 'Nessuna offerta.'),
    letter: () => (d.opened ? `${nameOf(d.keeperId)} ha aperto la lettera.` : `${nameOf(d.keeperId)} ha rinunciato alla lettera.`),
    map: () => `Il tesoro era in ${d.treasure}${d.groupCell ? `; il gruppo ha scavato in ${d.groupCell}` : ''}.`,
    sentinel: () => `Precisione media del gruppo: ${d.avgPct}%.`,
    whisper: () => `La parola era «${d.word}»${d.groupWord ? `; il gruppo ha scelto «${d.groupWord}»` : ''}.`,
    tower: () => (d.fell ? 'La torre è crollata.' : `Incassat${d.floor === 1 ? 'o 1 piano' : `i ${d.floor} piani`} su ${d.floors}.`),
  };
  let mine = '';
  if (st.id === 'torches') {
    const x = d.ranking.find((y) => y.id === me);
    if (x) mine = `La tua media: ${seconds(x.avgMs)}`;
  }
  if (st.id === 'sentinel') {
    const x = d.ranking.find((y) => y.id === me);
    if (x) mine = `La tua precisione: ${x.pct}%`;
  }
  if (st.id === 'riddle') {
    const x = d.scores.find((y) => y.id === me);
    if (x) mine = `Le tue risposte giuste: ${x.correct} su ${d.total}`;
  }
  let won = r.coins > 0 ? `<p class="coins-won">+${coins(r.coins)} <span>monete</span></p>` : '<p class="coins-lost">Nessuna moneta</p>';
  if (r.coins < 0) won = `<p class="coins-lost">−${coins(-r.coins)} monete</p>`;
  return `${won}<p class="big">${esc(lines[st.id] ? lines[st.id]() : '')}</p>
    ${mine ? `<p>${esc(mine)}</p>` : ''}
    ${st.id === 'chest' || st.id === 'auction' || st.id === 'tower' ? '' : '<p class="muted">Sullo schermo principale si vede chi ha fatto cosa.</p>'}`;
}
