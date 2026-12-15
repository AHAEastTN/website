// ══════════════════════════════════════════════
//  THIS WEEK IN HAWKINS COUNTY
//  Live data: National Weather Service (forecast + county alerts)
//  and Open-Meteo (soil temperature, rainfall, daylight). Both are
//  free, need no account, and receive only the town's coordinates.
//  "In season" items are read from the almanac in index.html, so there's
//  nothing extra to maintain.
//
//  Lives on the home page: quick-look tiles plus a fold-out full report.
//  Links like index.html#soil open the report at that section.
// ══════════════════════════════════════════════
var TOWNS = {
  rogersville:   { name: 'Rogersville',   lat: 36.4073, lon: -83.0055 },
  churchhill:    { name: 'Church Hill',   lat: 36.5223, lon: -82.7135 },
  mountcarmel:   { name: 'Mount Carmel',  lat: 36.5454, lon: -82.6610 },
  surgoinsville: { name: 'Surgoinsville', lat: 36.4717, lon: -82.8568 },
  bullsgap:      { name: 'Bulls Gap',     lat: 36.2612, lon: -83.0785 }
};
var HAWKINS_ZONE = 'TNC073';           // NWS county code for Hawkins County
// Frost dates from NOAA daily records at the Rogersville 1 NE station, 1991–2020
// (the same 30-year period NOAA uses for climate normals). Keep in step with
// the frost banner on planting-calendar.html and the almanac footnotes in index.html.
var LAST_FREEZE = { m: 3, d: 10 };     // ~Apr 10 — median last spring 32°F night
var SAFE_PLANT  = { m: 4, d: 3 };      // ~May 3  — frost-free by this date 9 years in 10
var FIRST_FROST = { m: 9, d: 17 };     // ~Oct 17 — median first fall night at or below 36°F
var SEASON_DAYS = 165;                 // frost-safe season, May 3 – Oct 17
var MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

var today = new Date(); today.setHours(0,0,0,0);
var loadToken = 0;

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function(c) {
    return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c];
  });
}
function ymd(d) {
  return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
}
function setHTML(id, html) { var el = document.getElementById(id); if (el) el.innerHTML = html; }
// Home-page quick-look tiles (no-op on pages without them)
function setTile(key, value, note, icon, label) {
  setHTML('tv-' + key, value);
  setHTML('tn-' + key, note || '');
  if (icon) setHTML('ti-' + key, icon);
  if (label) setHTML('tl-' + key, label);
}
function daysBetween(a, b) { return Math.round((b - a) / 864e5); }
function fmtDate(d) { return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); }
function fmtTime(iso) {
  var p = iso.split('T')[1].split(':'), h = +p[0], m = p[1];
  return (h % 12 || 12) + ':' + m + (h < 12 ? ' AM' : ' PM');
}
function savedTown() {
  try { var t = localStorage.getItem('aha_town'); if (TOWNS[t]) return t; } catch (e) {}
  return 'rogersville';
}
function saveTown(t) { try { localStorage.setItem('aha_town', t); } catch (e) {} }

// ── ALERTS ────────────────────────────────────
var alertSlots = { nws: [], frost: [], burn: [] };
function renderAlerts() {
  var all = alertSlots.nws.concat(alertSlots.frost, alertSlots.burn);
  document.getElementById('hc-alerts').innerHTML = all.map(function(a) {
    return '<div class="hc-alert ' + a.kind + '"><span class="hc-alert-icon" aria-hidden="true">' + a.icon + '</span>' +
           '<div><strong>' + a.title + '</strong>' + a.body + '</div></div>';
  }).join('');
}

