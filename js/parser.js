/**
 * parser.js — Multi-locale WhatsApp chat parser (Android, iOS, FR/EN/DE/ES/PT/NL).
 * Handles 24h/12h times, DMY/MDY/YMD auto-detection, multi-line messages,
 * system notices, attachments, memes, stickers, deleted/edited messages, URLs & emojis.
 */

const RE_IOS_LINE = /^\[(\d{1,4}[\/\.\-]\d{1,2}[\/\.\-]\d{1,4}),?\s+(?:à\s+)?(\d{1,2}:\d{2}(?::\d{2})?(?:\s?[APap][Mm])?)\]\s+(.*)$/;
const RE_ANDROID_LINE = /^(\d{1,4}[\/\.\-]\d{1,2}[\/\.\-]\d{1,4}),?\s+(?:à\s+)?(\d{1,2}:\d{2}(?::\d{2})?(?:\s?[APap][Mm])?)\s+[-\u2013]\s+(.*)$/;

const RE_INVISIBLE = /[\u200e\u200f\u202a-\u202e\ufeff]/g;
const RE_URL = /https?:\/\/[^\s<>()]+/gi;
const RE_EMOJI = /\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*/gu;

const RE_ATTACH_FR_ANDROID = /^(.+?)\s*\(fichier joint\)\s*$/i;
const RE_ATTACH_EN_ANDROID = /^(.+?)\s*\(file attached\)\s*$/i;
const RE_ATTACH_IOS = /<(?:pièce jointe|attached|anhang|archivo adjunto)\s*:\s*([^>]+)>/i;

const RE_OMITTED = /^(?:<Médias? omis>|<Media omitted>|image absente|vidéo absente|audio omis|autocollant omis|GIF omis|document omis|fiche contact omise|image omitted|video omitted|audio omitted|sticker omitted|GIF omitted|document omitted|Contact card omitted)$/i;
const RE_DELETED = /^(?:Ce message a été supprimé\.?|Vous avez supprimé ce message\.?|This message was deleted\.?|You deleted this message\.?)$/i;
const RE_EDITED_SUFFIX = /\s*<(?:Ce message a été modifié|This message was edited)>\s*$/i;
const RE_CALL = /^(?:Appel vocal manqué|Appel vidéo manqué|Appel vocal|Appel vidéo|Missed voice call|Missed video call|Voice call|Video call)\b/i;
const RE_POLL = /^(?:SONDAGE\s*:|POLL\s*:)/i;
const RE_LOCATION = /(?:maps\.google\.com|maps\.apple\.com|localisation en direct|live location shared|location:\s*https?:)/i;
const RE_BOT_AUTHOR = /^(?:meta\s*ai(?:\s*\(.*\))?|assistant\s+meta\s*ai|whatsapp)$/i;

const SYSTEM_HINTS = [
  'les messages et les appels sont chiffrés',
  'messages and calls are end-to-end encrypted',
  'a créé le groupe',
  'created group',
  'a ajouté',
  'added ',
  'a quitté',
  'left',
  'a supprimé',
  'removed ',
  'a modifié le sujet',
  'changed the subject',
  'changed this group',
  'a changé l\'icône',
  'changed the group description',
  'code de sécurité',
  'security code changed',
  'vous avez bloqué',
  'you blocked this contact',
  'messages éphémères',
  'disappearing messages'
];

const MEME_DOMAINS = [
  'tenor.com',
  'giphy.com',
  'imgur.com',
  '9gag.com',
  'knowyourmeme.com',
  'reddit.com',
  'redd.it',
  'tiktok.com',
  'vm.tiktok.com',
  'instagram.com/reel',
  'youtube.com/shorts'
];

const MEME_CUES = [
  'meme',
  'mème',
  'mdr',
  'ptdr',
  'xptdr',
  'lmfao',
  'lmao',
  'pov',
  'littéralement',
  'literally',
  'mood',
  'moi quand',
  'me when',
  '😂',
  '🤣',
  '💀',
  '😭',
  '🤡'
];

function cleanLine(str) {
  return str
    .replace(RE_INVISIBLE, '')
    .replace(/[\u202f\u00a0]/g, ' ');
}

