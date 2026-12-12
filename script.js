document.addEventListener('DOMContentLoaded', () => {
  const $ = (s, c = document) => c.querySelector(s);
  const burger = $('.burger'), nav = $('#nav');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lenis;

  function setMenu(open) {
    nav.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', open);
    burger.setAttribute('aria-label', open ? 'Закрити меню' : 'Відкрити меню');
  }
  burger.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
  addEventListener('keydown', e => e.key === 'Escape' && setMenu(false));

  function goTo(el) {
    if (lenis) lenis.scrollTo(el, { offset: -80 });
    else el.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
  }

  // один делегований обробник: бронювання та якірні посилання
  document.addEventListener('click', e => {
    const link = e.target.closest('[data-book], a[href^="#"]');
    if (!link) { if (!e.target.closest('.header')) setMenu(false); return; }
    const target = $(link.hasAttribute('data-book') ? '#booking' : link.getAttribute('href'));
    if (!target) return;
    e.preventDefault();
    setMenu(false);
    goTo(target);
    target.focus({ preventScroll: true });
  });

  // БРОНЮВАННЯ (ініціалізується першим, щоб не залежати від меню та анімацій)
  const KEY = 'zerno-booking', form = $('#form'), sets = [...form.querySelectorAll('fieldset')], err = $('.err', form);
  const f = form.elements, days = $('#days'), slots = $('#slots');
  let step = 0;

  const SLOTS = Array.from({ length: 21 }, (_, i) => `${10 + (i >> 1)}:${i % 2 ? '30' : '00'}`);
  const iso = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  const dayFromToday = n => { const d = new Date(); d.setDate(d.getDate() + n); return d; };
  // демо: «зайняті» слоти залежать від числа місяця
  const free = (date, time) => {
    const i = SLOTS.indexOf(time);
    return i >= 0 && (+date.slice(8) * 3 + i * 7) % 10 >= 3 && new Date(`${date}T${time}`) > new Date();
  };

  // дата й час: чіпи на базі radio
  const chip = (name, value, html, attrs = '') => `<label class="chip"><input type="radio" name="${name}" value="${value}" ${attrs}>${html}</label>`;
  const slotChips = (date, keep) => SLOTS.map(t =>
    chip('time', t, t, !free(date, t) ? `disabled aria-label="${t}, недоступно"` : t === keep ? 'checked' : '')).join('');

  function renderPicker() {
    const list = Array.from({ length: 14 }, (_, i) => dayFromToday(i));
    const first = list.map(iso).find(date => SLOTS.some(t => free(date, t)));
    const dayChips = list.map((d, i) => {
      const top = i ? d.toLocaleDateString('uk-UA', { weekday: 'short' }) : 'Сьогодні';
      return chip('date', iso(d), `<small>${top}</small>${d.toLocaleDateString('uk-UA', { day: 'numeric', month: 'short' })}`, iso(d) === first ? 'checked' : '');
    }).join('');
    const timeChips = slotChips(first);
    // вставляємо, лише коли обидва списки готові: інакше лишаються стандартні поля
    days.innerHTML = dayChips;
    slots.innerHTML = timeChips;
    days.setAttribute('role', 'radiogroup');
    slots.setAttribute('role', 'radiogroup');
    $('.hint', form).hidden = false;
  }
  function initPicker() {
    try { renderPicker(); }
    catch (e) {
      console.warn('Чіпи дати й часу не відрендерились, показано стандартні поля.', e);
      f.date.min = iso(new Date());
      f.date.max = iso(dayFromToday(13));
    }
  }
  days.addEventListener('change', e => {
    if (e.target.type === 'radio') slots.innerHTML = slotChips(e.target.value, f.time.value);
  });

  const text = d => `${d.date.split('-').reverse().join('.')} о ${d.time}, гостей: ${d.guests}\n${d.name}, ${d.phone}`;
  const data = () => Object.fromEntries(new FormData(form));
  function show(n) {
    step = n; err.textContent = '';
    sets.forEach((s, i) => s.hidden = i !== n);
    form.querySelectorAll('.steps li').forEach((li, i) => li.classList.toggle('on', i <= n));
    $('#back').hidden = !n;
    $('#next').textContent = n === 3 ? 'Підтвердити' : 'Далі';
    if (n === 3) $('#summary').textContent = text(data());
  }
  function mine(d) {
    const saved = Boolean(d && d.date && d.time); // пошкоджений запис не ховає форму
    if (saved) $('#mineText').textContent = text(d);
    $('#mine').hidden = !saved;
    form.hidden = saved;
  }
  // повертає підказку, що саме треба виправити на поточному кроці
  function check() {
    const value = name => f[name].value.trim();
    if (step === 0) {
      const date = value('date'), time = value('time');
      if (!date && !time) return 'Оберіть дату й час.';
      if (!date) return 'Оберіть дату.';
      if (!time) return 'Оберіть час: натисніть на вільний слот.';
      if (date < iso(new Date()) || date > iso(dayFromToday(13))) return 'Оберіть дату в межах найближчих 14 днів.';
      if (!free(date, time)) return 'Цей час зайнятий або вже минув. Оберіть інший.';
    }
    if (step === 1 && !f.guests.checkValidity()) return 'Вкажіть кількість гостей: ціле число від 1 до 10.';
    if (step === 2) {
      const phone = value('phone'), digits = phone.replace(/\D/g, '').length;
      const badName = value('name').length < 2;
      const badPhone = !/^\+?[\d ()-]+$/.test(phone) || digits < 10 || digits > 12;
      if (badName && badPhone) return 'Вкажіть ім’я та телефон (10–12 цифр).';
      if (badName) return 'Вкажіть ім’я: щонайменше 2 літери.';
      if (badPhone) return 'Вкажіть телефон: 10–12 цифр.';
    }
  }
  form.addEventListener('submit', e => {
    e.preventDefault();
    const problem = check();
    if (problem) return void (err.textContent = problem);
    if (step < 3) return show(step + 1);
    const d = data();
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch {}
    mine(d);
  });
  form.addEventListener('change', () => (err.textContent = ''));
  $('#back').addEventListener('click', () => show(step - 1));
  $('#cancel').addEventListener('click', () => {
    try { localStorage.removeItem(KEY); } catch {}
    form.reset(); initPicker(); show(0); mine(null);
  });
  initPicker();
  show(0);
  $('.nojs', form).hidden = true;
  $('#next').hidden = false;
  try { mine(JSON.parse(localStorage.getItem(KEY))); } catch {}

  // МЕНЮ: [назва, опис, ціна ₴, фото ('' = заглушка)]
  const MENU = {
    'Кава': [['Капучино «Зерно»','Подвійний еспресо й оксамитова пінка',85,'drink-2'],['Лате шаровий','М’який, молочний, з корицею',95,'drink-1'],['Айс-карамель','Холодна кава з солоною карамеллю',125,'drink-3'],['Еспресо','Насичений шот власного обсмаження',55,'espresso'],['Американо','Еспресо з гарячою водою, м’який смак',65,'americano']],
    'Чай і не кава': [['Зимовий шоколад','Какао, маршмелоу, чорний шоколад',130,'drink-5'],['Обліпиховий чай','Обліпиха, мед, імбир',110,'tea'],['Матча-лате','Японська матча на ніжному молоці',140,'matcha'],['Імбирний чай','Імбир, лимон і мед',105,'ginger'],['П’яна вишня','Вишнева наливка з цілою вишнею · 18+',120,'cherry']],
    'Десерти': [['Чизкейк «Туман»','Вершковий, із шоколадним соусом',145,'dessert-1'],['Млинець з морозивом','Шоколад і ванільна кулька',155,'dessert-2'],['Мус-торт «Карамель»','Три шари та горіхи',170,'dessert-3'],['Круасан ягідний','Малина, лохина, шоколад',120,'dessert-4']],
    'Сніданки': [['Пухкі панкейки','Полуниця, вершки, сироп',175,'breakfast-1'],['Круасани з сиром','Томати, зелень, м’який сир',190,'breakfast-2'],['Вафля лісова','Ягоди та пудра',165,'breakfast-3'],['Тости асорті','Яйце, авокадо, гриби',210,'breakfast-4'],['Банановий крепс','Банан і шоколад',150,'breakfast-5'],['Тост із лососем','Авокадо та яйце пашот',245,'breakfast-6']]
  };
  const tabs = $('.tabs'), panels = $('.panels');
  Object.entries(MENU).forEach(([cat, items], i) => {
    tabs.insertAdjacentHTML('beforeend', `<button role="tab" id="t${i}" aria-controls="p${i}" aria-selected="${!i}">${cat}</button>`);
    panels.insertAdjacentHTML('beforeend', `<div class="slider ${i ? '' : 'on'}" role="tabpanel" id="p${i}" aria-labelledby="t${i}">${items.map(([n, d, p, img]) =>
      `<article class="card"><div class="shot">${img ? `<img src="images/${img}.jpg" width="640" height="800" loading="lazy" alt="${n}" onerror="this.parentElement.innerHTML='<div class=ph>Додайте фото</div>'">` : '<div class="ph">Додайте фото чаю</div>'}</div><div><h3>${n}</h3><p>${d}</p><strong>${p} ₴</strong></div></article>`).join('')}</div>`);
  });
  tabs.addEventListener('click', e => {
    const tab = e.target.closest('[role=tab]');
    if (!tab) return;
    [...tabs.children].forEach(t => {
      t.setAttribute('aria-selected', t === tab);
      $('#' + t.getAttribute('aria-controls')).classList.toggle('on', t === tab);
    });
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-scroll]');
    if (!b) return;
    const s = $('.slider.on', b.closest('section')) || $('.slider', b.closest('section'));
    s.scrollBy({ left: +b.dataset.scroll * s.firstElementChild.offsetWidth, behavior: calm ? 'auto' : 'smooth' });
  });

  // MOTION (без GSAP, якщо CDN недоступний, контент лишається видимим)
  const { gsap, ScrollTrigger, Lenis } = window;
  if (gsap && ScrollTrigger && !calm) {
    gsap.registerPlugin(ScrollTrigger);
    if (Lenis) {
      lenis = new Lenis();
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(t => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
    }
    gsap.from('[data-hero]', { y: 30, opacity: 0, duration: 1, stagger: .12, ease: 'power3.out' });
    gsap.from('.arch', { clipPath: 'inset(100% 0 0 0)', duration: 1.3, ease: 'power3.out', clearProps: 'clipPath' });
    document.querySelectorAll('[data-parallax]').forEach(el => gsap.to(el, {
      yPercent: +el.dataset.parallax, ease: 'none',
      scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true }
    }));
    const up = { y: 30, opacity: 0, duration: .9, ease: 'power3.out', clearProps: 'all' };
    gsap.utils.toArray('.sec h2, .perks li, .gallery figure, .box, .panels').forEach((el, i) =>
      gsap.from(el, { ...up, delay: (i % 3) * .08, scrollTrigger: { trigger: el, start: 'top 90%', once: true } }));
    gsap.utils.toArray('.sec .pic').forEach(el =>
      gsap.from(el, { clipPath: 'inset(100% 0 0 0)', duration: 1.2, ease: 'power3.out', clearProps: 'clipPath', scrollTrigger: { trigger: el, start: 'top 85%', once: true } }));
    gsap.utils.toArray('[data-drift]').forEach(el =>
      gsap.fromTo(el, { xPercent: 8 }, { xPercent: -8, ease: 'none', scrollTrigger: { trigger: el.parentElement, scrub: true } }));
    gsap.utils.toArray('[data-count]').forEach(el =>
      gsap.from(el, { textContent: 0, snap: { textContent: 1 }, duration: 1.4, ease: 'power3.out', scrollTrigger: { trigger: el, once: true } }));
    addEventListener('load', () => ScrollTrigger.refresh());
    new ResizeObserver(() => ScrollTrigger.refresh()).observe($('.box'));
  }
  if (matchMedia('(hover: hover) and (pointer: fine)').matches && !calm) {
    const c = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'cursor' }));
    c.setAttribute('aria-hidden', 'true');
    addEventListener('pointermove', e => c.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`);
  }
});
