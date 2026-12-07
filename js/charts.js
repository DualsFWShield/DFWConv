/**
 * charts.js — Pure SVG & HTML Interactive Charts for DFWConv
 * Strictly consumes DFWS-Core CSS tokens (--dfws-*) with zero hardcoded colors.
 */

import { formatDateShort, formatNumber } from './analytics.js';

function el(tag, attrs = {}, text = '') {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v != null) node.setAttribute(k, String(v));
  }
  if (text) node.textContent = text;
  return node;
}

function svgEl(tag, attrs = {}, text = '') {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v != null) node.setAttribute(k, String(v));
  }
  if (text) node.textContent = text;
  return node;
}

/**
 * Render an interactive GitHub-style activity heatmap for a given year (or rolling 52 weeks).
 */
export function renderGitHubHeatmap(container, analytics, { year, onYearChange, onDayClick } = {}) {
  container.innerHTML = '';
  const years = analytics.years || [];
  const activeYear = years.includes(year) ? year : years[years.length - 1] || new Date().getFullYear();

  const header = el('div', { class: 'conv-heatmap-head' });
  const yearTabs = el('div', { class: 'conv-year-tabs' });
  years.forEach((yr) => {
    const btn = el('button', {
      type: 'button',
      class: `dfws-pill ${yr === activeYear ? 'dfws-pill--active' : ''}`
    }, String(yr));
    btn.addEventListener('click', () => {
      if (typeof onYearChange === 'function') onYearChange(yr);
    });
    yearTabs.appendChild(btn);
  });
  header.appendChild(yearTabs);

  const legend = el('div', { class: 'conv-heatmap-legend' });
  legend.appendChild(el('span', { class: 'conv-muted-xs' }, 'Moins'));
  for (let lvl = 0; lvl <= 4; lvl++) {
    legend.appendChild(el('span', { class: `conv-hm-swatch conv-hm-lvl-${lvl}`, title: `Niveau ${lvl}` }));
  }
  legend.appendChild(el('span', { class: 'conv-muted-xs' }, 'Plus'));
  header.appendChild(legend);
  container.appendChild(header);

  // Build 53-week grid for activeYear
  const jan1 = new Date(activeYear, 0, 1);
  const dec31 = new Date(activeYear, 11, 31);
  const startOffset = (jan1.getDay() + 6) % 7; // Monday = 0
  const gridStart = new Date(activeYear, 0, 1 - startOffset);

  const days = [];
  let maxDayCount = 1;
  for (let d = new Date(gridStart); d <= dec31 || days.length % 7 !== 0; d.setDate(d.getDate() + 1)) {
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const inYear = d.getFullYear() === activeYear;
    const entry = inYear ? analytics.dailyMap.get(key) : null;
    const count = entry ? entry.count : 0;
    if (count > maxDayCount) maxDayCount = count;
    days.push({ date: new Date(d), key, inYear, count, entry });
  }

  const weeks = Math.ceil(days.length / 7);
  const cell = 13;
  const gap = 3;
  const padLeft = 28;
  const padTop = 20;
  const width = padLeft + weeks * (cell + gap) + 6;
  const height = padTop + 7 * (cell + gap) + 4;

  const scrollWrap = el('div', { class: 'conv-heatmap-scroll' });
  const svg = svgEl('svg', {
    class: 'conv-heatmap-svg',
    viewBox: `0 0 ${width} ${height}`,
    role: 'img',
    'aria-label': `Carte d'activité ${activeYear}`
  });

  // Weekday labels (Lun, Mer, Ven)
  [
    { row: 0, label: 'Lun' },
    { row: 2, label: 'Mer' },
    { row: 4, label: 'Ven' },
    { row: 6, label: 'Dim' }
  ].forEach(({ row, label }) => {
    const txt = svgEl('text', {
      x: 0,
      y: padTop + row * (cell + gap) + 10,
      class: 'conv-svg-label'
    }, label);
    svg.appendChild(txt);
  });

  // Month labels
  const monthNames = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];
  let lastMonth = -1;
  for (let w = 0; w < weeks; w++) {
    const firstInCol = days[w * 7];
    if (firstInCol && firstInCol.inYear && firstInCol.date.getMonth() !== lastMonth) {
      lastMonth = firstInCol.date.getMonth();
      const txt = svgEl('text', {
        x: padLeft + w * (cell + gap),
        y: 12,
        class: 'conv-svg-label'
      }, monthNames[lastMonth]);
      svg.appendChild(txt);
    }
  }

  const tooltip = el('div', { class: 'conv-heatmap-tooltip', hidden: '' });

  days.forEach((d, idx) => {
    if (!d.inYear) return;
    const col = Math.floor(idx / 7);
    const row = idx % 7;
    const ratio = d.count / maxDayCount;
    const level = d.count === 0 ? 0 : ratio < 0.2 ? 1 : ratio < 0.45 ? 2 : ratio < 0.75 ? 3 : 4;

    const rect = svgEl('rect', {
      x: padLeft + col * (cell + gap),
      y: padTop + row * (cell + gap),
      width: cell,
      height: cell,
      rx: 3,
      class: `conv-hm-cell conv-hm-lvl-${level}`,
      'data-date': d.key,
      tabindex: d.count > 0 ? '0' : '-1'
    });

    const summaryText = d.count > 0
      ? `${formatDateShort(d.date)} · ${formatNumber(d.count)} messages`
      : `${formatDateShort(d.date)} · 0 message`;

    const title = svgEl('title', {}, summaryText);
    rect.appendChild(title);

    rect.addEventListener('mouseenter', () => {
      tooltip.hidden = false;
      const breakdown = d.entry
        ? Object.entries(d.entry.byAuthor).map(([a, c]) => `${a}: ${c}`).join(' · ')
        : '';
      tooltip.textContent = breakdown ? `${summaryText} (${breakdown}) — Cliquer pour ouvrir` : summaryText;
    });

    if (d.count > 0 && typeof onDayClick === 'function') {
      rect.style.cursor = 'pointer';
      rect.addEventListener('click', () => onDayClick(d.key, d.entry));
      rect.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onDayClick(d.key, d.entry);
        }
      });
    }

    svg.appendChild(rect);
  });

  scrollWrap.appendChild(svg);
  container.appendChild(scrollWrap);
  container.appendChild(tooltip);
}

