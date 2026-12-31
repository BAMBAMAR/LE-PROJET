/**
 * scripts/patch_kiosque_studio.js
 *
 * Ajoute dans le Studio (admin.html) le module complet "7. Tous les Quotidiens" :
 * - Sélection visuelle de tous les quotidiens de press.json (filtres généralistes / sports / recherche)
 * - Générateur pro de Planches Mosaïques HD/4K (1:1, 4:5, 16:9) sur les 3 thèmes éditoriaux
 * - Pagination automatique en planches (9, 12, 16, 20 ou TOUS sur 1 grande planche)
 * - Publication Multi-Photos Facebook directe (toutes les Unes individuelles OU toutes les planches) via Graph API attached_media
 * - Téléchargement groupé de toutes les planches + partage multi-plateformes (WhatsApp, Telegram, X, LinkedIn, Web Share API)
 */

const fs = require('fs');
const path = require('path');

const adminPath = path.resolve(__dirname, '../admin.html');
let html = fs.readFileSync(adminPath, 'utf8');
const eol = html.includes('\r\n') ? '\r\n' : '\n';
const norm = (s) => s.replace(/\r?\n/g, eol);

function replaceOnce(label, target, replacement, alreadyMarker) {
  if (alreadyMarker && html.includes(alreadyMarker)) {
    console.log('ℹ️ Already present:', label);
    return;
  }
  const t = norm(target);
  if (!html.includes(t)) {
    console.error('❌ Target not found for:', label);
    process.exit(1);
  }
  html = html.replace(t, norm(replacement));
  console.log('✅ Applied:', label);
}

// 1. Bouton raccourci dans page-press
replaceOnce(
  'page-press shortcut button',
  `        <div style="display:flex;gap:.5rem">
          <button class="btn btn-primary btn-sm" onclick="openPressDecryptage()" style="background:var(--green);border-color:var(--green)">
            <i class="fas fa-wand-magic-sparkles"></i> Lancer le Décryptage du Jour dans le Studio
          </button>
        </div>`,
  `        <div style="display:flex;gap:.5rem;flex-wrap:wrap">
          <button class="btn btn-primary btn-sm" onclick="openStudioAllDailies()" style="background:#1877F2;border-color:#1877F2">
            <i class="fas fa-share-nodes"></i> Partager tous les quotidiens (Studio)
          </button>
          <button class="btn btn-primary btn-sm" onclick="openPressDecryptage()" style="background:var(--green);border-color:var(--green)">
            <i class="fas fa-wand-magic-sparkles"></i> Lancer le Décryptage du Jour dans le Studio
          </button>
        </div>`,
  'openStudioAllDailies()'
);

// 2. Bouton template #7 dans la barre des templates Studio
replaceOnce(
  'studio template pill #7',
  `            <button class="btn btn-outline btn-sm" id="sbtn-citation" onclick="studioSelectTemplate('citation')">
              <i class="fas fa-quote-left"></i> 6. Citation Officielle
            </button>
          </div>`,
  `            <button class="btn btn-outline btn-sm" id="sbtn-citation" onclick="studioSelectTemplate('citation')">
              <i class="fas fa-quote-left"></i> 6. Citation Officielle
            </button>
            <button class="btn btn-outline btn-sm" id="sbtn-kiosque" onclick="studioSelectTemplate('kiosque')" style="background:var(--green-bg);color:var(--green);border-color:rgba(30,110,62,0.40);font-weight:700">
              <i class="fas fa-layer-group"></i> 7. 🗞️ Tous les Quotidiens
            </button>
          </div>`,
  'id="sbtn-kiosque"'
);

// 3. Raccourci dans studioFormRevue vers Tous les Quotidiens
replaceOnce(
  'studioFormRevue shortcut',
  `            <!-- FORM 4: REVUE DE PRESSE -->
            <div id="studioFormRevue" style="display:none">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:.75rem">
                <label style="font-weight:600;color:var(--text)">Les Unes & Titres du Jour</label>
                <button type="button" class="btn btn-outline btn-xs" onclick="studioFillLatestPress()"><i class="fas fa-magic"></i> Remplir avec les unes d'aujourd'hui</button>
              </div>`,
  `            <!-- FORM 4: REVUE DE PRESSE -->
            <div id="studioFormRevue" style="display:none">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:.75rem;flex-wrap:wrap;gap:.4rem">
                <label style="font-weight:600;color:var(--text)">Les Unes & Titres du Jour</label>
                <div style="display:flex;gap:.35rem;flex-wrap:wrap">
                  <button type="button" class="btn btn-primary btn-xs" onclick="studioSelectTemplate('kiosque')" style="background:var(--green);border-color:var(--green)"><i class="fas fa-layer-group"></i> Partager TOUS les quotidiens</button>
                  <button type="button" class="btn btn-outline btn-xs" onclick="studioFillLatestPress()"><i class="fas fa-magic"></i> Remplir avec les unes d'aujourd'hui</button>
                </div>
              </div>`,
  'Partager TOUS les quotidiens'
);

// 4. Formulaire #7 studioFormKiosque
replaceOnce(
  'studioFormKiosque HTML',
  `              <div class="form-group">
                <label>Contexte / Occasion</label>
                <input type="text" class="form-control" id="stCitContext" value="Adresse solennelle à la Nation">
              </div>
            </div>

          </div>
        </div>`,
  `              <div class="form-group">
                <label>Contexte / Occasion</label>
                <input type="text" class="form-control" id="stCitContext" value="Adresse solennelle à la Nation">
              </div>
            </div>

            <!-- FORM 7: KIOSQUE COMPLET — PARTAGER TOUS LES QUOTIDIENS -->
            <div id="studioFormKiosque" style="display:none">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:.75rem;flex-wrap:wrap;gap:.5rem">
                <div>
                  <span style="font-weight:800;font-size:.9rem;color:var(--text);display:flex;align-items:center;gap:.4rem">
                    <i class="fas fa-layer-group" style="color:var(--green)"></i> Kiosque Complet — Partage de Tous les Quotidiens
                  </span>
                  <span style="font-size:.73rem;color:var(--text3)">Créez des planches mosaïques HD/4K et partagez toutes les Unes du jour d'un seul clic sur Facebook & réseaux sociaux.</span>
                </div>
                <span id="stKiosqueCountBadge" class="badge badge-green" style="font-size:.73rem;font-weight:700">0 sélectionnés</span>
              </div>

              <div class="form-row cols-2" style="margin-bottom:.55rem">
                <div class="form-group" style="margin-bottom:0">
                  <label>Titre de la planche</label>
                  <input type="text" class="form-control" id="stKiosqueTitle" value="REVUE DE PRESSE DU SÉNÉGAL">
                </div>
                <div class="form-group" style="margin-bottom:0">
                  <label>Date de l'édition</label>
                  <input type="text" class="form-control" id="stKiosqueDate" value="Jeudi 31 Décembre 2026">
                </div>
              </div>

              <div class="form-row cols-2" style="margin-bottom:.7rem">
                <div class="form-group" style="margin-bottom:0">
                  <label>Sous-titre / Devise</label>
                  <input type="text" class="form-control" id="stKiosqueSub" value="XÉY-XÉYI TEEY CI RÉEW MI • TOUTES LES UNES DU JOUR">
                </div>
                <div class="form-group" style="margin-bottom:0">
                  <label>Quotidiens par planche HD</label>
                  <select class="form-control" id="stKiosquePerPage" onchange="studioKiosqueOnConfigChange()">
                    <option value="9">9 Unes / planche (3×3 Haute Lisibilité)</option>
                    <option value="12" selected>12 Unes / planche (4×3 Équilibré — Recommandé)</option>
                    <option value="16">16 Unes / planche (4×4 Dense)</option>
                    <option value="20">20 Unes / planche (5×4 Mega)</option>
                    <option value="all">TOUS sur 1 seule Grande Planche</option>
                  </select>
                </div>
              </div>

              <!-- Filtres rapides & recherche -->
              <div style="background:var(--bg3);border:1px solid var(--border);border-radius:9px;padding:.6rem .75rem;margin-bottom:.75rem">
                <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:.45rem;margin-bottom:.5rem">
                  <div style="display:flex;gap:.3rem;flex-wrap:wrap">
                    <button type="button" class="btn btn-primary btn-xs" onclick="studioKiosqueSelectPreset('clean')" title="Toutes les Unes individuelles (hors collage)">Tous (hors collage)</button>
                    <button type="button" class="btn btn-outline btn-xs" onclick="studioKiosqueSelectPreset('general')">Généralistes</button>
                    <button type="button" class="btn btn-outline btn-xs" onclick="studioKiosqueSelectPreset('sport')">Sports</button>
                    <button type="button" class="btn btn-outline btn-xs" onclick="studioKiosqueSelectPreset('all')">Tout cocher</button>
                    <button type="button" class="btn btn-outline btn-xs" onclick="studioKiosqueSelectPreset('none')">Aucun</button>
                  </div>
                  <label style="display:inline-flex;align-items:center;gap:.3rem;cursor:pointer;margin:0;font-size:.72rem;color:var(--text2);font-weight:600">
                    <input type="checkbox" id="stKiosqueShowNames" checked onchange="studioRenderAll()"> Noms sur la planche
                  </label>
                </div>
                <input type="text" class="form-control" id="stKiosqueSearch" placeholder="🔍 Filtrer un quotidien (ex: EnQuête, Les Échos, Le Soleil, Sud...)" oninput="studioRenderKiosqueGrid()" style="font-size:.78rem;padding:.35rem .65rem">
              </div>

              <!-- Grille interactive de sélection de tous les quotidiens -->
              <div id="stKiosqueGrid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(106px,1fr));gap:.45rem;max-height:410px;overflow-y:auto;padding:.35rem;border:1px solid var(--border);border-radius:9px;background:var(--bg)"></div>
            </div>

          </div>
        </div>`,
  'id="studioFormKiosque"'
);

