// ============================================================
// APLICACIÓN PRINCIPAL - DASHBOARD OPERATIVO TADA / PIBOX
// Sincronización en Tiempo Real, Cobertura Preventiva y Analítica
// ============================================================

const AppState = {
  activeTab: 'malla',
  temporal: null,
  mallaShifts: [],
  progShifts: [],
  filteredMalla: [],
  filteredProg: [],
  pilotsList: [],
  selectedPilot: null,
  coverageAnalysis: null,
  targetShiftForSuplente: null,
  selectedModulo3Week: null,
  availableWeeks: [],
  selectedDays: [],
  selectedStartTimes: [],
  selectedStatuses: [],
  selectedRankingStore: null,
  // Paginación de Malla
  mallaPage: 1,
  mallaPageSize: 100,
  // In-table search strings
  mallaSearch: '',
  coberturaSearch: '',
  flotaSearch: '',
  // Registro de estado de llamados de atención por piloto: { [pilotKey]: { status: 'pending'|'sent'|'failed', timestamp, note } }
  llamadosStatus: {}
};

// Instancias globales de multiselect
let multiSelectDia = null;
let multiSelectInicio = null;
let multiSelectEstado = null;

// Utilidades de formateo
const fmtNum = (n, dec = 0) => (n == null || isNaN(n)) ? '—' : new Intl.NumberFormat('es-CO', { maximumFractionDigits: dec }).format(n);
const fmtPct = (n) => (n == null || isNaN(n)) ? '—' : (n).toFixed(1) + '%';
const fmtMinutes = (m) => {
  if (m == null || isNaN(m)) return '—';
  const h = Math.floor(m / 60);
  const min = m % 60;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
};
const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, m => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
}[m]));

// parseHybridDate está unificada y declarada globalmente en rules.js (Single Source of Truth)

/**
 * Componente Vanilla Multiselect con checkboxes y diseño nativo TaDa
 */
class CustomMultiSelect {
  constructor({ containerId, options = [], placeholder = 'Todos', onChange }) {
    this.container = typeof containerId === 'string' ? document.getElementById(containerId) : containerId;
    this.options = options;
    this.placeholder = placeholder;
    this.onChange = onChange;
    this.selected = new Set();
    this.isOpen = false;
    this.init();
  }

  init() {
    if (!this.container) return;
    this.render();
    this.bindEvents();
  }

  setOptions(newOptions) {
    this.options = newOptions || [];
    const validVals = new Set(this.options.map(o => (typeof o === 'object' ? o.value : o)));
    this.selected.forEach(v => {
      if (!validVals.has(v)) this.selected.delete(v);
    });
    this.render();
    this.bindEvents();
  }

  getSelected() {
    return Array.from(this.selected);
  }

  setSelected(vals) {
    this.selected = new Set(vals || []);
    this.updateButtonLabel();
    this.updateCheckboxes();
  }

  clear() {
    this.selected.clear();
    this.updateButtonLabel();
    this.updateCheckboxes();
  }

  render() {
    if (!this.container) return;
    this.container.innerHTML = `
      <button type="button" class="multiselect-btn" aria-expanded="false">
        <span class="multiselect-btn-text">${this.placeholder}</span>
        <span class="multiselect-arrow">▾</span>
      </button>
      <div class="multiselect-dropdown" style="display: none;">
        <div class="multiselect-actions">
          <button type="button" class="btn-action-all">Todos</button>
          <button type="button" class="btn-action-none">Limpiar</button>
        </div>
        <div class="multiselect-options-list">
          ${this.options.map(opt => {
            const val = typeof opt === 'object' ? opt.value : opt;
            const lbl = typeof opt === 'object' ? opt.label : opt;
            const checked = this.selected.has(val) ? 'checked' : '';
            return `
              <label class="multiselect-option">
                <input type="checkbox" value="${escapeHtml(val)}" ${checked}>
                <span>${escapeHtml(lbl)}</span>
              </label>
            `;
          }).join('')}
        </div>
      </div>
    `;
    this.updateButtonLabel();
  }

  bindEvents() {
    if (!this.container) return;
    const btn = this.container.querySelector('.multiselect-btn');
    const dropdown = this.container.querySelector('.multiselect-dropdown');
    const btnAll = this.container.querySelector('.btn-action-all');
    const btnNone = this.container.querySelector('.btn-action-none');

    btn?.addEventListener('click', (e) => {
      e.stopPropagation();
      document.querySelectorAll('.multiselect-dropdown').forEach(d => {
        if (d !== dropdown) d.style.display = 'none';
      });
      this.isOpen = dropdown.style.display === 'block' ? false : true;
      dropdown.style.display = this.isOpen ? 'block' : 'none';
      btn.setAttribute('aria-expanded', this.isOpen ? 'true' : 'false');
    });

    btnAll?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.options.forEach(opt => {
        const val = typeof opt === 'object' ? opt.value : opt;
        this.selected.add(val);
      });
      this.updateButtonLabel();
      this.updateCheckboxes();
      if (this.onChange) this.onChange(this.getSelected());
    });

    btnNone?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.selected.clear();
      this.updateButtonLabel();
      this.updateCheckboxes();
      if (this.onChange) this.onChange(this.getSelected());
    });

    this.container.querySelector('.multiselect-options-list')?.addEventListener('change', (e) => {
      if (e.target && e.target.type === 'checkbox') {
        const val = e.target.value;
        if (e.target.checked) {
          this.selected.add(val);
        } else {
          this.selected.delete(val);
        }
        this.updateButtonLabel();
        if (this.onChange) this.onChange(this.getSelected());
      }
    });

    document.addEventListener('click', (e) => {
      if (!this.container.contains(e.target)) {
        if (dropdown) dropdown.style.display = 'none';
        this.isOpen = false;
        btn?.setAttribute('aria-expanded', 'false');
      }
    });
  }

  updateButtonLabel() {
    const txt = this.container?.querySelector('.multiselect-btn-text');
    if (!txt) return;
    const count = this.selected.size;
    if (count === 0) {
      txt.innerText = this.placeholder;
      txt.classList.remove('has-selection');
    } else if (count === 1) {
      const firstVal = Array.from(this.selected)[0];
      const opt = this.options.find(o => (typeof o === 'object' ? o.value : o) === firstVal);
      txt.innerText = typeof opt === 'object' ? opt.label : firstVal;
      txt.classList.add('has-selection');
    } else if (count === this.options.length) {
      txt.innerText = `Todos (${count})`;
      txt.classList.add('has-selection');
    } else {
      txt.innerText = `${count} seleccionados`;
      txt.classList.add('has-selection');
    }
  }

  updateCheckboxes() {
    this.container?.querySelectorAll('.multiselect-option input[type="checkbox"]').forEach(cb => {
      cb.checked = this.selected.has(cb.value);
    });
  }
}

// Función de sanitización estricta de la ventana temporal
// Garantiza que la semana actual siempre cierre de Lunes a Domingo (7 días exactos: +6 días desde el lunes)
function sanitizeTemporalWindow(temporal) {
  if (!temporal || !temporal.currentWeek) return temporal;
  const startD = parseDateToNoon(temporal.currentWeek.startDate);
  if (startD) {
    const sunD = new Date(startD);
    sunD.setDate(startD.getDate() + 6);
    sunD.setHours(12, 0, 0, 0);
    const correctSundayIso = formatDateToNoonIso(sunD);

    if (temporal.currentWeek.endDate !== correctSundayIso) {
      console.warn(`[sanitizeTemporalWindow] Corrigiendo endDate de ${temporal.currentWeek.endDate} a ${correctSundayIso} (7 días exactos)`);
      temporal.currentWeek.endDate = correctSundayIso;
      temporal.windowEnd = correctSundayIso;
    }
    const monthNames = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    temporal.currentWeek.label = `Sem ${temporal.currentWeek.weekNumber} (${startD.getDate()} ${monthNames[startD.getMonth()]} – ${sunD.getDate()} ${monthNames[sunD.getMonth()]} ${sunD.getFullYear()})`;
  }
  return temporal;
}

// ============================================================
// PERSISTENCIA DE FILTROS EN LOCALSTORAGE
// ============================================================
const FILTER_STORAGE_KEY = 'tada_dashboard_filters_v16';

function saveFiltersToStorage() {
  try {
    const state = {
      city:      document.getElementById('filterCity')?.value || '',
      store:     document.getElementById('filterStore')?.value || '',
      from:      document.getElementById('filterFrom')?.value || '',
      to:        document.getElementById('filterTo')?.value || '',
      semana:    document.getElementById('filterSemana')?.value || '',
      pilot:     document.getElementById('filterPilot')?.value || '',
      demand:    document.getElementById('filterDemand')?.value || '',
      days:      AppState.selectedDays || [],
      startTimes: AppState.selectedStartTimes || [],
      statuses:  AppState.selectedStatuses || []
    };
    localStorage.setItem(FILTER_STORAGE_KEY, JSON.stringify(state));
  } catch (e) { /* silent */ }
}

function loadFiltersFromStorage() {
  try {
    const raw = localStorage.getItem(FILTER_STORAGE_KEY);
    if (!raw) return;
    const state = JSON.parse(raw);
    const setVal = (id, v) => { const el = document.getElementById(id); if (el && v) el.value = v; };
    setVal('filterCity',   state.city);
    setVal('filterStore',  state.store);
    setVal('filterFrom',   state.from);
    setVal('filterTo',     state.to);
    setVal('filterSemana', state.semana);
    setVal('filterPilot',  state.pilot);
    setVal('filterDemand', state.demand);
    if (state.days?.length) {
      AppState.selectedDays = state.days;
      multiSelectDia?.setSelected(state.days);
    }
    if (state.startTimes?.length) {
      AppState.selectedStartTimes = state.startTimes;
      multiSelectInicio?.setSelected(state.startTimes);
    }
    if (state.statuses?.length) {
      AppState.selectedStatuses = state.statuses;
      multiSelectEstado?.setSelected(state.statuses);
    }
  } catch (e) { /* silent */ }
}

// ============================================================
// BARRA DE FILTROS ACTIVOS (Badges)
// ============================================================
function updateActiveFiltersBadges() {
  const bar   = document.getElementById('activeFiltersBar');
  const cont  = document.getElementById('activeFilterBadges');
  if (!bar || !cont) return;

  const badges = [];

  const city   = document.getElementById('filterCity')?.value;
  const store  = document.getElementById('filterStore')?.value;
  const from   = document.getElementById('filterFrom')?.value;
  const to     = document.getElementById('filterTo')?.value;
  const pilot  = document.getElementById('filterPilot')?.value?.trim();
  const demand = document.getElementById('filterDemand')?.value;
  const semana = document.getElementById('filterSemana');
  const semanaLabel = semana?.options[semana.selectedIndex]?.text;

  if (city)   badges.push({
    label: `Ciudad: ${city}`,
    clear: () => {
      document.getElementById('filterCity').value = '';
      const allStores = [...new Set(AppState.mallaShifts.map(r => r.store).filter(Boolean))].sort();
      updateSelectOptions('filterStore', allStores, 'Todos los puntos');
      applyFilters();
    }
  });
  if (store)  badges.push({ label: `Tienda: ${store}`,     clear: () => { document.getElementById('filterStore').value = ''; applyFilters(); } });
  if (from)   badges.push({ label: `Desde: ${from}`,       clear: () => { document.getElementById('filterFrom').value = ''; document.getElementById('filterFromPicker').value = ''; applyFilters(); } });
  if (to)     badges.push({ label: `Hasta: ${to}`,         clear: () => { document.getElementById('filterTo').value = ''; document.getElementById('filterToPicker').value = ''; applyFilters(); } });
  if (pilot)  badges.push({ label: `Piloto: ${pilot}`,     clear: () => { document.getElementById('filterPilot').value = ''; applyFilters(); } });
  if (demand) badges.push({ label: `Demanda: ${demand === 'low' ? 'Baja' : 'Normal'}`, clear: () => { document.getElementById('filterDemand').value = ''; applyFilters(); } });
  if (semana?.value && semanaLabel) badges.push({ label: `Semana: ${semanaLabel.substring(0, 30)}`, clear: () => { document.getElementById('filterSemana').value = ''; document.getElementById('filterFrom').value = ''; document.getElementById('filterTo').value = ''; applyFilters(); } });
  if (AppState.selectedDays?.length) badges.push({ label: `Días: ${AppState.selectedDays.join(', ')}`, clear: () => { AppState.selectedDays = []; multiSelectDia?.clear(); applyFilters(); } });
  if (AppState.selectedStartTimes?.length) badges.push({ label: `Inicio: ${AppState.selectedStartTimes.join(', ')}`, clear: () => { AppState.selectedStartTimes = []; multiSelectInicio?.clear(); applyFilters(); } });
  if (AppState.selectedStatuses?.length) badges.push({ label: `Estado: ${AppState.selectedStatuses.join(', ')}`, clear: () => { AppState.selectedStatuses = []; multiSelectEstado?.clear(); applyFilters(); } });

  if (badges.length > 0) {
    bar.classList.add('visible');
    cont.innerHTML = badges.map((b, i) =>
      `<span class="filter-badge" onclick="clearFilterBadge(${i})" title="Quitar este filtro">${escapeHtml(b.label)} <span class="badge-x">×</span></span>`
    ).join('');
    // Store clear callbacks on window for onclick
    window._filterBadgeClears = badges.map(b => b.clear);
  } else {
    bar.classList.remove('visible');
    cont.innerHTML = '';
    window._filterBadgeClears = [];
  }
}

function clearFilterBadge(idx) {
  if (window._filterBadgeClears && window._filterBadgeClears[idx]) {
    window._filterBadgeClears[idx]();
  }
}

// ============================================================
// SKELETON LOADERS
// ============================================================
function showSkeletonKpis() {
  const container = document.getElementById('kpisContainer');
  if (!container) return;
  container.innerHTML = Array(9).fill(0).map(() =>
    `<div class="kpi-card skeleton skeleton-kpi"></div>`
  ).join('');
}

function showSkeletonTable(tbodyId, cols = 10, rows = 8) {
  const tbody = document.getElementById(tbodyId);
  if (!tbody) return;
  tbody.innerHTML = Array(rows).fill(0).map(() =>
    `<tr>${Array(cols).fill(0).map(() =>
      `<td><div class="skeleton skeleton-row" style="width:${60+Math.random()*35}%;"></div></td>`
    ).join('')}</tr>`
  ).join('');
}

// ============================================================
// SELECTOR DE COLUMNAS (Column Visibility)
// ============================================================
function setupColumnSelector(btnId, dropdownId, tableId) {
  const btn      = document.getElementById(btnId);
  const dropdown = document.getElementById(dropdownId);
  if (!btn || !dropdown) return;

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    dropdown.classList.toggle('open');
  });

  document.addEventListener('click', (e) => {
    if (!btn.contains(e.target) && !dropdown.contains(e.target)) {
      dropdown.classList.remove('open');
    }
  });

  dropdown.addEventListener('change', (e) => {
    if (e.target?.type !== 'checkbox') return;
    const colIdx  = parseInt(e.target.dataset.col, 10);
    const visible = e.target.checked;
    const table   = document.getElementById(tableId);
    if (!table) return;

    table.querySelectorAll(`th[data-col="${colIdx}"], td[data-col="${colIdx}"]`).forEach(cell => {
      cell.classList.toggle('col-hidden', !visible);
    });
    // Also update tbody cells by column index
    table.querySelectorAll('tbody tr').forEach(row => {
      const cell = row.cells[colIdx];
      if (cell) cell.classList.toggle('col-hidden', !visible);
    });
  });
}

// ============================================================
// IN-TABLE SEARCH (Live Filter within rendered table)
// Búsqueda en tiempo real con normalización de acentos y debounce
// ============================================================
function setupInTableSearch(inputId, tbodyId) {
  const input = document.getElementById(inputId);
  if (!input) return;

  const normalizeStr = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

  let searchTimeout = null;
  input.addEventListener('input', () => {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
      const q = normalizeStr(input.value);
      const tbody = document.getElementById(tbodyId);
      if (!tbody) return;

      let visibleCount = 0;
      const rows = Array.from(tbody.rows);
      rows.forEach(row => {
        if (row.classList.contains('no-results-row')) return;
        const text = normalizeStr(row.innerText);
        const match = !q || text.includes(q);
        row.style.display = match ? '' : 'none';
        if (match) visibleCount++;
      });

      // Gestionar fila de estado sin resultados
      let noRes = tbody.querySelector('.no-results-row');
      if (visibleCount === 0 && q) {
        if (!noRes) {
          noRes = document.createElement('tr');
          noRes.className = 'no-results-row';
          const cols = rows.find(r => !r.classList.contains('no-results-row'))?.cells?.length || 10;
          noRes.innerHTML = `<td colspan="${cols}" style="text-align:center; padding:24px; color:var(--text-muted); font-size:0.82rem;">🔍 No se encontraron registros coincidentes con "<strong>${escapeHtml(input.value)}</strong>".</td>`;
          tbody.appendChild(noRes);
        }
        noRes.style.display = '';
      } else if (noRes) {
        noRes.style.display = 'none';
      }
    }, 120);
  });
}

// ============================================================
// SISTEMA UNIVERSAL DE ORDENAMIENTO DE TABLAS
// Permite ordenar cualquier tabla por cualquier columna (Fecha, Piloto, Tienda, Números, %, etc.)
// ============================================================
function setupUniversalTableSorting() {
  document.addEventListener('click', function(e) {
    const th = e.target.closest('table.data-table thead th, table.compare-table thead th');
    if (!th) return;

    // Ignorar si tiene la clase no-sort
    if (th.classList.contains('no-sort') || th.getAttribute('data-no-sort') === 'true') {
      return;
    }

    const table = th.closest('table');
    if (!table) return;

    const tbody = table.querySelector('tbody');
    if (!tbody) return;

    const rows = Array.from(tbody.querySelectorAll('tr'));
    if (rows.length <= 1) {
      if (rows[0]?.querySelector('td[colspan]')) return;
    }

    const colIdx = Array.from(th.parentNode.children).indexOf(th);
    if (colIdx < 0) return;

    // Alternar dirección: asc <-> desc
    const isCurrentAsc = th.classList.contains('sort-asc');
    const newDir = isCurrentAsc ? 'desc' : 'asc';

    // Limpiar clases en los demás headers de esta tabla
    table.querySelectorAll('thead th').forEach(h => {
      h.classList.remove('sort-asc', 'sort-desc');
    });
    th.classList.add(newDir === 'asc' ? 'sort-asc' : 'sort-desc');

    table.dataset.sortColIdx = colIdx;
    table.dataset.sortDir = newDir;

    sortTbodyRows(tbody, colIdx, newDir);
  });
}

function sortTbodyRows(tbody, colIdx, dir) {
  const rows = Array.from(tbody.querySelectorAll('tr'));
  if (rows.length <= 1) return;

  const dataRows = [];
  const infoRows = [];
  rows.forEach(r => {
    if (r.querySelector('td[colspan]')) {
      infoRows.push(r);
    } else {
      dataRows.push(r);
    }
  });

  if (dataRows.length === 0) return;

  dataRows.sort((rowA, rowB) => {
    const cellA = rowA.cells[colIdx];
    const cellB = rowB.cells[colIdx];
    const valA = extractCellValueForSort(cellA);
    const valB = extractCellValueForSort(cellB);

    let cmp = 0;
    if (typeof valA === 'number' && typeof valB === 'number') {
      cmp = valA - valB;
    } else {
      cmp = String(valA).localeCompare(String(valB), 'es', { numeric: true, sensitivity: 'base' });
    }
    return dir === 'asc' ? cmp : -cmp;
  });

  const fragment = document.createDocumentFragment();
  dataRows.forEach(r => fragment.appendChild(r));
  infoRows.forEach(r => fragment.appendChild(r));
  tbody.appendChild(fragment);
}

function extractCellValueForSort(td) {
  if (!td) return '';
  if (td.dataset && td.dataset.sort != null) {
    const ds = td.dataset.sort.trim();
    const num = Number(ds);
    return isNaN(num) ? ds.toLowerCase() : num;
  }

  let text = (td.innerText || td.textContent || '').trim();
  if (!text) return -Infinity;

  // 1. Fechas formato ISO (YYYY-MM-DD o YYYY/MM/DD) o formato latino (DD/MM/YYYY)
  const isoMatch = text.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const d = new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
    if (!isNaN(d.getTime())) return d.getTime();
  }
  const dmyMatch = text.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (dmyMatch) {
    const d = new Date(Number(dmyMatch[3]), Number(dmyMatch[2]) - 1, Number(dmyMatch[1]));
    if (!isNaN(d.getTime())) return d.getTime();
  }

  // 2. Horas (HH:MM o HH:MM:SS)
  const timeMatch = text.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (timeMatch) {
    return Number(timeMatch[1]) * 60 + Number(timeMatch[2]);
  }

  // 3. Rangos y medallas (#1, 🥇 #1, #2...)
  const rankMatch = text.match(/#\s*(\d+)/);
  if (rankMatch) {
    return Number(rankMatch[1]);
  }

  // 4. Porcentajes explícitos (ej. 94.5%, 100%)
  const pctMatch = text.match(/([-+]?\d+(?:\.\d+)?)\s*%/);
  if (pctMatch) {
    return Number(pctMatch[1]);
  }

  // 5. Métricas numéricas con sufijo (paqs, paq/h, turnos, cancelaciones)
  const cleanedText = text
    .replace(/[🟢🟡🟠🔴🥇🥈🥉⚡🚨🏪📦🛡️]/g, '')
    .replace(/\b(?:paqs?\/h|paqs?|turnos?|cancelaci[oó]n(?:es)?|horas?|meta)\b/gi, '')
    .replace(/[$]/g, '')
    .replace(/,/g, '')
    .trim();

  const fullNumMatch = cleanedText.match(/^[-+]?\d+(?:\.\d+)?$/);
  if (fullNumMatch) {
    return Number(fullNumMatch[0]);
  }

  // 6. Texto plano (nombres de piloto, tiendas, ciudades, estados)
  return text.toLowerCase();
}

function restoreTableSort(tableOrId) {
  if (!tableOrId) return;
  const table = typeof tableOrId === 'string' ? document.getElementById(tableOrId) : tableOrId;
  if (!table) return;
  const tbody = table.querySelector('tbody');
  if (!tbody) return;
  if (table.dataset && table.dataset.sortColIdx != null) {
    const colIdx = Number(table.dataset.sortColIdx);
    const dir = table.dataset.sortDir || 'asc';
    sortTbodyRows(tbody, colIdx, dir);
    const ths = table.querySelectorAll('thead th');
    if (ths[colIdx]) {
      ths.forEach(h => h.classList.remove('sort-asc', 'sort-desc'));
      ths[colIdx].classList.add(dir === 'asc' ? 'sort-asc' : 'sort-desc');
    }
  }
}

// Re-evalúa y actualiza metas de productividad compuestas y normaliza propiedades operativas
function refreshProductivityMatches(shifts) {
  if (!shifts || !shifts.length) return;
  shifts.forEach(s => {
    // Normalizar día de la semana canónico (con tildes oficiales: Miércoles, Sábado)
    if (typeof canonicalizeWeekday === 'function') {
      s.weekday = canonicalizeWeekday(s.weekday, s.date);
    }

    // Normalizar evaluable, attended, pilot_cancel y excluded si faltan
    if (s.evaluable === undefined || s.attended === undefined || s.pilot_cancel === undefined) {
      const cls = typeof classifyShiftStatus === 'function' ? classifyShiftStatus(s.status) : null;
      if (cls) {
        if (s.evaluable === undefined) s.evaluable = cls.evaluable;
        if (s.attended === undefined) s.attended = cls.attended;
        if (s.pilot_cancel === undefined) s.pilot_cancel = cls.pilotCancel;
        if (s.excluded === undefined) s.excluded = cls.excluded;
      }
    }

    if (s.target_productivity == null || s.target_productivity === 0 || (s.store && s.store.toUpperCase().includes('BELLO'))) {
      const target = typeof findProductivityTargetExact === 'function' ? findProductivityTargetExact(s.store, s.weekday, s.start) : null;
      if (target != null) {
        s.target_productivity = target;
        s.productivity_eval = typeof evaluateProductivityMatch === 'function' ? evaluateProductivityMatch(s.packages, target) : null;
      }
    }
  });
}

// Inicialización
async function initApp() {
  if (typeof DrilldownEngine !== 'undefined') {
    DrilldownEngine.initModalListeners();
  }
  setupEventListeners();
  setupColumnSelector('mallaCols-btn', 'mallaCols-dropdown', 'tableMallaWrapper');
  setupInTableSearch('mallaTableSearch', 'tableMallaProductividad');
  setupInTableSearch('coberturaTableSearch', 'tableCoverageStores');
  setupInTableSearch('flotaTableSearch', 'tableTop5Store');
  setupInTableSearch('escalafonTableSearch', 'tableTop10Global');
  setupUniversalTableSorting();

  // Listener de botones TOP 3 / TOP 5 en Módulo 3
  document.querySelectorAll('.btn-top-pilot-filter').forEach(btn => {
    btn.addEventListener('click', (e) => {
      document.querySelectorAll('.btn-top-pilot-filter').forEach(b => b.classList.remove('active'));
      e.target.classList.add('active');
      const topN = parseInt(e.target.getAttribute('data-top') || '3', 10);
      AppState._currentTopPilotsN = topN;
      if (AppState._currentModulo3TargetShifts) {
        renderModulo3RecognitionRankings(AppState._currentModulo3TargetShifts, topN);
      }
    });
  });

  // Listener de botones TOP 3 / TOP 5 en Módulo 3 - Alertas Operativas (Tiendas y Pilotos por Mejorar)
  document.querySelectorAll('.btn-alert-top-pilot-filter').forEach(btn => {
    btn.addEventListener('click', (e) => {
      document.querySelectorAll('.btn-alert-top-pilot-filter').forEach(b => b.classList.remove('active'));
      e.target.classList.add('active');
      const topN = parseInt(e.target.getAttribute('data-top') || '3', 10);
      AppState._currentAlertTopPilotsN = topN;
      if (AppState._currentModulo3TargetShifts) {
        renderAlertTopPilotsProd(AppState._currentModulo3TargetShifts, topN);
        renderAlertTopPilotsAtt(AppState._currentModulo3TargetShifts, topN);
      }
    });
  });

  // Filtro de tienda en tabla de Cobertura y Faltantes por Punto
  document.getElementById('inputFilterCoverageStoreTable')?.addEventListener('input', () => {
    if (AppState._currentModulo3TargetShifts) {
      renderModulo3StoreCoverageTable(AppState._currentModulo3TargetShifts);
    }
  });

  initRiskTableControls();
  initDualScrollbars();

  // 1. Inicializar base de datos IndexedDB
  try {
    await TaDaDB.open();
    console.log('IndexedDB inicializado correctamente.');

    // Cargar datos locales de IndexedDB si existen
    const cachedMalla = await TaDaDB.getMallaShifts();
    const cachedProg = await TaDaDB.getProgramacionShifts();
    const meta = await TaDaDB.getMeta('last_sync');

    // Detectar caché obsoleto, incompleto o con esquema previo
    const CACHE_VERSION = '2026-12-11-v128-fleet-rotation-excel';
    const cachedVersion = await TaDaDB.getMeta('cache_version');
    const versionMismatch = cachedVersion !== CACHE_VERSION;
    const cachedCities = new Set(cachedMalla.map(r => r.city).filter(Boolean));
    const cacheIsStale = cachedMalla.length > 0 && (cachedCities.size < 4 || cachedMalla.length < 3000 || versionMismatch);

    // Cargar y sincronizar el historial centralizado de llamados de atención
    if (typeof LlamadosSyncService !== 'undefined') {
      await LlamadosSyncService.loadAll();
    }

    if (cachedMalla.length > 0 && cachedProg.length > 0 && !cacheIsStale) {
      refreshProductivityMatches(cachedMalla);
      AppState.mallaShifts = cachedMalla;
      AppState.progShifts = cachedProg;
      const effectiveRef = SheetsService.getEffectiveRefDate(cachedMalla);
      AppState.temporal = sanitizeTemporalWindow(SheetsService.getRollingTemporalWindow(effectiveRef));
      updateTemporalBanner();
      updateSyncStatus(`En caché local · Última sincronización: ${new Date(meta?.timestamp || Date.now()).toLocaleTimeString()} (${cachedMalla.length} turnos, ${cachedCities.size} ciudades)`);
      populateFilterOptions();
      loadFiltersFromStorage();
      applyFilters();
    } else {
      if (cacheIsStale) {
        console.warn(`[initApp] Actualizando esquema/caché con metas de Bello y corte a 12 PM (versión ${CACHE_VERSION}). Sincronizando.`);
        await TaDaDB.clearAll?.();
        await TaDaDB.setMeta('cache_version', CACHE_VERSION);
      }
      await triggerLiveSync();
      await TaDaDB.setMeta('cache_version', CACHE_VERSION);
    }
  } catch (err) {
    console.warn('Error accediendo a IndexedDB, usando datos base:', err);
    AppState.mallaShifts = typeof BASE_DATA !== 'undefined' ? BASE_DATA : [];
    refreshProductivityMatches(AppState.mallaShifts);
    const effectiveRef = SheetsService.getEffectiveRefDate(AppState.mallaShifts);
    AppState.temporal = sanitizeTemporalWindow(SheetsService.getRollingTemporalWindow(effectiveRef));
    updateTemporalBanner();
    populateFilterOptions();
    applyFilters();
  }
}

// Sincronización en Tiempo Real con los dos Google Sheets
async function triggerLiveSync() {
  const syncBtn = document.getElementById('btnSyncLive');
  const statusEl = document.getElementById('syncLiveStatus');

  if (syncBtn) {
    syncBtn.disabled = true;
    syncBtn.innerHTML = `<span>⏳</span> Sincronizando...`;
  }

  try {
    const result = await SheetsService.syncAll((msg, pct) => {
      if (statusEl) statusEl.innerText = `${msg} (${pct}%)`;
    });

    AppState.mallaShifts = result.mallaShifts;
    AppState.progShifts = result.progShifts;
    AppState.temporal = sanitizeTemporalWindow(result.temporal);

    updateTemporalBanner();
    updateSyncStatus(`En vivo · Sincronizado hace un momento (${AppState.mallaShifts.length + AppState.progShifts.length} turnos)`);
    if (typeof filterQueryCache !== 'undefined') filterQueryCache.clear();
    populateFilterOptions();
    applyFilters();

    if (statusEl) {
      statusEl.innerHTML = `<span style="color:#10b981;">✅ Datos actualizados en tiempo real</span>`;
      setTimeout(() => { statusEl.innerText = ''; }, 3000);
    }
  } catch (err) {
    console.error('Error sincronizando Google Sheets:', err);
    if (statusEl) {
      statusEl.innerHTML = `<span style="color:#ef4444;">❌ Falló sincronización: ${escapeHtml(err.message || 'Error desconocido')}. Usando caché local.</span>`;
    }
  } finally {
    if (syncBtn) {
      syncBtn.disabled = false;
      syncBtn.innerHTML = `<span>🔄</span> Sincronizar Ahora`;
    }
  }
}

function updateSyncStatus(text) {
  const el = document.getElementById('lastSyncLabel');
  if (el) el.innerText = text;
}

function updateTemporalBanner() {
  const bannerEl = document.getElementById('temporalBannerText');
  const cuposEl = document.getElementById('temporalCuposAlert');
  if (!AppState.temporal) return;

  const t = AppState.temporal;
  const todayDate = parseDateToNoon(new Date());
  const dayNames = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  const monthNames = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const todayName = dayNames[todayDate.getDay()];
  const todayStr = `${todayName} ${todayDate.getDate()} ${monthNames[todayDate.getMonth()]} ${todayDate.getFullYear()}`;

  // Formatear semana actual de forma legible estrictamente Lunes a Domingo con corte horario de 12:00 PM
  const weekStart = parseDateToNoon(t.currentWeek.startDate);
  const weekEnd = parseDateToNoon(t.currentWeek.endDate);
  const weekLabel = `${weekStart.getDate()} ${monthNames[weekStart.getMonth()]} – ${weekEnd.getDate()} ${monthNames[weekEnd.getMonth()]} ${weekEnd.getFullYear()}`;

  if (bannerEl) {
    bannerEl.innerHTML = `
      <span>📅 Hoy: <strong>${todayStr}</strong></span> ·
      <span class="temporal-badge">📆 Sem ${t.currentWeek.weekNumber} &middot; ${weekLabel}</span> ·
      <span style="color: var(--text-muted); font-size: 0.78rem;">Ventana Rodante: <strong style="color:#fff;">${t.windowStart} al ${t.windowEnd}</strong> (3 semanas)</span>
    `;
  }

  // Contabilizar cupos faltantes en la semana actual evaluando con corte horario de 12:00 PM
  const currentWeekVacant = AppState.progShifts.filter(s => {
    return s.is_vacant && isDateInRangeWithNoonCut(s.date, t.currentWeek.startDate, t.currentWeek.endDate);
  }).length;

  if (cuposEl) {
    if (currentWeekVacant > 0) {
      cuposEl.className = 'pulse-chip alert-chip';
      cuposEl.innerHTML = `
        <span class="pulse-label">Vacantes Sem:</span>
        <strong class="pulse-val" id="execHealthVacantVal" style="color:#f87171;">🚨 ${currentWeekVacant}</strong>
      `;
    } else if (AppState.progShifts.length > 0) {
      cuposEl.className = 'pulse-chip status-chip';
      cuposEl.innerHTML = `<span class="pulse-label">Vacantes Sem:</span> <strong class="pulse-val" id="execHealthVacantVal" style="color:#10b981;">✅ 0</strong>`;
    } else {
      cuposEl.className = 'pulse-chip';
      cuposEl.innerHTML = `<span class="pulse-label">Vacantes Sem:</span> <strong class="pulse-val" id="execHealthVacantVal">—</strong>`;
    }
  }

  // Actualizar Franja Ejecutiva de Salud Operativa
  updateExecutiveHealthStrip();
}

// ============================================================
// FRANJA EJECUTIVA DE SALUD OPERATIVA (EXECUTIVE HEALTH STRIP)
// ============================================================
function updateExecutiveHealthStrip(kpis) {
  if (!kpis) {
    if (!AppState.filteredMalla || AppState.filteredMalla.length === 0) return;
    kpis = calculateModulo1Kpis(AppState.filteredMalla, APP_CONFIG);
  }

  const statusEl = document.getElementById('execHealthStatusText');
  const dotEl = document.querySelector('#execHealthStatus .status-indicator-dot');

  const assistValEl = document.getElementById('execHealthAssistVal');
  const covValEl = document.getElementById('execHealthCoverageVal');
  const punctValEl = document.getElementById('execHealthPunctualityVal');
  const cancelValEl = document.getElementById('execHealthCancelVal');
  const vacantValEl = document.getElementById('execHealthVacantVal');

  if (assistValEl) assistValEl.innerText = fmtPct(kpis.asistenciaEffectivenessPct);
  if (covValEl) covValEl.innerText = fmtPct(kpis.cuposCoveragePct);
  if (punctValEl) punctValEl.innerText = fmtPct(kpis.punctualityPct);
  if (cancelValEl) cancelValEl.innerText = fmtPct(kpis.cancellationRatePct);

  // Vacantes en semana actual
  const currentWeekVacant = (AppState.progShifts || []).filter(s => {
    return s.is_vacant && AppState.temporal?.currentWeek && isDateInRangeWithNoonCut(s.date, AppState.temporal.currentWeek.startDate, AppState.temporal.currentWeek.endDate);
  }).length;

  if (vacantValEl) {
    const totalVac = currentWeekVacant > 0 ? currentWeekVacant : kpis.cuposFaltantesTotal;
    vacantValEl.innerText = `${totalVac} cupo${totalVac !== 1 ? 's' : ''}`;
    vacantValEl.style.color = totalVac > 0 ? '#f87171' : '#34d399';
  }

  // Diagnóstico Global
  const eff = kpis.asistenciaEffectivenessPct ?? 0;
  const can = kpis.cancellationRatePct ?? 0;
  const punc = kpis.punctualityPct ?? 0;

  const isOptimal = (eff >= 95) && (can <= 5) && (punc >= 90) && (kpis.cuposFaltantesTotal === 0);
  const isCritical = (eff < 90) || (can > 10) || (kpis.cuposFaltantesTotal > 15);

  if (isOptimal) {
    if (statusEl) statusEl.innerText = 'Operación Saludable y en Meta';
    if (dotEl) dotEl.className = 'status-indicator-dot green';
  } else if (isCritical) {
    if (statusEl) statusEl.innerText = 'Alerta Operativa · Atención Requerida';
    if (dotEl) dotEl.className = 'status-indicator-dot red';
  } else {
    if (statusEl) statusEl.innerText = 'Operación en Observación';
    if (dotEl) dotEl.className = 'status-indicator-dot yellow';
  }
}

// ============================================================
// CONTADORES DINÁMICOS DE PESTAÑAS (TAB BADGES)
// ============================================================
function updateTabBadges() {
  const badgeCov = document.getElementById('tabBadgeCoverage');
  const badgeCrit = document.getElementById('tabBadgeCritical');

  if (badgeCov && AppState.coverageAnalysis) {
    const vacantCount = AppState.coverageAnalysis.totalVacant || 0;
    if (vacantCount > 0) {
      badgeCov.innerText = `${vacantCount} Vacante${vacantCount > 1 ? 's' : ''}`;
      badgeCov.className = 'tab-badge tab-badge-alert';
    } else {
      badgeCov.innerText = '100% OK';
      badgeCov.className = 'tab-badge pill-good';
    }
  }

  if (badgeCrit && AppState.filteredMalla) {
    const fleetRanking = typeof RankingFlotaCriticaEngine !== 'undefined'
      ? RankingFlotaCriticaEngine.getGlobalTop10Cancels(AppState.filteredMalla)
      : [];
    const highRiskCount = fleetRanking.filter(p => p.cancels >= 2 || p.riskScore >= 60).length;
    if (highRiskCount > 0) {
      badgeCrit.innerText = `${highRiskCount} Crítico${highRiskCount > 1 ? 's' : ''}`;
      badgeCrit.className = 'tab-badge tab-badge-alert';
    } else {
      badgeCrit.innerText = 'Bajo Riesgo';
      badgeCrit.className = 'tab-badge pill-good';
    }
  }
}

