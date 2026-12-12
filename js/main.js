/* ==========================================================================
   ATELIÊ BARBER — main.js
   Cada bloco é uma função independente, chamada no final do arquivo.

   1. CONFIG ........... o que você troca quando o projeto sair do modo demonstração
   2. Utilitários
   3. initHeader ....... estado do header + link ativo conforme a rolagem
   4. initMenu ......... menu mobile acessível
   5. initGallery ...... filtros da galeria
   6. initQuickPick .... links "Agendar" que pré-selecionam serviço/profissional
   7. initBooking ...... formulário → mensagem → WhatsApp
   8. initRoute ........ botão "Abrir rota"
   9. initReveal ....... animação de entrada ao rolar
   ========================================================================== */
'use strict';

/* 1. CONFIG ---------------------------------------------------------------- */
const CONFIG = {
  // Número DEMONSTRATIVO (inválido de propósito, para ninguém receber mensagens por engano).
  // Formato: código do país + DDD + número, só dígitos. Ex.: "5586999990000"
  whatsappNumber: '5500000000000',
  whatsappDisplay: '(00) 00000-0000',

  // Endereço real da barbearia. Enquanto estiver vazio, o botão "Abrir rota" fica desativado.
  routeAddress: '',

  // Horário de funcionamento por dia da semana (0 = domingo). null = fechado.
  // [abre, fecha] em horas. O último horário oferecido é 1h antes de fechar.
  hours: { 0: null, 1: [9, 20], 2: [9, 20], 3: [9, 20], 4: [9, 20], 5: [9, 20], 6: [9, 18] },
  slotMinutes: 30,
  bookingWindowDays: 60,
};

/* 2. UTILITÁRIOS ----------------------------------------------------------- */
const $  = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));

const pad = (n) => String(n).padStart(2, '0');
const toISODate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
// "2026-12-12" → Date local (evita o deslocamento de fuso que new Date("2026-12-12") causa)
const fromISODate = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };

/* 3. HEADER ---------------------------------------------------------------- */
function initHeader() {
  const header = $('.site-header');
  const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 8);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  // Link ativo: marca no menu a seção que está no meio da tela
  const links = $$('.nav__link');
  const map = new Map(links.map((a) => [a.getAttribute('href').slice(1), a]));
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      links.forEach((a) => a.removeAttribute('aria-current'));
      map.get(entry.target.id)?.setAttribute('aria-current', 'location');
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  map.forEach((_, id) => { const section = document.getElementById(id); if (section) observer.observe(section); });
}

/* 4. MENU MOBILE ------------------------------------------------------------ */
function initMenu() {
  const toggle = $('.menu-toggle');
  const nav = $('#menu');
  const label = $('.sr-only', toggle);
  const html = document.documentElement;
  const desktop = window.matchMedia('(min-width: 1024px)');
  // Enquanto o menu está aberto, o resto da página fica "inerte" (sem foco e fora do leitor de tela)
  const background = [$('main'), $('.site-footer'), $('.skip-link')];

  function setOpen(open, { returnFocus = true } = {}) {
    html.classList.toggle('menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    label.textContent = open ? 'Fechar menu' : 'Abrir menu';
    background.forEach((el) => { if (el) el.inert = open; });
    if (open) $('.nav__link', nav)?.focus({ preventScroll: true });
    else if (returnFocus) toggle.focus({ preventScroll: true });
  }

  toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
  // Clicou em qualquer link do menu: fecha (a âncora cuida da rolagem)
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false, { returnFocus: false }); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && html.classList.contains('menu-open')) setOpen(false);
  });
  // Se a tela crescer com o menu aberto, volta ao estado normal
  desktop.addEventListener('change', () => { if (desktop.matches) setOpen(false, { returnFocus: false }); });
}

/* 5. GALERIA ---------------------------------------------------------------- */
function initGallery() {
  const buttons = $$('.filter');
  const items = $$('.gallery__item');
  const status = $('#gallery-status');

  buttons.forEach((btn) => btn.addEventListener('click', () => {
    const filter = btn.dataset.filter;
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));

    let shown = 0;
    items.forEach((item) => {
      const match = filter === 'todos' || item.dataset.cat.split(' ').includes(filter);
      item.hidden = !match;
      item.classList.remove('is-showing');
      if (match) { shown++; void item.offsetWidth; item.classList.add('is-showing'); }
    });
    status.textContent = `${shown} ${shown === 1 ? 'foto' : 'fotos'} em ${btn.textContent}.`;
  }));
}

/* 6. ESCOLHA RÁPIDA ---------------------------------------------------------- */
// Links com data-service / data-pro preenchem o formulário antes de rolar até ele
function initQuickPick() {
  const service = $('#f-service');
  const pro = $('#f-pro');
  document.addEventListener('click', (e) => {
    const link = e.target.closest('[data-service], [data-pro]');
    if (!link) return;
    if (link.dataset.service) service.value = link.dataset.service;
    if (link.dataset.pro) pro.value = link.dataset.pro;
    $('#booking-form').dispatchEvent(new Event('input'));
  });
}

