/* ============================================================
   tz-buddy — Global Timezone Converter & Meeting Planner
   Pure client-side. Uses Intl API for all timezone data.
   ============================================================ */

import './style.css';

// ─── Constants ───────────────────────────────────────────────
const BUSINESS_START = 9;   // 9am
const BUSINESS_END   = 17;  // 5pm
const TOTAL_HOURS    = 24;
const TICK_INTERVAL  = 1000;

const PRESET_CITIES = [
  { name: 'London',       tz: 'Europe/London',                  flag: '🇬🇧' },
  { name: 'Paris',        tz: 'Europe/Paris',                   flag: '🇫🇷' },
  { name: 'Berlin',       tz: 'Europe/Berlin',                  flag: '🇩🇪' },
  { name: 'Moscow',       tz: 'Europe/Moscow',                  flag: '🇷🇺' },
  { name: 'Istanbul',     tz: 'Europe/Istanbul',                flag: '🇹🇷' },
  { name: 'Dubai',        tz: 'Asia/Dubai',                     flag: '🇦🇪' },
  { name: 'Karachi',      tz: 'Asia/Karachi',                   flag: '🇵🇰' },
  { name: 'Delhi',        tz: 'Asia/Kolkata',                   flag: '🇮🇳' },
  { name: 'Dhaka',        tz: 'Asia/Dhaka',                     flag: '🇧🇩' },
  { name: 'Bangkok',      tz: 'Asia/Bangkok',                   flag: '🇹🇭' },
  { name: 'Singapore',    tz: 'Asia/Singapore',                 flag: '🇸🇬' },
  { name: 'Hong Kong',    tz: 'Asia/Hong_Kong',                 flag: '🇭🇰' },
  { name: 'Shanghai',     tz: 'Asia/Shanghai',                  flag: '🇨🇳' },
  { name: 'Tokyo',        tz: 'Asia/Tokyo',                     flag: '🇯🇵' },
  { name: 'Seoul',        tz: 'Asia/Seoul',                     flag: '🇰🇷' },
  { name: 'Sydney',       tz: 'Australia/Sydney',              flag: '🇦🇺' },
  { name: 'Auckland',     tz: 'Pacific/Auckland',               flag: '🇳🇿' },
  { name: 'Honolulu',     tz: 'Pacific/Honolulu',               flag: '🌺' },
  { name: 'Anchorage',    tz: 'America/Anchorage',              flag: '🇺🇸' },
  { name: 'Los Angeles',  tz: 'America/Los_Angeles',           flag: '🇺🇸' },
  { name: 'Denver',       tz: 'America/Denver',                 flag: '🇺🇸' },
  { name: 'Chicago',      tz: 'America/Chicago',                flag: '🇺🇸' },
  { name: 'New York',     tz: 'America/New_York',               flag: '🇺🇸' },
  { name: 'Toronto',      tz: 'America/Toronto',                flag: '🇨🇦' },
  { name: 'Vancouver',    tz: 'America/Vancouver',              flag: '🇨🇦' },
  { name: 'São Paulo',    tz: 'America/Sao_Paulo',             flag: '🇧🇷' },
  { name: 'Buenos Aires', tz: 'America/Argentina/Buenos_Aires', flag: '🇦🇷' },
  { name: 'Reykjavik',    tz: 'Atlantic/Reykjavik',             flag: '🇮🇸' },
  { name: 'Lisbon',       tz: 'Europe/Lisbon',                  flag: '🇵🇹' },
  { name: 'Madrid',       tz: 'Europe/Madrid',                  flag: '🇪🇸' },
  { name: 'Rome',         tz: 'Europe/Rome',                    flag: '🇮🇹' },
  { name: 'Cairo',        tz: 'Africa/Cairo',                   flag: '🇪🇬' },
  { name: 'Lagos',        tz: 'Africa/Lagos',                   flag: '🇳🇬' },
  { name: 'Nairobi',      tz: 'Africa/Nairobi',                 flag: '🇰🇪' },
  { name: 'Cape Town',    tz: 'Africa/Johannesburg',            flag: '🇿🇦' },
  { name: 'Jakarta',      tz: 'Asia/Jakarta',                   flag: '🇮🇩' },
  { name: 'Manila',       tz: 'Asia/Manila',                    flag: '🇵🇭' },
  { name: 'Taipei',       tz: 'Asia/Taipei',                    flag: '🇹🇼' },
];