function burnNotice() {
  var y = today.getFullYear();
  var start = new Date(y, 9, 15), end = new Date(y, 4, 15), soon = new Date(y, 8, 15);
  var link = ' <a href="https://www.burnsafetn.org/" target="_blank" rel="noopener">Get a free permit at BurnSafeTN.org</a>.';
  if (today >= start || today <= end) {
    alertSlots.burn = [{ kind: 'info', icon: '&#128293;', title: 'Burn permit season is on (Oct 15 &ndash; May 15)',
      body: 'You need a free permit to burn brush, leaves, or debris outdoors in Hawkins County.' + link }];
  } else if (today >= soon) {
    alertSlots.burn = [{ kind: 'info', icon: '&#128293;', title: 'Burn permit season starts ' + (daysBetween(today, start) === 0 ? 'today' : 'October 15'),
      body: 'From Oct 15 to May 15 you&rsquo;ll need a free permit to burn brush or leaves outdoors.' + link }];
  }
  renderAlerts();
}

function loadCountyAlerts(town) {
  fetch('https://api.weather.gov/alerts/active?zone=' + HAWKINS_ZONE, { headers: { 'Accept': 'application/geo+json' } })
    .then(function(r) { return r.json(); })
    .then(function(data) {
      alertSlots.nws = (data.features || []).map(function(f) {
        var p = f.properties, severe = /Warning/i.test(p.event);
        return { kind: 'warn', icon: severe ? '&#9888;&#65039;' : '&#128226;', title: esc(p.event),
          body: esc(p.headline || '') + ' <a href="https://forecast.weather.gov/MapClick.php?lat=' + town.lat + '&lon=' + town.lon + '" target="_blank" rel="noopener">Details</a>' };
      });
      renderAlerts();
    })
    .catch(function() { /* no alert banner is the safe fallback */ });
}

// ── FORECAST ──────────────────────────────────
function wxIcon(s) {
  s = s.toLowerCase();
  if (/thunder/.test(s)) return '&#9928;&#65039;';
  if (/snow|flurr|sleet|ice/.test(s)) return '&#127784;&#65039;';
  if (/rain|shower|drizzle/.test(s)) return '&#127783;&#65039;';
  if (/fog|haze/.test(s)) return '&#127787;&#65039;';
  if (/partly|mostly sunny|mostly clear/.test(s)) return '&#9925;';
  if (/cloudy|overcast/.test(s)) return '&#9729;&#65039;';
  if (/sunny|clear/.test(s)) return '&#9728;&#65039;';
  return '&#127780;&#65039;';
}