// 5. Barre de pagination des planches + boutons téléchargement/partage pack dans la colonne Aperçu
replaceOnce(
  'preview pager & batch download buttons',
  `              <!-- Main Interactive Canvas -->
              <canvas id="studioCanvas" width="1080" height="1080" style="width:100%;max-width:460px;max-height:560px;object-fit:contain;border-radius:12px;box-shadow:0 16px 42px rgba(15,23,42,.24);border:1px solid var(--border2);cursor:pointer" onclick="studioOpenFullscreen()"></canvas>

              <!-- Download & Copy image buttons -->
              <div style="display:flex;gap:.5rem;flex-wrap:wrap;justify-content:center;width:100%">
                <button class="btn btn-primary btn-sm" onclick="studioDownloadHD()"><i class="fas fa-download"></i> <span id="stDownloadBtnLabel">Télécharger l'image HD</span></button>
                <button class="btn btn-outline btn-sm" onclick="studioCopyImage()"><i class="fas fa-copy"></i> Copier l'image</button>
                <button class="btn btn-outline btn-sm" onclick="studioOpenFullscreen()"><i class="fas fa-search-plus"></i> Inspecter à 100%</button>
              </div>`,
  `              <!-- Main Interactive Canvas -->
              <canvas id="studioCanvas" width="1080" height="1080" style="width:100%;max-width:460px;max-height:560px;object-fit:contain;border-radius:12px;box-shadow:0 16px 42px rgba(15,23,42,.24);border:1px solid var(--border2);cursor:pointer" onclick="studioOpenFullscreen()"></canvas>

              <!-- Pagination des Planches Kiosque -->
              <div id="stKiosquePagerBar" style="display:none;width:100%;background:var(--bg2);border:1px solid var(--border2);border-radius:9px;padding:.5rem .7rem;align-items:center;justify-content:space-between;gap:.45rem;flex-wrap:wrap">
                <button type="button" class="btn btn-outline btn-xs" onclick="studioKiosquePrevPage()"><i class="fas fa-chevron-left"></i> Précédente</button>
                <span id="stKiosquePageInfo" style="font-size:.76rem;font-weight:800;color:var(--text)">Planche 1 / 1</span>
                <button type="button" class="btn btn-outline btn-xs" onclick="studioKiosqueNextPage()">Suivante <i class="fas fa-chevron-right"></i></button>
              </div>

              <!-- Download & Copy image buttons -->
              <div style="display:flex;gap:.5rem;flex-wrap:wrap;justify-content:center;width:100%">
                <button class="btn btn-primary btn-sm" onclick="studioDownloadHD()"><i class="fas fa-download"></i> <span id="stDownloadBtnLabel">Télécharger l'image HD</span></button>
                <button class="btn btn-gold btn-sm" id="stBtnDownloadAllPlanches" style="display:none" onclick="studioDownloadAllKiosquePlanches()"><i class="fas fa-boxes-packing"></i> <span id="stBtnDownloadAllLabel">Télécharger toutes les planches</span></button>
                <button class="btn btn-outline btn-sm" id="stBtnShareNativeAll" style="display:none" onclick="studioShareAllPlanchesNative()"><i class="fas fa-share-nodes"></i> Partager le pack</button>
                <button class="btn btn-outline btn-sm" onclick="studioCopyImage()"><i class="fas fa-copy"></i> Copier l'image</button>
                <button class="btn btn-outline btn-sm" onclick="studioOpenFullscreen()"><i class="fas fa-search-plus"></i> Inspecter à 100%</button>
              </div>`,
  'id="stKiosquePagerBar"'
);

// 6. Contrôles Multi-Photos Facebook dans la carte Facebook
replaceOnce(
  'Facebook multi-photo controls',
  `              <!-- Action button for direct Facebook publication -->
              <button class="btn btn-primary" id="btnPublishFB" onclick="studioPublishFacebook()" style="width:100%;background:#1877F2;border-color:#1877F2;font-weight:700;display:flex;align-items:center;justify-content:center;gap:.6rem;padding:.65rem">
                <i class="fab fa-facebook"></i> Publier directement sur ma Page Facebook
              </button>`,
  `              <!-- Options Multi-Photos Facebook (Mode Tous les Quotidiens) -->
              <div id="stKiosqueFbBatchBox" style="display:none;background:rgba(24,119,242,0.07);border:1px solid rgba(24,119,242,0.28);border-radius:8px;padding:.65rem .75rem;margin-bottom:.75rem">
                <div style="font-size:.74rem;font-weight:800;color:#1877F2;margin-bottom:.45rem;display:flex;align-items:center;justify-content:space-between;gap:.4rem">
                  <span><i class="fas fa-images"></i> Publication Multi-Photos Facebook</span>
                  <span id="stKiosqueFbCountTag" class="badge badge-green" style="font-size:.66rem">0 photos</span>
                </div>
                <select class="form-control" id="stKiosqueFbMode" onchange="studioKiosqueUpdateFbSummary()" style="font-size:.77rem;padding:.35rem .6rem;margin-bottom:.45rem">
                  <option value="all_dailies" selected>🗞️ Publier TOUTES les Unes individuelles sélectionnées (1 post album multi-photos)</option>
                  <option value="all_planches">🗂️ Publier toutes les Planches Mosaïques HD (Carrousel multi-planches)</option>
                  <option value="current_canvas">🖼️ Publier uniquement la planche affichée ci-dessus</option>
                </select>
                <label id="stKiosqueIncludeCoverWrap" style="display:flex;align-items:center;gap:.35rem;font-size:.72rem;color:var(--text2);cursor:pointer;margin:0;font-weight:600">
                  <input type="checkbox" id="stKiosqueIncludeCover" checked onchange="studioKiosqueUpdateFbSummary()">
                  Joindre l'affiche PROJETBI (Planche 1) en photo de couverture n°1 du post album
                </label>
                <div id="fbBatchProgressWrap" style="display:none;margin-top:.55rem">
                  <div style="display:flex;justify-content:space-between;font-size:.72rem;color:var(--text2);margin-bottom:.25rem">
                    <span id="fbBatchProgressLabel">Préparation des Unes...</span>
                    <span id="fbBatchProgressPct">0%</span>
                  </div>
                  <div style="height:6px;background:rgba(24,119,242,0.16);border-radius:4px;overflow:hidden">
                    <div id="fbBatchProgressBar" style="height:100%;background:#1877F2;width:0%;transition:width .2s"></div>
                  </div>
                </div>
              </div>

              <!-- Action button for direct Facebook publication -->
              <button class="btn btn-primary" id="btnPublishFB" onclick="studioPublishFacebook()" style="width:100%;background:#1877F2;border-color:#1877F2;font-weight:700;display:flex;align-items:center;justify-content:center;gap:.6rem;padding:.65rem">
                <i class="fab fa-facebook"></i> <span id="btnPublishFBLabel">Publier directement sur ma Page Facebook</span>
              </button>`,
  'id="stKiosqueFbBatchBox"'
);

