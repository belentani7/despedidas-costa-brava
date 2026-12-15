/* BlueSails Fleet OS — acceso compartido a la flota.
   Mismo mecanismo en todas las webs: una píldora discreta abajo a la
   izquierda que vuelve al lanzador. No altera el diseño de cada marca,
   se puede ocultar y respeta prefers-reduced-motion (sin animación). */
(function () {
  'use strict';
  var KEY = 'fleetbar:dismissed';
  try { if (sessionStorage.getItem(KEY) === '1') return; } catch (e) { /* sin storage: se muestra */ }
  if (document.getElementById('fleet-bar-root')) return;

  var SAIL = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v13H5z"/><path d="M15 6l5 10h-5z"/><path d="M3 21c3-2 6-2 9 0s6 2 9 0"/></svg>';
  var CLOSE = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  var root = document.createElement('nav');
  root.id = 'fleet-bar-root';
  root.setAttribute('aria-label', 'BlueSails Fleet OS');
  root.style.cssText =
    'position:fixed;left:14px;bottom:calc(14px + env(safe-area-inset-bottom,0px));' +
    'z-index:9999;display:flex;align-items:stretch;gap:6px;' +
    'font:600 13px/1 system-ui,-apple-system,"Segoe UI",sans-serif;';

  var link = document.createElement('a');
  link.href = 'https://bluesails-phone.vercel.app';
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.setAttribute('aria-label', 'Abrir BlueSails Fleet OS — todas las webs de la flota');
  link.innerHTML = SAIL + '<span>BlueSails · Fleet OS</span>';
  link.style.cssText =
    'display:inline-flex;align-items:center;gap:8px;min-height:40px;padding:0 14px;' +
    'border-radius:999px;border:1px solid #2b576f;background:rgba(8,38,55,.94);' +
    'color:#f2fdff;text-decoration:none;box-shadow:0 10px 26px rgba(0,0,0,.35);';

  var dismiss = document.createElement('button');
  dismiss.type = 'button';
  dismiss.setAttribute('aria-label', 'Ocultar acceso a Fleet OS en esta visita');
  dismiss.innerHTML = CLOSE;
  dismiss.style.cssText =
    'display:inline-flex;align-items:center;justify-content:center;width:40px;min-height:40px;' +
    'border-radius:999px;border:1px solid #2b576f;background:rgba(8,38,55,.94);color:#9fd3dd;' +
    'cursor:pointer;box-shadow:0 10px 26px rgba(0,0,0,.35);';

  dismiss.addEventListener('click', function () {
    try { sessionStorage.setItem(KEY, '1'); } catch (e) { /* noop */ }
    root.remove();
  });

  root.appendChild(link);
  root.appendChild(dismiss);

  function mount() {
    if (document.body) document.body.appendChild(root);
    else document.addEventListener('DOMContentLoaded', function () { document.body.appendChild(root); });
  }
  mount();
})();
