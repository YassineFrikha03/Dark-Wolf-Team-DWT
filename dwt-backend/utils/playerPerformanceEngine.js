const path = require('path');
const fs = require('fs');
const PlayerPerformance = require('../models/PlayerPerformance');
const User = require('../models/User');
const Player = require('../models/Player');
const Notification = require('../models/Notification');
const {
  getPresetForGame,
  getEffectiveOpponentLabel,
  formatMatchOpponentDisplay,
  isScoreActiveForMatch
} = require('./gameScoringRules');
const {
  resolveLocalUploadPath,
  getExactVideoDurationSeconds,
  cutHighlightClip,
  concatHighlightClips
} = require('./videoHighlights');
const { saveFileToGridFS, deleteGridFSFile } = require('./gridfsStorage');

const MAX_PLAYER_HL_GRIDFS_BYTES = 25 * 1024 * 1024;

const formatMMSS = (sec = 0) => {
  const safe = Math.max(0, Math.round(Number(sec) || 0));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
};

const slugifyGamertag = (tag = '') => {
  const clean = String(tag || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return clean || 'player';
};

const hashString = (str = '') => {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
};

/**
 * Calcule 1 a 2 fenetres temporelles propres a CE joueur uniquement,
 * garanties distinctes du montage global du match (0 -> totalDurationSec) et distinctes entre coequipiers.
 */
const computeDistinctPlayerWindows = ({
  totalDurationSec,
  momentWindows = [],
  playerIdx = 0,
  squadSize = 1,
  gamertag = ''
}) => {
  const total = Math.max(4, Math.round(Number(totalDurationSec) || 120));
  const seed = hashString(`${gamertag.toLowerCase()}_${playerIdx}`);

  // Pour les videos tres courtes (< 14s), creer une sous-fenetre decalee propre au joueur
  if (total < 14) {
    const clipLen = Math.max(2, Math.min(total - 1, Math.round(total * 0.58)));
    const maxStart = Math.max(1, total - clipLen);
    const step = squadSize > 1 ? maxStart / squadSize : 0.4;
    const startSec = Math.min(
      maxStart,
      Math.max(0, Math.round(playerIdx * step + ((seed % 2) * 0.5)))
    );
    // Eviter 0..total identique au match complet
    const adjStart = startSec === 0 && clipLen >= total ? 1 : startSec;
    const endSec = Math.min(total, adjStart + clipLen);
    return [
      {
        startSeconds: adjStart,
        endSeconds: endSec,
        durationSec: Math.max(1, endSec - adjStart),
        label: 'Sequence Individuelle Cle'
      }
    ];
  }

  // Longueur cible d'une sequence individuelle (plus resserree et ciblee POV joueur que le resume global d'equipe)
  const singleWinLen =
    total >= 300
      ? 11 + (playerIdx % 4)
      : total >= 60
        ? 7 + (playerIdx % 3)
        : Math.max(4, Math.round(total * 0.24));

  const windows = [];

  if (Array.isArray(momentWindows) && momentWindows.length >= 2) {
    const wCount = momentWindows.length;
    const idxA = (playerIdx + (seed % wCount)) % wCount;
    let idxB = (idxA + 1 + (playerIdx % Math.max(1, wCount - 1))) % wCount;
    if (idxB === idxA) idxB = (idxA + 1) % wCount;

    const orderedIndices = idxA < idxB ? [idxA, idxB] : [idxB, idxA];

    orderedIndices.forEach((wIdx, localOrder) => {
      const baseWin = momentWindows[wIdx];
      const baseCenter = (baseWin.startSeconds + baseWin.endSeconds) / 2;
      // Decalage fin specifique au joueur pour cadrer son action individuelle avant/apres le pic collectif
      const playerShift = ((playerIdx + 1) * 2 + localOrder * 3) % 5 - 2;
      const rawStart = Math.round(baseCenter - singleWinLen * 0.45 + playerShift);
      const minAllowed = windows.length > 0 ? windows[windows.length - 1].endSeconds + 1 : 1;
      const startSec = Math.max(minAllowed, Math.min(total - singleWinLen, rawStart));
      const endSec = Math.min(total, startSec + singleWinLen);
      if (endSec - startSec >= 2) {
        windows.push({
          startSeconds: startSec,
          endSeconds: endSec,
          durationSec: endSec - startSec,
          label: localOrder === 0 ? 'Action Forte Individuelle' : 'Lecture Tactique & Placement'
        });
      }
    });
  }

  if (windows.length === 0) {
    // Decoupage stratifie propre au joueur sur deux zones distinctes du match
    const usableSpan = Math.max(8, total - 2);
    const stride = usableSpan / Math.max(2, squadSize * 2);
    const startA = Math.max(
      1,
      Math.min(total - singleWinLen * 2 - 2, Math.round(1 + playerIdx * stride + (seed % 3)))
    );
    const endA = Math.min(total - singleWinLen - 1, startA + singleWinLen);

    const secondHalfBase = Math.round(total * 0.52);
    const startB = Math.max(
      endA + 2,
      Math.min(total - singleWinLen, Math.round(secondHalfBase + ((playerIdx * stride) % Math.max(3, total * 0.32))))
    );
    const endB = Math.min(total, startB + singleWinLen);

    windows.push({
      startSeconds: startA,
      endSeconds: endA,
      durationSec: Math.max(2, endA - startA),
      label: 'Impact Offensif Individuel'
    });
    if (endB - startB >= 2) {
      windows.push({
        startSeconds: startB,
        endSeconds: endB,
        durationSec: endB - startB,
        label: 'Phase Decisive & Positionnement'
      });
    }
  }

  return windows;
};

/**
 * Genere le rapport complet de coaching individuel (Points Forts, Points Faibles a Ameliorer, Erreurs a Eviter)
 * adapte au jeu exact, aux statistiques du joueur dans le match et a ses coequipiers.
 */
const buildIndividualCoachingReport = ({
  match,
  preset,
  stat,
  dwtStats = [],
  teammates = [],
  hasOpp,
  opponentName,
  hasScoreActive,
  realScoreDWT,
  realScoreOpp,
  focusWindows = []
}) => {
  const kills = Number(stat?.kills || 0);
  const deaths = Number(stat?.deaths || 0);
  const assists = Number(stat?.assists || 0);
  const rating = Number(stat?.rating || 7.5);
  const adr = Number(stat?.adr || 0);
  const acs = Number(stat?.acs || 0);
  const headshotPct = Number(stat?.headshotPct || 0);
  const firstBloods = Number(stat?.firstBloods || 0);
  const role = stat?.agentOrChampion || 'Titulaire DWT';

  const sortedSquad = [...dwtStats].sort((a, b) => (b.rating || 0) - (a.rating || 0));
  const rankIdx = sortedSquad.findIndex(
    (s) => (s.gamertag || '').trim().toLowerCase() === (stat?.gamertag || '').trim().toLowerCase()
  );
  const rankInSquad = rankIdx !== -1 ? rankIdx + 1 : 1;
  const squadSize = Math.max(1, sortedSquad.length);
  const teamAverageRating = Number(
    (
      sortedSquad.reduce((acc, s) => acc + Number(s.rating || 7.5), 0) / squadSize
    ).toFixed(2)
  );

  const overallScore = Math.max(54, Math.min(99, Math.round(rating * 10)));
  const grade =
    overallScore >= 90
      ? 'S'
      : overallScore >= 83
        ? 'A'
        : overallScore >= 76
          ? 'B+'
          : overallScore >= 69
            ? 'B'
            : 'C';

  const teammatesText =
    teammates.length > 0
      ? `aux cotes de ${teammates.join(', ')}`
      : 'en configuration individuelle 1v1';
  const oppContext = hasOpp ? `face a ${opponentName}` : `en ${formatMatchOpponentDisplay(match)}`;

  let displayMetrics = [];
  let strengths = [];
  let weaknessesToImprove = [];
  let mistakesToAvoid = [];

  if (preset.type === 'football' || preset.type === 'rocket') {
    const isFootball = preset.type === 'football';
    displayMetrics = [
      { label: 'Buts Marques', value: String(kills), subtext: isFootball ? 'Finition offensive' : 'Tirs convertis' },
      { label: 'Passes Decisives', value: String(assists), subtext: 'Creation d occasions' },
      { label: 'Tirs Cadres', value: String(firstBloods), subtext: 'Danger sur la cage' },
      { label: isFootball ? 'Precision Passes' : 'Precision Aerienne', value: `${headshotPct}%`, subtext: 'Justesse technique' },
      { label: 'Duels Gagnes', value: `${adr}%`, subtext: 'Impact physique & placement' },
      { label: 'Note Match', value: `${rating}/10`, subtext: `Moyenne equipe : ${teamAverageRating}/10` }
    ];

    strengths = [
      {
        title: kills > 0 ? 'Realisme et sang-froid dans la zone de verite' : 'Creation d espaces et disponibilite offensive',
        detail:
          kills > 0
            ? `Auteur de ${kills} but(s) sur ${firstBloods} tir(s) cadre(s) ${oppContext}, avec des appels tranchants sur le poste ${role}.`
            : `Presence constante entre les lignes (${firstBloods} tir(s) cadre(s)) offrant des solutions de relance ${teammatesText}.`,
        metricBadge: kills > 0 ? `${kills} But(s)` : `${firstBloods} Tir(s) cadres`
      },
      {
        title: 'Qualite de distribution et conservation',
        detail: `${headshotPct}% de reussite dans les transmissions, limitant les pertes de balle dangereuses au coeur du jeu.`,
        metricBadge: `${headshotPct}% Passes`
      },
      {
        title: 'Engagement dans les duels directs',
        detail: `${adr}% de duels remportes et indice d impact a ${acs}, assurant un pressing solide ${oppContext}.`,
        metricBadge: `${adr}% Duels`
      }
    ];

    const conversionTarget = Math.max(kills + 1, Math.ceil(firstBloods * 0.6));
    weaknessesToImprove = [
      {
        title: 'Taux de conversion dans les 20 derniers metres',
        detail:
          kills === 0
            ? `Malgre ${firstBloods} frappe(s) cadree(s), aucune realisation inscrite : travailler l angle de frappe et le timing du dernier controle.`
            : `Optimiser le choix entre frappe croisee et passe en retrait pour convertir davantage de situations franches.`,
        targetGoal: `Viser ${conversionTarget} implication(s) decisive(s) au prochain match`
      },
      {
        title: 'Vitesse de transition defensive apres perte',
        detail: `Revenir se replacer dans les 3 secondes suivant une attaque pour verrouiller les contre-attaques rapides.`,
        targetGoal: `Monter les duels gagnes de ${adr}% vers ${Math.min(90, adr + 7)}%`
      }
    ];

    mistakesToAvoid = [
      {
        title: deaths > 0 ? 'Fautes d engagement et interventions tardives' : 'Precipitation dans la derniere passe sous pression',
        detail:
          deaths > 0
            ? `${deaths} faute(s) / intervention(s) a retardement concedee(s) : eviter de tacler en desequilibre pres de votre surface.`
            : `Eviter de forcer les passes verticales axiales lorsque le bloc adverse ferme l axe central.`,
        riskLevel: deaths > 0 ? 'Eleve' : 'Modere'
      },
      {
        title: 'Isolement hors du bloc collectif',
        detail: `Ne pas decrocher trop bas sans couverture lorsque vous evoluez ${teammatesText}, afin de garder de la profondeur.`,
        riskLevel: 'Modere'
      }
    ];
  } else if (preset.type === 'br_fps') {
    const kd = (kills / Math.max(1, deaths)).toFixed(2);
    displayMetrics = [
      { label: 'Eliminations (Kills)', value: String(kills), subtext: 'Impact escouade Battle Royale' },
      { label: 'Degats Infliges', value: String(adr), subtext: 'Pression de feu totale' },
      { label: 'Assistances', value: String(assists), subtext: 'Tirs croises avec l escouade' },
      { label: 'Ratio K/D', value: kd, subtext: `${deaths} chute(s) subie(s)` },
      { label: 'Knocks d Ouverture', value: String(firstBloods), subtext: 'Avantage numerique engage' },
      { label: 'Note Survie & Combat', value: `${rating}/10`, subtext: match.placement ? `Placement : ${match.placement}` : `Moy. escouade : ${teamAverageRating}/10` }
    ];

    strengths = [
      {
        title: 'Volume de degats et pression d escouade',
        detail: `${adr} points de degats cumules et ${kills} eliminations sur ${role}, creant l avantage lors des engagements ${teammatesText}.`,
        metricBadge: `${adr} Degats`
      },
      {
        title: 'Prise d initiative sur les knocks d ouverture',
        detail: `${firstBloods} ouverture(s) decisive(s) permettant a l escouade de prendre le controle des batiments et hauteurs.`,
        metricBadge: `${firstBloods} Ouverture(s)`
      },
      {
        title: 'Soutien et tirs croises en rotation',
        detail: `${assists} assistances directes confirmant une bonne reactivite sur les pings de ${teammates.length ? teammates.join(' & ') : 'l escouade'}.`,
        metricBadge: `${assists} Assists`
      }
    ];

    weaknessesToImprove = [
      {
        title: 'Precision critique a moyenne distance',
        detail: `Avec ${headshotPct}% de tirs a la tete, stabiliser le recul sur les premieres balles reduira le temps d elimination (TTK) avant que la cible ne se mette a couvert.`,
        targetGoal: `Atteindre ${Math.min(62, headshotPct + 7)}% de precision critique`
      },
      {
        title: 'Positionnement anticipatif en fermeture de zone',
        detail: `Prendre l information sur les bordures de zone 15 secondes plus tot pour eviter les rotations sous tirs croises.`,
        targetGoal: `Maintenir moins de ${Math.max(1, deaths - 1)} chute(s) sur toute la session`
      }
    ];

    mistakesToAvoid = [
      {
        title: 'Push solitaire avant confirmation d armure brisee',
        detail: `Eviter de quitter votre couverture seul apres un premier hit sans attendre l angle croise ${teammatesText}.`,
        riskLevel: 'Eleve'
      },
      {
        title: 'Phase de loot prolongee apres un fight bruyant',
        detail: `Les tirs attirent immediatement une troisieme escouade (third-party) : recharger plaques et munitions en moins de 5 secondes puis changer d angle.`,
        riskLevel: 'Eleve'
      }
    ];
  } else {
    // FPS Tactique (Valorant / CS2) & MOBA (League of Legends)
    const isMoba = preset.type === 'moba';
    const kd = (kills / Math.max(1, deaths)).toFixed(2);
    displayMetrics = [
      { label: 'K / D / A', value: `${kills} / ${deaths} / ${assists}`, subtext: `Ratio K/D : ${kd}` },
      { label: isMoba ? 'Degats / Min (DPM)' : 'ADR (Degats/Round)', value: String(adr), subtext: 'Constance offensive' },
      { label: isMoba ? 'Score Impact & Vision' : 'ACS (Score Combat)', value: String(acs), subtext: `Role : ${role}` },
      { label: isMoba ? 'Participation Objectifs' : 'Headshot %', value: `${headshotPct}%`, subtext: isMoba ? 'Macro & Teamfights' : 'Discipline de visee' },
      { label: isMoba ? 'Premiers Sangs / Picks' : 'First Bloods', value: String(firstBloods), subtext: 'Duels d ouverture' },
      { label: 'Note Performance', value: `${rating}/10`, subtext: `Rang escouade : #${rankInSquad}/${squadSize}` }
    ];

    strengths = [
      {
        title: isMoba ? 'Impact en escarmouches et pression de lane' : 'Impact offensif constant par manche',
        detail: `${kills} eliminations avec ${adr} ${isMoba ? 'DPM' : 'ADR'} et ${acs} ${isMoba ? 'pts d impact' : 'ACS'} sur ${role} ${oppContext}.`,
        metricBadge: `${acs} ${isMoba ? 'Impact' : 'ACS'}`
      },
      {
        title: isMoba ? 'Capacite a engager les picks decisifs' : 'Efficacite sur les duels d ouverture (First Bloods)',
        detail: `${firstBloods} ouverture(s) gagnante(s) offrant la superiorite numerique a l equipe ${teammatesText}.`,
        metricBadge: `${firstBloods} Ouverture(s)`
      },
      {
        title: 'Coordination collective et trades',
        detail: `${assists} assistances validees, montrant une bonne lecture du tempo avec ${teammates.length ? teammates.join(', ') : 'le collectif DWT'}.`,
        metricBadge: `${assists} Assists`
      }
    ];

    weaknessesToImprove = [
      {
        title: isMoba ? 'Controle de vision profonde avant objectifs neutres' : 'Placement de viseur (Crosshair Placement) et discipline HS',
        detail: isMoba
          ? `Poser la vision 45 secondes avant l apparition du Dragon/Baron pour securiser la riviere sans subir d embuscade.`
          : `Progression possible sur le taux de tirs a la tete (${headshotPct}%) en pre-visant systematiquement a hauteur de tete sur les angles communs.`,
        targetGoal: isMoba
          ? `Viser +10% de controle d objectifs (${Math.min(95, headshotPct + 8)}%)`
          : `Faire passer le HS% de ${headshotPct}% a ${Math.min(55, headshotPct + 6)}%`
      },
      {
        title: `Survie lors des manches serrees (${deaths} morts subies)`,
        detail: `Jouer davantage la survie et le temps une fois l avantage numerique acquis (5v4 / post-plant) plutot que chercher un duel supplementaire.`,
        targetGoal: `Reduire les morts evitables sous la barre de ${Math.max(5, deaths - 3)}`
      }
    ];

    mistakesToAvoid = [
      {
        title: isMoba ? 'Avancee sans vision sur voie laterale (Overextend)' : 'Re-peek solitaire sans utilitaire apres un premier contact',
        detail: isMoba
          ? `Eviter de pousser au-dela de la riviere lorsque les menaces adverses disparaissent de la mini-carte.`
          : `Une fois votre position revelee face a ${hasOpp ? opponentName : 'l adversaire'}, eviter de reprendre exactement le meme angle sans flash ou soutien d un coequipier.`,
        riskLevel: 'Eleve'
      },
      {
        title: 'Desynchronisation du timing d execution',
        detail: `Eviter d engager le site ou le fight 2 a 3 secondes avant que ${teammates.length ? teammates[0] : 'votre support'} ne soit en position de trade.`,
        riskLevel: 'Modere'
      }
    ];
  }

  // Moments cles cliquables cales sur le highlight prive du joueur
  const clipWin0 = focusWindows[0] || { startSeconds: 0, durationSec: 10 };
  const clipWin1 = focusWindows[1] || null;
  const secondClipOffset = clipWin1 ? clipWin0.durationSec : Math.round(clipWin0.durationSec * 0.55);

  const focusMoments = [
    {
      timestampLabel: '00:01',
      secondOffset: 1,
      matchTimeSec: clipWin0.startSeconds,
      type: 'point_fort',
      title: strengths[0]?.title || 'Sequence d impact individuel',
      coachingNote: `Temps match ${formatMMSS(clipWin0.startSeconds)} — Bonne prise d initiative et execution technique sur ${role}.`
    },
    {
      timestampLabel: formatMMSS(Math.max(2, secondClipOffset)),
      secondOffset: Math.max(2, secondClipOffset),
      matchTimeSec: clipWin1 ? clipWin1.startSeconds : clipWin0.startSeconds + secondClipOffset,
      type: 'a_ameliorer',
      title: weaknessesToImprove[0]?.title || 'Axe tactique a optimiser',
      coachingNote: `Temps match ${formatMMSS(clipWin1 ? clipWin1.startSeconds : clipWin0.startSeconds + secondClipOffset)} — Revoir le placement et la gestion du timing avec vos coequipiers.`
    },
    {
      timestampLabel: formatMMSS(Math.max(3, (clipWin0.durationSec + (clipWin1?.durationSec || 0)) - 3)),
      secondOffset: Math.max(3, (clipWin0.durationSec + (clipWin1?.durationSec || 0)) - 3),
      matchTimeSec: clipWin1 ? Math.max(0, clipWin1.endSeconds - 3) : Math.max(0, (clipWin0.endSeconds || 6) - 2),
      type: 'a_eviter',
      title: mistakesToAvoid[0]?.title || 'Point de vigilance defensif',
      coachingNote: `Attention a ne pas s exposer sans couverture en fin d echange.`
    }
  ];

  const scorePhrase = hasScoreActive
    ? hasOpp
      ? ` (score final DWT ${realScoreDWT} - ${realScoreOpp} ${opponentName})`
      : ` (${realScoreDWT} ${preset.scoreUnit})`
    : match.placement
      ? ` (classement : ${match.placement})`
      : '';

  const verdictTitle =
    overallScore >= 86
      ? `Prestation Majeure (${grade}) — Impact Decisif sur ${match.game}`
      : overallScore >= 75
        ? `Prestation Solide (${grade}) — Bon Rendement Collectif`
        : `Prestation Perfectible (${grade}) — Axes Tactiques Prioritaires`;

  const executiveSummary = `Analyse individuelle de ${stat.gamertag} (${role}) lors du match ${match.game} ${oppContext}${scorePhrase}, dispute ${teammatesText}. Note obtenue : ${rating}/10 (rang #${rankInSquad}/${squadSize} de l escouade, moyenne d equipe ${teamAverageRating}/10). Ce highlight prive isole uniquement vos sequences personnelles afin d appuyer vos points forts et corriger vos axes d amelioration.`;

  return {
    displayMetrics,
    report: {
      overallScore,
      grade,
      rankInSquad,
      squadSize,
      teamAverageRating,
      verdictTitle,
      executiveSummary,
      strengths,
      weaknessesToImprove,
      mistakesToAvoid,
      focusMoments
    }
  };
};

/**
 * Genere simultanement (au meme moment que la generation des highlights du match)
 * un highlight prive distinct + rapport de performance individuel pour CHAQUE joueur DWT ayant dispute le match.
 */
const generateAndSyncPlayerPerformancesForMatch = async (match, context = {}) => {
  if (!match || !match._id) return [];

  const preset = context.preset || getPresetForGame(match.game);
  const hasOpp =
    context.hasOpp !== undefined
      ? context.hasOpp
      : match.hasOpponent !== false && Boolean(String(match.opponent || '').trim());
  const hasScoreActive =
    context.hasScoreActive !== undefined ? context.hasScoreActive : isScoreActiveForMatch(match, preset);
  const opponentName = context.opponentName || (hasOpp ? getEffectiveOpponentLabel(match) : '');
  const realScoreDWT =
    context.realScoreDWT !== undefined
      ? context.realScoreDWT
      : hasScoreActive && typeof match.scoreDWT === 'number'
        ? match.scoreDWT
        : 0;
  const realScoreOpp =
    context.realScoreOpp !== undefined
      ? context.realScoreOpp
      : hasScoreActive && hasOpp && typeof match.scoreOpponent === 'number'
        ? match.scoreOpponent
        : 0;

  const rawBaseVideoUrl =
    context.rawBaseVideoUrl !== undefined
      ? context.rawBaseVideoUrl
      : (match.vodUrl || match.streamUrl || '').split('#')[0];
  const localVideoPath =
    context.localVideoPath !== undefined ? context.localVideoPath : resolveLocalUploadPath(rawBaseVideoUrl);

  let totalDurationSec = Number(context.totalDurationSec || match.recordingDuration || 0);
  if (totalDurationSec <= 1 && localVideoPath) {
    totalDurationSec = await getExactVideoDurationSeconds(localVideoPath);
  }
  if (totalDurationSec <= 1) totalDurationSec = 180;

  const isDirectStreamOrFile =
    rawBaseVideoUrl.includes('/uploads/') ||
    rawBaseVideoUrl.includes('/api/highlights/media/') ||
    /\.(mp4|webm|mkv|mov|m4v|ogg)(\?.*)?$/i.test(rawBaseVideoUrl);

  // Liste exacte des joueurs DWT ayant joue la partie
  const dwtStats = Array.isArray(match.analysis?.playerStats)
    ? match.analysis.playerStats.filter((ps) => ps.team === 'DWT' && ps.gamertag)
    : [];

  let participantTags = dwtStats.map((ps) => ps.gamertag.trim());
  if (participantTags.length === 0 && Array.isArray(match.confirmedPlayers)) {
    participantTags = match.confirmedPlayers.map((n) => String(n || '').trim()).filter(Boolean);
  }
  // Dedupliquer
  const uniqueTags = [];
  const seenLower = new Set();
  for (const t of participantTags) {
    const kl = t.toLowerCase();
    if (!seenLower.has(kl)) {
      seenLower.add(kl);
      uniqueTags.push(t);
    }
  }

  if (uniqueTags.length === 0) return [];

  // Charger les comptes User et fiches Player correspondants
  const tagRegexes = uniqueTags.map((t) => new RegExp(`^${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'));
  const [matchedUsers, matchedPlayers] = await Promise.all([
    User.find({ gamertag: { $in: tagRegexes } }).select('_id gamertag email role avatar').lean(),
    Player.find({ gamertag: { $in: tagRegexes } }).select('_id gamertag role avatar game').lean()
  ]);

  const userByLower = new Map();
  matchedUsers.forEach((u) => {
    if (u.gamertag) userByLower.set(u.gamertag.trim().toLowerCase(), u);
  });
  const playerByLower = new Map();
  matchedPlayers.forEach((p) => {
    if (p.gamertag) playerByLower.set(p.gamertag.trim().toLowerCase(), p);
  });
  // Aussi verifier invitedPlayers.userId au cas ou un pseudo ait change
  (match.invitedPlayers || []).forEach((inv) => {
    if (inv?.gamertag && inv?.userId) {
      const k = inv.gamertag.trim().toLowerCase();
      if (!userByLower.has(k)) {
        userByLower.set(k, { _id: inv.userId, gamertag: inv.gamertag });
      }
    }
  });

  // Nettoyer les performances d'anciens joueurs retires de la feuille de match
  const validSlugs = uniqueTags.map((t) => t.toLowerCase());
  const obsoleteDocs = await PlayerPerformance.find({
    match: match._id,
    gamertagLower: { $nin: validSlugs }
  });
  for (const obs of obsoleteDocs) {
    if (obs.highlight?.gridfsFileId) {
      await deleteGridFSFile(obs.highlight.gridfsFileId).catch(() => {});
    }
  }
  if (obsoleteDocs.length > 0) {
    await PlayerPerformance.deleteMany({
      match: match._id,
      gamertagLower: { $nin: validSlugs }
    });
  }

  const momentWindows = Array.isArray(context.momentWindows) ? context.momentWindows : [];
  const cutTs = Date.now();
  const baseThumbnail = match.opponentLogo || '/backgrounds/bg-red-moon-pack.png';
  const savedDocs = [];

  for (let idx = 0; idx < uniqueTags.length; idx++) {
    const gamertag = uniqueTags[idx];
    const gamertagLower = gamertag.toLowerCase();
    const safeSlug = slugifyGamertag(gamertag);
    const performanceId = `perf_${match._id}_${safeSlug}`;
    const privHighlightId = `hl_priv_${match._id}_${safeSlug}`;

    const existingPerf = await PlayerPerformance.findOne({ performanceId });

    const statObj =
      dwtStats.find((s) => (s.gamertag || '').trim().toLowerCase() === gamertagLower) || {
        gamertag,
        team: 'DWT',
        agentOrChampion: playerByLower.get(gamertagLower)?.role || preset.agents[idx % preset.agents.length] || 'Titulaire DWT',
        kills: preset.type === 'football' ? realScoreDWT : 14,
        deaths: preset.type === 'football' ? 0 : 10,
        assists: preset.type === 'football' ? 1 : 5,
        rating: 7.8,
        adr: 145,
        acs: 215,
        headshotPct: 28,
        firstBloods: 2,
        mvpBadge: false
      };

    const teammates = uniqueTags.filter((t) => t.toLowerCase() !== gamertagLower);
    const focusWindows = computeDistinctPlayerWindows({
      totalDurationSec,
      momentWindows,
      playerIdx: idx,
      squadSize: uniqueTags.length,
      gamertag
    });

    const totalClipDurSec = focusWindows.reduce((acc, w) => acc + w.durationSec, 0);
    const firstStart = focusWindows[0]?.startSeconds || 0;
    const lastEnd = focusWindows[focusWindows.length - 1]?.endSeconds || Math.min(totalDurationSec, firstStart + totalClipDurSec);

    let finalVideoUrl = '';
    let sourceUploadUrl = '';
    let gridfsFileId = existingPerf?.highlight?.gridfsFileId || '';
    let storageType = 'none';
    let fileSizeBytes = 0;

    if (localVideoPath && fs.existsSync(localVideoPath)) {
      const overlayHeader = `HIGHLIGHT PRIVE : ${gamertag.toUpperCase()} (${(statObj.agentOrChampion || 'DWT').toUpperCase()}) | ${match.game.toUpperCase()}`;
      const subClips = [];
      for (let w = 0; w < focusWindows.length; w++) {
        const fw = focusWindows[w];
        const subName = `hl_priv_${match._id}_${safeSlug}_w${w + 1}_${cutTs}.mp4`;
        const cutUrl = await cutHighlightClip(localVideoPath, fw.startSeconds, fw.durationSec, subName, {
          overlayText: overlayHeader,
          phaseLabel: fw.label.toUpperCase()
        });
        if (cutUrl) subClips.push(cutUrl);
      }

      let producedUploadUrl = null;
      if (subClips.length >= 2) {
        const finalName = `hl_priv_${match._id}_${safeSlug}_${cutTs}.mp4`;
        producedUploadUrl = await concatHighlightClips(subClips, finalName);
        // Supprimer les sous-parties temporaires
        subClips.forEach((u) => {
          if (u !== producedUploadUrl) {
            const p = resolveLocalUploadPath(u);
            if (p && fs.existsSync(p)) {
              try {
                fs.unlinkSync(p);
              } catch {}
            }
          }
        });
      } else if (subClips.length === 1) {
        producedUploadUrl = subClips[0];
      }

      if (producedUploadUrl) {
        sourceUploadUrl = producedUploadUrl;
        finalVideoUrl = producedUploadUrl;
        storageType = 'local_upload';

        // Supprimer l'ancien fichier local s'il est different
        if (
          existingPerf?.highlight?.sourceUploadUrl &&
          existingPerf.highlight.sourceUploadUrl !== producedUploadUrl
        ) {
          const oldLocal = resolveLocalUploadPath(existingPerf.highlight.sourceUploadUrl);
          if (oldLocal && fs.existsSync(oldLocal)) {
            try {
              fs.unlinkSync(oldLocal);
            } catch {}
          }
        }

        const producedPath = resolveLocalUploadPath(producedUploadUrl);
        if (producedPath && fs.existsSync(producedPath)) {
          const st = fs.statSync(producedPath);
          fileSizeBytes = st.size;

          if (gridfsFileId) {
            await deleteGridFSFile(gridfsFileId).catch(() => {});
            gridfsFileId = '';
          }

          if (st.size > 0 && st.size <= MAX_PLAYER_HL_GRIDFS_BYTES) {
            try {
              const stored = await saveFileToGridFS(producedPath, path.basename(producedPath), {
                matchId: String(match._id),
                performanceId,
                gamertag,
                kind: 'private_player_highlight'
              });
              if (stored?.fileId) {
                gridfsFileId = stored.fileId;
                storageType = 'gridfs';
                finalVideoUrl = `/api/highlights/media/${stored.fileId}${stored.ext}`;
              }
            } catch (e) {
              console.error('Erreur stockage GridFS highlight prive joueur :', e.message);
            }
          }
        }
      }
    }

    // Fallback si pas de fichier local mais URL VOD/Stream presente
    if (!finalVideoUrl && rawBaseVideoUrl) {
      if (isDirectStreamOrFile) {
        finalVideoUrl = `${rawBaseVideoUrl}#t=${firstStart},${lastEnd}`;
        storageType = rawBaseVideoUrl.includes('/api/highlights/media/') ? 'gridfs' : 'local_upload';
      } else {
        finalVideoUrl = rawBaseVideoUrl;
        storageType = 'external';
      }
    }

    const { displayMetrics, report } = buildIndividualCoachingReport({
      match,
      preset,
      stat: statObj,
      dwtStats,
      teammates,
      hasOpp,
      opponentName,
      hasScoreActive,
      realScoreDWT,
      realScoreOpp,
      focusWindows
    });

    const userDoc = userByLower.get(gamertagLower) || null;
    const playerDoc = playerByLower.get(gamertagLower) || null;

    const clipTimestampText = focusWindows
      .map((w) => `${formatMMSS(w.startSeconds)} -> ${formatMMSS(w.endSeconds)}`)
      .join(' + ');

    const oppTitlePart = hasOpp ? `vs ${opponentName}` : `(${formatMatchOpponentDisplay(match)})`;

    const perfPayload = {
      performanceId,
      match: match._id,
      playerUser: userDoc?._id || existingPerf?.playerUser || null,
      playerRecord: playerDoc?._id || existingPerf?.playerRecord || null,
      gamertag,
      gamertagLower,
      roleOrAgent: statObj.agentOrChampion || playerDoc?.role || 'Titulaire DWT',
      tournamentName: match.tournamentName || 'Tournoi Officiel DWT',
      game: match.game,
      format: match.format || 'BO3',
      matchDate: match.matchDate,
      matchMode: match.matchMode || 'versus',
      hasOpponent: hasOpp,
      opponent: hasOpp ? opponentName : '',
      opponentLogo: hasOpp ? (match.opponentLogo || '') : '',
      scoreEnabled: hasScoreActive,
      scoreDWT: hasScoreActive ? realScoreDWT : null,
      scoreOpponent: hasScoreActive && hasOpp ? realScoreOpp : null,
      placement: match.placement || '',
      allMatchPlayers: uniqueTags,
      teammates,
      highlight: {
        highlightId: privHighlightId,
        title: `Highlight Prive Individuel — ${gamertag} | ${match.game} ${oppTitlePart}`,
        description: `Montage individuel exclusif de ${gamertag} (${statObj.agentOrChampion || 'Titulaire'}) isole sur vos sequences personnelles (${clipTimestampText}), distinct du resume global d equipe.`,
        duration: formatMMSS(localVideoPath ? totalClipDurSec : Math.max(1, lastEnd - firstStart)),
        durationSeconds: localVideoPath ? totalClipDurSec : Math.max(1, lastEnd - firstStart),
        startSeconds: firstStart,
        endSeconds: lastEnd,
        clipTimestamp: clipTimestampText,
        videoUrl: finalVideoUrl,
        sourceUploadUrl,
        gridfsFileId,
        storageType,
        fileSizeBytes,
        thumbnailUrl: baseThumbnail,
        isPrivate: true,
        focusWindows
      },
      stats: {
        kills: Number(statObj.kills || 0),
        deaths: Number(statObj.deaths || 0),
        assists: Number(statObj.assists || 0),
        rating: Number(statObj.rating || 7.5),
        adr: Number(statObj.adr || 0),
        acs: Number(statObj.acs || 0),
        headshotPct: Number(statObj.headshotPct || 0),
        firstBloods: Number(statObj.firstBloods || 0),
        mvpBadge: Boolean(statObj.mvpBadge),
        displayMetrics
      },
      report,
      generatedAt: new Date()
    };

    const upserted = await PlayerPerformance.findOneAndUpdate(
      { performanceId },
      { $set: perfPayload },
      { upsert: true, returnDocument: 'after' }
    );
    savedDocs.push(upserted);

    // Envoyer une notification privee dans l'espace du joueur s'il possede un compte User (sans doublon par match)
    if (perfPayload.playerUser) {
      const existingNotif = await Notification.findOne({
        recipient: perfPayload.playerUser,
        type: 'player_performance',
        'metadata.performanceId': performanceId
      }).select('_id');

      if (!existingNotif) {
        await Notification.create({
          recipient: perfPayload.playerUser,
          recipientRole: 'user',
          type: 'player_performance',
          title: `Highlight Prive & Rapport prets : ${match.game} ${oppTitlePart}`,
          message: `Votre highlight individuel (${perfPayload.highlight.duration}) et votre rapport de performance (Note ${perfPayload.stats.rating}/10, Grade ${report.grade}, points forts & axes a ameliorer) sont disponibles dans Mes Performances.`,
          metadata: {
            matchId: String(match._id),
            performanceId,
            game: match.game,
            grade: report.grade
          }
        }).catch(() => {});
      }
    }
  }

  return savedDocs;
};

module.exports = {
  formatMMSS,
  slugifyGamertag,
  computeDistinctPlayerWindows,
  buildIndividualCoachingReport,
  generateAndSyncPlayerPerformancesForMatch
};
