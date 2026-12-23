import React, { useState, useEffect, useRef } from 'react';
import {
  Mail,
  ShieldCheck,
  KeyRound,
  Save,
  RefreshCw,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  UserCheck
} from 'lucide-react';
import API from '../services/api';
import { useAuth } from '../context/AuthContext';
import { getImageUrl } from '../utils/imageUrl';

const AdminSettingsSection = ({ showToast }) => {
  const { user, updateUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [showCurrentPwd, setShowCurrentPwd] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);
  const avatarInputRef = useRef(null);

  const [adminAccounts, setAdminAccounts] = useState([]);
  const [systemEmailConfig, setSystemEmailConfig] = useState({
    adminAlertEmail: '',
    smtpSenderEmail: ''
  });

  const [selectedAdminId, setSelectedAdminId] = useState('');
  const [formData, setFormData] = useState({
    newEmail: '',
    gamertag: '',
    newPassword: '',
    currentPassword: '',
    syncSystemAdminEmail: true
  });

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const res = await API.get('/auth/admin-settings');
      if (res.data?.success) {
        const list = res.data.adminAccounts || [];
        setAdminAccounts(list);
        setSystemEmailConfig(res.data.systemEmailConfig || { adminAlertEmail: '', smtpSenderEmail: '' });

        const currentId = String(res.data.currentAdminId || user?._id || '');
        const chosen = list.find((a) => String(a._id) === currentId) || list[0];
        if (chosen) {
          setSelectedAdminId(String(chosen._id));
          setFormData((prev) => ({
            ...prev,
            newEmail: chosen.email || '',
            gamertag: chosen.gamertag || '',
            currentPassword: '',
            newPassword: ''
          }));
        }
      }
    } catch (err) {
      showToast?.(
        err.response?.data?.message || 'Impossible de charger les paramètres administrateur.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleSelectAdmin = (adm) => {
    setSelectedAdminId(String(adm._id));
    setFormData((prev) => ({
      ...prev,
      newEmail: adm.email || '',
      gamertag: adm.gamertag || '',
      newPassword: '',
      currentPassword: ''
    }));
  };

  const handleAdminAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const body = new FormData();
      body.append('file', file);
      const upRes = await API.post('/upload', body, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      const uploadedPath = upRes.data?.fileUrl || upRes.data?.filePath || upRes.data?.url;
      if (uploadedPath) {
        const saveRes = await API.put('/auth/avatar', { avatar: uploadedPath });
        if (saveRes.data?.success && saveRes.data?.user) {
          updateUser?.(saveRes.data.user);
          setAdminAccounts((prev) =>
            prev.map((a) =>
              String(a._id) === String(saveRes.data.user._id)
                ? { ...a, avatar: uploadedPath }
                : a
            )
          );
          showToast?.('Photo de profil administrateur mise à jour.', 'success');
        }
      }
    } catch (err) {
      showToast?.(err.response?.data?.message || 'Erreur lors du changement de photo.', 'error');
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.newEmail.trim()) {
      showToast?.('Veuillez saisir la nouvelle adresse email administrateur.', 'error');
      return;
    }
    if (!formData.currentPassword.trim()) {
      showToast?.('Veuillez saisir votre mot de passe actuel pour confirmer la modification.', 'error');
      return;
    }

    setSaving(true);
    try {
      const res = await API.put('/auth/admin-settings', {
        targetAdminId: selectedAdminId,
        newEmail: formData.newEmail.trim(),
        gamertag: formData.gamertag.trim(),
        newPassword: formData.newPassword.trim(),
        currentPassword: formData.currentPassword,
        syncSystemAdminEmail: formData.syncSystemAdminEmail
      });

      if (res.data?.success) {
        if (res.data.adminAccounts) setAdminAccounts(res.data.adminAccounts);
        if (res.data.systemEmailConfig) setSystemEmailConfig(res.data.systemEmailConfig);
        if (res.data.isCurrentSessionAdmin && res.data.updatedAdmin) {
          updateUser?.(res.data.updatedAdmin);
        }
        setFormData((prev) => ({
          ...prev,
          currentPassword: '',
          newPassword: ''
        }));
        showToast?.(res.data.message || 'Email administrateur mis à jour avec succès.', 'success');
      }
    } catch (err) {
      showToast?.(
        err.response?.data?.message || 'Erreur lors de la mise à jour de l email administrateur.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* En-tête et état système */}
      <div className="dash-card">
        <div className="dash-card-header" style={{ flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <ShieldCheck size={20} color="#e60000" />
            <span className="dash-card-title">Gestion de l'Email & des Accès Administrateur</span>
          </div>
          <button
            type="button"
            onClick={fetchSettings}
            disabled={loading}
            className="bnav-player"
            style={{ padding: '6px 12px', fontSize: '11.5px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            <span>Actualiser</span>
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px', marginTop: '10px' }}>
          <div style={{ background: '#090d16', border: '1px solid #1e293b', borderLeft: '3px solid #e60000', borderRadius: '8px', padding: '12px 14px' }}>
            <div style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700 }}>
              Email Récepteur des Alertes Admin (ADMIN_EMAIL)
            </div>
            <div style={{ fontSize: '14px', fontWeight: 800, color: '#ffffff', marginTop: '4px' }}>
              {systemEmailConfig.adminAlertEmail || 'Non configuré'}
            </div>
          </div>

          <div style={{ background: '#090d16', border: '1px solid #1e293b', borderLeft: '3px solid #38bdf8', borderRadius: '8px', padding: '12px 14px' }}>
            <div style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700 }}>
              Expéditeur SMTP de la Plateforme (EMAIL_USER)
            </div>
            <div style={{ fontSize: '14px', fontWeight: 800, color: '#ffffff', marginTop: '4px' }}>
              {systemEmailConfig.smtpSenderEmail || 'Mode prévisualisation locale'}
            </div>
          </div>
        </div>
      </div>

      {/* Sélection du compte admin & Formulaire de changement d'email */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: '20px' }}>
        {/* Colonne 1 : Liste des comptes administrateurs */}
        <div className="dash-card" style={{ margin: 0 }}>
          <div className="dash-card-header">
            <span className="dash-card-title">Comptes Administrateurs ({adminAccounts.length})</span>
          </div>

          <input
            type="file"
            ref={avatarInputRef}
            accept="image/*"
            style={{ display: 'none' }}
            onChange={handleAdminAvatarChange}
          />

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '8px' }}>
            {adminAccounts.map((adm) => {
              const isSelected = String(adm._id) === selectedAdminId;
              const isMe = String(adm._id) === String(user?._id || user?.id);
              const isAlertTarget =
                adm.email &&
                systemEmailConfig.adminAlertEmail &&
                adm.email.toLowerCase() === systemEmailConfig.adminAlertEmail.toLowerCase();

              return (
                <div
                  key={adm._id}
                  onClick={() => handleSelectAdmin(adm)}
                  style={{
                    background: isSelected ? 'rgba(230, 0, 0, 0.1)' : '#090d16',
                    border: isSelected ? '1px solid #e60000' : '1px solid #1e293b',
                    borderRadius: '10px',
                    padding: '12px 14px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                    <img
                      src={getImageUrl(adm.avatar) || 'https://images.unsplash.com/photo-1566492031773-4f4e44671857?auto=format&fit=crop&w=150&q=80'}
                      alt={adm.gamertag}
                      style={{ width: '42px', height: '42px', borderRadius: '50%', objectFit: 'cover', border: '1px solid rgba(230,0,0,0.5)' }}
                    />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <strong style={{ color: '#ffffff', fontSize: '14px' }}>{adm.gamertag}</strong>
                        {isMe && (
                          <span style={{ fontSize: '10px', fontWeight: 800, padding: '1px 7px', borderRadius: '999px', background: 'rgba(56, 189, 248, 0.16)', color: '#38bdf8', border: '1px solid rgba(56, 189, 248, 0.4)' }}>
                            Votre Session
                          </span>
                        )}
                        {isAlertTarget && (
                          <span style={{ fontSize: '10px', fontWeight: 800, padding: '1px 7px', borderRadius: '999px', background: 'rgba(34, 197, 94, 0.16)', color: '#4ade80', border: '1px solid rgba(34, 197, 94, 0.4)' }}>
                            Alertes Actives
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: '12.5px', color: '#cbd5e1', marginTop: '2px', wordBreak: 'break-all' }}>
                        {adm.email}
                      </div>
                    </div>
                  </div>

                  {isMe && (
                    <button
                      type="button"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        avatarInputRef.current?.click();
                      }}
                      disabled={uploadingAvatar}
                      title="Changer ma photo de profil admin"
                      style={{
                        background: 'rgba(255,255,255,0.06)',
                        border: '1px solid #334155',
                        color: '#e2e8f0',
                        borderRadius: '6px',
                        padding: '6px 9px',
                        fontSize: '11px',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        flexShrink: 0
                      }}
                    >
                      <Camera size={12} />
                      <span>{uploadingAvatar ? '...' : 'Photo'}</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Colonne 2 : Formulaire de changement d'email et mot de passe admin */}
        <div className="dash-card" style={{ margin: 0 }}>
          <div className="dash-card-header">
            <span className="dash-card-title">Modifier l'Email Administrateur Sélectionné</span>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '8px' }}>
            <div className="dash-form-group" style={{ marginBottom: 0 }}>
              <label className="dash-form-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Mail size={13} color="#e60000" /> Nouvelle Adresse Email Administrateur *
              </label>
              <input
                type="email"
                required
                className="dash-form-input"
                placeholder="nouvel.admin@exemple.com"
                value={formData.newEmail}
                onChange={(e) => setFormData({ ...formData, newEmail: e.target.value })}
              />
            </div>

            <div className="dash-form-group" style={{ marginBottom: 0 }}>
              <label className="dash-form-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <UserCheck size={13} color="#38bdf8" /> Pseudo du Compte Admin
              </label>
              <input
                type="text"
                required
                className="dash-form-input"
                value={formData.gamertag}
                onChange={(e) => setFormData({ ...formData, gamertag: e.target.value })}
              />
            </div>

            <label
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '9px',
                background: '#090d16',
                border: '1px solid #1e293b',
                borderRadius: '8px',
                padding: '10px 12px',
                cursor: 'pointer',
                fontSize: '12px',
                color: '#cbd5e1',
                lineHeight: 1.45
              }}
            >
              <input
                type="checkbox"
                checked={formData.syncSystemAdminEmail}
                onChange={(e) => setFormData({ ...formData, syncSystemAdminEmail: e.target.checked })}
                style={{ marginTop: '2px', accentColor: '#e60000' }}
              />
              <span>
                Définir également cet email comme <strong>ADMIN_EMAIL</strong> officiel de la plateforme (réception des alertes de commandes, candidatures, messages et sécurité).
              </span>
            </label>

            <div className="dash-form-group" style={{ marginBottom: 0 }}>
              <label className="dash-form-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <KeyRound size={13} color="#94a3b8" /> Nouveau Mot de Passe (laisser vide pour conserver l'actuel)
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showNewPwd ? 'text' : 'password'}
                  className="dash-form-input"
                  placeholder="Optionnel (min. 6 caractères)"
                  value={formData.newPassword}
                  onChange={(e) => setFormData({ ...formData, newPassword: e.target.value })}
                  style={{ paddingRight: '38px' }}
                />
                <button
                  type="button"
                  onClick={() => setShowNewPwd(!showNewPwd)}
                  style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
                >
                  {showNewPwd ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <div className="dash-form-group" style={{ marginBottom: 0 }}>
              <label className="dash-form-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <CheckCircle2 size={13} color="#22c55e" /> Votre Mot de Passe Admin Actuel (Confirmation) *
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showCurrentPwd ? 'text' : 'password'}
                  required
                  className="dash-form-input"
                  placeholder="Saisissez votre mot de passe actuel pour valider"
                  value={formData.currentPassword}
                  onChange={(e) => setFormData({ ...formData, currentPassword: e.target.value })}
                  style={{ paddingRight: '38px' }}
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPwd(!showCurrentPwd)}
                  style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
                >
                  {showCurrentPwd ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="btn-dash-approve"
              style={{
                padding: '11px 16px',
                fontSize: '13px',
                fontWeight: 800,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                cursor: saving ? 'wait' : 'pointer'
              }}
            >
              <Save size={15} />
              <span>{saving ? 'Enregistrement...' : 'Enregistrer le Nouvel Email Admin'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default AdminSettingsSection;