function loadForecast(town, token) {
  var strip = document.getElementById('fc-strip') || document.createElement('div');
  strip.innerHTML = '<span class="hc-loading">Loading forecast&hellip;</span>';
  fetch('https://api.weather.gov/points/' + town.lat + ',' + town.lon)
    .then(function(r) { return r.json(); })
    .then(function(pt) { return fetch(pt.properties.forecast).then(function(r) { return r.json(); }); })
    .then(function(fc) {
      if (token !== loadToken) return;
      var periods = fc.properties.periods, days = [], i = 0;
      while (i < periods.length && days.length < 7) {
        var p = periods[i], pop = (p.probabilityOfPrecipitation || {}).value || 0;
        if (p.isDaytime) {
          var n = periods[i+1] && !periods[i+1].isDaytime ? periods[i+1] : null;
          var npop = n ? ((n.probabilityOfPrecipitation || {}).value || 0) : 0;
          days.push({ name: days.length ? new Date(p.startTime).toLocaleDateString('en-US', { weekday: 'short' }) : 'Today',
                      night: n ? n.name : '', hi: p.temperature, lo: n ? n.temperature : null,
                      short: p.shortForecast, pop: Math.max(pop, npop) });
          i += n ? 2 : 1;
        } else {
          days.push({ name: 'Tonight', night: p.name, hi: null, lo: p.temperature, short: p.shortForecast, pop: pop });
          i += 1;
        }
      }
      strip.innerHTML = days.map(function(d) {
        var frost = d.lo != null && d.lo <= 36;
        return '<div class="fc-day' + (frost ? ' is-frost' : '') + '">' +
          '<div class="fc-name">' + esc(d.name) + '</div>' +
          '<div class="fc-icon" aria-hidden="true">' + wxIcon(d.short) + '</div>' +
          '<div class="fc-temps">' + (d.hi != null ? '<span class="hi">' + d.hi + '&deg;</span>' : '') +
            (d.lo != null ? '<span class="lo">' + d.lo + '&deg;</span>' : '') + '</div>' +
          '<div class="fc-short">' + esc(d.short) + '</div>' +
          (d.pop >= 20 ? '<div class="fc-rain">&#128167; ' + d.pop + '%</div>' : '') +
          (frost ? '<div class="fc-rain" style="color:#1C4F6A;">&#10052; Frost risk</div>' : '') +
          '</div>';
      }).join('');

      var d0 = days[0];
      setTile('forecast', (d0.hi != null ? d0.hi + '&deg; / ' : 'Low ') + (d0.lo != null ? d0.lo + '&deg;' : ''), esc(d0.short), wxIcon(d0.short));
      setPeek('forecast', esc(d0.name) + ' ' + (d0.hi != null ? d0.hi + '&deg;/' : '') + (d0.lo != null ? d0.lo + '&deg;' : '') + ' &middot; ' + esc(d0.short));
      var cold = days.filter(function(d) { return d.lo != null && d.lo <= 36; })[0];
      alertSlots.frost = cold ? [{
        kind: 'frost', icon: '&#10052;&#65039;',
        title: (cold.lo <= 32 ? 'Freeze likely' : 'Frost possible') + ' ' + esc(cold.night || cold.name) + ' in ' + esc(town.name) + ' &mdash; low near ' + cold.lo + '&deg;F',
        body: cold.lo <= 32
          ? 'Harvest or cover tender crops (tomatoes, peppers, squash, beans), and check hoses and livestock water.'
          : 'Cover tender plants with sheets or row cover before dark. Low spots and hollows get frost first.'
      }] : [];
      if (cold) setTile('clock', esc(cold.night || cold.name), 'Low near ' + cold.lo + '&deg; &mdash; cover tender plants', '&#10052;&#65039;', cold.lo <= 32 ? 'Freeze likely' : 'Frost possible');
      else setFrostTile();
      renderAlerts();
    })
    .catch(function() {
      if (token !== loadToken) return;
      setTile('forecast', 'Unavailable', 'See weather.gov');
      strip.innerHTML = '<p>The forecast couldn&rsquo;t load right now. <a href="https://www.weather.gov/mrx/" target="_blank" rel="noopener">See weather.gov</a>.</p>';
    });
}

// ── SOIL + RAIN + DAYLIGHT (Open-Meteo) ────────
var SOIL_CROPS = [
  { t: 40, c: ['Peas','Spinach','Lettuce'] },
  { t: 45, c: ['Kale','Radishes','Turnips','Carrots'] },
  { t: 50, c: ['Beets','Potatoes','Onions','Chard'] },
  { t: 60, c: ['Beans','Sweet corn'] },
  { t: 65, c: ['Cucumbers','Squash','Melons'] },
  { t: 70, c: ['Peppers','Okra','Sweet potatoes'] }
];

function loadGround(town, token) {
  var url = 'https://api.open-meteo.com/v1/forecast?latitude=' + town.lat + '&longitude=' + town.lon +
    '&daily=precipitation_sum,sunrise,sunset,daylight_duration&hourly=soil_temperature_6cm' +
    '&past_days=7&forecast_days=7&temperature_unit=fahrenheit&precipitation_unit=inch&timezone=America%2FNew_York';
  ['soil-body','rain-body'].forEach(function(id) { setHTML(id, '<span class="hc-loading">Loading&hellip;</span>'); });
  fetch(url)
    .then(function(r) { return r.json(); })
    .then(function(d) {
      if (token !== loadToken) return;
      var key = ymd(today), ti = d.daily.time.indexOf(key);
      if (ti < 7) throw new Error('date not found');
      renderSoil(d, key);
      renderRain(d, ti);
      renderClock(d, ti);
    })
    .catch(function() {
      if (token !== loadToken) return;
      var msg = '<p>Garden conditions couldn&rsquo;t load right now &mdash; try again in a bit.</p>';
      setHTML('soil-body', msg);
      setHTML('rain-body', msg);
      setTile('soil', 'Unavailable', 'Try again later');
      setTile('rain', 'Unavailable', 'Try again later');
      renderClock(null, -1);
    });
}

