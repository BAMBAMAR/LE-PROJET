/**
 * scripts/extract_press_headlines.js
 *
 * Pipeline OCR Haute Fidélité v3 pour les Unes de quotidiens sénégalais.
 * - Analyse TOUTES les Unes de revuedepresse/ référencées dans press.json (jusqu'à 50)
 * - Identifie plus de 35 quotidiens sénégalais par ISSN, site/email, slogan et bandeau supérieur
 * - Détecte de manière fiable les collages multi-journaux (ex: RP221) et les journaux sportifs
 * - Découpe les colonnes fusionnées par Tesseract et extrait la manchette principale propre
 * - Calcule un score de qualité OCR (ocrQuality 0–100) et le mot/verbe fort réel
 */

const fs = require('fs');
const path = require('path');
const { createWorker } = require('tesseract.js');

const PROJECT_DIR = path.resolve(__dirname, '..');
const PRESS_JSON_PATH = path.join(PROJECT_DIR, 'press.json');
const SECONDARY_PROJECT_DIR = path.resolve(PROJECT_DIR, '../PROJETBI-V2');

const KNOWN_PAPERS = [
  { name: "L'Observateur", issns: ['0851-8599', '0851 8599', '0851-859'], strongPatterns: [/\bl['’]?\s*observateur\b/i, /\blobservateur\b/i, /\bl['’]obs\b/i, /\bgfm\b/i], topPatterns: [/\bobs\b/i] },
  { name: "Le Soleil", issns: ['0850-0704', '0850 0704'], strongPatterns: [/\ble\s+soleil\b/i, /\blesoleil\.sn\b/i], topPatterns: [/\bsoleil\b/i] },
  { name: "Les Échos", issns: ['2517-8792', '2517 8792'], strongPatterns: [/\bles\s+[eé]chos\b/i], topPatterns: [/\b[eé]chos\b/i] },
  { name: "EnQuête", issns: ['2230-133x', '2230 133x', '2230-133'], strongPatterns: [/\benqu[eê]teplus\b/i, /\bquotidien\s+enqu[eê]te\b/i], topPatterns: [/\benqu[eê]te\b/i] },
  { name: "Walf Quotidien", issns: ['0850-721x', '0850 721x'], strongPatterns: [/\bwalf\s*quotidien\b/i, /\bwalfadjri\b/i, /\bwalfnet\b/i, /\bwalf-groupe\b/i], topPatterns: [/\bwalf/i] },
  { name: "Sud Quotidien", issns: ['0850-3060', '0850 3060'], strongPatterns: [/\bsud\s+quotidien\b/i, /\bsudonline\b/i], topPatterns: [/\bsud\b/i] },
  { name: "Libération", issns: ['0851-5360', '0851 5360'], strongPatterns: [/\blib[eé]ration\s+quotidien\b/i], topPatterns: [/\blib[eé]ration\b/i] },
  { name: "Source A", issns: ['2712-6242', '2712 6242'], strongPatterns: [/\bsource\s*a\b/i, /\bsourcea\b/i], topPatterns: [/\bsource\s*a\b/i] },
  { name: "Yoor-Yoor", issns: [], strongPatterns: [/\byoor[\s-]*yoor\b/i], topPatterns: [/\byoor\b/i] },
  { name: "Bés Bi", issns: [], strongPatterns: [/\bb[eé]s\s+bi\b/i, /\bbesbi\b/i, /\bb[eé]s\s+bi\s+le\s+jour\b/i], topPatterns: [/\bb[eé]s\s+bi\b/i] },
  { name: "L'As", issns: ['0851-9978', '0851 9978'], strongPatterns: [/\bl['’]as\s+quotidien\b/i, /\blasnews\b/i], topPatterns: [/(?:^|\s)l['’]as(?:\s|$)/i] },
  { name: "Tribune", issns: ['2230-1364', '0851-53'], strongPatterns: [/\bla\s+tribune\b/i, /\btribune\s+quotidien\b/i, /\bsatribune\b/i], topPatterns: [/\btribune\b/i] },
  { name: "Le Quotidien", issns: ['0851-7045', '0851 7045'], strongPatterns: [/\blequotidien\.sn\b/i], topPatterns: [/^le\s+quotidien\b/i] },
  { name: "Direct News", issns: [], strongPatterns: [/\bdirect\s+news\b/i, /\bdirectnews\b/i], topPatterns: [/\bdirect\s*news\b/i] },
  { name: "Rewmi Quotidien", issns: [], strongPatterns: [/\brewmi\s+quotidien\b/i, /\brewmi\.com\b/i], topPatterns: [/\brewmi\b/i] },
  { name: "L'Info", issns: [], strongPatterns: [/\bl['’]info\s+quotidien\b/i], topPatterns: [/\bl['’]?info\b/i] },
  { name: "Le Témoin", issns: ['0850-9018', '0850 9018'], strongPatterns: [/\ble\s+t[eé]moin\b/i, /\btemoin\s+quotidien\b/i], topPatterns: [/\bt[eé]moin\b/i] },
  { name: "Vox Populi", issns: [], strongPatterns: [/\bvox\s+populi\b/i, /\bvoxpopuli\b/i], topPatterns: [/\bvox\s+populi\b/i] },
  { name: "L'Évidence", issns: [], strongPatterns: [/\bl['’][eé]vidence\b/i], topPatterns: [/\b[eé]vidence\b/i] },
  { name: "Point Actu", issns: ['3084-061x', '2630-'], strongPatterns: [/\bpoint\s+actu\b/i, /\bpointactu\b/i, /information\s+juste\s+et\s+vraie/i], topPatterns: [/\bpoint\s+actu\b/i] },
  { name: "La Dépêche", issns: ['2730-6734', '2730 6734'], strongPatterns: [/\bla\s+d[eé]p[eê]che\b/i], topPatterns: [/\bd[eé]p[eê]che\b/i] },
  { name: "Quotidien Scoop", issns: ['3084-0910', '3084 0910'], strongPatterns: [/\bquotidien\s+scoop\b/i, /tvscoopnet/i], topPatterns: [/\bscoop\b/i] },
  { name: "Lii Quotidien", issns: ['2730-6590', '2730 6590'], strongPatterns: [/\blii\s+quotidien\b/i], topPatterns: [/\blii\b/i] },
  { name: "Grand Panel", issns: [], strongPatterns: [/\bgrand\s+panel\b/i], topPatterns: [/\bgrand\s+panel\b/i] },
  { name: "En-Relief", issns: ['2630-1075', '2630 1075'], strongPatterns: [/\ben[\s-]+relief\b/i], topPatterns: [/\brelief\b/i] },
  { name: "Le Républicain", issns: [], strongPatterns: [/\ble\s+r[eé]publicain\b/i], topPatterns: [/\br[eé]publicain\b/i] },
  { name: "Pop", issns: [], strongPatterns: [/\bpop\s+quotidien\b/i], topPatterns: [/^pop\b/i] },
  { name: "Révélation", issns: [], strongPatterns: [/\br[eé]v[eé]lation\s+quotidien\b/i], topPatterns: [/^r[eé]v[eé]lation\b/i] },
  { name: "Le Dakarois", issns: [], strongPatterns: [/\ble\s+dakarois\b/i], topPatterns: [/\bdakarois\b/i] },
  { name: "Kritik'", issns: [], strongPatterns: [/\bkritik\b/i, /\bcritik\b/i], topPatterns: [/\b[ck]ritik\b/i] },
  { name: "Exclusif", issns: [], strongPatterns: [/\bexclusif\.net\b/i], topPatterns: [/\bexclusif\b/i] },
  { name: "Le Verdict", issns: [], strongPatterns: [/\ble\s+verdict\b/i], topPatterns: [/\bverdict\b/i] },
  { name: "L'Informateur", issns: [], strongPatterns: [/\bl['’]informateur\b/i], topPatterns: [/\binformateur\b/i] },
  { name: "L'Indépendant", issns: [], strongPatterns: [/\bl['’]ind[eé]pendant\b/i], topPatterns: [/\bind[eé]pendant\b/i] },
  { name: "24 Heures", issns: [], strongPatterns: [/\bpour\s+lire\s+l['’]essentiel\b/i], topPatterns: [/\bminutes\b/i] },
  { name: "Le Point", issns: [], strongPatterns: [/\ble\s+point\s+quotidien\b/i], topPatterns: [/\ble\s+point\b/i] },
  { name: "L'Éveil", issns: [], strongPatterns: [/\bl['’][eé]veil\b/i], topPatterns: [/\b[eé]veil\b/i] },
  { name: "Subateel", issns: [], strongPatterns: [/\bsubateel\b/i], topPatterns: [/\bsubateel\b/i] },
  { name: "Le Peuple", issns: [], strongPatterns: [/\ble\s+peuple\s+quotidien\b/i], topPatterns: [/\bpeuple\b/i] },
  { name: "Le Parlement", issns: [], strongPatterns: [/\ble\s+parlement\b/i], topPatterns: [/\bparlement\b/i] },
  { name: "Le Mandat", issns: [], strongPatterns: [/\ble\s+mandat\s+quotidien\b/i], topPatterns: [/\ble\s+mandat\b/i] },
  { name: "Alerte Quotidien", issns: [], strongPatterns: [/\balerte\s+quotidien\b/i], topPatterns: [/\balerte\s+quotidien\b/i] },
  { name: "Record", isSport: true, issns: [], strongPatterns: [/\brecord\s+sport\b/i, /\bqu['’]arrive-t-il\s+[aà]\s+teungueth/i], topPatterns: [/^record\b/i] },
  { name: "Stade", isSport: true, issns: [], strongPatterns: [/\bstade\s+quotidien\b/i], topPatterns: [/^stade\b/i] },
  { name: "Point Actu Sport", isSport: true, issns: [], strongPatterns: [/\bpoint\s+actu\s+sport\b/i], topPatterns: [/\bpoint\s+actu\s+sport\b/i] },
  { name: "Rewmi Sports", isSport: true, issns: [], strongPatterns: [/\brewmi\s+sports?\b/i], topPatterns: [/\brewmi\s+sports?\b/i] },
  { name: "Tribune Sport", isSport: true, issns: [], strongPatterns: [/\btribune\s+sport\b/i], topPatterns: [/\btribune\s+sport\b/i] },
  { name: "Sunu Lamb", isSport: true, issns: [], strongPatterns: [/\bsunu\s*lamb\b/i], topPatterns: [/\bsunu\s*lamb\b/i] }
];

const SPORT_KEYWORDS = [
  'ligue 1', 'ligue 2', 'teungueth fc', 'guédiawaye fc', 'diambars', 'coupe du sénégal',
  'coupe de france', 'premier league', 'sunderland', 'liverpool', 'aston villa', 'real madrid',
  'barça', 'champions league', 'mercato', 'arène', 'lutte avec frappe', 'sunu lamb',
  'baye ndiaye', 'sa thiès', 'siteu', 'balla gaye', 'modou lô', 'point actu sport',
  'rewmi sports', 'tribune sport', 'record sport', '32es de finale', 'habib diarra'
];

const VERB_REGEX = /\b(PULVÉRISE|DÉCHIRE|HUMILIE|HUMILIÉ|PERSÉCUTÉ|DÉMYSTIFIE|TIENT TÊTE|ÉLECTRIQUE|RECADRE|POURCHASSE|PARALYSE|MENACE|EXIGE|ALERTE|CONVOQUE|CONVOQUÉ|DÉNONCE|DÉNONCENT|CLOUE|RÉVÈLE|MET EN GARDE|REJETTE|S'INSURGE|ATTAQUE|ACCUSE|BLOQUE|DÉFIE|CONDAMNE|ORDONNE|TRANCHE|RÉCLAME|FUSTIGE|DÉROUTE|BALAIE|COURT-CIRCUITE|DÉTRUIT|ACCABLE|TANCE|AFFRONTE|CHARGE|ÉPINGLÉ|CUISINÉ|CUISINE|SAISIT|SAISI|LIBÈRE|GRACIE|POINTÉ|TUMULTES|BRAS DE FER|TENSION|TENSIONS|CRISE|IMPASSE|FRACTURE|RUPTURE|CHOC|SCANDALE|RÉVÉLATIONS|EXPLOSIVES|BOMBE|URGENCES|CAUCHEMARDESQUE|AUDITIONNÉ|ENTENDU)\b/i;

function cleanToken(str) {
  return (str || '')
    .replace(/^[|«»"“”_~^=•*·<>\\[\]{}()+]+/, '')
    .replace(/[|«»"“”_~^=•*·<>\\[\]{}()+]+$/, '')
    .trim();
}

function cleanOcrLine(str) {
  if (!str) return '';
  return str
    .replace(/[|«»"“”_~^=\\[\]{}]+/g, ' ')
    .replace(/\s+([.,;:!?])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function isBoilerplate(line) {
  const lower = line.toLowerCase();
  if (line.length < 10) return true;
  if (/^n°\s*\d+/i.test(line)) return true;
  if (/\b(issn|fcfa|prix\s*:|tel\s*:|tél\s*:|email\s*:|e-mail|www\.|http|p\.\s*\d+|page\s*\d+|pages\s*\d)/i.test(lower)) return true;
  if (lower.includes('directeur de publication') || lower.includes('rédaction') || lower.includes('redaction')) return true;
  if (lower.includes('imprimerie') || lower.includes('annonceurs') || lower.includes('distributeurs') || lower.includes('bonne année')) return true;
  if (/^(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\s+\d{1,2}\s+(janvier|f[eé]vrier|mars|avril|mai|juin|juillet|ao[uû]t|septembre|octobre|novembre|d[eé]cembre)/i.test(line)) return true;
  if (/(.)\1{3,}/.test(line)) return true;
  return false;
}

function scoreTextReadability(line) {
  if (!line || line.length < 12) return 0;
  const words = line.split(/\s+/).filter(Boolean);
  if (words.length < 2) return 10;

  let validWords = 0;
  let gibberishCount = 0;
  let shortNoiseCount = 0;

  const vowels = /[aeiouyàâäéèêëîïôöùûüœæ]/i;
  const commonShort = new Set(['a', 'à', 'y', 'de', 'du', 'des', 'la', 'le', 'les', 'un', 'une', 'en', 'au', 'aux', 'et', 'ou', 'où', 'ce', 'se', 'sa', 'son', 'ses', 'ne', 'ni', 'si', 'on', 'il', 'je', 'tu', 'vs', '2h', 'an', 'pm', 'pr', 'sn', 'ter', 'fmi', 'pjf', 'lfr', 'csm', 'ige', 'ofnac']);

  for (const rawW of words) {
    const w = rawW.replace(/^['’\-.,;:!?]+|['’\-.,;:!?]+$/g, '');
    if (!w) { shortNoiseCount++; continue; }
    if (w.length > 22 && !w.includes('-')) { gibberishCount++; continue; }

    const alphaCount = (w.match(/[a-zA-ZÀ-ÿ]/g) || []).length;
    const digitCount = (w.match(/\d/g) || []).length;
    if (alphaCount === 0 && digitCount === 0) { shortNoiseCount++; continue; }

    if (digitCount > 0 && (alphaCount <= 2 || /^\d+[.,]?\d*%?$/.test(w))) {
      validWords++;
      continue;
    }

    const lower = w.toLowerCase();
    if (w.length <= 2) {
      if (commonShort.has(lower)) validWords++;
      else shortNoiseCount++;
      continue;
    }

    if (!vowels.test(w) && !commonShort.has(lower) && !/^(pds|apr|cnd|sncf|crtv|dge|dgid|bhs|cba|sonatel|senelec|pastef|ofnac|dnlt|acis|joj|puma)$/i.test(w)) {
      gibberishCount++;
      continue;
    }
    if (/[bcdfghjklmnpqrstvwxz]{5,}/i.test(w) || /[aeiouy]{4,}/i.test(w)) {
      gibberishCount++;
      continue;
    }
    if (/^[a-z]+[A-Z]+[a-z]+/.test(w)) {
      gibberishCount += 0.6;
      continue;
    }
    validWords++;
  }

  const total = words.length;
  const validRatio = validWords / total;
  const noiseRatio = (gibberishCount + shortNoiseCount) / total;

  let score = Math.round(validRatio * 100 - noiseRatio * 45);
  if (words.length >= 4 && words.length <= 16) score += 10;
  const weirdChars = (line.match(/[§£¤¥¦¨©ª¬®¯°±²³µ¶¹º¼½¾¿ÆŒ×ØÞß]/g) || []).length;
  score -= weirdChars * 15;
  return Math.max(0, Math.min(100, score));
}

function extractStructuredLines(ocrData) {
  const structured = [];
  let maxY = 1;
  let maxX = 1;

  const blocks = ocrData.blocks || [];
  for (const block of blocks) {
    for (const para of (block.paragraphs || [])) {
      for (const line of (para.lines || [])) {
        const bbox = line.bbox || { x0: 0, y0: 0, x1: 0, y1: 0 };
        if (bbox.y1 > maxY) maxY = bbox.y1;
        if (bbox.x1 > maxX) maxX = bbox.x1;

        const lineH = Math.max(1, bbox.y1 - bbox.y0);

        if (line.words && line.words.length > 0) {
          const goodWords = line.words.filter(w => (w.confidence || 0) >= 42 && cleanToken(w.text));
          if (!goodWords.length) continue;

          const segments = [[]];
          for (let i = 0; i < goodWords.length; i++) {
            const w = goodWords[i];
            if (i > 0) {
              const prev = goodWords[i - 1];
              const gap = (w.bbox?.x0 || 0) - (prev.bbox?.x1 || 0);
              if (gap > Math.max(45, lineH * 2.0)) {
                segments.push([]);
              }
            }
            segments[segments.length - 1].push(w);
          }

          for (const seg of segments) {
            const text = cleanOcrLine(seg.map(w => cleanToken(w.text)).join(' '));
            if (!text) continue;
            const avgConf = Math.round(seg.reduce((s, w) => s + (w.confidence || 0), 0) / seg.length);
            const sx0 = seg[0].bbox?.x0 ?? bbox.x0;
            const sx1 = seg[seg.length - 1].bbox?.x1 ?? bbox.x1;
            const sy0 = Math.min(...seg.map(w => w.bbox?.y0 ?? bbox.y0));
            const sy1 = Math.max(...seg.map(w => w.bbox?.y1 ?? bbox.y1));
            structured.push({
              text,
              rawText: seg.map(w => w.text).join(' ').trim(),
              conf: avgConf,
              h: Math.max(1, sy1 - sy0),
              w: Math.max(1, sx1 - sx0),
              x0: sx0, y0: sy0, x1: sx1, y1: sy1
            });
          }
        } else {
          const text = cleanOcrLine(line.text);
          if (!text) continue;
          structured.push({
            text,
            rawText: (line.text || '').trim(),
            conf: Math.round(line.confidence || 0),
            h: lineH,
            w: Math.max(1, bbox.x1 - bbox.x0),
            x0: bbox.x0, y0: bbox.y0, x1: bbox.x1, y1: bbox.y1
          });
        }
      }
    }
  }

  for (const l of structured) {
    l.relY = l.y0 / maxY;
    l.relH = l.h / maxY;
    l.relW = l.w / maxX;
  }

  return { lines: structured, imgW: maxX, imgH: maxY };
}

function analyzeOcrData(ocrData, fallbackPaper, opts = {}) {
  const rawText = ocrData.text || '';
  const { lines } = extractStructuredLines(ocrData);

  // 1. Détection de collage multi-journaux (ex: RP221.COM / Ma Revue de Presse)
  const fullLower = rawText.toLowerCase();
  const matchedStrongHits = new Set();
  const matchedAnyPaperHits = new Set();
  for (const p of KNOWN_PAPERS) {
    const issnHit = (p.issns || []).some(id => fullLower.includes(id));
    const strongHit = (p.strongPatterns || []).some(rx => rx.test(rawText));
    const topHit = (p.topPatterns || []).some(rx => rx.test(rawText));
    if (issnHit || strongHit) matchedStrongHits.add(p.name);
    if (issnHit || strongHit || topHit) matchedAnyPaperHits.add(p.name);
  }
  const isCollage =
    /rp\s*221|221\s*\.\s*com|ma\s+revue\s+de\s+presse/i.test(rawText) ||
    matchedStrongHits.size >= 3 ||
    matchedAnyPaperHits.size >= 5 ||
    (opts.index === 0 && opts.totalCount > 15 && (matchedStrongHits.size >= 2 || /sport.*record|teungueth.*ofnac/is.test(rawText)));

  if (isCollage) {
    return {
      paper: 'Revue Kiosque (Collage)',
      headline: '',
      verb: '',
      ocrQuality: 0,
      isCollage: true,
      isSport: false
    };
  }

  // 2. Identification précise du journal (ISSN > Bandeau top 30% > Pattern fort)
  let detectedPaper = (fallbackPaper && fallbackPaper !== 'Quotidien' && fallbackPaper !== 'Revue Kiosque (Collage)')
    ? fallbackPaper
    : 'Quotidien';
  let isSportPaper = false;

  const topZoneText = lines
    .filter(l => l.relY <= 0.30)
    .map(l => l.rawText)
    .join('\n');

  let foundPaper = null;
  for (const p of KNOWN_PAPERS) {
    if ((p.issns || []).some(id => fullLower.includes(id))) {
      foundPaper = p;
      break;
    }
  }
  if (!foundPaper) {
    for (const p of KNOWN_PAPERS) {
      if ((p.strongPatterns || []).some(rx => rx.test(topZoneText)) ||
          (p.topPatterns || []).some(rx => rx.test(topZoneText))) {
        foundPaper = p;
        break;
      }
    }
  }
  if (!foundPaper) {
    for (const p of KNOWN_PAPERS) {
      if ((p.strongPatterns || []).some(rx => rx.test(rawText))) {
        foundPaper = p;
        break;
      }
    }
  }

  if (foundPaper) {
    detectedPaper = foundPaper.name;
    if (foundPaper.isSport) isSportPaper = true;
  }

  const sportHits = SPORT_KEYWORDS.filter(k => fullLower.includes(k)).length;
  if (sportHits >= 2) isSportPaper = true;

  // 3. Scoring des lignes candidates pour la manchette principale
  const candidates = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (isBoilerplate(l.text)) continue;

    const readability = scoreTextReadability(l.text);
    if (readability < 45 || l.conf < 42) continue;
    if (detectedPaper !== 'Quotidien' && l.text.toLowerCase().trim() === detectedPaper.toLowerCase()) continue;

    let score = readability * 0.55 + l.conf * 0.30;
    if (l.relY >= 0.14 && l.relY <= 0.72) score += 18;
    else if (l.relY < 0.10) score -= 12;

    score += Math.min(35, l.relH * 450);

    const startsLower = /^[a-zàâäéèêëîïôöùûü]/.test(l.text);
    if (startsLower) score -= 28;

    const isUpper = l.text === l.text.toUpperCase() && /[A-ZÀ-Ý]{4,}/.test(l.text);
    if (isUpper && l.text.length >= 16) score += 16;

    const vMatch = l.text.match(VERB_REGEX);
    if (vMatch) score += 16;
    if (l.text.length < 18) score -= 18;

    candidates.push({
      idx: i,
      line: l,
      readability,
      verb: vMatch ? vMatch[0].toUpperCase() : '',
      score
    });
  }

  candidates.sort((a, b) => b.score - a.score);

  let headlineCandidate = '';
  let detectedVerb = '';
  let qualityScore = 0;

  if (candidates.length > 0) {
    const best = candidates[0];
    qualityScore = Math.round(Math.min(100, (best.readability * 0.6 + best.line.conf * 0.4)));
    detectedVerb = best.verb;

    const mergedParts = [best.line.text];
    const nextLine = lines[best.idx + 1];
    if (nextLine && !isBoilerplate(nextLine.text)) {
      const gapY = nextLine.y0 - best.line.y1;
      const heightRatio = nextLine.h / Math.max(1, best.line.h);
      const nextRead = scoreTextReadability(nextLine.text);
      if (
        gapY >= -10 &&
        gapY <= best.line.h * 1.15 &&
        heightRatio >= 0.65 &&
        heightRatio <= 1.45 &&
        nextRead >= 50 &&
        nextLine.conf >= 50 &&
        (best.line.text.length + nextLine.text.length) <= 118
      ) {
        mergedParts.push(nextLine.text);
        if (!detectedVerb) {
          const nv = nextLine.text.match(VERB_REGEX);
          if (nv) detectedVerb = nv[0].toUpperCase();
        }
      }
    }
    headlineCandidate = mergedParts.join(' ');
  } else {
    const rawLines = rawText.split(/\r?\n/).map(cleanOcrLine).filter(l => !isBoilerplate(l));
    const scoredRaw = rawLines
      .map(l => ({ text: l, q: scoreTextReadability(l) }))
      .filter(x => x.q >= 45)
      .sort((a, b) => b.q - a.q);
    if (scoredRaw.length > 0) {
      headlineCandidate = scoredRaw[0].text;
      qualityScore = scoredRaw[0].q;
      const vMatch = headlineCandidate.match(VERB_REGEX);
      if (vMatch) detectedVerb = vMatch[0].toUpperCase();
    }
  }

  headlineCandidate = headlineCandidate
    .replace(/^[-–—•*:\s]+/, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (headlineCandidate.length > 120) {
    headlineCandidate = headlineCandidate.substring(0, 117).replace(/\s+\S*$/, '') + '…';
  }

  return {
    paper: detectedPaper,
    headline: headlineCandidate,
    verb: detectedVerb || '',
    ocrQuality: qualityScore,
    isCollage: false,
    isSport: isSportPaper
  };
}

function analyzeOcrText(rawText, fallbackPaper) {
  return analyzeOcrData({ text: rawText, blocks: [] }, fallbackPaper);
}

async function extractPressHeadlines(options = {}) {
  const limit = options.limit || 50;
  console.log(`\n======================================================`);
  console.log(`🔍 PIPELINE OCR KIOSQUE PROJETBI v3 (35+ Quotidiens)`);
  console.log(`======================================================`);

  if (!fs.existsSync(PRESS_JSON_PATH)) {
    console.error(`❌ Fichier press.json introuvable à : ${PRESS_JSON_PATH}`);
    return;
  }

  const pressData = JSON.parse(fs.readFileSync(PRESS_JSON_PATH, 'utf8'));
  const papers = pressData.press || [];
  if (!papers.length) {
    console.log('⚠️ Aucune une trouvée dans press.json.');
    return;
  }

  const totalToProcess = Math.min(papers.length, limit);
  console.log(`📋 ${papers.length} une(s) référencée(s) — traitement de ${totalToProcess} Unes...`);

  const worker = await createWorker('fra');
  let processedCount = 0;
  let cleanCount = 0;

  for (let i = 0; i < totalToProcess; i++) {
    const item = papers[i];
    const imageRelPath = item.image || '';
    const imageFullPath = path.join(PROJECT_DIR, imageRelPath);

    if (!fs.existsSync(imageFullPath)) continue;

    try {
      process.stdout.write(`  ⏳ [${i + 1}/${totalToProcess}] ${path.basename(imageRelPath)}... `);
      const ret = await worker.recognize(imageFullPath, {}, { blocks: true });
      const ocrResult = analyzeOcrData(ret.data, 'Quotidien', { index: i, totalCount: papers.length });

      item.title = ocrResult.paper;
      item.headline = ocrResult.headline;
      item.verb = ocrResult.verb || '';
      item.ocrQuality = ocrResult.ocrQuality;
      item.isCollage = ocrResult.isCollage;
      item.isSport = ocrResult.isSport;

      if (ocrResult.isCollage) {
        console.log(`🧩 COLLAGE`);
      } else if (ocrResult.isSport) {
        console.log(`⚽ ${ocrResult.paper} [SPORT]`);
      } else {
        console.log(`✅ ${ocrResult.paper} [Q:${ocrResult.ocrQuality}%] — « ${(ocrResult.headline || '').substring(0, 72)} »`);
        if (ocrResult.ocrQuality >= 55) cleanCount++;
      }
      processedCount++;
    } catch (err) {
      console.log(`❌ ${err.message}`);
    }
  }

  await worker.terminate();

  pressData.last_ocr_update = new Date().toISOString();
  fs.writeFileSync(PRESS_JSON_PATH, JSON.stringify(pressData, null, 2), 'utf8');
  console.log(`\n💾 ${processedCount} une(s) traitée(s) (${cleanCount} propres) dans press.json !`);

  if (fs.existsSync(SECONDARY_PROJECT_DIR)) {
    try {
      fs.writeFileSync(path.join(SECONDARY_PROJECT_DIR, 'press.json'), JSON.stringify(pressData, null, 2), 'utf8');
    } catch (e) {}
  }

  return pressData;
}

if (require.main === module) {
  const limitArg = parseInt(process.argv[2], 10);
  extractPressHeadlines({ limit: isNaN(limitArg) ? 50 : limitArg });
}

module.exports = { extractPressHeadlines, analyzeOcrText, analyzeOcrData, scoreTextReadability };
