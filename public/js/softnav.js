/* bhd-softnav 1.3 — 27 Sep 2026 (1.1: same-page #fragment links no longer trigger a reload; 1.2: kept head
   stylesheets are no longer moved when the head is reordered — moving a live <link rel=stylesheet> makes
   Chrome drop the sheet and refetch it, which left every inner-to-inner navigation unstyled, Times New
   Roman on white, for the length of one revalidation round trip; 1.3: optional waitImages - the next
   page's hero photo is fetched on hover and waited for (at most 600 ms), so it no longer pops in after
   the fade). Canonical copy: mcflynn80/bayhousedigital, src/softnav.js.
   Why it exists: PAGE-TRANSITIONS.md in that repo (the white flash between pages in Chrome
   and Edge that nothing on the page could cure). What it does: a click on an in-site link
   fetches the next page and loads it INTO this document — title, head styles, body class,
   the regions you name — inside a same-document View Transition, so the page is never torn
   down and the browser never has a between-pages moment to paint. The old content
   cross-fades to the new (.25s); elements you give a view-transition-name in CSS (the header)
   hold still. Back/Forward, scroll position, focus and hover-prefetch are handled. Anything
   it can't handle (another origin, a file, a modifier-click, target=, download, a failed
   fetch, a page without the regions) falls back to a normal page load.

   Usage, once, after the page's own scripts:
     bhdSoftNav({
       regions: ['header.top', 'main#top', 'body > footer'],  // innerHTML swapped, in this order
       allow: u => u.pathname.startsWith('/'),                // optional extra filter (URL object)
       init: () => {},                                        // optional: re-run per-page setup
       rerunScripts: true,                                    // re-execute the new page's inline body scripts
       waitImages: '.hero img'                                // optional: up to 3 images of the next page (a CSS
     });                                                      //   selector) are fetched on hover and awaited, max 600 ms
   CSS that goes with it (adjust the header selector):
     header.top { view-transition-name: site-header; }
     ::view-transition-old(root) { animation: .25s ease-in both pt-out; }
     ::view-transition-new(root) { animation: .25s ease-out both pt-in; }
     ::view-transition-old(site-header), ::view-transition-new(site-header) { animation-duration: .2s; }
     @keyframes pt-out { to { opacity: 0 } }  @keyframes pt-in { from { opacity: 0 } }
   Do NOT also enable cross-document transitions (@view-transition { navigation: auto }).

   Per-page scripts: with rerunScripts, every classic inline <script> in the new page's <body>
   (not type=module/ld+json, not the one that calls bhdSoftNav) is executed again after the
   swap, wrapped in a block so top-level const/let can't collide, with DOMContentLoaded/load
   listeners fired immediately. Scripts must therefore be safe to run more than once on a
   page: check for your elements and return if they're absent; don't add document-level
   listeners without a guard; stop timers when their elements leave the DOM (el.isConnected). */
