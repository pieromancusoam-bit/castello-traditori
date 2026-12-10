// Schermo del master durante i giochi del giorno e tabellone.
// Usa solo viewForMaster: durante il gioco conteggi; a gioco chiuso le tracce
// (chi ha fatto cosa), mai i ruoli.

import { esc } from '../ui/dom.js';
import { coins, seconds, listNames, LETTERS } from '../ui/format.js';
import { MISSIONS } from '../config/missions.js';
import { symbolSvg, symbolName, estimateSvg } from '../ui/symbols.js';

const FACTION = { faithfuls: 'Leale', traitors: 'Traditore' };
const names = (ids, nameOf) => listNames(ids.map((id) => `<strong>${esc(nameOf(id))}</strong>`));
const progress = (done, total, verb) => `<p class="progress"><strong>${done}</strong> su ${total} ${verb}</p>`;
const yearText = (y) => (y < 0 ? `${-y} a.C.` : String(y));

export function missionAdvanceLabel(st) {
  const m = st.mission;
  switch (st.stage) {
    case 'intro': return 'Inizia il gioco';
    case 'play':
      switch (st.id) {
        case 'chest': return 'Apri il forziere';
        case 'riddle':
          if (m.sub === 'question') return 'Chiudi la domanda';
          return m.index + 1 < m.total ? 'Prossima domanda' : 'Risultato';
        case 'torches': return m.round + 1 < m.rounds ? 'Prossima torcia' : 'Risultato';
        case 'trial': return m.sub === 'doing' ? 'Fine della prova' : 'Chiudi il voto';
        case 'estimate': return m.sub === 'look' ? 'Copri l\'immagine' : 'Chiudi le stime';
        case 'memory': return m.sub === 'show' ? 'Fine della catena' : 'Chiudi le scelte';
        case 'chronology': return 'Chiudi la fila';
        case 'messenger': return 'Chiudi le risposte';
        case 'crypt': return 'Chiudi il codice';
        case 'bridge': return 'Chiudi le scelte';
        case 'auction': return "Chiudi l'asta";
        case 'letter': return 'Chiudi la scelta';
        case 'map': return 'Scava!';
        case 'tower':
          if (m.sub === 'build') return 'Posa le pietre';
          if (m.sub === 'shown') return m.fell || m.floor >= m.floors ? 'Risultato' : 'Salire o incassare?';
          return 'Chiudi il voto';
        case 'sentinel': return 'Chiudi la sentinella';
        case 'whisper': return m.sub === 'write' ? 'Salta questo anello' : 'Chiudi le risposte';
        default: return 'Avanti';
      }
    case 'result': return st.slot < st.perDay ? 'Prossimo gioco' : 'Tabellone';
    default: return 'Alla Tavola Rotonda';
  }
}

export function missionStageHtml(v, nameOf) {
  const st = v.step;
  const def = MISSIONS[st.id];
  if (st.stage === 'board') return boardHtml(v, nameOf);
  const double = st.double ? '<p class="event-line">Doppia posta: questo gioco vale il doppio, ma se fallisce il montepremi perde monete.</p>' : '';
  const head = `<p class="kicker">Giorno ${v.day} · gioco ${st.slot} di ${st.perDay}</p><h1>${esc(def.title)}</h1>${double}`;
  if (st.stage === 'intro') return head + introHtml(st, def, nameOf);
  if (st.stage === 'result') return head + resultHtml(st, nameOf);
  return head + playHtml(st, nameOf);
}

