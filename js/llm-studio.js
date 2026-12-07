/**
 * llm-studio.js — Optional AI Studio ("IA · Plus" bonus feature, never required).
 * Supports OpenAI, Google Gemini, Groq, OpenRouter, Mistral, Ollama (local),
 * or any OpenAI-compatible endpoint. Includes RGPD anonymization & zero-key prompt copy.
 */

import { formatDuration, formatNumber, formatDateShort } from './analytics.js';
import { escapeHtml } from './chat-ui.js';

const PROVIDERS = {
  openai: {
    label: 'OpenAI',
    type: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    needsKey: true
  },
  gemini: {
    label: 'Google Gemini',
    type: 'gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultModel: 'gemini-2.5-flash',
    needsKey: true
  },
  groq: {
    label: 'Groq (Ultra-rapide)',
    type: 'openai',
    baseUrl: 'https://api.groq.com/openai/v1',
    defaultModel: 'llama-3.3-70b-versatile',
    needsKey: true
  },
  openrouter: {
    label: 'OpenRouter',
    type: 'openai',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'google/gemini-2.0-flash-001',
    needsKey: true
  },
  mistral: {
    label: 'Mistral AI',
    type: 'openai',
    baseUrl: 'https://api.mistral.ai/v1',
    defaultModel: 'mistral-small-latest',
    needsKey: true
  },
  ollama: {
    label: 'Ollama Local (100% Privé)',
    type: 'openai',
    baseUrl: 'http://localhost:11434/v1',
    defaultModel: 'llama3.2',
    needsKey: false
  },
  custom: {
    label: 'Endpoint OpenAI-compatible',
    type: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    needsKey: true
  }
};

const STORAGE_CFG_KEY = 'dfwconv_ai_config_v1';

function loadSavedConfig() {
  const defaults = {
    provider: 'gemini',
    baseUrl: PROVIDERS.gemini.baseUrl,
    model: PROVIDERS.gemini.defaultModel,
    apiKey: '',
    storageMode: 'session',
    anonymize: true
  };
  try {
    const raw = localStorage.getItem(STORAGE_CFG_KEY);
    if (raw) Object.assign(defaults, JSON.parse(raw));
    const sessKey = sessionStorage.getItem('dfwconv_ai_key_sess');
    const localKey = localStorage.getItem('dfwconv_ai_key_local');
    if (defaults.storageMode === 'session' && sessKey) defaults.apiKey = sessKey;
    if (defaults.storageMode === 'local' && localKey) defaults.apiKey = localKey;
  } catch { /* ignore */ }
  return defaults;
}

function saveConfig(cfg) {
  try {
    const meta = {
      provider: cfg.provider,
      baseUrl: cfg.baseUrl,
      model: cfg.model,
      storageMode: cfg.storageMode,
      anonymize: cfg.anonymize
    };
    localStorage.setItem(STORAGE_CFG_KEY, JSON.stringify(meta));
    sessionStorage.removeItem('dfwconv_ai_key_sess');
    localStorage.removeItem('dfwconv_ai_key_local');
    if (cfg.storageMode === 'session' && cfg.apiKey) {
      sessionStorage.setItem('dfwconv_ai_key_sess', cfg.apiKey);
    } else if (cfg.storageMode === 'local' && cfg.apiKey) {
      localStorage.setItem('dfwconv_ai_key_local', cfg.apiKey);
    }
  } catch { /* ignore */ }
}

function buildAnonymizer(participants, enabled) {
  const map = new Map();
  participants.forEach((name, idx) => {
    map.set(name, enabled ? `Participant_${String.fromCharCode(65 + idx)}` : name);
  });
  const scrub = (text) => {
    let out = String(text || '');
    if (!enabled) return out;
    for (const [real, alias] of map.entries()) {
      if (real.length >= 2) {
        const rx = new RegExp(real.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
        out = out.replace(rx, alias);
      }
    }
    out = out
      .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-z]{2,}/gi, '[EMAIL]')
      .replace(/(?:\+?\d[\d\s\-().]{7,}\d)/g, '[TEL]')
      .replace(/https?:\/\/\S+/gi, '[LIEN]');
    return out;
  };
  return { map, scrub };
}

