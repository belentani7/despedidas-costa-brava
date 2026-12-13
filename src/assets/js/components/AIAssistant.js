/* ==========================================================================
   Asistente de IA â€” comportamiento de agente real
   Lo que hace que no parezca un formulario:
     Â· presencia (nombre, estado y horario de oficina reales)
     Â· indicador de escritura y ritmo humano antes de cada respuesta
     Â· texto que aparece progresivamente, sin romper lectores de pantalla
     Â· acuses de envÃ­o y lectura, hora en cada mensaje
     Â· respuestas rÃ¡pidas, reintento con espera creciente y aviso sin conexiÃ³n
     Â· traspaso a una persona con la conversaciÃ³n ya resumida en WhatsApp
     Â· voz por idioma (nunca Microsoft) activada por gesto del usuario
   No usa cookies: el hilo vive en sessionStorage y muere con la pestaÃ±a.
   ========================================================================== */

import { Speech } from './Speech.js';

const STORE_KEY = 'bsai:hilo';
const MAX_HISTORY = 6;
const OFFICE = { timeZone: 'Europe/Madrid', morning: [630, 780], evening: [990, 1200], days: [1, 2, 3, 4, 5, 6] };

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

export class AIAssistant {
  constructor(root) {
    this.root = root;
    this.panel = root.querySelector('[data-assistant-panel]');
    this.launcher = root.querySelector('[data-assistant-open]');
    this.closeBtn = root.querySelector('[data-assistant-close]');
    this.form = root.querySelector('[data-assistant-form]');
    this.input = root.querySelector('[data-assistant-input]');
    this.log = root.querySelector('[data-assistant-log]');
    this.suggestions = root.querySelector('[data-assistant-suggestions]');
    this.voiceBtn = root.querySelector('[data-assistant-voice]');
    this.statusEl = root.querySelector('[data-assistant-status]');

    const labelTag = root.querySelector('[data-assistant-labels]');
    try {
      this.labels = JSON.parse(labelTag?.textContent || '{}');
    } catch {
      this.labels = {};
    }

    this.lang = this.panel?.dataset.lang || document.documentElement.lang || 'es';
    this.endpoint = this.panel?.dataset.endpoint || '/api/ai.php';
    this.whatsapp = this.panel?.dataset.whatsapp || '';
    this.history = [];
    this.busy = false;
    this.abort = null;
    this.returnFocus = null;
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.speech = new Speech({
      lang: this.lang,
      labels: this.labels,
      endpoint: this.panel?.dataset.ttsEndpoint || '',
      onStatus: (status, detail) => this.onVoiceStatus(status, detail),
    });
  }

