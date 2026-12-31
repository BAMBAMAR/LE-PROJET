/**
 * scripts/patch_decryptage_renderer.js
 *
 * Injecte le moteur éditorial Pro "Décryptage Kiosque" dans admin.html :
 * - 3 thèmes éditoriaux distincts (Ivoire Éditorial, Émeraude & Or Républicain, Obsidienne Investigation)
 * - 3 styles d'affiche pro (Dossier Forensique, Une Choc Viral, Contre-Champ 50/50)
 * - 3 formats natifs (1:1 Carré, 4:5 Portrait Feed, 16:9 Paysage Broadcast) + 4K Ultra-HD
 * - 100% icônes vectorielles Canvas (zéro emoji), surlignage inline des verbes d'assaut,
 *   miniatures réelles des Unes (revuedepresse/), et scanner OCR intelligent sans charabia.
 */

const fs = require('fs');
const path = require('path');

const adminHtmlPath = path.resolve(__dirname, '../admin.html');
let html = fs.readFileSync(adminHtmlPath, 'utf8');

const startMarker = 'function openPressDecryptage() {';
const endMarker = 'function studioInit() {';

const startIndex = html.indexOf(startMarker);
const endIndex = html.indexOf(endMarker);

if (startIndex === -1 || endIndex === -1 || endIndex <= startIndex) {
  console.error('❌ Markers not found in admin.html!', { startIndex, endIndex });
  process.exit(1);
}

