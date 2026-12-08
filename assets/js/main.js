/* Sherolink: shared site behaviour.
   The quote list lives only in this browser (localStorage) until the visitor sends it on WhatsApp. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  let io; // reveal observer (declared first: the gallery renders before the reveal section runs)
  const KEY = 'sherolink-quote';
  const subs = new Set();
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
  const write = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} subs.forEach(f => f(v)); };
  const Q = window.QUOTE = {
    all: read,
    has: (k) => read().some(x => x.k === k),
    toggle(k, data) { const c = read(), i = c.findIndex(x => x.k === k); if (i < 0) c.push({ k, qty: 1, ...data }); else c.splice(i, 1); write(c); return i < 0; },
    qty(k, d) { const c = read(), it = c.find(x => x.k === k); if (!it) return; it.qty = Math.max(1, Math.min(99, it.qty + d)); write(c); },
    remove(k) { write(read().filter(x => x.k !== k)); },
    clear() { write([]); },
    on(fn) { subs.add(fn); fn(read()); },
  };
  window.addEventListener('storage', e => { if (e.key === KEY) subs.forEach(f => f(read())); });

  /* header: tray count + burger */
  Q.on(items => { $$('.tray .ct').forEach(el => { el.textContent = items.length; }); });
  const burger = $('.burger'), nav = $('.nav');
  burger && burger.addEventListener('click', () => { const o = nav.classList.toggle('open'); burger.setAttribute('aria-expanded', o); });

  /* toast */
  let tt;
  const toast = (msg) => {
    let t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.innerHTML = `<span>${msg}</span><a href="quote.html">View quote →</a>`;
    requestAnimationFrame(() => t.classList.add('show'));
    clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 3200);
    $$('.tray').forEach(b => { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); });
  };

  /* add-to-quote buttons (tents + décor) */
  const label = { buy: 'Buy', hire: 'Hire' };
  const plus = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  const tick = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>';
  const paintAdd = (b) => { const on = Q.has(b.dataset.k); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.innerHTML = (on ? tick : plus) + ' ' + (on ? b.dataset.on : b.dataset.off); };
  document.addEventListener('click', e => {
    const b = e.target.closest('.add[data-k]'); if (!b) return;
    const added = Q.toggle(b.dataset.k, { id: b.dataset.id, mode: b.dataset.mode });
    $$(`.add[data-k="${b.dataset.k}"]`).forEach(paintAdd);
    if (added) toast(`${b.dataset.name} added to your quote`);
  });
  Q.on(() => $$('.add[data-k]').forEach(paintAdd));

  /* tent cards */
  const tentCard = (t) => `
    <article class="card rv" id="${t.id}">
      <div class="ph"><img src="${img(t.photos[0])}" srcset="${img(t.photos[0], 480)} 480w, ${img(t.photos[0])} 800w" sizes="(max-width:640px) 92vw, 380px" alt="${t.name} ${t.size}, ${t.tag}" loading="lazy" width="800" height="600"><span class="tag">${t.tag}</span>
        <div class="dots">${t.photos.slice(0, 5).map((p, i) => `<button type="button" aria-label="Photo ${i + 1}" data-p="${p}" class="${i ? '' : 'on'}"></button>`).join('')}</div></div>
      <div class="bd"><h3>${t.name} <small style="font-size:.62em;color:var(--red)">${t.size}</small></h3><p>${t.blurb}</p>
        <ul class="feat">${t.feats.map(f => `<li>${f}</li>`).join('')}</ul>
        <div class="adds">${t.modes.map(m => `<button type="button" class="add" data-k="${t.id}|${m}" data-id="${t.id}" data-mode="${m}" data-name="${t.name} (${t.size}) to ${m}" data-off="${label[m]}" data-on="${m === 'buy' ? 'Buying' : 'Hiring'}"></button>`).join('')}</div>
      </div></article>`;
  $$('[data-tents]').forEach(el => {
    const only = el.dataset.tents ? el.dataset.tents.split(',') : null;
    el.innerHTML = TENTS.filter(t => !only || only.includes(t.id)).map(tentCard).join('');
  });
  document.addEventListener('click', e => {
    const d = e.target.closest('.dots button'); if (!d) return;
    const card = d.closest('.card'), im = $('img', card);
    im.style.opacity = .25; setTimeout(() => { im.srcset = `${img(d.dataset.p, 480)} 480w, ${img(d.dataset.p)} 800w`; im.src = img(d.dataset.p); im.onload = () => { im.style.opacity = 1; }; }, 150);
    $$('.dots button', card).forEach(x => x.classList.toggle('on', x === d));
  });

  /* décor tiles */
  $$('[data-decor]').forEach(el => {
    el.innerHTML = DECOR.map(d => `<div class="dt rv"><div class="ic">${icon(d.icon)}</div><h3>${d.name}</h3><p>${d.desc}</p>
      <button type="button" class="add" data-k="decor:${d.id}|event" data-id="decor:${d.id}" data-mode="event" data-name="${d.name}" data-off="Add" data-on="Added"></button></div>`).join('');
  });
  $$('.add[data-k]').forEach(paintAdd);

  /* gallery + lightbox */
  const gal = $('#gallery');
  if (gal) {
    const cats = [['all', 'All'], ['tents', 'Tents'], ['setups', 'Setups']];
    // interleave categories so "All" reads as a mix, not blocks
    const by = {}; GALLERY.forEach(g => (by[g[2]] = by[g[2]] || []).push(g));
    const mixed = []; for (let i = 0; mixed.length < GALLERY.length; i++) Object.values(by).forEach(a => a[i] && mixed.push(a[i]));
    let cur = 'all', shown = [];
    const chips = $('#chips');
    chips.innerHTML = cats.map(([k, l]) => `<button type="button" class="chip" data-c="${k}" aria-pressed="${k === 'all'}">${l}<span class="ct">${k === 'all' ? GALLERY.length : GALLERY.filter(g => g[2] === k).length}</span></button>`).join('');
    // "All": tents in a 2-column grid, broken up by décor/setup and car-shade photos shown on their own, full width
    const SOLO = ['setups'];
    const tile = (g) => `<a href="${img(g[0], 1280)}" data-i="${shown.push(g) - 1}" class="gi rv"><img src="${img(g[0])}" srcset="${img(g[0], 480)} 480w, ${img(g[0])} 800w" sizes="(max-width:640px) 46vw, 560px" alt="${g[1]} (sample photo)" loading="lazy"><span>${g[1]}</span></a>`;
    const solo = (g) => `<a href="${img(g[0], 1280)}" data-i="${shown.push(g) - 1}" class="gs rv" style="--b:url('../../${img(g[0], 480)}')"><img src="${img(g[0])}" srcset="${img(g[0], 800)} 800w, ${img(g[0], 1280)} 1280w" sizes="(max-width:1180px) 92vw, 1140px" alt="${g[1]} (sample photo)" loading="lazy"><span>${g[1]}</span></a>`;
    const render = () => {
      shown = [];
      const list = mixed.filter(g => cur === 'all' || g[2] === cur);
      if (cur !== 'all') { gal.innerHTML = `<div class="g2">${list.map(tile).join('')}</div>`; observe(); return; }
      const grid = list.filter(g => !SOLO.includes(g[2]));
      const ev = list.filter(g => g[2] === 'setups'), cs = [];
      const solos = []; for (let i = 0; i < Math.max(ev.length, cs.length); i++) { ev[i] && solos.push(ev[i]); cs[i] && solos.push(cs[i]); }
      // spread the solo photos evenly between rows of two
      const rows = []; for (let i = 0; i < grid.length; i += 2) rows.push(grid.slice(i, i + 2));
      let html = '', si = 0, buf = [];
      rows.forEach((r, ri) => {
        buf.push(...r);
        const due = Math.round((ri + 1) * solos.length / rows.length);
        if (due > si) { html += `<div class="g2">${buf.map(tile).join('')}</div>`; buf = []; while (si < due) html += solo(solos[si++]); }
      });
      if (buf.length) html += `<div class="g2">${buf.map(tile).join('')}</div>`;
      while (si < solos.length) html += solo(solos[si++]);
      gal.innerHTML = html; observe();
    };
    chips.addEventListener('click', e => { const c = e.target.closest('.chip'); if (!c) return; cur = c.dataset.c; $$('.chip', chips).forEach(x => x.setAttribute('aria-pressed', x === c)); render(); });
    const lb = $('.lb'), lbi = $('img', lb), cap = $('p', lb); let at = 0;
    const show = (i) => { at = (i + shown.length) % shown.length; lbi.src = img(shown[at][0], 1280); cap.textContent = `${shown[at][1]} · ${at + 1} / ${shown.length}`; };
    gal.addEventListener('click', e => { const a = e.target.closest('a'); if (!a) return; e.preventDefault(); show(+a.dataset.i); lb.classList.add('open'); });
    $('.x', lb).onclick = () => lb.classList.remove('open');
    $('.pv', lb).onclick = () => show(at - 1); $('.nx', lb).onclick = () => show(at + 1);
    lb.addEventListener('click', e => { if (e.target === lb) lb.classList.remove('open'); });
    document.addEventListener('keydown', e => { if (!lb.classList.contains('open')) return; if (e.key === 'Escape') lb.classList.remove('open'); if (e.key === 'ArrowRight') show(at + 1); if (e.key === 'ArrowLeft') show(at - 1); });
    render();
  }

  /* reveal on scroll */
  function observe() {
    if (!('IntersectionObserver' in window)) { $$('.rv').forEach(e => e.classList.add('in')); return; }
    io = io || new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { rootMargin: '0px 0px -8% 0px' });
    $$('.rv:not(.in)').forEach((e, i) => { e.style.transitionDelay = `${Math.min(i % 4, 3) * 70}ms`; io.observe(e); });
  }
  observe();
})();

/* tent size guide */
(() => { const c = document.querySelector('.calc'); if (!c) return;
  const r = c.querySelector('input'), out = c.querySelector('output'), b = c.querySelector('.out b'), p = c.querySelector('.out p'), a = c.querySelector('.out a');
  let per = 1.4, how = 'round tables';
  const draw = () => { const g = +r.value, m = Math.ceil(g * per / 10) * 10; out.textContent = g; b.textContent = m + ' m²';
    p.textContent = `About ${m} square metres of tent for ${g} guests at ${how}. Add room for a stage, buffet or dance floor.`;
    a.href = `https://wa.me/${BIZ.wa}?text=` + encodeURIComponent(`Hello Sherolink, I need a tent for about ${g} guests (${how}), roughly ${m} m². Is my date free?`); };
  r.addEventListener('input', draw);
  c.querySelector('.opts').addEventListener('click', e => { const o = e.target.closest('button'); if (!o) return; per = +o.dataset.per; how = o.dataset.how;
    c.querySelectorAll('.opts button').forEach(x => x.setAttribute('aria-pressed', x === o)); draw(); });
  draw(); })();