function avgFor(d, day) {
  var v = [];
  d.hourly.time.forEach(function(t, i) { if (t.indexOf(day) === 0 && d.hourly.soil_temperature_6cm[i] != null) v.push(d.hourly.soil_temperature_6cm[i]); });
  return v.length ? v.reduce(function(a, b) { return a + b; }, 0) / v.length : null;
}

function renderSoil(d, key) {
  var weekAgo = new Date(today); weekAgo.setDate(weekAgo.getDate() - 7);
  var now = avgFor(d, key), then = avgFor(d, ymd(weekAgo));
  if (now == null) throw new Error('no soil data');
  var t = Math.round(now), diff = then == null ? 0 : Math.round(now - then);
  var trend = diff === 0 ? 'steady this week' : (diff > 0 ? 'up ' : 'down ') + Math.abs(diff) + '&deg; from last week';
  var m = today.getMonth(), fall = m >= 7 && m <= 10;
  var groups = SOIL_CROPS.filter(function(g) { return !fall || g.t <= 50; });
  var ok = [], cold = [];
  groups.forEach(function(g) {
    g.c.forEach(function(c) {
      if (fall && c === 'Potatoes') return;   // spring-only crop here
      (t >= g.t ? ok : cold).push(c);
    });
  });

  var verdict = t < 40 ? 'Too cold for seeds to sprout. Good week for planning and seed orders.'
    : fall ? 'Warm soil means fast sprouting &mdash; a good time for fall sowings before frost.'
    : t < 50 ? 'Cool-season crops only. Hold off on beans and squash.'
    : t < 60 ? 'Cool-season crops will thrive. Warm-season seeds will sit and rot.'
    : t < 70 ? 'Warm enough for most summer crops.'
    : 'Warm soil &mdash; everything will sprout fast.';

  var brief = t < 40 ? 'too cold for seeds to sprout' : fall ? 'good for fall sowings' : t < 50 ? 'cool-season crops only'
    : t < 60 ? 'cool-season crops thrive' : t < 70 ? 'OK for most summer crops' : 'everything sprouts fast';
  setPeek('soil', t + '&deg;F at seed depth &middot; ' + brief);
  setTile('soil', t + '&deg;F', brief.charAt(0).toUpperCase() + brief.slice(1));
  setHTML('soil-body',
    '<div class="big-stat"><span class="num">' + t + '&deg;F</span><span class="unit">at seed depth (2&frac12;&Prime;), ' + trend + '</span></div>' +
    '<div class="verdict">' + verdict + '</div>' +
    (ok.length ? '<div class="mini-label">' + (fall ? 'Fall crops that sprout now' : 'Seeds that sprout now') + '</div><div class="pill-row">' +
      ok.map(function(c) { return '<span class="pill">' + c + '</span>'; }).join('') + '</div>' : '') +
    (cold.length ? '<div class="mini-label">Too cold for</div><div class="pill-row">' +
      cold.map(function(c) { return '<span class="pill cold">' + c + '</span>'; }).join('') + '</div>' : ''));
}

