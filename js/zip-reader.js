/**
 * zip-reader.js — Zero-dependency client-side ZIP extractor for WhatsApp exports.
 * Supports Stored (method 0) and Deflate (method 8 via native DecompressionStream).
 */

const SIG_EOCD = 0x06054b50;
const SIG_CD = 0x02014b50;
const SIG_LFH = 0x04034b50;

const MIME_BY_EXT = {
  txt: 'text/plain;charset=utf-8',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
  avif: 'image/avif',
  svg: 'image/svg+xml',
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm',
  '3gp': 'video/3gpp',
  opus: 'audio/ogg',
  ogg: 'audio/ogg',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  wav: 'audio/wav',
  amr: 'audio/amr',
  pdf: 'application/pdf',
  vcf: 'text/vcard',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  zip: 'application/zip'
};

function decodeName(bytes, isUtf8) {
  try {
    return new TextDecoder(isUtf8 ? 'utf-8' : 'latin1').decode(bytes);
  } catch {
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  }
}

export function guessMimeType(filename) {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  return MIME_BY_EXT[ext] || 'application/octet-stream';
}

export function normalizeMediaKey(name) {
  const base = String(name || '').split('/').pop().split('\\').pop();
  return base.normalize('NFC').trim().toLowerCase();
}

async function inflateRaw(compressedBytes) {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error("Votre navigateur ne supporte pas DecompressionStream('deflate-raw') pour décompresser ce ZIP.");
  }
  const stream = new Response(compressedBytes).body.pipeThrough(new DecompressionStream('deflate-raw'));
  const ab = await new Response(stream).arrayBuffer();
  return new Uint8Array(ab);
}

function findEocdOffset(view, length) {
  const minOffset = Math.max(0, length - 65557);
  for (let i = length - 22; i >= minOffset; i--) {
    if (view.getUint32(i, true) === SIG_EOCD) {
      return i;
    }
  }
  return -1;
}

/**
 * Extract WhatsApp chat text and attached media blobs from a ZIP File/ArrayBuffer.
 * @param {File|Blob|ArrayBuffer|Uint8Array} input
 * @returns {Promise<{chatText: string, chatFileName: string, mediaFiles: Map<string, object>, fileCount: number}>}
 */
export async function extractWhatsAppZip(input) {
  let buffer;
  if (input instanceof ArrayBuffer) {
    buffer = input;
  } else if (ArrayBuffer.isView(input)) {
    buffer = input.buffer.slice(input.byteOffset, input.byteOffset + input.byteLength);
  } else if (input && typeof input.arrayBuffer === 'function') {
    buffer = await input.arrayBuffer();
  } else {
    throw new Error('Entrée ZIP invalide.');
  }

  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const eocdOffset = findEocdOffset(view, bytes.length);
  if (eocdOffset === -1) {
    throw new Error('Archive ZIP invalide ou corrompue (EOCD introuvable).');
  }

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);

  if (cdOffset >= bytes.length) {
    throw new Error('Archive ZIP invalide (Central Directory hors limites).');
  }

  const txtCandidates = [];
  const mediaFiles = new Map();
  let ptr = cdOffset;
  let parsedEntries = 0;

  while (ptr + 46 <= bytes.length && parsedEntries < totalEntries) {
    const sig = view.getUint32(ptr, true);
    if (sig !== SIG_CD) break;

    const flags = view.getUint16(ptr + 8, true);
    const method = view.getUint16(ptr + 10, true);
    const compSize = view.getUint32(ptr + 20, true);
    const nameLen = view.getUint16(ptr + 28, true);
    const extraLen = view.getUint16(ptr + 30, true);
    const commentLen = view.getUint16(ptr + 32, true);
    const localOffset = view.getUint32(ptr + 42, true);

    const nameBytes = bytes.subarray(ptr + 46, ptr + 46 + nameLen);
    const rawPath = decodeName(nameBytes, (flags & 0x800) !== 0);
    ptr += 46 + nameLen + extraLen + commentLen;
    parsedEntries += 1;

    if (!rawPath || rawPath.endsWith('/')) continue;
    const baseName = rawPath.split('/').pop() || rawPath;
    if (rawPath.startsWith('__MACOSX/') || baseName.startsWith('._')) continue;

    if ((flags & 0x01) !== 0) {
      throw new Error('Ce fichier ZIP est chiffré par mot de passe. Exportez la conversation sans chiffrement.');
    }

    if (localOffset + 30 > bytes.length || view.getUint32(localOffset, true) !== SIG_LFH) {
      continue;
    }

    const lfNameLen = view.getUint16(localOffset + 26, true);
    const lfExtraLen = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + lfNameLen + lfExtraLen;
    const dataEnd = dataStart + compSize;
    if (dataEnd > bytes.length) continue;

    const compressed = bytes.subarray(dataStart, dataEnd);
    let data;
    if (method === 0) {
      data = compressed;
    } else if (method === 8) {
      data = await inflateRaw(compressed);
    } else {
      continue;
    }

    const lowerBase = baseName.normalize('NFC').toLowerCase();
    const lowerPath = rawPath.normalize('NFC').toLowerCase();

    if (lowerBase.endsWith('.txt')) {
      const text = new TextDecoder('utf-8', { fatal: false }).decode(data);
      txtCandidates.push({
        name: baseName,
        path: rawPath,
        text,
        score: (lowerBase === '_chat.txt' ? 1_000_000 : 0) + (lowerBase.includes('whatsapp') ? 500_000 : 0) + text.length
      });
    } else {
      const mime = guessMimeType(baseName);
      const blob = new Blob([data], { type: mime });
      const entry = {
        name: baseName,
        path: rawPath,
        blob,
        url: URL.createObjectURL(blob),
        mime,
        size: data.byteLength
      };
      mediaFiles.set(lowerBase, entry);
      if (lowerPath !== lowerBase) {
        mediaFiles.set(lowerPath, entry);
      }
    }
  }

  if (txtCandidates.length === 0) {
    throw new Error('Aucun fichier .txt de conversation WhatsApp trouvé dans cette archive ZIP.');
  }

  txtCandidates.sort((a, b) => b.score - a.score);
  const mainChat = txtCandidates[0];

  return {
    chatText: mainChat.text,
    chatFileName: mainChat.name,
    mediaFiles,
    fileCount: parsedEntries
  };
}
