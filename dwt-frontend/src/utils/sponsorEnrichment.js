/**
 * Enrichissement client-side de secours garantissant que tout sponsor (issu de l'API ou du fallback)
 * dispose toujours d'une fiche de partenariat complete et coherente avec l'identite Dark Wolf Team.
 */
export const SPONSOR_PRESETS = {
  dubby: {
    name: 'DUBBY ENERGY',
    category: 'Boisson Energetique Officielle',
    tier: 'Partenaire Principal',
    partnerSince: '2024',
    tagline: 'Focus mental pur, energie durable et zero crash en competition.',
    desc: 'La formule nootropique propre sans crash qui alimente les reflexes et la concentration de nos joueurs durant les competitions majeures.',
    collaborationDetails:
      'Dubby Energy accompagne les rosters officiels Dark Wolf Team lors des bootcamps, scrims nocturnes et finales de tournois grace a sa formule enrichie en NeuroFactor sans sucre ni maltodextrine.',
    perk: 'CODE: DWT (-10%)',
    promoCode: 'DWT',
    websiteUrl: 'https://dubby.gg',
    iconName: 'Zap',
    accentColor: '#f59e0b',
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
    name: 'LENOVO LEGION',
    category: 'Stations & Laptops RTX Pro',
    tier: 'Partenaire Materiel Majeur',
    partnerSince: '2024',
    tagline: 'Stations de competition haute frequence et refroidissement ColdFront.',
    desc: 'Laptops et tours de competition equipes des derniers processeurs et cartes graphiques RTX pour un framerate maximal sans compromis.',
    collaborationDetails:
      'Lenovo Legion equipe nos joueurs et analystes avec des stations et laptops haute performance garantissant une stabilite de framerate au-dela de 360 FPS sur les scenes FPS et Battle Royale.',
    perk: 'STATIONS OFFICIELLES',
    promoCode: '',
    websiteUrl: 'https://www.lenovo.com/legion',
    iconName: 'Laptop',
    accentColor: '#38bdf8',
    highlights: [
      'Stations Legion Pro et Tower equipees GPU RTX Serie 40',
      'Dalles competitives 240Hz a 360Hz a temps de reponse ultra-bas',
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
    name: 'RAZER',
    category: 'Peripheriques E-sport Officiels',
    tier: 'Equipementier Peripheriques',
    partnerSince: '2024',
    tagline: 'Precision optique 8000 Hz et switches analogiques de tournoi.',
    desc: 'Souris ultra-legeres a capteur optique 8KHz, claviers mecaniques ultra-rapides et casques audio spatialises pour un avantage decisif.',
    collaborationDetails:
      'Razer fournit aux joueurs Dark Wolf Team des souris ultra-legeres, claviers a declenchement rapide Rapid Trigger et casques a spatialisation chirurgicale homologues pour la competition internationale.',
    perk: 'HOMOLOGUE TOURNOI',
    promoCode: '',
    websiteUrl: 'https://www.razer.com',
    iconName: 'Headphones',
    accentColor: '#22c55e',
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
    name: 'DISCORD',
    category: 'Hub Communautaire Officiel',
    tier: 'Partenaire Communaute',
    partnerSince: '2023',
    tagline: 'Le quartier general vocal et communautaire officiel de la meute.',
    desc: 'Le repaire de la meute reunissant plus de 15,000 membres actifs, salons vocaux dedies aux scrims et annonces exclusives en avant-premiere.',
    collaborationDetails:
      'Toute la coordination tactique des matchs, les convocations de recrutement (tryouts), les annonces de gifts mensuels et les salons supporters sont centralises sur notre serveur Discord officiel.',
    perk: '15,000+ MEMBRES',
    promoCode: '',
    websiteUrl: 'https://discord.gg/darkwolfteam',
    iconName: 'MessageSquare',
    accentColor: '#818cf8',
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
    name: 'LOGITECH G',
    category: 'Partenaire Peripheriques Esport',
    tier: 'Partenaire Peripheriques Pro',
    partnerSince: '2025',
    tagline: 'Technologie sans fil Lightspeed et capteurs HERO 2 sans filtrage.',
    desc: 'Capteurs HERO haute precision et transmission Lightspeed sans fil ultra-rapide pour nos competiteurs sur les plus grandes scenes.',
    collaborationDetails:
      'Logitech G accompagne nos athletes esports avec la gamme PRO Series developpee en collaboration directe avec les professionnels mondiaux pour une regularite absolue en tournoi.',
    perk: 'LIGHTSPEED WIRELESS',
    promoCode: '',
    websiteUrl: 'https://www.logitechg.com',
    iconName: 'Cpu',
    accentColor: '#00e5ff',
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
    name: 'NVIDIA GEFORCE RTX',
    category: 'Puissance Graphique & Latence',
    tier: 'Partenaire Technologique',
    partnerSince: '2024',
    tagline: 'Latence systeme minimale avec NVIDIA Reflex et encodage broadcast.',
    desc: 'Latence systeme minimisee et fluidite competitive maximale propulsees par NVIDIA Reflex et l architecture Ada Lovelace.',
    collaborationDetails:
      'Les technologies NVIDIA GeForce RTX et NVIDIA Reflex reduisent le delai clic-affichage lors des duels critiques tout en assurant un encodage fluide 60 FPS de nos diffusions et highlights.',
    perk: 'REFLEX ULTRA-FAST',
    promoCode: '',
    websiteUrl: 'https://www.nvidia.com/geforce',
    iconName: 'Flame',
    accentColor: '#76b900',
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
    name: 'TWITCH',
    category: 'Diffuseur Officiel Competitions',
    tier: 'Diffuseur Officiel',
    partnerSince: '2023',
    tagline: 'Diffusion en direct des tournois, watch-parties et emissions de la meute.',
    desc: 'Retransmission en direct de tous les matchs officiels, scrims et tournois majeurs de la Dark Wolf Team.',
    collaborationDetails:
      'Twitch est la plateforme de retransmission externe de reference de la Dark Wolf Team, connectee a notre studio live natif et au systeme de vote MVP reserve aux spectateurs.',
    perk: 'DIFFUSION TOURNOIS',
    promoCode: '',
    websiteUrl: 'https://twitch.tv',
    iconName: 'Radio',
    accentColor: '#a855f7',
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
    name: 'DARK LAB',
    category: 'Apparel & Techwear Officiel',
    tier: 'Marque Officielle Interne',
    partnerSince: '2023',
    tagline: 'Textile pro-kit, techwear esport et personnalisation 3D officielle.',
    desc: 'Gamme textile esport officielle haute performance concue sur mesure pour les joueurs et supporters de la meute.',
    collaborationDetails:
      'Dark Lab conçoit en interne les maillots pro officiels, hoodies, manchons et equipements personnalisables en 3D portes par nos joueurs en competition et disponibles pour nos supporters.',
    perk: 'TEXTILE COMPETITION',
    promoCode: '',
    websiteUrl: '#shop',
    iconName: 'Shield',
    accentColor: '#cc2222',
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

export const DEFAULT_ENRICHED_SPONSORS = Object.entries(SPONSOR_PRESETS).map(([key, val], idx) => ({
  _id: key,
  ...val,
  order: idx,
  isActive: true
}));

export const detectSponsorPresetKey = (name = '') => {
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

export const enrichSponsorClient = (raw = {}) => {
  if (!raw) return null;
  const key = detectSponsorPresetKey(raw.name || raw._id);
  const preset = key ? SPONSOR_PRESETS[key] : null;
  const accentColor = raw.accentColor || raw.badgeColor || preset?.accentColor || '#cc2222';
  const promoCode = raw.promoCode || raw.code || preset?.promoCode || '';
  const websiteUrl = raw.websiteUrl || raw.url || preset?.websiteUrl || '';

  return {
    ...preset,
    ...raw,
    accentColor,
    promoCode,
    websiteUrl,
    tier:
      raw.tier && raw.tier !== 'Partenaire Officiel'
        ? raw.tier
        : preset?.tier || raw.tier || 'Partenaire Officiel',
    partnerSince: raw.partnerSince || preset?.partnerSince || '2024',
    tagline:
      raw.tagline ||
      preset?.tagline ||
      `${raw.category || 'Partenaire Officiel'} engage aux cotes de la Dark Wolf Team.`,
    desc:
      raw.desc ||
      preset?.desc ||
      `${raw.name || 'Ce partenaire'} accompagne les athletes et la communaute Dark Wolf Team au plus haut niveau competitif.`,
    collaborationDetails:
      raw.collaborationDetails ||
      preset?.collaborationDetails ||
      `${raw.name || 'Ce partenaire'} soutient nos rosters officiels lors des entrainements, diffusions et compétitions majeures.`,
    highlights:
      Array.isArray(raw.highlights) && raw.highlights.length > 0
        ? raw.highlights
        : preset?.highlights || [
            'Partenariat officiel certifie Dark Wolf Team',
            `Avantage : ${raw.perk || 'Equipement & Soutien Officiel'}`,
            'Presence sur les campagnes competitives et communautaires DWT'
          ],
    supportedRosters:
      Array.isArray(raw.supportedRosters) && raw.supportedRosters.length > 0
        ? raw.supportedRosters
        : preset?.supportedRosters || ['Valorant', 'Counter-Strike 2', 'EA Sports FC', 'Blood Strike'],
    keyMetrics:
      Array.isArray(raw.keyMetrics) && raw.keyMetrics.length > 0
        ? raw.keyMetrics
        : preset?.keyMetrics || [
            { label: 'Statut', value: 'Officiel DWT' },
            { label: 'Partenaire depuis', value: raw.partnerSince || '2024' },
            { label: 'Avantage', value: promoCode ? `Code ${promoCode}` : 'Actif' }
          ]
  };
};

export const matchSameSponsor = (a, b) => {
  if (!a || !b) return false;
  if (a._id && b._id && String(a._id) === String(b._id)) return true;
  const nameA = String(a.name || '').trim().toLowerCase();
  const nameB = String(b.name || '').trim().toLowerCase();
  if (nameA && nameB && nameA === nameB) return true;
  const keyA = detectSponsorPresetKey(nameA || a._id);
  const keyB = detectSponsorPresetKey(nameB || b._id);
  return Boolean(keyA && keyB && keyA === keyB);
};
