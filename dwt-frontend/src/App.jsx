import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { BroadcastProvider, useBroadcast } from './context/BroadcastContext';
import API from './services/api';
import NativeBroadcasterModal from './components/NativeBroadcasterModal';
import FloatingLiveStudioBar from './components/FloatingLiveStudioBar';

import IntroCinematic from './components/IntroCinematic';
import CustomCursor from './components/CustomCursor';
import Navbar from './components/Navbar';
import HeroSlider from './components/HeroSlider';
import SponsorsMarquee from './components/SponsorsMarquee';
import ShopSection from './components/ShopSection';
import OrderPanel from './components/OrderPanel';
import ProductDetailModal from './components/ProductDetailModal';
import MuseumModal from './components/MuseumModal';
import NewsSection from './components/NewsSection';
import TeamsSection from './components/TeamsSection';
import MembersModal from './components/MembersModal';
import MediaSection from './components/MediaSection';
import SocialSection from './components/SocialSection';
import CountdownSection from './components/CountdownSection';
import JoinSection from './components/JoinSection';
import ContactSection from './components/ContactSection';
import Footer from './components/Footer';
import AuthModal from './components/AuthModal';
import WolfChatbot from './components/WolfChatbot';
import FanPortalModal from './components/FanPortalModal';
import AchievementsModal from './components/AchievementsModal';
import PartnersModal from './components/PartnersModal';
import LegalModal from './components/LegalModal';
import AdminDashboardPage from './pages/AdminDashboardPage';
import PlayerDashboardPage from './pages/PlayerDashboardPage';
import LoginPage from './pages/LoginPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import RecruitmentPage from './pages/RecruitmentPage';
import ShopPage from './pages/ShopPage';
import CustomizerModal from './customizer/CustomizerModal';

