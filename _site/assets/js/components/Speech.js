/* ==========================================================================
   Voz del asistente
   Dos caminos, en este orden:
     1. TTS neuronal del servidor (/api/tts.php) con un voice id por idioma.
     2. Voces del navegador filtradas por calidad: se descartan siempre las de
        Microsoft, que en Windows son las que suenan a mÃ¡quina.
   Nunca arranca sola: el usuario la activa con un botÃ³n (gesto de usuario que
   los navegadores exigen para reproducir audio).
   ========================================================================== */

/* CÃ³digos BCP-47 por idioma del sitio. */
const LOCALE_TAGS = {
  es: ['es-ES', 'es-MX', 'es-AR', 'es'],
  ca: ['ca-ES', 'ca'],
  en: ['en-GB', 'en-US', 'en'],
  fr: ['fr-FR', 'fr-CA', 'fr'],
  de: ['de-DE', 'de-AT', 'de'],
  nl: ['nl-NL', 'nl-BE', 'nl'],
  it: ['it-IT', 'it'],
  pt: ['pt-PT', 'pt-BR', 'pt'],
  pl: ['pl-PL', 'pl'],
  ru: ['ru-RU', 'ru'],
  sv: ['sv-SE', 'sv'],
};

/* Voces conocidas por su calidad. El resto se puntÃºa por heurÃ­stica. */
const GOOD_VOICES = [
  /google/i, /\bneural\b/i, /\benhanced\b/i, /\bpremium\b/i, /\bnatural\b/i,
  /siri/i, /m[oÃ³]nica/i, /paulina/i, /helena/i, /elvira/i, /lucia/i,
  /amelie|am[Ã©e]lie|l[Ã©e]a|thomas|audrey/i, /anna|petra|markus/i,
  /lotte|fenna|daan/i, /alice|elsa|luca|isabella/i, /ines|catarina|duarte/i,
  /paulina|marek|ewa|zosia/i, /milena|alena|dmitri/i, /alva|klara|oskar/i,
];

/* Microsoft no: es literalmente lo que el usuario quiere evitar. */
const BAD_VOICES = [/microsoft/i, /\bmark\b/i, /zira/i, /david desktop/i, /ra[Ãºu]l/i, /pablo/i, /sabina/i];

function scoreVoice(voice, lang) {
  let score = 0;
  const name = voice.name || '';
  if (BAD_VOICES.some(rx => rx.test(name))) return -100;
  if (GOOD_VOICES.some(rx => rx.test(name))) score += 40;
  if (/^es-ES|^ca-ES|^fr-FR|^de-DE|^it-IT|^pt-PT|^ru-RU|^sv-SE/i.test(voice.lang || '')) score += 12;
  if ((voice.lang || '').toLowerCase().startsWith(lang.toLowerCase())) score += 8;
  // Las voces en red suelen ser neuronales; las locales suenan mÃ¡s sintÃ©ticas
  if (voice.localService === false) score += 10;
  if (voice.default) score += 2;
  return score;
}

export class Speech {
  constructor(options = {}) {
    this.lang = options.lang || 'es';
    this.labels = options.labels || {};
    this.endpoint = options.endpoint || '';
    this.enabled = false;
    this.status = 'idle';
    this.voice = null;
    this.audio = null;
    this.serverAvailable = null;
    this.onStatus = options.onStatus || (() => {});
  }

