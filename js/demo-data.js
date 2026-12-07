/**
 * demo-data.js — Rich offline French demo conversations with synthetic SVG image Blobs,
 * stickers, memes, and synthesized WAV voice notes so every feature works out-of-the-box.
 */

import { parseWhatsAppChat } from './parser.js';

function makeSvgBlobUrl(svgMarkup) {
  const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
  return { blob, url: URL.createObjectURL(blob), mime: 'image/svg+xml', size: blob.size };
}

function escXml(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function makeStickerSvg(emoji, label, bgA, bgB) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320" width="320" height="320">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bgA}"/><stop offset="100%" stop-color="${bgB}"/></linearGradient></defs>
    <rect x="16" y="16" width="288" height="288" rx="68" fill="url(#g)" stroke="#ffffff" stroke-width="8"/>
    <text x="160" y="176" text-anchor="middle" font-size="126">${emoji}</text>
    <rect x="44" y="226" width="232" height="52" rx="26" fill="#0a0a0a" fill-opacity="0.78"/>
    <text x="160" y="260" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="800" font-size="22" fill="#ffffff">${escXml(label)}</text>
  </svg>`;
}

function makePhotoSvg(title, sub, c1, c2, shape) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420" width="640" height="420">
    <defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient></defs>
    <rect width="640" height="420" rx="24" fill="url(#bg)"/>
    ${shape}
    <rect x="28" y="316" width="584" height="76" rx="18" fill="#090d12" fill-opacity="0.72"/>
    <text x="48" y="352" font-family="system-ui,sans-serif" font-weight="800" font-size="24" fill="#ffffff">${escXml(title)}</text>
    <text x="48" y="378" font-family="system-ui,sans-serif" font-weight="500" font-size="16" fill="#d1fae5">${escXml(sub)}</text>
  </svg>`;
}

function makeMemeSvg(topText, bottomText, emoji) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 540 420" width="540" height="420">
    <rect width="540" height="420" rx="20" fill="#18181b"/>
    <circle cx="270" cy="210" r="110" fill="#27272a"/>
    <text x="270" y="245" text-anchor="middle" font-size="112">${emoji}</text>
    <text x="270" y="54" text-anchor="middle" font-family="Impact,system-ui,sans-serif" font-weight="900" font-size="26" fill="#ffffff" letter-spacing="1">${escXml(topText)}</text>
    <text x="270" y="384" text-anchor="middle" font-family="Impact,system-ui,sans-serif" font-weight="900" font-size="26" fill="#facc15" letter-spacing="1">${escXml(bottomText)}</text>
  </svg>`;
}

function makeToneWavBlob(freqHz = 330, durationSec = 2.2) {
  const sampleRate = 8000;
  const numSamples = Math.floor(sampleRate * durationSec);
  const buffer = new ArrayBuffer(44 + numSamples);
  const view = new DataView(buffer);
  const writeStr = (off, s) => { for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i)); };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate, true);
  view.setUint16(32, 1, true);
  view.setUint16(34, 8, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples, true);

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const mod = Math.sin(2 * Math.PI * 3.5 * t);
    const wave = Math.sin(2 * Math.PI * (freqHz + mod * 55) * t) * Math.exp(-t * 0.45);
    view.setUint8(44 + i, Math.round(128 + wave * 42));
  }
  const blob = new Blob([buffer], { type: 'audio/wav' });
  return { blob, url: URL.createObjectURL(blob), mime: 'audio/wav', size: blob.size };
}

function fmtDate(d) {
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy}, ${hh}:${min}`;
}

