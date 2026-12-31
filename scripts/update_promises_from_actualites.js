/**
 * scripts/update_promises_from_actualites.js
 *
 * Pipeline quotidien rigoureux, idempotent et non-destructif de suivi des engagements ProjetBI :
 *  1. Normalise et contrôle l'intégrité de promises.json (zéro balise [cite:], synchronisation
 *     text/description/source, tri chronologique décroissant, dédoublonnage, détection d'anomalies).
 *     Ne modifie JAMAIS arbitrairement un statut vérifié.
 *  2. Ré-évalue les brouillons en attente dans drafts.json via scripts/promise_matcher.js
 *     (supprime les faux liens, relie avec haute confiance aux 300 engagements).
 *  3. Scanne les actualités récentes (14 derniers jours) de sources fiables dans news.json
 *     pour proposer des brouillons "promise_update" haute confiance (>= 0.78) à valider
 *     dans l'interface d'administration (sans écraser automatiquement promises.json).
 *  4. Option --clean-news-links : nettoie rétroactivement tous les faux promise_id dans news.json
 *     (en préservant les articles is_promise_update créés manuellement).
 *  5. Reconstruit automatiquement les pages engagements/*.html et sitemap.xml si promises.json change.
 *  6. N'écrit les fichiers et ne commit dans Git QUE si un vrai changement de contenu a eu lieu
 *     (zéro commit fantôme sur last_updated).
 *
 * Usage :
 *   node scripts/update_promises_from_actualites.js [--no-git] [--dry-run] [--clean-news-links] [--rebuild-seo]
 */

'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const { ensureCleanGitState, syncWithRemote } = require('./git_utils');
const {
  buildPromiseIndex,
  matchArticleToPromise,
  normalizePromiseUpdates,
  auditPromisesIntegrity,
  normalizeText
} = require('./promise_matcher');

const REPO_DIR      = path.resolve(__dirname, '..');
const PROMISES_FILE = path.join(REPO_DIR, 'promises.json');
const DRAFTS_FILE   = path.join(REPO_DIR, 'drafts.json');
const NEWS_FILE     = path.join(REPO_DIR, 'news.json');

const args = new Set(process.argv.slice(2));
const NO_GIT           = args.has('--no-git');
const DRY_RUN          = args.has('--dry-run');
const CLEAN_NEWS_LINKS = args.has('--clean-news-links');
const REBUILD_SEO      = args.has('--rebuild-seo');

const MAX_DRAFTS = 200;
const RECENT_DAYS_FOR_PROPOSALS = 14;
const TRUSTED_SOURCES_RX = /\b(aps|le\s*soleil|pr[ée]sidence|primature|gouvernement|assembl[ée]e|minist[èe]re|le\s*quotidien|lequotidien|sud\s*quotidien|pressafrik|seneweb|dakaractu|rts|ofnac|cour\s+des\s+comptes)\b/i;

function parseDateToIso(str) {
  if (!str) return null;
  const s = String(str).trim();
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const fr = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (fr) return `${fr[3]}-${fr[2]}-${fr[1]}`;
  return null;
}

function stableContentSignature(obj, excludeKeys = ['last_updated']) {
  const clone = {};
  for (const k of Object.keys(obj)) {
    if (!excludeKeys.includes(k)) clone[k] = obj[k];
  }
  return JSON.stringify(clone);
}

function makeDedupKey(url, title) {
  const raw = `${url || ''}|${String(title || '').slice(0, 60)}`.toLowerCase().trim();
  return crypto.createHash('md5').update(raw).digest('hex').slice(0, 16);
}

