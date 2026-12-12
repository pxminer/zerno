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

// без GSAP (CDN недоступний) контент лишається видимим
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
}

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

// БРОНЮВАННЯ
const KEY = 'zerno-booking', form = $('#form'), sets = [...form.querySelectorAll('fieldset')], err = $('.err', form);
const f = form.elements;
let step = 0;
// дата й час: чіпи на базі radio
const days = $('#days'), slots = $('#slots');
const SLOTS = Array.from({ length: 21 }, (_, i) => `${10 + (i >> 1)}:${i % 2 ? '30' : '00'}`);
// демо: «зайняті» слоти залежать від числа місяця
const free = (date, i) => (+date.slice(8) * 3 + i * 7) % 10 >= 3 && new Date(`${date}T${SLOTS[i]}`) > new Date();
const chip = (name, value, html, attrs = '') => `<label class="chip"><input type="radio" name="${name}" value="${value}" ${attrs}>${html}</label>`;
function renderSlots(keep) {
  const date = f.date.value;
  slots.innerHTML = SLOTS.map((t, i) => chip('time', t, t, !free(date, i) ? `disabled aria-label="${t}, недоступно"` : t === keep ? 'checked' : '')).join('');
}
function renderPicker() {
  days.innerHTML = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() + i);
    const top = i ? d.toLocaleDateString('uk-UA', { weekday: 'short' }) : 'Сьогодні';
    return chip('date', d.toLocaleDateString('sv'), `<small>${top}</small>${d.toLocaleDateString('uk-UA', { day: 'numeric', month: 'short' })}`);
  }).join('');
  [...days.querySelectorAll('input')].find(r => SLOTS.some((_, i) => free(r.value, i))).checked = true;
  renderSlots();
}
days.addEventListener('change', () => renderSlots(f.time.value));
renderPicker();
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
  $('#mine').hidden = !d; form.hidden = !!d;
  if (d) $('#mineText').textContent = text(d);
}
function check() {
  if (step === 0 && !f.time.value) return 'Оберіть вільний час.';
  if ([...sets[step].querySelectorAll('input')].some(i => !i.checkValidity() || !i.value.trim())) return 'Перевірте поля: щось порожнє або поза дозволеними межами.';
  if (step === 0 && new Date(`${f.date.value}T${f.time.value}`) < new Date()) return 'Цей час уже минув.';
  const digits = f.phone.value.replace(/\D/g, '').length;
  if (step === 2 && (f.name.value.trim().length < 2 || !/^\+?[\d ()-]+$/.test(f.phone.value) || digits < 10 || digits > 12)) return 'Вкажіть ім’я та телефон із 10–12 цифр.';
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
$('#back').addEventListener('click', () => show(step - 1));
$('#cancel').addEventListener('click', () => {
  try { localStorage.removeItem(KEY); } catch {}
  form.reset(); renderPicker(); show(0); mine(null);
});
show(0);
try { mine(JSON.parse(localStorage.getItem(KEY))); } catch {}

// MOTION
if (gsap && ScrollTrigger && !calm) {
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
form.addEventListener('change', () => (err.textContent = ''));
