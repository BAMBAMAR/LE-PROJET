const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { ensureCleanGitState, syncWithRemote } = require('./git_utils');

const FB_PROFILE_URL = 'https://www.facebook.com/mamadou.ly.1804';
const FB_FALLBACK_URL = 'https://www.facebook.com/universactu';
const TARGET_DIR = path.join(__dirname, '..', 'revuedepresse');
const USER_DATA_DIR = path.join(__dirname, '..', '.fb_session');
const PRESS_JSON_PATH = path.join(__dirname, '..', 'press.json');

const SECONDARY_PROJECT_DIR = 'C:\\Users\\bamba\\OneDrive\\PROJETBI-V2';

// Mots-clés caractérisant la vraie revue de presse (élimination des mots génériques comme 'une ' ou 'presse' qui polluent)
const REVUE_KEYWORDS = [
  '#rp221', 'rp221', 'revue de presse', 'kiosque', 'unes du', 'unes des'
];

if (!fs.existsSync(TARGET_DIR)) {
  fs.mkdirSync(TARGET_DIR, { recursive: true });
}

const LOG_FILE = path.join(__dirname, '..', 'daily_run.log');

const args = process.argv.slice(2);
const isLoginMode = args.includes('--login');
const isSourceCheckMode = args.includes('--check-source');
const isForceMode = args.includes('--force');
const isVisibleMode = args.includes('--visible') || args.includes('--show');
const directUrlArg = args.find(a => a.startsWith('http://') || a.startsWith('https://'));

/** Logger centralisé avec horodatage, affichage direct en console et fichier */
function log(msg) {
  const timestamp = new Date().toLocaleTimeString('fr-FR');
  const line = `[${timestamp}] ${msg}`;
  console.log(line);
  try {
    fs.appendFileSync(LOG_FILE, line + '\n', 'utf8');
  } catch (e) {}
}

/** Barre de progression textuelle visuelle */
function renderProgressBar(current, total = 22, barWidth = 18) {
  const pct = Math.min(100, Math.round((current / total) * 100));
  const filled = Math.round((pct / 100) * barWidth);
  const empty = Math.max(0, barWidth - filled);
  const bar = '■'.repeat(filled) + '□'.repeat(empty);
  return `[${bar}] ${String(pct).padStart(3, ' ')}%`;
}

/** Navigation sécurisée avec rapport d'étape et détection de session */
async function safeGoto(page, url, timeout = 30000) {
  const shortUrl = url.length > 70 ? url.substring(0, 67) + '...' : url;
  log(`  🌐 Connexion : ${shortUrl}`);
  try {
    await page.goto(url, { waitUntil: 'commit', timeout });
  } catch (e) {
    try {
      await page.goto(url, { timeout: 15000 });
    } catch (e2) {}
  }
  await page.waitForTimeout(3000);

  // Vérifier si Facebook demande une connexion
  try {
    const curUrl = page.url();
    if (curUrl.includes('facebook.com/login') || curUrl.includes('checkpoint')) {
      log('  ⚠️ ATTENTION : Facebook demande une réauthentification !');
      log('  👉 Lancez la commande : npm run revue:login (ou connexion_facebook.bat)');
    }
  } catch (e) {}

  // Fermer les bannières cookies ou popups si présentes
  try {
    const dismissButtons = [
      'Autoriser tous les cookies', 'Tout accepter', 'Decline', 'Accept all', 'Plus tard', 'Not now', 'Fermer'
    ];
    for (const text of dismissButtons) {
      const btn = page.locator(`role=button[name="${text}" i]`);
      if (await btn.count() > 0 && await btn.first().isVisible()) {
        log(`  👉 Fermeture popup Facebook : "${text}"`);
        await btn.first().click({ timeout: 1000 });
        await page.waitForTimeout(500);
        break;
      }
    }
  } catch (e) {}
}

