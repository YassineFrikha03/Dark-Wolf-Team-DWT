import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  ExternalLink,
  ShieldCheck,
  Copy,
  Check,
  ArrowLeft,
  CheckCircle2,
  Award,
  Users,
  Sparkles,
  ChevronRight,
  ShoppingBag,
  Layers
} from 'lucide-react';
import API from '../services/api';
import { renderSponsorIcon } from './SponsorsAdminSection';
import { getImageUrl } from '../utils/imageUrl';
import {
  DEFAULT_ENRICHED_SPONSORS,
  enrichSponsorClient,
  matchSameSponsor
} from '../utils/sponsorEnrichment';
import '../styles/partnersShowcase.css';

const classifySponsorGroup = (sponsor) => {
  const hay = `${sponsor?.name || ''} ${sponsor?.category || ''} ${sponsor?.tier || ''}`.toLowerCase();
  if (hay.includes('boisson') || hay.includes('energy') || hay.includes('dubby')) return 'energy';
  if (hay.includes('discord') || hay.includes('twitch') || hay.includes('communaut') || hay.includes('diffus')) {
    return 'media';
  }
  if (hay.includes('apparel') || hay.includes('textile') || hay.includes('dark lab')) return 'apparel';
  return 'hardware';
};

const HUB_FILTERS = [
  { id: 'all', label: 'Tous les Partenaires' },
  { id: 'hardware', label: 'Hardware & Peripheriques' },
  { id: 'energy', label: 'Energie & Performance' },
  { id: 'media', label: 'Diffusion & Communaute' },
  { id: 'apparel', label: 'Apparel & Studio DWT' }
];