// 7. Mise à jour de studioSelectTemplate pour gérer 'kiosque'
replaceOnce(
  'studioSelectTemplate kiosque',
  `function studioSelectTemplate(name) {
  studioActiveTemplate = name;
  ['flash','engagement','bilan','revue','citation','decryptage'].forEach(t => {
    const b = document.getElementById('sbtn-' + t);
    const f = document.getElementById('studioForm' + t.charAt(0).toUpperCase() + t.slice(1));
    if (b) b.className = t === name ? 'btn btn-primary btn-sm' : 'btn btn-outline btn-sm';
    if (f) f.style.display = t === name ? '' : 'none';
  });
  const titles = {
    flash: '📰 1. Flash Actualité Gouvernementale',
    engagement: '🎯 2. Suivi de Promesse & Engagement',
    bilan: '📊 3. Chiffre Clé & Bilan d\\'Impact',
    revue: '🗞️ 4. Revue de Presse Quotidienne',
    decryptage: '🔍 5. Décryptage Kiosque & Coordination Médiatique',
    citation: '💬 6. Citation Officielle & Déclaration'
  };
  const titleEl = document.getElementById('studioFormTitle');
  if (titleEl) titleEl.innerHTML = \`<i class="fas fa-sliders" style="color:var(--green)"></i> \${titles[name] || 'Paramètres du visuel'}\`;
  studioRenderAll();
}`,
  `function studioSelectTemplate(name) {
  studioActiveTemplate = name;
  ['flash','engagement','bilan','revue','citation','decryptage','kiosque'].forEach(t => {
    const b = document.getElementById('sbtn-' + t);
    const f = document.getElementById('studioForm' + t.charAt(0).toUpperCase() + t.slice(1));
    if (b) b.className = t === name ? 'btn btn-primary btn-sm' : 'btn btn-outline btn-sm';
    if (f) f.style.display = t === name ? '' : 'none';
  });
  const titles = {
    flash: '📰 1. Flash Actualité Gouvernementale',
    engagement: '🎯 2. Suivi de Promesse & Engagement',
    bilan: '📊 3. Chiffre Clé & Bilan d\\'Impact',
    revue: '🗞️ 4. Revue de Presse Quotidienne',
    decryptage: '🔍 5. Décryptage Kiosque & Coordination Médiatique',
    citation: '💬 6. Citation Officielle & Déclaration',
    kiosque: '🗞️ 7. Kiosque Complet — Partager Tous les Quotidiens'
  };
  const titleEl = document.getElementById('studioFormTitle');
  if (titleEl) titleEl.innerHTML = \`<i class="fas fa-sliders" style="color:var(--green)"></i> \${titles[name] || 'Paramètres du visuel'}\`;

  if (name === 'kiosque' && typeof studioKiosqueEnsureInit === 'function') {
    studioKiosqueEnsureInit();
  }
  if (typeof studioKiosqueSyncUiVisibility === 'function') {
    studioKiosqueSyncUiVisibility();
  }
  studioRenderAll();
}`,
  "kiosque: '🗞️ 7. Kiosque Complet"
);

// 8. Brancher studioDrawKiosque dans studioRenderAll
replaceOnce(
  'studioRenderAll route kiosque',
  `  } else if (studioActiveTemplate === 'citation') {
    studioDrawCitation(ctx, baseW, baseH);
  }`,
  `  } else if (studioActiveTemplate === 'citation') {
    studioDrawCitation(ctx, baseW, baseH);
  } else if (studioActiveTemplate === 'kiosque') {
    studioDrawKiosque(ctx, baseW, baseH);
  }`,
  "studioActiveTemplate === 'kiosque'"
);

// 9. Brancher les légendes réseaux sociaux pour 'kiosque' dans studioUpdateCaptions
replaceOnce(
  'studioUpdateCaptions kiosque',
  `  } else if (studioActiveTemplate === 'citation') {
    const quote   = studioVal('stCitText');`,
  `  } else if (studioActiveTemplate === 'kiosque') {
    const dateStr = studioVal('stKiosqueDate') || studioDecFormatDateFr('');
    const selected = typeof studioKiosqueGetSelected === 'function' ? studioKiosqueGetSelected() : [];
    const totalCount = selected.length || (DB.press ? DB.press.length : 0);
    const namedPapers = [];
    selected.forEach(p => {
      if (p.title && p.title !== 'Quotidien' && !namedPapers.includes(p.title)) {
        namedPapers.push(p.title);
      }
    });
    const highlightLines = selected
      .filter(p => p.headline && p.headline.length >= 16 && (!p.isSport))
      .slice(0, 6)
      .map(p => \`▪️ \${p.title && p.title !== 'Quotidien' ? p.title : 'Quotidien #' + p.id} : « \${p.headline} »\`)
      .join('\\n');
    const paperListStr = namedPapers.length
      ? namedPapers.slice(0, 12).join(', ') + (namedPapers.length > 12 ? '…' : '')
      : 'Le Soleil, L\\'Observateur, EnQuête, Les Échos, Sud Quotidien, Walf Quotidien, Tribune, Libération, Source A…';

    fb = \`🗞️ KIOSQUE COMPLET DU SÉNÉGAL • \${dateStr.toUpperCase()}\\n\\n\` +
         \`Retrouvez l'intégralité des \${totalCount} quotidiens sénégalais parus ce matin (\${paperListStr}).\\n\\n\` +
         (highlightLines ? \`📌 À LA UNE CE MATIN :\\n\${highlightLines}\\n\\n\` : '') +
         \`🔎 Feuilleter toutes les \${totalCount} Unes en haute définition sur ProjetBI :\\n👉 \${site}/revuedepresse.html\\n\\n\` +
         \`#Sénégal #RevueDePresse #KiosqueSN #XeyXeyiTeey #ProjetBI #ActualitéSN #Jubanti\`;

    tw = \`🗞️ Kiosque Complet • \${dateStr} : les \${totalCount} quotidiens sénégalais du jour réunis en un clic !\\n👉 Toutes les Unes HD : \${site}/revuedepresse.html\\n#Sénégal #RevueDePresse #ProjetBI\`;
    if (tw.length > 275) tw = tw.substring(0, 272) + '…';

    wa = \`*🗞️ KIOSQUE COMPLET DU SÉNÉGAL — \${dateStr.toUpperCase()}*\\n\\n\` +
         \`📰 *\${totalCount} quotidiens du jour* disponibles en haute définition.\\n\` +
         (highlightLines ? \`\\n*À la Une :*\\n\${highlightLines}\\n\` : '') +
         \`\\n👉 Toutes les Unes sur : \${site}/revuedepresse.html\`;

    ln = \`[REVUE DE PRESSE INTÉGRALE • SÉNÉGAL — \${dateStr.toUpperCase()}]\\n\\n\` +
         \`L'Observatoire ProjetBI met à disposition l'ensemble des \${totalCount} quotidiens nationaux parus ce matin (\${paperListStr}).\\n\\n\` +
         (highlightLines ? \`Principaux titres relevés en kiosque :\\n\${highlightLines}\\n\\n\` : '') +
         \`🔗 Consulter toutes les Unes numérisées : \${site}/revuedepresse.html\\n\\n\` +
         \`#Senegal #RevueDePresse #Medias #Actualite #ProjetBI\`;
  } else if (studioActiveTemplate === 'citation') {
    const quote   = studioVal('stCitText');`,
  "KIOSQUE COMPLET DU SÉNÉGAL"
);

// 10. Brancher la publication Multi-Photos dans studioPublishFacebook
replaceOnce(
  'studioPublishFacebook multi-photo hook',
  `async function studioPublishFacebook() {
  let cfg = getFacebookConfig();`,
  `async function studioPublishFacebook() {
  if (studioActiveTemplate === 'kiosque') {
    const mode = document.getElementById('stKiosqueFbMode')?.value || 'all_dailies';
    if (mode === 'all_dailies' || mode === 'all_planches') {
      return studioPublishFacebookMultiPhotos(mode);
    }
  }
  let cfg = getFacebookConfig();`,
  'studioPublishFacebookMultiPhotos(mode)'
);

