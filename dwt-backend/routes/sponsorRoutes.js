const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');
const Sponsor = require('../models/Sponsor');

const SPONSOR_RICH_PRESETS = {
  dubby: {
    tier: 'Partenaire Principal',
    partnerSince: '2024',
    tagline: 'Focus mental pur, energie durable et zero crash en competition.',
    collaborationDetails:
      'Dubby Energy accompagne les rosters officiels Dark Wolf Team lors des bootcamps, scrims nocturnes et finales de tournois grace a sa formule enrichie en NeuroFactor sans sucre ni maltodextrine.',
    highlights: [
      'Formule NeuroFactor brevetee pour les reflexes et la concentration',
      'Zero sucre, zero calorie superflue et zero crash apres les matchs',
      '10% de remise immediate sur toute la boutique avec le code DWT',
      'Saveurs officielles selectionnees par les titulaires Dark Wolf Team'
    ],
    supportedRosters: ['Valorant', 'Counter-Strike 2', 'Blood Strike', 'EA Sports FC'],
    keyMetrics: [
      { label: 'Remise Membre', value: '-10% (Code DWT)' },
      { label: 'Sucre / Crash', value: '0g / Zero' },
      { label: 'Statut', value: 'Boisson Officielle' }
    ]
  },
  legion: {
    tier: 'Partenaire Materiel Majeur',
    partnerSince: '2024',
    tagline: 'Stations de competition haute frequence et refroidissement ColdFront.',
    collaborationDetails:
      'Lenovo Legion equipe nos joueurs et analystes avec des stations et laptops haute performance garantissant une stabilite de framerate au-dela de 360 FPS sur les scenes FPS et Battle Royale.',
    highlights: [
      'Stations Legion Pro et Tower equipees GPU RTX Serie 40',
      'Dalles competititives 240Hz a 360Hz a temps de reponse ultra-bas',
      'Architecture thermique Legion ColdFront pour les longues sessions BO5',
      'Postes dedies a l analyse VOD et a la diffusion native DWT'
    ],
    supportedRosters: ['Valorant', 'Counter-Strike 2', 'League of Legends', 'Rocket League'],
    keyMetrics: [
      { label: 'Cadence Ecran', value: 'Jusqu a 360 Hz' },
      { label: 'Architecture', value: 'Legion ColdFront' },
      { label: 'Usage DWT', value: 'Bootcamp & Analyse' }
    ]
  },
  razer: {
    tier: 'Equipementier Peripheriques',
    partnerSince: '2024',
    tagline: 'Precision optique 8000 Hz et switches analogiques de tournoi.',
    collaborationDetails:
      'Razer fournit aux joueurs Dark Wolf Team des souris ultra-legeres, claviers a declenchement rapide Rapid Trigger et casques a spatialisation chirurgicale homologues pour la competition internationale.',
    highlights: [
      'Capteurs optiques Focus Pro 30K et HyperPolling Wireless 8KHz',
      'Claviers optiques analogiques avec mode Rapid Trigger instantane',
      'Casques esports BlackShark a isolation passive renforcee',
      'Profils calibres sur mesure pour nos duelistes et snipers'
    ],
    supportedRosters: ['Valorant', 'Counter-Strike 2', 'Blood Strike'],
    keyMetrics: [
      { label: 'Polling Rate', value: '8000 Hz (0.125ms)' },
      { label: 'Poids Souris', value: '< 55g Pro' },
      { label: 'Certification', value: 'Homologue Tournoi' }
    ]
  },
  discord: {
    tier: 'Partenaire Communaute',
    partnerSince: '2023',
    tagline: 'Le quartier general vocal et communautaire officiel de la meute.',
    collaborationDetails:
      'Toute la coordination tactique des matchs, les convocations de recrutement (tryouts), les annonces de gifts mensuels et les salons supporters sont centralises sur notre serveur Discord officiel.',
    highlights: [
      'Salons vocaux scrims basse latence reserves aux rosters DWT',
      'Salles officielles de tests de recrutement supervisees par le staff',
      'Espace communaute regroupant fans, annonces live et pronostics',
      'Synchronisation obligatoire du pseudo unifie DWT = Discord = Jeux'
    ],
    supportedRosters: ['Toutes Divisions DWT', 'Communaute & Fans', 'Academie & Tryouts'],
    keyMetrics: [
      { label: 'Communaute', value: '15,000+ Membres' },
      { label: 'Vocal Scrims', value: 'Basse Latence' },
      { label: 'Acces', value: 'Serveur Verifie' }
    ]
  },
  logitech: {
    tier: 'Partenaire Peripheriques Pro',
    partnerSince: '2025',
    tagline: 'Technologie sans fil Lightspeed et capteurs HERO 2 sans filtrage.',
    collaborationDetails:
      'Logitech G accompagne nos athletes esports avec la gamme PRO Series developpee en collaboration directe avec les professionnels mondiaux pour une regularite absolue en tournoi.',
    highlights: [
      'Transmission sans fil LIGHTSPEED 1 ms eprouvee sur scene',
      'Capteur HERO 2 haute precision sans lissage ni acceleration',
      'Switches hybrides opto-mecaniques LIGHTFORCE',
      'Autonomie longue duree adaptee aux marathons de qualification'
    ],
    supportedRosters: ['Valorant', 'League of Legends', 'Counter-Strike 2'],
    keyMetrics: [
      { label: 'Latence Sans Fil', value: '1 ms Lightspeed' },
      { label: 'Capteur', value: 'HERO 2 Pro' },
      { label: 'Gamme', value: 'PRO X Series' }
    ]
  },
  nvidia: {
    tier: 'Partenaire Technologique',
    partnerSince: '2024',
    tagline: 'Latence systeme minimale avec NVIDIA Reflex et encodage broadcast.',
    collaborationDetails:
      'Les technologies NVIDIA GeForce RTX et NVIDIA Reflex reduisent le delai clic-affichage lors des duels critiques tout en assurant un encodage fluide 60 FPS de nos diffusions et highlights.',
    highlights: [
      'Technologie NVIDIA Reflex reduisant la latence systeme en FPS',
      'Encodeur materiel NVENC pour nos streams directs et decoupages VOD',
      'Framerate ultra-stable en haute definition sur tous les titres esports',
      'Acceleration materielle pour la production media Dark Wolf Team'
    ],
    supportedRosters: ['Valorant', 'Counter-Strike 2', 'Blood Strike', 'Rocket League'],
    keyMetrics: [
      { label: 'Technologie Cle', value: 'NVIDIA Reflex' },
      { label: 'Diffusion Live', value: '1080p60 NVENC' },
      { label: 'Gain Latence', value: 'Ultra-Low Latency' }
    ]
  },
  twitch: {
    tier: 'Diffuseur Officiel',
    partnerSince: '2023',
    tagline: 'Diffusion en direct des tournois, watch-parties et emissions de la meute.',
    collaborationDetails:
      'Twitch est la plateforme de retransmission externe de reference de la Dark Wolf Team, connectee a notre studio live natif et au systeme de vote MVP reserve aux spectateurs.',
    highlights: [
      'Retransmission en direct des matchs officiels et finales DWT',
      'Compatibilite directe avec le vote MVP en direct des membres',
      'Streams individuels des joueurs titulaires et watch-parties',
      'Rediffusions et temps forts partages avec toute la communaute'
    ],
    supportedRosters: ['Valorant', 'EA Sports FC', 'eFootball', 'Counter-Strike 2', 'Blood Strike'],
    keyMetrics: [
      { label: 'Format Live', value: 'Full HD 60 FPS' },
      { label: 'Interactivite', value: 'Vote MVP Live' },
      { label: 'Role', value: 'Diffuseur Officiel' }
    ]
  },
  darklab: {
    tier: 'Marque Officielle Interne',
    partnerSince: '2023',
    tagline: 'Textile pro-kit, techwear esport et personnalisation 3D officielle.',
    collaborationDetails:
      'Dark Lab conçoit en interne les maillots pro officiels, hoodies, manchons et equipements personnalisables en 3D portes par nos joueurs en competition et disponibles pour nos supporters.',
    highlights: [
      'Maillot Officiel Pro Jersey respirant concu pour la competition',
      'Studio 3D interactif permettant de floquer votre Gamertag et numero',
      'Collection Techwear Onyx & Crimson exclusive Dark Wolf Team',
      'Reductions et gifts mensuels reserves aux premiers du classement'
    ],
    supportedRosters: ['Tous les Rosters Officiels DWT', 'Boutique & Studio Custom 3D'],
    keyMetrics: [
      { label: 'Personnalisation', value: 'Studio 3D Temps Reel' },
      { label: 'Design', value: 'Onyx & Crimson' },
      { label: 'Origine', value: '100% Dark Wolf Team' }
    ]
  }
};