function introHtml(st, def, nameOf) {
  const m = st.mission;
  let extra = '';
  if (st.id === 'chest') extra = `<p class="lead">Il castello sceglie: ${names(m.group, nameOf)}.</p>`;
  if (st.id === 'riddle') extra = `<p class="muted">${m.total} domande · vale la risposta della maggioranza</p>`;
  if (st.id === 'torches') extra = `<p class="muted">${m.rounds} torce · premio pieno sotto ${seconds(m.fullBelowMs)} di media</p>`;
  if (st.id === 'trial') extra = `<div class="trial-card"><h2>${esc(m.title)}</h2><p>${esc(m.text)}</p></div>`;
  if (st.id === 'estimate') extra = `<p class="lead">Contate le ${esc(m.object)}!</p>`;
  if (st.id === 'messenger') extra = `<p class="lead">Il messaggero è ${names([m.messengerId], nameOf)}.</p>`;
  if (st.id === 'crypt') extra = `<p class="muted">Un codice di ${m.digits} cifre · monete per ogni cifra giusta</p>`;
  if (st.id === 'bridge') extra = `<p class="lead">Sul ponte: ${names(m.pair, nameOf)}.</p>`;
  if (st.id === 'letter') extra = `<p class="lead">La lettera è per ${names([m.keeperId], nameOf)}.</p>`;
  if (st.id === 'map') extra = mapGridHtml(m.rows, m.cols);
  if (st.id === 'whisper') extra = `<p class="lead">La catena: ${m.chainIds.map((id, i) => `${i + 1}. <strong>${esc(nameOf(id))}</strong>`).join(' → ')}</p><p class="muted">Tutti gli altri indovinano.</p>`;
  if (st.id === 'sentinel') extra = `<p class="muted">${m.items} apparizioni · premio pieno da ${m.fullPct}% di precisione media, metà da ${m.halfPct}%</p>`;
  if (st.id === 'tower') extra = `<p class="muted">${m.floors} piani al massimo · ogni piano vale ${coins(Math.round(st.value / m.floors))} monete</p>`;
  let stake = `<p class="stake">In palio <strong>${coins(st.value)}</strong> monete</p>`;
  if (st.id === 'auction') stake = `<p class="stake">All'asta: <strong>uno Scudo</strong>. Offerte fino a ${coins(m.maxBid)} monete del montepremi.</p>`;
  if (st.id === 'letter') stake = `<p class="stake">Rinuncia: <strong>+${coins(st.value)}</strong> · Apre: <strong>−${coins(m.cost)}</strong> monete</p>`;
  return `<p class="rules">${esc(def.rules)}</p>${extra}${stake}`;
}