// Configurar escuchadores de eventos y selectores híbridos/múltiples
function setupEventListeners() {
  // Tabs de navegación de módulos + Sidebar minimalista (drawer en móvil)
  const appSidebar = document.getElementById('appSidebar');
  const sidebarBackdrop = document.getElementById('sidebarBackdrop');
  const btnMobileSidebarOpen = document.getElementById('btnMobileSidebarOpen');

  const closeMobileSidebar = () => {
    if (appSidebar) appSidebar.classList.remove('mobile-open');
    if (sidebarBackdrop) sidebarBackdrop.classList.remove('active');
  };

  if (btnMobileSidebarOpen) {
    btnMobileSidebarOpen.addEventListener('click', () => {
      if (appSidebar) appSidebar.classList.add('mobile-open');
      if (sidebarBackdrop) sidebarBackdrop.classList.add('active');
    });
  }

  if (sidebarBackdrop) {
    sidebarBackdrop.addEventListener('click', closeMobileSidebar);
  }

  document.querySelectorAll('.nav-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const tabId = tab.getAttribute('data-tab');
      switchTab(tabId);
      closeMobileSidebar();
    });
  });

  // Filtros estándar de texto y selección simple coordinados
  const citySelect = document.getElementById('filterCity');
  if (citySelect) {
    citySelect.addEventListener('change', () => {
      const c = citySelect.value;
      const storeSelect = document.getElementById('filterStore');
      const stores = [...new Set(AppState.mallaShifts.filter(r => !c || r.city === c).map(r => r.store).filter(Boolean))].sort();
      if (storeSelect && storeSelect.value && !stores.includes(storeSelect.value)) {
        storeSelect.value = '';
      }
      updateSelectOptions('filterStore', stores, 'Todos los puntos');
      applyFilters();
    });
  }

  document.getElementById('filterStore')?.addEventListener('change', () => applyFilters());
  document.getElementById('filterDemand')?.addEventListener('change', () => applyFilters());
  document.getElementById('filterPilot')?.addEventListener('input', () => debouncedApplyFilters(180));
  document.getElementById('filterPilot')?.addEventListener('change', () => applyFilters());

  // Selector de Fechas Híbrido (DatePicker visual + Ingreso manual DD/MM/AAAA o AAAA-MM-DD)
  setupHybridDatePickers();

  // Nuevos Filtros Multiselect
  setupMultiSelects();

  // Botones header
  document.getElementById('btnSyncLive')?.addEventListener('click', triggerLiveSync);
  document.getElementById('btnClearCacheSync')?.addEventListener('click', async () => {
    const btn = document.getElementById('btnClearCacheSync');
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = `<span>⏳</span> Limpiando...`;
    }
    try {
      await TaDaDB.clearAll?.();
      await triggerLiveSync();
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = `<span>🧹</span> Limpiar Caché`;
      }
    }
  });
  document.getElementById('btnResetFilters')?.addEventListener('click', resetFilters);
  document.getElementById('btnOpenConfig')?.addEventListener('click', openConfigModal);
  document.getElementById('btnExportCsv')?.addEventListener('click', exportToCsv);
  document.getElementById('btnPrintPdf')?.addEventListener('click', () => window.print());

  // Exportadores por módulo
  document.getElementById('btnExportProductividad')?.addEventListener('click', exportProductividadCsv);
  document.getElementById('btnExportCobertura')?.addEventListener('click', exportCoberturaCsv);
  document.getElementById('btnExportAuditoriaStore')?.addEventListener('click', exportAuditoriaTiendaCsv);

  // Listeners del Módulo de Flota Crítica
  document.getElementById('rankingStoreSelect')?.addEventListener('change', (e) => {
    AppState.selectedRankingStore = e.target.value;
    renderTop5StoreTable();
  });
  document.getElementById('btnExportCriticalRanking')?.addEventListener('click', exportCriticalRankingCsv);
  document.getElementById('btnExportEscalafonGlobal')?.addEventListener('click', exportEscalafonGlobalCsv);
  document.getElementById('btnOpenLlamadosHistory')?.addEventListener('click', openLlamadosHistoryModal);

  // Listeners para filtros de la bitácora histórica
  ['historySearchQuery', 'historyFilterSemana', 'historyFilterStatus', 'historyFilterMotivo'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', renderLlamadosHistoryTable);
      el.addEventListener('change', renderLlamadosHistoryTable);
    }
  });

  // Selector rápido de Semana Operativa (Estrictamente Lunes a Domingo, 7 días exactos con corte a las 12:00 PM)
  document.getElementById('filterSemana')?.addEventListener('change', (e) => {
    const val = e.target.value;
    const fromInput = document.getElementById('filterFrom');
    const toInput = document.getElementById('filterTo');
    const fromPicker = document.getElementById('filterFromPicker');
    const toPicker = document.getElementById('filterToPicker');

    if (!val) {
      if (fromInput) fromInput.value = '';
      if (toInput) toInput.value = '';
      if (fromPicker) fromPicker.value = '';
      if (toPicker) toPicker.value = '';
    } else if (val.startsWith('last')) {
      const weeksCount = parseInt(val.replace('last', ''), 10) || 4;
      const refDate = SheetsService.getEffectiveRefDate(AppState.mallaShifts);
      const today = parseDateToNoon(refDate);
      // Calcular el lunes de la semana actual a las 12:00 PM
      const dayNum = today.getDay() || 7;
      const mon = new Date(today);
      mon.setDate(today.getDate() - (dayNum - 1));
      mon.setHours(12, 0, 0, 0);

      // Calcular el lunes inicial de hace N semanas a las 12:00 PM
      const pastMon = new Date(mon);
      pastMon.setDate(mon.getDate() - ((weeksCount - 1) * 7));
      pastMon.setHours(12, 0, 0, 0);

      // Calcular el domingo actual (+6 días exactos) a las 12:00 PM
      const sun = new Date(mon);
      sun.setDate(mon.getDate() + 6);
      sun.setHours(12, 0, 0, 0);

      const fromIso = formatDateToNoonIso(pastMon);
      const toIso = formatDateToNoonIso(sun);

      if (fromInput) fromInput.value = fromIso;
      if (toInput) toInput.value = toIso;
      if (fromPicker) fromPicker.value = fromIso;
      if (toPicker) toPicker.value = toIso;
    } else {
      const parts = val.split(':');
      if (parts.length === 2) {
        if (fromInput) fromInput.value = parts[0];
        if (toInput) toInput.value = parts[1];
        if (fromPicker) fromPicker.value = parts[0];
        if (toPicker) toPicker.value = parts[1];

        // Sincronizar automáticamente con AppState.selectedModulo3Week
        const matchedWeek = AppState.availableWeeks?.find(w => w.startDate === parts[0] && w.endDate === parts[1]);
        if (matchedWeek) {
          AppState.selectedModulo3Week = matchedWeek.weekKey;
          const mod3Sel = document.getElementById('modulo3WeekSelect');
          if (mod3Sel) mod3Sel.value = matchedWeek.weekKey;
        }
      }
    }
    applyFilters();
  });

  // Selector de semana en Módulo 3
  document.getElementById('modulo3WeekSelect')?.addEventListener('change', (e) => {
    AppState.selectedModulo3Week = e.target.value;
    renderModulo3Visuals();
  });

  document.getElementById('btnExportFleetRotationExcel')?.addEventListener('click', () => {
    exportFleetRotationToExcel();
  });

  // Listeners de checkboxes de comparación (Gráfica 6 — mutuamente excluyentes)
  document.getElementById('chkSameDays')?.addEventListener('change', (e) => {
    if (e.target.checked) {
      const chkFull = document.getElementById('chkFullMonth');
      if (chkFull) chkFull.checked = false;
    } else {
      // No permitir que ambos queden desmarcados
      e.target.checked = true;
    }
    ChartManager.renderMonthVsPreviousMonthChart('chartMonthVsPreviousMonth', AppState.mallaShifts);
    if (typeof renderModulo3FleetRotation === 'function') renderModulo3FleetRotation();
  });

  document.getElementById('chkFullMonth')?.addEventListener('change', (e) => {
    if (e.target.checked) {
      const chkSame = document.getElementById('chkSameDays');
      if (chkSame) chkSame.checked = false;
    } else {
      // Volver a activar chkSameDays si se desmarca chkFullMonth
      const chkSame = document.getElementById('chkSameDays');
      if (chkSame) chkSame.checked = true;
    }
    ChartManager.renderMonthVsPreviousMonthChart('chartMonthVsPreviousMonth', AppState.mallaShifts);
    if (typeof renderModulo3FleetRotation === 'function') renderModulo3FleetRotation();
  });

  // Modal Configuración
  setupConfigModal();

  // Modal Suplentes
  setupSuplentesModal();

  // Buscador de piloto en Ficha 360°
  document.getElementById('profileSearchInput')?.addEventListener('input', (e) => {
    handlePilotSearchTypeahead(e.target.value);
  });

  // Listeners del Centro de Inteligencia Operativa (Fase 2)
  setupIntelligenceEventListeners();
}

/**
 * Configura los DatePickers Híbridos para interactuar mediante calendario visual o texto manual
 */
function setupHybridDatePickers() {
  const fromText = document.getElementById('filterFrom');
  const fromPicker = document.getElementById('filterFromPicker');
  const btnFrom = document.getElementById('btnPickerFrom');

  const toText = document.getElementById('filterTo');
  const toPicker = document.getElementById('filterToPicker');
  const btnTo = document.getElementById('btnPickerTo');

  btnFrom?.addEventListener('click', () => {
    try {
      if (fromPicker && fromPicker.showPicker) fromPicker.showPicker();
      else fromPicker?.focus();
    } catch {
      fromPicker?.focus();
    }
  });

  btnTo?.addEventListener('click', () => {
    try {
      if (toPicker && toPicker.showPicker) toPicker.showPicker();
      else toPicker?.focus();
    } catch {
      toPicker?.focus();
    }
  });

  fromPicker?.addEventListener('change', () => {
    if (fromText) fromText.value = fromPicker.value;
    applyFilters();
  });

  toPicker?.addEventListener('change', () => {
    if (toText) toText.value = toPicker.value;
    applyFilters();
  });

  fromText?.addEventListener('input', () => {
    const iso = parseHybridDate(fromText.value);
    if (iso && fromPicker) fromPicker.value = iso;
    debouncedApplyFilters(200);
  });

  toText?.addEventListener('input', () => {
    const iso = parseHybridDate(toText.value);
    if (iso && toPicker) toPicker.value = iso;
    debouncedApplyFilters(200);
  });
}

/**
 * Inicializa los 3 multiselects: Día de la Semana, Inicio de Turno y Estado de Tabla
 */
function setupMultiSelects() {
  const diasSemanales = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

  multiSelectDia = new CustomMultiSelect({
    containerId: 'filterDiaMulti',
    options: diasSemanales,
    placeholder: 'Todos los días',
    onChange: (selected) => {
      AppState.selectedDays = selected;
      applyFilters();
    }
  });

  multiSelectInicio = new CustomMultiSelect({
    containerId: 'filterInicioMulti',
    options: [],
    placeholder: 'Todos los inicios',
    onChange: (selected) => {
      AppState.selectedStartTimes = selected;
      applyFilters();
    }
  });

  multiSelectEstado = new CustomMultiSelect({
    containerId: 'filterEstadoMulti',
    options: [],
    placeholder: 'Por defecto (activos)',
    onChange: (selected) => {
      AppState.selectedStatuses = selected;
      renderMallaProductivityTable();
    }
  });
}

function switchTab(tabId) {
  if (!tabId) return;
  AppState.activeTab = tabId;
  document.querySelectorAll('.nav-tab').forEach(t => {
    t.classList.toggle('active', t.getAttribute('data-tab') === tabId);
  });

  // Actualizar breadcrumb de módulo activo en el encabezado
  const breadcrumbEl = document.getElementById('activeModuleBreadcrumb');
  if (breadcrumbEl) {
    const moduleLabels = {
      'malla': '⚡ Módulo 1: Confiabilidad',
      'cobertura': '🛡️ Módulo 2: Cobertura',
      'flota-critica': '🚨 Flota Crítica',
      'pilotos': '👤 Ficha de Piloto 360°',
      'metricas': '📊 Módulo 3: Semanas',
      'inteligencia': '🧠 Inteligencia Operativa'
    };
    breadcrumbEl.textContent = moduleLabels[tabId] || tabId;
  }
  document.querySelectorAll('.tab-content').forEach(c => {
    const isTarget = c.id === `tab-${tabId}`;
    if (isTarget) {
      c.style.display = 'block';
      c.classList.remove('tab-entering');
      void c.offsetWidth;
      c.classList.add('tab-active', 'tab-entering');
    } else {
      c.style.display = 'none';
      c.classList.remove('tab-active', 'tab-entering');
    }
  });

  // Control de visibilidad del contenedor de KPIs de Módulo 1 (evita solapamientos en otras pestañas)
  const kpisContainer = document.getElementById('kpisContainer');
  if (kpisContainer) {
    kpisContainer.style.display = (tabId === 'malla') ? 'grid' : 'none';
  }

  // Si el usuario estaba desplazado abajo en una tabla o reporte, regresar al inicio de forma fluida
  const shell = document.getElementById('stickyNavigationShell');
  const shellHeight = shell ? shell.offsetHeight : 120;
  if (window.scrollY > shellHeight) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Si entra al Módulo de Flota Crítica, refrescar rankings
  if (tabId === 'flota-critica') {
    renderFlotaCriticaModule();
  }

  // Si entra al Módulo 3 (Analítica de Semanas), inicializar gráficos y tendencias
  if (tabId === 'metricas') {
    setTimeout(() => {
      renderModulo3Visuals();
      if (typeof initDualScrollbars === 'function') initDualScrollbars();
      // Redimensionar gráficos activos para asegurar adaptación de ancho precisa
      if (typeof Chart !== 'undefined' && Chart.instances) {
        Object.values(Chart.instances).forEach(ch => {
          try { ch.resize(); } catch(e) {}
        });
      }
    }, 50);
  }

  // Si entra al Módulo 2 (Cobertura Preventiva), refrescar análisis
  if (tabId === 'cobertura') {
    renderModulo2Coverage();
    setTimeout(() => {
      if (typeof initDualScrollbars === 'function') initDualScrollbars();
      if (typeof Chart !== 'undefined' && Chart.instances) {
        Object.values(Chart.instances).forEach(ch => {
          try { ch.resize(); } catch(e) {}
        });
      }
    }, 50);
  }

  // Si entra a la Ficha de Piloto y no hay seleccionado, tomar el primero
  if (tabId === 'pilotos' && !AppState.selectedPilot && AppState.pilotsList.length > 0) {
    selectPilotForProfile(AppState.pilotsList[0].pilot);
  }

  // Si entra al Centro de Inteligencia Operativa (Fase 2), renderizar diagnósticos
  if (tabId === 'inteligencia') {
    renderIntelligenceCenter();
  }
}

/**
 * Calcula todas las semanas operativas (ISO) presentes en el dataset
 * Anclado estrictamente a las 12:00 PM (mediodía) para cerrar de Lunes a Domingo (7 días exactos)
 */
function computeAvailableWeeks(shifts) {
  const weekMap = {};
  const monthNames = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

  shifts.forEach(s => {
    if (!s.date || s.date.length < 10) return;
    const dNoon = parseDateToNoon(s.date);
    if (!dNoon) return;

    // Cálculo ISO de número de semana anclado a las 12:00 PM UTC
    const d = new Date(Date.UTC(dNoon.getFullYear(), dNoon.getMonth(), dNoon.getDate(), 12, 0, 0));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum); // Jueves 12:00 UTC
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1, 12, 0, 0));
    const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
    const weekYear = d.getUTCFullYear();
    const weekKey = `${weekYear}-W${String(weekNo).padStart(2, '0')}`;

    if (!weekMap[weekKey]) {
      const mon = new Date(d);
      mon.setUTCDate(d.getUTCDate() - 3); // Lunes 12:00 UTC
      const sun = new Date(mon);
      sun.setUTCDate(mon.getUTCDate() + 6); // Domingo 12:00 UTC (+6 días exactos)

      const monIso = `${mon.getUTCFullYear()}-${String(mon.getUTCMonth() + 1).padStart(2, '0')}-${String(mon.getUTCDate()).padStart(2, '0')}`;
      const sunIso = `${sun.getUTCFullYear()}-${String(sun.getUTCMonth() + 1).padStart(2, '0')}-${String(sun.getUTCDate()).padStart(2, '0')}`;

      const monLabel = `${mon.getUTCDate()} ${monthNames[mon.getUTCMonth()]}`;
      const sunLabel = `${sun.getUTCDate()} ${monthNames[sun.getUTCMonth()]}`;

      weekMap[weekKey] = {
        weekKey,
        weekNumber: weekNo,
        year: weekYear,
        startDate: monIso,
        endDate: sunIso,
        label: `Semana ${weekNo} (${monLabel} – ${sunLabel})`,
        count: 0
      };
    }
    weekMap[weekKey].count++;
  });

  return Object.values(weekMap).sort((a, b) => b.weekKey.localeCompare(a.weekKey));
}

function populateFilterOptions() {
  const cities = [...new Set(AppState.mallaShifts.map(r => r.city).filter(Boolean))].sort();
  updateSelectOptions('filterCity', cities, 'Todas las ciudades');

  const selectedCity = document.getElementById('filterCity')?.value || '';
  const stores = [...new Set(AppState.mallaShifts.filter(r => !selectedCity || r.city === selectedCity).map(r => r.store).filter(Boolean))].sort();
  updateSelectOptions('filterStore', stores, 'Todos los puntos');

  // Calcular y almacenar semanas disponibles combinando Malla histórica y Programación activa (estrictamente Lunes a Domingo)
  const allShiftsForWeeks = [...AppState.mallaShifts, ...AppState.progShifts];
  AppState.availableWeeks = computeAvailableWeeks(allShiftsForWeeks);

  // Asegurar que la ventana temporal esté debidamente sanitizada y la semana actual (calculada con corte de 12 PM) siempre presente
  AppState.temporal = sanitizeTemporalWindow(AppState.temporal);
  if (AppState.temporal?.currentWeek) {
    const curW = AppState.temporal.currentWeek;
    const exists = AppState.availableWeeks.some(w => w.startDate === curW.startDate && w.endDate === curW.endDate);
    if (!exists) {
      const monthNames = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
      const mDate = parseDateToNoon(curW.startDate);
      const sDate = parseDateToNoon(curW.endDate);
      const curLabel = `Semana ${curW.weekNumber} (${mDate.getDate()} ${monthNames[mDate.getMonth()]} – ${sDate.getDate()} ${monthNames[sDate.getMonth()]})`;
      AppState.availableWeeks.unshift({
        weekKey: `2026-W${String(curW.weekNumber).padStart(2, '0')}`,
        weekNumber: curW.weekNumber,
        year: sDate.getFullYear(),
        startDate: curW.startDate,
        endDate: curW.endDate,
        label: curLabel,
        count: allShiftsForWeeks.filter(s => isDateInRangeWithNoonCut(s.date, curW.startDate, curW.endDate)).length
      });
      AppState.availableWeeks.sort((a, b) => b.weekKey.localeCompare(a.weekKey));
    }
  }

  // Poblar selector de semana en filtros globales
  const semanaSelect = document.getElementById('filterSemana');
  if (semanaSelect) {
    const curVal = semanaSelect.value;
    const curW = AppState.temporal?.currentWeek;
    let html = `<option value="">Todo el Histórico (Todas las semanas)</option>`;
    if (curW) {
      const monthNames = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
      const mD = parseDateToNoon(curW.startDate);
      const sD = parseDateToNoon(curW.endDate);
      const curRangeLabel = `${mD.getDate()} ${monthNames[mD.getMonth()]} al ${sD.getDate()} ${monthNames[sD.getMonth()]} ${sD.getFullYear()}`;
      html += `<option value="${curW.startDate}:${curW.endDate}">⭐ Semana Actual: Sem ${curW.weekNumber} (${curRangeLabel})</option>`;
    }
    html += `<option value="last4">Últimas 4 Semanas (Lunes a Domingo)</option>`;
    html += `<option value="last8">Últimas 8 Semanas (Lunes a Domingo)</option>`;
    html += `<option value="last12">Últimas 12 Semanas (Lunes a Domingo)</option>`;
    AppState.availableWeeks.forEach(w => {
      if (curW && w.startDate === curW.startDate && w.endDate === curW.endDate) return;
      html += `<option value="${w.startDate}:${w.endDate}">${w.label} &middot; (${w.count} turnos)</option>`;
    });
    semanaSelect.innerHTML = html;
    if (curVal) semanaSelect.value = curVal;
  }

  // Poblar selector de semana en Módulo 3
  const modulo3Select = document.getElementById('modulo3WeekSelect');
  if (modulo3Select) {
    let html = '';
    AppState.availableWeeks.forEach(w => {
      html += `<option value="${w.weekKey}">${w.label} &middot; (${w.count} turnos)</option>`;
    });
    modulo3Select.innerHTML = html;
    if (AppState.selectedModulo3Week) modulo3Select.value = AppState.selectedModulo3Week;
  }

  // Poblar Multiselect de Inicio de Turno con las horas reales presentes en los turnos
  const startTimes = [...new Set(AppState.mallaShifts.map(s => fmtMinutes(s.start)).filter(t => t && t !== '—'))].sort();
  multiSelectInicio?.setOptions(startTimes);

  // Poblar Multiselect de Estados para la Tabla de Productividad
  const allStatuses = [...new Set(AppState.mallaShifts.map(s => s.status && String(s.status).trim()).filter(Boolean))].sort();
  multiSelectEstado?.setOptions(allStatuses);
}

function updateSelectOptions(elementId, items, defaultLabel) {
  const el = document.getElementById(elementId);
  if (!el) return;
  const current = el.value;
  let html = `<option value="">${defaultLabel}</option>`;
  items.forEach(item => {
    html += `<option value="${escapeHtml(item)}">${escapeHtml(item)}</option>`;
  });
  el.innerHTML = html;
  if (items.includes(current)) el.value = current;
}

let _applyFiltersTimeout = null;
function debouncedApplyFilters(delay = 180) {
  clearTimeout(_applyFiltersTimeout);
  _applyFiltersTimeout = setTimeout(() => {
    applyFilters();
  }, delay);
}

// Aplicar filtros globales evaluando cada fecha con corte horario de 12:00 PM
// Cache memoizado para consultas de filtros recurrentes
const filterQueryCache = {
  key: '',
  filteredMalla: null,
  filteredProg: null,
  clear() {
    this.key = '';
    this.filteredMalla = null;
    this.filteredProg = null;
  }
};

function applyFilters() {
  // Mostrar skeleton mientras se filtra
  showSkeletonKpis();

  const city = document.getElementById('filterCity')?.value || '';
  const store = document.getElementById('filterStore')?.value || '';
  const fromRaw = document.getElementById('filterFrom')?.value || '';
  const toRaw = document.getElementById('filterTo')?.value || '';
  const fromIso = parseHybridDate(fromRaw);
  const toIso = parseHybridDate(toRaw);
  const pilotQuery = (document.getElementById('filterPilot')?.value || '').trim().toLowerCase();
  const demand = document.getElementById('filterDemand')?.value || '';
  const daysKey = (AppState.selectedDays || []).join(',');
  const timesKey = (AppState.selectedStartTimes || []).join(',');

  // Generar clave única de cache para los filtros actuales
  const cacheKey = `${city}|${store}|${fromIso}|${toIso}|${pilotQuery}|${demand}|${daysKey}|${timesKey}|${AppState.mallaShifts.length}|${AppState.progShifts.length}`;

  if (filterQueryCache.key === cacheKey && filterQueryCache.filteredMalla && filterQueryCache.filteredProg) {
    AppState.filteredMalla = filterQueryCache.filteredMalla;
    AppState.filteredProg = filterQueryCache.filteredProg;
  } else {
    // Filtrar Malla (Sheet 1) con validación horaria de 12:00 PM por día puntual
    AppState.filteredMalla = AppState.mallaShifts.filter(r => {
      if (city && r.city !== city) return false;
      if (store && r.store !== store) return false;
      if ((fromIso || toIso) && !isDateInRangeWithNoonCut(r.date, fromIso, toIso)) return false;
      if (pilotQuery) {
        const matchP = (r.pilot || '').toLowerCase().includes(pilotQuery);
        const matchId = (r.pilot_id || '').toLowerCase().includes(pilotQuery);
        if (!matchP && !matchId) return false;
      }
      if (demand === 'low' && !r.low_demand) return false;
      if (demand === 'normal' && r.low_demand) return false;

      // Filtro por Día de la Semana (Multiselect)
      if (AppState.selectedDays && AppState.selectedDays.length > 0) {
        const rDay = normalizeKeyStr(r.weekday || '');
        const dayMatches = AppState.selectedDays.some(d => normalizeKeyStr(d) === rDay);
        if (!dayMatches) return false;
      }

      // Filtro por Rango de Inicio de Turno (Multiselect)
      if (AppState.selectedStartTimes && AppState.selectedStartTimes.length > 0) {
        const rTimeStr = fmtMinutes(r.start);
        if (!AppState.selectedStartTimes.includes(rTimeStr)) return false;
      }

      return true;
    });

    // Filtrar Programación (Sheet 2) con validación horaria de 12:00 PM por día puntual
    AppState.filteredProg = AppState.progShifts.filter(s => {
      if (city && s.city !== city) return false;
      if (store && s.store !== store) return false;
      if ((fromIso || toIso) && !isDateInRangeWithNoonCut(s.date, fromIso, toIso)) return false;
      if (pilotQuery && !s.is_vacant) {
        const matchP = (s.pilot || '').toLowerCase().includes(pilotQuery);
        const matchId = (s.pilot_id || '').toLowerCase().includes(pilotQuery);
        if (!matchP && !matchId) return false;
      }
      if (AppState.selectedDays && AppState.selectedDays.length > 0) {
        const sDay = normalizeKeyStr(s.weekday || '');
        const dayMatches = AppState.selectedDays.some(d => normalizeKeyStr(d) === sDay);
        if (!dayMatches) return false;
      }
      if (AppState.selectedStartTimes && AppState.selectedStartTimes.length > 0) {
        const sTimeStr = fmtMinutes(s.start);
        if (!AppState.selectedStartTimes.includes(sTimeStr)) return false;
      }
      return true;
    });

    // Guardar en cache memoizado
    filterQueryCache.key = cacheKey;
    filterQueryCache.filteredMalla = AppState.filteredMalla;
    filterQueryCache.filteredProg = AppState.filteredProg;
  }

  // Generar lista de pilotos agregados
  generatePilotsList();

  // Guardar y mostrar filtros activos
  saveFiltersToStorage();
  updateActiveFiltersBadges();

  // Renderizar vistas
  renderKpis();
  renderMallaProductivityTable();
  renderModulo2Coverage();
  renderFlotaCriticaModule();

  if (AppState.activeTab === 'metricas') {
    renderModulo3Visuals();
  }
  if (AppState.activeTab === 'inteligencia') {
    renderIntelligenceCenter();
  }
  if (AppState.selectedPilot) {
    selectPilotForProfile(AppState.selectedPilot.pilot);
  }

  // Actualizar badge de inteligencia en segundo plano
  updateIntelligenceBadge();
}