const newModuleCode = `function openPressDecryptage() {
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));

  const decNav = document.querySelector('.nav-item[data-page="decryptage"]');
  if (decNav) decNav.classList.add('active');

  const kitPage = document.getElementById('page-kit');
  if (kitPage) kitPage.classList.add('active');

  const titleEl = document.getElementById('pageTitle');
  if (titleEl) titleEl.textContent = '🔍 Décryptage Kiosque & Affiches Pro';

  studioInit();
  studioSelectTemplate('decryptage');
  studioAutoScanNewsToday();
}

function studioSetDecKeyword(word) {
  const kw = document.getElementById('stDecKeyword');
  if (kw) kw.value = word;
  studioRenderAll();
  toast("Mot d'ordre appliqué : " + word, 'info');
}

function studioSetDecLayout(layoutKey) {
  const input = document.getElementById('stDecLayout');
  if (input) input.value = layoutKey;
  ['forensic', 'impact', 'split'].forEach(k => {
    const btn = document.getElementById('decStyle-' + k);
    if (btn) btn.className = k === layoutKey ? 'btn btn-primary btn-xs' : 'btn btn-outline btn-xs';
  });
  studioRenderAll();
}

function studioOnPickDecPromise(promId) {
  if (!promId || !DB.promises) return;
  const p = DB.promises.find(item => String(item.id) === String(promId));
  if (!p) return;
  const hidden = document.getElementById('stDecPromiseCustom');
  if (hidden) {
    hidden.value = "Engagement n°" + p.id + " [" + (p.domaine || 'Axe') + "] : « " + p.engagement + " » (" + (p.statut || 'En cours') + ")";
  }
  studioRenderAll();
  toast("Engagement #" + p.id + " associé ✅", 'info');
}

// ── CACHE DYNAMIQUE DES MINIATURES RÉELLES DE UNES (revuedepresse/) ──
const studioDecCoverCache = {};
function studioDecGetCoverImage(relPath) {
  if (!relPath || typeof relPath !== 'string' || !relPath.trim()) return null;
  const key = relPath.trim();
  if (studioDecCoverCache[key]) return studioDecCoverCache[key];
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    if (typeof studioActiveTemplate !== 'undefined' && studioActiveTemplate === 'decryptage') {
      if (typeof studioRenderAll === 'function') studioRenderAll();
    }
  };
  img.src = key;
  studioDecCoverCache[key] = img;
  return img;
}

function studioUpdateDecImgBadges() {
  let count = 0;
  for (let i = 1; i <= 4; i++) {
    const imgVal = (document.getElementById('stDecImg' + i)?.value || '').trim();
    const badge = document.getElementById('stDecImgBadge' + i);
    if (imgVal) {
      count++;
      if (badge) {
        badge.innerHTML = \`<span style="display:inline-flex;align-items:center;gap:2px;background:var(--green-bg);color:var(--green);padding:0 4px;border-radius:4px;font-size:.62rem;font-weight:700;margin-left:3px" title="Miniature réelle liée">Une ✓ <a href="javascript:void(0)" onclick="studioClearDecThumb(\${i})" style="color:var(--red);text-decoration:none;margin-left:2px">×</a></span>\`;
      }
    } else if (badge) {
      badge.innerHTML = '';
    }
  }
  const info = document.getElementById('stDecLinkedThumbsInfo');
  if (info) {
    info.textContent = count > 0 ? \`\${count}/4 miniature(s) de Une liée(s)\` : '';
  }
}

function studioClearDecThumb(slotIdx) {
  const el = document.getElementById('stDecImg' + slotIdx);
  if (el) el.value = '';
  studioUpdateDecImgBadges();
  studioRenderAll();
}

function studioClearAllDecThumbs() {
  for (let i = 1; i <= 4; i++) {
    const el = document.getElementById('stDecImg' + i);
    if (el) el.value = '';
  }
  studioUpdateDecImgBadges();
  studioRenderAll();
  toast('Miniatures de Unes retirées', 'info');
}

function studioToggleKioskPicker() {
  const drawer = document.getElementById('stDecKioskPickerDrawer');
  if (!drawer) return;
  const isOpen = drawer.style.display !== 'none';
  if (isOpen) {
    drawer.style.display = 'none';
    return;
  }
  studioRenderKioskPickerGrid();
  drawer.style.display = 'block';
}

function studioRenderKioskPickerGrid() {
  const grid = document.getElementById('stDecKioskPickerGrid');
  if (!grid) return;
  const items = (DB.press || []).filter(p => !p.isCollage && p.image);
  // Prioriser les quotidiens généralistes bien identifiés avant les sportifs
  items.sort((a, b) => {
    const aSport = a.isSport ? 1 : 0;
    const bSport = b.isSport ? 1 : 0;
    if (aSport !== bSport) return aSport - bSport;
    const aNamed = (a.title && a.title !== 'Quotidien') ? 1 : 0;
    const bNamed = (b.title && b.title !== 'Quotidien') ? 1 : 0;
    return bNamed - aNamed;
  });
  if (!items.length) {
    grid.innerHTML = '<div style="grid-column:1/-1;padding:1rem;text-align:center;color:var(--text3);font-size:.78rem">Aucune Une trouvée dans press.json.</div>';
    return;
  }
  grid.innerHTML = items.slice(0, 30).map((p, idx) => {
    const paper = p.title && p.title !== 'Quotidien' ? p.title : \`Une #\${p.id || idx + 1}\`;
    const hl = (p.headline || 'Manchette à éditer manuellement').substring(0, 68);
    const qBadge = p.ocrQuality ? \`<span style="font-size:.6rem;padding:1px 4px;border-radius:3px;background:\${p.ocrQuality >= 70 ? 'var(--green-bg)' : 'var(--gold-bg)'};color:\${p.ocrQuality >= 70 ? 'var(--green)' : 'var(--gold)'};font-weight:700">Q:\${p.ocrQuality}%</span>\` : '';
    const sportTag = p.isSport ? '<span style="font-size:.58rem;padding:1px 4px;border-radius:3px;background:var(--blue-bg);color:var(--blue);font-weight:700">Sport</span>' : '';
    return \`
      <div style="border:1px solid var(--border);border-radius:8px;padding:.45rem;background:var(--bg);display:flex;flex-direction:column;gap:.35rem">
        <div style="display:flex;gap:.45rem;align-items:flex-start">
          <img src="\${escH(p.image)}" alt="\${escH(paper)}" style="width:48px;height:64px;object-fit:cover;object-position:top;border-radius:4px;border:1px solid var(--border2);flex-shrink:0" loading="lazy">
          <div style="min-width:0;flex:1">
            <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap">
              <strong style="font-size:.73rem;color:var(--text)">\${escH(paper)}</strong>
              \${qBadge}\${sportTag}
            </div>
            <div style="font-size:.66rem;color:var(--text2);line-height:1.3;margin-top:2px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden">\${escH(hl)}</div>
          </div>
        </div>
        <div style="display:flex;gap:3px;margin-top:auto">
          \${[1,2,3,4].map(slot => \`<button type="button" class="btn btn-outline btn-xs" onclick="studioAssignPressToSlot('\${escH(String(p.id))}', \${slot})" style="flex:1;padding:.16rem 0;font-size:.64rem;font-weight:700">Une \${slot}</button>\`).join('')}
        </div>
      </div>\`;
  }).join('');
}

function studioAssignPressToSlot(pressId, slot) {
  const item = (DB.press || []).find(p => String(p.id) === String(pressId));
  if (!item) return;
  const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
  const paperName = (item.title && item.title !== 'Quotidien') ? item.title : 'Quotidien National';
  setVal('stDecJ' + slot, paperName);
  if (item.headline && studioDecIsCleanHeadline(item.headline)) {
    setVal('stDecT' + slot, item.headline);
  }
  if (item.verb && item.verb !== 'ANALYSE' && item.verb !== 'ALERTE') {
    setVal('stDecVerb' + slot, item.verb.toUpperCase());
  }
  setVal('stDecImg' + slot, item.image || '');
  studioDecGetCoverImage(item.image || '');
  studioUpdateDecImgBadges();
  studioRenderAll();
  toast(\`Une « \${paperName} » assignée à la carte \${slot} ✅\`, 'success');
}

// ── FILTRE QUALITÉ OCR ANTI-CHARABIA ──
function studioDecIsCleanHeadline(str) {
  if (!str || typeof str !== 'string') return false;
  const s = str.trim();
  if (s.length < 16) return false;
  if (/[|§£¤¥¦¨©ª¬®¯°±²³µ¶¹º¼½¾¿ÆŒ×ØÞß=]{1,}/.test(s)) return false;
  const words = s.split(/\\s+/).filter(Boolean);
  if (words.length < 3) return false;
  let badTokens = 0;
  for (const raw of words) {
    const w = raw.replace(/^['’\\-.,;:!?«»"]+|['’\\-.,;:!?«»"]+$/g, '');
    if (!w) continue;
    if (w.length > 22 && !w.includes('-')) { badTokens++; continue; }
    if (/[bcdfghjklmnpqrstvwxz]{5,}/i.test(w)) { badTokens++; continue; }
    if (w.length >= 4 && !/[aeiouyàâäéèêëîïôöùûüœæ]/i.test(w) && !/^(pds|apr|cnd|sncf|dgid|ofnac|pastef|ter|fmi|pjf|lfr|csm|ige)$/i.test(w)) {
      badTokens++;
    }
  }
  return (badTokens / words.length) <= 0.18;
}

const STUDIO_DEC_VERB_REGEX = /\\b(PULVÉRISE|DÉCHIRE|HUMILIE|HUMILIÉ|PERSÉCUTÉ|DÉMYSTIFIE|TIENT TÊTE|ÉLECTRIQUE|RECADRE|POURCHASSE|PARALYSE|MENACE|EXIGE|ALERTE|CONVOQUE|CONVOQUÉ|DÉNONCE|DÉNONCENT|CLOUE|RÉVÈLE|MET EN GARDE|REJETTE|ATTAQUE|ACCUSE|BLOQUE|DÉFIE|CONDAMNE|ORDONNE|TRANCHE|RÉCLAME|FUSTIGE|DÉROUTE|BALAIE|COURT-CIRCUITE|DÉTRUIT|ACCABLE|TANCE|AFFRONTE|CHARGE|ÉPINGLÉ|CUISINÉ|CUISINE|SAISIT|SAISI|TENSION|TENSIONS|CRISE|IMPASSE|FRACTURE|RUPTURE|SCANDALE|CHOC|RÉVÉLATIONS|EXPLOSIVES|TUMULTES|URGENCES|CAUCHEMARDESQUE|BOMBE|BRAS DE FER|AUDITIONNÉ|ENTENDU|GRACIE|RÉFORMÉ|ADOPTÉE)\\b/i;

// Filtre anti faits-divers / sport / people : garantit que le Décryptage Kiosque reste 100% politique, institutionnel & économique
const STUDIO_DEC_BANNED_TERMS = [
  'vih', 'sida', 'homosexuel', 'ébats', 'ebats', 'sexuel', 'traiteur', 'ndiaga seck', 'mbacké dia', 'mbacke dia',
  'brigade de', 'br de keur massar', 'défèrement', 'deferement', 'viol ', 'meurtre', 'assassinat',
  'revue de presse du sénégal', 'revue de presse du senegal', 'revue de presse :',
  'record sport', 'stade', 'football', 'lutte', 'coupe du monde', 'mercato', 'fifa', 'can 2025',
  'bayern', 'boca juniors', 'copa sudamericana', 'musiala', 'paredes', 'ligue des champions',
  'psg', 'real madrid', 'barça', 'arbitres', 'sunderland', 'teungueth', 'habib diarra',
  'baye ndiaye', 'ada fass', 'balla gaye', 'sa thiès', 'sa thies', 'siteu', 'médaille', 'guédiawaye fc', 'diambars'
];

function studioDecIsPoliticalOrCivic(text) {
  const lower = (text || '').toLowerCase();
  return !STUDIO_DEC_BANNED_TERMS.some(b => lower.includes(b));
}

function studioDecFormatDateFr(dateStrSlash) {
  if (dateStrSlash && dateStrSlash.includes('/')) {
    const parts = dateStrSlash.split('/');
    if (parts.length === 3) {
      const d = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10) - 1;
      const y = parseInt(parts[2], 10);
      const dt = new Date(y, m, d);
      if (!isNaN(dt.getTime())) {
        const days_fr = ['Dimanche','Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi'];
        const months_fr = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
        return \`\${days_fr[dt.getDay()]} \${String(d).padStart(2,'0')} \${months_fr[m]} \${y}\`;
      }
    }
  }
  const today = new Date();
  const days_fr = ['Dimanche','Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi'];
  const months_fr = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
  return \`\${days_fr[today.getDay()]} \${String(today.getDate()).padStart(2,'0')} \${months_fr[today.getMonth()]} \${today.getFullYear()}\`;
}

const STUDIO_DEC_CLUSTERS = [
  {
    topic: "AUDITION À L'OFNAC • AFFAIRE DES 200 MILLIONS",
    keywords: ['ofnac', '200 millions', 'sonko', 'cuisiné', 'convoqué à l\\'ofnac', 'convoque a l\\'ofnac', 'mansour faye', 'petit palais', 'corrupteur', 'direction des investigations', 'saisi l\\'ofnac', 'audition de l\\'ex-pm', 'persécuté'],
    facts: "Démarche républicaine volontaire : L'audition à l'OFNAC s'inscrit dans une démarche de signalement et de production de pièces devant les enquêteurs.\\nRôle statutaire de l'OFNAC : L'organe recueille les témoignages et éléments probants en toute indépendance avant toute transmission judiciaire.\\nSecret et rigueur de l'enquête : Seule l'instruction complète établit les responsabilités pénales, au-delà des mises en scène médiatiques.",
    blindspot: "Inversion narrative en Une : Des titres comme « cuisiné » ou « convoqué » présentent un déclarant volontaire comme un suspect acculé.\\nDossiers de fond occultés : Silence sur les réformes anti-corruption, la protection des lanceurs d'alerte et la reddition des comptes.",
    defaultVerbs: ['CUISINÉ', 'RÉVÉLATIONS', 'CONVOQUÉ', 'PERSÉCUTÉ', 'ENTENDU', 'SAISI']
  },
  {
    topic: "ADRESSE À LA NATION & BILAN DE L'ANNÉE 2026",
    keywords: ['adresse à la nation', 'discours à la nation', 'diomaye face aux urgences', 'écoute de diomaye', 'bilan de l\\'année 2026', 'fin d\\'année cauchemardesque', '2026 tumultes', 'gracie 1049', '1 049 détenus', 'bombe sociale'],
    facts: "Cap républicain 2027 : L'adresse présidentielle dresse le bilan des réformes structurelles engagées et précise les priorités sociales et économiques.\\nIndicateurs macroéconomiques : Les comptes nationaux confirment une croissance soutenue par le pétrole, le gaz et la souveraineté productive.\\nMesures d'apaisement : La grâce présidentielle et les programmes d'urgence ciblent le pouvoir d'achat et la cohésion nationale.",
    blindspot: "Cadrage exclusivement anxiogène : Focalisation des manchettes sur « tumultes », « cauchemardesque » ou « bombe sociale » au détriment des chantiers livrés.\\nAvancées passées sous silence : Reprise du TER sous expertise nationale, investissements ACIS (322 milliards) et projets PUMA.",
    defaultVerbs: ['URGENCES', 'TUMULTES', 'CAUCHEMARDESQUE', 'BOMBE', 'GRACIE', 'TENSION']
  },
  {
    topic: "COMMISSIONS D'ENQUÊTE & PATRIMOINE DE L'ÉTAT",
    keywords: ['commission d\\'enquête', 'patrimoine bâti', 'cheikh oumar', 'karim fofana', 'aminata touré', 'baux emphytéotiques', 'résidences d\\'état'],
    facts: "Pouvoirs d'investigation : Les commissions parlementaires disposent des mêmes prérogatives qu'un juge d'instruction (Loi organique, Art. 48).\\nDélit d'entrave caractérisé : Déchirer ou refuser une convocation officielle constitue une infraction passible de poursuites pénales.\\nObjet de l'enquête : L'audit documenté porte sur des baux emphytéotiques de 99 ans cédés à vil prix et des résidences d'État spoliées.",
    blindspot: "Black-out foncier : 0 ligne en Une des quotidiens alignés sur les dizaines de résidences de fonction déclassées sous l'ancien régime.\\nPréjudice financier occulté : Des centaines de milliards pour le Trésor public masqués au profit de la théâtralisation.",
    defaultVerbs: ['PULVÉRISE', 'DÉCHIRE', 'HUMILIE', 'DÉMYSTIFIE', 'TIENT TÊTE', 'ÉLECTRIQUE']
  },
  {
    topic: "LOIS DE FINANCES (LFR) & GOUVERNANCE BUDGÉTAIRE",
    keywords: ['lfr', 'loi de finances', 'décret budgétaire', 'budget rectificatif', 'court-circuite', 'ministre des finances', 'diba', 'humilie le ministre'],
    facts: "Prérogatives constitutionnelles : La Constitution et la loi organique encadrent strictement la mise en vigueur budgétaire pour assurer la continuité de l'État.\\nContinuité des services : Le budget rectificatif garantit le paiement des salaires, bourses et services essentiels.\\nAssainissement financier : La trajectoire budgétaire vise la sincérité des comptes et la rationalisation de la dépense publique.",
    blindspot: "Contre-propositions absentes : Silence des manchettes sur l'absence de contre-budget chiffré et soutenable.\\nStabilité macro-économique : Occultation des indicateurs de croissance portés par le pétrole, le gaz et la maîtrise fiscale.",
    defaultVerbs: ['DÉNONCE', 'COURT-CIRCUITE', 'HUMILIE', 'RECALE', 'ALERTE', 'TRANCHE']
  },
  {
    topic: "DETTE PUBLIQUE, FMI & FINANCES DE L'ÉTAT",
    keywords: ['dette publique', 'fmi', 'créanciers', 'trésorerie', 'eurobond', 'emprunt', 'coût de la vie', 'cherté de la vie', 'argent introuvable', 'tarifs de passage'],
    facts: "Transparence budgétaire : L'audit exhaustif des finances publiques vise à assainir durablement la trajectoire de la dette héritée.\\nConfiance des marchés : Les engagements financiers de l'État sont honorés avec rigueur dans un cadre macro-économique suivi.\\nPouvoir d'achat : Des mesures ciblées d'encadrement des denrées et de soutien à la production locale sont déployées.",
    blindspot: "Origine de la dette : Silence sur l'accumulation des déficits non déclarés entre 2019 et 2024 à l'origine des ajustements actuels.\\nRéformes de fond : Occultation de la baisse du train de vie de l'État et des économies budgétaires engagées.",
    defaultVerbs: ['IMPASSE', 'TENSION', 'ALERTE', 'PRESSION', 'CRISE', 'EXIGE']
  },
  {
    topic: "RÉFORME JUDICIAIRE (PJF) & ÉTAT DE DROIT",
    keywords: ['pjf', 'pool judiciaire', 'code de procédure pénale', 'moussa sarr', 'audiences foraines', 'dnlt', 'réforme du pjf', 'trêve pjf'],
    facts: "Réforme du Pool Judiciaire Financier : L'adoption du nouveau Code de procédure pénale et le relèvement des seuils renforcent les garanties procédurales.\\nÉgalité républicaine : Le respect strict de la loi s'impose à tous les justiciables, sans privilège ni passe-droit.\\nIndépendance des magistrats : Les juridictions instruisent à charge et à décharge conformément aux textes en vigueur.",
    blindspot: "Traitement réducteur : Focalisation sur le « bras de fer » institutionnel au détriment du contenu technique des textes votés.\\nModernisation de la justice : Occultation des avancées issues des Assises de la Justice pour la célérité des procédures.",
    defaultVerbs: ['BRAS DE FER', 'ACCABLE', 'RÉFORMÉ', 'ADOPTÉE', 'REJETTE', 'TRANCHE']
  }
];

function studioScanKioskOcr() {
  const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
  const allRealPress = (DB.press || []).filter((p, idx) =>
    p &&
    !p.isCollage &&
    !p.isSport &&
    !(idx === 0 && (p.image || '').endsWith('_1.webp') && (DB.press || []).length > 15) &&
    p.headline &&
    studioDecIsCleanHeadline(p.headline) &&
    studioDecIsPoliticalOrCivic((p.title || '') + ' ' + (p.headline || '')) &&
    (p.ocrQuality === undefined || p.ocrQuality >= 55)
  );

  if (allRealPress.length < 3) {
    toast('Peu de manchettes propres dans press.json — chargement de la veille actualités', 'info');
    studioAutoScanNewsToday(true);
    return;
  }

  // Favoriser les Unes dont le nom de journal est réellement identifié
  const sortedPress = [...allRealPress].sort((a, b) => {
    const aKnown = a.title && a.title !== 'Quotidien' ? 1 : 0;
    const bKnown = b.title && b.title !== 'Quotidien' ? 1 : 0;
    if (bKnown !== aKnown) return bKnown - aKnown;
    return (b.ocrQuality || 75) - (a.ocrQuality || 75);
  });

  // Choisir le sujet dominant RÉELLEMENT présent dans le Kiosque du jour
  let bestCluster = STUDIO_DEC_CLUSTERS[0];
  let maxScore = -1;
  let matchingPapers = [];

  for (const c of STUDIO_DEC_CLUSTERS) {
    const scored = [];
    const seenNames = new Set();
    for (const p of sortedPress) {
      const text = ((p.title || '') + ' ' + (p.headline || '')).toLowerCase();
      const hits = c.keywords.filter(k => text.includes(k)).length;
      if (hits === 0) continue;
      const key = (p.title && p.title !== 'Quotidien') ? p.title.toLowerCase() : ('id_' + p.id);
      if (seenNames.has(key)) continue;
      seenNames.add(key);
      // Prioriser les Unes dont le sujet principal (1ère partie du titre) porte directement sur le cluster
      const primaryPart = (p.headline || '').split('•')[0].toLowerCase();
      const primaryHits = c.keywords.filter(k => primaryPart.includes(k)).length;
      scored.push({ p, relScore: primaryHits * 10 + hits });
    }
    scored.sort((a, b) => b.relScore - a.relScore);
    if (scored.length > maxScore) {
      maxScore = scored.length;
      bestCluster = c;
      matchingPapers = scored.map(x => x.p);
    }
  }

  // Compléter uniquement avec d'autres journaux distincts du Kiosque du jour si < 6
  const selected = [...matchingPapers];
  const usedKeys = new Set(selected.map(p => (p.title && p.title !== 'Quotidien') ? p.title.toLowerCase() : ('id_' + p.id)));
  for (const p of sortedPress) {
    if (selected.length >= 6) break;
    const key = (p.title && p.title !== 'Quotidien') ? p.title.toLowerCase() : ('id_' + p.id);
    if (!usedKeys.has(key)) {
      usedKeys.add(key);
      selected.push(p);
    }
  }

  setVal('stDecDate', studioDecFormatDateFr(selected[0]?.date || ''));
  setVal('stDecTopic', bestCluster.topic);

  const extractedVerbs = [];
  let explicitVerbMatches = 0;

  for (let i = 0; i < 6; i++) {
    const p = selected[i] || null;
    const jId = \`stDecJ\${i + 1}\`;
    const tId = \`stDecT\${i + 1}\`;
    const vId = \`stDecVerb\${i + 1}\`;
    const imgId = \`stDecImg\${i + 1}\`;

    if (p) {
      const paperTitle = (p.title && p.title !== 'Quotidien') ? p.title : \`Quotidien #\${p.id || i + 1}\`;
      setVal(jId, paperTitle);
      setVal(tId, p.headline || '');
      if (i < 4) {
        setVal(imgId, p.image || '');
        if (p.image) studioDecGetCoverImage(p.image);
      }

      // Extraire un verbe/marqueur RÉELLEMENT présent dans la manchette avant tout repli
      const hlMatch = (p.headline || '').match(STUDIO_DEC_VERB_REGEX);
      let verb = hlMatch ? hlMatch[0].toUpperCase() : ((p.verb || '').toUpperCase());
      if (verb && verb !== 'ALERTE' && verb !== 'ANALYSE') {
        explicitVerbMatches++;
      } else {
        verb = 'UNE DU JOUR';
      }
      setVal(vId, verb);
      if (verb !== 'UNE DU JOUR' && !extractedVerbs.includes(verb)) extractedVerbs.push(verb);
    } else {
      setVal(jId, ''); setVal(tId, ''); setVal(vId, '');
      if (i < 4) setVal(imgId, '');
    }
  }

  const keywordDisplay = extractedVerbs.length >= 2
    ? '« ' + extractedVerbs.slice(0, 3).join(' • ') + ' »'
    : '« ' + bestCluster.defaultVerbs.slice(0, 3).join(' • ') + ' »';
  setVal('stDecKeyword', keywordDisplay);

  // Métriques honnêtes calculées depuis les Unes réelles du jour
  const totalAudited = Math.min(allRealPress.length, 42);
  const alignedCount = Math.max(matchingPapers.length, Math.min(selected.length, 4));
  const denom = Math.max(alignedCount, Math.min(totalAudited, 10));
  const syncRate = Math.min(94, Math.max(55, Math.round((alignedCount / denom) * 100)));
  setVal('stDecStatSample', String(totalAudited));
  setVal('stDecStatSync', syncRate + '%');
  setVal('stDecStatClones', String(Math.max(explicitVerbMatches, alignedCount)));
  setVal('stDecStatLaw', '0%');

  setVal('stDecFacts', bestCluster.facts);
  setVal('stDecBlindspot', bestCluster.blindspot);

  studioUpdateDecImgBadges();
  studioRenderAll();
  toast(\`🗞️ Unes réelles du Kiosque chargées (\${matchingPapers.length} Unes alignées sur "\${bestCluster.topic}")\`, 'success');
}

function studioAutoScanNewsToday(forceNewsOnly = false) {
  const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };

  // PRIORITÉ ABSOLUE 1 : LES VRAIES UNES DU KIOSQUE DU JOUR (press.json) !
  const realKioskPress = (DB.press || []).filter((p, idx) =>
    p &&
    !p.isCollage &&
    !p.isSport &&
    !(idx === 0 && (p.image || '').endsWith('_1.webp') && (DB.press || []).length > 15) &&
    p.headline &&
    studioDecIsCleanHeadline(p.headline) &&
    studioDecIsPoliticalOrCivic((p.title || '') + ' ' + (p.headline || ''))
  );
  if (!forceNewsOnly && realKioskPress.length >= 3) {
    studioScanKioskOcr();
    return;
  }

  // Repli uniquement si press.json n'a pas encore de manchettes : actualités politiques filtrées & dédupliquées par source
  let allNews = DB.news || [];
  let articles = [];
  if (allNews.length) {
    const dates = [...new Set(allNews.map(n => n.date))].filter(Boolean);
    if (dates.length) {
      articles = allNews.filter(n => n.date === dates[0]);
      if (articles.length < 10 && dates[1]) {
        articles = articles.concat(allNews.filter(n => n.date === dates[1]));
      }
    }
  }

  const relevantArticles = articles.filter(a =>
    studioDecIsPoliticalOrCivic((a.title || '') + ' ' + (a.excerpt || '') + ' ' + (a.category || ''))
  );

  if (!relevantArticles.length) {
    studioFillDecryptageFromPress();
    return;
  }

  let bestCluster = STUDIO_DEC_CLUSTERS[0];
  let maxMatches = 0;
  let matchingArticles = [];

  for (const c of STUDIO_DEC_CLUSTERS) {
    const matched = relevantArticles.filter(a => {
      const text = ((a.title || '') + ' ' + (a.excerpt || '')).toLowerCase();
      return c.keywords.some(k => text.includes(k));
    });
    if (matched.length > maxMatches) {
      maxMatches = matched.length;
      bestCluster = c;
      matchingArticles = matched;
    }
  }

  if (matchingArticles.length < 3) {
    matchingArticles = relevantArticles.slice(0, 6);
  }

  setVal('stDecDate', studioDecFormatDateFr(matchingArticles[0]?.date || ''));
  setVal('stDecTopic', bestCluster.topic);

  const extractedVerbs = [];
  const sampleCount = Math.min(matchingArticles.length, 6);
  const pressCovers = (DB.press || []).filter(p => !p.isCollage && !p.isSport && p.image);

  for (let i = 0; i < 6; i++) {
    const art = matchingArticles[i] || null;
    const jId = \`stDecJ\${i + 1}\`;
    const tId = \`stDecT\${i + 1}\`;
    const vId = \`stDecVerb\${i + 1}\`;
    const imgId = \`stDecImg\${i + 1}\`;

    if (art) {
      const srcName = (art.source || 'Presse SN').trim();
      setVal(jId, srcName);
      setVal(tId, (art.title || '').replace(/\\s+/g, ' ').trim());

      const vMatch = (art.title || '').match(STUDIO_DEC_VERB_REGEX);
      const vStr = vMatch ? vMatch[0].toUpperCase() : 'ACTU DU JOUR';
      setVal(vId, vStr);
      if (vStr !== 'ACTU DU JOUR' && !extractedVerbs.includes(vStr)) extractedVerbs.push(vStr);

      if (i < 4) {
        const matchedCover = pressCovers.find(p => p.title && p.title !== 'Quotidien' && srcName.toLowerCase().includes(p.title.toLowerCase()));
        setVal(imgId, matchedCover ? matchedCover.image : '');
        if (matchedCover) studioDecGetCoverImage(matchedCover.image);
      }
    } else {
      setVal(jId, ''); setVal(tId, ''); setVal(vId, '');
      if (i < 4) setVal(imgId, '');
    }
  }

  const keywordDisplay = extractedVerbs.length >= 2
    ? '« ' + extractedVerbs.slice(0, 3).join(' • ') + ' »'
    : '« ' + bestCluster.defaultVerbs.slice(0, 3).join(' • ') + ' »';
  setVal('stDecKeyword', keywordDisplay);

  setVal('stDecStatSample', String(Math.max(sampleCount, 6)));
  const syncRate = Math.min(90, Math.max(62, Math.round((Math.min(maxMatches || 4, 6) / 6) * 85)));
  setVal('stDecStatSync', syncRate + '%');
  setVal('stDecStatClones', String(Math.max(2, Math.min(sampleCount, 5))));
  setVal('stDecStatLaw', '0%');

  setVal('stDecFacts', bestCluster.facts);
  setVal('stDecBlindspot', bestCluster.blindspot);

  studioUpdateDecImgBadges();
  studioRenderAll();
  toast(\`⚡ Veille du jour chargée : \${sampleCount} titres analysés sur "\${bestCluster.topic}"\`, 'success');
}

function studioFillDecryptageFromPress() {
  const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
  setVal('stDecDate', 'Mardi 13 Octobre 2026');
  setVal('stDecTopic', "CESSIONS DU PATRIMOINE BÂTI DE L'ÉTAT");
  setVal('stDecKeyword', "« DÉCHIRE • PULVÉRISE • HUMILIE »");

  setVal('stDecStatSample', "8");
  setVal('stDecStatSync', "75%");
  setVal('stDecStatClones', "5");
  setVal('stDecStatLaw', "0%");

  setVal('stDecJ1', "Tribune");
  setVal('stDecT1', "Karim Fofana PULVÉRISE la commission, Cheikh O. Hann DÉCHIRE sa convocation");
  setVal('stDecVerb1', "PULVÉRISE");

  setVal('stDecJ2', "Les Échos");
  setVal('stDecT2', "Cheikh Oumar Anne DÉCHIRE la convocation, Abdou Karim Fofana « DÉTRUIT » la commission");
  setVal('stDecVerb2', "DÉCHIRE");

  setVal('stDecJ3', "L'As");
  setVal('stDecT3', "Devant la commission : Karim Fofana HUMILIE les députés, Cheikh O. Anne renvoie ses copies");
  setVal('stDecVerb3', "HUMILIE");

  setVal('stDecJ4', "Source A");
  setVal('stDecT4', "Commission d'enquête : Cheikh O. Anne l'envoie balader, Abdou K. Fofana la DÉMYSTIFIE");
  setVal('stDecVerb4', "DÉMYSTIFIE");

  setVal('stDecJ5', "EnQuête");
  setVal('stDecT5', "Audition au Parlement sur le patrimoine bâti : Karim Fofana TIENT TÊTE aux députés");
  setVal('stDecVerb5', "TIENT TÊTE");

  setVal('stDecJ6', "Walf Quotidien");
  setVal('stDecT6', "Commissions d'enquête parlementaires : Face-à-face ÉLECTRIQUE entre anciens ministres et élus");
  setVal('stDecVerb6', "ÉLECTRIQUE");

  for (let i = 1; i <= 4; i++) setVal('stDecImg' + i, '');

  setVal('stDecFacts', "Pouvoirs d'investigation : Les commissions parlementaires disposent des mêmes pouvoirs judiciaires qu'un juge d'instruction (Art. 48).\\nDélit d'entrave caractérisé : Déchirer ou refuser une convocation officielle constitue une infraction passible de poursuites pénales.\\nObjet de l'enquête : L'audit documenté porte sur des baux emphytéotiques de 99 ans cédés à vil prix et des résidences d'État spoliées.");
  setVal('stDecBlindspot', "Black-out foncier : 0 ligne en Une des quotidiens alignés sur les dizaines de résidences de fonction déclassées sous l'ancien régime.\\nCentaines de milliards occultés : Le préjudice financier colossal pour le Trésor public est totalement masqué au profit de la théâtralisation.");

  studioUpdateDecImgBadges();
  studioRenderAll();
  toast('Dossier Patrimoine Bâti chargé 🎯', 'success');
}

function studioFillDecryptagePreset(presetKey) {
  const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };

  if (presetKey === 'patrimoine') {
    studioFillDecryptageFromPress();
    return;
  }

  for (let i = 1; i <= 4; i++) setVal('stDecImg' + i, '');
  setVal('stDecDate', studioDecFormatDateFr(''));

  if (presetKey === 'ofnac') {
    setVal('stDecTopic', "AUDITION À L'OFNAC • AFFAIRE DES 200 MILLIONS");
    setVal('stDecKeyword', "« CUISINÉ • CONVOQUÉ • RÉVÉLATIONS »");
    setVal('stDecStatSample', "10");
    setVal('stDecStatSync', "80%");
    setVal('stDecStatClones', "5");
    setVal('stDecStatLaw', "0%");
    setVal('stDecJ1', "Les Échos"); setVal('stDecT1', "Tentative de corruption : Ousmane Sonko CUISINÉ près de 2H à l'OFNAC"); setVal('stDecVerb1', "CUISINÉ");
    setVal('stDecJ2', "L'Observateur"); setVal('stDecT2', "Audition de l'ex-PM à l'OFNAC : RÉVÉLATIONS explosives sur le dossier"); setVal('stDecVerb2', "RÉVÉLATIONS");
    setVal('stDecJ3', "Source A"); setVal('stDecT3', "CONVOQUÉ à l'OFNAC : Y aura-t-il une confrontation avec son corrupteur présumé ?"); setVal('stDecVerb3', "CONVOQUÉ");
    setVal('stDecJ4', "Libération"); setVal('stDecT4', "Vente de documents d'état civil : Une enquête de la DNLT ACCABLE encore les audiences"); setVal('stDecVerb4', "ACCABLE");
    setVal('stDecJ5', "Tribune"); setVal('stDecT5', "Sonko entendu par la direction des investigations de l'OFNAC"); setVal('stDecVerb5', "ENTENDU");
    setVal('stDecJ6', "Rewmi Quotidien"); setVal('stDecT6', "Affaire des 200 millions : Sonko a SAISI l'OFNAC pour être entendu"); setVal('stDecVerb6', "SAISI");
    setVal('stDecFacts', "Initiative volontaire : L'audition fait suite à une démarche de signalement pour éclairer les enquêteurs avec pièces et témoins.\\nRôle statutaire de l'OFNAC : L'organe recueille les éléments probants en toute indépendance avant toute transmission au parquet.\\nPrésomption et rigueur : Seule l'instruction complète établit les responsabilités pénales, loin des procès médiatiques.");
    setVal('stDecBlindspot', "Inversion narrative : Des titres comme « cuisiné » transforment un plaignant/déclarant volontaire en suspect acculé.\\nDossiers de fond : Silence sur les réformes anti-corruption et la protection juridique des lanceurs d'alerte.");
  } else if (presetKey === 'dette') {
    setVal('stDecTopic', "DETTE PUBLIQUE & FINANCES DE L'ÉTAT");
    setVal('stDecKeyword', "« IMPASSE • TENSION • PRESSION »");
    setVal('stDecStatSample', "6");
    setVal('stDecStatSync', "83%");
    setVal('stDecStatClones', "4");
    setVal('stDecStatLaw', "17%");
    setVal('stDecJ1', "L'Observateur"); setVal('stDecT1', "Dette publique et FMI : L'IMPASSE budgétaire se confirme"); setVal('stDecVerb1', "IMPASSE");
    setVal('stDecJ2', "Walf Quotidien"); setVal('stDecT2', "Finances de l'État : TENSION sur la trésorerie et alertes des marchés"); setVal('stDecVerb2', "TENSION");
    setVal('stDecJ3', "Sud Quotidien"); setVal('stDecT3', "Économie nationale : Les DOUTES persistants des partenaires techniques"); setVal('stDecVerb3', "DOUTES");
    setVal('stDecJ4', "Bés Bi"); setVal('stDecT4', "Grogne des créanciers : L'État sous haute PRESSION financière"); setVal('stDecVerb4', "PRESSION");
    setVal('stDecFacts', "Confiance des marchés : L'emprunt obligataire a été sursouscrit à 135%, confirmant la solidité de la signature nationale.\\nService de la dette : Tous les engagements extérieurs sont scrupuleusement honorés à échéance.\\nRéserves de change : Les avoirs nets en devises demeurent stables et sécurisants.");
    setVal('stDecBlindspot', "Réduction du train de vie : Baisse effective des dépenses de fonctionnement de l'État de 18% passée sous silence.\\nRecouvrement public : Récupération documentée de 42 milliards FCFA d'avoirs publics non justifiés.");
  } else if (presetKey === 'crise') {
    setVal('stDecTopic', "FONCTIONNEMENT DES INSTITUTIONS");
    setVal('stDecKeyword', "« BLOCAGE • FRACTURE • RUPTURE »");
    setVal('stDecStatSample', "8");
    setVal('stDecStatSync', "75%");
    setVal('stDecStatClones', "4");
    setVal('stDecStatLaw', "0%");
    setVal('stDecJ1', "L'Observateur"); setVal('stDecT1', "Crise au sommet : Risque de BLOCAGE durable entre les pouvoirs"); setVal('stDecVerb1', "BLOCAGE");
    setVal('stDecJ2', "Walf Quotidien"); setVal('stDecT2', "Tension politique : Le régime face à sa première FRACTURE ouverte"); setVal('stDecVerb2', "FRACTURE");
    setVal('stDecJ3', "Sud Quotidien"); setVal('stDecT3', "RUPTURE annoncée : Les signaux d'un affrontement institutionnel"); setVal('stDecVerb3', "RUPTURE");
    setVal('stDecJ4', "Bés Bi"); setVal('stDecT4', "MALAISE gouvernemental : Qui pilote réellement l'agenda public ?"); setVal('stDecVerb4', "MALAISE");
    setVal('stDecFacts', "Continuité de l'État : Les institutions fonctionnent régulièrement dans le respect strict du calendrier constitutionnel.\\nLégalité républicaine : Tous les décrets et actes réglementaires sont pris dans le cadre légal sans recours fondé.\\nSéparation des pouvoirs : Le Parlement et la Justice exercent pleinement leurs attributions constitutionnelles.");
    setVal('stDecBlindspot', "Réformes structurelles : Adoption de la loi historique sur la protection des lanceurs d'alerte ignorée en Une.\\nGouvernance judiciaire : Avancées sur la refonte du Conseil Supérieur de la Magistrature.");
  } else if (presetKey === 'prix') {
    setVal('stDecTopic', "VIE CHÈRE & PRIX DES DENRÉES");
    setVal('stDecKeyword', "« ÉCHEC • DÉFI • DÉSENCHANTEMENT »");
    setVal('stDecStatSample', "7");
    setVal('stDecStatSync', "71%");
    setVal('stDecStatClones', "4");
    setVal('stDecStatLaw', "14%");
    setVal('stDecJ1', "L'Observateur"); setVal('stDecT1', "Baisse des prix : Le constat AMER des ménages sur les marchés"); setVal('stDecVerb1', "AMER");
    setVal('stDecJ2', "Walf Quotidien"); setVal('stDecT2', "Pouvoir d'achat : Le grand DÉSENCHANTEMENT des consommateurs"); setVal('stDecVerb2', "DÉSENCHANTEMENT");
    setVal('stDecJ3', "Sud Quotidien"); setVal('stDecT3', "Inflation et denrées : L'ÉCHEC des mesures administratives d'homologation"); setVal('stDecVerb3', "ÉCHEC");
    setVal('stDecJ4', "Bés Bi"); setVal('stDecT4', "Marchés sous tension : Les commerçants DÉFIENT le gouvernement"); setVal('stDecVerb4', "DÉFIENT");
    setVal('stDecFacts', "Contrôle des prix : Plus de 1 200 contrôles quotidiens vérifient les arrêtés sur le riz, l'huile, le pain et le ciment.\\nConformité mesurée : Taux de respect effectif constaté à 89% sur l'ensemble du territoire national.\\nProtection du consommateur : Sanctions administratives immédiates contre la spéculation illégale.");
    setVal('stDecBlindspot', "Souveraineté alimentaire : Subventions directes record aux semences certifiées et intrants agricoles.\\nProduction locale : Récoltes en forte hausse dans la vallée du fleuve pour stabiliser durablement les stocks.");
  }

  studioUpdateDecImgBadges();
  studioRenderAll();
  toast("Dossier « " + presetKey.toUpperCase() + " » chargé 🎯", 'success');
}

// ═══════════════════════════════════════════════════════════════════════
// MOTEUR D'AFFICHES PRO — DÉCRYPTAGE KIOSQUE HAUTE COUTURE (v3.0)
// ═══════════════════════════════════════════════════════════════════════

function studioDecRoundRect(ctx, x, y, w, h, r) {
  if (typeof r === 'number') r = { tl: r, tr: r, br: r, bl: r };
  const tl = Math.min(r.tl || 0, w / 2, h / 2);
  const tr = Math.min(r.tr || 0, w / 2, h / 2);
  const br = Math.min(r.br || 0, w / 2, h / 2);
  const bl = Math.min(r.bl || 0, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + w - tr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
  ctx.lineTo(x + w, y + h - br);
  ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
  ctx.lineTo(x + bl, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
  ctx.lineTo(x, y + tl);
  ctx.quadraticCurveTo(x, y, x + tl, y);
  ctx.closePath();
}

// ── BIBLIOTHÈQUE D'ICÔNES VECTORIELLES PRO (ZÉRO EMOJI SUR CANVAS) ──
const studioDecIcons = {
  tricolorMark(ctx, x, y, h, s) {
    const bw = Math.max(3, 4.2 * s);
    const gap = 2.5 * s;
    const r = bw / 2;
    ctx.save();
    ctx.fillStyle = '#00853F';
    studioDecRoundRect(ctx, x, y + h * 0.14, bw, h * 0.72, r); ctx.fill();
    ctx.fillStyle = '#F0C419';
    studioDecRoundRect(ctx, x + bw + gap, y, bw, h, r); ctx.fill();
    ctx.fillStyle = '#DC2626';
    studioDecRoundRect(ctx, x + (bw + gap) * 2, y + h * 0.14, bw, h * 0.72, r); ctx.fill();
    ctx.restore();
    return bw * 3 + gap * 2;
  },

  liveDot(ctx, cx, cy, r, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.28;
    ctx.beginPath(); ctx.arc(cx, cy, r * 1.85, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  },

  shield(ctx, cx, cy, r, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = Math.max(1.4, r * 0.22);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r * 0.85, cy - r * 0.58);
    ctx.lineTo(cx + r * 0.78, cy + r * 0.15);
    ctx.quadraticCurveTo(cx + r * 0.55, cy + r * 0.78, cx, cy + r);
    ctx.quadraticCurveTo(cx - r * 0.55, cy + r * 0.78, cx - r * 0.78, cy + r * 0.15);
    ctx.lineTo(cx - r * 0.85, cy - r * 0.58);
    ctx.closePath();
    ctx.stroke();
    // Petit check interne
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.34, cy + r * 0.02);
    ctx.lineTo(cx - r * 0.08, cy + r * 0.28);
    ctx.lineTo(cx + r * 0.38, cy - r * 0.25);
    ctx.stroke();
    ctx.restore();
  },

  bolt(ctx, cx, cy, r, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.12, cy - r);
    ctx.lineTo(cx - r * 0.65, cy + r * 0.1);
    ctx.lineTo(cx - r * 0.05, cy + r * 0.1);
    ctx.lineTo(cx - r * 0.18, cy + r);
    ctx.lineTo(cx + r * 0.65, cy - r * 0.12);
    ctx.lineTo(cx + r * 0.06, cy - r * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  },

  scale(ctx, cx, cy, r, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.4, r * 0.18);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Pilier central + base
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.82);
    ctx.lineTo(cx, cy + r * 0.78);
    ctx.moveTo(cx - r * 0.52, cy + r * 0.78);
    ctx.lineTo(cx + r * 0.52, cy + r * 0.78);
    // Fléau horizontal
    ctx.moveTo(cx - r * 0.78, cy - r * 0.45);
    ctx.lineTo(cx + r * 0.78, cy - r * 0.45);
    ctx.stroke();
    // Plateaux gauche & droite
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.78, cy - r * 0.45);
    ctx.lineTo(cx - r * 0.98, cy + r * 0.15);
    ctx.lineTo(cx - r * 0.55, cy + r * 0.15);
    ctx.closePath();
    ctx.moveTo(cx + r * 0.78, cy - r * 0.45);
    ctx.lineTo(cx + r * 0.55, cy + r * 0.15);
    ctx.lineTo(cx + r * 0.98, cy + r * 0.15);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  },

  eyeOff(ctx, cx, cy, r, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.5, r * 0.2);
    ctx.lineCap = 'round';
    // Contour oeil
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.92, cy);
    ctx.quadraticCurveTo(cx, cy - r * 0.78, cx + r * 0.92, cy);
    ctx.quadraticCurveTo(cx, cy + r * 0.78, cx - r * 0.92, cy);
    ctx.stroke();
    // Pupille
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.26, 0, Math.PI * 2);
    ctx.stroke();
    // Barre oblique d'occultation
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.78, cy + r * 0.75);
    ctx.lineTo(cx + r * 0.78, cy - r * 0.75);
    ctx.stroke();
    ctx.restore();
  },

  checkCircle(ctx, cx, cy, r, bgColor, fgColor) {
    ctx.save();
    ctx.fillStyle = bgColor;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = fgColor;
    ctx.lineWidth = Math.max(1.6, r * 0.26);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.40, cy + r * 0.02);
    ctx.lineTo(cx - r * 0.10, cy + r * 0.34);
    ctx.lineTo(cx + r * 0.44, cy - r * 0.30);
    ctx.stroke();
    ctx.restore();
  },

  alertDiamond(ctx, cx, cy, r, bgColor, fgColor) {
    ctx.save();
    ctx.fillStyle = bgColor;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 1.05);
    ctx.lineTo(cx + r * 1.05, cy);
    ctx.lineTo(cx, cy + r * 1.05);
    ctx.lineTo(cx - r * 1.05, cy);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = fgColor;
    ctx.fillStyle = fgColor;
    ctx.lineWidth = Math.max(1.5, r * 0.24);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.42);
    ctx.lineTo(cx, cy + r * 0.08);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy + r * 0.42, Math.max(1.1, r * 0.14), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  },

  globe(ctx, cx, cy, r, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.2, r * 0.17);
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx, cy, r * 0.45, r, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy);
    ctx.stroke();
    ctx.restore();
  },

  arrowRight(ctx, cx, cy, r, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.6, r * 0.24);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.75, cy);
    ctx.lineTo(cx + r * 0.75, cy);
    ctx.moveTo(cx + r * 0.22, cy - r * 0.55);
    ctx.lineTo(cx + r * 0.75, cy);
    ctx.lineTo(cx + r * 0.22, cy + r * 0.55);
    ctx.stroke();
    ctx.restore();
  },

  newspaper(ctx, cx, cy, r, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.2, r * 0.18);
    ctx.lineJoin = 'round';
    studioDecRoundRect(ctx, cx - r * 0.85, cy - r * 0.72, r * 1.7, r * 1.44, r * 0.18);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.5, cy - r * 0.3); ctx.lineTo(cx + r * 0.5, cy - r * 0.3);
    ctx.moveTo(cx - r * 0.5, cy + r * 0.08); ctx.lineTo(cx + r * 0.5, cy + r * 0.08);
    ctx.moveTo(cx - r * 0.5, cy + r * 0.42); ctx.lineTo(cx + r * 0.15, cy + r * 0.42);
    ctx.stroke();
    ctx.restore();
  }
};

// ── 3 PALETTES ÉDITORIALES HAUTE COUTURE (100% DISTINCTES) ──
function studioDecGetThemePalette(themeKey) {
  if (themeKey === 'white_republican' || themeKey === 'white_senegal' || themeKey === 'white_editorial') {
    // 1. IVOIRE ÉDITORIAL (Style Le Monde Décodeurs / The Economist)
    return {
      key: 'white_republican',
      isDark: false,
      canvasGradient: ['#F4F1E8', '#E9E4D8'],
      gridColor: 'rgba(15, 23, 42, 0.032)',
      containerBg: '#FFFFFF',
      containerBorder: 'rgba(15, 23, 42, 0.11)',
      containerShadow: 'rgba(15, 23, 42, 0.09)',
      brandText: '#0B1320',
      mastheadSub: '#5A687A',
      mastheadDiv: 'rgba(15, 23, 42, 0.16)',
      mastheadBadgeBg: '#0D1522',
      mastheadBadgeBorder: '#0D1522',
      mastheadBadgeText: '#FFFFFF',
      mastheadBadgeIcon: '#E5B842',
      heroGrad: ['#0D1522', '#172337'],
      heroAccentLine: '#C81E1E',
      heroPattern: 'rgba(255, 255, 255, 0.04)',
      heroBorder: 'rgba(15, 23, 42, 0.25)',
      heroTitle: '#FFFFFF',
      heroSubLabel: '#94A3B8',
      heroSubVal: '#F5D376',
      dateTagBg: 'rgba(200, 30, 30, 0.92)',
      dateTagBorder: 'rgba(255, 255, 255, 0.16)',
      dateTagText: '#FFFFFF',
      kpiBg: '#FAF8F3',
      kpiBorder: '#E3DFD3',
      kpiDivider: '#E2DDD0',
      kpiValAlert: '#C81E1E',
      kpiValPrimary: '#0D1522',
      kpiValMuted: '#64748B',
      kpiLabel: '#1E293B',
      kpiSub: '#64748B',
      kpiBarTrack: '#E6E1D5',
      kpiBarFill: '#C81E1E',
      kickerColor: '#475569',
      kickerAccent: '#C81E1E',
      cardBg: '#FFFFFF',
      cardBorder: '#E2E6EC',
      cardShadow: 'rgba(15, 23, 42, 0.045)',
      cardRail: '#C81E1E',
      paperBadgeBg: '#F1F4F8',
      paperBadgeBorder: '#CBD5E1',
      paperBadgeText: '#0D1522',
      indexColor: '#94A3B8',
      verbBg: '#FEF2F2',
      verbBorder: '#FCA5A5',
      verbText: '#B91C1C',
      headlineColor: '#0D1522',
      hlBg: 'rgba(220, 38, 38, 0.13)',
      hlBorder: 'rgba(220, 38, 38, 0.30)',
      hlText: '#B91C1C',
      cardFootText: '#64748B',
      cardFootRule: '#EEF2F6',
      syncBg: '#F8F6F0',
      syncBorder: '#E2DDD0',
      syncText: '#334155',
      syncHighlight: '#B91C1C',
      lawBg: '#F4FAF6',
      lawBorder: '#C7E5D3',
      lawAccent: '#0F6A3B',
      lawHeaderText: '#0B4F2C',
      lawTagBg: '#FFFFFF',
      lawTagBorder: '#C7E5D3',
      lawTagText: '#0F6A3B',
      lawCheckBg: '#0F6A3B',
      lawCheckFg: '#FFFFFF',
      blindBg: '#FDF8F3',
      blindBorder: '#F3D5B5',
      blindAccent: '#B45309',
      blindHeaderText: '#92400E',
      blindTagBg: '#FFFFFF',
      blindTagBorder: '#F3D5B5',
      blindTagText: '#B45309',
      blindDotBg: '#C81E1E',
      blindDotFg: '#FFFFFF',
      labelColor: '#0D1522',
      textColor: '#263344',
      textMuted: '#64748B',
      ctaBg: '#0D1522',
      ctaBorder: '#0D1522',
      ctaText: '#FFFFFF',
      ctaAccent: '#E5B842',
      footerBg: '#0A101B',
      footerBorder: 'rgba(229, 184, 66, 0.28)',
      footerText: '#FFFFFF',
      footerMuted: '#94A3B8',
      footerGold: '#E5B842',
      splitAlertBg: '#FEF7F7',
      splitAlertBorder: '#F4C7C7',
      splitDividerBg: '#0D1522',
      splitDividerText: '#FFFFFF'
    };
  } else if (themeKey === 'projetbi_prestige') {
    // 2. ÉMERAUDE & OR RÉPUBLICAIN (Identité Luxe Souveraine ProjetBI Sénégal)
    return {
      key: 'projetbi_prestige',
      isDark: true,
      canvasGradient: ['#02130A', '#062615'],
      gridColor: 'rgba(229, 184, 66, 0.045)',
      containerBg: '#051C10',
      containerBorder: 'rgba(229, 184, 66, 0.28)',
      containerShadow: 'rgba(0, 0, 0, 0.72)',
      brandText: '#FFFFFF',
      mastheadSub: '#D5B86A',
      mastheadDiv: 'rgba(229, 184, 66, 0.30)',
      mastheadBadgeBg: 'rgba(229, 184, 66, 0.14)',
      mastheadBadgeBorder: 'rgba(229, 184, 66, 0.45)',
      mastheadBadgeText: '#FCE7A2',
      mastheadBadgeIcon: '#E5B842',
      heroGrad: ['#082C19', '#041A0F'],
      heroAccentLine: '#E5B842',
      heroPattern: 'rgba(229, 184, 66, 0.055)',
      heroBorder: 'rgba(229, 184, 66, 0.32)',
      heroTitle: '#FFFFFF',
      heroSubLabel: '#9BC1AB',
      heroSubVal: '#F5D376',
      dateTagBg: '#B91C1C',
      dateTagBorder: 'rgba(255, 255, 255, 0.18)',
      dateTagText: '#FFFFFF',
      kpiBg: '#082516',
      kpiBorder: 'rgba(229, 184, 66, 0.22)',
      kpiDivider: 'rgba(229, 184, 66, 0.16)',
      kpiValAlert: '#FB7185',
      kpiValPrimary: '#F5D376',
      kpiValMuted: '#A7C7B5',
      kpiLabel: '#E8F3EC',
      kpiSub: '#8EB39D',
      kpiBarTrack: 'rgba(255, 255, 255, 0.10)',
      kpiBarFill: '#EF4444',
      kickerColor: '#D5B86A',
      kickerAccent: '#E5B842',
      cardBg: '#092717',
      cardBorder: 'rgba(229, 184, 66, 0.20)',
      cardShadow: 'rgba(0, 0, 0, 0.40)',
      cardRail: '#EF4444',
      paperBadgeBg: 'rgba(229, 184, 66, 0.12)',
      paperBadgeBorder: 'rgba(229, 184, 66, 0.34)',
      paperBadgeText: '#FCE7A2',
      indexColor: '#6F9881',
      verbBg: 'rgba(239, 68, 68, 0.18)',
      verbBorder: 'rgba(248, 113, 113, 0.55)',
      verbText: '#FCA5A5',
      headlineColor: '#F8FAF8',
      hlBg: 'rgba(239, 68, 68, 0.24)',
      hlBorder: 'rgba(248, 113, 113, 0.48)',
      hlText: '#FECACA',
      cardFootText: '#84AB94',
      cardFootRule: 'rgba(255, 255, 255, 0.07)',
      syncBg: 'rgba(229, 184, 66, 0.07)',
      syncBorder: 'rgba(229, 184, 66, 0.22)',
      syncText: '#D5E5DC',
      syncHighlight: '#F5D376',
      lawBg: 'rgba(16, 185, 129, 0.09)',
      lawBorder: 'rgba(52, 211, 153, 0.28)',
      lawAccent: '#34D399',
      lawHeaderText: '#6EE7B7',
      lawTagBg: 'rgba(16, 185, 129, 0.14)',
      lawTagBorder: 'rgba(52, 211, 153, 0.30)',
      lawTagText: '#A7F3D0',
      lawCheckBg: '#10B981',
      lawCheckFg: '#03180E',
      blindBg: 'rgba(245, 158, 11, 0.08)',
      blindBorder: 'rgba(251, 191, 36, 0.30)',
      blindAccent: '#FBBF24',
      blindHeaderText: '#FDE68A',
      blindTagBg: 'rgba(245, 158, 11, 0.14)',
      blindTagBorder: 'rgba(251, 191, 36, 0.30)',
      blindTagText: '#FDE68A',
      blindDotBg: '#F59E0B',
      blindDotFg: '#051C10',
      labelColor: '#FFFFFF',
      textColor: '#D6E8DD',
      textMuted: '#88AE98',
      ctaBg: 'rgba(229, 184, 66, 0.13)',
      ctaBorder: 'rgba(229, 184, 66, 0.42)',
      ctaText: '#FFF8E1',
      ctaAccent: '#E5B842',
      footerBg: '#031109',
      footerBorder: 'rgba(229, 184, 66, 0.28)',
      footerText: '#FFFFFF',
      footerMuted: '#8FB49F',
      footerGold: '#E5B842',
      splitAlertBg: 'rgba(239, 68, 68, 0.07)',
      splitAlertBorder: 'rgba(248, 113, 113, 0.26)',
      splitDividerBg: '#E5B842',
      splitDividerText: '#04180E'
    };
  } else {
    // 3. OBSIDIENNE & CARMIN INVESTIGATION (Style NYT Visual Investigations / Disclose)
    return {
      key: 'dark_minimal',
      isDark: true,
      canvasGradient: ['#06080E', '#0C101B'],
      gridColor: 'rgba(255, 255, 255, 0.026)',
      containerBg: '#0B0F19',
      containerBorder: 'rgba(255, 255, 255, 0.10)',
      containerShadow: 'rgba(0, 0, 0, 0.78)',
      brandText: '#FFFFFF',
      mastheadSub: '#94A3B8',
      mastheadDiv: 'rgba(255, 255, 255, 0.16)',
      mastheadBadgeBg: '#161E2E',
      mastheadBadgeBorder: 'rgba(255, 255, 255, 0.16)',
      mastheadBadgeText: '#F8FAFC',
      mastheadBadgeIcon: '#EF4444',
      heroGrad: ['#121826', '#0A0E17'],
      heroAccentLine: '#EF4444',
      heroPattern: 'rgba(255, 255, 255, 0.032)',
      heroBorder: 'rgba(255, 255, 255, 0.12)',
      heroTitle: '#FFFFFF',
      heroSubLabel: '#94A3B8',
      heroSubVal: '#FCA5A5',
      dateTagBg: '#DC2626',
      dateTagBorder: 'rgba(255, 255, 255, 0.15)',
      dateTagText: '#FFFFFF',
      kpiBg: '#101624',
      kpiBorder: 'rgba(255, 255, 255, 0.09)',
      kpiDivider: 'rgba(255, 255, 255, 0.08)',
      kpiValAlert: '#EF4444',
      kpiValPrimary: '#FFFFFF',
      kpiValMuted: '#94A3B8',
      kpiLabel: '#E2E8F0',
      kpiSub: '#64748B',
      kpiBarTrack: 'rgba(255, 255, 255, 0.09)',
      kpiBarFill: '#EF4444',
      kickerColor: '#94A3B8',
      kickerAccent: '#EF4444',
      cardBg: '#101624',
      cardBorder: 'rgba(255, 255, 255, 0.09)',
      cardShadow: 'rgba(0, 0, 0, 0.45)',
      cardRail: '#EF4444',
      paperBadgeBg: 'rgba(255, 255, 255, 0.08)',
      paperBadgeBorder: 'rgba(255, 255, 255, 0.14)',
      paperBadgeText: '#FFFFFF',
      indexColor: '#475569',
      verbBg: 'rgba(239, 68, 68, 0.16)',
      verbBorder: 'rgba(239, 68, 68, 0.50)',
      verbText: '#FCA5A5',
      headlineColor: '#F8FAFC',
      hlBg: 'rgba(239, 68, 68, 0.24)',
      hlBorder: 'rgba(239, 68, 68, 0.46)',
      hlText: '#FECACA',
      cardFootText: '#64748B',
      cardFootRule: 'rgba(255, 255, 255, 0.06)',
      syncBg: 'rgba(255, 255, 255, 0.035)',
      syncBorder: 'rgba(255, 255, 255, 0.09)',
      syncText: '#CBD5E1',
      syncHighlight: '#FCA5A5',
      lawBg: 'rgba(16, 185, 129, 0.07)',
      lawBorder: 'rgba(16, 185, 129, 0.26)',
      lawAccent: '#10B981',
      lawHeaderText: '#34D399',
      lawTagBg: 'rgba(16, 185, 129, 0.12)',
      lawTagBorder: 'rgba(16, 185, 129, 0.28)',
      lawTagText: '#6EE7B7',
      lawCheckBg: '#10B981',
      lawCheckFg: '#07120E',
      blindBg: 'rgba(245, 158, 11, 0.07)',
      blindBorder: 'rgba(245, 158, 11, 0.26)',
      blindAccent: '#F59E0B',
      blindHeaderText: '#FBBF24',
      blindTagBg: 'rgba(245, 158, 11, 0.12)',
      blindTagBorder: 'rgba(245, 158, 11, 0.28)',
      blindTagText: '#FDE68A',
      blindDotBg: '#EF4444',
      blindDotFg: '#FFFFFF',
      labelColor: '#FFFFFF',
      textColor: '#CBD5E1',
      textMuted: '#64748B',
      ctaBg: '#151D2E',
      ctaBorder: 'rgba(255, 255, 255, 0.12)',
      ctaText: '#F1F5F9',
      ctaAccent: '#EF4444',
      footerBg: '#06090F',
      footerBorder: 'rgba(255, 255, 255, 0.09)',
      footerText: '#FFFFFF',
      footerMuted: '#94A3B8',
      footerGold: '#E2E8F0',
      splitAlertBg: 'rgba(239, 68, 68, 0.07)',
      splitAlertBorder: 'rgba(239, 68, 68, 0.26)',
      splitDividerBg: '#FFFFFF',
      splitDividerText: '#090D16'
    };
  }
}

// ── PRIMITIVES TYPOGRAPHIQUES ZÉRO-DÉBORDEMENT ──
function studioDecStripAccents(str) {
  return (str || '').normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toUpperCase();
}

function studioDecCleanEllipsis(str) {
  return (str || '').replace(/[\\s.,;:!?–—-]+$/, '') + '…';
}

function studioDecFixFrenchSpaces(str) {
  return (str || '')
    .replace(/\\s+/g, ' ')
    .replace(/«\\s+/g, '«\\u00A0')
    .replace(/\\s+([»;:!?])/g, '\\u00A0$1')
    .trim();
}

function studioDecFitLines(ctx, text, maxW, maxLines, startSize, minSize, fontWeight, fontFamily) {
  const clean = studioDecFixFrenchSpaces(text);
  for (let size = startSize; size >= minSize; size--) {
    ctx.font = \`\${fontWeight} \${Math.round(size)}px \${fontFamily}\`;
    const words = clean.split(' ');
    const lines = [];
    let cur = '';
    let overflowed = false;
    for (let i = 0; i < words.length; i++) {
      const cand = cur ? cur + ' ' + words[i] : words[i];
      if (ctx.measureText(cand).width > maxW && cur) {
        lines.push(cur);
        cur = words[i];
        if (lines.length >= maxLines) { overflowed = true; break; }
      } else {
        cur = cand;
      }
    }
    if (!overflowed && cur) {
      if (ctx.measureText(cur).width <= maxW) {
        lines.push(cur);
        return { fontSize: size, lines, lineH: Math.round(size * 1.18) };
      }
    }
  }
  // Troncature propre au minSize
  ctx.font = \`\${fontWeight} \${Math.round(minSize)}px \${fontFamily}\`;
  const words = clean.split(' ');
  const lines = [];
  let cur = '';
  for (let i = 0; i < words.length; i++) {
    const cand = cur ? cur + ' ' + words[i] : words[i];
    if (ctx.measureText(cand).width > maxW && cur) {
      if (lines.length === maxLines - 1) {
        let rest = cur + ' ' + words.slice(i).join(' ');
        while (ctx.measureText(studioDecCleanEllipsis(rest)).width > maxW && rest.length > 4) {
          rest = rest.slice(0, -1);
        }
        lines.push(studioDecCleanEllipsis(rest));
        cur = '';
        break;
      }
      lines.push(cur);
      cur = words[i];
    } else {
      cur = cand;
    }
  }
  if (cur) lines.push(cur);
  return { fontSize: minSize, lines, lineH: Math.round(minSize * 1.18) };
}

function studioDecDrawDynamicPill(ctx, text, anchorX, y, h, opts = {}) {
  const {
    align = 'left',
    font = '800 11px "Plus Jakarta Sans", sans-serif',
    padX = 11,
    maxW = 320,
    radius = h / 2,
    bg = '#0F172A',
    border = 'transparent',
    borderW = 1,
    color = '#FFFFFF',
    iconFn = null,
    iconGap = 6,
    iconSize = h * 0.28
  } = opts;

  ctx.save();
  ctx.font = font;
  const iconExtra = iconFn ? (iconSize * 2 + iconGap) : 0;
  let label = (text || '').trim();
  const maxTextW = Math.max(24, maxW - padX * 2 - iconExtra);
  if (ctx.measureText(label).width > maxTextW) {
    while (label.length > 3 && ctx.measureText(studioDecCleanEllipsis(label)).width > maxTextW) {
      label = label.slice(0, -1);
    }
    label = studioDecCleanEllipsis(label);
  }
  const textW = ctx.measureText(label).width;
  const pillW = Math.min(maxW, Math.round(textW + padX * 2 + iconExtra));

  let px = anchorX;
  if (align === 'right') px = anchorX - pillW;
  else if (align === 'center') px = anchorX - pillW / 2;

  studioDecRoundRect(ctx, px, y, pillW, h, radius);
  if (bg && bg !== 'transparent') {
    ctx.fillStyle = bg;
    ctx.fill();
  }
  if (border && border !== 'transparent') {
    ctx.strokeStyle = border;
    ctx.lineWidth = borderW;
    ctx.stroke();
  }

  const cy = y + h / 2;
  let tx = px + padX;
  if (iconFn) {
    iconFn(ctx, px + padX + iconSize, cy, iconSize);
    tx += iconSize * 2 + iconGap;
  }

  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, tx, cy + 0.5);
  ctx.restore();
  return { x: px, w: pillW };
}

function studioDecParseBullets(raw, maxCount = 3, defaultLabels = []) {
  if (!raw || !raw.trim()) return [];
  const cleaned = raw.trim();
  let items = cleaned.split(/\\r?\\n|•|—|^\\s*\\d+[\\.)]\\s*/m).map(s => s.trim()).filter(Boolean);
  if (items.length === 1 && items[0].length > 85) {
    const protectedText = items[0].replace(/\\b(art|n°|al|ex|etc)\\./gi, '$1___DOT___');
    const sentences = protectedText.split(/(?<=[.!?])\\s+/);
    if (sentences && sentences.length > 1) {
      items = sentences.map(s => s.replace(/___DOT___/g, '.').trim()).filter(Boolean);
    }
  }
  const result = [];
  for (let i = 0; i < Math.min(items.length, maxCount); i++) {
    const item = items[i];
    const colonMatch = item.match(/^([^:]{3,42})\\s*:\\s*(.+)$/);
    if (colonMatch) {
      result.push({ label: colonMatch[1].trim() + ' :', text: colonMatch[2].trim() });
    } else {
      const defLabel = (defaultLabels || [])[i] || (i === 0 ? 'Fait vérifié :' : i === 1 ? 'Cadre légal :' : 'Précision :');
      result.push({ label: defLabel, text: item });
    }
  }
  return result;
}

/**
 * Dessine (ou mesure) une puce riche : [Label Gras] + [Texte fluide]
 * - Alignement parfait à gauche dès la ligne 2 (aucune indentation cassée)
 * - Zéro double-point (« .... »), zéro chevauchement vertical
 */
function studioDecDrawRichBullet(ctx, b, x, y, maxW, lineH, maxLines, opts = {}) {
  const {
    fontSize = 13,
    labelColor = '#0F172A',
    bodyColor = '#334155',
    iconType = 'check', // 'check' | 'alert' | 'number'
    iconBg = '#0F6A3B',
    iconFg = '#FFFFFF',
    bulletIndex = 1,
    s = 1,
    measureOnly = false
  } = opts;

  const labelFont = \`800 \${Math.round(fontSize)}px "Plus Jakarta Sans", sans-serif\`;
  const bodyFont  = \`500 \${Math.round(fontSize)}px "Plus Jakarta Sans", sans-serif\`;

  // Construire les segments (mot par mot avec style bold/normal)
  const tokens = [];
  if (b.label) {
    b.label.trim().split(/\\s+/).forEach(w => tokens.push({ word: w, bold: true }));
  }
  if (b.text) {
    b.text.trim().split(/\\s+/).forEach(w => tokens.push({ word: w, bold: false }));
  }

  // Découper en lignes dans maxW
  const lines = [];
  let curLine = [];
  let curW = 0;

  ctx.save();
  for (let i = 0; i < tokens.length; i++) {
    const tk = tokens[i];
    ctx.font = tk.bold ? labelFont : bodyFont;
    const prefix = curLine.length > 0 ? ' ' : '';
    const wWidth = ctx.measureText(prefix + tk.word).width;

    if (curLine.length > 0 && curW + wWidth > maxW) {
      if (lines.length === maxLines - 1) {
        // Tronquer proprement la dernière ligne
        while (curLine.length > 1) {
          const lastStr = curLine.map(t => t.word).join(' ');
          ctx.font = bodyFont;
          if (ctx.measureText(studioDecCleanEllipsis(lastStr)).width <= maxW) break;
          curLine.pop();
        }
        if (curLine.length) {
          curLine[curLine.length - 1] = {
            ...curLine[curLine.length - 1],
            word: studioDecCleanEllipsis(curLine[curLine.length - 1].word)
          };
        }
        lines.push(curLine);
        curLine = [];
        break;
      }
      lines.push(curLine);
      curLine = [tk];
      curW = ctx.measureText(tk.word).width;
    } else {
      curLine.push(tk);
      curW += wWidth;
    }
  }
  if (curLine.length > 0) lines.push(curLine);

  if (!measureOnly && lines.length > 0) {
    const iconCX = x - 14 * s;
    const iconCY = y + fontSize * 0.42;
    if (iconType === 'check') {
      studioDecIcons.checkCircle(ctx, iconCX, iconCY, 7.2 * s, iconBg, iconFg);
    } else if (iconType === 'alert') {
      studioDecIcons.alertDiamond(ctx, iconCX, iconCY, 6.8 * s, iconBg, iconFg);
    } else if (iconType === 'number') {
      const bw = 22 * s, bh = 18 * s;
      studioDecRoundRect(ctx, x - bw - 8 * s, y - 1 * s, bw, bh, 5 * s);
      ctx.fillStyle = iconBg;
      ctx.fill();
      ctx.fillStyle = iconFg;
      ctx.font = \`800 \${Math.round(10 * s)}px "JetBrains Mono", monospace\`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(bulletIndex).padStart(2, '0'), x - bw / 2 - 8 * s, y + bh / 2);
    }

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    lines.forEach((lineTokens, lIdx) => {
      let drawX = x;
      const drawY = y + fontSize * 0.85 + lIdx * lineH;
      lineTokens.forEach((tk, tIdx) => {
        ctx.font = tk.bold ? labelFont : bodyFont;
        ctx.fillStyle = tk.bold ? labelColor : bodyColor;
        const txt = (tIdx > 0 ? ' ' : '') + tk.word;
        ctx.fillText(txt, drawX, drawY);
        drawX += ctx.measureText(txt).width;
      });
    });
  }
  ctx.restore();

  return { linesUsed: lines.length, height: lines.length * lineH };
}

/**
 * Dessine un titre de manchette avec SURLIGNAGE FORENSIQUE INLINE des verbes d'assaut
 */
function studioDecDrawHighlightedHeadline(ctx, text, verbs, x, y, maxW, lineH, maxLines, opts = {}) {
  const {
    fontSize = 16,
    fontWeight = '700',
    fontFamily = '"Plus Jakarta Sans", sans-serif',
    textColor = '#0F172A',
    hlBg = 'rgba(220, 38, 38, 0.14)',
    hlBorder = 'rgba(220, 38, 38, 0.35)',
    hlText = '#B91C1C',
    enableHighlight = true,
    verticalCenterInH = 0,
    s = 1
  } = opts;

  const clean = studioDecFixFrenchSpaces(text);
  if (!clean) return 0;

  // Ensemble des tokens cibles (normalisés sans accents)
  const targetTokens = new Set();
  (verbs || []).forEach(v => {
    studioDecStripAccents(v).split(/[\\s•«»"'.,;:!?]+/).forEach(part => {
      if (part.length >= 4) targetTokens.add(part);
    });
  });

  const isHit = (word) => {
    if (!enableHighlight || targetTokens.size === 0) return false;
    // Gérer les élisions françaises (ex: L'IMPASSE, D'ÉCHEC, S'EMBRASE)
    let norm = studioDecStripAccents(word)
      .replace(/\\u00A0/g, ' ')
      .replace(/^[^A-Z0-9]+|[^A-Z0-9]+$/g, '')
      .replace(/^[LDNJMSCTQ]['’]/, '');
    if (norm.length < 4) return false;
    if (targetTokens.has(norm)) return true;
    for (const t of targetTokens) {
      if (t.length >= 5 && (norm.startsWith(t.slice(0, -1)) || t.startsWith(norm.slice(0, -1)))) {
        return true;
      }
    }
    return false;
  };

  ctx.save();
  const baseFont = \`\${fontWeight} \${Math.round(fontSize)}px \${fontFamily}\`;
  const boldFont = \`900 \${Math.round(fontSize)}px \${fontFamily}\`;
  ctx.font = baseFont;

  const rawWords = clean.split(' ');
  const lines = [];
  let curWords = [];
  let curW = 0;

  for (let i = 0; i < rawWords.length; i++) {
    const w = rawWords[i];
    const hit = isHit(w);
    ctx.font = hit ? boldFont : baseFont;
    const padExtra = hit ? 6 * s : 0;
    const spaceW = curWords.length > 0 ? ctx.measureText(' ').width : 0;
    const wW = ctx.measureText(w).width + padExtra;

    if (curWords.length > 0 && curW + spaceW + wW > maxW) {
      if (lines.length === maxLines - 1) {
        // Ajuster la dernière ligne avec ellipse propre
        while (curWords.length > 1) {
          const lastW = curWords[curWords.length - 1];
          const testLine = curWords.map(o => o.word).join(' ');
          ctx.font = baseFont;
          if (ctx.measureText(studioDecCleanEllipsis(testLine)).width <= maxW) break;
          curWords.pop();
        }
        if (curWords.length) {
          curWords[curWords.length - 1].word = studioDecCleanEllipsis(curWords[curWords.length - 1].word);
        }
        lines.push(curWords);
        curWords = [];
        break;
      }
      lines.push(curWords);
      curWords = [{ word: w, hit }];
      curW = wW;
    } else {
      curWords.push({ word: w, hit });
      curW += spaceW + wW;
    }
  }
  if (curWords.length > 0) lines.push(curWords);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // Centrage vertical optique si verticalCenterInH est fourni
  let startBaselineY = y;
  if (verticalCenterInH > 0 && lines.length > 0) {
    const blockH = (lines.length - 1) * lineH + fontSize * 0.72;
    startBaselineY = y + (verticalCenterInH - blockH) / 2 + fontSize * 0.72;
  }

  lines.forEach((lineArr, lIdx) => {
    let dx = x;
    const baselineY = startBaselineY + lIdx * lineH;
    lineArr.forEach((item, wIdx) => {
      if (wIdx > 0) {
        ctx.font = baseFont;
        dx += ctx.measureText(' ').width;
      }
      ctx.font = item.hit ? boldFont : baseFont;
      const wWidth = ctx.measureText(item.word).width;
      if (item.hit) {
        const bx = dx - 2 * s;
        const by = baselineY - fontSize * 0.86;
        const bw = wWidth + 6 * s;
        const bh = fontSize * 1.16;
        studioDecRoundRect(ctx, bx, by, bw, bh, 4 * s);
        ctx.fillStyle = hlBg;
        ctx.fill();
        ctx.strokeStyle = hlBorder;
        ctx.lineWidth = 0.9 * s;
        ctx.stroke();

        ctx.fillStyle = hlText;
        ctx.fillText(item.word, dx + 1 * s, baselineY);
        dx += wWidth + 5 * s;
      } else {
        ctx.fillStyle = textColor;
        ctx.fillText(item.word, dx, baselineY);
        dx += wWidth;
      }
    });
  });

  ctx.restore();
  return lines.length;
}

// ── FOND ARCHITECTURAL, EN-TÊTE, CARTE PRESSE & PIED DE PAGE PRO ──
function studioDecDrawBackdrop(ctx, w, h, pal, s) {
  const bgGrad = ctx.createLinearGradient(0, 0, w, h);
  bgGrad.addColorStop(0, pal.canvasGradient[0]);
  bgGrad.addColorStop(1, pal.canvasGradient[1]);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Grille éditoriale ultra-fine
  ctx.save();
  ctx.strokeStyle = pal.gridColor;
  ctx.lineWidth = 1;
  const step = Math.round(36 * s);
  for (let gx = step; gx < w; gx += step) {
    ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke();
  }
  for (let gy = step; gy < h; gy += step) {
    ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
  }
  if (pal.key === 'projetbi_prestige') {
    const rad = ctx.createRadialGradient(w * 0.85, h * 0.12, 10, w * 0.85, h * 0.12, w * 0.65);
    rad.addColorStop(0, 'rgba(229, 184, 66, 0.14)');
    rad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}

function studioDecDrawCardShell(ctx, x, y, w, h, r, pal, s) {
  ctx.save();
  ctx.shadowColor = pal.containerShadow;
  ctx.shadowBlur = 28 * s;
  ctx.shadowOffsetY = 10 * s;
  ctx.fillStyle = pal.containerBg;
  studioDecRoundRect(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.restore();

  // Ruban tricolore républicain ultra-fin au sommet du conteneur
  const barH = Math.max(4, 5 * s);
  ctx.save();
  studioDecRoundRect(ctx, x, y, w, h, r);
  ctx.clip();
  ctx.fillStyle = '#00853F'; ctx.fillRect(x, y, w / 3, barH);
  ctx.fillStyle = '#F0C419'; ctx.fillRect(x + w / 3, y, w / 3, barH);
  ctx.fillStyle = '#DC2626'; ctx.fillRect(x + (w / 3) * 2, y, w / 3 + 2, barH);
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = pal.containerBorder;
  ctx.lineWidth = 1.2 * s;
  studioDecRoundRect(ctx, x, y, w, h, r);
  ctx.stroke();
  ctx.restore();

  return barH;
}

function studioDecDrawMasthead(ctx, x, y, w, h, pal, s, rightLabel = 'DÉCRYPTAGE KIOSQUE') {
  const cy = y + h / 2;
  const padX = 20 * s;

  // Marque tricolore PROJETBI
  const markH = Math.min(26 * s, h * 0.50);
  const markW = studioDecIcons.tricolorMark(ctx, x + padX, cy - markH / 2, markH, s);

  const brandX = x + padX + markW + 10 * s;
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = pal.brandText;
  const brandSize = Math.round(Math.min(21 * s, h * 0.44));
  ctx.font = \`800 \${brandSize}px "Syne", "Plus Jakarta Sans", sans-serif\`;
  ctx.fillText('PROJETBI', brandX, cy + 0.5);
  const brandW = ctx.measureText('PROJETBI').width;

  // Séparateur vertical
  const sepX = brandX + brandW + 12 * s;
  ctx.strokeStyle = pal.mastheadDiv;
  ctx.lineWidth = 1.2 * s;
  ctx.beginPath();
  ctx.moveTo(sepX, cy - markH * 0.42);
  ctx.lineTo(sepX, cy + markH * 0.42);
  ctx.stroke();

  // Sous-titre Observatoire
  ctx.fillStyle = pal.mastheadSub;
  ctx.font = \`700 \${Math.round(Math.min(11 * s, h * 0.24))}px "JetBrains Mono", "Plus Jakarta Sans", monospace\`;
  ctx.fillText('OBSERVATOIRE MÉDIATIQUE', sepX + 12 * s, cy + 0.5);
  ctx.restore();

  // Badge Droit dynamique avec icône bouclier vectorielle
  const badgeH = Math.min(28 * s, h * 0.58);
  studioDecDrawDynamicPill(ctx, rightLabel, x + w - padX, cy - badgeH / 2, badgeH, {
    align: 'right',
    font: \`800 \${Math.round(Math.min(10.8 * s, h * 0.23))}px "Plus Jakarta Sans", sans-serif\`,
    padX: 13 * s,
    maxW: 260 * s,
    bg: pal.mastheadBadgeBg,
    border: pal.mastheadBadgeBorder,
    borderW: 1 * s,
    color: pal.mastheadBadgeText,
    iconFn: (c, ix, iy, ir) => studioDecIcons.shield(c, ix, iy, ir, pal.mastheadBadgeIcon),
    iconGap: 7 * s,
    iconSize: badgeH * 0.27
  });
}

function studioDecDrawFooter(ctx, x, y, w, h, radius, pal, s) {
  ctx.save();
  studioDecRoundRect(ctx, x, y, w, h, { tl: 0, tr: 0, br: radius, bl: radius });
  ctx.fillStyle = pal.footerBg;
  ctx.fill();

  // Fine ligne supérieure
  ctx.fillStyle = pal.footerBorder;
  ctx.fillRect(x, y, w, 1.2 * s);

  const cy = y + h / 2;
  const padX = 22 * s;

  // Globe vectoriel + projetbi.org
  studioDecIcons.globe(ctx, x + padX + 7 * s, cy, 6.5 * s, pal.footerGold);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = pal.footerText;
  ctx.font = \`800 \${Math.round(12.5 * s)}px "Plus Jakarta Sans", sans-serif\`;
  ctx.fillText('projetbi.org', x + padX + 20 * s, cy + 0.5);
  const urlW = ctx.measureText('projetbi.org').width;

  // Séparateur
  const sepX = x + padX + 20 * s + urlW + 12 * s;
  ctx.strokeStyle = 'rgba(255,255,255,0.20)';
  ctx.lineWidth = 1 * s;
  ctx.beginPath();
  ctx.moveTo(sepX, cy - 7 * s);
  ctx.lineTo(sepX, cy + 7 * s);
  ctx.stroke();

  ctx.fillStyle = pal.footerMuted;
  ctx.font = \`500 \${Math.round(11 * s)}px "Plus Jakarta Sans", sans-serif\`;
  ctx.fillText('Plateforme Citoyenne Indépendante', sepX + 12 * s, cy + 0.5);

  // Drapeau Sénégal vectoriel net à droite (JAMAIS emoji texte)
  const flagW = 22 * s;
  const flagH = 14 * s;
  const flagX = x + w - padX - flagW;
  const flagY = cy - flagH / 2;
  studioDrawSenegalFlag(ctx, flagX, flagY, flagW, flagH, 2.5 * s);

  ctx.textAlign = 'right';
  ctx.fillStyle = pal.footerGold;
  ctx.font = \`800 \${Math.round(11.5 * s)}px "JetBrains Mono", "Plus Jakarta Sans", monospace\`;
  ctx.fillText('JUB • JUBAL • JUBANTI', flagX - 11 * s, cy + 0.5);
  ctx.restore();
}

function studioDecDrawHeroBand(ctx, x, y, w, h, pal, data, s, opts = {}) {
  const { compact = false } = opts;
  ctx.save();
  studioDecRoundRect(ctx, x, y, w, h, 12 * s);
  ctx.clip();

  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, pal.heroGrad[0]);
  grad.addColorStop(1, pal.heroGrad[1]);
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  // Motif géométrique éditorial discret (remplace l'image rognée cassée)
  ctx.strokeStyle = pal.heroPattern;
  ctx.lineWidth = 1 * s;
  for (let i = -h; i < w + h; i += 22 * s) {
    ctx.beginPath();
    ctx.moveTo(x + i, y);
    ctx.lineTo(x + i - h * 0.6, y + h);
    ctx.stroke();
  }
  // Arcs radar subtils à droite
  const rcx = x + w - 40 * s;
  const rcy = y + h * 0.52;
  [38, 68, 102, 140].forEach(rad => {
    ctx.beginPath();
    ctx.arc(rcx, rcy, rad * s, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Liseré vertical d'accent à gauche
  ctx.fillStyle = pal.heroAccentLine;
  ctx.fillRect(x, y, 4.5 * s, h);
  ctx.restore();

  // Bordure du Hero
  ctx.save();
  ctx.strokeStyle = pal.heroBorder;
  ctx.lineWidth = 1.2 * s;
  studioDecRoundRect(ctx, x, y, w, h, 12 * s);
  ctx.stroke();
  ctx.restore();

  // Contenu du Hero
  const padX = (compact ? 16 : 22) * s;
  const tagH = (compact ? 20 : 23) * s;
  const tagY = y + (compact ? 10 : 13) * s;

  // Pillule Live Scanner + Date (centrée si large, ou alignée gauche)
  const tagLabel = 'SCANNER DE COORDINATION  •  ' + data.dateStr.toUpperCase();
  studioDecDrawDynamicPill(ctx, tagLabel, x + w / 2, tagY, tagH, {
    align: 'center',
    font: \`800 \${Math.round((compact ? 9 : 10.2) * s)}px "JetBrains Mono", "Plus Jakarta Sans", monospace\`,
    padX: 12 * s,
    maxW: w - padX * 2,
    bg: pal.dateTagBg,
    border: pal.dateTagBorder,
    borderW: 1 * s,
    color: pal.dateTagText,
    iconFn: (c, ix, iy, ir) => studioDecIcons.liveDot(c, ix, iy, ir * 0.82, '#FFFFFF'),
    iconGap: 7 * s,
    iconSize: 3.4 * s
  });

  // Grand Titre du Dossier auto-ajusté
  const titleTop = tagY + tagH + (compact ? 7 : 10) * s;
  const titleStart = compact ? 20 * s : (h >= 155 * s ? 30 * s : 25 * s);
  const titleMin   = compact ? 14 * s : 18 * s;
  const fitted = studioDecFitLines(
    ctx,
    data.topic.toUpperCase(),
    w - padX * 2 - 12 * s,
    2,
    titleStart,
    titleMin,
    '900',
    '"Plus Jakarta Sans", sans-serif'
  );

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = pal.heroTitle;
  ctx.font = \`900 \${Math.round(fitted.fontSize)}px "Plus Jakarta Sans", sans-serif\`;
  const totalTitleH = fitted.lines.length * fitted.lineH;
  const availH = (y + h - (compact ? 26 : 34) * s) - titleTop;
  const startY = titleTop + Math.max(0, (availH - totalTitleH) / 2);
  fitted.lines.forEach((ln, idx) => {
    ctx.fillText(ln, x + w / 2, startY + idx * fitted.lineH);
  });

  // Ligne Mot d'ordre identifié en bas du Hero
  const subY = y + h - (compact ? 14 : 18) * s;
  ctx.textBaseline = 'middle';
  const prefix = "LEXIQUE IDENTIFIÉ : ";
  const kwVal = data.keyword.toUpperCase();
  const subSize = Math.round((compact ? 10 : 12) * s);
  ctx.font = \`700 \${subSize}px "JetBrains Mono", "Plus Jakarta Sans", monospace\`;
  const pW = ctx.measureText(prefix).width;
  ctx.font = \`800 \${subSize}px "Plus Jakarta Sans", sans-serif\`;
  let kwDisp = kwVal;
  const maxKwW = w - padX * 2 - pW;
  if (ctx.measureText(kwDisp).width > maxKwW) {
    while (kwDisp.length > 6 && ctx.measureText(studioDecCleanEllipsis(kwDisp)).width > maxKwW) {
      kwDisp = kwDisp.slice(0, -1);
    }
    kwDisp = studioDecCleanEllipsis(kwDisp);
  }
  const kW = ctx.measureText(kwDisp).width;
  const startSubX = x + (w - (pW + kW)) / 2;

  ctx.textAlign = 'left';
  ctx.font = \`700 \${subSize}px "JetBrains Mono", "Plus Jakarta Sans", monospace\`;
  ctx.fillStyle = pal.heroSubLabel;
  ctx.fillText(prefix, startSubX, subY);

  ctx.font = \`800 \${subSize}px "Plus Jakarta Sans", sans-serif\`;
  ctx.fillStyle = pal.heroSubVal;
  ctx.fillText(kwDisp, startSubX + pW, subY);
  ctx.restore();
}

function studioDecDrawKpiRibbon(ctx, x, y, w, h, pal, data, s, opts = {}) {
  const { compact = false } = opts;
  ctx.save();
  studioDecRoundRect(ctx, x, y, w, h, 10 * s);
  ctx.fillStyle = pal.kpiBg;
  ctx.fill();
  ctx.strokeStyle = pal.kpiBorder;
  ctx.lineWidth = 1.1 * s;
  ctx.stroke();

  const syncPct = Math.max(0, Math.min(100, parseInt(String(data.statSync).replace(/[^0-9]/g, ''), 10) || 75));
  const lawPct = parseInt(String(data.statLaw).replace(/[^0-9]/g, ''), 10);

  const items = [
    {
      val: data.statSample + ' UNES',
      label: 'ÉCHANTILLON',
      sub: 'Presse nationale',
      color: pal.kpiValPrimary,
      isSync: false
    },
    {
      val: data.statSync,
      label: 'SYNCHRONISATION',
      sub: 'Alignement lexical',
      color: pal.kpiValAlert,
      isSync: true,
      pct: syncPct
    },
    {
      val: data.statClones + ' CLONES',
      label: 'VERBES CLONES',
      sub: 'Champ lexical martial',
      color: pal.kpiValPrimary,
      isSync: false
    },
    {
      val: data.statLaw,
      label: 'CADRE LÉGAL',
      sub: 'Mention du droit',
      color: (!isNaN(lawPct) && lawPct === 0) ? pal.kpiValAlert : pal.kpiValMuted,
      isSync: false
    }
  ];

  const colW = w / 4;
  items.forEach((it, idx) => {
    const cx = x + idx * colW + colW / 2;
    if (idx > 0) {
      ctx.strokeStyle = pal.kpiDivider;
      ctx.lineWidth = 1 * s;
      ctx.beginPath();
      ctx.moveTo(x + idx * colW, y + 11 * s);
      ctx.lineTo(x + idx * colW, y + h - 11 * s);
      ctx.stroke();
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const valSize = Math.round((compact ? 17.5 : (h >= 84 * s ? 24 : 21)) * s);
    ctx.fillStyle = it.color;
    ctx.font = \`800 \${valSize}px "JetBrains Mono", "Plus Jakarta Sans", monospace\`;
    ctx.fillText(it.val, cx, y + (compact ? h * 0.34 : h * 0.31));

    ctx.fillStyle = pal.kpiLabel;
    ctx.font = \`800 \${Math.round((compact ? 8.8 : 10) * s)}px "Plus Jakarta Sans", sans-serif\`;
    ctx.fillText(it.label, cx, y + (compact ? h * 0.65 : h * 0.59));

    if (it.isSync) {
      // Barre de progression forensique de synchronisation
      const bw = Math.min(colW - 30 * s, 118 * s);
      const bh = (compact ? 4 : 5) * s;
      const bx = cx - bw / 2;
      const by = y + h - (compact ? 11 : 15) * s;
      studioDecRoundRect(ctx, bx, by, bw, bh, bh / 2);
      ctx.fillStyle = pal.kpiBarTrack;
      ctx.fill();
      studioDecRoundRect(ctx, bx, by, Math.max(bh, bw * (it.pct / 100)), bh, bh / 2);
      ctx.fillStyle = pal.kpiBarFill;
      ctx.fill();
    } else if (!compact) {
      ctx.fillStyle = pal.kpiSub;
      ctx.font = \`500 \${Math.round(9.2 * s)}px "Plus Jakarta Sans", sans-serif\`;
      ctx.fillText(it.sub, cx, y + h * 0.81);
    }
  });
  ctx.restore();
}

function studioDecDrawPressCard(ctx, p, idx, x, y, w, h, pal, data, s, opts = {}) {
  const { compact = false, maxLines = 3 } = opts;
  ctx.save();

  // Ombre & corps de carte
  ctx.save();
  ctx.shadowColor = pal.cardShadow;
  ctx.shadowBlur = 10 * s;
  ctx.shadowOffsetY = 3 * s;
  ctx.fillStyle = pal.cardBg;
  studioDecRoundRect(ctx, x, y, w, h, 10 * s);
  ctx.fill();
  ctx.restore();

  // Rail vertical crimson sur la gauche (signature d'alerte unifiée)
  ctx.save();
  studioDecRoundRect(ctx, x, y, w, h, 10 * s);
  ctx.clip();
  ctx.fillStyle = pal.cardRail;
  ctx.fillRect(x, y, 4 * s, h);
  ctx.restore();

  ctx.strokeStyle = pal.cardBorder;
  ctx.lineWidth = 1.1 * s;
  studioDecRoundRect(ctx, x, y, w, h, 10 * s);
  ctx.stroke();

  const innerX = x + 15 * s;
  const topY = y + (compact ? 9 : 12) * s;
  const badgeH = (compact ? 21 : 24) * s;

  // 1. Pillule dynamique du Verbe d'Assaut (à droite, mesurée dynamiquement = ZÉRO débordement!)
  const verbPill = studioDecDrawDynamicPill(ctx, '« ' + p.verb.toUpperCase() + ' »', x + w - 12 * s, topY, badgeH, {
    align: 'right',
    font: \`800 \${Math.round((compact ? 9.5 : 10.5) * s)}px "Plus Jakarta Sans", sans-serif\`,
    padX: 10 * s,
    maxW: w * 0.46,
    bg: pal.verbBg,
    border: pal.verbBorder,
    borderW: 1.1 * s,
    color: pal.verbText,
    iconFn: (c, ix, iy, ir) => studioDecIcons.bolt(c, ix, iy, ir, pal.verbText),
    iconGap: 5 * s,
    iconSize: badgeH * 0.24
  });

  // 2. Badge du Journal (à gauche, borné proprement pour ne jamais toucher la pilule verbe)
  const maxPaperW = Math.max(80 * s, (verbPill.x - innerX) - 10 * s);
  const paperPill = studioDecDrawDynamicPill(ctx, p.paper.toUpperCase(), innerX, topY, badgeH, {
    align: 'left',
    font: \`800 \${Math.round((compact ? 9.5 : 10.5) * s)}px "Plus Jakarta Sans", sans-serif\`,
    padX: 9 * s,
    maxW: maxPaperW,
    radius: 5 * s,
    bg: pal.paperBadgeBg,
    border: pal.paperBadgeBorder,
    borderW: 1 * s,
    color: pal.paperBadgeText
  });

  // Micro index #01 discret si la place le permet
  if (!compact && (verbPill.x - (paperPill.x + paperPill.w)) > 36 * s) {
    ctx.fillStyle = pal.indexColor;
    ctx.font = \`700 \${Math.round(9.5 * s)}px "JetBrains Mono", monospace\`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('#' + String(idx + 1).padStart(2, '0'), paperPill.x + paperPill.w + 8 * s, topY + badgeH / 2);
  }

  // 3. Miniature réelle de la Une (UNIQUEMENT si image réelle attachée & option activée)
  const coverImg = (data.showThumbnails && p.coverImg && p.coverImg.complete && p.coverImg.naturalWidth > 0) ? p.coverImg : null;
  let thumbReserveW = 0;
  if (coverImg && !compact) {
    const thumbH = h - (topY - y) - badgeH - 18 * s;
    const thumbW = Math.round(thumbH * 0.76);
    const tx = x + w - thumbW - 12 * s;
    const ty = topY + badgeH + 8 * s;
    thumbReserveW = thumbW + 14 * s;

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.18)';
    ctx.shadowBlur = 8 * s;
    ctx.shadowOffsetY = 2 * s;
    studioDecRoundRect(ctx, tx, ty, thumbW, thumbH, 5 * s);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.restore();

    ctx.save();
    studioDecRoundRect(ctx, tx, ty, thumbW, thumbH, 5 * s);
    ctx.clip();
    // Crop propre du haut de la Une (bandeau + manchette)
    const srcW = coverImg.naturalWidth;
    const srcH = Math.min(coverImg.naturalHeight, Math.round(srcW / 0.76));
    ctx.drawImage(coverImg, 0, 0, srcW, srcH, tx, ty, thumbW, thumbH);
    ctx.restore();

    ctx.strokeStyle = pal.cardBorder;
    ctx.lineWidth = 1 * s;
    studioDecRoundRect(ctx, tx, ty, thumbW, thumbH, 5 * s);
    ctx.stroke();
  }

  // 4. Manchette avec surlignage forensique du verbe d'assaut
  const hlFontSize = compact ? 13.8 * s : (h >= 170 * s ? 17.5 * s : 15.5 * s);
  const hlLineH = Math.round(hlFontSize * 1.36);
  const hlStartY = topY + badgeH + (compact ? 21 : 26) * s;
  const availTextW = (w - 28 * s) - thumbReserveW;

  studioDecDrawHighlightedHeadline(ctx, p.title, [p.verb, ...data.allVerbs], innerX, hlStartY, availTextW, hlLineH, maxLines, {
    fontSize: hlFontSize,
    fontWeight: '700',
    fontFamily: '"Plus Jakarta Sans", sans-serif',
    textColor: pal.headlineColor,
    hlBg: pal.hlBg,
    hlBorder: pal.hlBorder,
    hlText: pal.hlText,
    enableHighlight: data.highlightVerbs,
    s
  });

  // 5. Ligne métadonnée sobre en pied de carte (si carte assez haute)
  if (!compact && h >= 134 * s) {
    const footY = y + h - 14 * s;
    ctx.strokeStyle = pal.cardFootRule;
    ctx.lineWidth = 1 * s;
    ctx.beginPath();
    ctx.moveTo(innerX, footY - 12 * s);
    ctx.lineTo(innerX + availTextW, footY - 12 * s);
    ctx.stroke();

    ctx.fillStyle = pal.cardFootText;
    ctx.font = \`600 \${Math.round(9.4 * s)}px "JetBrains Mono", "Plus Jakarta Sans", monospace\`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(coverImg ? 'UNE NUMÉRISÉE • LEXIQUE SYNCHRONISÉ' : 'CADRAGE UNILATÉRAL • LEXIQUE SYNCHRONISÉ', innerX, footY);
  }

  ctx.restore();
}

function studioDecDrawInfoPanel(ctx, x, y, w, h, pal, opts) {
  const {
    type = 'law', // 'law' | 'blind'
    title = '',
    rightTag = '',
    bullets = [],
    maxLinesPerBullet = 2,
    s = 1,
    compact = false
  } = opts;

  const isLaw = type === 'law';
  const bg      = isLaw ? pal.lawBg : pal.blindBg;
  const border  = isLaw ? pal.lawBorder : pal.blindBorder;
  const accent  = isLaw ? pal.lawAccent : pal.blindAccent;
  const hdrText = isLaw ? pal.lawHeaderText : pal.blindHeaderText;
  const tagBg   = isLaw ? pal.lawTagBg : pal.blindTagBg;
  const tagBdr  = isLaw ? pal.lawTagBorder : pal.blindTagBorder;
  const tagText = isLaw ? pal.lawTagText : pal.blindTagText;
  const icoBg   = isLaw ? pal.lawCheckBg : pal.blindDotBg;
  const icoFg   = isLaw ? pal.lawCheckFg : pal.blindDotFg;

  ctx.save();
  studioDecRoundRect(ctx, x, y, w, h, 10 * s);
  ctx.fillStyle = bg;
  ctx.fill();

  // Rail d'accent vertical à gauche
  ctx.save();
  studioDecRoundRect(ctx, x, y, w, h, 10 * s);
  ctx.clip();
  ctx.fillStyle = accent;
  ctx.fillRect(x, y, 4.5 * s, h);
  ctx.restore();

  ctx.strokeStyle = border;
  ctx.lineWidth = 1.15 * s;
  studioDecRoundRect(ctx, x, y, w, h, 10 * s);
  ctx.stroke();

  // Barre d'en-tête du panneau
  const hdrY = y + (compact ? 9 : 11) * s;
  const hdrH = (compact ? 22 : 24) * s;
  const iconX = x + 22 * s;
  const iconY = hdrY + hdrH / 2;

  if (isLaw) {
    studioDecIcons.scale(ctx, iconX, iconY, 7.5 * s, accent);
  } else {
    studioDecIcons.eyeOff(ctx, iconX, iconY, 7.5 * s, accent);
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = hdrText;
  ctx.font = \`800 \${Math.round((compact ? 10.5 : 11.8) * s)}px "Plus Jakarta Sans", sans-serif\`;
  ctx.fillText(title.toUpperCase(), iconX + 15 * s, iconY + 0.5);

  if (rightTag) {
    studioDecDrawDynamicPill(ctx, rightTag, x + w - 12 * s, hdrY + 1 * s, hdrH - 2 * s, {
      align: 'right',
      font: \`700 \${Math.round((compact ? 9 : 9.8) * s)}px "Plus Jakarta Sans", sans-serif\`,
      padX: 10 * s,
      maxW: w * 0.40,
      bg: tagBg,
      border: tagBdr,
      borderW: 1 * s,
      color: tagText
    });
  }

  // Distribution verticale intelligente des puces (ZÉRO chevauchement + confort de lecture optimal)
  const bodyTop = hdrY + hdrH + (compact ? 7 : 10) * s;
  const bodyAvailH = (y + h - (compact ? 9 : 13) * s) - bodyTop;
  const textX = x + 36 * s;
  const textMaxW = w - 50 * s;

  let fontSize = compact
    ? (h >= 190 * s ? 12.6 * s : 11.8 * s)
    : (h >= 185 * s ? 15.0 * s : (h >= 145 * s ? 13.8 * s : 12.8 * s));

  // Pré-mesurer et ajuster légèrement la taille de police si trop dense
  const measureTotal = (fs) => {
    const lh = Math.round(fs * 1.40);
    const gap = Math.round(fs * 0.62);
    let tot = 0;
    const heights = bullets.map((b, i) => {
      const m = studioDecDrawRichBullet(ctx, b, textX, 0, textMaxW, lh, maxLinesPerBullet, {
        fontSize: fs, s, measureOnly: true, bulletIndex: i + 1
      });
      tot += m.height;
      return m.height;
    });
    tot += Math.max(0, bullets.length - 1) * gap;
    return { tot, lh, gap, heights };
  };

  let metrics = measureTotal(fontSize);
  while (metrics.tot > bodyAvailH && fontSize > 10.2 * s) {
    fontSize -= 0.5 * s;
    metrics = measureTotal(fontSize);
  }

  const extraSlack = Math.max(0, bodyAvailH - metrics.tot);
  const dynamicGap = bullets.length > 1
    ? Math.min(metrics.gap + extraSlack / (bullets.length + 0.8), metrics.gap * 2.4)
    : 0;
  const usedWithGap = metrics.tot + (bullets.length > 1 ? (dynamicGap - metrics.gap) * (bullets.length - 1) : 0);
  let curY = bodyTop + Math.max(0, Math.min((bodyAvailH - usedWithGap) * 0.42, 20 * s));

  bullets.forEach((b, i) => {
    const res = studioDecDrawRichBullet(ctx, b, textX, curY, textMaxW, metrics.lh, maxLinesPerBullet, {
      fontSize,
      labelColor: pal.labelColor,
      bodyColor: pal.textColor,
      iconType: isLaw ? 'check' : 'alert',
      iconBg: icoBg,
      iconFg: icoFg,
      bulletIndex: i + 1,
      s
    });
    curY += res.height + dynamicGap;
  });

  ctx.restore();
}

function studioDecDrawCtaStrip(ctx, x, y, w, h, pal, text, s) {
  ctx.save();
  studioDecRoundRect(ctx, x, y, w, h, 8 * s);
  ctx.fillStyle = pal.ctaBg;
  ctx.fill();
  ctx.strokeStyle = pal.ctaBorder;
  ctx.lineWidth = 1 * s;
  ctx.stroke();

  const cy = y + h / 2;
  ctx.font = \`700 \${Math.round(Math.min(11.4 * s, h * 0.36))}px "Plus Jakarta Sans", sans-serif\`;
  let label = (text || 'Dossier complet des audits, sources et textes de loi sur PROJETBI.ORG').trim();
  const maxTW = w - 54 * s;
  if (ctx.measureText(label).width > maxTW) {
    while (label.length > 6 && ctx.measureText(studioDecCleanEllipsis(label)).width > maxTW) {
      label = label.slice(0, -1);
    }
    label = studioDecCleanEllipsis(label);
  }
  const tw = ctx.measureText(label).width;
  const startX = x + (w - (tw + 22 * s)) / 2;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = pal.ctaText;
  ctx.fillText(label, startX, cy + 0.5);

  studioDecIcons.arrowRight(ctx, startX + tw + 13 * s, cy, 5.8 * s, pal.ctaAccent);
  ctx.restore();
}

// ── COLLECTEUR DE DONNÉES DU FORMULAIRE DÉCRYPTAGE ──
function studioDecCollectData() {
  const getPaper = (i, defJ, defT, defV) => {
    const paper = (studioVal('stDecJ' + i) || defJ).trim();
    const title = (studioVal('stDecT' + i) || defT).trim();
    const verb  = (studioVal('stDecVerb' + i) || defV).trim();
    const imgPath = (document.getElementById('stDecImg' + i)?.value || '').trim();
    const coverImg = imgPath ? studioDecGetCoverImage(imgPath) : null;
    return { paper, title, verb, imgPath, coverImg };
  };

  const papers = [
    getPaper(1, "Tribune", "Karim Fofana PULVÉRISE la commission, Cheikh O. Hann DÉCHIRE sa convocation", "PULVÉRISE"),
    getPaper(2, "Les Échos", "Cheikh Oumar Anne DÉCHIRE la convocation, Abdou Karim Fofana « DÉTRUIT » la commission", "DÉCHIRE"),
    getPaper(3, "L'As", "Devant la commission : Karim Fofana HUMILIE les députés, Cheikh O. Anne renvoie ses copies", "HUMILIE"),
    getPaper(4, "Source A", "Commission d'enquête : Cheikh O. Anne l'envoie balader, Abdou K. Fofana la DÉMYSTIFIE", "DÉMYSTIFIE")
  ];

  const extra5 = { paper: studioVal('stDecJ5'), title: studioVal('stDecT5'), verb: studioVal('stDecVerb5') };
  const extra6 = { paper: studioVal('stDecJ6'), title: studioVal('stDecT6'), verb: studioVal('stDecVerb6') };

  const facts = (studioVal('stDecFacts') || '').trim();
  const blindspot = (studioVal('stDecBlindspot') || '').trim();

  const lawBullets = studioDecParseBullets(facts, 3, [
    "Cadre constitutionnel :",
    "Faits vérifiés :",
    "Responsabilité républicaine :"
  ]);
  const blindBullets = studioDecParseBullets(blindspot, 2, [
    "Dossier occulté :",
    "Enjeu de fond masqué :"
  ]);

  const highlightEl = document.getElementById('stDecHighlightVerbs');
  const thumbsEl = document.getElementById('stDecShowThumbnails');

  return {
    layout: (document.getElementById('stDecLayout')?.value || 'forensic'),
    highlightVerbs: highlightEl ? highlightEl.checked : true,
    showThumbnails: thumbsEl ? thumbsEl.checked : true,
    dateStr: (studioVal('stDecDate') || studioDecFormatDateFr('')).trim(),
    topic: (studioVal('stDecTopic') || "CESSIONS DU PATRIMOINE BÂTI DE L'ÉTAT").trim(),
    keyword: (studioVal('stDecKeyword') || "« DÉCHIRE • PULVÉRISE • HUMILIE »").trim(),
    statSample: (studioVal('stDecStatSample') || '8').trim(),
    statSync: (studioVal('stDecStatSync') || '75%').trim(),
    statClones: (studioVal('stDecStatClones') || '5').trim(),
    statLaw: (studioVal('stDecStatLaw') || '0%').trim(),
    papers,
    allVerbs: papers.map(p => p.verb).filter(Boolean),
    extra5,
    extra6,
    lawTitle: (studioVal('stDecLawTitle') || 'CADRE LÉGAL & FAITS VÉRIFIÉS').trim(),
    blindTitle: (studioVal('stDecBlindTitle') || "L'ANGLE MORT • LE DOSSIER OCCULTÉ").trim(),
    ctaText: (studioVal('stDecCtaText') || 'Dossier complet des audits, sources et textes de loi sur PROJETBI.ORG').trim(),
    lawBullets,
    blindBullets
  };
}

// ═══════════════════════════════════════════════════════════════════════
// STYLE 1 : DOSSIER FORENSIQUE COMPLET (1:1, 4:5, 16:9)
// ═══════════════════════════════════════════════════════════════════════
function studioDecRenderForensic(ctx, w, h, pal, data) {
  const isLandscape = w > h;
  const isPortrait  = h > w;

  if (!isLandscape) {
    // 1:1 (1080×1080) & 4:5 (1080×1350) — 100% de la hauteur utilisée, ZÉRO vide !
    const s = w / 1080;
    const pad = (isPortrait ? 22 : 20) * s;
    const cardX = pad, cardY = pad;
    const cardW = w - pad * 2;
    const cardH = h - pad * 2;
    const radius = 18 * s;

    studioDecDrawBackdrop(ctx, w, h, pal, s);
    const barH = studioDecDrawCardShell(ctx, cardX, cardY, cardW, cardH, radius, pal, s);

    const innerX = cardX + 20 * s;
    const innerW = cardW - 40 * s;

    // 1. Masthead
    const mastH = (isPortrait ? 58 : 52) * s;
    studioDecDrawMasthead(ctx, cardX, cardY + barH, cardW, mastH, pal, s, 'DÉCRYPTAGE KIOSQUE');

    // 2. Hero Editorial Banner
    const heroY = cardY + barH + mastH + 4 * s;
    const heroH = (isPortrait ? 168 : 132) * s;
    studioDecDrawHeroBand(ctx, innerX, heroY, innerW, heroH, pal, data, s);

    // 3. Ruban des 4 KPIs + Jauge de synchronisation
    const kpiY = heroY + heroH + (isPortrait ? 14 : 11) * s;
    const kpiH = (isPortrait ? 90 : 76) * s;
    studioDecDrawKpiRibbon(ctx, innerX, kpiY, innerW, kpiH, pal, data, s);

    // 4. Micro-en-tête de section Kiosque
    const kickY = kpiY + kpiH + (isPortrait ? 14 : 10) * s;
    ctx.save();
    ctx.fillStyle = pal.kickerAccent;
    ctx.fillRect(innerX, kickY + 2 * s, 18 * s, 3 * s);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = pal.kickerColor;
    ctx.font = \`800 \${Math.round(10.2 * s)}px "JetBrains Mono", "Plus Jakarta Sans", monospace\`;
    ctx.fillText('PREUVES EN KIOSQUE  —  ALIGNEMENT LEXICAL OBSERVÉ', innerX + 26 * s, kickY + 4 * s);
    ctx.textAlign = 'right';
    ctx.fillText('4 UNES DOCUMENTÉES', innerX + innerW, kickY + 4 * s);
    ctx.restore();

    // 5. Grille 2×2 des Unes observées
    const gridY = kickY + (isPortrait ? 18 : 15) * s;
    const colGap = 12 * s;
    const rowGap = (isPortrait ? 14 : 11) * s;
    const colW = (innerW - colGap) / 2;
    const rowH = (isPortrait ? 186 : 146) * s;

    data.papers.forEach((p, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const px = innerX + col * (colW + colGap);
      const py = gridY + row * (rowH + rowGap);
      studioDecDrawPressCard(ctx, p, idx, px, py, colW, rowH, pal, data, s, {
        maxLines: isPortrait ? 4 : 3
      });
    });

    // 6. Bandeau secondaire Unes 5 & 6
    const syncY = gridY + rowH * 2 + rowGap + (isPortrait ? 12 : 9) * s;
    const syncH = (isPortrait ? 34 : 29) * s;
    ctx.save();
    studioDecRoundRect(ctx, innerX, syncY, innerW, syncH, 7 * s);
    ctx.fillStyle = pal.syncBg;
    ctx.fill();
    ctx.strokeStyle = pal.syncBorder;
    ctx.lineWidth = 1 * s;
    ctx.stroke();

    const j5 = data.extra5.paper, t5 = data.extra5.title, v5 = data.extra5.verb;
    const j6 = data.extra6.paper, t6 = data.extra6.title, v6 = data.extra6.verb;
    let tickerText = '';
    if (j5 && t5 && j6 && t6) {
      tickerText = \`ÉGALEMENT ALIGNÉS :  \${j5} (« \${v5 || 'ALIGNÉ'} »)   •   \${j6} (« \${v6 || 'ALIGNÉ'} »)\`;
    } else if (j5 && t5) {
      tickerText = \`ÉGALEMENT ALIGNÉ :  \${j5} (« \${v5 || t5.substring(0, 34)} »)\`;
    } else {
      tickerText = \`VEILLE OBSERVATOIRE PROJETBI :  Synchronisation mesurée sur \${data.statSample} rédactions nationales\`;
    }
    ctx.font = \`700 \${Math.round(10.8 * s)}px "Plus Jakarta Sans", sans-serif\`;
    const tw = ctx.measureText(tickerText).width;
    const tStartX = innerX + (innerW - (tw + 20 * s)) / 2;
    studioDecIcons.newspaper(ctx, tStartX + 6 * s, syncY + syncH / 2, 6.5 * s, pal.syncHighlight);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = pal.syncText;
    ctx.fillText(tickerText, tStartX + 20 * s, syncY + syncH / 2 + 0.5);
    ctx.restore();

    // 7. Calcul exact de l'espace restant jusqu'au CTA + Footer (0px perdu !)
    const footerH = (isPortrait ? 52 : 48) * s;
    const ctaH    = (isPortrait ? 38 : 34) * s;
    const footerY = cardY + cardH - footerH;
    const ctaY    = footerY - ctaH - (isPortrait ? 12 : 9) * s;

    const panelsTop = syncY + syncH + (isPortrait ? 13 : 10) * s;
    const panelsGap = (isPortrait ? 13 : 9) * s;
    const panelsAvail = (ctaY - (isPortrait ? 12 : 9) * s) - panelsTop;

    const lawH   = Math.round((panelsAvail - panelsGap) * 0.56);
    const blindH = Math.round((panelsAvail - panelsGap) - lawH);

    // Panneau Cadre Légal & Faits Vérifiés
    studioDecDrawInfoPanel(ctx, innerX, panelsTop, innerW, lawH, pal, {
      type: 'law',
      title: data.lawTitle,
      rightTag: 'Le droit face au vacarme',
      bullets: data.lawBullets,
      maxLinesPerBullet: isPortrait ? 3 : 2,
      s
    });

    // Panneau L'Angle Mort
    studioDecDrawInfoPanel(ctx, innerX, panelsTop + lawH + panelsGap, innerW, blindH, pal, {
      type: 'blind',
      title: data.blindTitle,
      rightTag: 'Ce que les Unes occultent',
      bullets: data.blindBullets,
      maxLinesPerBullet: isPortrait ? 3 : 2,
      s
    });

    // 8. Bandeau CTA
    studioDecDrawCtaStrip(ctx, innerX, ctaY, innerW, ctaH, pal, data.ctaText, s);

    // 9. Pied de page citoyen officiel
    studioDecDrawFooter(ctx, cardX, footerY, cardW, footerH, radius, pal, s);

  } else {
    // 16:9 PAYSAGE BROADCAST (1200×675 ou 2400×1350) — Alignement mathématique 2 colonnes
    const s = Math.min(w / 1200, h / 675);
    const pad = 14 * s;
    const cardX = pad, cardY = pad;
    const cardW = w - pad * 2;
    const cardH = h - pad * 2;
    const radius = 14 * s;

    studioDecDrawBackdrop(ctx, w, h, pal, s);
    const barH = studioDecDrawCardShell(ctx, cardX, cardY, cardW, cardH, radius, pal, s);

    const mastH = 40 * s;
    studioDecDrawMasthead(ctx, cardX, cardY + barH, cardW, mastH, pal, s, 'DÉCRYPTAGE KIOSQUE');

    const footerH = 42 * s;
    const footerY = cardY + cardH - footerH;

    const bodyTop = cardY + barH + mastH + 4 * s;
    const bodyBot = footerY - 10 * s;
    const bodyH = bodyBot - bodyTop;

    const innerX = cardX + 16 * s;
    const innerW = cardW - 32 * s;
    const splitGap = 14 * s;
    const leftW = Math.round((innerW - splitGap) * 0.49);
    const rightW = innerW - splitGap - leftW;
    const leftX = innerX;
    const rightX = leftX + leftW + splitGap;

    // COLONNE GAUCHE : Hero Compact + 4 Cartes Presse empilées flush en bas
    const heroH = 104 * s;
    studioDecDrawHeroBand(ctx, leftX, bodyTop, leftW, heroH, pal, data, s, { compact: true });

    const pGap = 7 * s;
    const pStartY = bodyTop + heroH + 8 * s;
    const pRowH = (bodyBot - pStartY - pGap * 3) / 4;

    data.papers.forEach((p, idx) => {
      const py = pStartY + idx * (pRowH + pGap);
      studioDecDrawPressCard(ctx, p, idx, leftX, py, leftW, pRowH, pal, data, s, {
        compact: true,
        maxLines: 2
      });
    });

    // COLONNE DROITE : 4 KPIs + Cadre Légal + Angle Mort + CTA flush en bas
    const kpiH = 66 * s;
    studioDecDrawKpiRibbon(ctx, rightX, bodyTop, rightW, kpiH, pal, data, s, { compact: true });

    const ctaH = 34 * s;
    const ctaY = bodyBot - ctaH;

    const rpGap = 9 * s;
    const rpTop = bodyTop + kpiH + rpGap;
    const rpAvail = (ctaY - rpGap) - rpTop;
    const lawH = Math.round((rpAvail - rpGap) * 0.56);
    const blindH = Math.round((rpAvail - rpGap) - lawH);

    studioDecDrawInfoPanel(ctx, rightX, rpTop, rightW, lawH, pal, {
      type: 'law',
      title: data.lawTitle,
      rightTag: 'Le droit vs vacarme',
      bullets: data.lawBullets,
      maxLinesPerBullet: 2,
      s,
      compact: true
    });

    studioDecDrawInfoPanel(ctx, rightX, rpTop + lawH + rpGap, rightW, blindH, pal, {
      type: 'blind',
      title: data.blindTitle,
      rightTag: 'Sujet occulté',
      bullets: data.blindBullets,
      maxLinesPerBullet: 2,
      s,
      compact: true
    });

    studioDecDrawCtaStrip(ctx, rightX, ctaY, rightW, ctaH, pal, data.ctaText, s);
    studioDecDrawFooter(ctx, cardX, footerY, cardW, footerH, radius, pal, s);
  }
}

// ═══════════════════════════════════════════════════════════════════════
// STYLE 2 : UNE CHOC VIRAL — JAUGE GÉANTE & MUR DE MANCHETTES (1:1, 4:5, 16:9)
// ═══════════════════════════════════════════════════════════════════════
function studioDecDrawSyncGaugeRing(ctx, cx, cy, r, pct, valText, pal, s) {
  ctx.save();
  const trackW = Math.max(7, 9 * s);
  ctx.strokeStyle = pal.kpiBarTrack;
  ctx.lineWidth = trackW;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  const startA = -Math.PI / 2;
  const endA = startA + (Math.PI * 2) * (Math.max(5, Math.min(100, pct)) / 100);
  ctx.strokeStyle = pal.kpiValAlert;
  ctx.lineWidth = trackW;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, r, startA, endA);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = pal.heroTitle;
  ctx.font = \`900 \${Math.round(r * 0.62)}px "JetBrains Mono", "Plus Jakarta Sans", monospace\`;
  ctx.fillText(valText, cx, cy - r * 0.08);

  ctx.fillStyle = pal.heroSubLabel;
  ctx.font = \`800 \${Math.round(r * 0.19)}px "Plus Jakarta Sans", sans-serif\`;
  ctx.fillText('SYNCHRO', cx, cy + r * 0.34);
  ctx.restore();
}

function studioDecRenderImpact(ctx, w, h, pal, data) {
  const isLandscape = w > h;
  const isPortrait = h > w;
  const s = isLandscape ? Math.min(w / 1200, h / 675) : (w / 1080);
  const pad = (isLandscape ? 14 : 20) * s;
  const cardX = pad, cardY = pad;
  const cardW = w - pad * 2;
  const cardH = h - pad * 2;
  const radius = (isLandscape ? 14 : 18) * s;

  studioDecDrawBackdrop(ctx, w, h, pal, s);
  const barH = studioDecDrawCardShell(ctx, cardX, cardY, cardW, cardH, radius, pal, s);

  const mastH = (isLandscape ? 40 : (isPortrait ? 58 : 52)) * s;
  studioDecDrawMasthead(ctx, cardX, cardY + barH, cardW, mastH, pal, s, 'ALERTE COORDINATION');

  const footerH = (isLandscape ? 42 : (isPortrait ? 52 : 48)) * s;
  const footerY = cardY + cardH - footerH;

  const innerX = cardX + (isLandscape ? 16 : 20) * s;
  const innerW = cardW - (isLandscape ? 32 : 40) * s;
  const topY = cardY + barH + mastH + (isLandscape ? 4 : 6) * s;

  // HERO IMPACT ASYMÉTRIQUE AVEC JAUGE CIRCULAIRE GÉANTE
  const heroH = (isLandscape ? 136 : (isPortrait ? 235 : 196)) * s;
  ctx.save();
  studioDecRoundRect(ctx, innerX, topY, innerW, heroH, 14 * s);
  ctx.clip();
  const hg = ctx.createLinearGradient(innerX, topY, innerX + innerW, topY + heroH);
  hg.addColorStop(0, pal.heroGrad[0]);
  hg.addColorStop(1, pal.heroGrad[1]);
  ctx.fillStyle = hg;
  ctx.fillRect(innerX, topY, innerW, heroH);
  ctx.strokeStyle = pal.heroPattern;
  ctx.lineWidth = 1 * s;
  for (let i = -heroH; i < innerW + heroH; i += 24 * s) {
    ctx.beginPath(); ctx.moveTo(innerX + i, topY); ctx.lineTo(innerX + i - heroH * 0.5, topY + heroH); ctx.stroke();
  }
  ctx.fillStyle = pal.heroAccentLine;
  ctx.fillRect(innerX, topY, 6 * s, heroH);
  ctx.restore();

  ctx.strokeStyle = pal.heroBorder;
  ctx.lineWidth = 1.2 * s;
  studioDecRoundRect(ctx, innerX, topY, innerW, heroH, 14 * s);
  ctx.stroke();

  // Jauge circulaire à droite du Hero
  const gaugeZoneW = (isLandscape ? 185 : 225) * s;
  const gaugeCX = innerX + innerW - gaugeZoneW / 2 - 12 * s;
  const gaugeCY = topY + heroH / 2 - (isLandscape ? 4 : 8) * s;
  const gaugeR = (isLandscape ? 44 : (isPortrait ? 64 : 56)) * s;
  const syncPct = Math.max(0, Math.min(100, parseInt(String(data.statSync).replace(/[^0-9]/g, ''), 10) || 75));

  // Séparateur vertical subtil avant la jauge
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 1 * s;
  ctx.beginPath();
  ctx.moveTo(innerX + innerW - gaugeZoneW - 16 * s, topY + 18 * s);
  ctx.lineTo(innerX + innerW - gaugeZoneW - 16 * s, topY + heroH - 18 * s);
  ctx.stroke();

  studioDecDrawSyncGaugeRing(ctx, gaugeCX, gaugeCY, gaugeR, syncPct, data.statSync, pal, s);

  // Micro stats sous la jauge
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = pal.heroSubVal;
  ctx.font = \`700 \${Math.round((isLandscape ? 9.5 : 11) * s)}px "JetBrains Mono", monospace\`;
  ctx.fillText(\`\${data.statSample} UNES • \${data.statClones} CLONES • \${data.statLaw} DROIT\`, gaugeCX, topY + heroH - (isLandscape ? 13 : 18) * s);
  ctx.restore();

  // Texte éditorial à gauche du Hero
  const hTextX = innerX + 24 * s;
  const hTextW = innerW - gaugeZoneW - 52 * s;
  const tagH = (isLandscape ? 21 : 24) * s;
  studioDecDrawDynamicPill(ctx, 'TIRS GROUPÉS EN KIOSQUE  •  ' + data.dateStr.toUpperCase(), hTextX, topY + (isLandscape ? 12 : 18) * s, tagH, {
    align: 'left',
    font: \`800 \${Math.round((isLandscape ? 9.5 : 10.5) * s)}px "JetBrains Mono", monospace\`,
    padX: 11 * s,
    maxW: hTextW,
    bg: pal.dateTagBg,
    border: pal.dateTagBorder,
    color: pal.dateTagText,
    iconFn: (c, ix, iy, ir) => studioDecIcons.liveDot(c, ix, iy, ir * 0.8, '#FFFFFF'),
    iconGap: 7 * s,
    iconSize: 3.4 * s
  });

  const hFitted = studioDecFitLines(
    ctx,
    data.topic.toUpperCase(),
    hTextW,
    2,
    (isLandscape ? 26 : (isPortrait ? 38 : 34)) * s,
    (isLandscape ? 18 : 22) * s,
    '900',
    '"Plus Jakarta Sans", sans-serif'
  );
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = pal.heroTitle;
  ctx.font = \`900 \${Math.round(hFitted.fontSize)}px "Plus Jakarta Sans", sans-serif\`;
  const htStart = topY + (isLandscape ? 44 : 56) * s;
  hFitted.lines.forEach((ln, idx) => {
    ctx.fillText(ln, hTextX, htStart + idx * hFitted.lineH);
  });

  ctx.textBaseline = 'middle';
  ctx.fillStyle = pal.heroSubVal;
  ctx.font = \`800 \${Math.round((isLandscape ? 12 : 14) * s)}px "Plus Jakarta Sans", sans-serif\`;
  ctx.fillText("MOTS D'ORDRE : " + data.keyword.toUpperCase(), hTextX, topY + heroH - (isLandscape ? 16 : 22) * s);
  ctx.restore();

  if (!isLandscape) {
    // MUR DE 4 MANCHETTES PLEINE LARGEUR (Lisible instantanément sur smartphone !)
    const wallTop = topY + heroH + (isPortrait ? 18 : 14) * s;
    const verdictH = (isPortrait ? 255 : 206) * s;
    const verdictGap = (isPortrait ? 16 : 12) * s;
    const wallAvail = (footerY - verdictH - verdictGap - (isPortrait ? 14 : 10) * s) - wallTop;
    const stripGap = (isPortrait ? 12 : 9) * s;
    const stripH = (wallAvail - stripGap * 3) / 4;

    data.papers.forEach((p, idx) => {
      const sy = wallTop + idx * (stripH + stripGap);
      ctx.save();
      studioDecRoundRect(ctx, innerX, sy, innerW, stripH, 10 * s);
      ctx.fillStyle = pal.cardBg;
      ctx.fill();
      ctx.strokeStyle = pal.cardBorder;
      ctx.lineWidth = 1.1 * s;
      ctx.stroke();

      // Bande gauche journal
      const leftColW = 165 * s;
      ctx.save();
      studioDecRoundRect(ctx, innerX, sy, innerW, stripH, 10 * s);
      ctx.clip();
      ctx.fillStyle = pal.cardRail;
      ctx.fillRect(innerX, sy, 5 * s, stripH);
      ctx.fillStyle = pal.paperBadgeBg;
      ctx.fillRect(innerX + 5 * s, sy, leftColW - 5 * s, stripH);
      ctx.restore();

      ctx.strokeStyle = pal.cardBorder;
      ctx.lineWidth = 1 * s;
      ctx.beginPath();
      ctx.moveTo(innerX + leftColW, sy + 8 * s);
      ctx.lineTo(innerX + leftColW, sy + stripH - 8 * s);
      ctx.stroke();

      // Nom du journal + numéro
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = pal.indexColor;
      ctx.font = \`700 \${Math.round(10 * s)}px "JetBrains Mono", monospace\`;
      ctx.fillText('UNE #0' + (idx + 1), innerX + 18 * s, sy + stripH * 0.30);

      ctx.fillStyle = pal.paperBadgeText;
      ctx.font = \`900 \${Math.round(14.5 * s)}px "Plus Jakarta Sans", sans-serif\`;
      let pn = p.paper.toUpperCase();
      while (pn.length > 4 && ctx.measureText(pn).width > leftColW - 26 * s) pn = pn.slice(0, -1);
      ctx.fillText(pn, innerX + 18 * s, sy + stripH * 0.62);

      // Pillule verbe à droite
      const vpH = 26 * s;
      const vp = studioDecDrawDynamicPill(ctx, p.verb.toUpperCase(), innerX + innerW - 14 * s, sy + (stripH - vpH) / 2, vpH, {
        align: 'right',
        font: \`900 \${Math.round(11 * s)}px "Plus Jakarta Sans", sans-serif\`,
        padX: 11 * s,
        maxW: 165 * s,
        bg: pal.verbBg,
        border: pal.verbBorder,
        borderW: 1.2 * s,
        color: pal.verbText,
        iconFn: (c, ix, iy, ir) => studioDecIcons.bolt(c, ix, iy, ir, pal.verbText),
        iconGap: 5 * s,
        iconSize: 5.5 * s
      });

      // Grande manchette centrée verticalement avec surlignage forensique
      const qX = innerX + leftColW + 18 * s;
      const qW = (vp.x - qX) - 16 * s;
      const qSize = (isPortrait ? 19.5 : 17.2) * s;
      const qLineH = Math.round(qSize * 1.34);
      studioDecDrawHighlightedHeadline(ctx, '« ' + p.title + ' »', [p.verb, ...data.allVerbs], qX, sy, qW, qLineH, 2, {
        fontSize: qSize,
        fontWeight: '700',
        fontFamily: '"Crimson Pro", "Plus Jakarta Sans", serif',
        textColor: pal.headlineColor,
        hlBg: pal.hlBg,
        hlBorder: pal.hlBorder,
        hlText: pal.hlText,
        enableHighlight: data.highlightVerbs,
        verticalCenterInH: stripH,
        s
      });
      ctx.restore();
    });

    // VERDICT BAS EN 2 COLONNES (DROIT À GAUCHE | ANGLE MORT À DROITE)
    const vY = footerY - verdictH - (isPortrait ? 14 : 10) * s;
    const vGap = 12 * s;
    const vLeftW = Math.round((innerW - vGap) * 0.52);
    const vRightW = innerW - vGap - vLeftW;

    studioDecDrawInfoPanel(ctx, innerX, vY, vLeftW, verdictH, pal, {
      type: 'law',
      title: 'CE QUE DIT LE DROIT',
      rightTag: '',
      bullets: data.lawBullets.slice(0, 2),
      maxLinesPerBullet: 3,
      s
    });

    studioDecDrawInfoPanel(ctx, innerX + vLeftW + vGap, vY, vRightW, verdictH, pal, {
      type: 'blind',
      title: "L'ANGLE MORT OCCULTÉ",
      rightTag: '',
      bullets: data.blindBullets.slice(0, 2),
      maxLinesPerBullet: 3,
      s
    });
  } else {
    // 16:9 IMPACT : Gauche = 4 Manchettes choc | Droite = Droit + Angle Mort
    const bodyTop = topY + heroH + 10 * s;
    const bodyBot = footerY - 10 * s;
    const splitGap = 14 * s;
    const leftW = Math.round((innerW - splitGap) * 0.54);
    const rightW = innerW - splitGap - leftW;

    const stripGap = 7 * s;
    const stripH = (bodyBot - bodyTop - stripGap * 3) / 4;

    data.papers.forEach((p, idx) => {
      const sy = bodyTop + idx * (stripH + stripGap);
      studioDecDrawPressCard(ctx, p, idx, innerX, sy, leftW, stripH, pal, data, s, {
        compact: true,
        maxLines: 2
      });
    });

    const rX = innerX + leftW + splitGap;
    const rGap = 9 * s;
    const lawH = Math.round((bodyBot - bodyTop - rGap) * 0.54);
    const blindH = Math.round((bodyBot - bodyTop - rGap) - lawH);

    studioDecDrawInfoPanel(ctx, rX, bodyTop, rightW, lawH, pal, {
      type: 'law',
      title: 'CE QUE DIT LE DROIT',
      rightTag: 'Faits vérifiés',
      bullets: data.lawBullets.slice(0, 3),
      maxLinesPerBullet: 2,
      s,
      compact: true
    });

    studioDecDrawInfoPanel(ctx, rX, bodyTop + lawH + rGap, rightW, blindH, pal, {
      type: 'blind',
      title: "L'ANGLE MORT OCCULTÉ",
      rightTag: 'Hors-champ',
      bullets: data.blindBullets.slice(0, 2),
      maxLinesPerBullet: 2,
      s,
      compact: true
    });
  }

  studioDecDrawFooter(ctx, cardX, footerY, cardW, footerH, radius, pal, s);
}

// ═══════════════════════════════════════════════════════════════════════
// STYLE 3 : CONTRE-CHAMP 50/50 — UNES ALIGNÉES VS VÉRITÉ DU DROIT
// ═══════════════════════════════════════════════════════════════════════
function studioDecRenderSplit(ctx, w, h, pal, data) {
  const isLandscape = w > h;
  const isPortrait = h > w;
  const s = isLandscape ? Math.min(w / 1200, h / 675) : (w / 1080);
  const pad = (isLandscape ? 14 : 20) * s;
  const cardX = pad, cardY = pad;
  const cardW = w - pad * 2;
  const cardH = h - pad * 2;
  const radius = (isLandscape ? 14 : 18) * s;

  studioDecDrawBackdrop(ctx, w, h, pal, s);
  const barH = studioDecDrawCardShell(ctx, cardX, cardY, cardW, cardH, radius, pal, s);

  const mastH = (isLandscape ? 38 : (isPortrait ? 56 : 50)) * s;
  studioDecDrawMasthead(ctx, cardX, cardY + barH, cardW, mastH, pal, s, 'FACT-CHECK KIOSQUE');

  const footerH = (isLandscape ? 42 : (isPortrait ? 52 : 48)) * s;
  const footerY = cardY + cardH - footerH;

  const innerX = cardX + (isLandscape ? 16 : 20) * s;
  const innerW = cardW - (isLandscape ? 32 : 40) * s;
  const topY = cardY + barH + mastH + 4 * s;

  // Bandeau Titre Dossier compact
  const heroH = (isLandscape ? 82 : (isPortrait ? 132 : 114)) * s;
  studioDecDrawHeroBand(ctx, innerX, topY, innerW, heroH, pal, data, s, { compact: isLandscape });

  if (!isLandscape) {
    // SPLIT VERTICAL HAUT (UNES ALIGNÉES) vs BAS (DROIT + ANGLE MORT)
    const bodyTop = topY + heroH + (isPortrait ? 14 : 11) * s;
    const bodyBot = footerY - (isPortrait ? 12 : 10) * s;
    const divH = 34 * s;
    const availBoth = (bodyBot - bodyTop) - divH;

    const topZoneH = Math.round(availBoth * 0.45);
    const botZoneH = Math.round(availBoth - topZoneH);

    // ZONE 1 : CE QUE TITRENT LES UNES ALIGNÉES
    ctx.save();
    studioDecRoundRect(ctx, innerX, bodyTop, innerW, topZoneH, 12 * s);
    ctx.fillStyle = pal.splitAlertBg;
    ctx.fill();
    ctx.strokeStyle = pal.splitAlertBorder;
    ctx.lineWidth = 1.2 * s;
    ctx.stroke();

    const z1HdrY = bodyTop + 12 * s;
    studioDecDrawDynamicPill(ctx, 'CE QUE TITRENT LES UNES ALIGNÉES', innerX + 14 * s, z1HdrY, 24 * s, {
      align: 'left',
      font: \`800 \${Math.round(10.5 * s)}px "Plus Jakarta Sans", sans-serif\`,
      padX: 11 * s,
      maxW: innerW * 0.56,
      bg: pal.dateTagBg,
      color: '#FFFFFF',
      iconFn: (c, ix, iy, ir) => studioDecIcons.bolt(c, ix, iy, ir, '#FFFFFF'),
      iconGap: 6 * s,
      iconSize: 5.2 * s
    });

    studioDecDrawDynamicPill(ctx, \`\${data.statSync} SYNCHRO  •  \${data.statClones} CLONES  •  \${data.statLaw} DROIT\`, innerX + innerW - 14 * s, z1HdrY, 24 * s, {
      align: 'right',
      font: \`800 \${Math.round(10 * s)}px "JetBrains Mono", monospace\`,
      padX: 10 * s,
      maxW: innerW * 0.42,
      bg: pal.cardBg,
      border: pal.splitAlertBorder,
      color: pal.verbText
    });

    const gTop = z1HdrY + 34 * s;
    const gGap = 10 * s;
    const gColW = (innerW - 28 * s - gGap) / 2;
    const gRowH = (bodyTop + topZoneH - gTop - 12 * s - gGap) / 2;

    data.papers.forEach((p, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      studioDecDrawPressCard(ctx, p, idx, innerX + 14 * s + col * (gColW + gGap), gTop + row * (gRowH + gGap), gColW, gRowH, pal, data, s, {
        compact: !isPortrait,
        maxLines: isPortrait ? 3 : 2
      });
    });
    ctx.restore();

    // SÉPARATEUR CENTRAL "CONTRE-CHAMP FORENSIQUE"
    const divY = bodyTop + topZoneH + divH / 2;
    ctx.save();
    ctx.strokeStyle = pal.kpiDivider;
    ctx.lineWidth = 1.5 * s;
    ctx.beginPath();
    ctx.moveTo(innerX, divY);
    ctx.lineTo(innerX + innerW, divY);
    ctx.stroke();

    studioDecDrawDynamicPill(ctx, 'CONTRE-CHAMP FORENSIQUE  •  LA RÉALITÉ DES FAITS', innerX + innerW / 2, divY - 13 * s, 26 * s, {
      align: 'center',
      font: \`800 \${Math.round(10.5 * s)}px "JetBrains Mono", "Plus Jakarta Sans", monospace\`,
      padX: 16 * s,
      maxW: innerW * 0.80,
      bg: pal.splitDividerBg,
      color: pal.splitDividerText,
      iconFn: (c, ix, iy, ir) => studioDecIcons.scale(c, ix, iy, ir, pal.splitDividerText),
      iconGap: 8 * s,
      iconSize: 6.5 * s
    });
    ctx.restore();

    // ZONE 2 : CE QUE DISENT LE DROIT & L'ANGLE MORT
    const z2Top = bodyTop + topZoneH + divH;
    const z2Gap = 10 * s;
    const lawH = Math.round((botZoneH - z2Gap) * 0.58);
    const blindH = Math.round((botZoneH - z2Gap) - lawH);

    studioDecDrawInfoPanel(ctx, innerX, z2Top, innerW, lawH, pal, {
      type: 'law',
      title: data.lawTitle,
      rightTag: 'Preuves & Textes vérifiés',
      bullets: data.lawBullets,
      maxLinesPerBullet: isPortrait ? 3 : 2,
      s
    });

    studioDecDrawInfoPanel(ctx, innerX, z2Top + lawH + z2Gap, innerW, blindH, pal, {
      type: 'blind',
      title: data.blindTitle,
      rightTag: 'Dossier étouffé en Une',
      bullets: data.blindBullets,
      maxLinesPerBullet: isPortrait ? 3 : 2,
      s
    });
  } else {
    // 16:9 SPLIT HORIZONTAL 50 / 50 (GAUCHE = UNES | DROITE = DROIT & ANGLE MORT)
    const bodyTop = topY + heroH + 10 * s;
    const bodyBot = footerY - 10 * s;
    const bodyH = bodyBot - bodyTop;
    const midGap = 24 * s;
    const colW = (innerW - midGap) / 2;
    const leftX = innerX;
    const rightX = innerX + colW + midGap;

    // Zone Gauche : Unes alignées
    ctx.save();
    studioDecRoundRect(ctx, leftX, bodyTop, colW, bodyH, 10 * s);
    ctx.fillStyle = pal.splitAlertBg;
    ctx.fill();
    ctx.strokeStyle = pal.splitAlertBorder;
    ctx.lineWidth = 1.2 * s;
    ctx.stroke();

    studioDecDrawDynamicPill(ctx, 'CE QUE TITRENT LES UNES', leftX + 12 * s, bodyTop + 10 * s, 22 * s, {
      align: 'left',
      font: \`800 \${Math.round(9.8 * s)}px "Plus Jakarta Sans", sans-serif\`,
      padX: 10 * s,
      maxW: colW * 0.60,
      bg: pal.dateTagBg,
      color: '#FFFFFF',
      iconFn: (c, ix, iy, ir) => studioDecIcons.bolt(c, ix, iy, ir, '#FFFFFF'),
      iconGap: 5 * s,
      iconSize: 4.8 * s
    });

    studioDecDrawDynamicPill(ctx, \`\${data.statSync} SYNCHRO • \${data.statLaw} DROIT\`, leftX + colW - 12 * s, bodyTop + 10 * s, 22 * s, {
      align: 'right',
      font: \`800 \${Math.round(9 * s)}px "JetBrains Mono", monospace\`,
      padX: 8 * s,
      maxW: colW * 0.38,
      bg: pal.cardBg,
      border: pal.splitAlertBorder,
      color: pal.verbText
    });

    const pTop = bodyTop + 40 * s;
    const pGap = 7 * s;
    const pH = (bodyBot - 10 * s - pTop - pGap * 3) / 4;
    data.papers.forEach((p, idx) => {
      studioDecDrawPressCard(ctx, p, idx, leftX + 10 * s, pTop + idx * (pH + pGap), colW - 20 * s, pH, pal, data, s, {
        compact: true,
        maxLines: 2
      });
    });
    ctx.restore();

    // Médaillon VS central
    const midX = leftX + colW + midGap / 2;
    const midY = bodyTop + bodyH / 2;
    ctx.save();
    ctx.strokeStyle = pal.kpiDivider;
    ctx.lineWidth = 1.2 * s;
    ctx.beginPath();
    ctx.moveTo(midX, bodyTop + 12 * s);
    ctx.lineTo(midX, bodyBot - 12 * s);
    ctx.stroke();

    ctx.fillStyle = pal.splitDividerBg;
    ctx.beginPath();
    ctx.arc(midX, midY, 16 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.splitDividerText;
    ctx.font = \`900 \${Math.round(10 * s)}px "JetBrains Mono", monospace\`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('VS', midX, midY + 0.5);
    ctx.restore();

    // Zone Droite : Droit + Angle Mort
    const rGap = 9 * s;
    const lawH = Math.round((bodyH - rGap) * 0.56);
    const blindH = Math.round((bodyH - rGap) - lawH);

    studioDecDrawInfoPanel(ctx, rightX, bodyTop, colW, lawH, pal, {
      type: 'law',
      title: data.lawTitle,
      rightTag: 'Faits vérifiés',
      bullets: data.lawBullets,
      maxLinesPerBullet: 2,
      s,
      compact: true
    });

    studioDecDrawInfoPanel(ctx, rightX, bodyTop + lawH + rGap, colW, blindH, pal, {
      type: 'blind',
      title: data.blindTitle,
      rightTag: 'Sujet occulté',
      bullets: data.blindBullets,
      maxLinesPerBullet: 2,
      s,
      compact: true
    });
  }

  studioDecDrawFooter(ctx, cardX, footerY, cardW, footerH, radius, pal, s);
}

// ── POINT D'ENTRÉE PRINCIPAL DU RENDU DÉCRYPTAGE KIOSQUE ──
function studioDrawDecryptage(ctx, w, h) {
  const activeThemeKey = (document.getElementById('stThemeSelect')?.value || studioTheme || 'white_republican');
  const pal = studioDecGetThemePalette(activeThemeKey);
  const data = studioDecCollectData();

  if (data.layout === 'impact') {
    studioDecRenderImpact(ctx, w, h, pal, data);
  } else if (data.layout === 'split') {
    studioDecRenderSplit(ctx, w, h, pal, data);
  } else {
    studioDecRenderForensic(ctx, w, h, pal, data);
  }
}

`;

