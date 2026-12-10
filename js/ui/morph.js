// Aggiorna un pezzo di pagina verso un HTML nuovo toccando solo ciò che cambia.
// Serve quando qualcuno sta scrivendo: il campo resta lo stesso elemento,
// quindi testo, cursore e tastiera del telefono non si perdono.

export function morphInto(root, html) {
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  morphChildren(root, tpl.content);
}

function morphChildren(from, to) {
  const next = Array.from(to.childNodes);
  let i = 0;
  for (; i < next.length; i++) {
    const t = next[i];
    const f = from.childNodes[i];
    if (!f) from.appendChild(t);
    else if (sameKind(f, t)) morphNode(f, t);
    else from.replaceChild(t, f);
  }
  while (from.childNodes.length > i) from.removeChild(from.lastChild);
}

function sameKind(a, b) {
  if (a.nodeType !== b.nodeType) return false;
  if (a.nodeType !== 1) return true;
  // Campi diversi (altro form, altro tipo) si sostituiscono: mai testo finito nel campo sbagliato
  return a.tagName === b.tagName && a.getAttribute('type') === b.getAttribute('type')
    && a.getAttribute('data-act') === b.getAttribute('data-act');
}

function morphNode(f, t) {
  if (f.nodeType !== 1) {
    if (f.nodeValue !== t.nodeValue) f.nodeValue = t.nodeValue;
    return;
  }
  for (const { name } of Array.from(f.attributes)) {
    if (!t.hasAttribute(name)) f.removeAttribute(name);
  }
  for (const { name, value } of Array.from(t.attributes)) {
    if (f.getAttribute(name) !== value) f.setAttribute(name, value);
  }
  // Il contenuto di un campo di testo è di chi scrive: non si tocca
  if (f.tagName === 'INPUT' || f.tagName === 'TEXTAREA') return;
  morphChildren(f, t);
}
