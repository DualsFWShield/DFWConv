/**
 * chat-ui.js — Modern WhatsApp-inspired Chat Viewer
 * Windowed rendering, "Moi" perspective selector, live search with Prev/Next,
 * media filters, date jumper, Lightbox modal, audio/video playback, and stickers.
 */

import { formatDuration, formatNumber } from './analytics.js';

const WINDOW_SIZE = 120;

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatWhatsAppText(rawText, searchQuery = '') {
  let html = escapeHtml(rawText);

  html = html.replace(
    /(https?:\/\/[^\s<]+)/gi,
    (url) => `<a href="${url}" target="_blank" rel="noopener noreferrer" class="conv-msg-link">${url}</a>`
  );

  html = html
    .replace(/`([^`\n]+)`/g, '<code>$1</code>')
    .replace(/(^|[\s(>])\*([^\s*](?:[^*\n]*[^\s*])?)\*(?=[\s.,!?)<]|$)/g, '$1<strong>$2</strong>')
    .replace(/(^|[\s(>])_([^\s_](?:[^_\n]*[^\s_])?)_(?=[\s.,!?)<]|$)/g, '$1<em>$2</em>')
    .replace(/(^|[\s(>])~([^\s~](?:[^~\n]*[^\s~])?)~(?=[\s.,!?)<]|$)/g, '$1<del>$2</del>');

  const q = searchQuery.trim();
  if (q.length >= 2) {
    const safeQ = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(${safeQ})(?![^<]*>)`, 'gi');
    html = html.replace(regex, '<mark class="conv-mark">$1</mark>');
  }

  return html.replace(/\n/g, '<br>');
}

function formatDayBanner(date) {
  return date.toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
}