function resetFilters() {
  if (document.getElementById('filterFrom')) document.getElementById('filterFrom').value = '';
  if (document.getElementById('filterTo')) document.getElementById('filterTo').value = '';
  if (document.getElementById('filterFromPicker')) document.getElementById('filterFromPicker').value = '';
  if (document.getElementById('filterToPicker')) document.getElementById('filterToPicker').value = '';
  if (document.getElementById('filterSemana')) document.getElementById('filterSemana').value = '';
  if (document.getElementById('filterCity')) document.getElementById('filterCity').value = '';
  if (document.getElementById('filterStore')) document.getElementById('filterStore').value = '';
  if (document.getElementById('filterPilot')) document.getElementById('filterPilot').value = '';
  if (document.getElementById('filterDemand')) document.getElementById('filterDemand').value = '';

  // Restaurar todas las tiendas disponibles al resetear filtros
  if (AppState.mallaShifts && AppState.mallaShifts.length > 0) {
    const allStores = [...new Set(AppState.mallaShifts.map(r => r.store).filter(Boolean))].sort();
    updateSelectOptions('filterStore', allStores, 'Todos los puntos');
  }

  // Limpiar todos los buscadores in-table
  ['mallaTableSearch', 'coberturaTableSearch', 'flotaTableSearch', 'escalafonTableSearch', 'inputFilterCoverageStoreTable'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  AppState.selectedDays = [];
  AppState.selectedStartTimes = [];
  AppState.selectedStatuses = [];
  AppState.mallaPage = 1;
  multiSelectDia?.clear();
  multiSelectInicio?.clear();
  multiSelectEstado?.clear();
  try { localStorage.removeItem(FILTER_STORAGE_KEY); } catch(e) {}
  if (typeof filterQueryCache !== 'undefined') filterQueryCache.clear();
  applyFilters();
}

function generatePilotsList() {
  // Usar la base histórica completa (AppState.mallaShifts) para preservar la trazabilidad
  // y evitar que los pilotos desaparezcan al filtrar por tienda o semana en el encabezado
  const sourceShifts = (AppState.mallaShifts && AppState.mallaShifts.length > 0)
    ? AppState.mallaShifts
    : (AppState.filteredMalla || []);

  const pilotMap = {};
  sourceShifts.forEach(r => {
    const pName = (r.pilot || '').trim();
    if (!pName || pName === '—' || pName.toLowerCase() === 'sin piloto') return;
    if (!pilotMap[pName]) pilotMap[pName] = [];
    pilotMap[pName].push(r);
  });

  // Conjunto de turnos actualmente filtrados por los controles globales del encabezado
  const filteredSet = new Set(AppState.filteredMalla || []);

  AppState.pilotsList = Object.entries(pilotMap).map(([pilot, shifts]) => {
    // Normalizar propiedades operativas en cada turno antes del cálculo de métricas
    shifts.forEach(s => {
      if (s.evaluable === undefined || s.attended === undefined || s.pilot_cancel === undefined) {
        const cls = typeof classifyShiftStatus === 'function' ? classifyShiftStatus(s.status) : null;
        if (cls) {
          if (s.evaluable === undefined) s.evaluable = cls.evaluable;
          if (s.attended === undefined) s.attended = cls.attended;
          if (s.pilot_cancel === undefined) s.pilot_cancel = cls.pilotCancel;
          if (s.excluded === undefined) s.excluded = cls.excluded;
        }
      }
    });

    // Turnos de este piloto en el periodo activo filtrado
    const periodShifts = shifts.filter(s => filteredSet.has(s));

    // Métricas históricas completas (trazabilidad)
    const metrics = aggregateShiftMetrics(shifts, APP_CONFIG);
    const reliability = calculateReliabilityScore(metrics, APP_CONFIG);

    // Métricas del periodo filtrado (si tiene turnos en la semana consultada)
    const periodMetrics = periodShifts.length > 0 ? aggregateShiftMetrics(periodShifts, APP_CONFIG) : null;

    const first = shifts[0] || {};
    return {
      pilot,
      pilot_id: first.pilot_id || '—',
      phone: first.phone || '—',
      city: first.city || '—',
      mainStore: first.store || '—',
      shifts,
      periodShifts,
      metrics,
      periodMetrics,
      reliability,
      recommendation: reliability
    };
  }).sort((a, b) => (b.reliability.score ?? -1) - (a.reliability.score ?? -1));
}

// ============================================================
// CONSTRUCTOR CENTRALIZADO DE TARJETAS KPI (MÓDULOS 1 Y 3)
// 9 Tarjetas Oficiales Recalibradas con Regla de Match Transversal
// Micro-Barras de Progreso, Metas Comparativas y Tooltips
// ============================================================
function buildKpisCardsHtml(kpis) {
  if (!kpis) return '';

  const effPct = kpis.asistenciaEffectivenessPct ?? 0;
  const canPct = kpis.cancellationRatePct ?? 0;
  const covPct = kpis.cuposCoveragePct ?? 0;
  const puncPct = kpis.punctualityPct ?? 0;

  const effColor = kpis.asistenciaEffectivenessPct == null ? ''
    : effPct >= (APP_CONFIG.attendanceGreen || 95) ? 'kpi-emerald'
    : effPct >= (APP_CONFIG.attendanceYellow || 90) ? 'kpi-amber' : 'kpi-rose';

  const canColor = kpis.cancellationRatePct == null ? ''
    : canPct <= (APP_CONFIG.cancellationGreen || 5) ? 'kpi-emerald'
    : canPct <= (APP_CONFIG.cancellationYellow || 10) ? 'kpi-amber' : 'kpi-rose';

  const covColor = kpis.cuposCoveragePct == null ? ''
    : covPct >= 95 ? 'kpi-emerald'
    : covPct >= 85 ? 'kpi-amber' : 'kpi-rose';

  const vacColor = kpis.cuposFaltantesTotal > 0 ? 'kpi-rose' : 'kpi-emerald';

  const puncColor = kpis.punctualityPct == null ? ''
    : puncPct >= (APP_CONFIG.punctualityGreen || 90) ? 'kpi-emerald'
    : puncPct >= (APP_CONFIG.punctualityYellow || 80) ? 'kpi-amber' : 'kpi-rose';

  const attScaleColor = kpis.avgAttendanceScale7 >= 6.5 ? 'kpi-emerald'
    : kpis.avgAttendanceScale7 >= 5.5 ? 'kpi-amber' : 'kpi-rose';

  const cards = [
    {
      label: '1. Efectividad de Asistencia',
      isHero: true,
      heroTag: 'Pilar Directivo',
      value: fmtPct(kpis.asistenciaEffectivenessPct),
      sub: `${kpis.asistenciaCoveredCount} cubiertos de ${kpis.asistenciaRequiredCount} requeridos (Match transversal)`,
      icon: '🛡️',
      colorClass: effColor,
      target: `Meta: ≥${APP_CONFIG.attendanceGreen || 95}%`,
      targetClass: effPct >= (APP_CONFIG.attendanceGreen || 95) ? 'target-good' : (effPct >= 90 ? 'target-warn' : 'target-bad'),
      progressPct: Math.min(100, Math.max(0, effPct)),
      tooltip: 'Proporción de turnos requeridos que fueron cubiertos efectivamente por el titular o suplente compensado (Match Transversal).'
    },
    {
      label: '2. Tasa de Cancelación',
      clickAction: 'card_cancellations',
      value: fmtPct(kpis.cancellationRatePct),
      sub: (() => {
        const raw = kpis.cuposFaltantesBreakdown?.rawCancels ?? kpis.penalizedBreakdown?.totalCancels ?? kpis.penalizedBreakdown?.pilotCancel ?? 0;
        const matched = kpis.cuposFaltantesBreakdown?.matchedReplacements || 0;
        const unmatched = kpis.cuposFaltantesBreakdown?.unmatchedCancels || 0;
        const pCancels = kpis.cuposFaltantesBreakdown?.pilotCancels ?? kpis.penalizedBreakdown?.pilotCancel ?? 0;
        const cCancels = kpis.cuposFaltantesBreakdown?.clientCancels ?? kpis.penalizedBreakdown?.clientCancel ?? 0;

        if (cCancels > 0) {
          return `${raw} cancelados (${pCancels} piloto, ${cCancels} cliente · ${matched} cubiertos · ${unmatched} sin reemplazo)`;
        }
        return `${raw} cancelados (${matched} cubiertos con reemplazo · ${unmatched} sin reemplazo)`;
      })(),
      icon: '🚫',
      colorClass: canColor,
      target: `Tolerancia: ≤${APP_CONFIG.cancellationGreen || 5}%`,
      targetClass: canPct <= (APP_CONFIG.cancellationGreen || 5) ? 'target-good' : (canPct <= 10 ? 'target-warn' : 'target-bad'),
      progressPct: Math.min(100, Math.max(0, 100 - (canPct * 5))),
      tooltip: 'Porcentaje de turnos cancelados (Piloto Cancela + Cliente Cancela) sobre turnos requeridos. Valida transversalmente que todo registro de cancelación tenga su correspondiente match con reemplazo en la misma fecha, tienda y horario.'
    },
    {
      label: '3. Cobertura de Cupos',
      isHero: true,
      heroTag: 'Meta Operativa',
      value: fmtPct(kpis.cuposCoveragePct),
      sub: `${fmtNum(kpis.cuposCoveredCount, 0)} numerador ÷ ${fmtNum(kpis.cuposEvaluatedCount, 0)} denominador`,
      icon: '🎯',
      colorClass: covColor,
      target: 'Meta: ≥95%',
      targetClass: covPct >= 95 ? 'target-good' : (covPct >= 85 ? 'target-warn' : 'target-bad'),
      progressPct: Math.min(100, Math.max(0, covPct > 100 ? 100 : covPct)),
      tooltip: 'Cobertura de Cupos (%) = (Suma estados numerador [Confirmados, Reemplazo, Adic TaDa, Adic autorizados, Piloto Cancela, Cliente Cancela, Adic Cancela, Tienda cerrada] ÷ Suma estados denominador [Confirmados, Reemplazo, Adic TaDa, Adic autorizados, Tienda cerrada]) × 100. Adicional no autorizado completamente excluido.'
    },
    {
      label: '4. Cupos Faltantes (Vacantes)',
      clickAction: 'card_vacancies',
      value: fmtNum(kpis.cuposFaltantesTotal, 0),
      sub: `${kpis.cuposFaltantesBreakdown.unmatchedCancels} cancelados sin reemplazo · ${kpis.cuposFaltantesBreakdown.noProgramado} no prog · ${kpis.cuposFaltantesBreakdown.sinPiloto} sin piloto`,
      icon: '⚠️',
      colorClass: vacColor,
      target: 'Objetivo: 0 vacantes',
      targetClass: kpis.cuposFaltantesTotal === 0 ? 'target-good' : 'target-bad',
      progressPct: kpis.cuposFaltantesTotal === 0 ? 100 : Math.max(8, 100 - (kpis.cuposFaltantesTotal * 8)),
      tooltip: 'Turnos requeridos que quedaron descubiertos (cancelados sin reemplazo, sin piloto o no programados). Requieren activación de suplentes.',
      alertHtml: (kpis.shiftMismatches && kpis.shiftMismatches.length > 0)
        ? `<div style="margin-top:6px; font-size:0.72rem; color:#f59e0b; background:rgba(245,158,11,0.1); padding:5px 8px; border-radius:6px; border:1px solid rgba(245,158,11,0.3); line-height:1.5;">
            <strong>⚠️ ${kpis.shiftMismatches.length} desajuste(s) horario(s):</strong><br>
            ${kpis.shiftMismatches.slice(0, 5).map(m => `• ${escapeHtml(m.store.split(' - ')[0])}: cancela ${m.cancelStartStr} vs reemplazo ${m.repStartStr}`).join('<br>')}
            ${kpis.shiftMismatches.length > 5 ? '<br>… y ' + (kpis.shiftMismatches.length - 5) + ' más' : ''}
          </div>`
        : ''
    },
    {
      label: '5. Puntualidad de Llegada',
      value: fmtPct(kpis.punctualityPct),
      sub: `Gabela 09:00 hasta 10:15 / +30min · ${kpis.punctualCount} de ${kpis.punctualityEvaluatedCount} evaluados`,
      icon: '⏱️',
      colorClass: puncColor,
      target: `Meta: ≥${APP_CONFIG.punctualityGreen || 90}%`,
      targetClass: puncPct >= (APP_CONFIG.punctualityGreen || 90) ? 'target-good' : (puncPct >= 80 ? 'target-warn' : 'target-bad'),
      progressPct: Math.min(100, Math.max(0, puncPct)),
      tooltip: 'Porcentaje de conductores que registraron llegada dentro de la gabela oficial (09:00 hasta 10:15 / margen de gracia de +30 min).'
    },
    {
      label: '6. Pilotos Activos',
      value: fmtNum(kpis.activePilotsCount, 0),
      sub: `${fmtNum(kpis.activePilotsCount, 0)} conductores únicos con turno en el período`,
      icon: '🛵',
      colorClass: 'kpi-blue',
      target: 'Universo Único',
      targetClass: 'target-info',
      progressPct: 100,
      tooltip: 'Cantidad de conductores únicos (por ID/Cédula) con al menos un turno programado en el rango de fechas seleccionado. Si un mismo ID aparece en múltiples fechas, turnos o tiendas, se contabiliza exactamente una sola vez.'
    },
    {
      label: '7. Paquetes Entregados',
      value: fmtNum(kpis.totalPackages, 0),
      sub: `Horas gestionadas: ${fmtNum(kpis.validManagedShiftsCount, 0)} turnos × 8h = ${fmtNum(kpis.totalManagedHours, 0)}h`,
      icon: '📦',
      colorClass: 'kpi-purple',
      target: 'Meta: ≥1.5 paq/h',
      targetClass: kpis.fleetProductivityPaqH >= 1.5 ? 'target-good' : (kpis.fleetProductivityPaqH >= 1.2 ? 'target-warn' : 'target-bad'),
      progressPct: Math.min(100, Math.max(0, (kpis.fleetProductivityPaqH / 1.5) * 100)),
      tooltip: 'Suma de Paquetes y Cancelados exclusivamente de turnos válidos (Confirmados, Reemplazo, Adicional TaDa y Adicional autorizados). Horas gestionadas = Total de turnos válidos × 8 horas.'
    },
    {
      label: '8. Productividad Flota',
      isHero: true,
      heroTag: 'Eficiencia Flota',
      value: `${kpis.fleetProductivityPaqH.toFixed(2)} paq/h`,
      sub: `${fmtNum(kpis.totalPackages, 0)} paquetes / ${fmtNum(kpis.totalManagedHours, 0)} horas (${fmtNum(kpis.validManagedShiftsCount, 0)} turnos válidos × 8h)`,
      icon: '⚡',
      colorClass: kpis.fleetProductivityPaqH >= 1.5 ? 'kpi-emerald' : (kpis.fleetProductivityPaqH >= 1.2 ? 'kpi-amber' : 'kpi-rose'),
      target: 'Meta: ≥1.5 paq/h',
      targetClass: kpis.fleetProductivityPaqH >= 1.5 ? 'target-good' : (kpis.fleetProductivityPaqH >= 1.2 ? 'target-warn' : 'target-bad'),
      progressPct: Math.min(100, Math.max(0, (kpis.fleetProductivityPaqH / 1.5) * 100)),
      tooltip: 'Productividad de la Flota = Volumen total de paquetería (Paquetería + Cancelados) ÷ Horas gestionadas (turnos válidos × 8h). Meta oficial: ≥1.5 paq/h evaluada exclusivamente sobre Confirmados, Reemplazo, Adicional TaDa y Adicional autorizados.'
    },
    (() => {
      const dist = kpis.asistenciaProgDistribution || {
        totalValidShifts: 0,
        totalPilots: 0,
        avgShiftsPerPilot: 0,
        cat1Pilots: 0, cat1Shifts: 0, cat1Pct: 0, cat1PilotsPct: 0, cat1ShiftsPct: 0,
        cat2Pilots: 0, cat2Shifts: 0, cat2Pct: 0, cat2PilotsPct: 0, cat2ShiftsPct: 0,
        cat3Pilots: 0, cat3Shifts: 0, cat3Pct: 0, cat3PilotsPct: 0, cat3ShiftsPct: 0
      };

      const p1Pct = dist.cat1PilotsPct ?? dist.cat1Pct ?? 0;
      const p2Pct = dist.cat2PilotsPct ?? dist.cat2Pct ?? 0;
      const p3Pct = dist.cat3PilotsPct ?? dist.cat3Pct ?? 0;

      const s1Pct = dist.cat1ShiftsPct ?? 0;
      const s2Pct = dist.cat2ShiftsPct ?? 0;
      const s3Pct = dist.cat3ShiftsPct ?? 0;

      const progCardColor = p3Pct >= 35 ? 'kpi-emerald' : (p3Pct >= 20 ? 'kpi-amber' : 'kpi-rose');

      return {
        label: '9. Promedio de Asistencia',
        isHero: true,
        heroTag: 'Programación Semanal',
        isWide: true,
        value: `
          <div class="asistencia-kpi-headline">
            <div class="asistencia-headline-metric" title="Total de pilotos únicos con turnos autorizados">
              <span class="asistencia-headline-val">${fmtNum(dist.totalPilots, 0)}</span>
              <span class="asistencia-headline-unit">pilotos</span>
            </div>
            <div class="asistencia-headline-divider">/</div>
            <div class="asistencia-headline-metric" title="Total de turnos válidos autorizados gestionados">
              <span class="asistencia-headline-val" style="color:#6ee7b7;">${fmtNum(dist.totalValidShifts, 0)}</span>
              <span class="asistencia-headline-unit">turnos</span>
            </div>
            <div class="asistencia-headline-sub" title="Promedio de turnos válidos por piloto programado">
              ⌀ <strong>${dist.avgShiftsPerPilot.toFixed(1)}</strong> t/piloto
            </div>
          </div>
        `,
        target: `Meta: 5-7 turnos (Cat. Alta: ${p3Pct}% flota · ${s3Pct.toFixed(1)}% turnos)`,
        targetClass: p3Pct >= 35 ? 'target-good' : (p3Pct >= 20 ? 'target-warn' : 'target-bad'),
        icon: '📊',
        colorClass: progCardColor,
        customProgressBar: ' ',
        progressPct: Math.min(100, Math.max(0, p3Pct)),
        sub: `
          <div class="asistencia-dual-container">
            <!-- 1. DISTRIBUCIÓN PORCENTUAL DE PILOTOS -->
            <div class="asistencia-sub-panel panel-pilots">
              <div class="asistencia-sub-panel-header">
                <div class="sub-panel-title">
                  <span>👥</span>
                  <strong>Distribución de Pilotos</strong>
                </div>
                <div class="sub-panel-total">
                  Total: <strong>${fmtNum(dist.totalPilots, 0)}</strong> (100%)
                </div>
              </div>

              <!-- Barra segmentada de pilotos -->
              <div class="dual-bar" title="Pilotos: 1-2t (${p1Pct}%) | 3-4t (${p2Pct}%) | 5-7t (${p3Pct}%)">
                <div style="width:${p1Pct}%;background:#60a5fa;" title="1 a 2 turnos: ${fmtNum(dist.cat1Pilots, 0)} pilotos (${p1Pct}%)"></div>
                <div style="width:${p2Pct}%;background:#f59e0b;" title="3 a 4 turnos: ${fmtNum(dist.cat2Pilots, 0)} pilotos (${p2Pct}%)"></div>
                <div style="width:${p3Pct}%;background:#10b981;" title="5 a 7 turnos: ${fmtNum(dist.cat3Pilots, 0)} pilotos (${p3Pct}%)"></div>
              </div>

              <!-- Categorías de pilotos -->
              <div class="asistencia-cat-rows">
                <div class="asistencia-cat-row">
                  <span class="cat-label">🔵 1 a 2 turnos (Baja):</span>
                  <span class="cat-val"><strong>${fmtNum(dist.cat1Pilots, 0)}</strong> pilotos <span class="cat-pct pct-baja">${p1Pct}%</span></span>
                </div>
                <div class="asistencia-cat-row">
                  <span class="cat-label">🟡 3 a 4 turnos (Media):</span>
                  <span class="cat-val"><strong>${fmtNum(dist.cat2Pilots, 0)}</strong> pilotos <span class="cat-pct pct-media">${p2Pct}%</span></span>
                </div>
                <div class="asistencia-cat-row">
                  <span class="cat-label">🟢 5 a 7 turnos (Alta):</span>
                  <span class="cat-val"><strong>${fmtNum(dist.cat3Pilots, 0)}</strong> pilotos <span class="cat-pct pct-alta">${p3Pct}%</span></span>
                </div>
              </div>
            </div>

            <!-- 2. DISTRIBUCIÓN PORCENTUAL DE TURNOS -->
            <div class="asistencia-sub-panel panel-shifts">
              <div class="asistencia-sub-panel-header">
                <div class="sub-panel-title">
                  <span>🗓️</span>
                  <strong>Distribución de Turnos</strong>
                </div>
                <div class="sub-panel-total">
                  Total: <strong>${fmtNum(dist.totalValidShifts, 0)}</strong> t (100%)
                </div>
              </div>

              <!-- Barra segmentada de turnos -->
              <div class="dual-bar" title="Turnos: 1-2t (${s1Pct.toFixed(1)}%) | 3-4t (${s2Pct.toFixed(1)}%) | 5-7t (${s3Pct.toFixed(1)}%)">
                <div style="width:${s1Pct.toFixed(1)}%;background:#60a5fa;" title="1 a 2 turnos: ${fmtNum(dist.cat1Shifts, 0)} turnos (${s1Pct.toFixed(1)}%)"></div>
                <div style="width:${s2Pct.toFixed(1)}%;background:#f59e0b;" title="3 a 4 turnos: ${fmtNum(dist.cat2Shifts, 0)} turnos (${s2Pct.toFixed(1)}%)"></div>
                <div style="width:${s3Pct.toFixed(1)}%;background:#10b981;" title="5 a 7 turnos: ${fmtNum(dist.cat3Shifts, 0)} turnos (${s3Pct.toFixed(1)}%)"></div>
              </div>

              <!-- Categorías de turnos -->
              <div class="asistencia-cat-rows">
                <div class="asistencia-cat-row">
                  <span class="cat-label">🔵 1 a 2 turnos (Baja):</span>
                  <span class="cat-val"><strong>${fmtNum(dist.cat1Shifts, 0)}</strong> turnos <span class="cat-pct pct-baja">${s1Pct.toFixed(1)}%</span></span>
                </div>
                <div class="asistencia-cat-row">
                  <span class="cat-label">🟡 3 a 4 turnos (Media):</span>
                  <span class="cat-val"><strong>${fmtNum(dist.cat2Shifts, 0)}</strong> turnos <span class="cat-pct pct-media">${s2Pct.toFixed(1)}%</span></span>
                </div>
                <div class="asistencia-cat-row">
                  <span class="cat-label">🟢 5 a 7 turnos (Alta):</span>
                  <span class="cat-val"><strong>${fmtNum(dist.cat3Shifts, 0)}</strong> turnos <span class="cat-pct pct-alta">${s3Pct.toFixed(1)}%</span></span>
                </div>
              </div>
            </div>
          </div>
        `,
        tooltip: 'Tarjeta integral de programación semanal: coexisten simultáneamente la distribución de pilotos (conteo único y % sobre flota filtrada) y la distribución de turnos (conteo y % sobre turnos válidos). Evaluado exclusivamente sobre Confirmados, Reemplazo, Adicional TaDa y Adicional autorizados.'
      };
    })()
  ];

  return cards.map(c => `
    <div class="kpi-card ${c.colorClass} ${c.isHero ? 'kpi-hero' : ''} ${c.isWide ? 'kpi-card-wide' : ''} ${c.clickAction ? 'kpi-card-interactive' : ''}" ${c.clickAction ? `onclick="handleKpiCardDrilldown('${c.clickAction}', '${escapeHtml(c.label)}', '${c.icon || '🔍'}')"` : ''}>
      <div class="kpi-header">
        <div class="kpi-label-wrap">
          <span class="kpi-label">${c.label}</span>
          ${c.heroTag ? `<span class="hero-pill">${c.heroTag}</span>` : ''}
        </div>
        <div style="display:flex;align-items:center;gap:4px;">
          ${c.clickAction ? `<span class="kpi-drilldown-icon" title="Consultar detalle">🔍</span>` : ''}
          <button type="button" class="kpi-info-btn" title="${escapeHtml(c.tooltip)}">ℹ️</button>
          <span class="kpi-icon">${c.icon}</span>
        </div>
      </div>
      <div class="kpi-value">${c.value}</div>
      <div class="kpi-target-row">
        <span class="kpi-target-tag ${c.targetClass}">${c.target}</span>
      </div>
      ${c.customProgressBar || `
      <div class="kpi-progress-bar">
        <div class="kpi-progress-fill" style="width: ${c.progressPct.toFixed(1)}%;"></div>
      </div>`}
      <div class="kpi-sub">${c.sub}</div>
      ${c.alertHtml || ''}
    </div>
  `).join('');
}

// ============================================================
// REESTRUCTURACIÓN DE TARJETAS KPI (EXCLUSIVAS DEL MÓDULO 1)
// 9 Tarjetas Oficiales Recalibradas con Regla de Match Transversal
// Micro-Barras de Progreso, Metas Comparativas y Tooltips
// ============================================================
function renderKpis() {
  const container = document.getElementById('kpisContainer');
  if (!container) return;

  const kpis = calculateModulo1Kpis(AppState.filteredMalla, APP_CONFIG);
  updateExecutiveHealthStrip(kpis);
  updateTabBadges();

  container.innerHTML = buildKpisCardsHtml(kpis);

  // Microinteracción visual fluida al actualizar cifras KPI
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    container.querySelectorAll('.kpi-value').forEach(el => {
      el.classList.add('kpi-updating');
      setTimeout(() => el.classList.remove('kpi-updating'), 350);
    });
  }
}

// ============================================================
// MÓDULO 1: TABLA DE PRODUCTIVIDAD CON MATCH COMPUESTO
// Solución a Truncamiento: Renderiza 100% de los registros sin paginación
// Exclusiones Oficiales por Defecto + Multiselect de Estados
// Nuevo Orden de Columnas: Fecha | Día | Piloto / ID | Punto / Seller | Inicio | Estado | Paquetes Reales | Promedio de Paquetes (Meta) | Evaluación | Ficha
// ============================================================
function renderMallaProductivityTable() {
  const tbody = document.getElementById('tableMallaProductividad');
  const countEl = document.getElementById('mallaRowsCount');
  const badgeEl = document.getElementById('mallaTotalRenderedBadge');
  if (!tbody) return;

  // Exclusiones por defecto oficiales:
  // Piloto Cancela, Adicional Cancela, Tienda Cerrada, Cliente Cancela, No Programado y filas vacías.
  const defaultExclusions = new Set([
    'piloto cancela',
    'cancela piloto',
    'piloto canceló',
    'adicional cancela',
    'adicional cancelado',
    'tienda cerrada',
    'cliente cancela',
    'no programado'
  ]);

  let rowsToDisplay = AppState.filteredMalla;

  if (AppState.selectedStatuses && AppState.selectedStatuses.length > 0) {
    // Si el usuario seleccionó estados específicos en el multiselect, comparar solo esos estados
    const targetSet = new Set(AppState.selectedStatuses.map(s => normalizeKeyStr(s)));
    rowsToDisplay = rowsToDisplay.filter(r => targetSet.has(normalizeKeyStr(r.status)));
  } else {
    // Exclusiones por defecto oficiales
    rowsToDisplay = rowsToDisplay.filter(r => {
      const st = (r.status || '').trim();
      if (!st) return false;
      if (defaultExclusions.has(st.toLowerCase())) return false;
      return true;
    });
  }

  const total = rowsToDisplay.length;
  const pageSize = AppState.mallaPageSize != null ? AppState.mallaPageSize : 100;
  const totalPages = pageSize > 0 ? Math.ceil(total / pageSize) : 1;
  if (AppState.mallaPage > totalPages) AppState.mallaPage = Math.max(1, totalPages);
  const page = AppState.mallaPage || 1;

  const startIdx = pageSize > 0 ? (page - 1) * pageSize : 0;
  const endIdx = pageSize > 0 ? Math.min(startIdx + pageSize, total) : total;

  if (countEl) countEl.innerText = `${fmtNum(total, 0)} turnos encontrados · Mostrando ${total > 0 ? startIdx + 1 : 0} a ${endIdx}`;
  if (badgeEl) badgeEl.innerText = pageSize > 0 && total > pageSize ? `Página ${page} de ${totalPages} · ${fmtNum(total, 0)} turnos` : `100% visible · ${fmtNum(total, 0)} filas`;

  const summaryEl = document.getElementById('mallaPageSummary');

  if (total === 0) {
    tbody.innerHTML = `<tr><td colspan="10" style="text-align:center;padding:24px;color:var(--text-dim);">No hay registros para este filtro o todos fueron excluidos por defecto.</td></tr>`;
    if (summaryEl) summaryEl.innerHTML = 'Sin turnos para mostrar.';
    return;
  }

  // Ordenar por fecha descendente
  const sorted = rowsToDisplay.slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const pageRows = pageSize > 0 ? sorted.slice(startIdx, endIdx) : sorted;

  // Actualizar controles de paginación
  if (summaryEl) {
    if (total <= 100 && pageSize === 100) {
      summaryEl.innerHTML = `Renderizando el 100% de los turnos (${total} filas).`;
    } else {
      summaryEl.innerHTML = `
        <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
          <span>Página <strong>${page}</strong> de <strong>${totalPages}</strong> (${startIdx + 1}–${endIdx} de ${total})</span>
          <div style="display:inline-flex;gap:4px;">
            <button class="btn btn-secondary" style="padding:2px 8px;font-size:0.75rem;" ${page <= 1 ? 'disabled' : ''} onclick="changeMallaPage(${page - 1})">◀ Ant</button>
            <button class="btn btn-secondary" style="padding:2px 8px;font-size:0.75rem;" ${page >= totalPages ? 'disabled' : ''} onclick="changeMallaPage(${page + 1})">Sig ▶</button>
          </div>
          <span style="margin-left:auto;">
            Por página:
            <select onchange="changeMallaPageSize(this.value)" class="filter-select" style="padding:2px 6px;height:26px;font-size:0.75rem;min-width:70px;">
              <option value="50" ${pageSize === 50 ? 'selected' : ''}>50</option>
              <option value="100" ${pageSize === 100 ? 'selected' : ''}>100</option>
              <option value="250" ${pageSize === 250 ? 'selected' : ''}>250</option>
              <option value="0" ${pageSize === 0 ? 'selected' : ''}>Todos (${total})</option>
            </select>
          </span>
        </div>
      `;
    }
  }

  // Nuevo orden de columnas: Fecha | Día | Piloto / ID | Punto / Seller | Inicio | Estado | Paquetes Reales | Promedio de Paquetes (Meta) | Evaluación | Ficha
  tbody.innerHTML = pageRows.map(r => {
    const targetVal = r.target_productivity ? `${r.target_productivity} paqs` : '—';
    const realVal = r.packages != null ? `${r.packages} paqs` : '0 paqs';
    const evalP = evaluateProductivityMatch(r.packages, r.target_productivity, APP_CONFIG);
    const safePilotEnc = encodeURIComponent(r.pilot || '');

    return `
      <tr>
        <td>${r.date || '—'}</td>
        <td>${escapeHtml(r.weekday || '—')}</td>
        <td>
          <div class="pilot-name-cell">
            <a href="javascript:void(0)" onclick="selectPilotForProfile(decodeURIComponent('${safePilotEnc}'))" style="color:#fff;text-decoration:none;">${escapeHtml(r.pilot || '—')}</a>
            <span class="pilot-meta">${escapeHtml(r.pilot_id)} · ${escapeHtml(r.city)}</span>
          </div>
        </td>
        <td><strong>${escapeHtml(r.store || '—')}</strong></td>
        <td>${fmtMinutes(r.start)}</td>
        <td><span class="pill ${r.pilot_cancel ? 'pill-bad' : r.attended ? 'pill-good' : 'pill-neutral'}">${escapeHtml(r.status || '—')}</span></td>
        <td><strong>${realVal}</strong></td>
        <td>${targetVal}</td>
        <td><span class="pill ${evalP.badgeClass}">${evalP.label} (${evalP.ratioPct != null ? evalP.ratioPct + '%' : '—'})</span></td>
        <td>
          <button class="btn btn-secondary btn-icon-only" onclick="selectPilotForProfile(decodeURIComponent('${safePilotEnc}'))" title="Ver Ficha 360°">👤</button>
        </td>
      </tr>
    `;
  }).join('');

  restoreTableSort('tableMallaWrapper');
}