function playHtml(st, nameOf) {
  const m = st.mission;
  switch (st.id) {
    case 'chest':
      return `<div class="chest-scene" aria-hidden="true"><div class="chest"></div></div>
        <p class="lead">${names(m.group, nameOf)} scelgono in segreto: Oro o Piombo.</p>
        ${progress(m.chosenCount, m.group.length, 'hanno scelto')}`;
    case 'riddle': {
      const reveal = m.sub === 'reveal';
      const opts = m.options.map((o, i) => {
        const cls = reveal ? (i === m.correctIndex ? 'is-right' : i === m.reveal.groupAnswer ? 'is-wrong' : 'is-dim') : '';
        const who = reveal && m.reveal.byOption[i].length ? `<span class="opt-who">${m.reveal.byOption[i].map((id) => esc(nameOf(id))).join(', ')}</span>` : '';
        const count = reveal ? `<span class="opt-count">${m.reveal.counts[i]}</span>` : '';
        return `<li class="${cls}"><span class="opt-letter">${LETTERS[i]}</span><span class="opt-text">${esc(o)}${who}</span>${count}</li>`;
      }).join('');
      let foot = progress(m.answeredCount ?? 0, m.playerCount, 'hanno risposto');
      if (reveal) {
        foot = m.reveal.groupAnswer === null
          ? '<p class="outcome bad">Nessuna maggioranza: risposta persa.</p>'
          : `<p class="outcome ${m.reveal.correct ? 'good' : 'bad'}">Il gruppo ha scelto ${LETTERS[m.reveal.groupAnswer]}: ${m.reveal.correct ? 'giusto!' : 'sbagliato.'}</p>`;
      }
      return `<p class="q-index">Domanda ${m.index + 1} di ${m.total}</p>
        <p class="question">${esc(m.text)}</p>
        <ol class="options">${opts}</ol>${foot}`;
    }
    case 'torches':
      return `<div class="torch-scene" aria-hidden="true"><div class="torch is-lit"><span class="torch-flame"></span><span class="torch-stick"></span></div></div>
        <p class="lead">Torcia ${m.round + 1} di ${m.rounds}: guardate il vostro telefono!</p>
        ${progress(m.reportedCount, m.playerCount, 'hanno toccato')}`;
    case 'trial':
      if (m.sub === 'doing') return `<div class="trial-card is-big"><h2>${esc(m.title)}</h2><p>${esc(m.text)}</p></div>`;
      return `<p class="lead">La prova è riuscita? Votate dal telefono.</p>
        <div class="trial-card"><h2>${esc(m.title)}</h2></div>
        ${progress(m.votedCount, m.playerCount, 'hanno votato')}`;
    case 'estimate':
      if (m.picture) return `<div class="estimate-frame">${estimateSvg(m.picture)}</div>`;
      return `<p class="lead">Quante ${esc(m.object)} c'erano? Scrivetelo sul telefono.</p>
        ${progress(m.guessedCount, m.playerCount, 'hanno risposto')}`;
    case 'memory':
      if (m.chain) {
        // La catena scorre da sola: un simbolo alla volta, con il nome accanto (animazione CSS)
        const items = m.chain.map((c, i) => `
          <div class="chain-item" style="animation-delay:${m.introMs + i * m.itemMs}ms;animation-duration:${m.itemMs}ms">
            ${symbolSvg(c.symbol)}<p class="chain-name">${esc(nameOf(c.playerId))}</p>
          </div>`).join('');
        return `<div class="chain-stage">${items}<p class="chain-ready lead" style="animation-delay:0ms;animation-duration:${m.introMs}ms">Pronti… ricordate il vostro simbolo!</p></div>`;
      }
      return `<p class="lead">Quale era il vostro simbolo? Sceglietelo sul telefono.</p>
        ${progress(m.pickedCount, m.playerCount, 'hanno scelto')}`;
    case 'chronology':
      return `<p class="lead">Leggete ad alta voce il vostro evento e mettetevi d'accordo sull'ordine, dal più antico al più recente.</p>
        ${progress(m.placedCount, m.playerCount, 'hanno scelto il proprio posto')}`;
    case 'messenger':
      return `<p class="lead">${names([m.messengerId], nameOf)} descrive la scena, senza le parole proibite.</p>
        <ol class="options">${m.options.map((o, i) => `<li><span class="opt-letter">${i + 1}</span><span>${esc(o)}</span></li>`).join('')}</ol>
        ${progress(m.chosenCount, m.playerCount, 'hanno scelto')}`;
    case 'crypt':
      return `<div class="crypt-door" aria-hidden="true">${'<span>?</span>'.repeat(m.digits)}</div>
        <p class="lead">Leggete ad alta voce i vostri frammenti e ricostruite il codice. Qualcuno mente.</p>
        ${progress(m.enteredCount, m.playerCount, 'hanno scritto il codice')}`;
    case 'bridge':
      return `<p class="lead">${names(m.pair, nameOf)} sono sul ponte: Fidarsi o Tradire?</p>
        ${progress(m.chosenCount, m.pair.length, 'hanno scelto')}`;
    case 'auction':
      return `<p class="lead">Offerte segrete per lo Scudo: il montepremi pagherà il prezzo.</p>
        ${progress(m.bidCount, m.playerCount, 'hanno offerto')}`;
    case 'map':
      return `${mapGridHtml(m.rows, m.cols)}
        <p class="lead">Leggete ad alta voce i vostri indizi e votate la casella. Qualcuno mente.</p>
        ${progress(m.votedCount, m.playerCount, 'hanno votato')}`;
    case 'sentinel':
      return `<p class="lead">Guardate il vostro telefono: toccate gli stemmi, mai i teschi!</p>
        ${progress(m.sentCount, m.playerCount, 'hanno finito')}`;
    case 'whisper': {
      const chain = `<div class="whisper-chain">${m.chainIds.map((id, i) => `${i ? '<span class="whisper-arrow">→</span>' : ''}<span class="whisper-link ${i === m.at && m.sub === 'write' ? 'is-now' : ''}"><strong>${i + 1}</strong><small>${esc(nameOf(id))}</small></span>`).join('')}</div>`;
      if (m.sub === 'write') return `${chain}<p class="lead">Sta scrivendo ${names([m.writerId], nameOf)}. Silenzio in sala!</p>`;
      return `${chain}<p class="lead">L'ultimo indizio è arrivato. Gli altri indovinano la parola:</p>
        <p class="muted">${m.options.map(esc).join(' · ')}</p>
        ${progress(m.guessedCount, m.guesserCount, 'hanno scelto')}`;
    }
    case 'tower': {
      const tower = towerHtml(m.floor, m.fell, m.sub === 'shown');
      const worth = `<p class="stake">Ora vale <strong>${coins(Math.round((st.value * m.floor) / m.floors))}</strong> monete</p>`;
      if (m.sub === 'build') {
        return `${tower}<p class="lead">Piano ${m.floor + 1} di ${m.floors}: posate la pietra, con cura o facendola tremare.</p>
          ${progress(m.placedCount, m.playerCount, 'hanno posato la pietra')}`;
      }
      if (m.sub === 'shown') {
        const shakes = m.last.shakes === 0 ? 'Nessun tremore.' : `${m.last.shakes === 1 ? 'Un tremore' : `${m.last.shakes} tremori`}.`;
        if (m.last.fell) return `${tower}<p class="outcome bad">${shakes} La torre è crollata!</p>`;
        return `${tower}<p class="outcome good">${shakes} La torre regge: ${m.floor} ${m.floor === 1 ? 'piano' : 'piani'}.</p>${worth}`;
      }
      return `${tower}${worth}
        <p class="lead">Salire ancora o incassare? Rischio di crollo del prossimo piano: almeno ${m.nextRisk}%, più i tremori.</p>
        ${progress(m.decidedCount, m.playerCount, 'hanno votato')}`;
    }
    case 'letter':
      return `<div class="letter-seal" aria-hidden="true"></div>
        <p class="lead">${names([m.keeperId], nameOf)} tiene in mano la lettera sigillata. Aprirla o rinunciare?</p>`;
    default:
      return '';
  }
}