function renderRain(d, ti) {
  var p = d.daily.precipitation_sum.map(function(v) { return v || 0; });
  var past = 0, next3 = 0, next7 = 0, wetDay = -1, wetAmt = 0;
  for (var i = ti - 7; i < ti; i++) past += p[i];
  for (var j = ti; j < Math.min(ti + 7, p.length); j++) {
    next7 += p[j];
    if (j < ti + 3) next3 += p[j];
    if (p[j] > wetAmt) { wetAmt = p[j]; wetDay = j; }
  }
  var m = today.getMonth(), short = Math.max(0, 1 - past);
  var wetName = wetDay === ti ? 'today' : wetDay >= 0 ? new Date(d.daily.time[wetDay] + 'T12:00').toLocaleDateString('en-US', { weekday: 'long' }) : '';
  var verdict;
  if (m === 11 || m <= 1) verdict = '&#10052;&#65039; Dormant season &mdash; no garden watering needed. Keep livestock water from freezing.';
  else if (past >= 1) verdict = '&#9989; No need to water &mdash; the garden got its inch this week.';
  else if (past + next3 >= 1) verdict = '&#127782;&#65039; Hold off &mdash; about ' + next3.toFixed(1) + '&Prime; of rain is expected' + (wetName ? ' (most on ' + wetName + ')' : '') + '.';
  else verdict = '&#128167; Water deeply &mdash; gardens need about 1&Prime; a week, and you&rsquo;re about ' + short.toFixed(1) + '&Prime; short.';

  var tileRain = (m === 11 || m <= 1) ? ['Not needed', 'Dormant season']
    : past >= 1 ? ['No need', past.toFixed(1) + '&Prime; of rain this week']
    : past + next3 >= 1 ? ['Hold off', next3.toFixed(1) + '&Prime; of rain coming']
    : ['Water deeply', short.toFixed(1) + '&Prime; short this week'];
  setTile('rain', tileRain[0], tileRain[1]);
  setPeek('rain', (m === 11 || m <= 1) ? 'Dormant season &mdash; no watering needed'
    : past >= 1 ? 'No need to water &mdash; ' + past.toFixed(1) + '&Prime; fell this week'
    : past + next3 >= 1 ? 'Hold off &mdash; ' + next3.toFixed(1) + '&Prime; of rain coming'
    : 'Water deeply &mdash; ' + short.toFixed(1) + '&Prime; short this week');
  function bar(label, val, cls) {
    return '<div class="rain-row"><div class="rain-top"><span>' + label + '</span><b>' + val.toFixed(2) + '&Prime;</b></div>' +
      '<div class="rain-track"><div class="rain-fill ' + cls + '" style="width:' + Math.min(100, val * 100) + '%"></div></div></div>';
  }
  setHTML('rain-body',
    '<div class="verdict" style="margin-top:0;">' + verdict + '</div>' +
    bar('Rain in the last 7 days', past, '') +
    bar('Rain expected next 7 days', next7, 'fc') +
    '<p class="hc-muted">Bars fill at 1&Prime; &mdash; the weekly amount most vegetable gardens need.</p>');
}

// ── SEASON CLOCK ──────────────────────────────
function moon() {
  var syn = 29.530588853, ref = Date.UTC(2000, 0, 6, 18, 14);
  var age = (((Date.now() - ref) / 864e5) % syn + syn) % syn;
  var names = [[1.84,'New Moon','&#127761;'],[5.53,'Waxing Crescent','&#127762;'],[9.22,'First Quarter','&#127763;'],[12.91,'Waxing Gibbous','&#127764;'],
               [16.61,'Full Moon','&#127765;'],[20.30,'Waning Gibbous','&#127766;'],[23.99,'Last Quarter','&#127767;'],[27.68,'Waning Crescent','&#127768;'],[99,'New Moon','&#127761;']];
  var ph = names.filter(function(n) { return age < n[0]; })[0];
  var toFull = Math.round(((14.765 - age) + syn) % syn);
  return { name: ph[1], icon: ph[2], waxing: age < 14.765, toFull: toFull };
}