// 11. Injecter le moteur complet Kiosque Complet + Mosaïque HD + Multi-Photo Facebook juste avant studioDrawCitation
const kiosqueEngineCode = `
// ═══════════════════════════════════════════════════════════════════════
// MODULE 7 : KIOSQUE COMPLET — PARTAGER TOUS LES QUOTIDIENS (PRO HD/4K)
// ═══════════════════════════════════════════════════════════════════════

const studioKiosqueState = {
  selectedIds: new Set(),
  pageIndex: 0,
  initialized: false,
  imgLoadTimer: null
};

function openStudioAllDailies() {
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const kitNav = document.querySelector('.nav-item[data-page="kit"]');
  if (kitNav) kitNav.classList.add('active');
  const kitPage = document.getElementById('page-kit');
  if (kitPage) kitPage.classList.add('active');
  const titleEl = document.getElementById('pageTitle');
  if (titleEl) titleEl.textContent = '🗞️ Kiosque Complet — Partager Tous les Quotidiens';
  studioInit();
  studioSelectTemplate('kiosque');
}

function studioKiosqueIsLikelyCollage(p, idx) {
  if (!p) return true;
  if (p.isCollage) return true;
  const img = (p.image || '').toLowerCase();
  const hl = (p.headline || '').toLowerCase();
  if (hl.includes('rp221') || hl.includes('ma revue de presse')) return true;
  // L'image #1 des lots RP221 est souvent la mosaïque générale si elle est marquée sport + titre générique
  if (idx === 0 && img.endsWith('_1.webp') && p.isSport && (DB.press || []).length > 10) return true;
  return false;
}

function studioKiosqueEnsureInit(forceReset = false) {
  const press = (DB.press || []).filter(p => p && p.image);
  if (!press.length) return;
  if (!studioKiosqueState.initialized || forceReset || studioKiosqueState.selectedIds.size === 0) {
    studioKiosqueState.selectedIds = new Set();
    press.forEach((p, idx) => {
      if (!studioKiosqueIsLikelyCollage(p, idx)) {
        studioKiosqueState.selectedIds.add(String(p.id));
      }
    });
    if (studioKiosqueState.selectedIds.size === 0) {
      press.forEach(p => studioKiosqueState.selectedIds.add(String(p.id)));
    }
    studioKiosqueState.pageIndex = 0;
    studioKiosqueState.initialized = true;

    const dateInput = document.getElementById('stKiosqueDate');
    if (dateInput && press[0]?.date) {
      dateInput.value = studioDecFormatDateFr(press[0].date);
    }
  }
  studioRenderKiosqueGrid();
  studioKiosqueUpdateFbSummary();
}

function studioKiosqueGetSelected() {
  const press = (DB.press || []).filter(p => p && p.image);
  return press.filter(p => studioKiosqueState.selectedIds.has(String(p.id)));
}

function studioKiosqueGetPagination() {
  const selected = studioKiosqueGetSelected();
  const rawPer = document.getElementById('stKiosquePerPage')?.value || '12';
  const perPage = rawPer === 'all' ? Math.max(1, selected.length) : (parseInt(rawPer, 10) || 12);
  const totalPages = Math.max(1, Math.ceil(selected.length / perPage));
  if (studioKiosqueState.pageIndex >= totalPages) studioKiosqueState.pageIndex = totalPages - 1;
  if (studioKiosqueState.pageIndex < 0) studioKiosqueState.pageIndex = 0;
  const start = studioKiosqueState.pageIndex * perPage;
  const slice = selected.slice(start, start + perPage);
  return { selected, perPage, totalPages, pageIndex: studioKiosqueState.pageIndex, start, slice };
}

function studioKiosqueSelectPreset(mode) {
  const press = (DB.press || []).filter(p => p && p.image);
  studioKiosqueState.selectedIds = new Set();
  press.forEach((p, idx) => {
    const isCol = studioKiosqueIsLikelyCollage(p, idx);
    if (mode === 'all') {
      studioKiosqueState.selectedIds.add(String(p.id));
    } else if (mode === 'clean') {
      if (!isCol) studioKiosqueState.selectedIds.add(String(p.id));
    } else if (mode === 'general') {
      if (!isCol && !p.isSport) studioKiosqueState.selectedIds.add(String(p.id));
    } else if (mode === 'sport') {
      if (!isCol && p.isSport) studioKiosqueState.selectedIds.add(String(p.id));
    }
  });
  studioKiosqueState.pageIndex = 0;
  studioRenderKiosqueGrid();
  studioKiosqueUpdateFbSummary();
  studioRenderAll();
}

function studioKiosqueToggleItem(id) {
  const key = String(id);
  if (studioKiosqueState.selectedIds.has(key)) {
    studioKiosqueState.selectedIds.delete(key);
  } else {
    studioKiosqueState.selectedIds.add(key);
  }
  studioRenderKiosqueGrid();
  studioKiosqueUpdateFbSummary();
  studioRenderAll();
}

function studioKiosqueOnConfigChange() {
  studioKiosqueState.pageIndex = 0;
  studioKiosqueUpdateFbSummary();
  studioRenderAll();
}

function studioKiosquePrevPage() {
  const { totalPages } = studioKiosqueGetPagination();
  studioKiosqueState.pageIndex = (studioKiosqueState.pageIndex - 1 + totalPages) % totalPages;
  studioRenderAll();
}

function studioKiosqueNextPage() {
  const { totalPages } = studioKiosqueGetPagination();
  studioKiosqueState.pageIndex = (studioKiosqueState.pageIndex + 1) % totalPages;
  studioRenderAll();
}

function studioKiosqueSyncUiVisibility() {
  const isKiosque = studioActiveTemplate === 'kiosque';
  const pager = document.getElementById('stKiosquePagerBar');
  const dlAll = document.getElementById('stBtnDownloadAllPlanches');
  const shareAll = document.getElementById('stBtnShareNativeAll');
  const fbBox = document.getElementById('stKiosqueFbBatchBox');
  if (pager) pager.style.display = isKiosque ? 'flex' : 'none';
  if (dlAll) dlAll.style.display = isKiosque ? '' : 'none';
  if (shareAll) shareAll.style.display = isKiosque ? '' : 'none';
  if (fbBox) fbBox.style.display = isKiosque ? 'block' : 'none';
  if (!isKiosque) {
    const lbl = document.getElementById('btnPublishFBLabel');
    if (lbl) lbl.textContent = 'Publier directement sur ma Page Facebook';
  } else {
    studioKiosqueUpdateFbSummary();
  }
}

function studioKiosqueUpdateFbSummary() {
  const { selected, totalPages, pageIndex, start, slice } = studioKiosqueGetPagination();
  const totalAll = (DB.press || []).filter(p => p && p.image).length;

  const badge = document.getElementById('stKiosqueCountBadge');
  if (badge) badge.textContent = \`\${selected.length} / \${totalAll} sélectionnés\`;

  const pInfo = document.getElementById('stKiosquePageInfo');
  if (pInfo) {
    const fromN = selected.length ? start + 1 : 0;
    const toN = start + slice.length;
    pInfo.textContent = \`Planche \${pageIndex + 1} / \${totalPages}  •  Unes \${fromN}–\${toN} sur \${selected.length}\`;
  }

  const dlLbl = document.getElementById('stBtnDownloadAllLabel');
  if (dlLbl) {
    dlLbl.textContent = totalPages > 1 ? \`Télécharger les \${totalPages} planches HD\` : 'Télécharger la planche HD';
  }

  if (studioActiveTemplate !== 'kiosque') return;

  const mode = document.getElementById('stKiosqueFbMode')?.value || 'all_dailies';
  const incCover = document.getElementById('stKiosqueIncludeCover')?.checked;
  const coverWrap = document.getElementById('stKiosqueIncludeCoverWrap');
  if (coverWrap) coverWrap.style.display = mode === 'all_dailies' ? 'flex' : 'none';

  const countTag = document.getElementById('stKiosqueFbCountTag');
  const btnLbl = document.getElementById('btnPublishFBLabel');

  if (mode === 'all_dailies') {
    const totalPhotos = Math.min(50, selected.length + (incCover ? 1 : 0));
    if (countTag) countTag.textContent = \`\${totalPhotos} photos dans 1 post\`;
    if (btnLbl) btnLbl.textContent = \`Publier les \${selected.length} quotidiens sur Facebook (\${totalPhotos} photos)\`;
  } else if (mode === 'all_planches') {
    if (countTag) countTag.textContent = \`\${totalPages} planche(s) HD\`;
    if (btnLbl) btnLbl.textContent = \`Publier les \${totalPages} planches mosaïques sur Facebook\`;
  } else {
    if (countTag) countTag.textContent = '1 affiche HD';
    if (btnLbl) btnLbl.textContent = 'Publier cette planche sur ma Page Facebook';
  }
}

function studioRenderKiosqueGrid() {
  const grid = document.getElementById('stKiosqueGrid');
  if (!grid) return;
  const q = (document.getElementById('stKiosqueSearch')?.value || '').trim().toLowerCase();
  const press = (DB.press || []).filter(p => p && p.image);

  const filtered = press.filter((p, idx) => {
    if (!q) return true;
    const txt = ((p.title || '') + ' ' + (p.headline || '') + ' #' + (p.id || idx + 1)).toLowerCase();
    return txt.includes(q);
  });

  if (!filtered.length) {
    grid.innerHTML = '<div style="grid-column:1/-1;padding:1rem;text-align:center;color:var(--text3);font-size:.76rem">Aucun quotidien ne correspond à votre filtre.</div>';
    return;
  }

  grid.innerHTML = filtered.map((p, idx) => {
    const checked = studioKiosqueState.selectedIds.has(String(p.id));
    const isCol = studioKiosqueIsLikelyCollage(p, idx);
    const label = (p.title && p.title !== 'Quotidien') ? p.title : \`Une #\${p.id}\`;
    const borderCol = checked ? 'var(--green)' : 'var(--border)';
    const bgCol = checked ? 'rgba(30,110,62,0.06)' : '#FFFFFF';
    return \`
      <div onclick="studioKiosqueToggleItem('\${escH(String(p.id))}')" style="cursor:pointer;border:1.5px solid \${borderCol};border-radius:8px;padding:.32rem;background:\${bgCol};display:flex;flex-direction:column;gap:.25rem;position:relative;transition:all .12s">
        <div style="position:relative;border-radius:5px;overflow:hidden;aspect-ratio:3/4;background:#0F172A">
          <img src="\${escH(p.image)}" alt="\${escH(label)}" loading="lazy" style="width:100%;height:100%;object-fit:cover;object-position:top;opacity:\${checked ? '1' : '0.45'}">
          <span style="position:absolute;top:4px;left:4px;background:rgba(15,23,42,0.82);color:#fff;font-size:.58rem;font-weight:800;padding:1px 5px;border-radius:4px;font-family:'JetBrains Mono',monospace">#\${escH(String(p.id))}</span>
          <span style="position:absolute;top:4px;right:4px;width:18px;height:18px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:.65rem;font-weight:900;background:\${checked ? '#16A34A' : 'rgba(255,255,255,0.85)'};color:\${checked ? '#fff' : '#64748B'};border:1px solid rgba(0,0,0,0.15)">\${checked ? '✓' : ''}</span>
          \${isCol ? '<span style="position:absolute;bottom:3px;left:3px;background:#D97706;color:#fff;font-size:.54rem;font-weight:800;padding:1px 4px;border-radius:3px">Collage</span>' : ''}
        </div>
        <div style="font-size:.66rem;font-weight:700;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:center" title="\${escH(p.headline || label)}">\${escH(label)}</div>
      </div>\`;
  }).join('');
}

function studioKiosqueGetImageCached(relPath) {
  if (!relPath) return null;
  if (studioDecCoverCache[relPath]) return studioDecCoverCache[relPath];
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    clearTimeout(studioKiosqueState.imgLoadTimer);
    studioKiosqueState.imgLoadTimer = setTimeout(() => {
      if (studioActiveTemplate === 'kiosque' && typeof studioRenderAll === 'function') {
        studioRenderAll();
      }
    }, 65);
  };
  img.src = relPath;
  studioDecCoverCache[relPath] = img;
  return img;
}

function studioKiosqueComputeBestGrid(count, gridW, gridH) {
  const n = Math.max(1, count);
  const targetRatio = 0.78; // Proportions réelles des Unes sénégalaises (évite tout rognage latéral)
  let best = { cols: 1, rows: n, score: -1 };
  for (let cols = 1; cols <= Math.min(n, 12); cols++) {
    const rows = Math.ceil(n / cols);
    const cellW = gridW / cols;
    const cellH = gridH / rows;
    const drawW = Math.min(cellW, cellH * targetRatio);
    const drawH = drawW / targetRatio;
    const fillRatio = (drawW * drawH * n) / (gridW * gridH);
    const emptySlotsPenalty = ((cols * rows - n) / (cols * rows)) * 0.14;
    const score = fillRatio - emptySlotsPenalty;
    if (score > best.score) {
      best = { cols, rows, score };
    }
  }
  return best;
}

// ── DESSINATEUR CANVAS PRO : PLANCHE MOSAÏQUE KIOSQUE COMPLET (1:1, 4:5, 16:9) ──
function studioDrawKiosque(ctx, w, h, overridePageIdx = null) {
  studioKiosqueEnsureInit();
  const activeThemeKey = document.getElementById('stThemeSelect')?.value || studioTheme || 'white_republican';
  const pal = studioDecGetThemePalette(activeThemeKey);

  const isLandscape = w > h;
  const isPortrait = h > w;
  const s = isLandscape ? Math.min(w / 1200, h / 675) : (w / 1080);

  const pag = studioKiosqueGetPagination();
  const activePageIdx = overridePageIdx !== null ? overridePageIdx : pag.pageIndex;
  const start = activePageIdx * pag.perPage;
  const items = pag.selected.slice(start, start + pag.perPage);
  const totalSelected = pag.selected.length;
  const totalPages = pag.totalPages;

  if (overridePageIdx === null) {
    studioKiosqueUpdateFbSummary();
  }

  const titleStr = (studioVal('stKiosqueTitle') || 'REVUE DE PRESSE DU SÉNÉGAL').trim();
  const dateStr  = (studioVal('stKiosqueDate') || studioDecFormatDateFr('')).trim();
  const subStr   = (studioVal('stKiosqueSub') || 'XÉY-XÉYI TEEY CI RÉEW MI • TOUTES LES UNES DU JOUR').trim();
  const showNames = document.getElementById('stKiosqueShowNames')?.checked ?? true;

  const pad = (isLandscape ? 14 : 20) * s;
  const cardX = pad, cardY = pad;
  const cardW = w - pad * 2;
  const cardH = h - pad * 2;
  const radius = (isLandscape ? 14 : 18) * s;

  studioDecDrawBackdrop(ctx, w, h, pal, s);
  const barH = studioDecDrawCardShell(ctx, cardX, cardY, cardW, cardH, radius, pal, s);

  // 1. Masthead officiel PROJETBI
  const mastH = (isLandscape ? 40 : (isPortrait ? 56 : 50)) * s;
  const badgeRight = totalPages > 1
    ? \`PLANCHE \${activePageIdx + 1}/\${totalPages}  •  \${totalSelected} QUOTIDIENS\`
    : \`\${totalSelected} QUOTIDIENS  •  KIOSQUE COMPLET\`;
  studioDecDrawMasthead(ctx, cardX, cardY + barH, cardW, mastH, pal, s, badgeRight);

  // 2. Bandeau éditorial compact (Date + Titre + Sous-titre)
  const innerX = cardX + (isLandscape ? 16 : 20) * s;
  const innerW = cardW - (isLandscape ? 32 : 40) * s;
  const hdrY = cardY + barH + mastH + (isLandscape ? 3 : 4) * s;
  const hdrH = (isLandscape ? 66 : (isPortrait ? 104 : 92)) * s;

  ctx.save();
  studioDecRoundRect(ctx, innerX, hdrY, innerW, hdrH, 11 * s);
  ctx.clip();
  const hg = ctx.createLinearGradient(innerX, hdrY, innerX + innerW, hdrY + hdrH);
  hg.addColorStop(0, pal.heroGrad[0]);
  hg.addColorStop(1, pal.heroGrad[1]);
  ctx.fillStyle = hg;
  ctx.fillRect(innerX, hdrY, innerW, hdrH);
  ctx.strokeStyle = pal.heroPattern;
  ctx.lineWidth = 1 * s;
  for (let i = -hdrH; i < innerW + hdrH; i += 22 * s) {
    ctx.beginPath(); ctx.moveTo(innerX + i, hdrY); ctx.lineTo(innerX + i - hdrH * 0.5, hdrY + hdrH); ctx.stroke();
  }
  ctx.fillStyle = pal.heroAccentLine;
  ctx.fillRect(innerX, hdrY, 5 * s, hdrH);
  ctx.restore();

  ctx.strokeStyle = pal.heroBorder;
  ctx.lineWidth = 1.1 * s;
  studioDecRoundRect(ctx, innerX, hdrY, innerW, hdrH, 11 * s);
  ctx.stroke();

  // Contenu du bandeau titre
  const fromN = items.length ? start + 1 : 0;
  const toN = start + items.length;
  const rangePill = studioDecDrawDynamicPill(
    ctx,
    totalPages > 1 ? \`UNES \${fromN}–\${toN} / \${totalSelected}\` : \`\${totalSelected} UNES DU JOUR\`,
    innerX + innerW - 14 * s,
    hdrY + (hdrH - (isLandscape ? 24 : 28) * s) / 2,
    (isLandscape ? 24 : 28) * s,
    {
      align: 'right',
      font: \`800 \${Math.round((isLandscape ? 10 : 11.5) * s)}px "JetBrains Mono", monospace\`,
      padX: 12 * s,
      maxW: 210 * s,
      bg: pal.dateTagBg,
      border: pal.dateTagBorder,
      color: pal.dateTagText,
      iconFn: (c, ix, iy, ir) => studioDecIcons.liveDot(c, ix, iy, ir * 0.78, '#FFFFFF'),
      iconGap: 7 * s,
      iconSize: 3.4 * s
    }
  );

  const hTextX = innerX + 20 * s;
  const hMaxW = Math.max(200 * s, (rangePill.x - hTextX) - 16 * s);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  // Ligne 1 : Date en mono doré/clair
  ctx.fillStyle = pal.heroSubVal;
  ctx.font = \`800 \${Math.round((isLandscape ? 9.5 : 11) * s)}px "JetBrains Mono", monospace\`;
  ctx.fillText('ÉDITION DU ' + dateStr.toUpperCase(), hTextX, hdrY + hdrH * 0.24);

  // Ligne 2 : Grand Titre
  const fitT = studioDecFitLines(ctx, titleStr.toUpperCase(), hMaxW, 1, (isLandscape ? 22 : (isPortrait ? 30 : 27)) * s, 15 * s, '900', '"Plus Jakarta Sans", sans-serif');
  ctx.fillStyle = pal.heroTitle;
  ctx.font = \`900 \${Math.round(fitT.fontSize)}px "Plus Jakarta Sans", sans-serif\`;
  ctx.fillText(fitT.lines[0] || titleStr.toUpperCase(), hTextX, hdrY + hdrH * 0.56);

  // Ligne 3 : Sous-titre
  if (!isLandscape) {
    ctx.fillStyle = pal.heroSubLabel;
    ctx.font = \`700 \${Math.round(10.5 * s)}px "Plus Jakarta Sans", sans-serif\`;
    let subClean = subStr.toUpperCase();
    while (subClean.length > 6 && ctx.measureText(subClean).width > hMaxW) subClean = subClean.slice(0, -1);
    ctx.fillText(subClean, hTextX, hdrY + hdrH * 0.84);
  }
  ctx.restore();

  // 3. Grille Mosaïque Haute Définition des Unes de Quotidiens
  const footerH = (isLandscape ? 42 : (isPortrait ? 50 : 46)) * s;
  const footerY = cardY + cardH - footerH;
  const gridX = innerX;
  const gridY = hdrY + hdrH + (isLandscape ? 10 : 14) * s;
  const gridW = innerW;
  const gridH = (footerY - (isLandscape ? 10 : 14) * s) - gridY;

  if (!items.length) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = pal.textMuted;
    ctx.font = \`700 \${Math.round(18 * s)}px "Plus Jakarta Sans", sans-serif\`;
    ctx.fillText('Sélectionnez au moins un quotidien dans la liste à gauche.', gridX + gridW / 2, gridY + gridH / 2);
    ctx.restore();
  } else {
    const { cols, rows } = studioKiosqueComputeBestGrid(items.length, gridW, gridH);
    const gap = Math.max(5 * s, Math.min(13 * s, (isLandscape ? 9 : 11) * s - cols * 0.45 * s));
    const cellW = (gridW - gap * (cols - 1)) / cols;
    const cellH = (gridH - gap * (rows - 1)) / rows;

    // Proportions harmonisées sur la largeur réelle des Unes (0.76 à 0.86) pour zéro rognage de manchette
    let tileW = cellW;
    let tileH = cellH;
    if (cellW / cellH > 0.90) {
      tileW = Math.min(cellW, cellH * 0.86);
    } else if (cellW / cellH < 0.74) {
      tileH = Math.min(cellH, cellW / 0.76);
    }

    const totalBlockW = cols * tileW + (cols - 1) * gap;
    const totalBlockH = rows * tileH + (rows - 1) * gap;
    const offsetX = gridX + (gridW - totalBlockW) / 2;
    const offsetY = gridY + (gridH - totalBlockH) / 2;
    const tileRadius = Math.max(4 * s, Math.min(9 * s, tileW * 0.045));

    items.forEach((p, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      // Centrer la dernière ligne si incomplète
      const isLastRow = row === rows - 1;
      const itemsInRow = isLastRow ? (items.length - row * cols) : cols;
      const rowShiftX = isLastRow && itemsInRow < cols ? ((cols - itemsInRow) * (tileW + gap)) / 2 : 0;

      const tx = offsetX + rowShiftX + col * (tileW + gap);
      const ty = offsetY + row * (tileH + gap);

      // Ombre portée élégante
      ctx.save();
      ctx.shadowColor = pal.isDark ? 'rgba(0,0,0,0.55)' : 'rgba(15,23,42,0.16)';
      ctx.shadowBlur = Math.max(6, 12 * s);
      ctx.shadowOffsetY = 3 * s;
      ctx.fillStyle = '#FFFFFF';
      studioDecRoundRect(ctx, tx, ty, tileW, tileH, tileRadius);
      ctx.fill();
      ctx.restore();

      // Image réelle de la Une : 100% de la largeur préservée (aucun rognage gauche/droite des logos de journaux !)
      const img = studioKiosqueGetImageCached(p.image);
      ctx.save();
      studioDecRoundRect(ctx, tx, ty, tileW, tileH, tileRadius);
      ctx.clip();

      if (img && img.complete && img.naturalWidth > 0) {
        const imgAspect = img.naturalWidth / img.naturalHeight;
        const boxAspect = tileW / tileH;
        if (imgAspect > boxAspect) {
          // Image légèrement plus large que la case : ajuster en pleine largeur (contain) pour ne jamais couper le titre
          const drawH = tileW / imgAspect;
          const dy = (tileH - drawH) * 0.35;
          ctx.fillStyle = pal.isDark ? '#0B1220' : '#FFFFFF';
          ctx.fillRect(tx, ty, tileW, tileH);
          ctx.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight, tx, ty + Math.max(0, dy), tileW, drawH);
        } else {
          // Image plus haute que la case : pleine largeur ancrée en haut (bandeau + grande manchette 100% intacts)
          const sh = Math.min(img.naturalHeight, img.naturalWidth / boxAspect);
          ctx.drawImage(img, 0, 0, img.naturalWidth, sh, tx, ty, tileW, tileH);
        }
      } else {
        ctx.fillStyle = pal.kpiBg;
        ctx.fillRect(tx, ty, tileW, tileH);
        ctx.fillStyle = pal.textMuted;
        ctx.font = \`700 \${Math.round(Math.max(9, tileW * 0.09))}px "Plus Jakarta Sans", sans-serif\`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Chargement…', tx + tileW / 2, ty + tileH / 2);
      }

      // Bandeau nom + numéro propre en bas (ne couvre JAMAIS le bandeau/logo en haut du journal)
      if (showNames && tileW >= 68 * s) {
        const lblH = Math.max(17 * s, Math.min(24 * s, tileH * 0.145));
        const gradB = ctx.createLinearGradient(tx, ty + tileH - lblH * 1.35, tx, ty + tileH);
        gradB.addColorStop(0, 'rgba(7, 11, 18, 0)');
        gradB.addColorStop(0.32, 'rgba(7, 11, 18, 0.84)');
        gradB.addColorStop(1, 'rgba(7, 11, 18, 0.95)');
        ctx.fillStyle = gradB;
        ctx.fillRect(tx, ty + tileH - lblH * 1.35, tileW, lblH * 1.35);

        const numStr = String(start + idx + 1).padStart(2, '0');
        const hasRealName = p.title && p.title !== 'Quotidien';
        const paperLbl = hasRealName ? p.title.toUpperCase() : \`QUOTIDIEN #\${numStr}\`;
        const fontSz = Math.max(7.8, Math.min(11 * s, tileW * 0.082));
        ctx.font = \`800 \${Math.round(fontSz)}px "Plus Jakarta Sans", sans-serif\`;
        const prefixW = hasRealName ? (22 * s) : 0;
        let disp = paperLbl;
        while (disp.length > 3 && ctx.measureText(disp).width > tileW - 14 * s - prefixW) disp = disp.slice(0, -1);

        const cy = ty + tileH - lblH * 0.46;
        if (hasRealName) {
          ctx.fillStyle = '#F5D376';
          ctx.font = \`800 \${Math.round(Math.max(7.5, fontSz * 0.9))}px "JetBrains Mono", monospace\`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(numStr, tx + 7 * s, cy);

          ctx.fillStyle = '#FFFFFF';
          ctx.font = \`800 \${Math.round(fontSz)}px "Plus Jakarta Sans", sans-serif\`;
          ctx.fillText(disp, tx + 26 * s, cy);
        } else {
          ctx.fillStyle = '#F5D376';
          ctx.font = \`800 \${Math.round(fontSz)}px "JetBrains Mono", monospace\`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(disp, tx + tileW / 2, cy);
        }
      }
      ctx.restore();

      // Fine bordure extérieure
      ctx.strokeStyle = pal.isDark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.16)';
      ctx.lineWidth = 1.1 * s;
      studioDecRoundRect(ctx, tx, ty, tileW, tileH, tileRadius);
      ctx.stroke();
    });
  }

  // 4. Pied de page officiel PROJETBI
  studioDecDrawFooter(ctx, cardX, footerY, cardW, footerH, radius, pal, s);
}

// ── RENDU HORS-ÉCRAN D'UNE PLANCHE SPÉCIFIQUE EN BLOB PNG HD/4K ──
async function studioKiosqueRenderPageToBlob(pageIdx) {
  const pag = studioKiosqueGetPagination();
  const start = pageIdx * pag.perPage;
  const slice = pag.selected.slice(start, start + pag.perPage);

  // Attendre le chargement complet de toutes les Unes de cette planche
  await Promise.all(slice.map(p => new Promise(resolve => {
    const img = studioKiosqueGetImageCached(p.image);
    if (!img || (img.complete && img.naturalWidth > 0)) return resolve();
    img.addEventListener('load', () => resolve(), { once: true });
    img.addEventListener('error', () => resolve(), { once: true });
    setTimeout(resolve, 4000);
  })));

  let baseW = 1080, baseH = 1080, scale = 1;
  if (studioRatio === '1:1-2k') { baseW = 1080; baseH = 1080; scale = 2; }
  else if (studioRatio === '4:5') { baseW = 1080; baseH = 1350; scale = 1; }
  else if (studioRatio === '4:5-2k') { baseW = 1080; baseH = 1350; scale = 2; }
  else if (studioRatio === '16:9') { baseW = 1200; baseH = 675; scale = 1; }
  else if (studioRatio === '16:9-2k') { baseW = 1200; baseH = 675; scale = 2; }

  const off = document.createElement('canvas');
  off.width = baseW * scale;
  off.height = baseH * scale;
  const octx = off.getContext('2d');
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';
  if (scale !== 1) octx.scale(scale, scale);

  studioDrawKiosque(octx, baseW, baseH, pageIdx);
  return new Promise(resolve => off.toBlob(resolve, 'image/png', 1.0));
}

// ── CONVERTIR UNE UNE (.webp/.png/.jpg) EN BLOB JPEG HD COMPATIBLE META GRAPH API ──
async function studioFetchImageAsJpegBlob(relPath, maxSide = 1600) {
  const img = await new Promise((resolve, reject) => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => resolve(im);
    im.onerror = () => reject(new Error('Impossible de charger ' + relPath));
    im.src = relPath + (relPath.includes('?') ? '&' : '?') + 'fbv=' + Date.now();
  });
  let tw = img.naturalWidth || 1080;
  let th = img.naturalHeight || 1440;
  const ratio = Math.min(1, maxSide / Math.max(tw, th));
  tw = Math.round(tw * ratio);
  th = Math.round(th * ratio);

  const c = document.createElement('canvas');
  c.width = tw;
  c.height = th;
  const cx = c.getContext('2d');
  cx.fillStyle = '#FFFFFF';
  cx.fillRect(0, 0, tw, th);
  cx.drawImage(img, 0, 0, tw, th);
  return new Promise((resolve, reject) => {
    c.toBlob(b => b ? resolve(b) : reject(new Error('Conversion JPEG échouée')), 'image/jpeg', 0.92);
  });
}

// ── TÉLÉCHARGEMENT GROUPÉ DE TOUTES LES PLANCHES HD ──
async function studioDownloadAllKiosquePlanches() {
  const pag = studioKiosqueGetPagination();
  if (!pag.selected.length) return toast('Sélectionnez au moins un quotidien', 'error');

  const btn = document.getElementById('stBtnDownloadAllPlanches');
  if (btn) btn.disabled = true;
  const dateTag = new Date().toISOString().split('T')[0];

  try {
    toast(\`Génération de \${pag.totalPages} planche(s) HD en cours…\`, 'info');
    for (let i = 0; i < pag.totalPages; i++) {
      const blob = await studioKiosqueRenderPageToBlob(i);
      if (!blob) continue;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.download = \`projetbi-kiosque-\${dateTag}-planche-\${i + 1}sur\${pag.totalPages}.png\`;
      a.href = url;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      await new Promise(r => setTimeout(r, 260));
    }
    toast(\`✅ \${pag.totalPages} planche(s) HD téléchargée(s) avec succès !\`, 'success');
  } catch (e) {
    toast('Erreur export planches : ' + e.message, 'error');
  } finally {
    if (btn) btn.disabled = false;
  }
}

// ── PARTAGE MULTI-FICHIERS NATIF (WHATSAPP / TELEGRAM / MOBILE / WINDOWS SHARE) ──
async function studioShareAllPlanchesNative() {
  const pag = studioKiosqueGetPagination();
  if (!pag.selected.length) return toast('Sélectionnez au moins un quotidien', 'error');

  const caption = document.getElementById('stWhatsAppText')?.textContent || document.getElementById('stFbCaption')?.value || '';
  const dateTag = new Date().toISOString().split('T')[0];

  try {
    const files = [];
    const maxShare = Math.min(pag.totalPages, 10);
    for (let i = 0; i < maxShare; i++) {
      const blob = await studioKiosqueRenderPageToBlob(i);
      if (blob) {
        files.push(new File([blob], \`projetbi-kiosque-\${dateTag}-planche-\${i + 1}.png\`, { type: 'image/png' }));
      }
    }

    if (navigator.canShare && navigator.canShare({ files })) {
      await navigator.share({
        title: \`Revue de Presse du Sénégal (\${pag.selected.length} quotidiens)\`,
        text: caption,
        files
      });
      toast('Pack Kiosque partagé avec succès 🎉', 'success');
      return;
    }

    // Fallback bureau : copier la légende + télécharger toutes les planches
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(caption).catch(() => {});
    }
    await studioDownloadAllKiosquePlanches();
    toast('✅ Légende copiée + toutes les planches téléchargées ! Glissez-les dans WhatsApp / Telegram / X.', 'success');
  } catch (err) {
    if (err.name !== 'AbortError') {
      toast('Partage annulé ou indisponible : ' + err.message, 'info');
    }
  }
}

// ── PUBLICATION DIRECTE MULTI-PHOTOS FACEBOOK (TOUS LES QUOTIDIENS OU TOUTES LES PLANCHES) ──
async function uploadUnpublishedPhotoToFacebook(pageId, token, blob, filename) {
  const formData = new FormData();
  formData.append('source', blob, filename);
  formData.append('published', 'false');
  formData.append('access_token', token);

  const url = \`https://graph.facebook.com/v19.0/\${encodeURIComponent(pageId)}/photos?access_token=\${encodeURIComponent(token)}\`;
  const res = await fetch(url, { method: 'POST', body: formData });
  const data = await res.json();
  if (data.error) {
    const err = new Error(data.error.message || 'Erreur upload photo Facebook');
    err.fbCode = data.error.code;
    throw err;
  }
  return data.id;
}

async function studioPublishFacebookMultiPhotos(mode) {
  let cfg = getFacebookConfig();
  cfg.token = cleanFbToken(cfg.token) || DEFAULT_FB_PAGE_TOKEN;
  cfg.pageId = cleanFbPageId(cfg.pageId) || DEFAULT_FB_PAGE_ID;
  if (!cfg.pageId || !cfg.token) {
    toast('Veuillez d\\'abord configurer votre Page Facebook', 'info');
    openFacebookConfigModal();
    return;
  }

  const pag = studioKiosqueGetPagination();
  if (!pag.selected.length) return toast('Aucun quotidien sélectionné à publier', 'error');

  const caption = document.getElementById('stFbCaption')?.value || '';
  const incCover = document.getElementById('stKiosqueIncludeCover')?.checked;
  const btn = document.getElementById('btnPublishFB');
  const feedback = document.getElementById('fbPublishFeedback');
  const progWrap = document.getElementById('fbBatchProgressWrap');
  const progLabel = document.getElementById('fbBatchProgressLabel');
  const progPct = document.getElementById('fbBatchProgressPct');
  const progBar = document.getElementById('fbBatchProgressBar');

  const setProgress = (done, total, msg) => {
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    if (progWrap) progWrap.style.display = 'block';
    if (progLabel) progLabel.textContent = msg;
    if (progPct) progPct.textContent = pct + '%';
    if (progBar) progBar.style.width = pct + '%';
  };

  btn.disabled = true;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Publication multi-photos en cours…';
  if (feedback) {
    feedback.style.display = 'block';
    feedback.style.background = 'rgba(24,119,242,0.12)';
    feedback.style.color = 'var(--text2)';
    feedback.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Préparation du lot multi-photos vers Meta Graph API…';
  }

  try {
    let pageToken = await resolvePageAccessToken(cfg.token, cfg.pageId);
    if (pageToken !== cfg.token) {
      localStorage.setItem('projetbi_fb_page_token', pageToken);
      cfg.token = pageToken;
    }

    // Construire la file d'envoi (limite Meta : 50 photos max par post album)
    const tasks = [];
    if (mode === 'all_planches') {
      for (let i = 0; i < Math.min(pag.totalPages, 50); i++) {
        tasks.push({
          label: \`Planche \${i + 1}/\${pag.totalPages}\`,
          filename: \`projetbi-planche-\${i + 1}.png\`,
          getBlob: () => studioKiosqueRenderPageToBlob(i)
        });
      }
    } else {
      if (incCover) {
        tasks.push({
          label: 'Affiche Couverture PROJETBI',
          filename: 'projetbi-kiosque-couverture.png',
          getBlob: () => studioKiosqueRenderPageToBlob(0)
        });
      }
      const maxDailies = 50 - tasks.length;
      pag.selected.slice(0, maxDailies).forEach((p, idx) => {
        const name = (p.title && p.title !== 'Quotidien') ? p.title : \`Une #\${p.id || idx + 1}\`;
        tasks.push({
          label: name,
          filename: \`une-\${p.id || idx + 1}.jpg\`,
          getBlob: () => studioFetchImageAsJpegBlob(p.image, 1600)
        });
      });
    }

    const mediaIds = [];
    let completed = 0;
    const total = tasks.length;
    setProgress(0, total, \`Démarrage de l'envoi (\${total} photos)…\`);

    // Envoi séquentiel par micro-lots de 3 pour rapidité + respect du quota Meta
    const CONCURRENCY = 3;
    for (let i = 0; i < tasks.length; i += CONCURRENCY) {
      const batch = tasks.slice(i, i + CONCURRENCY);
      const batchIds = await Promise.all(batch.map(async (t) => {
        const blob = await t.getBlob();
        let id;
        try {
          id = await uploadUnpublishedPhotoToFacebook(cfg.pageId, pageToken, blob, t.filename);
        } catch (err) {
          if (isFbTokenSessionError(err) && pageToken !== DEFAULT_FB_PAGE_TOKEN) {
            pageToken = DEFAULT_FB_PAGE_TOKEN;
            localStorage.setItem('projetbi_fb_page_token', pageToken);
            id = await uploadUnpublishedPhotoToFacebook(cfg.pageId, pageToken, blob, t.filename);
          } else {
            throw err;
          }
        }
        completed++;
        setProgress(completed, total, \`Envoi \${completed}/\${total} : \${t.label}\`);
        return id;
      }));
      mediaIds.push(...batchIds.filter(Boolean));
    }

    if (!mediaIds.length) throw new Error('Aucune image n\\'a pu être envoyée à Facebook.');

    setProgress(total, total, \`Publication finale du post album (\${mediaIds.length} photos)…\`);

    const feedParams = new URLSearchParams();
    feedParams.append('message', caption);
    feedParams.append('access_token', pageToken);
    mediaIds.forEach((id, idx) => {
      feedParams.append(\`attached_media[\${idx}]\`, JSON.stringify({ media_fbid: id }));
    });

    const feedRes = await fetch(\`https://graph.facebook.com/v19.0/\${encodeURIComponent(cfg.pageId)}/feed\`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: feedParams.toString()
    });
    const feedData = await feedRes.json();
    if (feedData.error) {
      const apiErr = new Error(feedData.error.message || 'Erreur publication album Facebook');
      apiErr.fbCode = feedData.error.code;
      throw apiErr;
    }

    const postId = feedData.id;
    const postUrl = \`https://www.facebook.com/\${postId}\`;

    if (feedback) {
      feedback.style.background = 'rgba(74,222,128,0.15)';
      feedback.style.color = '#4ADE80';
      feedback.innerHTML = \`
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:.5rem">
          <div><i class="fas fa-check-circle"></i> <strong>\${mediaIds.length} photos publiées en 1 post album Facebook !</strong></div>
          <a href="\${postUrl}" target="_blank" class="btn btn-outline btn-xs" style="color:#4ADE80;border-color:#4ADE80">
            <i class="fas fa-external-link-alt"></i> Voir le post sur Facebook
          </a>
        </div>\`;
    }
    toast(\`🎉 \${mediaIds.length} visuels publiés sur votre Page Facebook !\`, 'success');
  } catch (postErr) {
    if (feedback) {
      feedback.style.background = 'rgba(239,68,68,0.15)';
      feedback.style.color = '#F87171';
      feedback.innerHTML = \`<div><i class="fas fa-times-circle"></i> <strong>Erreur Facebook Multi-Photos :</strong> \${escH(postErr.message)}</div>\`;
    }
    toast(\`Erreur Facebook : \${postErr.message}\`, 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="fab fa-facebook"></i> <span id="btnPublishFBLabel">Publier directement sur ma Page Facebook</span>';
    studioKiosqueUpdateFbSummary();
  }
}

`;