function parseDateParts(dateStr) {
  const parts = dateStr.split(/[\/\.\-]/).map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  return parts;
}

function parseTimeParts(timeStr) {
  const trimmed = timeStr.trim();
  const ampmMatch = trimmed.match(/\s*([APap][Mm])$/);
  const clock = ampmMatch ? trimmed.slice(0, ampmMatch.index).trim() : trimmed;
  const segments = clock.split(':').map((n) => parseInt(n, 10));
  if (segments.length < 2 || segments.some(Number.isNaN)) return null;
  let hours = segments[0];
  const minutes = segments[1];
  const seconds = segments[2] || 0;
  if (ampmMatch) {
    const marker = ampmMatch[1].toUpperCase();
    if (marker === 'PM' && hours < 12) hours += 12;
    if (marker === 'AM' && hours === 12) hours = 0;
  }
  return { hours, minutes, seconds };
}

function buildDate(parts, timeParts, order) {
  let day, month, year;
  if (order === 'YMD') {
    [year, month, day] = parts;
  } else if (order === 'MDY') {
    [month, day, year] = parts;
  } else {
    [day, month, year] = parts;
  }
  if (year < 100) year += year >= 70 ? 1900 : 2000;
  const d = new Date(year, month - 1, day, timeParts.hours, timeParts.minutes, timeParts.seconds);
  if (
    Number.isNaN(d.getTime()) ||
    d.getFullYear() !== year ||
    d.getMonth() !== month - 1 ||
    d.getDate() !== day
  ) {
    return null;
  }
  return d;
}

function detectDateOrder(entries, forcedOrder) {
  if (forcedOrder && forcedOrder !== 'auto') return forcedOrder;

  let hasYmd = false;
  let forceDmy = false;
  let forceMdy = false;

  for (const e of entries) {
    const [a, b] = e.dateParts;
    if (String(e.rawDate).split(/[\/\.\-]/)[0].length === 4 || a > 31) {
      hasYmd = true;
      break;
    }
    if (a > 12) forceDmy = true;
    if (b > 12) forceMdy = true;
  }

  if (hasYmd) return 'YMD';
  if (forceDmy && !forceMdy) return 'DMY';
  if (forceMdy && !forceDmy) return 'MDY';

  // Monotonic timestamp check to disambiguate DMY vs MDY
  const scoreOrder = (order) => {
    let prev = -Infinity;
    let regressions = 0;
    let invalid = 0;
    for (let i = 0; i < entries.length; i += Math.max(1, Math.floor(entries.length / 400))) {
      const d = buildDate(entries[i].dateParts, entries[i].timeParts, order);
      if (!d) {
        invalid += 1;
        continue;
      }
      const ts = d.getTime();
      if (ts < prev) regressions += 1;
      prev = ts;
    }
    return invalid * 100 + regressions;
  };

  const dmyScore = scoreOrder('DMY');
  const mdyScore = scoreOrder('MDY');
  return mdyScore < dmyScore ? 'MDY' : 'DMY';
}

function inferMediaTypeFromName(filename, hintText = '') {
  const lower = filename.toLowerCase();
  const ext = lower.split('.').pop() || '';
  if (lower.startsWith('stk-') || ext === 'webp') return 'sticker';
  if (ext === 'gif') return 'gif';
  if (['jpg', 'jpeg', 'png', 'avif', 'svg', 'heic'].includes(ext)) return 'image';
  if (['mp4', 'mov', 'webm', '3gp', 'mkv'].includes(ext)) return 'video';
  if (['opus', 'ogg', 'mp3', 'm4a', 'aac', 'wav', 'amr'].includes(ext)) return 'audio';
  if (hintText.toLowerCase().includes('sticker')) return 'sticker';
  return 'document';
}

function inferOmittedMediaType(text) {
  const l = text.toLowerCase();
  if (l.includes('sticker') || l.includes('autocollant')) return 'sticker';
  if (l.includes('gif')) return 'gif';
  if (l.includes('image') || l.includes('photo')) return 'image';
  if (l.includes('vidéo') || l.includes('video')) return 'video';
  if (l.includes('audio') || l.includes('vocal')) return 'audio';
  if (l.includes('document')) return 'document';
  return 'media_omitted';
}