function buildContextSample(parsed, analytics, { anonymize, query = '', maxChars = 14000 }) {
  const { map, scrub } = buildAnonymizer(parsed.participants, anonymize);
  const ov = analytics.overview;
  const rec = analytics.records;

  const headerLines = [
    `=== MÉTADONNÉES ===`,
    `Période : ${formatDateShort(ov.startDate)} → ${formatDateShort(ov.endDate)} (${ov.spanDays} jours)`,
    `Total : ${ov.totalMessages} messages | Équilibre : ${ov.balanceScore}% | Streak max : ${rec.longestStreak.length} jours`,
    `Participants :`,
    ...analytics.participants.map((p) => {
      const n = map.get(p.name) || p.name;
      const replyStr = p.avgReplyMs != null ? formatDuration(p.avgReplyMs) : '—';
      return `- ${n}: ${p.messageCount} msgs (${p.sharePct}%), rép. moy ${replyStr}, lance ${p.starterPct}%, mèmes ${p.memes}, mots sig: ${p.signatureWords.map((w) => w.word).join(', ')}`;
    })
  ];

  const userMsgs = parsed.messages.filter((m) => !m.isSystem && !m.isDeleted && m.text.length > 2);
  let selected = [];

  if (query.trim().length >= 2) {
    const terms = query.toLowerCase().split(/\s+/).filter((t) => t.length >= 2);
    const scored = userMsgs.map((m, pos) => {
      const low = m.text.toLowerCase();
      let score = 0;
      for (const t of terms) if (low.includes(t)) score += 1;
      return { pos, score };
    }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 45);

    const idxSet = new Set();
    for (const hit of scored) {
      for (let k = Math.max(0, hit.pos - 1); k <= Math.min(userMsgs.length - 1, hit.pos + 1); k++) {
        idxSet.add(k);
      }
    }
    selected = Array.from(idxSet).sort((a, b) => a - b).map((k) => userMsgs[k]);
  }

  if (selected.length < 30 && userMsgs.length > 0) {
    const target = Math.min(userMsgs.length, 130);
    const step = userMsgs.length / target;
    const seen = new Set(selected.map((m) => m.index));
    for (let i = 0; i < target; i++) {
      const m = userMsgs[Math.floor(i * step)];
      if (m && !seen.has(m.index)) {
        seen.add(m.index);
        selected.push(m);
      }
    }
    selected.sort((a, b) => a.index - b.index);
  }

  const lines = [];
  let charBudget = maxChars - headerLines.join('\n').length;
  for (const m of selected) {
    const author = map.get(m.author) || m.author;
    const line = `[${m.dateKey} ${m.date.toTimeString().slice(0, 5)}] ${author}: ${scrub(m.text).slice(0, 260)}`;
    if (charBudget - line.length < 0) break;
    lines.push(line);
    charBudget -= line.length + 1;
  }

  return {
    digest: `${headerLines.join('\n')}\n\n=== EXTRAITS REPRÉSENTATIFS (${lines.length} msgs sur ${userMsgs.length}) ===\n${lines.join('\n')}`,
    sampledCount: lines.length,
    totalCount: userMsgs.length
  };
}

async function callLlmEndpoint(cfg, systemPrompt, userPrompt) {
  const prov = PROVIDERS[cfg.provider] || PROVIDERS.custom;
  if (prov.needsKey && !cfg.apiKey.trim()) {
    throw new Error('Veuillez renseigner une clé API (ou utilisez « Copier le prompt » gratuitement sans clé).');
  }

  if (prov.type === 'gemini') {
    const endpoint = `${cfg.baseUrl.replace(/\/$/, '')}/models/${encodeURIComponent(cfg.model)}:generateContent?key=${encodeURIComponent(cfg.apiKey.trim())}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: { temperature: 0.7 }
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error?.message || `Erreur Gemini HTTP ${res.status}`);
    return data.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || 'Réponse vide.';
  }

  const endpoint = `${cfg.baseUrl.replace(/\/$/, '')}/chat/completions`;
  const headers = { 'Content-Type': 'application/json' };
  if (cfg.apiKey.trim()) headers.Authorization = `Bearer ${cfg.apiKey.trim()}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: cfg.model.trim(),
      temperature: 0.7,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ]
    })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error?.message || `Erreur API HTTP ${res.status}`);
  return data.choices?.[0]?.message?.content || 'Réponse vide.';
}

