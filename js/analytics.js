/**
 * analytics.js — Deterministic 50+ WhatsApp Conversation Analytics Engine
 * Computes core KPIs, GitHub daily activity, response times, media/meme rankings,
 * pauses & streaks, linguistic/emoji telemetry, Eras & Sentiment Pulse,
 * 6-axis Chat DNA & Archetypes, and an auto-mined local Quiz Bank.
 */

const DAY_MS = 86400000;

const STOPWORDS = new Set([
  // French
  'le', 'la', 'les', 'un', 'une', 'des', 'du', 'de', 'd', 'l', 'et', 'ou', 'où', 'mais',
  'donc', 'or', 'ni', 'car', 'que', 'qui', 'quoi', 'quand', 'comment', 'pourquoi', 'je',
  'tu', 'il', 'elle', 'on', 'nous', 'vous', 'ils', 'elles', 'me', 'te', 'se', 'lui', 'leur',
  'moi', 'toi', 'soi', 'en', 'y', 'a', 'à', 'au', 'aux', 'ce', 'cet', 'cette', 'ces', 'ça',
  'ca', 'c', 'est', 'sont', 'suis', 'es', 'sommes', 'êtes', 'être', 'été', 'avoir', 'ai',
  'as', 'avons', 'avez', 'ont', 'fait', 'faire', 'fais', 'pas', 'plus', 'ne', 'n', 'non',
  'oui', 'si', 'tout', 'tous', 'toute', 'toutes', 'très', 'trop', 'bien', 'bon', 'bonne',
  'avec', 'sans', 'pour', 'par', 'sur', 'sous', 'dans', 'entre', 'vers', 'chez', 'mon',
  'ton', 'son', 'ma', 'ta', 'sa', 'mes', 'tes', 'ses', 'notre', 'votre', 'nos', 'vos',
  'qu', 'j', 'm', 't', 's', 'va', 'vais', 'vas', 'vont', 'allez', 'allons', 'ai', 'avais',
  'avait', 'suis', 'étais', 'était', 'sera', 'serait', 'peux', 'peut', 'veux', 'veut',
  'dois', 'doit', 'faut', 'ici', 'là', 'la', 'alors', 'aussi', 'encore', 'déjà', 'jamais',
  'toujours', 'rien', 'personne', 'quelque', 'chose', 'autre', 'autres', 'même', 'mêmes',
  'comme', 'après', 'avant', 'pendant', 'depuis', 'juste', 'genre', 'vrai', 'vraiment',
  'bah', 'ben', 'euh', 'hein', 'ouais', 'ouaip', 'ok', 'okay', 'oui', 'non', 'merci',
  // English
  'the', 'be', 'to', 'of', 'and', 'a', 'in', 'that', 'have', 'i', 'it', 'for', 'not', 'on',
  'with', 'he', 'as', 'you', 'do', 'at', 'this', 'but', 'his', 'by', 'from', 'they', 'we',
  'say', 'her', 'she', 'or', 'an', 'will', 'my', 'one', 'all', 'would', 'there', 'their',
  'what', 'so', 'up', 'out', 'if', 'about', 'who', 'get', 'which', 'go', 'me', 'when',
  'make', 'can', 'like', 'time', 'no', 'just', 'him', 'know', 'take', 'into', 'your',
  'good', 'some', 'could', 'them', 'see', 'other', 'than', 'then', 'now', 'look', 'only',
  'come', 'its', 'over', 'think', 'also', 'back', 'after', 'use', 'two', 'how', 'our',
  'well', 'way', 'even', 'new', 'want', 'because', 'any', 'these', 'give', 'day', 'most',
  'us', 'is', 'are', 'was', 'were', 'am', 'been', 'has', 'had', 'did', 'does', 'got', 'im',
  'dont', 'cant', 'yeah', 'yes', 'nah', 'lol', 'mdr', 'ptdr', 'haha', 'hahaha', 'omg',
  // WhatsApp artifacts
  'http', 'https', 'www', 'com', 'fr', 'be', 'org', 'net', 'html', 'utm'
]);

const LAUGH_RE = /\b(mdr+|ptdr+|lol+|lmao+|rofl+|haha+|hihi+|hehe+|xD+|xd+)\b|[😂🤣😹😆]/gi;