// ---------------- Risultati e tracce ----------------

function traceHtml(st, nameOf) {
  const d = st.result.detail;
  const nm = (id) => esc(nameOf(id));
  switch (st.id) {
    case 'riddle':
      return `<ul class="trace-list">${[...d.scores].sort((a, b) => b.correct - a.correct)
        .map((x) => `<li><span>${nm(x.id)}</span><strong>${x.correct} su ${d.total}</strong></li>`).join('')}</ul>`;
    case 'torches': {
      const slowest = d.ranking.at(-1);
      return `<ol class="trace-list">${d.ranking.map((x) => `
        <li class="${x === slowest ? 'is-flag' : ''}"><span>${nm(x.id)}</span>
          <strong>${seconds(x.avgMs)}</strong>
          <small>${[x.early ? `${x.early} in anticipo` : '', x.missed ? `${x.missed} mancate` : ''].filter(Boolean).join(' · ')}</small></li>`).join('')}</ol>`;
    }
    case 'trial': {
      const fail = d.failIds.length ? `<p class="trace-line">Hanno detto <strong>fallita</strong>: ${names(d.failIds, nameOf)}.</p>` : '<p class="trace-line">Nessuno ha detto "fallita".</p>';
      const abst = d.abstainIds.length ? `<p class="trace-line muted">Non hanno votato: ${names(d.abstainIds, nameOf)}.</p>` : '';
      return fail + abst;
    }
    case 'estimate':
      return `<ul class="trace-list">${[...d.estimates].sort((a, b) => Math.abs((a.value ?? 1e9) - d.count) - Math.abs((b.value ?? 1e9) - d.count))
        .map((x) => `<li class="${x.value === null || Math.abs(x.value - d.count) > d.count * 0.5 ? 'is-flag' : ''}"><span>${nm(x.id)}</span><strong>${x.value ?? '—'}</strong></li>`).join('')}</ul>`;
    case 'memory':
      return `<div class="memory-rows">${d.rows.map((r) => `
        <div class="memory-row ${r.chosen === r.symbol ? 'is-ok' : 'is-flag'}">
          ${symbolSvg(r.symbol)}<span>${nm(r.id)}</span>
          <small>${r.chosen === null ? 'nessuna scelta' : r.chosen === r.symbol ? 'giusto' : `ha scelto ${esc(symbolName(r.chosen))}`}</small>
        </div>`).join('')}</div>`;
    case 'chronology':
      return `<ol class="chrono-list">${d.rows.map((r) => `
        <li class="${r.position === r.correctPosition ? 'is-ok' : 'is-flag'}">
          <span class="chrono-year">${yearText(r.year)}</span>
          <span class="chrono-text">${esc(r.text)}</span>
          <span class="chrono-who">${nm(r.id)} · ${r.position === null ? 'nessun posto' : `posto ${r.position}`}</span>
        </li>`).join('')}</ol>`;
    case 'messenger':
      return `<p class="trace-line">Messaggero: <strong>${nm(d.messengerId)}</strong> · la scena era «${esc(d.options[d.correctIndex])}»</p>
        <ul class="trace-list">${d.guessList.map((x) => `<li class="${x.choice === d.correctIndex ? '' : 'is-flag'}"><span>${nm(x.id)}</span><small>${x.choice === null ? 'nessuna scelta' : esc(d.options[x.choice])}</small></li>`).join('')}</ul>`;
    case 'crypt':
      return `<ul class="trace-list">${d.typed.map((x) => `<li class="${x.value === d.solution ? '' : 'is-flag'}"><span>${nm(x.id)}</span><strong>${x.value === null ? '—' : esc(x.value)}</strong></li>`).join('')}</ul>`;
    case 'map': {
      const count = {};
      d.cells.forEach((x) => { if (x.cell) count[x.cell] = (count[x.cell] || 0) + 1; });
      return `${mapGridHtml(d.rows, d.cols, (cell) => ({
        cls: [cell === d.treasure ? 'is-treasure' : '', cell === d.groupCell ? 'is-group' : ''].join(' '),
        text: count[cell] ? String(count[cell]) : '',
      }))}
        <ul class="trace-list">${d.cells.map((x) => `<li class="${x.cell === d.treasure ? '' : 'is-flag'}"><span>${nm(x.id)}</span><strong>${x.cell ? esc(x.cell) : '—'}</strong></li>`).join('')}</ul>`;
    }
    case 'sentinel':
      return `<ol class="trace-list">${d.ranking.map((x) => `
        <li class="${x.wrong || !x.sent ? 'is-flag' : ''}"><span>${nm(x.id)}</span><strong>${x.pct}%</strong>
          <small>${[x.wrong ? `${x.wrong} ${x.wrong === 1 ? 'teschio toccato' : 'teschi toccati'}` : '', x.missed ? `${x.missed} ${x.missed === 1 ? 'stemma mancato' : 'stemmi mancati'}` : '', x.sent ? '' : 'non ha giocato'].filter(Boolean).join(' · ')}</small></li>`).join('')}</ol>`;
    case 'whisper':
      return `<div class="whisper-chain"><span class="whisper-link is-secret"><strong>${esc(d.word)}</strong><small>la parola</small></span>${d.links.map((x) => `<span class="whisper-arrow">→</span><span class="whisper-link"><strong>${x.clue ? esc(x.clue) : '—'}</strong><small>${nm(x.id)}</small></span>`).join('')}</div>
        <ul class="trace-list">${d.guessed.map((x) => `<li class="${x.word === d.word ? '' : 'is-flag'}"><span>${nm(x.id)}</span><strong>${x.word ? esc(x.word) : '—'}</strong></li>`).join('')}</ul>`;
    case 'tower':
      return `<ol class="trace-list">${d.rounds.map((r, i) => `
        <li class="${r.fell || r.shakes ? 'is-flag' : ''}"><span>Piano ${i + 1}: ${r.shakes} ${r.shakes === 1 ? 'tremore' : 'tremori'}${r.fell ? ' · crollo' : ''}</span>
          <small>${r.climbIds.length || r.stayIds.length ? `salire: ${r.climbIds.map(nm).join(', ') || 'nessuno'} · incassare: ${r.stayIds.map(nm).join(', ') || 'nessuno'}` : ''}</small></li>`).join('')}</ol>`;
    case 'bridge':
      return `<ul class="trace-list">${d.pair.map((x) => `<li class="${x.trust ? '' : 'is-flag'}"><span>${nm(x.id)}</span><strong>${x.trust ? 'Fidarsi' : 'Tradire'}</strong></li>`).join('')}</ul>`;
    default:
      return '';
  }
}