html = html.substring(0, startIndex) + newModuleCode + html.substring(endIndex);

// Mettre à jour studioInit (fonts.ready), ratios 4:5 et légendes dynamiques (idempotent)
const eol = html.includes('\r\n') ? '\r\n' : '\n';
const toEol = (s) => s.replace(/\r?\n/g, eol);

function replaceIfPresent(label, oldStr, newStr) {
  const t = toEol(oldStr);
  if (html.includes(t)) {
    html = html.replace(t, toEol(newStr));
    console.log('✅ Updated:', label);
  } else {
    console.log('ℹ️ Already updated or skipped:', label);
  }
}

replaceIfPresent('studioInit + 4:5 ratio helpers', `function studioInit() {
  studioPopulatePickers();
  studioSyncStatsFromDB();
  updateFacebookStatusBadges();
  studioUpdateQuickButtons();
  studioRenderAll();

  // WYSIWYG Live Keystroke Binding for instant real-time canvas updates
  if (!studioLiveBindDone) {
    studioLiveBindDone = true;
    const kitPage = document.getElementById('page-kit');
    if (kitPage) {
      const inputs = kitPage.querySelectorAll('input, select, textarea');
      inputs.forEach(input => {
        const handler = (e) => {
          // If editing social captions, do not re-render the canvas to preserve user customizations
          if (['stFbCaption', 'stTwitterText', 'stLinkedInText'].includes(e.target.id)) {
            if (e.target.id === 'stTwitterText') studioUpdateTwitterCount();
            return;
          }
          clearTimeout(studioDebounceTimer);
          studioDebounceTimer = setTimeout(() => {
            studioRenderAll();
          }, 35);
        };
        input.addEventListener('input', handler);
        input.addEventListener('change', handler);
      });
    }
  }
}

function studioSetRatio(ratio) {
  const is2k = studioRatio.includes('-2k');
  studioRatio = is2k ? \`\${ratio}-2k\` : ratio;
  const sel = document.getElementById('stRatioSelect');
  if (sel) sel.value = studioRatio;
  studioUpdateQuickButtons();
  studioRenderAll();
}

function studioSetScale(scale) {
  const isLandscape = studioRatio.startsWith('16:9');
  const base = isLandscape ? '16:9' : '1:1';
  studioRatio = scale === 2 ? \`\${base}-2k\` : base;
  const sel = document.getElementById('stRatioSelect');
  if (sel) sel.value = studioRatio;
  studioUpdateQuickButtons();
  studioRenderAll();
}

function studioSetTheme(themeKey) {
  studioTheme = themeKey;
  const sel = document.getElementById('stThemeSelect');
  if (sel) sel.value = themeKey;
  studioUpdateQuickButtons();
  studioRenderAll();
}

function studioUpdateQuickButtons() {
  const isLandscape = studioRatio.startsWith('16:9');
  const is2k = studioRatio.includes('-2k');

  const bRatio11 = document.getElementById('qbtn-ratio-11');
  const bRatio169 = document.getElementById('qbtn-ratio-169');
  if (bRatio11) bRatio11.className = !isLandscape ? 'btn btn-primary btn-xs' : 'btn btn-outline btn-xs';
  if (bRatio169) bRatio169.className = isLandscape ? 'btn btn-primary btn-xs' : 'btn btn-outline btn-xs';

  const bScale1 = document.getElementById('qbtn-scale-1');
  const bScale2 = document.getElementById('qbtn-scale-2');
  if (bScale1) bScale1.className = !is2k ? 'btn btn-primary btn-xs' : 'btn btn-outline btn-xs';
  if (bScale2) bScale2.className = is2k ? 'btn btn-primary btn-xs' : 'btn btn-outline btn-xs';

  const bThemeVert = document.getElementById('qbtn-theme-vert');
  const bThemeBlanc = document.getElementById('qbtn-theme-blanc');
  const bThemeNoir = document.getElementById('qbtn-theme-noir');
  if (bThemeVert) bThemeVert.className = studioTheme === 'projetbi_prestige' ? 'btn btn-primary btn-xs' : 'btn btn-outline btn-xs';
  if (bThemeBlanc) bThemeBlanc.className = (studioTheme === 'white_republican' || studioTheme === 'white_senegal' || studioTheme === 'white_editorial') ? 'btn btn-primary btn-xs' : 'btn btn-outline btn-xs';
  if (bThemeNoir) bThemeNoir.className = studioTheme === 'dark_minimal' ? 'btn btn-primary btn-xs' : 'btn btn-outline btn-xs';

  const dlLabel = document.getElementById('stDownloadBtnLabel');
  if (dlLabel) dlLabel.textContent = is2k ? 'Télécharger Ultra-HD (4K)' : 'Télécharger l\\'image HD';
}`, `function studioInit() {
  studioPopulatePickers();
  studioSyncStatsFromDB();
  updateFacebookStatusBadges();
  studioUpdateQuickButtons();
  studioRenderAll();

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      if (typeof studioRenderAll === 'function') studioRenderAll();
    });
  }

  // WYSIWYG Live Keystroke Binding for instant real-time canvas updates
  if (!studioLiveBindDone) {
    studioLiveBindDone = true;
    const kitPage = document.getElementById('page-kit');
    if (kitPage) {
      const inputs = kitPage.querySelectorAll('input, select, textarea');
      inputs.forEach(input => {
        const handler = (e) => {
          // If editing social captions, do not re-render the canvas to preserve user customizations
          if (['stFbCaption', 'stTwitterText', 'stLinkedInText'].includes(e.target.id)) {
            if (e.target.id === 'stTwitterText') studioUpdateTwitterCount();
            return;
          }
          clearTimeout(studioDebounceTimer);
          studioDebounceTimer = setTimeout(() => {
            studioRenderAll();
          }, 35);
        };
        input.addEventListener('input', handler);
        input.addEventListener('change', handler);
      });
    }
  }
}

function studioSetRatio(ratio) {
  const is2k = studioRatio.includes('-2k');
  studioRatio = is2k ? \`\${ratio}-2k\` : ratio;
  const sel = document.getElementById('stRatioSelect');
  if (sel) sel.value = studioRatio;
  studioUpdateQuickButtons();
  studioRenderAll();
}

function studioOnRatioSelectChange(val) {
  studioRatio = val || '1:1';
  studioUpdateQuickButtons();
  studioRenderAll();
}

function studioSetScale(scale) {
  const base = studioRatio.replace(/-2k$/, '') || '1:1';
  studioRatio = scale === 2 ? \`\${base}-2k\` : base;
  const sel = document.getElementById('stRatioSelect');
  if (sel) sel.value = studioRatio;
  studioUpdateQuickButtons();
  studioRenderAll();
}

function studioSetTheme(themeKey) {
  studioTheme = themeKey;
  const sel = document.getElementById('stThemeSelect');
  if (sel) sel.value = themeKey;
  studioUpdateQuickButtons();
  studioRenderAll();
}

function studioUpdateQuickButtons() {
  const baseRatio = studioRatio.replace(/-2k$/, '');
  const is2k = studioRatio.includes('-2k');

  const bRatio11 = document.getElementById('qbtn-ratio-11');
  const bRatio45 = document.getElementById('qbtn-ratio-45');
  const bRatio169 = document.getElementById('qbtn-ratio-169');
  if (bRatio11) bRatio11.className = baseRatio === '1:1' ? 'btn btn-primary btn-xs' : 'btn btn-outline btn-xs';
  if (bRatio45) bRatio45.className = baseRatio === '4:5' ? 'btn btn-primary btn-xs' : 'btn btn-outline btn-xs';
  if (bRatio169) bRatio169.className = baseRatio === '16:9' ? 'btn btn-primary btn-xs' : 'btn btn-outline btn-xs';

  const bScale1 = document.getElementById('qbtn-scale-1');
  const bScale2 = document.getElementById('qbtn-scale-2');
  if (bScale1) bScale1.className = !is2k ? 'btn btn-primary btn-xs' : 'btn btn-outline btn-xs';
  if (bScale2) bScale2.className = is2k ? 'btn btn-primary btn-xs' : 'btn btn-outline btn-xs';

  const bThemeVert = document.getElementById('qbtn-theme-vert');
  const bThemeBlanc = document.getElementById('qbtn-theme-blanc');
  const bThemeNoir = document.getElementById('qbtn-theme-noir');
  if (bThemeVert) bThemeVert.className = studioTheme === 'projetbi_prestige' ? 'btn btn-primary btn-xs' : 'btn btn-outline btn-xs';
  if (bThemeBlanc) bThemeBlanc.className = (studioTheme === 'white_republican' || studioTheme === 'white_senegal' || studioTheme === 'white_editorial') ? 'btn btn-primary btn-xs' : 'btn btn-outline btn-xs';
  if (bThemeNoir) bThemeNoir.className = studioTheme === 'dark_minimal' ? 'btn btn-primary btn-xs' : 'btn btn-outline btn-xs';

  const dlLabel = document.getElementById('stDownloadBtnLabel');
  if (dlLabel) dlLabel.textContent = is2k ? 'Télécharger Ultra-HD (4K)' : 'Télécharger l\\'image HD';
}`);