const POS_WORDS = new Set([
  'merci', 'super', 'génial', 'genial', 'parfait', 'top', 'cool', 'bravo', 'love', 'aime',
  'adore', 'bisous', 'cœur', 'coeur', 'heureux', 'heureuse', 'content', 'contente', 'hâte',
  'hate', 'magnifique', 'incroyable', 'trop bien', 'nickel', 'chouette', 'excellent', 'fun',
  'great', 'awesome', 'amazing', 'happy', 'thanks', 'thank', 'best', 'yay', 'oui', 'grave'
]);
const NEG_WORDS = new Set([
  'triste', 'désolé', 'desole', 'pardon', 'chiant', 'nul', 'horrible', 'pire', 'problème',
  'probleme', 'galère', 'galere', 'fatigué', 'fatigue', 'stress', 'énervé', 'enerve', 'peur',
  'mal', 'dommage', 'raté', 'rate', 'merde', 'putain', 'sad', 'sorry', 'bad', 'worst',
  'hate', 'angry', 'tired', 'annoying', 'hard', 'fail', 'wrong', 'never'
]);
const POS_EMOJIS = new Set(['❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '💕', '💖', '💗', '😍', '🥰', '😘', '😂', '🤣', '😊', '😁', '😄', '🙌', '👏', '🔥', '✨', '🎉', '🥳', '🤩', '👍', '💯', '🥂', '☀️']);
const NEG_EMOJIS = new Set(['😢', '😭', '😡', '🤬', '😞', '😔', '😩', '😫', '💔', '😒', '🙄', '😰', '😨', '🤢', '👎', '💀']);

const AFFECTION_RE = /\b(merci|s['’]il te pla[îi]t|stp|svp|bisous?|câlin|calin|je t['’]aime|love|adore|bravo|fier|fière|courage|prends soin|thanks|please|miss you|tu me manques)\b|[❤️💕💖🥰😍😘🤗]/gi;

export function formatNumber(n) {
  if (n == null || Number.isNaN(n)) return '0';
  return new Intl.NumberFormat('fr-FR').format(Math.round(n));
}

export function formatDuration(ms) {
  if (!Number.isFinite(ms) || ms < 0) return '—';
  const totalSec = Math.round(ms / 1000);
  if (totalSec < 60) return `${totalSec}s`;
  const totalMin = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  if (totalMin < 60) return sec > 0 && totalMin < 5 ? `${totalMin}m ${sec}s` : `${totalMin} min`;
  const totalHours = Math.floor(totalMin / 60);
  const min = totalMin % 60;
  if (totalHours < 24) return min > 0 ? `${totalHours}h ${String(min).padStart(2, '0')}m` : `${totalHours}h`;
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  return hours > 0 && days < 14 ? `${days}j ${hours}h` : `${days} jours`;
}

export function formatDateShort(d) {
  if (!d) return '—';
  const date = d instanceof Date ? d : new Date(d);
  return date.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateTimeShort(d) {
  if (!d) return '—';
  const date = d instanceof Date ? d : new Date(d);
  return date.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function median(arr) {
  if (!arr.length) return null;
  const sorted = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function tokenizeWords(text) {
  if (!text) return [];
  const cleaned = text.replace(/https?:\/\/\S+/gi, ' ').toLowerCase();
  return cleaned
    .split(/[\s.,;:!?()[\]{}"'«»“”‘’/\\|+=_*~`<>@#%^&—–-]+/)
    .filter((w) => w.length >= 2 && /[\p{L}]/u.test(w));
}

function addDaysKey(dateKey, delta) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d + delta);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

function getIsoWeekKey(date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - day + 3);
  const firstThursday = new Date(d.getFullYear(), 0, 4);
  const weekNum = 1 + Math.round(((d - firstThursday) / DAY_MS - 3 + ((firstThursday.getDay() + 6) % 7)) / 7);
  return `${d.getFullYear()}-S${String(weekNum).padStart(2, '0')}`;
}

function getSeasonLabel(monthIdx) {
  if (monthIdx >= 2 && monthIdx <= 4) return 'Printemps';
  if (monthIdx >= 5 && monthIdx <= 7) return 'Été';
  if (monthIdx >= 8 && monthIdx <= 10) return 'Automne';
  return 'Hiver';
}

/**
 * Run complete deterministic analytics on parsed conversation.
 * @param {object} parsed - Output of parseWhatsAppChat
 * @param {object} [config]
 */
export function analyzeConversation(parsed, config = {}) {
  const sessionGapHours = Number(config.sessionGapHours) || 4;
  const replyCapHours = Number(config.replyCapHours) || 12;
  const continuousGapMinutes = Number(config.continuousGapMinutes) || 15;

  const sessionGapMs = sessionGapHours * 3600000;
  const replyCapMs = replyCapHours * 3600000;
  const continuousGapMs = continuousGapMinutes * 60000;

  const allMessages = parsed.messages || [];
  const userMessages = allMessages.filter((m) => !m.isSystem && m.author);
  const systemMessages = allMessages.filter((m) => m.isSystem);
  const participants = parsed.participants || [];

  // Initialize per-participant accumulator
  const pMap = new Map();
  participants.forEach((name, idx) => {
    pMap.set(name, {
      name,
      colorIndex: idx % 8,
      messageCount: 0,
      sharePct: 0,
      wordCount: 0,
      charCount: 0,
      avgWords: 0,
      avgChars: 0,
      replyTimesCapped: [],
      replyTimesAll: [],
      avgReplyMs: null,
      medianReplyMs: null,
      avgReplyUncappedMs: null,
      fastestReply: null,
      starterCount: 0,
      starterPct: 0,
      closerCount: 0,
      closerPct: 0,
      maxBurst: 0,
      burstTurns: 0,
      avgBurst: 0,
      ghostedCount: 0,
      // Media & memes
      memes: 0,
      images: 0,
      stickers: 0,
      gifs: 0,
      videos: 0,
      audios: 0,
      documents: 0,
      mediaOmitted: 0,
      links: 0,
      totalMedia: 0,
      // Message records
      longestMsg: null,
      shortestMsg: null,
      microMsgCount: 0,
      paveCount: 0,
      singleWordCount: 0,
      // Punctuation & expression
      emojiTotal: 0,
      msgsWithEmoji: 0,
      emojiCounts: new Map(),
      topEmojis: [],
      signatureEmoji: null,
      laughCount: 0,
      laughStyleCounts: new Map(),
      questionCount: 0,
      exclamationCount: 0,
      capsMsgCount: 0,
      ellipsisCount: 0,
      affectionCount: 0,
      deletedCount: 0,
      editedCount: 0,
      callCount: 0,
      pollCount: 0,
      // Vocabulary
      wordCounts: new Map(),
      uniqueWords: 0,
      lexicalRichness: 0,
      signatureWords: [],
      // Temporal
      hourly: new Array(24).fill(0),
      weekday: new Array(7).fill(0),
      nightCount: 0,
      chronotype: 'Journée'
    });
  });

  // Global accumulators
  const dailyMap = new Map(); // dateKey -> { dateKey, count, byAuthor, firstMsgIdx }
  const hourly = new Array(24).fill(0);
  const weekday = new Array(7).fill(0); // 0=Lun .. 6=Dim
  const monthlyMap = new Map();
  const seasonCounts = { Printemps: 0, Été: 0, Automne: 0, Hiver: 0 };
  const chronotypes = { matinal: 0, journee: 0, soiree: 0, noctambule: 0 };
  const replyBuckets = [
    { label: '< 1 min', maxMs: 60000, count: 0 },
    { label: '1–5 min', maxMs: 300000, count: 0 },
    { label: '5–30 min', maxMs: 1800000, count: 0 },
    { label: '30m–2h', maxMs: 7200000, count: 0 },
    { label: '2h–12h', maxMs: 43200000, count: 0 },
    { label: '> 12h', maxMs: Infinity, count: 0 }
  ];

  const globalWordCounts = new Map();
  const globalBigramCounts = new Map();
  const globalEmojiCounts = new Map();
  const domainCounts = new Map();
  const weeklyMap = new Map();

  let totalWords = 0;
  let totalChars = 0;
  let totalEmojis = 0;
  let msgsWithEmoji = 0;
  let totalLaughs = 0;
  let totalQuestions = 0;
  let totalExclamations = 0;
  let totalCaps = 0;
  let totalEllipsis = 0;
  let totalAffection = 0;
  let totalDeleted = 0;
  let totalEdited = 0;
  let totalCalls = 0;
  let totalPolls = 0;
  let totalLocations = 0;
  let totalLinks = 0;
  let totalMediaAll = 0;
  let totalMemesAll = 0;
  let totalPaves = 0;
  let totalSingleWords = 0;
  let totalMicros = 0;
  let unansweredQuestions = 0;
  let weekendCount = 0;

  // Pause, session, and burst tracking
  let sessionCount = 0;
  let sessionPauseSum = 0;
  let sessionPauseCount = 0;
  let allGapSum = 0;
  let allGapCount = 0;

  let longestPause = null;
  let shortestPause = null;
  let shortestNonZeroGap = null;
  let sameMinuteReplyCount = 0;

  let currentContinuous = null;
  let bestContinuous = null;

  let currentBurstAuthor = null;
  let currentBurstLen = 0;
  let prevMsg = null;

  // Peak 1-min and 1-hour sliding windows
  let winMinStart = 0;
  let bestMinute = { count: 0, startIdx: 0, date: null };
  let winHourStart = 0;
  let bestHour = { count: 0, startIdx: 0, date: null };

  for (let i = 0; i < userMessages.length; i++) {
    const m = userMessages[i];
    const p = pMap.get(m.author);
    if (!p) continue;

    const d = m.date;
    const hr = d.getHours();
    const dow = (d.getDay() + 6) % 7; // 0=Mon..6=Sun
    const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

    p.messageCount++;
    p.wordCount += m.wordCount;
    p.charCount += m.charCount;
    totalWords += m.wordCount;
    totalChars += m.charCount;

    // Daily heatmap bucket
    let dayBucket = dailyMap.get(m.dateKey);
    if (!dayBucket) {
      dayBucket = { dateKey: m.dateKey, count: 0, byAuthor: {}, firstMsgIdx: m.index };
      dailyMap.set(m.dateKey, dayBucket);
    }
    dayBucket.count++;
    dayBucket.byAuthor[m.author] = (dayBucket.byAuthor[m.author] || 0) + 1;

    // Temporal buckets
    hourly[hr]++;
    p.hourly[hr]++;
    weekday[dow]++;
    p.weekday[dow]++;
    if (dow >= 5) weekendCount++;
    seasonCounts[getSeasonLabel(d.getMonth())]++;

    if (hr >= 5 && hr < 10) chronotypes.matinal++;
    else if (hr >= 10 && hr < 18) chronotypes.journee++;
    else if (hr >= 18 && hr < 23) chronotypes.soiree++;
    else {
      chronotypes.noctambule++;
      p.nightCount++;
    }

    let mBucket = monthlyMap.get(monthKey);
    if (!mBucket) {
      mBucket = { key: monthKey, label: d.toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' }), count: 0 };
      monthlyMap.set(monthKey, mBucket);
    }
    mBucket.count++;

    // Weekly pulse bucket
    const weekKey = getIsoWeekKey(d);
    let wBucket = weeklyMap.get(weekKey);
    if (!wBucket) {
      wBucket = {
        weekKey,
        startDate: d,
        endDate: d,
        firstMsgIdx: m.index,
        count: 0,
        byAuthor: {},
        sentimentSum: 0,
        sentimentSamples: 0,
        wordCounts: new Map(),
        highlightMsg: null,
        highlightScore: -1
      };
      weeklyMap.set(weekKey, wBucket);
    }
    wBucket.endDate = d;
    wBucket.count++;
    wBucket.byAuthor[m.author] = (wBucket.byAuthor[m.author] || 0) + 1;

    // Sliding 1m and 1h intensity windows
    while (userMessages[winMinStart].timestamp < m.timestamp - 60000) winMinStart++;
    const minCount = i - winMinStart + 1;
    if (minCount > bestMinute.count) {
      bestMinute = { count: minCount, startIdx: userMessages[winMinStart].index, date: userMessages[winMinStart].date };
    }

    while (userMessages[winHourStart].timestamp < m.timestamp - 3600000) winHourStart++;
    const hourCount = i - winHourStart + 1;
    if (hourCount > bestHour.count) {
      bestHour = { count: hourCount, startIdx: userMessages[winHourStart].index, date: userMessages[winHourStart].date };
    }

    // Media & Special flags
    if (m.mediaType) {
      totalMediaAll++;
      p.totalMedia++;
      if (m.mediaType === 'image') p.images++;
      else if (m.mediaType === 'sticker') p.stickers++;
      else if (m.mediaType === 'gif') p.gifs++;
      else if (m.mediaType === 'video') p.videos++;
      else if (m.mediaType === 'audio') p.audios++;
      else if (m.mediaType === 'document') p.documents++;
      else if (m.mediaType === 'media_omitted') p.mediaOmitted++;
    }
    if (m.isMeme) {
      p.memes++;
      totalMemesAll++;
    }
    if (m.urls && m.urls.length > 0) {
      p.links += m.urls.length;
      totalLinks += m.urls.length;
      for (const u of m.urls) {
        try {
          const host = new URL(u).hostname.replace(/^www\./, '').toLowerCase();
          domainCounts.set(host, (domainCounts.get(host) || 0) + 1);
        } catch (_) {}
      }
    }
    if (m.isDeleted) {
      p.deletedCount++;
      totalDeleted++;
    }
    if (m.isEdited) {
      p.editedCount++;
      totalEdited++;
    }
    if (m.isCall) {
      p.callCount++;
      totalCalls++;
    }
    if (m.isPoll) {
      p.pollCount++;
      totalPolls++;
    }
    if (m.isLocation) {
      totalLocations++;
    }

    // Message length records (non-system, non-deleted, non-empty text)
    if (!m.isDeleted && m.charCount > 0) {
      if (!p.longestMsg || m.charCount > p.longestMsg.charCount) {
        p.longestMsg = {
          charCount: m.charCount,
          wordCount: m.wordCount,
          text: m.text,
          date: m.date,
          msgIdx: m.index
        };
      }
      if (!p.shortestMsg || m.charCount < p.shortestMsg.charCount) {
        p.shortestMsg = {
          charCount: m.charCount,
          wordCount: m.wordCount,
          text: m.text,
          date: m.date,
          msgIdx: m.index
        };
      }
      if (m.charCount <= 2) {
        p.microMsgCount++;
        totalMicros++;
      }
      if (m.charCount >= 200) {
        p.paveCount++;
        totalPaves++;
      }
      if (m.wordCount === 1) {
        p.singleWordCount++;
        totalSingleWords++;
      }
    }

    // Emojis & Linguistic metrics
    if (m.emojis && m.emojis.length > 0) {
      p.msgsWithEmoji++;
      msgsWithEmoji++;
      p.emojiTotal += m.emojis.length;
      totalEmojis += m.emojis.length;
      for (const em of m.emojis) {
        p.emojiCounts.set(em, (p.emojiCounts.get(em) || 0) + 1);
        globalEmojiCounts.set(em, (globalEmojiCounts.get(em) || 0) + 1);
      }
    }

    if (m.text && !m.isDeleted) {
      const laughs = m.text.match(LAUGH_RE);
      if (laughs && laughs.length > 0) {
        p.laughCount += laughs.length;
        totalLaughs += laughs.length;
        for (const l of laughs) {
          const normL = l.toLowerCase().replace(/(.)\1{2,}/g, '$1$1$1');
          p.laughStyleCounts.set(normL, (p.laughStyleCounts.get(normL) || 0) + 1);
        }
      }
      if (m.text.includes('?')) {
        p.questionCount++;
        totalQuestions++;
      }
      if (m.text.includes('!')) {
        p.exclamationCount++;
        totalExclamations++;
      }
      if (m.text.includes('...') || m.text.includes('…')) {
        p.ellipsisCount++;
        totalEllipsis++;
      }
      const letters = m.text.replace(/[^a-zA-ZÀ-ÿ]/g, '');
      if (letters.length >= 4 && letters === letters.toUpperCase()) {
        p.capsMsgCount++;
        totalCaps++;
      }
      const aff = m.text.match(AFFECTION_RE);
      if (aff) {
        p.affectionCount += aff.length;
        totalAffection += aff.length;
      }

      // Words & bigrams + sentiment scoring
      const words = tokenizeWords(m.text);
      let msgSent = 0;
      let sentHits = 0;
      let prevCleanWord = null;
      for (const w of words) {
        if (POS_WORDS.has(w)) {
          msgSent += 1;
          sentHits++;
        } else if (NEG_WORDS.has(w)) {
          msgSent -= 1;
          sentHits++;
        }
        if (!STOPWORDS.has(w) && w.length >= 2) {
          p.wordCounts.set(w, (p.wordCounts.get(w) || 0) + 1);
          globalWordCounts.set(w, (globalWordCounts.get(w) || 0) + 1);
          wBucket.wordCounts.set(w, (wBucket.wordCounts.get(w) || 0) + 1);
          if (prevCleanWord) {
            const bg = `${prevCleanWord} ${w}`;
            globalBigramCounts.set(bg, (globalBigramCounts.get(bg) || 0) + 1);
          }
          prevCleanWord = w;
        } else {
          prevCleanWord = null;
        }
      }
      for (const em of m.emojis || []) {
        if (POS_EMOJIS.has(em)) {
          msgSent += 0.8;
          sentHits++;
        } else if (NEG_EMOJIS.has(em)) {
          msgSent -= 0.8;
          sentHits++;
        }
      }
      if (sentHits > 0) {
        wBucket.sentimentSum += Math.max(-1, Math.min(1, msgSent / sentHits));
        wBucket.sentimentSamples++;
      }

      // Candidate highlight quote for this week
      const qScore = (m.charCount >= 24 && m.charCount <= 160 ? 2 : 0) + (m.emojis?.length || 0) * 0.6 + sentHits;
      if (qScore > wBucket.highlightScore && !m.urls.length && !m.mediaType) {
        wBucket.highlightScore = qScore;
        wBucket.highlightMsg = { author: m.author, text: m.text, date: m.date, msgIdx: m.index };
      }
    }

    // Gaps, starters, closers, replies, continuous periods & bursts
    if (!prevMsg) {
      sessionCount = 1;
      p.starterCount++;
      currentContinuous = {
        count: 1,
        startDate: m.date,
        endDate: m.date,
        startMsgIdx: m.index,
        endMsgIdx: m.index
      };
      currentBurstAuthor = m.author;
      currentBurstLen = 1;
    } else {
      const gap = Math.max(0, m.timestamp - prevMsg.timestamp);
      allGapSum += gap;
      allGapCount++;

      // Session boundary (Starter & Closer)
      if (gap >= sessionGapMs) {
        sessionCount++;
        p.starterCount++;
        const prevP = pMap.get(prevMsg.author);
        if (prevP) prevP.closerCount++;
        sessionPauseSum += gap;
        sessionPauseCount++;
      }

      // Unanswered / Ghosted check (>24h silence)
      if (gap >= DAY_MS) {
        const prevP = pMap.get(prevMsg.author);
        if (prevP) prevP.ghostedCount++;
        if (prevMsg.text && prevMsg.text.includes('?')) unansweredQuestions++;
      }

      // Longest pause
      if (!longestPause || gap > longestPause.durationMs) {
        longestPause = {
          durationMs: gap,
          startDate: prevMsg.date,
          endDate: m.date,
          lastAuthor: prevMsg.author,
          brokeBy: m.author,
          msgIdx: m.index
        };
      }

      // Continuous period
      if (gap <= continuousGapMs) {
        currentContinuous.count++;
        currentContinuous.endDate = m.date;
        currentContinuous.endMsgIdx = m.index;
      } else {
        if (!bestContinuous || currentContinuous.count > bestContinuous.count) {
          bestContinuous = { ...currentContinuous };
        }
        currentContinuous = {
          count: 1,
          startDate: m.date,
          endDate: m.date,
          startMsgIdx: m.index,
          endMsgIdx: m.index
        };
      }

      // Burst / Double-texting
      if (m.author === currentBurstAuthor) {
        currentBurstLen++;
      } else {
        const prevP = pMap.get(currentBurstAuthor);
        if (prevP) {
          prevP.burstTurns++;
          if (currentBurstLen > prevP.maxBurst) prevP.maxBurst = currentBurstLen;
        }
        currentBurstAuthor = m.author;
        currentBurstLen = 1;

        // Cross-participant reply!
        p.replyTimesAll.push(gap);
        if (gap <= replyCapMs) {
          p.replyTimesCapped.push(gap);
        }

        // Reply bucket
        for (const b of replyBuckets) {
          if (gap < b.maxMs) {
            b.count++;
            break;
          }
        }

        // Shortest pause between two participants
        if (gap === 0) {
          sameMinuteReplyCount++;
        } else if (!shortestNonZeroGap || gap < shortestNonZeroGap.durationMs) {
          shortestNonZeroGap = {
            durationMs: gap,
            fromAuthor: prevMsg.author,
            toAuthor: m.author,
            date: m.date,
            msgIdx: m.index
          };
        }

        if (gap > 0 && (!p.fastestReply || gap < p.fastestReply.durationMs)) {
          p.fastestReply = { durationMs: gap, date: m.date, msgIdx: m.index };
        }
      }
    }

    prevMsg = m;
  }

  // Finalize trailing continuous period, burst & last closer
  if (currentContinuous && (!bestContinuous || currentContinuous.count > bestContinuous.count)) {
    bestContinuous = { ...currentContinuous };
  }
  if (bestContinuous) {
    const dur = Math.max(60000, bestContinuous.endDate.getTime() - bestContinuous.startDate.getTime());
    bestContinuous.durationMs = dur;
    bestContinuous.pacePerMin = Number((bestContinuous.count / (dur / 60000)).toFixed(2));
  }
  if (currentBurstAuthor) {
    const lastP = pMap.get(currentBurstAuthor);
    if (lastP) {
      lastP.burstTurns++;
      if (currentBurstLen > lastP.maxBurst) lastP.maxBurst = currentBurstLen;
    }
  }
  if (prevMsg) {
    const lastP = pMap.get(prevMsg.author);
    if (lastP) lastP.closerCount++;
  }

  shortestPause = shortestNonZeroGap || (sameMinuteReplyCount > 0 ? { durationMs: 0, sameMinuteCount: sameMinuteReplyCount, msgIdx: userMessages[0]?.index ?? 0 } : null);

  // Streaks & Most active day
  const sortedDayKeys = Array.from(dailyMap.keys()).sort();
  let longestStreak = { length: 0, startDate: null, endDate: null, totalMessages: 0, firstMsgIdx: 0 };
  let currentStreakRun = null;
  let mostMessagesDay = null;

  for (const key of sortedDayKeys) {
    const dayObj = dailyMap.get(key);
    if (!mostMessagesDay || dayObj.count > mostMessagesDay.count) {
      mostMessagesDay = { ...dayObj };
    }

    if (!currentStreakRun) {
      currentStreakRun = { length: 1, startDate: key, endDate: key, totalMessages: dayObj.count, firstMsgIdx: dayObj.firstMsgIdx };
    } else if (addDaysKey(currentStreakRun.endDate, 1) === key) {
      currentStreakRun.length++;
      currentStreakRun.endDate = key;
      currentStreakRun.totalMessages += dayObj.count;
    } else {
      if (currentStreakRun.length > longestStreak.length) {
        longestStreak = { ...currentStreakRun };
      }
      currentStreakRun = { length: 1, startDate: key, endDate: key, totalMessages: dayObj.count, firstMsgIdx: dayObj.firstMsgIdx };
    }
  }
  if (currentStreakRun && currentStreakRun.length > longestStreak.length) {
    longestStreak = { ...currentStreakRun };
  }
  const latestStreak = currentStreakRun ? currentStreakRun.length : 0;

  // Finalize per-participant derived metrics + TF-IDF signature words
  const participantStats = [];
  const totalUserMsgs = userMessages.length || 1;
  const totalSessions = sessionCount || 1;

  for (const p of pMap.values()) {
    p.sharePct = Number(((p.messageCount / totalUserMsgs) * 100).toFixed(1));
    p.avgWords = p.messageCount ? Number((p.wordCount / p.messageCount).toFixed(1)) : 0;
    p.avgChars = p.messageCount ? Number((p.charCount / p.messageCount).toFixed(1)) : 0;
    p.starterPct = Number(((p.starterCount / totalSessions) * 100).toFixed(1));
    p.closerPct = Number(((p.closerCount / totalSessions) * 100).toFixed(1));
    p.avgBurst = p.burstTurns ? Number((p.messageCount / p.burstTurns).toFixed(2)) : 1;

    p.avgReplyMs = p.replyTimesCapped.length
      ? p.replyTimesCapped.reduce((a, b) => a + b, 0) / p.replyTimesCapped.length
      : null;
    p.medianReplyMs = median(p.replyTimesCapped);
    p.avgReplyUncappedMs = p.replyTimesAll.length
      ? p.replyTimesAll.reduce((a, b) => a + b, 0) / p.replyTimesAll.length
      : null;

    p.topEmojis = [...p.emojiCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
    p.signatureEmoji = p.topEmojis[0] ? { emoji: p.topEmojis[0][0], count: p.topEmojis[0][1] } : null;

    const favLaugh = [...p.laughStyleCounts.entries()].sort((a, b) => b[1] - a[1])[0];
    p.favoriteLaugh = favLaugh ? favLaugh[0] : null;

    p.uniqueWords = p.wordCounts.size;
    p.lexicalRichness = p.wordCount > 10 ? Number(((p.uniqueWords / Math.sqrt(p.wordCount)) * 10).toFixed(1)) : 0;

    // Chronotype
    const hMorning = p.hourly.slice(5, 10).reduce((a, b) => a + b, 0);
    const hDay = p.hourly.slice(10, 18).reduce((a, b) => a + b, 0);
    const hEve = p.hourly.slice(18, 23).reduce((a, b) => a + b, 0);
    const hNight = p.nightCount;
    const maxCh = Math.max(hMorning, hDay, hEve, hNight);
    p.chronotype =
      maxCh === hNight ? 'Noctambule' : maxCh === hEve ? 'Oiseau du Soir' : maxCh === hMorning ? 'Lève-Tôt' : 'Diurne';

    // Signature words (TF-IDF-like ratio vs other participants)
    const sigCandidates = [];
    for (const [word, count] of p.wordCounts.entries()) {
      if (count < 2) continue;
      const globalCount = globalWordCounts.get(word) || count;
      const myRate = count / Math.max(1, p.wordCount);
      const otherCount = Math.max(0, globalCount - count);
      const otherWords = Math.max(1, totalWords - p.wordCount);
      const otherRate = (otherCount + 0.5) / otherWords;
      const distinctiveness = (myRate / otherRate) * Math.log(count + 1);
      if (participants.length === 1 || count / globalCount >= 0.55) {
        sigCandidates.push({ word, count, score: distinctiveness });
      }
    }
    p.signatureWords = sigCandidates.sort((a, b) => b.score - a.score).slice(0, 5);
    participantStats.push(p);
  }

  // Sort leaders
  const topWords = [...globalWordCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 20);
  const topBigrams = [...globalBigramCounts.entries()].filter(([, c]) => c >= 2).sort((a, b) => b[1] - a[1]).slice(0, 12);
  const topEmojis = [...globalEmojiCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15);
  const topDomains = [...domainCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);

  const monthlyTimeline = [...monthlyMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([, v]) => v);
  const bestMonth = monthlyTimeline.reduce((best, cur) => (!best || cur.count > best.count ? cur : best), null);
  const quietestMonth = monthlyTimeline.reduce((q, cur) => (!q || cur.count < q.count ? cur : q), null);

  const peakHourIdx = hourly.indexOf(Math.max(...hourly));
  const dayNames = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
  const peakWeekdayIdx = weekday.indexOf(Math.max(...weekday));

  const startDate = userMessages[0]?.date || allMessages[0]?.date || new Date();
  const endDate = userMessages[userMessages.length - 1]?.date || allMessages[allMessages.length - 1]?.date || new Date();
  const spanDays = Math.max(1, Math.round((endDate.getTime() - startDate.getTime()) / DAY_MS) + 1);
  const activeDaysCount = sortedDayKeys.length;
  const activeDayRatio = Number(((activeDaysCount / spanDays) * 100).toFixed(1));
  const avgMsgsPerActiveDay = Number((totalUserMsgs / Math.max(1, activeDaysCount)).toFixed(1));
  const avgMsgsPerCalendarDay = Number((totalUserMsgs / spanDays).toFixed(1));

  // Balance / Reciprocity Index (0..100%)
  let balanceScore = 100;
  if (participantStats.length > 1) {
    let entropy = 0;
    for (const p of participantStats) {
      const prob = p.messageCount / totalUserMsgs;
      if (prob > 0) entropy -= prob * Math.log2(prob);
    }
    balanceScore = Math.round((entropy / Math.log2(participantStats.length)) * 100);
  }

  const avgSessionPauseMs = sessionPauseCount > 0 ? sessionPauseSum / sessionPauseCount : null;
  const avgInterMessageGapMs = allGapCount > 0 ? allGapSum / allGapCount : null;

  const years = [...new Set(sortedDayKeys.map((k) => Number(k.slice(0, 4))))].sort((a, b) => a - b);

  // Leaders helper
  const leaderBy = (fn) =>
    [...participantStats].sort((a, b) => (fn(b) ?? -Infinity) - (fn(a) ?? -Infinity))[0] || null;
  const lowestBy = (fn) =>
    [...participantStats].filter((p) => fn(p) != null).sort((a, b) => fn(a) - fn(b))[0] || null;

  const memeLeader = leaderBy((p) => p.memes);
  const imageLeader = leaderBy((p) => p.images);
  const stickerLeader = leaderBy((p) => p.stickers);
  const audioLeader = leaderBy((p) => p.audios);
  const videoLeader = leaderBy((p) => p.videos);
  const linkLeader = leaderBy((p) => p.links);
  const starterLeader = leaderBy((p) => p.starterPct);
  const fastestAvgLeader = lowestBy((p) => p.avgReplyMs);
  const burstLeader = leaderBy((p) => p.maxBurst);
  const longestMsgOverall = [...participantStats]
    .filter((p) => p.longestMsg)
    .sort((a, b) => b.longestMsg.charCount - a.longestMsg.charCount)[0];
  const shortestMsgOverall = [...participantStats]
    .filter((p) => p.shortestMsg)
    .sort((a, b) => a.shortestMsg.charCount - b.shortestMsg.charCount)[0];

  // =========================================================================
  // UNIQUE FEATURE 1: Relationship Pulse & Era Detector
  // =========================================================================
  const weeklySeries = [...weeklyMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([, w]) => {
      const shares = Object.values(w.byAuthor);
      let wBal = 100;
      if (participantStats.length > 1 && w.count > 0) {
        const topShare = Math.max(...shares) / w.count;
        wBal = Math.round(Math.max(0, 1 - (topShare - 1 / participantStats.length) * 1.6) * 100);
      }
      const sentiment = w.sentimentSamples > 0 ? w.sentimentSum / w.sentimentSamples : 0;
      const topEraWords = [...w.wordCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([wd]) => wd);
      return {
        weekKey: w.weekKey,
        startDate: w.startDate,
        endDate: w.endDate,
        firstMsgIdx: w.firstMsgIdx,
        count: w.count,
        sentiment: Number(sentiment.toFixed(2)),
        balance: wBal,
        topWords: topEraWords,
        highlightMsg: w.highlightMsg
      };
    });

  const eras = buildConversationEras(weeklySeries);

  // =========================================================================
  // UNIQUE FEATURE 2: Chat DNA (6-Axis Radar) & Archetypes
  // =========================================================================
  const dna = buildChatDna(participantStats, { totalUserMsgs, balanceScore, spanDays });

  // =========================================================================
  // UNIQUE FEATURE 3: Auto-Mined Local Quiz Bank (10+ questions)
  // =========================================================================
  const quizBank = buildLocalQuizBank({
    userMessages,
    participantStats,
    mostMessagesDay,
    longestPause,
    bestContinuous,
    memeLeader,
    starterLeader,
    fastestAvgLeader,
    burstLeader,
    peakHourIdx
  });

  // =========================================================================
  // Complete 50+ Stats Catalog (searchable & categorized)
  // =========================================================================
  const statsCatalog = [
    // --- Global (9) ---
    { id: 'total-msgs', cat: 'Global', title: 'Messages totaux (utilisateurs)', value: formatNumber(userMessages.length), detail: `${formatNumber(allMessages.length)} lignes avec ${systemMessages.length} notices système` },
    { id: 'participants-count', cat: 'Global', title: 'Participants actifs', value: String(participantStats.length), detail: participantStats.map((p) => `${p.name} (${p.sharePct}%)`).join(' · ') },
    { id: 'span-days', cat: 'Global', title: 'Durée totale couverte', value: `${formatNumber(spanDays)} jours`, detail: `Du ${formatDateShort(startDate)} au ${formatDateShort(endDate)}` },
    { id: 'active-days', cat: 'Global', title: 'Jours actifs', value: `${formatNumber(activeDaysCount)} jours`, detail: `${activeDayRatio}% de tous les jours de la période` },
    { id: 'avg-day-active', cat: 'Global', title: 'Moyenne par jour actif', value: `${avgMsgsPerActiveDay} msg/j`, detail: `${avgMsgsPerCalendarDay} msg/j sur le calendrier total` },
    { id: 'balance-index', cat: 'Global', title: 'Indice de réciprocité', value: `${balanceScore}%`, detail: 'Équilibre de participation basé sur l’entropie de Shannon' },
    { id: 'sessions-count', cat: 'Global', title: 'Sessions de conversation', value: formatNumber(totalSessions), detail: `Séparées par une pause ≥ ${sessionGapHours}h` },
    { id: 'system-msgs', cat: 'Global', title: 'Messages système WhatsApp', value: formatNumber(systemMessages.length), detail: 'Chiffrement, ajouts de groupe, changements' },
    { id: 'media-text-ratio', cat: 'Global', title: 'Ratio Médias / Messages', value: `${((totalMediaAll / totalUserMsgs) * 100).toFixed(1)}%`, detail: `${formatNumber(totalMediaAll)} médias sur ${formatNumber(totalUserMsgs)} messages` },

    // --- Rythme & Temps (11) ---
    { id: 'avg-reply-global', cat: 'Rythme', title: 'Temps de réponse moyen le + rapide', value: fastestAvgLeader ? `${fastestAvgLeader.name} (${formatDuration(fastestAvgLeader.avgReplyMs)})` : '—', detail: `Calculé sur les réponses < ${replyCapHours}h` },
    { id: 'median-reply', cat: 'Rythme', title: 'Temps de réponse médian', value: participantStats.map((p) => `${p.name}: ${formatDuration(p.medianReplyMs)}`).join(' | '), detail: 'Moins sensible aux nuits ou oublis' },
    { id: 'starter-leader', cat: 'Rythme', title: 'Qui démarre la conversation (%)', value: starterLeader ? `${starterLeader.name} (${starterLeader.starterPct}%)` : '—', detail: participantStats.map((p) => `${p.name}: ${p.starterCount}x (${p.starterPct}%)`).join(' · ') },
    { id: 'closer-leader', cat: 'Rythme', title: 'Qui a le dernier mot (%)', value: (() => { const c = leaderBy((p) => p.closerPct); return c ? `${c.name} (${c.closerPct}%)` : '—'; })(), detail: `Dernier message avant une pause ≥ ${sessionGapHours}h` },
    { id: 'peak-hour', cat: 'Rythme', title: 'Heure de pointe absolue', value: `${String(peakHourIdx).padStart(2, '0')}h00 – ${String((peakHourIdx + 1) % 24).padStart(2, '0')}h00`, detail: `${formatNumber(hourly[peakHourIdx])} messages envoyés sur ce créneau` },
    { id: 'peak-weekday', cat: 'Rythme', title: 'Jour de semaine préféré', value: dayNames[peakWeekdayIdx], detail: `${formatNumber(weekday[peakWeekdayIdx])} messages ce jour-là` },
    { id: 'weekend-ratio', cat: 'Rythme', title: 'Part du week-end (Sam–Dim)', value: `${((weekendCount / totalUserMsgs) * 100).toFixed(1)}%`, detail: `${formatNumber(weekendCount)} messages le week-end` },
    { id: 'night-owl-pct', cat: 'Rythme', title: 'Messages nocturnes (23h–5h)', value: `${((chronotypes.noctambule / totalUserMsgs) * 100).toFixed(1)}%`, detail: `${formatNumber(chronotypes.noctambule)} messages tard la nuit` },
    { id: 'best-month', cat: 'Rythme', title: 'Mois le plus intense', value: bestMonth ? `${bestMonth.label} (${formatNumber(bestMonth.count)})` : '—', detail: quietestMonth ? `Mois le plus calme : ${quietestMonth.label} (${formatNumber(quietestMonth.count)})` : '' },
    { id: 'top-season', cat: 'Rythme', title: 'Saison la plus active', value: Object.entries(seasonCounts).sort((a, b) => b[1] - a[1])[0][0], detail: Object.entries(seasonCounts).map(([s, c]) => `${s}: ${formatNumber(c)}`).join(' · ') },
    { id: 'reply-under-5m', cat: 'Rythme', title: 'Réponses en moins de 5 min', value: formatNumber(replyBuckets[0].count + replyBuckets[1].count), detail: `${replyBuckets[0].count} en < 1 min · ${replyBuckets[1].count} entre 1 et 5 min` },

    // --- Records & Pauses (10) ---
    { id: 'longest-pause', cat: 'Records', title: 'Plus longue pause', value: longestPause ? formatDuration(longestPause.durationMs) : '—', detail: longestPause ? `Brisée par ${longestPause.brokeBy} le ${formatDateShort(longestPause.endDate)}` : '', jumpIdx: longestPause?.msgIdx },
    { id: 'avg-pause', cat: 'Records', title: 'Pause moyenne (entre sessions)', value: formatDuration(avgSessionPauseMs), detail: `Écart moyen global entre tous messages : ${formatDuration(avgInterMessageGapMs)}` },
    { id: 'shortest-pause', cat: 'Records', title: 'Pause la plus courte', value: shortestPause ? (shortestPause.durationMs === 0 ? '< 1 min (instantané)' : formatDuration(shortestPause.durationMs)) : '—', detail: shortestPause?.fromAuthor ? `${shortestPause.fromAuthor} → ${shortestPause.toAuthor}` : `${sameMinuteReplyCount} réponses dans la même minute`, jumpIdx: shortestPause?.msgIdx },
    { id: 'longest-streak', cat: 'Records', title: 'Plus longue série (Streak)', value: `${longestStreak.length} jours`, detail: longestStreak.startDate ? `Du ${longestStreak.startDate} au ${longestStreak.endDate} (${formatNumber(longestStreak.totalMessages)} msgs)` : '', jumpIdx: longestStreak.firstMsgIdx },
    { id: 'most-in-day', cat: 'Records', title: 'Record de messages en 1 jour', value: mostMessagesDay ? `${formatNumber(mostMessagesDay.count)} msgs` : '—', detail: mostMessagesDay ? `Le ${mostMessagesDay.dateKey}` : '', jumpIdx: mostMessagesDay?.firstMsgIdx },
    { id: 'most-continuous', cat: 'Records', title: 'Record en période continue', value: bestContinuous ? `${formatNumber(bestContinuous.count)} msgs` : '—', detail: bestContinuous ? `En ${formatDuration(bestContinuous.durationMs)} (~${bestContinuous.pacePerMin} msg/min, pause max ${continuousGapMinutes}m)` : '', jumpIdx: bestContinuous?.startMsgIdx },
    { id: 'peak-hour-burst', cat: 'Records', title: 'Pic absolu en 1 heure glissante', value: `${formatNumber(bestHour.count)} msgs`, detail: bestHour.date ? `Le ${formatDateTimeShort(bestHour.date)}` : '', jumpIdx: bestHour.startIdx },
    { id: 'peak-min-burst', cat: 'Records', title: 'Pic absolu en 1 minute', value: `${formatNumber(bestMinute.count)} msgs`, detail: bestMinute.date ? `Le ${formatDateTimeShort(bestMinute.date)}` : '', jumpIdx: bestMinute.startIdx },
    { id: 'longest-msg', cat: 'Records', title: 'Plus long message (record)', value: longestMsgOverall ? `${formatNumber(longestMsgOverall.longestMsg.charCount)} car.` : '—', detail: longestMsgOverall ? `Par ${longestMsgOverall.name} (${longestMsgOverall.longestMsg.wordCount} mots)` : '', jumpIdx: longestMsgOverall?.longestMsg?.msgIdx },
    { id: 'shortest-msg', cat: 'Records', title: 'Plus court message texte', value: shortestMsgOverall ? `"${shortestMsgOverall.shortestMsg.text}" (${shortestMsgOverall.shortestMsg.charCount} car.)` : '—', detail: shortestMsgOverall ? `Par ${shortestMsgOverall.name} · ${formatNumber(totalMicros)} micro-messages (≤2 car.)` : '', jumpIdx: shortestMsgOverall?.shortestMsg?.msgIdx },

    // --- Médias & Mèmes (9) ---
    { id: 'meme-king', cat: 'Médias', title: 'Roi/Reine des Mèmes & Stickers', value: memeLeader ? `${memeLeader.name} (${formatNumber(memeLeader.memes)})` : '—', detail: `${formatNumber(totalMemesAll)} mèmes, stickers, GIFs & liens drôles au total` },
    { id: 'images-leader', cat: 'Médias', title: 'Plus gros envoi d’images', value: imageLeader ? `${imageLeader.name} (${formatNumber(imageLeader.images)})` : '—', detail: participantStats.map((p) => `${p.name}: ${p.images}`).join(' · ') },
    { id: 'stickers-leader', cat: 'Médias', title: 'Plus de stickers', value: stickerLeader ? `${stickerLeader.name} (${formatNumber(stickerLeader.stickers)})` : '—', detail: participantStats.map((p) => `${p.name}: ${p.stickers}`).join(' · ') },
    { id: 'audio-leader', cat: 'Médias', title: 'Plus de messages vocaux', value: audioLeader ? `${audioLeader.name} (${formatNumber(audioLeader.audios)})` : '—', detail: participantStats.map((p) => `${p.name}: ${p.audios}`).join(' · ') },
    { id: 'video-leader', cat: 'Médias', title: 'Plus de vidéos', value: videoLeader ? `${videoLeader.name} (${formatNumber(videoLeader.videos)})` : '—', detail: participantStats.map((p) => `${p.name}: ${p.videos}`).join(' · ') },
    { id: 'links-leader', cat: 'Médias', title: 'Plus de liens partagés', value: linkLeader ? `${linkLeader.name} (${formatNumber(linkLeader.links)})` : '—', detail: `${formatNumber(totalLinks)} URLs au total` },
    { id: 'top-domain', cat: 'Médias', title: 'Domaine web le + partagé', value: topDomains[0] ? `${topDomains[0][0]} (${topDomains[0][1]}x)` : 'Aucun lien', detail: topDomains.slice(1, 4).map(([d, c]) => `${d} (${c})`).join(' · ') || 'Partage de liens' },
    { id: 'docs-count', cat: 'Médias', title: 'Documents & Localisations', value: `${participantStats.reduce((s, p) => s + p.documents, 0)} docs · ${totalLocations} pos.`, detail: `${totalPolls} sondages · ${totalCalls} appels manqués` },
    { id: 'deleted-edited', cat: 'Médias', title: 'Messages modifiés & supprimés', value: `${totalEdited} modifiés · ${totalDeleted} suppr.`, detail: participantStats.map((p) => `${p.name}: ${p.deletedCount} suppr.`).join(' · ') },

    // --- Langage & Emojis (9) ---
    { id: 'total-words', cat: 'Langage', title: 'Volume total de mots', value: formatNumber(totalWords), detail: `${formatNumber(totalChars)} caractères écrits (~${Math.round(totalWords / 250)} pages de livre)` },
    { id: 'avg-words', cat: 'Langage', title: 'Longueur moyenne des messages', value: `${(totalWords / totalUserMsgs).toFixed(1)} mots`, detail: `${(totalChars / totalUserMsgs).toFixed(1)} caractères par message` },
    { id: 'lexical-richness', cat: 'Langage', title: 'Richesse lexicale', value: (() => { const r = leaderBy((p) => p.lexicalRichness); return r ? `${r.name} (${r.uniqueWords} mots uniques)` : '—'; })(), detail: participantStats.map((p) => `${p.name}: ${p.uniqueWords} mots`).join(' · ') },
    { id: 'top-word', cat: 'Langage', title: 'Mot le + utilisé', value: topWords[0] ? `"${topWords[0][0]}" (${topWords[0][1]}x)` : '—', detail: topWords.slice(1, 5).map(([w, c]) => `${w} (${c})`).join(', ') },
    { id: 'top-bigram', cat: 'Langage', title: 'Expression récurrente (#1)', value: topBigrams[0] ? `"${topBigrams[0][0]}" (${topBigrams[0][1]}x)` : '—', detail: topBigrams.slice(1, 4).map(([b, c]) => `"${b}" (${c})`).join(' · ') },
    { id: 'emoji-density', cat: 'Langage', title: 'Densité d’emojis', value: `${((totalEmojis / totalUserMsgs) * 100).toFixed(1)} / 100 msgs`, detail: `${formatNumber(totalEmojis)} emojis au total (${((msgsWithEmoji / totalUserMsgs) * 100).toFixed(1)}% des msgs)` },
    { id: 'top-emoji', cat: 'Langage', title: 'Emoji favori global', value: topEmojis[0] ? `${topEmojis[0][0]} (${formatNumber(topEmojis[0][1])}x)` : '—', detail: topEmojis.slice(1, 6).map(([e, c]) => `${e} ${c}`).join(' · ') },
    { id: 'laugh-index', cat: 'Langage', title: 'Indice de rire (mdr/lol/😂)', value: formatNumber(totalLaughs), detail: participantStats.map((p) => `${p.name}: ${p.laughCount}${p.favoriteLaugh ? ` (${p.favoriteLaugh})` : ''}`).join(' · ') },
    { id: 'affection-score', cat: 'Langage', title: 'Marques d’affection & politesse', value: formatNumber(totalAffection), detail: participantStats.map((p) => `${p.name}: ${p.affectionCount}`).join(' · ') },

    // --- Dynamique & Style (7) ---
    { id: 'burst-king', cat: 'Dynamique', title: 'Record de rafale (Double-text)', value: burstLeader ? `${burstLeader.name} (${burstLeader.maxBurst} de suite)` : '—', detail: participantStats.map((p) => `${p.name}: moy ${p.avgBurst}/tour`).join(' · ') },
    { id: 'question-rate', cat: 'Dynamique', title: 'Curiosité (Questions ?)', value: `${formatNumber(totalQuestions)} (${((totalQuestions / totalUserMsgs) * 100).toFixed(1)}%)`, detail: participantStats.map((p) => `${p.name}: ${p.questionCount}`).join(' · ') },
    { id: 'exclamation-rate', cat: 'Dynamique', title: 'Enthousiasme (Exclamations !)', value: `${formatNumber(totalExclamations)} (${((totalExclamations / totalUserMsgs) * 100).toFixed(1)}%)`, detail: participantStats.map((p) => `${p.name}: ${p.exclamationCount}`).join(' · ') },
    { id: 'caps-rate', cat: 'Dynamique', title: 'Messages en MAJUSCULES', value: formatNumber(totalCaps), detail: `${((totalCaps / totalUserMsgs) * 100).toFixed(1)}% des messages` },
    { id: 'ellipsis-rate', cat: 'Dynamique', title: 'Messages en suspense (...)', value: formatNumber(totalEllipsis), detail: `${((totalEllipsis / totalUserMsgs) * 100).toFixed(1)}% des messages` },
    { id: 'paves-vs-micro', cat: 'Dynamique', title: 'Pavés (≥200c) vs Mono-mot', value: `${formatNumber(totalPaves)} pavés · ${formatNumber(totalSingleWords)} mono-mots`, detail: `${((totalPaves / totalUserMsgs) * 100).toFixed(1)}% de longs messages` },
    { id: 'unanswered-q', cat: 'Dynamique', title: 'Questions suivies >24h de silence', value: formatNumber(unansweredQuestions), detail: `Total pauses >24h : ${participantStats.reduce((s, p) => s + p.ghostedCount, 0)}` }
  ];

  return {
    config: { sessionGapHours, replyCapHours, continuousGapMinutes },
    overview: {
      totalAllMessages: allMessages.length,
      totalMessages: userMessages.length,
      systemMessages: systemMessages.length,
      participantsCount: participantStats.length,
      startDate,
      endDate,
      spanDays,
      activeDaysCount,
      activeDayRatio,
      avgMsgsPerActiveDay,
      avgMsgsPerCalendarDay,
      balanceScore,
      totalSessions,
      totalWords,
      totalChars,
      totalEmojis,
      totalMedia: totalMediaAll,
      totalMemes: totalMemesAll,
      totalLinks,
      totalLaughs,
      totalQuestions,
      totalExclamations,
      totalDeleted,
      totalEdited,
      totalCalls,
      totalPolls
    },
    participants: participantStats,
    dailyMap,
    years,
    records: {
      longestPause,
      avgSessionPauseMs,
      avgInterMessageGapMs,
      shortestPause,
      longestStreak,
      latestStreak,
      mostMessagesDay,
      bestContinuous,
      bestHour,
      bestMinute,
      longestMsgOverall,
      shortestMsgOverall
    },
    leaders: {
      memeLeader,
      imageLeader,
      stickerLeader,
      audioLeader,
      videoLeader,
      linkLeader,
      starterLeader,
      fastestAvgLeader,
      burstLeader
    },
    temporal: {
      hourly,
      peakHourIdx,
      weekday,
      dayNames,
      peakWeekdayIdx,
      weekendCount,
      monthlyTimeline,
      bestMonth,
      quietestMonth,
      seasonCounts,
      chronotypes,
      replyBuckets
    },
    language: {
      topWords,
      topBigrams,
      topEmojis,
      topDomains
    },
    eras,
    weeklySeries,
    dna,
    quizBank,
    statsCatalog
  };
}

function buildConversationEras(weeklySeries) {
  if (!weeklySeries.length) return [];
  const avgCount = weeklySeries.reduce((s, w) => s + w.count, 0) / weeklySeries.length;

  // Segment into up to 5 meaningful eras (or weekly chunks if short)
  const targetEras = Math.min(5, Math.max(1, Math.ceil(weeklySeries.length / 3)));
  const chunkSize = Math.ceil(weeklySeries.length / targetEras);
  const eras = [];

  for (let idx = 0; idx < weeklySeries.length; idx += chunkSize) {
    const slice = weeklySeries.slice(idx, idx + chunkSize);
    const totalCount = slice.reduce((s, w) => s + w.count, 0);
    const eraAvg = totalCount / slice.length;
    const sentAvg = slice.reduce((s, w) => s + w.sentiment, 0) / slice.length;
    const balAvg = Math.round(slice.reduce((s, w) => s + w.balance, 0) / slice.length);

    const wordsAcc = new Map();
    let bestQuote = null;
    for (const w of slice) {
      for (const wd of w.topWords) wordsAcc.set(wd, (wordsAcc.get(wd) || 0) + 1);
      if (w.highlightMsg && (!bestQuote || w.highlightMsg.text.length > bestQuote.text.length)) {
        bestQuote = w.highlightMsg;
      }
    }
    const topWords = [...wordsAcc.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([wd]) => wd);

    let title = 'Rythme de Croisière';
    let mood = 'Équilibré';
    const eraIndex = eras.length;
    if (eraIndex === 0 && eraAvg >= avgCount * 0.9) {
      title = 'Lune de Miel & Lancement';
      mood = 'Enthousiaste';
    } else if (eraAvg >= avgCount * 1.35) {
      title = 'Pic d’Intensité';
      mood = 'Électrique';
    } else if (eraAvg <= avgCount * 0.65) {
      title = 'Accalmie & Respiration';
      mood = 'Calme';
    } else if (eraIndex === targetEras - 1 && eraAvg >= avgCount * 1.05) {
      title = 'Renaissance Récente';
      mood = 'Dynamique';
    } else if (sentAvg >= 0.25) {
      title = 'Âge d’Or Complice';
      mood = 'Très positif';
    }

    eras.push({
      id: `era-${eraIndex}`,
      index: eraIndex,
      title,
      mood,
      startDate: slice[0].startDate,
      endDate: slice[slice.length - 1].endDate,
      firstMsgIdx: slice[0].firstMsgIdx,
      totalMessages: totalCount,
      avgWeekly: Math.round(eraAvg),
      sentiment: Number(sentAvg.toFixed(2)),
      balance: balAvg,
      topWords,
      highlightMsg: bestQuote
    });
  }
  return eras;
}

function buildChatDna(participantStats, { totalUserMsgs, balanceScore }) {
  if (!participantStats.length) return { axes: [], participants: [], alchemyScore: 0 };

  const axes = ['Réactivité', 'Initiative', 'Volume', 'Expressivité', 'Curiosité', 'Noctambule'];
  const maxMsgs = Math.max(1, ...participantStats.map((p) => p.messageCount));
  const maxEmojiRate = Math.max(0.05, ...participantStats.map((p) => p.emojiTotal / Math.max(1, p.messageCount)));
  const maxQRate = Math.max(0.05, ...participantStats.map((p) => p.questionCount / Math.max(1, p.messageCount)));
  const maxNightRate = Math.max(0.05, ...participantStats.map((p) => p.nightCount / Math.max(1, p.messageCount)));

  const profiles = participantStats.map((p) => {
    const reactivite = p.avgReplyMs != null ? Math.round(Math.max(12, Math.min(100, 100 - Math.log10(Math.max(1, p.avgReplyMs / 60000)) * 28))) : 50;
    const initiative = Math.round(Math.min(100, p.starterPct * (participantStats.length === 2 ? 1.5 : 2.2)));
    const volume = Math.round((p.messageCount / maxMsgs) * 100);
    const expressivite = Math.round(((p.emojiTotal / Math.max(1, p.messageCount)) / maxEmojiRate) * 95);
    const curiosite = Math.round(((p.questionCount / Math.max(1, p.messageCount)) / maxQRate) * 95);
    const noctambule = Math.round(((p.nightCount / Math.max(1, p.messageCount)) / maxNightRate) * 95);

    const scores = [reactivite, initiative, volume, expressivite, curiosite, noctambule];

    // Deterministic Archetype
    let archetype = 'Le Pilier Équilibré';
    let badge = '⚖️';
    let tagline = 'Apporte un rythme régulier et fiable à chaque échange.';
    if (noctambule >= 80 && p.memes >= 3) {
      archetype = 'Le Hibou Mème-Lord';
      badge = '🦉';
      tagline = 'Domine la nuit avec des réactions millimétrées et des mèmes.';
    } else if (reactivite >= 80 && p.maxBurst >= 4) {
      archetype = 'L’Éclair en Rafale';
      badge = '⚡';
      tagline = 'Répond plus vite que son ombre et enchaîne les pensées en live.';
    } else if (curiosite >= 78 && initiative >= 60) {
      archetype = 'Le Moteur de Conversation';
      badge = '🧭';
      tagline = 'Relance la flamme, pose les bonnes questions et fait vivre le fil.';
    } else if (expressivite >= 80) {
      archetype = 'L’Âme Expressive';
      badge = '✨';
      tagline = 'Colore chaque phrase d’emojis, de rires et de chaleur humaine.';
    } else if (p.avgWords >= 12 || p.paveCount >= 3) {
      archetype = 'Le Conteur Détaillé';
      badge = '📖';
      tagline = 'Préfère les récits complets et nuancés aux réponses sèches.';
    }

    return {
      name: p.name,
      colorIndex: p.colorIndex,
      scores,
      archetype,
      badge,
      tagline,
      trophies: [
        p.memes > 0 ? `${p.memes} mèmes/stickers` : null,
        p.avgReplyMs != null ? `Répond en ${formatDuration(p.avgReplyMs)}` : null,
        `Chronotype : ${p.chronotype}`
      ].filter(Boolean)
    };
  });

  const avgReact = profiles.reduce((s, pr) => s + pr.scores[0], 0) / profiles.length;
  const avgExp = profiles.reduce((s, pr) => s + pr.scores[3], 0) / profiles.length;
  const alchemyScore = Math.min(
    99,
    Math.max(42, Math.round(balanceScore * 0.45 + avgReact * 0.3 + avgExp * 0.25 + (totalUserMsgs > 100 ? 6 : 0)))
  );

  return { axes, participants: profiles, alchemyScore };
}

function buildLocalQuizBank({
  userMessages,
  participantStats,
  mostMessagesDay,
  longestPause,
  bestContinuous,
  memeLeader,
  starterLeader,
  fastestAvgLeader,
  burstLeader,
  peakHourIdx
}) {
  if (participantStats.length < 2) return [];
  const names = participantStats.map((p) => p.name);
  const questions = [];

  // 1-4: "Qui a dit ça ?" distinctive quotes
  const quoteCandidates = userMessages
    .filter((m) => !m.isDeleted && !m.mediaType && m.text.length >= 22 && m.text.length <= 150 && !m.urls.length)
    .sort((a, b) => (b.emojis.length + (b.text.includes('?') ? 1 : 0)) - (a.emojis.length + (a.text.includes('?') ? 1 : 0)) || b.charCount - a.charCount);

  const usedAuthors = new Map();
  for (const q of quoteCandidates) {
    if (questions.length >= 4) break;
    const count = usedAuthors.get(q.author) || 0;
    if (count >= 2 && participantStats.length >= 2) continue;
    usedAuthors.set(q.author, count + 1);
    questions.push({
      id: `q-quote-${q.index}`,
      type: 'Qui a dit ça ?',
      prompt: `« ${q.text} »`,
      hint: `Envoyé le ${formatDateShort(q.date)}`,
      options: names,
      answer: q.author,
      explanation: `${q.author} a envoyé ce message le ${formatDateTimeShort(q.date)}.`,
      jumpIdx: q.index
    });
  }

  if (starterLeader) {
    questions.push({
      id: 'q-starter',
      type: 'Statistique',
      prompt: 'Qui démarre le plus souvent les conversations après une pause ?',
      hint: 'Basé sur le pourcentage d’initiatives',
      options: names,
      answer: starterLeader.name,
      explanation: `${starterLeader.name} lance ${starterLeader.starterPct}% des sessions (${starterLeader.starterCount} fois).`
    });
  }

  if (fastestAvgLeader) {
    questions.push({
      id: 'q-fast',
      type: 'Réactivité',
      prompt: 'Qui a le temps de réponse moyen le plus rapide ?',
      hint: 'Dans les échanges actifs (<12h)',
      options: names,
      answer: fastestAvgLeader.name,
      explanation: `${fastestAvgLeader.name} répond en moyenne en ${formatDuration(fastestAvgLeader.avgReplyMs)}.`
    });
  }

  if (memeLeader && memeLeader.memes > 0) {
    questions.push({
      id: 'q-memes',
      type: 'Médias & Mèmes',
      prompt: 'Qui envoie le plus de mèmes, stickers et GIFs ?',
      hint: 'Le fournisseur officiel d’humour',
      options: names,
      answer: memeLeader.name,
      explanation: `${memeLeader.name} totalise ${memeLeader.memes} mèmes/stickers/GIFs.`
    });
  }

  if (burstLeader) {
    questions.push({
      id: 'q-burst',
      type: 'Habitude',
      prompt: `Qui détient le record du plus gros double-texting (${burstLeader.maxBurst} messages d’affilée) ?`,
      hint: 'Messages envoyés avant toute réponse',
      options: names,
      answer: burstLeader.name,
      explanation: `${burstLeader.name} a enchaîné ${burstLeader.maxBurst} messages consécutifs sans attendre de réponse.`
    });
  }

  if (mostMessagesDay) {
    const topDay = mostMessagesDay.count;
    const opts = [topDay, Math.max(5, Math.round(topDay * 0.6)), Math.round(topDay * 1.45), Math.max(3, Math.round(topDay * 0.35))]
      .map((v) => `${v} messages`);
    questions.push({
      id: 'q-record-day',
      type: 'Record',
      prompt: `Combien de messages ont été échangés lors de votre journée record (${mostMessagesDay.dateKey}) ?`,
      hint: 'Votre journée la plus bavarde',
      options: [...new Set(opts)],
      answer: `${topDay} messages`,
      explanation: `Vous avez échangé ${formatNumber(topDay)} messages le ${mostMessagesDay.dateKey} !`,
      jumpIdx: mostMessagesDay.firstMsgIdx
    });
  }

  if (longestPause) {
    questions.push({
      id: 'q-pause-break',
      type: 'Silence',
      prompt: `Qui a brisé votre plus longue pause (${formatDuration(longestPause.durationMs)}) ?`,
      hint: `Le ${formatDateShort(longestPause.endDate)}`,
      options: names,
      answer: longestPause.brokeBy,
      explanation: `${longestPause.brokeBy} a relancé la discussion après ${formatDuration(longestPause.durationMs)} de silence.`,
      jumpIdx: longestPause.msgIdx
    });
  }

  if (bestContinuous) {
    const hourStr = `${String(peakHourIdx).padStart(2, '0')}h00`;
    const altHours = [
      hourStr,
      `${String((peakHourIdx + 5) % 24).padStart(2, '0')}h00`,
      `${String((peakHourIdx + 11) % 24).padStart(2, '0')}h00`,
      `${String((peakHourIdx + 17) % 24).padStart(2, '0')}h00`
    ];
    questions.push({
      id: 'q-peak-hour',
      type: 'Chronotype',
      prompt: 'À quelle heure de la journée échangez-vous le plus de messages ?',
      hint: 'Votre créneau horaire pic',
      options: altHours,
      answer: hourStr,
      explanation: `Le pic d’activité est à ${hourStr} !`
    });
  }

  return questions.slice(0, 10);
}
