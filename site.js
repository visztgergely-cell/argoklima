/* Shared on every page: mobile menu (hamburger) and the footer year. */
(function () {
  'use strict';

  var toggle = document.querySelector('.nav-toggle');
  var nav = document.getElementById('site-nav');

  if (toggle && nav) {
    var closeNav = function () {
      nav.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
    };
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', String(open));
    });
    nav.addEventListener('click', function (e) {
      if (e.target.closest('a')) closeNav();
    });
    document.addEventListener('click', function (e) {
      if (!e.target.closest('.site-header')) closeNav();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeNav();
    });
  }

  /* ---------- Menu highlight follows the section (homepage) ----------
     The black pill slides to the clicked item and tracks the section in view
     while scrolling. In the hamburger dropdown the item simply switches. */
  if (nav) {
    var links = Array.prototype.slice.call(nav.querySelectorAll('a'));
    // only same-page links ("#valaszto"); on other pages the menu leads back home
    var spy = links.map(function (a) {
      var h = a.getAttribute('href');
      if (h === '#') return { a: a, el: null };
      if (h.charAt(0) !== '#') return null;
      var el = document.getElementById(h.slice(1));
      return el ? { a: a, el: el } : null;
    }).filter(Boolean);

    if (spy.length > 1) {
      var ink = document.createElement('span');
      ink.className = 'nav-ink';
      ink.setAttribute('aria-hidden', 'true');
      nav.insertBefore(ink, nav.firstChild);
      nav.classList.add('has-ink');

      var current = links.find(function (a) { return a.classList.contains('on'); }) || spy[0].a;
      var lockUntil = 0, unlockTimer;

      var placeInk = function () {
        ink.style.left = current.offsetLeft + 'px';
        ink.style.top = current.offsetTop + 'px';
        ink.style.width = current.offsetWidth + 'px';
        ink.style.height = current.offsetHeight + 'px';
      };
      var setActive = function (a) {
        if (a === current) return;
        current.classList.remove('on');
        current.removeAttribute('aria-current');
        current = a;
        a.classList.add('on');
        a.setAttribute('aria-current', 'location');
        placeInk();
      };

      // the section whose top has passed just below the fixed menu
      var fromScroll = function () {
        if (Date.now() < lockUntil) return;
        var line = 120;
        var active = spy[0].a;
        spy.forEach(function (s) {
          if (s.el && s.el.getBoundingClientRect().top <= line) active = s.a;
        });
        // bottom of the page: the last item wins
        if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) active = spy[spy.length - 1].a;
        setActive(active);
      };

      links.forEach(function (a) {
        a.addEventListener('click', function () {
          if (!spy.some(function (s) { return s.a === a; })) return;
          setActive(a);
          // hold the highlight on the target while the page scrolls there
          lockUntil = Date.now() + 1500;
        });
      });

      window.addEventListener('scroll', function () {
        // release the click lock shortly after the smooth scroll stops
        if (Date.now() < lockUntil) {
          clearTimeout(unlockTimer);
          unlockTimer = setTimeout(function () { lockUntil = 0; }, 150);
          return;
        }
        fromScroll();
      }, { passive: true });

      window.addEventListener('resize', placeInk);
      if ('ResizeObserver' in window) new ResizeObserver(placeInk).observe(nav);   // menu switched layout or its fonts loaded
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeInk);
      window.addEventListener('load', function () { placeInk(); fromScroll(); });
      placeInk();
      // slide only after the first placement
      requestAnimationFrame(function () { nav.classList.add('ink-ready'); });
    }
  }

  var year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();
})();