// ─── State ──────────────────────────────────────────────────
let activeCities = [];
let tickId = null;

// ─── DOM refs ───────────────────────────────────────────────
const $ = (id) => document.getElementById(id);
const searchInput    = $('citySearch');
const addBtn         = $('addCityBtn');
const tzOptions      = $('tzOptions');
const clocksContainer = $('clocksContainer');
const overlapBars    = $('overlapBars');
const shareBtn       = $('shareBtn');
const shareFeedback  = $('shareFeedback');
const themeToggle    = $('themeToggle');

// ─── Theme ──────────────────────────────────────────────────
const storedTheme = localStorage.getItem('tz-buddy-theme') || 'dark';
document.documentElement.setAttribute('data-theme', storedTheme);

themeToggle.addEventListener('click', () => {
  const cur = document.documentElement.getAttribute('data-theme');
  const next = cur === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('tz-buddy-theme', next);
});

// ─── Time helpers ──────────────────────────────────────────

/** Parse hour, minute, second parts from a timezone. */
function getTimeParts(tz) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hour12: false,
  }).formatToParts(new Date());
}

/** Get the current local hour (0-23) for a timezone. */
function getLocalHour(tz) {
  return parseInt(new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hour: 'numeric', hour12: false,
  }).format(new Date()), 10);
}

/** Human-readable offset like UTC+5:30. */
function getOffsetLabel(tz) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    timeZoneName: 'longOffset',
  }).formatToParts(new Date());
  const off = parts.find(p => p.type === 'timeZoneName');
  return off ? off.value : '';
}

/** Check whether the given timezone is currently observing DST. */
function isCurrentlyDST(tz) {
  const now = new Date();
  const jan = new Date(now.getFullYear(), 0, 1);
  const jul = new Date(now.getFullYear(), 6, 1);
  const fmt = (d) =>
    d.toLocaleString('en-US', { timeZone: tz, timeZoneName: 'short' });
  return fmt(jan) !== fmt(jul) && fmt(now) !== fmt(jan);
}

/** Format a short date string for a timezone (e.g. "Jun 10, Wed"). */
function getDateLabel(tz) {
  const now = new Date();
  return new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    weekday: 'short', month: 'short', day: 'numeric',
  }).format(now);
}

// ─── City search ────────────────────────────────────────────

/** Find the best city object for a raw input string. */
function resolveCity(input) {
  const q = input.trim();
  if (!q) return null;

  // "City (Timezone)" form from datalist selection
  const paren = q.match(/\(([^)]+)\)/);
  if (paren) {
    const tz = paren[1];
    const p = PRESET_CITIES.find(c => c.tz === tz);
    if (p) return p;
    const name = tz.split('/').pop().replace(/_/g, ' ');
    return { name, tz, flag: '🌍' };
  }

  // Exact match by name or timezone against presets
  const byName = PRESET_CITIES.find(
    c => c.name.toLowerCase() === q.toLowerCase()
  );
  if (byName) return byName;
  const byTz = PRESET_CITIES.find(
    c => c.tz.toLowerCase() === q.toLowerCase()
  );
  if (byTz) return byTz;

  // Direct IANA timezone input
  const allTz = Intl.supportedValuesOf('timeZone');
  const direct = allTz.find(t => t.toLowerCase() === q.toLowerCase());
  if (direct) {
    const name = direct.split('/').pop().replace(/_/g, ' ');
    return { name, tz: direct, flag: '🌍' };
  }

  return null;
}

/** Return up to 20 search suggestions for the typeahead. */
function searchSuggestions(query) {
  const q = query.toLowerCase().trim();
  if (!q) return [];
  const seen = new Set();
  const out = [];

  for (const c of PRESET_CITIES) {
    if (c.name.toLowerCase().includes(q) || c.tz.toLowerCase().includes(q)) {
      if (!seen.has(c.tz)) { out.push(c); seen.add(c.tz); }
    }
  }

  for (const tz of Intl.supportedValuesOf('timeZone')) {
    if (seen.has(tz)) continue;
    if (tz.toLowerCase().includes(q)) {
      const name = tz.split('/').pop().replace(/_/g, ' ');
      out.push({ name, tz, flag: '🌍' });
      seen.add(tz);
    }
    if (out.length >= 20) break;
  }
  return out;
}

