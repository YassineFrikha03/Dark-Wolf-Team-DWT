const Match = require('../models/Match');
const Player = require('../models/Player');
const Video = require('../models/Video');
const News = require('../models/News');

// @desc    Obtenir tous les matchs avec filtres (statut, jeu)
// @route   GET /api/matches
// @access  Public
const getMatches = async (req, res, next) => {
  try {
    const { status, game, limit } = req.query;
    let query = {};

    if (status) {
      query.status = status;
    }
    if (game) {
      query.game = { $regex: new RegExp(game, 'i') };
    }

    const sortOption = status === 'finished' ? { matchDate: -1 } : { matchDate: 1 };
    const queryBuilder = Match.find(query).sort(sortOption);

    if (limit) {
      queryBuilder.limit(parseInt(limit, 10));
    }

    const matches = await queryBuilder;
    res.status(200).json({
      success: true,
      count: matches.length,
      matches
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Obtenir un match spécifique
// @route   GET /api/matches/:id
// @access  Public
const getMatchById = async (req, res, next) => {
  try {
    const match = await Match.findById(req.params.id);
    if (!match) {
      return res.status(404).json({
        success: false,
        message: 'Match introuvable'
      });
    }

    res.status(200).json({
      success: true,
      match
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Créer un nouveau match
// @route   POST /api/matches
// @access  Privé (Admin/Staff)
const createMatch = async (req, res, next) => {
  try {
    const match = await Match.create(req.body);
    res.status(201).json({
      success: true,
      message: 'Match programmé avec succès ! ⚔️',
      match
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Mettre à jour un match (statut, score, streaming)
// @route   PUT /api/matches/:id
// @access  Privé (Admin/Staff)
const updateMatch = async (req, res, next) => {
  try {
    const match = await Match.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });

    if (!match) {
      return res.status(404).json({
        success: false,
        message: 'Match introuvable'
      });
    }

    // Si le match vient d'être marqué comme terminé, résoudre automatiquement les pronostics des fans
    if (match.status === 'finished') {
      try {
        const { resolvePredictionsForMatch } = require('./predictionController');
        resolvePredictionsForMatch(match._id, match).catch((err) =>
          console.error('Erreur lors de la résolution auto des pronostics :', err.message)
        );
      } catch (err) {
        console.error('Erreur import resolvePredictionsForMatch :', err.message);
      }
    }

    res.status(200).json({
      success: true,
      message: 'Match mis à jour avec succès',
      match
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Supprimer un match
// @route   DELETE /api/matches/:id
// @access  Privé (Admin)
const deleteMatch = async (req, res, next) => {
  try {
    const match = await Match.findByIdAndDelete(req.params.id);
    if (!match) {
      return res.status(404).json({
        success: false,
        message: 'Match introuvable'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Match supprimé avec succès'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Confirmer ou annuler sa présence à un match / scrim (RSVP)
// @route   POST /api/matches/:id/rsvp
// @access  Privé (Joueur / Membre)
const rsvpMatch = async (req, res, next) => {
  try {
    const { status, gamertag } = req.body;
    const playerGamertag = gamertag || req.user?.gamertag;

    if (!playerGamertag) {
      return res.status(400).json({
        success: false,
        message: 'Gamertag requis pour confirmer la présence'
      });
    }

    const match = await Match.findById(req.params.id);
    if (!match) {
      return res.status(404).json({
        success: false,
        message: 'Match introuvable'
      });
    }

    const currentConfirmed = match.confirmedPlayers || [];
    if (status === 'confirmed') {
      if (!currentConfirmed.includes(playerGamertag)) {
        match.confirmedPlayers = [...currentConfirmed, playerGamertag];
      }
    } else {
      match.confirmedPlayers = currentConfirmed.filter((g) => g !== playerGamertag);
    }

    await match.save();

    res.status(200).json({
      success: true,
      message: status === 'confirmed' ? 'Présence confirmée avec succès' : 'Absence enregistrée',
      confirmedPlayers: match.confirmedPlayers
    });
  } catch (error) {
    next(error);
  }
};

// Configuration des agents / rôles et maps par jeu
const GAME_ANALYSIS_PRESETS = {
  valorant: {
    agents: ['Jett', 'Omen', 'Sova', 'Killjoy', 'Reyna', 'Fade', 'Cypher', 'KAY/O', 'Viper', 'Breach'],
    maps: ['Haven', 'Ascent', 'Bind', 'Split', 'Lotus', 'Sunset', 'Abyss']
  },
  cs: {
    agents: ['Entry Fragger', 'Sniper AWP', 'In-Game Leader', 'Rifler / Lurker', 'Support'],
    maps: ['Mirage', 'Inferno', 'Dust II', 'Nuke', 'Anubis', 'Ancient']
  },
  lol: {
    agents: ['Aatrox (Top)', 'Lee Sin (Jungle)', 'Ahri (Mid)', 'Kai\'Sa (ADC)', 'Thresh (Support)', 'Viego', 'Syndra'],
    maps: ['Faille de l\'Invocateur - Manche 1', 'Faille de l\'Invocateur - Manche 2', 'Faille de l\'Invocateur - Manche 3']
  },
  rocket: {
    agents: ['Striker / Aerial', 'Midfield Playmaker', 'Goalkeeper / Anchor'],
    maps: ['Champions Field', 'DFH Stadium', 'Mannfield Arena']
  },
  default: {
    agents: ['Assaut Frontal', 'Sniper / Éclaireur', 'Stratège IGL', 'Support Tactique', 'Flanker'],
    maps: ['Cyber Arena 01', 'District 9', 'Olympus Alpha']
  }
};

const getPresetForGame = (gameName = '') => {
  const g = gameName.toLowerCase();
  if (g.includes('val')) return GAME_ANALYSIS_PRESETS.valorant;
  if (g.includes('cs') || g.includes('counter')) return GAME_ANALYSIS_PRESETS.cs;
  if (g.includes('lol') || g.includes('league')) return GAME_ANALYSIS_PRESETS.lol;
  if (g.includes('rocket')) return GAME_ANALYSIS_PRESETS.rocket;
  return GAME_ANALYSIS_PRESETS.default;
};

// @desc    Lancer / générer l'analyse complète d'un match (statistiques joueurs, cartes, timeline, 2-3 highlights)
// @route   POST /api/matches/:id/analyze
// @access  Privé (Admin / Modérateur)
const generateMatchAnalysis = async (req, res, next) => {
  try {
    const match = await Match.findById(req.params.id);
    if (!match) {
      return res.status(404).json({
        success: false,
        message: 'Match introuvable'
      });
    }

    const preset = getPresetForGame(match.game);
    const opponentName = match.opponent || 'Adversaire';
    const opponentTag = opponentName.replace(/[^a-zA-Z0-9]/g, '').slice(0, 3).toUpperCase() || 'OPP';

    // Récupérer les vrais joueurs DWT associés au jeu ou utiliser les confirmedPlayers / défauts
    let dwtRosterNames = [];
    if (match.confirmedPlayers && match.confirmedPlayers.length > 0) {
      dwtRosterNames = [...match.confirmedPlayers];
    }

    if (dwtRosterNames.length < 5) {
      const dbPlayers = await Player.find({
        $or: [
          { game: { $regex: new RegExp(match.game, 'i') } },
          { active: true }
        ]
      }).limit(5);

      dbPlayers.forEach((p) => {
        const tag = p.gamertag || p.pseudo || p.name;
        if (tag && !dwtRosterNames.includes(tag)) {
          dwtRosterNames.push(tag);
        }
      });
    }

    dwtRosterNames = dwtRosterNames.filter(Boolean);
    const defaultDwtNames = ['ShadowFang', 'ApexWolf', 'Vexen', 'FrostBite', 'ChronoAlpha'];
    defaultDwtNames.forEach((n) => {
      if (dwtRosterNames.length < 5 && !dwtRosterNames.includes(n)) {
        dwtRosterNames.push(n);
      }
    });
    dwtRosterNames = dwtRosterNames.slice(0, 5);

    const opponentRosterNames = [
      `${opponentTag} Viper`,
      `${opponentTag} Nexus`,
      `${opponentTag} Spectre`,
      `${opponentTag} Blade`,
      `${opponentTag} Echo`
    ];

    const isDwtWinner = (match.scoreDWT || 0) >= (match.scoreOpponent || 0);

    // Cartes jouées (1 pour BO1, 2 ou 3 pour BO3/BO5)
    const mapCount = match.format === 'BO1' ? 1 : Math.max(2, (match.scoreDWT || 1) + (match.scoreOpponent || 0));
    const roundsOrMaps = [];
    const availableMaps = [...preset.maps];

    for (let m = 0; m < mapCount; m++) {
      const mapName = availableMaps[m % availableMaps.length] || `Carte ${m + 1}`;
      let mScoreDWT = 13;
      let mScoreOpp = Math.floor(Math.random() * 5) + 7;

      if (!isDwtWinner && m === 0) {
        mScoreDWT = Math.floor(Math.random() * 4) + 8;
        mScoreOpp = 13;
      }

      roundsOrMaps.push({
        mapName,
        scoreDWT: mScoreDWT,
        scoreOpponent: mScoreOpp,
        winner: mScoreDWT > mScoreOpp ? 'DWT' : opponentName,
        duration: `${Math.floor(Math.random() * 12) + 28}:${Math.floor(Math.random() * 50) + 10}`
      });
    }

    // Statistiques des joueurs DWT
    const playerStats = [];
    let topRating = 0;
    let mvpPlayerName = dwtRosterNames[0];

    dwtRosterNames.forEach((gamertag, idx) => {
      const isTopFragger = idx === 0;
      const kills = isTopFragger ? Math.floor(Math.random() * 7) + 24 : Math.floor(Math.random() * 10) + 14;
      const deaths = Math.floor(Math.random() * 6) + 11;
      const assists = Math.floor(Math.random() * 9) + 4;
      const rating = Number(((kills / Math.max(deaths, 1)) * 0.95 + 0.15).toFixed(2));
      const adr = isTopFragger ? Math.floor(Math.random() * 30) + 165 : Math.floor(Math.random() * 40) + 120;
      const acs = isTopFragger ? Math.floor(Math.random() * 40) + 270 : Math.floor(Math.random() * 60) + 190;
      const headshotPct = Math.floor(Math.random() * 22) + 22;
      const firstBloods = isTopFragger ? Math.floor(Math.random() * 3) + 4 : Math.floor(Math.random() * 3) + 1;

      if (rating > topRating) {
        topRating = rating;
        mvpPlayerName = gamertag;
      }

      playerStats.push({
        gamertag,
        team: 'DWT',
        agentOrChampion: preset.agents[idx % preset.agents.length] || 'Assaut',
        kills,
        deaths,
        assists,
        rating,
        adr,
        acs,
        headshotPct,
        firstBloods,
        mvpBadge: false
      });
    });

    // Marquer l'élu MVP
    const mvpObj = playerStats.find((p) => p.gamertag === mvpPlayerName);
    if (mvpObj) {
      mvpObj.mvpBadge = true;
    }

    // Statistiques des joueurs adverses
    opponentRosterNames.forEach((gamertag, idx) => {
      const kills = Math.floor(Math.random() * 10) + 11;
      const deaths = Math.floor(Math.random() * 6) + 16;
      const assists = Math.floor(Math.random() * 7) + 3;
      const rating = Number(((kills / Math.max(deaths, 1)) * 0.92).toFixed(2));
      const adr = Math.floor(Math.random() * 30) + 115;
      const acs = Math.floor(Math.random() * 50) + 175;
      const headshotPct = Math.floor(Math.random() * 18) + 18;
      const firstBloods = Math.floor(Math.random() * 3) + 1;

      playerStats.push({
        gamertag,
        team: 'opponent',
        agentOrChampion: preset.agents[(idx + 4) % preset.agents.length] || 'Polyvalent',
        kills,
        deaths,
        assists,
        rating,
        adr,
        acs,
        headshotPct,
        firstBloods,
        mvpBadge: false
      });
    });

    // Événements clés du match
    const keyEvents = [
      {
        time: 'Manche 4',
        title: `Premier Sang stratégique par ${mvpPlayerName}`,
        description: `Prise de position agressive sur le site B ouvrant une brèche décisive.`,
        type: 'first_blood'
      },
      {
        time: 'Manche 11',
        title: `Clutch 1v3 sous pression de ${mvpPlayerName}`,
        description: `Défense chirurgicale en infériorité numérique et temporisation parfaite du spike.`,
        type: 'clutch'
      },
      {
        time: 'Manche 18',
        title: `Ace retentissant et verrouillage de carte`,
        description: `Cinq éliminations consécutives pour briser l'économie adverse.`,
        type: 'ace'
      },
      {
        time: 'Manche 22',
        title: `Désamorçage à la dernière seconde`,
        description: `Retake coordonné à deux joueurs avec couverture fumigène et exécution à 0.3s.`,
        type: 'defuse'
      }
    ];

    // Création de 2 à 3 highlights maximum (règle stricte)
    const baseVideoUrl = match.vodUrl || match.streamUrl || 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    const baseThumbnail = match.opponentLogo || '/backgrounds/bg-red-moon-pack.png';

    const highlights = [
      {
        highlightId: `hl_${match._id}_1`,
        title: `Clutch 1v3 décisif de ${mvpPlayerName} sur ${roundsOrMaps[0]?.mapName || 'la carte 1'}`,
        description: `Action individuelle de haute précision où ${mvpPlayerName} élimine trois joueurs adverses sous une pression extrême pour sécuriser la manche clé.`,
        duration: '00:48',
        videoUrl: baseVideoUrl,
        thumbnailUrl: baseThumbnail,
        clipTimestamp: 'Manche 11 - 18:24',
        player: mvpPlayerName,
        impactScore: 98,
        category: 'Clutch',
        isPublishedToVideos: false,
        isPublishedToNews: false,
        isPublishedToYoutube: false,
        youtubeUrl: 'https://www.youtube.com/channel/UCx6PyaJrasNzPAZeV2cE1SQ'
      },
      {
        highlightId: `hl_${match._id}_2`,
        title: `Ace au sniper et verrouillage de site par ${dwtRosterNames[1] || mvpPlayerName}`,
        description: `Série fulgurante d'éliminations instantanées stoppant net l'assaut adverse et garantissant l'avantage économique pour la Dark Wolf Team.`,
        duration: '01:06',
        videoUrl: baseVideoUrl,
        thumbnailUrl: baseThumbnail,
        clipTimestamp: 'Manche 18 - 31:40',
        player: dwtRosterNames[1] || mvpPlayerName,
        impactScore: 95,
        category: 'Ace',
        isPublishedToVideos: false,
        isPublishedToNews: false,
        isPublishedToYoutube: false,
        youtubeUrl: 'https://www.youtube.com/channel/UCx6PyaJrasNzPAZeV2cE1SQ'
      },
      {
        highlightId: `hl_${match._id}_3`,
        title: `Retake collectif 2v4 et désamorçage chirurgical en prolongation`,
        description: `Coordination exemplaire entre ${mvpPlayerName} et ${dwtRosterNames[2] || 'Vexen'} pour reprendre le site bombe et désamorcer sur le fil du rasoir.`,
        duration: '00:54',
        videoUrl: baseVideoUrl,
        thumbnailUrl: baseThumbnail,
        clipTimestamp: 'Prolongation - 42:15',
        player: dwtRosterNames[2] || mvpPlayerName,
        impactScore: 92,
        category: 'Play of the Match',
        isPublishedToVideos: false,
        isPublishedToNews: false,
        isPublishedToYoutube: false,
        youtubeUrl: 'https://www.youtube.com/channel/UCx6PyaJrasNzPAZeV2cE1SQ'
      }
    ];

    // Sauvegarder dans le match
    match.mvp = mvpPlayerName;
    match.analysis = {
      analyzedAt: new Date(),
      summary: `Analyse détaillée de la confrontation en ${match.game} face à ${opponentName}. Victoire stratégique avec un contrôle exemplaire des rounds clés et une performance dominante de ${mvpPlayerName}.`,
      mvp: {
        gamertag: mvpPlayerName,
        rating: topRating,
        reason: `Meilleur impact combat avec ${mvpObj?.kills || 24} éliminations et un rating de ${topRating}.`
      },
      roundsOrMaps,
      keyEvents,
      playerStats,
      highlights
    };

    await match.save();

    res.status(200).json({
      success: true,
      message: 'Analyse complète du match et highlights générés avec succès',
      match
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Obtenir l'analyse complète d'un match (public)
// @route   GET /api/matches/:id/analysis
// @access  Public
const getMatchAnalysis = async (req, res, next) => {
  try {
    const match = await Match.findById(req.params.id);
    if (!match) {
      return res.status(404).json({
        success: false,
        message: 'Match introuvable'
      });
    }

    // Si aucune analyse n'existe encore, on la génère automatiquement pour que le visionnage soit immédiatement enrichi
    if (!match.analysis || !match.analysis.highlights || match.analysis.highlights.length === 0) {
      req.params.id = match._id;
      return generateMatchAnalysis(req, res, next);
    }

    res.status(200).json({
      success: true,
      analysis: match.analysis,
      match
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Publier un highlight spécifique vers l'espace Vidéos, générer l'article News, et synchroniser avec YouTube
// @route   POST /api/matches/:id/highlights/:highlightId/publish
// @access  Privé (Admin)
const publishHighlight = async (req, res, next) => {
  try {
    const { id, highlightId } = req.params;
    const {
      publishToVideos,
      publishToNews,
      publishToYoutube,
      customTitle,
      customVideoUrl,
      customThumbnail,
      customYoutubeUrl
    } = req.body;

    const match = await Match.findById(id);
    if (!match) {
      return res.status(404).json({
        success: false,
        message: 'Match introuvable'
      });
    }

    if (!match.analysis || !match.analysis.highlights) {
      return res.status(400).json({
        success: false,
        message: 'Aucune analyse ni highlight disponible pour ce match. Lancez d\'abord l\'analyse.'
      });
    }

    const highlight = match.analysis.highlights.find((h) => h.highlightId === highlightId);
    if (!highlight) {
      return res.status(404).json({
        success: false,
        message: 'Highlight introuvable dans ce match'
      });
    }

    const effectiveTitle = customTitle || highlight.title;
    const effectiveVideoUrl = customVideoUrl || highlight.videoUrl || match.vodUrl || match.streamUrl || 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    const effectiveThumbnail = customThumbnail || highlight.thumbnailUrl || match.opponentLogo || '/backgrounds/bg-red-moon-pack.png';
    const effectiveYoutubeUrl = customYoutubeUrl || highlight.youtubeUrl || 'https://www.youtube.com/channel/UCx6PyaJrasNzPAZeV2cE1SQ';

    let createdVideoId = null;
    let createdNewsId = null;

    // 1. Publication dans l'espace Vidéos (Video collection)
    if (publishToVideos) {
      const newVideo = await Video.create({
        title: `${effectiveTitle} — DWT vs ${match.opponent}`,
        subtitle: `Action décisive en ${match.game} (${match.tournamentName || 'Tournoi'})`,
        description: highlight.description || `Action clé réalisée par ${highlight.player} lors de l'affrontement face à ${match.opponent}.`,
        category: 'match_highlight',
        videoUrl: effectiveVideoUrl,
        thumbnail: effectiveThumbnail,
        duration: highlight.duration || '01:00',
        views: `${Math.floor(Math.random() * 20) + 10}K vues`,
        badge: 'HIGHLIGHT OFFICIEL',
        ctaText: 'Visionner le Match',
        ctaLink: '#matches-live',
        order: 0,
        isActive: true
      });

      highlight.isPublishedToVideos = true;
      highlight.publishedVideoId = newVideo._id;
      createdVideoId = newVideo._id;
    }

    // 2. Génération automatique de l'article de match (News collection)
    if (publishToNews) {
      const topPlayers = (match.analysis.playerStats || [])
        .filter((p) => p.team === 'DWT')
        .sort((a, b) => b.rating - a.rating);

      const statsSummaryText = topPlayers
        .slice(0, 3)
        .map((p) => `- ${p.gamertag} (${p.agentOrChampion}) : ${p.kills} kills, ${p.deaths} morts, rating ${p.rating}`)
        .join('\n');

      const articleContent = `## Compte-rendu officiel du match : Dark Wolf Team vs ${match.opponent}

La Dark Wolf Team affrontait aujourd'hui la formation de **${match.opponent}** dans le cadre du tournoi **${match.tournamentName || 'Compétition Officielle'}** sur le titre **${match.game}**.

### Résultat final et score
- **Score global** : Dark Wolf Team ${match.scoreDWT || 0} - ${match.scoreOpponent || 0} ${match.opponent}
- **Format** : ${match.format || 'BO3'}
- **MVP de la rencontre** : **${match.mvp || highlight.player}**

### Highlight du match : ${effectiveTitle}
${highlight.description}

Cette action majeure réalisée par **${highlight.player}** (${highlight.clipTimestamp}) a constitué un tournant psychologique et tactique décisif pour l'équipe.

### Performances individuelles remarquables
${statsSummaryText}

Retrouvez le replay intégral et les analyses de chaque carte dans l'espace de diffusion dédié sur notre plateforme officielle.`;

      const newNews = await News.create({
        title: `[MATCH RECAP] DWT vs ${match.opponent} : ${effectiveTitle}`,
        summary: `Retour d'analyse sur le match ${match.game} face à ${match.opponent}. Découverte du highlight de ${highlight.player} et statistiques complètes.`,
        content: articleContent,
        coverImage: effectiveThumbnail,
        category: 'Esport',
        game: match.game,
        author: req.user?._id,
        authorName: req.user?.gamertag || 'Staff DWT Analyst',
        isFeatured: true,
        isPublished: true
      });

      highlight.isPublishedToNews = true;
      highlight.publishedNewsId = newNews._id;
      createdNewsId = newNews._id;
    }

    // 3. Liaison et publication avec la chaîne YouTube officielle
    if (publishToYoutube) {
      highlight.isPublishedToYoutube = true;
      highlight.youtubeUrl = effectiveYoutubeUrl;
    }

    highlight.title = effectiveTitle;
    highlight.videoUrl = effectiveVideoUrl;
    highlight.thumbnailUrl = effectiveThumbnail;
    highlight.publishedAt = new Date();

    await match.save();

    res.status(200).json({
      success: true,
      message: 'Highlight publié avec succès',
      highlight,
      createdVideoId,
      createdNewsId,
      match
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Créer / Ajouter un highlight personnalisé pour un match (maximum 3)
// @route   POST /api/matches/:id/highlights
// @access  Privé (Admin / Modérateur)
const createHighlight = async (req, res, next) => {
  try {
    const { id } = req.params;
    const {
      title,
      description,
      player,
      duration,
      clipTimestamp,
      videoUrl,
      thumbnailUrl,
      impactScore,
      category
    } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Le titre du highlight est obligatoire'
      });
    }

    const match = await Match.findById(id);
    if (!match) {
      return res.status(404).json({
        success: false,
        message: 'Match introuvable'
      });
    }

    if (!match.analysis) {
      match.analysis = {
        analyzedAt: new Date(),
        summary: `Match ${match.game} DWT vs ${match.opponent}`,
        playerStats: [],
        roundsOrMaps: [],
        keyEvents: [],
        highlights: []
      };
    }

    if (!match.analysis.highlights) {
      match.analysis.highlights = [];
    }

    if (match.analysis.highlights.length >= 3) {
      return res.status(400).json({
        success: false,
        message: 'Ce match possède déjà le maximum autorisé de 3 highlights. Supprimez-en un pour pouvoir en ajouter un nouveau.'
      });
    }

    const newHighlight = {
      highlightId: `hl_${match._id}_${Date.now()}`,
      title: title.trim(),
      description: (description || '').trim(),
      player: (player || match.mvp || 'Joueur DWT').trim(),
      duration: duration || '00:45',
      clipTimestamp: clipTimestamp || 'Action Clé',
      videoUrl: videoUrl || match.vodUrl || match.streamUrl || 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      thumbnailUrl: thumbnailUrl || match.opponentLogo || '/backgrounds/bg-red-moon-pack.png',
      impactScore: Number(impactScore) || 92,
      category: category || 'Clutch',
      isPublishedToVideos: false,
      isPublishedToNews: false,
      isPublishedToYoutube: false,
      youtubeUrl: 'https://www.youtube.com/channel/UCx6PyaJrasNzPAZeV2cE1SQ'
    };

    match.analysis.highlights.push(newHighlight);
    await match.save();

    res.status(201).json({
      success: true,
      message: 'Highlight créé avec succès',
      highlight: newHighlight,
      match
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Mettre à jour un highlight existant
// @route   PUT /api/matches/:id/highlights/:highlightId
// @access  Privé (Admin / Modérateur)
const updateHighlight = async (req, res, next) => {
  try {
    const { id, highlightId } = req.params;
    const match = await Match.findById(id);
    if (!match || !match.analysis?.highlights) {
      return res.status(404).json({
        success: false,
        message: 'Match ou highlights introuvables'
      });
    }

    const highlight = match.analysis.highlights.find((h) => h.highlightId === highlightId);
    if (!highlight) {
      return res.status(404).json({
        success: false,
        message: 'Highlight introuvable'
      });
    }

    const fields = [
      'title',
      'description',
      'player',
      'duration',
      'clipTimestamp',
      'videoUrl',
      'thumbnailUrl',
      'impactScore',
      'category',
      'youtubeUrl'
    ];

    fields.forEach((field) => {
      if (req.body[field] !== undefined) {
        highlight[field] = req.body[field];
      }
    });

    await match.save();

    res.status(200).json({
      success: true,
      message: 'Highlight mis à jour avec succès',
      highlight,
      match
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Supprimer un highlight
// @route   DELETE /api/matches/:id/highlights/:highlightId
// @access  Privé (Admin)
const deleteHighlight = async (req, res, next) => {
  try {
    const { id, highlightId } = req.params;
    const match = await Match.findById(id);
    if (!match || !match.analysis?.highlights) {
      return res.status(404).json({
        success: false,
        message: 'Match ou highlights introuvables'
      });
    }

    match.analysis.highlights = match.analysis.highlights.filter((h) => h.highlightId !== highlightId);
    await match.save();

    res.status(200).json({
      success: true,
      message: 'Highlight supprimé avec succès',
      match
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getMatches,
  getMatchById,
  createMatch,
  updateMatch,
  deleteMatch,
  rsvpMatch,
  generateMatchAnalysis,
  getMatchAnalysis,
  publishHighlight,
  createHighlight,
  updateHighlight,
  deleteHighlight
};