function changeMallaPage(newPage) {
  AppState.mallaPage = newPage;
  renderMallaProductivityTable();
  document.getElementById('tableMallaWrapper')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function changeMallaPageSize(newSize) {
  AppState.mallaPageSize = Number(newSize);
  AppState.mallaPage = 1;
  renderMallaProductivityTable();
}

// ============================================================
// MÓDULO 2: PLANIFICACIÓN Y COBERTURA PREVENTIVA
// ============================================================
function renderModulo2Coverage() {
  const tableCoverage = document.getElementById('tableCoverageStores');
  const tableRisk = document.getElementById('tableScheduledShiftsRisk');
  if (!tableCoverage || !tableRisk) return;

  // Determinar el rango de fechas activo desde los filtros globales
  const fromRaw = document.getElementById('filterFrom')?.value || '';
  const toRaw = document.getElementById('filterTo')?.value || '';
  const fromIso = parseHybridDate(fromRaw);
  const toIso = parseHybridDate(toRaw);
  const hasDateFilter = !!(fromIso || toIso);

  // 0. Panel de Periodo Filtrado (refleja el rango activo del usuario, no solo la semana actual)
  {
    const monthNames = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    let panelLabel = '';
    let panelShifts = [];

    if (hasDateFilter) {
      // Usar el rango de filtro activo del usuario (exactamente los turnos de filteredProg)
      panelShifts = AppState.filteredProg;
      const wsDate = fromIso ? parseDateToNoon(fromIso) : null;
      const weDate = toIso ? parseDateToNoon(toIso) : null;
      const fromLabel = wsDate ? `${wsDate.getDate()} ${monthNames[wsDate.getMonth()]} ${wsDate.getFullYear()}` : fromIso;
      const toLabel = weDate ? `${weDate.getDate()} ${monthNames[weDate.getMonth()]} ${weDate.getFullYear()}` : toIso;
      panelLabel = `Periodo filtrado: ${fromLabel} – ${toLabel} · ${panelShifts.length} registros`;
    } else if (AppState.temporal) {
      // Sin filtro de fechas: mostrar semana operativa actual
      const curr = AppState.temporal.currentWeek;
      const ws = parseDateToNoon(curr.startDate);
      const we = parseDateToNoon(curr.endDate);
      panelShifts = AppState.progShifts.filter(s => isDateInRangeWithNoonCut(s.date, curr.startDate, curr.endDate));
      panelLabel = `Sem ${curr.weekNumber} · ${ws.getDate()} ${monthNames[ws.getMonth()]} – ${we.getDate()} ${monthNames[we.getMonth()]} ${we.getFullYear()} · ${panelShifts.length} turnos`;
    } else {
      panelShifts = AppState.filteredProg;
      panelLabel = `${panelShifts.length} turnos en el rango actual`;
    }

    const panelMatch = typeof reconcileShiftsMatch === 'function' ? reconcileShiftsMatch(panelShifts) : null;
    const weekTotal = panelMatch ? panelMatch.totalSlotsRequired : panelShifts.length;
    const weekAssigned = panelMatch ? panelMatch.totalSlotsCovered : panelShifts.filter(s => !s.is_vacant).length;
    const weekVacant = Math.max(panelMatch ? panelMatch.totalSlotsMissing : 0, Math.max(0, weekTotal - weekAssigned));
    const weekCovPct = weekTotal > 0 ? Math.round((weekAssigned / weekTotal) * 100) : 100;

    const labelEl = document.getElementById('currentWeekCoverageLabel');
    if (labelEl) labelEl.innerText = panelLabel;

    const kpisEl = document.getElementById('currentWeekCoverageKpis');
    if (kpisEl) {
      const mini = (label, value, sub, color) => `
        <div style="background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.08); border-radius: 10px; padding: 14px 16px; border-left: 3px solid ${color};">
          <div style="font-size: 0.72rem; text-transform: uppercase; font-weight: 700; color: var(--text-muted); letter-spacing: 0.04em; margin-bottom: 4px;">${label}</div>
          <div style="font-size: 1.55rem; font-weight: 800; color: #fff;">${value}</div>
          <div style="font-size: 0.75rem; color: var(--text-muted); margin-top: 2px;">${sub}</div>
        </div>
      `;
      kpisEl.innerHTML = [
        mini('Cupos Totales', weekTotal, 'turnos requeridos en el periodo', '#8b5cf6'),
        mini('Cubiertos ✅', weekAssigned, `${panelMatch?.totalMatchedReplacements || 0} reemplazos matched`, '#10b981'),
        mini(weekVacant > 0 ? '🚨 Cupos Faltantes' : 'Cupos Faltantes', weekVacant,
          weekVacant > 0 ? `${panelMatch?.totalUnmatchedCancels || 0} cancelados sin reemplazo` : 'Flota completa ✔',
          weekVacant > 0 ? '#ef4444' : '#10b981'),
        mini('Cobertura %', `${weekCovPct}%`, `${weekCovPct >= 100 ? 'Flota completa' : 'Faltante por cubrir'}`, weekCovPct >= 100 ? '#10b981' : weekCovPct >= 80 ? '#f59e0b' : '#ef4444')
      ].join('');
    }
  }

  // 1. Análisis de Cobertura por Tienda
  // Usa AppState.filteredProg que ya respeta el filtro de fecha activo
  const coverage = CoverageEngine.analyzeCoverage(AppState.filteredProg);
  AppState.coverageAnalysis = coverage;

  // Vacantes detectadas: de-duplicar por (fecha, tienda, hora inicio) para evitar doble conteo
  const vacancyDetailMap = new Map();
  AppState.filteredProg.forEach(s => {
    if (!s.is_vacant) return;
    const dateKey = parseHybridDate(s.date) || String(s.date || '').trim();
    const storeKey = String(s.store || '').trim();
    const startKey = s.start != null ? Number(s.start) : -1;
    const uid = `${dateKey}__${storeKey.toLowerCase()}__${startKey}`;
    if (!vacancyDetailMap.has(uid)) {
      vacancyDetailMap.set(uid, s);
    }
  });
  const deduplicatedVacancies = Array.from(vacancyDetailMap.values());

  tableCoverage.innerHTML = coverage.stores.map(st => {
    // Cupos faltantes reales: diferencia directa entre requeridos y asignados (o st.vacant)
    const storeVacancies = deduplicatedVacancies.filter(s => (s.store || '').trim() === st.store);
    const calculatedMissing = Math.max(0, (st.total || 0) - (st.assigned || 0));
    const vacantCount = Math.max(st.vacant || 0, calculatedMissing, storeVacancies.length);
    const isFull = vacantCount === 0 && (st.coveragePct >= 100);
    const barColor = isFull ? '#10b981' : (st.coveragePct >= 95 ? '#f59e0b' : '#ef4444');

    return `
      <tr style="${vacantCount > 0 ? 'background: rgba(239, 68, 68, 0.05);' : ''}">
        <td><strong>${escapeHtml(st.store)}</strong></td>
        <td><span class="pill pill-neutral">${escapeHtml(st.city)}</span></td>
        <td><strong>${st.total}</strong></td>
        <td><span class="pill pill-good" style="font-weight: 700;">${st.assigned}</span></td>
        <td>
          <span class="pill ${vacantCount > 0 ? 'badge-cupo-faltante' : 'pill-neutral'}" style="${vacantCount > 0 ? 'padding: 4px 10px; font-size: 0.82rem;' : 'color: var(--text-muted);'}">
            ${vacantCount > 0 ? `🚨 ${vacantCount} faltante${vacantCount > 1 ? 's' : ''}` : '0'}
          </span>
        </td>
        <td>
          <div style="display:flex;align-items:center;gap:8px;">
            <div style="flex:1;height:7px;background:rgba(255,255,255,0.08);border-radius:4px;overflow:hidden;">
              <div style="width:${st.coveragePct}%;height:100%;background:${barColor};border-radius:4px;"></div>
            </div>
            <strong style="font-size:0.75rem;color:${barColor};">${st.coveragePct}%</strong>
          </div>
        </td>
        <td>
          ${vacantCount > 0
            ? '<span class="pill pill-bad" style="font-weight: 700; display: inline-flex; align-items: center; gap: 5px;">🚨 Requiere Cobertura</span>'
            : '<span class="pill pill-good" style="display: inline-flex; align-items: center; gap: 4px;">✅ Cubierto</span>'}
        </td>
      </tr>
    `;
  }).join('');

  restoreTableSort(tableCoverage.closest('table'));

  // 2. Scoring de Riesgo y Alertas de Reemplazo
  // Para el scoring de riesgo preventivo: evaluar SOLO los turnos del periodo filtrado activo
  // pero calcular el historial acumulado de pilotos desde la malla completa (sin perder trazabilidad)
  const filteredProgShifts = AppState.filteredProg || [];
  const evaluatedShifts = CoverageEngine.evaluateScheduledShiftsRisk(
    filteredProgShifts,
    AppState.mallaShifts, // historial completo de pilotos para scoring
    APP_CONFIG
  );

  // Poblar el filtro de tiendas de la tabla (basado en el periodo activo)
  const riskStoreFilter = document.getElementById('riskStoreFilter');
  if (riskStoreFilter) {
    const uniqueStores = [...new Set(filteredProgShifts.map(s => s.store).filter(Boolean))].sort();
    const currentStoreVal = riskStoreFilter.value;
    riskStoreFilter.innerHTML = '<option value="">Todas las tiendas</option>' +
      uniqueStores.map(st => `<option value="${escapeHtml(st)}"${st === currentStoreVal ? ' selected' : ''}>${escapeHtml(st)}</option>`).join('');
  }

  // Guardar en AppState para paginación reactiva
  AppState._allEvaluatedRiskShifts = evaluatedShifts;
  AppState._riskTablePage = AppState._riskTablePage || 1;
  renderRiskTablePage();
}

// ============================================================
// TABLA HISTÓRICA DE RIESGO: Renderizado paginado y filtrado
// ============================================================
const RISK_PAGE_SIZE = 50;

function renderRiskTablePage() {
  const tableRisk = document.getElementById('tableScheduledShiftsRisk');
  if (!tableRisk) return;

  const allEvaluated = AppState._allEvaluatedRiskShifts || [];
  const searchVal = (document.getElementById('riskTableSearch')?.value || '').toLowerCase().trim();
  const alertFilter = document.getElementById('riskAlertFilter')?.value || '';
  const storeFilterVal = document.getElementById('riskStoreFilter')?.value || '';

  // Ordenar por severidad de alerta
  const order = { cancel_unmatched: 1, vacant: 2, high: 3, medium: 4, cancel_with_replacement: 5, replacement: 6, low: 7, excluded: 8, unknown: 9 };
  const sorted = allEvaluated.slice().sort((a, b) => (order[a.risk?.level] || 99) - (order[b.risk?.level] || 99));

  // Aplicar filtros
  const filtered = sorted.filter(s => {
    if (alertFilter && s.risk?.level !== alertFilter) return false;
    if (storeFilterVal && s.store !== storeFilterVal) return false;
    if (searchVal) {
      const haystack = [s.date, s.store, s.weekday, s.pilot, s.phone, s.status, s.risk?.label].join(' ').toLowerCase();
      if (!haystack.includes(searchVal)) return false;
    }
    return true;
  });

  // Guardar en AppState para que las acciones de fila (Suplente / Liberar) operen sobre el turno exacto visualizado
  AppState._currentFilteredRiskShifts = filtered;

  // Paginación
  const totalPages = Math.max(1, Math.ceil(filtered.length / RISK_PAGE_SIZE));
  AppState._riskTablePage = Math.min(AppState._riskTablePage || 1, totalPages);
  const page = AppState._riskTablePage;
  const from = (page - 1) * RISK_PAGE_SIZE;
  const to = from + RISK_PAGE_SIZE;
  const pageItems = filtered.slice(from, to);

  // Actualizar badge y paginación
  const badge = document.getElementById('riskTotalBadge');
  if (badge) badge.innerText = `${filtered.length} de ${allEvaluated.length} turnos`;

  const infoEl = document.getElementById('riskPaginationInfo');
  if (infoEl) {
    infoEl.innerText = filtered.length === 0
      ? 'Sin resultados'
      : `Mostrando ${from + 1} – ${Math.min(to, filtered.length)} de ${filtered.length} turnos`;
  }

  const pgEl = document.getElementById('riskPageNumber');
  if (pgEl) pgEl.innerText = `Pág. ${page} / ${totalPages}`;

  const prevBtn = document.getElementById('riskBtnPrevPage');
  const nextBtn = document.getElementById('riskBtnNextPage');
  if (prevBtn) prevBtn.disabled = page <= 1;
  if (nextBtn) nextBtn.disabled = page >= totalPages;

  if (pageItems.length === 0) {
    tableRisk.innerHTML = `<tr><td colspan="9" style="text-align:center;padding:28px;color:var(--text-muted);">Sin turnos que coincidan con los filtros seleccionados.</td></tr>`;
    return;
  }

  tableRisk.innerHTML = pageItems.map((s, idx) => {
    const isVacant = s.is_vacant;
    const isUnmatched = s.risk?.level === 'cancel_unmatched';
    const isCancelWithRep = s.risk?.level === 'cancel_with_replacement';
    const globalIdx = from + idx;

    const pilotCell = isVacant
      ? `<span style="color:#ff6b6b;font-weight:700;">[SIN ASIGNAR]</span>`
      : `<div class="pilot-name-cell"><span>${escapeHtml(s.pilot || '—')}</span><span class="pilot-meta">${escapeHtml(s.phone || '')}</span></div>`;

    const replacementInfo = isCancelWithRep && s.replacementPilot
      ? `<div style="font-size:0.72rem;color:#10b981;margin-top:3px;">↳ Reemplazo: ${escapeHtml(s.replacementPilot)}</div>`
      : '';

    const accionesCell = `
      <div style="display:flex;gap:4px;align-items:center;flex-wrap:wrap;">
        ${(isVacant || isUnmatched || s.risk?.level === 'high')
          ? `<button class="btn btn-primary btn-sm" onclick="openSuplentesModalForShift(${globalIdx})" title="Buscar suplente">🔍 Suplente</button>`
          : `<button class="btn btn-secondary btn-sm" onclick="openSuplentesModalForShift(${globalIdx})" title="Sugerir suplente">🔍 Sugerir</button>`}
        ${!isVacant ? `<button class="btn btn-secondary btn-sm" style="color:#f87171;padding:4px 6px;" onclick="cancelOrReleaseShift(${globalIdx})" title="Liberar">✕</button>` : ''}
      </div>`;

    return `
      <tr class="${isUnmatched ? 'row-alert-critical' : ''}">
        <td>${s.date || '—'}</td>
        <td>${escapeHtml(s.store || '—')}</td>
        <td>${escapeHtml(s.weekday || '—')}</td>
        <td style="white-space:nowrap;">${fmtMinutes(s.start)} – ${fmtMinutes(s.end_time)}</td>
        <td><span class="pill ${s.pilot_cancel ? 'pill-bad' : s.attended ? 'pill-good' : 'pill-neutral'}" style="font-size:0.72rem;">${escapeHtml(s.status || '—')}</span></td>
        <td>${pilotCell}</td>
        <td><span class="pill ${s.risk?.badgeClass || 'pill-neutral'}">${s.risk?.label || '—'}</span></td>
        <td style="font-size:0.73rem;color:var(--text-muted);max-width:240px;">
          ${s.risk?.description || '—'}
          ${replacementInfo}
        </td>
        <td>${accionesCell}</td>
      </tr>`;
  }).join('');

  restoreTableSort(tableRisk.closest('table'));
}

// Registrar eventos de paginación y filtros de la tabla histórica (inicialización única)

// ============================================================
// DUAL SYNCHRONIZED SCROLLBARS FOR TABLES (v100)
// ============================================================
function initDualScrollbars() {
  const wrappers = document.querySelectorAll('.table-scroll-wrapper');
  wrappers.forEach(wrapper => {
    const top = wrapper.querySelector('.table-scroll-top');
    const bottom = wrapper.querySelector('.table-scroll-bottom');
    const topInner = wrapper.querySelector('.table-scroll-top-inner');
    const table = wrapper.querySelector('table');
    if (!top || !bottom || !table) return;

    const syncWidth = () => {
      // Si la pestaña contenedora está oculta (display:none), offsetWidth es 0, no hacer nada aún
      if (wrapper.offsetParent === null) return;
      if (topInner) {
        const sWidth = table.scrollWidth || table.offsetWidth;
        const cWidth = bottom.clientWidth || bottom.offsetWidth;
        topInner.style.width = sWidth + 'px';
        if (sWidth <= cWidth + 4) {
          top.style.display = 'none';
        } else {
          top.style.display = 'block';
        }
      }
    };

    syncWidth();

    if (!wrapper._scrollSyncAttached) {
      wrapper._scrollSyncAttached = true;
      let isSyncingTop = false;
      let isSyncingBottom = false;

      top.addEventListener('scroll', () => {
        if (!isSyncingTop) {
          isSyncingBottom = true;
          bottom.scrollLeft = top.scrollLeft;
        }
        isSyncingTop = false;
      }, { passive: true });

      bottom.addEventListener('scroll', () => {
        if (!isSyncingBottom) {
          isSyncingTop = true;
          top.scrollLeft = bottom.scrollLeft;
        }
        isSyncingBottom = false;
      }, { passive: true });

      if (window.ResizeObserver) {
        new ResizeObserver(syncWidth).observe(table);
        new ResizeObserver(syncWidth).observe(bottom);
      }
    }
  });
}

function initRiskTableControls() {
  const onFilterChange = () => {
    AppState._riskTablePage = 1;
    renderRiskTablePage();
  };
  document.getElementById('riskTableSearch')?.addEventListener('input', onFilterChange);
  document.getElementById('riskAlertFilter')?.addEventListener('change', onFilterChange);
  document.getElementById('riskStoreFilter')?.addEventListener('change', onFilterChange);
  document.getElementById('riskBtnPrevPage')?.addEventListener('click', () => {
    AppState._riskTablePage = Math.max(1, (AppState._riskTablePage || 1) - 1);
    renderRiskTablePage();
  });
  document.getElementById('riskBtnNextPage')?.addEventListener('click', () => {
    const all = AppState._allEvaluatedRiskShifts || [];
    const total = Math.max(1, Math.ceil(all.length / RISK_PAGE_SIZE));
    AppState._riskTablePage = Math.min(total, (AppState._riskTablePage || 1) + 1);
    renderRiskTablePage();
  });
}

// ============================================================
// MÓDULO 3: ANALÍTICA DE SEMANAS & COMPARATIVO HISTÓRICO
// ============================================================
function renderModulo3Visuals() {
  if (!AppState.mallaShifts || AppState.mallaShifts.length === 0) return;

  const weeks = AppState.availableWeeks.length > 0 ? AppState.availableWeeks : computeAvailableWeeks(AppState.mallaShifts);

  // Determinar la semana seleccionada para la vista detallada
  let selectedWeek = null;
  if (AppState.selectedModulo3Week) {
    selectedWeek = weeks.find(w => w.weekKey === AppState.selectedModulo3Week);
  }
  if (!selectedWeek) {
    // Buscar la semana más reciente que tenga turnos en Malla evaluando con corte de 12:00 PM
    selectedWeek = weeks.find(w => {
      return AppState.mallaShifts.some(s => isDateInRangeWithNoonCut(s.date, w.startDate, w.endDate));
    }) || weeks[0];
    if (selectedWeek) AppState.selectedModulo3Week = selectedWeek.weekKey;
  }

  // Actualizar títulos
  const titleEl = document.getElementById('modulo3WeekTitle');
  const subEl = document.getElementById('modulo3WeekSubtitle');
  const weekSelect = document.getElementById('modulo3WeekSelect');
  const cityVal = document.getElementById('filterCity')?.value || '';

  if (titleEl && selectedWeek) {
    titleEl.innerText = `📊 Métricas Operativas: ${selectedWeek.label}${cityVal ? ' · ' + cityVal : ''}`;
  }
  if (subEl && selectedWeek) {
    subEl.innerText = `Análisis de la operación del ${selectedWeek.startDate} al ${selectedWeek.endDate}`;
  }
  if (weekSelect && selectedWeek && weekSelect.value !== selectedWeek.weekKey) {
    weekSelect.value = selectedWeek.weekKey;
  }

  // Filtrar los turnos de la semana seleccionada respetando el filtro de ciudad/tienda actual con corte de 12:00 PM
  // Importante: Extraer directamente de AppState.mallaShifts para no colisionar con los DatePickers del encabezado
  const city = document.getElementById('filterCity')?.value || '';
  const store = document.getElementById('filterStore')?.value || '';
  const pilotQuery = (document.getElementById('filterPilot')?.value || '').trim().toLowerCase();

  const targetMalla = AppState.mallaShifts.filter(s => {
    if (city && s.city !== city) return false;
    if (store && s.store !== store) return false;
    if (pilotQuery) {
      const matchP = (s.pilot || '').toLowerCase().includes(pilotQuery);
      const matchId = (s.pilot_id || '').toLowerCase().includes(pilotQuery);
      if (!matchP && !matchId) return false;
    }
    return selectedWeek && isDateInRangeWithNoonCut(s.date, selectedWeek.startDate, selectedWeek.endDate);
  });

  const targetProg = AppState.progShifts.filter(s => {
    if (city && s.city !== city) return false;
    if (store && s.store !== store) return false;
    return selectedWeek && isDateInRangeWithNoonCut(s.date, selectedWeek.startDate, selectedWeek.endDate);
  });

  // Renderizar las 9 Tarjetas KPI Oficiales para la semana seleccionada en Módulo 3
  const mod3KpiContainer = document.getElementById('modulo3KpisContainer');
  if (mod3KpiContainer) {
    const kpisMod3 = typeof calculateModulo1Kpis === 'function' ? calculateModulo1Kpis(targetMalla, APP_CONFIG) : null;
    if (kpisMod3) {
      mod3KpiContainer.innerHTML = buildKpisCardsHtml(kpisMod3);
    }
  }

  // 1. Tarjeta KPI: Promedio de turnos asignados por piloto en el periodo (Req 13)
  const isShiftEvaluable = s => (s.evaluable !== undefined ? Boolean(s.evaluable) : (!s.excluded && (s.attended || s.pilot_cancel)));
  const uniquePilotsSet = new Set(targetMalla.filter(s => isShiftEvaluable(s) && s.pilot).map(s => s.pilot));
  const validAssignmentsCount = targetMalla.filter(s => isShiftEvaluable(s) && s.pilot).length;
  const avgShiftsPerPilot = uniquePilotsSet.size > 0 ? (validAssignmentsCount / uniquePilotsSet.size) : null;

  const avgKpiEl = document.getElementById('kpiAvgShiftsPerPilotValue');
  if (avgKpiEl) avgKpiEl.innerText = avgShiftsPerPilot != null ? avgShiftsPerPilot.toFixed(1) : 'N/A';
  const pilKpiEl = document.getElementById('kpiUniquePilotsCount');
  if (pilKpiEl) pilKpiEl.innerText = `${uniquePilotsSet.size} pilotos`;
  const assignKpiEl = document.getElementById('kpiValidAssignmentsCount');
  if (assignKpiEl) assignKpiEl.innerText = `${validAssignmentsCount} asignaciones`;

  // Inicializar los gráficos principales de esa semana
  ChartManager.initCurrentWeekCharts(
    targetMalla,
    targetProg
  );

  // Selector dinámico para Gráfica 5: Desempeño por Ciudad y Tienda (Req 7)
  const citySelect = document.getElementById('chartCitySelect');
  if (citySelect) {
    const currentCityVal = citySelect.value;
    const availableCities = [...new Set(AppState.mallaShifts.map(s => s.city).filter(Boolean))].sort();
    citySelect.innerHTML = '<option value="">Todas las Ciudades</option>' +
      availableCities.map(c => `<option value="${escapeHtml(c)}"${c === currentCityVal ? ' selected' : ''}>${escapeHtml(c)}</option>`).join('');

    if (!citySelect._hasCityListener) {
      citySelect._hasCityListener = true;
      citySelect.addEventListener('change', () => {
        // Filtrar por semana seleccionada Y ciudad/tienda del header para coherencia temporal
        const allMallaForCity = AppState.mallaShifts.filter(s => {
          if (city && s.city !== city) return false;
          if (store && s.store !== store) return false;
          if (selectedWeek && !isDateInRangeWithNoonCut(s.date, selectedWeek.startDate, selectedWeek.endDate)) return false;
          return true;
        });
        ChartManager.renderCityStorePerformanceChart('chartCityStorePerformance', allMallaForCity, citySelect.value);
        renderCityStoreOperationalAnalysis(allMallaForCity, citySelect.value);
      });
    }
  }

  // Renderizar Gráfica 5: Desempeño Operativo por Ciudad y Tienda (Req 7)
  // NOTA: Se filtra por la semana seleccionada (selectedWeek) Y por ciudad/tienda del header.
  // Esto garantiza que solo aparezcan ciudades/tiendas con actividad real en el periodo visible.
  // La corrección de Cali (mallaForCityChart) está preservada: se usa AppState.mallaShifts como base
  // pero ahora se acota al rango de la semana seleccionada para coherencia temporal.
  const mallaForCityChart = AppState.mallaShifts.filter(s => {
    if (city && s.city !== city) return false;
    if (store && s.store !== store) return false;
    // Filtrar por semana seleccionada para que solo aparezcan ciudades activas en ese periodo
    if (selectedWeek && !isDateInRangeWithNoonCut(s.date, selectedWeek.startDate, selectedWeek.endDate)) return false;
    return true;
  });
  ChartManager.renderCityStorePerformanceChart('chartCityStorePerformance', mallaForCityChart, citySelect?.value || '');
  renderCityStoreOperationalAnalysis(mallaForCityChart, citySelect?.value || '');

  // Renderizar Gráfica 6: Comparativo Mes Actual vs. Mes Anterior con corte equivalente (Req 8)
  // Pasamos el período de la semana seleccionada para que el gráfico lo use como currentPeriod
  const comparativePeriod = selectedWeek
    ? { startDate: selectedWeek.startDate, endDate: selectedWeek.endDate }
    : null;
  ChartManager.renderMonthVsPreviousMonthChart('chartMonthVsPreviousMonth', AppState.mallaShifts, comparativePeriod);

  // Guardar en AppState para filtros reactivos
  AppState._currentModulo3TargetShifts = targetMalla;
  const currentTopN = AppState._currentTopPilotsN || 3;
  const currentAlertTopN = AppState._currentAlertTopPilotsN || 3;

  // Calcular estadísticas de cobertura de tiendas una sola vez para reutilizarlas
  const coverageStoreStats = typeof Modulo3IntelligenceEngine !== 'undefined' ? Modulo3IntelligenceEngine.computeStoreCoverageStats(targetMalla) : [];

  // 2. Renderizar Rotación de Flota (Semana, Mes Anterior y Hace 2 Meses)
  renderModulo3FleetRotation(selectedWeek, weeks);

  // 1. Renderizar Tabla de Cobertura, Faltantes y Reemplazos por Punto (Req 2)
  renderModulo3StoreCoverageTable(targetMalla, coverageStoreStats);

  // 2. Renderizar TOPs de Tiendas y Pilotos por Productividad y Asistencia (Req 4 y 5)
  renderModulo3RecognitionRankings(targetMalla, currentTopN);

  // 2.1 Renderizar Alertas Operativas: Tiendas y Pilotos por Mejorar
  renderModulo3AlertRankings(targetMalla, currentAlertTopN);

  // 3. Renderizar Feedback Ejecutivo y Recomendaciones Operativas (Req 6)
  const currentWeekKpis = typeof calculateModulo1Kpis === 'function' ? calculateModulo1Kpis(targetMalla, APP_CONFIG) : null;
  const lastComp = ChartManager._lastMonthVsMonthData;
  renderModulo3ExecutiveFeedback(currentWeekKpis, lastComp?.prevMet?.fullKpis, coverageStoreStats, selectedWeek);


  // ============================================================
  // TENDENCIA HISTÓRICA SEMANA A SEMANA (Visual de Semanas Pasadas)
  // ============================================================
  // Agrupar el dataset por semana para calcular métricas históricas
  const baseShiftsForTrends = AppState.mallaShifts.filter(s => {
    if (city && s.city !== city) return false;
    if (store && s.store !== store) return false;
    return true;
  });

  const weeklyMetrics = [];
  // Tomar TODAS las semanas disponibles ordenadas cronológicamente (desde las más antiguas a las más recientes)
  const recentWeeksChronological = weeks.slice().reverse();

  recentWeeksChronological.forEach(w => {
    const shiftsInWeek = baseShiftsForTrends.filter(s => isDateInRangeWithNoonCut(s.date, w.startDate, w.endDate));
    if (shiftsInWeek.length === 0) return;

    // APLICAR REGLAS OFICIALES DE LAS TARJETAS KPI (reconcileShiftsMatch + Cancelaciones vs Reemplazos + Exclusiones)
    const kpi = calculateModulo1Kpis(shiftsInWeek, APP_CONFIG);
    weeklyMetrics.push({
      weekKey: w.weekKey,
      weekLabel: `Sem ${w.weekNumber}`,
      fullLabel: w.label,
      startDate: w.startDate,
      endDate: w.endDate,
      totalShifts: kpi.asistenciaRequiredCount > 0 ? kpi.asistenciaRequiredCount : shiftsInWeek.length,
      rawTotalShifts: shiftsInWeek.length,
      attendancePct: kpi.asistenciaEffectivenessPct || 0,
      cancellationPct: kpi.cancellationRatePct || 0,
      cancellationGrossPct: kpi.cancellationRatePct || 0,
      cancellationNetRatePct: kpi.cancellationNetRatePct || 0,
      cuposCoveragePct: kpi.cuposCoveragePct || 0,
      cuposCoveredCount: kpi.cuposCoveredCount,
      cuposEvaluatedCount: kpi.cuposEvaluatedCount,
      punctualityPct: kpi.punctualityPct || 0,
      totalPackages: kpi.totalPackages || 0,
      productivity: kpi.fleetProductivityPaqH,
      attendedCount: kpi.asistenciaCoveredCount,
      cancelCount: kpi.penalizedBreakdown ? kpi.penalizedBreakdown.pilotCancel : 0,
      missingCount: kpi.cuposFaltantesTotal || 0
    });
  });

  // Renderizar gráficos de tendencia
  if (weeklyMetrics.length > 0) {
    ChartManager.renderWeeklyTrendChart('chartWeeklyTrend', weeklyMetrics);
    ChartManager.renderWeeklyVolumeChart('chartWeeklyVolume', weeklyMetrics);
  }

  // Renderizar tabla resumen histórico de semanas pasadas
  const tableSummaryEl = document.getElementById('tableWeeklyHistoricalSummary');
  const cityNoteEl = document.getElementById('weeklyTableCityNote');
  if (cityNoteEl) {
    const filterParts = [];
    if (city) filterParts.push(`Ciudad: ${city}`);
    if (store) filterParts.push(`Punto: ${store}`);
    cityNoteEl.innerText = filterParts.length > 0 ? `Filtrado por: ${filterParts.join(' · ')}` : 'Todas las ciudades y puntos';
  }

  if (tableSummaryEl) {
    // Mostrar de la más reciente a la más antigua
    const displayWeeks = weeklyMetrics.slice().reverse();
    if (displayWeeks.length === 0) {
      tableSummaryEl.innerHTML = `<tr><td colspan="10" style="text-align:center;padding:20px;color:var(--text-dim);">No hay registros históricos para esta selección.</td></tr>`;
    } else {
      tableSummaryEl.innerHTML = displayWeeks.map(w => {
        const attColor = w.attendancePct >= 90 ? 'badge-optimo' : (w.attendancePct >= 80 ? 'badge-aceptable' : 'badge-bajo');
        const canColor = w.cancellationPct <= 5 ? 'badge-optimo' : (w.cancellationPct <= 10 ? 'badge-aceptable' : 'badge-bajo');
        const covColor = w.cuposCoveragePct >= 95 ? 'badge-optimo' : (w.cuposCoveragePct >= 85 ? 'badge-aceptable' : 'badge-bajo');
        const isCurrent = AppState.selectedModulo3Week === w.weekKey;

        return `
          <tr style="${isCurrent ? 'background: rgba(139, 92, 246, 0.12);' : ''}">
            <td style="font-weight:700;color:#fff;">
              ${escapeHtml(w.weekLabel)} ${isCurrent ? '<span class="pill pill-primary" style="font-size:0.68rem;">Seleccionada</span>' : ''}
            </td>
            <td style="color:var(--text-muted);font-size:0.78rem;">${w.startDate} al ${w.endDate}</td>
            <td><strong>${fmtNum(w.totalShifts, 0)}</strong> req</td>
            <td><span class="pill ${attColor}">${fmtPct(w.attendancePct)}</span></td>
            <td><span class="pill ${canColor}">${fmtPct(w.cancellationPct)}</span></td>
            <td><span class="pill ${covColor}">${fmtPct(w.cuposCoveragePct)}</span></td>
            <td>${fmtPct(w.punctualityPct)}</td>
            <td><strong>${fmtNum(w.totalPackages, 0)}</strong> paqs</td>
            <td>${w.productivity ? w.productivity.toFixed(2) + ' paq/h' : '—'}</td>
            <td>
              <button class="btn btn-secondary" onclick="selectWeekForAnalysis('${w.weekKey}', '${w.startDate}', '${w.endDate}')"
                style="padding:4px 10px;font-size:0.75rem;">
                🔍 Inspeccionar
              </button>
            </td>
          </tr>
        `;
      }).join('');
      restoreTableSort(tableSummaryEl.closest('table'));
      setTimeout(initDualScrollbars, 50);
    }
  }
}

// Función global para seleccionar semana desde la tabla de semanas pasadas
function selectWeekForAnalysis(weekKey, startDate, endDate) {
  AppState.selectedModulo3Week = weekKey;
  // Actualizar filtro global de fechas para que toda la aplicación responda a esa semana
  if (document.getElementById('filterFrom')) document.getElementById('filterFrom').value = startDate;
  if (document.getElementById('filterTo')) document.getElementById('filterTo').value = endDate;
  if (document.getElementById('filterFromPicker')) document.getElementById('filterFromPicker').value = startDate;
  if (document.getElementById('filterToPicker')) document.getElementById('filterToPicker').value = endDate;
  if (document.getElementById('filterSemana')) {
    document.getElementById('filterSemana').value = `${startDate}:${endDate}`;
  }
  applyFilters();
  renderModulo3Visuals();
}

// ============================================================
// MÓDULO DE RANKINGS DE FLOTA CRÍTICA / BAJO RENDIMIENTO
// Componente 1: Top 5 Peores por Tienda
// Componente 2: Escalafón Global Top 10 con Más Cancelaciones
// Componente 3: Exportación a CSV
// ============================================================
function renderFlotaCriticaModule() {
  const shifts = AppState.filteredMalla;
  if (!shifts || typeof RankingFlotaCriticaEngine === 'undefined') return;

  const stores = RankingFlotaCriticaEngine.getStoresList(shifts);
  const storeSelect = document.getElementById('rankingStoreSelect');

  // Si hay filtro global de tienda activo, usarlo; de lo contrario mantener la selección o la primera tienda
  const globalStore = document.getElementById('filterStore')?.value || '';
  if (globalStore && stores.includes(globalStore)) {
    AppState.selectedRankingStore = globalStore;
  } else if (!AppState.selectedRankingStore || !stores.includes(AppState.selectedRankingStore)) {
    AppState.selectedRankingStore = stores[0] || '';
  }

  if (storeSelect) {
    storeSelect.innerHTML = stores.length > 0
      ? stores.map(s => `<option value="${escapeHtml(s)}" ${s === AppState.selectedRankingStore ? 'selected' : ''}>${escapeHtml(s)}</option>`).join('')
      : '<option value="">Sin tiendas disponibles</option>';
    if (AppState.selectedRankingStore) storeSelect.value = AppState.selectedRankingStore;
  }

  // Mini Tarjetas de Diagnóstico Crítico
  const allPilots = RankingFlotaCriticaEngine.getPilotsSummary(shifts);
  const withCancels = allPilots.filter(p => p.cancels > 0);
  const totalCancels = withCancels.reduce((sum, p) => sum + p.cancels, 0);

  // Calcular la tienda con mayor cantidad de cancelaciones
  const storeCancelsMap = {};
  shifts.forEach(s => {
    const rawSt = (s.status || '').toLowerCase().trim();
    const isExcluded = (
      rawSt.includes('tienda cerrada') ||
      rawSt === 'cerrada' ||
      rawSt.includes('adicional no autoriz') ||
      rawSt.includes('no autorizado') ||
      rawSt.includes('cliente cancela') ||
      rawSt.includes('cancela cliente') ||
      rawSt.includes('adicional cancel') ||
      rawSt.includes('no programado')
    );
    const isPilotCancel = !isExcluded && Boolean(
      s.pilot_cancel ||
      rawSt === 'piloto cancela' ||
      rawSt === 'cancela piloto' ||
      rawSt === 'piloto canceló' ||
      rawSt === 'piloto cancelo' ||
      (rawSt.includes('piloto') && rawSt.includes('cancel'))
    );
    if (isPilotCancel) {
      const st = s.store || 'Sin Tienda';
      storeCancelsMap[st] = (storeCancelsMap[st] || 0) + 1;
    }
  });

  let topStoreName = '—';
  let topStoreMax = 0;
  Object.entries(storeCancelsMap).forEach(([st, count]) => {
    if (count > topStoreMax) {
      topStoreMax = count;
      topStoreName = st;
    }
  });

  const kpiPilotsCountEl = document.getElementById('kpiCriticalPilotsCount');
  const kpiTotalCancelsEl = document.getElementById('kpiCriticalTotalCancels');
  const kpiTopStoreEl = document.getElementById('kpiCriticalTopStore');
  const kpiTopStoreSubEl = document.getElementById('kpiCriticalTopStoreSub');

  if (kpiPilotsCountEl) kpiPilotsCountEl.innerText = fmtNum(withCancels.length, 0);
  if (kpiTotalCancelsEl) kpiTotalCancelsEl.innerText = fmtNum(totalCancels, 0);
  if (kpiTopStoreEl) kpiTopStoreEl.innerText = topStoreName.length > 20 ? topStoreName.substring(0, 19) + '…' : topStoreName;
  if (kpiTopStoreSubEl) kpiTopStoreSubEl.innerText = topStoreMax > 0 ? `${topStoreMax} cancelaciones registradas` : 'Sin cancelaciones';

  // Renderizar componentes
  renderTop3StoresCards();
  renderTop5StoreTable();
  renderTop10GlobalTable();
}

function renderTop3StoresCards() {
  const container = document.getElementById('top3StoresContainer');
  if (!container || typeof RankingFlotaCriticaEngine === 'undefined') return;

  const top3 = RankingFlotaCriticaEngine.getTop3StoresByCancels(AppState.filteredMalla);

  if (top3.length === 0 || top3.every(s => s.cancels === 0)) {
    container.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 24px; color: var(--text-dim); background: var(--bg-card); border-radius: var(--radius-md); border: 1px dashed var(--border-subtle);">
        ✅ No se registraron cancelaciones en ninguna tienda dentro del rango de filtros activo.
      </div>
    `;
    return;
  }

  const medals = ['🥇 Top 1', '🥈 Top 2', '🥉 Top 3'];
  const cardStyles = [
    'border: 1px solid rgba(239, 68, 68, 0.45); background: linear-gradient(180deg, rgba(239, 68, 68, 0.12) 0%, rgba(26, 22, 45, 0.6) 100%);',
    'border: 1px solid rgba(245, 158, 11, 0.4); background: linear-gradient(180deg, rgba(245, 158, 11, 0.10) 0%, rgba(26, 22, 45, 0.6) 100%);',
    'border: 1px solid rgba(139, 92, 246, 0.35); background: linear-gradient(180deg, rgba(139, 92, 246, 0.08) 0%, rgba(26, 22, 45, 0.6) 100%);'
  ];

  container.innerHTML = top3.map((st, idx) => {
    const isSelected = AppState.selectedRankingStore === st.store;
    const badgeMedal = medals[idx] || `#${idx + 1}`;
    const badgeClass = idx === 0 ? 'pill-bad' : (idx === 1 ? 'pill-warn' : 'pill-primary');

    return `
      <div class="section-panel" style="${cardStyles[idx] || ''} margin-bottom: 0; position: relative; padding: 18px;">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 10px;">
          <span class="pill ${badgeClass}" style="font-weight: 800; font-size: 0.78rem;">
            ${badgeMedal}
          </span>
          <span style="font-size: 0.75rem; color: var(--text-muted);">
            Ciudad: <strong style="color: var(--text-main);">${escapeHtml(st.city)}</strong>
          </span>
        </div>

        <h3 style="font-size: 1.15rem; font-weight: 800; color: #fff; margin: 0 0 4px 0;">
          ${escapeHtml(st.store)}
        </h3>

        <div style="display: flex; align-items: baseline; gap: 8px; margin: 12px 0 6px 0;">
          <span style="font-size: 2rem; font-weight: 900; color: var(--color-danger, #ef4444); line-height: 1;">
            ${st.cancels}
          </span>
          <span style="font-size: 0.85rem; color: var(--text-muted); font-weight: 600;">
            cancelaciones registradas
          </span>
        </div>

        <div style="font-size: 0.8rem; color: var(--text-muted); margin-bottom: 12px; line-height: 1.4;">
          ${st.matchedCancels ? `<span style="color:#10b981;">✓ ${st.matchedCancels} cubiertas con reemplazo</span> · ` : ''}
          <span style="color:#ef4444;">⚠ ${st.unmatchedCancels || (st.cancels - (st.matchedCancels || 0))} sin reemplazo</span>
        </div>

        <div style="display: flex; justify-content: space-between; align-items: center; padding-top: 10px; border-top: 1px solid rgba(255,255,255,0.08); font-size: 0.78rem;">
          <div>
            <div style="color: var(--text-muted);">Tasa Cancelación</div>
            <strong style="color: ${st.cancelRatePct >= 10 ? 'var(--color-danger, #ef4444)' : 'var(--color-warning, #f59e0b)'}; font-size: 0.95rem;">
              ${st.cancelRatePct}%
            </strong>
            <span style="color: var(--text-muted); font-size: 0.72rem;">de ${st.totalShifts} turnos</span>
          </div>

          <button class="btn ${isSelected ? 'btn-primary' : 'btn-secondary'}" onclick="auditStoreInTop5(decodeURIComponent('${encodeURIComponent(st.store || '')}'))" style="padding: 6px 12px; font-size: 0.75rem;">
            ${isSelected ? '✓ Tienda Activa' : '🔍 Auditar en Top 5'}
          </button>
        </div>
      </div>
    `;
  }).join('');
}

function auditStoreInTop5(storeName) {
  AppState.selectedRankingStore = storeName;
  const sel = document.getElementById('rankingStoreSelect');
  if (sel) sel.value = storeName;
  renderTop3StoresCards();
  renderTop5StoreTable();

  const top5Sec = document.getElementById('tableTop5Store');
  if (top5Sec) {
    top5Sec.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

function renderTop5StoreTable() {
  const tableBody = document.getElementById('tableTop5Store');
  if (!tableBody) return;

  const currentStore = AppState.selectedRankingStore || document.getElementById('rankingStoreSelect')?.value || '';
  if (!currentStore) {
    tableBody.innerHTML = `<tr><td colspan="9" style="text-align:center;padding:24px;color:var(--text-dim);">Selecciona una tienda para visualizar el Top 5 de pilotos con menor rendimiento.</td></tr>`;
    return;
  }

  const top5 = RankingFlotaCriticaEngine.getTop5ByStore(AppState.filteredMalla, currentStore);

  if (top5.length === 0) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="9" style="text-align:center;padding:24px;color:var(--text-dim);">
          ✅ No se detectaron pilotos críticos con ≥1 turno programado en <strong>${escapeHtml(currentStore)}</strong> dentro del periodo seleccionado.
        </td>
      </tr>
    `;
    return;
  }

  tableBody.innerHTML = top5.map((p, idx) => {
    const pos = idx + 1;
    const posBadge = pos === 1
      ? '<span class="pill pill-bad" style="font-weight:700;">#1 Crítico</span>'
      : `<span style="font-weight:700;color:var(--text-muted);">#${pos}</span>`;

    const prodColor = p.prodPct >= 95 ? 'badge-optimo' : (p.prodPct >= 85 ? 'badge-aceptable' : 'badge-bajo');
    const cancelBadge = p.cancels > 0
      ? `<span class="pill pill-bad" style="font-weight:700;">${p.cancels} canc</span>`
      : `<span style="color:var(--text-muted);">0</span>`;

    const pKey = (p.pilot || '').trim().toLowerCase();
    const llamadoInfo = AppState.llamadosStatus?.[pKey];
    let llamadoBtnBadge = '💬 Llamado';
    let llamadoBtnStyle = 'border-color:rgba(239,68,68,0.4);color:#fca5a5;';
    if (llamadoInfo?.status === 'sent') {
      llamadoBtnBadge = '✅ Enviado';
      llamadoBtnStyle = 'border-color:rgba(16,185,129,0.5);color:#34d399;background:rgba(16,185,129,0.12);';
    } else if (llamadoInfo?.status === 'pending') {
      llamadoBtnBadge = '🟡 Pendiente';
      llamadoBtnStyle = 'border-color:rgba(245,158,11,0.5);color:#fbbf24;background:rgba(245,158,11,0.12);';
    } else if (llamadoInfo?.status === 'not_applicable') {
      llamadoBtnBadge = '⚪ No Aplica';
      llamadoBtnStyle = 'border-color:rgba(148,163,184,0.4);color:#94a3b8;background:rgba(148,163,184,0.10);';
    } else if (llamadoInfo?.status === 'failed') {
      llamadoBtnBadge = '❌ Fallido';
      llamadoBtnStyle = 'border-color:rgba(239,68,68,0.6);color:#ef4444;background:rgba(239,68,68,0.12);';
    }

    return `
      <tr>
        <td style="text-align:center;">${posBadge}</td>
        <td>
          <div style="font-weight:700;color:#fff;">${escapeHtml(p.pilot)}</div>
          <div style="font-size:0.75rem;color:var(--text-muted);">ID: ${escapeHtml(p.pilot_id)} · Tel: ${escapeHtml(p.phone)}</div>
        </td>
        <td><span class="pill pill-neutral">${escapeHtml(currentStore)}</span></td>
        <td style="text-align:center;">${cancelBadge}</td>
        <td style="text-align:center;"><strong>${p.attendedCount}</strong> de ${p.totalShifts}</td>
        <td style="text-align:center;">
          <span class="pill ${prodColor}">${p.prodPct}%</span>
          <div style="font-size:0.72rem;color:var(--text-muted);margin-top:2px;">${p.prodPaqH} paq/h (meta ${p.avgTargetPaqH})</div>
        </td>
        <td style="text-align:center;">
          <div style="font-weight:700;color:${p.riskScore >= 70 ? 'var(--color-danger, #ef4444)' : 'var(--color-warning, #f59e0b)'};">
            ${p.riskScore} / 100
          </div>
        </td>
        <td style="text-align:center;">
          <span class="pill ${p.statusTag.class}">${escapeHtml(p.statusTag.label)}</span>
        </td>
        <td style="text-align:center;">
          <div style="display:flex;gap:4px;justify-content:center;align-items:center;">
            <button class="btn btn-secondary" onclick="viewPilotProfileDirect(decodeURIComponent('${encodeURIComponent(p.pilot || '')}'))" style="padding:4px 8px;font-size:0.75rem;" title="Ver Ficha 360°">
              👤 360°
            </button>
            <button class="btn btn-secondary btn-sm" onclick="openLlamadoModalFromRanking(${idx}, 'store')" style="padding:4px 8px;font-size:0.75rem;${llamadoBtnStyle}" title="Enviar Llamado de Atención por WhatsApp">
              ${llamadoBtnBadge}
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  restoreTableSort(tableBody?.closest('table'));
}

function renderTop10GlobalTable() {
  const tableBody = document.getElementById('tableTop10Global');
  if (!tableBody) return;

  const fleetRanking = RankingFlotaCriticaEngine.getGlobalTop10Cancels(AppState.filteredMalla);

  const subtitleEl = document.getElementById('globalFleetSubtitle');
  if (subtitleEl) {
    subtitleEl.innerText = `Ranking consolidado de toda la flota (${fleetRanking.length} pilotos evaluados con ≥1 turno en el periodo)`;
  }

  if (fleetRanking.length === 0) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="10" style="text-align:center;padding:24px;color:var(--text-dim);">
          ✅ No se encontraron pilotos con al menos 1 turno programado en el periodo filtrado.
        </td>
      </tr>
    `;
    return;
  }

  const medals = ['🥇 #1', '🥈 #2', '🥉 #3'];

  tableBody.innerHTML = fleetRanking.map((p, idx) => {
    const posLabel = idx < 3 ? medals[idx] : `#${idx + 1}`;
    const rankClass = p.cancels >= 3 ? 'pill-bad' : (p.cancels >= 1 ? 'pill-warn' : (p.attendedCount > 0 ? 'pill-good' : 'pill-neutral'));

    const pKey = (p.pilot || '').trim().toLowerCase();
    const llamadoInfo = AppState.llamadosStatus?.[pKey];
    let llamadoBtnBadge = '💬 Llamado';
    let llamadoBtnStyle = 'border-color:rgba(239,68,68,0.4);color:#fca5a5;';
    if (llamadoInfo?.status === 'sent') {
      llamadoBtnBadge = '✅ Enviado';
      llamadoBtnStyle = 'border-color:rgba(16,185,129,0.5);color:#34d399;background:rgba(16,185,129,0.12);';
    } else if (llamadoInfo?.status === 'pending') {
      llamadoBtnBadge = '🟡 Pendiente';
      llamadoBtnStyle = 'border-color:rgba(245,158,11,0.5);color:#fbbf24;background:rgba(245,158,11,0.12);';
    } else if (llamadoInfo?.status === 'not_applicable') {
      llamadoBtnBadge = '⚪ No Aplica';
      llamadoBtnStyle = 'border-color:rgba(148,163,184,0.4);color:#94a3b8;background:rgba(148,163,184,0.10);';
    } else if (llamadoInfo?.status === 'failed') {
      llamadoBtnBadge = '❌ Fallido';
      llamadoBtnStyle = 'border-color:rgba(239,68,68,0.6);color:#ef4444;background:rgba(239,68,68,0.12);';
    }

    return `
      <tr>
        <td style="text-align:center;">
          <span class="pill ${rankClass}" style="font-weight:700;">${posLabel}</span>
        </td>
        <td>
          <div style="font-weight:700;color:#fff;">${escapeHtml(p.pilot)}</div>
          <div style="font-size:0.75rem;color:var(--text-muted);">ID: ${escapeHtml(p.pilot_id)} · Ciudad: ${escapeHtml(p.city)}</div>
        </td>
        <td>
          <div style="font-size:0.8rem;color:var(--text-main);max-width:180px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${escapeHtml(p.storesLabel)}">
            ${escapeHtml(p.storesLabel)}
          </div>
        </td>
        <td style="text-align:center;">
          <span class="pill ${p.cancels > 0 ? 'pill-bad' : 'pill-good'}" style="font-weight:800;font-size:0.85rem;">
            ${p.cancels} cancela${p.cancels === 1 ? 'ción' : 'ciones'}
          </span>
        </td>
        <td style="text-align:center;"><strong>${p.totalShifts}</strong> turnos</td>
        <td style="text-align:center;">
          <span class="pill ${p.cancelImpactPct >= 40 ? 'badge-bajo' : (p.cancelImpactPct > 0 ? 'badge-aceptable' : 'pill-good')}">
            ${p.cancelImpactPct}%
          </span>
        </td>
        <td style="text-align:center;">
          <strong>${p.prodPaqH}</strong> paq/h
          <div style="font-size:0.72rem;color:var(--text-muted);">${p.prodPct}% meta</div>
        </td>
        <td style="text-align:center;">
          <span style="font-weight:700;color:${p.riskScore >= 70 ? 'var(--color-danger, #ef4444)' : (p.riskScore >= 40 ? 'var(--color-warning, #f59e0b)' : 'var(--emerald, #10b981)')};">
            ${p.riskScore}
          </span>
        </td>
        <td style="text-align:center;">
          <span class="pill ${p.suggestedAction.colorClass}" style="font-weight:600;">
            ${escapeHtml(p.suggestedAction.label)}
          </span>
        </td>
        <td style="text-align:center;">
          <div style="display:flex;gap:4px;justify-content:center;align-items:center;">
            <button class="btn btn-secondary" onclick="viewPilotProfileDirect(decodeURIComponent('${encodeURIComponent(p.pilot || '')}'))" style="padding:4px 8px;font-size:0.75rem;" title="Ver Ficha 360°">
              🔍 360°
            </button>
            <button class="btn btn-secondary btn-sm" onclick="openLlamadoModalFromRanking(${idx}, 'global')" style="padding:4px 8px;font-size:0.75rem;${llamadoBtnStyle}" title="Enviar Llamado de Atención por WhatsApp">
              ${llamadoBtnBadge}
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  restoreTableSort(tableBody.closest('table'));
}

function viewPilotProfileDirect(pilotName) {
  switchTab('pilotos');
  selectPilotForProfile(pilotName);
}

function exportCriticalRankingCsv() {
  const shifts = AppState.filteredMalla;
  if (!shifts || typeof RankingFlotaCriticaEngine === 'undefined') return;

  const currentStore = AppState.selectedRankingStore || document.getElementById('rankingStoreSelect')?.value || '';
  const globalTop10 = RankingFlotaCriticaEngine.getGlobalTop10Cancels(shifts);
  const storeTop5 = RankingFlotaCriticaEngine.getTop5ByStore(shifts, currentStore);

  const from = document.getElementById('filterFrom')?.value || 'Inicio';
  const to = document.getElementById('filterTo')?.value || 'Hoy';
  const city = document.getElementById('filterCity')?.value || 'Todas las ciudades';

  let csv = '\uFEFF'; // BOM para que Excel en Windows abra correctamente UTF-8 con acentos
  csv += 'REPORTE OFICIAL DE FLOTA CRITICA Y BAJO RENDIMIENTO - TADA / PIBOX\r\n';
  csv += `Periodo: ${from} al ${to} | Ciudad: ${city} | Filtro minimo: 1 turno programado\r\n`;
  csv += `Generado el: ${new Date().toLocaleString('es-CO')}\r\n\r\n`;

  // SECCION 1: TOP 3 TIENDAS CON MAYOR CANCELACION
  const top3Stores = RankingFlotaCriticaEngine.getTop3StoresByCancels(shifts);
  csv += '--- TOP 3 TIENDAS CON MAYOR CONCENTRACION DE CANCELACIONES ---\r\n';
  csv += 'Posicion,Tienda,Ciudad,Total Cancelaciones,Cancelaciones sin Reemplazo (Faltantes),Cancelaciones Cubiertas con Reemplazo,Total Turnos,Tasa Cancelacion (%)\r\n';
  top3Stores.forEach((st, idx) => {
    csv += `${idx + 1},"${st.store.replace(/"/g, '""')}","${st.city.replace(/"/g, '""')}",${st.cancels},${st.unmatchedCancels},${st.matchedCancels},${st.totalShifts},${st.cancelRatePct}%\r\n`;
  });
  csv += '\r\n';

  // SECCION 2: ESCALAFON GLOBAL DE LA FLOTA (RANKING TOTAL)
  csv += '--- ESCALAFON GLOBAL DE LA FLOTA (RANKING TOTAL) ---\r\n';
  csv += 'Ranking,Piloto,ID,Telefono,Ciudad,Tiendas donde Opera,Total Cancelaciones,Turnos Programados,% Cancelacion,Prod Real (paq/h),% Productividad vs Meta,Score Riesgo,Accion Sugerida\r\n';

  if (globalTop10.length === 0) {
    csv += 'No se registraron pilotos con cancelaciones (minimo 1 turno programado) en el periodo filtrado.\r\n';
  } else {
    globalTop10.forEach((p, idx) => {
      const storesEscaped = `"${p.storesLabel.replace(/"/g, '""')}"`;
      const pilotEscaped = `"${p.pilot.replace(/"/g, '""')}"`;
      csv += `${idx + 1},${pilotEscaped},${p.pilot_id},${p.phone},${p.city},${storesEscaped},${p.cancels},${p.totalShifts},${p.cancelImpactPct}%,${p.prodPaqH},${p.prodPct}%,${p.riskScore},"${p.suggestedAction.label}"\r\n`;
    });
  }

  csv += '\r\n';

  // SECCION 3: TOP 5 PEORES POR TIENDA
  csv += `--- TOP 5 PEORES PILOTOS POR TIENDA: ${currentStore || 'Sin Tienda'} ---\r\n`;
  csv += 'Posicion,Piloto,ID,Telefono,Tienda,N Cancelaciones,Turnos Realizados,% Productividad vs Meta,Prod Real (paq/h),Score Riesgo,Status Operativo\r\n';

  if (storeTop5.length === 0) {
    csv += `No se encontraron pilotos con suficiente historial (minimo 1 turno) en la tienda ${currentStore}.\r\n`;
  } else {
    storeTop5.forEach((p, idx) => {
      const pilotEscaped = `"${p.pilot.replace(/"/g, '""')}"`;
      csv += `${idx + 1},${pilotEscaped},${p.pilot_id},${p.phone},${currentStore},${p.cancels},${p.attendedCount},${p.prodPct}%,${p.prodPaqH},${p.riskScore},"${p.statusTag.label}"\r\n`;
    });
  }

  // Descarga automática en el navegador
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStr = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `Reporte_Flota_Critica_TaDa_${dateStr}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ============================================================
// MODAL DE SUPLENTES (POOL DE DISPONIBLES CON 3 CRITERIOS)
// ============================================================
function setupSuplentesModal() {
  const modal = document.getElementById('modalSuplentes');
  const btnClose = document.getElementById('btnCloseSuplentes');
  if (btnClose) btnClose.addEventListener('click', () => modal.classList.remove('active'));
}

function openSuplentesModalForShift(shiftIndex) {
  // Buscar primero en la lista actualmente filtrada y renderizada en pantalla
  let shift = null;
  if (AppState._currentFilteredRiskShifts && AppState._currentFilteredRiskShifts[shiftIndex]) {
    shift = AppState._currentFilteredRiskShifts[shiftIndex];
  } else if (AppState._allEvaluatedRiskShifts && AppState._allEvaluatedRiskShifts[shiftIndex]) {
    shift = AppState._allEvaluatedRiskShifts[shiftIndex];
  } else if (AppState.progShifts && AppState.progShifts[shiftIndex]) {
    shift = AppState.progShifts[shiftIndex];
  }

  if (!shift) {
    console.warn('[TaDa] Turno no encontrado para índice de suplente:', shiftIndex);
    return;
  }

  renderSuplentesList(shift);
}

function openSuplentesModalForStore(storeName) {
  const shift = AppState.progShifts.find(s => s.store === storeName && s.is_vacant) ||
                AppState.progShifts.find(s => s.store === storeName) ||
                { store: storeName, city: '', weekday: 'Sabado', start: 540 };
  renderSuplentesList(shift);
}

function renderSuplentesList(targetShift) {
  AppState.targetShiftForSuplente = targetShift;
  const modal = document.getElementById('modalSuplentes');
  const titleEl = document.getElementById('suplentesModalTitle');
  const listEl = document.getElementById('suplentesListContainer');

  const startFormatted = typeof fmtMinutes === 'function' ? fmtMinutes(targetShift.start) : (targetShift.start || '');
  const endFormatted = typeof fmtMinutes === 'function' ? fmtMinutes(targetShift.end_time || (targetShift.start + 480)) : '';
  const dateFormatted = targetShift.date ? (typeof parseHybridDate === 'function' ? parseHybridDate(targetShift.date) : targetShift.date) : '';

  if (titleEl) {
    titleEl.innerHTML = `
      Sugerencias de Suplente para: <strong>${escapeHtml(targetShift.store || 'Tienda')}</strong> (${escapeHtml(targetShift.city || '')})<br>
      <span style="font-size:0.8rem;color:var(--text-muted);">${escapeHtml(targetShift.weekday || '')} ${dateFormatted} · Franja: <strong>${startFormatted} – ${endFormatted}</strong></span>
    `;
  }

  // Aplicar motor con validación estricta de día y franja libre y ordenamiento por mejor asistencia
  const candidates = CoverageEngine.suggestReplacements(
    targetShift,
    AppState.mallaShifts,
    AppState.progShifts
  );

  if (!listEl) return;

  if (candidates.length === 0) {
    listEl.innerHTML = `
      <div style="text-align:center;padding:32px;color:var(--text-dim);">
        <div style="font-size:1.8rem;margin-bottom:8px;">⚠️</div>
        <div style="font-size:0.95rem;font-weight:700;color:#fff;">No se encontraron suplentes disponibles</div>
        <div style="font-size:0.8rem;color:var(--text-muted);margin-top:4px;">
          Todos los pilotos activos en ${escapeHtml(targetShift.city || 'esta ciudad')} ya tienen turnos programados en esta fecha o no alcanzan el umbral de asistencia mínima requerida (≥80%).
        </div>
      </div>`;
  } else {
    listEl.innerHTML = candidates.map((c, i) => {
      const cleanPhone = (c.phone || '').replace(/\D/g, '');
      const waLink = cleanPhone ? `https://wa.me/57${cleanPhone}?text=Hola%20${encodeURIComponent(c.name)},%20te%20escribimos%20de%20operaciones%20TaDa/Pibox%20para%20confirmar%20tu%20disponibilidad%20el%20turno%20en%20${encodeURIComponent(targetShift.store)}%20(${encodeURIComponent(dateFormatted)}%20${encodeURIComponent(startFormatted)})` : null;
      const safeName = escapeHtml(c.name).replace(/'/g, "\\'");
      const safeId = escapeHtml(c.pilot_id || '').replace(/'/g, "\\'");
      const safeTel = escapeHtml(c.phone || '').replace(/'/g, "\\'");
      const isTop1 = i === 0;

      return `
        <div class="suplente-card" style="border: 1px solid ${isTop1 ? 'rgba(16, 185, 129, 0.4)' : 'rgba(139, 92, 246, 0.22)'}; border-radius: var(--radius-md); padding: 14px; margin-bottom: 12px; background: ${isTop1 ? 'rgba(16, 185, 129, 0.05)' : 'rgba(20, 24, 54, 0.7)'}; display: flex; justify-content: space-between; align-items: center; gap: 14px; flex-wrap: wrap;">
          <div style="flex: 1; min-width: 220px;">
            <div style="font-weight:700;color:#fff;font-size:0.95rem;display:flex;align-items:center;gap:8px;">
              <span>${isTop1 ? '⭐ ' : ''}${escapeHtml(c.name)}</span>
              ${c.pilot_id ? `<span style="font-size:0.7rem;color:var(--text-dim);font-weight:normal;">(ID: ${escapeHtml(c.pilot_id)})</span>` : ''}
              <span class="pill pill-good" style="font-size:0.68rem;padding:2px 8px;">${c.globalAssistPct}% Asistencia</span>
            </div>
            <div class="suplente-meta" style="display:flex;gap:10px;flex-wrap:wrap;font-size:0.77rem;color:var(--text-muted);margin-top:4px;">
              <span>🛡️ <strong>${c.attendedShifts}</strong> turnos asistidos de ${c.evaluableCount}</span>
              <span>🏪 ${escapeHtml(c.storeInfo)}</span>
              <span>📅 ${escapeHtml(c.dayInfo)}</span>
            </div>
            <div style="font-size:0.73rem;color:${c.sameDayStatus.includes('🟢') ? '#10b981' : '#fbbf24'};margin-top:4px;font-weight:600;">
              ${c.sameDayStatus}
            </div>
          </div>
          <div style="text-align:right;display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <div style="text-align:right;margin-right:4px;">
              <div style="font-size:1.18rem;font-weight:800;color:#10b981;">${c.fitScore} pts</div>
              <div style="font-size:0.68rem;color:var(--text-dim);">Afinidad Operativa</div>
            </div>
            ${waLink ? `<a href="${waLink}" target="_blank" class="btn btn-whatsapp btn-sm" title="Contactar por WhatsApp">💬 WhatsApp</a>` : ''}
            <button type="button" class="btn btn-primary btn-sm" onclick="assignCandidateToShift('${safeName}', '${safeId}', '${safeTel}')" title="Asignar a este conductor para cubrir el turno">
              ✅ Asignar
            </button>
          </div>
        </div>
      `;
    }).join('');
  }

  if (modal) modal.classList.add('active');
}