function resultHtml(st, nameOf) {
  const r = st.result;
  const d = r.detail;
  const lines = {
    chest: () => (d.leadCount === 0 ? 'Solo oro nel forziere.' : `${d.leadCount === 1 ? 'Un Piombo' : `${d.leadCount} Piombo`} nel forziere.`),
    riddle: () => `${d.correct} ${d.correct === 1 ? 'risposta giusta' : 'risposte giuste'} su ${d.total}.`,
    torches: () => `Media del gruppo: ${seconds(d.avgMs)}.`,
    trial: () => `${d.yes} dicono riuscita, ${d.no} fallita.`,
    estimate: () => `Erano ${d.count} ${d.object}; la media del gruppo è ${d.avg}.`,
    memory: () => `${d.correct} ${d.correct === 1 ? "simbolo ricordato" : "simboli ricordati"} su ${d.total}.`,
    chronology: () => `${d.correct} eventi al posto giusto su ${d.total}.`,
    messenger: () => `${d.correct} su ${d.total} hanno riconosciuto la scena.`,
    crypt: () => `Il codice era ${d.solution}. ${d.groupAnswer === null ? 'Il gruppo non si è messo d\'accordo.' : `Il gruppo ha scritto ${d.groupAnswer}: ${d.correct} ${d.correct === 1 ? 'cifra giusta' : 'cifre giuste'} su ${d.total}.`}`,
    bridge: () => (d.betrayerId ? `${nameOf(d.betrayerId)} ha tradito e prende un oggetto, in segreto.` : d.pair.every((x) => x.trust) ? 'Si sono fidati entrambi.' : 'Hanno tradito entrambi: nessuno prende niente.'),
    auction: () => (d.sold ? `Lo Scudo è stato venduto per ${coins(d.price)} monete. Chi l'ha comprato? Il castello non lo dirà.` : 'Nessuna offerta: lo Scudo resta al castello.'),
    letter: () => (d.opened ? `${nameOf(d.keeperId)} ha aperto la lettera e ha preso un oggetto.` : `${nameOf(d.keeperId)} ha rinunciato alla lettera.`),
    map: () => `Il tesoro era in ${d.treasure}. ${MAP_OUTCOME[d.outcome](d.groupCell)}`,
    sentinel: () => `Precisione media del gruppo: ${d.avgPct}%.`,
    whisper: () => `La parola era «${d.word}». ${d.groupWord ? `Il gruppo ha scelto «${d.groupWord}».` : 'Il gruppo non si è messo d\'accordo.'}`,
    tower: () => (d.fell ? `La torre è crollata al piano ${d.floor + 1}.` : `Il gruppo ha incassato con ${d.floor} ${d.floor === 1 ? 'piano' : 'piani'} su ${d.floors}.`),
  };
  let verdict = r.coins > 0
    ? `<p class="coins-won">+${coins(r.coins)} <span>monete</span></p>`
    : `<p class="coins-lost">${st.id === 'chest' ? 'Il forziere resta vuoto' : 'Nessuna moneta'}</p>`;
  if (r.coins < 0) verdict = `<p class="coins-lost">−${coins(-r.coins)} monete${r.doubleLoss ? ': la Doppia posta costa cara' : ''}</p>`;
  const chestNote = st.id === 'chest' && d.leadCount > 0 ? '<p class="muted">Chi ha messo il piombo? Il castello non lo dirà mai.</p>' : '';
  const gift = r.itemGiven && !OWN_ITEMS.has(st.id) ? '<p class="gift-line">Il castello ha dato <strong>in segreto</strong> un oggetto a uno di voi.</p>' : '';
  return `<div class="mission-result ${r.coins > 0 ? 'is-won' : 'is-lost'}">
      ${verdict}
      <p class="lead">${esc(lines[st.id] ? lines[st.id]() : '')}</p>
      ${chestNote}${gift}
      <div class="trace">${traceHtml(st, nameOf)}</div>
    </div>`;
}