function buildDuoLines() {
  const lines = [];
  const push = (d, author, body) => {
    lines.push(author ? `${fmtDate(d)} - ${author}: ${body}` : `${fmtDate(d)} - ${body}`);
  };
  const at = (y, m, day, h, min) => new Date(y, m - 1, day, h, min, 0);

  push(at(2025, 9, 2, 9, 10), null, 'Les messages et les appels sont chiffrés de bout en bout.');
  push(at(2025, 9, 2, 9, 12), 'Camille', 'Hello Léo ! Bien remis de la soirée d’hier ? 😅');
  push(at(2025, 9, 2, 9, 13), 'Léo', 'Salut !! Complètement KO mais ça valait tellement le coup mdrrr');
  push(at(2025, 9, 2, 9, 14), 'Léo', 'STK-CAFE-01.webp (fichier joint)');
  push(at(2025, 9, 2, 9, 15), 'Camille', 'Hahaha ce sticker me tue 😂 Tu prends un café où ce matin ?');
  push(at(2025, 9, 2, 9, 16), 'Léo', 'Au Mok à Bruxelles ! Regarde le latte art du barista 👇');
  push(at(2025, 9, 2, 9, 16), 'Léo', 'IMG-CAFE-BRUXELLES.png (fichier joint)\nLe meilleur matcha-espresso du quartier ☕✨');
  push(at(2025, 9, 2, 9, 18), 'Camille', 'Trop stylé !! Tu me gardes l’adresse pour samedi ?');
  push(at(2025, 9, 2, 9, 19), 'Léo', 'Carrément !');

  // Sept - Oct steady + meme bursts
  const septDays = [5, 7, 10, 12, 15, 19, 22, 26, 29];
  septDays.forEach((day, idx) => {
    push(at(2025, 9, day, 8 + (idx % 3), 25), 'Camille', idx % 2 === 0 ? `Bonjour ! Tu avances bien sur le projet aujourd’hui ? ☀️` : `J’ai pensé à toi en écoutant ce morceau https://open.spotify.com/track/demo${idx}`);
    push(at(2025, 9, day, 8 + (idx % 3), 28 + idx), 'Léo', idx % 2 === 0 ? `Yes ! J’ai bouclé les maquettes, regarde : MEME-PROD-${(idx % 3) + 1}.png (fichier joint)\nMoi quand le code compile du premier coup 😂` : `Incroyable le son 🔥 merci !`);
    if (idx % 3 === 0) {
      push(at(2025, 9, day, 22, 40), 'Léo', `Au fait, tu dors déjà ? J’ai trouvé un thread fou sur reddit.com/r/design`);
      push(at(2025, 9, day, 22, 43), 'Camille', `Pas encore ! Envoie-moi le lien, je lis ça avant de dormir 🌙`);
    }
  });

  // October 14-day consecutive streak!
  for (let d = 1; d <= 15; d++) {
    const starter = d % 3 === 0 ? 'Léo' : 'Camille';
    const other = starter === 'Camille' ? 'Léo' : 'Camille';
    push(at(2025, 10, d, 12, 15), starter, d === 8 ? 'AUD-VOCAL-CAMILLE.wav (fichier joint)' : `Point du midi jour ${d} : tu as testé le nouveau resto japonais près du parc ? 🍜`);
    push(at(2025, 10, d, 12, 17), other, d % 4 === 0 ? 'STK-VALIDÉ.webp (fichier joint)' : `Ouiii !! Les ramens étaient fous, il faut absolument qu’on y retourne ensemble.`);
    if (d === 5) {
      push(at(2025, 10, d, 19, 40), 'Camille', `J’ai pris le temps de tout noter pour notre week-end dans les Ardennes : d’abord on part tôt samedi matin avec les vélos, on passe par la vallée de la Semois, on s’arrête prendre des photos au belvédère puis on se pose au gîte près du feu de bois avec une bonne bière trappiste et des jeux de société. Qu’est-ce que tu en penses ? Est-ce que ça te va comme programme ou tu veux changer quelque chose ? 🌲🚲🔥`);
      push(at(2025, 10, d, 19, 42), 'Léo', 'PARFAIT !! Meilleur programme de l’année 🙌');
    }
  }

  // Record day + Continuous midnight session on Nov 14, 2025
  push(at(2025, 11, 14, 10, 5), 'Camille', 'Tu as vu la météo pour ce soir ? Il annonce des aurores boréales ! 🌌');
  push(at(2025, 11, 14, 10, 6), 'Léo', 'QUOI ?? Sérieux ?! On monte sur la colline à 22h !!');
  push(at(2025, 11, 14, 14, 20), 'Camille', 'IMG-ARDENNES-SUNSET.png (fichier joint)\nPetit rappel de notre dernier coucher de soleil là-bas 🌅');
  push(at(2025, 11, 14, 14, 21), 'Léo', 'Ce message a été supprimé.');
  push(at(2025, 11, 14, 14, 22), 'Léo', 'Oups mauvaise photo haha, je voulais envoyer ça : MEME-AURORE.png (fichier joint)\nMoi qui sors à 22h par 2 degrés 🥶😂');
  push(at(2025, 11, 14, 14, 23), 'Camille', 'Mdr prends un gros pull ! <Ce message a été modifié>');

  // Continuous 36-message night burst on Nov 14 (every 1-2 mins)
  const burstTopics = [
    ['Camille', 'On prend des thermos de chocolat chaud ? ☕'],
    ['Léo', 'Obligé ! J’ai aussi pris l’appareil photo et le trépied 📸'],
    ['Camille', 'Trop bonne idée ! Tu penses qu’on va vraiment les voir ?'],
    ['Léo', 'Apparemment le pic géomagnétique est à 23h15 !'],
    ['Léo', 'Attends je vérifie sur DFWMeteo 👀'],
    ['Léo', 'Ciel 100% dégagé sur toute la région !!'],
    ['Camille', 'NOOOON 🎉🎉'],
    ['Léo', 'Si si je te jure 😂'],
    ['Camille', 'Je prépare les plaids tout de suite'],
    ['Léo', 'Prends aussi la playlist chill sur Spotify !'],
    ['Camille', 'C’est déjà prêt : https://open.spotify.com/playlist/aurore-night'],
    ['Léo', 'Tu gères tellement ❤️'],
    ['Camille', 'À toute à l’heure ! Tu passes me chercher à 21h45 ?'],
    ['Léo', 'À 21h45 pile devant chez toi 🚗💨'],
    ['Camille', 'Ok !'],
    ['Léo', 'STK-VALIDÉ.webp (fichier joint)'],
    ['Camille', 'Haha tu ne lâches jamais ce sticker 💀'],
    ['Léo', 'Jamais ! C’est ma signature officielle'],
    ['Camille', 'On a déjà battu notre record de messages ce soir non ? 😂'],
    ['Léo', 'Clairement mdrrrr'],
    ['Camille', 'Bon je file mettre mes bottes, à tout de suite !'],
    ['Léo', 'J’arrive dans 5 minutes !'],
    ['Camille', 'Top 👍'],
    ['Léo', 'Je suis en bas !'],
    ['Camille', 'J’descends !'],
    ['Léo', 'IMG-AURORE-CIEL.png (fichier joint)\nLES VOILÀÀÀ 💚💜🌌'],
    ['Camille', 'C’EST MAGIQUE 😭😭😭 Merci pour cette soirée !!'],
    ['Léo', 'Inoubliable ❤️'],
    ['Camille', 'Rentrée bien au chaud, bonne nuit Léo ✨'],
    ['Léo', 'Bonne nuit Camille, fais de beaux rêves 🌙']
  ];
  burstTopics.forEach(([who, txt], i) => {
    const mins = 21 * 60 + 10 + i * 2;
    push(at(2025, 11, 14, Math.floor(mins / 60), mins % 60), who, txt);
  });

  // Longest pause: Nov 15 -> Nov 27 (12 days silent digital detox)
  push(at(2025, 11, 27, 18, 40), 'Camille', 'Coucou ! De retour après 12 jours de détox sans réseau en montagne 🏔️');
  push(at(2025, 11, 27, 18, 41), 'Léo', 'CAMILLE !! Tu nous as manqué ! Raconte tout !');
  push(at(2025, 11, 27, 18, 45), 'Camille', 'AUD-RETOUR-MONTAGNE.wav (fichier joint)');
  push(at(2025, 11, 27, 18, 48), 'Léo', 'Haha j’adore tes vocaux de 2 secondes 😂');

  // December - January - February - March 2026
  const winterDates = [
    [2025, 12, 4, 20, 10, 'Léo', 'Tu veux qu’on fasse quoi pour le Nouvel An ? 🎉'],
    [2025, 12, 4, 20, 14, 'Camille', 'SONDAGE : Où fête-t-on le 31 ? — Chalet / Bruxelles / Lisbonne'],
    [2025, 12, 12, 17, 30, 'Camille', 'On a validé le chalet ! Regarde https://www.youtube.com/watch?v=demoWinter'],
    [2025, 12, 12, 17, 35, 'Léo', 'Parfait ! J’apporte les jeux de société et la raclette 🧀'],
    [2025, 12, 24, 23, 55, 'Léo', 'Joyeux réveillon Camille ! 🎄✨'],
    [2025, 12, 25, 8, 5, 'Camille', 'Joyeux Noël Léo !! Profite bien de ta famille 🎁'],
    [2026, 1, 1, 0, 2, 'Camille', 'BONNE ANNÉE 2026 Léo !! Plein de projets fous 🥂✨'],
    [2026, 1, 1, 0, 3, 'Léo', 'Bonne année 2026 !! Santé et voyages à gogo 🥳'],
    [2026, 1, 14, 13, 12, 'Léo', 'MEME-JANVIER.png (fichier joint)\nQuand on regarde le compte en banque en janvier 😂'],
    [2026, 1, 14, 13, 15, 'Camille', 'Tellement vrai ptdrrr 😭'],
    [2026, 2, 3, 21, 50, 'Léo', 'Tu as maté le dernier épisode ? Zéro spoil mais la fin est dingue'],
    [2026, 2, 3, 21, 52, 'Camille', 'Oui !! J’en suis encore choquée 😱'],
    [2026, 2, 19, 9, 4, 'Camille', 'Petit café avant le boulot ? ☕'],
    [2026, 2, 19, 9, 6, 'Léo', 'Avec grand plaisir, j’arrive dans 10 min !'],
    [2026, 3, 5, 19, 12, 'Léo', 'Look ce qu’on a créé avec DFWConv 👇'],
    [2026, 3, 5, 19, 13, 'Camille', 'Trop hâte d’analyser nos stats complètes ! 💚']
  ];
  winterDates.forEach(([y, m, d, h, min, who, txt]) => push(at(y, m, d, h, min), who, txt));

  return lines.join('\n');
}