/**
 * Confirma la asignación de un piloto al turno objetivo con validación final en tiempo real
 */
async function assignCandidateToShift(pilotName, pilotId, phone) {
  const targetShift = AppState.targetShiftForSuplente;
  if (!targetShift) {
    alert('No se encontró el turno objetivo para asignar.');
    return;
  }

  // Validación final obligatoria antes de confirmar asignación
  const validation = CoverageEngine.validatePilotAvailability(
    { name: pilotName, pilot_id: pilotId },
    targetShift,
    AppState.progShifts,
    AppState.mallaShifts
  );

  if (!validation.available) {
    alert(`⚠️ Asignación Rechazada por Conflicto:\n\n${validation.reason}\n\nEl sistema ha protegido la programación para evitar asignaciones incompatibles o simultáneas.`);
    return;
  }

  // Aplicar asignación al objeto actual
  targetShift.pilot = pilotName;
  targetShift.pilot_id = pilotId || targetShift.pilot_id || '';
  targetShift.phone = phone || targetShift.phone || '';
  targetShift.is_vacant = false;
  targetShift.status = 'Reemplazo';

  // Sincronizar también con el turno correspondiente en AppState.progShifts
  if (AppState.progShifts) {
    const origShift = AppState.progShifts.find(ps =>
      ps === targetShift ||
      (ps.store === targetShift.store &&
       ps.date === targetShift.date &&
       ps.start === targetShift.start &&
       (ps.pilot === targetShift.pilot || ps.is_vacant || ps.status === targetShift.status))
    );
    if (origShift) {
      origShift.pilot = pilotName;
      origShift.pilot_id = pilotId || origShift.pilot_id || '';
      origShift.phone = phone || origShift.phone || '';
      origShift.is_vacant = false;
      origShift.status = 'Reemplazo';
    }
  }

  // Persistir en IndexedDB local
  try {
    if (typeof TaDaDB !== 'undefined' && TaDaDB.saveProgramacionShifts) {
      await TaDaDB.saveProgramacionShifts(AppState.progShifts);
    }
  } catch(e) {
    console.warn('[TaDa] Error persistiendo turno asignado en DB:', e);
  }

  // Refrescar indicadores y vistas
  renderModulo2Coverage();
  renderKpis();
  updateTabBadges();

  // Cerrar modal
  const modal = document.getElementById('modalSuplentes');
  if (modal) modal.classList.remove('active');

  const startFmt = typeof fmtMinutes === 'function' ? fmtMinutes(targetShift.start) : targetShift.start;
  alert(`✅ Asignación Exitosa:\n\n${pilotName} ha sido asignado como suplente para ${targetShift.store} (${startFmt}).`);
}

/**
 * Libera o cancela la asignación de un turno programado, actualizando la disponibilidad del conductor
 */
async function cancelOrReleaseShift(shiftIndex) {
  let shift = null;
  if (AppState._currentFilteredRiskShifts && AppState._currentFilteredRiskShifts[shiftIndex]) {
    shift = AppState._currentFilteredRiskShifts[shiftIndex];
  } else if (AppState._allEvaluatedRiskShifts && AppState._allEvaluatedRiskShifts[shiftIndex]) {
    shift = AppState._allEvaluatedRiskShifts[shiftIndex];
  } else if (AppState.progShifts && AppState.progShifts[shiftIndex]) {
    shift = AppState.progShifts[shiftIndex];
  }

  if (!shift) return;

  const confirmMsg = confirm(`¿Deseas liberar la asignación de ${shift.pilot} en ${shift.store}?\n\nEl turno quedará marcado como vacante y el conductor quedará disponible inmediatamente para otras asignaciones sin cruce.`);
  if (!confirmMsg) return;

  shift.status = 'Piloto Cancela';
  shift.is_vacant = true;
  shift.pilot = '[SIN ASIGNAR]';

  // Sincronizar en AppState.progShifts
  if (AppState.progShifts) {
    const origShift = AppState.progShifts.find(ps =>
      ps === shift ||
      (ps.store === shift.store && ps.date === shift.date && ps.start === shift.start)
    );
    if (origShift) {
      origShift.status = 'Piloto Cancela';
      origShift.is_vacant = true;
      origShift.pilot = '[SIN ASIGNAR]';
    }
  }

  try {
    if (typeof TaDaDB !== 'undefined' && TaDaDB.saveProgramacionShifts) {
      await TaDaDB.saveProgramacionShifts(AppState.progShifts);
    }
  } catch(e) {
    console.warn('[TaDa] Error persistiendo liberación en DB:', e);
  }

  renderModulo2Coverage();
  renderKpis();
  updateTabBadges();
}

// ============================================================
// MODAL: LLAMADO DE ATENCIÓN VÍA WHATSAPP (Flota Crítica)
// ============================================================
let _currentLlamadoData = null;

function openLlamadoModal(pilotData, type = 'cancelaciones') {
  if (!pilotData) return;
  _currentLlamadoData = { ...pilotData, type };

  const modal = document.getElementById('modalLlamadoAtencion');
  if (!modal) return;

  // Determinar semana evaluada para la plantilla de manera estrictamente sincronizada con los filtros activos
  let semanaEvaluada = '';
  const filterSemanaVal = document.getElementById('filterSemana')?.value || '';
  const fromVal = document.getElementById('filterFrom')?.value || '';
  const toVal = document.getElementById('filterTo')?.value || '';

  // 1. Prioridad: filtro de semana global explícito (ej: '2026-10-26:2026-11-01')
  if (filterSemanaVal && filterSemanaVal.includes(':')) {
    const [s, e] = filterSemanaVal.split(':');
    if (s && e) semanaEvaluada = `${s} al ${e}`;
  }

  // 2. Prioridad: selector de fechas manual (Desde / Hasta)
  if (!semanaEvaluada && fromVal && toVal) {
    semanaEvaluada = `${fromVal} al ${toVal}`;
  }

  // 3. Prioridad: semana seleccionada en Módulo 3
  if (!semanaEvaluada && AppState.selectedModulo3Week && AppState.availableWeeks) {
    const w = AppState.availableWeeks.find(wk => wk.weekKey === AppState.selectedModulo3Week);
    if (w) semanaEvaluada = `${w.startDate} al ${w.endDate}`;
  }

  // 4. Fallback de cortesía si no hay filtro de fechas
  if (!semanaEvaluada) {
    semanaEvaluada = 'recientemente evaluada';
  }

  const pilotName = pilotData.pilot || pilotData.name || 'Conductor';
  const stores = pilotData.storesLabel || pilotData.store || 'Tienda asignada';

  // Construir mensaje oficial según motivo
  let msg = '';
  if (type === 'cancelaciones') {
    msg = `⚠️ ¡Aviso importante!\n\n` +
      `Hola, *${pilotName}* 👋\n\n` +
      `Al revisar la semana *${semanaEvaluada}*, evidenciamos varias cancelaciones de turnos programados.\n\n` +
      `Es importante que, cuando aceptes un turno, tengas la seguridad de poder asistir, ya que la programación se realiza con anticipación y las cancelaciones de último momento generan inconvenientes para la tienda y la operación.\n\n` +
      `📌 Actualmente estamos realizando un seguimiento semanal a las cancelaciones y a la productividad de los pilotos. Si acumulas tres avisos, se validará tu situación con la tienda antes de realizar nuevas asignaciones.\n\n` +
      `Agradecemos tu compromiso y responsabilidad con los turnos programados. 🏍️🟪`;
  } else {
    const prodPaqH = pilotData.prodPaqH != null ? pilotData.prodPaqH : '0.00';
    const prodPct = pilotData.prodPct != null ? pilotData.prodPct : '0';
    const target = pilotData.avgTargetPaqH != null ? pilotData.avgTargetPaqH : '1.50';

    msg = `📊 Seguimiento Operativo - Productividad\n\n` +
      `Hola, *${pilotName}* 👋\n\n` +
      `Al revisar tu desempeño durante la semana *${semanaEvaluada}*, observamos que tu productividad promedio fue de *${prodPaqH} paq/h*, alcanzando un *${prodPct}%* respecto a la meta establecida (*${target} paq/h*).\n\n` +
      `Te escribimos con el fin de acompañarte y entender si has presentado algún inconveniente en ruta o en tienda para ayudarte a alcanzar la meta operativa. Tu labor es clave para garantizar el nivel de servicio a nuestros clientes.\n\n` +
      `📌 Actualmente realizamos seguimiento semanal a los indicadores operativos. Te invitamos a reforzar el ritmo de entregas en tus próximos turnos programados.\n\n` +
      `¡Contamos con tu compromiso y dedicación! 🏍️📦`;
  }

  // Guardar en _currentLlamadoData todos los datos estructurados para el registro histórico
  _currentLlamadoData.semana = semanaEvaluada;
  _currentLlamadoData.pilotName = pilotName;
  _currentLlamadoData.stores = stores;
  _currentLlamadoData.city = pilotData.city || '—';
  _currentLlamadoData.pilotId = pilotData.pilot_id || '—';
  _currentLlamadoData.generatedMessage = msg;

  // Llenar campos en el modal
  const nameEl = document.getElementById('llamadoPilotName');
  if (nameEl) nameEl.innerText = pilotName;

  const phoneEl = document.getElementById('llamadoPilotPhone');
  if (phoneEl) phoneEl.innerText = pilotData.phone ? pilotData.phone : 'Sin teléfono registrado';

  const storeEl = document.getElementById('llamadoPilotStore');
  if (storeEl) storeEl.innerText = stores;

  const badgeEl = document.getElementById('llamadoTipoBadge');
  if (badgeEl) {
    badgeEl.innerHTML = type === 'cancelaciones'
      ? `<span class="pill pill-bad" style="font-weight:700;font-size:0.8rem;">⚠️ Motivo: Cancelaciones Reiteradas</span>`
      : `<span class="pill pill-warn" style="font-weight:700;font-size:0.8rem;">📊 Motivo: Baja Productividad (Bajo Meta)</span>`;
  }

  const previewEl = document.getElementById('llamadoMensajePreview');
  if (previewEl) previewEl.value = msg;

  // Actualizar operador actual en la barra de confirmación
  const opNameEl = document.getElementById('llamadoOperadorName');
  if (opNameEl && typeof LlamadosSyncService !== 'undefined') {
    opNameEl.innerText = LlamadosSyncService.getCurrentUser();
  }

  // Restablecer valores de inputs de confirmación
  const selectEstado = document.getElementById('llamadoSelectEstado');
  if (selectEstado) selectEstado.value = 'sent';
  const inputNotas = document.getElementById('llamadoInputNotas');
  if (inputNotas) inputNotas.value = '';

  modal.style.display = 'flex';
}

function closeLlamadoModal() {
  const modal = document.getElementById('modalLlamadoAtencion');
  if (modal) modal.style.display = 'none';
  const confirmBar = document.getElementById('llamadoConfirmBar');
  if (confirmBar) confirmBar.style.display = 'none';
  _currentLlamadoData = null;
}

function abrirWhatsAppLlamado() {
  if (!_currentLlamadoData) return;
  let rawPhone = (_currentLlamadoData.phone || '').replace(/\D/g, '');
  if (rawPhone.length === 10 && rawPhone.startsWith('3')) {
    rawPhone = '57' + rawPhone;
  }
  const previewEl = document.getElementById('llamadoMensajePreview');
  const msg = previewEl ? previewEl.value : '';

  if (!rawPhone) {
    alert('⚠️ Este piloto no cuenta con un número de teléfono válido registrado en la base de datos. Puedes copiar el mensaje y contactarlo manualmente.');
    return;
  }

  // OPTIMIZACIÓN DIRECTA A WHATSAPP WEB:
  // 1. Apuntar directamente a web.whatsapp.com/send para saltarse la pantalla intermedia de api.whatsapp.com/send
  // 2. Reutilizar el target 'tada_whatsapp_web' para que no abra múltiples pestañas nuevas en cada piloto
  const directWebUrl = `https://web.whatsapp.com/send?phone=${rawPhone}&text=${encodeURIComponent(msg)}`;
  
  // Abrir o reusar la pestaña de WhatsApp Web existente
  window.open(directWebUrl, 'tada_whatsapp_web');

  // Mostrar inmediatamente la barra de confirmación interactiva en el modal
  const confirmBar = document.getElementById('llamadoConfirmBar');
  if (confirmBar) {
    confirmBar.style.display = 'flex';
  }
}

/**
 * Guarda la gestión en la Base de Datos Centralizada / IndexedDB con trazabilidad completa
 */
async function guardarGestionLlamado() {
  if (!_currentLlamadoData) return;

  const selectEstado = document.getElementById('llamadoSelectEstado');
  const inputNotas = document.getElementById('llamadoInputNotas');
  const previewEl = document.getElementById('llamadoMensajePreview');

  const status = selectEstado ? selectEstado.value : 'sent';
  const notes = inputNotas ? inputNotas.value.trim() : '';
  const message = previewEl ? previewEl.value : (_currentLlamadoData.generatedMessage || '');

  try {
    if (typeof LlamadosSyncService !== 'undefined') {
      await LlamadosSyncService.registerLlamado({
        pilot: _currentLlamadoData.pilotName || _currentLlamadoData.pilot,
        pilotId: _currentLlamadoData.pilotId || _currentLlamadoData.pilot_id,
        phone: _currentLlamadoData.phone,
        city: _currentLlamadoData.city,
        store: _currentLlamadoData.stores || _currentLlamadoData.store,
        semana: _currentLlamadoData.semana,
        type: _currentLlamadoData.type,
        message,
        status,
        notes
      });
    }

    // Refrescar las tablas del módulo crítico para reflejar el nuevo estado visual
    renderTop5StoreTable();
    renderTop10GlobalTable();

    // Notificación discreta
    const statusLabels = {
      'sent': '✅ Mensaje registrado como Enviado',
      'pending': '🟡 Registrado como Pendiente de Envío',
      'not_applicable': '⚪ Registrado como No Aplica / Justificado',
      'failed': '❌ Registrado como Fallido'
    };
    alert(statusLabels[status] || 'Registro guardado exitosamente en base de datos.');

    // Cerrar el modal
    closeLlamadoModal();
  } catch (err) {
    console.error('Error guardando llamado de atención:', err);
    alert('Ocurrió un error guardando el registro: ' + err.message);
  }
}

function copiarMensajeLlamado() {
  const previewEl = document.getElementById('llamadoMensajePreview');
  const msg = previewEl ? previewEl.value : '';
  if (!msg) return;

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(msg).then(() => {
      alert('📋 ¡Mensaje copiado al portapapeles exitosamente!');
    }).catch(() => {
      prompt('Copia manualmente este mensaje:', msg);
    });
  } else {
    prompt('Copia manualmente este mensaje:', msg);
  }
}

function openLlamadoModalFromRanking(index, source) {
  const shifts = AppState.filteredMalla;
  let pilot = null;

  if (source === 'store') {
    const currentStore = AppState.selectedRankingStore || document.getElementById('rankingStoreSelect')?.value || '';
    const top5 = RankingFlotaCriticaEngine.getTop5ByStore(shifts, currentStore);
    pilot = top5[index];
  } else if (source === 'global') {
    const top10 = RankingFlotaCriticaEngine.getGlobalTop10Cancels(shifts);
    pilot = top10[index];
  }

  if (!pilot) {
    alert('No se pudo encontrar el piloto seleccionado.');
    return;
  }

  const type = (pilot.cancels && pilot.cancels > 0) ? 'cancelaciones' : 'productividad';
  openLlamadoModal(pilot, type);
}

// ============================================================
// BITÁCORA Y HISTORIAL CENTRALIZADO DE LLAMADOS DE ATENCIÓN
// ============================================================

async function openLlamadosHistoryModal() {
  const modal = document.getElementById('modalLlamadosHistory');
  if (!modal) return;

  // Actualizar indicador de Supabase / Local
  const dbTypeBadge = document.getElementById('historyStorageTypeBadge');
  const syncBadge = document.getElementById('historySyncStatusBadge');
  if (typeof LlamadosSyncService !== 'undefined') {
    if (LlamadosSyncService.isSupabaseConfigured()) {
      if (dbTypeBadge) dbTypeBadge.innerText = '☁️ Supabase Cloud (Centralizado)';
      if (syncBadge) {
        syncBadge.innerText = '☁️ Nube Activa';
        syncBadge.className = 'pill pill-good';
      }
    } else {
      if (dbTypeBadge) dbTypeBadge.innerText = '💾 IndexedDB (Local en este navegador)';
      if (syncBadge) {
        syncBadge.innerText = '💾 Almacenamiento Local';
        syncBadge.className = 'pill pill-warn';
      }
    }

    // Cargar datos sincronizados
    await LlamadosSyncService.loadAll();
  }

  // Poblar el selector de semanas únicas presentes en el historial
  populateHistorySemanaFilter();

  // Renderizar la tabla de registros
  renderLlamadosHistoryTable();

  modal.style.display = 'flex';
}

function closeLlamadosHistoryModal() {
  const modal = document.getElementById('modalLlamadosHistory');
  if (modal) modal.style.display = 'none';
}

function populateHistorySemanaFilter() {
  const select = document.getElementById('historyFilterSemana');
  if (!select || typeof LlamadosSyncService === 'undefined') return;

  const currentVal = select.value;
  const semanas = [...new Set(LlamadosSyncService.records.map(r => r.semana).filter(Boolean))].sort();

  select.innerHTML = '<option value="">Todas las semanas</option>' +
    semanas.map(s => `<option value="${escapeHtml(s)}"${s === currentVal ? ' selected' : ''}>${escapeHtml(s)}</option>`).join('');
}