// ─── Rendering ──────────────────────────────────────────────

function buildAnalogClock(h, m, s) {
  const hourDeg = (h % 12) * 30 + m * 0.5;
  const minDeg  = m * 6 + s * 0.1;
  const secDeg  = s * 6;

  // Generate 12 hour tick marks
  let ticks = '';
  for (let i = 0; i < 12; i++) {
    const angle = i * 30;
    const isMain = i % 3 === 0;
    ticks += `<div class="tick ${isMain ? 'tick-main' : ''}" style="transform: rotate(${angle}deg)"></div>`;
  }

  return `
    <div class="analog-clock">
      ${ticks}
      <div class="hand hand-hour"   style="transform: rotate(${hourDeg}deg)"></div>
      <div class="hand hand-minute" style="transform: rotate(${minDeg}deg)"></div>
      <div class="hand hand-second" style="transform: rotate(${secDeg}deg)"></div>
      <div class="center-dot"></div>
    </div>
  `;
}

function renderClocks() {
  if (activeCities.length === 0) {
    clocksContainer.innerHTML =
      `<div class="clocks-empty">Add cities to see their clocks 🕐</div>`;
    return;
  }

  clocksContainer.innerHTML = activeCities.map(city => {
    const parts = getTimeParts(city.tz);
    const h = parseInt(parts.find(p => p.type === 'hour').value, 10);
    const m = parseInt(parts.find(p => p.type === 'minute').value, 10);
    const s = parseInt(parts.find(p => p.type === 'second').value, 10);
    const digital = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    const dst = isCurrentlyDST(city.tz);
    const offset = getOffsetLabel(city.tz);
    const date = getDateLabel(city.tz);

    return `
      <div class="city-card" data-tz="${city.tz}">
        <div class="city-card-header">
          <span class="city-flag">${city.flag}</span>
          <div>
            <div class="city-name">${city.name}</div>
            <div class="city-tz">${city.tz}</div>
          </div>
          <button class="city-remove" data-tz="${city.tz}" aria-label="Remove ${city.name}">✕</button>
        </div>
        <div class="analog-clock-wrap">${buildAnalogClock(h, m, s)}</div>
        <div class="city-digital">${digital}</div>
        <div class="city-date">${date}</div>
        <div class="city-offset">
          ${offset}${dst ? ' <span class="dst-badge">DST</span>' : ''}
        </div>
      </div>
    `;
  }).join('');
}

function renderOverlap() {
  if (activeCities.length === 0) {
    overlapBars.innerHTML = '';
    return;
  }

  const pct = (val) => (val / TOTAL_HOURS) * 100;

  // Pre-compute overlap region across all cities
  const overlapRanges = [];
  for (let utcH = 0; utcH < TOTAL_HOURS; utcH++) {
    const d = new Date();
    d.setUTCHours(utcH, 0, 0, 0);
    const allBusy = activeCities.every(c => {
      const lh = parseInt(new Intl.DateTimeFormat('en-US', {
        timeZone: c.tz, hour: 'numeric', hour12: false,
      }).format(d), 10);
      return lh >= BUSINESS_START && lh < BUSINESS_END;
    });
    if (allBusy) overlapRanges.push(utcH);
  }

  const rows = activeCities.map(city => {
    const h = getLocalHour(city.tz);
    const shortName = city.name.includes(' ')
      ? city.name.split(' ')[0]
      : city.name;

    return `
      <div class="overlap-row">
        <span class="city-label">${city.flag} ${shortName}</span>
        <div class="overlap-track">
          <div class="overlap-day" style="left:${pct(BUSINESS_START)}%;width:${pct(BUSINESS_END - BUSINESS_START)}%"></div>
          <div class="overlap-current" style="left:${pct(h)}%"></div>
        </div>
      </div>
    `;
  }).join('');

  // Best-time summary
  let bestHtml = '';
  if (overlapRanges.length === 0) {
    bestHtml = '<div class="best-label">No overlapping business hours</div>';
  } else {
    const ranges = [];
    let s = overlapRanges[0], e = overlapRanges[0];
    for (let i = 1; i < overlapRanges.length; i++) {
      if (overlapRanges[i] === e + 1) { e = overlapRanges[i]; }
      else { ranges.push({ s, e }); s = overlapRanges[i]; e = overlapRanges[i]; }
    }
    ranges.push({ s, e });
    const label = ranges.map(r =>
      `${String(r.s).padStart(2, '0')}:00–${String(r.e + 1).padStart(2, '0')}:00 UTC`
    ).join(', ');
    bestHtml = `<div class="best-label">✅ Best time: ${label}</div>`;
  }

  overlapBars.innerHTML = rows + bestHtml;
}