function lookupMedia(mediaMap, filename) {
  if (!mediaMap || !filename) return null;
  const clean = filename.trim().replace(/^["']|["']$/g, '').normalize('NFC').toLowerCase();
  const base = clean.split('/').pop() || clean;
  return mediaMap.get(base) || mediaMap.get(clean) || null;
}

function isLikelySystemBody(rest) {
  const colonIdx = rest.indexOf(': ');
  if (colonIdx === -1) return true;
  const beforeColon = rest.slice(0, colonIdx).toLowerCase();
  const fullLower = rest.toLowerCase();
  if (beforeColon.length > 64) return true;
  if (SYSTEM_HINTS.some((h) => fullLower.includes(h) && beforeColon.includes(' '))) {
    // Only treat as system if there is no short normal author before colon or phrase starts with system keyword
    if (SYSTEM_HINTS.some((h) => fullLower.startsWith(h))) return true;
  }
  return false;
}

function enrichMessage(entry, mediaMap) {
  let text = entry.rawBody.trim();
  let isSystem = entry.isSystem;
  const isBot = !isSystem && Boolean(entry.author && RE_BOT_AUTHOR.test(entry.author.trim()));

  // Edited flag
  const isEdited = RE_EDITED_SUFFIX.test(text);
  if (isEdited) {
    text = text.replace(RE_EDITED_SUFFIX, '').trim();
  }

  // Deleted flag
  const isDeleted = !isSystem && RE_DELETED.test(text);

  // Poll / Call / Location
  const isPoll = !isSystem && RE_POLL.test(text);
  const isCall = !isSystem && RE_CALL.test(text);
  const isLocation = !isSystem && RE_LOCATION.test(text);

  // Attachment extraction
  let mediaFileName = null;
  let mediaType = null;
  let mediaUrl = null;
  let mediaMime = null;
  let captionText = text;

  const lines = text.split('\n');
  const firstLine = lines[0].trim();

  let attachMatch =
    firstLine.match(RE_ATTACH_FR_ANDROID) ||
    firstLine.match(RE_ATTACH_EN_ANDROID) ||
    text.match(RE_ATTACH_IOS);

  if (attachMatch) {
    mediaFileName = attachMatch[1].trim();
    const resolved = lookupMedia(mediaMap, mediaFileName);
    mediaType = inferMediaTypeFromName(mediaFileName, text);
    if (resolved) {
      mediaUrl = resolved.url;
      mediaMime = resolved.mime;
    }
    if (RE_ATTACH_IOS.test(text)) {
      captionText = text.replace(RE_ATTACH_IOS, '').trim();
    } else {
      captionText = lines.slice(1).join('\n').trim();
    }
  } else if (!isSystem && RE_OMITTED.test(firstLine)) {
    mediaType = inferOmittedMediaType(firstLine);
    captionText = lines.slice(1).join('\n').trim();
  }

  // URLs
  const urls = captionText.match(RE_URL) || [];
  const lowerCaption = captionText.toLowerCase();

  // Meme detection: stickers, GIFs, meme-domain links, or meme-cued images
  const hasMemeUrl = urls.some((u) => {
    const lu = u.toLowerCase();
    return MEME_DOMAINS.some((d) => lu.includes(d));
  });
  const hasMemeCue = MEME_CUES.some((cue) => lowerCaption.includes(cue));
  const fileSuggestsMeme = Boolean(
    mediaFileName && /(meme|gif|stk|reaction|funny)/i.test(mediaFileName)
  );
  const isMeme = Boolean(
    mediaType === 'sticker' ||
    mediaType === 'gif' ||
    hasMemeUrl ||
    fileSuggestsMeme ||
    (mediaType === 'image' && (hasMemeCue || captionText.length === 0))
  );

  // Emojis & word/char counts
  const emojis = captionText.match(RE_EMOJI) || [];
  const plainForWords = captionText.replace(RE_URL, ' ').trim();
  const words = plainForWords ? plainForWords.split(/\s+/).filter(Boolean) : [];

  return {
    id: `msg-${entry.orderHint}`,
    index: entry.orderHint,
    timestamp: entry.date.getTime(),
    date: entry.date,
    dateKey: `${entry.date.getFullYear()}-${String(entry.date.getMonth() + 1).padStart(2, '0')}-${String(entry.date.getDate()).padStart(2, '0')}`,
    author: isSystem ? null : entry.author,
    text: captionText,
    rawText: text,
    isSystem,
    isBot,
    isDeleted,
    isEdited,
    isPoll,
    isCall,
    isLocation,
    mediaType,
    mediaFileName,
    mediaUrl,
    mediaMime,
    isMeme,
    urls,
    emojis,
    wordCount: isSystem || isDeleted ? 0 : words.length,
    charCount: isSystem || isDeleted ? 0 : captionText.length
  };
}

/**
 * Parse raw WhatsApp .txt export into structured normalized messages and metadata.
 * @param {string} rawText
 * @param {Map<string, object>} [mediaMap]
 * @param {object} [options]
 */
export function parseWhatsAppChat(rawText, mediaMap = new Map(), options = {}) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    throw new Error('Le contenu de la conversation est vide.');
  }

  const lines = rawText.replace(/\r\n?/g, '\n').split('\n');
  const rawEntries = [];
  let current = null;

  for (let i = 0; i < lines.length; i++) {
    const line = cleanLine(lines[i]);
    const match = line.match(RE_IOS_LINE) || line.match(RE_ANDROID_LINE);
    if (match) {
      const rawDate = match[1];
      const rawTime = match[2];
      const rest = match[3];
      const dateParts = parseDateParts(rawDate);
      const timeParts = parseTimeParts(rawTime);

      if (dateParts && timeParts) {
        if (current) rawEntries.push(current);
        const colonIdx = rest.indexOf(': ');
        const systemLine = isLikelySystemBody(rest);
        current = {
          rawDate,
          dateParts,
          timeParts,
          isSystem: systemLine,
          author: systemLine ? null : rest.slice(0, colonIdx).trim(),
          rawBody: systemLine ? rest : rest.slice(colonIdx + 2),
          orderHint: rawEntries.length
        };
        continue;
      }
    }

    if (current) {
      current.rawBody += '\n' + line;
    }
  }
  if (current) rawEntries.push(current);

  if (rawEntries.length === 0) {
    throw new Error('Aucun message WhatsApp reconnu. Vérifiez que le fichier provient bien d’un export WhatsApp (.txt ou .zip).');
  }

  const dateFormat = detectDateOrder(rawEntries, options.dateOrder);

  const validEntries = [];
  for (const entry of rawEntries) {
    const date = buildDate(entry.dateParts, entry.timeParts, dateFormat);
    if (!date) continue;
    entry.date = date;
    validEntries.push(entry);
  }

  if (validEntries.length === 0) {
    throw new Error('Impossible de décoder les horodatages de cette conversation.');
  }

  // Stable chronological sort
  validEntries.sort((a, b) => a.date.getTime() - b.date.getTime() || a.orderHint - b.orderHint);

  const messages = validEntries.map((entry, idx) => {
    const enriched = enrichMessage(entry, mediaMap);
    enriched.index = idx;
    enriched.id = `msg-${idx}`;
    return enriched;
  });

  const participantSet = new Set();
  let botMessagesCount = 0;
  for (const m of messages) {
    if (m.isBot) {
      botMessagesCount++;
      continue;
    }
    if (!m.isSystem && m.author) participantSet.add(m.author);
  }

  const participants = Array.from(participantSet);
  const startDate = messages[0].date;
  const endDate = messages[messages.length - 1].date;
  const title =
    options.title ||
    (participants.length === 2
      ? `${participants[0]} & ${participants[1]}`
      : participants.length > 2
        ? `${participants.slice(0, 3).join(', ')}${participants.length > 3 ? ` +${participants.length - 3}` : ''}`
        : participants[0] || 'Conversation WhatsApp');

  return {
    messages,
    participants,
    mediaFiles: mediaMap,
    meta: {
      title,
      hasMediaFiles: mediaMap && mediaMap.size > 0,
      startDate,
      endDate,
      dateFormat,
      totalRawLines: lines.length,
      botMessagesCount
    }
  };
}
