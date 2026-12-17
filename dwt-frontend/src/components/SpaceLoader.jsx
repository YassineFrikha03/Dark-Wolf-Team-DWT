import React from 'react';
import { Shield, RefreshCw } from 'lucide-react';
import { WolfLogo } from './WolfLogo';

/**
 * SpaceLoader — Écran de chargement et barre de synchronisation unifiés
 * pour l'Espace Administrateur et l'Espace Joueur & Meute DWT.
 *
 * Props:
 * - space: 'admin' | 'player'
 * - mode: 'fullscreen' | 'banner'
 * - title: Titre principal optionnel
 * - subtitle: Sous-titre descriptif optionnel
 */
const SpaceLoader = ({
  space = 'player',
  mode = 'fullscreen',
  title,
  subtitle
}) => {
  const isAdmin = space === 'admin';
  const accentColor = '#e60000';
  const secondaryAccent = isAdmin ? '#f59e0b' : '#38bdf8';

  const resolvedBadge = isAdmin
    ? 'ADMINISTRATION OFFICIELLE DWT'
    : 'ESPACE JOUEUR & MEUTE DWT';

  const resolvedTitle =
    title ||
    (isAdmin
      ? 'CHARGEMENT DE L ESPACE ADMIN'
      : 'CHARGEMENT DE L ESPACE JOUEUR');

  const resolvedSubtitle =
    subtitle ||
    (isAdmin
      ? 'Synchronisation des statistiques, matchs, membres, boutique et modération...'
      : 'Synchronisation de votre profil, convocations, quêtes, classement et performances...');

  const modulesList = isAdmin
    ? ['Statistiques & Boutique', 'Matchs & Rosters', 'Modération & Sécurité']
    : ['Profil & Identité', 'Matchs & Performances', 'Quêtes & Classement'];

  if (mode === 'banner') {
    return (
      <div
        role="status"
        aria-live="polite"
        style={{
          position: 'relative',
          marginBottom: '14px',
          background: 'linear-gradient(90deg, rgba(230, 0, 0, 0.14), rgba(12, 15, 24, 0.96))',
          border: '1px solid rgba(230, 0, 0, 0.42)',
          borderRadius: '10px',
          padding: '10px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          overflow: 'hidden'
        }}
      >
        <style>{`
          @keyframes dwtLoaderSpin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
          @keyframes dwtLoaderSlide {
            0% { transform: translateX(-100%); }
            100% { transform: translateX(250%); }
          }
        `}</style>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <RefreshCw
            size={15}
            color="#ff4d4d"
            style={{ animation: 'dwtLoaderSpin 0.9s linear infinite', flexShrink: 0 }}
          />
          <span
            style={{
              fontFamily: 'Orbitron, sans-serif',
              fontSize: '11.5px',
              fontWeight: 800,
              color: '#ffffff',
              letterSpacing: '0.08em',
              textTransform: 'uppercase'
            }}
          >
            {isAdmin ? 'Synchronisation Admin en cours...' : 'Synchronisation Espace Joueur en cours...'}
          </span>
        </div>
        <span style={{ fontSize: '11px', color: '#94a3b8' }}>Base de données MongoDB</span>
        <div
          style={{
            position: 'absolute',
            left: 0,
            bottom: 0,
            width: '100%',
            height: '2px',
            background: 'rgba(255,255,255,0.06)',
            overflow: 'hidden'
          }}
        >
          <div
            style={{
              width: '40%',
              height: '100%',
              background: `linear-gradient(90deg, transparent, ${accentColor}, ${secondaryAccent}, transparent)`,
              animation: 'dwtLoaderSlide 1.35s ease-in-out infinite'
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        minHeight: '100vh',
        width: '100%',
        background: 'radial-gradient(circle at 50% 35%, rgba(204, 34, 34, 0.13) 0%, #07080c 58%, #040507 100%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '28px 20px',
        color: '#ffffff',
        position: 'relative',
        overflow: 'hidden',
        boxSizing: 'border-box'
      }}
    >
      <style>{`
        @keyframes dwtOrbitCW {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        @keyframes dwtOrbitCCW {
          0% { transform: rotate(360deg); }
          100% { transform: rotate(0deg); }
        }
        @keyframes dwtBarSweep {
          0% { transform: translateX(-110%); }
          100% { transform: translateX(240%); }
        }
        @keyframes dwtPulseSoft {
          0%, 100% { opacity: 0.55; transform: scale(0.98); }
          50% { opacity: 1; transform: scale(1.03); }
        }
      `}</style>

      <div
        style={{
          maxWidth: '460px',
          width: '100%',
          background: 'rgba(11, 14, 22, 0.88)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          borderTop: `2px solid ${accentColor}`,
          borderRadius: '16px',
          padding: '34px 28px 30px',
          textAlign: 'center',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.65)'
        }}
      >
        {/* Anneaux orbitaux + emblème Dark Wolf Team */}
        <div
          style={{
            position: 'relative',
            width: '108px',
            height: '108px',
            margin: '0 auto 22px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          <div
            style={{
              position: 'absolute',
              inset: 0,
              borderRadius: '50%',
              border: '2px solid rgba(255, 255, 255, 0.07)',
              borderTopColor: accentColor,
              borderRightColor: 'rgba(230, 0, 0, 0.45)',
              animation: 'dwtOrbitCW 1.15s linear infinite'
            }}
          />
          <div
            style={{
              position: 'absolute',
              inset: '11px',
              borderRadius: '50%',
              border: '2px solid rgba(255, 255, 255, 0.05)',
              borderBottomColor: secondaryAccent,
              animation: 'dwtOrbitCCW 1.65s linear infinite'
            }}
          />
          <div
            style={{
              width: '66px',
              height: '66px',
              borderRadius: '50%',
              background: 'linear-gradient(145deg, #121726, #080a11)',
              border: '1px solid rgba(230, 0, 0, 0.35)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              animation: 'dwtPulseSoft 2s ease-in-out infinite'
            }}
          >
            <WolfLogo size={38} />
          </div>
        </div>

        {/* Badge Espace */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '4px 12px',
            borderRadius: '999px',
            background: isAdmin ? 'rgba(230, 0, 0, 0.16)' : 'rgba(56, 189, 248, 0.13)',
            border: isAdmin
              ? '1px solid rgba(230, 0, 0, 0.5)'
              : '1px solid rgba(56, 189, 248, 0.45)',
            color: isAdmin ? '#ff6b6b' : '#38bdf8',
            fontFamily: 'Rajdhani, sans-serif',
            fontSize: '11px',
            fontWeight: 800,
            letterSpacing: '0.14em',
            textTransform: 'uppercase',
            marginBottom: '12px'
          }}
        >
          {isAdmin && <Shield size={12} />}
          <span>{resolvedBadge}</span>
        </div>

        <h2
          style={{
            margin: '0 0 8px',
            fontFamily: 'Orbitron, sans-serif',
            fontSize: '17px',
            fontWeight: 900,
            letterSpacing: '0.07em',
            color: '#ffffff',
            textTransform: 'uppercase'
          }}
        >
          {resolvedTitle}
        </h2>

        <p
          style={{
            margin: '0 auto 20px',
            fontSize: '12.5px',
            color: '#94a3b8',
            lineHeight: 1.5,
            maxWidth: '370px'
          }}
        >
          {resolvedSubtitle}
        </p>

        {/* Barre de progression indéterminée */}
        <div
          style={{
            width: '100%',
            height: '5px',
            borderRadius: '999px',
            background: '#161c2d',
            overflow: 'hidden',
            marginBottom: '18px'
          }}
        >
          <div
            style={{
              width: '45%',
              height: '100%',
              borderRadius: '999px',
              background: `linear-gradient(90deg, ${accentColor}, ${secondaryAccent})`,
              animation: 'dwtBarSweep 1.3s ease-in-out infinite'
            }}
          />
        </div>

        {/* Indicateurs des modules en cours de chargement */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            flexWrap: 'wrap',
            gap: '8px'
          }}
        >
          {modulesList.map((modLabel) => (
            <span
              key={modLabel}
              style={{
                fontSize: '10.5px',
                fontWeight: 700,
                color: '#cbd5e1',
                background: '#0a0d16',
                border: '1px solid #1e293b',
                borderRadius: '6px',
                padding: '4px 9px',
                fontFamily: 'Rajdhani, sans-serif',
                letterSpacing: '0.05em',
                textTransform: 'uppercase'
              }}
            >
              {modLabel}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};

export default SpaceLoader;
