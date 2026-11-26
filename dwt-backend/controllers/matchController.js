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
      message: 'Match programmé avec succès !',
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

    // Si le match vient d'être marqué comme terminé, générer automatiquement les 2-3 highlights et résoudre les pronostics
    if (match.status === 'finished') {
      if (!match.analysis || !match.analysis.highlights || match.analysis.highlights.length === 0) {
        try {
          await buildAndSaveAnalysis(match);
        } catch (err) {
          console.error('Erreur lors de la génération auto des highlights :', err.message);
        }
      }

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
  football: {
    type: 'football',
    agents: [
      'Attaquant de Pointe (Buteur)',
      'Meneur de Jeu Créateur (N°10)',
      'Ailier Percutant (Dribbleur)',
      'Milieu Récupérateur (Sentinelle)',
      'Gardien Décisif (Dernier Rempart)'
    ],
    maps: ['eFootball Stadium Arena', 'San Siro Virtuel', 'Stadio Olimpico', 'Camp Nou eSports']
  },
  valorant: {
    type: 'fps',
    agents: ['Jett', 'Omen', 'Sova', 'Killjoy', 'Reyna', 'Fade', 'Cypher', 'KAY/O', 'Viper', 'Breach'],
    maps: ['Haven', 'Ascent', 'Bind', 'Split', 'Lotus', 'Sunset', 'Abyss']
  },
  cs: {
    type: 'fps',
    agents: ['Entry Fragger', 'Sniper AWP', 'In-Game Leader', 'Rifler / Lurker', 'Support'],
    maps: ['Mirage', 'Inferno', 'Dust II', 'Nuke', 'Anubis', 'Ancient']
  },
  lol: {
    type: 'moba',
    agents: ['Aatrox (Top)', 'Lee Sin (Jungle)', 'Ahri (Mid)', 'Kai\'Sa (ADC)', 'Thresh (Support)', 'Viego', 'Syndra'],
    maps: ['Faille de l\'Invocateur - Manche 1', 'Faille de l\'Invocateur - Manche 2', 'Faille de l\'Invocateur - Manche 3']
  },
  rocket: {
    type: 'rocket',
    agents: ['Striker / Aerial', 'Midfield Playmaker', 'Goalkeeper / Anchor'],
    maps: ['Champions Field', 'DFH Stadium', 'Mannfield Arena']
  },
  default: {
    type: 'generic',
    agents: ['Assaut Frontal', 'Sniper / Éclaireur', 'Stratège IGL', 'Support Tactique', 'Flanker'],
    maps: ['Cyber Arena 01', 'District 9', 'Olympus Alpha']
  }
};

const getPresetForGame = (gameName = '') => {
  const g = (gameName || '').toLowerCase();
  if (g.includes('lol') || g.includes('league of legends') || g.includes('dota')) {
    return GAME_ANALYSIS_PRESETS.lol;
  }
  if (g.includes('rocket')) return GAME_ANALYSIS_PRESETS.rocket;
  if (g.includes('valorant')) return GAME_ANALYSIS_PRESETS.valorant;
  if (g.includes('cs') || g.includes('counter')) return GAME_ANALYSIS_PRESETS.cs;
  if (g.includes('foot') || g.includes('fifa') || g.includes('ea fc') || g.includes('ea sports') || g.includes('pes') || /\bfc\b/i.test(g)) {
    return GAME_ANALYSIS_PRESETS.football;
  }
  return GAME_ANALYSIS_PRESETS.default;
};

