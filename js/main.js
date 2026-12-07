/**
 * main.js — DFWConv Application Orchestrator & DFWS-Core Shell Wiring
 */

import { DFWSEngine } from '../dfws-core/js/dfws-engine.js';
import { DFWSShell } from '../dfws-core/js/dfws-shell.js';
import { extractWhatsAppZip, guessMimeType, normalizeMediaKey } from './zip-reader.js';
import { parseWhatsAppChat } from './parser.js';
import { createDemoConversation } from './demo-data.js';
import { analyzeConversation } from './analytics.js';
import { renderStatsView } from './stats-ui.js';
import { createChatView } from './chat-ui.js';
import { createLabView } from './unique-features.js';
import { createAiStudioView } from './llm-studio.js';

const syncHubUrl = 'https://ui.dualsfwshield.be/DFWS-Core/sync-hub.html';
const registryUrl = new URL('../dfws-core/apps-registry.json', import.meta.url).href;

DFWSEngine.init({
  appId: 'dfwconv',
  defaultStyle: 'liquid-glass',
  defaultPreset: 'ipa',
  accentColor: '#25D366',
  syncHubUrl
});

DFWSShell.init({
  appId: 'dfwconv',
  registryUrl
});

const appState = {
  activeTab: 'stats',
  parsed: null,
  analytics: null,
  analyticsConfig: { sessionGapHours: 4, replyCapHours: 12, continuousGapMinutes: 15 },
  objectUrls: []
};

const welcomeEl = document.getElementById('conv-welcome');
const viewEls = {
  stats: document.getElementById('view-stats'),
  chat: document.getElementById('view-chat'),
  lab: document.getElementById('view-lab'),
  ai: document.getElementById('view-ai'),
  appearance: document.getElementById('view-appearance')
};

const chatCtrl = createChatView(viewEls.chat, { shell: DFWSShell });
const labCtrl = createLabView(viewEls.lab, {
  shell: DFWSShell,
  onJumpToMessage: (idx) => jumpToChatMessage(idx)
});
const aiCtrl = createAiStudioView(viewEls.ai, {
  shell: DFWSShell,
  onLaunchQuiz: (questions) => {
    labCtrl.launchCustomQuiz(questions);
    switchTab('lab');
  }
});

// Mount DFWS Appearance Settings Panel
DFWSEngine.renderSettingsPanel('#dfws-settings-mount');

// Mount TopBar
DFWSShell.mountTopBar('#topbar-mount', {
  appId: 'dfwconv',
  appName: 'DFWConv',
  subtitle: 'WhatsApp Analytics',
  logoHtml: '<img src="./icon.svg" alt="DFWConv">',
  search: {
    id: 'conv-global-search',
    placeholder: 'Rechercher un message…',
    onSubmit: (query) => {
      if (!appState.parsed) {
        DFWSShell.toast('Importez d’abord une conversation ou lancez une démo.', { type: 'info' });
        return;
      }
      switchTab('chat');
      chatCtrl.setSearch(query);
    }
  },
  actions: [
    {
      id: 'conv-top-import',
      label: 'Importer',
      icon: '📁',
      variant: 'secondary',
      onClick: () => openImportModal()
    },
    {
      id: 'conv-top-export',
      label: 'JSON',
      icon: '⬇️',
      title: 'Exporter le rapport statistique JSON',
      onClick: () => exportAnalyticsJson()
    }
  ]
});

// Mount BottomBar
const TAB_ICONS = {
  stats: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><rect x="7" y="10" width="3" height="7" rx="1"/><rect x="12" y="6" width="3" height="11" rx="1"/><rect x="17" y="13" width="3" height="4" rx="1"/></svg>',
  chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
  lab: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 16.8l-6.2 4.5 2.4-7.4L2 9.4h7.6z"/></svg>',
  ai: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></svg>',
  appearance: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="10.5" r="2.5"/><circle cx="8.5" cy="7.5" r="2.5"/><circle cx="6.5" cy="12.5" r="2.5"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.6-.7 1.6-1.6 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.7-1.6 1.6-1.6H16c3.3 0 6-2.7 6-6 0-4.9-4.5-8.6-10-8.6z"/></svg>'
};

