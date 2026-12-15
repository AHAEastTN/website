// ══════════════════════════════════════════════════════════════════
//  AHA ANNOUNCEMENT BANNER  (the gold scrolling strip under the menu)
//
//  The next AHA meeting is added automatically from data/events.json.
//  Everything else comes from data/announcements.json, edited in
//  Pages CMS: message, button text, link, and optional show-from /
//  show-until dates. Leave the dates blank to show it until removed.
// ══════════════════════════════════════════════════════════════════

// ── Nothing below this line needs editing ─────────────────────────
(function () {
  var SHOW_NEXT_MEETING = true;
  var SPEED = 45;                 // scrolling speed, pixels per second (lower = slower)

  var today = new Date(); today.setHours(0, 0, 0, 0);
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  // Accepts 2026-10-31 or 10/31/2026 (how Google Sheets usually shows dates)
  function day(s) {
    s = String(s || '').trim();
    var m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
    if (m) return new Date(+m[3] < 100 ? 2000 + +m[3] : +m[3], m[1] - 1, +m[2]);
    m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (m) return new Date(+m[1], m[2] - 1, +m[3]);
    return null;
  }
  function isCurrent(a) {
    var from = day(a.start), until = day(a.end);
    return a.text && (!from || from <= today) && (!until || until >= today);
  }
  function safeLink(u) {
    u = String(u || '').trim();
    return /^(https?:\/\/|[\w.-]+\.html\b|#)/i.test(u) ? u : '';
  }

  function loadAnnouncements() {
    return fetch('data/announcements.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (list) { list = Array.isArray(list) ? list : (list.items || []); return list.filter(function (a) { return a && a.text; }); })
      .catch(function () { return []; });
  }
  function loadMeeting() {
    if (!SHOW_NEXT_MEETING) return Promise.resolve(null);
    return fetch('data/events.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (events) {
        events = Array.isArray(events) ? events : (events.items || []);
        var next = events
          .filter(function (e) { return day(e.date) >= today; })
          .sort(function (a, b) { return day(a.date) - day(b.date); })[0];
        if (!next) return null;
        var d = day(next.date), away = Math.round((d - today) / 864e5);
        var when = away === 0 ? 'Tonight' : away === 1 ? 'Tomorrow' :
          d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        return { html: '📅 Next Meeting: ' + esc(when) + ' &mdash; ' + esc(next.title), text: 'meeting', link: 'events.html', label: 'Details' };
      })
      .catch(function () { return null; });
  }

  var css = '' +
    '.aha-ann{background:#D4B26A;color:#1C4F6A;font-family:Lato,Arial,sans-serif;font-size:0.9rem;border-bottom:1px solid #B8913F;position:relative;display:flex;align-items:center;min-height:42px}' +
    '.aha-ann-view{flex:1;overflow:hidden;white-space:nowrap;padding:10px 0}' +
    '.aha-ann-track{display:inline-flex;will-change:transform}' +
    '.aha-ann.is-moving .aha-ann-track{animation:aha-ann-scroll var(--aha-ann-dur,40s) linear infinite}' +
    '.aha-ann.is-paused .aha-ann-track,.aha-ann.is-moving:hover .aha-ann-track,.aha-ann.is-moving:focus-within .aha-ann-track{animation-play-state:paused}' +
    '@keyframes aha-ann-scroll{from{transform:translateX(0)}to{transform:translateX(var(--aha-ann-shift,-50%))}}' +
    '.aha-ann-group{display:inline-flex;align-items:center}' +
    '.aha-ann-item{display:inline-flex;align-items:center;gap:10px;padding:0 28px;font-weight:700}' +
    '.aha-ann-item + .aha-ann-item::before,.aha-ann-group + .aha-ann-group .aha-ann-item:first-child::before{content:"\\2022";margin:0 28px 0 -28px;opacity:0.5}' +
    '.aha-ann-item a{color:#1C4F6A;background:rgba(255,255,255,0.55);border:1px solid rgba(28,79,106,0.35);border-radius:14px;padding:3px 12px;font-size:0.78rem;letter-spacing:0.04em;text-transform:uppercase;text-decoration:none;white-space:nowrap}' +
    '.aha-ann-item a:hover,.aha-ann-item a:focus-visible{background:#1C4F6A;color:#fff}' +
    '.aha-ann-btn{flex-shrink:0;background:rgba(255,255,255,0.4);border:0;border-left:1px solid rgba(28,79,106,0.25);color:#1C4F6A;width:42px;align-self:stretch;cursor:pointer;font-size:0.8rem}' +
    '.aha-ann-btn:hover{background:rgba(255,255,255,0.7)}' +
    '.aha-ann:not(.is-moving) .aha-ann-btn{display:none}' +
    /* visitors whose device asks for less motion: no scrolling, items wrap */
    '.aha-ann.is-static .aha-ann-view{white-space:normal;padding:8px 16px;text-align:center}' +
    '.aha-ann.is-static .aha-ann-track{display:block}' +
    '.aha-ann.is-static .aha-ann-group{display:flex;flex-wrap:wrap;justify-content:center;row-gap:6px}' +
    '.aha-ann.is-static .aha-ann-copy{display:none}' +
    '@media (max-width:600px){.aha-ann{font-size:0.84rem}.aha-ann-item{padding:0 20px}}';

  function build(items) {
    if (!items.length) return;
    var header = document.querySelector('.site-header');
    if (!header) return;

    var style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);

    function group(copy) {
      return '<span class="aha-ann-group' + (copy ? ' aha-ann-copy" aria-hidden="true' : '') + '">' +
        items.map(function (a) {
          var href = safeLink(a.link);
          var link = href ? '<a href="' + esc(href) + '"' + (/^https?:/i.test(href) ? ' target="_blank" rel="noopener"' : '') +
            (copy ? ' tabindex="-1"' : '') + '>' + esc(a.label || 'Learn more') + '</a>' : '';
          return '<span class="aha-ann-item">' + (a.html || esc(a.text)) + link + '</span>';
        }).join('') + '</span>';
    }

    var bar = document.createElement('div');
    bar.className = 'aha-ann';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', 'Announcements');
    bar.innerHTML = '<div class="aha-ann-view"><div class="aha-ann-track">' + group(false) + '</div></div>' +
      '<button type="button" class="aha-ann-btn" aria-label="Pause announcements">&#10074;&#10074;</button>';
    header.insertAdjacentElement('afterend', bar);

    var view = bar.querySelector('.aha-ann-view'), track = bar.querySelector('.aha-ann-track');
    var first = bar.querySelector('.aha-ann-group');
    var btn = bar.querySelector('.aha-ann-btn');
    var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function layout() {
      bar.classList.remove('is-static', 'is-moving');
      [].slice.call(track.querySelectorAll('.aha-ann-copy')).forEach(function (c) { c.remove(); });
      if (calm) { bar.classList.add('is-static'); return; }
      // Always scroll: add copies until the strip is filled twice over, then
      // slide left by exactly one set so the loop is seamless.
      var w = first.scrollWidth || 1, copies = Math.max(1, Math.ceil(view.clientWidth / w));
      for (var i = 0; i < copies; i++) track.insertAdjacentHTML('beforeend', group(true));
      bar.style.setProperty('--aha-ann-shift', -w + 'px');
      bar.style.setProperty('--aha-ann-dur', Math.max(8, Math.round(w / SPEED)) + 's');
      bar.classList.add('is-moving');
    }
    btn.addEventListener('click', function () {
      var paused = bar.classList.toggle('is-paused');
      btn.innerHTML = paused ? '&#9654;' : '&#10074;&#10074;';
      btn.setAttribute('aria-label', paused ? 'Play announcements' : 'Pause announcements');
    });
    var t;
    window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(layout, 200); });
    layout();
  }

  Promise.all([loadMeeting(), loadAnnouncements()]).then(function (res) {
    var list = res[1].filter(isCurrent);
    if (res[0]) list.unshift(res[0]);
    build(list);
  });
})();
