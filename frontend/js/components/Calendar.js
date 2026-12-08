/**
 * Calendar.js
 * Calendario mensual grande + panel lateral con las tarjetas del día elegido.
 * Los días con recordatorios incompletos o en proceso se marcan como ocupados.
 */

import { ESTADOS, esc, listReminders, isOverdue } from './../features/reminder/Reminders.js';
import { openDetail } from './Home.js';

const WEEK_START = 1; // 0 = domingo, 1 = lunes
const MAX_EVENTS = 2;
const MAX_DOTS = 4;

const $ = (id) => document.getElementById(id);

const pad = (n) => String(n).padStart(2, '0');
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseKey = (key) => new Date(`${key}T00:00`);
const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);

const isActive = (r) => r.estado === 'incompleto' || r.estado === 'proceso';
const estadoVars = (estado) =>
    `--estado-color:var(--color-status-${estado});--estado-soft:var(--color-status-${estado}-soft)`;

const today = new Date();
const view = { year: today.getFullYear(), month: today.getMonth() };
let selected = dayKey(today);

/** Mapa día → recordatorios que lo cubren (inicio…término). */
function buildIndex() {
    const index = new Map();

    for (const r of listReminders()) {
        const start = parseKey(r.fechaInicio);
        const end = parseKey(r.fechaTermino);
        if (Number.isNaN(start) || Number.isNaN(end)) continue;

        // Tope de 366 días por recordatorio para evitar ciclos enormes
        for (let d = new Date(start), n = 0; d <= end && n < 366; d.setDate(d.getDate() + 1), n++) {
            const key = dayKey(d);
            if (!index.has(key)) index.set(key, []);
            index.get(key).push(r);
        }
    }
    return index;
}

/* ---------------------------------------------------------------
   Calendario
   --------------------------------------------------------------- */
function renderWeekdays() {
    // 7 de enero de 2024 fue domingo
    $('calWeekdays').innerHTML = Array.from({ length: 7 }, (_, i) => {
        const d = new Date(2024, 0, 7 + ((WEEK_START + i) % 7));
        return `<span>${d.toLocaleDateString('es-MX', { weekday: 'short' }).replace('.', '')}</span>`;
    }).join('');
}

function renderPickers() {
    $('calMonth').innerHTML = Array.from({ length: 12 }, (_, m) => {
        const name = capitalize(new Date(2024, m, 1).toLocaleDateString('es-MX', { month: 'long' }));
        return `<option value="${m}"${m === view.month ? ' selected' : ''}>${name}</option>`;
    }).join('');

    const thisYear = today.getFullYear();
    const from = Math.min(thisYear - 3, view.year);
    const to = Math.max(thisYear + 5, view.year);
    $('calYear').innerHTML = Array.from({ length: to - from + 1 }, (_, i) => from + i)
        .map((y) => `<option value="${y}"${y === view.year ? ' selected' : ''}>${y}</option>`).join('');
}

function renderSummary(index) {
    const prefix = `${view.year}-${pad(view.month + 1)}-`;
    let busy = 0;
    for (const [key, items] of index) {
        if (key.startsWith(prefix) && items.some(isActive)) busy++;
    }
    $('calSummary').textContent = busy
        ? `${busy} día${busy === 1 ? '' : 's'} ocupado${busy === 1 ? '' : 's'} este mes`
        : 'Sin días ocupados este mes';
}

function dayCell(date, index) {
    const key = dayKey(date);
    const items = index.get(key) ?? [];

    const classes = ['cal-day'];
    if (date.getMonth() !== view.month) classes.push('is-outside');
    if (key === dayKey(today)) classes.push('is-today');
    if (key === selected) classes.push('is-selected');
    if (items.some(isActive)) classes.push('is-busy');

    const label = `${date.toLocaleDateString('es-MX', { dateStyle: 'long' })}: ${items.length} recordatorio(s)`;

    const events = items.slice(0, MAX_EVENTS).map((r) =>
        `<span class="cal-event" style="${estadoVars(r.estado)}"><i class="cal-dot"></i><span>${esc(r.titulo)}</span></span>`).join('');
    const more = items.length > MAX_EVENTS
        ? `<span class="cal-more">+${items.length - MAX_EVENTS} más</span>` : '';
    const dots = items.slice(0, MAX_DOTS).map((r) =>
        `<i class="cal-dot" style="${estadoVars(r.estado)}"></i>`).join('');

    return `<button type="button" class="${classes.join(' ')}" data-day="${key}"
        aria-label="${label}" aria-pressed="${key === selected}">
        <span class="cal-num">${date.getDate()}</span>
        ${events}${more}
        <span class="cal-dots">${dots}</span>
    </button>`;
}