DFWSShell.mountBottomBar('#bottombar-mount', {
  activeTab: 'stats',
  tabs: [
    { id: 'stats', label: 'Stats', iconHtml: TAB_ICONS.stats },
    { id: 'chat', label: 'Chat', iconHtml: TAB_ICONS.chat },
    { id: 'lab', label: 'Labo', iconHtml: TAB_ICONS.lab },
    { id: 'ai', label: 'IA · Plus', iconHtml: TAB_ICONS.ai },
    { id: 'appearance', label: 'Apparence', iconHtml: TAB_ICONS.appearance }
  ],
  onTabChange: (tabId) => switchTab(tabId)
});

function switchTab(tabId) {
  appState.activeTab = tabId;
  DFWSShell.setActiveTab(tabId);

  const hasData = Boolean(appState.parsed);
  if (welcomeEl) {
    welcomeEl.hidden = hasData || tabId === 'appearance';
  }

  for (const [id, el] of Object.entries(viewEls)) {
    if (!el) continue;
    const show = id === tabId && (hasData || id === 'appearance');
    el.hidden = !show;
  }

  requestAnimationFrame(() => {
    DFWSShell.syncAllSlidingPills(true);
    DFWSEngine.refreshLiquidGlass();
  });
}

function jumpToChatMessage(msgIdx) {
  switchTab('chat');
  chatCtrl.jumpToMessage(msgIdx);
}

function jumpToChatDate(dateKey) {
  switchTab('chat');
  chatCtrl.jumpToDate(dateKey);
}

function searchInChat(word) {
  switchTab('chat');
  chatCtrl.setSearch(word);
}

function revokePreviousUrls() {
  for (const url of appState.objectUrls) {
    try { URL.revokeObjectURL(url); } catch { /* ignore */ }
  }
  appState.objectUrls = [];
}

function renderStatsSection() {
  renderStatsView(viewEls.stats, appState.parsed, appState.analytics, {
    onJumpToMessage: jumpToChatMessage,
    onJumpToDate: jumpToChatDate,
    onSearchWord: searchInChat,
    onConfigChange: (newCfg) => {
      appState.analyticsConfig = { ...appState.analyticsConfig, ...newCfg };
      appState.analytics = analyzeConversation(appState.parsed, appState.analyticsConfig);
      renderStatsSection();
      labCtrl.setData(appState.parsed, appState.analytics);
      aiCtrl.setData(appState.parsed, appState.analytics);
    }
  });
}

function applyParsedConversation(parsed, mediaFiles = null) {
  revokePreviousUrls();
  const tracked = new Set();

  if (mediaFiles instanceof Map) {
    for (const rec of mediaFiles.values()) {
      if (rec?.url && rec.url.startsWith('blob:')) tracked.add(rec.url);
    }
  }
  for (const msg of parsed?.messages || []) {
    if (msg?.mediaUrl && msg.mediaUrl.startsWith('blob:')) tracked.add(msg.mediaUrl);
  }
  appState.objectUrls = Array.from(tracked);

  if (!parsed || !parsed.messages.length) {
    DFWSShell.toast('Aucun message WhatsApp reconnu dans ce fichier.', { type: 'danger', duration: 4000 });
    return;
  }

  appState.parsed = parsed;
  appState.analytics = analyzeConversation(parsed, appState.analyticsConfig);

  renderStatsSection();
  chatCtrl.setData(parsed);
  labCtrl.setData(parsed, appState.analytics);
  aiCtrl.setData(parsed, appState.analytics);

  switchTab('stats');
  DFWSShell.toast(
    `${parsed.messages.length} messages chargés (${parsed.participants.length} participants)`,
    { type: 'success', duration: 2800 }
  );
}

function loadConversation(rawText, mediaFiles, title) {
  const parsed = parseWhatsAppChat(rawText, mediaFiles, { title });
  applyParsedConversation(parsed, mediaFiles);
}