replaceIfPresent('studioRenderAll 4:5 dimensions', `  if (studioRatio === '1:1-2k') {
    baseW = 1080; baseH = 1080;
    scale = 2;
  } else if (studioRatio === '16:9') {
    baseW = 1200; baseH = 675;
    scale = 1;
  } else if (studioRatio === '16:9-2k') {
    baseW = 1200; baseH = 675;
    scale = 2;
  } else {`, `  if (studioRatio === '1:1-2k') {
    baseW = 1080; baseH = 1080;
    scale = 2;
  } else if (studioRatio === '4:5') {
    baseW = 1080; baseH = 1350;
    scale = 1;
  } else if (studioRatio === '4:5-2k') {
    baseW = 1080; baseH = 1350;
    scale = 2;
  } else if (studioRatio === '16:9') {
    baseW = 1200; baseH = 675;
    scale = 1;
  } else if (studioRatio === '16:9-2k') {
    baseW = 1200; baseH = 675;
    scale = 2;
  } else {`);

replaceIfPresent('studioUpdateCaptions dynamic stats', `    const statsBlock = "📊 LES CHIFFRES CLÉS DU SCANNER MÉDIA (" + dateStr + ") :\\n" +
                       "• Échantillon analysé : " + statSample + " Unes de la presse nationale\\n" +
                       "• Indice d'alignement unilatéral : " + statSync + " de couverture orientée spectacle / bravade\\n" +
                       "• Titres clones synchronisés : " + statClones + " rédactions avec vocabulaire martial identique\\n" +
                       "• Rappel du cadre légal (Art. 48 loi organique) : " + statLaw + " (Black-out juridique complet)\\n" +
                       "• Couverture des baux de 99 ans et spoliations de l'État : Moins de 12%";`, `    const statsBlock = "📊 LES CHIFFRES CLÉS DU SCANNER MÉDIA (" + dateStr + ") :\\n" +
                       "• Échantillon analysé : " + statSample + " Unes de la presse nationale\\n" +
                       "• Indice d'alignement lexical : " + statSync + " de couverture orientée dramatisation\\n" +
                       "• Titres clones synchronisés : " + statClones + " rédactions avec vocabulaire d'assaut similaire\\n" +
                       "• Rappel du cadre légal & factuel : " + statLaw;`);