function main() {
  console.log('==============================================================');
  console.log('  PROJETBI — PIPELINE RIGOUREUX DE SUIVI DES ENGAGEMENTS');
  console.log('==============================================================\n');

  if (!NO_GIT && !DRY_RUN) {
    ensureCleanGitState(REPO_DIR);
  }

  const promisesData = JSON.parse(fs.readFileSync(PROMISES_FILE, 'utf8'));
  const draftsData   = fs.existsSync(DRAFTS_FILE)
    ? JSON.parse(fs.readFileSync(DRAFTS_FILE, 'utf8'))
    : { drafts: [], last_updated: '' };
  const newsData     = fs.existsSync(NEWS_FILE)
    ? JSON.parse(fs.readFileSync(NEWS_FILE, 'utf8'))
    : { news: [], last_updated: '' };

  const promises = promisesData.promises || [];
  const drafts   = draftsData.drafts || [];
  const news     = newsData.news || [];

  const beforePromisesSig = stableContentSignature(promisesData);
  const beforeDraftsSig   = stableContentSignature(draftsData);
  const beforeNewsSig     = stableContentSignature(newsData);

  console.log(`- Engagements chargés : ${promises.length}`);
  console.log(`- Brouillons chargés  : ${drafts.length}`);
  console.log(`- Actualités chargées : ${news.length}\n`);

  // ── 1. Normalisation non-destructive & audit d'intégrité de promises.json ──
  let normalizedPromises = 0;
  for (const p of promises) {
    const before = JSON.stringify(p.mises_a_jour || []);
    normalizePromiseUpdates(p);
    if (JSON.stringify(p.mises_a_jour) !== before) {
      normalizedPromises++;
    }
  }

  const integrity = auditPromisesIntegrity(promises);
  console.log('--- 1. INTÉGRITÉ DE PROMISES.JSON ---');
  console.log(`  Engagements normalisés (format/tri/cite) : ${normalizedPromises}`);
  console.log(`  Total mises à jour factuelles            : ${integrity.totalUpdates}`);
  console.log(`  Balises [cite: ...] résiduelles          : ${integrity.citeArtifacts.length}`);
  console.log(`  Incohérences text/description            : ${integrity.schemaMismatch.length}`);
  console.log(`  Mises à jour non triées                  : ${integrity.unsortedUpdates.length}`);
  console.log(`  « Réalisé » sans preuve                  : ${integrity.unsupportedRealise.length}`);
  console.log(`  « En cours » sans preuve                 : ${integrity.unsupportedEncours.length}`);
  console.log(`  « Réalisé » contradictoires              : ${integrity.contradictoryRealise.length}`);
  if (integrity.unsupportedEncours.length > 0) {
    console.warn(`  ⚠️ Engagements en cours sans mise à jour : ${integrity.unsupportedEncours.join(', ')}`);
  }
  if (integrity.contradictoryRealise.length > 0) {
    console.warn(`  ⚠️ Engagements réalisés contradictoires  : ${integrity.contradictoryRealise.join(', ')}`);
  }

  // Construire l'index strict des 300 engagements
  const promiseIndex = buildPromiseIndex(promises);

  // ── 2. Ré-évaluation stricte des brouillons existants (drafts.json) ──
  let draftsUpgraded = 0;
  let draftsCleared = 0;
  for (const d of drafts) {
    if (d.status && d.status !== 'pending') continue;
    const match = matchArticleToPromise(d, promiseIndex, { minScore: 0.74 });
    if (match) {
      const changed = d.promise_id !== match.id || d.type !== 'promise_update';
      d.promise_id = match.id;
      d.type       = 'promise_update';
      d.domain     = match.domaine;
      d.confidence = match.score;
      d.keywords   = match.matchedTerms || [];
      if (changed) draftsUpgraded++;
    } else if (d.promise_id && !d._manual_link) {
      // Nettoyer les anciens faux liens automatiques (ex: promise_139 sur tout Conseil des ministres)
      d.promise_id = null;
      if (d.type === 'promise_update') d.type = 'news';
      draftsCleared++;
    }
  }

  // ── 3. Proposer des brouillons "promise_update" depuis les actus récentes de sources fiables ──
  // Date de référence = date la plus récente observée dans news.json (évite les décalages d'horloge)
  let latestNewsIso = '';
  for (const n of news) {
    const iso = parseDateToIso(n.date);
    if (iso && iso > latestNewsIso) latestNewsIso = iso;
  }
  const refDate = latestNewsIso ? new Date(`${latestNewsIso}T23:59:59Z`) : new Date();
  const cutoffMs = refDate.getTime() - RECENT_DAYS_FOR_PROPOSALS * 24 * 60 * 60 * 1000;

  const existingDraftKeys = new Set();
  const existingDraftUrls = new Set();
  const existingDraftTitles = new Set();
  for (const d of drafts) {
    if (d._dedup_key) existingDraftKeys.add(d._dedup_key);
    if (d.source_url) existingDraftUrls.add(d.source_url.trim());
    if (d.title) existingDraftTitles.add(normalizeText(d.title).slice(0, 70));
  }

  // Index des mises à jour déjà présentes dans promises.json pour ne pas re-proposer du déjà intégré
  const promiseUpdateTexts = new Map();
  for (const p of promises) {
    const combined = (p.mises_a_jour || [])
      .map(u => `${u.date || ''} ${normalizeText(u.text || u.description || '')}`)
      .join(' | ');
    promiseUpdateTexts.set(p.id, combined);
  }

  let newProposalDrafts = 0;
  const proposalsToInsert = [];

  for (const n of news) {
    if (n.is_promise_update) continue;
    const iso = parseDateToIso(n.date);
    if (!iso) continue;
    const ts = new Date(`${iso}T12:00:00Z`).getTime();
    if (isNaN(ts) || ts < cutoffMs) continue;

    if (!TRUSTED_SOURCES_RX.test(n.source || '')) continue;

    const match = matchArticleToPromise(n, promiseIndex, { minScore: 0.78 });
    if (!match) continue;

    const url = (n.link || '').trim();
    const normT = normalizeText(n.title || '').slice(0, 70);
    const key = makeDedupKey(url, n.title || '');
    if (existingDraftKeys.has(key) || (url && existingDraftUrls.has(url)) || existingDraftTitles.has(normT)) {
      continue;
    }

    // Éviter de proposer si la promesse a déjà une mise à jour exacte à cette date
    const existingText = promiseUpdateTexts.get(match.id) || '';
    if (existingText.includes(iso)) {
      continue;
    }

    existingDraftKeys.add(key);
    if (url) existingDraftUrls.add(url);
    existingDraftTitles.add(normT);

    proposalsToInsert.push({
      id: `draft_auto_${iso.replace(/-/g, '')}_${key.slice(0, 8)}`,
      _dedup_key: key,
      type: 'promise_update',
      promise_id: match.id,
      title: n.title,
      description: (n.excerpt || n.title || '').slice(0, 380),
      source: n.source || 'Presse nationale',
      source_url: url,
      date: iso,
      domain: match.domaine,
      confidence: match.score,
      keywords: match.matchedTerms || [],
      status: 'pending',
      created_at: new Date().toISOString()
    });
    newProposalDrafts++;
  }

  if (proposalsToInsert.length > 0) {
    // Insérer en tête tout en respectant MAX_DRAFTS (prioriser les promise_update)
    const combined = [...proposalsToInsert, ...drafts];
    const promiseDrafts = combined.filter(d => d.type === 'promise_update');
    const otherDrafts   = combined.filter(d => d.type !== 'promise_update');
    draftsData.drafts   = [...promiseDrafts, ...otherDrafts].slice(0, MAX_DRAFTS);
  }

  console.log('\n--- 2. RAPPROCHEMENT DES BROUILLONS (DRAFTS.JSON) ---');
  console.log(`  Brouillons reliés / mis à niveau         : ${draftsUpgraded}`);
  console.log(`  Anciens faux liens supprimés             : ${draftsCleared}`);
  console.log(`  Nouvelles propositions (14j, fiables)    : ${newProposalDrafts}`);
  console.log(`  Total brouillons "promise_update" actifs : ${(draftsData.drafts || []).filter(d => d.type === 'promise_update' && d.status === 'pending').length}`);

  // ── 4. Nettoyage rétroactif des liaisons news.json (si demandé) ──
  let newsRelinked = 0;
  let newsCleared = 0;
  let newsKeptManual = 0;
  let newsMatchedTotal = 0;

  if (CLEAN_NEWS_LINKS) {
    for (const n of news) {
      // Préserver les articles générés manuellement depuis un engagement
      if (n.is_promise_update === true && n.promise_id && promiseIndex.byId.has(n.promise_id)) {
        newsKeptManual++;
        newsMatchedTotal++;
        continue;
      }
      const match = matchArticleToPromise(n, promiseIndex, { minScore: 0.74 });
      const nextId = match ? match.id : null;
      const prevId = n.promise_id || null;
      if (nextId !== prevId) {
        if (nextId) newsRelinked++;
        else newsCleared++;
        n.promise_id = nextId;
      }
      if (nextId) newsMatchedTotal++;
    }
    console.log('\n--- 3. NETTOYAGE RÉTROACTIF DES LIAISONS NEWS.JSON ---');
    console.log(`  Liaisons manuelles préservées            : ${newsKeptManual}`);
    console.log(`  Liaisons corrigées / ajoutées            : ${newsRelinked}`);
    console.log(`  Faux liens supprimés                     : ${newsCleared}`);
    console.log(`  Total articles liés fiablement           : ${newsMatchedTotal} / ${news.length}`);
  }

  // ── 5. Persistance idempotente (zéro écriture si rien n'a changé) ──
  const promisesChanged = stableContentSignature(promisesData) !== beforePromisesSig;
  const draftsChanged   = stableContentSignature(draftsData) !== beforeDraftsSig;
  const newsChanged     = stableContentSignature(newsData) !== beforeNewsSig;

  const changedFiles = [];

  if (!DRY_RUN) {
    if (promisesChanged) {
      promisesData.last_updated = new Date().toISOString();
      fs.writeFileSync(PROMISES_FILE, JSON.stringify(promisesData, null, 2), 'utf8');
      changedFiles.push('promises.json');
    }
    if (draftsChanged) {
      draftsData.last_updated = new Date().toISOString();
      fs.writeFileSync(DRAFTS_FILE, JSON.stringify(draftsData, null, 2), 'utf8');
      changedFiles.push('drafts.json');
    }
    if (newsChanged) {
      newsData.last_updated = new Date().toISOString();
      fs.writeFileSync(NEWS_FILE, JSON.stringify(newsData, null, 2), 'utf8');
      changedFiles.push('news.json');
    }
  }

  console.log('\n--- 4. RÉSUMÉ DE PERSISTANCE ---');
  if (DRY_RUN) {
    console.log('  Mode --dry-run : aucun fichier écrit.');
  } else if (changedFiles.length === 0) {
    console.log('  ✅ Aucun changement de fond détecté (idempotent — aucune écriture).');
  } else {
    console.log(`  ✅ Fichiers mis à jour : ${changedFiles.join(', ')}`);
  }

  // ── 6. Reconstruction SEO des pages engagements si promises.json a changé ou --rebuild-seo ──
  if (!DRY_RUN && (promisesChanged || REBUILD_SEO)) {
    console.log('\n--- 5. RECONSTRUCTION DES PAGES SEO ENGAGEMENTS ---');
    execFileSync(process.execPath, [path.join(__dirname, 'generate_engagement_pages.js')], {
      cwd: REPO_DIR,
      stdio: 'inherit'
    });
    changedFiles.push('engagements', 'sitemap.xml');
  }

  // ── 7. Synchronisation Git uniquement si de vrais changements existent ──
  if (!NO_GIT && !DRY_RUN) {
    if (changedFiles.length > 0) {
      console.log('\n🚀 Synchronisation Git des changements réels...');
      syncWithRemote(REPO_DIR, {
        filesToStage: [...new Set(changedFiles)],
        commitMessage: 'chore(engagements): mise a jour rigoureuse des engagements et rapprochements',
        logger: console.log
      });
    } else {
      console.log('\nℹ️ Aucun changement réel à committer dans Git.');
    }
  }

  console.log('\nOpération terminée avec succès.');
}

if (require.main === module) {
  main();
}