/**
 * Render clean vertical bar chart (24h, Weekday, Monthly, Reply buckets).
 */
export function renderVerticalBars(container, items, { height = 156, dense = null, maxLabels = 7, onBarClick = null } = {}) {
  container.innerHTML = '';
  if (!items || !items.length) return;

  const isDense = dense !== null ? Boolean(dense) : items.length > 9;
  const max = Math.max(1, ...items.map((it) => it.value));

  // Auto-thin labels on dense series when caller hasn't already thinned them
  const labeledIndices = [];
  items.forEach((it, i) => { if (it.label) labeledIndices.push(i); });
  let visibleLabelMask = items.map((it) => Boolean(it.label));
  if (isDense && labeledIndices.length > maxLabels) {
    visibleLabelMask = items.map(() => false);
    const step = Math.ceil(labeledIndices.length / Math.max(2, maxLabels - 1));
    labeledIndices.forEach((itemIdx, pos) => {
      if (pos === 0 || pos === labeledIndices.length - 1) {
        visibleLabelMask[itemIdx] = true;
      } else if (pos % step === 0 && (labeledIndices.length - 1 - pos) >= Math.max(1, Math.floor(step * 0.6))) {
        visibleLabelMask[itemIdx] = true;
      }
    });
  }

  const peakItem = items.reduce((best, cur) => (!best || cur.value > best.value ? cur : best), null);
  const defaultReadout = peakItem
    ? `Pic : ${peakItem.fullLabel || peakItem.label} — ${formatNumber(peakItem.value)} msgs`
    : '';

  const chart = el('div', {
    class: `conv-vbars${isDense ? ' is-dense' : ''}`,
    style: `--conv-chart-h:${height}px;`
  });

  const readout = isDense ? el('div', { class: 'conv-vbar-readout' }, defaultReadout) : null;

  items.forEach((it, idx) => {
    const pct = it.value > 0 ? Math.max(4, Math.round((it.value / max) * 100)) : 0;
    const col = el('button', {
      type: 'button',
      class: `conv-vbar-col${it.isPeak ? ' is-peak' : ''}`,
      'data-interactive': typeof onBarClick === 'function' ? 'true' : 'false',
      title: `${it.fullLabel || it.label} : ${formatNumber(it.value)}`
    });

    if (!isDense) {
      col.appendChild(el('span', { class: 'conv-vbar-val' }, it.value > 0 ? formatNumber(it.value) : ''));
    }

    const track = el('div', { class: 'conv-vbar-track' });
    const fill = el('div', { class: 'conv-vbar-fill', style: `height:${pct}%;` });
    track.appendChild(fill);
    col.appendChild(track);

    const lblText = visibleLabelMask[idx] ? (it.label || '') : '';
    col.appendChild(el('span', { class: 'conv-vbar-lbl' }, lblText));

    if (readout) {
      const show = () => {
        chart.querySelectorAll('.conv-vbar-col.is-active').forEach((n) => n.classList.remove('is-active'));
        col.classList.add('is-active');
        readout.textContent = `${it.fullLabel || it.label} : ${formatNumber(it.value)} msg${it.value > 1 ? 's' : ''}`;
      };
      col.addEventListener('mouseenter', show);
      col.addEventListener('focus', show);
    }

    if (typeof onBarClick === 'function') {
      col.addEventListener('click', () => onBarClick(it));
    }
    chart.appendChild(col);
  });

  if (readout) {
    chart.addEventListener('mouseleave', () => {
      chart.querySelectorAll('.conv-vbar-col.is-active').forEach((n) => n.classList.remove('is-active'));
      readout.textContent = defaultReadout;
    });
  }

  container.appendChild(chart);
  if (readout) container.appendChild(readout);
}

