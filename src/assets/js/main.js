/* ==========================================================================
   Despedidas Costa Brava â€” arranque
   Sin framework, sin cookies, sin terceros en la carga inicial.
   ========================================================================== */

import { FareHarbor } from './components/FareHarbor.js';
import { SITE_CONFIG } from './config.js';
import { Smooth } from './smooth.js';

(() => {
  'use strict';

  const $ = (selector, context = document) => context.querySelector(selector);
  const $$ = (selector, context = document) => [...context.querySelectorAll(selector)];

  const lang = document.documentElement.lang || 'es';

  /* ---------- NavegaciÃ³n mÃ³vil ---------- */
  function initMobileNav() {
    const toggle = $('#menu');
    const links = $('#navlinks');
    if (!toggle || !links) return;

    toggle.addEventListener('click', () => {
      const open = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', String(!open));
      links.classList.toggle('open', !open);
    });

    links.addEventListener('click', event => {
      if (!event.target.closest('a')) return;
      toggle.setAttribute('aria-expanded', 'false');
      links.classList.remove('open');
    });

    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      toggle.setAttribute('aria-expanded', 'false');
      links.classList.remove('open');
      toggle.focus();
    });
  }

  /* ---------- Selector de idioma ---------- */
  function initLanguageSelector() {
    const select = $('#language');
    if (!select) return;
    select.addEventListener('change', () => {
      window.location.href = select.value;
    });
  }

  /* ---------- ApariciÃ³n al hacer scroll ---------- */
  function initReveal() {
    const nodes = $$('.reveal');
    if (!nodes.length) return;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || typeof IntersectionObserver !== 'function') {
      nodes.forEach(node => node.classList.add('revealed'));
      return;
    }

    const observer = new IntersectionObserver((entries, self) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('revealed');
        self.unobserve(entry.target);
      }
    }, { rootMargin: '80px 0px', threshold: 0.05 });

    nodes.forEach(node => observer.observe(node));
  }

  /* ---------- Reservas ---------- */
  function initBooking() {
    new FareHarbor({
      config: SITE_CONFIG.fareharbor,
      whatsapp: SITE_CONFIG.whatsapp,
      lang,
    }).init();
  }

  /* ---------- Asistente ----------
     Se carga aparte: el visitante que no abre el chat no descarga el módulo
     ni el de voz. Al quedarse el navegador libre se precarga, así el primer
     clic no espera. */
  let assistantPromise = null;
  const loadAssistant = () => {
    if (!assistantPromise) {
      assistantPromise = import('./components/AIAssistant.js').then(mod => mod.AIAssistant);
    }
    return assistantPromise;
  };

  function initAssistant() {
    const root = $('[data-assistant]');
    if (!root) return;
    const launcher = $('[data-assistant-open]', root);

    const warm = () => loadAssistant().catch(() => {});
    if (typeof requestIdleCallback === 'function') {
      requestIdleCallback(warm, { timeout: 3000 });
    } else {
      setTimeout(warm, 2500);
    }

    launcher?.addEventListener('click', async event => {
      if (launcher.dataset.bound === 'true') return;
      event.preventDefault();
      launcher.dataset.bound = 'true';
      const AIAssistant = await loadAssistant();
      const instance = new AIAssistant(root).init();
      instance.open();
    });

    root.addEventListener('assistant:voice', () => loadAssistant());
  }

  function init() {
    initMobileNav();
    initLanguageSelector();
    initReveal();
    initBooking();
    initAssistant();
    new Smooth().init();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