  init() {
    if (!this.panel || !this.launcher || !this.form) return this;

    this.launcher.addEventListener('click', () => this.open());
    this.closeBtn?.addEventListener('click', () => this.close());
    this.form.addEventListener('submit', event => {
      event.preventDefault();
      this.send(this.input.value);
    });

    this.suggestions?.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button || this.busy) return;
      this.send(button.textContent.trim());
    });

    this.voiceBtn?.addEventListener('click', () => this.toggleVoice());

    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || this.panel.hidden) return;
      event.preventDefault();
      this.close();
    });

    this.panel.addEventListener('keydown', event => {
      if (event.key === 'Tab') this.trapFocus(event);
    });

    window.addEventListener('offline', () => this.addSystem(this.labels.deviceOffline));
    this.restore();
    this.refreshPresence();
    setInterval(() => this.refreshPresence(), 60000);

    return this;
  }

  /* ---------- Presencia ---------- */

  isOfficeHours(date = new Date()) {
    try {
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: OFFICE.timeZone,
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).formatToParts(date);
      const get = type => parts.find(p => p.type === type)?.value || '';
      const days = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
      const day = days[get('weekday')];
      if (!OFFICE.days.includes(day)) return false;
      const minutes = Number(get('hour')) * 60 + Number(get('minute'));
      return (minutes >= OFFICE.morning[0] && minutes <= OFFICE.morning[1])
        || (minutes >= OFFICE.evening[0] && minutes <= OFFICE.evening[1]);
    } catch {
      return true;
    }
  }

  refreshPresence() {
    if (!this.statusEl) return;
    const online = this.isOfficeHours();
    this.statusEl.textContent = online ? this.labels.statusOnline : this.labels.statusOffline;
    this.statusEl.dataset.online = String(online);
    this.root.dataset.officeHours = String(online);
  }

  /* ---------- Abrir y cerrar ---------- */

  async open() {
    if (!this.panel.hidden) return;
    this.returnFocus = document.activeElement;
    this.panel.hidden = false;
    this.root.classList.add('is-open');
    this.launcher.setAttribute('aria-expanded', 'true');
    this.refreshPresence();

    if (!this.log.childElementCount) {
      await this.greet();
    }
    this.input.focus();
  }

  close() {
    if (this.panel.hidden) return;
    this.abort?.abort();
    this.speech.stop();
    this.panel.hidden = true;
    this.root.classList.remove('is-open');
    this.launcher.setAttribute('aria-expanded', 'false');
    (this.returnFocus instanceof HTMLElement ? this.returnFocus : this.launcher).focus();
  }

  async greet() {
    const greeting = this.labels.welcome || '';
    this.addAgent(greeting, { instant: this.reducedMotion });
    if (!this.isOfficeHours()) {
      this.addSystem(this.labels.offlineNotice);
    }
    this.quickReplies(this.labels.suggestions || []);
  }

  /* ---------- EnvÃ­o ---------- */

  async send(rawText) {
    const text = (rawText || '').trim();
    if (!text || this.busy) return;

    this.addUser(text);
    this.input.value = '';
    this.busy = true;
    this.setBusy(true);
    this.clearQuickReplies();
    this.ticks('sent');

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.setBusy(false);
      this.busy = false;
      this.addAgent(this.labels.deviceOffline);
      this.escalate('offline');
      return;
    }

    const typing = this.showTyping();

    try {
      const data = await this.request({
        message: text,
        lang: this.lang,
        mode: 'site',
        history: this.history.slice(-MAX_HISTORY),
      });

      typing.remove();
      this.ticks('read');

      const reply = data.reply || this.labels.noAnswer || '';
      await this.addAgent(reply, { pace: true });
      this.history.push({ role: 'user', content: text }, { role: 'assistant', content: reply });
      this.persist();

      this.speech.speak(reply);

      const suggestions = (data.suggestions || []).filter(item => item !== text).slice(0, 3);
      this.quickReplies(suggestions);
      if (data.source === 'handoff') this.escalate('handoff');
    } catch (error) {
      typing.remove();
      this.addAgent(this.labels.error || this.labels.noAnswer || '');
      this.escalate('error');
      console.warn('[assistant]', error.message);
    } finally {
      this.setBusy(false);
      this.busy = false;
    }
  }

  /** Reintenta una vez con espera creciente ante 429 o fallo del servidor. */
  async request(payload) {
    this.abort = new AbortController();
    const attempt = async () => {
      const response = await fetch(this.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: this.abort.signal,
      });
      if (response.status === 429 || response.status >= 500) {
        const retryAfter = Number(response.headers.get('Retry-After') || 0);
        throw Object.assign(new Error(`HTTP ${response.status}`), { retryAfter });
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    };

    try {
      return await attempt();
    } catch (error) {
      if (error.name === 'AbortError') throw error;
      await wait(Math.min(4000, error.retryAfter ? error.retryAfter * 1000 : 1200));
      return attempt();
    }
  }

  setBusy(state) {
    this.input.disabled = state;
    const submit = this.form.querySelector('button[type="submit"]');
    if (submit) submit.disabled = state;
    if (!state) this.input.focus();
  }

  /* ---------- Mensajes ---------- */

  bubble(role) {
    const node = document.createElement('article');
    node.className = `assistant-msg assistant-msg--${role}`;
    this.log.appendChild(node);
    this.log.scrollTop = this.log.scrollHeight;
    return node;
  }

  stamp() {
    const time = document.createElement('time');
    time.className = 'assistant-time';
    time.dateTime = new Date().toISOString();
    const label = this.nowLabel();
    time.textContent = label;
    this.root.dataset.lastTime = label;
    return time;
  }

  nowLabel() {
    try {
      return new Intl.DateTimeFormat(this.lang, {
        timeZone: OFFICE.timeZone,
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date());
    } catch {
      return '';
    }
  }

  addUser(text) {
    const node = this.bubble('user');
    const body = document.createElement('p');
    body.textContent = text;
    node.appendChild(body);

    const meta = document.createElement('div');
    meta.className = 'assistant-meta';
    meta.appendChild(this.stamp());
    const tick = document.createElement('span');
    tick.className = 'assistant-tick';
    tick.setAttribute('aria-label', this.labels.sent || '');
    tick.textContent = 'âœ“';
    meta.appendChild(tick);
    node.appendChild(meta);

    this.currentTick = tick;
    this.log.scrollTop = this.log.scrollHeight;
  }

  addSystem(text) {
    if (!text) return;
    const node = this.bubble('system');
    const body = document.createElement('p');
    body.textContent = text;
    node.appendChild(body);
  }

  /**
   * Respuesta del agente. El texto completo se entrega al lector de pantalla de
   * una vez; el efecto de escritura es solo visual (aria-hidden), para no
   * repetir la locuciÃ³n palabra por palabra.
   */
  async addAgent(text, options = {}) {
    if (!text) return;
    const node = this.bubble('assistant');

    const meta = document.createElement('div');
    meta.className = 'assistant-author';
    meta.textContent = `${this.labels.agentName || ''} Â· ${this.labels.agentRole || ''}`.replace(/^\s*Â·\s*/, '');
    node.appendChild(meta);

    const body = document.createElement('p');
    body.className = 'assistant-text';

    const full = document.createElement('span');
    full.className = 'visually-hidden';
    full.textContent = text;

    const animated = document.createElement('span');
    animated.setAttribute('aria-hidden', 'true');

    body.appendChild(full);
    body.appendChild(animated);
    node.appendChild(body);

    if (options.pace && !this.reducedMotion) {
      await this.typeOut(animated, text);
    } else {
      animated.textContent = text;
    }

    const footer = document.createElement('div');
    footer.className = 'assistant-meta';
    footer.appendChild(this.stamp());
    node.appendChild(footer);

    this.log.scrollTop = this.log.scrollHeight;
    return node;
  }

  /** Ritmo humano: pausa inicial + revelado por grupos de palabras. */
  async typeOut(target, text) {
    const delay = Math.min(2200, 380 + text.length * 14);
    await wait(delay);

    const words = text.split(/(\s+)/);
    let index = 0;
    while (index < words.length) {
      index += 2;
      target.textContent = words.slice(0, index).join('');
      this.log.scrollTop = this.log.scrollHeight;
      await wait(26 + Math.random() * 30);
    }
    target.textContent = text;
  }

  showTyping() {
    const node = this.bubble('assistant assistant-msg--typing');
    const label = document.createElement('span');
    label.className = 'visually-hidden';
    label.textContent = `${this.labels.agentName || ''} ${this.labels.typing || ''}`.trim();

    const dots = document.createElement('span');
    dots.className = 'assistant-dots';
    dots.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 3; i++) {
      const dot = document.createElement('i');
      dots.appendChild(dot);
    }

    node.appendChild(label);
    node.appendChild(dots);
    this.log.scrollTop = this.log.scrollHeight;
    return node;
  }

  ticks(state) {
    if (!this.currentTick) return;
    if (state === 'read') {
      this.currentTick.textContent = 'âœ“âœ“';
      this.currentTick.setAttribute('aria-label', this.labels.read || '');
    }
  }

  quickReplies(list) {
    if (!this.suggestions) return;
    this.suggestions.replaceChildren();
    const items = (list || []).filter(Boolean).slice(0, 4);
    if (!items.length) {
      this.suggestions.hidden = true;
      return;
    }
    this.suggestions.hidden = false;
    items.forEach(text => {
      const li = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'assistant-chip';
      button.textContent = text;
      li.appendChild(button);
      this.suggestions.appendChild(li);
    });
  }

  clearQuickReplies() {
    this.suggestions?.replaceChildren();
  }

  /* ---------- Traspaso a persona ---------- */

  /**
   * AutomatizaciÃ³n de traspaso: la conversaciÃ³n viaja resumida, asÃ­ que la
   * persona que contesta no empieza preguntando lo mismo otra vez.
   */
  escalate(reason = '') {
    if (this.log.querySelector('[data-assistant-escalate]')) return;

    const userTurns = this.history.filter(turn => turn.role === 'user').map(turn => turn.content).slice(-3);
    const lines = [
      this.labels.summaryIntro || '',
      reason === 'offline' ? `(${this.labels.statusOffline || ''})` : '',
      userTurns.length ? `Consulta: ${userTurns.join(' / ')}` : '',
      `PÃ¡gina: ${location.pathname}`,
      `Idioma: ${this.lang}`,
    ].filter(Boolean);

    const url = `${this.whatsapp}${this.whatsapp.includes('?') ? '&' : '?'}text=${encodeURIComponent(lines.join('\n'))}`;

    const link = document.createElement('a');
    link.className = 'btn btn-outline assistant-escalate';
    link.dataset.assistantEscalate = reason;
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = this.labels.talkHuman || 'WhatsApp';
    this.log.appendChild(link);
    this.log.scrollTop = this.log.scrollHeight;
  }

  /* ---------- Voz ---------- */

  toggleVoice() {
    const next = !this.speech.enabled;
    this.speech.setEnabled(next);
    if (next) {
      const last = [...this.log.querySelectorAll('.assistant-text')].pop();
      const text = last?.querySelector('.visually-hidden')?.textContent || '';
      this.speech.speak(text);
    }
    this.syncVoiceButton();
  }

  syncVoiceButton() {
    if (!this.voiceBtn) return;
    const on = this.speech.enabled;
    this.voiceBtn.setAttribute('aria-pressed', String(on));
    this.voiceBtn.dataset.on = String(on);
    const label = on ? this.labels.voiceOff : this.labels.voiceOn;
    this.voiceBtn.setAttribute('aria-label', label || '');
    this.voiceBtn.title = label || '';
  }

  onVoiceStatus(status, detail) {
    if (!this.voiceBtn) return;
    this.voiceBtn.dataset.status = status;
    if (status === 'unavailable' || status === 'no-good-voice') {
      this.speech.setEnabled(false);
      this.syncVoiceButton();
      this.addSystem(detail || this.labels.voiceUnavailable);
    }
    if (status === 'speaking' && detail) {
      this.voiceBtn.title = detail;
    }
  }

  /* ---------- Utilidades ---------- */

  trapFocus(event) {
    const focusables = [...this.panel.querySelectorAll('button, input, a[href], [tabindex]:not([tabindex="-1"])')]
      .filter(node => !node.disabled && node.offsetParent !== null);
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  persist() {
    try {
      sessionStorage.setItem(STORE_KEY, JSON.stringify(this.history.slice(-MAX_HISTORY)));
    } catch {
      /* sin almacenamiento: el hilo vive solo en memoria */
    }
  }

  restore() {
    try {
      const raw = sessionStorage.getItem(STORE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return;
      this.history = parsed.filter(turn => turn && typeof turn.content === 'string');
    } catch {
      this.history = [];
    }
  }
}
