/* majd-ui.js — حركات الواجهة المشتركة | شارات دراما المجد
   يوفّر window.MajdUI: toast و favPop و bigHeart و stars و restart */
(() => {
  const MJ = window.MajdUI = window.MajdUI || {};
  const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ===== رسالة التنبيه =====
  let toastEl, toastTimer;
  MJ.toast = msg => {
    if (!document.body) return;
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'mj-toast';
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1700);
  };

  // يعيد تشغيل حركة CSS على العنصر نفسه
  MJ.restart = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };

  // تدرّج ألوان المجد للقلب الكبير (يُضاف مرة واحدة)
  function ensureGradient() {
    if (document.getElementById('mjGrad')) return;
    document.body.insertAdjacentHTML('afterbegin',
      '<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>' +
      '<linearGradient id="mjGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2ec4b6"/>' +
      '<stop offset=".55" stop-color="#1e8fd6"/><stop offset="1" stop-color="#0d4f9e"/></linearGradient></defs></svg>');
  }

  const COLS = ['#f2c14e', '#2ec4b6', '#ffe08a', '#3fb6e8'];
  const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.8 4.5c2.1 0 3.6 1.2 5.2 3 1.6-1.8 3.1-3 5.2-3 3.8 0 5.9 3.9 4.4 7.3C19.5 16.4 12 21 12 21z"/></svg>';

  // نجوم المجد ✦ تتناثر من نقطة
  MJ.stars = (host, x, y, n, dist) => {
    if (reduce()) return;
    for (let i = 0; i < n; i++) {
      const s = document.createElement('span');
      s.className = 'mj-star';
      s.textContent = '✦';
      s.setAttribute('aria-hidden', 'true');
      s.style.setProperty('--a', (i * 360 / n + Math.random() * 20) + 'deg');
      s.style.setProperty('--c', COLS[i % COLS.length]);
      s.style.setProperty('--d', dist + 'px');
      if (x != null) { s.style.left = x + 'px'; s.style.top = y + 'px'; }
      host.appendChild(s);
      setTimeout(() => s.remove(), 750);
    }
  };

  // حركة زر القلب الصغير
  MJ.favPop = (btn, on) => {
    btn.classList.remove('mj-on', 'mj-off');
    void btn.offsetWidth;
    btn.classList.add(on ? 'mj-on' : 'mj-off');
    if (on) {
      MJ.stars(btn, null, null, 8, -34);
      try { navigator.vibrate && navigator.vibrate(15); } catch (_) {}
    }
  };

  // القلب الكبير مثل تيك توك
  MJ.bigHeart = (host, x, y) => {
    if (reduce()) return;
    ensureGradient();
    const f = document.createElement('div');
    f.className = 'mj-flash';
    f.style.left = x + 'px'; f.style.top = y + 'px';
    host.appendChild(f);
    setTimeout(() => f.remove(), 650);
    const h = document.createElement('div');
    h.className = 'mj-big';
    h.innerHTML = HEART;
    h.style.left = x + 'px'; h.style.top = y + 'px';
    h.style.setProperty('--r', Math.round(Math.random() * 40 - 20) + 'deg');
    host.appendChild(h);
    setTimeout(() => h.remove(), 1150);
    MJ.stars(host, x, y, 10, -70);
  };

  // كشف الضغطتين السريعتين على عنصر (يعمل باللمس والفأرة)
  MJ.onDoubleTap = (root, selector, handler) => {
    let last = 0, lx = 0, ly = 0, lastEl = null;
    root.addEventListener('pointerup', e => {
      const el = e.target.closest(selector);
      if (!el || !root.contains(el)) return;
      const r = el.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top, now = Date.now();
      if (el === lastEl && now - last < 320 && Math.hypot(x - lx, y - ly) < 40) {
        last = 0; lastEl = null;
        handler(el, x, y, e);
      } else {
        last = now; lx = x; ly = y; lastEl = el;
      }
    });
  };
})();
