/**
 * scripts/promise_matcher.js
 *
 * Moteur partagé de rapprochement rigoureux (actualités/brouillons <-> engagements ProjetBI)
 * et boîte à outils de normalisation & contrôle d'intégrité de promises.json.
 *
 * Principes de rigueur :
 *  - Exclusion stricte du bruit (faits divers, sport, people, revues de presse génériques, étranger hors Sénégal)
 *  - Tokenisation sans accents avec frontières de mots (\b), dédoublonnée, pondérée par IDF
 *  - Règles de haute précision pour les dispositifs, lois et acronymes officiels du Programme
 *  - Vérification de compatibilité de domaine entre l'article et l'engagement
 *  - Exigence de preuve dans le titre de l'article (évite les faux positifs d'extraits)
 */

'use strict';

// ─────────────────────────────────────────────
// 1. NORMALISATION & STOPWORDS
// ─────────────────────────────────────────────

const STOPWORDS = new Set([
  // Mots grammaticaux & génériques français
  'a', 'afin', 'ainsi', 'alors', 'apres', 'assez', 'aucun', 'aucune', 'aussi', 'autre', 'autres',
  'avant', 'avec', 'avoir', 'base', 'beaucoup', 'bien', 'bon', 'bonne', 'bonnes', 'bons', 'car',
  'cela', 'celle', 'celles', 'celui', 'cent', 'cependant', 'certain', 'certaine', 'certaines',
  'certains', 'ces', 'cet', 'cette', 'ceux', 'chaque', 'chez', 'chose', 'comme', 'comment',
  'contre', 'cours', 'dans', 'deja', 'depuis', 'dernier', 'derniere', 'des', 'desormais', 'deux',
  'devant', 'doit', 'donc', 'dont', 'droit', 'droits', 'duree', 'effet', 'elle', 'elles', 'encore',
  'enfin', 'ensemble', 'entre', 'envers', 'est', 'etait', 'etant', 'etat', 'etats', 'ete', 'etre',
  'eux', 'faire', 'fait', 'faite', 'faites', 'faits', 'faut', 'fois', 'grand', 'grande', 'grandes',
  'grands', 'haut', 'haute', 'hors', 'ici', 'ils', 'jamais', 'jour', 'jours', 'jusqu', 'jusque',
  'laquelle', 'lequel', 'lesquels', 'lesquelles', 'leur', 'leurs', 'lieu', 'loin', 'long', 'longue',
  'lors', 'mais', 'meme', 'memes', 'mettre', 'mieux', 'mille', 'million', 'millions', 'moins',
  'mois', 'monde', 'moyen', 'moyens', 'neanmoins', 'non', 'notamment', 'notre', 'nous', 'nouveau',
  'nouveaux', 'nouvelle', 'nouvelles', 'objet', 'oeuvre', 'ont', 'ordre', 'par', 'parce', 'parmi',
  'part', 'partir', 'pas', 'passe', 'pays', 'pendant', 'personne', 'personnes', 'peu', 'peut',
  'peuvent', 'place', 'plus', 'plusieurs', 'point', 'points', 'pour', 'pourquoi', 'pouvoir',
  'premier', 'premiere', 'pres', 'prise', 'propre', 'puis', 'quand', 'quant', 'quatre', 'que',
  'quel', 'quelle', 'quelles', 'quels', 'quelque', 'quelques', 'qui', 'quoi', 'rendre', 'reste',
  'sans', 'selon', 'sera', 'serait', 'seront', 'ses', 'seul', 'seule', 'seuls', 'sien', 'soit',
  'sont', 'sous', 'souvent', 'suivant', 'sur', 'surtout', 'tandis', 'tant', 'tel', 'telle',
  'telles', 'tels', 'temps', 'tous', 'tout', 'toute', 'toutes', 'tres', 'trois', 'trop', 'une',
  'unes', 'vers', 'voie', 'voire', 'votre', 'vous', 'vrai', 'vraie',

  // Mots politiques/institutionnels trop génériques dans ProjetBI (cause majeure des faux positifs)
  'action', 'actions', 'acteur', 'acteurs', 'activite', 'activites', 'adapter', 'adapte', 'adaptee',
  'adopter', 'adoption', 'accompagner', 'accompagnement', 'accelerer', 'acces', 'aide', 'aides',
  'ameliorer', 'amelioration', 'annee', 'annees', 'application', 'appliquer', 'apporter', 'appui',
  'appuyer', 'assurer', 'augmenter', 'augmentation', 'autorite', 'autorites', 'baisser', 'baisse',
  'besoin', 'besoins', 'budget', 'cadre', 'capacite', 'capacites', 'centre', 'centres', 'charge',
  'citoyen', 'citoyens', 'citoyenne', 'citoyennes', 'code', 'collectif', 'comite', 'commission',
  'commune', 'communes', 'competence', 'competences', 'conditions', 'conseil', 'construire',
  'construction', 'continue', 'controle', 'controler', 'cooperation', 'creation', 'creer', 'dakar',
  'decentralisation', 'decentraliser', 'decision', 'decret', 'definir', 'demarche', 'departement',
  'departements', 'deployer', 'deploiement', 'developper', 'developpement', 'direct', 'directe',
  'direction', 'dispositif', 'dispositifs', 'diversifier', 'domaine', 'domaines', 'donner',
  'donnees', 'durable', 'echanges', 'echelle', 'economie', 'economique', 'economiques', 'education',
  'effectif', 'effectifs', 'effectivite', 'efficace', 'efficacite', 'elaborer', 'emploi', 'emplois',
  'encourager', 'engagement', 'engagements', 'enquete', 'entreprise', 'entreprises', 'equilibre',
  'equiper', 'equipement', 'equipements', 'espace', 'etablir', 'etablissement', 'etablissements',
  'evaluation', 'evaluer', 'evolution', 'excellence', 'exercice', 'experience', 'faciliter',
  'facteurs', 'favoriser', 'femme', 'femmes', 'filiere', 'filieres', 'financement', 'financer',
  'finances', 'financier', 'financiere', 'financiers', 'fonction', 'fonctionnel', 'fonctionnels',
  'fonctionnement', 'fonds', 'formation', 'former', 'forme', 'fort', 'forte', 'garantir', 'general',
  'generale', 'generaliser', 'gestion', 'gouvernance', 'gouvernement', 'gouvernemental', 'groupe',
  'humain', 'humaine', 'humaines', 'impact', 'important', 'importante', 'inclusif', 'inclusive',
  'independance', 'independant', 'indicateur', 'industrie', 'information', 'infrastructure',
  'infrastructures', 'initiale', 'initiative', 'innovation', 'insertion', 'instaurer', 'institution',
  'institutions', 'institutionnel', 'integration', 'integrer', 'interet', 'international',
  'internationale', 'intervention', 'investissement', 'investissements', 'investir', 'jeune',
  'jeunes', 'jeunesse', 'justice', 'lancer', 'lancement', 'ligne', 'local', 'locale', 'locales',
  'locaux', 'loi', 'lois', 'lutte', 'lutter', 'maintien', 'majeur', 'majeure', 'marche', 'marches',
  'mecanisme', 'mecanismes', 'meilleur', 'meilleure', 'membre', 'membres', 'mesure', 'mesures',
  'ministere', 'ministeres', 'ministre', 'ministres', 'mise', 'mission', 'missions', 'modele',
  'modernisation', 'moderniser', 'moyenne', 'nation', 'national', 'nationale', 'nationales',
  'nationaux', 'niveau', 'niveaux', 'nombre', 'norme', 'normes', 'nouvel', 'objectif', 'objectifs',
  'obligation', 'offre', 'operationnel', 'optimiser', 'organe', 'organes', 'organiser',
  'organisation', 'orientation', 'outil', 'outils', 'ouverture', 'ouvrir', 'partage', 'partages',
  'partenaire', 'partenaires', 'partenariat', 'participation', 'performance', 'permettre',
  'personnel', 'personnels', 'plan', 'planification', 'plans', 'plateforme', 'pole', 'poles',
  'politique', 'politiques', 'population', 'populations', 'portee', 'porter', 'poste', 'postes',
  'pratique', 'pratiques', 'prealable', 'presidence', 'president', 'presidentiel', 'prevention',
  'primature', 'principe', 'priorite', 'priorites', 'prive', 'privee', 'prives', 'probleme',
  'problemes', 'procedure', 'procedures', 'processus', 'production', 'produit', 'produits',
  'professionnel', 'professionnelle', 'professionnelles', 'professionnels', 'programme',
  'programmes', 'projet', 'projets', 'promotion', 'promouvoir', 'protection', 'proteger', 'public',
  'publique', 'publiques', 'publics', 'qualite', 'rapide', 'rapidement', 'rapport', 'rapports',
  'realisation', 'realiser', 'recherche', 'recrutement', 'recruter', 'reduction', 'reduire',
  'reforme', 'reformer', 'reformes', 'regime', 'region', 'regional', 'regionale', 'regionales',
  'regionaux', 'regions', 'reglement', 'reglementation', 'relance', 'relancer', 'renforcement',
  'renforcer', 'republique', 'reseau', 'reseaux', 'responsable', 'responsables', 'ressource',
  'ressources', 'resultat', 'resultats', 'revoir', 'revision', 'role', 'sante', 'secteur',
  'secteurs', 'sectoriel', 'sectorielle', 'securiser', 'securite', 'senegal', 'senegalais',
  'senegalaise', 'senegalaises', 'service', 'services', 'signature', 'site', 'situation',
  'situations', 'social', 'sociale', 'sociales', 'sociaux', 'societe', 'solidarite', 'solution',
  'solutions', 'source', 'sources', 'soutenir', 'soutien', 'souverainete', 'special', 'specialise',
  'specialisee', 'specifique', 'stabilite', 'statut', 'strategie', 'strategique', 'structure',
  'structurer', 'structures', 'suivi', 'suivre', 'suppression', 'supprimer', 'surveillance',
  'systeme', 'systemes', 'territoire', 'territoires', 'territorial', 'territoriale', 'texte',
  'textes', 'total', 'totale', 'transparence', 'travail', 'travaux', 'type', 'unique', 'unite',
  'unites', 'urbain', 'urbaine', 'usage', 'usagers', 'valeur', 'valeurs', 'valorisation',
  'valoriser', 'vie', 'ville', 'villes', 'visant', 'viser', 'vision', 'volet', 'zone', 'zones',
  // Termes trop ambigus pour un match TF-IDF libre (couverts par règles curées si pertinents)
  'appel', 'candidature', 'cheikh', 'chances', 'condamnes', 'court', 'couverture', 'detention',
  'egalite', 'enseignement', 'executif', 'gendarmerie', 'juge', 'legislatif', 'magistrature',
  'parquet', 'peche', 'peines', 'police', 'procureur', 'producteurs', 'provisoire', 'proximite',
  'retour', 'sanitaire', 'soins', 'superieur', 'techniques', 'terme', 'transmission', 'universite',
  'universites'
]);