/**
 * Render clean horizontal ranked bar list (Top words, Domains).
 */
export function renderHorizontalBars(container, items, { onItemClick = null } = {}) {
  container.innerHTML = '';
  if (!items || !items.length) {
    container.innerHTML = '<p class="conv-muted-sm">Aucune donnée disponible.</p>';
    return;
  }

  const max = Math.max(1, ...items.map((it) => it.value));
  const list = el('div', { class: 'conv-hbars' });

  items.forEach((it) => {
    const pct = Math.max(4, Math.round((it.value / max) * 100));
    const row = el('button', {
      type: 'button',
      class: 'conv-hbar-row'
    });
    const label = el('span', { class: 'conv-hbar-label' }, it.label);
    const track = el('span', { class: 'conv-hbar-track' });
    track.appendChild(el('span', { class: 'conv-hbar-fill', style: `width:${pct}%;` }));
    const val = el('span', { class: 'conv-hbar-val' }, formatNumber(it.value));

    row.appendChild(label);
    row.appendChild(track);
    row.appendChild(val);

    if (typeof onItemClick === 'function') {
      row.addEventListener('click', () => onItemClick(it));
    } else {
      row.disabled = true;
    }
    list.appendChild(row);
  });

  container.appendChild(list);
}

/**
 * Render Dual Pulse SVG chart (Weekly Message Volume + Sentiment Curve + Era bands).
 */