const MAP_OUTCOME = {
  found: () => 'Il gruppo l\'ha trovato!',
  near: (g) => `Il gruppo ha scavato in ${g}, proprio accanto.`,
  miss: (g) => `Il gruppo ha scavato in ${g}: lontano.`,
  none: () => 'Il gruppo non si è messo d\'accordo su una casella.',
};

// La torre: un blocco per piano; crollata, i blocchi si inclinano
export function towerHtml(floor, fell, fresh = false) {
  const blocks = Array.from({ length: floor + (fell ? 1 : 0) }, (_, i) => {
    const tilt = fell ? `style="--tilt:${(i % 2 ? -1 : 1) * (6 + i * 4)}deg;--shift:${(i % 2 ? -1 : 1) * i * 0.4}em"` : '';
    return `<span class="tower-floor ${fresh && i === floor - 1 ? 'is-new' : ''}" ${tilt}></span>`;
  }).join('');
  return `<div class="tower ${fell ? 'is-fallen' : ''}" aria-hidden="true"><span class="tower-ground"></span>${blocks}</div>`;
}

// Griglia della Mappa del Tesoro; fill(cell) -> { cls, text } per il risultato
export function mapGridHtml(rows, cols, fill = () => ({ cls: '', text: '' })) {
  const head = `<span></span>${Array.from({ length: cols }, (_, c) => `<span class="map-h">${c + 1}</span>`).join('')}`;
  const body = Array.from({ length: rows }, (_, r) => {
    const letter = 'ABCDEFGH'[r];
    return `<span class="map-h">${letter}</span>${Array.from({ length: cols }, (_, c) => {
      const cell = `${letter}${c + 1}`;
      const f = fill(cell);
      return `<span class="map-cell ${f.cls}">${esc(f.text)}</span>`;
    }).join('')}`;
  }).join('');
  return `<div class="map-grid" style="--cols:${cols}">${head}${body}</div>`;
}