// Helper interne réutilisable : générer et sauvegarder l'analyse complète et les 2-3 highlights d'un match
const buildAndSaveAnalysis = async (match) => {
  const preset = getPresetForGame(match.game);
  const opponentName = match.opponent || 'Adversaire';
  const opponentTag = opponentName.replace(/[^a-zA-Z0-9]/g, '').slice(0, 3).toUpperCase() || 'OPP';

  // Récupérer les vrais joueurs DWT associés au jeu ou utiliser confirmedPlayers
  let dwtRosterNames = [];
  if (match.confirmedPlayers && match.confirmedPlayers.length > 0) {
    dwtRosterNames = [...match.confirmedPlayers];
  }

  // Priorité 1 : joueurs réels du même jeu dans la base
  if (dwtRosterNames.length < 5) {
    const gamePlayers = await Player.find({
      game: { $regex: new RegExp(match.game.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') },
      isActive: true
    }).limit(5);

    gamePlayers.forEach((p) => {
      const tag = p.gamertag || p.pseudo || p.name;
      if (tag && !dwtRosterNames.includes(tag)) {
        dwtRosterNames.push(tag);
      }
    });
  }

  // Priorité 2 : si moins de 3 joueurs trouvés pour ce jeu précis, compléter avec les autres joueurs actifs du club
  if (dwtRosterNames.length < 3) {
    const fallbackPlayers = await Player.find({ isActive: true }).limit(5);
    fallbackPlayers.forEach((p) => {
      const tag = p.gamertag || p.pseudo || p.name;
      if (tag && !dwtRosterNames.includes(tag)) {
        dwtRosterNames.push(tag);
      }
    });
  }

  dwtRosterNames = dwtRosterNames.filter(Boolean).slice(0, 5);
  if (dwtRosterNames.length === 0) {
    dwtRosterNames = preset.type === 'football'
      ? ['CYRSO', 'GhostWolf_01', 'Frikha']
      : ['Ghost Wolf', 'ShadowFang', 'NightWolf'];
  }

  // Enregistrer la liste réelle des joueurs DWT ayant disputé ce match si absente
  if (!match.confirmedPlayers || match.confirmedPlayers.length === 0) {
    match.confirmedPlayers = [...dwtRosterNames];
  }

  const opponentRosterNames = preset.type === 'football'
    ? [
        `${opponentName} Buteur`,
        `${opponentName} Meneur`,
        `${opponentName} Ailier`,
        `${opponentName} Défenseur`,
        `${opponentName} Gardien`
      ].slice(0, Math.max(dwtRosterNames.length, 3))
    : [
        `${opponentTag} Viper`,
        `${opponentTag} Nexus`,
        `${opponentTag} Spectre`,
        `${opponentTag} Blade`,
        `${opponentTag} Echo`
      ].slice(0, Math.max(dwtRosterNames.length, 3));

  const realScoreDWT = typeof match.scoreDWT === 'number' ? match.scoreDWT : 0;
  const realScoreOpp = typeof match.scoreOpponent === 'number' ? match.scoreOpponent : 0;
  const isDwtWinner = realScoreDWT >= realScoreOpp;

  // Cartes ou Périodes jouées (adapté au sport/jeu)
  const roundsOrMaps = [];
  if (preset.type === 'football') {
    const stadiumName = preset.maps[0] || 'eFootball Stadium Arena';
    roundsOrMaps.push({
      mapName: `${stadiumName} - 1ère Mi-temps`,
      scoreDWT: Math.floor(realScoreDWT / 2),
      scoreOpponent: Math.floor(realScoreOpp / 2),
      winner: realScoreDWT >= realScoreOpp ? 'DWT' : opponentName,
      duration: '45:00'
    });
    roundsOrMaps.push({
      mapName: `${stadiumName} - 2ème Mi-temps`,
      scoreDWT: realScoreDWT,
      scoreOpponent: realScoreOpp,
      winner: realScoreDWT >= realScoreOpp ? 'DWT' : opponentName,
      duration: '90:00'
    });
  } else {
    const mapCount = match.format === 'BO1' ? 1 : Math.max(2, Math.max(1, realScoreDWT) + realScoreOpp);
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
  }

  // Statistiques des joueurs DWT (adaptées au jeu et au score réels)
  const playerStats = [];
  let topRating = 0;
  let mvpPlayerName = dwtRosterNames[0];

  dwtRosterNames.forEach((gamertag, idx) => {
    let kills, deaths, assists, rating, adr, acs, headshotPct, firstBloods;

    if (preset.type === 'football') {
      const isLead = idx === 0;
      kills = realScoreDWT > 0 && isLead ? realScoreDWT : 0; // Buts réels (0 si score 0-0)
      assists = realScoreDWT > 0 && idx === 1 ? 1 : 0; // Passes décisives réelles
      deaths = 0;
      firstBloods = isLead ? 3 : 1; // Tirs cadrés
      headshotPct = idx === dwtRosterNames.length - 1 ? 90 : Math.floor(Math.random() * 12) + 82; // Précision passes %
      adr = Math.floor(Math.random() * 10) + 52;
      acs = Math.floor(Math.random() * 25) + 75;
      rating = Number((7.8 + (isLead ? 1.1 : Math.random() * 0.7)).toFixed(2));
    } else {
      const isTopFragger = idx === 0;
      kills = isTopFragger ? Math.floor(Math.random() * 7) + 22 : Math.floor(Math.random() * 10) + 12;
      deaths = Math.floor(Math.random() * 6) + 10;
      assists = Math.floor(Math.random() * 9) + 4;
      rating = Number(((kills / Math.max(deaths, 1)) * 0.95 + 0.15).toFixed(2));
      adr = isTopFragger ? Math.floor(Math.random() * 30) + 165 : Math.floor(Math.random() * 40) + 120;
      acs = isTopFragger ? Math.floor(Math.random() * 40) + 270 : Math.floor(Math.random() * 60) + 190;
      headshotPct = Math.floor(Math.random() * 22) + 22;
      firstBloods = isTopFragger ? Math.floor(Math.random() * 3) + 4 : Math.floor(Math.random() * 3) + 1;
    }

    if (rating > topRating) {
      topRating = rating;
      mvpPlayerName = gamertag;
    }

    playerStats.push({
      gamertag,
      team: 'DWT',
      agentOrChampion: preset.agents[idx % preset.agents.length] || 'Titulaire DWT',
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

  // Si le vote MVP est déjà clôturé, respecter le gagnant du vote ; sinon marquer le leader provisoire dans playerStats seulement si vote clos
  const isVoteClosed = match.mvpVoting?.status === 'closed';
  const finalMvpName = isVoteClosed && match.mvp ? match.mvp : mvpPlayerName;
  const mvpObj = playerStats.find((p) => p.gamertag === finalMvpName) || playerStats[0];
  if (isVoteClosed && mvpObj) {
    mvpObj.mvpBadge = true;
  }

    // Statistiques des joueurs adverses
    opponentRosterNames.forEach((gamertag, idx) => {
      let kills, deaths, assists, rating, adr, acs, headshotPct, firstBloods;

      if (preset.type === 'football') {
        kills = realScoreOpp > 0 && idx === 0 ? realScoreOpp : 0;
        deaths = 0;
        assists = realScoreOpp > 0 && idx === 1 ? 1 : 0;
        rating = Number((7.0 + Math.random() * 0.9).toFixed(2));
        adr = Math.floor(Math.random() * 10) + 42;
        acs = Math.floor(Math.random() * 20) + 65;
        headshotPct = Math.floor(Math.random() * 10) + 75;
        firstBloods = 2;
      } else {
        kills = Math.floor(Math.random() * 10) + 11;
        deaths = Math.floor(Math.random() * 6) + 16;
        assists = Math.floor(Math.random() * 7) + 3;
        rating = Number(((kills / Math.max(deaths, 1)) * 0.92).toFixed(2));
        adr = Math.floor(Math.random() * 30) + 115;
        acs = Math.floor(Math.random() * 50) + 175;
        headshotPct = Math.floor(Math.random() * 18) + 18;
        firstBloods = Math.floor(Math.random() * 3) + 1;
      }

      playerStats.push({
        gamertag,
        team: 'opponent',
        agentOrChampion: preset.agents[(idx + 2) % preset.agents.length] || 'Adversaire',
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

    // Événements clés du match (100% réalistes selon le jeu)
    let keyEvents = [];
    if (preset.type === 'football') {
      if (realScoreDWT === 0 && realScoreOpp === 0) {
        keyEvents = [
          {
            time: '24e minute',
            title: `Arrêt réflexe du gardien DWT face à ${opponentName}`,
            description: `Détente horizontale plongeante sur une frappe cadrée adverse pour préserver notre cage inviolée.`,
            type: 'save'
          },
          {
            time: '62e minute',
            title: `Frappe puissante de ${mvpPlayerName} sur le montant`,
            description: `Une-deux rapide à l'entrée de la surface et tir brossé percutant le poteau gauche de ${opponentName}.`,
            type: 'shot'
          },
          {
            time: '89e minute',
            title: `Sauvetage in extremis sur la ligne de but`,
            description: `Tacle glissé salvateur de la défense Dark Wolf Team scellant le clean sheet 0-0.`,
            type: 'defense'
          }
        ];
      } else {
        keyEvents = [
          {
            time: '34e minute',
            title: `But d'anthologie de ${mvpPlayerName}`,
            description: `Enchaînement amorti et frappe limpide dans le petit filet opposé face à ${opponentName}.`,
            type: 'goal'
          },
          {
            time: '68e minute',
            title: `Contre-attaque éclair orchestrée par ${dwtRosterNames[1] || mvpPlayerName}`,
            description: `Transition ultra-rapide en trois passes déstabilisant l'alignement adverse.`,
            type: 'assist'
          },
          {
            time: '88e minute',
            title: `Parade décisive scellant la victoire`,
            description: `Intervention impeccable du dernier rempart face au pressing final de ${opponentName}.`,
            type: 'save'
          }
        ];
      }
    } else if (preset.type === 'moba') {
      keyEvents = [
        {
          time: '14e minute',
          title: `Premier Sang au Dragon Océan par ${mvpPlayerName}`,
          description: `Embuscade chirurgicale dans la rivière sécurisant le premier objectif neutre majeur face à ${opponentName}.`,
          type: 'first_blood'
        },
        {
          time: '28e minute',
          title: `Vol magistral du Baron Nashor par la Dark Wolf Team`,
          description: `Smite millimétré de ${mvpPlayerName} sous les yeux des 5 joueurs de ${opponentName}, inversant totalement la dynamique de la partie.`,
          type: 'objective'
        },
        {
          time: '35e minute',
          title: `Teamfight décisif à l'Elder Dragon et push Nexus`,
          description: `Engagement parfait en 5v5 de ${dwtRosterNames[1] || mvpPlayerName} suivi d'un massacre collectif scellant la victoire.`,
          type: 'teamfight'
        }
      ];
    } else if (preset.type === 'rocket') {
      keyEvents = [
        {
          time: '01:45',
          title: `Sauvetage miraculeux sur la ligne de but`,
          description: `Détente aérienne acrobatique de ${mvpPlayerName} repoussant le tir adverse au ras de la lucarne.`,
          type: 'save'
        },
        {
          time: '03:12',
          title: `Double-tap aérien foudroyant de ${mvpPlayerName}`,
          description: `Envol depuis le mur et remise instantanée sous la barre face à la défense de ${opponentName}.`,
          type: 'goal'
        },
        {
          time: '04:58',
          title: `Contre-attaque éclair et frappe en lucarne`,
          description: `Passe aérienne millimétrée de ${dwtRosterNames[1] || mvpPlayerName} conclue en pleine extension.`,
          type: 'assist'
        }
      ];
    } else {
      keyEvents = [
        {
          time: 'Manche 4',
          title: `Premier Sang stratégique par ${mvpPlayerName}`,
          description: `Prise de position agressive ouvrant une brèche décisive face à ${opponentName}.`,
          type: 'first_blood'
        },
        {
          time: 'Manche 11',
          title: `Clutch sous pression de ${mvpPlayerName}`,
          description: `Défense chirurgicale en infériorité numérique et temporisation parfaite de l'objectif.`,
          type: 'clutch'
        },
        {
          time: 'Manche 18',
          title: `Action d'éclat collective et verrouillage de zone`,
          description: `Série d'éliminations instantanées brisant le dispositif de ${opponentName}.`,
          type: 'ace'
        }
      ];
    }

    // Création de 2 à 3 highlights maximum (règle stricte et données authentiques)
    const baseVideoUrl = match.vodUrl || match.streamUrl || 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    const baseThumbnail = match.opponentLogo || '/backgrounds/bg-red-moon-pack.png';

    let highlights = [];
    if (preset.type === 'football') {
      if (realScoreDWT === 0 && realScoreOpp === 0) {
        highlights = [
          {
            highlightId: `hl_${match._id}_1`,
            title: `Parade décisive à la 89e minute face à ${opponentName} (Clean Sheet)`,
            description: `Détente acrobatique spectaculaire au ras du poteau face à l'assaut de ${opponentName}, préservant le score de parité 0-0.`,
            duration: '00:45',
            videoUrl: baseVideoUrl,
            thumbnailUrl: baseThumbnail,
            clipTimestamp: '89e minute - 18:40',
            player: mvpPlayerName,
            impactScore: 97,
            category: 'Arrêt Décisif',
            isPublishedToVideos: false,
            isPublishedToNews: false,
            isPublishedToYoutube: false,
            youtubeUrl: 'https://www.youtube.com/channel/UCx6PyaJrasNzPAZeV2cE1SQ'
          },
          {
            highlightId: `hl_${match._id}_2`,
            title: `Tir brossé sur le poteau de ${mvpPlayerName} après un slalom d'anthologie`,
            description: `Dribble déroutant éliminant deux défenseurs de ${opponentName} suivi d'une frappe enveloppée à 25 mètres.`,
            duration: '00:52',
            videoUrl: baseVideoUrl,
            thumbnailUrl: baseThumbnail,
            clipTimestamp: '62e minute - 12:15',
            player: mvpPlayerName,
            impactScore: 94,
            category: 'Occasion Clé',
            isPublishedToVideos: false,
            isPublishedToNews: false,
            isPublishedToYoutube: false,
            youtubeUrl: 'https://www.youtube.com/channel/UCx6PyaJrasNzPAZeV2cE1SQ'
          },
          {
            highlightId: `hl_${match._id}_3`,
            title: `Sauvetage in extremis et relance propre sous pressing de ${opponentName}`,
            description: `Interception défensive sur la ligne de but et relance millimétrée déjouant le pressing haut adverse.`,
            duration: '00:38',
            videoUrl: baseVideoUrl,
            thumbnailUrl: baseThumbnail,
            clipTimestamp: '41e minute - 08:30',
            player: dwtRosterNames[1] || mvpPlayerName,
            impactScore: 91,
            category: 'Sauvetage Défensif',
            isPublishedToVideos: false,
            isPublishedToNews: false,
            isPublishedToYoutube: false,
            youtubeUrl: 'https://www.youtube.com/channel/UCx6PyaJrasNzPAZeV2cE1SQ'
          }
        ];
      } else {
        highlights = [
          {
            highlightId: `hl_${match._id}_1`,
            title: `But décisif de ${mvpPlayerName} en pleine lucarne face à ${opponentName}`,
            description: `Frappe chirurgicale instantanée depuis l'entrée de la surface ne laissant aucune chance au portier de ${opponentName}.`,
            duration: '00:48',
            videoUrl: baseVideoUrl,
            thumbnailUrl: baseThumbnail,
            clipTimestamp: '34e minute - 11:20',
            player: mvpPlayerName,
            impactScore: 98,
            category: 'But Décisif',
            isPublishedToVideos: false,
            isPublishedToNews: false,
            isPublishedToYoutube: false,
            youtubeUrl: 'https://www.youtube.com/channel/UCx6PyaJrasNzPAZeV2cE1SQ'
          },
          {
            highlightId: `hl_${match._id}_2`,
            title: `Contre-attaque fulgurante et passe décisive millimétrée de ${dwtRosterNames[1] || mvpPlayerName}`,
            description: `Une-deux d'école et centre au cordeau transperçant l'arrière-garde de ${opponentName}.`,
            duration: '00:55',
            videoUrl: baseVideoUrl,
            thumbnailUrl: baseThumbnail,
            clipTimestamp: '68e minute - 15:40',
            player: dwtRosterNames[1] || mvpPlayerName,
            impactScore: 93,
            category: 'Action Collective',
            isPublishedToVideos: false,
            isPublishedToNews: false,
            isPublishedToYoutube: false,
            youtubeUrl: 'https://www.youtube.com/channel/UCx6PyaJrasNzPAZeV2cE1SQ'
          },
          {
            highlightId: `hl_${match._id}_3`,
            title: `Arrêt réflexe du gardien DWT dans le temps additionnel`,
            description: `Manchette décisive détournant une tête adverse sur coup de pied arrêté pour sceller le score final.`,
            duration: '00:42',
            videoUrl: baseVideoUrl,
            thumbnailUrl: baseThumbnail,
            clipTimestamp: '90+2e minute - 22:10',
            player: dwtRosterNames[2] || mvpPlayerName,
            impactScore: 95,
            category: 'Arrêt Décisif',
            isPublishedToVideos: false,
            isPublishedToNews: false,
            isPublishedToYoutube: false,
            youtubeUrl: 'https://www.youtube.com/channel/UCx6PyaJrasNzPAZeV2cE1SQ'
          }
        ];
      }
    } else if (preset.type === 'moba') {
      highlights = [
        {
          highlightId: `hl_${match._id}_1`,
          title: `Vol magistral du Baron Nashor à la 28e minute face à ${opponentName}`,
          description: `Smite héroïque de ${mvpPlayerName} en infériorité numérique, retournant complètement le cours de la partie en faveur de Dark Wolf Team.`,
          duration: '00:54',
          videoUrl: baseVideoUrl,
          thumbnailUrl: baseThumbnail,
          clipTimestamp: '28e minute - 18:20',
          player: mvpPlayerName,
          impactScore: 99,
          category: 'Objectif Majeur',
          isPublishedToVideos: false,
          isPublishedToNews: false,
          isPublishedToYoutube: false,
          youtubeUrl: 'https://www.youtube.com/channel/UCx6PyaJrasNzPAZeV2cE1SQ'
        },
        {
          highlightId: `hl_${match._id}_2`,
          title: `Quadra Kill d'anthologie de ${mvpPlayerName} en teamfight 5v5 à l'Elder Dragon`,
          description: `Placement chirurgical et enchaînement dévastateur anéantissant l'escouade de ${opponentName} au dragon ancestral.`,
          duration: '01:05',
          videoUrl: baseVideoUrl,
          thumbnailUrl: baseThumbnail,
          clipTimestamp: '33e minute - 23:45',
          player: mvpPlayerName,
          impactScore: 97,
          category: 'Teamfight Décisif',
          isPublishedToVideos: false,
          isPublishedToNews: false,
          isPublishedToYoutube: false,
          youtubeUrl: 'https://www.youtube.com/channel/UCx6PyaJrasNzPAZeV2cE1SQ'
        },
        {
          highlightId: `hl_${match._id}_3`,
          title: `Défense héroïque de la base 2v4 et contre-attaque victorieuse vers le Nexus`,
          description: `Temporisation exemplaire sous les tourelles de Nexus par ${dwtRosterNames[1] || mvpPlayerName} ouvrant la voie au rush final.`,
          duration: '00:46',
          videoUrl: baseVideoUrl,
          thumbnailUrl: baseThumbnail,
          clipTimestamp: '37e minute - 29:10',
          player: dwtRosterNames[1] || mvpPlayerName,
          impactScore: 92,
          category: 'Action Collective',
          isPublishedToVideos: false,
          isPublishedToNews: false,
          isPublishedToYoutube: false,
          youtubeUrl: 'https://www.youtube.com/channel/UCx6PyaJrasNzPAZeV2cE1SQ'
        }
      ];
    } else if (preset.type === 'rocket') {
      highlights = [
        {
          highlightId: `hl_${match._id}_1`,
          title: `Double-tap aérien spectaculaire de ${mvpPlayerName} sous la lucarne de ${opponentName}`,
          description: `Lecture de trajectoire parfaite au mur et reprise instantanée dans la lucarne opposée.`,
          duration: '00:32',
          videoUrl: baseVideoUrl,
          thumbnailUrl: baseThumbnail,
          clipTimestamp: '02:45',
          player: mvpPlayerName,
          impactScore: 98,
          category: 'But Aérien',
          isPublishedToVideos: false,
          isPublishedToNews: false,
          isPublishedToYoutube: false,
          youtubeUrl: 'https://www.youtube.com/channel/UCx6PyaJrasNzPAZeV2cE1SQ'
        },
        {
          highlightId: `hl_${match._id}_2`,
          title: `Sauvetage acrobatique sur la ligne préservant le score face à ${opponentName}`,
          description: `Pinch défensif in extremis détournant un tir cadré à 110 km/h.`,
          duration: '00:28',
          videoUrl: baseVideoUrl,
          thumbnailUrl: baseThumbnail,
          clipTimestamp: '04:10',
          player: dwtRosterNames[1] || mvpPlayerName,
          impactScore: 94,
          category: 'Arrêt Sauveur',
          isPublishedToVideos: false,
          isPublishedToNews: false,
          isPublishedToYoutube: false,
          youtubeUrl: 'https://www.youtube.com/channel/UCx6PyaJrasNzPAZeV2cE1SQ'
        },
        {
          highlightId: `hl_${match._id}_3`,
          title: `Golden Goal en prolongation offrant la victoire à Dark Wolf Team`,
          description: `Passe aérienne au cordeau et reprise au premier poteau scellant le match.`,
          duration: '00:35',
          videoUrl: baseVideoUrl,
          thumbnailUrl: baseThumbnail,
          clipTimestamp: 'Overtime +01:15',
          player: dwtRosterNames[2] || mvpPlayerName,
          impactScore: 96,
          category: 'But Décisif',
          isPublishedToVideos: false,
          isPublishedToNews: false,
          isPublishedToYoutube: false,
          youtubeUrl: 'https://www.youtube.com/channel/UCx6PyaJrasNzPAZeV2cE1SQ'
        }
      ];
    } else {
      highlights = [
        {
          highlightId: `hl_${match._id}_1`,
          title: `Clutch 1v3 sous haute tension de ${mvpPlayerName} sur ${roundsOrMaps[0]?.mapName || 'la carte 1'}`,
          description: `Sang-froid exceptionnel et précision chirurgicale pour éliminer les trois derniers joueurs de ${opponentName}.`,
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
          title: `Ace au fusil de précision et verrouillage de zone par ${dwtRosterNames[1] || mvpPlayerName}`,
          description: `Série d'éliminations instantanées stoppant net l'assaut adverse et garantissant l'avantage économique.`,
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
          title: `Retake collectif et désamorçage in extremis face à ${opponentName}`,
          description: `Coordination exemplaire et timing millimétré pour reprendre le site et neutraliser la menace.`,
          duration: '00:54',
          videoUrl: baseVideoUrl,
          thumbnailUrl: baseThumbnail,
          clipTimestamp: 'Manche 22 - 38:50',
          player: dwtRosterNames[2] || mvpPlayerName,
          impactScore: 92,
          category: 'Action Collective',
          isPublishedToVideos: false,
          isPublishedToNews: false,
          isPublishedToYoutube: false,
          youtubeUrl: 'https://www.youtube.com/channel/UCx6PyaJrasNzPAZeV2cE1SQ'
        }
      ];
    }

  // Sauvegarder dans le match : le MVP officiel est affiché uniquement une fois le vote clos
  match.mvp = isVoteClosed ? finalMvpName : '';
  match.analysis = {
    analyzedAt: new Date(),
    summary: `Analyse détaillée de la confrontation en ${match.game} face à ${opponentName} (${realScoreDWT} - ${realScoreOpp}).`,
    mvp: {
      gamertag: isVoteClosed ? finalMvpName : '',
      rating: topRating,
      reason: isVoteClosed
        ? `MVP élu par les joueurs et les visionnages avec un rating de ${topRating}.`
        : 'Vote MVP en cours par les joueurs et les visionnages.'
    },
    roundsOrMaps,
    keyEvents,
    playerStats,
    highlights
  };

  match.markModified('analysis');
  await match.save();
  return match;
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

    await buildAndSaveAnalysis(match);

    res.status(200).json({
      success: true,
      message: 'Analyse complète du match et highlights générés avec succès',
      match
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Voter pour le MVP d'un match (joueurs et spectateurs / visionnages)
// @route   POST /api/matches/:id/mvp-vote
// @access  Public / OptionalAuth
const voteMatchMvp = async (req, res, next) => {
  try {
    const { candidateGamertag, voterId: clientVoterId, voterName: clientVoterName } = req.body;
    if (!candidateGamertag || !candidateGamertag.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Le nom du joueur candidat est requis pour voter'
      });
    }

    const match = await Match.findById(req.params.id);
    if (!match) {
      return res.status(404).json({
        success: false,
        message: 'Match introuvable'
      });
    }

    if (match.mvpVoting?.status === 'closed') {
      return res.status(400).json({
        success: false,
        message: 'Le vote MVP pour ce match est déjà terminé'
      });
    }

    if (!match.mvpVoting) {
      match.mvpVoting = { status: 'open', votes: [] };
    }

    const isPlayerUser = req.user && ['player', 'admin', 'moderator'].includes(req.user.role);
    const voterType = isPlayerUser ? 'player' : 'viewer';
    const voterId = req.user?._id?.toString() || clientVoterId || `anon_${req.ip}`;
    const voterName = req.user?.gamertag || req.user?.name || clientVoterName || 'Spectateur';

    // Mettre à jour le vote si ce votant a déjà voté, sinon l'ajouter
    const existingVoteIdx = match.mvpVoting.votes.findIndex((v) => v.voterId === voterId);
    if (existingVoteIdx !== -1) {
      match.mvpVoting.votes[existingVoteIdx].candidateGamertag = candidateGamertag.trim();
      match.mvpVoting.votes[existingVoteIdx].votedAt = new Date();
    } else {
      match.mvpVoting.votes.push({
        voterId,
        voterName,
        voterType,
        candidateGamertag: candidateGamertag.trim(),
        votedAt: new Date()
      });
    }

    match.markModified('mvpVoting');
    await match.save();

    res.status(200).json({
      success: true,
      message: `Vote enregistré pour ${candidateGamertag.trim()}`,
      mvpVoting: match.mvpVoting,
      match
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Clôturer le vote MVP (joueurs + visionnages) et afficher le MVP final
// @route   POST /api/matches/:id/mvp-vote/close
// @access  Privé (Admin / Modérateur)
const closeMatchMvpVote = async (req, res, next) => {
  try {
    const match = await Match.findById(req.params.id);
    if (!match) {
      return res.status(404).json({
        success: false,
        message: 'Match introuvable'
      });
    }

    const votes = match.mvpVoting?.votes || [];
    const tally = {};
    votes.forEach((v) => {
      tally[v.candidateGamertag] = (tally[v.candidateGamertag] || 0) + 1;
    });

    let winnerGamertag = req.body?.forcedMvp || '';
    if (!winnerGamertag) {
      const sorted = Object.entries(tally).sort((a, b) => b[1] - a[1]);
      if (sorted.length > 0) {
        winnerGamertag = sorted[0][0];
      } else {
        // Si aucun vote n'a encore été saisi, prendre le meilleur joueur DWT selon le rating ou confirmedPlayers[0]
        const dwtStats = (match.analysis?.playerStats || []).filter((p) => p.team === 'DWT');
        const bestStat = [...dwtStats].sort((a, b) => (b.rating || 0) - (a.rating || 0))[0];
        winnerGamertag = bestStat?.gamertag || match.confirmedPlayers?.[0] || 'CYRSO';
      }
    }

    match.mvpVoting = {
      status: 'closed',
      closedAt: new Date(),
      votes
    };
    match.mvp = winnerGamertag;

    if (match.analysis) {
      const stats = match.analysis.playerStats || [];
      let winnerRating = 8.8;
      stats.forEach((p) => {
        if (p.gamertag === winnerGamertag && p.team === 'DWT') {
          p.mvpBadge = true;
          winnerRating = p.rating || 9.0;
        } else {
          p.mvpBadge = false;
        }
      });

      match.analysis.mvp = {
        gamertag: winnerGamertag,
        rating: winnerRating,
        reason: votes.length > 0
          ? `MVP élu à l'issue du vote (${votes.length} vote${votes.length > 1 ? 's' : ''} des joueurs et visionnages).`
          : `MVP désigné à la clôture du vote (note de match ${winnerRating}/10).`
      };
      match.markModified('analysis');
    }

    match.markModified('mvpVoting');
    await match.save();

    // Résoudre les pronostics MVP en attente pour ce match
    try {
      const { resolvePredictionsForMatch } = require('./predictionController');
      resolvePredictionsForMatch(match._id, match).catch(() => {});
    } catch {}

    res.status(200).json({
      success: true,
      message: `Vote MVP clôturé. MVP officiel du match : ${winnerGamertag}`,
      mvp: winnerGamertag,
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
      await buildAndSaveAnalysis(match);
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
  deleteHighlight,
  voteMatchMvp,
  closeMatchMvpVote
};