function renderLlamadosHistoryTable() {
  const tbody = document.getElementById('tableLlamadosHistoryBody');
  const countEl = document.getElementById('historyCountSummary');
  if (!tbody || typeof LlamadosSyncService === 'undefined') return;

  const query = document.getElementById('historySearchQuery')?.value || '';
  const semana = document.getElementById('historyFilterSemana')?.value || '';
  const status = document.getElementById('historyFilterStatus')?.value || '';
  const motivo = document.getElementById('historyFilterMotivo')?.value || '';

  const records = LlamadosSyncService.filterRecords({ query, semana, status, motivo });

  if (countEl) {
    countEl.innerText = `Total de registros: ${records.length} (de ${LlamadosSyncService.records.length} en base de datos)`;
  }

  if (records.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="8" style="text-align:center; padding:32px; color:var(--text-dim);">
          No se encontraron registros de llamados de atención para los filtros seleccionados.
        </td>
      </tr>
    `;
    return;
  }

  const statusBadge = (st) => {
    switch (st) {
      case 'sent':
        return '<span class="pill pill-good" style="font-weight:700;">✅ Enviado</span>';
      case 'pending':
        return '<span class="pill pill-warn" style="font-weight:700;">🟡 Pendiente</span>';
      case 'not_applicable':
        return '<span class="pill pill-neutral" style="font-weight:700;">⚪ No Aplica</span>';
      case 'failed':
        return '<span class="pill pill-bad" style="font-weight:700;">❌ Fallido</span>';
      default:
        return `<span class="pill pill-neutral">${escapeHtml(st)}</span>`;
    }
  };

  tbody.innerHTML = records.map(r => {
    const dateFormatted = r.timestamp ? new Date(r.timestamp).toLocaleString('es-CO', {
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit'
    }) : '—';

    return `
      <tr>
        <td style="white-space:nowrap; color:var(--text-muted); font-size:0.75rem;">${dateFormatted}</td>
        <td>
          <div style="font-weight:700; color:#fff;">${escapeHtml(r.pilotName)}</div>
          <div style="font-size:0.72rem; color:var(--text-muted);">ID: ${escapeHtml(r.pilotId)} · Tel: ${escapeHtml(r.phone)}</div>
        </td>
        <td>
          <div style="font-weight:600; color:var(--text-main);">${escapeHtml(r.city)}</div>
          <div style="font-size:0.72rem; color:var(--text-muted); max-width:140px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${escapeHtml(r.store)}">${escapeHtml(r.store)}</div>
        </td>
        <td><span class="pill pill-neutral" style="font-size:0.75rem;">${escapeHtml(r.semana)}</span></td>
        <td>
          ${r.type === 'cancelaciones'
            ? '<span class="pill pill-bad" style="font-size:0.72rem;">⚠️ Cancelaciones</span>'
            : '<span class="pill pill-warn" style="font-size:0.72rem;">📊 Productividad</span>'
          }
        </td>
        <td style="text-align:center;">${statusBadge(r.status)}</td>
        <td>
          <div style="font-weight:600; color:#fff;">${escapeHtml(r.user)}</div>
          ${r.notes ? `<div style="font-size:0.72rem; color:var(--text-dim); max-width:140px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${escapeHtml(r.notes)}">Obs: ${escapeHtml(r.notes)}</div>` : ''}
        </td>
        <td style="text-align:center;">
          <div style="display:flex; gap:4px; justify-content:center;">
            <button onclick="verDetalleLlamado('${r.id}')" class="btn btn-secondary btn-sm" style="padding:3px 8px; font-size:0.72rem;" title="Ver mensaje y detalles completos">
              👁️ Ver
            </button>
            <button onclick="cambiarEstadoLlamadoDirecto('${r.id}')" class="btn btn-secondary btn-sm" style="padding:3px 6px; font-size:0.72rem;" title="Cambiar estado de gestión">
              ⚙️
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function verDetalleLlamado(id) {
  if (typeof LlamadosSyncService === 'undefined') return;
  const record = LlamadosSyncService.records.find(r => r.id === id);
  if (!record) return;

  const contentEl = document.getElementById('llamadoDetailContent');
  if (!contentEl) return;

  const dateFormatted = record.timestamp ? new Date(record.timestamp).toLocaleString('es-CO') : '—';

  contentEl.innerHTML = `
    <div style="background:rgba(255,255,255,0.04); padding:12px 16px; border-radius:10px; border:1px solid rgba(255,255,255,0.08); display:grid; grid-template-columns:1fr 1fr; gap:10px;">
      <div><span style="color:var(--text-muted);">Piloto:</span> <strong style="color:#fff;">${escapeHtml(record.pilotName)}</strong></div>
      <div><span style="color:var(--text-muted);">Cédula/ID:</span> <strong style="color:#fff;">${escapeHtml(record.pilotId)}</strong></div>
      <div><span style="color:var(--text-muted);">Ciudad / Tienda:</span> ${escapeHtml(record.city)} · ${escapeHtml(record.store)}</div>
      <div><span style="color:var(--text-muted);">Teléfono:</span> ${escapeHtml(record.phone)}</div>
      <div><span style="color:var(--text-muted);">Semana Operativa:</span> <strong>${escapeHtml(record.semana)}</strong></div>
      <div><span style="color:var(--text-muted);">Responsable:</span> <strong style="color:var(--violet);">${escapeHtml(record.user)}</strong></div>
      <div><span style="color:var(--text-muted);">Fecha y Hora:</span> ${dateFormatted}</div>
      <div><span style="color:var(--text-muted);">Identificador Único:</span> <code style="font-size:0.75rem; color:#93c5fd;">${record.id}</code></div>
    </div>

    <div>
      <div style="font-weight:700; color:var(--text-muted); margin-bottom:6px; text-transform:uppercase; font-size:0.75rem;">Mensaje Enviado al Piloto:</div>
      <textarea readonly style="width:100%; min-height:160px; background:rgba(0,0,0,0.35); border:1px solid rgba(255,255,255,0.1); border-radius:8px; padding:10px; font-size:0.8rem; color:#e2e8f0; line-height:1.5;">${escapeHtml(record.message)}</textarea>
    </div>

    ${record.notes ? `
      <div>
        <div style="font-weight:700; color:var(--text-muted); margin-bottom:4px; font-size:0.75rem;">Notas u Observaciones del Coordinador:</div>
        <div style="background:rgba(245,158,11,0.08); border:1px solid rgba(245,158,11,0.25); border-radius:8px; padding:10px 14px; color:#fde68a;">${escapeHtml(record.notes)}</div>
      </div>
    ` : ''}

    <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:8px;">
      <button onclick="closeLlamadoDetailModal()" class="btn btn-secondary">Cerrar</button>
    </div>
  `;

  document.getElementById('modalLlamadoDetail').style.display = 'flex';
}

function closeLlamadoDetailModal() {
  const modal = document.getElementById('modalLlamadoDetail');
  if (modal) modal.style.display = 'none';
}

async function cambiarEstadoLlamadoDirecto(id) {
  if (typeof LlamadosSyncService === 'undefined') return;
  const record = LlamadosSyncService.records.find(r => r.id === id);
  if (!record) return;

  const nuevo = prompt(
    `Cambiar estado para ${record.pilotName}:\n\n` +
    `Escribe una de las siguientes opciones:\n` +
    `1 = Enviado\n` +
    `2 = Pendiente\n` +
    `3 = No Aplica\n` +
    `4 = Fallido\n\n` +
    `Estado actual: ${record.status}`,
    '1'
  );

  if (!nuevo) return;

  const map = {
    '1': 'sent', 'enviado': 'sent',
    '2': 'pending', 'pendiente': 'pending',
    '3': 'not_applicable', 'no aplica': 'not_applicable',
    '4': 'failed', 'fallido': 'failed'
  };

  const statusKey = map[nuevo.trim().toLowerCase()];
  if (!statusKey) {
    alert('Opción no válida.');
    return;
  }

  const notas = prompt('Observación para este cambio de estado (opcional):', record.notes || '');

  await LlamadosSyncService.updateStatus(id, statusKey, notas);
  renderLlamadosHistoryTable();
  renderTop5StoreTable();
  renderTop10GlobalTable();
}

function exportarHistorialLlamadosCsv() {
  if (typeof LlamadosSyncService === 'undefined' || LlamadosSyncService.records.length === 0) {
    alert('No hay registros en la bitácora para exportar.');
    return;
  }

  const headers = [
    'ID Registro',
    'Fecha y Hora',
    'Piloto',
    'Cédula / ID',
    'Teléfono',
    'Ciudad',
    'Tienda',
    'Semana Operativa',
    'Motivo',
    'Estado',
    'Usuario Responsable',
    'Notas',
    'Mensaje'
  ];

  const rows = LlamadosSyncService.records.map(r => [
    `"${r.id}"`,
    `"${r.timestamp || ''}"`,
    `"${(r.pilotName || '').replace(/"/g, '""')}"`,
    `"${(r.pilotId || '').replace(/"/g, '""')}"`,
    `"${r.phone || ''}"`,
    `"${r.city || ''}"`,
    `"${(r.store || '').replace(/"/g, '""')}"`,
    `"${(r.semana || '').replace(/"/g, '""')}"`,
    `"${r.type || ''}"`,
    `"${r.status || ''}"`,
    `"${(r.user || '').replace(/"/g, '""')}"`,
    `"${(r.notes || '').replace(/"/g, '""')}"`,
    `"${(r.message || '').replace(/"/g, '""').replace(/\n/g, ' ')}"`
  ].join(','));

  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const filename = `Bitacora_Llamados_Atencion_${new Date().toISOString().substring(0, 10)}.csv`;

  downloadBlob(blob, filename);
}

// ============================================================
// FICHA 360° DEL PILOTO
// ============================================================
function selectPilotForProfile(pilotIdentifier) {
  if (!pilotIdentifier) return;
  const cleanId = String(pilotIdentifier).trim().toLowerCase();
  let pilotData = AppState.pilotsList.find(p =>
    (p.pilot && p.pilot.toLowerCase() === cleanId) ||
    (p.pilot_id && p.pilot_id.toLowerCase() === cleanId)
  );

  // Fallback si no está en AppState.pilotsList: buscar directamente en AppState.mallaShifts
  if (!pilotData && AppState.mallaShifts && AppState.mallaShifts.length > 0) {
    const matchedShifts = AppState.mallaShifts.filter(s =>
      (s.pilot && s.pilot.toLowerCase() === cleanId) ||
      (s.pilot_id && s.pilot_id.toLowerCase() === cleanId)
    );
    if (matchedShifts.length > 0) {
      matchedShifts.forEach(s => {
        if (s.evaluable === undefined || s.attended === undefined || s.pilot_cancel === undefined) {
          const cls = typeof classifyShiftStatus === 'function' ? classifyShiftStatus(s.status) : null;
          if (cls) {
            if (s.evaluable === undefined) s.evaluable = cls.evaluable;
            if (s.attended === undefined) s.attended = cls.attended;
            if (s.pilot_cancel === undefined) s.pilot_cancel = cls.pilotCancel;
            if (s.excluded === undefined) s.excluded = cls.excluded;
          }
        }
      });
      const metrics = aggregateShiftMetrics(matchedShifts, APP_CONFIG);
      const reliability = calculateReliabilityScore(metrics, APP_CONFIG);
      const first = matchedShifts[0] || {};
      pilotData = {
        pilot: first.pilot || pilotIdentifier,
        pilot_id: first.pilot_id || '—',
        phone: first.phone || '—',
        city: first.city || '—',
        mainStore: first.store || '—',
        shifts: matchedShifts,
        metrics,
        reliability,
        recommendation: reliability
      };
      AppState.pilotsList.push(pilotData);
    }
  }

  if (!pilotData) return;

  AppState.selectedPilot = pilotData;

  // Si el score viene nulo pero el piloto tiene turnos registrados, reevaluar con normalización
  if ((!pilotData.reliability || pilotData.reliability.score == null) && pilotData.shifts && pilotData.shifts.length > 0) {
    pilotData.shifts.forEach(s => {
      if (s.evaluable === undefined || s.attended === undefined || s.pilot_cancel === undefined) {
        const cls = typeof classifyShiftStatus === 'function' ? classifyShiftStatus(s.status) : null;
        if (cls) {
          if (s.evaluable === undefined) s.evaluable = cls.evaluable;
          if (s.attended === undefined) s.attended = cls.attended;
          if (s.pilot_cancel === undefined) s.pilot_cancel = cls.pilotCancel;
          if (s.excluded === undefined) s.excluded = cls.excluded;
        }
      }
    });
    pilotData.metrics = aggregateShiftMetrics(pilotData.shifts, APP_CONFIG);
    pilotData.reliability = calculateReliabilityScore(pilotData.metrics, APP_CONFIG);
    pilotData.recommendation = pilotData.reliability;
  }

  const nameEl = document.getElementById('profilePilotName');
  const metaEl = document.getElementById('profilePilotMeta');
  const avatarEl = document.getElementById('profileAvatarLetter');
  const scoreEl = document.getElementById('profileScoreValue');
  const recBadgeEl = document.getElementById('profileRecBadge');
  const recDescEl = document.getElementById('profileRecDesc');

  if (nameEl) nameEl.innerText = pilotData.pilot;
  if (metaEl) metaEl.innerText = `ID: ${pilotData.pilot_id} · Tel: ${pilotData.phone} · Ciudad: ${pilotData.city} · Tienda: ${pilotData.mainStore}`;
  if (avatarEl) avatarEl.innerText = (pilotData.pilot || 'P').charAt(0).toUpperCase();

  const score = pilotData.reliability.score != null ? pilotData.reliability.score : '—';
  if (scoreEl) scoreEl.innerHTML = `${score} <span>/100</span>`;

  if (recBadgeEl) {
    recBadgeEl.className = `pill ${pilotData.recommendation.badgeClass}`;
    recBadgeEl.innerText = pilotData.recommendation.badge;
  }
  if (recDescEl) recDescEl.innerText = pilotData.recommendation.description;

  const sub = pilotData.reliability.subscores || {};
  const updateF = (idS, idB, val, detail) => {
    const sEl = document.getElementById(idS);
    const bEl = document.getElementById(idB);
    if (sEl) {
      if (val != null) {
        sEl.innerHTML = `${val}/100 <span style="font-size:0.75rem;color:var(--text-muted);font-weight:600;margin-left:4px;">(${detail})</span>`;
      } else {
        sEl.innerText = '—';
      }
    }
    if (bEl) bEl.style.width = `${val || 0}%`;
  };

  const m = pilotData.metrics || {};
  const prodText = m.productivity != null ? `${m.productivity.toFixed(1)} paq/h` : 'Promedio';
  const attText = m.attendancePct != null ? `${m.attendancePct.toFixed(1)}% asist.` : `${sub.attendance || 0}% asist.`;
  const canText = m.cancellationPct != null ? `${m.cancellationPct.toFixed(1)}% canc.` : `${m.pilotCancelCount || 0} canc.`;
  const punctText = m.punctualityPct != null ? `${m.punctualityPct.toFixed(1)}% punt.` : '100% punt.';
  const slaText = m.avgSla35 != null ? `${m.avgSla35.toFixed(1)}% SLA` : 'Neutral (85%)';

  updateF('factorScoreProd', 'factorBarProd', sub.productivity, prodText);
  updateF('factorScoreAssist', 'factorBarAssist', sub.attendance, attText);
  updateF('factorScoreCancel', 'factorBarCancel', sub.cancellation, canText);
  updateF('factorScorePunct', 'factorBarPunct', sub.punctuality, punctText);
  updateF('factorScoreSla', 'factorBarSla', sub.sla, slaText);

  // Historial de turnos con correlación al periodo filtrado
  const historyBody = document.getElementById('profileShiftHistory');
  if (historyBody) {
    const filteredSet = new Set(AppState.filteredMalla || []);
    const sorted = pilotData.shifts.slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    historyBody.innerHTML = sorted.map(s => {
      const evalP = s.productivity_eval || evaluateProductivityMatch(s.packages, s.target_productivity);
      const isCurrentFilterPeriod = filteredSet.has(s);
      const contextBadge = s.low_demand
        ? '<span class="pill pill-warn">⚠ Baja demanda</span>'
        : (isCurrentFilterPeriod ? '<span class="pill pill-primary" title="Turno incluido en el filtro activo del encabezado">📅 Periodo activo</span>' : '<span class="pill pill-neutral">Histórico</span>');

      return `
        <tr ${isCurrentFilterPeriod ? 'style="background: rgba(139, 92, 246, 0.05);"' : ''}>
          <td>${s.date || '—'}</td>
          <td>${escapeHtml(s.store || '—')}</td>
          <td><span class="pill ${s.pilot_cancel ? 'pill-bad' : s.attended ? 'pill-good' : 'pill-neutral'}">${escapeHtml(s.status || '—')}</span></td>
          <td>${fmtMinutes(s.start)}</td>
          <td>${fmtMinutes(s.arrival)}</td>
          <td><strong>${fmtNum(s.packages, 0)}</strong></td>
          <td>${s.target_productivity ? s.target_productivity + ' paqs' : '—'}</td>
          <td><span class="pill ${evalP.badgeClass}">${evalP.label}</span></td>
          <td>${contextBadge}</td>
        </tr>
      `;
    }).join('');
    restoreTableSort(historyBody.closest('table'));
    setTimeout(initDualScrollbars, 50);
  }

  if (AppState.activeTab !== 'pilotos') {
    switchTab('pilotos');
  }
}

function handlePilotSearchTypeahead(query) {
  const dropdown = document.getElementById('profileSearchDropdown');
  if (!dropdown) return;
  const q = query.trim().toLowerCase();
  if (!q) { dropdown.style.display = 'none'; return; }

  const matches = AppState.pilotsList
    .filter(p => p.pilot.toLowerCase().includes(q) || p.pilot_id.toLowerCase().includes(q))
    .slice(0, 8);

  if (matches.length === 0) {
    dropdown.innerHTML = `<div style="padding:12px;color:var(--text-dim);">No se encontraron pilotos.</div>`;
    dropdown.style.display = 'block';
    return;
  }

  dropdown.innerHTML = matches.map(p => `
    <div style="padding:10px 14px;cursor:pointer;border-bottom:1px solid rgba(255,255,255,0.05);" onclick="selectPilotForProfile(decodeURIComponent('${encodeURIComponent(p.pilot || '')}')); document.getElementById('profileSearchDropdown').style.display='none';">
      <div style="font-weight:600;color:#fff;">${escapeHtml(p.pilot)}</div>
      <div style="font-size:11px;color:var(--text-muted);">${escapeHtml(p.pilot_id)} · ${escapeHtml(p.city)} · Confiabilidad: ${p.reliability.score ?? '—'}/100</div>
    </div>
  `).join('');
  dropdown.style.display = 'block';
}

// Modal de Configuración
function setupConfigModal() {
  const modal = document.getElementById('modalConfig');
  document.getElementById('btnCloseConfig')?.addEventListener('click', () => modal.classList.remove('active'));
  document.getElementById('btnResetConfig')?.addEventListener('click', () => {
    APP_CONFIG = { ...DEFAULT_CONFIG, weights: { ...DEFAULT_CONFIG.weights } };
    populateConfigForm();
  });
  document.getElementById('btnSaveConfig')?.addEventListener('click', () => {
    const wProd = parseInt(document.getElementById('cfgWeightProd')?.value, 10) || 0;
    const wAssist = parseInt(document.getElementById('cfgWeightAssist')?.value, 10) || 0;
    const wCancel = parseInt(document.getElementById('cfgWeightCancel')?.value, 10) || 0;
    const wPunct = parseInt(document.getElementById('cfgWeightPunct')?.value, 10) || 0;
    const wSla = parseInt(document.getElementById('cfgWeightSla')?.value, 10) || 0;

    if ((wProd + wAssist + wCancel + wPunct + wSla) !== 100) {
      alert(`La suma de ponderaciones debe ser exactamente 100%. Actualmente es: ${wProd + wAssist + wCancel + wPunct + wSla}%`);
      return;
    }

    APP_CONFIG.weights = { productivity: wProd, attendance: wAssist, cancellation: wCancel, punctuality: wPunct, sla35: wSla };
    APP_CONFIG.attendanceGreen = parseFloat(document.getElementById('cfgAttGreen')?.value) || 95;
    APP_CONFIG.attendanceYellow = parseFloat(document.getElementById('cfgAttYellow')?.value) || 90;
    APP_CONFIG.cancellationGreen = parseFloat(document.getElementById('cfgCanGreen')?.value) || 5;
    APP_CONFIG.cancellationYellow = parseFloat(document.getElementById('cfgCanYellow')?.value) || 10;
    APP_CONFIG.riskCancelThreshold = parseFloat(document.getElementById('cfgRiskThreshold')?.value) || 10;

    // Umbrales calibrables de Productividad por Turno (Match Compuesto)
    APP_CONFIG.prodThresholdProductive = parseFloat(document.getElementById('cfgProdProductive')?.value) || 95.0;
    APP_CONFIG.prodThresholdAcceptable = parseFloat(document.getElementById('cfgProdAcceptable')?.value) || 90.0;
    APP_CONFIG.prodThresholdLow = parseFloat(document.getElementById('cfgProdLow')?.value) || 75.0;

    // Configuración de Supabase y Operador
    APP_CONFIG.supabaseUrl = (document.getElementById('cfgSupabaseUrl')?.value || '').trim();
    APP_CONFIG.supabaseKey = (document.getElementById('cfgSupabaseKey')?.value || '').trim();
    const currentUser = (document.getElementById('cfgCurrentUser')?.value || '').trim();
    if (currentUser && typeof LlamadosSyncService !== 'undefined') {
      LlamadosSyncService.setCurrentUser(currentUser);
    }

    saveConfig(APP_CONFIG);
    modal.classList.remove('active');
    
    // Si se configuró Supabase, intentar sincronizar de inmediato
    if (typeof LlamadosSyncService !== 'undefined') {
      LlamadosSyncService.loadAll().then(() => {
        renderTop5StoreTable();
        renderTop10GlobalTable();
      });
    }

    applyFilters();
  });
}

function openConfigModal() {
  populateConfigForm();
  document.getElementById('modalConfig')?.classList.add('active');
}

function populateConfigForm() {
  const w = APP_CONFIG.weights || DEFAULT_CONFIG.weights;
  if (document.getElementById('cfgWeightProd')) document.getElementById('cfgWeightProd').value = w.productivity;
  if (document.getElementById('cfgWeightAssist')) document.getElementById('cfgWeightAssist').value = w.attendance;
  if (document.getElementById('cfgWeightCancel')) document.getElementById('cfgWeightCancel').value = w.cancellation;
  if (document.getElementById('cfgWeightPunct')) document.getElementById('cfgWeightPunct').value = w.punctuality;
  if (document.getElementById('cfgWeightSla')) document.getElementById('cfgWeightSla').value = w.sla35;
  if (document.getElementById('cfgAttGreen')) document.getElementById('cfgAttGreen').value = APP_CONFIG.attendanceGreen;
  if (document.getElementById('cfgAttYellow')) document.getElementById('cfgAttYellow').value = APP_CONFIG.attendanceYellow;
  if (document.getElementById('cfgCanGreen')) document.getElementById('cfgCanGreen').value = APP_CONFIG.cancellationGreen;
  if (document.getElementById('cfgCanYellow')) document.getElementById('cfgCanYellow').value = APP_CONFIG.cancellationYellow;
  if (document.getElementById('cfgRiskThreshold')) document.getElementById('cfgRiskThreshold').value = APP_CONFIG.riskCancelThreshold || 10;

  // Cargar umbrales de productividad
  if (document.getElementById('cfgProdProductive')) document.getElementById('cfgProdProductive').value = APP_CONFIG.prodThresholdProductive ?? 95.0;
  if (document.getElementById('cfgProdAcceptable')) document.getElementById('cfgProdAcceptable').value = APP_CONFIG.prodThresholdAcceptable ?? 90.0;
  if (document.getElementById('cfgProdLow')) document.getElementById('cfgProdLow').value = APP_CONFIG.prodThresholdLow ?? 75.0;

  // Cargar configuración de Supabase y Operador
  if (document.getElementById('cfgSupabaseUrl')) document.getElementById('cfgSupabaseUrl').value = APP_CONFIG.supabaseUrl || '';
  if (document.getElementById('cfgSupabaseKey')) document.getElementById('cfgSupabaseKey').value = APP_CONFIG.supabaseKey || '';
  if (document.getElementById('cfgCurrentUser')) {
    document.getElementById('cfgCurrentUser').value = (typeof LlamadosSyncService !== 'undefined') ? LlamadosSyncService.getCurrentUser() : '';
  }
}

// Exportación CSV General (header)
function exportToCsv() {
  exportProductividadCsv();
}

// ============================================================
// MOTOR DE EXPORTACIÓN DINÁMICA INTELIGENTE v16
// Contextual · UTF-8 BOM · Nomenclatura dinámica · Sin HTML
// ============================================================

function buildDynamicFilename(prefix, extension = 'csv') {
  const city    = document.getElementById('filterCity')?.value;
  const store   = document.getElementById('filterStore')?.value;
  const semana  = document.getElementById('filterSemana');
  const semanaIdx = semana?.selectedIndex;
  const semanaOpt = semana?.options[semanaIdx];
  let weekPart = '';
  if (semanaOpt?.value) {
    const match = semanaOpt.text.match(/Sem\s*(\d+)/i);
    if (match) weekPart = `_Sem${match[1]}`;
  }
  const storePart = store ? `_${store.replace(/[^a-zA-Z0-9À-ɏ]/g, '').substring(0, 20)}` : '';
  const cityPart  = city  ? `_${city.replace(/\s+/g, '')}` : '';
  const datePart  = new Date().toISOString().slice(0, 10);
  return `${prefix}${weekPart}${cityPart}${storePart}_${datePart}.${extension}`;
}

function stripHtml(str) {
  return String(str ?? '').replace(/<[^>]*>/g, '').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#039;/g,"'").trim();
}

function buildCsvBlob(headerRow, dataRows) {
  const lines = [headerRow.join(','), ...dataRows];
  return new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a   = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// Exportar Módulo 1: Productividad (solo registros visibles / filtrados)
function exportProductividadCsv() {
  // Determinar qué filas están visibles (puede haber filtro in-table)
  const tbody = document.getElementById('tableMallaProductividad');
  let rows = AppState.filteredMalla;

  // Aplicar exclusiones por defecto igual que renderMallaProductivityTable
  const defaultExclusions = new Set(['piloto cancela','cancela piloto','piloto canceló','adicional cancela','adicional cancelado','tienda cerrada','cliente cancela','no programado']);
  if (AppState.selectedStatuses?.length > 0) {
    const targetSet = new Set(AppState.selectedStatuses.map(s => normalizeKeyStr(s)));
    rows = rows.filter(r => targetSet.has(normalizeKeyStr(r.status)));
  } else {
    rows = rows.filter(r => { const st = (r.status || '').trim(); return st && !defaultExclusions.has(st.toLowerCase()); });
  }

  // Aplicar búsqueda in-table si hay texto activo
  const q = document.getElementById('mallaTableSearch')?.value?.trim().toLowerCase();
  if (q) rows = rows.filter(r => [r.date,r.weekday,r.pilot,r.pilot_id,r.store,r.status,r.city].join(' ').toLowerCase().includes(q));

  const sorted = rows.slice().sort((a,b) => (b.date||'').localeCompare(a.date||''));

  const headers = ['Fecha','Día','Piloto','ID','Telefono','Ciudad','Punto / Tienda','Inicio','Estado','Paquetes Reales','Meta Paquetes','Evaluacion','% Productividad vs Meta'];
  const dataRows = sorted.map(r => {
    const evalP = r.productivity_eval || evaluateProductivityMatch(r.packages, r.target_productivity, APP_CONFIG);
    return [
      `"${r.date || ''}"`,
      `"${stripHtml(r.weekday || '')}"`,
      `"${(r.pilot || '').replace(/"/g,'""')}"`,
      `"${r.pilot_id || ''}"`,
      `"${r.phone || ''}"`,
      `"${r.city || ''}"`,
      `"${(r.store || '').replace(/"/g,'""')}"`,
      fmtMinutes(r.start),
      `"${stripHtml(r.status || '')}"`,
      r.packages ?? 0,
      r.target_productivity ?? '',
      `"${stripHtml(evalP.label)}"`,
      evalP.ratioPct != null ? evalP.ratioPct + '%' : ''
    ].join(',');
  });

  const filename = buildDynamicFilename('Reporte_Productividad');
  downloadBlob(buildCsvBlob(headers, dataRows), filename);
}

// Exportar Módulo 2: Cobertura (registros visibles por tienda)
function exportCoberturaCsv() {
  const coverage = AppState.coverageAnalysis;
  if (!coverage || !coverage.stores) return;

  // Filtrar si hay búsqueda in-table activa
  const q = document.getElementById('coberturaTableSearch')?.value?.trim().toLowerCase();
  let stores = coverage.stores;
  if (q) stores = stores.filter(st => `${st.store} ${st.city}`.toLowerCase().includes(q));

  const headers = ['Tienda / Punto','Ciudad','Cupos Requeridos','Asignados','Cupos Faltantes','% Cobertura','Estado'];
  const dataRows = stores.map(st => {
    const calculatedMissing = Math.max(0, (st.total || 0) - (st.assigned || 0));
    const vacantCount = Math.max(st.vacant || 0, calculatedMissing);
    return [
      `"${(st.store || '').replace(/"/g,'""')}"`,
      `"${st.city || ''}"`,
      st.total,
      st.assigned,
      vacantCount,
      `${st.coveragePct}%`,
      `"${vacantCount > 0 ? 'Requiere Cobertura' : 'Cubierto'}"`
    ].join(',');
  });

  const filename = buildDynamicFilename('Reporte_Cobertura');
  downloadBlob(buildCsvBlob(headers, dataRows), filename);
}

// Exportar Componente 1: Auditoría de la Tienda Seleccionada (Top 5)
function exportAuditoriaTiendaCsv() {
  const currentStore = AppState.selectedRankingStore || document.getElementById('rankingStoreSelect')?.value || '';
  if (!currentStore) return;

  const top5 = RankingFlotaCriticaEngine.getTop5ByStore(AppState.filteredMalla, currentStore);

  // Filtro in-table si hay texto
  const q = document.getElementById('flotaTableSearch')?.value?.trim().toLowerCase();
  let rows = top5;
  if (q) rows = rows.filter(p => `${p.pilot} ${p.pilot_id}`.toLowerCase().includes(q));

  const headers = ['Posicion','Piloto','ID','Telefono','Tienda','N° Cancelaciones','Turnos Realizados','% Productividad vs Meta','Prod Real (paq/h)','Score Riesgo','Status Operativo'];
  const dataRows = rows.map((p, idx) => [
    idx + 1,
    `"${(p.pilot || '').replace(/"/g,'""')}"`,
    `"${p.pilot_id || ''}"`,
    `"${p.phone || ''}"`,
    `"${currentStore.replace(/"/g,'""')}"`,
    p.cancels,
    p.attendedCount,
    `${p.prodPct}%`,
    p.prodPaqH,
    p.riskScore,
    `"${stripHtml(p.statusTag?.label || '')}"` 
  ].join(','));

  const storeSafe = currentStore.replace(/[^a-zA-Z0-9\u00C0-\u024F]/g, '').substring(0, 20);
  const datePart  = new Date().toISOString().slice(0, 10);
  const filename  = `Auditoria_Tienda_${storeSafe}_${datePart}.csv`;
  downloadBlob(buildCsvBlob(headers, dataRows), filename);
}

// Exportar Componente 2: Escalafón Global de la Flota (Ranking Total en CSV)
function exportEscalafonGlobalCsv() {
  const shifts = AppState.filteredMalla;
  if (!shifts || typeof RankingFlotaCriticaEngine === 'undefined') return;

  const fleetRanking = RankingFlotaCriticaEngine.getGlobalTop10Cancels(shifts);
  if (!fleetRanking || fleetRanking.length === 0) {
    alert('No se encontraron pilotos con al menos 1 turno programado en el periodo filtrado.');
    return;
  }

  // Filtrar si hay búsqueda in-table activa en el escalafón
  const q = document.getElementById('escalafonTableSearch')?.value?.trim().toLowerCase();
  let rows = fleetRanking;
  if (q) rows = rows.filter(p => `${p.pilot} ${p.pilot_id} ${p.city} ${p.storesLabel}`.toLowerCase().includes(q));

  const headers = [
    'Ranking',
    'Piloto',
    'ID Piloto',
    'Telefono',
    'Ciudad',
    'Tiendas donde Opera',
    'Total Cancelaciones',
    'Turnos Programados',
    '% Cancelacion',
    'Prod Real (paq/h)',
    '% Productividad vs Meta',
    'Score Riesgo',
    'Accion Sugerida'
  ];

  const dataRows = rows.map((p, idx) => [
    idx + 1,
    `"${(p.pilot || '').replace(/"/g, '""')}"`,
    `"${p.pilot_id || ''}"`,
    `"${p.phone || ''}"`,
    `"${p.city || ''}"`,
    `"${(p.storesLabel || '').replace(/"/g, '""')}"`,
    p.cancels,
    p.totalShifts,
    `${p.cancelImpactPct}%`,
    p.prodPaqH,
    `${p.prodPct}%`,
    p.riskScore,
    `"${stripHtml(p.suggestedAction?.label || '')}"`
  ].join(','));

  const filename = buildDynamicFilename('Escalafon_Global_Flota');
  downloadBlob(buildCsvBlob(headers, dataRows), filename);
}

document.addEventListener('DOMContentLoaded', initApp);

// ============================================================
// AUTO-REFRESH: Actualización automática cada 60 segundos
// ============================================================
// Requisitos implementados:
//  ✅ Actualiza cada 60 segundos sin recargar la página
//  ✅ No reinicia los filtros del usuario
//  ✅ No ejecuta múltiples procesos simultáneos (guard de concurrencia)
//  ✅ No duplica registros (syncAll reemplaza datos en IndexedDB)
//  ✅ Manejo de error: si la fuente falla, mantiene los datos en memoria
//  ✅ Muestra discreta de la última hora de actualización exitosa
// ============================================================
let _autoRefreshTimer = null;
let _autoRefreshRunning = false;
let _autoRefreshFailCount = 0; // Fallos consecutivos para backoff exponencial

async function autoRefreshTick() {
  // Guard de concurrencia: si ya hay una sincronización en curso, no lanzar otra
  if (_autoRefreshRunning) {
    console.log('[AutoRefresh] Sincronización en curso, se omite este ciclo.');
    return;
  }
  _autoRefreshRunning = true;

  try {
    // Capturar el estado actual de los filtros para restaurarlos después
    const prevCity   = document.getElementById('filterCity')?.value  || '';
    const prevStore  = document.getElementById('filterStore')?.value || '';
    const prevFrom   = document.getElementById('filterFrom')?.value  || '';
    const prevTo     = document.getElementById('filterTo')?.value    || '';
    const prevPilot  = document.getElementById('filterPilot')?.value || '';
    const prevDemand = document.getElementById('filterDemand')?.value || '';
    const prevSemana = document.getElementById('filterSemana')?.value || '';
    const prevDays   = AppState.selectedDays ? [...AppState.selectedDays] : [];
    const prevTimes  = AppState.selectedStartTimes ? [...AppState.selectedStartTimes] : [];
    const prevStats  = AppState.selectedStatuses ? [...AppState.selectedStatuses] : [];
    const prevMod3Week = AppState.selectedModulo3Week;

    // Intentar sincronizar con Google Sheets
    const result = await SheetsService.syncAll(null); // sin callback de progreso visible

    // Actualizar datos en memoria
    AppState.mallaShifts = result.mallaShifts;
    AppState.progShifts  = result.progShifts;
    AppState.temporal    = sanitizeTemporalWindow(result.temporal);

    // Restaurar filtros del usuario (no reiniciar)
    const setVal = (id, v) => { const el = document.getElementById(id); if (el && v) el.value = v; };
    setVal('filterCity',   prevCity);
    setVal('filterStore',  prevStore);
    setVal('filterFrom',   prevFrom);
    setVal('filterTo',     prevTo);
    setVal('filterPilot',  prevPilot);
    setVal('filterDemand', prevDemand);
    setVal('filterSemana', prevSemana);
    if (prevDays.length)  { AppState.selectedDays = prevDays;  multiSelectDia?.setSelected(prevDays); }
    if (prevTimes.length) { AppState.selectedStartTimes = prevTimes; multiSelectInicio?.setSelected(prevTimes); }
    if (prevStats.length) { AppState.selectedStatuses = prevStats; multiSelectEstado?.setSelected(prevStats); }
    if (prevMod3Week) AppState.selectedModulo3Week = prevMod3Week;

    // Re-renderizar sin resetear filtros
    updateTemporalBanner();
    populateFilterOptions();
    applyFilters();

    // Mostrar hora de última actualización exitosa
    const now = new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    // Reset contador de fallos tras exito
    if (_autoRefreshFailCount >= 3) startAutoRefresh(60000); // restaurar intervalo normal
    _autoRefreshFailCount = 0;
    updateSyncStatus(`🔄 Auto-actualizado · ${now} (${AppState.mallaShifts.length} turnos)`);

  } catch (err) {
    // Si falla la sincronizacion, conservar datos locales en memoria sin interrumpir al usuario
    _autoRefreshFailCount++;
    console.warn(`[AutoRefresh] Fallo #${_autoRefreshFailCount} · Datos locales conservados:`, err.message);
    const now = new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    if (_autoRefreshFailCount >= 3) {
      updateSyncStatus(`⚠️ Sin conexión a la fuente · Datos locales activos · Reintentando en 5 min`);
      startAutoRefresh(300000); // backoff: 5 minutos
    } else {
      updateSyncStatus(`⚠️ Sincronización falló (${_autoRefreshFailCount}/3) a las ${now} · Reintentando en 60s`);
    }
  } finally {
    _autoRefreshRunning = false;
  }
}

function startAutoRefresh(intervalMs = 60000) {
  // Limpiar timer previo si existe
  if (_autoRefreshTimer) {
    clearInterval(_autoRefreshTimer);
    _autoRefreshTimer = null;
  }
  _autoRefreshTimer = setInterval(autoRefreshTick, intervalMs);
  console.log(`[AutoRefresh] Iniciado. Intervalo: ${intervalMs / 1000}s`);
}

function stopAutoRefresh() {
  if (_autoRefreshTimer) {
    clearInterval(_autoRefreshTimer);
    _autoRefreshTimer = null;
    console.log('[AutoRefresh] Detenido.');
  }
}

// Iniciar auto-refresh después de que la app cargue (sin bloquear la carga inicial)
document.addEventListener('DOMContentLoaded', () => {
  // Esperar 10 segundos después de la carga para lanzar el primer ciclo automático
  // Esto evita interferir con la carga inicial de IndexedDB y los datos base
  setTimeout(() => startAutoRefresh(60000), 10000);
});

// Pausar auto-refresh cuando la pestaña no está visible (ahorrar recursos)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    stopAutoRefresh();
  } else {
    // Al volver a la pestaña, reiniciar el timer
    startAutoRefresh(60000);
    _autoRefreshFailCount = 0; // Reset backoff al retomar visibilidad
  }
});


// ============================================================
// MÓDULO 3 — RENDERS PREMIUM (v101)
// Cobertura por Punto, Comparativo Mes vs Mes, TOPs y Feedback
// ============================================================

/**
 * REQUERIMIENTO 2: Renderiza la tabla de Cobertura y Faltantes por Punto
 */
function renderModulo3StoreCoverageTable(targetShifts, precomputedStats = null) {
  const tbody = document.getElementById('tableModulo3StoreCoverageBody');
  if (!tbody || typeof Modulo3IntelligenceEngine === 'undefined') return;

  const stats = precomputedStats || Modulo3IntelligenceEngine.computeStoreCoverageStats(targetShifts);
  const filterInput = document.getElementById('inputFilterCoverageStoreTable');
  const query = (filterInput?.value || '').trim().toLowerCase();

  const filteredStats = query
    ? stats.filter(st => st.store.toLowerCase().includes(query) || st.city.toLowerCase().includes(query))
    : stats;

  if (filteredStats.length === 0) {
    tbody.innerHTML = '<tr><td colspan="10" style="text-align:center;padding:24px;color:var(--text-dim);">No hay registros de tiendas para los filtros aplicados.</td></tr>';
    return;
  }

  tbody.innerHTML = filteredStats.map(st => {
    const covBadgeClass = st.coveragePct >= 95 ? 'badge-emerald' : (st.coveragePct >= 85 ? 'badge-amber' : 'badge-rose');
    const covSquareColor = st.coveragePct >= 95 ? '#10b981' : (st.coveragePct >= 85 ? '#f59e0b' : '#ef4444');
    const rowAlert = st.missing > 0 ? 'background: rgba(239, 68, 68, 0.04);' : '';

    const safeStoreEnc = encodeURIComponent(st.store || '');
    const safeCityEnc = encodeURIComponent(st.city || '');

    return `
      <tr style="${rowAlert}" class="drilldown-row" onclick="handleTableStoreDrilldown(decodeURIComponent('${safeStoreEnc}'), decodeURIComponent('${safeCityEnc}'))" title="🔍 Clic para consultar los registros detallados de esta tienda">
        <td><strong>${escapeHtml(st.store)}</strong> <span class="drilldown-row-icon" aria-hidden="true">🔍</span></td>
        <td><span class="pill pill-neutral">${escapeHtml(st.city)}</span></td>
        <td style="text-align:center;"><strong>${st.requested}</strong></td>
        <td style="text-align:center;color:var(--text-muted);font-weight:600;">${st.confirmed}</td>

        <!-- Cubiertos (Valor Absoluto) -->
        <td style="text-align:center;">
          <span class="table-pct-badge badge-emerald" title="Turnos Cubiertos / Asistidos: ${st.covered} de ${st.requested}">
            <span class="table-legend-square" style="background:#10b981;"></span>
            ${st.covered}
          </span>
        </td>

        <!-- Faltantes (Valor Absoluto) -->
        <td style="text-align:center;">
          <span class="table-pct-badge ${st.missing > 0 ? 'badge-rose' : 'badge-muted'}" title="Cupos Faltantes (Cancela sin Reemplazo / Vacantes): ${st.missing}">
            <span class="table-legend-square" style="background:${st.missing > 0 ? '#ef4444' : '#64748b'};"></span>
            ${st.missing}
          </span>
        </td>

        <!-- Reemplazos (Valor Absoluto) -->
        <td style="text-align:center;">
          <span class="table-pct-badge ${st.replacements > 0 ? 'badge-cyan' : 'badge-muted'}" title="Reemplazos Efectivos: ${st.replacements}">
            <span class="table-legend-square" style="background:${st.replacements > 0 ? '#06b6d4' : '#64748b'};"></span>
            ${st.replacements}
          </span>
        </td>

        <!-- % Cobertura -->
        <td style="text-align:center;">
          <span class="table-pct-badge ${covBadgeClass}" title="Efectividad de Cobertura: ${st.coveragePct}% (${st.covered} de ${st.requested} requeridos)">
            <span class="table-legend-square" style="background:${covSquareColor};"></span>
            ${st.coveragePct}%
          </span>
        </td>

        <!-- % Faltantes -->
        <td style="text-align:center;">
          <span class="table-pct-badge ${st.missing > 0 ? 'badge-rose' : 'badge-muted'}" title="Tasa de Faltantes: ${st.missingPct}% (${st.missing} de ${st.requested} requeridos)">
            <span class="table-legend-square" style="background:${st.missing > 0 ? '#ef4444' : '#64748b'};"></span>
            ${st.missingPct}%
          </span>
        </td>

        <!-- % Reemplazos -->
        <td style="text-align:center;">
          <span class="table-pct-badge ${st.replacements > 0 ? 'badge-cyan' : 'badge-muted'}" title="Tasa de Reemplazos: ${st.replacementsPct}% (${st.replacements} de ${st.covered} cubiertos)">
            <span class="table-legend-square" style="background:${st.replacements > 0 ? '#06b6d4' : '#64748b'};"></span>
            ${st.replacementsPct}%
          </span>
        </td>
      </tr>
    `;
  }).join('');

  const table = tbody.closest('table');
  if (table) restoreTableSort(table);
  if (typeof initDualScrollbars === 'function') setTimeout(initDualScrollbars, 50);
}

/**
 * Renderiza el cuadro de Rotación de Flota en Módulo 3:
 * 1. Semana actual vs. Semana anterior
 * 2. Mes actual vs. Mes anterior
 * 3. Mes actual vs. Hace dos meses
 */
function renderModulo3FleetRotation(selectedWeekArg = null, weeksArg = null) {
  const gridEl = document.getElementById('fleetRotationGrid');
  const badgeEl = document.getElementById('fleetRotationAnomalyBadge');
  const alertEl = document.getElementById('fleetRotationAnomalyAlert');
  if (!gridEl || typeof Modulo3IntelligenceEngine === 'undefined' || !AppState.mallaShifts) return;

  const weeks = (weeksArg && weeksArg.length)
    ? weeksArg
    : (AppState.availableWeeks.length > 0 ? AppState.availableWeeks : computeAvailableWeeks(AppState.mallaShifts));

  let selectedWeek = selectedWeekArg;
  if (!selectedWeek && AppState.selectedModulo3Week) {
    selectedWeek = weeks.find(w => w.weekKey === AppState.selectedModulo3Week) || null;
  }
  if (!selectedWeek && weeks.length > 0) {
    selectedWeek = weeks.find(w => AppState.mallaShifts.some(s => isDateInRangeWithNoonCut(s.date, w.startDate, w.endDate))) || weeks[0];
  }

  // Respetar filtros globales activos de ciudad, tienda y piloto
  const city = document.getElementById('filterCity')?.value || '';
  const store = document.getElementById('filterStore')?.value || '';
  const pilotQuery = (document.getElementById('filterPilot')?.value || '').trim().toLowerCase();

  const filteredBase = AppState.mallaShifts.filter(s => {
    if (city && s.city !== city) return false;
    if (store && s.store !== store) return false;
    if (pilotQuery) {
      const matchP = (s.pilot || '').toLowerCase().includes(pilotQuery);
      const matchId = (s.pilot_id || '').toLowerCase().includes(pilotQuery);
      if (!matchP && !matchId) return false;
    }
    return true;
  });

  const chkSameDays = document.getElementById('chkSameDays');
  const chkFullMonth = document.getElementById('chkFullMonth');
  const modeFullMonth = Boolean(chkFullMonth?.checked && !chkSameDays?.checked);

  const result = Modulo3IntelligenceEngine.computeFleetRotation(filteredBase, selectedWeek, weeks, { modeFullMonth });
  AppState._lastFleetRotationResult = result;
  const { comparisons, anomalies } = result;

  // Renderizar aviso de anomalías en ID PILOTO
  const hasAnomalies = anomalies.noIdCount > 0 || anomalies.multiNameCount > 0 || anomalies.multiIdCount > 0;
  if (badgeEl) {
    if (hasAnomalies) {
      badgeEl.style.display = 'inline-flex';
      badgeEl.innerHTML = `<span class="pill" style="background:rgba(245,158,11,0.18); color:#fcd34d; border:1px solid rgba(245,158,11,0.4); font-size:0.74rem; font-weight:700;">⚠️ Anomalías de ID detectadas</span>`;
    } else {
      badgeEl.style.display = 'none';
      badgeEl.innerHTML = '';
    }
  }

  if (alertEl) {
    if (hasAnomalies) {
      const parts = [];
      if (anomalies.noIdCount > 0) {
        parts.push(`<strong>${anomalies.noIdCount}</strong> turnos sin <code>ID PILOTO</code> (se usa nombre como respaldo).`);
      }
      if (anomalies.multiNameCount > 0) {
        const samples = anomalies.multiNameSamples.map(m => `<code>${escapeHtml(m.id)}</code> (${m.names.map(escapeHtml).join(' / ')})`).join(', ');
        parts.push(`<strong>${anomalies.multiNameCount}</strong> IDs con múltiples variantes de nombre (unificados correctamente por ID): ${samples}.`);
      }
      if (anomalies.multiIdCount > 0) {
        const samples = anomalies.multiIdSamples.map(m => `${escapeHtml(m.name)} (${m.ids.length} IDs)`).join(', ');
        parts.push(`<strong>${anomalies.multiIdCount}</strong> nombres asociados a múltiples IDs distintos (posibles homónimos o re-registros): ${samples}.`);
      }
      alertEl.style.display = 'block';
      alertEl.innerHTML = `
        <div style="background:rgba(245,158,11,0.10); border:1px solid rgba(245,158,11,0.35); border-left:3px solid #f59e0b; border-radius:8px; padding:10px 14px; font-size:0.77rem; color:#fde68a; line-height:1.45;">
          <strong>🔍 Auditoría de Identificadores (${anomalies.totalUniqueIds} IDs únicos):</strong> ${parts.join(' ')}
        </div>
      `;
    } else {
      alertEl.style.display = 'none';
      alertEl.innerHTML = '';
    }
  }

  const fmtPct = (v) => (v == null ? 'N/D' : `${v > 0 ? '+' : ''}${v}%`);
  const fmtAbsPct = (v) => (v == null ? 'N/D' : `${v}%`);

  gridEl.innerHTML = comparisons.map(c => {
    if (!c.hasSufficientData) {
      return `
        <div style="background:rgba(15,23,42,0.55); border:1px solid rgba(139,92,246,0.22); border-radius:12px; padding:16px; display:flex; flex-direction:column; gap:10px;">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
            <div style="font-size:0.9rem; font-weight:700; color:#f8fafc;">${escapeHtml(c.title)}</div>
            <span class="pill pill-neutral" style="font-size:0.7rem;">Sin datos suficientes</span>
          </div>
          <div style="font-size:0.74rem; color:#94a3b8;">
            <strong>Actual:</strong> ${escapeHtml(c.currLabel)} (${c.currShiftsCount} turnos) · <strong>Previo:</strong> ${escapeHtml(c.prevLabel)} (${c.prevShiftsCount} turnos)
          </div>
          <div style="margin:auto 0; padding:16px 12px; text-align:center; background:rgba(245,158,11,0.08); border:1px dashed rgba(245,158,11,0.35); border-radius:8px; color:#fcd34d; font-size:0.78rem;">
            ⚠️ No hay registros suficientes en ambos periodos para calcular una rotación confiable.
          </div>
        </div>
      `;
    }

    const netSign = c.netDelta > 0 ? '+' : '';
    const netColor = c.netDelta > 0 ? '#34d399' : (c.netDelta < 0 ? '#f87171' : '#cbd5e1');
    const netBg = c.netDelta > 0 ? 'rgba(16,185,129,0.14)' : (c.netDelta < 0 ? 'rgba(239,68,68,0.14)' : 'rgba(148,163,184,0.12)');
    const netBorder = c.netDelta > 0 ? 'rgba(16,185,129,0.35)' : (c.netDelta < 0 ? 'rgba(239,68,68,0.35)' : 'rgba(148,163,184,0.25)');
    const retWidth = c.retentionPct != null ? Math.min(100, Math.max(0, c.retentionPct)) : 0;

    const leftListHtml = c.leftPilots.length > 0
      ? c.leftPilots.slice(0, 25).map(p => `<div style="display:flex;justify-content:space-between;gap:6px;"><span>${escapeHtml(p.name)}</span><span style="color:#94a3b8;font-family:monospace;">${escapeHtml(p.pilotId)}</span></div>`).join('') + (c.leftPilots.length > 25 ? `<div style="color:#94a3b8;margin-top:4px;">... y ${c.leftPilots.length - 25} más</div>` : '')
      : '<div style="color:#94a3b8;">Ninguno</div>';

    const joinedListHtml = c.joinedPilots.length > 0
      ? c.joinedPilots.slice(0, 25).map(p => `<div style="display:flex;justify-content:space-between;gap:6px;"><span>${escapeHtml(p.name)}</span><span style="color:#94a3b8;font-family:monospace;">${escapeHtml(p.pilotId)}</span></div>`).join('') + (c.joinedPilots.length > 25 ? `<div style="color:#94a3b8;margin-top:4px;">... y ${c.joinedPilots.length - 25} más</div>` : '')
      : '<div style="color:#94a3b8;">Ninguno</div>';

    return `
      <div style="background:rgba(15,23,42,0.58); border:1px solid rgba(139,92,246,0.24); border-radius:12px; padding:16px; display:flex; flex-direction:column; gap:12px;">
        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
          <div>
            <div style="font-size:0.9rem; font-weight:700; color:#f8fafc;">${escapeHtml(c.title)}</div>
            <div style="font-size:0.73rem; color:#a78bfa; margin-top:2px;">${escapeHtml(c.currLabel)} vs. ${escapeHtml(c.prevLabel)}</div>
          </div>
          <span style="font-size:0.72rem; font-weight:700; padding:3px 8px; border-radius:999px; background:rgba(139,92,246,0.16); color:#ddd6fe; white-space:nowrap;">
            ${c.prevCount} → ${c.currCount}
          </span>
        </div>

        <div style="display:grid; grid-template-columns:repeat(2, 1fr); gap:8px;">
          <div style="background:rgba(239,68,68,0.10); border:1px solid rgba(239,68,68,0.28); border-radius:8px; padding:9px 10px;">
            <div style="font-size:0.68rem; text-transform:uppercase; color:#fca5a5; font-weight:700;">🔴 Bajas (Salieron)</div>
            <div style="font-size:1.25rem; font-weight:800; color:#f87171; margin-top:2px;">-${c.leftCount} <span style="font-size:0.76rem; font-weight:600; color:#fca5a5;">(${fmtAbsPct(c.leftPct)})</span></div>
          </div>

          <div style="background:rgba(16,185,129,0.10); border:1px solid rgba(16,185,129,0.28); border-radius:8px; padding:9px 10px;">
            <div style="font-size:0.68rem; text-transform:uppercase; color:#6ee7b7; font-weight:700;">🟢 Incorporaciones</div>
            <div style="font-size:1.25rem; font-weight:800; color:#34d399; margin-top:2px;">+${c.joinedCount} <span style="font-size:0.76rem; font-weight:600; color:#6ee7b7;">(${fmtAbsPct(c.joinedPct)})</span></div>
          </div>

          <div style="background:rgba(139,92,246,0.12); border:1px solid rgba(139,92,246,0.32); border-radius:8px; padding:9px 10px;">
            <div style="font-size:0.68rem; text-transform:uppercase; color:#c4b5fd; font-weight:700;">🟣 Permanecen</div>
            <div style="font-size:1.25rem; font-weight:800; color:#e9d5ff; margin-top:2px;">${c.retainedCount} <span style="font-size:0.76rem; font-weight:600; color:#c4b5fd;">(${fmtAbsPct(c.retentionPct)})</span></div>
          </div>

          <div style="background:${netBg}; border:1px solid ${netBorder}; border-radius:8px; padding:9px 10px;">
            <div style="font-size:0.68rem; text-transform:uppercase; color:#cbd5e1; font-weight:700;">⚡ Variación Neta</div>
            <div style="font-size:1.25rem; font-weight:800; color:${netColor}; margin-top:2px;">${netSign}${c.netDelta} <span style="font-size:0.76rem; font-weight:600;">(${fmtPct(c.netPct)})</span></div>
          </div>
        </div>

        <div>
          <div style="display:flex; justify-content:space-between; font-size:0.7rem; color:#94a3b8; margin-bottom:4px;">
            <span>Retención de flota base</span>
            <span>${fmtAbsPct(c.retentionPct)} (${c.retainedCount}/${c.prevCount})</span>
          </div>
          <div style="width:100%; height:6px; background:rgba(239,68,68,0.28); border-radius:999px; overflow:hidden;">
            <div style="width:${retWidth}%; height:100%; background:linear-gradient(90deg, #8b5cf6, #10b981); border-radius:999px;"></div>
          </div>
        </div>

        <details style="font-size:0.74rem; color:#cbd5e1; border-top:1px solid rgba(255,255,255,0.06); padding-top:8px;">
          <summary style="cursor:pointer; color:#a78bfa; font-weight:600; user-select:none;">👥 Ver detalle de bajas (${c.leftCount}) e ingresos (${c.joinedCount})</summary>
          <div style="display:grid; grid-template-columns:1fr; gap:8px; margin-top:8px; max-height:160px; overflow-y:auto;">
            <div>
              <div style="font-weight:700; color:#fca5a5; margin-bottom:3px;">Bajas (${c.leftCount}):</div>
              ${leftListHtml}
            </div>
            <div>
              <div style="font-weight:700; color:#6ee7b7; margin-bottom:3px;">Nuevos ingresos (${c.joinedCount}):</div>
              ${joinedListHtml}
            </div>
          </div>
        </details>
      </div>
    `;
  }).join('');
}