/* 7. AGENDAMENTO ------------------------------------------------------------ */
function initBooking() {
  const form = $('#booking-form');
  const f = {
    name: $('#f-name'), service: $('#f-service'), pro: $('#f-pro'),
    date: $('#f-date'), time: $('#f-time'),
  };
  const preview = $('#booking-preview');
  const status = $('#booking-status');

  // Datas: de hoje até daqui a N dias
  const today = new Date();
  const last = new Date(today.getFullYear(), today.getMonth(), today.getDate() + CONFIG.bookingWindowDays);
  f.date.min = toISODate(today);
  f.date.max = toISODate(last);

  // Horários disponíveis para a data escolhida
  function fillTimes() {
    const previous = f.time.value;
    f.date.setCustomValidity('');
    f.time.innerHTML = '';
    const add = (value, text) => f.time.append(new Option(text, value));

    if (!f.date.value) { add('', 'Escolha a data'); f.time.disabled = true; return; }

    const date = fromISODate(f.date.value);
    const range = CONFIG.hours[date.getDay()];
    if (!range) {
      add('', 'Fechado neste dia'); f.time.disabled = true;
      f.date.setCustomValidity('Fechamos aos domingos. Escolha outro dia.');
      return;
    }

    const now = new Date();
    const isToday = toISODate(now) === f.date.value;
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    const slots = [];
    for (let t = range[0] * 60; t <= range[1] * 60 - 60; t += CONFIG.slotMinutes) {
      if (!isToday || t > nowMinutes) slots.push(t);
    }

    if (!slots.length) {
      add('', 'Sem horários hoje'); f.time.disabled = true;
      f.date.setCustomValidity('Não há mais horários hoje. Escolha outro dia.');
      return;
    }

    add('', 'Selecione o horário');
    slots.forEach((t) => { const hhmm = `${pad(Math.floor(t / 60))}:${pad(t % 60)}`; add(hhmm, hhmm); });
    f.time.disabled = false;
    if (slots.some((t) => `${pad(Math.floor(t / 60))}:${pad(t % 60)}` === previous)) f.time.value = previous;
  }

  // Monta a mensagem a partir das escolhas atuais
  function buildMessage() {
    const opt = f.service.selectedOptions[0];
    const price = opt?.dataset.price ? ` (R$ ${opt.dataset.price})` : '';
    const dateText = f.date.value
      ? new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' }).format(fromISODate(f.date.value))
      : '—';
    const lines = [
      'Olá! Gostaria de agendar um horário no Ateliê Barber (demonstração).',
      '',
      f.name.value.trim() ? `*Nome:* ${f.name.value.trim()}` : null,
      `*Serviço:* ${f.service.value ? f.service.value + price : '—'}`,
      `*Profissional:* ${f.pro.value}`,
      `*Data:* ${dateText}`,
      `*Horário:* ${f.time.value || '—'}`,
      '',
      'Mensagem gerada por um site conceitual (dados fictícios).',
    ];
    return lines.filter((l) => l !== null).join('\n');
  }

  const updatePreview = () => { preview.textContent = buildMessage(); };

  f.date.addEventListener('input', fillTimes);
  form.addEventListener('input', updatePreview);
  form.addEventListener('change', updatePreview);

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;

    const url = `https://wa.me/${CONFIG.whatsappNumber}?text=${encodeURIComponent(buildMessage())}`;
    const isDemo = /^5500000000000$/.test(CONFIG.whatsappNumber);

    status.textContent = '';
    status.append(
      isDemo
        ? 'Abrindo o WhatsApp com a mensagem pronta. O número é demonstrativo, então o WhatsApp deve avisar que ele não existe. '
        : 'Abrindo o WhatsApp com a mensagem pronta. ',
      Object.assign(document.createElement('a'), { href: url, target: '_blank', rel: 'noopener', textContent: 'Não abriu? Toque aqui.' }),
    );
    window.open(url, '_blank', 'noopener');
  });

  // Preenche o número demonstrativo onde ele aparece
  $$('[data-whatsapp-display]').forEach((el) => { el.textContent = CONFIG.whatsappDisplay; });

  fillTimes();
  updatePreview();
}

/* 8. ROTA ------------------------------------------------------------------- */
function initRoute() {
  const btn = $('#route-btn');
  const note = $('#route-note');
  if (!CONFIG.routeAddress) return; // sem endereço real: o botão continua desativado, com a explicação ao lado

  btn.disabled = false;
  note.hidden = true;
  btn.addEventListener('click', () => {
    const url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(CONFIG.routeAddress)}`;
    window.open(url, '_blank', 'noopener');
  });
}

/* 9. REVEAL ----------------------------------------------------------------- */
function initReveal() {
  const targets = $$('[data-reveal]');
  if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    targets.forEach((el) => el.classList.add('is-visible'));
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target); }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  targets.forEach((el) => observer.observe(el));
}

/* INÍCIO -------------------------------------------------------------------- */
initHeader();
initMenu();
initGallery();
initQuickPick();
initBooking();
initRoute();
initReveal();
