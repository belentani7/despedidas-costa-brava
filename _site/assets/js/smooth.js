/* ==========================================================================
   Fluidez — plugin de rendimiento
   No cambia el diseño: quita fricción y microtirones.
     · prefetch de la siguiente página del sitio cuando el puntero o el foco
       se posan en un enlace interno (navegación instantánea)
     · aviso de tareas largas: si el hilo principal se bloquea, se desactivan
       las animaciones no esenciales con html[data-perf="low"]
     · secciones fuera de pantalla con content-visibility: auto
     · cabecera pegajosa con sombra solo cuando hay scroll, en un único rAF
     · todo respeta prefers-reduced-motion y Save-Data
   ========================================================================== */

const PREFETCH_ALLOWED = /^https?:$|^file:$/;
const IDLE_TIMEOUT = 1800;
const LONG_TASK = 60;

export class Smooth {
  constructor(doc = document) {
    this.doc = doc;
    this.root = doc.documentElement;
    this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.saveData = navigator.connection?.saveData === true;
    this.prefetched = new Set();
    this.lowMode = false;
    this.tick = null;
  }

  init() {
    this.markSections();
    this.stickyHeader();
    this.observeLongTasks();
    if (!this.saveData) this.armPrefetch();
    return this;
  }

  /* ---------- Secciones fuera de pantalla ---------- */

  markSections() {
    const sections = [...this.doc.querySelectorAll('main > section')];
    sections.slice(2).forEach(section => {
      if (!section.id) return;
      section.style.contentVisibility = 'auto';
      section.style.containIntrinsicSize = 'auto 520px';
    });
  }

  /* ---------- Cabecera ---------- */

  stickyHeader() {
    const header = this.doc.querySelector('.header');
    if (!header) return;

    const update = () => {
      this.tick = null;
      header.dataset.scrolled = String(window.scrollY > 8);
    };

    window.addEventListener('scroll', () => {
      if (this.tick !== null) return;
      this.tick = requestAnimationFrame(update);
    }, { passive: true });

    update();
  }

  /* ---------- Tareas largas ---------- */

  observeLongTasks() {
    if (typeof PerformanceObserver !== 'function') return;
    if (this.reduced) return;

    try {
      const observer = new PerformanceObserver(list => {
        const long = list.getEntries().some(entry => entry.duration > LONG_TASK);
        if (long) this.degrade();
      });
      observer.observe({ entryTypes: ['longtask'] });
    } catch {
      /* el navegador no expone longtask: se sigue a plena calidad */
    }
  }

  /** Un solo aviso basta: no se vuelve a subir de nivel en la misma visita. */
  degrade() {
    if (this.lowMode) return;
    this.lowMode = true;
    this.root.dataset.perf = 'low';
  }

  /* ---------- Prefetch ---------- */

  armPrefetch() {
    const canPrefetch = (link) => {
      if (!link || !link.href) return false;
      if (link.dataset.noPrefetch !== undefined) return false;
      if (link.target === '_blank' || link.hasAttribute('download')) return false;
      const url = new URL(link.href, location.href);
      if (!PREFETCH_ALLOWED.test(url.protocol)) return false;
      if (url.origin !== location.origin) return false;
      if (url.pathname === location.pathname) return false;
      if (!/\.html?$|\/$/.test(url.pathname)) return false;
      return !this.prefetched.has(url.pathname);
    };

    const prefetch = (link) => {
      if (!canPrefetch(link)) return;
      const url = new URL(link.href, location.href);
      this.prefetched.add(url.pathname);

      const run = () => {
        const hint = this.doc.createElement('link');
        hint.rel = 'prefetch';
        hint.as = 'document';
        hint.href = url.href;
        hint.crossOrigin = 'anonymous';
        this.doc.head.appendChild(hint);
      };

      if (typeof requestIdleCallback === 'function') {
        requestIdleCallback(run, { timeout: IDLE_TIMEOUT });
      } else {
        setTimeout(run, 400);
      }
    };

    const handler = (event) => {
      const link = event.target.closest?.('a[href]');
      if (link) prefetch(link);
    };

    this.doc.addEventListener('pointerover', handler, { passive: true });
    this.doc.addEventListener('focusin', handler);
    this.doc.addEventListener('touchstart', handler, { passive: true });
  }
}