const matchPresetKey = (name = '') => {
  const n = String(name || '').toLowerCase();
  if (n.includes('dubby')) return 'dubby';
  if (n.includes('legion') || n.includes('lenovo')) return 'legion';
  if (n.includes('razer')) return 'razer';
  if (n.includes('discord')) return 'discord';
  if (n.includes('logitech')) return 'logitech';
  if (n.includes('nvidia') || n.includes('geforce')) return 'nvidia';
  if (n.includes('twitch')) return 'twitch';
  if (n.includes('dark lab') || n.includes('darklab')) return 'darklab';
  return null;
};

const enrichSponsorDoc = (doc) => {
  const obj = typeof doc?.toObject === 'function' ? doc.toObject() : { ...(doc || {}) };
  const presetKey = matchPresetKey(obj.name);
  const preset = presetKey ? SPONSOR_RICH_PRESETS[presetKey] : null;

  return {
    ...obj,
    tier: obj.tier && obj.tier !== 'Partenaire Officiel' ? obj.tier : (preset?.tier || obj.tier || 'Partenaire Officiel'),
    partnerSince: obj.partnerSince || preset?.partnerSince || '2024',
    tagline: obj.tagline || preset?.tagline || `${obj.category || 'Partenaire Officiel'} de la Dark Wolf Team.`,
    collaborationDetails:
      obj.collaborationDetails ||
      preset?.collaborationDetails ||
      `${obj.name} soutient activement les equipes competitives et les evenements officiels de la Dark Wolf Team.`,
    highlights:
      Array.isArray(obj.highlights) && obj.highlights.length > 0
        ? obj.highlights
        : preset?.highlights || [
            `Partenariat officiel certifie avec Dark Wolf Team`,
            `Avantage communaute : ${obj.perk || 'Acces partenaire officiel'}`,
            `Soutien aux equipes competitives et contenus esports DWT`
          ],
    supportedRosters:
      Array.isArray(obj.supportedRosters) && obj.supportedRosters.length > 0
        ? obj.supportedRosters
        : preset?.supportedRosters || ['Valorant', 'Counter-Strike 2', 'EA Sports FC', 'Blood Strike'],
    keyMetrics:
      Array.isArray(obj.keyMetrics) && obj.keyMetrics.length > 0
        ? obj.keyMetrics
        : preset?.keyMetrics || [
            { label: 'Statut', value: 'Officiel DWT' },
            { label: 'Depuis', value: obj.partnerSince || '2024' },
            { label: 'Avantage', value: obj.promoCode ? `Code ${obj.promoCode}` : 'Certifie' }
          ]
  };
};