const AI_PRESETS = [
  {
    id: 'analysis',
    title: 'Analyse & Thèmes Majeurs',
    desc: 'Ce qui se dit dans la conversation, sujets récurrents, évolution du ton et dynamique.',
    system: 'Tu es un analyste conversationnel fin, bienveillant et perspicace. Réponds en français structuré avec des titres clairs et des puces.',
    prompt: 'Analyse cette conversation WhatsApp : 1) Les 4-5 thèmes principaux abordés, 2) Comment la dynamique évolue dans le temps, 3) Le ton général (humour, soutien, organisation, débats), 4) 3 observations subtiles basées uniquement sur les extraits et stats.'
  },
  {
    id: 'conclusions',
    title: 'Conclusions & Portraits',
    desc: 'Synthèse psychologique légère, rôle de chaque participant et points forts du duo/groupe.',
    system: 'Tu es un chroniqueur relationnel perspicace. Réponds en français clair, chaleureux et nuancé.',
    prompt: 'Tire des conclusions sur cette conversation : dresse le portrait communicationnel de chaque participant, identifie ce qui fait la force de leur échange, et résume leur relation en une phrase mémorable.'
  },
  {
    id: 'funfacts',
    title: 'Fun Facts & Running Gags',
    desc: 'Anecdotes insolites, blagues internes, titre de série Netflix et awards humoristiques.',
    system: 'Tu es créatif, drôle et observateur. Réponds en français avec beaucoup d’esprit.',
    prompt: 'Extrais de cette conversation : 5 fun facts inattendus, les éventuels running gags ou tics de langage, un titre et synopsis de série Netflix inspiré de leurs échanges, et 3 awards humoristiques à décerner aux participants.'
  },
  {
    id: 'aiquiz',
    title: 'Générer un Quiz IA (5 questions)',
    desc: 'Crée un quiz sur mesure basé sur le contenu réel et le lance directement dans le Labo !',
    system: 'Tu renvoies UNIQUEMENT un tableau JSON valide (sans texte autour, sans markdown) d’objets {"question": string, "options": [string, ...], "answer": string, "explanation": string}.',
    prompt: 'Crée exactement 5 questions amusantes de quiz basées sur les sujets, expressions et anecdotes de cette conversation (4 options par question, "answer" doit correspondre exactement à une des options).'
  }
];

