/**
 * unique-features.js — Labo DFWConv (4 Unique Competitive Local-First Features)
 * 1. Pouls Relationnel & Détecteur d'Ères
 * 2. Radar ADN à 6 Axes, Archétypes & Score d'Alchimie
 * 3. DFWConv Wrapped — Stories PNG exportables en 1 clic
 * 4. Quiz Interactif "Qui a dit ça ?" (Local + Questions IA)
 */

import { formatDuration, formatNumber, formatDateShort, generateQuizRound } from './analytics.js';
import { renderDualPulseChart, renderRadarChart } from './charts.js';
import { escapeHtml } from './chat-ui.js';

export function createLabView(container, { shell, onJumpToMessage } = {}) {
  const initialSub = new URLSearchParams(window.location.search).get('sub');
  const validSubs = new Set(['pulse', 'dna', 'wrapped', 'quiz']);
  const state = {
    parsed: null,
    analytics: null,
    subTab: validSubs.has(initialSub) ? initialSub : 'pulse',
    selectedEraIdx: 0,
    wrappedSlide: 0,
    wrappedFormat: 'story', // story (9:16) | square (1:1)
    wrappedAnon: false,
    quizQuestions: [],
    quizSeenIds: new Set(),
    quizLastRoundIds: new Set(),
    quizRoundNum: 1,
    quizRemainingUnseen: 0,
    quizIsAiMode: false,
    quizIdx: 0,
    quizScore: 0,
    quizStreak: 0,
    quizAnswered: null
  };

  function loadNextQuizRound({ resetSeen = false } = {}) {
    if (!state.analytics) return;
    if (resetSeen) {
      state.quizSeenIds.clear();
      state.quizLastRoundIds.clear();
      state.quizRoundNum = 0;
    }
    const res = generateQuizRound(state.analytics, {
      count: 10,
      seenIds: state.quizSeenIds,
      excludeIds: state.quizLastRoundIds,
      quoteRatio: 0.9
    });
    if (res.cycled) {
      state.quizSeenIds.clear();
    }
    state.quizQuestions = res.questions;
    state.quizLastRoundIds = new Set(res.questions.map((q) => q.id));
    res.questions.forEach((q) => state.quizSeenIds.add(q.id));
    state.quizRoundNum = (resetSeen ? 1 : state.quizRoundNum + 1);
    state.quizRemainingUnseen = res.remainingUnseen;
    state.quizIsAiMode = false;
    state.quizIdx = 0;
    state.quizScore = 0;
    state.quizStreak = 0;
    state.quizAnswered = null;
  }

  function getDisplayAuthor(name) {
    if (!state.wrappedAnon || !state.analytics) return name;
    const idx = state.analytics.participants.findIndex((p) => p.name === name);
    return idx >= 0 ? `Participant ${String.fromCharCode(65 + idx)}` : 'Participant';
  }

  function buildWrappedSlides() {
    const a = state.analytics;
    const ov = a.overview;
    const rec = a.records;
    const lead = a.leaders;
    const p0 = a.participants[0];
    const p1 = a.participants[1];

    return [
      {
        eyebrow: 'DFWConv Wrapped · Épisode 01',
        title: `${formatNumber(ov.totalMessages)} Messages`,
        bigStat: `${ov.spanDays} jours d’histoire`,
        lines: [
          `${ov.activeDaysCount} jours actifs (${ov.activeDayRatio}% du temps)`,
          `${formatNumber(ov.totalWords)} mots écrits · ${formatNumber(ov.totalEmojis)} emojis`,
          `Indice de réciprocité : ${ov.balanceScore}%`
        ],
        badge: `Pic à ${String(a.temporal.peakHourIdx).padStart(2, '0')}h00`
      },
      {
        eyebrow: 'DFWConv Wrapped · Épisode 02',
        title: 'Le Duel & La Réactivité',
        bigStat: lead.fastestAvgLeader ? `${getDisplayAuthor(lead.fastestAvgLeader.name)} ⚡` : 'Égalité parfaite',
        lines: [
          lead.fastestAvgLeader ? `Temps de réponse moyen : ${formatDuration(lead.fastestAvgLeader.avgReplyMs)}` : '',
          lead.starterLeader ? `${getDisplayAuthor(lead.starterLeader.name)} lance ${lead.starterLeader.starterPct}% des discussions` : '',
          p0 && p1 ? `${getDisplayAuthor(p0.name)} (${p0.sharePct}%) vs ${getDisplayAuthor(p1.name)} (${p1.sharePct}%)` : ''
        ].filter(Boolean),
        badge: `${ov.totalSessions} sessions`
      },
      {
        eyebrow: 'DFWConv Wrapped · Épisode 03',
        title: 'Mèmes, Images & Médias',
        bigStat: lead.memeLeader && lead.memeLeader.memes > 0
          ? `${getDisplayAuthor(lead.memeLeader.name)} 🎭`
          : `${ov.totalMedia} médias`,
        lines: [
          lead.memeLeader ? `${lead.memeLeader.memes} mèmes, stickers & GIFs envoyés` : '',
          `${a.participants.reduce((s, p) => s + p.images, 0)} photos · ${a.participants.reduce((s, p) => s + p.audios, 0)} vocaux · ${ov.totalLinks} liens`,
          `${formatNumber(ov.totalLaughs)} éclats de rire détectés 😂`
        ].filter(Boolean),
        badge: lead.imageLeader ? `Photo #1 : ${getDisplayAuthor(lead.imageLeader.name)}` : 'Médias'
      },
      {
        eyebrow: 'DFWConv Wrapped · Épisode 04',
        title: 'Records & Séries',
        bigStat: `${rec.longestStreak.length} jours de streak 🔥`,
        lines: [
          rec.mostMessagesDay ? `Record en 1 jour : ${rec.mostMessagesDay.count} msgs (${rec.mostMessagesDay.dateKey})` : '',
          rec.bestContinuous ? `En continu : ${rec.bestContinuous.count} msgs (${rec.bestContinuous.pacePerMin} msg/min)` : '',
          rec.longestPause ? `Plus longue pause : ${formatDuration(rec.longestPause.durationMs)}` : ''
        ].filter(Boolean),
        badge: rec.shortestPause ? `Réponse éclair : ${rec.shortestPause.durationMs === 0 ? '< 1 min' : formatDuration(rec.shortestPause.durationMs)}` : 'Records'
      },
      {
        eyebrow: 'DFWConv Wrapped · Épisode 05',
        title: 'Empreinte Lexicale',
        bigStat: a.language.topEmojis[0] ? `${a.language.topEmojis[0][0]} (${a.language.topEmojis[0][1]}×)` : '💬',
        lines: [
          a.language.topWords.length
            ? `Mots phares : ${a.language.topWords.slice(0, 5).map(([w]) => w).join(' · ')}`
            : 'Vocabulaire varié',
          p0?.signatureWords?.[0] ? `Mot signature de ${getDisplayAuthor(p0.name)} : « ${p0.signatureWords[0].word} »` : '',
          p1?.signatureWords?.[0] ? `Mot signature de ${getDisplayAuthor(p1.name)} : « ${p1.signatureWords[0].word} »` : ''
        ].filter(Boolean),
        badge: `${ov.totalQuestions} questions posées`
      },
      {
        eyebrow: 'DFWConv Wrapped · Verdict ADN',
        title: `Alchimie : ${a.dna.alchemyScore}%`,
        bigStat: a.dna.participants[0] ? `${a.dna.participants[0].badge} ${a.dna.participants[0].archetype}` : '✨',
        lines: a.dna.participants.slice(0, 3).map((prof) => `${getDisplayAuthor(prof.name)} → ${prof.badge} ${prof.archetype}`),
        badge: 'DFWConv · 100% Local'
      }
    ];
  }

  function downloadWrappedPng(slide) {
    const style = getComputedStyle(document.documentElement);
    const bg = style.getPropertyValue('--dfws-bg').trim() || '#09120c';
    const surface = style.getPropertyValue('--dfws-surface').trim() || '#122016';
    const surface2 = style.getPropertyValue('--dfws-surface-2').trim() || '#16281b';
    const text = style.getPropertyValue('--dfws-text').trim() || '#ffffff';
    const textMuted = style.getPropertyValue('--dfws-text-secondary').trim() || '#a0a0a0';
    const accent = style.getPropertyValue('--dfws-accent').trim() || '#25D366';
    const accent2 = style.getPropertyValue('--dfws-accent-secondary').trim() || '#65a30d';
    const border = style.getPropertyValue('--dfws-border-strong').trim() || '#355c41';

    const isStory = state.wrappedFormat === 'story';
    const W = 1080;
    const H = isStory ? 1920 : 1080;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, bg);
    grad.addColorStop(1, surface);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(W * 0.85, H * 0.16, 320, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = accent2;
    ctx.beginPath();
    ctx.arc(W * 0.14, H * 0.84, 280, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const pad = 72;
    const cardX = pad;
    const cardY = isStory ? 180 : 88;
    const cardW = W - pad * 2;
    const cardH = H - cardY * 2;

    ctx.fillStyle = surface2;
    ctx.strokeStyle = border;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, 48);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.font = '700 30px Outfit, system-ui, sans-serif';
    ctx.fillText(slide.eyebrow.toUpperCase(), cardX + 64, cardY + 100);

    ctx.fillStyle = text;
    ctx.font = '800 58px Outfit, system-ui, sans-serif';
    ctx.fillText(slide.title, cardX + 64, cardY + 185);

    const boxY = cardY + 245;
    ctx.fillStyle = bg;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(cardX + 64, boxY, cardW - 128, 170, 30);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.font = '800 54px Outfit, system-ui, sans-serif';
    ctx.fillText(slide.bigStat, cardX + 100, boxY + 104, cardW - 200);

    ctx.fillStyle = text;
    ctx.font = '500 36px Outfit, system-ui, sans-serif';
    let ly = boxY + 255;
    for (const line of slide.lines) {
      ctx.fillText(`• ${line}`, cardX + 68, ly, cardW - 136);
      ly += isStory ? 86 : 64;
    }

    ctx.fillStyle = textMuted;
    ctx.font = '600 28px monospace';
    ctx.fillText(`${slide.badge}  ·  dfwconv.dualsfwshield.be`, cardX + 64, cardY + cardH - 68);

    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `DFWConv-Wrapped-${state.wrappedSlide + 1}.png`;
    a.click();
    shell?.toast('Carte Wrapped PNG téléchargée !', { type: 'success' });
  }

  function renderPulseTab(mount) {
    const eras = state.analytics.eras || [];
    const activeEra = eras[state.selectedEraIdx] || eras[0];

    mount.innerHTML = `
      <section class="dfws-card">
        <div class="dfws-card-header">
          <div>
            <span class="dfws-card-eyebrow">Feature Unique #1 · Segmentation Temporelle</span>
            <h2 class="dfws-card-title">Pouls Relationnel & Détecteur d’Ères</h2>
          </div>
          <span class="dfws-badge dfws-badge--accent">${eras.length} ères détectées</span>
        </div>
        <div class="dfws-card-body conv-stack">
          <div class="conv-pulse-legend">
            <span><i class="conv-dot conv-dot--vol"></i> Volume hebdomadaire</span>
            <span><i class="conv-dot conv-dot--sent"></i> Tonalité émotionnelle</span>
            <span class="conv-muted-sm">Cliquez sur une ère pour l’inspecter</span>
          </div>
          <div id="conv-pulse-chart-mount"></div>

          <div class="conv-eras-strip">
            ${eras.map((era, idx) => `
              <button type="button" class="conv-era-chip ${idx === state.selectedEraIdx ? 'is-active' : ''}" data-select-era="${idx}">
                <div>
                  <strong>Ère ${idx + 1} · ${escapeHtml(era.title)}</strong>
                  <small>${formatDateShort(era.startDate)} → ${formatDateShort(era.endDate)}</small>
                </div>
              </button>
            `).join('')}
          </div>

          ${activeEra ? `
            <div class="conv-era-inspector">
              <div class="conv-era-inspector-head">
                <div>
                  <h3>${escapeHtml(activeEra.title)} (${escapeHtml(activeEra.mood)})</h3>
                  <span class="conv-muted-sm">${formatDateShort(activeEra.startDate)} → ${formatDateShort(activeEra.endDate)} · ${formatNumber(activeEra.totalMessages)} messages (~${activeEra.avgWeekly}/sem.)</span>
                </div>
                <span class="dfws-badge ${activeEra.sentiment >= 0 ? 'dfws-badge--success' : 'dfws-badge--warning'}">
                  Tonalité : ${activeEra.sentiment >= 0 ? '+' : ''}${activeEra.sentiment} · Équilibre ${activeEra.balance}%
                </span>
              </div>
              ${activeEra.topWords.length ? `
                <div class="conv-era-meta">
                  <span>Thèmes phares : ${activeEra.topWords.map((w) => `<span class="dfws-badge">${escapeHtml(w)}</span>`).join(' ')}</span>
                </div>
              ` : ''}
              ${activeEra.highlightMsg ? `
                <div class="conv-extreme-box">
                  <div class="conv-extreme-head">
                    <span>Moment clé par <strong>${escapeHtml(activeEra.highlightMsg.author)}</strong> (${formatDateShort(activeEra.highlightMsg.date)})</span>
                    ${onJumpToMessage ? `<button type="button" class="dfws-btn dfws-btn--ghost dfws-btn--sm" data-lab-jump="${activeEra.highlightMsg.msgIdx}">↗ Voir dans le chat</button>` : ''}
                  </div>
                  <p class="conv-extreme-quote">« ${escapeHtml(activeEra.highlightMsg.text)} »</p>
                </div>
              ` : ''}
            </div>
          ` : ''}
        </div>
      </section>
    `;

    renderDualPulseChart(
      mount.querySelector('#conv-pulse-chart-mount'),
      state.analytics.weeklySeries,
      eras,
      {
        selectedEraIdx: state.selectedEraIdx,
        onEraSelect: (idx) => {
          state.selectedEraIdx = idx;
          renderPulseTab(mount);
        }
      }
    );

    mount.querySelectorAll('[data-select-era]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedEraIdx = Number(btn.getAttribute('data-select-era'));
        renderPulseTab(mount);
      });
    });

    mount.querySelectorAll('[data-lab-jump]').forEach((btn) => {
      btn.addEventListener('click', () => {
        onJumpToMessage?.(Number(btn.getAttribute('data-lab-jump')));
      });
    });
  }

  function renderDnaTab(mount) {
    const dna = state.analytics.dna;
    mount.innerHTML = `
      <div class="conv-grid-2">
        <section class="dfws-card">
          <div class="dfws-card-header">
            <div>
              <span class="dfws-card-eyebrow">Feature Unique #2 · Biométrie Conversationnelle</span>
              <h2 class="dfws-card-title">Radar ADN à 6 Axes</h2>
            </div>
            <span class="dfws-badge dfws-badge--accent">Alchimie : ${dna.alchemyScore}%</span>
          </div>
          <div class="dfws-card-body conv-stack">
            <div id="conv-radar-mount"></div>
            <div class="conv-radar-legend">
              ${dna.participants.slice(0, 4).map((p, idx) => `
                <span class="conv-radar-legend-item">
                  <i class="conv-radar-swatch conv-radar-poly--p${idx % 4}"></i>
                  <span>${escapeHtml(p.name)}</span>
                </span>
              `).join('')}
            </div>
            <div class="conv-alchemy-bar">
              <div class="conv-duel-labels">
                <span>Score d’Alchimie & Réciprocité</span>
                <strong>${dna.alchemyScore} / 100</strong>
              </div>
              <div class="conv-duel-bar">
                <div class="conv-duel-seg conv-p0-bg" style="width:${dna.alchemyScore}%"></div>
              </div>
            </div>
          </div>
        </section>

        <section class="dfws-card">
          <div class="dfws-card-header">
            <div>
              <span class="dfws-card-eyebrow">Personnalités Déterministes</span>
              <h2 class="dfws-card-title">Archétypes & Trophées</h2>
            </div>
          </div>
          <div class="dfws-card-body conv-stack">
            ${dna.participants.map((prof) => `
              <article class="conv-archetype-card conv-p${prof.colorIndex}-border">
                <div class="conv-archetype-head">
                  <span class="conv-archetype-icon">${prof.badge}</span>
                  <div>
                    <strong>${escapeHtml(prof.name)}</strong>
                    <div class="conv-archetype-badge">${escapeHtml(prof.archetype)}</div>
                  </div>
                </div>
                <p class="conv-muted-sm">${escapeHtml(prof.tagline)}</p>
                ${prof.secondaryArchetype ? `<div class="conv-muted-xs">Trait secondaire : ${prof.secondaryArchetype.badge} ${escapeHtml(prof.secondaryArchetype.archetype)}</div>` : ''}
                <div class="conv-dna-pills">
                  ${prof.trophies.map((t) => `<span class="dfws-badge dfws-badge--accent">${escapeHtml(t)}</span>`).join('')}
                  ${dna.axes.map((ax, i) => `<span class="dfws-badge">${ax} : ${prof.scores[i]}</span>`).join('')}
                </div>
              </article>
            `).join('')}
          </div>
        </section>
      </div>
    `;
    renderRadarChart(mount.querySelector('#conv-radar-mount'), dna);
  }

  function renderWrappedTab(mount) {
    const slides = buildWrappedSlides();
    const slide = slides[state.wrappedSlide] || slides[0];

    mount.innerHTML = `
      <section class="dfws-card">
        <div class="dfws-card-header">
          <div>
            <span class="dfws-card-eyebrow">Feature Unique #3 · Export Social</span>
            <h2 class="dfws-card-title">DFWConv Wrapped — Stories PNG</h2>
          </div>
          <div class="conv-row">
            <label class="conv-toggle-label">
              <input type="checkbox" id="conv-wrap-anon" ${state.wrappedAnon ? 'checked' : ''}>
              <span>Anonymiser les noms</span>
            </label>
            <div class="dfws-segmented" role="group" aria-label="Format d'image">
              <button type="button" class="dfws-segmented-btn ${state.wrappedFormat === 'story' ? 'is-active' : ''}" data-wrap-fmt="story">Story 9:16</button>
              <button type="button" class="dfws-segmented-btn ${state.wrappedFormat === 'square' ? 'is-active' : ''}" data-wrap-fmt="square">Carré 1:1</button>
            </div>
          </div>
        </div>
        <div class="dfws-card-body conv-wrapped-layout">
          <div class="conv-wrapped-stage">
            <div class="conv-wrapped-card ${state.wrappedFormat === 'square' ? 'is-square' : ''}">
              <div class="conv-wrapped-progress">
                ${slides.map((_, i) => `<button type="button" class="conv-wrapped-dot ${i === state.wrappedSlide ? 'is-active' : ''}" data-wrap-idx="${i}" aria-label="Slide ${i + 1}"></button>`).join('')}
              </div>
              <span class="conv-wrapped-eyebrow">${escapeHtml(slide.eyebrow)}</span>
              <h3 class="conv-wrapped-title">${escapeHtml(slide.title)}</h3>
              <div class="conv-wrapped-bigstat">${escapeHtml(slide.bigStat)}</div>
              <ul class="conv-wrapped-list">
                ${slide.lines.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}
              </ul>
              <div class="conv-wrapped-foot">
                <span class="dfws-badge dfws-badge--accent">${escapeHtml(slide.badge)}</span>
                <span class="conv-muted-sm">dfwconv.dualsfwshield.be</span>
              </div>
            </div>
          </div>

          <div class="conv-wrapped-controls">
            <div class="conv-row">
              <button type="button" class="dfws-btn dfws-btn--secondary" id="conv-wrap-prev">← Précédente</button>
              <span class="dfws-badge">${state.wrappedSlide + 1} / ${slides.length}</span>
              <button type="button" class="dfws-btn dfws-btn--secondary" id="conv-wrap-next">Suivante →</button>
            </div>
            <button type="button" class="dfws-btn dfws-btn--primary" id="conv-wrap-download">
              ⬇️ Télécharger cette carte en PNG
            </button>
          </div>
        </div>
      </section>
    `;

    mount.querySelector('#conv-wrap-anon')?.addEventListener('change', (e) => {
      state.wrappedAnon = e.target.checked;
      renderWrappedTab(mount);
    });
    mount.querySelectorAll('[data-wrap-fmt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.wrappedFormat = btn.getAttribute('data-wrap-fmt');
        renderWrappedTab(mount);
      });
    });
    mount.querySelectorAll('[data-wrap-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.wrappedSlide = Number(btn.getAttribute('data-wrap-idx'));
        renderWrappedTab(mount);
      });
    });
    mount.querySelector('#conv-wrap-prev')?.addEventListener('click', () => {
      state.wrappedSlide = (state.wrappedSlide - 1 + slides.length) % slides.length;
      renderWrappedTab(mount);
    });
    mount.querySelector('#conv-wrap-next')?.addEventListener('click', () => {
      state.wrappedSlide = (state.wrappedSlide + 1) % slides.length;
      renderWrappedTab(mount);
    });
    mount.querySelector('#conv-wrap-download')?.addEventListener('click', () => {
      downloadWrappedPng(slide);
    });
  }

  function renderQuizTab(mount) {
    const qs = state.quizQuestions;
    if (!qs.length) {
      mount.innerHTML = '<div class="dfws-card"><div class="dfws-card-body">Il faut au moins 2 participants et quelques messages texte pour générer le quiz.</div></div>';
      return;
    }

    const finished = state.quizIdx >= qs.length;
    const q = qs[state.quizIdx];
    const totalQuotesPool = state.analytics?.quizPools?.quotes?.length || 0;

    mount.innerHTML = `
      <section class="dfws-card">
        <div class="dfws-card-header">
          <div>
            <span class="dfws-card-eyebrow">${state.quizIsAiMode ? 'Quiz généré par IA' : `Manche #${state.quizRoundNum} · ${totalQuotesPool} citations disponibles`}</span>
            <h2 class="dfws-card-title">Quiz « Qui a dit ça ? »</h2>
          </div>
          <div class="conv-row">
            <span class="dfws-badge dfws-badge--accent">Score : ${state.quizScore} / ${qs.length}</span>
            ${state.quizStreak > 1 ? `<span class="dfws-badge dfws-badge--success">🔥 Série ${state.quizStreak}</span>` : ''}
            <button type="button" class="dfws-btn dfws-btn--secondary dfws-btn--sm" id="conv-quiz-reroll" title="Tirer une toute nouvelle série de questions">🎲 Reroll</button>
          </div>
        </div>
        <div class="dfws-card-body conv-stack">
          ${finished ? `
            <div class="conv-quiz-end">
              <h3>Manche terminée !</h3>
              <p class="conv-quiz-final-score">${state.quizScore} / ${qs.length}</p>
              <p class="conv-muted-sm">${state.quizScore >= qs.length * 0.7 ? 'Mémoire d’éléphant ! Vous connaissez cette conversation sur le bout des doigts.' : 'Pas mal ! Tentez une nouvelle manche pour d’autres citations inédites.'}</p>
              <div class="conv-row">
                <button type="button" class="dfws-btn dfws-btn--primary" id="conv-quiz-reroll-end">🎲 Nouveau quiz (Reroll)</button>
                <button type="button" class="dfws-btn dfws-btn--secondary" id="conv-quiz-restart">↻ Rejouer cette manche</button>
              </div>
            </div>
          ` : `
            <div class="conv-quiz-card">
              <div class="conv-quiz-progress">Question ${state.quizIdx + 1} sur ${qs.length} · ${escapeHtml(q.type || 'Quiz')}${q.isAi ? ' · ✨ IA' : ''}</div>
              <h3 class="conv-quiz-question">${escapeHtml(q.prompt).replace(/\n/g, '<br>')}</h3>
              ${q.hint ? `<p class="conv-muted-sm">${escapeHtml(q.hint)}</p>` : ''}
              <div class="conv-quiz-options">
                ${q.options.map((opt) => {
                  let cls = 'dfws-btn dfws-btn--secondary';
                  if (state.quizAnswered !== null) {
                    if (opt === q.answer) cls = 'dfws-btn dfws-btn--primary';
                    else if (opt === state.quizAnswered) cls = 'dfws-btn dfws-btn--danger';
                  }
                  return `<button type="button" class="${cls} conv-quiz-opt" data-quiz-opt="${escapeHtml(opt)}" ${state.quizAnswered !== null ? 'disabled' : ''}>${escapeHtml(opt)}</button>`;
                }).join('')}
              </div>

              ${state.quizAnswered !== null ? `
                <div class="conv-quiz-feedback">
                  <strong>${state.quizAnswered === q.answer ? '✅ Exact !' : `❌ Raté — C’était ${escapeHtml(q.answer)}`}</strong>
                  <p>${escapeHtml(q.explanation || '')}</p>
                  <div class="conv-row">
                    ${q.jumpIdx !== null && q.jumpIdx !== undefined && onJumpToMessage ? `<button type="button" class="dfws-btn dfws-btn--ghost dfws-btn--sm" data-lab-jump="${q.jumpIdx}">↗ Voir dans le chat</button>` : ''}
                    <button type="button" class="dfws-btn dfws-btn--primary dfws-btn--sm" id="conv-quiz-next">${state.quizIdx + 1 < qs.length ? 'Question suivante →' : 'Voir le résultat'}</button>
                  </div>
                </div>
              ` : ''}
            </div>
          `}
        </div>
      </section>
    `;

    mount.querySelectorAll('[data-quiz-opt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const chosen = btn.getAttribute('data-quiz-opt');
        state.quizAnswered = chosen;
        if (chosen === q.answer) {
          state.quizScore += 1;
          state.quizStreak += 1;
        } else {
          state.quizStreak = 0;
        }
        renderQuizTab(mount);
      });
    });

    mount.querySelector('#conv-quiz-next')?.addEventListener('click', () => {
      state.quizIdx += 1;
      state.quizAnswered = null;
      renderQuizTab(mount);
    });

    const handleReroll = () => {
      loadNextQuizRound({ resetSeen: false });
      renderQuizTab(mount);
      shell?.toast(`Nouveau tirage : manche #${state.quizRoundNum} !`, { type: 'info', duration: 1800 });
    };
    mount.querySelector('#conv-quiz-reroll')?.addEventListener('click', handleReroll);
    mount.querySelector('#conv-quiz-reroll-end')?.addEventListener('click', handleReroll);

    mount.querySelector('#conv-quiz-restart')?.addEventListener('click', () => {
      state.quizIdx = 0;
      state.quizScore = 0;
      state.quizStreak = 0;
      state.quizAnswered = null;
      renderQuizTab(mount);
    });

    mount.querySelectorAll('[data-lab-jump]').forEach((btn) => {
      btn.addEventListener('click', () => {
        onJumpToMessage?.(Number(btn.getAttribute('data-lab-jump')));
      });
    });
  }

  function render() {
    if (!state.parsed || !state.analytics) {
      container.innerHTML = '<div class="dfws-card"><div class="dfws-card-body">Importez une conversation pour accéder au Labo.</div></div>';
      return;
    }

    const subTabs = [
      { id: 'pulse', label: 'Pouls & Ères' },
      { id: 'dna', label: 'ADN & Archétypes' },
      { id: 'wrapped', label: 'Wrapped PNG' },
      { id: 'quiz', label: 'Quiz' }
    ];

    container.innerHTML = `
      <div class="conv-stack">
        <div class="dfws-segmented conv-lab-tabs" id="conv-lab-segmented" role="tablist" aria-label="Fonctionnalités du Labo">
          ${subTabs.map((t) => `
            <button type="button" class="dfws-segmented-btn ${state.subTab === t.id ? 'is-active' : ''}" data-lab-tab="${t.id}">${t.label}</button>
          `).join('')}
        </div>
        <div id="conv-lab-body"></div>
      </div>
    `;

    const seg = container.querySelector('#conv-lab-segmented');
    shell?.attachSlidingPill(seg, { itemSelector: '.dfws-segmented-btn', activeClass: 'is-active' });

    const bodyMount = container.querySelector('#conv-lab-body');
    if (state.subTab === 'pulse') renderPulseTab(bodyMount);
    else if (state.subTab === 'dna') renderDnaTab(bodyMount);
    else if (state.subTab === 'wrapped') renderWrappedTab(bodyMount);
    else if (state.subTab === 'quiz') renderQuizTab(bodyMount);

    container.querySelectorAll('[data-lab-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.subTab = btn.getAttribute('data-lab-tab');
        container.querySelectorAll('[data-lab-tab]').forEach((b) => b.classList.toggle('is-active', b === btn));
        shell?.syncAllSlidingPills(false);
        const body = container.querySelector('#conv-lab-body');
        if (state.subTab === 'pulse') renderPulseTab(body);
        else if (state.subTab === 'dna') renderDnaTab(body);
        else if (state.subTab === 'wrapped') renderWrappedTab(body);
        else if (state.subTab === 'quiz') renderQuizTab(body);
      });
    });
  }

  function setData(parsed, analytics) {
    state.parsed = parsed;
    state.analytics = analytics;
    state.selectedEraIdx = 0;
    state.wrappedSlide = 0;
    loadNextQuizRound({ resetSeen: true });
    render();
  }

  function launchCustomQuiz(questions) {
    if (!Array.isArray(questions) || !questions.length) return;
    state.quizQuestions = questions.map((q, i) => ({
      id: `ai-q-${i}`,
      type: 'Quiz IA',
      prompt: q.question || q.prompt || '',
      hint: '',
      options: q.options || [],
      answer: q.answer,
      explanation: q.explanation || '',
      isAi: true,
      jumpIdx: null
    }));
    state.quizIsAiMode = true;
    state.quizIdx = 0;
    state.quizScore = 0;
    state.quizStreak = 0;
    state.quizAnswered = null;
    state.subTab = 'quiz';
    render();
  }

  return {
    setData,
    launchCustomQuiz,
    render
  };
}