const defaultSponsors = [
  {
    name: 'DUBBY ENERGY',
    category: 'Boisson Energetique Officielle',
    perk: 'CODE: DWT (-10%)',
    promoCode: 'DWT',
    websiteUrl: 'https://dubby.gg',
    iconName: 'Zap',
    accentColor: '#f59e0b',
    desc: 'La formule nootropique propre sans crash qui alimente les reflexes et la concentration de nos joueurs durant les competitions majeures.',
    ...SPONSOR_RICH_PRESETS.dubby,
    order: 0,
    isActive: true
  },
  {
    name: 'LENOVO LEGION',
    category: 'Stations & Laptops RTX Pro',
    perk: 'STATIONS OFFICIELLES',
    promoCode: '',
    websiteUrl: 'https://www.lenovo.com/legion',
    iconName: 'Laptop',
    accentColor: '#38bdf8',
    desc: 'Laptops et tours de competition equipes des derniers processeurs et cartes graphiques RTX pour un framerate maximal.',
    ...SPONSOR_RICH_PRESETS.legion,
    order: 1,
    isActive: true
  },
  {
    name: 'RAZER',
    category: 'Peripheriques E-sport Officiels',
    perk: 'HOMOLOGUE TOURNOI',
    promoCode: '',
    websiteUrl: 'https://www.razer.com',
    iconName: 'Headphones',
    accentColor: '#22c55e',
    desc: 'Souris ultra-legeres a capteur optique 8KHz, claviers mecaniques ultra-rapides et casques spatialises.',
    ...SPONSOR_RICH_PRESETS.razer,
    order: 2,
    isActive: true
  },
  {
    name: 'DISCORD',
    category: 'Hub Communautaire Officiel',
    perk: '15,000+ MEMBRES',
    promoCode: '',
    websiteUrl: 'https://discord.gg',
    iconName: 'MessageSquare',
    accentColor: '#818cf8',
    desc: 'Le repaire de la meute reunissant plus de 15,000 membres actifs, salons vocaux et annonces exclusives.',
    ...SPONSOR_RICH_PRESETS.discord,
    order: 3,
    isActive: true
  },
  {
    name: 'LOGITECH G',
    category: 'Partenaire Peripheriques Esport',
    perk: 'LIGHTSPEED WIRELESS',
    promoCode: '',
    websiteUrl: 'https://www.logitechg.com',
    iconName: 'Cpu',
    accentColor: '#00e5ff',
    desc: 'Capteurs HERO haute precision et transmission Lightspeed sans fil ultra-rapide pour nos competiteurs.',
    ...SPONSOR_RICH_PRESETS.logitech,
    order: 4,
    isActive: true
  },
  {
    name: 'NVIDIA GEFORCE RTX',
    category: 'Puissance Graphique & Latence',
    perk: 'REFLEX ULTRA-FAST',
    promoCode: '',
    websiteUrl: 'https://www.nvidia.com/geforce',
    iconName: 'Flame',
    accentColor: '#76b900',
    desc: 'Latence systeme minimisee et fluidite competitive maximale propulsees par NVIDIA Reflex et Ada Lovelace.',
    ...SPONSOR_RICH_PRESETS.nvidia,
    order: 5,
    isActive: true
  },
  {
    name: 'TWITCH',
    category: 'Diffuseur Officiel Competitions',
    perk: 'DIFFUSION TOURNOIS',
    promoCode: '',
    websiteUrl: 'https://twitch.tv',
    iconName: 'Radio',
    accentColor: '#a855f7',
    desc: 'Retransmission en direct de tous les matchs officiels, scrims et tournois majeurs de la Dark Wolf Team.',
    ...SPONSOR_RICH_PRESETS.twitch,
    order: 6,
    isActive: true
  },
  {
    name: 'DARK LAB',
    category: 'Apparel & Techwear Officiel',
    perk: 'TEXTILE COMPETITION',
    promoCode: '',
    websiteUrl: '#shop',
    iconName: 'Shield',
    accentColor: '#cc2222',
    desc: 'Gamme textile esport officielle haute performance concue sur mesure pour les joueurs et supporters.',
    ...SPONSOR_RICH_PRESETS.darklab,
    order: 7,
    isActive: true
  }
];

