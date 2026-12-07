/**
 * stats-ui.js — Complete Statistics Dashboard matching analytics.js & charts.js
 */

import { formatDuration, formatNumber, formatDateShort } from './analytics.js';
import { renderGitHubHeatmap, renderVerticalBars, renderHorizontalBars } from './charts.js';
import { escapeHtml } from './chat-ui.js';

const WEEKDAYS_SHORT = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

export function renderStatsView(container, parsed, analytics, callbacks = {}) {
  if (!container || !parsed || !analytics) return;
  const { onJumpToMessage, onJumpToDate, onSearchWord, onConfigChange } = callbacks;
  const ov = analytics.overview;
  const rec = analytics.records;
  const lead = analytics.leaders;
  const participants = analytics.participants;

  const p0 = participants[0];
  const p1 = participants[1];

  const jumpBtn = (msgIdx, label = 'Voir dans le chat') =>
    msgIdx !== null && msgIdx !== undefined
      ? `<button type="button" class="dfws-btn dfws-btn--ghost dfws-btn--sm conv-jump-btn" data-jump-msg="${msgIdx}">↗ ${label}</button>`
      : '';

  container.innerHTML = `
    <div class="conv-stack">
      <!-- Top Hero KPIs -->
      <section class="dfws-card">
        <div class="dfws-card-header">
          <div>
            <span class="dfws-card-eyebrow">${escapeHtml(parsed.meta.title)} · ${formatDateShort(ov.startDate)} → ${formatDateShort(ov.endDate)}</span>
            <h1 class="dfws-card-title">Tableau de Bord Analytique</h1>
          </div>
          <div class="conv-row">
            <span class="dfws-badge dfws-badge--success dfws-badge--dot">${analytics.statsCatalog.length} stats calculées</span>
            <span class="dfws-badge dfws-badge--accent">100% Local</span>
          </div>
        </div>
        <div class="dfws-card-body conv-stack">
          <div class="conv-kpi-grid">
            <div class="conv-kpi-box">
              <span class="conv-kpi-label">Messages totaux</span>
              <strong class="conv-kpi-val">${formatNumber(ov.totalMessages)}</strong>
              <span class="conv-kpi-sub">+${ov.systemMessages} notices système</span>
            </div>
            <div class="conv-kpi-box">
              <span class="conv-kpi-label">Participants</span>
              <strong class="conv-kpi-val">${ov.participantsCount}</strong>
              <span class="conv-kpi-sub">Réciprocité : ${ov.balanceScore}%</span>
            </div>
            <div class="conv-kpi-box">
              <span class="conv-kpi-label">Durée & Rythme</span>
              <strong class="conv-kpi-val">${ov.spanDays} j</strong>
              <span class="conv-kpi-sub">${ov.activeDaysCount} jours actifs (${ov.activeDayRatio}%)</span>
            </div>
            <div class="conv-kpi-box">
              <span class="conv-kpi-label">Plus longue série</span>
              <strong class="conv-kpi-val">${rec.longestStreak.length} j</strong>
              <span class="conv-kpi-sub">Continu : ${rec.bestContinuous ? `${rec.bestContinuous.count} msgs` : '—'}</span>
            </div>
            <div class="conv-kpi-box">
              <span class="conv-kpi-label">Mots & Emojis</span>
              <strong class="conv-kpi-val">${formatNumber(ov.totalWords)}</strong>
              <span class="conv-kpi-sub">${formatNumber(ov.totalEmojis)} emojis · ${formatNumber(ov.totalLaughs)} rires</span>
            </div>
            <div class="conv-kpi-box">
              <span class="conv-kpi-label">Médias & Mèmes</span>
              <strong class="conv-kpi-val">${formatNumber(ov.totalMedia)}</strong>
              <span class="conv-kpi-sub">${ov.totalMemes} mèmes/stickers/GIFs</span>
            </div>
          </div>

          <div class="conv-thresholds-bar">
            <span class="conv-label-inline">Paramètres d'analyse :</span>
            <label class="conv-threshold-item">
              <span>Pause de session</span>
              <select class="dfws-select conv-select-sm" id="conv-cfg-session">
                ${[2, 4, 6, 12, 24].map((h) => `<option value="${h}" ${analytics.config.sessionGapHours === h ? 'selected' : ''}>${h}h</option>`).join('')}
              </select>
            </label>
            <label class="conv-threshold-item">
              <span>Période continue (max écart)</span>
              <select class="dfws-select conv-select-sm" id="conv-cfg-continuous">
                ${[5, 10, 15, 30, 45].map((m) => `<option value="${m}" ${analytics.config.continuousGapMinutes === m ? 'selected' : ''}>${m} min</option>`).join('')}
              </select>
            </label>
          </div>
        </div>
      </section>

      <!-- GitHub Activity Heatmap -->
      <section class="dfws-card">
        <div class="dfws-card-header">
          <div>
            <span class="dfws-card-eyebrow">Activité Quotidienne</span>
            <h2 class="dfws-card-title">Heatmap Style GitHub</h2>
          </div>
          <span class="dfws-badge">${ov.avgMsgsPerActiveDay} msgs / jour actif</span>
        </div>
        <div class="dfws-card-body" id="conv-heatmap-mount"></div>
      </section>

      <!-- Participant Duel & Extremes -->
      <section class="dfws-card">
        <div class="dfws-card-header">
          <div>
            <span class="dfws-card-eyebrow">Comparatif Détaillé</span>
            <h2 class="dfws-card-title">Participants, Réactivité & Messages Extrêmes</h2>
          </div>
          ${lead.starterLeader ? `<span class="dfws-badge dfws-badge--accent">Lanceur #1 : ${escapeHtml(lead.starterLeader.name)} (${lead.starterLeader.starterPct}%)</span>` : ''}
        </div>
        <div class="dfws-card-body conv-stack">
          ${p0 && p1 ? `
            <div class="conv-duel-bar-wrap">
              <div class="conv-duel-labels">
                <span><strong>${escapeHtml(p0.name)}</strong> (${p0.sharePct}%)</span>
                <span><strong>${escapeHtml(p1.name)}</strong> (${p1.sharePct}%)</span>
              </div>
              <div class="conv-duel-bar">
                <div class="conv-duel-seg conv-p0-bg" style="width:${p0.sharePct}%"></div>
                <div class="conv-duel-seg conv-p1-bg" style="width:${p1.sharePct}%"></div>
              </div>
            </div>
          ` : ''}

          <div class="conv-participants-grid">
            ${participants.map((p) => `
              <article class="conv-participant-card conv-p${p.colorIndex}-border">
                <div class="conv-pcard-head">
                  <div>
                    <h3 class="conv-pcard-name">${escapeHtml(p.name)}</h3>
                    <span class="conv-pcard-sub">${formatNumber(p.messageCount)} messages · ${p.sharePct}%</span>
                  </div>
                  <span class="dfws-pill dfws-pill--accent">${escapeHtml(p.chronotype)}</span>
                </div>

                <div class="conv-pcard-metrics">
                  <div><span>Temps rép. moyen</span><strong>${p.avgReplyMs != null ? formatDuration(p.avgReplyMs) : '—'}</strong></div>
                  <div><span>Temps rép. médian</span><strong>${p.medianReplyMs != null ? formatDuration(p.medianReplyMs) : '—'}</strong></div>
                  <div><span>Démarre la conv.</span><strong>${p.starterPct}% (${p.starterCount}×)</strong></div>
                  <div><span>Dernier mot</span><strong>${p.closerPct}% (${p.closerCount}×)</strong></div>
                  <div><span>Mots / message</span><strong>${p.avgWords} mots</strong></div>
                  <div><span>Record double-text</span><strong>${p.maxBurst} d’affilée</strong></div>
                  <div><span>Mèmes / Stickers</span><strong>${p.memes} (${p.stickers} stk)</strong></div>
                  <div><span>Images / Vocaux</span><strong>${p.images} img · ${p.audios} voc</strong></div>
                </div>

                <div class="conv-pcard-extremes">
                  ${p.longestMsg ? `
                    <div class="conv-extreme-box">
                      <div class="conv-extreme-head">
                        <span>Plus long message (${p.longestMsg.charCount} car., ${p.longestMsg.wordCount} mots)</span>
                        ${jumpBtn(p.longestMsg.msgIdx, 'Voir')}
                      </div>
                      <p class="conv-extreme-quote">« ${escapeHtml(p.longestMsg.text.slice(0, 140))}${p.longestMsg.text.length > 140 ? '…' : ''} »</p>
                    </div>
                  ` : ''}
                  ${p.shortestMsg ? `
                    <div class="conv-extreme-box">
                      <div class="conv-extreme-head">
                        <span>Plus court message (${p.shortestMsg.charCount} car.)</span>
                        ${jumpBtn(p.shortestMsg.msgIdx, 'Voir')}
                      </div>
                      <p class="conv-extreme-quote">« ${escapeHtml(p.shortestMsg.text)} »</p>
                    </div>
                  ` : ''}
                </div>

                ${p.signatureWords.length ? `
                  <div class="conv-sig-words">
                    <span class="conv-label-inline">Mots signature :</span>
                    ${p.signatureWords.map((w) => `<button type="button" class="dfws-badge conv-word-btn" data-search-word="${escapeHtml(w.word)}">${escapeHtml(w.word)} (${w.count})</button>`).join('')}
                    ${p.signatureEmoji ? `<span class="dfws-badge dfws-badge--accent">${p.signatureEmoji.emoji}</span>` : ''}
                  </div>
                ` : ''}
              </article>
            `).join('')}
          </div>
        </div>
      </section>

      <!-- Absolute Records -->
      <section class="dfws-card">
        <div class="dfws-card-header">
          <div>
            <span class="dfws-card-eyebrow">Pauses, Séries & Pics</span>
            <h2 class="dfws-card-title">Records Absolus de la Conversation</h2>
          </div>
        </div>
        <div class="dfws-card-body">
          <div class="conv-records-grid">
            <div class="conv-record-card">
              <span class="conv-record-eyebrow">Plus longue pause</span>
              <strong class="conv-record-val">${rec.longestPause ? formatDuration(rec.longestPause.durationMs) : '—'}</strong>
              <p class="conv-record-detail">
                ${rec.longestPause ? `${formatDateShort(rec.longestPause.startDate)} → ${formatDateShort(rec.longestPause.endDate)}<br>Brisée par <strong>${escapeHtml(rec.longestPause.brokeBy)}</strong>` : 'Aucune'}
              </p>
              ${jumpBtn(rec.longestPause?.msgIdx)}
            </div>

            <div class="conv-record-card">
              <span class="conv-record-eyebrow">Pause moyenne (sessions)</span>
              <strong class="conv-record-val">${formatDuration(rec.avgSessionPauseMs)}</strong>
              <p class="conv-record-detail">
                Écart moyen global : ${formatDuration(rec.avgInterMessageGapMs)}<br>Sur ${ov.totalSessions} sessions
              </p>
            </div>

            <div class="conv-record-card">
              <span class="conv-record-eyebrow">Pause la plus courte</span>
              <strong class="conv-record-val">${rec.shortestPause ? (rec.shortestPause.durationMs === 0 ? '< 1 min' : formatDuration(rec.shortestPause.durationMs)) : '—'}</strong>
              <p class="conv-record-detail">
                ${rec.shortestPause?.toAuthor ? `Réponse éclair de <strong>${escapeHtml(rec.shortestPause.toAuthor)}</strong> le ${formatDateShort(rec.shortestPause.date)}` : 'Réponse instantanée'}
              </p>
              ${jumpBtn(rec.shortestPause?.msgIdx)}
            </div>

            <div class="conv-record-card">
              <span class="conv-record-eyebrow">Plus longue série</span>
              <strong class="conv-record-val">${rec.longestStreak.length} jours</strong>
              <p class="conv-record-detail">
                ${rec.longestStreak.startDate ? `${rec.longestStreak.startDate} → ${rec.longestStreak.endDate}<br>${formatNumber(rec.longestStreak.totalMessages)} messages cumulés` : '—'}
              </p>
              ${jumpBtn(rec.longestStreak.firstMsgIdx)}
            </div>

            <div class="conv-record-card">
              <span class="conv-record-eyebrow">Record en 1 journée</span>
              <strong class="conv-record-val">${rec.mostMessagesDay ? `${rec.mostMessagesDay.count} msgs` : '—'}</strong>
              <p class="conv-record-detail">
                ${rec.mostMessagesDay ? `Le <strong>${rec.mostMessagesDay.dateKey}</strong><br>${Object.entries(rec.mostMessagesDay.byAuthor).map(([k, v]) => `${escapeHtml(k)}: ${v}`).join(' · ')}` : '—'}
              </p>
              ${jumpBtn(rec.mostMessagesDay?.firstMsgIdx)}
            </div>

            <div class="conv-record-card">
              <span class="conv-record-eyebrow">Période continue record</span>
              <strong class="conv-record-val">${rec.bestContinuous ? `${rec.bestContinuous.count} msgs` : '—'}</strong>
              <p class="conv-record-detail">
                ${rec.bestContinuous ? `${formatDuration(rec.bestContinuous.durationMs)} (${rec.bestContinuous.pacePerMin} msg/min)<br>Le ${formatDateShort(rec.bestContinuous.startDate)}` : '—'}
              </p>
              ${jumpBtn(rec.bestContinuous?.startMsgIdx)}
            </div>
          </div>
        </div>
      </section>

      <!-- Media & Memes Leaderboard -->
      <section class="dfws-card">
        <div class="dfws-card-header">
          <div>
            <span class="dfws-card-eyebrow">Contenu Riche</span>
            <h2 class="dfws-card-title">Classement Mèmes, Images & Médias</h2>
          </div>
        </div>
        <div class="dfws-card-body conv-stack">
          <div class="conv-champions-row">
            <div class="conv-champ-pill">
              <span>🎭 Roi des Mèmes</span>
              <strong>${lead.memeLeader ? `${escapeHtml(lead.memeLeader.name)} (${lead.memeLeader.memes})` : '—'}</strong>
            </div>
            <div class="conv-champ-pill">
              <span>🖼️ Photographe</span>
              <strong>${lead.imageLeader ? `${escapeHtml(lead.imageLeader.name)} (${lead.imageLeader.images})` : '—'}</strong>
            </div>
            <div class="conv-champ-pill">
              <span>🎙️ Podcasteur</span>
              <strong>${lead.audioLeader ? `${escapeHtml(lead.audioLeader.name)} (${lead.audioLeader.audios})` : '—'}</strong>
            </div>
            <div class="conv-champ-pill">
              <span>🔗 Partageur de Liens</span>
              <strong>${lead.linkLeader ? `${escapeHtml(lead.linkLeader.name)} (${lead.linkLeader.links})` : '—'}</strong>
            </div>
          </div>

          <div class="conv-table-wrap">
            <table class="conv-table">
              <thead>
                <tr>
                  <th>Participant</th>
                  <th>Mèmes</th>
                  <th>Images</th>
                  <th>Stickers</th>
                  <th>GIFs</th>
                  <th>Vocaux</th>
                  <th>Vidéos</th>
                  <th>Liens</th>
                </tr>
              </thead>
              <tbody>
                ${participants.map((p) => `
                  <tr>
                    <td><strong>${escapeHtml(p.name)}</strong></td>
                    <td>${p.memes}</td>
                    <td>${p.images}</td>
                    <td>${p.stickers}</td>
                    <td>${p.gifs}</td>
                    <td>${p.audios}</td>
                    <td>${p.videos}</td>
                    <td>${p.links}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <!-- Temporal Charts -->
      <div class="conv-grid-2">
        <section class="dfws-card">
          <div class="dfws-card-header">
            <div>
              <span class="dfws-card-eyebrow">24 Heures</span>
              <h2 class="dfws-card-title">Activité par Heure (Pic : ${String(analytics.temporal.peakHourIdx).padStart(2, '0')}h)</h2>
            </div>
          </div>
          <div class="dfws-card-body" id="conv-chart-hourly"></div>
        </section>

        <section class="dfws-card">
          <div class="dfws-card-header">
            <div>
              <span class="dfws-card-eyebrow">Hebdomadaire</span>
              <h2 class="dfws-card-title">Activité par Jour (${((analytics.temporal.weekendCount / Math.max(1, ov.totalMessages)) * 100).toFixed(0)}% Week-end)</h2>
            </div>
          </div>
          <div class="dfws-card-body" id="conv-chart-weekday"></div>
        </section>

        <section class="dfws-card">
          <div class="dfws-card-header">
            <div>
              <span class="dfws-card-eyebrow">Vitesse d’échange</span>
              <h2 class="dfws-card-title">Distribution des Temps de Réponse</h2>
            </div>
          </div>
          <div class="dfws-card-body" id="conv-chart-replies"></div>
        </section>

        <section class="dfws-card">
          <div class="dfws-card-header">
            <div>
              <span class="dfws-card-eyebrow">Évolution</span>
              <h2 class="dfws-card-title">Volume Mensuel</h2>
            </div>
          </div>
          <div class="dfws-card-body" id="conv-chart-monthly"></div>
        </section>
      </div>

      <!-- Language, Emojis & Domains -->
      <div class="conv-grid-2">
        <section class="dfws-card">
          <div class="dfws-card-header">
            <div>
              <span class="dfws-card-eyebrow">Vocabulaire (Cliquer pour chercher)</span>
              <h2 class="dfws-card-title">Top Mots & Expressions</h2>
            </div>
          </div>
          <div class="dfws-card-body conv-stack">
            <div id="conv-chart-words"></div>
            ${analytics.language.topBigrams.length ? `
              <div class="conv-sig-words">
                <span class="conv-label-inline">Expressions récurrentes :</span>
                ${analytics.language.topBigrams.slice(0, 8).map(([phrase, count]) => `<button type="button" class="dfws-badge conv-word-btn" data-search-word="${escapeHtml(phrase)}">${escapeHtml(phrase)} (${count})</button>`).join('')}
              </div>
            ` : ''}
          </div>
        </section>

        <section class="dfws-card">
          <div class="dfws-card-header">
            <div>
              <span class="dfws-card-eyebrow">Expressivité & Web</span>
              <h2 class="dfws-card-title">Top Emojis & Liens Partagés</h2>
            </div>
          </div>
          <div class="dfws-card-body conv-stack">
            <div class="conv-emoji-cloud">
              ${analytics.language.topEmojis.length
                ? analytics.language.topEmojis.map(([emoji, count]) => `<button type="button" class="conv-emoji-chip" data-search-word="${escapeHtml(emoji)}"><span>${emoji}</span><strong>${count}</strong></button>`).join('')
                : '<span class="conv-muted-sm">Aucun emoji détecté.</span>'
              }
            </div>
            <div id="conv-chart-domains"></div>
          </div>
        </section>
      </div>

      <!-- Complete 55+ Stats Explorer -->
      <section class="dfws-card">
        <div class="dfws-card-header">
          <div>
            <span class="dfws-card-eyebrow">Catalogue Complet</span>
            <h2 class="dfws-card-title">Explorateur des ${analytics.statsCatalog.length} Statistiques</h2>
          </div>
          <label class="dfws-search conv-catalog-search">
            <input type="search" id="conv-catalog-filter-input" placeholder="Filtrer une stat (ex: pause, rire, mot…)" aria-label="Filtrer les statistiques">
          </label>
        </div>
        <div class="dfws-card-body conv-stack">
          <div class="conv-filter-chips" id="conv-catalog-cats">
            ${['Toutes', 'Global', 'Rythme', 'Records', 'Médias', 'Langage', 'Dynamique'].map((c, idx) => `
              <button type="button" class="dfws-pill ${idx === 0 ? 'dfws-pill--active' : ''}" data-stat-cat="${c}">${c}</button>
            `).join('')}
          </div>
          <div class="conv-catalog-grid" id="conv-catalog-grid"></div>
        </div>
      </section>
    </div>
  `;

  // Heatmap
  const hmMount = container.querySelector('#conv-heatmap-mount');
  let activeYear = analytics.years[analytics.years.length - 1];
  const drawHeatmap = (yr) => {
    activeYear = yr;
    renderGitHubHeatmap(hmMount, analytics, {
      year: activeYear,
      onYearChange: drawHeatmap,
      onDayClick: (dateKey) => onJumpToDate?.(dateKey)
    });
  };
  drawHeatmap(activeYear);

  // Bar charts
  renderVerticalBars(
    container.querySelector('#conv-chart-hourly'),
    analytics.temporal.hourly.map((v, h) => ({
      label: h % 3 === 0 ? `${h}h` : '',
      fullLabel: `${String(h).padStart(2, '0')}h00–${String(h).padStart(2, '0')}h59`,
      value: v,
      isPeak: h === analytics.temporal.peakHourIdx
    })),
    { dense: true, maxLabels: 8 }
  );
  renderVerticalBars(
    container.querySelector('#conv-chart-weekday'),
    analytics.temporal.weekday.map((v, d) => ({
      label: WEEKDAYS_SHORT[d],
      fullLabel: analytics.temporal.dayNames[d],
      value: v,
      isPeak: d === analytics.temporal.peakWeekdayIdx
    }))
  );
  renderVerticalBars(
    container.querySelector('#conv-chart-replies'),
    analytics.temporal.replyBuckets.map((b) => ({ label: b.label, value: b.count }))
  );

  const MONTHS_SHORT = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];
  const MONTHS_FULL = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
  const monthlySlice = analytics.temporal.monthlyTimeline.slice(-18);
  let prevYear = '';
  renderVerticalBars(
    container.querySelector('#conv-chart-monthly'),
    monthlySlice.map((m, idx) => {
      const [yrStr, moStr] = String(m.key || '').split('-');
      const moIdx = Math.max(0, Math.min(11, Number(moStr) - 1));
      const shortYr = yrStr ? yrStr.slice(2) : '';
      const showYr = idx === 0 || yrStr !== prevYear;
      prevYear = yrStr;
      return {
        label: showYr && shortYr ? `${MONTHS_SHORT[moIdx]} '${shortYr}` : MONTHS_SHORT[moIdx],
        fullLabel: `${MONTHS_FULL[moIdx]} ${yrStr || ''}`.trim(),
        value: m.count,
        isPeak: analytics.temporal.bestMonth && m.key === analytics.temporal.bestMonth.key
      };
    }),
    { dense: monthlySlice.length > 7, maxLabels: 6 }
  );
  renderHorizontalBars(
    container.querySelector('#conv-chart-words'),
    analytics.language.topWords.slice(0, 10).map(([word, count]) => ({ label: word, value: count })),
    { onItemClick: (it) => onSearchWord?.(it.label) }
  );
  renderHorizontalBars(
    container.querySelector('#conv-chart-domains'),
    analytics.language.topDomains.map(([dom, count]) => ({ label: dom, value: count })),
    { onItemClick: (it) => onSearchWord?.(it.label) }
  );

  // Catalog filter
  let activeCat = 'Toutes';
  let catQuery = '';
  const catalogGrid = container.querySelector('#conv-catalog-grid');
  const renderCatalog = () => {
    if (!catalogGrid) return;
    const q = catQuery.trim().toLowerCase();
    const filtered = analytics.statsCatalog.filter((item) => {
      if (activeCat !== 'Toutes' && item.cat !== activeCat) return false;
      if (q && !`${item.title} ${item.value} ${item.detail} ${item.cat}`.toLowerCase().includes(q)) return false;
      return true;
    });
    catalogGrid.innerHTML = filtered.map((item) => `
      <div class="conv-stat-tile">
        <div class="conv-stat-tile-top">
          <span class="dfws-badge">${escapeHtml(item.cat)}</span>
          ${item.jumpIdx !== undefined && item.jumpIdx !== null ? `<button type="button" class="dfws-btn dfws-btn--ghost dfws-btn--sm" data-jump-msg="${item.jumpIdx}" title="Voir dans le chat">↗</button>` : ''}
        </div>
        <div class="conv-stat-tile-label">${escapeHtml(item.title)}</div>
        <strong class="conv-stat-tile-val">${escapeHtml(item.value)}</strong>
        ${item.detail ? `<div class="conv-stat-tile-detail">${escapeHtml(item.detail)}</div>` : ''}
      </div>
    `).join('');

    catalogGrid.querySelectorAll('[data-jump-msg]').forEach((btn) => {
      btn.addEventListener('click', () => {
        onJumpToMessage?.(Number(btn.getAttribute('data-jump-msg')));
      });
    });
  };
  renderCatalog();

  container.querySelector('#conv-catalog-filter-input')?.addEventListener('input', (e) => {
    catQuery = e.target.value;
    renderCatalog();
  });

  container.querySelectorAll('[data-stat-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeCat = btn.getAttribute('data-stat-cat');
      container.querySelectorAll('[data-stat-cat]').forEach((b) => b.classList.toggle('dfws-pill--active', b === btn));
      renderCatalog();
    });
  });

  container.querySelectorAll('.conv-jump-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      onJumpToMessage?.(Number(btn.getAttribute('data-jump-msg')));
    });
  });

  container.querySelectorAll('[data-search-word]').forEach((btn) => {
    btn.addEventListener('click', () => {
      onSearchWord?.(btn.getAttribute('data-search-word'));
    });
  });

  const sessSel = container.querySelector('#conv-cfg-session');
  const contSel = container.querySelector('#conv-cfg-continuous');
  const triggerCfg = () => {
    onConfigChange?.({
      sessionGapHours: Number(sessSel?.value || 4),
      continuousGapMinutes: Number(contSel?.value || 15)
    });
  };
  sessSel?.addEventListener('change', triggerCfg);
  contSel?.addEventListener('change', triggerCfg);
}