function buildGroupLines() {
  const lines = [];
  const push = (d, author, body) => {
    lines.push(author ? `${fmtDate(d)} - ${author}: ${body}` : `${fmtDate(d)} - ${body}`);
  };
  const at = (y, m, day, h, min) => new Date(y, m - 1, day, h, min, 0);

  push(at(2026, 1, 10, 18, 0), null, 'Inès a créé le groupe "Team Vendredi"');
  const script = [
    [1, 10, 18, 2, 'Inès', 'Hello la team ! On se fait quoi vendredi soir ? 🍕'],
    [1, 10, 18, 4, 'Mehdi', 'Partant pour un burger ou un bowling !'],
    [1, 10, 18, 5, 'Sacha', 'STK-VALIDÉ.webp (fichier joint)'],
    [1, 10, 18, 7, 'Inès', 'SONDAGE : Vendredi 20h ? — Bowling / Burgers / Escape Game'],
    [1, 10, 18, 9, 'Mehdi', 'MEME-PROD-1.png (fichier joint)\nMoi le vendredi à 17h01 😂'],
    [1, 16, 12, 20, 'Sacha', 'Les gars j’ai réservé pour 20h15, soyez à l’heure svp 😅'],
    [1, 16, 12, 22, 'Mehdi', 'Promis ! (j’aurai 5 min de retard max mdrrr)'],
    [1, 16, 12, 24, 'Inès', 'IMG-CAFE-BRUXELLES.png (fichier joint)\nEn attendant je prends un café ici ☕'],
    [1, 24, 21, 10, 'Mehdi', 'AUD-VOCAL-CAMILLE.wav (fichier joint)'],
    [1, 24, 21, 12, 'Sacha', 'Haha j’arrive avec la playlist https://open.spotify.com/playlist/friday'],
    [2, 2, 9, 30, 'Inès', 'Bon début de semaine tout le monde ! Force 💪'],
    [2, 2, 9, 35, 'Sacha', 'Merci Inès, bon courage à vous deux ✨'],
    [2, 2, 9, 40, 'Mehdi', 'Cafés à volonté aujourd’hui 😂']
  ];
  script.forEach(([m, d, h, min, who, txt]) => push(at(2026, m, d, h, min), who, txt));
  return lines.join('\n');
}