async function run() {
  log('====================================================');
  log('  AUTOMATISATION COMPLETE DE LA REVUE DE PRESSE');
  log('====================================================');
  log(`Mode d'affichage : ${isVisibleMode ? 'VISUEL (Fenêtre navigateur visible)' : 'ARRIÈRE-PLAN (Rapide)'}`);
  log(`Dossier de stockage : ${TARGET_DIR}`);
  log(`Fichier journal : ${LOG_FILE}\n`);

  try {
    if (process.platform === 'win32') {
      execSync('taskkill /F /IM chrome-headless-shell.exe 2>nul || exit 0', { shell: 'cmd.exe' });
    }
    const repoDir = path.join(__dirname, '..');
    ensureCleanGitState(repoDir);
  } catch (e) {}

  if (!isLoginMode && !isSourceCheckMode && !directUrlArg && !isForceMode && new Date().getDay() === 0) {
    log("ℹ️ C'est dimanche. Il n'y a pas de parution de journaux aujourd'hui.");
    log("Arrêt du script pour éviter de scraper des archives passées.");
    log("💡 Astuce : Ajoutez l'argument --force pour exécuter quand même un test (ex: npm run revue:force).");
    return;
  }

  log('[1/5] 🚀 Lancement du navigateur Chromium...');

  const launchOptions = {
    headless: !isLoginMode && !isVisibleMode,
    args: [
      '--disable-notifications',
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-blink-features=AutomationControlled'
    ],
    ignoreDefaultArgs: ['--enable-automation'],
    viewport: { width: 1280, height: 950 },
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    locale: 'fr-FR'
  };

  const context = await chromium.launchPersistentContext(USER_DATA_DIR, launchOptions);
  log('      ✅ Navigateur prêt (session Facebook chargée).');

  // Masquer les traces de Playwright pour éviter la déconnexion automatique par Facebook
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
    window.chrome = window.chrome || { runtime: {} };
  });

  if (isLoginMode) {
    log('🔐 MODE CONNEXION ACTIF — Connectez-vous manuellement sur la fenêtre Facebook qui vient de s\'ouvrir.');
    log('   Une fois connecté avec succès, vous pourrez refermer le navigateur.');
    const page = context.pages().length > 0 ? context.pages()[0] : await context.newPage();
    await safeGoto(page, 'https://www.facebook.com');
    await new Promise((resolve) => page.on('close', resolve));
    await context.close();
    log('✅ Session enregistrée avec succès.');
    return;
  }

  const page = context.pages().length > 0 ? context.pages()[0] : await context.newPage();

  try {
    let startPhotoUrl = directUrlArg || null;

    if (startPhotoUrl) {
      log(`🔗 [2/5] URL directe de l'album fournie : ${startPhotoUrl}`);
    } else {
      log(`[2/5] 🔍 Recherche de la parution du jour...`);
      log(`      Source 1 (Profil Mamadou Ly) : ${FB_PROFILE_URL}`);
      startPhotoUrl = await findRevuePostUrl(page);

      if (!startPhotoUrl) {
        log(`      -> Pas de parution détectée sur le profil principal.`);
        log(`      Source 2 de secours (UniversActu) : ${FB_FALLBACK_URL}`);
        startPhotoUrl = await findRevuePostUrlOnPage(page, FB_FALLBACK_URL);
      }
    }

    if (!startPhotoUrl) {
      log('❌ Aucune publication de revue de presse trouvée pour aujourd\'hui.');
      log('   Il est possible que les parutions ne soient pas encore publiées ou que la session ait expiré.');
      await context.close();
      return;
    }

    if (isSourceCheckMode) {
      log(`\n✅ [Contrôle terminé] Album sélectionné : ${startPhotoUrl}`);
      log('   Mode vérification : aucun téléchargement effectué.');
      await context.close();
      return;
    }

    log(`\n[3/5] 🎯 Ouverture de la galerie de presse : ${startPhotoUrl}`);
    await safeGoto(page, startPhotoUrl, 45000);

    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    const todayFr = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;

    // Nettoyage préalable des fichiers du jour
    try {
      const existingTodayFiles = fs.readdirSync(TARGET_DIR).filter(f => f.startsWith(`revue_${todayStr}_`));
      for (const f of existingTodayFiles) {
        fs.unlinkSync(path.join(TARGET_DIR, f));
      }
    } catch (e) {}

    const downloadedPapers = [];
    const seenImgKeys = new Set();
    const seenFbids = new Set();
    let downloadedCount = 0;
    let skippedCount = 0;

    log(`\n[4/5] 📥 Téléchargement méthodique de chaque une de journal...`);

    for (let i = 0; i < 60; i++) {
      let imgInfo = null;
      let currentFbid = null;

      // Attendre que la nouvelle image soit chargée
      for (let attempt = 0; attempt < 12; attempt++) {
        const curUrl = page.url();
        const fbidMatch = curUrl.match(/fbid=(\d+)/);
        currentFbid = fbidMatch ? fbidMatch[1] : null;

        imgInfo = await page.evaluate(() => {
          const imgs = Array.from(document.querySelectorAll('img'));
          let best = null;
          let maxArea = 0;
          for (const img of imgs) {
            const w = img.naturalWidth || img.width || 0;
            const h = img.naturalHeight || img.height || 0;
            const area = w * h;
            if (area > maxArea && area > 100000 && !img.src.includes('emoji') && !img.src.includes('profile')) {
              maxArea = area;
              best = img;
            }
          }
          if (best) {
            return {
              src: best.src,
              alt: best.alt || '',
              w: best.naturalWidth || best.width || 0,
              h: best.naturalHeight || best.height || 0
            };
          }
          return null;
        });

        const imgKey = imgInfo && imgInfo.src ? imgInfo.src.split('?')[0] : null;
        const isAlreadySeen = (currentFbid && seenFbids.has(currentFbid)) || (imgKey && seenImgKeys.has(imgKey));

        if (imgInfo && imgInfo.src && !isAlreadySeen) {
          break;
        }
        await page.waitForTimeout(500);
      }

      const imgKey = imgInfo && imgInfo.src ? imgInfo.src.split('?')[0] : null;
      const isAlreadySeen = (currentFbid && seenFbids.has(currentFbid)) || (imgKey && seenImgKeys.has(imgKey));

      // Si après plusieurs essais, aucune nouvelle image n'apparaît ou si on a rebouclé au début
      if (!imgInfo || !imgInfo.src || isAlreadySeen) {
        log(`\n      🏁 Fin de l'album atteinte à la photo ${i + 1}. Total analysé : ${downloadedCount} journaux.`);
        break;
      }

      if (currentFbid) seenFbids.add(currentFbid);
      if (imgKey) seenImgKeys.add(imgKey);

      // Filtrage des éléments non-presse
      const altText = (imgInfo.alt || '').toLowerCase();
      const isPureAvatarOrCover = altText.includes('photo de profil') || altText.includes('photo de couverture');
      const isIsolatedFlower = (
        altText.includes('lys blanc') ||
        altText.includes('eustoma') ||
        altText.includes('fleur') ||
        altText.includes('pivoine') ||
        altText.includes('campanule') ||
        altText.includes('amarantine') ||
        altText.includes('rose')
      ) && !altText.includes('journal') && !altText.includes('presse') && !altText.includes('texte');

      if (isPureAvatarOrCover || isIsolatedFlower) {
        log(`  ⏭️ [Image ${i + 1}] Ignorée (élément décoratif) : "${altText.substring(0, 35)}..."`);
        skippedCount++;
      } else {
        const paperName = extractPaperName(imgInfo.alt);
        const filename = `revue_${todayStr}_${downloadedCount + 1}.webp`;

        try {
          const response = await fetch(imgInfo.src);
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          const buffer = Buffer.from(await response.arrayBuffer());

          fs.writeFileSync(path.join(TARGET_DIR, filename), buffer);
          const bar = renderProgressBar(downloadedCount + 1, 28);
          log(`  📸 [${String(downloadedCount + 1).padStart(2, '0')}/28] ${bar} -> ${paperName} (${Math.round(buffer.length / 1024)} KB) [${filename}]`);

          downloadedPapers.push({
            id: String(downloadedCount + 1),
            title: paperName,
            date: todayFr,
            image: `revuedepresse/${filename}`,
            link: '#'
          });

          downloadedCount++;
        } catch (err) {
          log(`  ❌ Erreur téléchargement photo : ${err.message}`);
        }
      }

      // Passer à la photo suivante
      let clicked = false;
      try {
        const nextLocator = page.locator('[aria-label="Photo suivante"], [aria-label="Next photo"], [aria-label="Photo suivante."]').first();
        if (await nextLocator.count() > 0 && await nextLocator.isVisible()) {
          await nextLocator.click({ timeout: 2000 });
          clicked = true;
        }
      } catch (e) {}

      if (!clicked) {
        clicked = await page.evaluate(() => {
          const nextDiv = document.querySelector('[aria-label="Photo suivante"], [aria-label="Next photo"], [aria-label="Photo suivante."]');
          if (nextDiv) {
            nextDiv.click();
            return true;
          }
          return false;
        });
      }

      if (!clicked) {
        await page.keyboard.press('ArrowRight');
      }

      await page.waitForTimeout(1800);
    }

    log(`\n====================================================`);
    log(`  BILAN SCRAPING : ${downloadedCount} journaux enregistrés (${skippedCount} éléments ignorés).`);
    log(`====================================================\n`);

    if (downloadedPapers.length >= 15) {
      log(`[5/5] 💾 Mise à jour de press.json et synchronisation Git...`);
      updatePressJson(downloadedPapers);

      try {
        log(`🔍 [OCR] Extraction automatique des manchettes et verbes d'assaut...`);
        const { extractPressHeadlines } = require('./extract_press_headlines');
        await extractPressHeadlines({ limit: 25 });
      } catch (ocrErr) {
        log(`⚠️ [OCR] Note : ${ocrErr.message}`);
      }

      syncGit(todayFr, downloadedPapers.length);
      log(`\n🎉 SUCCÈS : La revue de presse du ${todayFr} (${downloadedPapers.length} journaux) est en ligne !`);
    } else {
      log(`⚠️ Seulement ${downloadedPapers.length} journaux trouvés (minimum 15 requis pour une revue de presse valide).`);
      log(`   Mise à jour annulée pour éviter de publier un lot partiel ou un album non pertinent.`);
    }

  } catch (error) {
    log(`❌ Erreur pendant l'exécution : ${error.message}`);
  } finally {
    await context.close();
  }
}

