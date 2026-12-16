import React, { useState, useEffect, useRef, useCallback } from 'react';
import API from '../services/api';
import { getImageUrl } from '../utils/imageUrl';

const defaultSlides = [
  {
    _id: 's0',
    label: 'New Collection 2026',
    title: 'HUNT. DOMINATE. CONQUER.',
    subtitle: 'Dark Wolf Team — Elite esports. Dark Lab — Équipements d\'élite conçus pour les champions.',
    btn1Text: 'Shop Collection',
    btn1Target: '#shop',
    btn2Text: 'Meet the Pack',
    btn2Target: '#teams',
    backgroundImage: '/backgrounds/hero-gaming-bg.jpg',
  },
  {
    _id: 's1',
    label: 'Dark Lab Pro Kit',
    title: 'PRO ESPORTS ONLY.',
    subtitle: 'Performance-grade equipment engineered for the elite. Built by wolves, worn by champions.',
    btn1Text: 'View Pro Kit',
    btn1Target: '#shop:pro-kit',
    btn2Text: 'Meet the Pack',
    btn2Target: '#teams',
    backgroundImage: '/backgrounds/bg-red-moon-pack.png',
  },
  {
    _id: 's2',
    label: 'Dark Lab Elite Drop',
    title: 'OFFICIAL MATCHWEAR.',
    subtitle: 'Équipement esport haute performance. Conçu pour la compétition et porté par les champions.',
    btn1Text: 'Visiter la Boutique',
    btn1Target: '/shop',
    btn2Text: 'Next Drop Timer',
    btn2Target: '#countdown',
    backgroundImage: '/backgrounds/bg-alpha-eyes.png',
  },
];

