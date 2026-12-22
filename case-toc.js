/* Case studies, 1100px and narrower: the side table of content becomes a bar at the
   bottom of the screen that opens the section list upwards. Built from .toc, so the
   links stay in one place. Styles are under ".jmp" in case.css. */
(function () {
  function start() {
    var toc = document.querySelector('.toc'), body = document.querySelector('.cb'), pg = document.querySelector('.pg');
    if (!toc || !body || !pg) return;
    var links = Array.prototype.map.call(toc.querySelectorAll('a'), function (a) {
      return { id: a.getAttribute('href').slice(1), over: a.querySelector('.te').textContent, title: a.querySelector('.tt').textContent };
    });
    if (!links.length) return;

    function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; }
    function two(n) { return (n < 10 ? '0' : '') + n; }

    var root = el('div', 'jmp'), dim = el('div', 'jmp-x'), list = el('nav', 'jmp-l'), btn = el('button', 'jmp-b');
    var theme = getComputedStyle(pg);
    ['--acc', '--acc2', '--warm', '--mut2', '--mono', '--body'].forEach(function (v) { root.style.setProperty(v, theme.getPropertyValue(v)); });
    list.id = 'jmp-l'; list.setAttribute('aria-label', 'Table of content');
    links.forEach(function (l) {
      var a = el('a'); a.href = '#' + l.id;
      a.appendChild(el('span', 'jmp-o', l.over)); a.appendChild(el('span', 'jmp-s', l.title));
      list.appendChild(a); l.a = a;
    });
    var num = el('span', 'jmp-n'), now = el('span', 'jmp-t'), arrow = el('span', 'jmp-i'), bar = el('span', 'jmp-p');
    arrow.setAttribute('aria-hidden', 'true'); bar.setAttribute('aria-hidden', 'true');
    arrow.innerHTML = '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 10 8 5.5 12.5 10"/></svg>';
    btn.type = 'button'; btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'jmp-l');
    [num, now, arrow, bar].forEach(function (n) { btn.appendChild(n); });
    [dim, list, btn].forEach(function (n) { root.appendChild(n); });
    document.body.appendChild(root);

    var open = false, cur = -1, queued = false;
    function toggle(to) {
      if (to === open) return;
      open = to; root.classList.toggle('open', open); btn.setAttribute('aria-expanded', String(open));
      if (open && links[cur]) list.scrollTop = links[cur].a.offsetTop - (list.clientHeight - links[cur].a.offsetHeight) / 2;
    }
    function update() {
      queued = false;
      var at = 0, part = 0;
      links.forEach(function (l, i) { l.r = null; var s = document.getElementById(l.id); if (s) { l.r = s.getBoundingClientRect(); if (l.r.top < 200) at = i; } });
      var r = links[at].r; if (r) part = Math.min(1, Math.max(0, (200 - r.top) / Math.max(1, r.height)));
      bar.style.transform = 'scaleX(' + ((at + part) / links.length).toFixed(3) + ')';
      if (at !== cur) {
        cur = at; num.textContent = two(cur + 1) + '/' + two(links.length); now.textContent = links[cur].title;
        btn.setAttribute('aria-label', 'Table of content. Section ' + (cur + 1) + ' of ' + links.length + ': ' + links[cur].title);
        links.forEach(function (l, i) { l.a.classList.toggle('on', i === cur); if (i === cur) l.a.setAttribute('aria-current', 'location'); else l.a.removeAttribute('aria-current'); });
      }
      /* only while the case study body is on screen, not over the hero or the footer */
      var b = body.getBoundingClientRect(), h = window.innerHeight, show = b.top < h * .6 && b.bottom > h * .75;
      root.classList.toggle('in', show); if (!show) toggle(false);
    }
    function queue() { if (!queued) { queued = true; requestAnimationFrame(update); } }

    btn.addEventListener('click', function () { toggle(!open); });
    dim.addEventListener('click', function () { toggle(false); });
    list.addEventListener('click', function (e) { if (e.target.closest('a')) toggle(false); });
    document.addEventListener('keydown', function (e) { if (open && e.key === 'Escape') { toggle(false); btn.focus(); } });
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    update();
  }
  /* wf-runtime.js renders the page first */
  if (document.readyState === 'complete') start(); else window.addEventListener('load', start);
})();