function renderGrid(index) {
    const first = new Date(view.year, view.month, 1);
    const offset = (first.getDay() - WEEK_START + 7) % 7;

    // 6 semanas fijas para que la altura no cambie entre meses
    $('calGrid').innerHTML = Array.from({ length: 42 }, (_, i) =>
        dayCell(new Date(view.year, view.month, 1 - offset + i), index)).join('');
}

/* ---------------------------------------------------------------
   Panel del día (aside)
   --------------------------------------------------------------- */
function daysBetween(r) {
    const n = Math.round((parseKey(r.fechaTermino) - parseKey(r.fechaInicio)) / 86400000) + 1;
    return `${n} día${n === 1 ? '' : 's'}`;
}

function dayCard(r, endsToday) {
    return `<li><button type="button" class="cal-card" style="${estadoVars(r.estado)}" data-id="${r.id}">
        <strong>${esc(r.titulo)}</strong>
        <p>${esc(r.descripcion)}</p>
        <div class="cal-card-meta">
            <span>${endsToday ? `🕒 Vence a las ${esc(r.hora)}` : `📅 Hasta ${esc(r.fechaTermino)}`}</span>
            <span>${isOverdue(r) ? '<span class="cal-card-late">Vencido</span>' : daysBetween(r)}</span>
        </div>
        <span class="badge">${ESTADOS[r.estado].label} · ${esc(r.folio)}</span>
    </button></li>`;
}

function renderDay(index) {
    const date = parseKey(selected);
    $('calDayTitle').textContent = date.toLocaleDateString('es-MX', { weekday: 'long' });
    $('calDaySub').textContent = date.toLocaleDateString('es-MX', { dateStyle: 'long' });

    const items = index.get(selected) ?? [];
    if (!items.length) {
        $('calDayList').innerHTML = '<p class="panel-empty">Día libre: no hay recordatorios.</p>';
        return;
    }

    const ongoing = items.filter((r) => r.fechaTermino !== selected);
    const ending = items.filter((r) => r.fechaTermino === selected)
        .sort((a, b) => (a.hora || '').localeCompare(b.hora || ''));

    // Los que vencen hoy se agrupan por hora (09:00, 10:00…)
    const byHour = new Map();
    for (const r of ending) {
        const hour = `${(r.hora || '00').slice(0, 2)}:00`;
        if (!byHour.has(hour)) byHour.set(hour, []);
        byHour.get(hour).push(r);
    }

    const group = (label, list, endsToday) => `
        <section class="cal-group">
            <h4 class="cal-group-time">${label}</h4>
            <ul class="cal-cards">${list.map((r) => dayCard(r, endsToday)).join('')}</ul>
        </section>`;

    $('calDayList').innerHTML =
        (ongoing.length ? group('En curso', ongoing, false) : '') +
        [...byHour].map(([hour, list]) => group(hour, list, true)).join('');
}

/* ---------------------------------------------------------------
   Render y eventos
   --------------------------------------------------------------- */
function render() {
    const index = buildIndex();
    renderPickers();
    renderSummary(index);
    renderGrid(index);
    renderDay(index);
}

function goToMonth(offset) {
    const d = new Date(view.year, view.month + offset, 1);
    view.year = d.getFullYear();
    view.month = d.getMonth();
    render();
}

export function initCalendar() {
    if (!$('calGrid')) return;

    renderWeekdays();
    render();
    document.addEventListener('reminders:changed', render);

    $('calPrev').addEventListener('click', () => goToMonth(-1));
    $('calNext').addEventListener('click', () => goToMonth(1));
    $('calToday').addEventListener('click', () => {
        view.year = today.getFullYear();
        view.month = today.getMonth();
        selected = dayKey(today);
        render();
    });

    $('calMonth').addEventListener('change', (e) => { view.month = Number(e.target.value); render(); });
    $('calYear').addEventListener('change', (e) => { view.year = Number(e.target.value); render(); });

    $('calGrid').addEventListener('click', (e) => {
        const cell = e.target.closest('[data-day]');
        if (!cell) return;

        selected = cell.dataset.day;
        const picked = parseKey(selected);
        view.year = picked.getFullYear();   // si tocó un día del mes vecino, cambia de mes
        view.month = picked.getMonth();
        render();
    });

    $('calDayList').addEventListener('click', (e) => {
        const card = e.target.closest('[data-id]');
        if (card) openDetail(card.dataset.id);
    });

    $('calAdd').addEventListener('click', () =>
        document.dispatchEvent(new CustomEvent('reminder:new', { detail: { day: selected } })));
}