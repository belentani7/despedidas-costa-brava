/* ==========================================================================
   Motor de reservas — FareHarbor
   Progressive enhancement: los enlaces del marcado ya funcionan (llevan al
   formulario de contacto). Si hay companyId configurado, se carga el script
   de FareHarbor y cada botón abre el producto real en un lightframe.
   Si no lo hay, el botón sigue funcionando vía WhatsApp con mensaje redactado.
   ========================================================================== */

import { SITE_CONFIG } from '../config.js';

const SCRIPT_MARKER = 'data-fareharbor-api';

export class FareHarbor {
  constructor(options = {}) {
    this.config = options.config || SITE_CONFIG.fareharbor;
    this.whatsapp = options.whatsapp || SITE_CONFIG.whatsapp;
    this.lang = options.lang || document.documentElement.lang || 'es';
    this.buttons = [...document.querySelectorAll('[data-book-item]')];
    this.opened = false;
  }

  init() {
    if (!this.buttons.length) return this;

    const companyId = (this.config.companyId || '').trim();
    if (!companyId) {
      this.activateFallback();
      return this;
    }

    this.buttons.forEach(button => {
      const key = button.dataset.bookItem;
      const itemId = (this.config.items || {})[key] || '';
      if (!itemId) {
        this.toFallback(button);
        return;
      }
      button.href = this.buildUrl(companyId, itemId);
      button.dataset.fhOpen = '';
      button.removeAttribute('data-fallback');
    });

    this.loadScript();
    return this;
  }

  buildUrl(companyId, itemId) {
    const params = new URLSearchParams({ 'full-items': 'yes' });
    const flowId = (this.config.flowId || '').trim();
    if (flowId) params.set('flow', flowId);
    return `https://fareharbor.com/embeds/book/${encodeURIComponent(companyId)}/items/${encodeURIComponent(itemId)}/?${params}`;
  }

  whatsappUrl() {
    const messages = this.whatsapp.message || {};
    const text = messages[this.lang] || messages.es || '';
    return `https://wa.me/${this.whatsapp.phone}?text=${encodeURIComponent(text)}`;
  }

  activateFallback() {
    this.buttons.forEach(button => this.toFallback(button));
  }

  toFallback(button) {
    button.href = this.whatsappUrl();
    button.target = '_blank';
    button.rel = 'noopener noreferrer';
    button.dataset.fallback = 'whatsapp';
    delete button.dataset.fhOpen;
  }

  loadScript() {
    if (document.querySelector(`script[${SCRIPT_MARKER}]`)) return;
    const script = document.createElement('script');
    script.src = this.config.scriptUrl;
    script.async = true;
    script.setAttribute(SCRIPT_MARKER, '');
    script.addEventListener('error', () => {
      // Sin red o bloqueado: el enlace directo a FareHarbor sigue siendo válido.
      console.warn('[FareHarbor] No se pudo cargar el script de reservas.');
    });
    document.head.appendChild(script);
  }
}
