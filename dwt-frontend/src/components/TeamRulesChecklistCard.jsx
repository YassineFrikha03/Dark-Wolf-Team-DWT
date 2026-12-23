import React, { useState, useEffect } from 'react';
import { Shield, AlertTriangle, CheckSquare } from 'lucide-react';
import API from '../services/api';

const FALLBACK_RULES = [
  {
    _id: 'r1',
    title: 'Zero insultes et zero gros mots',
    tunisianCodeLabel: 'Sabben la / Klem zeyed la',
    description:
      'Interdiction formelle de tout langage vulgaire, insultes ou gros mots envers les coequipiers, les adversaires ou le staff sur Discord et la messagerie DWT.'
  },
  {
    _id: 'r2',
    title: 'Respect absolu de la personne et de la famille',
    tunisianCodeLabel: 'Mssebbet el aila / Provocation la',
    description:
      'Aucune attaque personnelle, provocation familiale, menace ou harcelement n est tolere.'
  },
  {
    _id: 'r3',
    title: 'Fair-Play, sang-froid et zero plainte toxique',
    tunisianCodeLabel: 'Lbeki w el blame la (Anti-Rage)',
    description:
      'Pas de plaintes abusives ni de reproches agressifs (Lbeki / rage-quit) pendant les matchs officiels et amicaux.'
  },
  {
    _id: 'r4',
    title: 'Respect Staff, Capitaine & Integrite',
    tunisianCodeLabel: 'Ihtiram el staff & zero triche',
    description:
      'Respect des decisions du staff, ponctualite aux convocations, pseudo unifie identique (DWT = Discord = Jeux), et zero triche.'
  }
];

const TeamRulesChecklistCard = ({ acceptedRules, onChangeAccepted, compact = false }) => {
  const [rules, setRules] = useState(FALLBACK_RULES);

  useEffect(() => {
    API.get('/moderation/rules')
      .then((res) => {
        if (res.data?.success && Array.isArray(res.data.rules) && res.data.rules.length > 0) {
          setRules(res.data.rules);
        }
      })
      .catch(() => {});
  }, []);

  return (
    <div
      style={{
        background: 'rgba(15, 23, 42, 0.85)',
        border: acceptedRules ? '1px solid rgba(34, 197, 94, 0.55)' : '1px solid rgba(230, 0, 0, 0.45)',
        borderRadius: '10px',
        padding: compact ? '10px 12px' : '16px',
        margin: compact ? '10px 0' : '18px 0'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: compact ? '8px' : '10px' }}>
        <Shield size={16} color="#ef4444" />
        <strong style={{ fontSize: compact ? '11.5px' : '13px', color: '#fff', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
          Reglement Officiel & Charte Dark Wolf Team (Obligatoire)
        </strong>
      </div>

      <div
        style={{
          maxHeight: compact ? '110px' : '230px',
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          paddingRight: '4px',
          marginBottom: '10px'
        }}
      >
        {rules.map((r, i) => (
          <div
            key={r._id || i}
            style={{
              background: '#070a12',
              borderLeft: '3px solid var(--red-primary)',
              borderRadius: '6px',
              padding: '8px 10px',
              fontSize: '11px',
              color: '#cbd5e1',
              lineHeight: 1.45
            }}
          >
            <div style={{ fontWeight: '800', color: '#fff', display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
              <span>{i + 1}. {r.title}</span>
              {r.tunisianCodeLabel && (
                <span style={{ fontSize: '10px', padding: '1px 6px', borderRadius: '4px', background: 'rgba(230,0,0,0.16)', color: '#fca5a5' }}>
                  {r.tunisianCodeLabel}
                </span>
              )}
            </div>
            <div style={{ marginTop: '3px', color: '#94a3b8' }}>{r.description}</div>
          </div>
        ))}
      </div>

      <div
        style={{
          background: 'rgba(245, 158, 11, 0.1)',
          border: '1px solid rgba(245, 158, 11, 0.35)',
          borderRadius: '6px',
          padding: '8px 10px',
          fontSize: '11px',
          color: '#fde68a',
          marginBottom: '10px',
          display: 'flex',
          alignItems: 'flex-start',
          gap: '7px'
        }}
      >
        <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: '2px' }} />
        <span>
          <strong>Systeme d avertissements :</strong> 3 avertissements = interdit de tournois & matchs (meme amicaux) 1 semaine | 5 avertissements = fermeture Espace Joueur 2 semaines | 7 avertissements = quitter l equipe definitivement.
        </span>
      </div>

      <label
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: '8px',
          cursor: 'pointer',
          fontSize: '12px',
          fontWeight: '700',
          color: acceptedRules ? '#4ade80' : '#f8fafc',
          lineHeight: 1.4
        }}
      >
        <input
          type="checkbox"
          checked={Boolean(acceptedRules)}
          onChange={(e) => onChangeAccepted?.(e.target.checked)}
          style={{ marginTop: '3px', accentColor: '#e60000', width: '16px', height: '16px', flexShrink: 0 }}
        />
        <span>
          <CheckSquare size={13} style={{ verticalAlign: 'middle', marginRight: '4px', display: 'none' }} />
          J ai lu et j accepte sans reserve les regles de la Dark Wolf Team (respect, zero sabben / klem zeyed / bki, fair-play et bareme disciplinaire 3 / 5 / 7 avertissements) avant le recrutement.
        </span>
      </label>
    </div>
  );
};

export default TeamRulesChecklistCard;