async function handleImportedFiles(fileList) {
  const files = Array.from(fileList || []);
  if (!files.length) return;

  try {
    const zipFile = files.find((f) => f.name.toLowerCase().endsWith('.zip'));
    if (zipFile) {
      DFWSShell.toast(`Extraction de ${zipFile.name}…`, { type: 'info', duration: 1800 });
      const extracted = await extractWhatsAppZip(zipFile);
      const cleanTitle = zipFile.name.replace(/\.zip$/i, '').replace(/WhatsApp Chat with /i, '').replace(/Discussion WhatsApp avec /i, '');
      loadConversation(extracted.chatText, extracted.mediaFiles, cleanTitle || extracted.chatFileName);
      return;
    }

    const txtFiles = files.filter((f) => f.name.toLowerCase().endsWith('.txt'));
    if (!txtFiles.length) {
      DFWSShell.toast('Sélectionnez un fichier .zip ou .txt WhatsApp.', { type: 'warning' });
      return;
    }

    txtFiles.sort((a, b) => {
      const aScore = a.name.toLowerCase() === '_chat.txt' ? 1 : 0;
      const bScore = b.name.toLowerCase() === '_chat.txt' ? 1 : 0;
      return bScore - aScore || b.size - a.size;
    });

    const chatFile = txtFiles[0];
    const chatText = await chatFile.text();
    const mediaMap = new Map();

    for (const f of files) {
      if (f === chatFile || f.name.startsWith('._')) continue;
      const mime = f.type || guessMimeType(f.name);
      const url = URL.createObjectURL(f);
      const rec = { name: f.name, blob: f, url, mime, size: f.size };
      mediaMap.set(normalizeMediaKey(f.name), rec);
      mediaMap.set(f.name.toLowerCase(), rec);
    }

    const cleanTitle = chatFile.name.replace(/\.txt$/i, '').replace(/WhatsApp Chat with /i, '').replace(/Discussion WhatsApp avec /i, '');
    loadConversation(chatText, mediaMap, cleanTitle || 'Conversation WhatsApp');
  } catch (err) {
    console.error('[DFWConv] Import error:', err);
    DFWSShell.toast(err.message || 'Impossible de lire cet export WhatsApp.', { type: 'danger', duration: 4500 });
  }
}

function launchDemo(kind = 'duo') {
  const parsedDemo = createDemoConversation(kind);
  applyParsedConversation(parsedDemo);
}

function openPasteModal() {
  const wrap = document.createElement('div');
  wrap.className = 'conv-stack';
  wrap.innerHTML = `
    <p class="conv-muted">Collez directement le contenu d’un export texte WhatsApp ci-dessous :</p>
    <textarea class="dfws-textarea" id="conv-paste-area" rows="10" placeholder="14/05/2025, 19:22 - Camille: Salut !"></textarea>
  `;
  const footer = document.createElement('div');
  footer.className = 'conv-row';
  footer.innerHTML = `<button type="button" class="dfws-btn dfws-btn--primary" id="conv-paste-submit">Analyser ce texte</button>`;

  const modal = DFWSShell.openModal({
    title: 'Coller un export texte',
    content: wrap,
    footer,
    size: 'md'
  });

  footer.querySelector('#conv-paste-submit')?.addEventListener('click', () => {
    const raw = wrap.querySelector('#conv-paste-area')?.value || '';
    if (!raw.trim()) {
      DFWSShell.toast('Le champ texte est vide.', { type: 'warning' });
      return;
    }
    DFWSShell.closeModal(modal);
    loadConversation(raw, new Map(), 'Conversation collée');
  });
}