function normalizeText(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’'`]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(str) {
  const norm = normalizeText(str);
  const raw = norm.replace(/[^a-z0-9-]+/g, ' ').split(/\s+/);
  const out = new Set();
  for (const w of raw) {
    const clean = w.replace(/^-+|-+$/g, '');
    if (clean.length < 4) continue;
    if (/^\d+$/.test(clean)) continue;
    if (STOPWORDS.has(clean)) continue;
    out.add(clean);
  }
  return [...out];
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasWord(normText, token) {
  return new RegExp(`(?:^|[^a-z0-9])${escapeRegex(token)}(?:$|[^a-z0-9])`).test(normText);
}

// ─────────────────────────────────────────────
// 2. FILTRE ANTI-BRUIT STRICT
// ─────────────────────────────────────────────

const NOISE_TITLE_PATTERNS = [
  // Sport & divertissement
  /\b(can\s*20\d\d|afcon|fifa|uefa|ballon d'or|ligue des champions|premier league|la liga|serie a|bundesliga|ligue 1|mercato|buteur|selectionneur|arbitres?\s+internationaux|equipe nationale de football|lions de la teranga|lionnes|coupe du monde|championnat d'afrique|match amical|tournoi de football|basket-?ball|nba|combat de lutte|arene nationale|modou lo|balla gaye|reug reug|eumeu sene|ama balde|siteu|lac de guiers 2|tapha tine|sa thies|cng de lutte|black cats|manchester united|real madrid|barcelone|psg|chelsea|arsenal|liverpool|bayern)\b/i,
  // Faits divers, moeurs, criminalité ordinaire, people
  /\b(ndiaga seck|formateur homosexuel|ebats sexuels|transmission volontaire du vih|test du vih|vih[\s/-]?sida|actes? contre nature|avortements clandestins|meurtre|assassinat|homicide|cadavre|corps sans vie|viol collectif|pedophilie|charlatan|escroquerie sentimentale|mariage force|divorce|bapteme|tiktokeur|youtubeur|influenceu[rs]e?|clip musical|album musical|concert de|chanteu[rs]e?|rappeur|serie tv|telefilm|buzz|clash entre|accident mortel|collision mortelle|drame routier|noyade|incendie dans un marche|festival de cinema|dakar court|hajj\s+20\d\d|faux billets|arretes? dans une affaire de)\b/i,
  // Revues de presse & compilations génériques (ne constituent pas un acte précis)
  /\b(revue de presse|a la une des journaux|les journaux du jour|titres des journaux|tour d'horizon de la presse|la presse du jour|les quotidiens annoncent|les sujets economiques.*parmi les plus en vue|round-up|retrospective\s+20\d\d|l'annee 20\d\d se termine sur des sujets)\b/i,
  // Actualités purement étrangères (sans ancrage gouvernemental sénégalais)
  /^(france|etats-unis|usa|russie|ukraine|chine|israel|gaza|palestine|iran|libye|syrie|venezuela|bresil|inde|japon|allemagne|italie|espagne|angleterre|royaume-uni|belgique|suisse|canada|algerie|maroc|tunisie|egypte|nigeria|ghana|cote d'ivoire|cameroun|gabon|congo|rdc|kenya|afrique du sud|gambie|guinee-bissau|guinee|mauritanie|mali|burkina|niger|cap-vert|rwanda|paraguay|burundi|ethiopie|soudan|somalie|madagascar|tanzanie|ouganda|zimbabwe|mozambique|angola|namibie|botswana|zambie|malawi|tchad|centrafrique|liberia|sierra leone|togo|benin|argentine|colombie|mexique|chili|perou|turquie|grece|pologne|portugal|suede|norvege|finlande|danemark|autriche|pays-bas|irlande|australie|coree|vietnam|thailande|indonesie|pakistan|afghanistan|irak|yemen|liban|jordanie|arabie saoudite|emirats|qatar)\s*[:–-]/i,
  // Élections étrangères
  /\b(presidentielle|elections?)\s+(au|en|aux)\s+(nigeria|gambie|guinee|ghana|mali|togo|benin|cameroun|gabon|congo|france|etats-unis|bresil|kenya|tanzanie)\b/i,
  // Polémiques partisanes / tribunes sans acte officiel
  /\b(il doit se taire|s'en prend aux pratiques|attaque frontale|charge violemment|recadre|tacle|replique a|sort de ses gonds|crache ses verites|dezingue|atomise|pulverise|dechire)\b/i
];

function isNoiseArticle(title, excerpt) {
  const normTitle = normalizeText(title);
  if (!normTitle || normTitle.length < 15) return true;
  for (const rx of NOISE_TITLE_PATTERNS) {
    if (rx.test(normTitle)) return true;
  }
  // Vérifier aussi les faits divers flagrants dans le début du résumé
  const normExcerpt = normalizeText((excerpt || '').slice(0, 260));
  if (/\b(ndiaga seck|ebats sexuels|corps sans vie|accident mortel|match contre|titulaire dans l'entrejeu)\b/i.test(normExcerpt)) {
    return true;
  }
  return false;
}

// ─────────────────────────────────────────────
// 3. CLASSIFICATION & COMPATIBILITÉ DE DOMAINES
// ─────────────────────────────────────────────

const DOMAIN_CLASSIFIERS = [
  {
    domaine: 'Justice',
    regex: /\b(justice|cour des comptes|ofnac|pjf|pole judiciaire financier|magistrat|tribunal|juge|procureur|parquet|csm|conseil superieur de la magistrature|assises de la justice|garde des sceaux|reddition des comptes|detournement|corruption|lanceurs? d'alerte|code penal|code de procedure penale|prison|detenus|grace presidentielle|bracelet electronique|retour de parquet)\b/i
  },
  {
    domaine: 'Économie',
    regex: /\b(economie|budget|finances|tresor|dette|fmi|banque mondiale|bceao|franc cfa|inflation|pme|commerce|fiscalite|impots|dgid|douane|recettes|depenses publiques|eurobond|croissance|industrie|petrole|gaz|sangomar|gta|itie|mines|phosphates|banque postale|fonsis|microfinance)\b/i
  },
  {
    domaine: 'Institutions',
    regex: /\b(gouvernement|assemblee nationale|depute|primature|presidence|conseil des ministres|conseil constitutionnel|reforme institutionnelle|constitution|hcct|cese|cumul de mandats|acces a l'information|conai|fonction publique|collectivites territoriales|decentralisation|diplomatie|cedeao|uemoa|omvs|defense|armee|gendarmerie|police|ases|gaindesat)\b/i
  },
  {
    domaine: 'Éducation',
    regex: /\b(education|ecole|rentree scolaire|enseignant|eleve|abris provisoires|daara|daaras|pamod|mohebs|langues nationales|universite|ucad|ugb|uadb|ussein|esp|inpg|etudiant|bourse|mesri|anaq-sup|baccalaureat|formation professionnelle|3fpt|isep|alphab\w*)\b/i
  },
  {
    domaine: 'Santé',
    regex: /\b(sante|hopital|medecin|clinique|samu|urgences|medicament|pharmacie|arp|cmu|csu|sncsu|sunu csu|couverture sanitaire|couverture maladie|dialyse|soignant|sage-femme|maternelle|infantile|endss|epidemie)\b/i
  },
  {
    domaine: 'Infrastructures',
    regex: /\b(infrastructure|route|brt|ter\b|train express regional|autoroute|pont|port|aeroport|aibd|forage|eau potable|hydraulique|canal du cayor|grand transfert d'eau|lac de guiers|senelec|sones|woyofal|electricite|assainissement|btp|logement|habitat|urbanisme|transport ferroviaire)\b/i
  },
  {
    domaine: 'Agriculture',
    regex: /\b(agriculture|agricole|loasph|paysan|campagne agricole|arachide|riz|mil|mais|semence|engrais|recolte|souverainete alimentaire|dpv|cnaas|isra|saed|elevage|betail|veterinaire|peche|pecheur|pirogue|accord de peche|halieutique|zee|12 milles|dpsp)\b/i
  },
  {
    domaine: 'Emploi & Jeunesse',
    regex: /\b(emploi|jeune|jeunesse|chomage|insertion professionnelle|recrutement|entrepreneuriat|3fpt|der\/fj|der |auto-entrepreneur|pne 2026)\b/i
  },
  {
    domaine: 'Environnement',
    regex: /\b(environnement|inondation|climat|erosion cotiere|foret|reboisement|mangrove|pollution|dechets|plastique|ecologie|digues? anti-sel|salinisation)\b/i
  },
  {
    domaine: 'Numérique',
    regex: /\b(numerique|digital|new deal technologique|fintech|startup|telecom|fibre optique|cybersecurite|intelligence artificielle|cloud souverain|donnees personnelles|e-tax|sen tresor)\b/i
  },
  {
    domaine: 'Social',
    regex: /\b(social|solidarite|famille|femmes|vulnerabilite|bourses? de securite familiale|action sociale|pouvoir d'achat|vie chere|denrees|prix plafonnes|handicap|handicapees|carte d'egalite des chances|loi d'orientation sociale)\b/i
  }
];

function classifyDomain(title, excerpt) {
  const txt = normalizeText(`${title || ''} ${excerpt || ''}`);
  for (const rule of DOMAIN_CLASSIFIERS) {
    if (rule.regex.test(txt)) return rule.domaine;
  }
  return 'Politique';
}

// Matrice de compatibilité : domaine d'article -> domaines de promises.json autorisés
const COMPATIBLE_DOMAINS = {
  'Justice': new Set(['Justice', 'Lutte Corruption', 'Institutions', 'Gouvernance', 'Sécurité']),
  'Économie': new Set(['Économie', 'Finances', 'Finances Locales', 'Industrie', 'Commerce', 'Commerce Extérieur', 'Hydrocarbures', 'Énergie', 'Microfinance', 'Monnaie', 'Entrepreneuriat', 'ESS', 'Secteur Informel', 'Agro-industrie', 'Lutte Corruption']),
  'Institutions': new Set(['Institutions', 'Gouvernance', 'Administration', 'Développement Local', 'Intégration Régionale', 'Défense', 'Sécurité', 'Justice', 'Lutte Corruption', 'Finances', 'Sport']),
  'Éducation': new Set(['Éducation', 'Enseignement Supérieur', 'Supérieur', 'Formation Pro', 'Éducation Handicap', 'Science', 'Emploi']),
  'Santé': new Set(['Santé', 'Handicap', 'Social', 'Sécurité']),
  'Infrastructures': new Set(['Infrastructures', 'Transport', 'Hydraulique', 'Énergie', 'BTP', 'Habitat', 'Urbanisme', 'Environnement', 'Développement Local']),
  'Agriculture': new Set(['Agriculture', 'Agro-industrie', 'Élevage', 'Pêche', 'Hydraulique', 'Environnement', 'Commerce']),
  'Emploi & Jeunesse': new Set(['Emploi', 'Emploi Handicap', 'Entrepreneuriat', 'Formation Pro', 'ESS', 'Secteur Informel', 'Femmes', 'Social', 'Sport']),
  'Environnement': new Set(['Environnement', 'Hydraulique', 'Agriculture', 'Énergie', 'Urbanisme']),
  'Numérique': new Set(['Numérique', 'Science', 'Administration', 'Finances', 'Économie', 'Éducation', 'Santé']),
  'Social': new Set(['Social', 'Handicap', 'Emploi Handicap', 'Éducation Handicap', 'Femmes', 'Santé', 'Commerce', 'ESS', 'Habitat']),
  'Politique': new Set(['Institutions', 'Gouvernance', 'Justice', 'Lutte Corruption', 'Administration', 'Finances', 'Économie'])
};

function domainsCompatible(articleDomain, promiseDomain) {
  if (!articleDomain || !promiseDomain) return true;
  if (normalizeText(articleDomain) === normalizeText(promiseDomain)) return true;
  const set = COMPATIBLE_DOMAINS[articleDomain];
  return set ? set.has(promiseDomain) : false;
}

// ─────────────────────────────────────────────
// 4. RÈGLES DE HAUTE PRÉCISION (DISPOSITIFS & ACRONYMES UNIQUES)
// ─────────────────────────────────────────────
// Chaque règle vérifie le titre (en priorité) ou titre+résumé avec une expression sans ambiguïté.
// requireTitle: true signifie que le motif principal doit apparaître dans le titre.

const CURATED_RULES = [
  // Justice & Lutte contre la corruption
  { promiseId: 'promise_17', titleRx: /\b(pjf|p[oô]le judiciaire financier|pool judiciaire financier|parquet financier)\b/i, score: 0.94, label: 'PJF / Parquet financier' },
  { promiseId: 'promise_18', titleRx: /\bofnac\b/i, contextRx: /\b(auto-?saisine|enquete|reforme|rapport|membres|itie|dossiers?|loi\s*n?°?\s*2025-12)\b/i, score: 0.92, label: 'OFNAC' },
  { promiseId: 'promise_19', titleRx: /\blanceurs?\s+d['’]alerte\b/i, score: 0.96, label: 'Lanceurs d’alerte' },
  { promiseId: 'promise_4',  titleRx: /\b(csm|conseil superieur de la magistrature)\b/i, contextRx: /\b(reforme|loi|constitution|assises|independance|magistrats)\b/i, score: 0.93, label: 'Réforme du CSM' },
  { promiseId: 'promise_7',  titleRx: /\bretour(?:s)?\s+de\s+parquet\b/i, contextRx: /\b(assemblee|proposition de loi|projet de loi|code de procedure penale|reforme|supprimer|encadrer|assises)\b/i, score: 0.93, label: 'Encadrement retour de parquet' },
  { promiseId: 'promise_10', titleRx: /\b(bracelet(?:s)?\s+electronique(?:s)?|peines?\s+alternatives?)\b/i, score: 0.94, label: 'Peines alternatives / Bracelet électronique' },
  { promiseId: 'promise_12', titleRx: /\b(grace presidentielle|desengorgement des prisons|humanisation des prisons|etablissements penitentiaires)\b/i, score: 0.91, label: 'Humanisation / désengorgement carcéral' },
  { promiseId: 'promise_108', titleRx: /\b(non-?cumul|cumul\s+(?:de|des)\s+mandats?)\b/i, score: 0.95, label: 'Non-cumul des mandats' },
  { promiseId: 'promise_109', titleRx: /\b(revision constitutionnelle|reforme constitutionnelle|cour constitutionnelle)\b/i, contextRx: /\b(conseil constitutionnel|assemblee|loi|constitution|senegal)\b/i, score: 0.91, label: 'Révision constitutionnelle' },
  { promiseId: 'promise_133', titleRx: /\bacces\s+a\s+l['’]information\b/i, score: 0.95, label: 'Loi accès à l’information' },
  { promiseId: 'promise_140', titleRx: /\b(fonds speciaux|fonds politiques|fonds secrets)\b/i, contextRx: /\b(assemblee|encadrement|suppression|audit|transparence|budget)\b/i, score: 0.92, label: 'Fonds spéciaux / politiques' },
  { promiseId: 'promise_129', titleRx: /\b(hcct|cese)\b/i, contextRx: /\b(suppression|rationalisation|dissolution|assemblee)\b/i, score: 0.94, label: 'Suppression HCCT / CESE' },

  // Priorité Bourses de sécurité familiale avant FMI (évite captation par FMI si les deux apparaissent)
  { promiseId: 'promise_58', titleRx: /\bbourses?\s+de\s+securite\s+familiale\b/i, score: 0.95, label: 'Bourses de sécurité familiale' },
  { promiseId: 'promise_267', titleRx: /\b(mutuelle(?:s)?\s+(?:sociale\s+)?agro-?sylvo-?pastorale|msasph|mutuelles?\s+de\s+sante\s+communautaires?)\b/i, score: 0.95, label: 'Mutuelle agro-sylvo-pastorale / communautaire' },
  { promiseId: 'promise_63', titleRx: /\bmedecine\s+traditionnelle\b/i, contextRx: /\b(loi|cadre juridique|encadrer|sante|senegal|tradipraticiens)\b/i, score: 0.95, label: 'Cadre légal médecine traditionnelle' },
  { promiseId: 'promise_245', titleRx: /\b(un-?chk|universite numerique cheikh [ah]amidou kane)\b/i, score: 0.95, label: 'UN-CHK' },

  // Finances, Économie & Ressources naturelles
  { promiseId: 'promise_23', titleRx: /\bbanque postale\b/i, score: 0.96, label: 'Banque Postale' },
  { promiseId: 'promise_25', titleRx: /\b(e-?tax|sen\s*tresor|dematerialisation\s+(?:de la\s+)?fiscalite)\b/i, score: 0.93, label: 'Dématérialisation fiscale' },
  { promiseId: 'promise_26', titleRx: /\b(dette cachee|audit des finances publiques|cour des comptes.*finances publiques|fmi.*programme|accord.*fmi)\b/i, contextRx: /\b(senegal|dette|finances publiques|banque mondiale|budget|code general des impots)\b/i, score: 0.88, label: 'Assainissement finances publiques / FMI' },
  { promiseId: 'promise_29', titleRx: /\b(gestion de la dette|dette souveraine|dette publique|amortissement de la dette)\b/i, contextRx: /\b(senegal|fmi|finances|eurobond|tresor)\b/i, score: 0.88, label: 'Gestion dette souveraine' },
  { promiseId: 'promise_77', titleRx: /\b(karpowership|gazoduc.*gandon|conversion.*senelec.*gaz|gas[- ]to[- ]power)\b/i, score: 0.94, label: 'Conversion centrales Senelec au gaz' },
  { promiseId: 'promise_78', titleRx: /\b(sangomar|grand tortue ahmeyim|contrats? petroliers?)\b/i, contextRx: /\b(woodside|bp|audit|itie|renegociation|production|revenus|senegal)\b/i, score: 0.90, label: 'Hydrocarbures Sangomar / GTA' },
  { promiseId: 'promise_211', titleRx: /\b(contrats? miniers?|concessions? minieres?|industries chimiques du senegal)\b/i, contextRx: /\b(audit|renegociation|phosphates|or|mines|itie)\b/i, score: 0.91, label: 'Contrats miniers' },
  { promiseId: 'promise_31', titleRx: /\b(der\/fj|fonsis|we!?\s*fund)\b/i, contextRx: /\b(financement|femmes|jeunes|pme|entrepreneuriat|milliard)\b/i, score: 0.89, label: 'Financement DER/FJ & FONSIS' },

  // Éducation, Enseignement Supérieur & Formation Pro
  { promiseId: 'promise_64', titleRx: /\babris?\s+provisoires?\b/i, score: 0.96, label: 'Éradication abris provisoires' },
  { promiseId: 'promise_67', titleRx: /\b(daaras?|pamod|maitres? coraniques?)\b/i, contextRx: /\b(modernisation|statut|cartographie|education|rentree|budget)\b/i, score: 0.91, label: 'Modernisation des Daaras' },
  { promiseId: 'promise_225', titleRx: /\brecrutement(?:s)?\s+(?:special|massif|d['’])?enseignants?\b/i, score: 0.92, label: 'Recrutement enseignants' },
  { promiseId: 'promise_230', titleRx: /\b(mohebs|enseignement bilingue|langues nationales.*ecole)\b/i, score: 0.95, label: 'Langues nationales / MOHEBS' },
  { promiseId: 'promise_242', titleRx: /\banaq-?sup\b/i, score: 0.95, label: 'ANAQ-Sup' },
  { promiseId: 'promise_244', titleRx: /\betablissements?\s+prives?\s+d['’]enseignement superieur\b/i, score: 0.95, label: 'Contrôle universités privées' },
  { promiseId: 'promise_253', titleRx: /\b(inpg|maintenance petroliere|filieres?.*petrole.*gaz)\b/i, contextRx: /\b(formation|licence|techniciens|esp|contenu local|metiers)\b/i, score: 0.94, label: 'Filières pro hydrocarbures (INPG/ESP)' },

  // Santé, Handicap & Social
  { promiseId: 'promise_50', titleRx: /\b(sunu\s*csu|sncsu|sen-?csu|couverture sanitaire universelle|couverture maladie universelle|agence de la cmu)\b/i, score: 0.94, label: 'Couverture Sanitaire Universelle (CSU)' },
  { promiseId: 'promise_60', titleRx: /\bcartes?\s+d['’]egalite\s+des\s+chances\b/i, score: 0.96, label: 'Carte d’Égalité des Chances (CEC)' },
  { promiseId: 'promise_161', titleRx: /\b(personnes?\s+handicapees?|loi\s+d['’]orientation\s+sociale)\b/i, contextRx: /\b(insertion|emploi|recrutement|projet ac6|application integrale|droits)\b/i, score: 0.92, label: 'Insertion & droits des personnes handicapées' },
  { promiseId: 'promise_262', titleRx: /\bnumero\s+d['’]urgence\s+unique\b/i, score: 0.93, label: 'Numéro d’urgence unique 112' },
  { promiseId: 'promise_274', titleRx: /\b(pole(?:s)?\s+mere-?enfant|sante maternelle et infantile)\b/i, score: 0.90, label: 'Santé maternelle et infantile' },

  // Agriculture, Élevage, Pêche & Hydraulique
  { promiseId: 'promise_40', titleRx: /\b12\s+milles\b/i, contextRx: /\b(peche|artisanale|navires|chalutiers)\b/i, score: 0.96, label: 'Zone 12 milles pêche artisanale' },
  { promiseId: 'promise_41', titleRx: /\baccord(?:s)?\s+de\s+peche\b/i, contextRx: /\b(senegal|mauritanie|ue|guinee|audit|tonnage|redevance)\b/i, score: 0.93, label: 'Accords de pêche' },
  { promiseId: 'promise_202', titleRx: /\b(peche illegale|navires?\s+autorises?\s+a\s+pecher|dpsp|surveillance des peches)\b/i, score: 0.92, label: 'Réglementation pêche maritime' },
  { promiseId: 'promise_172', titleRx: /\bloasph\b/i, score: 0.95, label: 'LOASPH / Souveraineté alimentaire' },
  { promiseId: 'promise_151', titleRx: /\b(campagne\s+(?:de\s+commercialisation\s+de\s+l['’])?arachide|commercialisation de l['’]arachide|transformation de l['’]arachide)\b/i, score: 0.89, label: 'Chaîne de valeur arachide' },
  { promiseId: 'promise_44', titleRx: /\blaboratoire.*veterinaire\b/i, score: 0.94, label: 'Laboratoire vétérinaire' },
  { promiseId: 'promise_196', titleRx: /\bcnaas\b/i, contextRx: /\b(assurance|betail|agricole|elevage)\b/i, score: 0.93, label: 'Assurance agricole / CNAAS' },
  { promiseId: 'promise_48', titleRx: /\b(digues?\s+anti-?sel|barrages?\s+anti-?sel|terres?\s+salees?)\b/i, score: 0.95, label: 'Ouvrages anti-sel' },
  { promiseId: 'promise_49', titleRx: /\b(canal\s+du\s+cayor|canaux?\s+cayor|grand\s+transfert\s+d['’]eau)\b/i, score: 0.95, label: 'Grand Transfert d’Eau / Canal du Cayor' },

  // Infrastructures, Transport, Numérique, Espace & Vision 2050
  { promiseId: 'promise_80', titleRx: /\b(train express regional|\bter\b)\b/i, contextRx: /\b(exploitation|maintenance|diamniadio|aibd|sncf|seter|troncon|senegal|rail|ferroviaire)\b/i, score: 0.93, label: 'TER / Transport ferroviaire' },
  { promiseId: 'promise_93', titleRx: /\b(gaindesat|ases\b|agence senegalaise d['’]etudes spatiales|nanosatellite)\b/i, score: 0.96, label: 'GaindéSat / ASES' },
  { promiseId: 'promise_97', titleRx: /\b(new deal technologique|cloud souverain|souverainete numerique)\b/i, score: 0.93, label: 'New Deal Technologique' },
  { promiseId: 'promise_150', titleRx: /\b(vision senegal 2050|poles?\s+economiques?\s+regionaux|poles?\s+territoires?)\b/i, score: 0.91, label: 'Vision Sénégal 2050 / Pôles territoriaux' }
];

// ─────────────────────────────────────────────
// 5. CONSTRUCTION DE L'INDEX TF-IDF SUR LES 300 PROMESSES
// ─────────────────────────────────────────────

function buildPromiseIndex(promises) {
  const list = Array.isArray(promises) ? promises : [];
  const docFreq = new Map();
  const entries = [];

  for (const p of list) {
    const engTokens = tokenize(p.engagement || '');
    const resTokens = tokenize(p.resultat || '');
    // Les mots de p.engagement comptent plus que ceux de p.resultat
    const allTokens = [...new Set([...engTokens, ...resTokens])];
    for (const tk of allTokens) {
      docFreq.set(tk, (docFreq.get(tk) || 0) + 1);
    }
    entries.push({
      id: p.id,
      engagement: p.engagement || '',
      domaine: p.domaine || '',
      status: p.status || 'non-lance',
      engTokens,
      resTokens,
      allTokens
    });
  }

  const N = Math.max(list.length, 1);
  const idf = new Map();
  for (const [tk, df] of docFreq.entries()) {
    // IDF lissée ; ignorer les tokens trop fréquents (> 15 promesses)
    if (df <= 15) {
      idf.set(tk, Math.log((N + 1) / (df + 1)) + 1);
    }
  }

  // Pré-calculer les tokens discriminants par promesse
  const byId = new Map();
  for (const e of entries) {
    e.strongEngTokens = e.engTokens
      .filter(tk => idf.has(tk))
      .map(tk => ({ token: tk, weight: idf.get(tk) }))
      .sort((a, b) => b.weight - a.weight);

    e.totalStrongWeight = e.strongEngTokens.reduce((s, x) => s + x.weight, 0);
    byId.set(e.id, e);
  }

  return { entries, byId, idf };
}

// ─────────────────────────────────────────────
// 6. FONCTION PRINCIPALE DE RAPPROCHEMENT
// ─────────────────────────────────────────────

/**
 * Associe un article à la promesse la plus pertinente, ou null si aucun lien rigoureux.
 * @param {{ title?: string, excerpt?: string, description?: string, source?: string, category?: string }} article
 * @param {ReturnType<typeof buildPromiseIndex>} promiseIndex
 * @param {{ minScore?: number }} [options]
 */
function matchArticleToPromise(article, promiseIndex, options = {}) {
  const minScore = typeof options.minScore === 'number' ? options.minScore : 0.72;
  if (!article || !promiseIndex || !promiseIndex.entries.length) return null;

  const title = String(article.title || '').trim();
  const excerpt = String(article.excerpt || article.description || '').trim();
  if (!title) return null;

  // 1. Rejeter le bruit (sport, faits divers, people, étranger, revues de presse)
  if (isNoiseArticle(title, excerpt)) return null;

  const normTitle = normalizeText(title);
  const normFull = normalizeText(`${title} ${excerpt.slice(0, 450)}`);

  // 2. Priorité aux règles curées de haute précision (dispositifs/acronymes officiels)
  for (const rule of CURATED_RULES) {
    if (!rule.titleRx.test(normTitle)) continue;
    if (rule.contextRx && !rule.contextRx.test(normFull)) continue;
    // Cas spécial TER : exiger "ter" en majuscules dans le titre brut ou "train express regional"
    if (rule.promiseId === 'promise_80') {
      const hasTER = /\bTER\b/.test(title) || /train\s+express\s+r[ée]gional/i.test(title);
      if (!hasTER) continue;
    }
    const target = promiseIndex.byId.get(rule.promiseId);
    if (target && rule.score >= minScore) {
      return {
        id: target.id,
        engagement: target.engagement,
        domaine: target.domaine,
        score: rule.score,
        reason: `curated:${rule.label}`,
        matchedTerms: [rule.label]
      };
    }
  }

  // 3. Matching TF-IDF strict avec compatibilité de domaine et ancrage obligatoire dans le titre
  // Les promesses déjà dotées d'une règle curée stricte ne peuvent pas être captées par un TF-IDF lâche
  const curatedIds = new Set(CURATED_RULES.map(r => r.promiseId));
  const articleDomain = classifyDomain(title, excerpt);
  let best = null;

  for (const entry of promiseIndex.entries) {
    if (curatedIds.has(entry.id)) continue;
    if (!domainsCompatible(articleDomain, entry.domaine)) continue;
    if (entry.strongEngTokens.length < 2) continue;

    let titleHits = 0;
    let totalHits = 0;
    let matchedWeight = 0;
    const matchedTerms = [];

    for (const { token, weight } of entry.strongEngTokens) {
      const inTitle = hasWord(normTitle, token);
      const inFull = inTitle || hasWord(normFull, token);
      if (inFull) {
        totalHits++;
        if (inTitle) titleHits++;
        // Bonus si le terme discriminant est dans le titre
        matchedWeight += inTitle ? weight * 1.15 : weight * 0.85;
        matchedTerms.push(token);
      }
    }

    // Exigences de rigueur :
    //  - Au moins 2 tokens discriminants distincts de p.engagement présents dans l'article
    //  - Au moins 1 de ces tokens discriminants dans le TITRE (pas uniquement dans le résumé)
    //  - Somme des poids IDF >= 6.8 (exclut les coïncidences sur mots moyens)
    if (totalHits < 2 || titleHits < 1 || matchedWeight < 6.8) continue;

    const coverage = matchedWeight / Math.max(entry.totalStrongWeight, 1);
    const score = Math.min(0.95, 0.50 + coverage * 0.45 + (titleHits >= 2 ? 0.08 : 0));

    if (score >= minScore && (!best || score > best.score)) {
      best = {
        id: entry.id,
        engagement: entry.engagement,
        domaine: entry.domaine,
        score: Number(score.toFixed(3)),
        reason: 'tfidf',
        matchedTerms
      };
    }
  }

  return best;
}

// ─────────────────────────────────────────────
// 7. NORMALISATION & CONTRÔLE D'INTÉGRITÉ DE PROMISES.JSON
// ─────────────────────────────────────────────

const VALID_STATUSES = new Set(['non-lance', 'encours', 'realise', 'retard']);

/**
 * Nettoie un texte de mise à jour (balises [cite: ...], espaces superflus)
 * et extrait une éventuelle mention finale "(Source : ...)" si le champ source est vide.
 */
function cleanUpdateEntry(u) {
  let rawText = String(u.text || u.description || '').trim();
  let source = String(u.source || '').trim();

  // Supprimer les balises LLM parasites [cite: 123] ou [cite: 123, 456]
  rawText = rawText
    .replace(/\s*\[cite\s*:[^\]]*\]/gi, '')
    .replace(/\s+([.,;:!?])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();

  source = source
    .replace(/\s*\[cite\s*:[^\]]*\]/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  // Extraire "(Source : ...)" ou "(Sources : ...)" en fin de texte si source est vide
  const srcMatch = rawText.match(/\(\s*Sources?\s*:\s*([^)]+)\)\s*\.?$/i);
  if (srcMatch) {
    if (!source) {
      source = srcMatch[1].trim();
    }
    rawText = rawText.slice(0, srcMatch.index).trim();
    if (rawText && !/[.!?…]$/.test(rawText)) rawText += '.';
  }

  // Normaliser la date au format YYYY-MM-DD si possible
  let date = String(u.date || '').trim();
  const frDate = date.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (frDate) {
    date = `${frDate[3]}-${frDate[2]}-${frDate[1]}`;
  }

  return {
    date,
    text: rawText,
    description: rawText,
    source
  };
}

/**
 * Normalise, dédoublonne et trie (plus récente en premier) les mises à jour d'un engagement.
 */
function normalizePromiseUpdates(promise) {
  const list = Array.isArray(promise.mises_a_jour) ? promise.mises_a_jour : [];
  const cleaned = [];
  const seen = new Set();

  for (const raw of list) {
    const entry = cleanUpdateEntry(raw);
    if (!entry.text) continue;
    const key = `${entry.date}|${normalizeText(entry.text).slice(0, 75)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    cleaned.push(entry);
  }

  // Tri décroissant par date ISO (les plus récentes en tête)
  cleaned.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  promise.mises_a_jour = cleaned;
  return cleaned;
}

/**
 * Audit complet d'intégrité de promises.json
 */
function auditPromisesIntegrity(promises) {
  const issues = {
    invalidStatus: [],
    citeArtifacts: [],
    schemaMismatch: [],
    unsortedUpdates: [],
    unsupportedRealise: [],
    unsupportedEncours: [],
    contradictoryRealise: [],
    missingSourceCount: 0,
    totalUpdates: 0
  };

  for (const p of promises) {
    if (!VALID_STATUSES.has(p.status)) {
      issues.invalidStatus.push({ id: p.id, status: p.status });
    }
    const ups = Array.isArray(p.mises_a_jour) ? p.mises_a_jour : [];
    issues.totalUpdates += ups.length;

    if (p.status === 'realise' && ups.length === 0) {
      issues.unsupportedRealise.push(p.id);
    }
    if (p.status === 'encours' && ups.length === 0) {
      issues.unsupportedEncours.push(p.id);
    }

    let prevDate = null;
    for (const u of ups) {
      const t = u.text || '';
      const d = u.description || '';
      if (/\[cite\s*:/i.test(t) || /\[cite\s*:/i.test(d) || /\[cite\s*:/i.test(u.source || '')) {
        issues.citeArtifacts.push({ id: p.id, date: u.date });
      }
      if (!t || !d || t !== d) {
        issues.schemaMismatch.push({ id: p.id, date: u.date });
      }
      if (!u.source || !u.source.trim()) {
        issues.missingSourceCount++;
      }
      if (prevDate && u.date && String(u.date) > String(prevDate)) {
        issues.unsortedUpdates.push(p.id);
      }
      prevDate = u.date || prevDate;

      if (p.status === 'realise' && /statut corrig[ée]\s+de\s+[«"]?r[ée]alis[ée][»"]?\s+[àa]\s+[«"]?en cours/i.test(t)) {
        issues.contradictoryRealise.push(p.id);
      }
    }
  }

  return issues;
}

module.exports = {
  normalizeText,
  tokenize,
  isNoiseArticle,
  classifyDomain,
  domainsCompatible,
  buildPromiseIndex,
  matchArticleToPromise,
  cleanUpdateEntry,
  normalizePromiseUpdates,
  auditPromisesIntegrity,
  CURATED_RULES,
  VALID_STATUSES
};