export function createAiStudioView(container, { shell, onLaunchQuiz } = {}) {
  const state = {
    parsed: null,
    analytics: null,
    cfg: loadSavedConfig(),
    loading: false,
    lastResultTitle: '',
    lastResultText: '',
    lastQuizParsed: null,
    freeQuestion: ''
  };

  function render() {
    if (!state.parsed || !state.analytics) {
      container.innerHTML = '<div class="dfws-card"><div class="dfws-card-body">Importez une conversation pour utiliser le Studio IA optionnel.</div></div>';
      return;
    }

    const sampleInfo = buildContextSample(state.parsed, state.analytics, { anonymize: state.cfg.anonymize });

    container.innerHTML = `
      <div class="conv-stack">
        <section class="dfws-card">
          <div class="dfws-card-header">
            <div>
              <span class="dfws-card-eyebrow">Module Bonus Optionnel · BYOK / Ollama Local</span>
              <h1 class="dfws-card-title">Studio d’Analyse IA</h1>
            </div>
            <span class="dfws-badge dfws-badge--success">Optionnel · Stats 100% locales</span>
          </div>
          <div class="dfws-card-body conv-stack">
            <p class="conv-muted">
              Connectez votre propre modèle (OpenAI, Gemini, Groq, OpenRouter, Mistral ou <strong>Ollama local</strong>) pour analyser le <em>sens</em> des échanges, tirer des conclusions, trouver des fun facts ou générer un quiz sur mesure.
              Sans clé API, utilisez le bouton <strong>« Copier le prompt »</strong> sur chaque carte.
            </p>

            <div class="conv-ai-config-grid">
              <label class="conv-field">
                <span>Fournisseur</span>
                <select class="dfws-select" id="conv-ai-provider">
                  ${Object.entries(PROVIDERS).map(([id, p]) => `<option value="${id}" ${state.cfg.provider === id ? 'selected' : ''}>${p.label}</option>`).join('')}
                </select>
              </label>

              <label class="conv-field">
                <span>Modèle</span>
                <input type="text" class="dfws-input" id="conv-ai-model" value="${escapeHtml(state.cfg.model)}">
              </label>

              <label class="conv-field">
                <span>Clé API ${(PROVIDERS[state.cfg.provider]?.needsKey === false) ? '(non requise)' : ''}</span>
                <input type="password" class="dfws-input" id="conv-ai-key" placeholder="sk-... / AIza..." value="${escapeHtml(state.cfg.apiKey)}" autocomplete="off">
              </label>

              <label class="conv-field">
                <span>Stockage de la clé</span>
                <select class="dfws-select" id="conv-ai-storage">
                  <option value="session" ${state.cfg.storageMode === 'session' ? 'selected' : ''}>Onglet actif uniquement (sessionStorage)</option>
                  <option value="local" ${state.cfg.storageMode === 'local' ? 'selected' : ''}>Mémoriser localement (localStorage)</option>
                  <option value="none" ${state.cfg.storageMode === 'none' ? 'selected' : ''}>Ne pas stocker</option>
                </select>
              </label>
            </div>

            <div class="conv-ai-privacy-bar">
              <label class="conv-toggle-label">
                <input type="checkbox" id="conv-ai-anon" ${state.cfg.anonymize ? 'checked' : ''}>
                <span><strong>Anonymiser avant envoi</strong> (remplace prénoms, emails, téléphones et URLs)</span>
              </label>
              <span class="dfws-badge">Échantillon : ${sampleInfo.sampledCount} / ${formatNumber(sampleInfo.totalCount)} msgs (~${Math.round(sampleInfo.digest.length / 4)} tokens)</span>
            </div>
          </div>
        </section>

        <div class="conv-ai-grid">
          ${AI_PRESETS.map((act) => `
            <article class="dfws-card">
              <div class="dfws-card-header">
                <h2 class="dfws-card-title">${act.title}</h2>
              </div>
              <div class="dfws-card-body conv-stack">
                <p class="conv-muted">${act.desc}</p>
                <div class="conv-row">
                  <button type="button" class="dfws-btn dfws-btn--primary dfws-btn--sm" data-ai-run="${act.id}" ${state.loading ? 'disabled' : ''}>
                    ✨ ${state.loading ? 'Analyse en cours…' : 'Lancer avec l’IA'}
                  </button>
                  <button type="button" class="dfws-btn dfws-btn--secondary dfws-btn--sm" data-ai-copy="${act.id}">
                    📋 Copier le prompt
                  </button>
                </div>
              </div>
            </article>
          `).join('')}
        </div>

        <section class="dfws-card">
          <div class="dfws-card-header">
            <h2 class="dfws-card-title">Poser une question libre sur la conversation</h2>
          </div>
          <div class="dfws-card-body conv-stack">
            <textarea class="dfws-textarea" id="conv-ai-free-q" placeholder="Ex : Quels restaurants ou films ont-ils mentionnés ? Comment ont-ils organisé leur voyage ?">${escapeHtml(state.freeQuestion)}</textarea>
            <div class="conv-row">
              <button type="button" class="dfws-btn dfws-btn--primary dfws-btn--sm" id="conv-ai-free-run" ${state.loading ? 'disabled' : ''}>✨ Interroger l’IA</button>
              <button type="button" class="dfws-btn dfws-btn--secondary dfws-btn--sm" id="conv-ai-free-copy">📋 Copier le prompt ciblé</button>
            </div>
          </div>
        </section>

        ${state.lastResultText ? `
          <section class="dfws-card" id="conv-ai-output-card">
            <div class="dfws-card-header">
              <div>
                <span class="dfws-card-eyebrow">Résultat IA</span>
                <h2 class="dfws-card-title">${escapeHtml(state.lastResultTitle)}</h2>
              </div>
              <div class="conv-row">
                ${state.lastQuizParsed ? `<button type="button" class="dfws-btn dfws-btn--primary dfws-btn--sm" id="conv-ai-play-quiz">🎮 Jouer à ce Quiz dans le Labo</button>` : ''}
                <button type="button" class="dfws-btn dfws-btn--ghost dfws-btn--sm" id="conv-ai-copy-result">Copier</button>
              </div>
            </div>
            <div class="dfws-card-body">
              <div class="conv-ai-result">${escapeHtml(state.lastResultText).replace(/\n/g, '<br>')}</div>
            </div>
          </section>
        ` : ''}
      </div>
    `;

    const provSel = container.querySelector('#conv-ai-provider');
    const modelInp = container.querySelector('#conv-ai-model');
    const keyInp = container.querySelector('#conv-ai-key');
    const storSel = container.querySelector('#conv-ai-storage');
    const anonChk = container.querySelector('#conv-ai-anon');

    provSel?.addEventListener('change', () => {
      const p = PROVIDERS[provSel.value];
      state.cfg.provider = provSel.value;
      if (p) {
        state.cfg.baseUrl = p.baseUrl;
        state.cfg.model = p.defaultModel;
      }
      saveConfig(state.cfg);
      render();
    });

    const syncInputs = () => {
      state.cfg.model = modelInp?.value || state.cfg.model;
      state.cfg.apiKey = keyInp?.value || '';
      state.cfg.storageMode = storSel?.value || 'session';
      state.cfg.anonymize = Boolean(anonChk?.checked);
      saveConfig(state.cfg);
    };

    modelInp?.addEventListener('change', syncInputs);
    keyInp?.addEventListener('input', syncInputs);
    storSel?.addEventListener('change', syncInputs);
    anonChk?.addEventListener('change', () => {
      syncInputs();
      render();
    });

    container.querySelectorAll('[data-ai-run]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const preset = AI_PRESETS.find((a) => a.id === btn.getAttribute('data-ai-run'));
        if (!preset) return;
        syncInputs();
        await runPrompt(preset.title, preset.system, preset.prompt, preset.id === 'aiquiz', '');
      });
    });

    container.querySelectorAll('[data-ai-copy]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const preset = AI_PRESETS.find((a) => a.id === btn.getAttribute('data-ai-copy'));
        if (!preset) return;
        syncInputs();
        const { digest } = buildContextSample(state.parsed, state.analytics, { anonymize: state.cfg.anonymize });
        const fullPrompt = `${preset.system}\n\n${preset.prompt}\n\n${digest}`;
        try {
          await navigator.clipboard.writeText(fullPrompt);
          shell?.toast('Prompt complet + extrait anonymisé copié !', { type: 'success' });
        } catch {
          shell?.toast('Impossible d’accéder au presse-papiers.', { type: 'warning' });
        }
      });
    });

    const freeArea = container.querySelector('#conv-ai-free-q');
    freeArea?.addEventListener('input', (e) => {
      state.freeQuestion = e.target.value;
    });

    container.querySelector('#conv-ai-free-run')?.addEventListener('click', async () => {
      const q = freeArea?.value.trim() || '';
      if (!q) {
        shell?.toast('Écrivez d’abord une question.', { type: 'info' });
        return;
      }
      syncInputs();
      await runPrompt(
        'Réponse à votre question',
        'Tu es un assistant d’analyse de conversation WhatsApp précis. Cite tes observations en français à partir des extraits fournis.',
        `Question de l’utilisateur : ${q}`,
        false,
        q
      );
    });

    container.querySelector('#conv-ai-free-copy')?.addEventListener('click', async () => {
      const q = freeArea?.value.trim() || '';
      if (!q) {
        shell?.toast('Écrivez d’abord une question.', { type: 'info' });
        return;
      }
      syncInputs();
      const { digest } = buildContextSample(state.parsed, state.analytics, { anonymize: state.cfg.anonymize, query: q });
      try {
        await navigator.clipboard.writeText(`Question : ${q}\n\n${digest}`);
        shell?.toast('Prompt ciblé copié !', { type: 'success' });
      } catch {
        shell?.toast('Copie refusée par le navigateur.', { type: 'warning' });
      }
    });

    container.querySelector('#conv-ai-play-quiz')?.addEventListener('click', () => {
      if (state.lastQuizParsed) onLaunchQuiz?.(state.lastQuizParsed);
    });

    container.querySelector('#conv-ai-copy-result')?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(state.lastResultText);
        shell?.toast('Résultat copié !', { type: 'success' });
      } catch { /* ignore */ }
    });
  }

  async function runPrompt(title, system, prompt, parseQuiz = false, query = '') {
    state.loading = true;
    state.lastQuizParsed = null;
    render();
    try {
      const { digest } = buildContextSample(state.parsed, state.analytics, { anonymize: state.cfg.anonymize, query });
      const answer = await callLlmEndpoint(state.cfg, system, `${prompt}\n\n${digest}`);
      state.lastResultTitle = title;
      state.lastResultText = answer;

      if (parseQuiz) {
        const cleaned = answer.replace(/```json|```/gi, '').trim();
        const match = cleaned.match(/\[[\s\S]*\]/);
        if (match) {
          const parsedArr = JSON.parse(match[0]);
          if (Array.isArray(parsedArr) && parsedArr.length > 0) {
            state.lastQuizParsed = parsedArr;
            shell?.toast(`Quiz IA de ${parsedArr.length} questions prêt !`, { type: 'success' });
          }
        }
      } else {
        shell?.toast('Analyse IA terminée !', { type: 'success' });
      }
    } catch (err) {
      shell?.toast(err.message || 'Erreur lors de l’appel IA.', { type: 'danger', duration: 4500 });
    } finally {
      state.loading = false;
      render();
      container.querySelector('#conv-ai-output-card')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  function setData(parsed, analytics) {
    state.parsed = parsed;
    state.analytics = analytics;
    state.lastResultText = '';
    state.lastQuizParsed = null;
    render();
  }

  return {
    setData,
    render
  };
}