// ---------------- Tabellone ----------------

// Missioni che assegnano oggetti a modo loro (lo dicono nel proprio risultato)
const OWN_ITEMS = new Set(['bridge', 'auction', 'letter']);

export function boardHtml(v, nameOf) {
  const alive = v.players.filter((p) => p.status === 'alive');
  const banished = v.players.filter((p) => p.status === 'banished');
  const murdered = v.players.filter((p) => p.status === 'murdered');
  const col = (title, list, fmt) => `<section class="board-col"><h2>${title} <span class="count">${list.length}</span></h2>
    <ul>${list.map(fmt).join('') || '<li class="muted">Nessuno</li>'}</ul></section>`;
  const missions = v.missions.map((m) => `<li><span>G${m.day} · ${esc(MISSIONS[m.id].title)}</span><strong class="${m.coins ? '' : 'muted'}">${m.coins ? `+${coins(m.coins)}` : '0'}</strong></li>`).join('');
  return `<div class="board">
    <div class="board-pot">
      <p class="kicker">Montepremi</p>
      <p class="pot-value">${coins(v.pot)}</p>
      <p class="muted">${v.day ? `Giorno ${v.day}` : ''}</p>
    </div>
    <div class="board-cols">
      ${col('In gioco', alive, (p) => `<li>${esc(p.name)}</li>`)}
      ${col('Banditi', banished, (p) => `<li>${esc(p.name)} <span class="tag faction-${p.faction}">${FACTION[p.faction]}</span></li>`)}
      ${col('Assassinati', murdered, (p) => `<li>${esc(p.name)}</li>`)}
      <section class="board-col"><h2>Giochi</h2><ul class="board-missions">${missions || '<li class="muted">Ancora nessuno</li>'}</ul></section>
    </div>
    ${v.phase === 'mission' ? '<p class="muted board-note">Chi ha una Maledizione può lanciarla adesso dal telefono.</p>' : ''}
    ${boardCurses(v, nameOf)}
  </div>`;
}

function boardCurses(v, nameOf) {
  return v.curses.map((id) => `<p class="curse-line"><strong>${esc(nameOf(id))}</strong> è stato maledetto: alla Tavola Rotonda non vota.</p>`).join('')
    + v.sealed.map((id) => `<p class="curse-line is-sealed"><strong>${esc(nameOf(id))}</strong> ha spezzato la Maledizione con il Sigillo.</p>`).join('');
}

export function prizeHtml(v, nameOf) {
  const pr = v.prize;
  if (!pr) return '';
  if (!pr.pot) return '<p class="prize muted">Il montepremi è vuoto: si gioca per la gloria.</p>';
  return `<p class="prize">Montepremi <strong>${coins(pr.pot)}</strong> monete:
    ${pr.winners.length === 1 ? `tutte per ${names(pr.winners, nameOf)}` : `<strong>${coins(pr.share)}</strong> a testa per ${names(pr.winners, nameOf)}`}.</p>`;
}

// ---------------- Presentazioni ----------------

export function presentationAdvanceLabel(st) {
  return st.next ? 'Prossimo' : 'Ai giochi del giorno';
}

export function presentationHtml(v, nameOf, portraitHtml) {
  const st = v.step;
  return `<p class="kicker">Presentazioni · ${st.index + 1} di ${st.total}</p>
    <div class="presenter">
      <div class="presenter-portrait">${portraitHtml(st.playerId)}</div>
      <div>
        <h1>${esc(nameOf(st.playerId))}</h1>
        <p class="presenter-theme">${esc(st.theme)}</p>
      </div>
    </div>
    ${st.next ? `<p class="muted">Dopo: ${esc(nameOf(st.next))}</p>` : ''}`;
}
