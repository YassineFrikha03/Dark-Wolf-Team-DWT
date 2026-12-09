import React, { useState, useEffect } from 'react';
import {
  Zap,
  Laptop,
  Headphones,
  MessageSquare,
  Cpu,
  Flame,
  Shield,
  Radio,
  ChevronRight,
  Sparkles
} from 'lucide-react';
import API from '../services/api';
import { getImageUrl } from '../utils/imageUrl';
import { DEFAULT_ENRICHED_SPONSORS, enrichSponsorClient } from '../utils/sponsorEnrichment';
import '../styles/sponsorsMarquee.css';

const renderIcon = (iconName, color = '#cc2222') => {
  switch (iconName) {
    case 'Laptop':
      return <Laptop size={20} color={color} />;
    case 'Headphones':
      return <Headphones size={20} color={color} />;
    case 'MessageSquare':
      return <MessageSquare size={20} color={color} />;
    case 'Cpu':
      return <Cpu size={20} color={color} />;
    case 'Flame':
      return <Flame size={20} color={color} />;
    case 'Shield':
      return <Shield size={20} color={color} />;
    case 'Radio':
      return <Radio size={20} color={color} />;
    case 'Zap':
    default:
      return <Zap size={20} color={color} />;
  }
};

export const SponsorsMarquee = ({ onOpenPartners, onSelectSponsor }) => {
  const [sponsors, setSponsors] = useState(DEFAULT_ENRICHED_SPONSORS);

  useEffect(() => {
    API.get('/sponsors?active=true')
      .then((res) => {
        if (Array.isArray(res.data?.sponsors) && res.data.sponsors.length > 0) {
          setSponsors(res.data.sponsors.map(enrichSponsorClient));
        }
      })
      .catch(() => {
        // Conserver la liste enrichie par defaut en cas d'indisponibilite reseau
      });
  }, []);

  // Duplication de la liste pour un defilement continu sans coupure
  const marqueeItems = [...sponsors, ...sponsors];

  const handleCardClick = (sponsor, e) => {
    if (e) e.preventDefault();
    const enriched = enrichSponsorClient(sponsor);
    if (onSelectSponsor) {
      onSelectSponsor(enriched);
    } else if (onOpenPartners) {
      onOpenPartners(enriched);
    } else if (enriched?.websiteUrl && enriched.websiteUrl.startsWith('http')) {
      window.open(enriched.websiteUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const handleKeyActivate = (sponsor, e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleCardClick(sponsor, e);
    }
  };

  return (
    <section className="dwt-sponsors-section" aria-label="Sponsors et marques officielles Dark Wolf Team">
      {/* Barre d'en-tete officielle */}
      <div className="dwt-sponsors-header-bar">
        <div className="dwt-sponsors-tagline">
          <span className="dwt-sponsors-live-dot" />
          <span className="dwt-sponsors-title">
            <strong>PARTENAIRES & MARQUES OFFICIELLES</strong> · CLIQUEZ SUR UN SPONSOR POUR VOIR SA FICHE DETAILLEE
          </span>
        </div>

        {onOpenPartners && (
          <button
            type="button"
            className="dwt-sponsors-modal-trigger"
            onClick={() => onOpenPartners(null)}
            title="Ouvrir l'espace complet des partenaires et offres"
          >
            <Sparkles size={13} />
            <span>TOUS LES PARTENAIRES</span>
            <ChevronRight size={13} />
          </button>
        )}
      </div>

      {/* Ticker de defilement continu */}
      <div className="dwt-marquee-container">
        <div className="dwt-marquee-track">
          {marqueeItems.map((sponsor, index) => {
            const accent = sponsor.accentColor || '#cc2222';
            const resolvedLogo = sponsor.logoUrl ? getImageUrl(sponsor.logoUrl) : '';
            return (
              <div
                key={`${sponsor._id || sponsor.name}-${index}`}
                className="dwt-sponsor-card"
                style={{
                  '--sponsor-accent': accent,
                  '--sponsor-glow': `${accent}30`
                }}
                onClick={(e) => handleCardClick(sponsor, e)}
                onKeyDown={(e) => handleKeyActivate(sponsor, e)}
                title={`${sponsor.name} · Cliquer pour afficher les informations detaillees de ce sponsor`}
                role="button"
                tabIndex={0}
              >
                <div className="dwt-sponsor-icon-wrapper">
                  {resolvedLogo ? (
                    <img
                      src={resolvedLogo}
                      alt={sponsor.name}
                      className="dwt-sponsor-logo-img"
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
                      display: resolvedLogo ? 'none' : 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    {renderIcon(sponsor.iconName, accent)}
                  </span>
                </div>

                <div className="dwt-sponsor-info">
                  <div className="dwt-sponsor-name-row">
                    <span className="dwt-sponsor-name">{sponsor.name}</span>
                  </div>
                  <span className="dwt-sponsor-category">{sponsor.category}</span>
                  <span className="dwt-sponsor-perk-badge">{sponsor.perk}</span>
                </div>

                <div className="dwt-sponsor-arrow">
                  <ChevronRight size={15} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default SponsorsMarquee;
