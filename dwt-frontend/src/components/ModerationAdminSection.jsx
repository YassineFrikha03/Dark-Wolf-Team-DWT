import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  MessageSquare,
  AlertTriangle,
  Users,
  BookOpen,
  Search,
  RefreshCw,
  Ban,
  Lock,
  UserX,
  Trash2,
  Plus,
  CheckCircle2,
  X,
  RotateCcw
} from 'lucide-react';
import API from '../services/api';
import { getImageUrl } from '../utils/imageUrl';

const SANCTION_BADGE = (sanctionState) => {
  if (!sanctionState) return { label: '0/7 Reglo', color: '#4ade80', bg: 'rgba(34,197,94,0.14)', border: 'rgba(34,197,94,0.4)' };
  if (sanctionState.isExpelled) return { label: `${sanctionState.warningCount}/7 Exclu`, color: '#f87171', bg: 'rgba(230,0,0,0.2)', border: '#ef4444' };
  if (sanctionState.isSpaceSuspended) return { label: `${sanctionState.warningCount}/7 Espace Ferme`, color: '#fb923c', bg: 'rgba(249,115,22,0.18)', border: '#f97316' };
  if (sanctionState.isMatchBanned) return { label: `${sanctionState.warningCount}/7 Ban Matchs`, color: '#fbbf24', bg: 'rgba(245,158,11,0.16)', border: '#f59e0b' };
  if (sanctionState.warningCount > 0) return { label: `${sanctionState.warningCount}/7 Averti`, color: '#fde047', bg: 'rgba(234,179,8,0.12)', border: 'rgba(234,179,8,0.4)' };
  return { label: '0/7 Reglo', color: '#4ade80', bg: 'rgba(34,197,94,0.14)', border: 'rgba(34,197,94,0.4)' };
};