function openImportModal() {
  const wrap = document.createElement('div');
  wrap.className = 'conv-stack';
  wrap.innerHTML = `
    <p class="conv-muted">Importez une nouvelle conversation WhatsApp (.zip, .txt ou dossier) ou chargez une démo :</p>
    <div class="conv-row">
      <button type="button" class="dfws-btn dfws-btn--primary" id="modal-pick-files">📁 Fichier .zip / .txt</button>
      <button type="button" class="dfws-btn dfws-btn--secondary" id="modal-pick-folder">📂 Dossier extrait</button>
      <button type="button" class="dfws-btn dfws-btn--ghost" id="modal-paste">📋 Coller du texte</button>
    </div>
    <div class="conv-row">
      <button type="button" class="dfws-btn dfws-btn--secondary dfws-btn--sm" id="modal-demo-duo">✨ Démo Duo</button>
      <button type="button" class="dfws-btn dfws-btn--secondary dfws-btn--sm" id="modal-demo-group">👥 Démo Groupe</button>
    </div>
  `;

  const modal = DFWSShell.openModal({
    title: 'Importer une conversation',
    content: wrap,
    size: 'md'
  });

  wrap.querySelector('#modal-pick-files')?.addEventListener('click', () => {
    DFWSShell.closeModal(modal);
    document.getElementById('conv-file-input')?.click();
  });
  wrap.querySelector('#modal-pick-folder')?.addEventListener('click', () => {
    DFWSShell.closeModal(modal);
    document.getElementById('conv-folder-input')?.click();
  });
  wrap.querySelector('#modal-paste')?.addEventListener('click', () => {
    DFWSShell.closeModal(modal);
    openPasteModal();
  });
  wrap.querySelector('#modal-demo-duo')?.addEventListener('click', () => {
    DFWSShell.closeModal(modal);
    launchDemo('duo');
  });
  wrap.querySelector('#modal-demo-group')?.addEventListener('click', () => {
    DFWSShell.closeModal(modal);
    launchDemo('group');
  });
}

function exportAnalyticsJson() {
  if (!appState.analytics || !appState.parsed) {
    DFWSShell.toast('Aucune analyse active à exporter.', { type: 'info' });
    return;
  }
  const payload = {
    app: 'DFWConv',
    exportedAt: new Date().toISOString(),
    title: appState.parsed.meta.title,
    overview: appState.analytics.overview,
    records: appState.analytics.records,
    participants: appState.analytics.participants.map((p) => ({
      name: p.name,
      count: p.messageCount,
      sharePct: p.sharePct,
      avgReplyMs: p.avgReplyMs != null ? Math.round(p.avgReplyMs) : null,
      medianReplyMs: p.medianReplyMs != null ? Math.round(p.medianReplyMs) : null,
      starterPct: p.starterPct,
      memes: p.memes,
      images: p.images,
      stickers: p.stickers,
      audios: p.audios,
      links: p.links,
      signatureWords: p.signatureWords
    })),
    statsCatalog: appState.analytics.statsCatalog
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `DFWConv-Rapport-${Date.now()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  DFWSShell.toast('Rapport JSON téléchargé !', { type: 'success' });
}

const fileInput = document.getElementById('conv-file-input');
const folderInput = document.getElementById('conv-folder-input');
const dropzone = document.getElementById('conv-dropzone');

document.getElementById('conv-pick-files')?.addEventListener('click', (e) => {
  e.stopPropagation();
  fileInput?.click();
});
document.getElementById('conv-pick-folder')?.addEventListener('click', (e) => {
  e.stopPropagation();
  folderInput?.click();
});
document.getElementById('conv-paste-btn')?.addEventListener('click', (e) => {
  e.stopPropagation();
  openPasteModal();
});
document.getElementById('conv-demo-duo')?.addEventListener('click', () => launchDemo('duo'));
document.getElementById('conv-demo-group')?.addEventListener('click', () => launchDemo('group'));

dropzone?.addEventListener('click', () => fileInput?.click());
dropzone?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    fileInput?.click();
  }
});

fileInput?.addEventListener('change', (e) => {
  handleImportedFiles(e.target.files);
  e.target.value = '';
});
folderInput?.addEventListener('change', (e) => {
  handleImportedFiles(e.target.files);
  e.target.value = '';
});

window.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropzone?.classList.add('is-dragover');
});
window.addEventListener('dragleave', (e) => {
  if (e.relatedTarget === null) dropzone?.classList.remove('is-dragover');
});
window.addEventListener('drop', (e) => {
  e.preventDefault();
  dropzone?.classList.remove('is-dragover');
  if (e.dataTransfer?.files?.length) {
    handleImportedFiles(e.dataTransfer.files);
  }
});

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

const params = new URLSearchParams(window.location.search);
const initialDemo = params.get('demo');
const initialTab = params.get('tab');
if (initialDemo === 'duo' || initialDemo === 'group') {
  launchDemo(initialDemo);
  if (initialTab && viewEls[initialTab]) {
    switchTab(initialTab);
  }
} else if (initialTab === 'appearance') {
  switchTab('appearance');
} else {
  switchTab('stats');
}
