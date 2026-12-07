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
     Almacenamiento (LocalStorage). Todo el acceso a datos pasa por aquí,
     así es fácil cambiarlo en el futuro (p. ej. por un plugin nativo).
     ========================================================= */
  const STORAGE_KEY = 'dayscore.data.v1';
  const GOALS_KEY = 'dayscore.goals.v1';
  const Store = {
    days: {},
    goals: {}, // objetivos anuales: { "2026": { sport: 100, reading: 50, ... } }
    load() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed.days === 'object') this.days = parsed.days;
        }
      } catch (e) {
        console.error('No se pudieron leer los datos', e);
      }
      try {
        const rawG = localStorage.getItem(GOALS_KEY);
        if (rawG) {
          const g = JSON.parse(rawG);
          if (g && g.goals && typeof g.goals === 'object') this.goals = g.goals;
        }
      } catch (e) {
        console.error('No se pudieron leer las misiones', e);
      }
    },
    persistGoals() {
      localStorage.setItem(GOALS_KEY, JSON.stringify({ version: 1, goals: this.goals }));
    },
    goalsFor(year) { return this.goals[year] || {}; },
    setGoal(year, key, value) {
      const prev = JSON.stringify(this.goals);
      const g = { ...(this.goals[year] || {}) };
      if (value == null) delete g[key]; else g[key] = value;
      if (Object.keys(g).length) this.goals[year] = g; else delete this.goals[year];
      try { this.persistGoals(); } catch (e) { this.goals = JSON.parse(prev); throw e; }
    },
    replaceGoals(goals) {
      const prev = this.goals;
      this.goals = goals;
      try { this.persistGoals(); } catch (e) { this.goals = prev; throw e; }
    },
    persist() {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, days: this.days }));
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
    replaceAll(days) {
      const prev = this.days;
      this.days = days;
      try { this.persist(); } catch (e) { this.days = prev; throw e; }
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

  // Resumen de una lista de días. La media solo usa días con puntuación.
  function summarize(list) {
    const scored = list.filter(e => typeof e.score === 'number');
    return {
      count: list.length,
      scored: scored.length,
      avg: scored.length ? scored.reduce((s, e) => s + e.score, 0) / scored.length : null,
      sport: round2(list.reduce((s, e) => s + num(e.sport), 0)),
      reading: round2(list.reduce((s, e) => s + num(e.reading), 0)),
      money: round2(list.reduce((s, e) => s + num(e.money), 0))
    };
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
  const VIEWS = ['inicio', 'calendario', 'estadisticas', 'misiones', 'mi-ano'];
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
  const fields = { text: $('#text'), sport: $('#sport'), reading: $('#reading'), money: $('#money') };
  const datePicker = $('#date-picker');

  function paintScore() {
    const v = Number(scoreInput.value);
    scoreValue.textContent = v;
    const color = levelColor(v);
    form.style.setProperty('--score-color', color);
    scoreInput.style.setProperty('--fill', v + '%');
  }

  const toField = v => (typeof v === 'number' ? nf2.format(v).replace(/\./g, '') : '');

  function loadForm(date) {
    const e = Store.get(date);
    scoreInput.value = e && typeof e.score === 'number' ? e.score : 50;
    fields.text.value = e && e.text ? e.text : '';
    fields.sport.value = e ? toField(e.sport) : '';
    fields.reading.value = e ? toField(e.reading) : '';
    fields.money.value = e ? toField(e.money) : '';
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
    st.textContent = e ? 'Registrado · puedes editarlo' : (state.homeDate === todayStr() ? 'Hoy' : 'Sin registrar');
    st.classList.toggle('saved', !!e);
    $('#delete-btn').hidden = !e;
    $('#save-btn').textContent = e ? 'Guardar cambios' : 'Guardar día';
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

  function readField(name, label, max) {
    const v = parseNum(fields[name].value);
    if (v === null) return { value: null };
    if (Number.isNaN(v)) return { error: `${label}: escribe un número válido.` };
    if (v < 0) return { error: `${label}: no puede ser negativo.` };
    if (max != null && v > max) return { error: `${label}: como máximo ${max} h en un día.` };
    return { value: round2(v) };
  }

  form.addEventListener('submit', e => {
    e.preventDefault();
    clearErrors();
    const results = {
      sport: readField('sport', 'Deporte', 24),
      reading: readField('reading', 'Lectura', 24),
      money: readField('money', 'Dinero', null)
    };
    const errors = Object.entries(results).filter(([, r]) => r.error);
    if (errors.length) {
      errors.forEach(([k]) => fields[k].closest('.field').classList.add('invalid'));
      $('#form-error').textContent = errors.map(([, r]) => r.error).join(' ');
      fields[errors[0][0]].focus();
      return;
    }
    const entry = {
      score: Number(scoreInput.value),
      text: fields.text.value.trim(),
      sport: results.sport.value,
      reading: results.reading.value,
      money: results.money.value,
      updatedAt: new Date().toISOString()
    };
    const existed = !!Store.get(state.homeDate);
    try {
      Store.put(state.homeDate, entry);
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
  Object.values(fields).forEach(f => f.addEventListener('input', () => { state.dirty = true; }));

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
      miniStat('Deporte', fmtH(st.total.sport)) +
      miniStat('Lectura', fmtH(st.total.reading)) +
      miniStat('Dinero ganado', fmtEur(st.total.money), '', 'wide');
  }

  /* =========================================================
     Diálogo de consulta de un día
     ========================================================= */
  const dialog = $('#day-dialog');
  function openDay(date) {
    const e = Store.get(date);
    const lv = level(e && e.score);
    $('#dialog-body').innerHTML = `
      <div class="dlg-head">
        <h2>${esc(cap(longDate(date)))}</h2>
        ${e ? `<span class="badge ${lv}" style="background:var(--${lv})">${typeof e.score === 'number' ? e.score : '—'}</span>` : '<span class="badge none">—</span>'}
      </div>
      ${e
        ? `${e.text ? `<p class="dlg-text">${esc(e.text)}</p>` : '<p class="dlg-text muted">Sin texto.</p>'}
           <div class="dlg-counters">
             ${miniStat('Deporte', fmtH(e.sport))}
             ${miniStat('Lectura', fmtH(e.reading))}
             ${miniStat('Dinero', fmtEur(e.money))}
           </div>`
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

    const counterBlock = (key, title, colorVar, fmt) => `
      <section class="card stat-block split">
        <h2><i style="background:var(${colorVar})"></i>${title}</h2>
        <div class="stat-grid">
          ${miniStat(wLabel, fmt(st.week[key]), weekRange)}
          ${miniStat(mLabel, fmt(st.month[key]))}
          ${miniStat(`Año ${st.year}`, fmt(st.total[key]))}
          ${miniStat('Media semanal', fmt(st.total[key] / st.weeks), 'por semana del año')}
        </div>
        <div class="chart-box"><div class="chart-title">Evolución mensual</div>
        ${has ? barChart(st.months.map(m => m.count ? m[key] : null), { color: cssVar(colorVar), fmt, label: `${title} por mes` }) : emptyChart}
        <button type="button" class="btn share-btn" data-share="${key}">Compartir mi semana</button></div>
      </section>`;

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
      ${counterBlock('sport', 'Deporte', '--sport', fmtH)}
      ${counterBlock('reading', 'Lectura', '--reading', fmtH)}
      <section class="card stat-block split">
        <h2><i style="background:var(--money)"></i>Dinero</h2>
        <div class="stat-grid">
          ${miniStat(wLabel, fmtEur(st.week.money), weekRange)}
          ${miniStat(mLabel, fmtEur(st.month.money))}
          ${miniStat(`Año ${st.year}`, fmtEur(st.total.money))}
          ${miniStat('Media diaria', st.total.count ? fmtEur(st.total.money / st.total.count) : '—', 'por día registrado')}
        </div>
        <div class="chart-box"><div class="chart-title">Evolución mensual</div>
        ${has ? barChart(st.months.map(m => m.count ? m.money : null), { color: cssVar('--money'), fmt: fmtEur, label: 'Dinero por mes' }) : emptyChart}</div>
      </section>`;
  }

  /* =========================================================
     MI AÑO
     ========================================================= */
  function renderMyYear() {
    const st = computeYear(state.year);
    const finished = st.year < currentYear();
    const dayRef = e => e ? `${e.score} <small style="font-size:.7em;font-weight:500;color:var(--muted)">${esc(shortDate(e.date))}</small>` : '—';

    $('#year-summary').innerHTML = `
      <div class="card">
        <div class="stat-grid" style="margin-bottom:0">
          ${miniStat(finished ? 'Media definitiva' : 'Media provisional', fmtAvg(st.total.avg), finished ? 'año cerrado' : 'el año sigue en curso')}
          ${miniStat('Días registrados', st.total.count, `de ${isLeap(st.year) ? 366 : 365}`)}
          ${miniStat('Deporte', fmtH(st.total.sport))}
          ${miniStat('Lectura', fmtH(st.total.reading))}
          ${miniStat('Dinero ganado', fmtEur(st.total.money))}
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
        return `<tr class="${y === state.year ? 'current' : ''}"><td>${y}</td><td>${fmtAvg(t.avg)}</td><td>${t.count}</td><td>${fmtH(t.sport)}</td><td>${fmtH(t.reading)}</td><td>${fmtEur(t.money)}</td></tr>`;
      }).join('');
      $('#year-compare').innerHTML = `
        <h2 class="section-title">Comparar años</h2>
        <div class="card compare"><table>
          <thead><tr><th>Año</th><th>Media</th><th>Días</th><th>Deporte</th><th>Lectura</th><th>Dinero</th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div>`;
    } else {
      $('#year-compare').innerHTML = '';
    }

    // Lista cronológica
    $('#year-list').innerHTML = st.all.length ? st.all.map(e => {
      const lv = level(e.score);
      const chips = [
        e.sport ? `<span class="chip">Deporte ${fmtH(e.sport)}</span>` : '',
        e.reading ? `<span class="chip">Lectura ${fmtH(e.reading)}</span>` : '',
        e.money ? `<span class="chip">${fmtEur(e.money)}</span>` : ''
      ].join('');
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
  const MISSIONS = [
    { key: 'sport',   title: 'Deporte',          unit: 'h',    color: '--sport',   get: t => t.sport,        fmt: fmtH,                          max: 8784, per: 'h' },
    { key: 'reading', title: 'Lectura',          unit: 'h',    color: '--reading', get: t => t.reading,      fmt: fmtH,                          max: 8784, per: 'h' },
    { key: 'money',   title: 'Dinero ganado',    unit: '€',    color: '--money',   get: t => t.money,        fmt: fmtEur,                        max: 1e9,  per: '€' },
    { key: 'days',    title: 'Días registrados', unit: 'días', color: '--accent',  get: t => t.count,        fmt: v => plural(v, 'día', 'días'), max: 366,  per: 'días' },
    { key: 'avg',     title: 'Puntuación media', unit: 'pts',  color: '--l4',      get: t => t.avg == null ? 0 : t.avg, fmt: v => nf1.format(v), max: 100,  per: null }
  ];

  function renderMissions() {
    const st = computeYear(state.year);
    const goals = Store.goalsFor(state.year);
    const daysLeft = st.isCurrent ? diffDays(st.ref, st.end) + 1 : 0; // incluye hoy
    const done = [];
    const html = MISSIONS.map(m => {
      const target = goals[m.key];
      const value = m.get(st.total);
      let progress = '', note = '', isDone = false;
      if (target) {
        const pct = Math.min(100, (value / target) * 100);
        isDone = value >= target;
        if (isDone) done.push(m.key);
        if (isDone) note = m.key === 'avg' && st.isCurrent ? 'Ahora mismo la superas. La media puede cambiar hasta final de año.' : '¡Misión conseguida!';
        else if (!st.isCurrent) note = 'No se alcanzó este año.';
        else if (m.key === 'avg') note = st.total.scored ? `Te faltan ${nf1.format(target - value)} puntos de media.` : 'Aún no hay días puntuados.';
        else if (daysLeft > 0) {
          const perWeek = (target - value) / (daysLeft / 7);
          note = m.key === 'days' && perWeek > 7
            ? 'Ya no es posible llegar a este objetivo este año.'
            : `Necesitas unas ${nf1.format(perWeek)} ${m.per} por semana hasta fin de año.`;
        }
        progress = `
          <div class="bar"><span style="width:${pct.toFixed(1)}%"></span></div>
          <div class="mission-nums"><strong>${esc(m.fmt(value))}</strong><span>de ${esc(m.fmt(target))}</span><span class="pct">${Math.floor(pct)}%</span></div>`;
      } else {
        note = 'Pon un objetivo para activar esta misión.';
      }
      return `<article class="card mission ${isDone ? 'done' : ''}" style="--mc: var(${m.color})">
        <header><h2><i></i>${m.title}</h2>${isDone ? '<span class="mission-check">✓ Conseguida</span>' : ''}</header>
        ${progress}
        <p class="mission-note">${note}</p>
        <label class="mission-edit"><span>Objetivo de ${st.year}</span>
          <div class="suffix-input"><input type="text" inputmode="decimal" autocomplete="off" data-goal="${m.key}" value="${target ? toField(target) : ''}" placeholder="Sin objetivo"><span>${m.unit}</span></div>
        </label>
      </article>`;
    }).join('');
    const active = MISSIONS.filter(m => goals[m.key]).length;
    $('#missions-summary').textContent = active
      ? `${done.length} de ${active} ${active === 1 ? 'misión conseguida' : 'misiones conseguidas'} en ${st.year}`
      : `Aún no tienes misiones en ${st.year}. Escribe un objetivo en cualquiera de ellas.`;
    $('#missions').innerHTML = html;
  }

  $('#missions').addEventListener('change', e => {
    const input = e.target.closest('[data-goal]');
    if (!input) return;
    const m = MISSIONS.find(x => x.key === input.dataset.goal);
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
     IMAGEN PARA HISTORIAS (deporte y lectura por separado)
     ========================================================= */
  const SHARE = {
    sport:   { name: 'deporte', word: 'DEPORTE', unit: 'horas de deporte',  a: '#00b3ff', b: '#00f0ff', glow: '0,179,255',  glow2: '255,43,214' },
    reading: { name: 'lectura', word: 'LECTURA', unit: 'horas de lectura', a: '#d14bff', b: '#ff2bd6', glow: '209,75,255', glow2: '0,240,255' }
  };
  const FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, "Helvetica Neue", Arial, sans-serif';
  let shareState = null;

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

  // Devuelve un canvas 1080x1920 con la semana de la fecha de referencia, o null si no hay horas.
  function buildShareCard(kind, st, back = 0) {
    const cfg = SHARE[kind];
    const mon = mondayOf(addDays(st.ref, -7 * back));
    const vals = Array.from({ length: 7 }, (_, i) => {
      const d = addDays(mon, i);
      const e = Store.get(d);
      return { date: d, v: e ? num(e[kind]) : 0 };
    });
    const total = round2(vals.reduce((s, x) => s + x.v, 0));
    if (total <= 0) return null;
    const prevTotal = round2(Array.from({ length: 7 }, (_, i) => {
      const e = Store.get(addDays(mon, i - 7));
      return e ? num(e[kind]) : 0;
    }).reduce((s, v) => s + v, 0));
    const active = vals.filter(x => x.v > 0).length;
    const sun = addDays(mon, 6);
    const short = s => { const d = parseYmd(s); return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`; };
    const range = `${short(mon)} – ${short(sun)} ${sun.slice(0, 4)}`;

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
    text('MI SEMANA DE', 540, 450, `600 44px ${FONT}`, '#9a9cc8');

    // Título con degradado
    const tg = ctx.createLinearGradient(200, 0, 880, 0);
    tg.addColorStop(0, cfg.a); tg.addColorStop(1, cfg.b);
    ctx.shadowColor = cfg.a; ctx.shadowBlur = 30;
    text(cfg.word, 540, 580, `800 150px ${FONT}`, tg);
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
    text(cfg.unit, 540, 1080, `600 50px ${FONT}`, '#9a9cc8');

    // Comparación con la semana anterior
    if (prevTotal > 0) {
      const diff = round2(total - prevTotal);
      if (diff === 0) text('Igual que la semana pasada', 540, 1140, `600 38px ${FONT}`, '#9a9cc8');
      else text(`${diff > 0 ? '▲' : '▼'} ${nf2.format(Math.abs(diff))} h ${diff > 0 ? 'más' : 'menos'} que la semana pasada`, 540, 1140, `600 38px ${FONT}`, diff > 0 ? '#7dff5a' : '#ff8a00');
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
    const goal = Store.goalsFor(st.year)[kind];
    if (goal) {
      const value = st.total[kind];
      const pct = Math.min(1, value / goal);
      text(`Misión ${st.year}: ${nf2.format(value)} de ${nf2.format(goal)} h`, 540, 1632, `600 36px ${FONT}`, '#9a9cc8');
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
    return { canvas: cv, name: `dayscore-${cfg.name}-${mon}.png` };
  }

  function openShare(kind, back = 0, auto = true) {
    const st = computeYear(state.year);
    let card = buildShareCard(kind, st, back);
    // Si esta semana aún no tiene horas pero la anterior sí, enseña la anterior.
    if (!card && back === 0 && auto) { card = buildShareCard(kind, st, 1); if (card) back = 1; }
    if (!card) { toast(`No hay horas de ${SHARE[kind].name} registradas en esa semana`); return; }
    const thisLabel = st.isCurrent ? 'Esta semana' : 'Última semana';
    card.canvas.toBlob(blob => {
      if (!blob) { toast('No se ha podido crear la imagen'); return; }
      if (shareState) URL.revokeObjectURL(shareState.url);
      const file = new File([blob], card.name, { type: 'image/png' });
      shareState = { kind, back, file, url: URL.createObjectURL(blob) };
      const canShare = !!(navigator.canShare && navigator.canShare({ files: [file] }));
      $('#dialog-body').innerHTML = `
        <div class="dlg-head"><h2>Tu semana de ${SHARE[kind].name}</h2></div>
        <div class="seg">
          <button type="button" class="${back === 0 ? 'on' : ''}" data-week="0">${thisLabel}</button>
          <button type="button" class="${back === 1 ? 'on' : ''}" data-week="1">Semana anterior</button>
        </div>
        <img class="share-preview" src="${shareState.url}" alt="Vista previa de la imagen para historias">
        <p class="muted share-note">Formato historia (1080 × 1920). Pulsa Compartir y elige Instagram, o descárgala.</p>
        <div class="dlg-actions">
          <button type="button" class="btn" data-close>Cerrar</button>
          <button type="button" class="btn ${canShare ? '' : 'dark'}" data-download>Descargar</button>
          ${canShare ? '<button type="button" class="btn dark" data-share-go>Compartir</button>' : ''}
        </div>`;
      if (!dialog.open) { if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', ''); }
    }, 'image/png');
  }

  function downloadShare() {
    if (!shareState) return;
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
     Exportar / importar copia de seguridad
     ========================================================= */
  $('#export-btn').addEventListener('click', () => {
    const payload = { app: 'DayScore', version: 1, exportedAt: new Date().toISOString(), days: Store.days, goals: Store.goals };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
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

  function validateBackup(obj) {
    const src = obj && typeof obj === 'object' ? (obj.days && typeof obj.days === 'object' ? obj.days : null) : null;
    if (!src) throw new Error('El archivo no es una copia de DayScore válida.');
    const out = {};
    for (const [date, e] of Object.entries(src)) {
      if (!isValidYmd(date) || !e || typeof e !== 'object') continue;
      let score = typeof e.score === 'number' ? e.score : (e.score != null && e.score !== '' ? Number(e.score) : null);
      score = Number.isFinite(score) ? Math.min(100, Math.max(0, Math.round(score))) : null;
      out[date] = {
        score,
        text: typeof e.text === 'string' ? e.text : '',
        sport: cleanNumber(e.sport, 24),
        reading: cleanNumber(e.reading, 24),
        money: cleanNumber(e.money, null),
        updatedAt: typeof e.updatedAt === 'string' ? e.updatedAt : new Date().toISOString()
      };
    }
    return out;
  }

  function validateGoals(src) {
    const out = {};
    if (!src || typeof src !== 'object') return out;
    for (const [y, g] of Object.entries(src)) {
      if (!/^\d{4}$/.test(y) || !g || typeof g !== 'object') continue;
      const o = {};
      for (const m of MISSIONS) {
        const v = Number(g[m.key]);
        if (Number.isFinite(v) && v > 0) o[m.key] = round2(Math.min(v, m.max));
      }
      if (Object.keys(o).length) out[y] = o;
    }
    return out;
  }

  $('#import-input').addEventListener('change', async ev => {
    const file = ev.target.files && ev.target.files[0];
    ev.target.value = '';
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const data = validateBackup(parsed);
      const goals = parsed && parsed.goals ? validateGoals(parsed.goals) : null;
      const n = Object.keys(data).length;
      const current = Object.keys(Store.days).length;
      const msg = `La copia contiene ${n} días registrados.\n\nAl importarla se sustituirán los ${current} días que tienes ahora en este dispositivo. ¿Continuar?`;
      if (!confirm(msg)) return;
      Store.replaceAll(data);
      if (goals) Store.replaceGoals(goals);
      state.dirty = false;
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
  loadForm(state.homeDate);
  window.addEventListener('hashchange', route);
  route();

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
