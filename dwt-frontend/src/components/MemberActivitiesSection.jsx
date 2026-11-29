import React, { useState, useRef, useEffect } from 'react';
import {
  Flame,
  Zap,
  Target,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Award,
  RefreshCw,
  Edit3
} from 'lucide-react';
import API from '../services/api';
import { computeUnifiedNicknameCheck } from '../utils/nicknamePolicy';

const MemberActivitiesSection = ({
  user,
  activitiesData,
  onRefreshActivities,
  onOpenProfileEdit,
  showToast
}) => {
  const [submittingCheckIn, setSubmittingCheckIn] = useState(false);

  // État Arène Réflexes Pro (3 essais)
  const [reactionPhase, setReactionPhase] = useState('idle'); // idle | waiting | ready | tooEarly | submitting | finished
  const [roundResults, setRoundResults] = useState([]);
  const [lastReactionSummary, setLastReactionSummary] = useState(null);
  const readyTimeRef = useRef(0);
  const waitTimerRef = useRef(null);

  // État Quiz Tactique DWT
  const [quizAnswers, setQuizAnswers] = useState({});
  const [submittingQuiz, setSubmittingQuiz] = useState(false);
  const [quizResult, setQuizResult] = useState(null);

  useEffect(() => {
    return () => {
      if (waitTimerRef.current) clearTimeout(waitTimerRef.current);
    };
  }, []);

  const scheduleNextReactionRound = () => {
    if (waitTimerRef.current) clearTimeout(waitTimerRef.current);
    setReactionPhase('waiting');
    const delayMs = 1100 + Math.floor(Math.random() * 1700);
    waitTimerRef.current = setTimeout(() => {
      readyTimeRef.current = performance.now();
      setReactionPhase('ready');
    }, delayMs);
  };

  const handleStartReactionTest = () => {
    setRoundResults([]);
    setLastReactionSummary(null);
    scheduleNextReactionRound();
  };

  const handleReactionPadClick = async () => {
    if (reactionPhase === 'waiting') {
      if (waitTimerRef.current) clearTimeout(waitTimerRef.current);
      setReactionPhase('tooEarly');
      return;
    }

    if (reactionPhase === 'tooEarly') {
      scheduleNextReactionRound();
      return;
    }

    if (reactionPhase !== 'ready') return;

    const elapsedMs = Math.max(95, Math.round(performance.now() - readyTimeRef.current));
    const nextRounds = [...roundResults, elapsedMs];
    setRoundResults(nextRounds);

    if (nextRounds.length < 3) {
      scheduleNextReactionRound();
      return;
    }

    const avgMs = Math.round(nextRounds.reduce((a, b) => a + b, 0) / nextRounds.length);
    setReactionPhase('submitting');
    try {
      const res = await API.post('/missions/activity-challenge', {
        type: 'reaction',
        reactionMs: avgMs
      });
      setLastReactionSummary({ avgMs, rounds: nextRounds, ...res.data });
      setReactionPhase('finished');
      if (res.data?.message) {
        showToast(res.data.message, res.data.rewardGranted ? 'success' : 'info');
      }
      await onRefreshActivities?.();
    } catch (err) {
      setReactionPhase('idle');
      showToast(err.response?.data?.message || 'Erreur enregistrement score réflexe', 'error');
    }
  };

  const handleDailyCheckIn = async () => {
    setSubmittingCheckIn(true);
    try {
      const res = await API.post('/missions/daily-checkin');
      if (res.data?.success) {
        showToast(res.data.message || 'Check-in quotidien validé !', 'success');
        await onRefreshActivities?.();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Check-in déjà validé aujourd hui', 'error');
    } finally {
      setSubmittingCheckIn(false);
    }
  };

  const quizQuestions = activitiesData?.quizQuestions || [];

  const handleSubmitQuiz = async (e) => {
    e.preventDefault();
    if (quizQuestions.length === 0) return;

    const orderedAnswers = quizQuestions.map((q) => quizAnswers[q.id]);
    if (orderedAnswers.some((v) => v === undefined || v === null)) {
      showToast('Veuillez répondre à toutes les questions du Quiz Tactique.', 'error');
      return;
    }

    setSubmittingQuiz(true);
    try {
      const res = await API.post('/missions/activity-challenge', {
        type: 'quiz',
        answers: orderedAnswers
      });
      setQuizResult(res.data);
      showToast(res.data?.message || 'Quiz enregistré !', res.data?.passed ? 'success' : 'info');
      await onRefreshActivities?.();
    } catch (err) {
      showToast(err.response?.data?.message || 'Erreur lors de la validation du quiz', 'error');
    } finally {
      setSubmittingQuiz(false);
    }
  };

  const nicknameCheck = computeUnifiedNicknameCheck(user || {});
  const streak = activitiesData?.dailyCheckIn?.streak || user?.dailyCheckIn?.streak || 0;
  const totalCheckIns = activitiesData?.dailyCheckIn?.totalCheckIns || user?.dailyCheckIn?.totalCheckIns || 0;
  const checkedInToday = Boolean(activitiesData?.checkedInToday);
  const bestReactionMs = activitiesData?.activityScores?.bestReactionMs || user?.activityScores?.bestReactionMs || 0;
  const bestQuiz = activitiesData?.activityScores?.quizBestScore || user?.activityScores?.quizBestScore || 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* En-tête Activités & Défis */}
      <div className="dash-card">
        <div className="dash-card-header" style={{ flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <span className="dash-card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Zap size={20} color="var(--red-primary)" /> Activités Interactives & Défis de la Meute
            </span>
            <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>
              Accomplissez de vraies épreuves vérifiées côté serveur pour progresser en rang Wolf Pack et débloquer la quête communautaire.
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '11px', background: 'rgba(245, 158, 11, 0.14)', color: '#fbbf24', border: '1px solid rgba(245, 158, 11, 0.35)', padding: '5px 10px', borderRadius: '6px', fontWeight: '800' }}>
              Série : {streak} j
            </span>
            <span style={{ fontSize: '11px', background: 'rgba(56, 189, 248, 0.14)', color: '#38bdf8', border: '1px solid rgba(56, 189, 248, 0.35)', padding: '5px 10px', borderRadius: '6px', fontWeight: '800' }}>
              Meilleur Réflexe : {bestReactionMs ? `${bestReactionMs} ms` : 'Aucun'}
            </span>
            <span style={{ fontSize: '11px', background: 'rgba(34, 197, 94, 0.14)', color: '#4ade80', border: '1px solid rgba(34, 197, 94, 0.35)', padding: '5px 10px', borderRadius: '6px', fontWeight: '800' }}>
              Meilleur Quiz : {bestQuiz}/5
            </span>
          </div>
        </div>
      </div>

      {/* Grille 2 colonnes : Check-in Quotidien + Audit Identité Unifiée */}
      <div className="player-mid-grid">
        {/* Check-in Quotidien */}
        <div className="dash-card" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'rgba(245, 158, 11, 0.15)', border: '1px solid rgba(245, 158, 11, 0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Flame size={20} color="#f59e0b" />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '800', color: '#fff' }}>
                  Appel Quotidien de la Meute
                </h3>
                <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                  +15 Points & +20 XP par jour (+50 pts / +60 XP tous les 7 jours)
                </div>
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', background: '#070a12', border: '1px solid #1e293b', borderRadius: '8px', padding: '12px' }}>
            <div>
              <div style={{ fontSize: '10px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700' }}>Série actuelle</div>
              <div style={{ fontSize: '18px', fontWeight: '900', color: '#fbbf24', fontFamily: '"Orbitron", monospace' }}>{streak} j</div>
            </div>
            <div>
              <div style={{ fontSize: '10px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700' }}>Total Check-ins</div>
              <div style={{ fontSize: '18px', fontWeight: '900', color: '#fff', fontFamily: '"Orbitron", monospace' }}>{totalCheckIns}</div>
            </div>
            <div>
              <div style={{ fontSize: '10px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700' }}>Statut Jour</div>
              <div style={{ fontSize: '12px', fontWeight: '800', color: checkedInToday ? '#4ade80' : '#f87171', marginTop: '4px' }}>
                {checkedInToday ? 'Validé' : 'Disponible'}
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={checkedInToday || submittingCheckIn}
            onClick={handleDailyCheckIn}
            className="btn-rejoindre"
            style={{
              marginTop: 'auto',
              opacity: checkedInToday ? 0.55 : 1,
              cursor: checkedInToday ? 'default' : 'pointer',
              background: checkedInToday ? 'rgba(34, 197, 94, 0.2)' : undefined,
              borderColor: checkedInToday ? '#22c55e' : undefined
            }}
          >
            {checkedInToday
              ? 'Présence déjà validée aujourd hui'
              : submittingCheckIn
                ? 'Validation en cours...'
                : 'Valider ma présence du jour (+15 pts / +20 XP)'}
          </button>
        </div>

        {/* Passeport Pseudo Unifié */}
        <div className="dash-card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: nicknameCheck.compliant ? 'rgba(34, 197, 94, 0.15)' : 'rgba(230, 0, 0, 0.15)', border: nicknameCheck.compliant ? '1px solid rgba(34, 197, 94, 0.4)' : '1px solid rgba(230, 0, 0, 0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {nicknameCheck.compliant ? <ShieldCheck size={20} color="#22c55e" /> : <AlertTriangle size={20} color="#f59e0b" />}
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '800', color: '#fff' }}>
                  Règle DWT : Pseudo Unifié
                </h3>
                <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                  Même pseudo obligatoire : Espace DWT = Discord = Jeux
                </div>
              </div>
            </div>
            <span style={{ fontSize: '10px', fontWeight: '800', padding: '4px 8px', borderRadius: '4px', background: nicknameCheck.compliant ? 'rgba(34,197,94,0.16)' : 'rgba(245,158,11,0.16)', color: nicknameCheck.compliant ? '#4ade80' : '#fbbf24' }}>
              {nicknameCheck.compliant ? 'CERTIFIÉ' : 'À COMPLÉTER'}
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', background: '#070a12', border: '1px solid #1e293b', borderRadius: '8px', padding: '12px', fontSize: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#94a3b8' }}>Espace Joueur DWT :</span>
              <strong style={{ color: '#fff' }}>{nicknameCheck.gamertag || 'Non défini'}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#94a3b8' }}>Compte Discord :</span>
              <strong style={{ color: nicknameCheck.discordMatched ? '#4ade80' : '#f59e0b' }}>
                {nicknameCheck.discordRaw || 'Non renseigné'}
              </strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
              <span style={{ color: '#94a3b8' }}>Jeux ({nicknameCheck.activeGames.length}) :</span>
              <strong style={{ color: nicknameCheck.allGamesAligned ? '#4ade80' : '#f59e0b', textAlign: 'right' }}>
                {nicknameCheck.allGamesAligned
                  ? 'Tous alignés'
                  : nicknameCheck.mismatchedGames.length > 0
                    ? `${nicknameCheck.mismatchedGames.length} écart(s)`
                    : `${nicknameCheck.missingGames.length} jeu(x) à confirmer`}
              </strong>
            </div>
          </div>

          <button
            type="button"
            className="btn-mark-read"
            onClick={onOpenProfileEdit}
            style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', padding: '10px 14px' }}
          >
            <Edit3 size={14} />
            <span>Modifier & Synchroniser mes Informations</span>
          </button>
        </div>
      </div>

      {/* Arène Réflexes Pro */}
      <div className="dash-card">
        <div className="dash-card-header" style={{ flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <span className="dash-card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Target size={18} color="#38bdf8" /> Arène Réflexes Pro (Moyenne sur 3 clics)
            </span>
            <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}>
              Obtenez une moyenne &lt;= 500 ms pour débloquer +25 Points & +30 XP par semaine et valider l activité communautaire.
            </div>
          </div>
          {activitiesData?.reactionRewardClaimedThisWeek && (
            <span style={{ fontSize: '11px', fontWeight: '800', color: '#4ade80', background: 'rgba(34, 197, 94, 0.14)', padding: '4px 10px', borderRadius: '12px' }}>
              Bonus Hebdo Réflexes Validé
            </span>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '12px', marginTop: '12px' }}>
          <button
            type="button"
            onClick={reactionPhase === 'idle' || reactionPhase === 'finished' ? handleStartReactionTest : handleReactionPadClick}
            disabled={reactionPhase === 'submitting'}
            style={{
              width: '100%',
              minHeight: '140px',
              borderRadius: '12px',
              border: reactionPhase === 'ready'
                ? '2px solid #22c55e'
                : reactionPhase === 'waiting'
                  ? '2px solid #e60000'
                  : '1px solid #1e293b',
              background: reactionPhase === 'ready'
                ? 'linear-gradient(135deg, rgba(22, 163, 74, 0.4), rgba(34, 197, 94, 0.25))'
                : reactionPhase === 'waiting'
                  ? 'linear-gradient(135deg, rgba(230, 0, 0, 0.25), rgba(15, 23, 42, 0.9))'
                  : reactionPhase === 'tooEarly'
                    ? 'rgba(245, 158, 11, 0.18)'
                    : '#070a12',
              color: '#fff',
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              padding: '20px',
              transition: 'background 0.15s ease'
            }}
          >
            <Clock size={26} color={reactionPhase === 'ready' ? '#4ade80' : '#f59e0b'} />
            <div style={{ fontSize: '16px', fontWeight: '900', fontFamily: '"Orbitron", sans-serif' }}>
              {reactionPhase === 'idle' && 'CLIQUER POUR LANCER LE TEST RÉFLEXE (3 ESSAIS)'}
              {reactionPhase === 'waiting' && `ESSAI ${roundResults.length + 1}/3 — ATTENDEZ LE VERT...`}
              {reactionPhase === 'ready' && 'SIGNAL VERT ! CLIQUEZ MAINTENANT !'}
              {reactionPhase === 'tooEarly' && 'TROP TÔT ! CLIQUEZ POUR RELANCER CET ESSAI'}
              {reactionPhase === 'submitting' && 'ENREGISTREMENT DU SCORE...'}
              {reactionPhase === 'finished' && `MOYENNE : ${lastReactionSummary?.avgMs} MS — CLIQUEZ POUR REJOUER`}
            </div>
            <div style={{ fontSize: '12px', color: '#cbd5e1' }}>
              {roundResults.length > 0 && `Temps enregistrés : ${roundResults.map((r) => `${r}ms`).join(' • ')}`}
              {roundResults.length === 0 && reactionPhase === 'idle' && 'Cliquez dès que le panneau passe au vert vif.'}
            </div>
          </button>
        </div>
      </div>

      {/* Quiz Tactique Dark Wolf Team */}
      <div className="dash-card">
        <div className="dash-card-header" style={{ flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <span className="dash-card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Award size={18} color="#c084fc" /> Quiz Tactique & Charte Officielle (5 Questions)
            </span>
            <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}>
              Obtenez 4/5 ou plus pour débloquer +35 Points & +40 XP cette semaine (Badge Stratège offert à 5/5).
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            {activitiesData?.quizRewardClaimedThisWeek && (
              <span style={{ fontSize: '11px', fontWeight: '800', color: '#4ade80', background: 'rgba(34, 197, 94, 0.14)', padding: '4px 10px', borderRadius: '12px' }}>
                Quiz Validé cette semaine
              </span>
            )}
            <button type="button" className="dash-more-btn" onClick={() => onRefreshActivities?.()} title="Actualiser">
              <RefreshCw size={15} />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmitQuiz} style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '14px' }}>
          {quizQuestions.map((q, qIdx) => (
            <div
              key={q.id}
              style={{
                background: '#070a12',
                border: '1px solid #1e293b',
                borderRadius: '10px',
                padding: '14px'
              }}
            >
              <div style={{ fontSize: '13px', fontWeight: '800', color: '#fff', marginBottom: '10px' }}>
                {qIdx + 1}. {q.question}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '8px' }}>
                {(q.options || []).map((opt, oIdx) => {
                  const isSelected = quizAnswers[q.id] === oIdx;
                  return (
                    <button
                      key={oIdx}
                      type="button"
                      onClick={() => setQuizAnswers((prev) => ({ ...prev, [q.id]: oIdx }))}
                      style={{
                        textAlign: 'left',
                        padding: '10px 12px',
                        borderRadius: '8px',
                        border: isSelected ? '1px solid var(--red-primary)' : '1px solid #1e293b',
                        background: isSelected ? 'rgba(230, 0, 0, 0.18)' : 'rgba(255,255,255,0.02)',
                        color: isSelected ? '#fff' : '#cbd5e1',
                        fontSize: '12px',
                        fontWeight: isSelected ? '700' : '500',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px'
                      }}
                    >
                      <CheckCircle2 size={14} color={isSelected ? 'var(--red-primary)' : '#475569'} style={{ flexShrink: 0 }} />
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {quizResult && (
            <div
              style={{
                padding: '12px 16px',
                borderRadius: '8px',
                background: quizResult.passed ? 'rgba(34, 197, 94, 0.12)' : 'rgba(245, 158, 11, 0.12)',
                border: quizResult.passed ? '1px solid #22c55e' : '1px solid #f59e0b',
                color: '#fff',
                fontSize: '13px',
                fontWeight: '700'
              }}
            >
              {quizResult.message}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="submit"
              className="btn-rejoindre"
              disabled={submittingQuiz || quizQuestions.length === 0}
              style={{ padding: '10px 20px', fontSize: '13px' }}
            >
              {submittingQuiz ? 'Correction en cours...' : 'Valider mes Réponses au Quiz'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default MemberActivitiesSection;