/**
 * Vérifie si le texte correspond à une publication récente du jour
 */
function isTodayFacebookPost(text) {
  const normalized = (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’'ʼ`]/g, "'");

  // Si l'auteur annonce explicitement une pause
  if (normalized.includes('observe une pause') || normalized.includes('pause de deux semaines')) {
    return false;
  }

  if (normalized.includes('hier')) return false;

  const now = new Date();
  const day = String(now.getDate());
  const dayPadded = String(now.getDate()).padStart(2, '0');
  const monthNames = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
  const month = monthNames[now.getMonth()];
  const year = String(now.getFullYear());

  // Vérifier si la date précise du jour est mentionnée (ex: "03 octobre 2026")
  const explicitTodayDate = new RegExp(`\\b(${day}|${dayPadded})\\s+${month}(\\s+${year})?\\b`).test(normalized);
  if (explicitTodayDate) return true;

  // Vérifier aussi le format numérique (ex: "03/10" ou "3/10" ou "03-10")
  const monthNum = String(now.getMonth() + 1).padStart(2, '0');
  const monthNumShort = String(now.getMonth() + 1);
  const explicitNumericDate = new RegExp(`\\b(${day}|${dayPadded})[\\/\\.-](${monthNum}|${monthNumShort})(\\b|[\\/\\.-])`).test(normalized);
  if (explicitNumericDate) return true;

  // Si une AUTRE date précise du même mois est mentionnée (ex: "02 octobre" alors qu'on est le 3), rejeter
  const otherDateMatch = new RegExp(`\\b(\\d{1,2})\\s+${month}(\\s+${year})?\\b`).exec(normalized);
  if (otherDateMatch && parseInt(otherDateMatch[1], 10) !== parseInt(day, 10)) {
    return false;
  }

  return (
    normalized.includes("aujourd'hui") ||
    normalized.includes('il y a') ||
    normalized.includes('maintenant') ||
    normalized.includes('h ·') ||
    normalized.includes('min ·')
  );
}

/**
 * Évalue la pertinence d'une publication pour déterminer s'il s'agit bien de la vraie Revue de Presse quotidienne
 */
function scoreRevueCandidate(candidate, isToday) {
  const text = (candidate.context || '').toLowerCase();
  const alt = (candidate.alt || '').toLowerCase();
  let score = 0;

  // 1. Détection ultra-forte : Alt text d'image indiquant un kiosque à journaux / presse
  if (alt.includes('kiosque') || alt.includes('journaux') || alt.includes('journal')) {
    score += 150;
  }

  // 2. #rp221 : Tag signature systématique de la revue de presse de Mamadou Ly (#Rp221... Unes du...)
  if (text.includes('#rp221') || text.includes('rp221')) score += 100;

  // 3. Mention explicite des Unes des journaux ou kiosque
  if (/\bunes\s+(du|des|de)\b/i.test(text) || text.includes('unes de journaux') || text.includes('kiosque')) score += 70;

  // 4. Partagé depuis Ma Revue de Presse
  if (text.includes('ma revue de presse') || text.includes('revue de presse')) score += 40;

  // 5. Date du jour
  if (isToday) score += 40;

  // 6. Grand volume de photos (ex: "+39", "+25" sur la vignette d'album multi-photos)
  const plusMatch = text.match(/\+(\d+)/);
  if (plusMatch) {
    const extraCount = parseInt(plusMatch[1], 10);
    if (extraCount >= 10) score += 60; // Album riche en journaux (20 à 45 parutions)
    else score -= 30; // Petit album de photos annexes (3-8 photos)
  }

  // 7. Bonus album collection (set=pcb)
  if (candidate.hasPcb) score += 20;

  // 8. Pénalités drastiques pour les publications de faits divers / opérations policières / nécrologie
  if (
    text.includes('gendarmerie') ||
    text.includes('police') ||
    text.includes('arrestation') ||
    text.includes('interpellation') ||
    text.includes('drogue') ||
    text.includes('saisie') ||
    text.includes('accident') ||
    text.includes('deuil') ||
    text.includes('condoléances')
  ) {
    score -= 150;
  }

  return score;
}

async function findTodayPcbAlbum(page, pageUrl, sourceName, allowLatestPcbWithoutDate = false) {
  log(`  🔎 Recherche des albums de presse sur : ${sourceName}...`);
  await safeGoto(page, pageUrl, 35000);

  const allCandidates = [];
  const seenUrls = new Set();

  // Défilement progressif avec extraction à chaque étape pour ne rien manquer
  for (let s = 0; s < 8; s++) {
    if (s > 0) {
      log(`     📜 Défilement du fil (${s + 1}/8) pour charger les parutions...`);
      await page.evaluate(() => window.scrollBy(0, 1800));
      await page.waitForTimeout(1600);
    }

    const stepItems = await page.evaluate((keywords) => {
      const items = [];
      const seen = new Set();

      function isBlockedAlbum(href) {
        if (!href) return true;
        if (href.includes('set=a.3735485025272') || href.includes('10213939193453533')) return true;
        return false;
      }

      // Stratégie 1 : Tous les albums photos multi-photos (set=pcb), qu'ils soient dans un article ou un partage
      const pcbLinks = Array.from(document.querySelectorAll('a[href*="set=pcb."]'));
      for (const link of pcbLinks) {
        if (!link.href || seen.has(link.href) || isBlockedAlbum(link.href)) continue;

        let container = link.closest('div[role="article"], div[data-ad-preview]');
        if (!container) {
          let cur = link;
          let bestParent = link.parentElement;
          for (let i = 0; i < 15 && cur && cur !== document.body; i++) {
            cur = cur.parentElement;
            if (cur && cur.innerText) {
              const len = cur.innerText.length;
              if (len >= 80 && len <= 2500) {
                bestParent = cur;
                if (cur.innerText.includes('·') || cur.innerText.includes('Rp221') || cur.innerText.includes('Unes') || cur.innerText.includes('octobre')) {
                  break;
                }
              }
            }
          }
          container = bestParent;
        }

        const text = container ? container.innerText : '';
        const img = link.querySelector('img');
        const alt = img ? (img.alt || '') : '';

        seen.add(link.href);
        items.push({
          href: link.href,
          context: `${text} ${alt}`,
          alt,
          hasPcb: true
        });
      }

      // Stratégie 2 : Balises article classiques avec autres liens photos (si pas de set=pcb)
      const articles = Array.from(document.querySelectorAll('div[role="article"], div[data-ad-preview]'));
      for (const article of articles) {
        if (article.closest('div[data-pagelet*="ProfileIntro"], div[data-pagelet*="ProfileTiles"], div[data-pagelet*="Sidebar"]')) {
          continue;
        }

        const text = article.innerText || '';
        const textLower = text.toLowerCase();
        const isRevue = keywords.some(keyword => textLower.includes(keyword)) ||
          /\bunes\s+(du|des|de)\b/i.test(textLower) || textLower.includes('kiosque') || textLower.includes('#rp221');

        if (!isRevue) continue;

        const photoLinks = Array.from(article.querySelectorAll('a[href*="/photo"]'));
        for (const link of photoLinks) {
          if (link.href && !seen.has(link.href) && !isBlockedAlbum(link.href)) {
            if (link.href.includes('set=a.') && !allowLatestPcbWithoutDate) continue;
            const img = link.querySelector('img');
            const alt = img ? (img.alt || '') : '';
            seen.add(link.href);
            items.push({
              href: link.href,
              context: `${text} ${alt}`,
              alt,
              hasPcb: link.href.includes('set=pcb.')
            });
          }
        }
      }

      return items;
    }, REVUE_KEYWORDS);

    for (const item of stepItems) {
      if (!seenUrls.has(item.href)) {
        seenUrls.add(item.href);
        allCandidates.push(item);
      }
    }

    // Arrêt anticipé : SEULEMENT si un album atteint un score exceptionnel (>= 150 : kiosque à journaux / #rp221)
    if (s >= 1) {
      const decisiveMatch = allCandidates.find(c => {
        const isToday = isTodayFacebookPost(c.context);
        return scoreRevueCandidate(c, isToday) >= 150;
      });
      if (decisiveMatch) {
        log(`     🎯 Album authentique du jour (#rp221/Unes du jour) repéré dès l'étape ${s + 1} !`);
        break;
      }
    }
  }

  log(`     📊 ${allCandidates.length} publication(s) avec photos analysée(s).`);

  // Calcul du score pour chaque candidat
  const scoredCandidates = allCandidates.map(c => {
    const isToday = isTodayFacebookPost(c.context);
    const score = scoreRevueCandidate(c, isToday);
    return { ...c, isToday, score };
  });

  // Trier par score décroissant
  scoredCandidates.sort((a, b) => b.score - a.score);

  if (isSourceCheckMode) {
    scoredCandidates.slice(0, 10).forEach(candidate => {
      const status = candidate.isToday ? 'AUJOURD\'HUI' : 'autre date';
      log(`     [Score: ${candidate.score}] [${status}] (PCB: ${candidate.hasPcb ? 'OUI' : 'NON'}) ${candidate.href.substring(0, 65)}...`);
    });
  }

  // Sélectionner le meilleur candidat avec un score suffisant :
  // Un score >= 120 atteste avec certitude d'une revue de presse (#rp221 / kiosque à journaux)
  const bestCandidate = scoredCandidates.find(c =>
    c.score > 0 && (c.score >= 120 || (c.score >= 70 && c.isToday) || allowLatestPcbWithoutDate)
  );

  if (bestCandidate) {
    log(`  ✅ Album de presse du jour identifié (Score: ${bestCandidate.score}) : ${bestCandidate.href}`);
    return bestCandidate.href;
  }

  // Si on autorise le dernier album pcb (ex: page UniversActu de secours)
  if (allowLatestPcbWithoutDate && scoredCandidates.length > 0) {
    const fallbackCandidate = scoredCandidates.find(c => c.score >= 40) || scoredCandidates[0];
    log(`  ✅ Dernier album sélectionné sur la source de secours (Score: ${fallbackCandidate.score}) : ${fallbackCandidate.href}`);
    return fallbackCandidate.href;
  }

  log(`  -> Aucun album de presse valide pour aujourd'hui sur ${sourceName}.`);
  return null;
}

async function findRevuePostUrl(page) {
  return findTodayPcbAlbum(page, FB_PROFILE_URL, 'le profil principal');
}

async function findRevuePostUrlOnPage(page, pageUrl) {
  return findTodayPcbAlbum(page, pageUrl, 'UniversActu', true);
}

function extractPaperName(alt) {
  if (!alt) return 'Quotidien';
  const clean = alt
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const knownPapers = [
    { keywords: ['rewmi sport', 'rewmisport'], name: 'Rewmi Sports' },
    { keywords: ['rewmi quotidien', 'rewmi'], name: 'Rewmi Quotidien' },
    { keywords: ['soleil', 'le soleil'], name: 'Le Soleil' },
    { keywords: ['sud quotidien', 'sudonline', 'sud '], name: 'Sud Quotidien' },
    { keywords: ['liberation'], name: 'Libération' },
    { keywords: ['observateur', 'lobservateur', "l'observateur"], name: "L'Observateur" },
    { keywords: ['le quotidien', 'lequotidien'], name: 'Le Quotidien' },
    { keywords: ['evidence', 'levidence', "l'evidence"], name: "L'Évidence" },
    { keywords: ['echos', 'les echos'], name: 'Les Échos' },
    { keywords: ['point actu', 'le point', 'le epoint'], name: 'Le Point' },
    { keywords: ['tribune sport', 'tribune'], name: 'Tribune' },
    { keywords: ['las', "l'as"], name: "L'As" },
    { keywords: ['enquete'], name: 'Enquête' },
    { keywords: ['record'], name: 'Record' },
    { keywords: ['yoor-yoor', 'yooryoor', 'yoor'], name: 'Yoor-Yoor' },
    { keywords: ['direct news', 'directnews'], name: 'Direct News' },
    { keywords: ['linfo', "l'info"], name: "L'Info" },
    { keywords: ['populaire', 'pop', 'le populaire'], name: 'Le Populaire' },
    { keywords: ['bes bi', 'besbi', 'le jour'], name: 'Bès Bi' },
    { keywords: ['source a', 'sourcea'], name: 'Source A' },
    { keywords: ['walf', 'walfadjri'], name: 'Walf Quotidien' },
    { keywords: ['lii quotidien', 'lii'], name: 'Lii Quotidien' },
    { keywords: ['temoin', 'le temoin'], name: 'Le Témoin' },
    { keywords: ['vox populi', 'voxpopuli', 'vox'], name: 'Vox Populi' },
    { keywords: ['stade'], name: 'Stade' },
    { keywords: ['grand panel', 'panel'], name: 'Grand Panel' },
    { keywords: ['scoop', 'quotidien digital scoop'], name: 'Scoop' },
    { keywords: ['alerte'], name: 'Alerte Quotidien' },
    { keywords: ['independant', "l'independant"], name: "L'Indépendant" },
    { keywords: ['informateur', "l'informateur"], name: "L'Informateur" },
    { keywords: ['solo quotidien', 'solo'], name: 'Solo Quotidien' },
    { keywords: ['peuple', 'le peuple'], name: 'Le Peuple' }
  ];

  for (const paper of knownPapers) {
    for (const kw of paper.keywords) {
      if (clean.includes(kw)) return paper.name;
    }
  }
  return 'Quotidien';
}

function updatePressJson(papers) {
  log('💾 Mise à jour de press.json...');
  const pressData = {
    last_updated: new Date().toISOString(),
    press: papers
  };

  fs.writeFileSync(PRESS_JSON_PATH, JSON.stringify(pressData, null, 2), 'utf8');
  log(`✅ press.json mis à jour avec ${papers.length} entrées.`);

  if (fs.existsSync(SECONDARY_PROJECT_DIR)) {
    try {
      const targetJson = path.join(SECONDARY_PROJECT_DIR, 'press.json');
      fs.writeFileSync(targetJson, JSON.stringify(pressData, null, 2), 'utf8');

      const secRevueDir = path.join(SECONDARY_PROJECT_DIR, 'revuedepresse');
      if (!fs.existsSync(secRevueDir)) fs.mkdirSync(secRevueDir, { recursive: true });

      for (const p of papers) {
        const basename = path.basename(p.image);
        const srcFile = path.join(TARGET_DIR, basename);
        const dstFile = path.join(secRevueDir, basename);
        if (fs.existsSync(srcFile)) {
          fs.copyFileSync(srcFile, dstFile);
        }
      }
      log(`✅ Copie miroir synchronisée vers PROJETBI-V2.`);
    } catch (e) {
      log(`⚠️ Note sync PROJETBI-V2 : ${e.message}`);
    }
  }
}

function syncGit(todayFr, count) {
  log('🚀 Début de la synchronisation Git automatique...');
  const repoDir = path.join(__dirname, '..');
  syncWithRemote(repoDir, {
    filesToStage: ['revuedepresse/', 'press.json'],
    commitMessage: `Mise à jour revue de presse du ${todayFr} (${count} journaux)`,
    logger: log
  });
}

run();
