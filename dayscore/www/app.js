/* DayScore — lógica de la aplicación (sin dependencias) */
(() => {
  'use strict';

  /* =========================================================
     Utilidades de fecha (siempre en hora local, formato AAAA-MM-DD)
     ========================================================= */
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseYmd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const todayStr = () => ymd(new Date());
  const currentYear = () => Number(todayStr().slice(0, 4));
  const addDays = (s, n) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
  const dayIndex = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d) / 86400000; };
  const diffDays = (a, b) => dayIndex(b) - dayIndex(a);
  const mondayOf = s => { const d = parseYmd(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return ymd(d); };
  const daysInMonth = (y, m) => new Date(y, m + 1, 0).getDate(); // m: 0-11
  const isLeap = y => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const isValidYmd = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && ymd(parseYmd(s)) === s;

  const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const MONTH_INITIALS = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
  const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
  const WEEKDAY_NAMES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const longDate = s => { const d = parseYmd(s); return `${WEEKDAY_NAMES[d.getDay()]}, ${d.getDate()} de ${MONTHS[d.getMonth()]} de ${d.getFullYear()}`; };
  const shortDate = s => { const d = parseYmd(s); return `${d.getDate()} de ${MONTHS[d.getMonth()]}`; };

  /* =========================================================
     Formato de números
     ========================================================= */
  const nf1 = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 });
  const nf2 = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 });
  const eurFmt = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' });
  const round2 = v => Math.round(v * 100) / 100;
  const fmtH = v => `${nf2.format(round2(v || 0))} h`;
  const fmtEur = v => eurFmt.format(round2(v || 0));
  const fmtAvg = v => (v == null ? '—' : nf1.format(v));
  const compact = v => {
    if (Math.abs(v) >= 1000) return nf1.format(v / 1000) + 'k';
    return nf1.format(v);
  };

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* =========================================================
     Escala de colores de la puntuación
     ========================================================= */
  function level(score) {
    if (typeof score !== 'number') return 'none';
    if (score < 20) return 'l0';
    if (score < 40) return 'l1';
    if (score < 60) return 'l2';
    if (score < 80) return 'l3';
    if (score < 90) return 'l4';
    return 'l5';
  }
  const LEVELS = [
    ['l0', '0–19'], ['l1', '20–39'], ['l2', '40–59'], ['l3', '60–79'], ['l4', '80–89'], ['l5', '90–100']
  ];
  const cssVar = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const levelColor = s => cssVar('--' + (level(s) === 'none' ? 'none' : level(s)));

  /* =========================================================
     Clubes (contadores personalizados) y colores
     ========================================================= */
  const MAX_CLUBS = 6;
  const PALETTE = {
    cyan:   { name: 'Cian',     a: '#00b3ff', b: '#00f0ff', glow: '0,179,255',  glow2: '255,43,214' },
    violet: { name: 'Violeta',  a: '#d14bff', b: '#ff2bd6', glow: '209,75,255', glow2: '0,240,255' },
    green:  { name: 'Verde',    a: '#2bd96b', b: '#7dff5a', glow: '43,217,107', glow2: '0,240,255' },
    orange: { name: 'Naranja',  a: '#ff8a00', b: '#ffd000', glow: '255,138,0',  glow2: '255,43,214' },
    pink:   { name: 'Rosa',     a: '#ff2b7a', b: '#ff6ec7', glow: '255,43,122', glow2: '209,75,255' },
    blue:   { name: 'Azul',     a: '#4b6bff', b: '#8aa0ff', glow: '75,107,255', glow2: '0,240,255' }
  };
  const colorOf = c => PALETTE[c && c.color] || PALETTE.cyan;
  // Contadores de las versiones anteriores (deporte, lectura, dinero) → se convierten en clubes.
  const LEGACY = [
    { id: 'c-sport',   old: 'sport',   name: 'Deporte', unit: 'h', color: 'cyan',   max: 24 },
    { id: 'c-reading', old: 'reading', name: 'Lectura', unit: 'h', color: 'violet', max: 24 },
    { id: 'c-money',   old: 'money',   name: 'Dinero',  unit: '€', color: 'green',  max: null }
  ];

  /* =========================================================
     Almacenamiento (LocalStorage). Todo el acceso a datos pasa por aquí,
     así es fácil cambiarlo en el futuro (p. ej. por un plugin nativo).
     Los datos antiguos (v1) NUNCA se borran: solo se leen y se convierten.
     ========================================================= */
  const DATA_KEY = 'dayscore.data.v2';
  const CLUBS_KEY = 'dayscore.clubs.v1';
  const GOALS_KEY = 'dayscore.goals.v2';
  const OLD_DATA_KEY = 'dayscore.data.v1';
  const OLD_GOALS_KEY = 'dayscore.goals.v1';

  const readJSON = key => {
    try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : null; }
    catch (e) { console.error('No se pudo leer ' + key, e); return null; }
  };
  const newId = () => (Math.random().toString(36) + '000000').slice(2, 10);

  const Store = {
    days: {},    // { "2026-03-01": { score, text, v: { clubId: número }, updatedAt } }
    clubs: [],   // [{ id, name, unit, color, mode, archived, createdAt }]
    goals: {},   // { "2026": { clubId: 100, days: 300, avg: 70 } }
    migrated: false,
    load() {
      const d = readJSON(DATA_KEY), c = readJSON(CLUBS_KEY), g = readJSON(GOALS_KEY);
      if (d || c || g) {
        if (d && d.days && typeof d.days === 'object') this.days = d.days;
        if (c && Array.isArray(c.clubs)) this.clubs = c.clubs;
        if (g && g.goals && typeof g.goals === 'object') this.goals = g.goals;
        return;
      }
      const od = readJSON(OLD_DATA_KEY), og = readJSON(OLD_GOALS_KEY);
      const hasDays = !!(od && od.days && typeof od.days === 'object');
      const hasGoals = !!(og && og.goals && typeof og.goals === 'object');
      if (hasDays || hasGoals) {
        const r = legacyConvert(hasDays ? od.days : {}, hasGoals ? og.goals : {});
        this.days = r.days; this.clubs = r.clubs; this.goals = r.goals;
        this.migrated = true;
        try { this.persistAll(); } catch (e) { console.error('No se pudo guardar la conversión', e); }
      }
    },
    persist() { localStorage.setItem(DATA_KEY, JSON.stringify({ version: 2, days: this.days })); },
    persistClubs() { localStorage.setItem(CLUBS_KEY, JSON.stringify({ version: 1, clubs: this.clubs })); },
    persistGoals() { localStorage.setItem(GOALS_KEY, JSON.stringify({ version: 2, goals: this.goals })); },
    persistAll() { this.persist(); this.persistClubs(); this.persistGoals(); },
    activeClubs() { return this.clubs.filter(c => !c.archived); },
    club(id) { return this.clubs.find(c => c.id === id) || null; },
    saveClubs(next) {
      const prev = this.clubs;
      this.clubs = next;
      try { this.persistClubs(); } catch (e) { this.clubs = prev; throw e; }
    },
    goalsFor(year) { return this.goals[year] || {}; },
    setGoal(year, key, value) {
      const prev = JSON.stringify(this.goals);
      const g = { ...(this.goals[year] || {}) };
      if (value == null) delete g[key]; else g[key] = value;
      if (Object.keys(g).length) this.goals[year] = g; else delete this.goals[year];
      try { this.persistGoals(); } catch (e) { this.goals = JSON.parse(prev); throw e; }
    },
    get(date) { return this.days[date] || null; },
    put(date, entry) {
      const prev = this.days[date];
      this.days[date] = entry;
      try { this.persist(); } catch (e) {
        if (prev) this.days[date] = prev; else delete this.days[date];
        throw e;
      }
    },
    remove(date) {
      const prev = this.days[date];
      delete this.days[date];
      try { this.persist(); } catch (e) { this.days[date] = prev; throw e; }
    },
    replaceAllData({ days, clubs, goals }) {
      const prev = { days: this.days, clubs: this.clubs, goals: this.goals };
      this.days = days; this.clubs = clubs; this.goals = goals;
      try { this.persistAll(); } catch (e) { Object.assign(this, prev); throw e; }
    },
    years() {
      const set = new Set(Object.keys(this.days).map(k => Number(k.slice(0, 4))));
      return [...set].sort((a, b) => a - b);
    }
  };

  // Pide al navegador que no borre los datos automáticamente (si lo permite).
  if (navigator.storage && navigator.storage.persist) {
    navigator.storage.persist().catch(() => {});
  }

  // Convierte datos de la versión 1 (sport/reading/money) en el formato con clubes.
  function legacyConvert(oldDays, oldGoals) {
    const now = new Date().toISOString();
    const clubs = LEGACY.map(l => ({ id: l.id, name: l.name, unit: l.unit, color: l.color, mode: 'sumar', archived: false, createdAt: now }));
    const days = cleanDays(oldDays, null, true);
    const mapKey = { sport: 'c-sport', reading: 'c-reading', money: 'c-money' };
    const goals = {};
    for (const [y, g] of Object.entries(oldGoals || {})) {
      if (!/^\d{4}$/.test(y) || !g || typeof g !== 'object') continue;
      const o = {};
      for (const [k, val] of Object.entries(g)) o[mapKey[k] || k] = val;
      goals[y] = o;
    }
    return { days, clubs, goals: validateGoals(goals, new Set([...LEGACY.map(l => l.id), 'days', 'avg'])) };
  }

  // Limpia y valida un conjunto de días (de una importación o de la migración).
  // legacy = true: los valores están en e.sport / e.reading / e.money.
  function cleanDays(src, clubIds, legacy) {
    const out = {};
    if (!src || typeof src !== 'object') return out;
    for (const [date, e] of Object.entries(src)) {
      if (!isValidYmd(date) || !e || typeof e !== 'object') continue;
      let score = typeof e.score === 'number' ? e.score : (e.score != null && e.score !== '' ? Number(e.score) : null);
      score = Number.isFinite(score) ? Math.min(100, Math.max(0, Math.round(score))) : null;
      const v = {};
      if (legacy) {
        for (const l of LEGACY) { const n = cleanNumber(e[l.old], l.max); if (n !== null) v[l.id] = n; }
      } else if (e.v && typeof e.v === 'object') {
        for (const [id, raw] of Object.entries(e.v)) {
          if (!clubIds.has(id)) continue;
          const n = cleanNumber(raw, MAX_VALUE);
          if (n !== null) v[id] = n;
        }
      }
      out[date] = { score, text: typeof e.text === 'string' ? e.text : '', v, ...(e.recovered === true ? { recovered: true } : {}), updatedAt: typeof e.updatedAt === 'string' ? e.updatedAt : new Date().toISOString() };
    }
    return out;
  }
  const MAX_VALUE = 1e7;

  /* =========================================================
     Cálculos
     ========================================================= */
  function entriesBetween(from, to) {
    return Object.keys(Store.days)
      .filter(k => k >= from && k <= to)
      .sort()
      .map(k => ({ date: k, ...Store.days[k] }));
  }

  const num = v => (typeof v === 'number' && isFinite(v) ? v : 0);
  // Valor de un club en un día (o null si ese día no se apuntó nada).
  const entryVal = (e, id) => {
    const v = e && e.v ? e.v[id] : null;
    return typeof v === 'number' && isFinite(v) ? v : null;
  };

  // Resumen de una lista de días. La media solo usa días con puntuación.
  // c[clubId] = { sum, count } (count = días en los que se apuntó algo en ese club).
  function summarize(list) {
    const scored = list.filter(e => typeof e.score === 'number');
    const c = {};
    for (const cl of Store.activeClubs()) {
      let sum = 0, count = 0;
      for (const e of list) {
        const v = entryVal(e, cl.id);
        if (v !== null) { sum += v; count++; }
      }
      c[cl.id] = { sum: round2(sum), count };
    }
    return {
      count: list.length,
      scored: scored.length,
      avg: scored.length ? scored.reduce((s, e) => s + e.score, 0) / scored.length : null,
      c
    };
  }

  // Valor que se enseña de un club: suma (modo "sumar") o media de los días con dato (modo "media").
  function clubVal(club, t) {
    const a = t.c[club.id];
    if (!a) return null;
    if (club.mode === 'media') return a.count ? a.sum / a.count : null;
    return a.sum;
  }
  function clubFmt(club, v) {
    if (v == null) return '—';
    if (club.unit === '€') return fmtEur(v);
    return `${nf2.format(round2(v))} ${club.unit}`;
  }

  // Fecha de referencia: hoy si es el año en curso; 31 de diciembre si es un año pasado.
  function yearRef(year) {
    const t = todayStr();
    const cy = Number(t.slice(0, 4));
    if (year === cy) return t;
    return year < cy ? `${year}-12-31` : `${year}-01-01`;
  }

  function computeYear(year) {
    const start = `${year}-01-01`;
    const end = `${year}-12-31`;
    const ref = yearRef(year);
    const isCurrent = year === currentYear();
    const all = entriesBetween(start, end);
    const total = summarize(all);

    // Semana (lunes a domingo) que contiene la fecha de referencia, sin salir del año.
    let ws = mondayOf(ref); if (ws < start) ws = start;
    let we = addDays(mondayOf(ref), 6); if (we > end) we = end;
    const week = summarize(entriesBetween(ws, we));

    const refMonth = Number(ref.slice(5, 7)) - 1;
    const months = Array.from({ length: 12 }, (_, m) =>
      summarize(entriesBetween(`${year}-${pad(m + 1)}-01`, `${year}-${pad(m + 1)}-${pad(daysInMonth(year, m))}`))
    );
    const month = months[refMonth];

    let best = null, worst = null;
    for (const e of all) {
      if (typeof e.score !== 'number') continue;
      if (!best || e.score > best.score) best = e;
      if (!worst || e.score < worst.score) worst = e;
    }
    let bestMonth = null, worstMonth = null;
    months.forEach((m, i) => {
      if (m.avg == null) return;
      if (bestMonth == null || m.avg > months[bestMonth].avg) bestMonth = i;
      if (worstMonth == null || m.avg < months[worstMonth].avg) worstMonth = i;
    });

    // Semanas transcurridas del año hasta la fecha de referencia (para medias semanales).
    const elapsedDays = diffDays(start, ref) + 1;
    const weeks = Math.max(elapsedDays / 7, 1);

    return { year, start, end, ref, isCurrent, all, total, week, weekStart: ws, weekEnd: we, month, refMonth, months, best, worst, bestMonth, worstMonth, weeks, elapsedDays };
  }

  // Racha: días seguidos con registro. Si hoy aún no has apuntado, la racha sigue viva hasta que acabe el día.
  function computeStreaks() {
    const keys = Object.keys(Store.days).filter(isValidYmd).sort();
    let best = 0, run = 0, prev = null;
    for (const k of keys) {
      const i = dayIndex(k);
      run = (prev !== null && i - prev === 1) ? run + 1 : 1;
      if (run > best) best = run;
      prev = i;
    }
    const t = todayStr();
    const doneToday = !!Store.days[t];
    let d = doneToday ? t : addDays(t, -1), current = 0;
    while (Store.days[d]) { current++; d = addDays(d, -1); }
    return { current, best, doneToday };
  }
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

  /* =========================================================
     Estado de la interfaz
     ========================================================= */
  const $ = sel => document.querySelector(sel);
  const state = {
    view: 'inicio',
    homeDate: todayStr(),
    year: currentYear(),
    dirty: false,
    today: todayStr()
  };

  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove('show'), 2200);
  }

  /* =========================================================
     Navegación
     ========================================================= */
  const VIEWS = ['inicio', 'calendario', 'estadisticas', 'misiones', 'mi-ano', 'clubes'];
  function route() {
    const v = location.hash.replace('#', '');
    state.view = VIEWS.includes(v) ? v : 'inicio';
    VIEWS.forEach(name => { $('#view-' + name).hidden = name !== state.view; });
    document.querySelectorAll('.tabs a').forEach(a => a.classList.toggle('active', a.dataset.view === state.view));
    render();
    window.scrollTo(0, 0);
  }
  function render() {
    if (state.view === 'inicio') renderHomeSummary();
    if (state.view === 'calendario') renderCalendar();
    if (state.view === 'estadisticas') renderStats();
    if (state.view === 'misiones') renderMissions();
    if (state.view === 'mi-ano') renderMyYear();
    if (state.view === 'clubes') renderClubes();
    renderYearNavs();
  }

  /* Selector de año compartido por Calendario, Estadísticas y Mi año */
  function yearBounds() {
    const ys = Store.years();
    const cy = currentYear();
    const min = Math.min(cy, ...(ys.length ? ys : [cy])) - 1;
    return { min, max: cy };
  }
  function renderYearNavs() {
    const { min, max } = yearBounds();
    if (state.year > max) state.year = max;
    if (state.year < min) state.year = min;
    document.querySelectorAll('[data-yearnav]').forEach(el => {
      el.innerHTML = `
        <button type="button" class="icon-btn" data-dir="-1" aria-label="Año anterior" ${state.year <= min ? 'disabled' : ''}>‹</button>
        <span class="y">${state.year}</span>
        <button type="button" class="icon-btn" data-dir="1" aria-label="Año siguiente" ${state.year >= max ? 'disabled' : ''}>›</button>`;
    });
  }
  document.addEventListener('click', e => {
    const btn = e.target.closest('[data-yearnav] button');
    if (!btn || btn.disabled) return;
    state.year += Number(btn.dataset.dir);
    render();
  });

  /* =========================================================
     INICIO: formulario del día
     ========================================================= */
  const form = $('#day-form');
  const scoreInput = $('#score');
  const scoreValue = $('#score-value');
  const textField = $('#text');
  const datePicker = $('#date-picker');

  function paintScore() {
    const v = Number(scoreInput.value);
    scoreValue.textContent = v;
    const color = levelColor(v);
    form.style.setProperty('--score-color', color);
    scoreInput.style.setProperty('--fill', v + '%');
  }

  const toField = v => (typeof v === 'number' ? nf2.format(v).replace(/\./g, '') : '');

  // Dibuja un campo por cada club activo (conserva lo que ya se había escrito).
  function buildCounters() {
    const box = $('#counters');
    const keep = {};
    box.querySelectorAll('[data-club]').forEach(i => { keep[i.dataset.club] = i.value; });
    const clubs = Store.activeClubs();
    if (!clubs.length) {
      box.innerHTML = '<p class="counters-empty muted">Aún no tienes contadores. Crea un club (deporte, lectura, ahorro…) para apuntar cifras cada día.</p>';
      return;
    }
    box.innerHTML = clubs.map(c => `<div class="field">
      <label for="club-${esc(c.id)}" class="label"><i class="dot" style="background:${colorOf(c).a}"></i>${esc(c.name)}</label>
      <div class="suffix-input"><input id="club-${esc(c.id)}" data-club="${esc(c.id)}" type="text" inputmode="decimal" placeholder="0" autocomplete="off"><span>${esc(c.unit)}</span></div>
    </div>`).join('');
    box.querySelectorAll('[data-club]').forEach(i => { if (i.dataset.club in keep) i.value = keep[i.dataset.club]; });
  }

  function loadForm(date) {
    const e = Store.get(date);
    scoreInput.value = e && typeof e.score === 'number' ? e.score : 50;
    textField.value = e && e.text ? e.text : '';
    form.querySelectorAll('[data-club]').forEach(i => { i.value = e ? toField(entryVal(e, i.dataset.club)) : ''; });
    paintScore();
    clearErrors();
    state.dirty = false;

    const t = todayStr();
    $('#date-title').textContent = cap(longDate(date));
    $('#next-day').disabled = date >= t;
    $('#go-today').hidden = date === t;
    datePicker.max = t;
    datePicker.value = date;
    updateStatus();
  }

  function updateStatus() {
    const e = Store.get(state.homeDate);
    const st = $('#entry-status');
    const ad = needsAd(state.homeDate);
    st.textContent = e ? 'Registrado · puedes editarlo' : (state.homeDate === todayStr() ? 'Hoy' : (ad ? 'Día pasado · verás un anuncio al guardar' : 'Sin registrar'));
    st.classList.toggle('saved', !!e);
    $('#delete-btn').hidden = !e;
    $('#save-btn').textContent = e ? 'Guardar cambios' : (ad ? 'Ver anuncio y guardar' : 'Guardar día');
  }

  function setHomeDate(date) {
    if (date > todayStr()) date = todayStr();
    if (date === state.homeDate && !state.dirty) { loadForm(date); return true; }
    if (state.dirty && !confirm('Tienes cambios sin guardar en este día. ¿Quieres descartarlos?')) return false;
    state.homeDate = date;
    loadForm(date);
    return true;
  }

  // Convierte "1,5", "1.5", "1.234,50" o "" en número (o null si está vacío).
  function parseNum(str) {
    let s = String(str).trim().replace(/\s|€|h/gi, '');
    if (s === '') return null;
    if (s.includes(',') && s.includes('.')) s = s.replace(/\./g, '').replace(',', '.');
    else s = s.replace(',', '.');
    if (!/^-?\d*\.?\d+$/.test(s) && !/^-?\d+\.?$/.test(s)) return NaN;
    return Number(s);
  }

  function clearErrors() {
    $('#form-error').textContent = '';
    form.querySelectorAll('.field').forEach(f => f.classList.remove('invalid'));
  }

  function readClub(input, club) {
    const v = parseNum(input.value);
    if (v === null) return { value: null };
    if (Number.isNaN(v)) return { error: `${club.name}: escribe un número válido.` };
    if (v < 0) return { error: `${club.name}: no puede ser negativo.` };
    const max = club.unit.toLowerCase() === 'h' ? 24 : MAX_VALUE;
    if (v > max) return { error: `${club.name}: como máximo ${nf2.format(max)} ${club.unit} en un día.` };
    return { value: round2(v) };
  }

  form.addEventListener('submit', async e => {
    e.preventDefault();
    clearErrors();
    const existing = Store.get(state.homeDate);
    const v = { ...(existing && existing.v ? existing.v : {}) }; // conserva los valores de clubes archivados
    const errors = [];
    form.querySelectorAll('[data-club]').forEach(inp => {
      const club = Store.club(inp.dataset.club);
      if (!club) return;
      const r = readClub(inp, club);
      if (r.error) errors.push([inp, r.error]);
      else if (r.value === null) delete v[club.id];
      else v[club.id] = r.value;
    });
    if (errors.length) {
      errors.forEach(([inp]) => inp.closest('.field').classList.add('invalid'));
      $('#form-error').textContent = errors.map(([, m]) => m).join(' ');
      errors[0][0].focus();
      return;
    }
    const entry = {
      score: Number(scoreInput.value),
      text: textField.value.trim(),
      v,
      updatedAt: new Date().toISOString()
    };
    const existed = !!existing;
    const date = state.homeDate;
    if (needsAd(date)) {
      const ok = await Ads.showRewarded(`Mira esto unos segundos para poder guardar el ${shortDate(date)}.`);
      if (!ok) { toast('Para guardar un día pasado hay que completar el anuncio'); return; }
      closeDialog();
      if (state.homeDate !== date) return;
    }
    try {
      Store.put(date, entry);
    } catch (err) {
      $('#form-error').textContent = 'No se ha podido guardar. Puede que el almacenamiento del navegador esté lleno o bloqueado.';
      return;
    }
    state.dirty = false;
    toolsAfterChange();
    toast(existed ? 'Cambios guardados ✓' : 'Día guardado ✓');
  });

  function toolsAfterChange() {
    updateStatus();
    renderHomeSummary();
  }

  scoreInput.addEventListener('input', () => { paintScore(); state.dirty = true; });
  form.addEventListener('input', () => { state.dirty = true; });

  $('#prev-day').addEventListener('click', () => setHomeDate(addDays(state.homeDate, -1)));
  $('#next-day').addEventListener('click', () => setHomeDate(addDays(state.homeDate, 1)));
  $('#go-today').addEventListener('click', () => setHomeDate(todayStr()));
  $('#pick-date').addEventListener('click', () => {
    try { datePicker.showPicker(); } catch { datePicker.focus(); datePicker.click(); }
  });
  datePicker.addEventListener('change', () => {
    if (isValidYmd(datePicker.value)) {
      if (!setHomeDate(datePicker.value)) datePicker.value = state.homeDate;
    }
  });
  $('#delete-btn').addEventListener('click', () => {
    if (!confirm(`¿Eliminar el registro del ${shortDate(state.homeDate)}? Esta acción no se puede deshacer.`)) return;
    try { Store.remove(state.homeDate); } catch { toast('No se ha podido eliminar'); return; }
    state.dirty = false;
    loadForm(state.homeDate);
    renderHomeSummary();
    toast('Registro eliminado');
  });

  function miniStat(k, v, s, cls = '') {
    return `<div class="mini ${cls}"><div class="k">${k}</div><div class="v">${v}</div>${s ? `<div class="s">${s}</div>` : ''}</div>`;
  }

  function renderHomeSummary() {
    const y = currentYear();
    const st = computeYear(y);
    $('#summary-title').textContent = `Resumen de ${y}`;
    const sk = computeStreaks();
    const streakNote = sk.current === 0 ? 'Registra hoy para empezar' : (sk.doneToday ? 'seguidos' : 'Registra hoy para no perderla');
    $('#home-summary').innerHTML =
      miniStat('🔥 Racha actual', plural(sk.current, 'día', 'días'), streakNote) +
      miniStat('Mejor racha', plural(sk.best, 'día', 'días'), 'récord personal') +
      miniStat('Media anual', fmtAvg(st.total.avg), st.total.scored ? `${st.total.scored} días puntuados` : 'Aún sin datos') +
      miniStat('Días registrados', st.total.count, `de ${st.elapsedDays} transcurridos`) +
      Store.activeClubs().map(c => miniStat(esc(c.name), esc(clubFmt(c, clubVal(c, st.total))), c.mode === 'media' ? 'media' : '')).join('');
  }

  /* =========================================================
     Diálogo de consulta de un día
     ========================================================= */
  const dialog = $('#day-dialog');
  function openDay(date) {
    const e = Store.get(date);
    const lv = level(e && e.score);
    const dayClubs = Store.activeClubs().map(c => { const v = entryVal(e, c.id); return v === null ? '' : miniStat(esc(c.name), esc(clubFmt(c, v))); }).join('');
    $('#dialog-body').innerHTML = `
      <div class="dlg-head">
        <h2>${esc(cap(longDate(date)))}</h2>
        ${e ? `<span class="badge ${lv}" style="background:var(--${lv})">${typeof e.score === 'number' ? e.score : '—'}</span>` : '<span class="badge none">—</span>'}
      </div>
      ${e
        ? `${e.text ? `<p class="dlg-text">${esc(e.text)}</p>` : `<p class="dlg-text muted">${e.recovered ? 'Día recuperado con un anuncio.' : 'Sin texto.'}</p>`}
           ${dayClubs ? `<div class="dlg-counters">${dayClubs}</div>` : ''}`
        : '<p class="dlg-text muted">Este día no está registrado.</p>'}
      <div class="dlg-actions">
        <button type="button" class="btn" data-close>Cerrar</button>
        <button type="button" class="btn dark" data-edit="${date}">${e ? 'Editar' : 'Registrar este día'}</button>
      </div>`;
    if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
  }
  function closeDialog() { if (dialog.open) { if (dialog.close) dialog.close(); else dialog.removeAttribute('open'); } }
  dialog.addEventListener('click', e => {
    if (e.target === dialog || e.target.closest('[data-close]')) closeDialog();
    const ed = e.target.closest('[data-edit]');
    if (ed) { closeDialog(); editDay(ed.dataset.edit); }
    const wk = e.target.closest('[data-week]');
    if (wk && shareState) openShare(shareState.kind, Number(wk.dataset.week), false);
    if (e.target.closest('[data-download]')) downloadShare();
    if (e.target.closest('[data-share-go]')) nativeShare();
  });
  dialog.addEventListener('close', () => {
    if (shareState) { URL.revokeObjectURL(shareState.url); shareState = null; }
  });

  function editDay(date) {
    if (!setHomeDate(date)) return;
    if (location.hash !== '#inicio') location.hash = '#inicio'; else window.scrollTo(0, 0);
  }

  /* =========================================================
     CALENDARIO
     ========================================================= */
  function renderLegend() {
    $('#legend').innerHTML = LEVELS.map(([c, r]) => `<span><i class="${c}"></i>${r}</span>`).join('') +
      '<span><i style="background:var(--none)"></i>Sin registrar</span>';
  }

  function renderCalendar() {
    const y = state.year;
    const t = todayStr();
    let html = '';
    for (let m = 0; m < 12; m++) {
      const first = new Date(y, m, 1);
      const offset = (first.getDay() + 6) % 7; // lunes = 0
      const n = daysInMonth(y, m);
      const monthSum = summarize(entriesBetween(`${y}-${pad(m + 1)}-01`, `${y}-${pad(m + 1)}-${pad(n)}`));
      let cells = '';
      for (let i = 0; i < offset; i++) cells += '<span></span>';
      for (let d = 1; d <= n; d++) {
        const ds = `${y}-${pad(m + 1)}-${pad(d)}`;
        const e = Store.get(ds);
        const lv = e ? level(e.score) : '';
        const future = ds > t;
        const label = `${d} de ${MONTHS[m]}${e && typeof e.score === 'number' ? `: ${e.score}` : ''}`;
        cells += `<button type="button" class="day ${lv} ${ds === t ? 'today' : ''}" data-date="${ds}" aria-label="${label}" ${future ? 'disabled' : ''}>${d}</button>`;
      }
      html += `<div class="month">
        <h3>${MONTHS[m]} <small>${monthSum.avg != null ? 'media ' + fmtAvg(monthSum.avg) : ''}</small></h3>
        <div class="wk">${WEEKDAYS.map(w => `<span>${w}</span>`).join('')}</div>
        <div class="days">${cells}</div>
      </div>`;
    }
    $('#calendar').innerHTML = html;
  }
  $('#calendar').addEventListener('click', e => {
    const b = e.target.closest('.day');
    if (b && !b.disabled) openDay(b.dataset.date);
  });

  /* =========================================================
     Gráficos SVG sencillos (sin bibliotecas, funcionan sin conexión)
     ========================================================= */
  function barChart(values, { color, colorFn, max, fmt, label }) {
    const W = 360, H = 170, pl = 4, pr = 4, pt = 18, pb = 20;
    const cw = (W - pl - pr) / 12, bw = cw * 0.62;
    const top = max != null ? max : Math.max(0, ...values.map(v => v || 0));
    let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">`;
    s += `<line x1="${pl}" x2="${W - pr}" y1="${H - pb}" y2="${H - pb}" stroke="#2a2a4a"/>`;
    values.forEach((v, i) => {
      const x = pl + i * cw + (cw - bw) / 2;
      if (v != null && top > 0) {
        const h = Math.max((v / top) * (H - pt - pb), v > 0 ? 2 : 0);
        const fill = colorFn ? colorFn(v) : color;
        s += `<rect x="${x.toFixed(1)}" y="${(H - pb - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="4" fill="${fill}"><title>${cap(MONTHS[i])}: ${esc(fmt(v))}</title></rect>`;
        if (v > 0 || colorFn) s += `<text class="val" x="${(x + bw / 2).toFixed(1)}" y="${(H - pb - h - 5).toFixed(1)}" text-anchor="middle" font-size="9">${esc(compact(v))}</text>`;
      }
      s += `<text x="${(x + bw / 2).toFixed(1)}" y="${H - 5}" text-anchor="middle" font-size="10">${MONTH_INITIALS[i]}</text>`;
    });
    return s + '</svg>';
  }

  function lineChart(entries, year) {
    const W = 360, H = 170, pl = 24, pr = 6, pt = 8, pb = 20;
    const total = isLeap(year) ? 366 : 365;
    const x = ds => pl + (diffDays(`${year}-01-01`, ds) / (total - 1)) * (W - pl - pr);
    const y = v => pt + (1 - v / 100) * (H - pt - pb);
    let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Puntuación de cada día del año">`;
    [0, 50, 100].forEach(g => {
      s += `<line x1="${pl}" x2="${W - pr}" y1="${y(g)}" y2="${y(g)}" stroke="#1e1e36" ${g === 50 ? 'stroke-dasharray="3 3"' : ''}/>`;
      s += `<text x="${pl - 5}" y="${y(g) + 3}" text-anchor="end" font-size="9">${g}</text>`;
    });
    for (let m = 0; m < 12; m++) {
      const ds = `${year}-${pad(m + 1)}-01`;
      s += `<text x="${x(ds) + 4}" y="${H - 5}" font-size="10">${MONTH_INITIALS[m]}</text>`;
    }
    const pts = entries.filter(e => typeof e.score === 'number');
    if (pts.length > 1) {
      s += `<polyline fill="none" stroke="#4b4d80" stroke-width="1.2" stroke-linejoin="round" points="${pts.map(e => `${x(e.date).toFixed(1)},${y(e.score).toFixed(1)}`).join(' ')}"/>`;
    }
    pts.forEach(e => {
      s += `<circle cx="${x(e.date).toFixed(1)}" cy="${y(e.score).toFixed(1)}" r="2.6" fill="${levelColor(e.score)}"><title>${esc(shortDate(e.date))}: ${e.score}</title></circle>`;
    });
    return s + '</svg>';
  }

  const emptyChart = '<div class="empty">Aún no hay datos para mostrar.</div>';

  /* =========================================================
     ESTADÍSTICAS
     ========================================================= */
  function renderStats() {
    const st = computeYear(state.year);
    const wLabel = st.isCurrent ? 'Esta semana' : 'Última semana';
    const mLabel = st.isCurrent ? 'Este mes' : cap(MONTHS[st.refMonth]);
    const weekRange = `${shortDate(st.weekStart)} – ${shortDate(st.weekEnd)}`;
    const has = st.total.count > 0;
    const dayRef = e => e ? `${e.score} <small style="font-size:.7em;font-weight:500;color:var(--muted)">${esc(shortDate(e.date))}</small>` : '—';
    const monthRef = i => i == null ? '—' : `${cap(MONTHS[i])} <small style="font-size:.7em;font-weight:500;color:var(--muted)">${fmtAvg(st.months[i].avg)}</small>`;

    const clubBlock = c => {
      const f = v => clubFmt(c, v);
      const media = c.mode === 'media';
      const agg = st.total.c[c.id];
      return `
      <section class="card stat-block split">
        <h2><i style="background:${colorOf(c).a}"></i>${esc(c.name)}${media ? ' <small class="muted">· media</small>' : ''}</h2>
        <div class="stat-grid">
          ${miniStat(wLabel, f(clubVal(c, st.week)), weekRange)}
          ${miniStat(mLabel, f(clubVal(c, st.month)))}
          ${miniStat(`Año ${st.year}`, f(clubVal(c, st.total)))}
          ${media ? miniStat('Días con dato', agg.count) : miniStat('Media semanal', f(agg.sum / st.weeks), 'por semana del año')}
        </div>
        <div class="chart-box"><div class="chart-title">Evolución mensual</div>
        ${has ? barChart(st.months.map(m => m.c[c.id].count ? clubVal(c, m) : null), { color: colorOf(c).a, fmt: f, label: `${c.name} por mes` }) : emptyChart}
        <button type="button" class="btn share-btn" data-share="${esc(c.id)}">Compartir mi semana</button></div>
      </section>`;
    };
    const clubs = Store.activeClubs();

    $('#stats').innerHTML = `
      <section class="card stat-block">
        <h2><i style="background:var(--accent)"></i>Puntuación diaria</h2>
        <div class="stat-grid">
          ${miniStat('Media semanal', fmtAvg(st.week.avg), `${wLabel.toLowerCase()} · ${weekRange}`)}
          ${miniStat('Media mensual', fmtAvg(st.month.avg), mLabel.toLowerCase())}
          ${miniStat('Media anual', fmtAvg(st.total.avg), `${st.total.scored} días puntuados`)}
          ${miniStat('Días registrados', st.total.count)}
          ${miniStat('Mejor día', dayRef(st.best))}
          ${miniStat('Peor día', dayRef(st.worst))}
          ${miniStat('Mejor mes', monthRef(st.bestMonth))}
          ${miniStat('Peor mes', monthRef(st.worstMonth))}
        </div>
        <div class="chart-pair">
          <div><div class="chart-title">Media de cada mes</div>
          ${has ? barChart(st.months.map(m => m.avg), { colorFn: levelColor, max: 100, fmt: fmtAvg, label: 'Media de puntuación por mes' }) : emptyChart}</div>
          <div><div class="chart-title">Puntuación de cada día</div>
          ${has ? lineChart(st.all, st.year) : emptyChart}</div>
        </div>
        <p class="note">Las medias solo cuentan los días con puntuación; los días vacíos no cuentan como cero.</p>
      </section>
      ${clubs.map(clubBlock).join('')}
      ${clubs.length ? '' : '<section class="card"><p class="muted">Aún no tienes clubes (contadores). <a class="link-btn" href="#clubes">Crear mi primer club</a></p></section>'}`;
  }

  /* =========================================================
     MI AÑO
     ========================================================= */
  function renderMyYear() {
    const st = computeYear(state.year);
    const finished = st.year < currentYear();
    const clubs = Store.activeClubs();
    const dayRef = e => e ? `${e.score} <small style="font-size:.7em;font-weight:500;color:var(--muted)">${esc(shortDate(e.date))}</small>` : '—';

    $('#year-summary').innerHTML = `
      <div class="card">
        <div class="stat-grid" style="margin-bottom:0">
          ${miniStat(finished ? 'Media definitiva' : 'Media provisional', fmtAvg(st.total.avg), finished ? 'año cerrado' : 'el año sigue en curso')}
          ${miniStat('Días registrados', st.total.count, `de ${isLeap(st.year) ? 366 : 365}`)}
          ${clubs.map(c => miniStat(esc(c.name), esc(clubFmt(c, clubVal(c, st.total))), c.mode === 'media' ? 'media' : '')).join('')}
          ${miniStat('Mejor día', dayRef(st.best))}
          ${miniStat('Peor día', dayRef(st.worst))}
          ${miniStat('Mejor mes', st.bestMonth == null ? '—' : cap(MONTHS[st.bestMonth]), st.bestMonth == null ? '' : 'media ' + fmtAvg(st.months[st.bestMonth].avg))}
        </div>
      </div>`;

    // Comparación entre años (solo si hay más de un año con datos)
    const years = Store.years();
    if (years.length > 1) {
      const rows = years.slice().reverse().map(y => {
        const t = summarize(entriesBetween(`${y}-01-01`, `${y}-12-31`));
        return `<tr class="${y === state.year ? 'current' : ''}"><td>${y}</td><td>${fmtAvg(t.avg)}</td><td>${t.count}</td>${clubs.map(c => `<td>${esc(clubFmt(c, clubVal(c, t)))}</td>`).join('')}</tr>`;
      }).join('');
      $('#year-compare').innerHTML = `
        <h2 class="section-title">Comparar años</h2>
        <div class="card compare"><table>
          <thead><tr><th>Año</th><th>Media</th><th>Días</th>${clubs.map(c => `<th>${esc(c.name)}</th>`).join('')}</tr></thead>
          <tbody>${rows}</tbody>
        </table></div>`;
    } else {
      $('#year-compare').innerHTML = '';
    }

    // Lista cronológica
    $('#year-list').innerHTML = st.all.length ? st.all.map(e => {
      const lv = level(e.score);
      const chips = clubs.map(c => {
        const v = entryVal(e, c.id);
        return v ? `<span class="chip">${esc(c.name)} ${esc(clubFmt(c, v))}</span>` : '';
      }).join('');
      return `<article class="card day-item">
        <header><span class="d">${esc(cap(longDate(e.date)))}</span><span class="badge ${lv}" style="background:var(--${lv})">${typeof e.score === 'number' ? e.score : '—'}</span></header>
        ${e.text ? `<p class="text">${esc(e.text)}</p>` : '<p class="text empty-text">Sin texto</p>'}
        ${chips ? `<div class="chips">${chips}</div>` : ''}
        <footer><button type="button" class="link-btn" data-edit-day="${e.date}">Editar</button></footer>
      </article>`;
    }).join('') : `<div class="empty">No hay días registrados en ${st.year}.</div>`;
  }
  $('#year-list').addEventListener('click', e => {
    const b = e.target.closest('[data-edit-day]');
    if (b) editDay(b.dataset.editDay);
  });

  /* =========================================================
     MISIONES (objetivos anuales)
     ========================================================= */
  // Un objetivo por cada club activo + días registrados + puntuación media.
  function missionDefs() {
    const clubMissions = Store.activeClubs().map(c => ({
      key: c.id, club: c, title: c.name, unit: c.unit, color: colorOf(c).a,
      get: t => clubVal(c, t) || 0, fmt: v => clubFmt(c, v), max: 1e9, per: c.unit
    }));
    return [
      ...clubMissions,
      { key: 'days', title: 'Días registrados', unit: 'días', color: cssVar('--accent'), get: t => t.count, fmt: v => plural(v, 'día', 'días'), max: 366, per: 'días' },
      { key: 'avg',  title: 'Puntuación media', unit: 'pts',  color: cssVar('--l4'), get: t => t.avg == null ? 0 : t.avg, fmt: v => nf1.format(v), max: 100, per: null }
    ];
  }

  function renderMissions() {
    const st = computeYear(state.year);
    const goals = Store.goalsFor(state.year);
    const daysLeft = st.isCurrent ? diffDays(st.ref, st.end) + 1 : 0; // incluye hoy
    const defs = missionDefs();
    const done = [];
    const html = defs.map(m => {
      const target = goals[m.key];
      const value = m.get(st.total);
      const isMean = m.key === 'avg' || (m.club && m.club.mode === 'media');
      let progress = '', note = '', isDone = false;
      if (target) {
        const pct = Math.min(100, (value / target) * 100);
        isDone = value >= target;
        if (isDone) done.push(m.key);
        if (isDone) note = isMean && st.isCurrent ? 'Ahora mismo la superas. La media puede cambiar hasta final de año.' : '¡Misión conseguida!';
        else if (!st.isCurrent) note = 'No se alcanzó este año.';
        else if (isMean) note = (m.key === 'avg' ? st.total.scored : st.total.c[m.key].count) ? `Te faltan ${nf1.format(target - value)} ${m.key === 'avg' ? 'puntos' : esc(m.unit)} de media.` : 'Aún no hay datos.';
        else if (daysLeft > 0) {
          const perWeek = (target - value) / (daysLeft / 7);
          note = m.key === 'days' && perWeek > 7
            ? 'Ya no es posible llegar a este objetivo este año.'
            : `Necesitas unas ${nf1.format(perWeek)} ${esc(m.per)} por semana hasta fin de año.`;
        }
        progress = `
          <div class="bar"><span style="width:${pct.toFixed(1)}%"></span></div>
          <div class="mission-nums"><strong>${esc(m.fmt(value))}</strong><span>de ${esc(m.fmt(target))}</span><span class="pct">${Math.floor(pct)}%</span></div>`;
      } else {
        note = 'Pon un objetivo para activar esta misión.';
      }
      return `<article class="card mission ${isDone ? 'done' : ''}" style="--mc: ${m.color}">
        <header><h2><i></i>${esc(m.title)}${m.club && m.club.mode === 'media' ? ' <small class="muted">· media</small>' : ''}</h2>${isDone ? '<span class="mission-check">✓ Conseguida</span>' : ''}</header>
        ${progress}
        <p class="mission-note">${note}</p>
        <label class="mission-edit"><span>Objetivo de ${st.year}</span>
          <div class="suffix-input"><input type="text" inputmode="decimal" autocomplete="off" data-goal="${esc(m.key)}" value="${target ? toField(target) : ''}" placeholder="Sin objetivo"><span>${esc(m.unit)}</span></div>
        </label>
      </article>`;
    }).join('');
    const active = defs.filter(m => goals[m.key]).length;
    $('#missions-summary').textContent = active
      ? `${done.length} de ${active} ${active === 1 ? 'misión conseguida' : 'misiones conseguidas'} en ${st.year}`
      : `Aún no tienes misiones en ${st.year}. Escribe un objetivo en cualquiera de ellas.`;
    $('#missions').innerHTML = html;
  }

  $('#missions').addEventListener('change', e => {
    const input = e.target.closest('[data-goal]');
    if (!input) return;
    const m = missionDefs().find(x => x.key === input.dataset.goal);
    if (!m) return;
    const raw = input.value.trim();
    try {
      if (raw === '') {
        Store.setGoal(state.year, m.key, null);
        toast('Misión quitada');
      } else {
        const v = parseNum(raw);
        const max = m.key === 'days' ? (isLeap(state.year) ? 366 : 365) : m.max;
        if (Number.isNaN(v) || v <= 0) { toast('Escribe un número mayor que 0'); renderMissions(); return; }
        if (v > max) { toast(`El máximo es ${nf1.format(max)} ${m.unit}`); renderMissions(); return; }
        Store.setGoal(state.year, m.key, round2(v));
        toast('Misión guardada ✓');
      }
    } catch { toast('No se ha podido guardar'); }
    renderMissions();
  });

  /* =========================================================
     IMAGEN PARA HISTORIAS (una por club, con el nombre del club)
     ========================================================= */
  const FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, "Helvetica Neue", Arial, sans-serif';
  let shareState = null;

  // Dentro de la app Android (Capacitor) el navegador no puede descargar ni compartir archivos:
  // se usan los plugins nativos Filesystem + Share.
  const nativePlugins = () => {
    const C = window.Capacitor;
    return C && C.isNativePlatform && C.isNativePlatform() && C.Plugins && C.Plugins.Share && C.Plugins.Filesystem ? C.Plugins : null;
  };
  const blobToBase64 = blob => new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] || '');
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
  async function nativeSendFile(blob, name, title) {
    const P = nativePlugins();
    const written = await P.Filesystem.writeFile({ path: name, data: await blobToBase64(blob), directory: 'CACHE' });
    await P.Share.share({ title, dialogTitle: title, files: [written.uri] });
  }

  function rrect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  const slug = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'club';
  const unitWord = u => (u === 'h' ? 'horas' : u === '€' ? 'euros' : u);

  // Devuelve un canvas 1080x1920 con la semana de la fecha de referencia, o null si no hay datos.
  function buildShareCard(club, st, back = 0) {
    const cfg = colorOf(club);
    const media = club.mode === 'media';
    const mon = mondayOf(addDays(st.ref, -7 * back));
    const weekVals = start => Array.from({ length: 7 }, (_, i) => {
      const d = addDays(start, i);
      return { date: d, v: num(entryVal(Store.get(d), club.id)) };
    });
    const agg = vals => {
      const withData = vals.filter(x => x.v > 0);
      const sum = round2(vals.reduce((s, x) => s + x.v, 0));
      return media ? (withData.length ? round2(sum / withData.length) : 0) : sum;
    };
    const vals = weekVals(mon);
    const total = agg(vals);
    if (total <= 0) return null;
    const prevTotal = agg(weekVals(addDays(mon, -7)));
    const active = vals.filter(x => x.v > 0).length;
    const sun = addDays(mon, 6);
    const short = s => { const d = parseYmd(s); return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`; };
    const range = `${short(mon)} – ${short(sun)} ${sun.slice(0, 4)}`;
    const uw = unitWord(club.unit);

    const W = 1080, H = 1920;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');

    // Fondo
    ctx.fillStyle = '#07070f';
    ctx.fillRect(0, 0, W, H);
    const glow = (x, y, r, rgb, a) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${rgb},${a})`);
      g.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    };
    glow(W * 0.1, H * 0.08, 1000, cfg.glow, 0.38);
    glow(W * 0.95, H * 0.86, 1100, cfg.glow2, 0.26);

    // Panel central (zona segura de historias: 250 px arriba y abajo)
    rrect(ctx, 60, 240, 960, 1440, 56);
    ctx.fillStyle = 'rgba(17,17,31,.78)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255,255,255,.10)';
    ctx.stroke();

    ctx.textBaseline = 'alphabetic';
    const text = (s, x, y, font, color, align = 'center') => {
      ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.fillText(s, x, y);
    };

    text('DAYSCORE', 120, 330, `700 38px ${FONT}`, '#9a9cc8', 'left');
    text('MI SEMANA EN EL CLUB', 540, 450, `600 44px ${FONT}`, '#9a9cc8');

    // Nombre del club con degradado (se encoge si es largo)
    const tg = ctx.createLinearGradient(200, 0, 880, 0);
    tg.addColorStop(0, cfg.a); tg.addColorStop(1, cfg.b);
    let title = club.name.toUpperCase();
    let tsize = 150;
    ctx.font = `800 ${tsize}px ${FONT}`;
    while (ctx.measureText(title).width > 840 && tsize > 60) { tsize -= 6; ctx.font = `800 ${tsize}px ${FONT}`; }
    while (ctx.measureText(title).width > 840 && title.length > 3) title = title.slice(0, -2).trimEnd() + '…';
    ctx.shadowColor = cfg.a; ctx.shadowBlur = 30;
    text(title, 540, 580, `800 ${tsize}px ${FONT}`, tg);
    ctx.shadowBlur = 0;

    text(range, 540, 655, `500 42px ${FONT}`, '#eef0ff');

    // Número grande
    const big = nf2.format(total);
    let size = 330;
    ctx.font = `800 ${size}px ${FONT}`;
    while (ctx.measureText(big).width > 820 && size > 120) { size -= 10; ctx.font = `800 ${size}px ${FONT}`; }
    ctx.shadowColor = cfg.a; ctx.shadowBlur = 60;
    text(big, 540, 950, `800 ${size}px ${FONT}`, '#ffffff');
    ctx.shadowBlur = 0;
    let unitLine = media ? `${uw} de media por día` : uw;
    ctx.font = `600 50px ${FONT}`;
    while (ctx.measureText(unitLine).width > 840 && unitLine.length > 3) unitLine = unitLine.slice(0, -2).trimEnd() + '…';
    text(unitLine, 540, 1080, `600 50px ${FONT}`, '#9a9cc8');

    // Comparación con la semana anterior
    if (prevTotal > 0) {
      const diff = round2(total - prevTotal);
      if (diff === 0) text('Igual que la semana pasada', 540, 1140, `600 38px ${FONT}`, '#9a9cc8');
      else text(`${diff > 0 ? '▲' : '▼'} ${nf2.format(Math.abs(diff))} ${club.unit} ${diff > 0 ? 'más' : 'menos'} que la semana pasada`, 540, 1140, `600 38px ${FONT}`, diff > 0 ? '#7dff5a' : '#ff8a00');
    }

    // Barras lunes a domingo
    const baseY = 1455, maxH = 205, x0 = 140, areaW = 800, bw = 84;
    const gap = (areaW - 7 * bw) / 6;
    const maxV = Math.max(...vals.map(x => x.v));
    vals.forEach((x, i) => {
      const bx = x0 + i * (bw + gap);
      const h = x.v > 0 ? Math.max(14, (x.v / maxV) * maxH) : 8;
      if (x.v > 0) {
        const g = ctx.createLinearGradient(0, baseY - h, 0, baseY);
        g.addColorStop(0, cfg.b); g.addColorStop(1, cfg.a);
        ctx.fillStyle = g;
        ctx.shadowColor = cfg.a; ctx.shadowBlur = 24;
      } else {
        ctx.fillStyle = '#2a2a4a';
      }
      rrect(ctx, bx, baseY - h, bw, h, 18);
      ctx.fill();
      ctx.shadowBlur = 0;
      if (x.v > 0) text(nf2.format(x.v), bx + bw / 2, baseY - h - 16, `700 30px ${FONT}`, '#eef0ff');
      text(WEEKDAYS[i], bx + bw / 2, baseY + 54, `600 34px ${FONT}`, '#9a9cc8');
    });

    text(`${active} de 7 días activos`, 540, 1585, `600 42px ${FONT}`, '#eef0ff');

    // Misión anual (si existe)
    const goal = Store.goalsFor(st.year)[club.id];
    if (goal) {
      const value = clubVal(club, st.total) || 0;
      const pct = Math.min(1, value / goal);
      let mline = `Misión ${st.year}: ${nf2.format(value)} de ${nf2.format(goal)} ${club.unit}`;
      ctx.font = `600 36px ${FONT}`;
      while (ctx.measureText(mline).width > 840 && mline.length > 3) mline = mline.slice(0, -2).trimEnd() + '…';
      text(mline, 540, 1632, `600 36px ${FONT}`, '#9a9cc8');
      rrect(ctx, 140, 1646, 800, 18, 9);
      ctx.fillStyle = '#2a2a4a'; ctx.fill();
      if (pct > 0) {
        const g = ctx.createLinearGradient(140, 0, 940, 0);
        g.addColorStop(0, cfg.a); g.addColorStop(1, cfg.b);
        ctx.fillStyle = g;
        ctx.shadowColor = cfg.a; ctx.shadowBlur = 16;
        rrect(ctx, 140, 1646, Math.max(18, 800 * pct), 18, 9);
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    }
    return { canvas: cv, name: `dayscore-${slug(club.name)}-${mon}.png` };
  }

  function openShare(clubId, back = 0, auto = true) {
    const club = Store.club(clubId);
    if (!club) return;
    const st = computeYear(state.year);
    let card = buildShareCard(club, st, back);
    // Si esta semana aún no tiene datos pero la anterior sí, enseña la anterior.
    if (!card && back === 0 && auto) { card = buildShareCard(club, st, 1); if (card) back = 1; }
    if (!card) { toast(`No hay datos de «${club.name}» en esa semana`); return; }
    const thisLabel = st.isCurrent ? 'Esta semana' : 'Última semana';
    card.canvas.toBlob(blob => {
      if (!blob) { toast('No se ha podido crear la imagen'); return; }
      if (shareState) URL.revokeObjectURL(shareState.url);
      const file = new File([blob], card.name, { type: 'image/png' });
      shareState = { kind: clubId, back, file, url: URL.createObjectURL(blob) };
      const canShare = !!(nativePlugins() || (navigator.canShare && navigator.canShare({ files: [file] })));
      $('#dialog-body').innerHTML = `
        <div class="dlg-head"><h2>Tu semana en ${esc(club.name)}</h2></div>
        <div class="seg">
          <button type="button" class="${back === 0 ? 'on' : ''}" data-week="0">${thisLabel}</button>
          <button type="button" class="${back === 1 ? 'on' : ''}" data-week="1">Semana anterior</button>
        </div>
        <img class="share-preview" src="${shareState.url}" alt="Vista previa de la imagen para historias">
        <p class="muted share-note">Formato historia (1080 × 1920). Pulsa Compartir y elige Instagram, o descárgala.</p>
        <div class="dlg-actions">
          <button type="button" class="btn" data-close>Cerrar</button>
          ${nativePlugins() ? '' : `<button type="button" class="btn ${canShare ? '' : 'dark'}" data-download>Descargar</button>`}
          ${canShare ? `<button type="button" class="btn dark" data-share-go>${nativePlugins() ? 'Compartir o guardar' : 'Compartir'}</button>` : ''}
        </div>`;
      openDialog();
    }, 'image/png');
  }

  function downloadShare() {
    if (!shareState) return;
    if (nativePlugins()) { nativeShare(); return; }
    const a = document.createElement('a');
    a.href = shareState.url;
    a.download = shareState.file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast('Imagen descargada ✓');
  }

  async function nativeShare() {
    if (!shareState) return;
    if (nativePlugins()) {
      try { await nativeSendFile(shareState.file, shareState.file.name, 'Mi semana en DayScore'); }
      catch (err) { if (!/cancel/i.test(String(err && (err.message || err)))) toast('No se ha podido compartir la imagen'); }
      return;
    }
    try {
      await navigator.share({ files: [shareState.file], title: 'Mi semana en DayScore' });
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      downloadShare();
    }
  }

  $('#stats').addEventListener('click', e => {
    const b = e.target.closest('[data-share]');
    if (b) openShare(b.dataset.share);
  });

  /* =========================================================
     ANUNCIOS y RECUPERAR RACHA
     AD_PROVIDER = 'house'  → tarjeta propia (tu libro). No usa AdMob ni envía datos.
     AD_PROVIDER = 'admob'  → anuncio recompensado real de AdMob (solo dentro de la app de Android/iOS con Capacitor).
     Para pasar a AdMob solo hay que cambiar esa línea y poner tus IDs reales (ver guía).
     ========================================================= */
  const AD_PROVIDER = 'house';
  const ADMOB = {
    rewardedId: 'ca-app-pub-3940256099942544/5224354917', // ID de PRUEBA de Google. Cambiar por el tuyo real al publicar.
    testing: true                                          // poner false con anuncios reales
  };
  const BOOK = {
    title: 'Las 4 estaciones de la sabiduría: Otoño',
    blurb: 'Una invitación a aprender de forma diferente: sin prisas, sin tecnicismos innecesarios y con la curiosidad como guía.',
    url: 'https://www.amazon.es/dp/B0HC4LG5HT',
    img: 'icons/libro.jpg'
  };
  const AD_WAIT = 5; // segundos que hay que esperar en el anuncio propio

  let adResolve = null, adTimer = null;
  const admobPlugin = () => (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.AdMob) || null;

  function showHouseAd(msg) {
    return new Promise(resolve => {
      adResolve = resolve;
      let left = AD_WAIT;
      $('#dialog-body').innerHTML = `
        <div class="dlg-head"><h2>Añadir un día pasado</h2></div>
        <p class="muted small">Publicidad propia · ${esc(msg)}</p>
        <article class="book-ad">
          <img src="${esc(BOOK.img)}" alt="Portada de ${esc(BOOK.title)}" width="110">
          <div><strong>${esc(BOOK.title)}</strong><p>${esc(BOOK.blurb)}</p>
            <a class="btn" href="${esc(BOOK.url)}" target="_blank" rel="noopener">Ver en Amazon</a></div>
        </article>
        <div class="dlg-actions">
          <button type="button" class="btn" data-close>Cancelar</button>
          <button type="button" class="btn dark" data-ad-done disabled>Espera ${left}…</button>
        </div>`;
      openDialog();
      const btn = $('[data-ad-done]');
      clearInterval(adTimer);
      adTimer = setInterval(() => {
        left--;
        if (left <= 0) { clearInterval(adTimer); btn.disabled = false; btn.textContent = 'Guardar este día'; }
        else btn.textContent = `Espera ${left}…`;
      }, 1000);
    });
  }
  function endHouseAd(result) {
    clearInterval(adTimer);
    if (adResolve) { const r = adResolve; adResolve = null; r(result); }
  }
  dialog.addEventListener('close', () => endHouseAd(false));

  const Ads = {
    ready: false,
    // Prepara AdMob (solo si AD_PROVIDER = 'admob'): inicia el SDK y pide el consentimiento europeo (UMP).
    async init() {
      if (AD_PROVIDER !== 'admob') return;
      const A = admobPlugin();
      if (!A) return;
      try {
        await A.initialize({ initializeForTesting: ADMOB.testing });
        const info = await A.requestConsentInfo();
        if (info && info.isConsentFormAvailable && info.status === 'REQUIRED') await A.showConsentForm();
        this.ready = true;
      } catch (e) { console.error('AdMob no se pudo iniciar', e); }
    },
    // Devuelve true si el usuario ha completado el anuncio (y por tanto gana la recompensa).
    async showRewarded(msg) {
      if (AD_PROVIDER === 'admob') {
        const A = admobPlugin();
        if (!A || !this.ready) { toast('Anuncio no disponible ahora. Inténtalo más tarde.'); return false; }
        try {
          await A.prepareRewardVideoAd({ adId: ADMOB.rewardedId, isTesting: ADMOB.testing });
          const reward = await A.showRewardVideoAd();
          return !!reward;
        } catch (e) { console.error(e); toast('No se ha podido mostrar el anuncio'); return false; }
      }
      return showHouseAd(msg);
    }
  };

  // Días pasados: hoy y ayer se rellenan gratis. Un día más antiguo SIN registro obliga a ver un anuncio
  // (una vez por cada día). Editar un día que ya tiene registro es siempre gratis.
  const FREE_DAYS_BACK = 1;
  const needsAd = date => date < addDays(todayStr(), -FREE_DAYS_BACK) && !Store.get(date);

  dialog.addEventListener('click', e => { if (e.target.closest('[data-ad-done]')) endHouseAd(true); });

  /* =========================================================
     CLUBES (sin servidor): un club es un contador personalizado.
     Se comparte con un código de invitación que lleva solo la configuración
     (nombre, unidad, color, modo). Los datos de cada persona nunca salen de su dispositivo.
     ========================================================= */
  const IDEAS = [
    { name: 'Deporte', unit: 'h',  color: 'cyan',   mode: 'sumar' },
    { name: 'Lectura', unit: 'h',  color: 'violet', mode: 'sumar' },
    { name: 'Ahorro',  unit: '€',  color: 'green',  mode: 'sumar' },
    { name: 'Ciclismo', unit: 'km', color: 'orange', mode: 'sumar' },
    { name: 'Sueño',   unit: 'h',  color: 'blue',   mode: 'media' },
    { name: 'Pasos',   unit: 'pasos', color: 'pink', mode: 'sumar' }
  ];
  const cleanText = (s, max) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);

  function encodeInvite(club) {
    const json = JSON.stringify({ i: club.id, n: club.name, u: club.unit, c: club.color, m: club.mode });
    const bin = String.fromCharCode(...new TextEncoder().encode(json));
    return 'DS1.' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  // Lee un código de invitación y devuelve la configuración ya limpia, o lanza un error legible.
  function decodeInvite(input) {
    const raw = String(input || '').slice(0, 4000);
    const m = raw.match(/DS1\.[A-Za-z0-9_-]+/);
    if (!m) throw new Error('Ese código no es válido. Debe empezar por DS1.');
    let b = m[0].slice(4).replace(/-/g, '+').replace(/_/g, '/');
    while (b.length % 4) b += '=';
    let o;
    try {
      const bytes = Uint8Array.from(atob(b), ch => ch.charCodeAt(0));
      o = JSON.parse(new TextDecoder().decode(bytes));
    } catch { throw new Error('El código está incompleto o dañado. Cópialo de nuevo entero.'); }
    if (!o || typeof o !== 'object' || Array.isArray(o)) throw new Error('El código no es válido.');
    const name = cleanText(o.n, 30), unit = cleanText(o.u, 8);
    if (!name || !unit) throw new Error('El código no es válido.');
    return {
      id: typeof o.i === 'string' && /^[a-z0-9]{6,20}$/.test(o.i) ? o.i : null,
      name, unit,
      color: Object.prototype.hasOwnProperty.call(PALETTE, o.c) ? o.c : 'cyan',
      mode: o.m === 'media' ? 'media' : 'sumar'
    };
  }

  const tooMany = () => new Error(`Puedes tener como máximo ${MAX_CLUBS} clubes activos. Archiva alguno para añadir otro.`);

  function addClub(def) {
    const active = Store.activeClubs();
    const same = Store.clubs.find(c => (def.id && c.id === def.id) || (c.name.toLowerCase() === def.name.toLowerCase() && c.unit === def.unit));
    if (same) {
      if (!same.archived) throw new Error('Ya tienes este club.');
      if (active.length >= MAX_CLUBS) throw tooMany();
      Store.saveClubs(Store.clubs.map(c => (c === same ? { ...c, archived: false } : c)));
      return same;
    }
    if (active.length >= MAX_CLUBS) throw tooMany();
    let id = def.id && !Store.club(def.id) ? def.id : newId();
    while (Store.club(id)) id = newId();
    const club = { id, name: def.name, unit: def.unit, color: def.color, mode: def.mode, archived: false, createdAt: new Date().toISOString() };
    Store.saveClubs([...Store.clubs, club]);
    return club;
  }

  function afterClubsChange() {
    buildCounters();
    render();
  }

  function renderClubes() {
    const act = Store.activeClubs();
    const arch = Store.clubs.filter(c => c.archived);
    $('#clubs-summary').textContent = `${act.length} de ${MAX_CLUBS} clubes activos`;
    $('#clubs').innerHTML = act.length ? act.map(c => `
      <article class="card club" style="--mc: ${colorOf(c).a}">
        <header><h2><i></i>${esc(c.name)}</h2><span class="club-tag">${esc(c.unit)} · ${c.mode === 'media' ? 'media' : 'suma'}</span></header>
        <div class="club-actions">
          <button type="button" class="btn" data-club-invite="${esc(c.id)}">Invitar</button>
          <button type="button" class="btn" data-club-edit="${esc(c.id)}">Editar</button>
          <button type="button" class="link-btn" data-club-archive="${esc(c.id)}">Archivar</button>
        </div>
      </article>`).join('') : '<div class="empty">Aún no tienes clubes. Crea uno o únete con un código.</div>';
    $('#clubs-archived').innerHTML = arch.length ? `
      <h2 class="section-title">Archivados</h2>
      ${arch.map(c => `<article class="card club archived" style="--mc: ${colorOf(c).a}">
        <header><h2><i></i>${esc(c.name)}</h2><span class="club-tag">${esc(c.unit)}</span></header>
        <p class="muted">Tus datos se conservan. Reactívalo para volver a usarlo.</p>
        <div class="club-actions"><button type="button" class="btn" data-club-restore="${esc(c.id)}">Reactivar</button></div>
      </article>`).join('')}` : '';
  }

  function openDialog() {
    if (dialog.open) return;
    if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
  }

  function openClubForm(id) {
    const c = id ? Store.club(id) : null;
    const v = c || { name: '', unit: '', color: 'cyan', mode: 'sumar' };
    $('#dialog-body').innerHTML = `
      <form data-club-form="${c ? esc(c.id) : ''}" novalidate>
        <div class="dlg-head"><h2>${c ? 'Editar club' : 'Crear club'}</h2></div>
        ${c ? '' : `<p class="muted small">Elige una idea o escribe la tuya:</p>
        <div class="chips ideas">${IDEAS.map((i, n) => `<button type="button" class="chip btn-chip" data-idea="${n}">${esc(i.name)} · ${esc(i.unit)}</button>`).join('')}</div>`}
        <label class="label" for="cf-name">Nombre del club</label>
        <input id="cf-name" class="text-input" type="text" maxlength="30" autocomplete="off" placeholder="Ej.: Deportistas Valencia" value="${esc(v.name)}">
        <div class="two">
          <div><label class="label" for="cf-unit">Unidad</label>
            <input id="cf-unit" class="text-input" type="text" maxlength="8" autocomplete="off" placeholder="h, km, €…" value="${esc(v.unit)}"></div>
          <div><label class="label" for="cf-mode">Cómo se cuenta</label>
            <select id="cf-mode" class="text-input"><option value="sumar" ${v.mode === 'sumar' ? 'selected' : ''}>Suma (se acumula)</option><option value="media" ${v.mode === 'media' ? 'selected' : ''}>Media por día</option></select></div>
        </div>
        <span class="label">Color</span>
        <div class="swatches">${Object.entries(PALETTE).map(([k, p]) => `<label class="swatch" title="${p.name}"><input type="radio" name="cf-color" value="${k}" ${v.color === k ? 'checked' : ''}><i style="background:${p.a};box-shadow:0 0 12px ${p.a}"></i><span class="sr">${p.name}</span></label>`).join('')}</div>
        <p class="muted small">Suma: horas, km, euros… Media: sueño, peso, ánimo… Lo que apuntes es solo tuyo y se queda en tu dispositivo.</p>
        <p class="form-error" id="cf-error" role="alert"></p>
        <div class="dlg-actions">
          <button type="button" class="btn" data-close>Cancelar</button>
          <button type="submit" class="btn dark">${c ? 'Guardar' : 'Crear club'}</button>
        </div>
      </form>`;
    openDialog();
  }

  function saveClubForm(f) {
    const err = msg => { $('#cf-error').textContent = msg; };
    const name = cleanText($('#cf-name').value, 30);
    const unit = cleanText($('#cf-unit').value, 8);
    const checked = f.querySelector('input[name="cf-color"]:checked');
    const color = checked && PALETTE[checked.value] ? checked.value : 'cyan';
    const mode = $('#cf-mode').value === 'media' ? 'media' : 'sumar';
    if (!name) return err('Escribe un nombre para el club.');
    if (!unit) return err('Escribe una unidad (por ejemplo h, km o €).');
    const id = f.dataset.clubForm;
    try {
      if (id) {
        if (Store.clubs.some(c => c.id !== id && c.name.toLowerCase() === name.toLowerCase() && c.unit === unit)) return err('Ya tienes un club con ese nombre y unidad.');
        Store.saveClubs(Store.clubs.map(c => (c.id === id ? { ...c, name, unit, color, mode } : c)));
        toast('Club actualizado ✓');
      } else {
        addClub({ id: null, name, unit, color, mode });
        toast('Club creado ✓');
      }
    } catch (e) { return err(e.message || 'No se ha podido guardar.'); }
    closeDialog();
    afterClubsChange();
  }

  function openJoinForm() {
    $('#dialog-body').innerHTML = `
      <form data-join-form novalidate>
        <div class="dlg-head"><h2>Unirme con código</h2></div>
        <p class="muted small">Pega el código que te ha pasado el creador del club (empieza por DS1.). El código solo trae el nombre, la unidad y el color: tus datos no se comparten con nadie.</p>
        <label class="label" for="join-code">Código de invitación</label>
        <textarea id="join-code" rows="3" placeholder="DS1.…" autocomplete="off" spellcheck="false"></textarea>
        <p class="form-error" id="cf-error" role="alert"></p>
        <div class="dlg-actions">
          <button type="button" class="btn" data-close>Cancelar</button>
          <button type="submit" class="btn dark">Continuar</button>
        </div>
      </form>`;
    openDialog();
  }

  let pendingJoin = null;
  function previewJoin() {
    let def;
    try { def = decodeInvite($('#join-code').value); } catch (e) { $('#cf-error').textContent = e.message; return; }
    pendingJoin = def;
    $('#dialog-body').innerHTML = `
      <div class="dlg-head"><h2>Unirte al club</h2></div>
      <article class="card club" style="--mc: ${PALETTE[def.color].a}; margin-top:14px">
        <header><h2><i></i>${esc(def.name)}</h2><span class="club-tag">${esc(def.unit)} · ${def.mode === 'media' ? 'media' : 'suma'}</span></header>
        <p class="muted small" style="margin:0">Se añadirá como un contador más en tu pantalla de Inicio. Lo que apuntes seguirá siendo solo tuyo.</p>
      </article>
      <p class="form-error" id="cf-error" role="alert"></p>
      <div class="dlg-actions">
        <button type="button" class="btn" data-close>Cancelar</button>
        <button type="button" class="btn dark" data-join-confirm>Unirme</button>
      </div>`;
  }

  function confirmJoin() {
    if (!pendingJoin) return;
    try { addClub(pendingJoin); } catch (e) { $('#cf-error').textContent = e.message; return; }
    pendingJoin = null;
    closeDialog();
    afterClubsChange();
    toast('Te has unido al club ✓');
  }

  const JOIN_PAGE = 'https://alvarogamer61yt-max.github.io/DayScore1/dayscore/www/unirse.html';
  function inviteText(c) {
    const code = encodeInvite(c);
    return `Únete a mi club «${c.name}» en DayScore 👇\n${JOIN_PAGE}#${code}\n\nSi el enlace no abre la app, copia este código en Clubes → Unirme con código:\n${code}`;
  }
  function openInvite(id) {
    const c = Store.club(id);
    if (!c) return;
    $('#dialog-body').innerHTML = `
      <div class="dlg-head"><h2>Invitar a «${esc(c.name)}»</h2></div>
      <p class="muted small">Envía este código a quien quieras. Al pegarlo en su DayScore tendrá el mismo contador. No se comparte ningún dato tuyo.</p>
      <textarea id="invite-code" rows="8" readonly spellcheck="false">${esc(inviteText(c))}</textarea>
      <div class="dlg-actions">
        <button type="button" class="btn" data-close>Cerrar</button>
        <button type="button" class="btn ${navigator.share ? '' : 'dark'}" data-copy-code>Copiar</button>
        ${navigator.share ? `<button type="button" class="btn dark" data-share-invite="${esc(c.id)}">Compartir</button>` : ''}
      </div>`;
    openDialog();
  }

  async function copyInvite() {
    const ta = $('#invite-code');
    if (!ta) return;
    try { await navigator.clipboard.writeText(ta.value); }
    catch { ta.focus(); ta.select(); try { document.execCommand('copy'); } catch { /* el usuario puede copiar a mano */ } }
    toast('Código copiado ✓');
  }

  document.addEventListener('click', e => {
    const t = e.target;
    if (!t.closest) return;
    const q = sel => t.closest(sel);
    if (q('[data-club-new]')) openClubForm(null);
    else if (q('[data-club-join]')) openJoinForm();
    else if (q('[data-club-edit]')) openClubForm(q('[data-club-edit]').dataset.clubEdit);
    else if (q('[data-club-invite]')) openInvite(q('[data-club-invite]').dataset.clubInvite);
    else if (q('[data-club-archive]')) {
      const c = Store.club(q('[data-club-archive]').dataset.clubArchive);
      if (c && confirm(`¿Archivar el club «${c.name}»?\n\nDejará de aparecer en tus contadores, pero tus datos se conservan y puedes reactivarlo cuando quieras.`)) {
        try { Store.saveClubs(Store.clubs.map(x => (x === c ? { ...x, archived: true } : x))); afterClubsChange(); toast('Club archivado'); }
        catch { toast('No se ha podido guardar'); }
      }
    } else if (q('[data-club-restore]')) {
      const c = Store.club(q('[data-club-restore]').dataset.clubRestore);
      if (c) { try { addClub(c); afterClubsChange(); toast('Club reactivado ✓'); } catch (err) { toast(err.message); } }
    }
  });

  // Acciones dentro del diálogo (formularios y botones de los clubes)
  dialog.addEventListener('click', e => {
    const idea = e.target.closest('[data-idea]');
    if (idea) {
      const i = IDEAS[Number(idea.dataset.idea)];
      $('#cf-name').value = i.name; $('#cf-unit').value = i.unit; $('#cf-mode').value = i.mode;
      const r = dialog.querySelector(`input[name="cf-color"][value="${i.color}"]`); if (r) r.checked = true;
    }
    if (e.target.closest('[data-join-confirm]')) confirmJoin();
    if (e.target.closest('[data-copy-code]')) copyInvite();
    const si = e.target.closest('[data-share-invite]');
    if (si) {
      const c = Store.club(si.dataset.shareInvite);
      if (c) navigator.share({ title: 'Club en DayScore', text: inviteText(c) }).catch(() => {});
    }
  });
  dialog.addEventListener('submit', e => {
    const f = e.target;
    if (!f.matches) return;
    e.preventDefault();
    if (f.matches('[data-club-form]')) saveClubForm(f);
    else if (f.matches('[data-join-form]')) previewJoin();
  });

  /* =========================================================
     Exportar / importar copia de seguridad
     ========================================================= */
  $('#export-btn').addEventListener('click', () => {
    const payload = { app: 'DayScore', version: 2, exportedAt: new Date().toISOString(), clubs: Store.clubs, days: Store.days, goals: Store.goals };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    if (nativePlugins()) {
      const P = nativePlugins();
      const name = `dayscore-copia-${todayStr()}.json`;
      P.Filesystem.writeFile({ path: name, data: JSON.stringify(payload, null, 2), directory: 'CACHE', encoding: 'utf8' })
        .then(w => P.Share.share({ title: 'Copia de seguridad de DayScore', dialogTitle: 'Guardar copia de seguridad', files: [w.uri] }))
        .catch(err => { if (!/cancel/i.test(String(err && (err.message || err)))) toast('No se ha podido exportar la copia'); });
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dayscore-copia-${todayStr()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Copia exportada ✓');
  });

  function cleanNumber(v, max) {
    if (v === null || v === undefined || v === '') return null;
    const n = typeof v === 'number' ? v : parseNum(v);
    if (typeof n !== 'number' || !isFinite(n) || n < 0) return null;
    return round2(max != null ? Math.min(n, max) : n);
  }

  function validateClubs(src) {
    const out = [], seen = new Set();
    if (!Array.isArray(src)) return out;
    for (const c of src) {
      if (!c || typeof c !== 'object') continue;
      const id = typeof c.id === 'string' && /^[A-Za-z0-9-]{1,24}$/.test(c.id) ? c.id : null;
      const name = cleanText(c.name, 30), unit = cleanText(c.unit, 8);
      if (!id || seen.has(id) || !name || !unit) continue;
      seen.add(id);
      out.push({
        id, name, unit,
        color: Object.prototype.hasOwnProperty.call(PALETTE, c.color) ? c.color : 'cyan',
        mode: c.mode === 'media' ? 'media' : 'sumar',
        archived: c.archived === true,
        createdAt: typeof c.createdAt === 'string' ? c.createdAt : new Date().toISOString()
      });
    }
    // Nunca más clubes activos que el máximo
    let n = 0;
    out.forEach(c => { if (!c.archived && ++n > MAX_CLUBS) c.archived = true; });
    return out;
  }

  function validateGoals(src, keys) {
    const out = {};
    if (!src || typeof src !== 'object') return out;
    for (const [y, g] of Object.entries(src)) {
      if (!/^\d{4}$/.test(y) || !g || typeof g !== 'object') continue;
      const o = {};
      for (const k of keys) {
        const v = Number(g[k]);
        const max = k === 'days' ? 366 : k === 'avg' ? 100 : 1e9;
        if (Number.isFinite(v) && v > 0) o[k] = round2(Math.min(v, max));
      }
      if (Object.keys(o).length) out[y] = o;
    }
    return out;
  }

  // Acepta copias de la versión 1 (deporte/lectura/dinero) y de la versión 2 (con clubes).
  function parseBackup(obj) {
    if (!obj || typeof obj !== 'object' || !obj.days || typeof obj.days !== 'object') throw new Error('El archivo no es una copia de DayScore válida.');
    if (Array.isArray(obj.clubs)) {
      const clubs = validateClubs(obj.clubs);
      const ids = new Set(clubs.map(c => c.id));
      const days = cleanDays(obj.days, ids, false);
      const goals = validateGoals(obj.goals, new Set([...ids, 'days', 'avg']));
      return { days, clubs, goals };
    }
    return legacyConvert(obj.days, obj.goals);
  }

  $('#import-input').addEventListener('change', async ev => {
    const file = ev.target.files && ev.target.files[0];
    ev.target.value = '';
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const data = parseBackup(parsed);
      const n = Object.keys(data.days).length;
      const current = Object.keys(Store.days).length;
      const msg = `La copia contiene ${n} días registrados y ${data.clubs.length} clubes.\n\nAl importarla se sustituirán los ${current} días y los clubes que tienes ahora en este dispositivo. ¿Continuar?`;
      if (!confirm(msg)) return;
      Store.replaceAllData(data);
      state.dirty = false;
      buildCounters();
      loadForm(state.homeDate);
      render();
      toast(`Copia importada: ${n} días ✓`);
    } catch (err) {
      alert(err instanceof SyntaxError ? 'El archivo no es un JSON válido.' : (err.message || 'No se ha podido importar la copia.'));
    }
  });

  /* =========================================================
     Arranque
     ========================================================= */
  renderLegend();
  Store.load();
  buildCounters();
  loadForm(state.homeDate);
  window.addEventListener('hashchange', route);
  route();
  Ads.init();
  // Invitaciones: enlace dayscore://unirse?code=DS1.… (app) o #unirse=DS1.… (web)
  function handleDeepLink(raw) {
    const m = String(raw || '').match(/DS1\.[A-Za-z0-9_-]+/);
    if (!m) return;
    location.hash = '#clubes';
    setTimeout(() => { openJoinForm(); $('#join-code').value = m[0]; previewJoin(); }, 150);
  }
  if (/^#unirse=/.test(location.hash)) handleDeepLink(location.hash);
  const NP = window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform() ? window.Capacitor.Plugins : null;
  if (NP && NP.App) {
    NP.App.addListener('appUrlOpen', e => handleDeepLink(e.url));
    NP.App.getLaunchUrl().then(r => { if (r && r.url) handleDeepLink(r.url); }).catch(() => {});
  }
  if (Store.migrated) toast('Tus contadores ahora son clubes: Deporte, Lectura y Dinero ✓');

  // Si la app se queda abierta y cambia el día, actualiza la fecha de hoy.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    const t = todayStr();
    if (t === state.today) return;
    const wasOnToday = state.homeDate === state.today;
    state.today = t;
    if (wasOnToday && !state.dirty) { state.homeDate = t; loadForm(t); }
    if (state.year === Number(t.slice(0, 4)) - 1 && !state.dirty) state.year = Number(t.slice(0, 4));
    render();
  });

  window.addEventListener('beforeunload', e => {
    if (state.dirty) { e.preventDefault(); e.returnValue = ''; }
  });

  // Funcionamiento sin conexión (solo cuando se sirve por http/https).
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

})();