// Remplacer le bloc moteur Kiosque s'il existe déjà, sinon l'insérer proprement
const engineStart = '// ═══════════════════════════════════════════════════════════════════════\n// MODULE 7 : KIOSQUE COMPLET — PARTAGER TOUS LES QUOTIDIENS (PRO HD/4K)';
const engineEnd = '// 5. CITATION OFFICIELLE';
const normStart = norm(engineStart);
const normEnd = norm(engineEnd);
const sIdx = html.indexOf(normStart);
const eIdx = html.indexOf(normEnd);
if (sIdx !== -1 && eIdx !== -1 && eIdx > sIdx) {
  html = html.substring(0, sIdx) + norm(kiosqueEngineCode.trimStart()) + html.substring(eIdx);
  console.log('✅ Updated: kiosque engine JS');
} else {
  replaceOnce(
    'inject kiosque engine JS',
    `// 5. CITATION OFFICIELLE
function studioDrawCitation(ctx, w, h) {`,
    kiosqueEngineCode + `// 5. CITATION OFFICIELLE
function studioDrawCitation(ctx, w, h) {`,
    'function studioDrawKiosque('
  );
}

fs.writeFileSync(adminPath, html, 'utf8');
console.log('🎉 admin.html updated with Studio "Tous les Quotidiens" module!');