  get supported() {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  /** Voces disponibles, esperando a que el navegador las cargue. */
  async loadVoices(timeout = 2500) {
    if (!this.supported) return [];
    const synth = window.speechSynthesis;
    const voices = synth.getVoices();
    if (voices.length) return voices;

    await new Promise(resolve => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        synth.removeEventListener('voiceschanged', finish);
        resolve();
      };
      const timer = setTimeout(finish, timeout);
      synth.addEventListener('voiceschanged', finish, { once: true });
    });
    return synth.getVoices();
  }

  /** Mejor voz para el idioma, ya filtrada. */
  async pickVoice() {
    const voices = await this.loadVoices();
    if (!voices.length) return null;

    const tags = LOCALE_TAGS[this.lang] || [this.lang];
    const matching = voices.filter(voice => {
      const lang = (voice.lang || '').replace('_', '-');
      return tags.some(tag => lang.toLowerCase() === tag.toLowerCase())
        || lang.toLowerCase().startsWith(this.lang.toLowerCase());
    });

    if (!matching.length) return null;

    const ranked = matching
      .map(voice => ({ voice, score: scoreVoice(voice, this.lang) }))
      .filter(entry => entry.score > 0)
      .sort((a, b) => b.score - a.score);

    this.voice = ranked.length ? ranked[0].voice : null;
    return this.voice;
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    if (!enabled) this.stop();
    this.onStatus(this.enabled ? 'enabled' : 'disabled');
  }

  async speak(text) {
    if (!this.enabled || !text) return 'disabled';

    // 1. TTS neuronal del servidor, si hay proveedor configurado
    if (this.endpoint && this.serverAvailable !== false) {
      const played = await this.speakServer(text);
      if (played === 'ok') return 'ok';
      if (played === 'blocked') return 'blocked';
    }

    // 2. Voces del navegador
    return this.speakBrowser(text);
  }

  async speakServer(text) {
    try {
      const response = await fetch(this.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: text.slice(0, 600), lang: this.lang }),
      });

      if (response.status === 501 || !response.ok) {
        this.serverAvailable = false;
        return 'unavailable';
      }

      const blob = await response.blob();
      if (!blob.size) return 'unavailable';

      this.serverAvailable = true;
      const url = URL.createObjectURL(blob);
      this.audio = new Audio(url);
      this.audio.preload = 'auto';
      await this.audio.play();
      this.status = 'speaking';
      this.onStatus('speaking');
      this.audio.addEventListener('ended', () => {
        URL.revokeObjectURL(url);
        this.status = 'idle';
        this.onStatus('idle');
      }, { once: true });
      return 'ok';
    } catch {
      this.serverAvailable = false;
      return 'blocked';
    }
  }

  async speakBrowser(text) {
    if (!this.supported) {
      this.onStatus('unavailable', this.labels.voiceUnavailable);
      return 'unavailable';
    }

    const voice = this.voice || await this.pickVoice();
    if (!voice) {
      this.onStatus('no-good-voice', this.labels.voiceNoMicrosoft || this.labels.voiceUnavailable);
      return 'no-good-voice';
    }

    const synth = window.speechSynthesis;
    synth.cancel();

    const utterance = new SpeechSynthesisUtterance(text.slice(0, 900));
    utterance.voice = voice;
    utterance.lang = voice.lang || this.lang;
    utterance.rate = 0.97;
    utterance.pitch = 1;
    utterance.volume = 1;

    let started = false;
    const watchdog = setInterval(() => synth.resume(), 8000);

    const finished = new Promise(resolve => {
      utterance.onstart = () => {
        started = true;
        this.status = 'speaking';
        this.onStatus('speaking', voice.name);
      };
      utterance.onend = () => {
        clearInterval(watchdog);
        this.status = 'idle';
        this.onStatus('idle');
        resolve('ok');
      };
      utterance.onerror = () => {
        clearInterval(watchdog);
        resolve(started ? 'ok' : 'blocked');
      };
      setTimeout(() => {
        if (!started) {
          clearInterval(watchdog);
          resolve('blocked');
        }
      }, 1600);
    });

    try {
      synth.speak(utterance);
    } catch {
      clearInterval(watchdog);
      return 'blocked';
    }

    return finished;
  }

  stop() {
    if (this.supported) window.speechSynthesis.cancel();
    if (this.audio) {
      this.audio.pause();
      this.audio.currentTime = 0;
      this.audio = null;
    }
    this.status = 'idle';
  }

  /** Para diagnÃ³stico y para la pÃ¡gina de ajustes del equipo. */
  async inspect() {
    const voices = await this.loadVoices();
    const tags = LOCALE_TAGS[this.lang] || [this.lang];
    return {
      supported: this.supported,
      total: voices.length,
      forLanguage: voices
        .filter(v => tags.some(t => (v.lang || '').toLowerCase().startsWith(t.slice(0, 2))))
        .map(v => ({ name: v.name, lang: v.lang, score: scoreVoice(v, this.lang), local: v.localService })),
    };
  }
}