/**
 * Exporta a Excel (.xlsx) el detalle de pilotos que dejaron de programarse (bajas)
 * diferenciados por periodo de comparación, con ID PILOTO, nombre, ciudad, tienda,
 * última fecha, último estado y columnas de gestión para recuperación de flota.
 */
function exportFleetRotationToExcel() {
  const result = AppState._lastFleetRotationResult;
  if (!result || !Array.isArray(result.comparisons)) {
    if (typeof renderModulo3FleetRotation === 'function') renderModulo3FleetRotation();
  }
  const finalResult = AppState._lastFleetRotationResult;
  if (!finalResult || !Array.isArray(finalResult.comparisons)) {
    alert('No hay datos de Rotación de Flota disponibles para exportar.');
    return;
  }

  const comparisons = finalResult.comparisons;
  const cityFilter = document.getElementById('filterCity')?.value || 'Todas';
  const storeFilter = document.getElementById('filterStore')?.value || 'Todas';
  const todayStr = new Date().toISOString().slice(0, 10);

  const mapPilotRow = (comp, p) => ({
    'Periodo de Comparación': comp.title,
    'Rango Actual': comp.currLabel,
    'Rango Previo': comp.prevLabel,
    'ID PILOTO': p.pilotId || 'Sin ID',
    'Nombre del Piloto': p.name || '—',
    'Ciudad': p.city || '—',
    'Última Tienda': p.lastStore || '—',
    'Tiendas en Periodo Previo': p.storesList || p.lastStore || '—',
    'Última Fecha Programada': p.lastDate || '—',
    'Último Estado': p.lastStatus || '—',
    'Turnos Periodo Previo': p.shiftsCount || 0,
    'Turnos Asistidos': p.attendedCount || 0,
    'Cancelaciones Piloto': p.cancelCount || 0,
    'Paquetes Entregados': p.packages || 0,
    'Estado de Contacto': '',
    'Motivo de Ausencia': '',
    'Agente Responsable': '',
    'Observaciones / Seguimiento': ''
  });

  const consolidatedRows = [];
  comparisons.forEach(comp => {
    if (!comp.hasSufficientData || !comp.leftPilots) return;
    comp.leftPilots.forEach(p => consolidatedRows.push(mapPilotRow(comp, p)));
  });

  if (consolidatedRows.length === 0) {
    alert('No se registran pilotos con baja en los periodos comparados con datos suficientes.');
    return;
  }

  // Fallback CSV si la librería XLSX no estuviera disponible
  if (typeof XLSX === 'undefined') {
    const headers = Object.keys(consolidatedRows[0]);
    const csvLines = [
      headers.join(','),
      ...consolidatedRows.map(r => headers.map(h => `"${String(r[h] ?? '').replace(/"/g, '""')}"`).join(','))
    ];
    const blob = new Blob(['\uFEFF' + csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Rotacion_Flota_Bajas_${todayStr}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    return;
  }

  const wb = XLSX.utils.book_new();

  // Hoja 1: Resumen Ejecutivo por Periodo
  const summaryRows = comparisons.map(c => ({
    'Comparativo': c.title,
    'Periodo Actual': c.currLabel,
    'Periodo Previo': c.prevLabel,
    'Ciudad Filtro': cityFilter,
    'Tienda Filtro': storeFilter,
    'Datos Suficientes': c.hasSufficientData ? 'Sí' : 'No',
    'Pilotos Base (Previo)': c.hasSufficientData ? c.prevCount : 'N/D',
    'Pilotos Actuales': c.hasSufficientData ? c.currCount : 'N/D',
    'Bajas (Dejaron de Programarse)': c.hasSufficientData ? c.leftCount : 'N/D',
    '% Bajas': c.hasSufficientData && c.leftPct != null ? `${c.leftPct}%` : 'N/D',
    'Nuevas Incorporaciones': c.hasSufficientData ? c.joinedCount : 'N/D',
    '% Incorporaciones': c.hasSufficientData && c.joinedPct != null ? `${c.joinedPct}%` : 'N/D',
    'Permanecen Activos': c.hasSufficientData ? c.retainedCount : 'N/D',
    '% Retención': c.hasSufficientData && c.retentionPct != null ? `${c.retentionPct}%` : 'N/D',
    'Variación Neta': c.hasSufficientData ? c.netDelta : 'N/D',
    '% Variación Neta': c.hasSufficientData && c.netPct != null ? `${c.netPct}%` : 'N/D'
  }));
  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  wsSummary['!cols'] = [
    { wch: 30 }, { wch: 24 }, { wch: 24 }, { wch: 16 }, { wch: 28 },
    { wch: 16 }, { wch: 18 }, { wch: 16 }, { wch: 24 }, { wch: 10 },
    { wch: 20 }, { wch: 14 }, { wch: 18 }, { wch: 12 }, { wch: 14 }, { wch: 14 }
  ];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Resumen Rotación');

  // Hoja 2: Consolidado de todas las bajas
  const detailCols = [
    { wch: 28 }, { wch: 22 }, { wch: 22 }, { wch: 26 }, { wch: 32 },
    { wch: 15 }, { wch: 32 }, { wch: 38 }, { wch: 18 }, { wch: 18 },
    { wch: 16 }, { wch: 15 }, { wch: 17 }, { wch: 17 },
    { wch: 20 }, { wch: 24 }, { wch: 20 }, { wch: 30 }
  ];
  const wsConsolidado = XLSX.utils.json_to_sheet(consolidatedRows);
  wsConsolidado['!cols'] = detailCols;
  XLSX.utils.book_append_sheet(wb, wsConsolidado, 'Consolidado Bajas');

  // Hojas 3-5: Una pestaña por cada comparativo con datos suficientes
  const sheetNamesMap = {
    'week': 'Bajas Sem. Anterior',
    'month_1': 'Bajas Mes Anterior',
    'month_2': 'Bajas Hace 2 Meses'
  };
  comparisons.forEach(comp => {
    if (!comp.hasSufficientData || !comp.leftPilots || comp.leftPilots.length === 0) return;
    const rows = comp.leftPilots.map(p => mapPilotRow(comp, p));
    const ws = XLSX.utils.json_to_sheet(rows);
    ws['!cols'] = detailCols;
    XLSX.utils.book_append_sheet(wb, ws, sheetNamesMap[comp.id] || comp.id);
  });

  const safeCity = cityFilter && cityFilter !== 'Todas' ? `_${cityFilter.replace(/[^a-zA-Z0-9_-]/g, '')}` : '';
  XLSX.writeFile(wb, `Rotacion_Flota_Bajas${safeCity}_${todayStr}.xlsx`);
}

/**
 * REQUERIMIENTO 3: Renderiza la tabla comparativa Mes Actual vs Mes Anterior
 */
function renderMonthVsMonthTable(data) {
  const tbody = document.getElementById('tbodyMonthVsMonth');
  const thCurr = document.getElementById('thCompareCurrent');
  const thPrev = document.getElementById('thComparePrevious');
  if (!tbody || !data || !data.currMet || !data.prevMet) return;

  if (thCurr) thCurr.innerText = data.currLabel || 'Periodo Actual';
  if (thPrev) thPrev.innerText = data.prevLabel || 'Periodo Previo';

  const cm = data.currMet;
  const pm = data.prevMet;

  const rows = [
    {
      kpi: 'Turnos Programados (Req.)',
      curr: cm.evaluable,
      prev: pm.evaluable,
      isPct: false,
      isInverse: false,
      unit: ' turnos'
    },
    {
      kpi: 'Turnos Cubiertos (Efectivos)',
      curr: cm.attended,
      prev: pm.attended,
      isPct: false,
      isInverse: false,
      unit: ' turnos'
    },
    {
      kpi: 'Cupos Faltantes (Vacantes)',
      curr: cm.missing,
      prev: pm.missing,
      isPct: false,
      isInverse: true, // menos faltantes es positivo
      unit: ' turnos'
    },
    {
      kpi: 'Cancelaciones Operativas',
      curr: cm.cancels,
      prev: pm.cancels,
      isPct: false,
      isInverse: true, // menos cancelaciones es positivo
      unit: ' turnos'
    },
    {
      kpi: 'Cobertura de Asistencia (%)',
      curr: cm.covPct != null ? +cm.covPct.toFixed(1) : null,
      prev: pm.covPct != null ? +pm.covPct.toFixed(1) : null,
      isPct: true,
      isInverse: false,
      unit: '%'
    },
    {
      kpi: 'Tasa de Cancelación (%)',
      curr: cm.canPct != null ? +cm.canPct.toFixed(1) : null,
      prev: pm.canPct != null ? +pm.canPct.toFixed(1) : null,
      isPct: true,
      isInverse: true,
      unit: '%'
    },
    {
      kpi: 'Productividad de Flota (paq/h)',
      curr: cm.prod != null ? +cm.prod.toFixed(2) : null,
      prev: pm.prod != null ? +pm.prod.toFixed(2) : null,
      isPct: false,
      isInverse: false,
      unit: ' paq/h'
    },
    {
      kpi: 'Volumen Paquetes Entregados',
      curr: cm.packages,
      prev: pm.packages,
      isPct: false,
      isInverse: false,
      unit: ' paqs'
    }
  ];

  tbody.innerHTML = rows.map(r => {
    const valC = r.curr;
    const valP = r.prev;
    let diffStr = '—';
    let pctStr = '—';
    let badgeClass = 'diff-neutral';
    let icon = '⏸️';

    if (valC != null && valP != null) {
      const diff = +(valC - valP).toFixed(2);
      const isGood = r.isInverse ? diff < 0 : diff > 0;
      const isBad = r.isInverse ? diff > 0 : diff < 0;

      badgeClass = diff === 0 ? 'diff-neutral' : (isGood ? 'diff-good' : 'diff-bad');
      icon = diff === 0 ? '⏸️' : (isGood ? '▲' : '▼');
      const sign = diff > 0 ? '+' : '';
      diffStr = `${sign}${diff}${r.unit}`;

      if (valP !== 0) {
        const pct = +((diff / valP) * 100).toFixed(1);
        pctStr = `${sign}${pct}%`;
      }
    }

    const formatVal = (v) => {
      if (v == null) return 'N/A';
      return r.isPct ? `${v}%` : (typeof v === 'number' && v % 1 !== 0 ? v.toFixed(2) : v.toLocaleString());
    };

    return `
      <tr>
        <td><strong>${r.kpi}</strong></td>
        <td style="color:#fff; font-weight:700; text-align:center;">${formatVal(valC)}</td>
        <td style="color:var(--text-muted); text-align:center;">${formatVal(valP)}</td>
        <td style="text-align:center;"><strong style="color:${badgeClass === 'diff-good' ? '#34d399' : badgeClass === 'diff-bad' ? '#f87171' : 'var(--text-muted)'};">${diffStr}</strong></td>
        <td style="text-align:center;"><span class="diff-badge ${badgeClass}">${pctStr}</span></td>
        <td style="text-align:center;"><span class="diff-badge ${badgeClass}">${icon} ${badgeClass === 'diff-good' ? 'Favorable' : badgeClass === 'diff-bad' ? 'Desfavorable' : 'Estable'}</span></td>
      </tr>
    `;
  }).join('');
}

/**
 * REQUERIMIENTOS 4 y 5: Renderiza los rankings de Reconocimiento Operativo
 */
function renderModulo3RecognitionRankings(targetShifts, topPilotsN = 3) {
  if (typeof Modulo3IntelligenceEngine === 'undefined') return;

  const topStores = Modulo3IntelligenceEngine.computeStoreProductivityRanking(targetShifts, 5);
  const { topProd, topAtt } = Modulo3IntelligenceEngine.computePilotsRankings(targetShifts, topPilotsN, 1);

  // Guardar en AppState para retroalimentación ejecutiva
  AppState._lastModulo3TopStores = topStores;
  AppState._lastModulo3TopPilotsProd = topProd;
  AppState._lastModulo3TopPilotsAtt = topAtt;

  const cStores = document.getElementById('containerTopStoresProductivity');
  const cPilotsProd = document.getElementById('containerTopPilotsProductivity');
  const cPilotsAtt = document.getElementById('containerTopPilotsAttendance');

  const titleProd = document.getElementById('titleTopPilotsProd');
  const titleAtt = document.getElementById('titleTopPilotsAtt');
  if (titleProd) titleProd.innerText = `🥇 TOP ${topPilotsN} Pilotos Más Productivos (paq/h)`;
  if (titleAtt) titleAtt.innerText = `🛡️ TOP ${topPilotsN} Pilotos con Mejor Asistencia (%)`;

  // Helper para renderizar medalla de podio
  const getPodiumBadge = (idx) => {
    if (idx === 0) return '<span class="podium-rank-badge podium-gold" title="1er Puesto">🥇</span>';
    if (idx === 1) return '<span class="podium-rank-badge podium-silver" title="2do Puesto">🥈</span>';
    if (idx === 2) return '<span class="podium-rank-badge podium-bronze" title="3er Puesto">🥉</span>';
    return `<span class="podium-rank-badge podium-standard">${idx + 1}</span>`;
  };

  // Render Top 5 Tiendas
  if (cStores) {
    if (topStores.length === 0) {
      cStores.innerHTML = '<div style="padding:16px;color:var(--text-dim);font-size:0.8rem;">Sin datos de tiendas en esta semana.</div>';
    } else {
      cStores.innerHTML = topStores.map((st, i) => `
        <div style="display:flex; justify-content:space-between; align-items:center; padding:10px 12px; margin-bottom:8px; background:rgba(255,255,255,0.02); border:1px solid rgba(255,255,255,0.06); border-radius:10px;">
          <div style="display:flex; align-items:center; gap:10px;">
            ${getPodiumBadge(i)}
            <div>
              <div style="font-weight:700; color:#fff; font-size:0.82rem;">${escapeHtml(st.store)}</div>
              <div style="font-size:0.72rem; color:var(--text-muted);">${escapeHtml(st.city)} · ${st.covered} turnos · ${st.packages} paqs</div>
            </div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:0.95rem; font-weight:800; color:#a78bfa;">${st.prodPaqH} <span style="font-size:0.7rem; color:var(--text-muted); font-weight:400;">paq/h</span></div>
            <div style="font-size:0.72rem; color:#34d399;">${st.attendancePct}% asist</div>
          </div>
        </div>
      `).join('');
    }
  }

  // Render Top Pilotos Productividad
  if (cPilotsProd) {
    if (topProd.length === 0) {
      cPilotsProd.innerHTML = '<div style="padding:16px;color:var(--text-dim);font-size:0.8rem;">Sin datos de pilotos en esta semana.</div>';
    } else {
      cPilotsProd.innerHTML = topProd.map((p, i) => `
        <div style="display:flex; justify-content:space-between; align-items:center; padding:10px 12px; margin-bottom:8px; background:rgba(255,255,255,0.02); border:1px solid rgba(255,255,255,0.06); border-radius:10px;">
          <div style="display:flex; align-items:center; gap:10px;">
            ${getPodiumBadge(i)}
            <div>
              <div style="font-weight:700; color:#fff; font-size:0.82rem;">${escapeHtml(p.pilot)}</div>
              <div style="font-size:0.72rem; color:var(--text-muted);">${escapeHtml(p.store)} · ${p.packages} paqs · ${p.attendedCount}t</div>
            </div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:0.95rem; font-weight:800; color:#38bdf8;">${p.prodPaqH} <span style="font-size:0.7rem; color:var(--text-muted); font-weight:400;">paq/h</span></div>
            <div style="font-size:0.72rem; color:#34d399;">${p.attendancePct}% asist</div>
          </div>
        </div>
      `).join('');
    }
  }

  // Render Top Pilotos Asistencia
  if (cPilotsAtt) {
    if (topAtt.length === 0) {
      cPilotsAtt.innerHTML = '<div style="padding:16px;color:var(--text-dim);font-size:0.8rem;">Sin datos de pilotos en esta semana.</div>';
    } else {
      cPilotsAtt.innerHTML = topAtt.map((p, i) => `
        <div style="display:flex; justify-content:space-between; align-items:center; padding:10px 12px; margin-bottom:8px; background:rgba(255,255,255,0.02); border:1px solid rgba(255,255,255,0.06); border-radius:10px;">
          <div style="display:flex; align-items:center; gap:10px;">
            ${getPodiumBadge(i)}
            <div>
              <div style="font-weight:700; color:#fff; font-size:0.82rem;">${escapeHtml(p.pilot)}</div>
              <div style="font-size:0.72rem; color:var(--text-muted);">${escapeHtml(p.store)} · ${p.attendedCount} asistidos de ${p.evaluableShifts}</div>
            </div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:0.95rem; font-weight:800; color:#10b981;">${p.attendancePct}%</div>
            <div style="font-size:0.72rem; color:var(--text-muted);">${p.pilotCancels === 0 ? '0 cancels 🛡️' : (p.pilotCancels + ' cancel')}</div>
          </div>
        </div>
      `).join('');
    }
  }
}

/**
 * REQUERIMIENTO ALERTAS: Renderiza la sección de Alertas Operativas (Tiendas y Pilotos por Mejorar)
 */
function renderModulo3AlertRankings(targetShifts, topPilotsN = null) {
  if (typeof Modulo3IntelligenceEngine === 'undefined') return;
  const storeTopN = 5;
  const pilotTopN = topPilotsN !== null ? topPilotsN : (AppState._currentAlertTopPilotsN || 3);

  renderAlertTopStores(targetShifts, storeTopN);
  renderAlertTopPilotsProd(targetShifts, pilotTopN);
  renderAlertTopPilotsAtt(targetShifts, pilotTopN);
}

function getAlertRankBadge(idx) {
  const rank = idx + 1;
  const cls = rank <= 3 ? `alert-rank-${rank}` : 'alert-rank-standard';
  return `<span class="alert-rank-badge ${cls}">#${rank}</span>`;
}

function renderAlertTopStores(targetShifts, topN = 5) {
  if (typeof Modulo3IntelligenceEngine === 'undefined') return;
  const titleStores = document.getElementById('titleAlertTopStores');
  if (titleStores) titleStores.innerText = `🏪 TOP ${topN} Tiendas Menor Productividad`;

  const cStores = document.getElementById('containerAlertTopStores');
  if (!cStores) return;

  const list = Modulo3IntelligenceEngine.computeStoreLowestProductivityRanking(targetShifts, topN);
  if (!list || list.length === 0) {
    cStores.innerHTML = '<div style="padding:16px; color:#34d399; font-size:0.8rem; text-align:center;">✅ No se registran alertas operativas críticas en el periodo seleccionado.</div>';
    return;
  }

  cStores.innerHTML = list.map((st, i) => `
    <div style="display:flex; justify-content:space-between; align-items:center; padding:10px 12px; margin-bottom:8px; background:rgba(255,255,255,0.02); border:1px solid rgba(239,68,68,0.2); border-radius:10px;">
      <div style="display:flex; align-items:center; gap:10px; min-width:0;">
        ${getAlertRankBadge(i)}
        <div style="min-width:0;">
          <div style="font-weight:700; color:#fff; font-size:0.82rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(st.store)}</div>
          <div style="font-size:0.72rem; color:var(--text-muted);">${escapeHtml(st.city)} · ${st.packages} pedidos · ${st.hours}h op.</div>
        </div>
      </div>
      <div style="text-align:right; flex-shrink:0; margin-left:10px;">
        <div style="font-size:0.95rem; font-weight:800; color:#f87171;">${st.prodPaqH} <span style="font-size:0.7rem; color:var(--text-muted); font-weight:400;">paq/h</span></div>
        <div style="font-size:0.72rem; color:var(--text-muted);">${st.covered} turnos · ${st.attendancePct}% asist</div>
      </div>
    </div>
  `).join('');
}

function renderAlertTopPilotsProd(targetShifts, topN = 3) {
  if (typeof Modulo3IntelligenceEngine === 'undefined') return;
  const titleProd = document.getElementById('titleAlertPilotsProd');
  if (titleProd) titleProd.innerText = `🛵 TOP ${topN} Pilotos Menor Productividad`;

  const cPilotsProd = document.getElementById('containerAlertPilotsProductivity');
  if (!cPilotsProd) return;

  const { lowestProd } = Modulo3IntelligenceEngine.computePilotsAlertRankings(targetShifts, topN, 1);
  if (!lowestProd || lowestProd.length === 0) {
    cPilotsProd.innerHTML = '<div style="padding:16px; color:#34d399; font-size:0.8rem; text-align:center;">✅ No se registran alertas operativas críticas en el periodo seleccionado.</div>';
    return;
  }

  cPilotsProd.innerHTML = lowestProd.map((p, i) => `
    <div style="display:flex; justify-content:space-between; align-items:center; padding:10px 12px; margin-bottom:8px; background:rgba(255,255,255,0.02); border:1px solid rgba(239,68,68,0.2); border-radius:10px;">
      <div style="display:flex; align-items:center; gap:10px; min-width:0;">
        ${getAlertRankBadge(i)}
        <div style="min-width:0;">
          <div style="font-weight:700; color:#fff; font-size:0.82rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(p.pilot)}</div>
          <div style="font-size:0.72rem; color:var(--text-muted);">${escapeHtml(p.store)} · ${escapeHtml(p.city)} · ${p.packages} pedidos · ${p.hours}h trab.</div>
        </div>
      </div>
      <div style="text-align:right; flex-shrink:0; margin-left:10px;">
        <div style="font-size:0.95rem; font-weight:800; color:#f87171;">${p.prodPaqH} <span style="font-size:0.7rem; color:var(--text-muted); font-weight:400;">paq/h</span></div>
        <div style="font-size:0.72rem; color:var(--text-muted);">${p.attendedCount} turnos asistidos</div>
      </div>
    </div>
  `).join('');
}

function renderAlertTopPilotsAtt(targetShifts, topN = 3) {
  if (typeof Modulo3IntelligenceEngine === 'undefined') return;
  const titleAtt = document.getElementById('titleAlertPilotsAtt');
  if (titleAtt) titleAtt.innerText = `⚠️ TOP ${topN} Pilotos Mayor Inasistencia`;

  const cPilotsAtt = document.getElementById('containerAlertPilotsAttendance');
  if (!cPilotsAtt) return;

  const { worstAtt } = Modulo3IntelligenceEngine.computePilotsAlertRankings(targetShifts, 1, topN);
  if (!worstAtt || worstAtt.length === 0) {
    cPilotsAtt.innerHTML = '<div style="padding:16px; color:#34d399; font-size:0.8rem; text-align:center;">✅ No se registran alertas operativas críticas en el periodo seleccionado.</div>';
    return;
  }

  cPilotsAtt.innerHTML = worstAtt.map((p, i) => `
    <div style="display:flex; justify-content:space-between; align-items:center; padding:10px 12px; margin-bottom:8px; background:rgba(255,255,255,0.02); border:1px solid rgba(239,68,68,0.2); border-radius:10px;">
      <div style="display:flex; align-items:center; gap:10px; min-width:0;">
        ${getAlertRankBadge(i)}
        <div style="min-width:0;">
          <div style="font-weight:700; color:#fff; font-size:0.82rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(p.pilot)}</div>
          <div style="font-size:0.72rem; color:var(--text-muted);">${escapeHtml(p.store)} · ${p.attendedCount} asistencias · ${p.pilotCancels} inasistencias de ${p.evaluableShifts} prog.</div>
        </div>
      </div>
      <div style="text-align:right; flex-shrink:0; margin-left:10px;">
        <div style="font-size:0.95rem; font-weight:800; color:#ef4444;">${p.attendancePct}%</div>
        <div style="font-size:0.72rem; color:#f87171;">${p.pilotCancels} inasistencias</div>
      </div>
    </div>
  `).join('');
}

/**
 * REQUERIMIENTO 6: Renderiza el Feedback Ejecutivo y Recomendaciones Operativas
 */
function renderModulo3ExecutiveFeedback(currKpis, prevKpis, coverageStores, selectedWeek) {
  if (typeof Modulo3IntelligenceEngine === 'undefined') return;

  const topStores = AppState._lastModulo3TopStores || [];
  const topPilotsProd = AppState._lastModulo3TopPilotsProd || [];
  const topPilotsAtt = AppState._lastModulo3TopPilotsAtt || [];

  const feedback = Modulo3IntelligenceEngine.generateExecutiveFeedback(
    currKpis,
    prevKpis,
    topStores,
    topPilotsProd,
    topPilotsAtt,
    coverageStores
  );

  if (!feedback) return;

  const subEl = document.getElementById('feedbackPeriodSubtitle');
  if (subEl && selectedWeek) {
    subEl.innerText = `Diagnóstico gerencial generado para ${selectedWeek.label} (${selectedWeek.startDate} al ${selectedWeek.endDate})`;
  }

  // 1. Resumen General
  const generalEl = document.getElementById('feedbackGeneralSummary');
  if (generalEl) generalEl.innerHTML = feedback.summary;

  // 2. Resultados Destacados
  const posEl = document.getElementById('feedbackPositiveResults');
  if (posEl) {
    const items = [];
    if (feedback.topStore) {
      items.push(`Tienda líder: <strong>${feedback.topStore.store}</strong> (${feedback.topStore.prodPaqH} paq/h, ${feedback.topStore.packages} paquetes).`);
    }
    if (feedback.topPilotProd) {
      items.push(`Piloto más productivo: <strong>${feedback.topPilotProd.pilot}</strong> (${feedback.topPilotProd.prodPaqH} paq/h).`);
    }
    if (feedback.topPilotAtt) {
      items.push(`Mayor lealtad de asistencia: <strong>${feedback.topPilotAtt.pilot}</strong> (${feedback.topPilotAtt.attendancePct}% asistido sin cancelaciones).`);
    }
    posEl.innerHTML = items.length > 0 ? items.join('<br><br>') : 'Operación estable dentro de los parámetros esperados.';
  }

  // 3. Oportunidades de Mejora
  const impEl = document.getElementById('feedbackImprovementAreas');
  if (impEl) {
    const items = [];
    if (feedback.faltantes > 0) {
      items.push(`Se identificaron <strong>${feedback.faltantes} cupos faltantes</strong> que requirieron suplentes de emergencia.`);
    }
    if (feedback.criticalStores.length > 0) {
      const storesList = feedback.criticalStores.map(s => `${s.store} (${s.missing} vacantes)`).join(', ');
      items.push(`Tiendas con vacantes no cubiertas: <strong>${storesList}</strong>.`);
    }
    if (feedback.highReplacementStores.length > 0) {
      const repList = feedback.highReplacementStores.map(s => `${s.store} (${s.replacementsPct}%)`).join(', ');
      items.push(`Alta dependencia de reemplazos en: <strong>${repList}</strong>.`);
    }
    impEl.innerHTML = items.length > 0 ? items.join('<br><br>') : '✅ No se detectaron vacantes críticas descubiertas en el periodo.';
  }

  // 4. Comparación Histórica
  const histEl = document.getElementById('feedbackHistoricalEvolution');
  if (histEl) {
    if (feedback.historyDeltas.length === 0) {
      histEl.innerHTML = 'Comparativo frente a periodo cronológicamente equivalente sin fluctuaciones atípicas.';
    } else {
      histEl.innerHTML = feedback.historyDeltas.map(d => {
        const sign = d.diff > 0 ? '+' : '';
        const color = d.favorable ? '#34d399' : '#f87171';
        return `<div><strong>${d.kpi}:</strong> <span style="color:${color}; font-weight:700;">${sign}${d.diff} ${d.unit}</span> (${d.favorable ? 'Mejora' : 'Atención'})</div>`;
      }).join('');
    }
  }

  // 5. Recomendaciones Operativas
  const recEl = document.getElementById('feedbackRecommendationsList');
  if (recEl) {
    if (feedback.recommendations.length === 0) {
      recEl.innerHTML = '<li>Mantener los estándares operativos y niveles de cobertura actuales.</li>';
    } else {
      recEl.innerHTML = feedback.recommendations.map(r => `<li>${r}</li>`).join('');
    }
  }
}


// ============================================================
// ANÁLISIS DINÁMICO POR CIUDAD Y TIENDA — Módulo 3
// Renderiza el panel de interpretación ejecutiva debajo de
// la gráfica "Desempeño Operativo por Ciudad y Tienda"
// ============================================================
function renderCityStoreOperationalAnalysis(shifts, selectedCity = '') {
  const container = document.getElementById('containerCityStoreAnalysis');
  if (!container) return;

  if (typeof Modulo3IntelligenceEngine === 'undefined') {
    container.innerHTML = '';
    return;
  }

  if (!shifts || shifts.length === 0) {
    container.innerHTML = '<div style="color:var(--text-muted); font-size:0.8rem; padding:8px 0;">Sin datos suficientes para generar el análisis.</div>';
    return;
  }

  const data = Modulo3IntelligenceEngine.computeCityStoreAnalysis(shifts, selectedCity);

  if (!data || data.mode === 'empty') {
    container.innerHTML = '<div style="color:var(--text-muted); font-size:0.8rem; padding:8px 0;">Sin datos suficientes para generar el análisis en el periodo seleccionado.</div>';
    return;
  }

  // ── Helpers ───────────────────────────────────────────────────────────────
  const kpiPill = (label, value, colorClass, customStyle = '') =>
    `<span style="display:inline-flex; align-items:center; gap:5px; background:rgba(255,255,255,0.05);
      border:1px solid rgba(255,255,255,0.1); border-radius:20px; padding:3px 10px;
      font-size:0.75rem; color:var(--text-secondary); white-space:nowrap; ${customStyle}">
      <span style="color:${colorClass}; font-weight:700;">${value}</span>
      <span style="color:var(--text-muted);">${label}</span>
    </span>`;

  const statBlock = (icon, title, value, sub) =>
    `<div style="background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.07);
      border-radius:10px; padding:10px 14px; min-width:0; flex:1;">
      <div style="font-size:0.68rem; color:var(--text-muted); margin-bottom:3px;">${icon} ${title}</div>
      <div style="font-size:0.9rem; font-weight:800; color:#fff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${value}">${value}</div>
      ${sub ? `<div style="font-size:0.68rem; color:var(--text-muted); margin-top:2px;">${sub}</div>` : ''}
    </div>`;

  const getDependenceBadge = (pct) => {
    if (pct > 20) {
      return '<span class="pill pill-danger" style="font-size:0.68rem; padding:2px 8px; font-weight:700;">Alta (>20%)</span>';
    }
    if (pct >= 10) {
      return '<span class="pill pill-warning" style="font-size:0.68rem; padding:2px 8px; font-weight:700;">Media (10-20%)</span>';
    }
    return '<span class="pill pill-success" style="font-size:0.68rem; padding:2px 8px; font-weight:700;">Baja (&lt;10%)</span>';
  };

  const renderLegendBlock = () => `
    <div style="margin-top:12px; padding:12px 14px; background:rgba(255,255,255,0.02); border:1px solid rgba(255,255,255,0.06); border-radius:8px;">
      <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:8px; flex-wrap:wrap; gap:6px;">
        <span style="font-size:0.72rem; font-weight:700; color:var(--text-muted); text-transform:uppercase; letter-spacing:0.05em;">
          📖 Leyenda de Indicadores — Desempeño Operativo por Ciudad y Tienda
        </span>
        <span style="font-size:0.68rem; color:var(--text-dim);">Fórmulas y Criterios Oficiales</span>
      </div>
      <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap:12px; font-size:0.73rem; color:var(--text-secondary); line-height:1.4;">
        <div>
          <div style="display:inline-flex; align-items:center; gap:6px; font-weight:700; color:#34d399; margin-bottom:2px;">
            <span class="table-legend-square" style="background:#10b981;"></span> Cobertura de Asistencia (%)
          </div>
          <div style="color:var(--text-muted); font-size:0.7rem;">
            <code>(Turnos Cubiertos ÷ Solicitados) × 100</code>. Meta: ≥95%. Proporción de la demanda requerida cubierta efectivamente por conductores.
          </div>
        </div>
        <div>
          <div style="display:inline-flex; align-items:center; gap:6px; font-weight:700; color:#f87171; margin-bottom:2px;">
            <span class="table-legend-square" style="background:#ef4444;"></span> Tasa de Cancelación (%)
          </div>
          <div style="color:var(--text-muted); font-size:0.7rem;">
            <code>(Cancelaciones Piloto ÷ Solicitados) × 100</code>. Tolerancia: ≤5%. Turnos cancelados por causas atribuibles al conductor.
          </div>
        </div>
        <div>
          <div style="display:inline-flex; align-items:center; gap:6px; font-weight:700; color:#22d3ee; margin-bottom:2px;">
            <span class="table-legend-square" style="background:#06b6d4;"></span> Reemplazos (Cantidad y %)
          </div>
          <div style="color:var(--text-muted); font-size:0.7rem;">
            <code>(Reemplazos ÷ Turnos Cubiertos) × 100</code>. Total de turnos asumidos por suplentes y su porcentaje sobre los turnos asistidos/cubiertos. Refleja la dependencia hacia la flota de respaldo.
          </div>
        </div>
        <div>
          <div style="display:inline-flex; align-items:center; gap:6px; font-weight:700; color:#fbbf24; margin-bottom:2px;">
            <span class="table-legend-square" style="background:#f59e0b;"></span> Productividad (paq/h)
          </div>
          <div style="color:var(--text-muted); font-size:0.7rem;">
            <code>Paquetes Entregados ÷ Horas Asistidas</code>. Meta: ≥1.50 paq/h. Ritmo operativo de entregas por cada hora asistida en ruta.
          </div>
        </div>
      </div>
    </div>
  `;

  // ── MODO TIENDA ───────────────────────────────────────────────────────────
  if (data.mode === 'store') {
    const { selectedCity: city, globalCityKpi: gk, stores, bestStore, worstStore, worstCanc, topReplaceStore, avgProd, storeCount, findings } = data;

    const covColor  = gk.coveragePct >= 90 ? '#34d399' : gk.coveragePct >= 80 ? '#fbbf24' : '#f87171';
    const cancColor = gk.cancelPct <= 10 ? '#34d399' : gk.cancelPct <= 20 ? '#fbbf24' : '#f87171';
    const prodColor = gk.prodPaqH >= 1.5 ? '#34d399' : gk.prodPaqH >= 0.8 ? '#fbbf24' : '#f87171';

    const tableRowsHtml = stores.map(st => {
      const covBadgeClass = st.kpi.coveragePct >= 95 ? 'badge-emerald' : (st.kpi.coveragePct >= 85 ? 'badge-amber' : 'badge-rose');
      const covSquareColor = st.kpi.coveragePct >= 95 ? '#10b981' : (st.kpi.coveragePct >= 85 ? '#f59e0b' : '#ef4444');
      const rowAlert = st.kpi.cancelPct > 20 || st.kpi.coveragePct < 85 ? 'background: rgba(239, 68, 68, 0.04);' : '';
      const safeStoreEnc = encodeURIComponent(st.name || '');
      const safeCityEnc = encodeURIComponent(city || '');

      return `
        <tr style="${rowAlert}" class="drilldown-row" onclick="handleCityStoreTableDrilldown('', decodeURIComponent('${safeStoreEnc}'))" title="🔍 Clic para consultar los registros detallados de ${escapeHtml(st.name)}">
          <td><strong>${escapeHtml(st.name)}</strong> <span class="drilldown-row-icon" aria-hidden="true">🔍</span></td>
          <td style="text-align:center;"><strong>${st.kpi.totalShifts}</strong></td>
          <td style="text-align:center;">
            <span class="table-pct-badge badge-emerald" title="Cubiertos: ${st.kpi.attended} de ${st.kpi.totalShifts}">
              <span class="table-legend-square" style="background:#10b981;"></span>
              ${st.kpi.attended}
            </span>
          </td>
          <td style="text-align:center;">
            <span class="table-pct-badge ${st.kpi.cancels > 0 ? 'badge-rose' : 'badge-muted'}" title="Cancelaciones: ${st.kpi.cancels} (${st.kpi.cancelPct}%)">
              <span class="table-legend-square" style="background:${st.kpi.cancels > 0 ? '#ef4444' : '#64748b'};"></span>
              ${st.kpi.cancels} <span style="font-size:0.7rem; opacity:0.85;">(${st.kpi.cancelPct}%)</span>
            </span>
          </td>
          <!-- REEMPLAZOS: Cantidad y Porcentaje -->
          <td style="text-align:center;">
            <span class="table-pct-badge ${st.kpi.reemplazos > 0 ? 'badge-cyan' : 'badge-muted'}" style="${st.kpi.reemplazos > 0 ? 'background:rgba(6,182,212,0.12); border:1px solid rgba(6,182,212,0.35); color:#22d3ee;' : ''}" title="Reemplazos: ${st.kpi.reemplazos} turnos de ${st.kpi.attended} cubiertos (${st.kpi.replacePct}%)">
              <span class="table-legend-square" style="background:${st.kpi.reemplazos > 0 ? '#06b6d4' : '#64748b'};"></span>
              <strong>${st.kpi.reemplazos}</strong> <span style="font-size:0.72rem; opacity:0.9;">(${st.kpi.replacePct}%)</span>
            </span>
          </td>
          <td style="text-align:center;">
            <span class="table-pct-badge ${covBadgeClass}" title="Cobertura: ${st.kpi.coveragePct}%">
              <span class="table-legend-square" style="background:${covSquareColor};"></span>
              ${st.kpi.coveragePct}%
            </span>
          </td>
          <td style="text-align:center; font-weight:700; color:#fbbf24;">
            ${st.kpi.prodPaqH} <span style="font-size:0.68rem; color:var(--text-muted); font-weight:400;">p/h</span>
          </td>
          <td style="text-align:center;">
            ${getDependenceBadge(st.kpi.replacePct)}
          </td>
        </tr>
      `;
    }).join('');

    container.innerHTML = `
      <div style="display:flex; align-items:center; gap:8px; margin-bottom:12px; flex-wrap:wrap;">
        <span style="font-size:0.82rem; font-weight:700; color:#a78bfa;">🏪 Desempeño Operativo por Tienda — ${escapeHtml(city)}</span>
        <span style="font-size:0.72rem; color:var(--text-muted);">${storeCount} tiendas con actividad en el periodo</span>
        <div style="display:flex; gap:6px; flex-wrap:wrap; margin-left:auto;">
          ${kpiPill('cobertura', gk.coveragePct + '%', covColor)}
          ${kpiPill('cancelac.', gk.cancelPct + '%', cancColor)}
          ${kpiPill('prod. promedio', avgProd + ' paq/h', prodColor)}
          ${kpiPill('reemplazos', `${gk.reemplazos} (${gk.replacePct}%)`, '#22d3ee', 'background:rgba(6,182,212,0.1); border-color:rgba(6,182,212,0.25);')}
        </div>
      </div>
      <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap:10px; margin-bottom:14px;">
        ${bestStore  ? statBlock('🥇', 'Mayor Productividad',    escapeHtml(bestStore.name),  `${bestStore.kpi.prodPaqH} paq/h · ${bestStore.kpi.coveragePct}% cob.`) : ''}
        ${worstStore ? statBlock('⚠️', 'Menor Cobertura',         escapeHtml(worstStore.name), `${worstStore.kpi.coveragePct}% cob. · ${worstStore.kpi.packages} pedidos`) : ''}
        ${worstCanc  ? statBlock('🔴', 'Mayor Cancelación',       escapeHtml(worstCanc.name),  `${worstCanc.kpi.cancelPct}% tasa cancela.`) : ''}
        ${topReplaceStore ? statBlock('🔄', 'Mayor Dependencia Reemplazos', escapeHtml(topReplaceStore.name), `${topReplaceStore.kpi.reemplazos} repl. (${topReplaceStore.kpi.replacePct}%)`) : ''}
        ${statBlock('📦', 'Pedidos Totales', gk.packages.toLocaleString(), `${gk.hours.toFixed(0)}h operativas · ${storeCount} tiendas`)}
      </div>

      <!-- TABLA DETALLE DESEMPEÑO POR TIENDA -->
      <div style="margin-top:14px; overflow-x:auto; border:1px solid rgba(255,255,255,0.08); border-radius:8px;">
        <table class="data-table" style="width:100%; min-width:820px; font-size:0.8rem; margin:0;">
          <thead>
            <tr>
              <th style="text-align:left; min-width:180px;">Tienda / Punto</th>
              <th style="text-align:center; min-width:85px;">Turnos Prog.</th>
              <th style="text-align:center; min-width:85px;"><span class="table-legend-square" style="background:#10b981;"></span> Cubiertos</th>
              <th style="text-align:center; min-width:95px;"><span class="table-legend-square" style="background:#ef4444;"></span> Cancelaciones</th>
              <th style="text-align:center; min-width:130px;"><span class="table-legend-square" style="background:#06b6d4;"></span> Reemplazos (Cant. y %)</th>
              <th style="text-align:center; min-width:95px;"><span class="table-legend-square" style="background:#10b981;"></span> % Cobertura</th>
              <th style="text-align:center; min-width:95px;"><span class="table-legend-square" style="background:#f59e0b;"></span> Prod. (paq/h)</th>
              <th style="text-align:center; min-width:105px;">Dependencia</th>
            </tr>
          </thead>
          <tbody>
            ${tableRowsHtml}
          </tbody>
          <tfoot>
            <tr style="background:rgba(255,255,255,0.04); font-weight:700; border-top:1px solid rgba(255,255,255,0.12);">
              <td>TOTAL CONSOLIDADO (${escapeHtml(city)})</td>
              <td style="text-align:center;">${gk.totalShifts}</td>
              <td style="text-align:center; color:#34d399;">${gk.attended}</td>
              <td style="text-align:center; color:#f87171;">${gk.cancels} (${gk.cancelPct}%)</td>
              <td style="text-align:center; color:#22d3ee;">${gk.reemplazos} (${gk.replacePct}%)</td>
              <td style="text-align:center; color:${covColor};">${gk.coveragePct}%</td>
              <td style="text-align:center; color:#fbbf24;">${gk.prodPaqH} p/h</td>
              <td style="text-align:center;">${getDependenceBadge(gk.replacePct)}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <!-- LEYENDA DE INDICADORES -->
      ${renderLegendBlock()}

      <!-- HALLAZGOS Y RECOMENDACIONES -->
      <div style="border-top:1px solid rgba(255,255,255,0.06); padding-top:12px; margin-top:12px;">
        <div style="font-size:0.72rem; font-weight:700; color:var(--text-muted); letter-spacing:0.05em; margin-bottom:8px; text-transform:uppercase;">💡 Hallazgos y Recomendaciones Operativas</div>
        <div style="display:flex; flex-direction:column; gap:6px;">
          ${findings.map(f => `
            <div style="display:flex; gap:8px; font-size:0.78rem; color:var(--text-secondary); line-height:1.5;">
              <span style="flex-shrink:0;">${f.icon}</span>
              <span>${f.text}</span>
            </div>`).join('')}
        </div>
      </div>
    `;
    return;
  }

  // ── MODO CIUDAD ───────────────────────────────────────────────────────────
  const { globalKpi: gk, cities, bestCity, alertCity, highCancCity, topReplaceCity, avgProd, cityCount, findings } = data;

  const covColor  = gk.coveragePct >= 90 ? '#34d399' : gk.coveragePct >= 80 ? '#fbbf24' : '#f87171';
  const cancColor = gk.cancelPct <= 10 ? '#34d399' : gk.cancelPct <= 20 ? '#fbbf24' : '#f87171';
  const prodColor = gk.prodPaqH >= 1.5 ? '#34d399' : gk.prodPaqH >= 0.8 ? '#fbbf24' : '#f87171';

  const tableRowsHtml = cities.map(c => {
    const covBadgeClass = c.kpi.coveragePct >= 95 ? 'badge-emerald' : (c.kpi.coveragePct >= 85 ? 'badge-amber' : 'badge-rose');
    const covSquareColor = c.kpi.coveragePct >= 95 ? '#10b981' : (c.kpi.coveragePct >= 85 ? '#f59e0b' : '#ef4444');
    const rowAlert = c.kpi.cancelPct > 20 || c.kpi.coveragePct < 85 ? 'background: rgba(239, 68, 68, 0.04);' : '';
    const safeCityEnc = encodeURIComponent(c.name || '');

    return `
      <tr style="${rowAlert}" class="drilldown-row" onclick="handleCityStoreTableDrilldown(decodeURIComponent('${safeCityEnc}'), '')" title="🔍 Clic para consultar los registros detallados de ${escapeHtml(c.name)}">
        <td><strong>${escapeHtml(c.name)}</strong> <span class="drilldown-row-icon" aria-hidden="true">🔍</span></td>
        <td style="text-align:center;"><strong>${c.kpi.totalShifts}</strong></td>
        <td style="text-align:center;">
          <span class="table-pct-badge badge-emerald" title="Cubiertos: ${c.kpi.attended} de ${c.kpi.totalShifts}">
            <span class="table-legend-square" style="background:#10b981;"></span>
            ${c.kpi.attended}
          </span>
        </td>
        <td style="text-align:center;">
          <span class="table-pct-badge ${c.kpi.cancels > 0 ? 'badge-rose' : 'badge-muted'}" title="Cancelaciones: ${c.kpi.cancels} (${c.kpi.cancelPct}%)">
            <span class="table-legend-square" style="background:${c.kpi.cancels > 0 ? '#ef4444' : '#64748b'};"></span>
            ${c.kpi.cancels} <span style="font-size:0.7rem; opacity:0.85;">(${c.kpi.cancelPct}%)</span>
          </span>
        </td>
        <!-- REEMPLAZOS: Cantidad y Porcentaje -->
        <td style="text-align:center;">
          <span class="table-pct-badge ${c.kpi.reemplazos > 0 ? 'badge-cyan' : 'badge-muted'}" style="${c.kpi.reemplazos > 0 ? 'background:rgba(6,182,212,0.12); border:1px solid rgba(6,182,212,0.35); color:#22d3ee;' : ''}" title="Reemplazos: ${c.kpi.reemplazos} turnos de ${c.kpi.attended} cubiertos (${c.kpi.replacePct}%)">
            <span class="table-legend-square" style="background:${c.kpi.reemplazos > 0 ? '#06b6d4' : '#64748b'};"></span>
            <strong>${c.kpi.reemplazos}</strong> <span style="font-size:0.72rem; opacity:0.9;">(${c.kpi.replacePct}%)</span>
          </span>
        </td>
        <td style="text-align:center;">
          <span class="table-pct-badge ${covBadgeClass}" title="Cobertura: ${c.kpi.coveragePct}%">
            <span class="table-legend-square" style="background:${covSquareColor};"></span>
            ${c.kpi.coveragePct}%
          </span>
        </td>
        <td style="text-align:center; font-weight:700; color:#fbbf24;">
          ${c.kpi.prodPaqH} <span style="font-size:0.68rem; color:var(--text-muted); font-weight:400;">p/h</span>
        </td>
        <td style="text-align:center;">
          ${getDependenceBadge(c.kpi.replacePct)}
        </td>
      </tr>
    `;
  }).join('');

  container.innerHTML = `
    <div style="display:flex; align-items:center; gap:8px; margin-bottom:12px; flex-wrap:wrap;">
      <span style="font-size:0.82rem; font-weight:700; color:#38bdf8;">🏙️ Desempeño Operativo General — Todas las Ciudades</span>
      <span style="font-size:0.72rem; color:var(--text-muted);">${cityCount} ciudades con actividad en el periodo</span>
      <div style="display:flex; gap:6px; flex-wrap:wrap; margin-left:auto;">
        ${kpiPill('cobertura', gk.coveragePct + '%', covColor)}
        ${kpiPill('cancelac.', gk.cancelPct + '%', cancColor)}
        ${kpiPill('prod. promedio', avgProd + ' paq/h', prodColor)}
        ${kpiPill('reemplazos', `${gk.reemplazos} (${gk.replacePct}%)`, '#22d3ee', 'background:rgba(6,182,212,0.1); border-color:rgba(6,182,212,0.25);')}
      </div>
    </div>
    <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap:10px; margin-bottom:14px;">
      ${bestCity    ? statBlock('🥇', 'Mayor Productividad',    escapeHtml(bestCity.name),    `${bestCity.kpi.prodPaqH} paq/h · ${bestCity.kpi.coveragePct}% cob.`) : ''}
      ${alertCity   ? statBlock('⚠️', 'Menor Cobertura',         escapeHtml(alertCity.name),   `${alertCity.kpi.coveragePct}% cob. · ${alertCity.kpi.cancelPct}% cancela.`) : ''}
      ${highCancCity ? statBlock('🔴', 'Mayor Cancelación',      escapeHtml(highCancCity.name), `${highCancCity.kpi.cancelPct}% tasa cancela.`) : ''}
      ${topReplaceCity ? statBlock('🔄', 'Mayor Dependencia Reemplazos', escapeHtml(topReplaceCity.name), `${topReplaceCity.kpi.reemplazos} repl. (${topReplaceCity.kpi.replacePct}%)`) : ''}
      ${statBlock('📦', 'Pedidos Totales', gk.packages.toLocaleString(), `${gk.hours.toFixed(0)}h operativas · ${cityCount} ciudades`)}
    </div>

    <!-- TABLA DETALLE DESEMPEÑO POR CIUDAD -->
    <div style="margin-top:14px; overflow-x:auto; border:1px solid rgba(255,255,255,0.08); border-radius:8px;">
      <table class="data-table" style="width:100%; min-width:820px; font-size:0.8rem; margin:0;">
        <thead>
          <tr>
            <th style="text-align:left; min-width:180px;">Ciudad</th>
            <th style="text-align:center; min-width:85px;">Turnos Prog.</th>
            <th style="text-align:center; min-width:85px;"><span class="table-legend-square" style="background:#10b981;"></span> Cubiertos</th>
            <th style="text-align:center; min-width:95px;"><span class="table-legend-square" style="background:#ef4444;"></span> Cancelaciones</th>
            <th style="text-align:center; min-width:130px;"><span class="table-legend-square" style="background:#06b6d4;"></span> Reemplazos (Cant. y %)</th>
            <th style="text-align:center; min-width:95px;"><span class="table-legend-square" style="background:#10b981;"></span> % Cobertura</th>
            <th style="text-align:center; min-width:95px;"><span class="table-legend-square" style="background:#f59e0b;"></span> Prod. (paq/h)</th>
            <th style="text-align:center; min-width:105px;">Dependencia</th>
          </tr>
        </thead>
        <tbody>
          ${tableRowsHtml}
        </tbody>
        <tfoot>
          <tr style="background:rgba(255,255,255,0.04); font-weight:700; border-top:1px solid rgba(255,255,255,0.12);">
            <td>TOTAL CONSOLIDADO NACIONAL</td>
            <td style="text-align:center;">${gk.totalShifts}</td>
            <td style="text-align:center; color:#34d399;">${gk.attended}</td>
            <td style="text-align:center; color:#f87171;">${gk.cancels} (${gk.cancelPct}%)</td>
            <td style="text-align:center; color:#22d3ee;">${gk.reemplazos} (${gk.replacePct}%)</td>
            <td style="text-align:center; color:${covColor};">${gk.coveragePct}%</td>
            <td style="text-align:center; color:#fbbf24;">${gk.prodPaqH} p/h</td>
            <td style="text-align:center;">${getDependenceBadge(gk.replacePct)}</td>
          </tr>
        </tfoot>
      </table>
    </div>

    <!-- LEYENDA DE INDICADORES -->
    ${renderLegendBlock()}

    <!-- HALLAZGOS Y RECOMENDACIONES -->
    <div style="border-top:1px solid rgba(255,255,255,0.06); padding-top:12px; margin-top:12px;">
      <div style="font-size:0.72rem; font-weight:700; color:var(--text-muted); letter-spacing:0.05em; margin-bottom:8px; text-transform:uppercase;">💡 Hallazgos y Recomendaciones Operativas</div>
      <div style="display:flex; flex-direction:column; gap:6px;">
        ${findings.map(f => `
          <div style="display:flex; gap:8px; font-size:0.78rem; color:var(--text-secondary); line-height:1.5;">
            <span style="flex-shrink:0;">${f.icon}</span>
            <span>${f.text}</span>
          </div>`).join('')}
      </div>
    </div>
  `;
}


// ============================================================
// INTEGRACIÓN DEL CENTRO DE INTELIGENCIA OPERATIVA (FASE 2)
// ============================================================

function updateIntelligenceBadge() {
  const badge = document.getElementById('tabBadgeIntelligence');
  if (!badge) return;

  if (typeof OperationalRulesEngine !== 'undefined') {
    const rulesEval = OperationalRulesEngine.evaluateOperationalContext(AppState.filteredMalla || []);
    const critCount = rulesEval.criticalCount || 0;
    if (critCount > 0) {
      badge.textContent = `${critCount} Críticas`;
      badge.className = 'tab-badge tab-badge-alert';
    } else {
      badge.textContent = 'IA & Reglas';
      badge.className = 'tab-badge';
    }
  }
}

function renderIntelligenceCenter() {
  const filtered = AppState.filteredMalla || [];
  const kpis = typeof calculateModulo1Kpis === 'function' ? calculateModulo1Kpis(filtered) : null;

  if (typeof OperationalRulesEngine === 'undefined' || typeof OperationalAIAnalyst === 'undefined') {
    console.warn('Motores de Inteligencia Operativa no disponibles en el entorno');
    return;
  }

  // 1. Evaluación determinística de reglas
  const rulesEval = OperationalRulesEngine.evaluateOperationalContext(filtered);

  // 2. Generar resumen ejecutivo
  const execSummary = OperationalAIAnalyst.generateExecutiveSummary(filtered, kpis, rulesEval);

  // 3. Pintar Hero y Salud Operativa
  const healthBadge = document.getElementById('intelHealthBadge');
  const summaryEl = document.getElementById('intelSummaryText');
  const scoreEl = document.getElementById('intelHealthScore');
  const compCov = document.getElementById('scoreCompCoverage');
  const barCov = document.getElementById('barCompCoverage');
  const compCan = document.getElementById('scoreCompCancels');
  const barCan = document.getElementById('barCompCancels');
  const compPrd = document.getElementById('scoreCompProd');
  const barPrd = document.getElementById('barCompProd');

  if (healthBadge) {
    healthBadge.textContent = execSummary.statusLabel;
    healthBadge.style.background = execSummary.statusColor + '20';
    healthBadge.style.color = execSummary.statusColor;
    healthBadge.style.borderColor = execSummary.statusColor + '40';
  }

  if (summaryEl) {
    summaryEl.innerHTML = execSummary.summaryText.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  }

  if (scoreEl) {
    scoreEl.textContent = `${execSummary.healthScore}/100`;
    scoreEl.style.color = execSummary.statusColor;
  }

  if (compCov && barCov) {
    const v = execSummary.healthComponents?.cobertura || 0;
    compCov.textContent = `${v}%`;
    barCov.style.width = `${v}%`;
  }
  if (compCan && barCan) {
    const v = execSummary.healthComponents?.cancelaciones || 0;
    compCan.textContent = `${v}%`;
    barCan.style.width = `${v}%`;
  }
  if (compPrd && barPrd) {
    const v = execSummary.healthComponents?.productividad || 0;
    compPrd.textContent = `${v}%`;
    barPrd.style.width = `${v}%`;
  }

  // 4. Renderizar Alertas del Motor de Reglas
  const alertsContainer = document.getElementById('intelAlertsContainer');
  const countBadge = document.getElementById('alertsCountBadge');

  if (countBadge) {
    countBadge.textContent = `${rulesEval.alertsCount} Alertas`;
    countBadge.style.background = rulesEval.criticalCount > 0 ? '#ef4444' : '#10b981';
  }

  if (alertsContainer) {
    if (!rulesEval.alerts || rulesEval.alerts.length === 0) {
      alertsContainer.innerHTML = `
        <div style="text-align: center; padding: 36px 20px; color: var(--text-muted); font-size: 0.85rem; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px;">
          <span style="font-size: 1.8rem;">✅</span>
          <strong style="color: #34d399; font-size: 0.95rem;">Operación Dentro de Parámetros</strong>
          <span style="color: var(--text-dim); max-width: 420px; line-height: 1.4;">No se detectan anomalías operativas bajo los filtros seleccionados. Todas las condiciones cumplen las reglas.</span>
        </div>
      `;
    } else {
      const priorityColors = {
        'CRITICO': { bg: 'rgba(239, 68, 68, 0.12)', border: '#ef4444', text: '#fca5a5' },
        'ALTO': { bg: 'rgba(245, 158, 11, 0.12)', border: '#f59e0b', text: '#fcd34d' },
        'POSITIVO': { bg: 'rgba(16, 185, 129, 0.12)', border: '#10b981', text: '#6ee7b7' },
        'PREVENTIVO': { bg: 'rgba(59, 130, 246, 0.12)', border: '#3b82f6', text: '#93c5fd' }
      };

      alertsContainer.innerHTML = rulesEval.alerts.map(a => {
        const col = priorityColors[a.priority] || priorityColors['PREVENTIVO'];
        return `
          <div style="background: ${col.bg}; border-left: 3px solid ${col.border}; border-radius: 6px; padding: 12px 14px; display: flex; flex-direction: column; gap: 6px;">
            <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 8px;">
              <span style="font-weight: 700; font-size: 0.84rem; color: #fff;">
                ${a.priority === 'CRITICO' ? '🚨' : (a.priority === 'POSITIVO' ? '⭐' : '⚠️')} ${escapeHtml(a.ruleName)} — ${escapeHtml(a.entityName)}
              </span>
              <span style="font-size: 0.68rem; font-weight: 800; padding: 2px 6px; border-radius: 4px; background: ${col.border}; color: #fff; text-transform: uppercase;">
                ${a.priority}
              </span>
            </div>
            <div style="font-size: 0.78rem; color: #cbd5e1; line-height: 1.4;">
              <strong>Evidencia:</strong> ${escapeHtml(a.evidence)}
            </div>
            <div style="font-size: 0.76rem; color: #a78bfa; line-height: 1.4; display: flex; justify-content: space-between; align-items: center; margin-top: 4px;">
              <span>💡 <strong>Acción:</strong> ${escapeHtml(a.recommendation)}</span>
              <button class="btn btn-secondary" onclick="handleCreateDecisionFromAlert('${a.id}')" style="font-size: 0.7rem; padding: 2px 8px; flex-shrink: 0; margin-left: 8px;">
                + Registrar Acción
              </button>
            </div>
          </div>
        `;
      }).join('');
    }
  }

  // 5. Renderizar Auditoría de Calidad de Datos
  const dqContainer = document.getElementById('intelDataQualityContainer');
  const dqBadge = document.getElementById('intelDataQualityBadge');
  const dq = execSummary.dataQuality;
  if (dqBadge && dq) {
    dqBadge.textContent = `${dq.totalIssues} Hallazgo${dq.totalIssues === 1 ? '' : 's'}`;
    dqBadge.style.background = dq.totalIssues > 0 ? 'rgba(245, 158, 11, 0.22)' : 'rgba(16, 185, 129, 0.2)';
    dqBadge.style.color = dq.totalIssues > 0 ? '#fcd34d' : '#6ee7b7';
  }
  if (dqContainer && dq) {
    if (dq.totalIssues === 0) {
      dqContainer.innerHTML = `<div style="font-size:0.82rem; color:#6ee7b7; padding:10px 12px; background:rgba(16,185,129,0.08); border-radius:8px;">✅ Sin anomalías ni duplicados detectados en ${dq.auditedCount.toLocaleString()} registros auditados.</div>`;
    } else {
      const sevStyles = {
        'Error': { bg: 'rgba(239,68,68,0.1)', border: '#ef4444', badge: '#ef4444' },
        'Anomalía': { bg: 'rgba(245,158,11,0.1)', border: '#f59e0b', badge: '#d97706' },
        'Inconsistencia': { bg: 'rgba(139,92,246,0.1)', border: '#8b5cf6', badge: '#7c3aed' },
        'Advertencia': { bg: 'rgba(59,130,246,0.1)', border: '#3b82f6', badge: '#2563eb' }
      };
      dqContainer.innerHTML = dq.findings.map(f => {
        const st = sevStyles[f.severity] || sevStyles['Advertencia'];
        const samplesHtml = f.samples && f.samples.length
          ? `<div style="font-size:0.72rem; color:#94a3b8; margin-top:4px;">Ejemplos: ${f.samples.map(s => escapeHtml(s)).join(' · ')}</div>`
          : '';
        return `
          <div style="background:${st.bg}; border-left:3px solid ${st.border}; border-radius:6px; padding:10px 12px;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
              <strong style="font-size:0.82rem; color:#fff;">${escapeHtml(f.title)}</strong>
              <span style="font-size:0.68rem; font-weight:800; padding:2px 7px; border-radius:4px; background:${st.badge}; color:#fff; text-transform:uppercase;">${escapeHtml(f.severity)} · ${f.count}</span>
            </div>
            <div style="font-size:0.77rem; color:#cbd5e1; margin-top:3px;">${escapeHtml(f.description)}</div>
            ${samplesHtml}
          </div>
        `;
      }).join('');
    }
  }

  // 6. Renderizar Decisiones Operativas
  renderDecisionsTable();
}

function renderDecisionsTable() {
  const tbody = document.getElementById('intelDecisionsTbody');
  if (!tbody || typeof OperationalAIAnalyst === 'undefined') return;

  const decisions = OperationalAIAnalyst.getSavedDecisions();
  if (decisions.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" style="text-align: center; padding: 32px 20px; color: var(--text-muted); font-size: 0.82rem;">
          <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px;">
            <span style="font-size: 1.6rem;">📋</span>
            <strong style="color: #fff; font-size: 0.9rem;">Sin decisiones registradas aún</strong>
            <span style="color: var(--text-dim); max-width: 440px; line-height: 1.4;">Haz clic en <strong>"+ Registrar Acción"</strong> en cualquier alerta operativa para iniciar el seguimiento y trazabilidad.</span>
          </div>
        </td>
      </tr>
    `;
    return;
  }

  const statusBadges = {
    'Pendiente': 'pill-neutral',
    'En gestión': 'pill-average',
    'Implementada': 'pill-productive',
    'Resuelta': 'pill-super-productive'
  };

  tbody.innerHTML = decisions.map(d => `
    <tr>
      <td style="font-weight: 600; color: #fff;">${escapeHtml(d.action)}</td>
      <td style="color: #94a3b8;">${escapeHtml(d.entityName || 'General')}</td>
      <td style="text-align: center; color: #cbd5e1;">${escapeHtml(d.assignee || 'Coordinación')}</td>
      <td style="text-align: center;">
        <span class="pill ${statusBadges[d.status] || 'pill-neutral'}" style="font-size: 0.7rem; padding: 2px 8px;">
          ${escapeHtml(d.status)}
        </span>
      </td>
      <td style="text-align: center;">
        <select onchange="handleUpdateDecisionStatus('${d.id}', this.value)" style="background: rgba(15,23,42,0.8); color:#fff; border:1px solid rgba(255,255,255,0.15); border-radius:4px; font-size:0.72rem; padding:2px 4px;">
          <option value="Pendiente" ${d.status === 'Pendiente' ? 'selected' : ''}>Pendiente</option>
          <option value="En gestión" ${d.status === 'En gestión' ? 'selected' : ''}>En gestión</option>
          <option value="Implementada" ${d.status === 'Implementada' ? 'selected' : ''}>Implementada</option>
          <option value="Resuelta" ${d.status === 'Resuelta' ? 'selected' : ''}>Resuelta</option>
        </select>
      </td>
    </tr>
  `).join('');
}

function handleCreateDecisionFromAlert(alertId) {
  if (typeof OperationalRulesEngine === 'undefined' || typeof OperationalAIAnalyst === 'undefined') return;
  const filtered = AppState.filteredMalla || [];
  const rulesEval = OperationalRulesEngine.evaluateOperationalContext(filtered);
  const targetAlert = rulesEval.alerts.find(a => a.id === alertId);

  if (!targetAlert) {
    alert('Alerta no encontrada en el contexto actual.');
    return;
  }

  const actionText = prompt(`Registrar acción de seguimiento para ${targetAlert.entityName}:`, targetAlert.recommendation);
  if (!actionText) return;

  const assignee = prompt('Asignar responsable de la acción (Ej: Coordinador Bogotá, Supervisor Tienda):', 'Coordinador Operativo');

  OperationalAIAnalyst.saveDecision({
    alertId: targetAlert.id,
    action: actionText,
    entityName: targetAlert.entityName,
    city: targetAlert.city,
    assignee: assignee || 'Coordinación'
  });

  renderDecisionsTable();
}

function handleUpdateDecisionStatus(decisionId, newStatus) {
  if (typeof OperationalAIAnalyst === 'undefined') return;
  OperationalAIAnalyst.updateDecisionStatus(decisionId, newStatus);
  renderDecisionsTable();
}

function setupIntelligenceEventListeners() {
  // Input y Botón de Consulta IA
  const inputEl = document.getElementById('intelChatInput');
  const sendBtn = document.getElementById('btnIntelSendChat');
  const clearBtn = document.getElementById('btnIntelClearChat');
  const chatHist = document.getElementById('intelChatHistory');

  function submitChatQuery(q) {
    const query = q || (inputEl?.value || '').trim();
    if (!query) return;

    if (inputEl) inputEl.value = '';

    // Si contiene la bienvenida centrada inicial, removerla antes de insertar los mensajes de conversación
    const welcomeEl = chatHist ? chatHist.querySelector('.intel-welcome-empty') : null;
    if (welcomeEl) {
      welcomeEl.remove();
    }

    // Append mensaje del usuario
    if (chatHist) {
      chatHist.innerHTML += `
        <div style="background: rgba(139, 92, 246, 0.15); border: 1px solid rgba(139, 92, 246, 0.3); padding: 10px 14px; border-radius: 8px; font-size: 0.83rem; color: #fff; align-self: flex-end; max-width: 85%;">
          🧑‍💼 ${escapeHtml(query)}
        </div>
      `;
      chatHist.scrollTop = chatHist.scrollHeight;
    }

    // Procesar con OperationalAIAnalyst
    setTimeout(() => {
      if (typeof OperationalAIAnalyst === 'undefined' || typeof OperationalRulesEngine === 'undefined') return;
      const filtered = AppState.filteredMalla || [];
      const kpis = typeof calculateModulo1Kpis === 'function' ? calculateModulo1Kpis(filtered) : null;
      const rulesEval = OperationalRulesEngine.evaluateOperationalContext(filtered);

      const response = OperationalAIAnalyst.answerQuery(query, filtered, kpis, rulesEval);

      if (chatHist) {
        const formattedAnswer = response.answer
          .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
          .replace(/\n/g, '<br/>');

        chatHist.innerHTML += `
          <div style="background: rgba(30, 41, 59, 0.7); border-left: 3px solid #8b5cf6; padding: 12px 14px; border-radius: 8px; font-size: 0.84rem; line-height: 1.5; color: #e2e8f0; align-self: flex-start; max-width: 90%;">
            ${formattedAnswer}
          </div>
        `;
        chatHist.scrollTop = chatHist.scrollHeight;
      }
    }, 120);
  }

  sendBtn?.addEventListener('click', () => submitChatQuery());
  inputEl?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') submitChatQuery();
  });

  // Botones de preguntas predefinidas
  document.querySelectorAll('.intel-prompt-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const q = btn.getAttribute('data-query');
      submitChatQuery(q);
    });
  });

  // Limpiar chat
  clearBtn?.addEventListener('click', () => {
    if (chatHist) {
      chatHist.innerHTML = `
        <div class="intel-welcome-empty" style="margin: auto; padding: 26px 20px; background: rgba(30, 41, 59, 0.55); border: 1px solid rgba(139, 92, 246, 0.22); border-radius: 12px; text-align: center; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; max-width: 480px;">
          <div style="width: 44px; height: 44px; border-radius: 50%; background: rgba(139, 92, 246, 0.2); border: 1px solid rgba(139, 92, 246, 0.4); display: flex; align-items: center; justify-content: center; font-size: 1.4rem;">
            🤖
          </div>
          <strong style="color: #fff; font-size: 0.95rem;">¡Hola! Soy tu Analista Operativo IA</strong>
          <p style="color: #cbd5e1; font-size: 0.82rem; line-height: 1.55; margin: 0; text-align: center;">
            El historial fue limpiado. Selecciona una pregunta rápida arriba o escribe tu consulta operativa bajo los filtros activos.
          </p>
        </div>
      `;
    }
  });
}

// ============================================================
// HANDLERS GLOBALES PARA DRILL-DOWN INTERACTIVO (TARJETAS Y TABLAS)
// ============================================================

/**
 * Drill-down al hacer clic en las Tarjetas KPI 2 (Cancelación) o 4 (Vacantes)
 */
function handleKpiCardDrilldown(clickAction, cardLabel, cardIcon) {
  if (typeof DrilldownEngine === 'undefined') return;

  if (clickAction === 'card_cancellations') {
    DrilldownEngine.openModal({
      type: 'card_cancellations',
      title: '🚫 Detalle de Cancelaciones Operativas',
      subtitle: 'Registros de turnos cancelados en el periodo activo con su respectiva tienda, horario y causal',
      icon: '🚫'
    });
  } else if (clickAction === 'card_vacancies') {
    DrilldownEngine.openModal({
      type: 'card_vacancies',
      title: '⚠️ Detalle de Cupos Faltantes (Vacantes)',
      subtitle: 'Turnos que quedaron descubiertos sin reemplazo efectivo en la misma tienda, fecha y franja horaria',
      icon: '⚠️'
    });
  }
}

/**
 * Drill-down al hacer clic en filas de la Tabla 1: Cobertura por Tienda
 */
function handleTableStoreDrilldown(storeName, cityName) {
  if (typeof DrilldownEngine === 'undefined') return;

  DrilldownEngine.openModal({
    type: 'table_store_coverage',
    title: `🏪 Cobertura y Faltantes — ${storeName || 'Tienda'}`,
    subtitle: `Registros de programación, cobertura y suplencias en ${cityName ? cityName + ' · ' : ''}${storeName}`,
    icon: '🏪',
    options: { store: storeName, city: cityName, scope: 'modulo3' }
  });
}

/**
 * Drill-down al hacer clic en filas de la Tabla 3: Desempeño Operativo por Ciudad o Tienda
 */
function handleCityStoreTableDrilldown(cityName, storeName) {
  if (typeof DrilldownEngine === 'undefined') return;

  if (cityName) {
    DrilldownEngine.openModal({
      type: 'table_city_store_performance',
      title: `🏙️ Desempeño Operativo — Ciudad ${cityName}`,
      subtitle: `Todos los turnos programados, asistidos y reemplazos de las tiendas de ${cityName}`,
      icon: '🏙️',
      options: { city: cityName, scope: 'modulo3' }
    });
  } else if (storeName) {
    DrilldownEngine.openModal({
      type: 'table_city_store_performance',
      title: `🏪 Desempeño Operativo — Tienda ${storeName.split(' - ')[0]}`,
      subtitle: `Historial de turnos y cumplimiento operativo de ${storeName}`,
      icon: '🏪',
      options: { store: storeName, scope: 'modulo3' }
    });
  }
}