function renderClock(d, ti) {
  var y = today.getFullYear(), items = [], frostBrief;
  var last = new Date(y, SAFE_PLANT.m, SAFE_PLANT.d), first = new Date(y, FIRST_FROST.m, FIRST_FROST.d);
  var freeze = new Date(y, LAST_FREEZE.m, LAST_FREEZE.d);
  if (today < last) {
    frostBrief = daysBetween(today, last) + ' days to safe planting';
    items.push(['&#127793;', '<b>' + daysBetween(today, last) + ' days</b> until it&rsquo;s safe to plant tender crops (~' + fmtDate(last) + ').' +
      (today < freeze ? ' Our average last freeze is ~' + fmtDate(freeze) + '.' : ' The average last freeze (~' + fmtDate(freeze) + ') has passed, but late frosts still happen.')]);
  } else if (today < first) {
    var n = daysBetween(today, first);
    frostBrief = n + ' day' + (n === 1 ? '' : 's') + ' to first frost';
    items.push(['&#10052;&#65039;', '<b>' + n + ' day' + (n === 1 ? '' : 's') + '</b> until our average first frost (~' + fmtDate(first) + '). Day ' +
      (daysBetween(last, today) + 1) + ' of a ~' + SEASON_DAYS + '-day frost-safe season. Early frosts have come in late September.']);
  } else {
    var nextLast = new Date(y + 1, SAFE_PLANT.m, SAFE_PLANT.d);
    frostBrief = 'Frost season';
    items.push(['&#10052;&#65039;', '<b>Frost season.</b> ' + daysBetween(today, nextLast) + ' days until it&rsquo;s safe to plant tender crops again (~' + fmtDate(nextLast) + ').']);
  }
  if (d && ti > 0) {
    var len = d.daily.daylight_duration[ti], prev = d.daily.daylight_duration[ti-1];
    var h = Math.floor(len / 3600), mi = Math.round((len % 3600) / 60), ch = Math.round((len - prev) / 60);
    items.push(['&#9728;&#65039;', 'Sunrise <b>' + fmtTime(d.daily.sunrise[ti]) + '</b>, sunset <b>' + fmtTime(d.daily.sunset[ti]) + '</b>. ' +
      h + ' hr ' + mi + ' min of daylight' + (ch ? ', ' + (ch > 0 ? 'gaining ' : 'losing ') + Math.abs(ch) + ' min a day.' : '.') +
      (len < 14 * 3600 && today.getMonth() >= 8 ? ' Hens slow down laying under 14 hours of light.' : '')]);
  }
  var mo = moon();
  setPeek('clock', frostBrief + ' &middot; ' + mo.icon + ' ' + (mo.name === 'Full Moon' ? 'Full moon' : 'Full moon in ' + mo.toFull + ' day' + (mo.toFull === 1 ? '' : 's')));
  items.push([mo.icon, '<b>' + mo.name + '</b>' + (mo.toFull && mo.name !== 'Full Moon' ? ', full moon in ' + mo.toFull + ' day' + (mo.toFull === 1 ? '' : 's') : '') + '. ' +
    (mo.waxing ? 'By tradition, plant above-ground crops while the moon is waxing.' : 'By tradition, the waning moon is for root crops, weeding, and cutting wood.')]);
  setHTML('clock-list', items.map(function(it) {
    return '<li><span class="ci" aria-hidden="true">' + it[0] + '</span><span>' + it[1] + '</span></li>';
  }).join(''));
}

// Frost countdown tile (a forecast frost warning replaces it)
function setFrostTile() {
  var y = today.getFullYear(), last = new Date(y, SAFE_PLANT.m, SAFE_PLANT.d), first = new Date(y, FIRST_FROST.m, FIRST_FROST.d);
  if (today < last) setTile('clock', '~' + daysBetween(today, last) + ' days', 'Tender crops safe ~' + fmtDate(last), '&#127793;', 'Safe to plant');
  else if (today < first) setTile('clock', '~' + daysBetween(today, first) + ' days', 'Average date ~' + fmtDate(first), '&#10052;&#65039;', 'First frost');
  else setTile('clock', daysBetween(today, new Date(y + 1, SAFE_PLANT.m, SAFE_PLANT.d)) + ' days', 'until safe planting (~May 3)', '&#10052;&#65039;', 'Frost season');
}

