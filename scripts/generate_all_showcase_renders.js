/**
 * scripts/generate_all_showcase_renders.js
 *
 * Banc d'essai visuel HD complet du Studio Décryptage Kiosque Pro v3.0 :
 * - 3 thèmes éditoriaux : Ivoire (white_republican), Émeraude & Or (projetbi_prestige), Obsidienne (dark_minimal)
 * - 3 styles d'affiche : Dossier Forensique, Une Choc Viral, Contre-Champ 50/50
 * - 3 formats : 1:1 Carré (1080×1080), 4:5 Portrait (1080×1350), 16:9 Paysage (1200×675)
 * - Miniatures réelles des Unes (revuedepresse/) + Capture de l'interface Admin
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const PORT = 8094;
const PROJECT_DIR = path.resolve(__dirname, '..');
const OUT_DIR = path.join(PROJECT_DIR, 'scripts', 'audit_renders', 'decryptage_pro');
const ARTIFACT_DIR = 'C:\\Users\\HP\\.gemini\\antigravity\\brain\\6b69178e-05a5-4d7b-96b2-2fd6c4aa756c';

fs.mkdirSync(OUT_DIR, { recursive: true });
if (fs.existsSync(ARTIFACT_DIR)) {
  // OK
}

function startServer() {
  const mimeTypes = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml'
  };

  const server = http.createServer((req, res) => {
    let reqPath = decodeURI(req.url.split('?')[0]);
    if (reqPath === '/') reqPath = '/admin.html';
    const filePath = path.join(PROJECT_DIR, reqPath);

    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not Found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = mimeTypes[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': contentType });
    fs.createReadStream(filePath).pipe(res);
  });

  return new Promise((resolve) => {
    server.listen(PORT, '127.0.0.1', () => resolve(server));
  });
}

async function captureCanvas(page, opts, filename) {
  await page.evaluate(async ({ theme, ratio, layout, preset, attachThumbs }) => {
    if (preset && typeof studioFillDecryptagePreset === 'function') {
      studioFillDecryptagePreset(preset);
    }
    if (attachThumbs && typeof studioDecGetCoverImage === 'function') {
      const sampleImgs = [
        'revuedepresse/revue_2026-12-31_3.webp',
        'revuedepresse/revue_2026-12-31_2.webp',
        'revuedepresse/revue_2026-12-31_4.webp',
        'revuedepresse/revue_2026-12-31_7.webp'
      ];
      for (let i = 0; i < 4; i++) {
        const el = document.getElementById('stDecImg' + (i + 1));
        if (el) el.value = sampleImgs[i];
        studioDecGetCoverImage(sampleImgs[i]);
      }
      if (typeof studioUpdateDecImgBadges === 'function') studioUpdateDecImgBadges();
      await new Promise(r => setTimeout(r, 450));
    }
    if (layout && typeof studioSetDecLayout === 'function') {
      studioSetDecLayout(layout);
    }
    if (theme && typeof studioSetTheme === 'function') {
      studioSetTheme(theme);
    }
    if (ratio && typeof studioSetRatio === 'function') {
      studioSetRatio(ratio);
    }
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
    if (typeof studioRenderAll === 'function') {
      studioRenderAll();
    }
  }, opts);

  await page.waitForTimeout(350);

  const dataUrl = await page.evaluate(() => {
    const canvas = document.getElementById('studioCanvas');
    return canvas ? canvas.toDataURL('image/png', 1.0) : null;
  });

  if (dataUrl) {
    const base64Data = dataUrl.replace(/^data:image\/png;base64,/, '');
    const outPath = path.join(OUT_DIR, filename);
    fs.writeFileSync(outPath, base64Data, 'base64');
    if (fs.existsSync(ARTIFACT_DIR)) {
      fs.writeFileSync(path.join(ARTIFACT_DIR, filename), base64Data, 'base64');
    }
    console.log(`📸 ${filename} (${Math.round(base64Data.length / 1024)} Ko)`);
  } else {
    console.error(`❌ Échec canvas pour ${filename}`);
  }
}

async function run() {
  const server = await startServer();
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1480, height: 1020 } });
  const page = await context.newPage();

  const pageErrors = [];
  page.on('pageerror', err => pageErrors.push(err.message));

  try {
    await page.addInitScript(() => {
      sessionStorage.setItem('admin_auth', '03eb6856c640072257980d6125e3082905e07a23b3a50f2efe5256bc9898a380');
    });

    console.log('🌐 Chargement d\'admin.html...');
    await page.goto(`http://127.0.0.1:${PORT}/admin.html`, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts && document.fonts.ready);
    await page.waitForTimeout(900);

    // Ouvrir le module Décryptage Kiosque
    await page.evaluate(() => {
      openPressDecryptage();
    });
    await page.waitForTimeout(600);

    // 1. Dossier Forensique — 3 thèmes en 1:1 (Patrimoine Bâti)
    await captureCanvas(page, { preset: 'patrimoine', layout: 'forensic', theme: 'white_republican', ratio: '1:1' }, 'pro_forensic_1x1_ivoire.png');
    await captureCanvas(page, { preset: 'patrimoine', layout: 'forensic', theme: 'projetbi_prestige', ratio: '1:1' }, 'pro_forensic_1x1_emeraude.png');
    await captureCanvas(page, { preset: 'patrimoine', layout: 'forensic', theme: 'dark_minimal', ratio: '1:1' }, 'pro_forensic_1x1_obsidienne.png');

    // 2. Dossier Forensique — 4:5 Portrait avec vraies miniatures de Unes (Dossier OFNAC)
    await captureCanvas(page, { preset: 'ofnac', attachThumbs: true, layout: 'forensic', theme: 'white_republican', ratio: '4:5' }, 'pro_forensic_4x5_ivoire_thumbs.png');
    await captureCanvas(page, { preset: 'ofnac', attachThumbs: true, layout: 'forensic', theme: 'projetbi_prestige', ratio: '4:5' }, 'pro_forensic_4x5_emeraude_thumbs.png');

    // 3. Dossier Forensique — 16:9 Paysage Broadcast
    await captureCanvas(page, { preset: 'patrimoine', layout: 'forensic', theme: 'dark_minimal', ratio: '16:9' }, 'pro_forensic_16x9_obsidienne.png');

    // 4. Style 2 : Une Choc Viral (Impact)
    await captureCanvas(page, { preset: 'patrimoine', layout: 'impact', theme: 'projetbi_prestige', ratio: '1:1' }, 'pro_impact_1x1_emeraude.png');
    await captureCanvas(page, { preset: 'ofnac', layout: 'impact', theme: 'dark_minimal', ratio: '4:5' }, 'pro_impact_4x5_obsidienne.png');
    await captureCanvas(page, { preset: 'dette', layout: 'impact', theme: 'white_republican', ratio: '16:9' }, 'pro_impact_16x9_ivoire.png');

    // 5. Style 3 : Contre-Champ 50/50 (Split Fact-Check)
    await captureCanvas(page, { preset: 'patrimoine', layout: 'split', theme: 'white_republican', ratio: '1:1' }, 'pro_split_1x1_ivoire.png');
    await captureCanvas(page, { preset: 'ofnac', layout: 'split', theme: 'projetbi_prestige', ratio: '16:9' }, 'pro_split_16x9_emeraude.png');

    // 6. Capture de l'interface Admin complète (avec Kiosque Picker ouvert)
    await page.evaluate(() => {
      studioFillDecryptagePreset('ofnac');
      studioSetDecLayout('forensic');
      studioSetTheme('projetbi_prestige');
      studioSetRatio('4:5');
      studioToggleKioskPicker();
    });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT_DIR, 'pro_admin_ui_decryptage.png') });
    if (fs.existsSync(ARTIFACT_DIR)) {
      await page.screenshot({ path: path.join(ARTIFACT_DIR, 'pro_admin_ui_decryptage.png') });
    }
    console.log('📸 pro_admin_ui_decryptage.png (UI Admin complète)');

    if (pageErrors.length) {
      console.error('⚠️ Page JS errors:', pageErrors);
    } else {
      console.log('✅ Zéro erreur JavaScript dans la console !');
    }

  } catch (err) {
    console.error('❌ Erreur :', err);
    process.exitCode = 1;
  } finally {
    await browser.close();
    server.close();
  }
}

run();
