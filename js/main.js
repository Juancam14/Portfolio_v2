/* ==========================================================================
   Portfolio — primera pantalla: idioma, menú, scroll suave y animaciones
   ========================================================================== */
(function () {
  'use strict';

  var root = document.documentElement;
  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasGsap = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
  var animate = hasGsap && !reduceMotion;

  // Sin GSAP o con movimiento reducido: nada queda oculto
  if (!animate) root.classList.remove('js-anim');

  var header = $('#header');
  var menuBtn = $('#menu-btn');
  var menuPanel = $('#menu-panel');
  var lenis = null;

  // matchMedia().addEventListener('change') no existe en Safari < 14 (ahí solo addListener)
  function onMedia(mq, fn) {
    if (mq.addEventListener) mq.addEventListener('change', fn);
    else if (mq.addListener) mq.addListener(fn);
  }

  // Recalcula ScrollTrigger/Lenis SIN interrumpir el scroll: refresh() revierte los triggers y recoloca el scroll de forma nativa,
  // y si ocurre mientras Lenis está animando se nota como un tirón. Se aplaza hasta que el scroll se detiene.
  // Tope de espera (~1,5 s desde la primera petición pendiente): si Lenis sigue "scrolling" (p. ej. detenido con lenis.stop() por el menú),
  // el refresh se ejecuta igualmente.
  var refreshTimer = null, refreshSince = 0;
  function requestRefresh() {
    if (!animate) return;
    clearTimeout(refreshTimer);
    if (!refreshSince) refreshSince = Date.now();
    refreshTimer = setTimeout(function wait() {
      if (lenis && lenis.isScrolling && Date.now() - refreshSince < 1500) { refreshTimer = setTimeout(wait, 150); return; }
      refreshSince = 0;
      window.ScrollTrigger.refresh();
      if (lenis) lenis.resize();
    }, 120);
  }

  // requestIdleCallback no existe en Safari
  function whenIdle(fn) {
    if (window.requestIdleCallback) window.requestIdleCallback(fn, { timeout: 2000 });
    else setTimeout(fn, 600);
  }

  /* ---------- Idioma ES / EN ---------- */
  function setLang(lang, persist) {
    root.setAttribute('data-lang', lang);
    root.setAttribute('lang', lang);
    $$('[data-set-lang]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-set-lang') === lang));
    });
    // El alt de las imágenes no admite spans es/en: se cambia aquí
    $$('img[data-alt-es]').forEach(function (img) {
      img.setAttribute('alt', img.getAttribute('data-alt-' + lang) || img.getAttribute('alt'));
    });
    if (typeof updatePickerLabels === 'function') updatePickerLabels(lang);   // selector temporal de vista de proyectos
    if (persist) {
      try { localStorage.setItem('lang', lang); } catch (e) {}
      // El texto cambia de tamaño: se recalculan las posiciones del scroll
      requestRefresh();
    }
  }
  // El <head> ya resolvió el idioma (guardado o, por defecto, inglés); aquí solo se sincronizan botones, alt y aria
  setLang(root.getAttribute('data-lang') === 'es' ? 'es' : 'en', false);
  $$('[data-set-lang]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      hideLangTip(true);
      setLang(btn.getAttribute('data-set-lang'), true);
    });
  });

  /* ==== SELECTOR DE VISTA DE PROYECTOS — TEMPORAL, quitar al elegir ====
     (la paleta es fija: oscura, en data-palette del <html>; las reglas de la paleta clara siguen en el CSS sin uso)
     (borrar este bloque, el selector en index.html y css/style.css, y en la parte animada "projectsHook"
      y la rama de la vista que no se elija; la vista elegida se deja fija) */
  function updatePickerLabels(lang) {
    $$('[data-label-es]').forEach(function (btn) {
      var label = btn.getAttribute('data-label-' + (lang === 'en' ? 'en' : 'es'));
      btn.setAttribute('aria-label', label);
      if (btn.hasAttribute('title')) btn.setAttribute('title', label);
    });
  }
  var projectsHook = null;   // lo define la parte animada (montar / desmontar los ScrollTriggers de cada vista)
  function setProjects(n, persist) {
    if (n !== 'zoom' && n !== 'lista') n = 'zoom';
    root.setAttribute('data-projects', n);
    $$('[data-projects-set]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-projects-set') === n));
    });
    // La vista ya no se recuerda entre visitas: la web abre siempre en Zoom (el <head> borra la clave antigua)
    if (projectsHook) projectsHook(n, persist);
  }
  setProjects(root.getAttribute('data-projects') === 'lista' ? 'lista' : 'zoom', false);   // Zoom salvo ?projects=lista
  updatePickerLabels(root.getAttribute('data-lang'));
  $$('[data-projects-set]').forEach(function (btn) {
    btn.addEventListener('click', function () { setProjects(btn.getAttribute('data-projects-set'), true); });
  });
  /* ==== fin SELECTOR DE VISTA DE PROYECTOS — TEMPORAL ==== */

  /* ---------- Proyectos: desplegables (no dependen de GSAP) ----------
     Un único listener delegado. Zoom: cada panel es independiente. Lista: acordeón (solo una fila abierta). */
  var projectsEl = $('#trabajo');
  var refreshHook = null;   // lo define la parte animada: recalcula ScrollTrigger/Lenis de inmediato (cambio de vista)
  function setAcc(btn, open) {
    var panel = document.getElementById(btn.getAttribute('aria-controls'));
    btn.setAttribute('aria-expanded', String(open));
    if (panel) panel.classList.toggle('is-open', open);
  }
  if (projectsEl) {
    projectsEl.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-acc]');
      if (!btn || !projectsEl.contains(btn)) return;
      var open = btn.getAttribute('aria-expanded') !== 'true';
      if (open && btn.closest('.pl-row')) {
        $$('.pl-row [data-acc][aria-expanded="true"]', projectsEl).forEach(function (b) { if (b !== btn) setAcc(b, false); });
      }
      setAcc(btn, open);
    });
    // La altura de la lista cambia al abrir/cerrar: se recalcula al terminar la transición (en Zoom la escena es de altura fija)
    projectsEl.addEventListener('transitionend', function (e) {
      if (e.propertyName === 'grid-template-rows' && e.target.classList.contains('acc') &&
          root.getAttribute('data-projects') === 'lista') requestRefresh();
    });
  }

  /* ---------- Cabecera con fondo al hacer scroll ---------- */
  function onScroll() { header.classList.toggle('is-scrolled', window.scrollY > 10); }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- Menú móvil ---------- */
  function setMenu(open) {
    menuBtn.setAttribute('aria-expanded', String(open));
    menuPanel.classList.toggle('is-open', open);
    root.classList.toggle('menu-open', open);
    if (lenis) { open ? lenis.stop() : lenis.start(); }
    // Al abrir, el foco pasa al primer enlace del panel
    if (open) { var first = $('a', menuPanel); if (first) first.focus({ preventScroll: true }); }
  }
  menuBtn.addEventListener('click', function () {
    hideLangTip(true);
    setMenu(menuBtn.getAttribute('aria-expanded') !== 'true');
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && root.classList.contains('menu-open')) { setMenu(false); menuBtn.focus({ preventScroll: true }); }
  });
  onMedia(window.matchMedia('(min-width: 961px)'), function (e) {
    if (e.matches) setMenu(false);
  });

  /* ---------- Aviso de idioma ("nubecita") ----------
     Una vez cada vez que se abre la web (sessionStorage 'langTipSeen': no se repite al recargar ni al navegar dentro de la misma pestaña).
     Tampoco se muestra a quien ya eligió idioma. Aparece tras el hero (~1,2 s sin animación), apunta a la bandera del OTRO idioma y se cierra a los 6 s,
     al pulsar el selector, el menú, Esc o la "×". Es fixed y recibe clics solo en la burbuja: no tapa nada ni mueve el layout. */
  var langTip = $('#lang-tip');
  var langSwitch = $('#lang-switch');
  var langTipTimer = null, langTipShown = false, langTipDismissed = false, langTipFrame = 0;

  function placeLangTip() {
    if (!langTip || langTip.hidden || !langSwitch) return;
    var target = $('[data-set-lang][aria-pressed="false"]', langSwitch) || langSwitch;   // la bandera del idioma al que se puede cambiar
    var r = target.getBoundingClientRect();
    var box = langSwitch.getBoundingClientRect();
    var vw = root.clientWidth;
    var w = langTip.offsetWidth;
    var cx = r.left + r.width / 2;
    var left = Math.max(8, Math.min(cx - w + 32, vw - w - 8));
    langTip.style.left = left + 'px';
    langTip.style.top = (box.bottom + 12) + 'px';
    langTip.style.setProperty('--arrow-x', Math.max(16, Math.min(cx - left, w - 16)) + 'px');
  }
  function armLangTip(ms) {
    clearTimeout(langTipTimer);
    langTipTimer = setTimeout(function () { hideLangTip(false); }, ms);
  }
  function showLangTip() {
    if (!langTip || langTipShown || langTipDismissed || root.classList.contains('menu-open')) return;
    try {
      if (sessionStorage.getItem('langTipSeen')) return;
      sessionStorage.setItem('langTipSeen', '1');
    } catch (e) { return; }
    langTipShown = true;
    langTip.hidden = false;
    placeLangTip();
    void langTip.offsetWidth;   // el estado inicial se pinta antes de la transición
    langTip.classList.add('is-in');
    armLangTip(6000);
  }
  function hideLangTip(byUser) {
    if (byUser) langTipDismissed = true;   // si aún no había salido, ya no sale
    clearTimeout(langTipTimer);
    if (!langTip || langTip.hidden || !langTip.classList.contains('is-in')) return;
    langTip.classList.remove('is-in');
    setTimeout(function () { if (!langTip.classList.contains('is-in')) langTip.hidden = true; }, reduceMotion ? 0 : 600);
  }
  function scheduleLangTip(ms) { setTimeout(showLangTip, ms); }
  if (langTip) {
    $('#lang-tip-x').addEventListener('click', function () { hideLangTip(true); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && langTip.classList.contains('is-in')) hideLangTip(true); });
    // Mientras se lee (ratón encima o foco dentro) no se cierra solo
    langTip.addEventListener('mouseenter', function () { clearTimeout(langTipTimer); });
    langTip.addEventListener('mouseleave', function () { if (langTip.classList.contains('is-in')) armLangTip(2500); });
    langTip.addEventListener('focusin', function () { clearTimeout(langTipTimer); });
    langTip.addEventListener('focusout', function () { if (langTip.classList.contains('is-in')) armLangTip(2500); });
    window.addEventListener('resize', function () {
      if (langTipFrame) return;
      langTipFrame = window.requestAnimationFrame(function () { langTipFrame = 0; placeLangTip(); });
    });
  }
  // Sin animación del hero (sin GSAP o movimiento reducido): ~1,2 s. Con animación lo lanza el final de la intro (build); este es el respaldo
  if (!animate) scheduleLangTip(1200); else scheduleLangTip(7000);

  /* ---------- Enlaces ancla (con Lenis si existe) ---------- */
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="#"]');
    if (!a) return;
    e.preventDefault();
    if (root.classList.contains('menu-open')) {
      setMenu(false);
      menuBtn.focus({ preventScroll: true }); // al cerrar, el foco vuelve al botón
    }
    var hash = a.getAttribute('href');
    var target = hash.length > 1 ? $(hash) : null;
    if (hash === '#inicio') target = document.body;
    if (!target) return; // los destinos aún no existen
    // Enlace "saltar al contenido": el foco se traslada a <main>
    if (hash === '#contenido') {
      target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    }
    // Margen superior = el scroll-margin-top del CSS (altura de la cabecera + aire); Lenis no lo lee solo
    var margin = hash === '#inicio' ? 0 : (parseFloat(getComputedStyle(target).scrollMarginTop) || header.offsetHeight);
    if (lenis) {
      lenis.scrollTo(hash === '#inicio' ? 0 : target, { offset: -margin, duration: 1.4 });
    } else {
      var top = hash === '#inicio' ? 0 : target.getBoundingClientRect().top + window.scrollY - margin;
      window.scrollTo({ top: top, behavior: reduceMotion ? 'auto' : 'smooth' });
    }
  });

  /* ---------- Instagram: últimas publicaciones desde el feed JSON de Behold (https://behold.so) ----------
     Las 6 tarjetas del HTML son el respaldo: si el feed falla, tarda o viene vacío, no se toca nada.
     Si responde, se sustituyen por las 6 publicaciones más recientes con el mismo markup (.ig-item > .ig-card). */
  var BEHOLD_FEED_URL = 'https://feeds.behold.so/GkqtkWEOlePcAt71Etzn';
  var IG_MAX_POSTS = 6;
  var IG_TITLE_MAX = 42;
  var IG_PERMALINK_RE = /^https:\/\/www\.instagram\.com\//;
  var igAnimateHook = null;   // lo define la parte animada (initInstagram): anima y activa el tilt de las tarjetas nuevas

  function igNode(tag, cls, text) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  }
  function igBilingual(es, en) {   // <span class="es">…</span><span class="en">…</span>
    var frag = document.createDocumentFragment();
    frag.appendChild(igNode('span', 'es', es));
    frag.appendChild(igNode('span', 'en', en));
    return frag;
  }
  function igHttps(url) { return typeof url === 'string' && /^https:\/\//.test(url) ? url : ''; }
  function igIsVideoUrl(url) { return /\.(mp4|mov|m4v)(\?|#|$)/i.test(url || ''); }

  // Primera línea del caption con texto, sin emojis ni banderas, en una sola línea
  function igCleanLine(caption) {
    var lines = String(caption || '').split(/\r?\n/);
    for (var i = 0; i < lines.length; i++) {
      var s = lines[i]
        .replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u{E0020}-\u{E007F}︎️‍⃣]/gu, '')
        .replace(/\s+/g, ' ').trim();
      if (s) return s;
    }
    return '';
  }
  function igShorten(s, max) {
    if (s.length <= max) return s;
    var cut = s.slice(0, max - 1);
    var sp = cut.lastIndexOf(' ');
    if (sp > (max - 1) * 0.5) cut = cut.slice(0, sp);   // corta en límite de palabra (si no deja el título demasiado corto)
    return cut.replace(/[\s,.;:!?\-–—]+$/, '') + '…';
  }

  function igParseDate(ts) {
    // Behold da "+0000" sin dos puntos: Safari no lo acepta, se normaliza
    var d = new Date(String(ts || '').replace(/([+-]\d{2})(\d{2})$/, '$1:$2'));
    return isNaN(d.getTime()) ? null : d;
  }

  function igPostImage(p) {
    var sizes = p.sizes || {};
    var fallback = igHttps((sizes.large || sizes.full || sizes.medium || sizes.small || {}).mediaUrl);
    var src = '';
    if (p.mediaType === 'VIDEO') {
      src = igHttps(p.thumbnailUrl);
    } else {
      src = igHttps(p.mediaUrl);
      if (!src || igIsVideoUrl(src)) {   // carrusel cuyo primer elemento es un vídeo
        src = '';
        var kids = Array.isArray(p.children) ? p.children : [];
        for (var i = 0; i < kids.length && !src; i++) {
          var k = kids[i] || {};
          src = igHttps(k.thumbnailUrl) || (igIsVideoUrl(k.mediaUrl) ? '' : igHttps(k.mediaUrl));
        }
      }
    }
    return { src: src || fallback, fallback: fallback };
  }

  function igBuildItem(p) {
    if (!p || typeof p.permalink !== 'string' || !IG_PERMALINK_RE.test(p.permalink)) return null;
    var img = igPostImage(p);
    if (!img.src) return null;

    var line = igCleanLine(p.prunedCaption || p.caption);
    var title = igShorten(line, IG_TITLE_MAX);
    var hasVideo = p.mediaType === 'VIDEO' ||
      (Array.isArray(p.children) && p.children.some(function (c) { return c && c.mediaType === 'VIDEO'; }));
    var kind = p.mediaType === 'VIDEO' ? ['Reel', 'Reel']
      : p.mediaType === 'CAROUSEL_ALBUM' ? ['Carrusel', 'Carousel'] : ['Foto', 'Photo'];
    var date = igParseDate(p.timestamp);
    var fmt = { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' };
    var dEs = date ? new Intl.DateTimeFormat('es-ES', fmt).format(date) : '';
    var dEn = date ? new Intl.DateTimeFormat('en-US', fmt).format(date) : '';

    var li = igNode('li', 'ig-item');
    var a = igNode('a', 'ig-card');
    a.href = p.permalink;
    a.target = '_blank';
    a.rel = 'noopener';

    var im = document.createElement('img');
    im.src = img.src;
    if (line) {
      im.alt = igShorten(line, 125);
    } else {   // sin caption: alt bilingüe (setLang lo mantiene al cambiar de idioma)
      im.setAttribute('data-alt-es', 'Publicación de Instagram de @juancam.fm');
      im.setAttribute('data-alt-en', 'Instagram post by @juancam.fm');
      im.alt = im.getAttribute('data-alt-' + (root.getAttribute('data-lang') === 'en' ? 'en' : 'es'));
    }
    im.loading = 'lazy';
    im.decoding = 'async';
    if (img.fallback && img.fallback !== img.src) {   // la URL original de Instagram caduca: se cae al recorte alojado por Behold
      im.addEventListener('error', function onErr() {
        im.removeEventListener('error', onErr);
        im.src = img.fallback;
      });
    }
    a.appendChild(im);

    if (hasVideo) {
      var play = igNode('span', 'ig-play');
      play.setAttribute('aria-hidden', 'true');
      play.innerHTML = '<svg viewBox="0 0 10 10" focusable="false"><path d="M3 1.8v6.4L8 5z"/></svg>';   // markup fijo, sin datos del feed
      a.appendChild(play);
    }

    var shade = igNode('span', 'ig-shade');
    var name = igNode('span', 'ig-name');
    if (title) name.textContent = title; else name.appendChild(igBilingual('Publicación', 'Post'));
    var cat = igNode('span', 'ig-cat');
    cat.appendChild(igBilingual(kind[0] + (dEs ? ' · ' + dEs : ''), kind[1] + (dEn ? ' · ' + dEn : '')));
    shade.appendChild(name);
    shade.appendChild(cat);
    a.appendChild(shade);

    var sr = igNode('span', 'sr-only');
    sr.appendChild(igBilingual('(se abre en una pestaña nueva)', '(opens in a new tab)'));
    a.appendChild(sr);

    li.appendChild(a);
    return li;
  }

  function loadInstagramFeed() {
    var grid = $('#instagram .ig-grid');
    if (!grid || typeof fetch !== 'function') return;
    var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 6000);

    fetch(BEHOLD_FEED_URL, ctrl ? { signal: ctrl.signal } : undefined)
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (data) {
        clearTimeout(timer);
        var posts = data && Array.isArray(data.posts) ? data.posts.slice() : [];
        posts.sort(function (a, b) {   // más recientes primero (el feed ya viene así; por si acaso)
          var da = igParseDate(a && a.timestamp), db = igParseDate(b && b.timestamp);
          return (db ? db.getTime() : 0) - (da ? da.getTime() : 0);
        });
        var items = [];
        for (var i = 0; i < posts.length && items.length < IG_MAX_POSTS; i++) {
          var li = igBuildItem(posts[i]);
          if (li) items.push(li);
        }
        if (!items.length) return;   // sin publicaciones válidas: se quedan las tarjetas estáticas
        if (grid.replaceChildren) {
          grid.replaceChildren.apply(grid, items);
        } else {   // Safari < 14
          while (grid.firstChild) grid.removeChild(grid.firstChild);
          items.forEach(function (it) { grid.appendChild(it); });
        }
        if (igAnimateHook) igAnimateHook();
      })
      .catch(function (err) {
        clearTimeout(timer);
        if (window.console) console.warn('Feed de Instagram no disponible, se usan las tarjetas estáticas:', err);
      });
  }
  loadInstagramFeed();

  if (!animate) return;

  /* ======================================================================
     A partir de aquí: animaciones (GSAP + ScrollTrigger + Lenis)
     ====================================================================== */
  var gsap = window.gsap;
  var ScrollTrigger = window.ScrollTrigger;
  gsap.registerPlugin(ScrollTrigger);

  /* ---------- Lenis conectado con ScrollTrigger ---------- */
  // iOS/Safari: ignoreMobileResize evita el refresh que dispararía la barra de Safari al subir/bajar; autoRefreshEvents sin "load" (sí con resize):
  // el refresh de carga se hace aparte con requestRefresh (aplazado si ya se está haciendo scroll)
  ScrollTrigger.config({ ignoreMobileResize: true, autoRefreshEvents: 'visibilitychange,DOMContentLoaded,resize' });
  if (document.readyState !== 'complete') window.addEventListener('load', requestRefresh);

  if (typeof window.Lenis !== 'undefined') {
    // En táctil Lenis no sincroniza (syncTouch false, el valor por defecto en 1.1.x): se respeta el scroll nativo de iOS.
    // Un único raf: el ticker de GSAP (Lenis no tiene autoRaf activado)
    lenis = new window.Lenis({ duration: 1.2, smoothWheel: true, syncTouch: false });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
    gsap.ticker.lagSmoothing(0);
  }

  /* ---------- Splits manuales ---------- */
  // Título del hero: una letra por span (no depende del ancho). El texto accesible está en el .sr-only de cada idioma.
  function splitLetters(line) {
    var text = line.textContent;
    line.textContent = '';
    Array.prototype.forEach.call(text, function (ch) {
      var s = document.createElement('span');
      s.className = 'ch';
      s.setAttribute('aria-hidden', 'true');
      s.textContent = ch === ' ' ? '\u00A0' : ch;
      line.appendChild(s);
    });
  }

  // Posición absoluta en el documento ignorando transforms
  function docTop(el) {
    var y = 0;
    while (el) { y += el.offsetTop; el = el.offsetParent; }
    return y;
  }

  /* ---------- Construcción de todo tras cargar las fuentes ---------- */
  function build() {
    var name = $('#name');
    // Se parten las líneas de los dos idiomas (ES: MI / PORTFOLIO, EN: MY / PORTFOLIO); el idioma inactivo está en display:none
    var lines = $$('.line', name);
    lines.forEach(splitLetters);
    var allLetters = $$('.ch', name);
    // Solo se animan las letras del idioma activo (inglés por defecto; si no, el stagger contaría las letras ocultas y retrasaría la entrada).
    // Las del otro idioma quedan ya en su sitio: si se cambia de idioma (setLang) aparecen completas.
    var activeLang = root.getAttribute('data-lang') === 'es' ? 'es' : 'en';
    var letters = $$('.' + activeLang + ' .ch', name);
    var fades = $$('[data-fade]');
    var logo = $('.logo');
    var hero = $('#inicio');

    /* 1 y 2. Intro: letras del nombre, luego fades */
    gsap.set(allLetters, { yPercent: 0 });
    gsap.set(letters, { yPercent: 110 });
    gsap.set(name, { visibility: 'visible' });

    var intro = gsap.timeline({ delay: 0.15, onComplete: function () { scheduleLangTip(300); } });   // el aviso de idioma sale al acabar el hero
    intro
      .to(letters, { yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: 0.03 })
      .fromTo(fades, { autoAlpha: 0, y: 20 },
        { autoAlpha: 1, y: 0, duration: 0.9, ease: 'power3.out', stagger: 0.12 }, '-=0.7');

    /* 3. Scroll del nombre: se encoge y sube hasta convertirse en el logo */
    var scrollDist = function () { return window.innerHeight * 0.6; };
    var shrink = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: hero,
        start: 'top top',
        end: function () { return '+=' + scrollDist(); },
        scrub: true,
        invalidateOnRefresh: true
      }
    });
    var SCALE = 0.18;
    // Las dos palabras se separan en horizontal (la primera a la derecha, la segunda a la izquierda): índice par/impar,
    // igual para ES (MI, PORTFOLIO) y EN (MY, PORTFOLIO) porque cada idioma tiene dos líneas.
    shrink
      .to(name, {
        scale: SCALE,
        // Compensa el scroll natural para que el nombre llegue a la altura del logo
        y: function () {
          var targetTop = header.offsetHeight / 2 - (name.offsetHeight * SCALE) / 2;
          return scrollDist() + targetTop - docTop(name);
        },
        duration: 1
      }, 0)
      .to(name, { opacity: 0, duration: 0.4 }, 0.6)
      .to(lines, { xPercent: function (i) { return i % 2 ? -6 : 6; }, duration: 1 }, 0)
      .fromTo(logo, { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0.6);

    /* 4. Panel de vídeo: revelado con clip-path + parallax interno */
    var panel = $('#video-panel');
    gsap.fromTo(panel,
      { clipPath: 'inset(100% 0% 0% 0%)' },
      {
        clipPath: 'inset(0% 0% 0% 0%)', duration: 1.4, ease: 'expo.out',
        onComplete: function () { gsap.set(panel, { clearProps: 'clipPath' }); },
        scrollTrigger: { trigger: panel, start: 'top 88%', once: true }
      });
    gsap.fromTo('#video-bg', { yPercent: -8 }, {
      yPercent: 8, ease: 'none',
      scrollTrigger: { trigger: panel, start: 'top bottom', end: 'bottom top', scrub: true }
    });
    gsap.from($$('#featured-meta > *'), {
      opacity: 0, y: 30, duration: 1, ease: 'power3.out', stagger: 0.12,
      scrollTrigger: { trigger: '#featured-meta', start: 'top 88%', once: true }
    });

    /* 5. Reels: entrada escalonada + inclinación 3D con el ratón. La sección está oculta (hidden en el HTML): no se crea ningún
       trigger ni tilt sobre nodos invisibles. Al quitarle "hidden" se activa sola. */
    var reelsSec = $('#reels');
    if (reelsSec && !reelsSec.hidden) {
      gsap.from($$('.reel-item', reelsSec), {
        opacity: 0, y: 40, duration: 1, ease: 'power3.out', stagger: 0.12,
        scrollTrigger: { trigger: $('.reels-grid', reelsSec), start: 'top 88%', once: true }
      });
      initReelTilt($$('.reel-card', reelsSec));
    }

    /* 5b. Instagram: titular por letras + entrada escalonada + el mismo tilt/brillo que los reels */
    initInstagram();

    /* 6. Proyectos: titular por letras + la vista elegida (Zoom o Lista) */
    initProjects();

    /* 7. Secciones finales. Viven fuera del gsap.context de Proyectos: el cambio de vista no las revierte */
    initMoreWork();
    initAbout();
    initContact();

    ScrollTrigger.refresh();
    warmProjectImages(mountedView);
  }

  /* ======================================================================
     PROYECTOS
     Vista Zoom: cada .pz-item es alto (150svh) y su escena (.pz-stage) es position:sticky; un ScrollTrigger con scrub
       (sin pin de GSAP: no hay pin-spacers que puedan quedar fantasma) expande la imagen y luego muestra el texto.
     Vista Lista: filas escalonadas + vista previa flotante (listeners únicos, creados una sola vez).
     Los ScrollTriggers de cada vista viven en un gsap.context: al cambiar de vista se hace revert() (los destruye
     y limpia los estilos en línea) y se monta solo la vista activa.
     ====================================================================== */
  var zoomCtx = null, listCtx = null, mountedView = null;
  var hidePreview = function () {};

  // Titular: letras en máscara; el texto original queda en un .sr-only (las letras son aria-hidden)
  function splitHeading(span) {
    var text = span.textContent;
    span.textContent = '';
    var sr = document.createElement('span');
    sr.className = 'sr-only';
    sr.textContent = text;
    var vis = document.createElement('span');
    vis.setAttribute('aria-hidden', 'true');
    Array.prototype.forEach.call(text, function (ch) {
      var c = document.createElement('span');
      c.className = 'ch';
      c.textContent = ch === ' ' ? '\u00A0' : ch;
      vis.appendChild(c);
    });
    span.appendChild(sr);
    span.appendChild(vis);
  }

  function mountZoom() {
    zoomCtx = gsap.context(function () {
      var isMobile = function () { return window.matchMedia('(max-width: 768px)').matches; };
      $$('.pz-item').forEach(function (item) {
        var media = $('.pz-media', item);
        var img = $('.pm', media);
        var texts = $$('.pz-text > *', item);
        var count = $('.pz-count', item);
        function ready(self) { item.classList.toggle('is-on', self.progress > 0.7); }
        var tl = gsap.timeline({
          defaults: { ease: 'none' },
          scrollTrigger: {
            trigger: item,
            start: 'top 80%',
            // Termina justo cuando la escena sticky se suelta (el fondo del bloque llega al fondo de la ventana): el scroll
            // siempre mueve algo; no hay tramo "muerto" con la escena fija. El alto lo da el CSS (150svh), no un cálculo en JS.
            end: 'bottom bottom',
            scrub: true,
            invalidateOnRefresh: true,
            onUpdate: ready,
            onRefresh: ready
          }
        });
        tl.fromTo(media,
            { clipPath: function () { return isMobile() ? 'inset(8% 8% 8% 8% round 12px)' : 'inset(18% 18% 18% 18% round 18px)'; } },
            { clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'power1.inOut', duration: 0.72 }, 0)
          .fromTo(img,
            { scale: function () { return isMobile() ? 1.12 : 1.25; } },
            { scale: 1, ease: 'power1.inOut', duration: 0.72 }, 0)
          // fromTo (no from): con invalidateOnRefresh, un from() leería como valor final el estado inicial y el texto no aparecería
          .fromTo(texts, { opacity: 0, y: 28 }, { opacity: 1, y: 0, duration: 0.12, stagger: 0.035 }, 0.66)
          .fromTo(count, { opacity: 0 }, { opacity: 1, duration: 0.2 }, 0.4);   // sin fondo propio: aparece cuando la imagen ya cubre su zona
        // Relleno hasta 1: el último tramo es un breve margen de lectura con el texto ya completo
        tl.to({}, { duration: Math.max(0, 1 - tl.duration()) }, tl.duration());
      });
    }, projectsEl);
  }

  function mountList() {
    listCtx = gsap.context(function () {
      gsap.from($$('.pl-row'), {
        opacity: 0, y: 40, duration: 0.9, ease: 'power3.out', stagger: 0.1,
        clearProps: 'opacity,transform',   // para que el opacity del hover (CSS) mande después
        scrollTrigger: { trigger: '.pl-list', start: 'top 88%', once: true }
      });
    }, projectsEl);
  }

  function unmountViews() {
    if (zoomCtx) { zoomCtx.revert(); zoomCtx = null; }
    if (listCtx) { listCtx.revert(); listCtx = null; }
    $$('.pz-item', projectsEl).forEach(function (it) { it.classList.remove('is-on'); });
    hidePreview();
  }

  // Vista previa flotante de la lista (se llama una sola vez; los listeners no se duplican al cambiar de vista)
  function initListPreview() {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    var list = $('.pl-list'), pv = $('.pl-preview'), track = $('.pl-preview-track');
    if (!list || !pv || !track) return;
    var rows = $$('.pl-row', list);
    var n = rows.length;
    // Las diapositivas se clonan de las imágenes de cada fila: la imagen/placeholder se define una sola vez en el HTML
    rows.forEach(function (row) {
      var pm = $('.pl-media .pm', row);
      if (!pm) return;
      var slide = document.createElement('div');
      slide.className = 'pl-preview-slide';
      slide.appendChild(pm.cloneNode(true));
      track.appendChild(slide);
    });
    track.style.height = (n * 100) + '%';
    gsap.set(pv, { xPercent: -50, yPercent: -50, scale: 0.8, autoAlpha: 0, rotation: 0 });
    var xTo = gsap.quickTo(pv, 'x', { duration: 0.5, ease: 'power3' });
    var yTo = gsap.quickTo(pv, 'y', { duration: 0.5, ease: 'power3' });
    var rTo = gsap.quickTo(pv, 'rotation', { duration: 0.5, ease: 'power3' });
    var visible = false, current = -1, lastX = 0, rotTimer = null;

    function show(e) {
      if (visible) return;
      visible = true;
      lastX = e.clientX;
      gsap.set(pv, { x: e.clientX, y: e.clientY });
      gsap.to(pv, { autoAlpha: 1, scale: 1, duration: 0.45, ease: 'power3.out', overwrite: 'auto' });
    }
    hidePreview = function () {
      clearTimeout(rotTimer);
      if (!visible) return;
      visible = false;
      current = -1;
      gsap.to(pv, { autoAlpha: 0, scale: 0.8, rotation: 0, duration: 0.3, ease: 'power2.in', overwrite: 'auto' });
    };
    function setIndex(i) {
      if (i === current) return;
      var first = current === -1;
      current = i;
      var y = -(100 / n) * i;
      if (first) gsap.set(track, { yPercent: y });
      else gsap.to(track, { yPercent: y, duration: 0.6, ease: 'power3.inOut', overwrite: 'auto' });   // desplazamiento vertical entre proyectos
    }

    list.addEventListener('pointerover', function (e) {
      if (e.pointerType === 'touch') return;
      var btn = e.target.closest('.pl-btn');
      if (!btn) { hidePreview(); return; }   // sobre el desplegable no hay vista previa
      show(e);
      setIndex(rows.indexOf(btn.closest('.pl-row')));
    });
    list.addEventListener('pointermove', function (e) {
      if (!visible) return;
      xTo(e.clientX);
      yTo(e.clientY);
      // Ligera rotación según la velocidad horizontal; vuelve a 0 al parar
      rTo(Math.max(-6, Math.min(6, (e.clientX - lastX) * 0.35)));
      lastX = e.clientX;
      clearTimeout(rotTimer);
      rotTimer = setTimeout(function () { rTo(0); }, 90);
    });
    list.addEventListener('pointerleave', hidePreview);
  }

  // Las miniaturas de Proyectos pasan a carga normal y se decodifican en reposo: así el primer cuadro en el que entran en
  // pantalla (clip-path + escala) no incluye la descarga ni el decodificado de un JPG grande (era un microtirón al llegar a cada proyecto)
  function warmProjectImages(view) {
    var sel = view === 'lista' ? '#vista-lista .pm img' : '#vista-zoom .pm img';
    whenIdle(function () {
      $$(sel).forEach(function (img) {
        img.loading = 'eager';
        if (img.decode) img.decode().catch(function () {});
      });
    });
  }

  function mountView(view) {
    mountedView = view;
    if (view === 'lista') mountList(); else mountZoom();
  }

  function initProjects() {
    if (!projectsEl) return;

    // Titular: revelado de letras al entrar en pantalla (una vez). Se parten los dos idiomas.
    var titleLns = $$('.projects-title .ln');
    titleLns.forEach(splitHeading);
    var titleChars = $$('.projects-title .ch');
    gsap.set(titleChars, { yPercent: 110 });
    gsap.to(titleChars, {
      yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: 0.04,
      scrollTrigger: { trigger: '.projects-title', start: 'top 88%', once: true }
    });

    initListPreview();
    mountView(root.getAttribute('data-projects') === 'lista' ? 'lista' : 'zoom');

    refreshHook = function () {
      ScrollTrigger.refresh();
      if (lenis) lenis.resize();
    };

    // Cambio de vista (selector temporal): se destruye la vista anterior, se monta la nueva y se recalcula todo
    projectsHook = function (view, persist) {
      if (view === mountedView) return;
      unmountViews();
      mountView(view);
      refreshHook();
      warmProjectImages(view);
      // El documento cambia de altura de golpe: si ya se estaba dentro o por debajo de Proyectos, se vuelve al inicio de la sección
      var top = docTop(projectsEl);
      if (persist && window.scrollY > top - window.innerHeight * 0.5) {
        if (lenis) lenis.scrollTo(top, { immediate: true });
        else window.scrollTo(0, top);
      }
    };
  }

  // Titular con letras en máscara que entra al llegar a pantalla (una vez). Se parten los dos idiomas.
  function initSectionTitle(title) {
    if (!title) return;
    $$('.ln', title).forEach(splitHeading);
    var chars = $$('.ch', title);
    gsap.set(chars, { yPercent: 110 });
    gsap.to(chars, {
      yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: 0.04,
      scrollTrigger: { trigger: title, start: 'top 88%', once: true }
    });
  }

  // Más trabajos: titular + tarjetas escalonadas + el mismo tilt/brillo de los reels (una sola llamada: sin listeners duplicados)
  function initMoreWork() {
    var sec = $('#mas-trabajos');
    if (!sec) return;
    initSectionTitle($('.sec-title', sec));
    gsap.from($$('.more-item', sec), {
      opacity: 0, y: 40, duration: 1, ease: 'power3.out', stagger: 0.12,
      clearProps: 'opacity,transform',
      scrollTrigger: { trigger: $('.more-grid', sec), start: 'top 88%', once: true }
    });
    initReelTilt($$('.more-card', sec));
  }

  // Sobre mí: titular + revelado suave escalonado (los elementos que entran a la vez salen en cascada)
  function initAbout() {
    var sec = $('#sobre-mi');
    if (!sec) return;
    initSectionTitle($('.sec-title', sec));
    // Los bloques dentro de un contenedor [hidden] (CV oculto) no cuentan: sin triggers sobre nodos invisibles
    var items = $$('[data-reveal]', sec).filter(function (el) { return !el.closest('[hidden]'); });
    if (!items.length) return;
    gsap.set(items, { opacity: 0, y: 32 });
    ScrollTrigger.batch(items, {
      start: 'top 90%', once: true,
      onEnter: function (batch) {
        gsap.to(batch, { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out', stagger: 0.12, overwrite: true, clearProps: 'opacity,transform' });
      }
    });
  }

  // Contacto: titular gigante + resto del bloque en cascada
  function initContact() {
    var sec = $('#contacto');
    if (!sec) return;
    initSectionTitle($('.contact-title', sec));
    var parts = $$('.contact-main > *, .contact-links li', sec);
    gsap.from(parts, {
      opacity: 0, y: 30, duration: 0.9, ease: 'power3.out', stagger: 0.1,
      clearProps: 'opacity,transform',
      scrollTrigger: { trigger: $('.contact-grid', sec), start: 'top 88%', once: true }
    });
  }

  function initInstagram() {
    var igEl = $('#instagram');
    if (!igEl) return;
    $$('.ig-title .ln', igEl).forEach(splitHeading);
    var igChars = $$('.ig-title .ch', igEl);
    gsap.set(igChars, { yPercent: 110 });
    gsap.to(igChars, {
      yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: 0.04,
      scrollTrigger: { trigger: '.ig-title', start: 'top 88%', once: true }
    });
    revealIgItems(false);

    // Si el feed de Behold llega después de construir: se animan las tarjetas nuevas
    // (las antiguas y sus listeners de tilt salen del DOM con replaceChildren, así que no hay duplicados)
    // Sin ScrollTrigger.refresh(): las tarjetas nuevas tienen el mismo aspect-ratio, la altura no cambia, y un refresh a mitad de scroll era un tirón
    igAnimateHook = function () {
      revealIgItems(true);
    };
  }

  // Entrada escalonada + tilt de las tarjetas que haya ahora en la rejilla (estáticas o las del feed).
  // Cada conjunto se anima una vez: el tween anterior (y su ScrollTrigger) se destruye antes de crear el nuevo.
  var igTween = null;
  function revealIgItems(swapped) {
    var igSection = $('#instagram');
    var grid = $('.ig-grid', igSection);
    if (!grid) return;
    if (igTween) {
      if (igTween.scrollTrigger) igTween.scrollTrigger.kill();
      igTween.kill();
      igTween = null;
    }
    var vars = {
      opacity: 0, y: 40, duration: 1, ease: 'power3.out', stagger: 0.08,
      clearProps: 'opacity,transform'
    };
    // Si la rejilla ya está a la vista no hay disparador que esperar: se anima ya (nunca quedan tarjetas a opacity 0)
    if (!(swapped && grid.getBoundingClientRect().top < window.innerHeight * 0.88)) {
      vars.scrollTrigger = { trigger: grid, start: 'top 88%', once: true };
    }
    igTween = gsap.from($$('.ig-item', igSection), vars);
    initReelTilt($$('.ig-card', igSection));
  }

  // Inclinación 3D (solo con ratón/puntero fino; en táctil no se activa). Se llama una sola vez.
  function initReelTilt(cards) {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    var MAX = 8; // grados
    cards.forEach(function (card) {
      var item = card.parentNode; // los listeners van en el contenedor (sin transformar) para evitar parpadeos en el borde
      gsap.set(card, { transformPerspective: 800 });
      var rx = gsap.quickTo(card, 'rotationX', { duration: 0.5, ease: 'power3.out' });
      var ry = gsap.quickTo(card, 'rotationY', { duration: 0.5, ease: 'power3.out' });
      // quickTo sobre 'scale' no es reiniciable (GSAP avisa en consola): se anima scaleX y scaleY por separado
      var scX = gsap.quickTo(card, 'scaleX', { duration: 0.5, ease: 'power3.out' });
      var scY = gsap.quickTo(card, 'scaleY', { duration: 0.5, ease: 'power3.out' });
      function sc(v) { scX(v); scY(v); }

      function move(e) {
        if (e.pointerType === 'touch') return;
        var r = card.getBoundingClientRect();
        var px = Math.min(Math.max((e.clientX - r.left) / r.width, 0), 1);
        var py = Math.min(Math.max((e.clientY - r.top) / r.height, 0), 1);
        ry((px - 0.5) * 2 * MAX);
        rx(-(py - 0.5) * 2 * MAX);
        sc(1.02);
        card.style.setProperty('--gx', (px * 100) + '%');
        card.style.setProperty('--gy', (py * 100) + '%');
        card.classList.add('is-tilting');
      }
      // Reposo: pointerleave, pointercancel (el navegador toma el gesto, p. ej. scroll táctil) y cualquier toque.
      // En pantallas táctiles/híbridas la tarjeta nunca se queda inclinada.
      function reset() {
        rx(0); ry(0); sc(1);
        card.classList.remove('is-tilting');
      }
      function touchReset(e) { if (e.pointerType === 'touch') reset(); }
      item.addEventListener('pointerenter', move);
      item.addEventListener('pointermove', move);
      item.addEventListener('pointerleave', reset);
      item.addEventListener('pointercancel', reset);
      item.addEventListener('pointerdown', touchReset);
    });
  }

  // Se espera a la fuente (Inter Tight 800 si no hay SF del sistema: el título del hero se mide con ella). Si tarda demasiado, se continúa
  // igualmente (máx. 2,5 s); al terminar de cargar se recalculan los triggers (invalidateOnRefresh vuelve a medir el título)
  var fontsReady = Promise.resolve();
  if (document.fonts && document.fonts.ready) {
    fontsReady = document.fonts.ready;
    if (!root.classList.contains('has-sf') && document.fonts.load) {
      fontsReady = Promise.all([document.fonts.load('800 1em "Inter Tight"').catch(function () {}), fontsReady]);
    }
    fontsReady.then(requestRefresh);
  }
  Promise.race([fontsReady, new Promise(function (res) { setTimeout(res, 2500); })]).then(function () {
    try {
      build();
    } catch (err) {
      // Ante cualquier fallo, el contenido debe quedar visible
      root.classList.remove('js-anim');
      if (window.console) console.warn('Animaciones desactivadas:', err);
    }
  });
})();