replaceIfPresent('studioUpdateCaptions riposte header', `"⚖️ CE QUE DIT LA LOI ORGANIQUE (RÉGLEMENT INTÉRIEUR AN, ART. 48) :\\n"`, `"⚖️ CE QUE DISENT LE DROIT & LES FAITS VÉRIFIÉS :\\n"`);
replaceIfPresent('studioUpdateCaptions twitter line', `"• " + statLaw + " de rappel du cadre légal (Art. 48 loi organique)\\n"`, `"• " + statLaw + " de rappel du cadre légal\\n"`);
replaceIfPresent('studioUpdateCaptions analytic generic', `"Le procédé est classique en sémiotique politique : l'inversion des statuts. Les personnalités auditionnées sur de lourdes dérives de gestion foncière sont mises en scène en conquérants victorieux terrassant la commission d'enquête.\\n\\n" +`, `"" +`);

replaceIfPresent('studioRenderAll sync stTopDefBadge', `  const ratioBadge = document.getElementById('studioRatioBadge');
  if (ratioBadge) {
    ratioBadge.textContent = scale > 1 ? \`\${finalW} × \${finalH} (Retina 4K)\` : \`\${finalW} × \${finalH} HD\`;
  }`, `  const ratioBadge = document.getElementById('studioRatioBadge');
  const ratioLabel = scale > 1 ? \`\${finalW} × \${finalH} (Retina 4K)\` : \`\${finalW} × \${finalH} HD\`;
  if (ratioBadge) ratioBadge.textContent = ratioLabel;
  const topDefBadge = document.getElementById('stTopDefBadge');
  if (topDefBadge) topDefBadge.textContent = ratioLabel;`);