// GET /api/sponsors - Liste des sponsors enrichis (public)
router.get('/', async (req, res, next) => {
  try {
    let sponsors = await Sponsor.find().sort({ order: 1, createdAt: 1 });

    if (sponsors.length === 0 && process.env.AUTO_SEED_DEFAULTS === 'true') {
      sponsors = await Sponsor.insertMany(defaultSponsors);
    }

    if (req.query.active === 'true') {
      sponsors = sponsors.filter((s) => s.isActive);
    }

    const enriched = sponsors.map(enrichSponsorDoc);

    res.status(200).json({
      success: true,
      count: enriched.length,
      sponsors: enriched
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/sponsors/fetch-logo - Extraire et sauvegarder le logo depuis l'URL du sponsor
router.post('/fetch-logo', async (req, res, next) => {
  try {
    const { url } = req.body;
    if (!url || !url.trim()) {
      return res.status(400).json({ success: false, message: 'URL manquante.' });
    }

    let parsedUrl;
    try {
      const formatted = url.startsWith('http://') || url.startsWith('https://') ? url.trim() : `https://${url.trim()}`;
      parsedUrl = new URL(formatted);
    } catch (e) {
      return res.status(400).json({ success: false, message: "Format d'URL invalide." });
    }

    const domain = parsedUrl.hostname.replace(/^www\./, '');
    const candidateUrls = [
      `https://logo.clearbit.com/${domain}`,
      `https://www.google.com/s2/favicons?domain=${domain}&sz=128`,
      `https://icons.duckduckgo.com/ip3/${domain}.ico`
    ];

    let downloadedBuffer = null;
    let chosenContentType = 'image/png';

    for (const cUrl of candidateUrls) {
      try {
        const fetchRes = await fetch(cUrl, {
          headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
          signal: AbortSignal.timeout(4000)
        });
        if (fetchRes.ok) {
          const contentType = fetchRes.headers.get('content-type') || '';
          if (contentType.includes('image') || contentType.includes('octet-stream')) {
            const arrayBuffer = await fetchRes.arrayBuffer();
            const buffer = Buffer.from(arrayBuffer);
            if (buffer.length > 250) {
              downloadedBuffer = buffer;
              chosenContentType = contentType;
              break;
            }
          }
        }
      } catch (err) {
        // Essayer le candidat suivant
      }
    }

    if (downloadedBuffer) {
      const ext = chosenContentType.includes('svg') ? 'svg' : chosenContentType.includes('ico') ? 'ico' : 'png';
      const cleanDomain = domain.replace(/[^a-zA-Z0-9]/g, '_');
      const filename = `sponsor-logo-${cleanDomain}-${Date.now()}.${ext}`;
      const uploadDir = path.join(__dirname, '../uploads');
      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
      }
      const destPath = path.join(uploadDir, filename);
      fs.writeFileSync(destPath, downloadedBuffer);

      try {
        const feUploads = path.join(__dirname, '../../dwt-frontend/public/uploads');
        if (fs.existsSync(feUploads)) {
          fs.writeFileSync(path.join(feUploads, filename), downloadedBuffer);
        }
      } catch (copyErr) {
        // Ignorer
      }

      return res.status(200).json({
        success: true,
        logoUrl: `/uploads/${filename}`,
        domain,
        source: 'local-download'
      });
    }

    const fallbackUrl = `https://www.google.com/s2/favicons?domain=${domain}&sz=128`;
    return res.status(200).json({
      success: true,
      logoUrl: fallbackUrl,
      domain,
      source: 'google-s2'
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/sponsors/:id - Obtenir les details complets d'un sponsor specifique (par ID ou nom/slug)
router.get('/:id', async (req, res, next) => {
  try {
    const rawParam = String(req.params.id || '').trim();
    let sponsor = null;

    if (mongoose.Types.ObjectId.isValid(rawParam)) {
      sponsor = await Sponsor.findById(rawParam);
    }

    if (!sponsor) {
      const escaped = rawParam.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      sponsor = await Sponsor.findOne({
        name: { $regex: new RegExp(escaped, 'i') }
      });
    }

    if (!sponsor) {
      return res.status(404).json({
        success: false,
        message: 'Partenaire sponsor introuvable.'
      });
    }

    res.status(200).json({
      success: true,
      sponsor: enrichSponsorDoc(sponsor)
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/sponsors - Creer un sponsor (admin)
router.post('/', async (req, res, next) => {
  try {
    const {
      name,
      category,
      tier,
      partnerSince,
      tagline,
      perk,
      desc,
      collaborationDetails,
      highlights,
      supportedRosters,
      keyMetrics,
      promoCode,
      websiteUrl,
      logoUrl,
      iconName,
      accentColor,
      order,
      isActive
    } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Le nom de la marque ou du sponsor est obligatoire.'
      });
    }

    const cleanHighlights = Array.isArray(highlights)
      ? highlights.map((h) => String(h || '').trim()).filter(Boolean)
      : [];
    const cleanRosters = Array.isArray(supportedRosters)
      ? supportedRosters.map((r) => String(r || '').trim()).filter(Boolean)
      : [];

    const sponsor = await Sponsor.create({
      name: name.trim(),
      category: category ? category.trim() : 'Partenaire Officiel',
      tier: tier ? tier.trim() : 'Partenaire Officiel',
      partnerSince: partnerSince ? String(partnerSince).trim() : '2024',
      tagline: tagline ? tagline.trim() : '',
      perk: perk ? perk.trim() : 'PARTENAIRE HOMOLOGUE',
      desc: desc ? desc.trim() : '',
      collaborationDetails: collaborationDetails ? collaborationDetails.trim() : '',
      highlights: cleanHighlights,
      supportedRosters: cleanRosters,
      keyMetrics: Array.isArray(keyMetrics) ? keyMetrics : [],
      promoCode: promoCode ? promoCode.trim().toUpperCase() : '',
      websiteUrl: websiteUrl ? websiteUrl.trim() : '',
      logoUrl: logoUrl ? logoUrl.trim() : '',
      iconName: iconName || 'Zap',
      accentColor: accentColor || '#cc2222',
      order: typeof order === 'number' ? order : 0,
      isActive: isActive !== false
    });

    res.status(201).json({
      success: true,
      message: 'Partenaire sponsor ajoute avec succes !',
      sponsor: enrichSponsorDoc(sponsor)
    });
  } catch (error) {
    next(error);
  }
});

// PUT /api/sponsors/:id - Modifier un sponsor
router.put('/:id', async (req, res, next) => {
  try {
    const sponsor = await Sponsor.findById(req.params.id);
    if (!sponsor) {
      return res.status(404).json({
        success: false,
        message: 'Partenaire sponsor introuvable.'
      });
    }

    const updateBody = { ...req.body };
    if (Array.isArray(updateBody.highlights)) {
      updateBody.highlights = updateBody.highlights.map((h) => String(h || '').trim()).filter(Boolean);
    }
    if (Array.isArray(updateBody.supportedRosters)) {
      updateBody.supportedRosters = updateBody.supportedRosters.map((r) => String(r || '').trim()).filter(Boolean);
    }

    const updated = await Sponsor.findByIdAndUpdate(
      req.params.id,
      { $set: updateBody },
      { new: true, runValidators: true }
    );

    res.status(200).json({
      success: true,
      message: 'Partenaire sponsor mis a jour avec succes !',
      sponsor: enrichSponsorDoc(updated)
    });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/sponsors/:id - Supprimer un sponsor
router.delete('/:id', async (req, res, next) => {
  try {
    const sponsor = await Sponsor.findById(req.params.id);
    if (!sponsor) {
      return res.status(404).json({
        success: false,
        message: 'Partenaire sponsor introuvable.'
      });
    }

    await Sponsor.findByIdAndDelete(req.params.id);

    res.status(200).json({
      success: true,
      message: 'Partenaire sponsor supprime avec succes !'
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