export function renderDualPulseChart(container, weeklySeries, eras, { selectedEraIdx = 0, onEraSelect } = {}) {
  container.innerHTML = '';
  if (!weeklySeries || !weeklySeries.length) {
    container.innerHTML = '<p class="conv-muted-sm">Pas assez de semaines pour tracer la courbe d’évolution.</p>';
    return;
  }

  const w = 720;
  const h = 210;
  const padX = 24;
  const padY = 20;
  const innerW = w - padX * 2;
  const innerH = h - padY * 2;

  const maxVol = Math.max(1, ...weeklySeries.map((pt) => pt.count));
  const n = weeklySeries.length;
  const xFor = (i) => (n === 1 ? padX + innerW / 2 : padX + (i / (n - 1)) * innerW);
  const yVol = (v) => padY + innerH - (v / maxVol) * (innerH * 0.85);
  const ySent = (s) => padY + innerH * 0.5 - s * (innerH * 0.36);

  const svg = svgEl('svg', {
    class: 'conv-pulse-svg',
    viewBox: `0 0 ${w} ${h}`,
    role: 'img',
    'aria-label': 'Courbe d’intensité et tonalité par semaine'
  });

  // Era background bands
  if (eras && eras.length > 0) {
    const bandW = innerW / eras.length;
    eras.forEach((era, idx) => {
      const band = svgEl('rect', {
        x: padX + idx * bandW,
        y: padY - 6,
        width: bandW,
        height: innerH + 12,
        rx: 6,
        class: `conv-era-band${idx === selectedEraIdx ? ' is-selected' : ''}`
      });
      band.style.cursor = 'pointer';
      band.addEventListener('click', () => {
        if (typeof onEraSelect === 'function') onEraSelect(idx);
      });
      svg.appendChild(band);

      const label = svgEl('text', {
        x: padX + idx * bandW + bandW / 2,
        y: padY + 8,
        'text-anchor': 'middle',
        class: 'conv-svg-label'
      }, `Ère ${idx + 1}`);
      svg.appendChild(label);
    });
  }

  // Baseline
  svg.appendChild(svgEl('line', {
    x1: padX,
    y1: padY + innerH,
    x2: padX + innerW,
    y2: padY + innerH,
    class: 'conv-svg-axis'
  }));

  // Volume area path
  const volPts = weeklySeries.map((pt, i) => `${xFor(i).toFixed(1)},${yVol(pt.count).toFixed(1)}`);
  const areaD = `M ${xFor(0).toFixed(1)},${(padY + innerH).toFixed(1)} L ${volPts.join(' L ')} L ${xFor(n - 1).toFixed(1)},${(padY + innerH).toFixed(1)} Z`;
  svg.appendChild(svgEl('path', { d: areaD, class: 'conv-pulse-area' }));
  svg.appendChild(svgEl('polyline', { points: volPts.join(' '), class: 'conv-pulse-vol-line' }));

  // Sentiment curve
  const sentPts = weeklySeries.map((pt, i) => `${xFor(i).toFixed(1)},${ySent(pt.sentiment).toFixed(1)}`);
  svg.appendChild(svgEl('polyline', { points: sentPts.join(' '), class: 'conv-pulse-sent-line' }));

  // Interactive dots
  weeklySeries.forEach((pt, i) => {
    const dot = svgEl('circle', {
      cx: xFor(i).toFixed(1),
      cy: yVol(pt.count).toFixed(1),
      r: n > 30 ? 2.5 : 4,
      class: 'conv-pulse-dot'
    });
    dot.appendChild(svgEl('title', {}, `${pt.weekKey}: ${pt.count} msgs · Tonalité ${pt.sentiment >= 0 ? '+' : ''}${pt.sentiment}`));
    svg.appendChild(dot);
  });

  container.appendChild(svg);
}

/**
 * Render 6-Axis Hexagonal SVG Radar Chart comparing participants' Chat DNA.
 */
export function renderRadarChart(container, dnaData) {
  container.innerHTML = '';
  const { axes, participants } = dnaData;
  if (!axes || !axes.length || !participants || !participants.length) return;

  const size = 320;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 104;
  const angleStep = (Math.PI * 2) / axes.length;

  const svg = svgEl('svg', {
    class: 'conv-radar-svg',
    viewBox: `0 0 ${size} ${size}`,
    role: 'img',
    'aria-label': 'Radar ADN de la conversation'
  });

  // Concentric hex rings
  [0.25, 0.5, 0.75, 1].forEach((scale) => {
    const pts = axes.map((_, i) => {
      const a = -Math.PI / 2 + i * angleStep;
      return `${(cx + Math.cos(a) * radius * scale).toFixed(1)},${(cy + Math.sin(a) * radius * scale).toFixed(1)}`;
    });
    svg.appendChild(svgEl('polygon', { points: pts.join(' '), class: 'conv-radar-grid' }));
  });

  // Spokes & Axis labels
  axes.forEach((axisName, i) => {
    const a = -Math.PI / 2 + i * angleStep;
    const x2 = cx + Math.cos(a) * radius;
    const y2 = cy + Math.sin(a) * radius;
    svg.appendChild(svgEl('line', { x1: cx, y1: cy, x2, y2, class: 'conv-radar-grid' }));

    const lx = cx + Math.cos(a) * (radius + 24);
    const ly = cy + Math.sin(a) * (radius + 20);
    svg.appendChild(svgEl('text', {
      x: lx,
      y: ly + 4,
      'text-anchor': 'middle',
      class: 'conv-radar-axis-label'
    }, axisName));
  });

  // Participant polygons (show top 4 max on radar for legibility)
  participants.slice(0, 4).forEach((p, idx) => {
    const pts = p.scores.map((val, i) => {
      const r = (Math.max(8, val) / 100) * radius;
      const a = -Math.PI / 2 + i * angleStep;
      return `${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`;
    });
    const poly = svgEl('polygon', {
      points: pts.join(' '),
      class: `conv-radar-poly conv-radar-poly--p${idx % 4}`
    });
    svg.appendChild(poly);
  });

  container.appendChild(svg);
}