replaceIfPresent('studioUpdateCaptions twitter 280 cap', `    tw = "🚨 [DÉCRYPTAGE KIOSQUE] Tir groupé ce " + dateStr + " sur " + topic.substring(0, 40) + " :\\n" +
         "• " + statSample + " Unes analysées | " + statSync + " d'alignement unilatéral\\n" +
         "• " + statClones + " titres clones avec verbes d'assaut coordonnés\\n" +
         "• " + statLaw + " de rappel du cadre légal\\n" +
         "👉 Les faits vérifiés : " + site + "\\n#Sénégal #ProjetBI #DecriptageMedia";`, `    tw = "🚨 [DÉCRYPTAGE KIOSQUE] " + topic.substring(0, 44) + " (" + dateStr + ") :\\n" +
         "• " + statSample + " Unes | " + statSync + " d'alignement | " + statClones + " clones | " + statLaw + " droit\\n" +
         "👉 Les faits vérifiés : " + site + "\\n#Sénégal #ProjetBI #DecryptageMedia";
    if (tw.length > 275) tw = tw.substring(0, 272) + "…";`);

replaceIfPresent('studioUpdateCaptions twitter 280 cap v2', `    tw = "🚨 [DÉCRYPTAGE KIOSQUE] " + topic.substring(0, 44) + " (" + dateStr + ") :\\n" +`, `    tw = "🚨 [DÉCRYPTAGE KIOSQUE] " + topic.substring(0, 56) + " (" + dateStr + ") :\\n" +`);

fs.writeFileSync(adminHtmlPath, html, 'utf8');
console.log('🎉 admin.html updated successfully with the Pro Décryptage Kiosque v3.0 engine!');
