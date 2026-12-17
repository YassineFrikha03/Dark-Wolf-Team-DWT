import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Upload,
  ShieldCheck,
  AlertTriangle,
  RefreshCw,
  User,
  Globe,
  Phone,
  Gamepad2,
  Link2,
  Check,
  KeyRound
} from 'lucide-react';
import API from '../services/api';
import { getImageUrl } from '../utils/imageUrl';
import {
  ALLOWED_GAMES,
  IN_GAME_ROLES,
  computeUnifiedNicknameCheck
} from '../utils/nicknamePolicy';

const EditPlayerProfileModal = ({ isOpen, onClose, user, onSaved, showToast, onOpenCredentialRequest }) => {
  const [formData, setFormData] = useState({
    gamertag: '',
    firstName: '',
    lastName: '',
    realName: '',
    nationality: '',
    phone: '',
    discordTag: '',
    favoriteGame: 'Valorant',
    inGameRole: '',
    gamesPlayed: ['Valorant'],
    gameNicknames: {},
    bio: '',
    avatar: '',
    socialLinks: { twitch: '', youtube: '', twitter: '', discord: '' }
  });
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen || !user) return;
    const fav = user.favoriteGame || 'Valorant';
    const baseGames = Array.isArray(user.gamesPlayed) && user.gamesPlayed.length > 0
      ? user.gamesPlayed
      : [fav];
    const normalizedNicknames =
      user.gameNicknames && typeof user.gameNicknames === 'object'
        ? { ...user.gameNicknames }
        : {};
    const discVal = user.discordTag || user.socialLinks?.discord || '';

    const rawReal = String(user.realName || '').trim().replace(/\s+/g, ' ');
    const isPseudoReal =
      rawReal && user.gamertag && rawReal.toLowerCase() === String(user.gamertag).trim().toLowerCase();
    const safeReal = isPseudoReal ? '' : rawReal;
    const realParts = safeReal ? safeReal.split(' ').filter(Boolean) : [];
    const initFirst = user.firstName || (realParts.length >= 1 ? realParts[0] : '');
    const initLast = user.lastName || (realParts.length >= 2 ? realParts.slice(1).join(' ') : '');

    setFormData({
      gamertag: user.gamertag || '',
      firstName: initFirst,
      lastName: initLast,
      realName: `${initFirst} ${initLast}`.trim() || safeReal,
      nationality: user.nationality || '',
      phone: user.phone || '',
      discordTag: discVal,
      favoriteGame: fav,
      inGameRole: user.inGameRole || '',
      gamesPlayed: baseGames,
      gameNicknames: normalizedNicknames,
      bio: user.bio || '',
      avatar: user.avatar || '',
      socialLinks: {
        twitch: user.socialLinks?.twitch || '',
        youtube: user.socialLinks?.youtube || '',
        twitter: user.socialLinks?.twitter || '',
        discord: discVal
      }
    });
  }, [isOpen, user]);

  if (!isOpen) return null;

  const nicknameAudit = computeUnifiedNicknameCheck(formData);

  const handleToggleGame = (game) => {
    setFormData((prev) => {
      const exists = prev.gamesPlayed.includes(game);
      let nextGames;
      const nextNicks = { ...prev.gameNicknames };
      if (exists) {
        nextGames = prev.gamesPlayed.filter((g) => g !== game);
        if (nextGames.length === 0) nextGames = [game];
      } else {
        nextGames = [...prev.gamesPlayed, game];
        if (!nextNicks[game] && prev.gamertag.trim()) {
          nextNicks[game] = prev.gamertag.trim();
        }
      }
      const nextFav = nextGames.includes(prev.favoriteGame) ? prev.favoriteGame : nextGames[0];
      return {
        ...prev,
        gamesPlayed: nextGames,
        favoriteGame: nextFav,
        gameNicknames: nextNicks
      };
    });
  };

  const handleSyncEverywhere = () => {
    const cleanTag = formData.gamertag.trim();
    if (cleanTag.length < 2) {
      showToast?.('Saisissez d abord un Gamertag DWT valide (min 2 caractères).', 'error');
      return;
    }
    const syncedGames = Array.from(
      new Set([...(formData.gamesPlayed || []), formData.favoriteGame].filter(Boolean))
    );
    const nextNicknames = { ...formData.gameNicknames };
    syncedGames.forEach((g) => {
      nextNicknames[g] = cleanTag;
    });

    setFormData((prev) => ({
      ...prev,
      gamesPlayed: syncedGames,
      discordTag: cleanTag,
      gameNicknames: nextNicknames,
      socialLinks: {
        ...prev.socialLinks,
        discord: cleanTag
      }
    }));
    showToast?.(`Pseudo "${cleanTag}" appliqué sur Discord et tous vos jeux sélectionnés.`, 'info');
  };

  const persistAvatarDirectly = async (avatarUrl) => {
    const cleanUrl = String(avatarUrl || '').trim();
    if (!cleanUrl) return;
    const avatarRes = await API.put('/auth/avatar', { avatar: cleanUrl });
    if (avatarRes.data?.success && avatarRes.data?.user) {
      onSaved?.(avatarRes.data.user);
    }
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const body = new FormData();
      body.append('file', file);
      const res = await API.post('/upload', body, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      const uploadedPath = res.data?.fileUrl || res.data?.filePath || res.data?.url;
      if (uploadedPath) {
        setFormData((prev) => ({ ...prev, avatar: uploadedPath }));
        await persistAvatarDirectly(uploadedPath);
        showToast?.('Votre nouvelle photo de profil a été enregistrée immédiatement.', 'success');
      }
    } catch (err) {
      showToast?.(err.response?.data?.message || 'Erreur lors du téléversement de l avatar', 'error');
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const audit = computeUnifiedNicknameCheck(formData);
    if (audit.hasMismatch) {
      showToast?.(audit.errors[0], 'error', 5500);
      return;
    }

    const composedRealName = `${(formData.firstName || '').trim()} ${(formData.lastName || '').trim()}`
      .trim()
      .replace(/\s+/g, ' ');
    if (
      composedRealName &&
      formData.gamertag.trim() &&
      composedRealName.toLowerCase() === formData.gamertag.trim().toLowerCase()
    ) {
      showToast?.(
        'Veuillez indiquer vos vrais Nom et Prénom civils (et non votre pseudo / gamertag).',
        'error',
        5500
      );
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...formData,
        firstName: (formData.firstName || '').trim(),
        lastName: (formData.lastName || '').trim(),
        realName: composedRealName,
        socialLinks: {
          ...formData.socialLinks,
          discord: formData.discordTag.trim()
        }
      };
      const res = await API.put('/auth/profile', payload);
      if (res.data?.success) {
        onSaved?.(res.data.user);
        showToast?.(res.data.message || 'Profil mis à jour avec succès !', 'success');
        onClose?.();
      }
    } catch (err) {
      showToast?.(err.response?.data?.message || 'Erreur lors de la mise à jour du profil', 'error', 5500);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="dash-modal-backdrop"
      style={{ zIndex: 9999, padding: '16px', overflowY: 'auto', alignItems: 'flex-start' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        className="dash-modal-box"
        style={{
          width: '100%',
          maxWidth: '760px',
          margin: '24px auto',
          maxHeight: '90vh',
          overflowY: 'auto',
          padding: '26px'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', borderBottom: '1px solid #1e293b', paddingBottom: '12px' }}>
          <div>
            <h3 className="dash-modal-title" style={{ margin: 0 }}>
              Modifier Mon Profil & Identité Unifiée
            </h3>
            <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>
              Renseignez vos informations personnelles et assurez la cohérence exacte de votre pseudo partout.
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid #1e293b', borderRadius: '8px', width: '34px', height: '34px', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Bannière Règle Officielle Pseudo Unifié */}
        <div
          style={{
            padding: '12px 16px',
            borderRadius: '10px',
            marginBottom: '18px',
            background: nicknameAudit.hasMismatch
              ? 'rgba(230, 0, 0, 0.14)'
              : nicknameAudit.compliant
                ? 'rgba(34, 197, 94, 0.12)'
                : 'rgba(245, 158, 11, 0.12)',
            border: nicknameAudit.hasMismatch
              ? '1px solid rgba(230, 0, 0, 0.6)'
              : nicknameAudit.compliant
                ? '1px solid rgba(34, 197, 94, 0.5)'
                : '1px solid rgba(245, 158, 11, 0.45)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            flexWrap: 'wrap'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', flex: 1 }}>
            {nicknameAudit.compliant ? (
              <ShieldCheck size={20} color="#4ade80" style={{ flexShrink: 0, marginTop: '2px' }} />
            ) : (
              <AlertTriangle size={20} color={nicknameAudit.hasMismatch ? '#f87171' : '#fbbf24'} style={{ flexShrink: 0, marginTop: '2px' }} />
            )}
            <div style={{ fontSize: '12px', lineHeight: 1.45, color: '#e2e8f0' }}>
              <strong style={{ color: '#fff', display: 'block', marginBottom: '2px' }}>
                Règle Officielle : Pseudo identique (Espace DWT = Discord = Tous vos Jeux)
              </strong>
              {nicknameAudit.hasMismatch
                ? nicknameAudit.errors[0]
                : nicknameAudit.compliant
                  ? 'Identité unifiée conforme sur votre espace DWT, Discord et tous vos jeux.'
                  : 'Complétez votre pseudo Discord et vos pseudos in-game à l identique pour certifier votre profil.'}
            </div>
          </div>

          <button
            type="button"
            onClick={handleSyncEverywhere}
            style={{
              background: 'rgba(56, 189, 248, 0.16)',
              border: '1px solid #38bdf8',
              color: '#38bdf8',
              padding: '7px 12px',
              borderRadius: '8px',
              fontSize: '11px',
              fontWeight: '800',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              whiteSpace: 'nowrap'
            }}
          >
            <RefreshCw size={13} />
            <span>Synchroniser partout</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {/* Aperçu Avatar + Upload */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap', background: '#070a12', border: '1px solid #1e293b', borderRadius: '10px', padding: '14px' }}>
            <img
              src={getImageUrl(formData.avatar) || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(formData.gamertag || 'DWT')}`}
              alt="Aperçu Avatar"
              style={{ width: '64px', height: '64px', borderRadius: '50%', objectFit: 'cover', border: '2px solid var(--red-primary)', background: '#0d1322' }}
            />
            <div style={{ flex: 1, minWidth: '220px' }}>
              <div style={{ fontSize: '12px', fontWeight: '800', color: '#fff', marginBottom: '6px' }}>
                Avatar / Photo de Profil
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <input
                  type="file"
                  accept="image/*"
                  ref={fileInputRef}
                  style={{ display: 'none' }}
                  onChange={handleAvatarUpload}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingAvatar}
                  style={{
                    background: 'rgba(230, 0, 0, 0.16)',
                    border: '1px solid var(--red-primary)',
                    color: '#fff',
                    padding: '6px 12px',
                    borderRadius: '6px',
                    fontSize: '11px',
                    fontWeight: '700',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <Upload size={13} />
                  <span>{uploadingAvatar ? 'Upload...' : 'Importer une photo'}</span>
                </button>
                <input
                  type="text"
                  className="dash-form-input"
                  placeholder="Ou coller une URL d image..."
                  value={formData.avatar}
                  onChange={(e) => setFormData({ ...formData, avatar: e.target.value })}
                  style={{ flex: 1, minWidth: '180px', padding: '6px 10px', fontSize: '12px' }}
                />
                {formData.avatar && formData.avatar !== user?.avatar && (
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={async () => {
                      setUploadingAvatar(true);
                      try {
                        await persistAvatarDirectly(formData.avatar);
                        showToast?.('Photo de profil mise à jour avec succès.', 'success');
                      } catch (err) {
                        showToast?.(err.response?.data?.message || 'Erreur sauvegarde photo', 'error');
                      } finally {
                        setUploadingAvatar(false);
                      }
                    }}
                    style={{
                      background: 'rgba(34, 197, 94, 0.16)',
                      border: '1px solid #22c55e',
                      color: '#4ade80',
                      padding: '6px 12px',
                      borderRadius: '6px',
                      fontSize: '11px',
                      fontWeight: '700',
                      cursor: 'pointer'
                    }}
                  >
                    Appliquer cette photo
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Section 1 : Identité Unifiée & Jeu Principal */}
          <div style={{ background: '#070a12', border: '1px solid #1e293b', borderRadius: '10px', padding: '16px' }}>
            <div style={{ fontSize: '12px', fontWeight: '800', color: '#fff', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Gamepad2 size={15} color="var(--red-primary)" /> Identité Esport & Pseudo Unifié
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
              <div className="dash-form-group" style={{ marginBottom: 0 }}>
                <label className="dash-form-label">Gamertag Officiel DWT *</label>
                <input
                  type="text"
                  className="dash-form-input"
                  value={formData.gamertag}
                  onChange={(e) => setFormData({ ...formData, gamertag: e.target.value })}
                  required
                />
              </div>

              <div className="dash-form-group" style={{ marginBottom: 0 }}>
                <label className="dash-form-label">
                  Pseudo Discord Officiel {nicknameAudit.discordMatched ? '(Identique OK)' : ''}
                </label>
                <input
                  type="text"
                  className="dash-form-input"
                  placeholder={`Doit être : ${formData.gamertag || 'VotreGamertag'}`}
                  value={formData.discordTag}
                  onChange={(e) => setFormData({
                    ...formData,
                    discordTag: e.target.value,
                    socialLinks: { ...formData.socialLinks, discord: e.target.value }
                  })}
                  style={{
                    borderColor: formData.discordTag && !nicknameAudit.discordMatched ? '#ef4444' : undefined
                  }}
                />
              </div>

              <div className="dash-form-group" style={{ marginBottom: 0 }}>
                <label className="dash-form-label">Jeu Principal</label>
                <select
                  className="dash-form-input"
                  value={formData.favoriteGame}
                  onChange={(e) => {
                    const nextFav = e.target.value;
                    setFormData((prev) => ({
                      ...prev,
                      favoriteGame: nextFav,
                      gamesPlayed: prev.gamesPlayed.includes(nextFav) ? prev.gamesPlayed : [nextFav, ...prev.gamesPlayed],
                      gameNicknames: {
                        ...prev.gameNicknames,
                        [nextFav]: prev.gameNicknames[nextFav] || prev.gamertag.trim()
                      }
                    }));
                  }}
                >
                  {ALLOWED_GAMES.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>

              <div className="dash-form-group" style={{ marginBottom: 0 }}>
                <label className="dash-form-label">Rôle en jeu</label>
                <select
                  className="dash-form-input"
                  value={formData.inGameRole}
                  onChange={(e) => setFormData({ ...formData, inGameRole: e.target.value })}
                >
                  <option value="">Sélectionner un rôle...</option>
                  {IN_GAME_ROLES.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Sélection multi-jeux + pseudo par jeu */}
            <div style={{ marginTop: '14px' }}>
              <label className="dash-form-label" style={{ display: 'block', marginBottom: '8px' }}>
                Jeux pratiqués & Pseudos en jeu (chaque jeu doit porter exactement "{formData.gamertag || '...'}")
              </label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
                {ALLOWED_GAMES.map((game) => {
                  const selected = formData.gamesPlayed.includes(game);
                  return (
                    <button
                      key={game}
                      type="button"
                      onClick={() => handleToggleGame(game)}
                      style={{
                        padding: '5px 11px',
                        borderRadius: '16px',
                        fontSize: '11px',
                        fontWeight: '700',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        background: selected ? 'rgba(230, 0, 0, 0.2)' : '#0d1322',
                        border: selected ? '1px solid var(--red-primary)' : '1px solid #1e293b',
                        color: selected ? '#fff' : '#94a3b8'
                      }}
                    >
                      {selected && <Check size={12} color="var(--red-primary)" />}
                      <span>{game}</span>
                    </button>
                  );
                })}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '10px' }}>
                {formData.gamesPlayed.map((game) => {
                  const val = formData.gameNicknames[game] || '';
                  const matches = val.trim() !== '' && val.trim().toLowerCase() === formData.gamertag.trim().toLowerCase();
                  const mismatch = val.trim() !== '' && !matches;
                  return (
                    <div key={game} style={{ background: '#0b101b', border: mismatch ? '1px solid #ef4444' : matches ? '1px solid rgba(34, 197, 94, 0.45)' : '1px solid #1e293b', borderRadius: '8px', padding: '10px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', marginBottom: '4px' }}>
                        <strong style={{ color: '#fff' }}>Pseudo {game}</strong>
                        <span style={{ color: mismatch ? '#f87171' : matches ? '#4ade80' : '#94a3b8', fontWeight: '700' }}>
                          {mismatch ? 'Différent' : matches ? 'Conforme' : 'Requis'}
                        </span>
                      </div>
                      <input
                        type="text"
                        className="dash-form-input"
                        placeholder={formData.gamertag || 'Même pseudo DWT'}
                        value={val}
                        onChange={(e) => setFormData((prev) => ({
                          ...prev,
                          gameNicknames: { ...prev.gameNicknames, [game]: e.target.value }
                        }))}
                        style={{ padding: '6px 9px', fontSize: '12px' }}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Section 2 : Informations Personnelles & Coordonnées Boutique */}
          <div style={{ background: '#070a12', border: '1px solid #1e293b', borderRadius: '10px', padding: '16px' }}>
            <div style={{ fontSize: '12px', fontWeight: '800', color: '#fff', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <User size={15} color="#38bdf8" /> Informations Personnelles & Livraison Boutique
            </div>
            <div style={{ fontSize: '11px', color: '#94a3b8', marginBottom: '12px' }}>
              Votre vrai Prénom, Nom de famille (pas votre pseudo) et Téléphone seront automatiquement pré-remplis lors de vos commandes sur la boutique.
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '12px' }}>
              <div className="dash-form-group" style={{ marginBottom: 0 }}>
                <label className="dash-form-label">Prénom réel (pas le pseudo)</label>
                <input
                  type="text"
                  className="dash-form-input"
                  placeholder="Ex : Yassine"
                  value={formData.firstName}
                  onChange={(e) => {
                    const nextFirst = e.target.value;
                    setFormData({
                      ...formData,
                      firstName: nextFirst,
                      realName: `${nextFirst.trim()} ${(formData.lastName || '').trim()}`.trim()
                    });
                  }}
                />
              </div>

              <div className="dash-form-group" style={{ marginBottom: 0 }}>
                <label className="dash-form-label">Nom de famille réel</label>
                <input
                  type="text"
                  className="dash-form-input"
                  placeholder="Ex : Frikha"
                  value={formData.lastName}
                  onChange={(e) => {
                    const nextLast = e.target.value;
                    setFormData({
                      ...formData,
                      lastName: nextLast,
                      realName: `${(formData.firstName || '').trim()} ${nextLast.trim()}`.trim()
                    });
                  }}
                />
              </div>

              <div className="dash-form-group" style={{ marginBottom: 0 }}>
                <label className="dash-form-label" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Globe size={12} /> Nationalité / Pays
                </label>
                <input
                  type="text"
                  className="dash-form-input"
                  placeholder="Ex : Tunisie"
                  value={formData.nationality}
                  onChange={(e) => setFormData({ ...formData, nationality: e.target.value })}
                />
              </div>

              <div className="dash-form-group" style={{ marginBottom: 0 }}>
                <label className="dash-form-label" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Phone size={12} /> Numéro de Téléphone
                </label>
                <input
                  type="tel"
                  className="dash-form-input"
                  placeholder="Ex : +216 55 123 456"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                />
              </div>
            </div>

            <div className="dash-form-group" style={{ marginTop: '12px', marginBottom: 0 }}>
              <label className="dash-form-label">Biographie / Parcours Esport</label>
              <textarea
                rows={3}
                className="dash-form-textarea"
                placeholder="Présentez votre style de jeu, vos disponibilités scrims et votre palmarès..."
                value={formData.bio}
                onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
              />
            </div>
          </div>

          {/* Section Securite Email & Mot de passe */}
          <div style={{ background: '#070a12', border: '1px solid rgba(56, 189, 248, 0.3)', borderRadius: '10px', padding: '14px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontSize: '12px', fontWeight: '800', color: '#fff', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <KeyRound size={15} color="#38bdf8" /> Email & Mot de Passe ({user?.email})
              </div>
              <p style={{ fontSize: '11px', color: '#94a3b8', margin: '4px 0 0', lineHeight: 1.45 }}>
                Tout changement d email ou de mot de passe passe par une demande a l administration et une double verification par email.
              </p>
            </div>
            {onOpenCredentialRequest && (
              <button
                type="button"
                onClick={() => {
                  onClose?.();
                  onOpenCredentialRequest();
                }}
                style={{
                  background: 'rgba(56, 189, 248, 0.16)',
                  border: '1px solid #38bdf8',
                  color: '#38bdf8',
                  padding: '8px 14px',
                  borderRadius: '8px',
                  fontSize: '11px',
                  fontWeight: '800',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  whiteSpace: 'nowrap'
                }}
              >
                <KeyRound size={13} /> Modifier Email / Mot de Passe
              </button>
            )}
          </div>

          {/* Section 3 : Réseaux Streaming & Communauté */}
          <div style={{ background: '#070a12', border: '1px solid #1e293b', borderRadius: '10px', padding: '16px' }}>
            <div style={{ fontSize: '12px', fontWeight: '800', color: '#fff', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Link2 size={15} color="#a855f7" /> Chaînes & Réseaux Officiels
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
              <div className="dash-form-group" style={{ marginBottom: 0 }}>
                <label className="dash-form-label">Twitch</label>
                <input
                  type="text"
                  className="dash-form-input"
                  placeholder="https://twitch.tv/..."
                  value={formData.socialLinks.twitch}
                  onChange={(e) => setFormData({ ...formData, socialLinks: { ...formData.socialLinks, twitch: e.target.value } })}
                />
              </div>
              <div className="dash-form-group" style={{ marginBottom: 0 }}>
                <label className="dash-form-label">YouTube</label>
                <input
                  type="text"
                  className="dash-form-input"
                  placeholder="https://youtube.com/@..."
                  value={formData.socialLinks.youtube}
                  onChange={(e) => setFormData({ ...formData, socialLinks: { ...formData.socialLinks, youtube: e.target.value } })}
                />
              </div>
              <div className="dash-form-group" style={{ marginBottom: 0 }}>
                <label className="dash-form-label">X / Twitter</label>
                <input
                  type="text"
                  className="dash-form-input"
                  placeholder="https://x.com/..."
                  value={formData.socialLinks.twitter}
                  onChange={(e) => setFormData({ ...formData, socialLinks: { ...formData.socialLinks, twitter: e.target.value } })}
                />
              </div>
            </div>
          </div>

          <div className="dash-modal-btn-row" style={{ marginTop: '4px' }}>
            <button type="button" className="btn-dash-approve" onClick={onClose}>
              Annuler
            </button>
            <button type="submit" className="btn-dash-reject" disabled={saving || nicknameAudit.hasMismatch}>
              {saving ? 'Enregistrement...' : 'Enregistrer Mon Profil'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditPlayerProfileModal;