const PartnersModal = ({
  isOpen,
  selectedSponsor = null,
  onSelectSponsor,
  onClose,
  onOpenContact,
  onOpenShop,
  onOpenCustomStudio
}) => {
  const [sponsorsList, setSponsorsList] = useState(DEFAULT_ENRICHED_SPONSORS);
  const [activeSponsor, setActiveSponsor] = useState(() =>
    selectedSponsor ? enrichSponsorClient(selectedSponsor) : null
  );
  const [hubFilter, setHubFilter] = useState('all');
  const [copiedCode, setCopiedCode] = useState(null);

  useEffect(() => {
    setActiveSponsor(selectedSponsor ? enrichSponsorClient(selectedSponsor) : null);
  }, [selectedSponsor, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    API.get('/sponsors?active=true')
      .then((res) => {
        if (Array.isArray(res.data?.sponsors) && res.data.sponsors.length > 0) {
          const enrichedList = res.data.sponsors.map(enrichSponsorClient);
          setSponsorsList(enrichedList);

          if (selectedSponsor) {
            const matchedFromDb = enrichedList.find((item) => matchSameSponsor(item, selectedSponsor));
            if (matchedFromDb) {
              setActiveSponsor(matchedFromDb);
            }
          }
        }
      })
      .catch(() => {});
  }, [isOpen, selectedSponsor]);

  const resolvedActiveSponsor = useMemo(() => {
    if (!activeSponsor) return null;
    const found = sponsorsList.find((s) => matchSameSponsor(s, activeSponsor));
    return enrichSponsorClient(found || activeSponsor);
  }, [activeSponsor, sponsorsList]);

  const filteredSponsors = useMemo(() => {
    if (hubFilter === 'all') return sponsorsList;
    return sponsorsList.filter((s) => classifySponsorGroup(s) === hubFilter);
  }, [sponsorsList, hubFilter]);

  if (!isOpen) return null;

  const handleChooseSponsor = (sp) => {
    const next = sp ? enrichSponsorClient(sp) : null;
    setActiveSponsor(next);
    if (onSelectSponsor) {
      onSelectSponsor(next);
    }
  };

  const copyPromoCode = (code, e) => {
    if (e) e.stopPropagation();
    if (!code) return;
    navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2200);
  };

  const renderBrandVisual = (sp, size = 34) => {
    const accent = sp?.accentColor || '#cc2222';
    const logoSrc = sp?.logoUrl ? getImageUrl(sp.logoUrl) : '';
    return (
      <>
        {logoSrc ? (
          <img
            src={logoSrc}
            alt={sp.name}
            onError={(e) => {
              e.currentTarget.style.display = 'none';
              if (e.currentTarget.nextSibling) {
                e.currentTarget.nextSibling.style.display = 'flex';
              }
            }}
          />
        ) : null}
        <span
          style={{
            display: logoSrc ? 'none' : 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          {renderSponsorIcon(sp?.iconName || 'Zap', accent, size)}
        </span>
      </>
    );
  };

  const detailAccent = resolvedActiveSponsor?.accentColor || '#cc2222';
  const isInternalShopLink =
    resolvedActiveSponsor &&
    (resolvedActiveSponsor.websiteUrl === '#shop' ||
      String(resolvedActiveSponsor.name || '').toLowerCase().includes('dark lab'));

  const activePromoCount = sponsorsList.filter((s) => Boolean(s.promoCode)).length;

  return (
    <div
      className="dwt-partners-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`dwt-partners-shell ${resolvedActiveSponsor ? 'is-detail' : 'is-hub'}`}
        style={{
          '--sponsor-accent': resolvedActiveSponsor ? detailAccent : '#cc2222',
          '--sponsor-glow': resolvedActiveSponsor ? `${detailAccent}2e` : 'rgba(204, 34, 34, 0.2)'
        }}
      >
        {/* Barre superieure constante dans le theme Onyx / Crimson */}
        <div className="dwt-partners-topbar">
          <div className="dwt-partners-topbar-left">
            <span className="dwt-partners-certified-pill">
              <ShieldCheck size={14} color="#cc2222" />
              <span>
                {resolvedActiveSponsor
                  ? `FICHE SPONSOR OFFICIEL · ${resolvedActiveSponsor.name}`
                  : 'PARTENAIRES & SPONSORS OFFICIELS DWT'}
              </span>
            </span>

            {resolvedActiveSponsor && (
              <button
                type="button"
                className="dwt-partners-back-btn"
                onClick={() => handleChooseSponsor(null)}
              >
                <ArrowLeft size={13} />
                <span>Voir tous les partenaires ({sponsorsList.length})</span>
              </button>
            )}
          </div>

          <button
            type="button"
            className="dwt-partners-close-btn"
            onClick={onClose}
            aria-label="Fermer"
            title="Fermer"
          >
            <X size={17} />
          </button>
        </div>

        {/* =====================================================================
            MODE 1 : FICHE DETAILLEE EXCLUSIVE DU SPONSOR SELECTIONNE
            ===================================================================== */}
        {resolvedActiveSponsor ? (
          <>
            <div className="dwt-sponsor-detail-hero">
              <div className="dwt-sponsor-detail-identity">
                <div className="dwt-sponsor-detail-logo-box">
                  {renderBrandVisual(resolvedActiveSponsor, 40)}
                </div>

                <div className="dwt-sponsor-detail-meta">
                  <div className="dwt-sponsor-tier-row">
                    <span className="dwt-sponsor-tier-badge">
                      {resolvedActiveSponsor.tier || 'Partenaire Officiel'}
                    </span>
                    <span className="dwt-sponsor-since-badge">
                      Partenaire DWT depuis {resolvedActiveSponsor.partnerSince || '2024'}
                    </span>
                    {resolvedActiveSponsor.perk && (
                      <span
                        className="dwt-sponsor-since-badge"
                        style={{
                          borderColor: `${detailAccent}66`,
                          color: '#ffffff',
                          background: `${detailAccent}1a`
                        }}
                      >
                        {resolvedActiveSponsor.perk}
                      </span>
                    )}
                  </div>

                  <h2 className="dwt-sponsor-detail-title">{resolvedActiveSponsor.name}</h2>
                  <div className="dwt-sponsor-detail-category">
                    {resolvedActiveSponsor.category}
                  </div>
                  <p className="dwt-sponsor-detail-tagline">
                    {resolvedActiveSponsor.tagline}
                  </p>
                </div>
              </div>

              {/* Indicateurs cles du sponsor */}
              {Array.isArray(resolvedActiveSponsor.keyMetrics) &&
                resolvedActiveSponsor.keyMetrics.length > 0 && (
                  <div className="dwt-sponsor-metrics-row">
                    {resolvedActiveSponsor.keyMetrics.map((km, idx) => (
                      <div className="dwt-sponsor-metric-card" key={idx}>
                        <div className="dwt-sponsor-metric-label">{km.label}</div>
                        <div className="dwt-sponsor-metric-val">{km.value}</div>
                      </div>
                    ))}
                  </div>
                )}
            </div>

            {/* Corps detaille en 2 colonnes */}
            <div className="dwt-sponsor-detail-body">
              {/* Colonne gauche : Presentation + Collaboration + Points forts */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div className="dwt-sponsor-panel">
                  <h3 className="dwt-sponsor-panel-title">
                    <Award size={15} color="#cc2222" />
                    <span>Presentation & Alliance avec Dark Wolf Team</span>
                  </h3>
                  <p style={{ fontSize: '13.5px', color: '#e2e8f0', lineHeight: 1.65, margin: '0 0 12px' }}>
                    {resolvedActiveSponsor.desc}
                  </p>
                  <p style={{ fontSize: '13px', color: '#9a9a9a', lineHeight: 1.65, margin: 0 }}>
                    {resolvedActiveSponsor.collaborationDetails}
                  </p>
                </div>

                <div className="dwt-sponsor-panel">
                  <h3 className="dwt-sponsor-panel-title">
                    <Layers size={15} color={detailAccent} />
                    <span>Technologies, Equipements & Points Forts</span>
                  </h3>
                  <div className="dwt-sponsor-highlight-list">
                    {(resolvedActiveSponsor.highlights || []).map((hl, idx) => (
                      <div className="dwt-sponsor-highlight-item" key={idx}>
                        <CheckCircle2
                          size={16}
                          color={detailAccent}
                          style={{ flexShrink: 0, marginTop: '2px' }}
                        />
                        <span>{hl}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Colonne droite : Offre / Code Promo / Lien Officiel + Rosters Equipes */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div className="dwt-sponsor-perk-box">
                  <div
                    style={{
                      fontFamily: 'Rajdhani, sans-serif',
                      fontSize: '12px',
                      fontWeight: 700,
                      letterSpacing: '0.18em',
                      textTransform: 'uppercase',
                      color: '#cc2222',
                      marginBottom: '6px'
                    }}
                  >
                    AVANTAGE & ACCES OFFICIEL
                  </div>
                  <div
                    style={{
                      fontFamily: 'Orbitron, sans-serif',
                      fontSize: '16px',
                      fontWeight: 800,
                      color: '#ffffff',
                      lineHeight: 1.35
                    }}
                  >
                    {resolvedActiveSponsor.perk || 'PARTENAIRE OFFICIEL HOMOLOGUE'}
                  </div>
                  <p style={{ fontSize: '12.5px', color: '#b8b8c8', margin: '8px 0 0', lineHeight: 1.5 }}>
                    {resolvedActiveSponsor.promoCode
                      ? `Utilisez le code officiel de la meute lors de votre commande sur le site ${resolvedActiveSponsor.name} pour activer votre avantage supporter.`
                      : `Decouvrez la gamme officielle ${resolvedActiveSponsor.name} selectionnee et validee par les joueurs professionnels Dark Wolf Team.`}
                  </p>

                  {resolvedActiveSponsor.promoCode && (
                    <div className="dwt-sponsor-code-ticket">
                      <div>
                        <div style={{ fontSize: '10px', color: '#9a9a9a', textTransform: 'uppercase', letterSpacing: '0.12em' }}>
                          Code Partenaire
                        </div>
                        <div
                          style={{
                            fontFamily: 'Orbitron, monospace',
                            fontSize: '18px',
                            fontWeight: 900,
                            color: '#ffffff',
                            letterSpacing: '0.1em'
                          }}
                        >
                          {resolvedActiveSponsor.promoCode}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => copyPromoCode(resolvedActiveSponsor.promoCode, e)}
                        style={{
                          background: copiedCode === resolvedActiveSponsor.promoCode ? '#16a34a' : '#cc2222',
                          border: 'none',
                          color: '#ffffff',
                          borderRadius: '5px',
                          padding: '8px 14px',
                          fontFamily: 'Rajdhani, sans-serif',
                          fontSize: '12.5px',
                          fontWeight: 700,
                          letterSpacing: '0.1em',
                          textTransform: 'uppercase',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px'
                        }}
                      >
                        {copiedCode === resolvedActiveSponsor.promoCode ? (
                          <>
                            <Check size={14} />
                            <span>Code Copie</span>
                          </>
                        ) : (
                          <>
                            <Copy size={14} />
                            <span>Copier</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}

                  {isInternalShopLink ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <button
                        type="button"
                        className="dwt-sponsor-primary-cta"
                        onClick={() => {
                          onClose();
                          onOpenShop?.();
                        }}
                      >
                        <ShoppingBag size={15} />
                        <span>Explorer la Boutique Dark Lab</span>
                      </button>
                      {onOpenCustomStudio && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenCustomStudio();
                          }}
                          style={{
                            width: '100%',
                            padding: '10px 14px',
                            borderRadius: '6px',
                            background: 'var(--dark2, #141414)',
                            border: '1px solid var(--gray1, #2a2a2a)',
                            color: '#ffffff',
                            fontFamily: 'Rajdhani, sans-serif',
                            fontSize: '13px',
                            fontWeight: 700,
                            letterSpacing: '0.12em',
                            textTransform: 'uppercase',
                            cursor: 'pointer'
                          }}
                        >
                          Personnaliser mon Maillot en 3D
                        </button>
                      )}
                    </div>
                  ) : (
                    resolvedActiveSponsor.websiteUrl && (
                      <a
                        href={resolvedActiveSponsor.websiteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="dwt-sponsor-primary-cta"
                      >
                        <span>Visiter {resolvedActiveSponsor.name}</span>
                        <ExternalLink size={15} />
                      </a>
                    )
                  )}
                </div>

                {/* Divisions & Rosters soutenus */}
                <div className="dwt-sponsor-panel">
                  <h3 className="dwt-sponsor-panel-title">
                    <Users size={15} color="#cc2222" />
                    <span>Divisions & Rosters Equipes</span>
                  </h3>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px' }}>
                    {(resolvedActiveSponsor.supportedRosters || []).map((roster, idx) => (
                      <span
                        key={idx}
                        style={{
                          fontFamily: 'Rajdhani, sans-serif',
                          fontSize: '12.5px',
                          fontWeight: 700,
                          letterSpacing: '0.06em',
                          padding: '5px 11px',
                          borderRadius: '4px',
                          background: 'var(--black, #080808)',
                          border: '1px solid var(--gray1, #2a2a2a)',
                          color: '#f0f0f0'
                        }}
                      >
                        {roster}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Barre discrete de navigation directe entre sponsors */}
            {sponsorsList.length > 1 && (
              <div className="dwt-sponsor-switcher-bar">
                <span
                  style={{
                    fontFamily: 'Rajdhani, sans-serif',
                    fontSize: '11.5px',
                    fontWeight: 700,
                    letterSpacing: '0.14em',
                    textTransform: 'uppercase',
                    color: '#6b6b6b',
                    marginRight: '4px'
                  }}
                >
                  Consulter un autre sponsor :
                </span>
                {sponsorsList.map((sp, idx) => {
                  const isCurrent = matchSameSponsor(sp, resolvedActiveSponsor);
                  return (
                    <button
                      key={sp._id || idx}
                      type="button"
                      className={`dwt-sponsor-switch-pill ${isCurrent ? 'active' : ''}`}
                      onClick={() => handleChooseSponsor(sp)}
                    >
                      <span>{sp.name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          /* ===================================================================
             MODE 2 : ESPACE / PAGE COMPLETE DES SPONSORS (THEME ONYX & CRIMSON)
             =================================================================== */
          <>
            <div className="dwt-sponsors-hub-header">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '16px' }}>
                <div>
                  <div
                    style={{
                      fontFamily: 'Rajdhani, sans-serif',
                      fontSize: '12px',
                      fontWeight: 700,
                      letterSpacing: '0.24em',
                      color: '#cc2222',
                      textTransform: 'uppercase',
                      marginBottom: '6px'
                    }}
                  >
                    ECOSYSTEME COMPETITIF DARK WOLF TEAM
                  </div>
                  <h2
                    style={{
                      fontFamily: 'Orbitron, sans-serif',
                      fontSize: '26px',
                      fontWeight: 900,
                      color: '#ffffff',
                      letterSpacing: '0.04em',
                      margin: 0
                    }}
                  >
                    NOS SPONSORS & PARTENAIRES OFFICIELS
                  </h2>
                  <p style={{ fontSize: '13.5px', color: '#9a9a9a', margin: '8px 0 0', maxWidth: '640px', lineHeight: 1.55 }}>
                    Selectionnez un partenaire pour ouvrir sa fiche technique complete, decouvrir les equipements de nos rosters et profiter des avantages reserves a la meute.
                  </p>
                </div>

                {/* Compteurs cles */}
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                  <div style={{ background: '#141414', border: '1px solid #2a2a2a', borderRadius: '6px', padding: '8px 14px', textAlign: 'center' }}>
                    <div style={{ fontFamily: 'Orbitron, sans-serif', fontSize: '18px', fontWeight: 900, color: '#ffffff' }}>
                      {sponsorsList.length}
                    </div>
                    <div style={{ fontFamily: 'Rajdhani, sans-serif', fontSize: '11px', fontWeight: 700, color: '#9a9a9a', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                      Marques Officielles
                    </div>
                  </div>
                  <div style={{ background: '#141414', border: '1px solid rgba(204,34,34,0.45)', borderRadius: '6px', padding: '8px 14px', textAlign: 'center' }}>
                    <div style={{ fontFamily: 'Orbitron, sans-serif', fontSize: '18px', fontWeight: 900, color: '#cc2222' }}>
                      {activePromoCount > 0 ? activePromoCount : sponsorsList.length}
                    </div>
                    <div style={{ fontFamily: 'Rajdhani, sans-serif', fontSize: '11px', fontWeight: 700, color: '#9a9a9a', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                      {activePromoCount > 0 ? 'Codes Avantages' : 'Avantages Actifs'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Filtres par categorie */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '18px' }}>
                {HUB_FILTERS.map((f) => {
                  const active = hubFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setHubFilter(f.id)}
                      style={{
                        fontFamily: 'Rajdhani, sans-serif',
                        fontSize: '12.5px',
                        fontWeight: 700,
                        letterSpacing: '0.12em',
                        textTransform: 'uppercase',
                        padding: '6px 14px',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        background: active ? '#cc2222' : '#141414',
                        border: `1px solid ${active ? '#cc2222' : '#2a2a2a'}`,
                        color: active ? '#ffffff' : '#b8b8c8',
                        transition: 'all 0.2s ease'
                      }}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Grille des Sponsors */}
            <div className="dwt-sponsors-hub-grid">
              {filteredSponsors.map((sp, idx) => {
                const cardAccent = sp.accentColor || '#cc2222';
                return (
                  <div
                    key={sp._id || idx}
                    className="dwt-sponsors-hub-card"
                    style={{ '--card-accent': cardAccent }}
                    onClick={() => handleChooseSponsor(sp)}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '12px' }}>
                        <span
                          style={{
                            fontFamily: 'Rajdhani, sans-serif',
                            fontSize: '10.5px',
                            fontWeight: 700,
                            letterSpacing: '0.14em',
                            textTransform: 'uppercase',
                            padding: '2px 8px',
                            borderRadius: '3px',
                            background: 'rgba(204, 34, 34, 0.14)',
                            border: '1px solid rgba(204, 34, 34, 0.4)',
                            color: '#f0f0f0'
                          }}
                        >
                          {sp.tier || 'Partenaire Officiel'}
                        </span>
                        <span style={{ fontFamily: 'Rajdhani, sans-serif', fontSize: '11px', color: '#6b6b6b', fontWeight: 700 }}>
                          Depuis {sp.partnerSince || '2024'}
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
                        <div
                          style={{
                            width: '48px',
                            height: '48px',
                            borderRadius: '8px',
                            background: '#080808',
                            border: `1px solid ${cardAccent}55`,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            padding: '7px',
                            flexShrink: 0
                          }}
                        >
                          {renderBrandVisual(sp, 26)}
                        </div>
                        <div>
                          <div style={{ fontFamily: 'Orbitron, sans-serif', fontSize: '16px', fontWeight: 900, color: '#ffffff' }}>
                            {sp.name}
                          </div>
                          <div style={{ fontFamily: 'Rajdhani, sans-serif', fontSize: '12px', fontWeight: 700, color: cardAccent, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                            {sp.category}
                          </div>
                        </div>
                      </div>

                      <p style={{ fontSize: '12.5px', color: '#b8b8c8', lineHeight: 1.55, margin: '0 0 12px' }}>
                        {sp.desc}
                      </p>

                      {Array.isArray(sp.highlights) && sp.highlights.length > 0 && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', marginBottom: '10px' }}>
                          {sp.highlights.slice(0, 2).map((hItem, hIdx) => (
                            <div
                              key={hIdx}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px',
                                fontSize: '11.5px',
                                color: '#9a9a9a'
                              }}
                            >
                              <Sparkles size={11} color={cardAccent} style={{ flexShrink: 0 }} />
                              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {hItem}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {sp.perk && (
                        <div
                          style={{
                            padding: '7px 10px',
                            borderRadius: '5px',
                            background: '#080808',
                            border: '1px solid #2a2a2a',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '8px',
                            fontSize: '11.5px',
                            fontWeight: 700,
                            color: '#f0f0f0'
                          }}
                        >
                          <span>{sp.perk}</span>
                          {sp.promoCode && (
                            <button
                              type="button"
                              onClick={(e) => copyPromoCode(sp.promoCode, e)}
                              style={{
                                background: copiedCode === sp.promoCode ? '#16a34a' : '#cc2222',
                                border: 'none',
                                color: '#fff',
                                borderRadius: '3px',
                                padding: '3px 8px',
                                fontSize: '10.5px',
                                fontWeight: 800,
                                cursor: 'pointer'
                              }}
                            >
                              {copiedCode === sp.promoCode ? 'Copie' : `Code ${sp.promoCode}`}
                            </button>
                          )}
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleChooseSponsor(sp);
                        }}
                        style={{
                          width: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '6px',
                          padding: '9px 14px',
                          borderRadius: '5px',
                          background: 'rgba(204, 34, 34, 0.14)',
                          border: '1px solid rgba(204, 34, 34, 0.45)',
                          color: '#ffffff',
                          fontFamily: 'Rajdhani, sans-serif',
                          fontSize: '12.5px',
                          fontWeight: 700,
                          letterSpacing: '0.12em',
                          textTransform: 'uppercase',
                          cursor: 'pointer'
                        }}
                      >
                        <span>Voir les Details du Sponsor</span>
                        <ChevronRight size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Bandeau Devenir Partenaire DWT */}
            <div
              style={{
                margin: '0 28px 26px',
                padding: '18px 22px',
                background: 'linear-gradient(135deg, rgba(204, 34, 34, 0.18) 0%, #080808 100%)',
                border: '1px solid rgba(204, 34, 34, 0.45)',
                borderRadius: '8px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '14px'
              }}
            >
              <div>
                <div style={{ fontFamily: 'Orbitron, sans-serif', fontSize: '15px', fontWeight: 800, color: '#ffffff' }}>
                  DEVENIR PARTENAIRE OFFICIEL DARK WOLF TEAM
                </div>
                <div style={{ fontSize: '12.5px', color: '#b8b8c8', marginTop: '3px' }}>
                  Associez votre marque a nos rosters competitifs, nos diffusions live et notre communaute esport.
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (onOpenContact) onOpenContact();
                }}
                style={{
                  background: '#cc2222',
                  border: '1px solid #e02e2e',
                  color: '#ffffff',
                  padding: '10px 18px',
                  borderRadius: '5px',
                  fontFamily: 'Rajdhani, sans-serif',
                  fontSize: '13px',
                  fontWeight: 700,
                  letterSpacing: '0.14em',
                  textTransform: 'uppercase',
                  cursor: 'pointer'
                }}
              >
                Contacter la Direction DWT
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default PartnersModal;