function renderAll() {
  renderClocks();
  renderOverlap();
}

// ─── City management ────────────────────────────────────────

function addCity(city) {
  if (activeCities.some(c => c.tz === city.tz)) return;
  activeCities.push(city);
  syncUrl();
  renderAll();
}

function removeCity(tz) {
  activeCities = activeCities.filter(c => c.tz !== tz);
  syncUrl();
  renderAll();
}

// ─── URL hash (shareable links) ─────────────────────────────

function syncUrl() {
  const tzs = activeCities.map(c => c.tz);
  const hash = btoa(JSON.stringify(tzs));
  history.replaceState(null, '', `#${hash}`);
}

function loadFromUrl() {
  const raw = window.location.hash.slice(1);
  if (!raw) return false;
  try {
    const tzs = JSON.parse(atob(raw));
    if (!Array.isArray(tzs)) return false;
    const validTz = new Set(Intl.supportedValuesOf('timeZone'));
    const cities = [];
    for (const tz of tzs) {
      if (!validTz.has(tz)) continue;
      const p = PRESET_CITIES.find(c => c.tz === tz);
      cities.push(
        p || { name: tz.split('/').pop().replace(/_/g, ' '), tz, flag: '🌍' }
      );
    }
    if (cities.length) { activeCities = cities; renderAll(); return true; }
  } catch { /* bad hash */ }
  return false;
}

// ─── Event wiring ───────────────────────────────────────────

searchInput.addEventListener('input', () => {
  const q = searchInput.value;
  tzOptions.innerHTML = '';
  if (!q.trim()) return;
  searchSuggestions(q).forEach(r => {
    const opt = document.createElement('option');
    opt.value = `${r.name} (${r.tz})`;
    tzOptions.appendChild(opt);
  });
});

addBtn.addEventListener('click', () => {
  const city = resolveCity(searchInput.value);
  if (city) {
    addCity(city);
    searchInput.value = '';
    tzOptions.innerHTML = '';
  }
});

searchInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') addBtn.click();
});

clocksContainer.addEventListener('click', (e) => {
  const btn = e.target.closest('.city-remove');
  if (btn) removeCity(btn.dataset.tz);
});

shareBtn.addEventListener('click', () => {
  navigator.clipboard.writeText(window.location.href).then(() => {
    shareFeedback.textContent = '✅ Link copied!';
    setTimeout(() => { shareFeedback.textContent = ''; }, 2000);
  }).catch(() => {
    shareFeedback.textContent = '❌ Failed to copy';
  });
});

// ─── Tick ───────────────────────────────────────────────────

function tick() { renderAll(); }

function startTicking() {
  renderAll();
  if (tickId) clearInterval(tickId);
  tickId = setInterval(tick, TICK_INTERVAL);
}

// ─── Boot ───────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  if (!loadFromUrl()) {
    // Sensible defaults: one per major region
    [
      PRESET_CITIES.find(c => c.name === 'London'),
      PRESET_CITIES.find(c => c.name === 'New York'),
      PRESET_CITIES.find(c => c.name === 'Tokyo'),
      PRESET_CITIES.find(c => c.name === 'Sydney'),
    ].filter(Boolean).forEach(addCity);
  }
  startTicking();
});
