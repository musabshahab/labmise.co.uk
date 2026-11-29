/* LABMISE — site behaviour. No dependencies, no tracking. */
(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  /* ---------- Nav: sticky state + mobile menu ---------- */
  var nav = $('.nav');
  var toggle = $('.nav__toggle');
  var links = $('#nav-links');

  function onScroll() {
    nav.classList.toggle('is-stuck', window.scrollY > 12);
  }
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  function setMenu(open) {
    links.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    if (open) nav.classList.add('is-stuck'); else onScroll();
  }
  toggle.addEventListener('click', function () {
    setMenu(toggle.getAttribute('aria-expanded') !== 'true');
  });
  links.addEventListener('click', function (e) {
    if (e.target.closest('a')) setMenu(false);
  });
  var menuOpen = function () { return toggle.getAttribute('aria-expanded') === 'true'; };
  // Close the menu when the visitor taps or tabs to anything outside it (the logo, the page).
  var leftMenu = function (e) {
    if (menuOpen() && !links.contains(e.target) && !toggle.contains(e.target)) setMenu(false);
  };
  document.addEventListener('click', leftMenu);
  document.addEventListener('focusin', leftMenu);
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || !menuOpen()) return;
    var focusInMenu = links.contains(document.activeElement);
    setMenu(false);
    if (focusInMenu) toggle.focus();
  });

  /* ---------- Nav: highlight the section in view ---------- */
  // The green "Free consultation" button in the phone menu is not a section link, so it is left out.
  var navAnchors = $$('.nav__links a[href^="#"]:not(.nav__cta-mobile)');
  var sectionFor = {};
  navAnchors.forEach(function (a) {
    var sec = $(a.getAttribute('href'));
    if (sec) sectionFor[sec.id] = a;
  });
  if ('IntersectionObserver' in window) {
    // Track every section touching a band below the header and highlight the last one in page
    // order. Recomputing from the whole set (not just the section that last entered) means the
    // highlight also clears when the visitor is back in the hero, which has no link.
    var spySections = $$('main section[id]');
    var inBand = {};
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) { inBand[entry.target.id] = entry.isIntersecting; });
      var current = null;
      spySections.forEach(function (s) { if (inBand[s.id]) current = s.id; });
      navAnchors.forEach(function (a) {
        a.classList.toggle('is-active', current !== null && sectionFor[current] === a);
      });
    }, { rootMargin: '-90px 0px -65% 0px' });
    spySections.forEach(function (s) { spy.observe(s); });
  }

  /* ---------- Reveal on scroll ---------- */
  var reveals = $$('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* ---------- Tabs (automations) ---------- */
  var reducedMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  $$('[data-tabs]').forEach(function (root) {
    var tabs = $$('[role="tab"]', root);
    var list = $('[role="tablist"]', root);

    // Keep the chosen chip visible in the horizontal scroller on small screens.
    function showChip(tab, smooth) {
      if (list.scrollWidth > list.clientWidth) {
        list.scrollTo({ left: tab.offsetLeft - list.offsetLeft - 16, behavior: smooth && !reducedMotion.matches ? 'smooth' : 'auto' });
      }
    }

    function select(tab, focus) {
      var shown = null;
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        var panel = document.getElementById(t.getAttribute('aria-controls'));
        if (panel) panel.hidden = !on;
        if (panel && on) shown = panel;
      });
      if (focus) tab.focus();
      showChip(tab, true);
      // The tab list stays pinned while a long panel scrolls past. If the new panel would start
      // above the header, bring the whole block back, so the panel's title and the tab that was
      // just chosen (which sits above the panel on small screens) are both in view.
      if (shown && shown.getBoundingClientRect().top < nav.offsetHeight) {
        // Scrolled-to things land just under the header (the page's scroll-padding-top).
        var under = nav.offsetHeight + 16;
        // Where the bottom of the chosen tab would be once the block starts there.
        var tabBottom = tab.getBoundingClientRect().bottom - root.getBoundingClientRect().top + under;
        if (chipRow && chipRow.matches && tabBottom > window.innerHeight) {
          // In a very short window the rows of wrapped chips push the chosen one below the fold:
          // bring the chip itself to the top instead. (Chip layout only: the side list is taller
          // than a panel.) Up and down only, so a chip wider than the window cannot pull the
          // page sideways.
          window.scrollBy(0, tab.getBoundingClientRect().top - under);
        } else {
          root.scrollIntoView({ block: 'start' });
        }
      }
    }

    // When the side list turns into the chip row (rotating a tablet, narrowing the window),
    // the chosen chip can be off-screen: bring it back.
    var chipRow = window.matchMedia ? window.matchMedia('(max-width: 1040px)') : null;
    if (chipRow) {
      var onLayoutChange = function () {
        var current = $('[role="tab"][aria-selected="true"]', root);
        if (current) showChip(current, false);
      };
      if (chipRow.addEventListener) chipRow.addEventListener('change', onLayoutChange);
      else if (chipRow.addListener) chipRow.addListener(onLayoutChange);
    }

    tabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () { select(tab, false); });
      tab.addEventListener('keydown', function (e) {
        var next = null;
        if (e.key === 'ArrowDown' || e.key === 'ArrowRight') next = tabs[(i + 1) % tabs.length];
        if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') next = tabs[(i - 1 + tabs.length) % tabs.length];
        if (e.key === 'Home') next = tabs[0];
        if (e.key === 'End') next = tabs[tabs.length - 1];
        if (next) { e.preventDefault(); select(next, true); }
      });
    });
  });

  /* ---------- Sources: open the list when a reference is followed ---------- */
  var sources = $('.sources');
  function openSourcesFor(hash) {
    if (sources && /^#src-\d+$/.test(hash)) sources.open = true;
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="#src-"]');
    if (a) openSourcesFor(a.getAttribute('href'));
  });
  $$('a[href="#sources"]').forEach(function (a) {
    a.addEventListener('click', function () { if (sources) sources.open = true; });
  });
  openSourcesFor(window.location.hash);
  if (window.location.hash === '#sources' && sources) sources.open = true;

  /* ---------- Calculator ---------- */
  var calc = $('#calc');
  if (calc) {
    var people = $('#c-people'), rate = $('#c-rate'), mins = $('#c-min'), days = $('#c-days');
    var minsOut = $('#c-min-out'), hoursEl = $('#c-hours'), valueEl = $('#c-value'), formula = $('#c-formula');
    var int = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 });
    var gbp = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', maximumFractionDigits: 0 });
    var gbpPence = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', minimumFractionDigits: 2, maximumFractionDigits: 2 });

    var num = function (el, min, max) {
      var v = parseFloat(el.value);
      if (!isFinite(v)) v = 0;
      return Math.min(max, Math.max(min, v));
    };

    // The figures shown are the same whole numbers the formula line prints, so the line
    // multiplies out to the totals above it. With a rate in pence the total can fall between
    // two pounds; it is shown rounded, and the line then says "≈" instead of "=".
    var update = function () {
      var p = Math.round(num(people, 0, 100000)), m = Math.round(num(mins, 5, 90)), d = Math.round(num(days, 0, 366));
      var r = Math.round(num(rate, 0, 10000) * 100) / 100;
      var hours = Math.round(p * m * d / 60);
      var value = hours * r;
      var wholePounds = Math.round(value * 100) % 100 === 0;
      minsOut.textContent = m;
      mins.setAttribute('aria-valuetext', m + ' minutes');
      mins.style.setProperty('--fill', ((m - 5) / (90 - 5) * 100) + '%');
      hoursEl.textContent = int.format(hours);
      valueEl.textContent = gbp.format(value);
      formula.textContent = int.format(p) + (p === 1 ? ' person' : ' people') + ' × ' + m + ' min × ' +
        int.format(d) + (d === 1 ? ' day' : ' days') + ' ÷ 60 = ' +
        int.format(hours) + (hours === 1 ? ' hour' : ' hours') + ' × ' +
        (r % 1 ? gbpPence.format(r) : gbp.format(r)) + (wholePounds ? ' = ' : ' ≈ ') + gbp.format(value);
    };
    calc.addEventListener('input', update);
    calc.addEventListener('submit', function (e) { e.preventDefault(); });
    // Browsers can bring back typed values when the visitor returns with Back: recalculate then too.
    window.addEventListener('pageshow', update);
    update();
  }

  /* ---------- Contact form: posts to the Worker at /api/contact ---------- */
  var form = $('#contact-form');
  if (form) {
    var note = $('#form-note');
    var fallbackEmail = 'hello@labmise.co.uk';
    var setNote = function (text, state) {
      note.textContent = text;
      note.classList.toggle('is-ok', state === 'ok');
      note.classList.toggle('is-error', state === 'error');
      // The result appears under the Send button, which can be below the visible screen.
      if (state && note.scrollIntoView) note.scrollIntoView({ block: 'nearest' });
    };

    // Optional Turnstile spam check, only loaded when a site key is configured.
    var siteKey = form.getAttribute('data-turnstile-sitekey');
    if (siteKey) {
      var slot = $('#turnstile-slot');
      slot.className = 'cf-turnstile';
      slot.setAttribute('data-sitekey', siteKey);
      slot.setAttribute('data-theme', 'dark');
      var ts = document.createElement('script');
      ts.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js';
      ts.async = true;
      ts.defer = true;
      document.head.appendChild(ts);
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!form.reportValidity() || form.classList.contains('is-sending')) return;
      form.classList.add('is-sending');
      setNote('Sending…');

      // Give up after 30 seconds so a stalled connection cannot leave the form on "Sending…".
      var controller = window.AbortController ? new AbortController() : null;
      var timer = controller ? setTimeout(function () { controller.abort(); }, 30000) : null;

      fetch(form.getAttribute('action'), { method: 'POST', body: new FormData(form), signal: controller ? controller.signal : undefined })
        .then(function (res) {
          return res.json().catch(function () { return {}; }).then(function (data) {
            if (res.ok && data.ok) {
              form.reset();
              setNote('Thanks — your message has been sent. We’ll reply by email.', 'ok');
            } else {
              setNote((data.error || 'Something went wrong.') + ' Our email address is ' + fallbackEmail + '.', 'error');
            }
          });
        })
        .catch(function () {
          setNote('We couldn’t reach the server. Please write to ' + fallbackEmail + ' instead.', 'error');
        })
        .then(function () {
          if (timer) clearTimeout(timer);
          form.classList.remove('is-sending');
          if (window.turnstile && siteKey) window.turnstile.reset();
        });
    });
  }

  /* ---------- Booking: shown only when a booking link is configured ---------- */
  var book = $('#book');
  var bookingUrl = book ? (book.getAttribute('data-booking-url') || '').trim() : '';
  if (book && bookingUrl.indexOf('https://') === 0) {
    book.hidden = false;
    $$('[data-booking-only]').forEach(function (el) { el.hidden = false; });
    $('#booking-link').href = bookingUrl;
    $('#booking-load').addEventListener('click', function () {
      var frame = $('#booking-frame');
      var iframe = document.createElement('iframe');
      iframe.src = bookingUrl;
      iframe.title = 'Book a call with LABMISE';
      iframe.loading = 'lazy';
      frame.textContent = '';
      frame.classList.add('is-loaded');
      frame.appendChild(iframe);
    });
  }

  /* ---------- Footer year ---------- */
  var year = $('#year');
  if (year) year.textContent = String(new Date().getFullYear());
})();