function AppContent() {
  const { user, loading, logout, updateUser } = useAuth();
  const location = useLocation();
  const [credentialConfirmBanner, setCredentialConfirmBanner] = useState(null);
  const [currentView, setCurrentView] = useState(() => {
    const path = window.location.pathname;
    const hash = window.location.hash;
    if (path === '/admin' || hash === '#admin') return 'admin';
    if (path === '/espace-joueur' || hash === '#espace-joueur' || path === '/player' || hash === '#player') return 'player';
    if (path === '/login') return 'login';
    if (path === '/forgot-password' || path === '/reset-password') return 'forgot-password';
    if (path === '/recrutement' || path === '/candidature' || hash === '#recrutement') return 'recruitment';
    if (path === '/membres' || path === '/members' || hash === '#membres' || hash === '#members') return 'members';
    if (path === '/shop' || path === '/boutique' || hash === '#shop-page' || path === '/custom' || path === '/studio') return 'shop';
    return 'site';
  });
  const [playerTab, setPlayerTab] = useState('Mon Profil');
  const [hasSeenIntro, setHasSeenIntro] = useState(false);

  const handleIntroFinish = () => {
    setHasSeenIntro(true);
  };

  useEffect(() => {
    window.__DWT_REPLAY_INTRO__ = () => {
      setHasSeenIntro(false);
    };
  }, []);

  const [products, setProducts] = useState([]);
  const [players, setPlayers] = useState([]);
  const [matches, setMatches] = useState([]);
  const [news, setNews] = useState([]);

  // Modals & Panels State
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isMuseumOpen, setIsMuseumOpen] = useState(false);
  const [isMembersOpen, setIsMembersOpen] = useState(false);
  const [rosterGame, setRosterGame] = useState('All');
  const [authModal, setAuthModal] = useState({ isOpen: false, tab: 'login' });
  const [fanPortal, setFanPortal] = useState({ isOpen: false, mode: 'FAN' });

  // Additional destination modals
  const [isAchievementsOpen, setIsAchievementsOpen] = useState(false);
  const [isPartnersOpen, setIsPartnersOpen] = useState(false);
  const [selectedSponsor, setSelectedSponsor] = useState(null);

  const openPartnersModal = (sponsor = null) => {
    setSelectedSponsor(sponsor || null);
    setIsPartnersOpen(true);
  };

  const closePartnersModal = () => {
    setIsPartnersOpen(false);
    setSelectedSponsor(null);
  };
  const [legalModal, setLegalModal] = useState({ isOpen: false, tab: 'privacy' });
  const [shopCategoryFilter, setShopCategoryFilter] = useState('All');
  const [isCustomStudioOpen, setIsCustomStudioOpen] = useState(() => {
    try {
      const path = window.location.pathname;
      const search = window.location.search;
      const hash = window.location.hash;
      return path === '/custom' || path === '/studio' || search.includes('custom=1') || search.includes('debug=1') || hash.includes('custom');
    } catch {
      return false;
    }
  });

  // Protection automatique des vues privées (Admin et Joueur)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const verifyToken = params.get('verifyCredentialToken');
    const requestId = params.get('requestId');
    if (verifyToken && requestId) {
      window.history.replaceState(null, '', window.location.pathname || '/');
      API.post('/credential-requests/confirm-token', {
        requestId,
        token: verifyToken
      })
        .then((res) => {
          if (res.data?.success) {
            setCredentialConfirmBanner({
              type: 'success',
              message: res.data.message || 'Nouvel email verifie ! Vos nouveaux identifiants sont desormais actifs.'
            });
            if (res.data.updatedUser && user) {
              updateUser({ ...user, ...res.data.updatedUser });
            } else if (!user) {
              setAuthModal({ isOpen: true, tab: 'login' });
            }
          }
        })
        .catch((err) => {
          setCredentialConfirmBanner({
            type: 'error',
            message: err.response?.data?.message || 'Lien de confirmation du nouvel email invalide ou expire.'
          });
        });
    }
  }, []);

  useEffect(() => {
    const handleOpenAuthEvent = (e) => {
      const tab = e.detail?.tab || 'login';
      setAuthModal({ isOpen: true, tab });
    };
    window.addEventListener('open-auth-modal', handleOpenAuthEvent);
    return () => window.removeEventListener('open-auth-modal', handleOpenAuthEvent);
  }, []);

  useEffect(() => {
    if (loading) return;

    if (currentView === 'admin') {
      const isAdminUser = user && (user.role === 'admin' || user.role === 'moderator');
      if (!isAdminUser) {
        setCurrentView('site');
        window.history.replaceState(null, '', '/');
        if (!user) {
          setAuthModal({ isOpen: true, tab: 'login' });
        }
      }
    } else if (currentView === 'player') {
      if (!user) {
        setCurrentView('site');
        window.history.replaceState(null, '', '/');
        setAuthModal({ isOpen: true, tab: 'login' });
      }
    }
  }, [user, loading, currentView]);

  // Fetch real data from MongoDB Atlas backend API
  const fetchData = async () => {
    try {
      const [prodRes, playRes, matchRes, newsRes] = await Promise.all([
        API.get('/products').catch(() => ({ data: { products: [] } })),
        API.get('/players').catch(() => ({ data: { players: [] } })),
        API.get('/matches').catch(() => ({ data: { matches: [] } })),
        API.get('/news').catch(() => ({ data: { articles: [] } })),
      ]);

      if (prodRes.data?.products?.length) {
        setProducts(prodRes.data.products);
      }
      if (playRes.data?.players?.length) {
        setPlayers(playRes.data.players);
      }
      if (matchRes.data?.matches?.length) {
        setMatches(matchRes.data.matches);
      }
      if (newsRes.data?.articles?.length) {
        setNews(newsRes.data.articles);
      }
    } catch (err) {
      console.error('Erreur de chargement des données:', err);
    }
  };

  useEffect(() => {
    fetchData();
    const handleMatchesUpdated = () => fetchData();
    window.addEventListener('dwt_matches_updated', handleMatchesUpdated);
    return () => window.removeEventListener('dwt_matches_updated', handleMatchesUpdated);
  }, []);

  // Synchronisation dynamique du chemin URL avec la vue courante (React Router location)
  useEffect(() => {
    const path = location.pathname;
    const hash = location.hash;
    if (path === '/admin' || hash === '#admin') {
      if (user && (user.role === 'admin' || user.role === 'moderator')) {
        setCurrentView('admin');
      } else if (!loading) {
        setCurrentView('site');
        window.history.replaceState(null, '', '/');
        if (!user) setAuthModal({ isOpen: true, tab: 'login' });
      }
    } else if (path === '/espace-joueur' || hash === '#espace-joueur' || path === '/player' || hash === '#player') {
      if (!user && !loading) {
        setCurrentView('site');
        window.history.replaceState(null, '', '/');
        setAuthModal({ isOpen: true, tab: 'login' });
      } else if (user?.role === 'admin' || user?.role === 'moderator') {
        setCurrentView('admin');
      } else if (user) {
        setCurrentView('player');
      }
    } else if (path === '/login') {
      setCurrentView('login');
    } else if (path === '/forgot-password' || path === '/reset-password') {
      setCurrentView('forgot-password');
    } else if (path === '/recrutement' || path === '/candidature' || hash === '#recrutement') {
      try {
        sessionStorage.setItem('dwt_intro_seen', 'true');
      } catch {}
      setHasSeenIntro(true);
      setCurrentView('recruitment');
    } else if (path === '/membres' || path === '/members' || hash === '#membres' || hash === '#members') {
      try {
        sessionStorage.setItem('dwt_intro_seen', 'true');
      } catch {}
      setHasSeenIntro(true);
      setCurrentView('members');
    } else if (path === '/custom' || path === '/studio') {
      try {
        sessionStorage.setItem('dwt_intro_seen', 'true');
      } catch {}
      setHasSeenIntro(true);
      setCurrentView('shop');
      setIsCustomStudioOpen(true);
    } else if (path === '/shop' || path === '/boutique' || hash === '#shop-page') {
      try {
        sessionStorage.setItem('dwt_intro_seen', 'true');
      } catch {}
      setHasSeenIntro(true);
      setCurrentView('shop');
      if (location.search.includes('custom=1') || location.search.includes('debug=1') || hash.includes('custom')) {
        setIsCustomStudioOpen(true);
      }
    } else if (path === '/') {
      setCurrentView('site');
      if (location.search.includes('custom=1') || location.search.includes('debug=1') || hash.includes('custom')) {
        setIsCustomStudioOpen(true);
      }
    }
  }, [location.pathname, location.search, location.hash, user, loading]);

  const handleOpenCustomStudio = () => {
    try {
      sessionStorage.setItem('dwt_intro_seen', 'true');
    } catch {}
    setHasSeenIntro(true);
    setIsCustomStudioOpen(true);
    window.history.pushState(null, '', '/custom');
  };

  const handleCloseCustomStudio = () => {
    setIsCustomStudioOpen(false);
    if (window.location.pathname === '/custom' || window.location.pathname === '/studio') {
      window.history.pushState(null, '', currentView === 'shop' ? '/shop' : '/');
    }
  };

  const goToAdmin = () => {
    try {
      sessionStorage.setItem('dwt_intro_seen', 'true');
    } catch {}
    setHasSeenIntro(true);
    if (!user || (user.role !== 'admin' && user.role !== 'moderator')) {
      setAuthModal({ isOpen: true, tab: 'login' });
      return;
    }
    setCurrentView('admin');
    window.history.pushState(null, '', '/admin');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goToPlayer = (tab = 'Mon Profil') => {
    try {
      sessionStorage.setItem('dwt_intro_seen', 'true');
    } catch {}
    setHasSeenIntro(true);
    if (!user) {
      setAuthModal({ isOpen: true, tab: 'login' });
      return;
    }
    if (user?.role === 'admin' || user?.role === 'moderator') {
      goToAdmin();
      return;
    }
    setPlayerTab(tab);
    setCurrentView('player');
    window.history.pushState(null, '', '/espace-joueur');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goToShop = (category = 'All') => {
    try {
      sessionStorage.setItem('dwt_intro_seen', 'true');
    } catch {}
    setHasSeenIntro(true);
    setShopCategoryFilter(category);
    setCurrentView('shop');
    window.history.pushState(null, '', '/shop');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (category === 'Custom' || category === 'Custom Gear') {
      setIsCustomStudioOpen(true);
    }
  };

  const goToSite = () => {
    try {
      sessionStorage.setItem('dwt_intro_seen', 'true');
    } catch {}
    setHasSeenIntro(true);
    setCurrentView('site');
    window.history.pushState(null, '', '/');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    fetchData(); // refresh data modified in admin or player dashboard
  };

  const goToRecruitment = (email = '') => {
    try {
      sessionStorage.setItem('dwt_intro_seen', 'true');
    } catch {}
    setHasSeenIntro(true);
    setCurrentView('recruitment');
    window.history.pushState(null, '', email ? `/recrutement?email=${encodeURIComponent(email)}` : '/recrutement');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goToMembersPage = (game = 'All') => {
    try {
      sessionStorage.setItem('dwt_intro_seen', 'true');
    } catch {}
    setHasSeenIntro(true);
    setIsMembersOpen(false);
    document.body.style.overflow = '';
    setRosterGame(game || 'All');
    setCurrentView('members');
    window.history.pushState(null, '', '/membres');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Keyboard shortcut: Escape closes open modal
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setSelectedProduct(null);
        setIsCartOpen(false);
        setIsMuseumOpen(false);
        setIsMembersOpen(false);
        setAuthModal({ isOpen: false, tab: 'login' });
        setFanPortal({ isOpen: false, mode: 'FAN' });
        setIsAchievementsOpen(false);
        setIsPartnersOpen(false);
        setSelectedSponsor(null);
        setLegalModal({ isOpen: false, tab: 'privacy' });
        setIsCustomStudioOpen(false);
        document.body.style.overflow = '';
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Reveal observer for scroll animations
  useEffect(() => {
    if (currentView !== 'site') return;
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('vis');
            obs.unobserve(e.target);
          }
        });
      },
      { threshold: 0.1 }
    );
    document.querySelectorAll('.rv, .rvl, .rvr').forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, [products, news, matches, currentView]);

  const openProductDetail = (prod) => {
    setSelectedProduct(prod);
    document.body.style.overflow = 'hidden';
  };

  const closeProductDetail = () => {
    setSelectedProduct(null);
    document.body.style.overflow = '';
  };

  const openMuseum = () => {
    setIsMuseumOpen(true);
    document.body.style.overflow = 'hidden';
  };

  const closeMuseum = () => {
    setIsMuseumOpen(false);
    document.body.style.overflow = '';
  };

  const openMembers = (game = 'All') => {
    setRosterGame(game);
    setIsMembersOpen(true);
    document.body.style.overflow = 'hidden';
    // Re-fetch players from backend to guarantee fresh list
    API.get('/players')
      .then((res) => {
        if (res.data?.players) setPlayers(res.data.players);
      })
      .catch(() => {});
  };

  const closeMembers = () => {
    setIsMembersOpen(false);
    document.body.style.overflow = '';
  };

  const openAuth = (tab = 'login') => {
    setAuthModal({ isOpen: true, tab });
    document.body.style.overflow = 'hidden';
  };

  const closeAuth = () => {
    setAuthModal({ isOpen: false, tab: 'login' });
    document.body.style.overflow = '';
  };

  const openFanPortal = (mode = 'FAN') => {
    if (user?.role === 'admin') {
      goToAdmin();
      return;
    }
    setFanPortal({ isOpen: true, mode });
    document.body.style.overflow = 'hidden';
  };

  const closeFanPortal = () => {
    setFanPortal({ isOpen: false, mode: 'FAN' });
    document.body.style.overflow = '';
  };

  const handleSelectShopCategory = (cat) => {
    setShopCategoryFilter(cat);
    goToShop(cat);
  };

  // Gestionnaire de navigation dynamique intelligent pour les boutons des affiches cinématiques (Hero Slider)
  const handleHeroNavigate = (target = '', text = '') => {
    const rawTarget = (target || '').trim();
    const rawText = (text || '').trim();
    const tLower = rawTarget.toLowerCase();
    const txtLower = rawText.toLowerCase();

    // Helper pour défiler et illuminer la section ciblée
    const scrollToSection = (sel) => {
      const executeScroll = () => {
        const el = document.querySelector(sel);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          el.style.transition = 'box-shadow 0.6s ease, border-color 0.6s ease';
          el.style.boxShadow = '0 0 50px rgba(230, 0, 0, 0.5)';
          setTimeout(() => {
            el.style.boxShadow = '';
          }, 2200);
        }
      };

      if (currentView !== 'site') {
        setCurrentView('site');
        window.history.pushState(null, '', '/');
        setTimeout(executeScroll, 120);
      } else {
        executeScroll();
      }
    };

    // 1. Liens externes absolus
    if (rawTarget.startsWith('http://') || rawTarget.startsWith('https://')) {
      window.open(rawTarget, '_blank', 'noopener,noreferrer');
      return;
    }
    if (!rawTarget.startsWith('#') && !rawTarget.startsWith('/') && rawTarget.includes('.') && !rawTarget.includes(' ')) {
      window.open(`https://${rawTarget}`, '_blank', 'noopener,noreferrer');
      return;
    }

    // 2. Discord & Réseaux Sociaux
    if (txtLower.includes('discord') || tLower.includes('discord')) {
      if (tLower === '#social' || txtLower.includes('réseaux')) {
        scrollToSection('#social');
      } else {
        window.open('https://discord.gg', '_blank');
      }
      return;
    }

    // 3. Partenaires & Sponsors / Offre Dubby
    if (
      tLower === '#partners' || 
      tLower === '/partners' || 
      tLower === '/partenaires' || 
      tLower === '#partenaires' ||
      txtLower.includes('dubby') || 
      txtLower.includes('sponsor') || 
      txtLower.includes('partenaire') ||
      txtLower.includes('profiter de l\'offre')
    ) {
      if (txtLower.includes('dubby')) {
        openPartnersModal({ name: 'DUBBY ENERGY' });
      } else {
        openPartnersModal(null);
      }
      return;
    }

    // 4. Musée / Archives
    if (tLower === '#museum' || tLower === '/museum' || txtLower.includes('musée') || txtLower.includes('museum') || txtLower.includes('archive')) {
      openMuseum();
      return;
    }

    // 5. Palmarès / Trophées
    if (tLower === '#achievements' || tLower === '/achievements' || tLower === '#palmares' || tLower === '/palmares' || txtLower.includes('palmarès') || txtLower.includes('trophée') || txtLower.includes('achievement')) {
      setIsAchievementsOpen(true);
      return;
    }

    // 6. Espace Joueur & Fan Zone
    if (tLower.startsWith('#player') || tLower.startsWith('/player') || tLower.startsWith('/espace-joueur') || tLower.startsWith('#espace-joueur') || txtLower.includes('fan zone') || txtLower.includes('espace joueur') || txtLower.includes('wolf pack')) {
      if (tLower.includes('pred') || txtLower.includes('pronostic')) {
        goToPlayer('Pronostics');
      } else if (tLower.includes('miss') || txtLower.includes('quête')) {
        goToPlayer('Quêtes');
      } else if (tLower.includes('lead') || txtLower.includes('classement')) {
        goToPlayer('Classement');
      } else {
        goToPlayer('Mon Profil');
      }
      return;
    }

    // 7. Panier / Cart
    if (tLower === '#cart' || tLower === '/panier' || tLower === '/cart' || txtLower.includes('panier') || txtLower.includes('mon panier')) {
      setIsCartOpen(true);
      return;
    }

    // 8. Admin
    if (tLower === '#admin' || tLower === '/admin' || tLower === '/dashboard' || txtLower === 'admin' || txtLower === 'dashboard') {
      goToAdmin();
      return;
    }

    // 9. Login / Connexion
    if (tLower === '#login' || tLower === '/login' || tLower === '/connexion' || txtLower.includes('connexion') || txtLower.includes('se connecter')) {
      setCurrentView('login');
      window.history.pushState(null, '', '/login');
      return;
    }

    // 10. Studio 3D Custom Vêtements
    if (
      tLower === '#custom' ||
      tLower === '/custom' ||
      tLower === '#studio' ||
      tLower === '/studio' ||
      tLower === '#custom-gear' ||
      tLower.includes('custom') || 
      txtLower.includes('custom') || 
      txtLower.includes('studio 3d') || 
      txtLower.includes('personnalis')
    ) {
      setIsCustomStudioOpen(true);
      return;
    }

    // 11. Équipes / Rosters / Tous les Membres (Meet the Pack)
    if (
      tLower === '#membres' ||
      tLower === '/membres' ||
      tLower === '#members' ||
      tLower === '/members' ||
      txtLower.includes('tous les membres') ||
      txtLower.includes('annuaire')
    ) {
      goToMembersPage('All');
      return;
    }

    if (
      tLower === '#teams' || 
      tLower === '/equipe' || 
      tLower === '/teams' || 
      tLower === '/equipes' ||
      txtLower.includes('pack') || 
      txtLower.includes('équipe') || 
      txtLower.includes('roster') || 
      txtLower.includes('joueur') || 
      txtLower.includes('meet the pack') ||
      txtLower.includes('découvrir l\'équipe')
    ) {
      if (txtLower.includes('valorant')) {
        openMembers('Valorant');
      } else if (txtLower.includes('cs2') || txtLower.includes('counter')) {
        openMembers('Counter Strike 2');
      } else if (txtLower.includes('lol') || txtLower.includes('league')) {
        openMembers('League of Legends');
      } else {
        scrollToSection('#teams');
      }
      return;
    }

    // 12. Tournois / Matchs Live
    if (
      tLower === '#matches-live' || 
      tLower === '#matches' || 
      tLower === '/tournois' || 
      tLower === '/matches' || 
      txtLower.includes('match') || 
      txtLower.includes('tournoi') || 
      txtLower.includes('live') || 
      txtLower.includes('score')
    ) {
      const matchEl = document.querySelector('#matches-live') || document.querySelector('#mstrip') || document.querySelector('#news');
      if (matchEl) {
        matchEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        matchEl.style.transition = 'all 0.5s ease';
        matchEl.style.boxShadow = '0 0 50px rgba(230, 0, 0, 0.6)';
        matchEl.style.borderColor = 'rgba(230, 0, 0, 0.9)';
        setTimeout(() => {
          matchEl.style.boxShadow = '';
          matchEl.style.borderColor = '';
        }, 2500);
      }
      return;
    }

    // 13. Compte à rebours / Timer
    if (tLower === '#countdown' || tLower === '/countdown' || txtLower.includes('timer') || txtLower.includes('compte à rebours') || txtLower.includes('drop')) {
      scrollToSection('#countdown');
      return;
    }

    // 14. Recrutement / Rejoindre
    if (
      tLower === '#join' || 
      tLower === '/recrutement' || 
      tLower === '/join' || 
      tLower === '/careers' ||
      txtLower.includes('rejoindre') || 
      txtLower.includes('join') || 
      txtLower.includes('recrutement') || 
      txtLower.includes('postuler') || 
      txtLower.includes('tryout')
    ) {
      scrollToSection('#join');
      return;
    }

    // 15. Contact
    if (tLower === '#contact' || tLower === '/contact' || txtLower.includes('contact') || txtLower.includes('nous écrire') || txtLower.includes('support')) {
      scrollToSection('#contact');
      return;
    }

    // 16. Actualités / News
    if (tLower === '#news' || tLower === '/actualites' || tLower === '/news' || txtLower.includes('news') || txtLower.includes('actualité') || txtLower.includes('scoop')) {
      scrollToSection('#news');
      return;
    }

    // 17. Vidéos / Médias
    if (tLower === '#media' || tLower === '/media' || txtLower.includes('vidéo') || txtLower.includes('clip') || txtLower.includes('youtube')) {
      scrollToSection('#media');
      return;
    }

    // 18. Réseaux Sociaux
    if (tLower === '#social' || tLower === '/social' || txtLower.includes('réseaux') || txtLower.includes('social')) {
      scrollToSection('#social');
      return;
    }

    // 19. Boutique officielle (Redirection vers la page individuelle Shop)
    if (tLower.includes('pro-kit') || txtLower.includes('pro kit') || txtLower.includes('view pro kit') || txtLower.includes('maillot')) {
      goToShop('Pro Kit');
      return;
    }
    if (tLower.includes('collabs') || txtLower.includes('collab')) {
      goToShop('Collabs');
      return;
    }
    if (tLower.includes('best') || txtLower.includes('best seller')) {
      goToShop('Best Sellers');
      return;
    }
    if (tLower.includes('new') || txtLower.includes('nouveauté')) {
      goToShop('New Collection');
      return;
    }
    if (
      tLower === '#shop' || 
      tLower === '/boutique' || 
      tLower === '/shop' || 
      txtLower.includes('shop') || 
      txtLower.includes('boutique') || 
      txtLower.includes('store') || 
      txtLower.includes('acheter') || 
      txtLower.includes('collection')
    ) {
      goToShop('All');
      return;
    }

    // Fallback: si rawTarget commence par #, scroller vers cet élément
    if (rawTarget.startsWith('#')) {
      scrollToSection(rawTarget.split(':')[0]);
      return;
    }
    if (rawTarget.startsWith('/')) {
      window.location.href = rawTarget;
      return;
    }
    goToShop('All');
  };

  return (
    <>
      {/* Universal Cyber Cursor across the entire website */}
      <CustomCursor />

      {/* Cinematic Intro - Display on initial visit */}
      {!hasSeenIntro && currentView !== 'admin' && (
        <IntroCinematic onFinish={handleIntroFinish} />
      )}

      {/* DWT Custom Studio 3D Modal (Configurateur Three.js officiel Dark Wolf Team) */}
      <CustomizerModal
        isOpen={isCustomStudioOpen}
        onClose={handleCloseCustomStudio}
        onOpenCart={() => setIsCartOpen(true)}
      />

      {currentView === 'admin' && (
        loading ? (
          <div style={{ minHeight: '100vh', background: '#07080c', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontFamily: '"Orbitron", sans-serif' }}>
            <div style={{ textAlign: 'center' }}>
              <div className="animate-spin" style={{ display: 'inline-block', width: '36px', height: '36px', border: '3px solid #1e2436', borderTopColor: '#e60000', borderRadius: '50%', marginBottom: '16px' }}></div>
              <div style={{ fontSize: '12px', letterSpacing: '1px', color: '#94a3b8' }}>VÉRIFICATION DE SÉCURITÉ DWT...</div>
            </div>
          </div>
        ) : (!user || (user.role !== 'admin' && user.role !== 'moderator')) ? null : (
          <div className="admin-view-wrapper" style={{ minHeight: '100vh', background: '#07080c' }}>
            <AdminDashboardPage 
              onBackToSite={goToSite} 
              onLogout={() => {
                logout();
                goToSite();
              }}
            />
          </div>
        )
      )}

      {currentView === 'player' && (
        loading ? (
          <div style={{ minHeight: '100vh', background: '#07080c', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontFamily: '"Orbitron", sans-serif' }}>
            <div style={{ textAlign: 'center' }}>
              <div className="animate-spin" style={{ display: 'inline-block', width: '36px', height: '36px', border: '3px solid #1e2436', borderTopColor: '#e60000', borderRadius: '50%', marginBottom: '16px' }}></div>
              <div style={{ fontSize: '12px', letterSpacing: '1px', color: '#94a3b8' }}>CHARGEMENT ESPACE JOUEUR...</div>
            </div>
          </div>
        ) : !user ? null : (user.role === 'admin' || user.role === 'moderator') ? (
          <div className="admin-view-wrapper" style={{ minHeight: '100vh', background: '#07080c' }}>
            <AdminDashboardPage 
              onBackToSite={goToSite}
              onLogout={() => {
                logout();
                goToSite();
              }}
            />
          </div>
        ) : (
          <div className="player-view-wrapper" style={{ minHeight: '100vh', background: '#07080c' }}>
            <PlayerDashboardPage 
              onBackToSite={goToSite}
              onGoToAdmin={goToAdmin}
              onLogout={() => {
                logout();
                goToSite();
              }}
              initialTab={playerTab} 
            />
          </div>
        )
      )}

      {currentView === 'shop' && (
        <div style={{ minHeight: '100vh', background: 'var(--black)', display: 'flex', flexDirection: 'column' }}>
          <Navbar
            onOpenAuth={openAuth}
            onOpenMuseum={openMuseum}
            onOpenMembers={openMembers}
            onOpenMembersPage={goToMembersPage}
            onToggleCart={() => setIsCartOpen(!isCartOpen)}
            onOpenFanPortal={openFanPortal}
            onOpenPlayer={goToPlayer}
            onOpenAdmin={goToAdmin}
            onOpenAchievements={() => setIsAchievementsOpen(true)}
            onOpenPartners={() => openPartnersModal(null)}
            onSelectShopCategory={handleSelectShopCategory}
            onOpenShop={goToShop}
            onOpenCustomStudio={handleOpenCustomStudio}
            onBackToSite={goToSite}
          />
          <main style={{ flex: 1, paddingTop: '80px' }}>
            <ShopPage
              products={products}
              initialCategory={shopCategoryFilter}
              onSelectProduct={openProductDetail}
              onOpenMuseum={openMuseum}
              onOpenCustomStudio={handleOpenCustomStudio}
              onBackToSite={goToSite}
            />
          </main>
          <Footer
            onOpenMuseum={openMuseum}
            onOpenMembers={openMembers}
            onOpenMembersPage={goToMembersPage}
            onOpenPlayer={goToPlayer}
            onOpenAchievements={() => setIsAchievementsOpen(true)}
            onOpenPartners={() => openPartnersModal(null)}
            onOpenLegal={(tab) => setLegalModal({ isOpen: true, tab: tab || 'privacy' })}
            onSelectShopCategory={handleSelectShopCategory}
            onOpenShop={goToShop}
            onOpenCustomStudio={handleOpenCustomStudio}
            onBackToSite={goToSite}
          />
          <OrderPanel
            isOpen={isCartOpen}
            onClose={() => setIsCartOpen(false)}
            onOpenAuth={openAuth}
          />
          <ProductDetailModal
            product={selectedProduct}
            isOpen={Boolean(selectedProduct)}
            onClose={closeProductDetail}
          />
          <MuseumModal isOpen={isMuseumOpen} onClose={closeMuseum} />
          <AuthModal
            isOpen={authModal.isOpen}
            initialTab={authModal.tab}
            onClose={closeAuth}
            onSuccess={(loggedUser) => {
              if (loggedUser?.role === 'admin' || loggedUser?.role === 'moderator') {
                goToAdmin();
              } else {
                goToPlayer('Mon Profil');
              }
            }}
          />
          <WolfChatbot />
        </div>
      )}

      {currentView === 'login' && (
        <div style={{ minHeight: '100vh', background: 'var(--black)', display: 'flex', flexDirection: 'column' }}>
          <Navbar
            onOpenAuth={openAuth}
            onOpenMuseum={openMuseum}
            onOpenMembers={openMembers}
            onOpenMembersPage={goToMembersPage}
            onToggleCart={() => setIsCartOpen(!isCartOpen)}
            onOpenFanPortal={openFanPortal}
            onOpenPlayer={goToPlayer}
            onOpenAdmin={goToAdmin}
            onOpenAchievements={() => setIsAchievementsOpen(true)}
            onOpenPartners={() => openPartnersModal(null)}
            onSelectShopCategory={handleSelectShopCategory}
            onOpenShop={goToShop}
            onOpenCustomStudio={handleOpenCustomStudio}
            onBackToSite={goToSite}
          />
          <main style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '100px 20px 60px' }}>
            <LoginPage onOpenRecruitment={goToRecruitment} />
          </main>
          <Footer
            onOpenMuseum={openMuseum}
            onOpenMembers={openMembers}
            onOpenMembersPage={goToMembersPage}
            onOpenPlayer={goToPlayer}
            onOpenAchievements={() => setIsAchievementsOpen(true)}
            onOpenPartners={() => openPartnersModal(null)}
            onOpenLegal={(tab) => setLegalModal({ isOpen: true, tab: tab || 'privacy' })}
            onSelectShopCategory={handleSelectShopCategory}
            onOpenShop={goToShop}
            onOpenCustomStudio={handleOpenCustomStudio}
            onBackToSite={goToSite}
          />
        </div>
      )}

      {currentView === 'forgot-password' && (
        <div style={{ minHeight: '100vh', background: 'var(--black)', display: 'flex', flexDirection: 'column' }}>
          <Navbar
            onOpenAuth={openAuth}
            onOpenMuseum={openMuseum}
            onOpenMembers={openMembers}
            onOpenMembersPage={goToMembersPage}
            onToggleCart={() => setIsCartOpen(!isCartOpen)}
            onOpenFanPortal={openFanPortal}
            onOpenPlayer={goToPlayer}
            onOpenAdmin={goToAdmin}
            onOpenAchievements={() => setIsAchievementsOpen(true)}
            onOpenPartners={() => openPartnersModal(null)}
            onSelectShopCategory={handleSelectShopCategory}
            onOpenShop={goToShop}
            onOpenCustomStudio={handleOpenCustomStudio}
            onBackToSite={goToSite}
          />
          <main style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '100px 20px 60px' }}>
            <ForgotPasswordPage />
          </main>
          <Footer
            onOpenMuseum={openMuseum}
            onOpenMembers={openMembers}
            onOpenMembersPage={goToMembersPage}
            onOpenPlayer={goToPlayer}
            onOpenAchievements={() => setIsAchievementsOpen(true)}
            onOpenPartners={() => openPartnersModal(null)}
            onOpenLegal={(tab) => setLegalModal({ isOpen: true, tab: tab || 'privacy' })}
            onSelectShopCategory={handleSelectShopCategory}
            onOpenShop={goToShop}
            onOpenCustomStudio={handleOpenCustomStudio}
            onBackToSite={goToSite}
          />
        </div>
      )}

      {currentView === 'recruitment' && (
        <div style={{ minHeight: '100vh', background: 'var(--black)', display: 'flex', flexDirection: 'column' }}>
          <Navbar
            onOpenAuth={openAuth}
            onOpenMuseum={openMuseum}
            onOpenMembers={openMembers}
            onOpenMembersPage={goToMembersPage}
            onToggleCart={() => setIsCartOpen(!isCartOpen)}
            onOpenFanPortal={openFanPortal}
            onOpenPlayer={goToPlayer}
            onOpenAdmin={goToAdmin}
            onOpenAchievements={() => setIsAchievementsOpen(true)}
            onOpenPartners={() => openPartnersModal(null)}
            onSelectShopCategory={handleSelectShopCategory}
            onOpenShop={goToShop}
            onOpenCustomStudio={handleOpenCustomStudio}
            onBackToSite={goToSite}
          />
          <main style={{ flex: 1 }}>
            <RecruitmentPage onBackToSite={goToSite} />
          </main>
          <Footer
            onOpenMuseum={openMuseum}
            onOpenMembers={openMembers}
            onOpenMembersPage={goToMembersPage}
            onOpenPlayer={goToPlayer}
            onOpenAchievements={() => setIsAchievementsOpen(true)}
            onOpenPartners={() => openPartnersModal(null)}
            onOpenLegal={(tab) => setLegalModal({ isOpen: true, tab: tab || 'privacy' })}
            onSelectShopCategory={handleSelectShopCategory}
            onOpenShop={goToShop}
            onOpenCustomStudio={handleOpenCustomStudio}
            onBackToSite={goToSite}
          />
        </div>
      )}

      {currentView === 'members' && (
        <div style={{ minHeight: '100vh', background: 'var(--black)', display: 'flex', flexDirection: 'column' }}>
          <Navbar
            onOpenAuth={openAuth}
            onOpenMuseum={openMuseum}
            onOpenMembers={openMembers}
            onOpenMembersPage={goToMembersPage}
            onToggleCart={() => setIsCartOpen(!isCartOpen)}
            onOpenFanPortal={openFanPortal}
            onOpenPlayer={goToPlayer}
            onOpenAdmin={goToAdmin}
            onOpenAchievements={() => setIsAchievementsOpen(true)}
            onOpenPartners={() => openPartnersModal(null)}
            onSelectShopCategory={handleSelectShopCategory}
            onOpenShop={goToShop}
            onOpenCustomStudio={handleOpenCustomStudio}
            onBackToSite={goToSite}
          />
          <main style={{ flex: 1, paddingTop: '80px' }}>
            <MembersModal
              isFullPage={true}
              selectedGame={rosterGame}
              onClose={goToSite}
            />
          </main>
          <Footer
            onOpenMuseum={openMuseum}
            onOpenMembers={openMembers}
            onOpenMembersPage={goToMembersPage}
            onOpenPlayer={goToPlayer}
            onOpenAchievements={() => setIsAchievementsOpen(true)}
            onOpenPartners={() => openPartnersModal(null)}
            onOpenLegal={(tab) => setLegalModal({ isOpen: true, tab: tab || 'privacy' })}
            onSelectShopCategory={handleSelectShopCategory}
            onOpenShop={goToShop}
            onOpenCustomStudio={handleOpenCustomStudio}
            onBackToSite={goToSite}
          />
          <OrderPanel
            isOpen={isCartOpen}
            onClose={() => setIsCartOpen(false)}
            onOpenAuth={openAuth}
          />
          <WolfChatbot />
        </div>
      )}

      {currentView === 'site' && (
        <>
          {/* Header */}
          <Navbar
        onOpenAuth={openAuth}
        onOpenMuseum={openMuseum}
        onOpenMembers={openMembers}
        onOpenMembersPage={goToMembersPage}
        onToggleCart={() => setIsCartOpen(!isCartOpen)}
        onOpenFanPortal={openFanPortal}
        onOpenPlayer={goToPlayer}
        onOpenAdmin={goToAdmin}
        onOpenAchievements={() => setIsAchievementsOpen(true)}
        onOpenPartners={() => openPartnersModal(null)}
        onSelectShopCategory={handleSelectShopCategory}
        onOpenShop={goToShop}
        onOpenCustomStudio={handleOpenCustomStudio}
        onBackToSite={goToSite}
      />

      <main>
        {/* Hero Section (Affiches Cinématiques reliées aux pages) */}
        <HeroSlider onNavigate={handleHeroNavigate} />

        {/* Bandeau Animé des Sponsors & Marques Officielles */}
        <SponsorsMarquee
          onSelectSponsor={(sp) => openPartnersModal(sp)}
          onOpenPartners={(sp) => openPartnersModal(sp || null)}
        />

        {/* Featured Shop Collection */}
        <ShopSection
          products={products}
          onSelectProduct={openProductDetail}
          onOpenMuseum={openMuseum}
          initialCategory={shopCategoryFilter}
          onOpenShop={goToShop}
          onOpenCustomStudio={handleOpenCustomStudio}
        />

        {/* News & Matches */}
        <NewsSection
          news={news}
          matches={matches}
          onOpenPredictions={() => goToPlayer('Pronostics')}
        />

        {/* DWT Teams & Rosters */}
        <TeamsSection
          onOpenRoster={openMembers}
          onOpenAllMembersPage={goToMembersPage}
        />

        {/* Media / YouTube / Trailers / Ads */}
        <MediaSection onNavigate={handleHeroNavigate} />

        {/* Socials */}
        <SocialSection />

        {/* Next Championship Countdown */}
        <CountdownSection />

        {/* Join Us */}
        <JoinSection onOpenRecruitment={goToRecruitment} />

        {/* Contact DWT */}
        <ContactSection />
      </main>

      {/* Footer */}
      <Footer
        onOpenMuseum={openMuseum}
        onOpenMembers={openMembers}
        onOpenMembersPage={goToMembersPage}
        onOpenPlayer={goToPlayer}
        onOpenAchievements={() => setIsAchievementsOpen(true)}
        onOpenPartners={() => openPartnersModal(null)}
        onOpenLegal={(tab) => setLegalModal({ isOpen: true, tab: tab || 'privacy' })}
        onSelectShopCategory={handleSelectShopCategory}
        onOpenShop={goToShop}
        onOpenCustomStudio={() => setIsCustomStudioOpen(true)}
      />

      {/* Slide-out Order Panel (Cart) */}
      <OrderPanel
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        onOpenAuth={openAuth}
      />

      {/* Product Detail Modal */}
      <ProductDetailModal
        product={selectedProduct}
        isOpen={Boolean(selectedProduct)}
        onClose={closeProductDetail}
      />

      {/* Museum Archive Modal */}
      <MuseumModal isOpen={isMuseumOpen} onClose={closeMuseum} />

      {/* Auth Modal (Sign In / Register) */}
      <AuthModal
        isOpen={authModal.isOpen}
        initialTab={authModal.tab}
        onClose={closeAuth}
        onOpenRecruitment={goToRecruitment}
        onSuccess={(loggedUser) => {
          if (loggedUser?.role === 'admin' || loggedUser?.role === 'moderator') {
            goToAdmin();
          } else {
            goToPlayer('Mon Profil');
          }
        }}
      />

      {/* Fan Zone Portal Modal */}
      <FanPortalModal
        isOpen={fanPortal.isOpen}
        mode={fanPortal.mode}
        onClose={closeFanPortal}
      />

      {/* Achievements / Palmarès Modal */}
      <AchievementsModal
        isOpen={isAchievementsOpen}
        onClose={() => setIsAchievementsOpen(false)}
      />

      {/* Legal & Privacy & Terms Modal */}
      <LegalModal
        isOpen={legalModal.isOpen}
        initialTab={legalModal.tab}
        onClose={() => setLegalModal({ isOpen: false, tab: 'privacy' })}
      />

      {/* Floating Wolf Bot AI Chatbot */}
      <WolfChatbot />
        </>
      )}

      {/* Members / Roster Directory Modal (accessible depuis toutes les vues publiques) */}
      <MembersModal
        isOpen={isMembersOpen}
        onClose={closeMembers}
        onOpenFullPage={() => goToMembersPage(rosterGame)}
        selectedGame={rosterGame}
      />

      {/* Partners & Selected Sponsor Detail Modal (accessible depuis toutes les vues publiques) */}
      <PartnersModal
        isOpen={isPartnersOpen}
        selectedSponsor={selectedSponsor}
        onSelectSponsor={setSelectedSponsor}
        onClose={closePartnersModal}
        onOpenShop={goToShop}
        onOpenCustomStudio={handleOpenCustomStudio}
        onOpenContact={() => {
          closePartnersModal();
          if (currentView !== 'site') {
            goToSite();
          }
          setTimeout(() => {
            document.querySelector('#contact')?.scrollIntoView({ behavior: 'smooth' });
          }, 150);
        }}
      />

      {/* Studio Diffusion Directe Persistant (permet à l'admin de naviguer comme visiteur pendant le live) */}
      <NativeBroadcasterModal
        onMatchUpdated={fetchData}
        onVisitSite={() => {
          goToSite();
          setTimeout(() => {
            document.querySelector('#matches-live')?.scrollIntoView({ behavior: 'smooth' });
          }, 180);
        }}
      />

      {/* Barre flottante du Live actif visible sur toutes les pages (Admin et Visiteur) */}
      <FloatingLiveStudioBar
        currentView={currentView}
        onVisitSite={() => {
          goToSite();
          setTimeout(() => {
            document.querySelector('#matches-live')?.scrollIntoView({ behavior: 'smooth' });
          }, 180);
        }}
        onGoToAdmin={goToAdmin}
      />

      {credentialConfirmBanner && (
        <div
          style={{
            position: 'fixed',
            top: '20px',
            right: '20px',
            zIndex: 99999,
            maxWidth: '440px',
            background: '#0b101b',
            border: `1px solid ${credentialConfirmBanner.type === 'success' ? '#22c55e' : '#ef4444'}`,
            borderRadius: '10px',
            padding: '14px 16px',
            color: '#fff',
            boxShadow: '0 12px 35px rgba(0, 0, 0, 0.55)',
            fontSize: '13px',
            lineHeight: 1.45
          }}
        >
          <div style={{ fontWeight: '800', color: credentialConfirmBanner.type === 'success' ? '#4ade80' : '#f87171', marginBottom: '4px' }}>
            {credentialConfirmBanner.type === 'success' ? 'Verification Nouvel Email Reussie' : 'Erreur de Verification'}
          </div>
          <div>{credentialConfirmBanner.message}</div>
          <button
            type="button"
            onClick={() => setCredentialConfirmBanner(null)}
            style={{
              marginTop: '10px',
              background: 'rgba(255,255,255,0.08)',
              border: '1px solid #334155',
              color: '#e2e8f0',
              borderRadius: '6px',
              padding: '4px 10px',
              fontSize: '11px',
              cursor: 'pointer'
            }}
          >
            Fermer
          </button>
        </div>
      )}
    </>
  );
}

function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <BroadcastProvider>
          <AppContent />
        </BroadcastProvider>
      </CartProvider>
    </AuthProvider>
  );
}

export default App;