// ── PEST WATCH (by month) ──────────────────────
var PESTS = {
  deer:  ['&#129420;','Deer','Browsing fruit trees, greens, and anything tender. Check fences and trunk guards.'],
  hog:   ['&#128062;','Groundhogs','Emerging hungry from hibernation &mdash; peas and early greens are at risk.'],
  hogF:  ['&#128062;','Groundhogs','Fattening up for winter &mdash; late crops are at risk. Check fence lines.'],
  clean: ['&#129529;','Clean-up time','Pull spent squash vines and plant debris &mdash; squash bugs and stink bugs overwinter in it.'],
  cuke:  ['&#129714;','Cucumber beetles','Arrive as soon as squash, cucumbers, and melons go in. Row-cover young plants until they bloom.'],
  sqb:   ['&#129714;','Squash bugs','Check undersides of leaves for bronze egg clusters and scrape them off.'],
  svb:   ['&#128027;','Squash vine borer','Eggs laid at the base of squash stems in early summer. Watch for sudden wilting and sawdust-like frass.'],
  svbJ:  ['&#128027;','Squash vine borer','A succession planting in early July matures after peak egg-laying ends.'],
  jb:    ['&#129714;','Japanese beetles','Active June through July. Knock them into soapy water in the cool of the morning.'],
  horn:  ['&#128027;','Tomato hornworms','Big green caterpillars strip tomato leaves fast. Look for dark droppings on the leaves below.'],
  stink: ['&#129714;','Stink bugs','Feeding on tomatoes, peppers, and beans. Seal gaps in your house &mdash; they move indoors for winter.'],
  stinkF:['&#129714;','Stink bugs','Fall invasion &mdash; seal gaps around windows, doors, and siding.'],
  rut:   ['&#129420;','Deer','Rut season &mdash; bucks rub and break young fruit trees. Put guards on trunks.']
};
var PEST_MONTHS = [
  ['clean','deer'], ['clean','deer'], ['hog','deer'], ['hog','deer'],
  ['cuke','sqb','hog'], ['svb','jb','sqb','cuke'], ['jb','horn','svbJ','sqb'], ['horn','stink','sqb','hogF'],
  ['stink','hogF','deer'], ['stinkF','rut','clean'], ['rut','clean'], ['clean','deer']
];
function renderPests() {
  var names = PEST_MONTHS[today.getMonth()].map(function(k) { return PESTS[k][1]; })
    .filter(function(n, i, a) { return a.indexOf(n) === i; });
  setPeek('pests', names.join(', '));
  setTile('pests', names[0], names.length > 1 ? 'Also: ' + names.slice(1).join(', ').toLowerCase() : '');
  setHTML('pest-body', PEST_MONTHS[today.getMonth()].map(function(k) {
    var p = PESTS[k];
    return '<div class="pest-item"><span class="pi" aria-hidden="true">' + p[0] + '</span><div><b>' + p[1] + '</b><span>' + p[2] + '</span></div></div>';
  }).join(''));
}

// ── IN SEASON (from the home-page almanac) ─────
function renderSeason() {
  if (!document.getElementById('tp-season')) return;
  fetch('index.html')
    .then(function(r) { return r.text(); })
    .then(function(html) {
      var match = html.match(/var data=(\[[\s\S]*?\n\s*\]);/);
      if (!match) throw new Error('almanac not found');
      var d = Function('"use strict";return ' + match[1])()[today.getMonth()];
      setPeek('trading', 'In season: ' + d.season.slice(0, 2).map(function(x) { return x.replace(/\s*\(.*?\)/g, ''); }).join(', ') + ' &middot; plus sourdough, yogurt &amp; kefir starters');
      setHTML('tp-season', d.season.map(function(s) { return '<span class="pill">' + s + '</span>'; }).join(''));
    })
    .catch(function() { setPeek('trading', 'Produce, starters, seeds &amp; more &mdash; offer extras to neighbors'); });
}