function buildDemoMediaMap() {
  const map = new Map();
  const add = (name, entry) => {
    map.set(name.toLowerCase(), { name, path: name, ...entry });
  };

  add('STK-CAFE-01.webp', makeSvgBlobUrl(makeStickerSvg('☕', 'MODE CAFÉ', '#10b981', '#047857')));
  add('STK-VALIDÉ.webp', makeSvgBlobUrl(makeStickerSvg('✅', 'VALIDÉ 100%', '#3b82f6', '#1d4ed8')));
  add('IMG-CAFE-BRUXELLES.png', makeSvgBlobUrl(makePhotoSvg('Mok Specialty Coffee', 'Bruxelles · Matcha & Latte Art', '#065f46', '#10b981', '<circle cx="480" cy="140" r="85" fill="#d1fae5" fill-opacity="0.22"/><circle cx="320" cy="180" r="110" fill="#ffffff" fill-opacity="0.14"/>')));
  add('IMG-ARDENNES-SUNSET.png', makeSvgBlobUrl(makePhotoSvg('Vallée de la Semois', 'Coucher de soleil · Ardennes', '#9a3412', '#f59e0b', '<circle cx="320" cy="155" r="78" fill="#fef08a" fill-opacity="0.85"/><path d="M0 280 L190 175 L380 265 L520 185 L640 270 V420 H0 Z" fill="#451a03" fill-opacity="0.55"/>')));
  add('IMG-AURORE-CIEL.png', makeSvgBlobUrl(makePhotoSvg('Aurores Boréales · 23h15', 'Observation directe · Ciel clair', '#020617', '#064e3b', '<path d="M0 180 Q180 60 360 150 T640 110 L640 260 Q420 220 220 270 T0 240 Z" fill="#34d399" fill-opacity="0.45"/><path d="M0 120 Q220 30 440 130 T640 80 L640 190 Q360 150 180 200 T0 170 Z" fill="#a855f7" fill-opacity="0.35"/>')));
  add('MEME-PROD-1.png', makeSvgBlobUrl(makeMemeSvg('QUAND LE CODE COMPILE', 'DU PREMIER COUP', '🤯')));
  add('MEME-PROD-2.png', makeSvgBlobUrl(makeMemeSvg('UN DERNIER MESSAGE', 'ET JE VAIS DORMIR (2H DU MAT)', '🦉')));
  add('MEME-PROD-3.png', makeSvgBlobUrl(makeMemeSvg('MOI EN ATTENDANT', 'SA RÉPONSE DEPUIS 4 MIN', '👀')));
  add('MEME-AURORE.png', makeSvgBlobUrl(makeMemeSvg('SORTIR À 22H PAR 2°C', 'POUR DES AURORES BORÉALES', '🥶')));
  add('MEME-JANVIER.png', makeSvgBlobUrl(makeMemeSvg('COMPTE EN BANQUE', 'LE 14 JANVIER', '🫠')));
  add('AUD-VOCAL-CAMILLE.wav', makeToneWavBlob(350, 2.0));
  add('AUD-RETOUR-MONTAGNE.wav', makeToneWavBlob(420, 2.4));

  return map;
}

/**
 * Create a complete parsed conversation ready for DFWConv analytics & chat viewer.
 * @param {'duo'|'group'} [variant='duo']
 */
export function createDemoConversation(variant = 'duo') {
  const mediaMap = buildDemoMediaMap();
  if (variant === 'group') {
    const raw = buildGroupLines();
    return parseWhatsAppChat(raw, mediaMap, { title: 'Team Vendredi (Démo)', dateOrder: 'DMY' });
  }
  const raw = buildDuoLines();
  return parseWhatsAppChat(raw, mediaMap, { title: 'Camille & Léo (Démo)', dateOrder: 'DMY' });
}