const HeroSlider = ({ onNavigate }) => {
  const [slides, setSlides] = useState(defaultSlides);
  const [trackIdx, setTrackIdx] = useState(0);
  const [noTransition, setNoTransition] = useState(false);

  const trackRef = useRef(null);
  const dragX = useRef(0);
  const pendingForwardTargetRef = useRef(null);

  const count = slides.length;
  const realCur = count > 0 ? trackIdx % count : 0;

  // Duplication de la piste [S0..Sn-1, S0..Sn-1] pour défiler toujours vers la droite en boucle infinie sans jamais revenir en arrière
  const extendedSlides = count > 1 ? [...slides, ...slides] : slides;

  // Charger les affiches cinématiques actives depuis MongoDB
  useEffect(() => {
    API.get('/slides?active=true')
      .then((res) => {
        if (res.data?.slides && res.data.slides.length > 0) {
          pendingForwardTargetRef.current = null;
          setNoTransition(true);
          setSlides(res.data.slides);
          setTrackIdx(0);
        }
      })
      .catch(() => {});
  }, []);

  // Réactiver la transition CSS fluide juste après un recalage invisible (transition: none)
  useEffect(() => {
    if (!noTransition) return;

    if (trackRef.current) {
      void trackRef.current.offsetWidth;
    }

    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      if (trackRef.current) {
        void trackRef.current.offsetWidth;
      }
      raf2 = requestAnimationFrame(() => {
        setNoTransition(false);
        if (pendingForwardTargetRef.current !== null) {
          const target = pendingForwardTargetRef.current;
          pendingForwardTargetRef.current = null;
          setTrackIdx(target);
        }
      });
    });

    return () => {
      cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
    };
  }, [noTransition]);

  // Recalage invisible de sécurité si l'onglet navigateur était en arrière-plan pendant la fin de transition
  useEffect(() => {
    if (count <= 1 || trackIdx < count || noTransition) return;
    const fallbackTimer = setTimeout(() => {
      setNoTransition(true);
      setTrackIdx((prev) => prev % count);
    }, 920);
    return () => clearTimeout(fallbackTimer);
  }, [trackIdx, count, noTransition]);

  // Avancer toujours vers la droite jusqu'à l'affiche cible sans jamais reculer
  const moveForwardTo = useCallback(
    (targetLogicalIdx) => {
      if (count <= 1) return;
      const normalizedTarget = ((targetLogicalIdx % count) + count) % count;

      setTrackIdx((prevTrackIdx) => {
        const currentLogical = prevTrackIdx % count;
        if (normalizedTarget === currentLogical && prevTrackIdx < count) {
          return prevTrackIdx;
        }

        if (prevTrackIdx < count) {
          const nextForwardIdx =
            normalizedTarget > prevTrackIdx ? normalizedTarget : normalizedTarget + count;
          return nextForwardIdx;
        }

        // Si on est déjà sur la moitié clonée en plein glissement, recaler instantanément puis repartir vers la droite
        const baseIdx = prevTrackIdx % count;
        const nextForwardIdx =
          normalizedTarget > baseIdx ? normalizedTarget : normalizedTarget + count;
        pendingForwardTargetRef.current = nextForwardIdx;
        setNoTransition(true);
        return baseIdx;
      });
    },
    [count]
  );

  const advanceNext = useCallback(() => {
    if (count <= 1) return;
    setTrackIdx((prevTrackIdx) => {
      if (prevTrackIdx < count) {
        return prevTrackIdx + 1;
      }
      const baseIdx = prevTrackIdx % count;
      pendingForwardTargetRef.current = baseIdx + 1;
      setNoTransition(true);
      return baseIdx;
    });
  }, [count]);

  // Défilement automatique continu vers la droite (se réinitialise proprement après chaque avancement)
  useEffect(() => {
    if (count <= 1 || noTransition) return;
    const timer = setInterval(() => {
      advanceNext();
    }, 5500);
    return () => clearInterval(timer);
  }, [count, trackIdx, noTransition, advanceNext]);

  const handleTransitionEnd = (e) => {
    if (e.target !== e.currentTarget || e.propertyName !== 'transform') return;
    if (count > 1 && trackIdx >= count) {
      setNoTransition(true);
      setTrackIdx((prev) => prev % count);
    }
  };

  const handleButtonClick = (e, target, text) => {
    e.preventDefault();
    e.stopPropagation();
    if (onNavigate) {
      onNavigate(target, text);
    } else {
      const rawTarget = (target || '').trim();
      const rawText = (text || '').toLowerCase().trim();
      if (rawTarget.startsWith('http://') || rawTarget.startsWith('https://')) {
        window.open(rawTarget, '_blank');
        return;
      }
      if (rawText.includes('pack') || rawText.includes('team') || rawText.includes('équipe')) {
        document.querySelector('#teams')?.scrollIntoView({ behavior: 'smooth' });
        return;
      }
      if (rawText.includes('timer') || rawText.includes('countdown') || rawText.includes('drop')) {
        document.querySelector('#countdown')?.scrollIntoView({ behavior: 'smooth' });
        return;
      }
      if (rawTarget.startsWith('#')) {
        document.querySelector(rawTarget.split(':')[0])?.scrollIntoView({ behavior: 'smooth' });
        return;
      }
      document.querySelector('#shop')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleMouseDown = (e) => {
    dragX.current = e.clientX;
  };

  const handleMouseUp = (e) => {
    const diff = dragX.current - e.clientX;
    if (Math.abs(diff) > 50) {
      // Glissement toujours vers l'affiche suivante à droite sans retour arrière
      advanceNext();
    }
  };

  const handleTouchStart = (e) => {
    dragX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e) => {
    const diff = dragX.current - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 50) {
      advanceNext();
    }
  };

  const renderTitle = (title) => {
    if (React.isValidElement(title)) return title;
    if (!title) return 'DARK WOLF TEAM';
    const parts = title.split('.').filter(Boolean);
    if (parts.length > 1) {
      return (
        <>
          {parts.map((part, i) => (
            <React.Fragment key={i}>
              {i === 1 ? (
                <span style={{ color: 'var(--red-primary, #e60000)' }}>{part.trim()}.</span>
              ) : (
                `${part.trim()}.`
              )}
              {i < parts.length - 1 && <br />}
            </React.Fragment>
          ))}
        </>
      );
    }
    return title;
  };

  return (
    <section className="hero">
      <div
        className="hdrag"
        id="hdrag"
        onMouseDown={handleMouseDown}
        onMouseUp={handleMouseUp}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      ></div>

      <div
        ref={trackRef}
        className="hslides"
        id="hslides"
        onTransitionEnd={handleTransitionEnd}
        style={{
          transform: `translateX(-${trackIdx * 100}%)`,
          transition: noTransition ? 'none' : undefined,
        }}
      >
        {extendedSlides.map((s, idx) => {
          const logicalIdx = count > 0 ? idx % count : idx;
          const isActiveSlide = logicalIdx === realCur;
          const bgImg = s.backgroundImage || s.posterImage;
          const bgUrl = bgImg ? getImageUrl(bgImg) : '/backgrounds/hero-gaming-bg.jpg';

          return (
            <div
              key={`${s._id || s.id || logicalIdx}-${idx >= count ? 'clone' : 'orig'}`}
              className={`hslide ${isActiveSlide ? 'act' : ''}`}
            >
              <div
                className="hsbg"
                style={{
                  background: '#0a0a14',
                  backgroundImage: `url(${bgUrl})`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                  backgroundRepeat: 'no-repeat',
                }}
              ></div>
              <div className="hsov"></div>
              <div className="hcont">
                <div className="hlbl">{s.label || s.lbl}</div>
                <h1 className="htitle">{renderTitle(s.title)}</h1>
                <p className="hsub">{s.subtitle || s.sub}</p>
                <div className="hbtns">
                  {s.btn1Text && (
                    <button
                      type="button"
                      className="bp"
                      onClick={(e) => handleButtonClick(e, s.btn1Target, s.btn1Text)}
                      onMouseDown={(e) => e.stopPropagation()}
                      onTouchStart={(e) => e.stopPropagation()}
                      title={`Accéder à : ${s.btn1Text}`}
                    >
                      {s.btn1Text}
                    </button>
                  )}
                  {s.btn2Text && (
                    <button
                      type="button"
                      className="bs"
                      onClick={(e) => handleButtonClick(e, s.btn2Target, s.btn2Text)}
                      onMouseDown={(e) => e.stopPropagation()}
                      onTouchStart={(e) => e.stopPropagation()}
                      title={`Accéder à : ${s.btn2Text}`}
                    >
                      {s.btn2Text}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="hdots" id="hdots">
        {slides.map((_, idx) => (
          <div
            key={idx}
            className={`hdot ${idx === realCur ? 'act' : ''}`}
            onClick={() => moveForwardTo(idx)}
          ></div>
        ))}
      </div>
    </section>
  );
};

export default HeroSlider;