// ── COLLAPSIBLE SECTIONS ───────────────────────
// Closed sections still show a one-line summary ("peek") in their header.
// Which sections are open is remembered on this device only.
var DEFAULT_OPEN = ['forecast'];
function setPeek(key, html) { var el = document.getElementById('peek-' + key); if (el) el.innerHTML = html; }
function openKeys() {
  try { var v = JSON.parse(localStorage.getItem('aha_dash_open')); if (Array.isArray(v)) return v; } catch (e) {}
  return DEFAULT_OPEN.slice();
}
function saveOpen() {
  var keys = [].map.call(document.querySelectorAll('.hc-card.open'), function(c) { return c.dataset.key; });
  try { localStorage.setItem('aha_dash_open', JSON.stringify(keys)); } catch (e) {}
}
function setOpen(card, on) {
  card.classList.toggle('open', on);
  card.querySelector('.hc-toggle').setAttribute('aria-expanded', on ? 'true' : 'false');
}
// Home page: the full report folds out under the quick-look tiles
function setReport(on) {
  var r = document.getElementById('hc-report'), b = document.getElementById('hc-report-btn');
  if (!r) return;
  r.hidden = !on;
  if (b) {
    b.setAttribute('aria-expanded', on ? 'true' : 'false');
    b.querySelector('.hc-report-txt').textContent = on ? 'Hide full county report' : 'Show full county report';
  }
  try { localStorage.setItem('aha_report_open', on ? '1' : '0'); } catch (e) {}
}
function openSection(key, smooth) {
  var card = document.querySelector('.hc-card[data-key="' + key + '"]');
  if (!card) return;
  setReport(true);
  setOpen(card, true);
  saveOpen();
  card.scrollIntoView({ block: 'start', behavior: smooth ? 'smooth' : 'auto' });
}

(function initCollapse() {
  var open = openKeys();
  document.querySelectorAll('.hc-card[data-key]').forEach(function(card) {
    setOpen(card, open.indexOf(card.dataset.key) !== -1);
    card.querySelector('.hc-toggle').addEventListener('click', function() {
      setOpen(card, !card.classList.contains('open'));
      saveOpen();
    });
  });
  // Links like index.html#soil open the report at that section
  function openFromHash() {
    var key = location.hash.slice(1);
    if (!document.querySelector('.hc-card[data-key="' + key + '"]')) return;
    openSection(key);
    // re-align once the forecast above has loaded and shifted the layout
    setTimeout(function() { openSection(key, true); }, 1500);
  }
  var btn = document.getElementById('hc-report-btn');
  if (btn) {
    var wasOpen = false;
    try { wasOpen = localStorage.getItem('aha_report_open') === '1'; } catch (e) {}
    setReport(wasOpen);
    btn.addEventListener('click', function() { setReport(document.getElementById('hc-report').hidden); });
  }
  document.querySelectorAll('.hcg-tile[data-open]').forEach(function(t) {
    t.addEventListener('click', function() { openSection(t.dataset.open, true); });
  });
  openFromHash();
  window.addEventListener('hashchange', openFromHash);
  document.querySelectorAll('.hc-all').forEach(function(b) {
    b.addEventListener('click', function() {
      var on = b.dataset.all === 'open';
      document.querySelectorAll('.hc-card[data-key]').forEach(function(c) { setOpen(c, on); });
      saveOpen();
    });
  });
})();

// ── TOWN PICKER ────────────────────────────────
function selectTown(key) {
  var town = TOWNS[key];
  saveTown(key);
  loadToken++;
  document.querySelectorAll('.town-btn').forEach(function(b) {
    var on = b.dataset.town === key;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  document.querySelectorAll('.town-name').forEach(function(s) { s.textContent = town.name; });
  var fcLink = document.getElementById('fc-link');
  if (fcLink) fcLink.href = 'https://forecast.weather.gov/MapClick.php?lat=' + town.lat + '&lon=' + town.lon;
  loadForecast(town, loadToken);
  loadGround(town, loadToken);
  loadCountyAlerts(town);
}

(function init() {
  var picker = document.getElementById('town-picker');
  Object.keys(TOWNS).forEach(function(k) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'town-btn'; b.dataset.town = k; b.textContent = TOWNS[k].name;
    b.addEventListener('click', function() { selectTown(k); });
    picker.appendChild(b);
  });
  burnNotice();
  setFrostTile();
  renderPests();
  renderSeason();
  selectTown(savedTown());
})();