function formatTimeHHMM(date) {
  return date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

export function createChatView(rootEl, { shell } = {}) {
  const state = {
    parsed: null,
    selfAuthor: '',
    filter: 'all', // all | images | memes | audios | links | deleted
    search: '',
    searchMatches: [],
    searchCursor: -1,
    filteredIndices: [],
    windowStart: 0,
    windowEnd: WINDOW_SIZE,
    highlightMsgIdx: null,
    mediaItems: []
  };

  let observer = null;

  function getParticipantClass(author) {
    if (!state.parsed || !author) return 'conv-p0';
    const idx = state.parsed.participants.indexOf(author);
    return `conv-p${idx >= 0 ? idx % 8 : 0}`;
  }

  function applyFilterAndSearch() {
    if (!state.parsed) return;
    const msgs = state.parsed.messages;
    const q = state.search.trim().toLowerCase();

    const filtered = [];
    const matches = [];

    for (let i = 0; i < msgs.length; i++) {
      const m = msgs[i];
      let keep = true;
      if (state.filter === 'images') keep = m.mediaType === 'image' || m.mediaType === 'video';
      else if (state.filter === 'memes') keep = m.isMeme || m.mediaType === 'sticker' || m.mediaType === 'gif';
      else if (state.filter === 'audios') keep = m.mediaType === 'audio';
      else if (state.filter === 'links') keep = m.urls.length > 0;
      else if (state.filter === 'deleted') keep = m.isDeleted;

      if (!keep) continue;
      filtered.push(i);

      if (q.length >= 2) {
        const hay = `${m.author || ''} ${m.text || ''} ${m.mediaFileName || ''}`.toLowerCase();
        if (hay.includes(q)) matches.push(i);
      }
    }

    state.filteredIndices = filtered;
    state.searchMatches = matches;
    state.searchCursor = matches.length > 0 ? 0 : -1;
    state.windowStart = Math.max(0, filtered.length - WINDOW_SIZE);
    state.windowEnd = filtered.length;
  }

  function renderToolbar() {
    if (!state.parsed) return '';
    const participants = state.parsed.participants;
    const filters = [
      { id: 'all', label: 'Tous' },
      { id: 'images', label: 'Images & Vidéos' },
      { id: 'memes', label: 'Mèmes & Stickers' },
      { id: 'audios', label: 'Vocaux' },
      { id: 'links', label: 'Liens' },
      { id: 'deleted', label: 'Supprimés' }
    ];

    const minDate = state.parsed.meta.startDate ? state.parsed.meta.startDate.toISOString().slice(0, 10) : '';
    const maxDate = state.parsed.meta.endDate ? state.parsed.meta.endDate.toISOString().slice(0, 10) : '';

    return `
      <div class="dfws-card conv-chat-toolbar">
        <div class="conv-chat-toolbar-top">
          <div class="conv-chat-meta">
            <span class="dfws-badge dfws-badge--accent">${formatNumber(state.filteredIndices.length)} / ${formatNumber(state.parsed.messages.length)} msgs</span>
            <label class="conv-self-wrap">
              <span class="conv-label-inline">Moi :</span>
              <select class="dfws-select conv-select-sm" id="conv-self-select" aria-label="Choisir votre nom dans le chat">
                <option value="">Mode Observateur</option>
                ${participants.map((p) => `<option value="${escapeHtml(p)}" ${p === state.selfAuthor ? 'selected' : ''}>${escapeHtml(p)}</option>`).join('')}
              </select>
            </label>
          </div>

          <div class="conv-chat-actions">
            <label class="conv-date-wrap" title="Aller à une date">
              <span class="conv-label-inline">Date :</span>
              <input type="date" class="dfws-input conv-date-input" id="conv-chat-date-jump" min="${minDate}" max="${maxDate}" aria-label="Sauter à une date">
            </label>
            <button type="button" class="dfws-btn dfws-btn--secondary dfws-btn--sm" id="conv-open-gallery">
              🖼️ Galerie (${state.mediaItems.length})
            </button>
          </div>
        </div>

        <div class="conv-chat-toolbar-bottom">
          <label class="dfws-search conv-chat-search">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input type="search" id="conv-chat-search-input" placeholder="Rechercher un mot, un auteur…" value="${escapeHtml(state.search)}" aria-label="Rechercher dans le chat">
            <span class="conv-search-count" id="conv-search-count">${state.search.trim().length >= 2 ? (state.searchMatches.length ? `${state.searchCursor + 1}/${state.searchMatches.length}` : '0') : ''}</span>
          </label>
          <div class="conv-search-nav">
            <button type="button" class="dfws-btn dfws-btn--ghost dfws-btn--sm" id="conv-search-prev" title="Occurrence précédente" ${state.searchMatches.length ? '' : 'disabled'}>↑</button>
            <button type="button" class="dfws-btn dfws-btn--ghost dfws-btn--sm" id="conv-search-next" title="Occurrence suivante" ${state.searchMatches.length ? '' : 'disabled'}>↓</button>
          </div>
          <div class="conv-filter-chips" role="group" aria-label="Filtres de messages">
            ${filters.map((f) => `
              <button type="button" class="dfws-pill ${state.filter === f.id ? 'dfws-pill--active' : ''}" data-chat-filter="${f.id}">${f.label}</button>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  }

  function renderMediaContent(m) {
    if (!m.mediaType) return '';

    if (m.mediaUrl) {
      if (m.mediaType === 'image' || m.mediaType === 'gif') {
        return `
          <button type="button" class="conv-media-btn" data-lightbox-idx="${m.index}" aria-label="Agrandir l'image ${escapeHtml(m.mediaFileName || '')}">
            <img src="${m.mediaUrl}" alt="${escapeHtml(m.mediaFileName || 'Image WhatsApp')}" class="conv-media-img" loading="lazy">
            ${m.mediaType === 'gif' ? '<span class="conv-media-tag">GIF</span>' : ''}
          </button>
        `;
      }
      if (m.mediaType === 'sticker') {
        return `
          <button type="button" class="conv-sticker-btn" data-lightbox-idx="${m.index}" aria-label="Voir le sticker">
            <img src="${m.mediaUrl}" alt="${escapeHtml(m.mediaFileName || 'Sticker')}" class="conv-media-sticker" loading="lazy">
          </button>
        `;
      }
      if (m.mediaType === 'audio') {
        return `
          <div class="conv-media-audio">
            <span class="conv-media-audio-label">🎙️ Note vocale · ${escapeHtml(m.mediaFileName || 'audio')}</span>
            <audio controls preload="metadata" src="${m.mediaUrl}"></audio>
          </div>
        `;
      }
      if (m.mediaType === 'video') {
        return `
          <div class="conv-media-video">
            <video controls preload="metadata" src="${m.mediaUrl}"></video>
          </div>
        `;
      }
      if (m.mediaType === 'document') {
        return `
          <a class="conv-media-doc" href="${m.mediaUrl}" download="${escapeHtml(m.mediaFileName || 'document')}">
            <span>📄</span>
            <span>${escapeHtml(m.mediaFileName || 'Document joint')}</span>
          </a>
        `;
      }
    }

    const labels = {
      image: '🖼️ Photo (non incluse dans l’export)',
      sticker: '🏷️ Sticker (non inclus)',
      gif: '🎞️ GIF (non inclus)',
      video: '🎬 Vidéo (non incluse)',
      audio: '🎙️ Message vocal (non inclus)',
      document: `📄 ${m.mediaFileName || 'Document (non inclus)'}`,
      media_omitted: '📎 Média omis dans l’export'
    };
    return `<div class="conv-media-placeholder">${escapeHtml(labels[m.mediaType] || '📎 Média')}</div>`;
  }

  function renderMessagesSlice() {
    if (!state.parsed) return '';
    const msgs = state.parsed.messages;
    const indices = state.filteredIndices;

    if (indices.length === 0) {
      return `
        <div class="conv-chat-empty">
          <p>Aucun message ne correspond à ce filtre ou cette recherche.</p>
          <button type="button" class="dfws-btn dfws-btn--secondary dfws-btn--sm" id="conv-reset-chat-filter">Réinitialiser les filtres</button>
        </div>
      `;
    }

    const slice = indices.slice(state.windowStart, state.windowEnd);
    const hasPrev = state.windowStart > 0;
    const hasNext = state.windowEnd < indices.length;

    const parts = [];
    if (hasPrev) {
      parts.push(`
        <div class="conv-load-more">
          <button type="button" class="dfws-btn dfws-btn--secondary dfws-btn--sm" id="conv-load-prev">
            ↑ Charger les messages précédents (${state.windowStart} restants)
          </button>
        </div>
      `);
    }

    let lastDateKey = '';
    let lastAuthor = null;
    let lastTs = 0;

    for (const msgIdx of slice) {
      const m = msgs[msgIdx];
      if (m.dateKey !== lastDateKey) {
        parts.push(`<div class="conv-date-divider"><span>${escapeHtml(formatDayBanner(m.date))}</span></div>`);
        lastDateKey = m.dateKey;
        lastAuthor = null;
      } else if (lastTs > 0 && (m.timestamp - lastTs) >= 48 * 3600000) {
        parts.push(`<div class="conv-silence-divider"><span>⏸️ Pause de ${formatDuration(m.timestamp - lastTs)}</span></div>`);
        lastAuthor = null;
      }

      if (m.isSystem) {
        parts.push(`<div class="conv-sys-msg" data-msg-idx="${m.index}"><span>${escapeHtml(m.text)}</span></div>`);
        lastAuthor = null;
        lastTs = m.timestamp;
        continue;
      }

      const isBot = Boolean(m.isBot);
      const isSelf = !isBot && Boolean(state.selfAuthor && m.author === state.selfAuthor);
      const isGrouped = lastAuthor === m.author && (m.timestamp - lastTs) < 5 * 60000;
      const pClass = isBot ? 'conv-p-bot' : getParticipantClass(m.author);
      const isStickerOnly = m.mediaType === 'sticker' && !m.text && m.mediaUrl;
      const isHighlight = state.highlightMsgIdx === m.index;

      const mediaHtml = renderMediaContent(m);
      const textHtml = m.isDeleted
        ? `<span class="conv-msg-deleted">🚫 ${escapeHtml(m.text || 'Message supprimé')}</span>`
        : (m.text ? `<div class="conv-msg-text">${formatWhatsAppText(m.text, state.search)}</div>` : '');

      parts.push(`
        <div class="conv-msg-row ${isSelf ? 'is-self' : 'is-other'} ${isBot ? 'is-bot' : ''} ${isGrouped ? 'is-grouped' : ''} ${isHighlight ? 'is-highlighted' : ''}" data-msg-idx="${m.index}">
          <div class="conv-bubble ${pClass} ${isStickerOnly ? 'is-sticker-only' : ''}">
            ${!isSelf && !isGrouped ? `<div class="conv-bubble-author">${isBot ? '🤖 ' : ''}${escapeHtml(m.author)}</div>` : ''}
            ${mediaHtml}
            ${textHtml}
            <div class="conv-bubble-meta">
              ${isBot ? '<span class="conv-edited-tag">IA · exclu des stats</span>' : ''}
              ${m.isEdited ? '<span class="conv-edited-tag">modifié</span>' : ''}
              ${m.isMeme ? '<span class="conv-meme-tag" title="Mème / Sticker / GIF">Mème</span>' : ''}
              <time datetime="${m.date.toISOString()}">${formatTimeHHMM(m.date)}</time>
              ${isSelf ? '<span class="conv-ticks" aria-hidden="true">✓✓</span>' : ''}
            </div>
          </div>
        </div>
      `);

      lastAuthor = m.author;
      lastTs = m.timestamp;
    }

    if (hasNext) {
      parts.push(`
        <div class="conv-load-more">
          <button type="button" class="dfws-btn dfws-btn--secondary dfws-btn--sm" id="conv-load-next">
            ↓ Charger la suite (${indices.length - state.windowEnd} restants)
          </button>
        </div>
      `);
    }

    return parts.join('');
  }

  function openLightbox(msgIdx) {
    if (!shell || !state.mediaItems.length) return;
    let cur = state.mediaItems.findIndex((item) => item.index === msgIdx);
    if (cur === -1) cur = 0;

    const wrap = document.createElement('div');
    wrap.className = 'conv-lightbox';

    const renderFrame = () => {
      const item = state.mediaItems[cur];
      wrap.innerHTML = `
        <div class="conv-lightbox-media">
          ${item.mediaType === 'video'
            ? `<video controls autoplay src="${item.mediaUrl}"></video>`
            : `<img src="${item.mediaUrl}" alt="${escapeHtml(item.mediaFileName || 'Média')}">`
          }
        </div>
        <div class="conv-lightbox-meta">
          <div>
            <strong>${escapeHtml(item.author || 'Participant')}</strong>
            <span> · ${item.date.toLocaleString('fr-FR')}</span>
            ${item.text ? `<p class="conv-lightbox-caption">${escapeHtml(item.text)}</p>` : ''}
          </div>
          <div class="conv-lightbox-nav">
            <button type="button" class="dfws-btn dfws-btn--secondary dfws-btn--sm" id="lb-prev" ${state.mediaItems.length <= 1 ? 'disabled' : ''}>← Précédent</button>
            <span class="dfws-badge">${cur + 1} / ${state.mediaItems.length}</span>
            <button type="button" class="dfws-btn dfws-btn--secondary dfws-btn--sm" id="lb-next" ${state.mediaItems.length <= 1 ? 'disabled' : ''}>Suivant →</button>
          </div>
        </div>
      `;
      wrap.querySelector('#lb-prev')?.addEventListener('click', () => {
        cur = (cur - 1 + state.mediaItems.length) % state.mediaItems.length;
        renderFrame();
      });
      wrap.querySelector('#lb-next')?.addEventListener('click', () => {
        cur = (cur + 1) % state.mediaItems.length;
        renderFrame();
      });
    };

    renderFrame();
    shell.openModal({
      title: 'Visionneuse Médias',
      content: wrap,
      size: 'lg'
    });
  }

  function openMediaGallery() {
    if (!shell) return;
    if (!state.mediaItems.length) {
      shell.toast('Aucun fichier image/vidéo attaché à cet export. Importez un .zip « Joindre les médias » pour la galerie.', { type: 'info' });
      return;
    }

    const wrap = document.createElement('div');
    wrap.className = 'conv-gallery-grid';
    wrap.innerHTML = state.mediaItems.map((item) => `
      <button type="button" class="conv-gallery-item" data-gal-idx="${item.index}" title="${escapeHtml(item.author || '')} · ${item.date.toLocaleDateString('fr-FR')}">
        <img src="${item.mediaUrl}" alt="${escapeHtml(item.mediaFileName || '')}" loading="lazy">
        <span class="conv-gallery-author">${escapeHtml(item.author || '')}</span>
      </button>
    `).join('');

    const modal = shell.openModal({
      title: `Galerie Médias (${state.mediaItems.length})`,
      content: wrap,
      size: 'xl'
    });

    wrap.querySelectorAll('[data-gal-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-gal-idx'));
        shell.closeModal(modal);
        openLightbox(idx);
      });
    });
  }

  function loadPreviousChunk(stream) {
    if (state.windowStart <= 0) return;
    const prevHeight = stream.scrollHeight;
    state.windowStart = Math.max(0, state.windowStart - WINDOW_SIZE);
    stream.innerHTML = renderMessagesSlice();
    bindStreamEvents();
    stream.scrollTop = stream.scrollHeight - prevHeight;
  }

  function loadNextChunk(stream) {
    if (state.windowEnd >= state.filteredIndices.length) return;
    const prevTop = stream.scrollTop;
    state.windowEnd = Math.min(state.filteredIndices.length, state.windowEnd + WINDOW_SIZE);
    stream.innerHTML = renderMessagesSlice();
    bindStreamEvents();
    stream.scrollTop = prevTop;
  }

  function bindStreamEvents() {
    const stream = rootEl.querySelector('#conv-chat-stream');
    if (!stream) return;

    if (observer) {
      observer.disconnect();
      observer = null;
    }

    const prevBtn = stream.querySelector('#conv-load-prev');
    const nextBtn = stream.querySelector('#conv-load-next');

    prevBtn?.addEventListener('click', () => loadPreviousChunk(stream));
    nextBtn?.addEventListener('click', () => loadNextChunk(stream));

    if (typeof IntersectionObserver === 'function' && (prevBtn || nextBtn)) {
      observer = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          if (entry.target === prevBtn) {
            loadPreviousChunk(stream);
            break;
          }
          if (entry.target === nextBtn) {
            loadNextChunk(stream);
            break;
          }
        }
      }, { root: stream, threshold: 0.1 });
      if (prevBtn) observer.observe(prevBtn);
      if (nextBtn) observer.observe(nextBtn);
    }

    stream.querySelector('#conv-reset-chat-filter')?.addEventListener('click', () => {
      state.filter = 'all';
      state.search = '';
      applyFilterAndSearch();
      renderAll({ scrollBottom: true });
    });

    stream.querySelectorAll('[data-lightbox-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openLightbox(Number(btn.getAttribute('data-lightbox-idx')));
      });
    });
  }

  function renderAll({ scrollBottom = false, focusMsgIdx = null } = {}) {
    if (!state.parsed) {
      rootEl.innerHTML = '<div class="dfws-card"><div class="dfws-card-body">Importez une conversation pour afficher le chat.</div></div>';
      return;
    }

    rootEl.innerHTML = `
      <div class="conv-chat-shell">
        ${renderToolbar()}
        <div class="dfws-card conv-chat-board">
          <div class="conv-chat-stream" id="conv-chat-stream">
            ${renderMessagesSlice()}
          </div>
        </div>
      </div>
    `;

    rootEl.querySelector('#conv-self-select')?.addEventListener('change', (e) => {
      state.selfAuthor = e.target.value;
      const stream = rootEl.querySelector('#conv-chat-stream');
      if (stream) {
        const top = stream.scrollTop;
        stream.innerHTML = renderMessagesSlice();
        bindStreamEvents();
        stream.scrollTop = top;
      }
    });

    rootEl.querySelector('#conv-open-gallery')?.addEventListener('click', openMediaGallery);

    rootEl.querySelector('#conv-chat-date-jump')?.addEventListener('change', (e) => {
      if (e.target.value) jumpToDate(e.target.value);
    });

    const searchInput = rootEl.querySelector('#conv-chat-search-input');
    searchInput?.addEventListener('input', (e) => {
      state.search = e.target.value;
      const pos = e.target.selectionStart;
      applyFilterAndSearch();
      const stream = rootEl.querySelector('#conv-chat-stream');
      const countEl = rootEl.querySelector('#conv-search-count');
      const prevBtn = rootEl.querySelector('#conv-search-prev');
      const nextBtn = rootEl.querySelector('#conv-search-next');
      if (countEl) {
        countEl.textContent = state.search.trim().length >= 2
          ? (state.searchMatches.length ? `${state.searchCursor + 1}/${state.searchMatches.length}` : '0')
          : '';
      }
      if (prevBtn) prevBtn.disabled = !state.searchMatches.length;
      if (nextBtn) nextBtn.disabled = !state.searchMatches.length;
      if (stream) {
        stream.innerHTML = renderMessagesSlice();
        bindStreamEvents();
      }
      if (state.searchMatches.length > 0) {
        jumpToMessage(state.searchMatches[state.searchCursor], { rerender: false });
      }
      if (searchInput) {
        searchInput.focus();
        if (typeof pos === 'number') searchInput.setSelectionRange(pos, pos);
      }
    });

    rootEl.querySelector('#conv-search-prev')?.addEventListener('click', () => {
      if (!state.searchMatches.length) return;
      state.searchCursor = (state.searchCursor - 1 + state.searchMatches.length) % state.searchMatches.length;
      jumpToMessage(state.searchMatches[state.searchCursor]);
    });

    rootEl.querySelector('#conv-search-next')?.addEventListener('click', () => {
      if (!state.searchMatches.length) return;
      state.searchCursor = (state.searchCursor + 1) % state.searchMatches.length;
      jumpToMessage(state.searchMatches[state.searchCursor]);
    });

    rootEl.querySelectorAll('[data-chat-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.filter = btn.getAttribute('data-chat-filter');
        applyFilterAndSearch();
        renderAll({ scrollBottom: true });
      });
    });

    bindStreamEvents();

    const stream = rootEl.querySelector('#conv-chat-stream');
    if (stream) {
      if (focusMsgIdx !== null) {
        requestAnimationFrame(() => {
          const el = stream.querySelector(`[data-msg-idx="${focusMsgIdx}"]`);
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
      } else if (scrollBottom) {
        stream.scrollTop = stream.scrollHeight;
      }
    }
  }

  function setData(parsed) {
    state.parsed = parsed;
    state.selfAuthor = parsed?.participants?.[0] || '';
    state.filter = 'all';
    state.search = '';
    state.highlightMsgIdx = null;
    state.mediaItems = (parsed?.messages || []).filter(
      (m) => m.mediaUrl && (m.mediaType === 'image' || m.mediaType === 'gif' || m.mediaType === 'sticker' || m.mediaType === 'video')
    );
    applyFilterAndSearch();
    renderAll({ scrollBottom: true });
  }

  function jumpToMessage(msgIdx, { rerender = true } = {}) {
    if (!state.parsed || msgIdx === null || msgIdx === undefined) return;
    if (state.filter !== 'all') {
      state.filter = 'all';
      applyFilterAndSearch();
    }
    const posInFiltered = state.filteredIndices.indexOf(msgIdx);
    if (posInFiltered === -1) return;

    state.highlightMsgIdx = msgIdx;
    state.windowStart = Math.max(0, posInFiltered - Math.floor(WINDOW_SIZE / 2));
    state.windowEnd = Math.min(state.filteredIndices.length, state.windowStart + WINDOW_SIZE);

    if (rerender) {
      renderAll({ focusMsgIdx: msgIdx });
    } else {
      const stream = rootEl.querySelector('#conv-chat-stream');
      if (stream) {
        stream.innerHTML = renderMessagesSlice();
        bindStreamEvents();
        const el = stream.querySelector(`[data-msg-idx="${msgIdx}"]`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }

  function jumpToDate(dateKey) {
    if (!state.parsed) return;
    const match = state.parsed.messages.find((m) => m.dateKey >= dateKey);
    if (match) jumpToMessage(match.index);
    else if (shell) shell.toast('Aucun message à partir de cette date.', { type: 'info' });
  }

  function setSearch(query) {
    state.search = query || '';
    state.filter = 'all';
    applyFilterAndSearch();
    if (state.searchMatches.length > 0) {
      jumpToMessage(state.searchMatches[0]);
    } else {
      renderAll({ scrollBottom: true });
    }
  }

  return {
    setData,
    jumpToMessage,
    jumpToDate,
    setSearch,
    openMediaGallery
  };
}