(function () {
  window.bhdSoftNav = function (cfg) {
    if (window.__bhdNav || !window.fetch || !window.DOMParser || !history.pushState) return;
    window.__bhdNav = true;
    cfg = cfg || {};
    const regions = cfg.regions || ['header', 'main', 'footer'];
    const pages = new Map();
    const key = u => u.origin + u.pathname + u.search;
    const isPage = u => u.origin === location.origin && !/\.(?!html?$)[a-z0-9]{1,5}$/i.test(u.pathname) && (!cfg.allow || cfg.allow(u));
    const styleKey = n => n.tagName === 'LINK' ? 'link:' + new URL(n.getAttribute('href'), n.baseURI).href : 'style:' + n.textContent;

    function load(u) {
      const k = key(u);
      if (!pages.has(k)) pages.set(k, fetch(k, { credentials: 'same-origin' }).then(r => {
        if (!r.ok || !/text\/html/.test(r.headers.get('content-type') || '')) throw new Error('HTTP ' + r.status);
        return r.text();
      }).then(t => {
        const d = new DOMParser().parseFromString(t, 'text/html');
        if (!d.querySelector('base[href]')) { const b = d.createElement('base'); b.href = u.href; d.head.prepend(b); }  // resolve the new page's relative URLs (e.g. ../css/site.css) against its own address, not the current one
        if (!regions.every(s => d.querySelector(s))) throw new Error('not a site page');
        if (cfg.waitImages) d.__imgs = heroImages(d, u);
        return d;
      }).catch(e => { pages.delete(k); throw e; }));
      return pages.get(k);
    }

    // The next page's hero photo(s): fetched and decoded as soon as its HTML arrives (usually on
    // hover), so the swap can wait for them instead of showing an empty hero that the photo pops into.
    function heroImages(d, u) {
      const imgs = [...d.querySelectorAll(cfg.waitImages)].slice(0, 3).map(i => {
        const src = i.getAttribute('src'); if (!src) return Promise.resolve();
        const im = new Image(); im.src = new URL(src, u.href).href;
        return im.decode ? im.decode().catch(() => {}) : Promise.resolve();
      });
      return Promise.all(imgs);
    }

    // Head stylesheets: make the live head's <link rel=stylesheet>/<style> set match the new
    // page's, reusing identical ones. New external sheets are fetched before the swap so the
    // new content never renders unstyled.
    function prepareStyles(d) {
      const want = [...d.head.querySelectorAll('link[rel~="stylesheet"], style')];
      const have = new Map([...document.head.querySelectorAll('link[rel~="stylesheet"], style')].map(n => [styleKey(n), n]));
      const plan = want.map(n => {
        const k = styleKey(n);
        if (have.has(k)) return { node: have.get(k), keep: true };
        const c = document.importNode(n, true);
        if (c.tagName === 'LINK') c.setAttribute('href', new URL(n.getAttribute('href'), n.baseURI).href);
        return { node: c, keep: false };
      });
      const waits = plan.filter(p => !p.keep && p.node.tagName === 'LINK').map(p => new Promise(res => {
        const pre = document.createElement('link'); pre.rel = 'preload'; pre.as = 'style'; pre.href = p.node.href;
        pre.onload = pre.onerror = () => { pre.remove(); res(); }; document.head.appendChild(pre);
        setTimeout(res, 4000);
      }));
      // Kept nodes are never moved: re-inserting a live <link rel=stylesheet> (even into the place
      // it already occupies) makes Chrome drop its sheet and fetch it again, and the page renders
      // unstyled until that round trip ends. New nodes go in after the plan node before them.
      return Promise.all(waits).then(() => () => {
        const keep = new Set(plan.map(p => p.node));
        have.forEach(n => { if (!keep.has(n)) n.remove(); });
        const firstKept = plan.find(p => p.keep);
        let anchor = null;
        plan.forEach(p => {
          if (!p.keep) { if (anchor) anchor.after(p.node); else if (firstKept) firstKept.node.before(p.node); else document.head.appendChild(p.node); }
          anchor = p.node;
        });
      });
    }

    function runScripts(d) {
      const mine = /bhdSoftNav\s*\(/;
      const scripts = [...d.body.querySelectorAll('script')].filter(s => !s.src && (!s.type || s.type === 'text/javascript')).filter(s => !mine.test(s.textContent));
      if (!scripts.length) return;
      const dAdd = document.addEventListener, wAdd = window.addEventListener;
      const shim = (orig, self) => function (t, fn, o) { if (t === 'DOMContentLoaded' || t === 'load') { queueMicrotask(() => { try { fn.call(self, new Event(t)); } catch (e) { console.error(e); } }); return; } return orig.call(self, t, fn, o); };
      document.addEventListener = shim(dAdd, document); window.addEventListener = shim(wAdd, window);
      try {
        scripts.forEach(s => { const el = document.createElement('script'); el.textContent = '{\n' + s.textContent + '\n}'; document.body.appendChild(el); el.remove(); });
      } finally { document.addEventListener = dAdd; window.addEventListener = wAdd; }
    }

    function apply(d, applyStyles, hash, y) {
      document.title = d.title;
      const copyAttr = (sel, attr) => { const a = document.querySelector(sel), b = d.querySelector(sel); if (a && b) a.setAttribute(attr, b.getAttribute(attr) || ''); };
      copyAttr('meta[name="description"]', 'content'); copyAttr('link[rel="canonical"]', 'href'); copyAttr('meta[name="theme-color"]', 'content');
      document.documentElement.className = d.documentElement.className; document.body.className = d.body.className;
      applyStyles();
      regions.forEach(s => { document.querySelector(s).innerHTML = d.querySelector(s).innerHTML; });
      const t = hash && document.getElementById(decodeURIComponent(hash.slice(1)));
      if (t) t.scrollIntoView({ block: 'start', behavior: 'instant' }); else scrollTo({ top: y || 0, left: 0, behavior: 'instant' });
      if (cfg.rerunScripts !== false) runScripts(d);
      if (cfg.init) cfg.init();
      const main = document.querySelector(regions.find(s => /main/.test(s)) || regions[Math.min(1, regions.length - 1)]);
      if (main) { main.tabIndex = -1; main.focus({ preventScroll: true }); }
    }

    let seq = 0;
    async function navigate(u, push) {
      const my = ++seq;
      document.documentElement.classList.add('nav-busy');
      try {
        const d = await load(u);
        const applyStyles = await prepareStyles(d);
        if (d.__imgs) await Promise.race([d.__imgs, new Promise(r => setTimeout(r, 600))]);
        if (my !== seq) return;
        if (cfg.before) cfg.before();
        if (push) { history.replaceState({ bhd: 1, y: scrollY }, ''); history.pushState({ bhd: 1, y: 0 }, '', u.href); }
        here = key(u);
        const y = push ? 0 : (history.state && history.state.y) || 0;
        const go = () => apply(d, applyStyles, u.hash, y);
        if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) await document.startViewTransition(go).finished.catch(() => {});
        else go();
      } catch (e) {
        if (my === seq) location.href = u.href;
      } finally {
        if (my === seq) document.documentElement.classList.remove('nav-busy');
      }
    }

    document.addEventListener('click', e => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest('a[href]');
      if (!a || a.target || a.hasAttribute('download') || a.getAttribute('href').startsWith('#') || /^(mailto|tel|javascript):/i.test(a.getAttribute('href'))) return;
      const u = new URL(a.href, location.href);
      if (!isPage(u)) return;
      e.preventDefault();
      if (key(u) === key(location)) {
        if (u.hash) { const t = document.getElementById(decodeURIComponent(u.hash.slice(1))); if (t) t.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
        else scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      navigate(u, true);
    });
    document.addEventListener('pointerover', e => {
      const a = e.target.closest && e.target.closest('a[href]'); if (!a || a.target) return;
      const u = new URL(a.href, location.href);
      if (isPage(u) && key(u) !== key(location)) load(u).catch(() => {});
    }, { passive: true });
    // Back/Forward. A same-page fragment change (a click on "#section", or Back from one) also
    // fires popstate: the page is already right, so leave it alone. Only a page change acts.
    let here = key(location);
    addEventListener('popstate', () => {
      const now = key(location);
      if (now === here) return;
      here = now;
      if (history.state && history.state.bhd) navigate(new URL(location.href), false); else location.reload();
    });
    // For navigation a site drives from JavaScript (location.href = ...): bhdNavigate('/next/') instead.
    window.bhdNavigate = u => { const url = new URL(u, location.href); if (isPage(url) && key(url) !== key(location)) navigate(url, true); else location.href = url.href; };
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    history.replaceState({ bhd: 1, y: scrollY }, '');
  };
})();
