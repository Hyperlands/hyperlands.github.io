/* 菜单、点阵按钮 */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const burger = $('.burger'), btns = $$('.m-btn'), desk = matchMedia('(min-width:1000px)');
  const set = (b, on) => b.setAttribute('aria-expanded', on);
  const open = () => btns.find(b => b.getAttribute('aria-expanded') === 'true');
  btns.forEach(b => b.addEventListener('click', () => { const on = b !== open(); btns.forEach(x => set(x, x === b && on)); }));
  burger.addEventListener('click', () => { const on = burger.getAttribute('aria-expanded') !== 'true'; set(burger, on); document.body.style.overflow = on ? 'hidden' : ''; });
  const shut = focus => {
    const b = open() || (burger.getAttribute('aria-expanded') === 'true' && burger); if (!b) return;
    btns.forEach(x => set(x, false)); set(burger, false); document.body.style.overflow = ''; if (focus) b.focus();
  };
  document.addEventListener('keydown', e => { if (e.key === 'Escape') shut(true); });
  document.addEventListener('click', e => { if (!e.target.closest('.site')) shut(false); });
  $('.site').addEventListener('focusout', e => { if (desk.matches && e.relatedTarget && !e.relatedTarget.closest('.menus')) shut(false); });
  desk.addEventListener('change', () => shut(false));

  $$('.dots').forEach(root => {
    const api = mountDots(root), link = $('.dots-link', root);
    root.api = api;
    $$('[data-go]', root).forEach((b, _, all) => b.addEventListener('click', () => {
      all.forEach(x => x.setAttribute('aria-pressed', x === b));
      $('.dots-cap', root).textContent = b.dataset.cap; $('.dots-card p', root).innerHTML = b.dataset.card;
      $('canvas', root).setAttribute('aria-label', b.dataset.sr); link.href = b.dataset.href; $('span', link).textContent = b.dataset.name;
      api.go(b.dataset.go);
    }));
  });
})();

/* 橙点随滚动离开首屏，依次停在人物旁和三件事里。减弱动态时不启动，每处都是实心点 */
(() => {
  const stops = [...document.querySelectorAll('[data-stop]')], hero = document.querySelector('.hero .dots');
  if (!stops.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const dot = document.createElement('i'); dot.className = 'traveller'; dot.hidden = true; document.body.append(dot);
  const wide = matchMedia('(min-width:1000px)'); let raf = 0; // 手机上行距窄，点会压住正在读的字，只在宽屏走
  const place = () => {
    raf = 0; document.documentElement.classList.toggle('travel', wide.matches); if (!wide.matches) { dot.hidden = true; return hero.api.leave(false); }
    const top = scrollY, vh = innerHeight;
    const P = [hero.api.at(), ...stops.map(e => { const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2, b.width / 2]; })].map(([x, y, r]) => [x, y + top, r]);
    // 每段：这一站升到视口 20% 处出发，下一站升到 62% 处到达；两站挨得近时，至少留 160px 的滚动距离
    const legs = P.slice(1).map(([, y], i) => { let go = Math.max(60, P[i][1] - vh * .2), to = y - vh * .62; if (to - go < 160) { const m = (go + to) / 2; go = m - 80; to = m + 80; } return i ? [go, to] : [Math.min(go, 200), to]; });
    let i = 0; while (i < legs.length && top >= legs[i][0]) i++;
    dot.hidden = !i; hero.api.leave(!!i); if (!i) return;
    const [go, to] = legs[i - 1], k = Math.min(1, (top - go) / (to - go)), e = k ** 3, a = P[i - 1], b = P[i]; // 先往下再往右，不从人脸上过
    dot.style.transform = `translate(${a[0] + (b[0] - a[0]) * e}px,${a[1] + (b[1] - a[1]) * k}px) scale(${(a[2] + (b[2] - a[2]) * e) / 50})`;
  };
  const ask = () => { raf ||= requestAnimationFrame(place); };
  addEventListener('scroll', ask, { passive: true }); new ResizeObserver(ask).observe(document.body);
})();

/* 首页短片：复用点阵，按场景推进 */
(() => {
  const film = document.querySelector('.film'); if (!film) return;
  const $ = s => film.querySelector(s), dots = $('.dots'), play = $('[data-play]'), bar = $('progress'), cap = $('.film-cap'), scenes = [...film.querySelectorAll('ol [data-view]')];
  const label = play.textContent, first = cap.textContent; let i = 0, timer = 0;
  const stop = () => { clearTimeout(timer); timer = 0; play.textContent = label; };
  const next = () => {
    if (i === scenes.length) { i = 0; return stop(); }
    dots.api.go(scenes[i].dataset.view, 1600); cap.textContent = scenes[i].textContent; bar.value = ++i; timer = setTimeout(next, 4500);
  };
  document.querySelector('[data-film]').addEventListener('click', () => film.showModal());
  play.addEventListener('click', () => { if (timer) return stop(); play.textContent = play.dataset.pause; next(); });
  $('[data-close]').addEventListener('click', () => film.close());
  film.addEventListener('close', () => { stop(); i = 0; bar.value = 0; cap.textContent = first; dots.api.go('mark', 0); });
})();

/* PVOne.AI：逐步展开审阅记录 */
(() => {
  const box = document.querySelector('.stepper'); if (!box) return;
  const tabs = [...box.querySelectorAll('[data-to]')], rows = [...box.querySelectorAll('[data-step]')], next = box.querySelector('[data-next]'); let at = 0;
  const show = n => {
    at = n; rows.forEach((r, i) => { r.classList.toggle('is-later', i > n); });
    tabs.forEach((t, i) => { i === n ? t.setAttribute('aria-current', 'step') : t.removeAttribute('aria-current'); });
    next.textContent = n < rows.length - 1 ? next.dataset.label + tabs[n + 1].textContent : next.dataset.again;
  };
  tabs.forEach((t, i) => t.addEventListener('click', () => show(i)));
  next.addEventListener('click', () => show((at + 1) % rows.length));
  show(0);
})();

/* 演示申请：只在本页确认，不发送也不保存 */
(() => {
  const form = document.querySelector('#demo'); if (!form) return;
  const want = new URLSearchParams(location.search).get('product'), sel = form.elements.product;
  if (want && [...sel.options].some(o => o.value === want)) sel.value = want;
  const inputs = [...form.querySelectorAll('[required]')];
  const check = el => {
    const v = el.value.trim(), e = form.querySelector(`#${el.id}-e`);
    const msg = !v ? e.dataset.msg : el.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? form.dataset.invalid : '';
    e.textContent = msg; e.hidden = !msg; msg ? el.setAttribute('aria-invalid', 'true') : el.removeAttribute('aria-invalid'); return !msg;
  };
  inputs.forEach(el => el.addEventListener('input', () => { if (el.hasAttribute('aria-invalid')) check(el); }));
  form.addEventListener('submit', e => {
    e.preventDefault(); const bad = inputs.filter(el => !check(el)); if (bad.length) return bad[0].focus();
    const done = document.querySelector('#done');
    done.querySelector('[data-ref]').textContent = 'DEMO-' + crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase().padStart(7, '0');
    done.querySelector('[data-prod]').textContent = sel.selectedOptions[0].textContent;
    form.hidden = true; done.hidden = false; done.focus();
  });
})();