const ModerationAdminSection = ({ showToast }) => {
  const [subTab, setSubTab] = useState('conversations'); // 'conversations' | 'discipline' | 'rules'
  const [loading, setLoading] = useState(true);

  // Conversations
  const [threads, setThreads] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterPlayerId, setFilterPlayerId] = useState('');
  const [activeThread, setActiveThread] = useState(null);
  const [threadMessages, setThreadMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

  // Discipline & Regles
  const [playersDiscipline, setPlayersDiscipline] = useState([]);
  const [warningsHistory, setWarningsHistory] = useState([]);
  const [rules, setRules] = useState([]);
  const [summary, setSummary] = useState({
    totalPlayers: 0,
    totalActiveWarnings: 0,
    matchBannedCount: 0,
    spaceClosedCount: 0,
    expelledCount: 0
  });

  // Modal attribution avertissement
  const [warningTarget, setWarningTarget] = useState(null); // { userId, gamertag, peerId, messageId, messageExcerpt }
  const [warnForm, setWarnForm] = useState({ ruleId: '', reason: '' });
  const [submittingWarn, setSubmittingWarn] = useState(false);

  // Formulaire nouvelle regle
  const [ruleForm, setRuleForm] = useState({
    title: '',
    tunisianCodeLabel: '',
    description: '',
    category: 'respect',
    severity: 'majeure'
  });
  const [savingRule, setSavingRule] = useState(false);

  const loadAllModerationData = async (keepSelection = true) => {
    setLoading(true);
    try {
      const [convRes, discRes] = await Promise.all([
        API.get(`/moderation/conversations?search=${encodeURIComponent(searchQuery)}&playerId=${encodeURIComponent(filterPlayerId)}`),
        API.get('/moderation/players-discipline')
      ]);

      if (convRes.data?.success) {
        const list = convRes.data.conversations || [];
        setThreads(list);
        if (!keepSelection || !activeThread) {
          if (list.length > 0) loadThreadMessages(list[0]);
        } else {
          const updated = list.find((t) => t.threadKey === activeThread.threadKey);
          if (updated) setActiveThread(updated);
        }
      }

      if (discRes.data?.success) {
        setPlayersDiscipline(discRes.data.players || []);
        setWarningsHistory(discRes.data.warnings || []);
        setRules(discRes.data.rules || []);
        if (discRes.data.summary) setSummary(discRes.data.summary);
        if (!warnForm.ruleId && discRes.data.rules?.length) {
          setWarnForm((prev) => ({ ...prev, ruleId: discRes.data.rules[0]._id }));
        }
      }
    } catch (err) {
      showToast?.(err.response?.data?.message || 'Erreur chargement controle moderation', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllModerationData(false);
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadAllModerationData(false);
  };

  const loadThreadMessages = async (thread) => {
    if (!thread?.participantA?._id || !thread?.participantB?._id) return;
    setActiveThread(thread);
    setLoadingMessages(true);
    try {
      const res = await API.get(
        `/moderation/conversations/${thread.participantA._id}/${thread.participantB._id}/messages`
      );
      if (res.data?.success) {
        setThreadMessages(res.data.messages || []);
      }
    } catch (err) {
      showToast?.('Impossible de charger les messages de cette conversation', 'error');
    } finally {
      setLoadingMessages(false);
    }
  };

  const handleModerateMessage = async (messageId) => {
    try {
      const res = await API.delete(`/moderation/messages/${messageId}`);
      if (res.data?.success) {
        setThreadMessages((prev) =>
          prev.map((m) => (m._id === messageId ? { ...m, ...res.data.updatedMessage } : m))
        );
        showToast?.('Message abusif retire de la conversation.', 'info');
      }
    } catch (err) {
      showToast?.(err.response?.data?.message || 'Erreur moderation message', 'error');
    }
  };

  const openWarningModal = ({ userId, gamertag, peerId = null, messageId = null, messageExcerpt = '' }) => {
    setWarningTarget({ userId, gamertag, peerId, messageId, messageExcerpt });
    setWarnForm((prev) => ({
      ruleId: prev.ruleId || (rules[0]?._id || ''),
      reason: messageExcerpt
        ? `Non-respect des regles dans la conversation : "${messageExcerpt.slice(0, 120)}"`
        : ''
    }));
  };

  const handleIssueWarning = async (e) => {
    e.preventDefault();
    if (!warningTarget?.userId || !warnForm.reason.trim()) return;
    setSubmittingWarn(true);
    try {
      const res = await API.post('/moderation/warnings', {
        userId: warningTarget.userId,
        ruleId: warnForm.ruleId || null,
        reason: warnForm.reason.trim(),
        conversationPeerId: warningTarget.peerId || null,
        messageId: warningTarget.messageId || null,
        messageExcerpt: warningTarget.messageExcerpt || ''
      });
      if (res.data?.success) {
        showToast?.(res.data.message, 'success');
        setWarningTarget(null);
        setWarnForm((prev) => ({ ...prev, reason: '' }));
        await loadAllModerationData(true);
        if (activeThread) await loadThreadMessages(activeThread);
      }
    } catch (err) {
      showToast?.(err.response?.data?.message || 'Erreur attribution avertissement', 'error');
    } finally {
      setSubmittingWarn(false);
    }
  };

  const handleRevokeWarning = async (warningId) => {
    try {
      const res = await API.post(`/moderation/warnings/${warningId}/revoke`, {
        revokeReason: 'Revocation manuelle par l administration'
      });
      if (res.data?.success) {
        showToast?.(res.data.message, 'info');
        await loadAllModerationData(true);
      }
    } catch (err) {
      showToast?.(err.response?.data?.message || 'Erreur revocation', 'error');
    }
  };

  const handleCreateRule = async (e) => {
    e.preventDefault();
    if (!ruleForm.title.trim() || !ruleForm.description.trim()) return;
    setSavingRule(true);
    try {
      const res = await API.post('/moderation/rules', ruleForm);
      if (res.data?.success) {
        showToast?.('Regle ajoutee et publiee sur l inscription & Espace Joueur.', 'success');
        setRuleForm({
          title: '',
          tunisianCodeLabel: '',
          description: '',
          category: 'respect',
          severity: 'majeure'
        });
        await loadAllModerationData(true);
      }
    } catch (err) {
      showToast?.(err.response?.data?.message || 'Erreur creation regle', 'error');
    } finally {
      setSavingRule(false);
    }
  };

  const handleToggleRule = async (rule) => {
    try {
      const res = await API.put(`/moderation/rules/${rule._id}`, { isActive: !rule.isActive });
      if (res.data?.success) {
        showToast?.(`Regle ${rule.isActive ? 'desactivee' : 'activee'}.`, 'info');
        await loadAllModerationData(true);
      }
    } catch (err) {
      showToast?.('Erreur mise a jour regle', 'error');
    }
  };

  const handleDeleteRule = async (ruleId) => {
    try {
      const res = await API.delete(`/moderation/rules/${ruleId}`);
      if (res.data?.success) {
        showToast?.('Regle supprimee.', 'info');
        await loadAllModerationData(true);
      }
    } catch (err) {
      showToast?.('Erreur suppression regle', 'error');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* En-tete + Bareme Sanctions */}
      <div className="dash-card">
        <div className="dash-card-header" style={{ flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'rgba(230,0,0,0.16)', border: '1px solid rgba(230,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <ShieldAlert size={20} color="#ef4444" />
            </div>
            <div>
              <span className="dash-card-title" style={{ display: 'block' }}>
                Controle des Conversations, Discipline & Reglement DWT
              </span>
              <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                Supervision complete des echanges joueurs et application automatique des sanctions (3 / 5 / 7 avertissements).
              </span>
            </div>
          </div>

          <button
            type="button"
            className="btn-rejoindre"
            style={{ padding: '7px 14px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            onClick={() => loadAllModerationData(true)}
          >
            <RefreshCw size={14} /> Actualiser
          </button>
        </div>

        {/* Bareme 3 / 5 / 7 */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '10px', marginTop: '10px' }}>
          <div style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.35)', borderRadius: '10px', padding: '10px 12px' }}>
            <div style={{ fontSize: '12px', fontWeight: '900', color: '#fbbf24', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Ban size={15} /> 3 Avertissements
            </div>
            <div style={{ fontSize: '11px', color: '#cbd5e1', marginTop: '4px' }}>
              Interdiction de participer aux tournois et matchs (meme amicaux) pendant <strong>1 semaine</strong>. ({summary.matchBannedCount} actif(s))
            </div>
          </div>

          <div style={{ background: 'rgba(249,115,22,0.08)', border: '1px solid rgba(249,115,22,0.4)', borderRadius: '10px', padding: '10px 12px' }}>
            <div style={{ fontSize: '12px', fontWeight: '900', color: '#fb923c', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Lock size={15} /> 5 Avertissements
            </div>
            <div style={{ fontSize: '11px', color: '#cbd5e1', marginTop: '4px' }}>
              Fermeture complete de son <strong>Espace Joueur pendant 2 semaines</strong>. ({summary.spaceClosedCount} actif(s))
            </div>
          </div>

          <div style={{ background: 'rgba(230,0,0,0.1)', border: '1px solid rgba(230,0,0,0.45)', borderRadius: '10px', padding: '10px 12px' }}>
            <div style={{ fontSize: '12px', fontWeight: '900', color: '#f87171', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <UserX size={15} /> 7 Avertissements
            </div>
            <div style={{ fontSize: '11px', color: '#cbd5e1', marginTop: '4px' }}>
              <strong>Quitter l equipe definitivement</strong> (retrait du roster, blocage acces & matchs). ({summary.expelledCount} exclu(s))
            </div>
          </div>
        </div>

        {/* Sous-onglets */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '16px' }}>
          {[
            { id: 'conversations', label: `Controle Conversations (${threads.length})`, icon: <MessageSquare size={14} /> },
            { id: 'discipline', label: `Joueurs & Avertissements (${summary.totalActiveWarnings})`, icon: <Users size={14} /> },
            { id: 'rules', label: `Regles & Conditions DWT (${rules.filter((r) => r.isActive).length})`, icon: <BookOpen size={14} /> }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 14px',
                borderRadius: '8px',
                fontSize: '12px',
                fontWeight: '800',
                cursor: 'pointer',
                background: subTab === tab.id ? 'rgba(230, 0, 0, 0.22)' : 'rgba(255,255,255,0.03)',
                border: subTab === tab.id ? '1px solid var(--red-primary)' : '1px solid #1e293b',
                color: subTab === tab.id ? '#fff' : '#94a3b8'
              }}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* SOUS-ONGLET 1 : CONTROLE DES CONVERSATIONS DE TOUS LES JOUEURS */}
      {subTab === 'conversations' && (
        <div className="dash-card">
          <form onSubmit={handleSearchSubmit} style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '16px' }}>
            <div style={{ position: 'relative', flex: 1, minWidth: '220px' }}>
              <Search size={14} style={{ position: 'absolute', left: '12px', top: '12px', color: '#64748b' }} />
              <input
                type="text"
                className="dash-form-input"
                placeholder="Rechercher par pseudo ou mot dans les discussions..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{ paddingLeft: '34px' }}
              />
            </div>
            <select
              className="dash-form-input"
              style={{ width: '230px' }}
              value={filterPlayerId}
              onChange={(e) => setFilterPlayerId(e.target.value)}
            >
              <option value="">Tous les joueurs ({playersDiscipline.length})</option>
              {playersDiscipline.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.gamertag} ({p.sanctionState?.warningCount || 0}/7)
                </option>
              ))}
            </select>
            <button type="submit" className="btn-rejoindre" style={{ padding: '8px 16px', fontSize: '12px' }}>
              Filtrer
            </button>
          </form>

          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(260px, 340px) 1fr', gap: '14px', minHeight: '460px' }}>
            {/* Colonne gauche : Liste des conversations */}
            <div style={{ background: '#070a12', border: '1px solid #1e293b', borderRadius: '10px', overflowY: 'auto', maxHeight: '560px', padding: '8px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {loading ? (
                <div className="dash-empty-state">Chargement des conversations...</div>
              ) : threads.length === 0 ? (
                <div className="dash-empty-state">Aucune conversation trouvee.</div>
              ) : (
                threads.map((t) => {
                  const isSel = activeThread?.threadKey === t.threadKey;
                  const bA = SANCTION_BADGE(t.participantA?.sanctionState);
                  const bB = SANCTION_BADGE(t.participantB?.sanctionState);
                  return (
                    <div
                      key={t.threadKey}
                      onClick={() => loadThreadMessages(t)}
                      style={{
                        padding: '10px 12px',
                        borderRadius: '8px',
                        cursor: 'pointer',
                        background: isSel ? 'rgba(230, 0, 0, 0.14)' : 'rgba(255,255,255,0.02)',
                        border: isSel ? '1px solid var(--red-primary)' : '1px solid #1e293b'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: '13px', color: '#fff' }}>
                          {t.participantA?.gamertag} &lt;-&gt; {t.participantB?.gamertag}
                        </strong>
                        <span style={{ fontSize: '10px', color: '#94a3b8' }}>{t.messageCount} msg</span>
                      </div>

                      <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginTop: '5px' }}>
                        {t.participantA?.role !== 'admin' && (
                          <span style={{ fontSize: '9px', padding: '1px 6px', borderRadius: '4px', background: bA.bg, color: bA.color, border: `1px solid ${bA.border}` }}>
                            {t.participantA?.gamertag}: {bA.label}
                          </span>
                        )}
                        {t.participantB?.role !== 'admin' && (
                          <span style={{ fontSize: '9px', padding: '1px 6px', borderRadius: '4px', background: bB.bg, color: bB.color, border: `1px solid ${bB.border}` }}>
                            {t.participantB?.gamertag}: {bB.label}
                          </span>
                        )}
                      </div>

                      <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '6px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {t.lastMessage?.content || `[Media : ${t.lastMessage?.mediaType || 'fichier'}]`}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Colonne droite : Inspecteur de messages & Avertissements rapides */}
            <div style={{ background: '#070a12', border: '1px solid #1e293b', borderRadius: '10px', display: 'flex', flexDirection: 'column', maxHeight: '560px' }}>
              {!activeThread ? (
                <div className="dash-empty-state" style={{ margin: 'auto' }}>
                  Selectionnez une conversation a gauche pour l inspecter et controler le respect du reglement.
                </div>
              ) : (
                <>
                  <div style={{ padding: '12px 16px', borderBottom: '1px solid #1e293b', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                    <div>
                      <div style={{ fontSize: '14px', fontWeight: '900', color: '#fff' }}>
                        Conversation : {activeThread.participantA?.gamertag} &lt;-&gt; {activeThread.participantB?.gamertag}
                      </div>
                      <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                        Mode supervision Admin (lecture silencieuse sans modifier le statut de lecture).
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      {[activeThread.participantA, activeThread.participantB]
                        .filter((p) => p && p.role !== 'admin')
                        .map((p) => (
                          <button
                            key={p._id}
                            type="button"
                            onClick={() =>
                              openWarningModal({
                                userId: p._id,
                                gamertag: p.gamertag,
                                peerId:
                                  String(p._id) === String(activeThread.participantA._id)
                                    ? activeThread.participantB._id
                                    : activeThread.participantA._id
                              })
                            }
                            style={{
                              background: 'rgba(245, 158, 11, 0.16)',
                              border: '1px solid rgba(245, 158, 11, 0.5)',
                              color: '#fbbf24',
                              padding: '5px 10px',
                              borderRadius: '6px',
                              fontSize: '11px',
                              fontWeight: '800',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px'
                            }}
                          >
                            <AlertTriangle size={12} /> Avertir {p.gamertag}
                          </button>
                        ))}
                    </div>
                  </div>

                  <div style={{ flex: 1, overflowY: 'auto', padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {loadingMessages ? (
                      <div className="dash-empty-state">Chargement des messages...</div>
                    ) : threadMessages.length === 0 ? (
                      <div className="dash-empty-state">Aucun message dans ce fil.</div>
                    ) : (
                      threadMessages.map((m) => {
                        const senderIsAdmin = m.sender?.role === 'admin';
                        const peerId =
                          String(m.sender?._id) === String(activeThread.participantA?._id)
                            ? activeThread.participantB?._id
                            : activeThread.participantA?._id;
                        return (
                          <div
                            key={m._id}
                            style={{
                              background: senderIsAdmin ? 'rgba(56, 189, 248, 0.06)' : 'rgba(255, 255, 255, 0.03)',
                              border: '1px solid #1e293b',
                              borderRadius: '8px',
                              padding: '10px 12px',
                              display: 'flex',
                              justifyContent: 'space-between',
                              gap: '10px',
                              alignItems: 'flex-start'
                            }}
                          >
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px', flexWrap: 'wrap' }}>
                                <strong style={{ fontSize: '12px', color: senderIsAdmin ? '#38bdf8' : '#fff' }}>
                                  {m.sender?.gamertag || 'Membre'}
                                </strong>
                                <span style={{ fontSize: '10px', color: '#64748b' }}>
                                  -&gt; {m.receiver?.gamertag} | {new Date(m.createdAt).toLocaleString('fr-FR')}
                                </span>
                              </div>
                              {m.content && (
                                <div style={{ fontSize: '13px', color: '#e2e8f0', lineHeight: 1.45, wordBreak: 'break-word' }}>
                                  {m.content}
                                </div>
                              )}
                              {m.mediaUrl && m.mediaType === 'image' && (
                                <img src={getImageUrl(m.mediaUrl)} alt="Media" style={{ maxWidth: '220px', borderRadius: '6px', marginTop: '6px' }} />
                              )}
                              {m.mediaUrl && m.mediaType === 'audio' && (
                                <audio controls src={getImageUrl(m.mediaUrl)} style={{ marginTop: '6px', maxWidth: '260px' }} />
                              )}
                              {m.mediaUrl && m.mediaType === 'video' && (
                                <video controls src={getImageUrl(m.mediaUrl)} style={{ maxWidth: '260px', borderRadius: '6px', marginTop: '6px' }} />
                              )}
                            </div>

                            {!senderIsAdmin && (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', flexShrink: 0 }}>
                                <button
                                  type="button"
                                  onClick={() =>
                                    openWarningModal({
                                      userId: m.sender?._id,
                                      gamertag: m.sender?.gamertag,
                                      peerId,
                                      messageId: m._id,
                                      messageExcerpt: m.content || `[${m.mediaType}]`
                                    })
                                  }
                                  style={{
                                    background: 'rgba(245, 158, 11, 0.14)',
                                    border: '1px solid rgba(245, 158, 11, 0.45)',
                                    color: '#fbbf24',
                                    padding: '4px 8px',
                                    borderRadius: '6px',
                                    fontSize: '10px',
                                    fontWeight: '800',
                                    cursor: 'pointer'
                                  }}
                                >
                                  Avertir
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleModerateMessage(m._id)}
                                  style={{
                                    background: 'rgba(230, 0, 0, 0.14)',
                                    border: '1px solid rgba(230, 0, 0, 0.4)',
                                    color: '#f87171',
                                    padding: '4px 8px',
                                    borderRadius: '6px',
                                    fontSize: '10px',
                                    fontWeight: '700',
                                    cursor: 'pointer'
                                  }}
                                  title="Retirer le message"
                                >
                                  <Trash2 size={11} />
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SOUS-ONGLET 2 : JOUEURS & HISTORIQUE AVERTISSEMENTS */}
      {subTab === 'discipline' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="dash-card">
            <div className="dash-card-header">
              <span className="dash-card-title">Suivi Disciplinaire des Membres ({playersDiscipline.length})</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '12px' }}>
              {playersDiscipline.map((p) => {
                const badge = SANCTION_BADGE(p.sanctionState);
                return (
                  <div key={p._id} style={{ background: '#070a12', border: `1px solid ${badge.border}`, borderRadius: '10px', padding: '14px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                      <div>
                        <strong style={{ color: '#fff', fontSize: '14px' }}>{p.gamertag}</strong>
                        <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                          {p.favoriteGame || 'DWT'} | {p.email}
                        </div>
                      </div>
                      <span style={{ fontSize: '11px', fontWeight: '800', padding: '3px 9px', borderRadius: '999px', background: badge.bg, color: badge.color, border: `1px solid ${badge.border}` }}>
                        {badge.label}
                      </span>
                    </div>

                    {/* Barre de jauge sur 7 */}
                    <div style={{ height: '6px', borderRadius: '999px', background: '#1e293b', overflow: 'hidden', marginTop: '10px' }}>
                      <div
                        style={{
                          height: '100%',
                          width: `${Math.min(100, ((p.sanctionState?.warningCount || 0) / 7) * 100)}%`,
                          background: badge.color
                        }}
                      />
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '10px', gap: '8px' }}>
                      <span style={{ fontSize: '11px', color: '#cbd5e1' }}>
                        {p.sanctionState?.sanctionLabel || 'Conforme'}
                      </span>
                      <button
                        type="button"
                        onClick={() => openWarningModal({ userId: p._id, gamertag: p.gamertag })}
                        style={{
                          background: 'rgba(245, 158, 11, 0.16)',
                          border: '1px solid #f59e0b',
                          color: '#fbbf24',
                          padding: '5px 10px',
                          borderRadius: '6px',
                          fontSize: '11px',
                          fontWeight: '800',
                          cursor: 'pointer'
                        }}
                      >
                        + Avertissement
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="dash-card">
            <div className="dash-card-header">
              <span className="dash-card-title">Journal des Avertissements ({warningsHistory.length})</span>
            </div>
            {warningsHistory.length === 0 ? (
              <div className="dash-empty-state">Aucun avertissement enregistre.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {warningsHistory.map((w) => (
                  <div
                    key={w._id}
                    style={{
                      background: '#070a12',
                      border: `1px solid ${w.isRevoked ? '#1e293b' : 'rgba(245, 158, 11, 0.4)'}`,
                      borderRadius: '8px',
                      padding: '10px 14px',
                      opacity: w.isRevoked ? 0.6 : 1,
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '12px',
                      flexWrap: 'wrap'
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '13px', fontWeight: '800', color: '#fff' }}>
                        {w.gamertag} — Avertissement #{w.warningNumberAtIssue}{' '}
                        {w.triggeredSanction !== 'none' && (
                          <span style={{ color: '#f87171', fontSize: '11px' }}>({w.triggeredSanction})</span>
                        )}
                        {w.isRevoked && <span style={{ color: '#94a3b8', fontSize: '11px' }}> [ANNULE]</span>}
                      </div>
                      <div style={{ fontSize: '12px', color: '#cbd5e1', marginTop: '2px' }}>
                        <strong>Regle :</strong> {w.ruleTitle} | <strong>Motif :</strong> {w.reason}
                      </div>
                      {w.messageExcerpt && (
                        <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}>
                          Extrait : "{w.messageExcerpt}"
                        </div>
                      )}
                      <div style={{ fontSize: '10px', color: '#64748b', marginTop: '3px' }}>
                        Par {w.issuedByGamertag} le {new Date(w.createdAt).toLocaleString('fr-FR')}
                      </div>
                    </div>

                    {!w.isRevoked && (
                      <button
                        type="button"
                        onClick={() => handleRevokeWarning(w._id)}
                        className="btn-dash-approve"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11px' }}
                      >
                        <RotateCcw size={12} /> Annuler l avertissement
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SOUS-ONGLET 3 : REGLES & CONDITIONS DWT */}
      {subTab === 'rules' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="dash-card">
            <div className="dash-card-header">
              <span className="dash-card-title">Ajouter une Regle Officielle (Inscription, Recrutement & Espace Joueur)</span>
            </div>
            <form onSubmit={handleCreateRule} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
                <div className="dash-form-group" style={{ marginBottom: 0 }}>
                  <label className="dash-form-label">Titre de la regle *</label>
                  <input
                    type="text"
                    required
                    className="dash-form-input"
                    placeholder="Ex : Respect des coequipiers et interdiction des insultes"
                    value={ruleForm.title}
                    onChange={(e) => setRuleForm({ ...ruleForm, title: e.target.value })}
                  />
                </div>
                <div className="dash-form-group" style={{ marginBottom: 0 }}>
                  <label className="dash-form-label">Code / Expression terrain (ex: Sabben la / Klem zeyed la)</label>
                  <input
                    type="text"
                    className="dash-form-input"
                    placeholder="Ex : Sabben la / Klem zeyed la / Lbeki la"
                    value={ruleForm.tunisianCodeLabel}
                    onChange={(e) => setRuleForm({ ...ruleForm, tunisianCodeLabel: e.target.value })}
                  />
                </div>
                <div className="dash-form-group" style={{ marginBottom: 0 }}>
                  <label className="dash-form-label">Gravite</label>
                  <select
                    className="dash-form-input"
                    value={ruleForm.severity}
                    onChange={(e) => setRuleForm({ ...ruleForm, severity: e.target.value })}
                  >
                    <option value="standard">Standard</option>
                    <option value="majeure">Majeure</option>
                    <option value="critique">Critique (Tolerance Zero)</option>
                  </select>
                </div>
              </div>

              <div className="dash-form-group" style={{ marginBottom: 0 }}>
                <label className="dash-form-label">Explication detaillee *</label>
                <textarea
                  rows={2}
                  required
                  className="dash-form-textarea"
                  placeholder="Precisez la condition que le candidat accepte avant le recrutement..."
                  value={ruleForm.description}
                  onChange={(e) => setRuleForm({ ...ruleForm, description: e.target.value })}
                />
              </div>

              <div>
                <button type="submit" className="btn-rejoindre" disabled={savingRule} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <Plus size={14} /> {savingRule ? 'Ajout...' : 'Ajouter au Reglement Officiel'}
                </button>
              </div>
            </form>
          </div>

          <div className="dash-card">
            <div className="dash-card-header">
              <span className="dash-card-title">Reglement & Charte Actuelle ({rules.length})</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {rules.map((r, idx) => (
                <div
                  key={r._id}
                  style={{
                    background: '#070a12',
                    border: '1px solid #1e293b',
                    borderRadius: '10px',
                    padding: '12px 14px',
                    opacity: r.isActive ? 1 : 0.55,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '12px',
                    flexWrap: 'wrap'
                  }}
                >
                  <div style={{ flex: 1, minWidth: '240px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <strong style={{ color: '#fff', fontSize: '13px' }}>
                        #{idx + 1} — {r.title}
                      </strong>
                      {r.tunisianCodeLabel && (
                        <span style={{ fontSize: '10px', padding: '2px 7px', borderRadius: '4px', background: 'rgba(230,0,0,0.16)', border: '1px solid rgba(230,0,0,0.45)', color: '#fca5a5', fontWeight: '700' }}>
                          {r.tunisianCodeLabel}
                        </span>
                      )}
                      <span style={{ fontSize: '10px', padding: '2px 7px', borderRadius: '4px', background: 'rgba(56,189,248,0.14)', color: '#38bdf8', fontWeight: '700', textTransform: 'uppercase' }}>
                        {r.severity}
                      </span>
                    </div>
                    <div style={{ fontSize: '12px', color: '#cbd5e1', marginTop: '4px', lineHeight: 1.45 }}>
                      {r.description}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button type="button" className="btn-dash-approve" onClick={() => handleToggleRule(r)} style={{ fontSize: '11px' }}>
                      {r.isActive ? 'Desactiver' : 'Activer'}
                    </button>
                    <button type="button" className="btn-dash-reject" onClick={() => handleDeleteRule(r._id)} style={{ fontSize: '11px' }}>
                      Supprimer
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODAL ATTRIBUTION AVERTISSEMENT */}
      {warningTarget && (
        <div className="dash-modal-overlay" onClick={() => setWarningTarget(null)}>
          <div className="dash-modal-box" style={{ maxWidth: '520px' }} onClick={(e) => e.stopPropagation()}>
            <div className="dash-modal-header">
              <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AlertTriangle size={18} color="#fbbf24" />
                Avertir {warningTarget.gamertag}
              </h3>
              <button type="button" className="dash-modal-close" onClick={() => setWarningTarget(null)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleIssueWarning} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {warningTarget.messageExcerpt && (
                <div style={{ background: '#070a12', border: '1px solid #334155', borderRadius: '8px', padding: '10px', fontSize: '12px', color: '#cbd5e1' }}>
                  <strong>Extrait selectionne :</strong> "{warningTarget.messageExcerpt}"
                </div>
              )}

              <div className="dash-form-group" style={{ marginBottom: 0 }}>
                <label className="dash-form-label">Regle enfreinte</label>
                <select
                  className="dash-form-input"
                  value={warnForm.ruleId}
                  onChange={(e) => setWarnForm({ ...warnForm, ruleId: e.target.value })}
                >
                  {rules.map((r) => (
                    <option key={r._id} value={r._id}>
                      {r.title} {r.tunisianCodeLabel ? `(${r.tunisianCodeLabel})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="dash-form-group" style={{ marginBottom: 0 }}>
                <label className="dash-form-label">Motif detaille de la sanction *</label>
                <textarea
                  rows={3}
                  required
                  className="dash-form-textarea"
                  placeholder="Expliquez le manquement constate dans la conversation ou en equipe..."
                  value={warnForm.reason}
                  onChange={(e) => setWarnForm({ ...warnForm, reason: e.target.value })}
                />
              </div>

              <div style={{ fontSize: '11px', color: '#fbbf24', background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.35)', borderRadius: '8px', padding: '8px 10px' }}>
                Bareme automatique : 3 avertissements = 1 sem sans matchs/tournois (meme amicaux) | 5 = espace ferme 2 sem | 7 = exclusion definitive.
              </div>

              <div className="dash-modal-btn-row">
                <button type="button" className="btn-dash-approve" onClick={() => setWarningTarget(null)}>
                  Annuler
                </button>
                <button type="submit" className="btn-dash-reject" disabled={submittingWarn}>
                  {submittingWarn ? 'Enregistrement...' : 'Confirmer Avertissement'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ModerationAdminSection;
