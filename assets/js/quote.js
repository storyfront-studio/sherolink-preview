/* Quote page: pick items with photos, adjust quantities, add event details, send one WhatsApp message. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const Q = window.QUOTE;
  const T = Object.fromEntries(TENTS.map(t => [t.id, t]));
  const D = Object.fromEntries(DECOR.map(d => ['decor:' + d.id, d]));
  const name = (it) => it.id.startsWith('decor:') ? D[it.id].name : `${T[it.id].name} (${T[it.id].size}${T[it.id].cat === 'bline' ? ', ' + T[it.id].tag.toLowerCase() : ''})`;
  const thumb = (it) => it.id.startsWith('decor:') ? `<span class="ico">${icon(D[it.id].icon)}</span>` : `<img src="${img(T[it.id].photos[0])}" alt="">`;
  let tab = 'hire';
  try { tab = sessionStorage.getItem('sherolink-tab') || (Q.all().some(x => x.mode === 'buy') && !Q.all().some(x => x.mode !== 'buy') ? 'buy' : 'hire'); } catch {}

  /* picker */
  const pick = $('#pick');
  const renderPick = () => {
    $$('.tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.t === tab));
    const tents = TENTS.filter(t => t.modes.includes(tab)).map(t => ({ k: `${t.id}|${tab}`, id: t.id, mode: tab, html: `<img src="${img(t.photos[0])}" alt="" loading="lazy"><span>${t.name}<small>${t.size} · ${t.tag}</small></span>` }));
    const decor = tab === 'hire' ? DECOR.map(d => ({ k: `decor:${d.id}|event`, id: 'decor:' + d.id, mode: 'event', html: `<span class="ico">${icon(d.icon)}</span><span>${d.name}<small>Event décor</small></span>` })) : [];
    pick.innerHTML = (tab === 'hire' ? '<p class="grp-l">Tents to hire</p>' : '') +
      `<div class="pick">${tents.map(x => `<button type="button" class="pk${Q.has(x.k) ? ' on' : ''}" data-k="${x.k}" data-id="${x.id}" data-mode="${x.mode}" aria-pressed="${Q.has(x.k)}">${x.html}</button>`).join('')}</div>` +
      (decor.length ? `<p class="grp-l">Extras & setup</p><div class="pick">${decor.map(x => `<button type="button" class="pk${Q.has(x.k) ? ' on' : ''}" data-k="${x.k}" data-id="${x.id}" data-mode="${x.mode}" aria-pressed="${Q.has(x.k)}">${x.html}</button>`).join('')}</div>` : '');
  };
  $('.tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; tab = b.dataset.t; try { sessionStorage.setItem('sherolink-tab', tab); } catch {} renderPick(); });
  pick.addEventListener('click', e => { const b = e.target.closest('.pk'); if (!b) return; Q.toggle(b.dataset.k, { id: b.dataset.id, mode: b.dataset.mode }); });

  /* list */
  const list = $('#list');
  const line = (it) => `<div class="ln" data-k="${it.k}">${thumb(it)}<div><b>${name(it)}</b><small>${it.mode === 'buy' ? 'To buy' : it.mode === 'hire' ? 'To hire' : 'Décor & setup'}</small></div>
    <div class="qty" role="group" aria-label="Quantity"><button type="button" data-d="-1" aria-label="Less">−</button><output>${it.qty}</output><button type="button" data-d="1" aria-label="More">+</button></div>
    <button type="button" class="rm" aria-label="Remove">×</button></div>`;
  const render = (items) => {
    const buy = items.filter(x => x.mode === 'buy'), ev = items.filter(x => x.mode !== 'buy');
    $('#n').textContent = items.length;
    list.innerHTML = items.length ? (buy.length ? `<div class="grp"><h4>Tents to buy</h4>${buy.map(line).join('')}</div>` : '') + (ev.length ? `<div class="grp"><h4>Event setup (hire & décor)</h4>${ev.map(line).join('')}</div>` : '')
      : '<div class="empty">Your quote is empty. Tap any tent or décor item on the left to add it.</div>';
    $('#fsBuy').hidden = !buy.length; $('#fsEv').hidden = !ev.length;
    $('#send').disabled = !items.length; $('#send').style.opacity = items.length ? 1 : .5;
    renderPick();
  };
  list.addEventListener('click', e => {
    const ln = e.target.closest('.ln'); if (!ln) return;
    if (e.target.closest('.rm')) Q.remove(ln.dataset.k);
    const d = e.target.closest('[data-d]'); if (d) Q.qty(ln.dataset.k, +d.dataset.d);
  });
  Q.on(render);

  /* min date = today */
  const dt = $('#date'); if (dt) { const n = new Date(); dt.min = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`; }

  /* send */
  $('#qform').addEventListener('submit', e => {
    e.preventDefault();
    const items = Q.all(); if (!items.length) return;
    const v = (id) => ($('#' + id)?.value || '').trim();
    const buy = items.filter(x => x.mode === 'buy'), ev = items.filter(x => x.mode !== 'buy');
    const L = [`Hello Sherolink, I'd like a quote please.`, ''];
    if (v('nm')) L.push(`Name: ${v('nm')}`, '');
    if (buy.length) {
      L.push('*TENTS TO BUY*'); buy.forEach(x => L.push(`• ${x.qty} × ${name(x)}`));
      if (v('town')) L.push(`Deliver to: ${v('town')}`); if (v('when')) L.push(`Needed by: ${v('when')}`); L.push('');
    }
    if (ev.length) {
      L.push('*EVENT SETUP*'); ev.forEach(x => L.push(`• ${x.qty} × ${name(x)}${x.mode === 'hire' ? ' (hire)' : ''}`));
      if (v('type')) L.push(`Event: ${v('type')}`);
      if (v('date')) L.push(`Date: ${new Date(v('date') + 'T12:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}`);
      if (v('guests')) L.push(`Guests: about ${v('guests')}`); if (v('venue')) L.push(`Venue: ${v('venue')}`); L.push('');
    }
    if (v('notes')) L.push(`Notes: ${v('notes')}`);
    window.open(`https://wa.me/${BIZ.wa}?text=${encodeURIComponent(L.join('\n').trim())}`, '_blank', 'noopener');
  });
})();
