import React, { useState, useEffect, useRef } from 'react';
import { 
  LayoutDashboard, 
  Users, 
  Trophy, 
  ShoppingBag, 
  FileText, 
  Settings, 
  Shield, 
  Eye, 
  MoreVertical, 
  Share2,
  Check,
  X,
  Plus,
  RefreshCw,
  Trash2,
  Bell,
  MessageSquare,
  DollarSign,
  TrendingUp,
  Package,
  Layers,
  AlertTriangle,
  AlertCircle,
  Edit3,
  Send,
  UserCheck,
  Calendar,
  Search,
  CheckCircle2,
  ExternalLink,
  Upload,
  Image as ImageIcon,
  Mail,
  Reply,
  CheckCheck,
  Inbox,
  Gamepad2,
  SlidersHorizontal,
  LogOut,
  Film,
  Star,
  Play,
  Sparkles,
  Timer,
  Clock,
  Tag,
  ArrowRight,
  Flame,
  Zap,
  Percent,
  Ticket,
  Copy,
  Globe,
  Target,
  Palette,
  Mic,
  MicOff,
  Paperclip,
  Radio,
  Monitor,
  ShieldCheck,
  ShieldAlert,
  Ban,
  XCircle,
  Gift
} from 'lucide-react';
import { WolfLogo } from '../components/WolfLogo';
import { CyberConfirmModal } from '../components/CyberConfirmModal';
import { CyberToast } from '../components/CyberToast';
import CustomGearAdminSection from '../components/CustomGearAdminSection';
import SponsorsAdminSection from '../components/SponsorsAdminSection';
import CustomizerModal from '../customizer/CustomizerModal';
import MatchHighlightsAdminSection from '../components/MatchHighlightsAdminSection';
import GiftsAdminSection from '../components/GiftsAdminSection';
import CredentialRequestsAdminSection from '../components/CredentialRequestsAdminSection';
import ModerationAdminSection from '../components/ModerationAdminSection';
import MatchCandidatePicker from '../components/MatchCandidatePicker';
import MatchInvitationsModal from '../components/MatchInvitationsModal';
import SectionErrorBoundary from '../components/SectionErrorBoundary';
import SpaceLoader from '../components/SpaceLoader';
import API from '../services/api';
import { getImageUrl } from '../utils/imageUrl';
import { getGameScoringConfig, getScoreFormConfig, hasMatchOpponent, formatMatchTitle, hasMatchScore, formatMatchScore } from '../utils/gameStatsLabels';
import { useAuth } from '../context/AuthContext';
import { useBroadcast } from '../context/BroadcastContext';

const AdminDashboardPage = ({ onBackToSite, onLogout }) => {
  const { logout } = useAuth();
  const broadcast = useBroadcast();
  const [activeNav, setActiveNav] = useState('Tableau de Bord');
  const [shopSubTab, setShopSubTab] = useState('revenue'); // revenue, products, stocks, categories, orders
  const [loading, setLoading] = useState(true);
  const [initialLoaded, setInitialLoaded] = useState(false);

  const handleLogout = () => {
    openConfirm({
      title: 'DÉCONNEXION ADMINISTRATEUR',
      message: 'Voulez-vous vraiment vous déconnecter de votre compte administrateur ?',
      subtext: 'Vous serez redirigé vers l\'accueil du site en tant qu\'utilisateur déconnecté.',
      confirmText: 'Se déconnecter',
      cancelText: 'Rester connecté',
      type: 'danger',
      onConfirm: () => {
        if (onLogout) {
          onLogout();
        } else {
          logout?.();
          if (onBackToSite) {
            onBackToSite();
          } else {
            window.location.href = '/';
          }
        }
      }
    });
  };
  
  // Données réelles MongoDB
  const [stats, setStats] = useState({
    followers: 122,
    members: 0,
    games: 0
  });

  const [matches, setMatches] = useState([]);
  const [storeOrders, setStoreOrders] = useState([]);
  const [recruitmentList, setRecruitmentList] = useState([]);
  const [playersList, setPlayersList] = useState([]);
  const [allUsersList, setAllUsersList] = useState([]);
  const [newsList, setNewsList] = useState([]);
  const [productsList, setProductsList] = useState([]);
  const [categoriesList, setCategoriesList] = useState([]);
  const [gamesList, setGamesList] = useState([]);
  const [slidesList, setSlidesList] = useState([]);

  // Gestion des Vidéos, Trailers & Pubs
  const [videosList, setVideosList] = useState([]);
  const [videoFilter, setVideoFilter] = useState('all');
  const [showVideoModal, setShowVideoModal] = useState(false);
  const [editingVideo, setEditingVideo] = useState(null);
  const [videoFormData, setVideoFormData] = useState({
    title: '',
    subtitle: '',
    description: '',
    category: 'trailer',
    videoUrl: '',
    thumbnail: '',
    duration: '02:30',
    views: '125K vues',
    badge: 'TRAILER OFFICIEL',
    isMainTrailer: false,
    ctaText: 'Découvrir',
    ctaLink: '#shop',
    order: 0,
    isActive: true
  });
  const [videoSourceMode, setVideoSourceMode] = useState('upload'); // 'upload' | 'youtube'
  const [uploadingVideoFile, setUploadingVideoFile] = useState(false);
  const [videoFileUploadProgress, setVideoFileUploadProgress] = useState(0);
  const [videoFileUploadError, setVideoFileUploadError] = useState('');
  const [isVideoFileDragOver, setIsVideoFileDragOver] = useState(false);
  const videoMediaFileInputRef = useRef(null);
  const [uploadingVideoImage, setUploadingVideoImage] = useState(false);
  const [videoUploadError, setVideoUploadError] = useState('');
  const [isVideoDragOver, setIsVideoDragOver] = useState(false);
  const [previewVideoModal, setPreviewVideoModal] = useState(null);
  const videoFileInputRef = useRef(null);
  const [revenueStats, setRevenueStats] = useState(null);

  // Gestion des Codes Promo & Réductions (avec Autorisation Admin et Attribution Joueurs)
  const [couponsList, setCouponsList] = useState([]);
  const [eligibleRecipients, setEligibleRecipients] = useState({ players: [], users: [] });
  const [showCouponModal, setShowCouponModal] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState(null);
  const [savingCoupon, setSavingCoupon] = useState(false);
  const [couponPlayerSearch, setCouponPlayerSearch] = useState('');
  const [couponPlayerGameFilter, setCouponPlayerGameFilter] = useState('all');
  const [couponRecipientType, setCouponRecipientType] = useState('all'); // 'all', 'players', 'users'
  const [couponFormData, setCouponFormData] = useState({
    code: '',
    description: '',
    discountType: 'percentage', // 'percentage' | 'fixed'
    discountValue: 10,
    minOrderAmount: 0,
    maxDiscount: '',
    startDate: '',
    endDate: '',
    usageLimit: '',
    isActive: true, // Autorisation Admin
    isRestricted: false, // Ciblage réservé aux joueurs sélectionnés
    assignedPlayers: [], // IDs de Player
    assignedUsers: [] // IDs de User
  });

  // Helper pour formater les dates pour <input type="datetime-local"> (YYYY-MM-DDTHH:mm)
  const formatDateTimeLocal = (date) => {
    if (!date) return '';
    const d = new Date(date);
    if (isNaN(d.getTime())) return '';
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  // Gestion du Compteur d'Attente & Événements (Countdown)
  const [countdownList, setCountdownList] = useState([]);
  const [activeCountdown, setActiveCountdown] = useState(null);
  const [showCountdownModal, setShowCountdownModal] = useState(false);
  const [editingCountdown, setEditingCountdown] = useState(null);
  const [savingCountdown, setSavingCountdown] = useState(false);
  const [countdownFormData, setCountdownFormData] = useState({
    title: 'DWT Summer Championship 2026',
    subtitle: '— Next Major Event —',
    targetDate: '',
    description: '',
    badge: 'ÉVÉNEMENT MAJEUR',
    game: 'Valorant',
    buttonText: 'Voir le Tournoi',
    buttonLink: '#tournois',
    isActive: true
  });
  const [previewTimeLeft, setPreviewTimeLeft] = useState({ days: '00', hours: '00', mins: '00', secs: '00' });

  // Modals & Gestion du Musée (Archive DWT)
  const [museumList, setMuseumList] = useState([]);
  const [showMuseumModal, setShowMuseumModal] = useState(false);
  const [editingMuseumItem, setEditingMuseumItem] = useState(null);
  const [museumFormData, setMuseumFormData] = useState({
    name: '',
    cat: 'Pro Kit',
    year: '2023',
    price: 'TND 89',
    image: '',
    desc: '',
    order: 0,
    isActive: true
  });
  const [uploadingMuseumImage, setUploadingMuseumImage] = useState(false);
  const [museumUploadError, setMuseumUploadError] = useState('');
  const [isMuseumDragOver, setIsMuseumDragOver] = useState(false);
  const museumFileInputRef = useRef(null);

  // Filtre équipe / jeu pour gestion des joueurs
  const [selectedPlayerGameFilter, setSelectedPlayerGameFilter] = useState('Tous');

  // Messages de contact (page /contact)
  const [contactMessages, setContactMessages] = useState([]);
  const [contactUnreadCount, setContactUnreadCount] = useState(0);
  const [msgSubTab, setMsgSubTab] = useState('chat'); // 'chat', 'contact', 'candidatures'
  const [playerSubTab, setPlayerSubTab] = useState('roster'); // 'roster' ou 'candidatures'
  const [selectedContact, setSelectedContact] = useState(null);
  const [showReplyModal, setShowReplyModal] = useState(false);
  const [replyEmailText, setReplyEmailText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  // Planification des Tests de Recrutement & Mots de passe générés
  const [selectedAppForTest, setSelectedAppForTest] = useState(null);
  const [showScheduleTestModal, setShowScheduleTestModal] = useState(false);
  const [testFormData, setTestFormData] = useState({
    testDate: '',
    testTime: '20:30',
    testLocation: 'Serveur Discord Vocal DWT',
    testRoom: 'Salle de Test #01 - Alpha (Public)',
    discordUrl: 'https://discord.gg/darkwolfteam',
    assignedTester: 'Staff Dark Wolf Team',
    assignedTesterEmail: '',
    testNotes: ''
  });
  const [schedulingTest, setSchedulingTest] = useState(false);
  const [passwordAlertModal, setPasswordAlertModal] = useState(null);

  // Espace Dédié Indépendant Recrutement & Tests
  const [recruitmentStatusFilter, setRecruitmentStatusFilter] = useState('all');
  const [recruitmentGameFilter, setRecruitmentGameFilter] = useState('all');
  const [recruitmentSearchQuery, setRecruitmentSearchQuery] = useState('');

  // Filtre par Jeu pour les Tournois & Matchs
  const [tournamentGameFilter, setTournamentGameFilter] = useState('all');

  // Gestion Équipement Custom (Studio Custom & Fixation des Prix)
  const [customGearList, setCustomGearList] = useState([]);
  const [previewStudioModal, setPreviewStudioModal] = useState(false);

  // Notifications & Confirmations Cyber Design System
  const [notifications, setNotifications] = useState([]);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [pendingCredentialRequestsCount, setPendingCredentialRequestsCount] = useState(0);
  const [showNotifPopup, setShowNotifPopup] = useState(false);
  const notifRef = useRef(null);

  const [toast, setToast] = useState(null);
  const [confirmDialog, setConfirmDialog] = useState({
    isOpen: false,
    title: '',
    message: '',
    subtext: '',
    confirmText: 'Confirmer',
    cancelText: 'Annuler',
    type: 'danger',
    onConfirm: null,
    loading: false
  });

  const showToast = (text, type = 'success', duration = 4000) => {
    setToast({ id: Date.now(), text, type, duration });
  };

  const closeConfirm = () => {
    setConfirmDialog((prev) => ({ ...prev, isOpen: false, loading: false }));
  };

  const openConfirm = ({
    title,
    message,
    subtext,
    confirmText = 'Confirmer',
    cancelText = 'Annuler',
    type = 'danger',
    onConfirm
  }) => {
    setConfirmDialog({
      isOpen: true,
      title,
      message,
      subtext,
      confirmText,
      cancelText,
      type,
      onConfirm: async () => {
        try {
          setConfirmDialog((prev) => ({ ...prev, loading: true }));
          await onConfirm?.();
        } finally {
          closeConfirm();
        }
      },
      loading: false
    });
  };

  // Fermer le popup de notifications si clic en dehors
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setShowNotifPopup(false);
      }
    };
    if (showNotifPopup) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showNotifPopup]);

  // Messagerie Admin <-> Joueurs
  const [conversations, setConversations] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);
  const [chatSearchQuery, setChatSearchQuery] = useState('');
  const [chatFilterRole, setChatFilterRole] = useState('all'); // 'all', 'player', 'user'
  const chatScrollRef = useRef(null);

  // Média & Message Vocal (Admin)
  const [isAdminRecording, setIsAdminRecording] = useState(false);
  const [adminRecordingDuration, setAdminRecordingDuration] = useState(0);
  const [adminSelectedFile, setAdminSelectedFile] = useState(null);
  const [adminFilePreview, setAdminFilePreview] = useState(null);
  const [adminFileType, setAdminFileType] = useState(null); // 'image' | 'video'
  const adminFileInputRef = useRef(null);
  const adminMediaRecorderRef = useRef(null);
  const adminAudioChunksRef = useRef([]);
  const adminRecordingTimerRef = useRef(null);

  // Modals Produits
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [productFormData, setProductFormData] = useState({
    name: '',
    category: 'Maillots',
    price: '',
    comparePrice: '',
    stockCount: 20,
    sizes: ['S', 'M', 'L', 'XL'],
    description: '',
    images: [],
    image: '',
    isFeatured: true
  });
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef(null);

  // Modal Catégorie
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [categoryFormData, setCategoryFormData] = useState({
    name: '',
    description: ''
  });

  // Modals Actualités, Joueur, Match
  const [showNewsModal, setShowNewsModal] = useState(false);
  const [newsFormData, setNewsFormData] = useState({
    title: '',
    category: 'Annonce',
    game: 'Général',
    summary: '',
    content: '',
    coverImage: ''
  });
  const [uploadingNewsImage, setUploadingNewsImage] = useState(false);
  const [newsUploadError, setNewsUploadError] = useState('');
  const [isNewsDragOver, setIsNewsDragOver] = useState(false);
  const newsFileInputRef = useRef(null);
  const [newsSubmitting, setNewsSubmitting] = useState(false);

  const [editingPlayer, setEditingPlayer] = useState(null);
  const [showPlayerModal, setShowPlayerModal] = useState(false);
  const [playerFormData, setPlayerFormData] = useState({
    gamertag: '',
    realName: '',
    game: 'Valorant',
    team: 'Équipe Principale',
    role: 'Dueliste / Entry',
    rank: 'Radiant',
    avatar: 'https://images.unsplash.com/photo-1566492031773-4f4e44671857?auto=format&fit=crop&w=400&q=80'
  });

  const [showMatchModal, setShowMatchModal] = useState(false);
  const [showInvitesModalMatch, setShowInvitesModalMatch] = useState(null);
  const [editingMatch, setEditingMatch] = useState(null);
  const [customPlayerTag, setCustomPlayerTag] = useState('');
  const [matchFormData, setMatchFormData] = useState({
    tournamentName: 'DWT Championship 2026',
    game: 'CS2',
    matchMode: 'versus',
    hasOpponent: true,
    opponent: '',
    matchDate: new Date(Date.now() + 86400000).toISOString().slice(0, 16),
    format: 'BO3',
    status: 'upcoming',
    broadcastMode: 'native',
    streamUrl: '',
    scoreEnabled: false,
    scoreDWT: '',
    scoreOpponent: '',
    placement: '',
    confirmedPlayers: [],
    invitedPlayers: [],
    notes: ''
  });

  // Modals Jeux & Affiches
  const [showGameModal, setShowGameModal] = useState(false);
  const [editingGame, setEditingGame] = useState(null);
  const [gameFormData, setGameFormData] = useState({
    name: '',
    logo: '',
    color: '#ff4655',
    mem: '5 Players',
    posterImage: '',
    description: '',
    order: 0,
    isActive: true
  });
  const [uploadingGamePoster, setUploadingGamePoster] = useState(false);
  const [gameUploadError, setGameUploadError] = useState('');
  const [isGameDragOver, setIsGameDragOver] = useState(false);
  const gameFileInputRef = useRef(null);

  // Modals Affiches Cinématiques (Hero Slider)
  const [showSlideModal, setShowSlideModal] = useState(false);
  const [editingSlide, setEditingSlide] = useState(null);
  const [slideFormData, setSlideFormData] = useState({
    title: '',
    subtitle: '',
    label: 'Collection Officielle',
    backgroundImage: '',
    btn1Text: 'Shop Collection',
    btn1Target: '#shop',
    btn2Text: 'Meet the Pack',
    btn2Target: '#teams',
    order: 0,
    isActive: true
  });
  const [uploadingSlideImage, setUploadingSlideImage] = useState(false);
  const [slideUploadError, setSlideUploadError] = useState('');
  const [isSlideDragOver, setIsSlideDragOver] = useState(false);
  const slideFileInputRef = useRef(null);

  // Rafraîchissement léger des matchs uniquement (évite de bloquer l'UI ou le scroll)
  const refreshMatchesOnly = async () => {
    try {
      const res = await API.get('/matches');
      if (res.data?.matches) {
        setMatches(res.data.matches);
      }
    } catch (err) {
      console.error('Erreur rafraîchissement matchs :', err);
    }
  };

  // Récupération complète des données de l'API
  const fetchAllData = async () => {
    setLoading(true);
    try {
      const [
        statsRes, 
        matchesRes, 
        ordersRes, 
        appsRes, 
        playersRes, 
        newsRes, 
        productsRes, 
        categoriesRes,
        revenueRes,
        notifRes,
        convsRes,
        contactRes,
        gamesRes,
        slidesRes,
        museumRes,
        videosRes,
        countAllRes,
        countActRes,
        couponsRes,
        recipientsRes,
        customGearRes
      ] = await Promise.all([
        API.get('/stats/overview').catch(() => ({ data: { stats: {} } })),
        API.get('/matches').catch(() => ({ data: { matches: [] } })),
        API.get('/orders').catch(() => ({ data: { orders: [] } })),
        API.get('/applications').catch(() => ({ data: { applications: [] } })),
        API.get('/players').catch(() => ({ data: { players: [] } })),
        API.get('/news').catch(() => ({ data: { articles: [] } })),
        API.get('/products').catch(() => ({ data: { products: [] } })),
        API.get('/categories').catch(() => ({ data: { categories: [] } })),
        API.get('/orders/revenue-stats').catch(() => ({ data: { stats: null } })),
        API.get('/notifications').catch(() => ({ data: { notifications: [], unreadCount: 0 } })),
        API.get('/messages/conversations').catch(() => ({ data: { conversations: [] } })),
        API.get('/contact').catch(() => ({ data: { messages: [], unreadCount: 0 } })),
        API.get('/games').catch(() => ({ data: { games: [] } })),
        API.get('/slides').catch(() => ({ data: { slides: [] } })),
        API.get('/museum/admin').catch(() => ({ data: { items: [] } })),
        API.get('/videos').catch(() => ({ data: { videos: [] } })),
        API.get('/countdown/all').catch(() => ({ data: { events: [] } })),
        API.get('/countdown').catch(() => ({ data: { countdown: null } })),
        API.get('/coupons').catch(() => ({ data: { coupons: [] } })),
        API.get('/coupons/recipients').catch(() => ({ data: { players: [], users: [] } })),
        API.get('/custom-gear/admin/all').catch(() => ({ data: { gear: [] } }))
      ]);

      const st = statsRes.data?.stats || {};
      const pls = playersRes.data?.players || [];
      const gms = gamesRes.data?.games || [];
      const slds = slidesRes.data?.slides || [];
      const mus = museumRes.data?.items || [];
      const vids = videosRes.data?.videos || [];
      const countEvents = countAllRes.data?.events || [];
      const actCountdown = countActRes.data?.countdown || countEvents.find(c => c.isActive) || countEvents[0] || null;
      const distinctGamesCount = gms.length || st.gamesCount || (new Set(pls.map(p => p.game)).size) || 3;

      setStats({
        followers: 122 + (st.communityMembersCount || 0),
        members: pls.length || st.totalPlayers || 0,
        games: distinctGamesCount
      });

      setMatches(matchesRes.data?.matches || []);
      setStoreOrders(ordersRes.data?.orders || []);
      setCouponsList(couponsRes.data?.coupons || []);
      setEligibleRecipients(recipientsRes.data || { players: [], users: [] });
      setAllUsersList(recipientsRes.data?.users || []);
      setRecruitmentList(appsRes.data?.applications || []);
      setPlayersList(pls);
      setNewsList(newsRes.data?.articles || []);
      setProductsList(productsRes.data?.products || []);
      setCategoriesList(categoriesRes.data?.categories || []);
      setGamesList(gms);
      setSlidesList(slds);
      setMuseumList(mus);
      setCustomGearList(customGearRes.data?.gear || []);
      setVideosList(vids);
      setCountdownList(countEvents);
      setActiveCountdown(actCountdown);

      if (actCountdown) {
        setCountdownFormData({
          title: actCountdown.title || '',
          subtitle: actCountdown.subtitle || '— Next Major Event —',
          targetDate: formatDateTimeLocal(actCountdown.targetDate),
          description: actCountdown.description || '',
          badge: actCountdown.badge || 'ÉVÉNEMENT MAJEUR',
          game: actCountdown.game || '',
          buttonText: actCountdown.buttonText || '',
          buttonLink: actCountdown.buttonLink || '#tournois',
          isActive: actCountdown.isActive !== undefined ? actCountdown.isActive : true
        });
      }

      setRevenueStats(revenueRes.data?.stats || null);
      setNotifications(notifRes.data?.notifications || []);
      setUnreadNotifCount(notifRes.data?.unreadCount || 0);
      setConversations(convsRes.data?.conversations || []);
      setContactMessages(contactRes.data?.messages || []);
      setContactUnreadCount(contactRes.data?.unreadCount || 0);
      API.get('/credential-requests?status=pending_admin')
        .then((credRes) => {
          if (credRes?.data?.success) {
            setPendingCredentialRequestsCount(credRes.data.pendingAdminCount || 0);
          }
        })
        .catch(() => {});

      // Si aucune conversation sélectionnée, présélectionner la première
      if (convsRes.data?.conversations?.length > 0 && !selectedUser) {
        setSelectedUser(convsRes.data.conversations[0].user);
      }
    } catch (err) {
      console.error('Erreur lors du chargement des données:', err);
    } finally {
      setLoading(false);
      setInitialLoaded(true);
    }
  };

  // Compteur en direct pour l'aperçu du Dashboard
  useEffect(() => {
    const targetDateStr = countdownFormData.targetDate || activeCountdown?.targetDate;
    if (!targetDateStr) return;

    const target = new Date(targetDateStr).getTime();
    const updatePreviewTimer = () => {
      const now = new Date().getTime();
      const diff = target - now;
      if (isNaN(diff) || diff <= 0) {
        setPreviewTimeLeft({ days: '00', hours: '00', mins: '00', secs: '00' });
        return;
      }
      setPreviewTimeLeft({
        days: String(Math.floor(diff / (1000 * 60 * 60 * 24))).padStart(2, '0'),
        hours: String(Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))).padStart(2, '0'),
        mins: String(Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))).padStart(2, '0'),
        secs: String(Math.floor((diff % (1000 * 60)) / 1000)).padStart(2, '0'),
      });
    };

    updatePreviewTimer();
    const interval = setInterval(updatePreviewTimer, 1000);
    return () => clearInterval(interval);
  }, [countdownFormData.targetDate, activeCountdown?.targetDate]);

  useEffect(() => {
    const onMatchesUpdated = () => refreshMatchesOnly();
    const onBroadcastToast = (e) => {
      if (e.detail?.text) {
        showToast(e.detail.text, e.detail.type || 'info');
      }
    };
    window.addEventListener('dwt_matches_updated', onMatchesUpdated);
    window.addEventListener('dwt_broadcast_toast', onBroadcastToast);
    return () => {
      window.removeEventListener('dwt_matches_updated', onMatchesUpdated);
      window.removeEventListener('dwt_broadcast_toast', onBroadcastToast);
    };
  }, []);

  useEffect(() => {
    fetchAllData();
    // Polling doux pour notifications, candidatures et messages toutes les 10 secondes
    const interval = setInterval(() => {
      Promise.all([
        API.get('/notifications').catch(() => null),
        API.get('/applications').catch(() => null),
        API.get('/contact').catch(() => null),
        API.get('/credential-requests?status=pending_admin').catch(() => null)
      ]).then(([notifRes, appsRes, contactRes, credRes]) => {
        if (notifRes?.data?.success) {
          setNotifications(notifRes.data.notifications || []);
          setUnreadNotifCount(notifRes.data.unreadCount || 0);
        }
        if (appsRes?.data?.success) {
          setRecruitmentList(appsRes.data.applications || []);
        }
        if (contactRes?.data?.success) {
          setContactMessages(contactRes.data.messages || []);
          setContactUnreadCount(contactRes.data.unreadCount || 0);
        }
        if (credRes?.data?.success) {
          setPendingCredentialRequestsCount(credRes.data.pendingAdminCount || 0);
        }
      }).catch(() => {});
    }, 10000);
    return () => clearInterval(interval);
  }, []);

  // Charger les messages quand un utilisateur est sélectionné
  useEffect(() => {
    if (!selectedUser?._id) return;
    const fetchChat = async () => {
      try {
        const res = await API.get(`/messages/conversation/${selectedUser._id}`);
        if (res.data?.success) {
          setChatMessages(res.data.messages || []);
          // Marquer comme lu dans la liste locale des conversations
          setConversations(prev => prev.map(c => c.user._id === selectedUser._id ? { ...c, unreadCount: 0 } : c));
        }
      } catch (err) {
        console.error('Erreur fetch messages:', err);
      }
    };
    fetchChat();
    const chatInterval = setInterval(fetchChat, 5000);
    return () => clearInterval(chatInterval);
  }, [selectedUser]);

  // Scroll automatique du chat
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chatMessages]);

  // Démarrer l'enregistrement vocal admin
  const handleStartAdminVoiceRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      adminAudioChunksRef.current = [];
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : 'audio/ogg';
      const recorder = new MediaRecorder(stream, { mimeType });
      adminMediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          adminAudioChunksRef.current.push(e.data);
        }
      };

      recorder.start(200);
      setIsAdminRecording(true);
      setAdminRecordingDuration(0);

      adminRecordingTimerRef.current = setInterval(() => {
        setAdminRecordingDuration((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      console.error('Erreur micro admin :', err);
      showToast('Impossible d\'accéder au microphone. Vérifiez les autorisations de votre navigateur.', 'error');
    }
  };

  // Annuler l'enregistrement vocal admin
  const handleCancelAdminVoiceRecording = () => {
    if (adminMediaRecorderRef.current && adminMediaRecorderRef.current.state !== 'inactive') {
      adminMediaRecorderRef.current.stop();
      adminMediaRecorderRef.current.stream.getTracks().forEach((t) => t.stop());
    }
    clearInterval(adminRecordingTimerRef.current);
    setIsAdminRecording(false);
    setAdminRecordingDuration(0);
    adminAudioChunksRef.current = [];
  };

  // Terminer et envoyer le message vocal admin
  const handleFinishAndSendAdminVoice = () => {
    if (!adminMediaRecorderRef.current || adminMediaRecorderRef.current.state === 'inactive') return;
    clearInterval(adminRecordingTimerRef.current);
    const duration = adminRecordingDuration;

    adminMediaRecorderRef.current.onstop = async () => {
      try {
        const audioBlob = new Blob(adminAudioChunksRef.current, { type: 'audio/webm' });
        adminAudioChunksRef.current = [];
        adminMediaRecorderRef.current.stream.getTracks().forEach((t) => t.stop());
        setIsAdminRecording(false);
        setAdminRecordingDuration(0);

        if (duration < 1) {
          showToast('Message vocal trop court', 'warning');
          return;
        }

        if (!selectedUser?._id) {
          showToast('Veuillez sélectionner un destinataire', 'warning');
          return;
        }

        setSendingMsg(true);
        const formData = new FormData();
        formData.append('file', audioBlob, `vocal-admin-${Date.now()}.webm`);

        const uploadRes = await API.post('/upload', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });

        if (uploadRes.data?.success) {
          const fileUrl = uploadRes.data.fileUrl || uploadRes.data.url;
          const msgRes = await API.post('/messages', {
            receiverId: selectedUser._id,
            content: '',
            mediaUrl: fileUrl,
            mediaType: 'audio',
            mediaDuration: duration
          });

          if (msgRes.data?.success) {
            setChatMessages((prev) => [...prev, msgRes.data.message]);
            API.get('/messages/conversations').then((res) => {
              if (res.data?.success) setConversations(res.data.conversations || []);
            });
          }
        }
      } catch (err) {
        showToast(err.response?.data?.message || 'Erreur lors de l\'envoi du vocal', 'error');
      } finally {
        setSendingMsg(false);
      }
    };

    adminMediaRecorderRef.current.stop();
  };

  // Sélection de photo ou vidéo admin
  const handleAdminFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isVid = file.type.startsWith('video/') || /\.(mp4|webm|mov|mkv)$/i.test(file.name);
    const isImg = file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg)$/i.test(file.name);

    if (!isVid && !isImg) {
      showToast('Seules les images et les vidéos sont acceptées', 'warning');
      return;
    }

    if (file.size > 250 * 1024 * 1024) {
      showToast('Le fichier ne doit pas dépasser 250 Mo', 'warning');
      return;
    }

    setAdminSelectedFile(file);
    setAdminFileType(isVid ? 'video' : 'image');
    setAdminFilePreview(URL.createObjectURL(file));
  };

  const handleClearAdminSelectedFile = () => {
    if (adminFilePreview) URL.revokeObjectURL(adminFilePreview);
    setAdminSelectedFile(null);
    setAdminFilePreview(null);
    setAdminFileType(null);
    if (adminFileInputRef.current) adminFileInputRef.current.value = '';
  };

  // Envoyer un message (texte et/ou photo/vidéo)
  const handleSendMessage = async (e) => {
    e.preventDefault();
    if ((!chatInput.trim() && !adminSelectedFile) || !selectedUser?._id || sendingMsg) return;
    setSendingMsg(true);
    try {
      let mediaUrl = '';
      let mediaType = 'text';

      if (adminSelectedFile) {
        const formData = new FormData();
        formData.append('file', adminSelectedFile);
        const uploadRes = await API.post('/upload', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });

        if (uploadRes.data?.success) {
          mediaUrl = uploadRes.data.fileUrl || uploadRes.data.url;
          mediaType = adminFileType || 'image';
        }
      }

      const res = await API.post('/messages', {
        receiverId: selectedUser._id,
        content: chatInput.trim(),
        mediaUrl,
        mediaType
      });

      if (res.data?.success) {
        setChatMessages(prev => [...prev, res.data.message]);
        setChatInput('');
        handleClearAdminSelectedFile();
        API.get('/messages/conversations').then((cRes) => {
          if (cRes.data?.success) setConversations(cRes.data.conversations || []);
        });
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Erreur lors de l\'envoi du message', 'error');
    } finally {
      setSendingMsg(false);
    }
  };

  // Marquer une notification comme lue et naviguer vers la bonne vue
  const handleMarkNotifRead = async (notifId, notif) => {
    try {
      await API.put(`/notifications/${notifId}/read`);
      setNotifications(prev =>
        prev.map(n => (n._id === notifId ? { ...n, isRead: true } : n))
      );
      setUnreadNotifCount(prev => Math.max(0, prev - 1));

      if (notif.type === 'credential_change' || notif.metadata?.credentialRequestId) {
        setActiveNav('Securite & Acces');
      } else if (notif.type === 'gift_announcement' || notif.metadata?.giftId) {
        setActiveNav('Planification Gifts');
      } else if (notif.type === 'match_update' || notif.metadata?.matchId) {
        setActiveNav('Tournois & Matchs');
      } else if (notif.metadata?.applicationId || notif.title?.includes('Candidature')) {
        setActiveNav('Recrutement & Tests');
      } else if (notif.metadata?.contactId || notif.title?.includes('Contact')) {
        setActiveNav('Messagerie & Contact');
        setMsgSubTab('contact');
      } else if (notif.type === 'order' || notif.title?.includes('Commande')) {
        setActiveNav('Boutique & Ventes');
        setShopSubTab('orders');
      } else if (notif.type === 'message' || notif.title?.includes('Message')) {
        setActiveNav('Messagerie & Contact');
        setMsgSubTab('chat');
      }
      setShowNotifPopup(false);
    } catch (err) {
      console.error('Erreur lecture notification :', err);
    }
  };

  // Marquer toutes les notifications comme lues
  const handleMarkAllNotifsRead = async () => {
    try {
      await API.put('/notifications/read-all');
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
      setUnreadNotifCount(0);
      showToast('Toutes les notifications sont marquées comme lues ! ', 'success');
    } catch (err) {
      console.error(err);
    }
  };

  // --- ACTIONS PRODUITS & BOUTIQUE ---
  const handleUploadProductImages = async (filesList) => {
    if (!filesList) return;
    const files = Array.from(filesList.length !== undefined ? filesList : [filesList]);
    if (files.length === 0) return;

    for (const f of files) {
      if (f.size > 15 * 1024 * 1024) {
        setUploadError(`Fichier "${f.name}" trop volumineux. Taille maximale : 15 Mo.`);
        return;
      }
      if (!f.type.startsWith('image/')) {
        setUploadError(`Fichier "${f.name}" : format non supporté. Veuillez choisir des images (JPG, PNG, WebP, etc.).`);
        return;
      }
    }

    setUploadingImage(true);
    setUploadError('');

    try {
      const uploadedUrls = [];
      for (const file of files) {
        const formData = new FormData();
        formData.append('image', file);
        const res = await API.post('/upload', formData);
        const uploadedPath = res.data?.fileUrl || res.data?.filePath || res.data?.file?.path || res.data?.file?.url;
        if (uploadedPath) {
          uploadedUrls.push(uploadedPath);
        }
      }

      if (uploadedUrls.length > 0) {
        setProductFormData(prev => {
          const current = Array.isArray(prev.images) ? [...prev.images] : (prev.image ? [prev.image] : []);
          const updated = [...current, ...uploadedUrls];
          return {
            ...prev,
            images: updated,
            image: updated[0] || ''
          };
        });
      } else {
        setUploadError('Réponse invalide du serveur de téléversement');
      }
    } catch (err) {
      console.error('Erreur upload:', err);
      setUploadError(err.response?.data?.message || 'Erreur lors du téléversement des photos');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleRemoveProductImage = (indexToRemove) => {
    setProductFormData(prev => {
      const current = Array.isArray(prev.images) ? [...prev.images] : (prev.image ? [prev.image] : []);
      const updated = current.filter((_, idx) => idx !== indexToRemove);
      return {
        ...prev,
        images: updated,
        image: updated[0] || ''
      };
    });
  };

  const handleSetMainProductImage = (indexToMakeMain) => {
    setProductFormData(prev => {
      const current = Array.isArray(prev.images) ? [...prev.images] : (prev.image ? [prev.image] : []);
      if (indexToMakeMain < 0 || indexToMakeMain >= current.length) return prev;
      const target = current.splice(indexToMakeMain, 1)[0];
      current.unshift(target);
      return {
        ...prev,
        images: current,
        image: current[0] || ''
      };
    });
  };

  const handleToggleSize = (size) => {
    setProductFormData(prev => {
      const current = Array.isArray(prev.sizes) ? prev.sizes : [];
      const exists = current.includes(size);
      const next = exists ? current.filter(s => s !== size) : [...current, size];
      return { ...prev, sizes: next };
    });
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    const imagesToSave = Array.isArray(productFormData.images) && productFormData.images.length > 0
      ? productFormData.images
      : (productFormData.image ? [productFormData.image] : []);

    if (imagesToSave.length === 0) {
      showToast('Veuillez téléverser au moins une photo pour le produit depuis votre PC avant d\'enregistrer ', 'error');
      return;
    }
    try {
      const payload = {
        name: productFormData.name,
        category: productFormData.category,
        price: Number(productFormData.price),
        comparePrice: productFormData.comparePrice ? Number(productFormData.comparePrice) : 0,
        stockCount: Number(productFormData.stockCount),
        inStock: Number(productFormData.stockCount) > 0,
        sizes: Array.isArray(productFormData.sizes) && productFormData.sizes.length > 0
          ? productFormData.sizes
          : ['Unique'],
        description: productFormData.description,
        images: imagesToSave,
        image: imagesToSave[0],
        isFeatured: productFormData.isFeatured
      };

      if (editingProduct) {
        await API.put(`/products/${editingProduct._id}`, payload);
        showToast('Produit mis à jour avec succès ! ', 'success');
      } else {
        await API.post('/products', payload);
        showToast('Produit ajouté à la boutique avec succès ! ', 'success');
      }

      setShowProductModal(false);
      setEditingProduct(null);
      fetchAllData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Erreur lors de la sauvegarde du produit', 'error');
    }
  };

  const handleDeleteProduct = (prodId, prodName) => {
    openConfirm({
      title: 'Supprimer ce Produit ?',
      message: `Supprimer le produit "${prodName}" de la boutique ?`,
      subtext: 'Ce produit sera retiré du catalogue officiel et ne sera plus disponible à l\'achat.',
      confirmText: 'Supprimer Définitivement',
      type: 'danger',
      onConfirm: async () => {
        try {
          await API.delete(`/products/${prodId}`);
          setProductsList(prev => prev.filter(p => p._id !== prodId));
          showToast(`Produit "${prodName}" supprimé avec succès.`, 'success');
          fetchAllData();
        } catch (err) {
          showToast(err.response?.data?.message || 'Erreur lors de la suppression', 'error');
        }
      }
    });
  };

  const handleUpdateStockDelta = async (prodId, delta) => {
    try {
      const res = await API.patch(`/products/${prodId}/stock`, { delta });
      if (res.data?.success) {
        setProductsList(prev => prev.map(p => p._id === prodId ? res.data.product : p));
        showToast('Stock produit mis à jour ! ', 'success');
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Erreur lors de l\'ajustement du stock', 'error');
    }
  };

  // --- ACTIONS CATEGORIES ---
  const handleCreateCategory = async (e) => {
    e.preventDefault();
    try {
      await API.post('/categories', categoryFormData);
      showToast('Catégorie ajoutée avec succès !', 'success');
      setShowCategoryModal(false);
      setCategoryFormData({ name: '', description: '' });
      fetchAllData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Erreur lors de la création de la catégorie', 'error');
    }
  };

  const handleDeleteCategory = (catId, catName) => {
    openConfirm({
      title: 'Supprimer la Catégorie ?',
      message: `Supprimer la catégorie "${catName}" ?`,
      subtext: 'Les produits associés seront réassignés.',
      confirmText: 'Supprimer la Catégorie',
      type: 'warning',
      onConfirm: async () => {
        try {
          await API.delete(`/categories/${catId}`);
          showToast('Catégorie supprimée avec succès.', 'success');
          fetchAllData();
        } catch (err) {
          showToast(err.response?.data?.message || 'Erreur lors de la suppression de la catégorie', 'error');
        }
      }
    });
  };

  // Actions Matchs, Actualités & Recrutement
  const handleApproveMatch = async (id) => {
    try {
      await API.put(`/matches/${id}`, { status: 'live' });
      setMatches(prev => prev.map(m => m._id === id ? { ...m, status: 'live' } : m));
      showToast('Match approuvé et passé en statut LIVE ! ', 'success');
    } catch (err) {
      showToast('Erreur lors de la mise à jour du match', 'error');
    }
  };

  const handleRejectMatch = (id) => {
    openConfirm({
      title: 'Rejeter ce Match ?',
      message: 'Voulez-vous rejeter et supprimer ce match officiel ?',
      subtext: 'Le match sera retiré des plannings et du calendrier officiel.',
      confirmText: 'Rejeter le Match',
      type: 'danger',
      onConfirm: async () => {
        try {
          await API.delete(`/matches/${id}`);
          setMatches(prev => prev.filter(m => m._id !== id));
          showToast('Match rejeté et retiré.', 'success');
        } catch (err) {
          showToast('Erreur lors du rejet du match', 'error');
        }
      }
    });
  };

  const handleUpdateOrderStatus = async (orderId, newStatus) => {
    try {
      await API.put(`/orders/${orderId}/status`, { orderStatus: newStatus });
      setStoreOrders(prev => prev.map(o => o._id === orderId ? { ...o, orderStatus: newStatus } : o));
      showToast(`Commande mise à jour en statut : ${newStatus}`, 'success');
      fetchAllData();
    } catch (err) {
      showToast('Erreur lors de la mise à jour de la commande', 'error');
    }
  };

  // --- ACTIONS CODES PROMO & RÉDUCTIONS (AUTORISATION ADMIN & ATTRIBUTION JOUEURS) ---
  const handleToggleCouponStatus = async (coupon) => {
    try {
      const res = await API.patch(`/coupons/${coupon._id}/toggle`);
      const updated = res.data.coupon || { ...coupon, isActive: res.data.isActive };
      setCouponsList(prev => prev.map(c => c._id === coupon._id ? updated : c));
      showToast(
        updated.isActive 
          ? `Code promo "${coupon.code}" AUTORISÉ et activé dans la boutique ! ` 
          : `Code promo "${coupon.code}" DÉSACTIVÉ / Suspendu par l'administration. `,
        updated.isActive ? 'success' : 'info'
      );
    } catch (err) {
      showToast(err.response?.data?.message || 'Erreur lors du changement d\'autorisation du code promo', 'error');
    }
  };

  const handleOpenCreateCoupon = () => {
    setEditingCoupon(null);
    setCouponFormData({
      code: '',
      description: '',
      discountType: 'percentage',
      discountValue: 10,
      minOrderAmount: 0,
      maxDiscount: '',
      startDate: '',
      endDate: '',
      usageLimit: '',
      isActive: true,
      isRestricted: false,
      assignedPlayers: [],
      assignedUsers: []
    });
    setCouponPlayerSearch('');
    setCouponPlayerGameFilter('all');
    setCouponRecipientType('all');
    setShowCouponModal(true);
  };

  const handleOpenEditCoupon = (coupon) => {
    setEditingCoupon(coupon);
    const assignedPIds = (coupon.assignedPlayers || []).map(p => typeof p === 'object' ? p._id : p);
    const assignedUIds = (coupon.assignedUsers || []).map(u => typeof u === 'object' ? u._id : u);
    const isRestrictedVal = Boolean(coupon.isRestricted || assignedPIds.length > 0 || assignedUIds.length > 0);

    setCouponFormData({
      code: coupon.code || '',
      description: coupon.description || '',
      discountType: coupon.discountType || 'percentage',
      discountValue: coupon.discountValue || 10,
      minOrderAmount: coupon.minOrderAmount || 0,
      maxDiscount: coupon.maxDiscount || '',
      startDate: formatDateTimeLocal(coupon.startDate),
      endDate: formatDateTimeLocal(coupon.endDate),
      usageLimit: coupon.usageLimit || '',
      isActive: coupon.isActive !== undefined ? coupon.isActive : true,
      isRestricted: isRestrictedVal,
      assignedPlayers: assignedPIds,
      assignedUsers: assignedUIds
    });
    setCouponPlayerSearch('');
    setCouponPlayerGameFilter('all');
    setCouponRecipientType('all');
    setShowCouponModal(true);
  };

  const handleTogglePlayerSelection = (playerId) => {
    setCouponFormData(prev => {
      const exists = prev.assignedPlayers.includes(playerId);
      return {
        ...prev,
        assignedPlayers: exists
          ? prev.assignedPlayers.filter(id => id !== playerId)
          : [...prev.assignedPlayers, playerId]
      };
    });
  };

  const handleToggleUserSelection = (userId) => {
    setCouponFormData(prev => {
      const exists = prev.assignedUsers.includes(userId);
      return {
        ...prev,
        assignedUsers: exists
          ? prev.assignedUsers.filter(id => id !== userId)
          : [...prev.assignedUsers, userId]
      };
    });
  };

  const handleSelectAllVisibleRecipients = (filteredPlayers, filteredUsers) => {
    setCouponFormData(prev => {
      const pIds = Array.from(new Set([...prev.assignedPlayers, ...filteredPlayers.map(p => p._id)]));
      const uIds = Array.from(new Set([...prev.assignedUsers, ...filteredUsers.map(u => u._id)]));
      return {
        ...prev,
        assignedPlayers: pIds,
        assignedUsers: uIds
      };
    });
  };

  const handleDeselectAllRecipients = () => {
    setCouponFormData(prev => ({
      ...prev,
      assignedPlayers: [],
      assignedUsers: []
    }));
  };

  const handleSaveCoupon = async (e) => {
    e.preventDefault();
    if (!couponFormData.code.trim() || !couponFormData.discountValue) {
      showToast('Veuillez renseigner le code et la valeur de réduction', 'error');
      return;
    }

    if (couponFormData.isRestricted && couponFormData.assignedPlayers.length === 0 && couponFormData.assignedUsers.length === 0) {
      showToast('Veuillez sélectionner au moins un joueur pour un code restreint, ou activez l\'option "Tous les Clients"', 'warning');
      return;
    }

    setSavingCoupon(true);
    try {
      const payload = {
        code: couponFormData.code.trim().toUpperCase(),
        description: couponFormData.description.trim(),
        discountType: couponFormData.discountType,
        discountValue: Number(couponFormData.discountValue),
        minOrderAmount: couponFormData.minOrderAmount ? Number(couponFormData.minOrderAmount) : 0,
        maxDiscount: couponFormData.maxDiscount ? Number(couponFormData.maxDiscount) : null,
        startDate: couponFormData.startDate ? new Date(couponFormData.startDate) : new Date(),
        endDate: couponFormData.endDate ? new Date(couponFormData.endDate) : null,
        usageLimit: couponFormData.usageLimit ? Number(couponFormData.usageLimit) : null,
        isActive: Boolean(couponFormData.isActive),
        isRestricted: Boolean(couponFormData.isRestricted),
        assignedPlayers: couponFormData.isRestricted ? couponFormData.assignedPlayers : [],
        assignedUsers: couponFormData.isRestricted ? couponFormData.assignedUsers : []
      };

      if (editingCoupon) {
        const res = await API.put(`/coupons/${editingCoupon._id}`, payload);
        const updated = res.data.coupon || res.data;
        setCouponsList(prev => prev.map(c => c._id === editingCoupon._id ? updated : c));
        showToast(`Code promo "${updated.code}" mis à jour avec succès !`, 'success');
      } else {
        const res = await API.post('/coupons', payload);
        const created = res.data.coupon || res.data;
        setCouponsList(prev => [created, ...prev]);
        showToast(`Code promo "${created.code}" créé et autorisé dans la boutique ! `, 'success');
      }
      setShowCouponModal(false);
    } catch (err) {
      showToast(err.response?.data?.message || 'Erreur lors de l\'enregistrement du code promo', 'error');
    } finally {
      setSavingCoupon(false);
    }
  };

  const handleDeleteCoupon = (coupon) => {
    openConfirm({
      title: 'SUPPRIMER CE CODE PROMO ?',
      message: `Voulez-vous supprimer définitivement le code promo "${coupon.code}" ?`,
      subtext: 'Les utilisateurs et joueurs ne pourront plus appliquer ce code lors de leurs achats.',
      confirmText: 'Supprimer le Code Promo',
      type: 'danger',
      onConfirm: async () => {
        try {
          await API.delete(`/coupons/${coupon._id}`);
          setCouponsList(prev => prev.filter(c => c._id !== coupon._id));
          showToast(`Code promo "${coupon.code}" supprimé avec succès.`, 'success');
        } catch (err) {
          showToast(err.response?.data?.message || 'Erreur lors de la suppression du code promo', 'error');
        }
      }
    });
  };

  const handleCopyCouponCode = (code) => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(code);
      showToast(`Code promo "${code}" copié dans le presse-papier ! `, 'info');
    }
  };

  const PUBLIC_TEST_ROOMS = [
    'Salle de Test #01 - Alpha (Public)',
    'Salle de Test #02 - Bravo (Public)',
    'Salle de Test #03 - Charlie (Public)',
    'Salle de Test #04 - Delta (Public)',
    'Salle de Test #05 - Echo (Public)'
  ];
  const RESERVED_TEST_ROOMS = [
    'Arène Privée #01 - Staff & Tryouts (Réservée)',
    'Arène Privée #02 - Staff & Tryouts (Réservée)'
  ];

  const handleOpenScheduleTest = (app) => {
    setSelectedAppForTest(app);
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const dateStr = tomorrow.toISOString().split('T')[0];
    const initialTime = app.testTime || '20:30';

    // Roster players pour ce jeu
    const gamePlayers = playersList.filter(
      (p) => (p.game || '').toLowerCase() === (app.game || '').toLowerCase()
    );
    const defaultTester =
      gamePlayers.length > 0
        ? `${gamePlayers[0].gamertag} (${gamePlayers[0].role || 'Capitaine'} ${app.game})`
        : 'Direction Esport Dark Wolf Team';

    // Sélection aléatoire d'une salle publique avec vérification de non-conflit
    const checkConflict = (room, date, time) => {
      return recruitmentList.some(
        (a) =>
          a._id !== app._id &&
          a.status === 'test_scheduled' &&
          a.testRoom === room &&
          a.testDate &&
          new Date(a.testDate).toISOString().split('T')[0] === date &&
          a.testTime === time
      );
    };

    let chosenRoom = app.testRoom;
    if (!chosenRoom) {
      // Tirage aléatoire parmi les salles publiques libres
      const availablePublicRooms = PUBLIC_TEST_ROOMS.filter(
        (r) => !checkConflict(r, dateStr, initialTime)
      );
      if (availablePublicRooms.length > 0) {
        chosenRoom = availablePublicRooms[Math.floor(Math.random() * availablePublicRooms.length)];
      } else {
        chosenRoom = RESERVED_TEST_ROOMS[0];
      }
    }

    setTestFormData({
      testDate: app.testDate ? new Date(app.testDate).toISOString().split('T')[0] : dateStr,
      testTime: initialTime,
      testLocation: app.testLocation || 'Serveur Discord Vocal Dark Wolf Team',
      testRoom: chosenRoom,
      discordUrl: app.discordUrl || 'https://discord.gg/darkwolfteam',
      assignedTester: app.assignedTester || defaultTester,
      assignedTesterEmail: app.assignedTesterEmail || '',
      testNotes: app.testNotes || 'Merci de vous connecter 10 minutes à l avance avec micro configuré.'
    });
    setShowScheduleTestModal(true);
  };

  const handleConfirmScheduleTest = async (e) => {
    e.preventDefault();
    if (!selectedAppForTest?._id || !testFormData.testDate || !testFormData.testTime) {
      showToast('Veuillez renseigner la date et l heure du test', 'error');
      return;
    }
    setSchedulingTest(true);
    try {
      const res = await API.put(`/applications/${selectedAppForTest._id}/schedule-test`, testFormData);
      if (res.data?.warning) {
        showToast(res.data.warning, 'warning', 6000);
      }
      showToast(
        res.data?.message || `Test planifié pour ${selectedAppForTest.gamertag} ! Rendez-vous notifié à l'admin et au testeur.`,
        'success'
      );
      setShowScheduleTestModal(false);
      setSelectedAppForTest(null);
      fetchAllData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Erreur lors de la planification du test', 'error');
    } finally {
      setSchedulingTest(false);
    }
  };

  const handleUpdateAppStatus = async (appId, newStatus) => {
    try {
      let customMsg = '';
      if (newStatus === 'rejected') {
        const promptVal = window.prompt("Message du staff ou motif d'encouragement pour le candidat (optionnel) :");
        if (promptVal === null) return;
        customMsg = promptVal;
      } else if (newStatus === 'accepted') {
        const confirmAccept = window.confirm("Confirmez-vous l'admission de ce candidat au sein du roster ? Un mot de passe de compte joueur sera généré et envoyé avec ses identifiants par email officiel.");
        if (!confirmAccept) return;
      }

      const res = await API.put(`/applications/${appId}/status`, {
        status: newStatus,
        customMessage: customMsg
      });

      const genPass = res.data?.generatedPassword;
      setRecruitmentList(prev => prev.map(a => a._id === appId ? { ...a, status: newStatus, generatedPassword: genPass } : a));

      if (newStatus === 'accepted') {
        showToast(res.data?.message || 'Candidature validée ! Le joueur a été intégré au roster et son compte est actif.', 'success');
        if (genPass) {
          setPasswordAlertModal({
            gamertag: res.data?.application?.gamertag || 'Nouveau Joueur',
            email: res.data?.application?.email,
            password: genPass
          });
        }
      } else {
        showToast(`Candidature refusée. Un email officiel de remerciement a été envoyé au candidat.`, 'info');
      }
      fetchAllData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Erreur lors de la mise à jour de la candidature', 'error');
    }
  };

  const handleDeleteApplication = async (appId) => {
    const confirmDelete = window.confirm('Êtes-vous sûr de vouloir supprimer définitivement cette candidature ?');
    if (!confirmDelete) return;
    try {
      await API.delete(`/applications/${appId}`);
      setRecruitmentList(prev => prev.filter(a => a._id !== appId));
      showToast('Candidature supprimée avec succès', 'info');
      fetchAllData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Erreur lors de la suppression de la candidature', 'error');
    }
  };

  // --- ACTIONS MESSAGES DE CONTACT ---
  const handleSendContactReply = async (e) => {
    e.preventDefault();
    if (!replyEmailText.trim() || !selectedContact?._id || sendingReply) return;
    setSendingReply(true);
    try {
      await API.put(`/contact/${selectedContact._id}`, {
        replyEmailBody: replyEmailText.trim(),
        status: 'replied'
      });
      showToast(`Réponse par email envoyée avec succès à ${selectedContact.email} ! `, 'success');
      setShowReplyModal(false);
      setReplyEmailText('');
      setSelectedContact(null);
      fetchAllData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Erreur lors de l\'envoi de la réponse par email', 'error');
    } finally {
      setSendingReply(false);
    }
  };

  const handleToggleContactStatus = async (contactId, currentStatus) => {
    const nextStatus = currentStatus === 'unread' ? 'read' : 'unread';
    try {
      await API.put(`/contact/${contactId}`, { status: nextStatus });
      setContactMessages(prev => prev.map(m => m._id === contactId ? { ...m, status: nextStatus } : m));
      fetchAllData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteContact = (contactId) => {
    openConfirm({
      title: 'Supprimer ce Message ?',
      message: 'Voulez-vous vraiment supprimer ce message de contact ?',
      subtext: 'Cette action supprimera définitivement le message de vos archives.',
      confirmText: 'Supprimer le Message',
      type: 'danger',
      onConfirm: async () => {
        try {
          await API.delete(`/contact/${contactId}`);
          setContactMessages(prev => prev.filter(m => m._id !== contactId));
          showToast('Message de contact supprimé avec succès.', 'success');
          fetchAllData();
        } catch (err) {
          showToast('Erreur lors de la suppression', 'error');
        }
      }
    });
  };

  // Démarrer une conversation chat avec un joueur ou candidat
  const handleStartChatWithPlayer = (player) => {
    const matchingConv = conversations.find(c => 
      c.user?.gamertag?.toLowerCase() === player.gamertag?.toLowerCase() ||
      c.user?._id === player.user ||
      c.user?._id === player._id
    );

    if (matchingConv) {
      setSelectedUser(matchingConv.user);
    } else {
      setSelectedUser({
        _id: player.user || player._id,
        gamertag: player.gamertag,
        avatar: player.avatar,
        role: 'player'
      });
    }
    setActiveNav('Messagerie & Contact');
    setMsgSubTab('chat');
  };

  const handleStartChatWithCandidate = (app) => {
    const matchingConv = conversations.find(c => 
      c.user?.gamertag?.toLowerCase() === app.gamertag?.toLowerCase() ||
      c.user?.email?.toLowerCase() === app.email?.toLowerCase()
    );

    if (matchingConv) {
      setSelectedUser(matchingConv.user);
    } else {
      setSelectedUser({
        _id: app._id,
        gamertag: app.gamertag,
        email: app.email,
        role: 'user'
      });
    }
    setActiveNav('Messagerie & Contact');
    setMsgSubTab('chat');
  };

  const handleStartChatWithContactSender = (contact) => {
    const matchingConv = conversations.find(c => 
      c.user?.email?.toLowerCase() === contact.email?.toLowerCase() ||
      c.user?.gamertag?.toLowerCase() === contact.name?.toLowerCase()
    );

    if (matchingConv) {
      setSelectedUser(matchingConv.user);
      setActiveNav('Messagerie & Contact');
      setMsgSubTab('chat');
    } else {
      // Proposer d'écrire par email si non inscrit
      setSelectedContact(contact);
      setShowReplyModal(true);
    }
  };

  const handleUploadNewsImageFile = async (file) => {
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      setNewsUploadError('Fichier trop volumineux. Taille maximale : 15 Mo.');
      return;
    }
    if (!file.type.startsWith('image/')) {
      setNewsUploadError('Format non supporté. Veuillez choisir une image (JPG, PNG, WebP, etc.).');
      return;
    }

    setUploadingNewsImage(true);
    setNewsUploadError('');

    try {
      const formData = new FormData();
      formData.append('image', file);

      const res = await API.post('/upload', formData);

      const uploadedPath = res.data?.fileUrl || res.data?.filePath || res.data?.file?.path || res.data?.file?.url;
      if (uploadedPath) {
        setNewsFormData(prev => ({
          ...prev,
          coverImage: uploadedPath
        }));
      } else {
        setNewsUploadError('Réponse invalide du serveur de téléversement');
      }
    } catch (err) {
      console.error('Erreur upload:', err);
      setNewsUploadError(err.response?.data?.message || 'Erreur lors du téléversement de la photo');
    } finally {
      setUploadingNewsImage(false);
    }
  };

  const handleCreateNews = async (e) => {
    e.preventDefault();
    setNewsSubmitting(true);
    try {
      await API.post('/news', newsFormData);
      showToast('Actualité publiée avec succès ! ', 'success');
      setShowNewsModal(false);
      setNewsFormData({ title: '', category: 'Annonce', game: 'Général', summary: '', content: '', coverImage: '' });
      setNewsUploadError('');
      fetchAllData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Erreur lors de la publication', 'error');
    } finally {
      setNewsSubmitting(false);
    }
  };

  const handleOpenCreatePlayer = (gameOverride = null) => {
    setEditingPlayer(null);
    const targetGame = (gameOverride && gameOverride !== 'Tous')
      ? gameOverride
      : (selectedPlayerGameFilter !== 'Tous' ? selectedPlayerGameFilter : (gamesList[0]?.name || 'Valorant'));
    setPlayerFormData({
      gamertag: '',
      realName: '',
      game: targetGame,
      team: 'Équipe Principale',
      role: 'Dueliste / Entry',
      rank: '',
      avatar: 'https://images.unsplash.com/photo-1566492031773-4f4e44671857?auto=format&fit=crop&w=400&q=80'
    });
    setShowPlayerModal(true);
  };

  const handleOpenEditPlayer = (p) => {
    setEditingPlayer(p);
    setPlayerFormData({
      gamertag: p.gamertag || '',
      realName: p.realName || '',
      game: p.game || 'Valorant',
      team: p.team || 'Équipe Principale',
      role: p.role || 'Titulaire',
      rank: p.rank || '',
      avatar: p.avatar || ''
    });
    setShowPlayerModal(true);
  };

  const handleSavePlayer = async (e) => {
    e.preventDefault();
    if (!playerFormData.gamertag?.trim()) {
      showToast('Veuillez saisir le gamertag du joueur', 'error');
      return;
    }
    try {
      if (editingPlayer) {
        await API.put(`/players/${editingPlayer._id}`, playerFormData);
        showToast(`Joueur ${playerFormData.gamertag} mis à jour avec succès ! `, 'success');
      } else {
        await API.post('/players', playerFormData);
        showToast(`Joueur ${playerFormData.gamertag} ajouté à l'équipe ${playerFormData.game} ! `, 'success');
      }
      setShowPlayerModal(false);
      setEditingPlayer(null);
      fetchAllData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Erreur lors de l\'enregistrement du joueur', 'error');
    }
  };

  const handleOpenCreateMatch = () => {
    setEditingMatch(null);
    setCustomPlayerTag('');
    setMatchFormData({
      tournamentName: 'DWT Championship 2026',
      game: 'Valorant',
      matchMode: 'versus',
      hasOpponent: true,
      opponent: '',
      matchDate: new Date().toISOString().slice(0, 16),
      format: 'BO3',
      status: 'upcoming',
      broadcastMode: 'native',
      streamUrl: '',
      scoreEnabled: false,
      scoreDWT: '',
      scoreOpponent: '',
      placement: '',
      confirmedPlayers: [],
      invitedPlayers: [],
      notes: ''
    });
    setShowMatchModal(true);
  };

  const handleOpenBroadcastMatch = (match) => {
    setEditingMatch(match);
    setCustomPlayerTag('');
    const inferredMode =
      match.broadcastMode ||
      ((match.streamUrl || '').includes('/uploads/') || !match.streamUrl ? 'native' : 'external');
    const existingInvites = Array.isArray(match.invitedPlayers) && match.invitedPlayers.length > 0
      ? match.invitedPlayers.map((i) => ({ ...i }))
      : (Array.isArray(match.confirmedPlayers) ? match.confirmedPlayers.map((tag) => ({ gamertag: tag, status: 'accepted' })) : []);
    const oppActive = hasMatchOpponent(match);
    const scoreActive = hasMatchScore(match);
    setMatchFormData({
      tournamentName: match.tournamentName || 'Tournoi Officiel DWT',
      game: match.game || 'Valorant',
      matchMode: match.matchMode || (oppActive ? 'versus' : 'multi_team'),
      hasOpponent: oppActive,
      opponent: oppActive ? (match.opponent || '') : '',
      matchDate: match.matchDate ? new Date(match.matchDate).toISOString().slice(0, 16) : new Date().toISOString().slice(0, 16),
      format: match.format || 'BO3',
      status: match.status || 'live',
      broadcastMode: inferredMode,
      streamUrl: inferredMode === 'native' ? (match.streamUrl || '') : (match.streamUrl || 'https://www.twitch.tv/darkw0lfteam'),
      scoreEnabled: scoreActive,
      scoreDWT: scoreActive && match.scoreDWT !== null && match.scoreDWT !== undefined ? match.scoreDWT : '',
      scoreOpponent: scoreActive && oppActive && match.scoreOpponent !== null && match.scoreOpponent !== undefined ? match.scoreOpponent : '',
      placement: match.placement || '',
      confirmedPlayers: Array.isArray(match.confirmedPlayers) ? [...match.confirmedPlayers] : [],
      invitedPlayers: existingInvites,
      notes: match.notes || ''
    });
    setShowMatchModal(true);
  };

  const handleSaveMatch = async (e) => {
    e.preventDefault();
    try {
      const effectiveHasOpp = Boolean(matchFormData.hasOpponent && String(matchFormData.opponent || '').trim());
      const effectiveMode = effectiveHasOpp
        ? 'versus'
        : (['multi_team', 'solo_ranked', 'internal_scrim'].includes(matchFormData.matchMode) ? matchFormData.matchMode : 'multi_team');
      const wantsScore = Boolean(matchFormData.scoreEnabled);
      const invitesList = Array.isArray(matchFormData.invitedPlayers) ? matchFormData.invitedPlayers : [];
      const payload = {
        ...matchFormData,
        matchMode: effectiveMode,
        hasOpponent: effectiveHasOpp,
        opponent: effectiveHasOpp ? String(matchFormData.opponent).trim() : '',
        streamUrl:
          matchFormData.broadcastMode === 'native' && (!matchFormData.streamUrl || matchFormData.streamUrl.includes('twitch.tv'))
            ? ''
            : matchFormData.streamUrl,
        scoreEnabled: wantsScore,
        scoreDWT: wantsScore && matchFormData.scoreDWT !== '' ? Number(matchFormData.scoreDWT) : (wantsScore ? 0 : null),
        scoreOpponent: wantsScore && effectiveHasOpp
          ? (matchFormData.scoreOpponent !== '' ? Number(matchFormData.scoreOpponent) : 0)
          : null,
        placement: wantsScore ? (matchFormData.placement || '') : '',
        invitedPlayers: invitesList,
        confirmedPlayers: invitesList.length > 0
          ? invitesList.filter((i) => i.status === 'accepted').map((i) => i.gamertag)
          : (Array.isArray(matchFormData.confirmedPlayers) ? matchFormData.confirmedPlayers : []),
        notes: matchFormData.notes || ''
      };

      let savedMatch = null;
      if (editingMatch) {
        const res = await API.put(`/matches/${editingMatch._id}`, payload);
        savedMatch = res.data?.match;
        showToast(res.data?.message || 'Match et invitations mis à jour avec succès', 'success', 5000);
      } else {
        const res = await API.post('/matches', payload);
        savedMatch = res.data?.match;
        showToast(res.data?.message || 'Match programmé et invitations envoyées', 'success', 5000);
      }
      setShowMatchModal(false);
      setEditingMatch(null);
      await refreshMatchesOnly();
      window.dispatchEvent(new Event('dwt_matches_updated'));

      // Si l'admin choisit son propre diffuseur et lance en direct (et feuille validée), ouvrir le Studio Direct
      if (payload.broadcastMode === 'native' && payload.status === 'live' && savedMatch && savedMatch.lineupStatus !== 'awaiting_confirmations') {
        broadcast?.openStudio(savedMatch);
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Erreur lors de l\'enregistrement du match', 'error');
    }
  };

  const handleQuickScoreMatch = async (match, deltaDwt, deltaOpp) => {
    try {
      const oppActive = hasMatchOpponent(match);
      const newDwt = Math.max(0, (match.scoreDWT ?? 0) + deltaDwt);
      const newOpp = oppActive ? Math.max(0, (match.scoreOpponent ?? 0) + deltaOpp) : null;
      const res = await API.put(`/matches/${match._id}`, {
        scoreEnabled: true,
        scoreDWT: newDwt,
        scoreOpponent: newOpp
      });
      if (res.data?.success) {
        setMatches(prev => prev.map(m => m._id === match._id ? res.data.match : m));
        showToast(
          oppActive
            ? `Score mis à jour : DWT ${newDwt} - ${newOpp} ${match.opponent}`
            : `Score / Points DWT mis à jour : ${newDwt} ${getScoreFormConfig(match.game, match.format, false).unit}`,
          'success'
        );
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Erreur lors de la mise à jour du score', 'error');
    }
  };

  const handleToggleOptionalScore = async (match, enable) => {
    try {
      const oppActive = hasMatchOpponent(match);
      const payload = enable
        ? { scoreEnabled: true, scoreDWT: match.scoreDWT ?? 0, scoreOpponent: oppActive ? (match.scoreOpponent ?? 0) : null }
        : { scoreEnabled: false, scoreDWT: null, scoreOpponent: null, placement: '' };
      const res = await API.put(`/matches/${match._id}`, payload);
      if (res.data?.success) {
        setMatches(prev => prev.map(m => m._id === match._id ? res.data.match : m));
        showToast(enable ? 'Suivi du score activé pour ce match' : 'Score optionnel retiré de ce match', 'info');
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Erreur lors de la modification du score', 'error');
    }
  };

  const handleValidateMatchLineup = async (match) => {
    try {
      const res = await API.post(`/matches/${match._id}/validate-lineup`);
      if (res.data?.success) {
        setMatches(prev => prev.map(m => m._id === match._id ? res.data.match : m));
        showToast(res.data.message || 'Match validé ! Prêt à être effectué.', 'success', 5000);
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Impossible de valider : attendez au moins une confirmation ou remplacez les joueurs.', 'error', 5000);
      setShowInvitesModalMatch(match);
    }
  };

  const handleCancelMatch = (match) => {
    openConfirm({
      title: 'Annuler ce Match ?',
      message: `Annuler la rencontre ${match.game} vs ${match.opponent} ?`,
      subtext: 'Si aucun remplaçant n est disponible, tous les joueurs invités seront informés de l annulation par notification et email.',
      confirmText: 'Confirmer l Annulation',
      type: 'danger',
      onConfirm: async () => {
        try {
          const res = await API.post(`/matches/${match._id}/cancel`, {
            reason: 'Effectif insuffisant / joueurs indisponibles'
          });
          if (res.data?.success) {
            setMatches(prev => prev.map(m => m._id === match._id ? res.data.match : m));
            showToast(res.data.message || 'Match annulé et joueurs notifiés.', 'info', 5000);
          }
        } catch (err) {
          showToast(err.response?.data?.message || 'Erreur lors de l annulation du match', 'error');
        }
      }
    });
  };

  const handleLaunchLiveSafely = (match) => {
    if (match.status === 'cancelled') {
      showToast('Ce match est annulé et ne peut pas être lancé.', 'error');
      return;
    }
    const hasInvites = Array.isArray(match.invitedPlayers) && match.invitedPlayers.length > 0;
    if (hasInvites && match.lineupStatus !== 'validated') {
      showToast('Attendez la confirmation des joueurs invités puis cliquez sur "Valider Match" (ou remplacez les refus) avant de lancer.', 'error', 5000);
      setShowInvitesModalMatch(match);
      return;
    }
    broadcast?.openStudio(match);
  };

  const handleToggleMatchLive = async (match) => {
    try {
      const newStatus = match.status === 'live' ? 'finished' : 'live';
      if (newStatus === 'live') {
        if (match.status === 'cancelled') {
          showToast('Impossible de lancer un match annulé.', 'error');
          return;
        }
        const hasInvites = Array.isArray(match.invitedPlayers) && match.invitedPlayers.length > 0;
        if (hasInvites && match.lineupStatus !== 'validated') {
          showToast('Validez d abord la feuille de match une fois les joueurs confirmés !', 'error', 5000);
          setShowInvitesModalMatch(match);
          return;
        }
      }
      if (newStatus === 'finished' && broadcast?.isBroadcasting && broadcast?.activeMatch?._id === match._id) {
        await broadcast.stopBroadcastAndSave();
        await refreshMatchesOnly();
        return;
      }
      const res = await API.put(`/matches/${match._id}`, { status: newStatus });
      if (res.data?.success) {
        setMatches(prev => prev.map(m => m._id === match._id ? res.data.match : m));
        showToast(newStatus === 'live' 
          ? 'Match passé en DIRECT ! La diffusion est ouverte aux spectateurs sur le site.' 
          : 'Match marqué comme Terminé.', 'success');
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Erreur lors du changement de statut', 'error');
    }
  };

  // Handlers pour la Gestion des Jeux
  const handleOpenCreateGame = () => {
    setEditingGame(null);
    setGameFormData({
      name: '',
      logo: '',
      color: '#ff4655',
      mem: '5 Players',
      posterImage: '',
      description: '',
      order: gamesList.length + 1,
      isActive: true
    });
    setGameUploadError('');
    setShowGameModal(true);
  };

  const handleOpenEditGame = (game) => {
    setEditingGame(game);
    setGameFormData({
      name: game.name || '',
      logo: game.logo || '',
      color: game.color || '#ff4655',
      mem: game.mem || '5 Players',
      posterImage: game.posterImage || '',
      description: game.description || '',
      order: game.order || 0,
      isActive: game.isActive !== undefined ? game.isActive : true
    });
    setGameUploadError('');
    setShowGameModal(true);
  };

  const handleSaveGame = async (e) => {
    e.preventDefault();
    if (!gameFormData.name) {
      showToast('Veuillez spécifier le nom du jeu', 'error');
      return;
    }
    try {
      if (editingGame) {
        await API.put(`/games/${editingGame._id}`, gameFormData);
        showToast('Jeu et affiche mis à jour avec succès ! ', 'success');
      } else {
        await API.post('/games', gameFormData);
        showToast('Nouveau jeu et affiche ajoutés avec succès ! ', 'success');
      }
      setShowGameModal(false);
      fetchAllData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Erreur lors de l\'enregistrement du jeu', 'error');
    }
  };

  const handleDeleteGame = (gameId, gameTitle) => {
    openConfirm({
      title: 'Supprimer ce Jeu ?',
      message: `Voulez-vous vraiment supprimer "${gameTitle || 'ce jeu'}" et son affiche officielle ?`,
      subtext: 'Toutes les données associées à ce jeu seront retirées de la plateforme.',
      confirmText: 'Supprimer Définitivement',
      type: 'danger',
      onConfirm: async () => {
        try {
          await API.delete(`/games/${gameId}`);
          showToast('Jeu supprimé avec succès ! ', 'success');
          fetchAllData();
        } catch (err) {
          showToast(err.response?.data?.message || 'Erreur lors de la suppression', 'error');
        }
      }
    });
  };

  const handleUploadGamePosterFile = async (file) => {
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      setGameUploadError('Fichier trop volumineux. Taille maximale : 15 Mo.');
      return;
    }
    if (!file.type.startsWith('image/')) {
      setGameUploadError('Format non supporté. Veuillez choisir une image (JPG, PNG, WebP, etc.).');
      return;
    }

    setUploadingGamePoster(true);
    setGameUploadError('');

    try {
      const formData = new FormData();
      formData.append('image', file);

      const res = await API.post('/upload', formData);

      const uploadedUrl = res.data?.fileUrl || res.data?.filePath || res.data?.file?.path || res.data?.file?.url || res.data?.url;

      if (uploadedUrl) {
        setGameFormData(prev => ({ ...prev, posterImage: uploadedUrl }));
      } else {
        setGameUploadError('Réponse invalide du serveur de téléversement');
      }
    } catch (err) {
      console.error(err);
      setGameUploadError(err.response?.data?.message || 'Échec du téléversement de l\'affiche');
    } finally {
      setUploadingGamePoster(false);
    }
  };

  // --- ACTIONS AFFICHES CINEMATIQUES (HERO SLIDER) ---
  const handleOpenCreateSlide = () => {
    setEditingSlide(null);
    setSlideFormData({
      title: '',
      subtitle: '',
      label: 'Collection Officielle 2026',
      backgroundImage: '',
      btn1Text: 'Shop Collection',
      btn1Target: '#shop',
      btn2Text: 'Meet the Pack',
      btn2Target: '#teams',
      order: slidesList.length,
      isActive: true
    });
    setSlideUploadError('');
    setShowSlideModal(true);
  };

  const handleOpenEditSlide = (slide) => {
    setEditingSlide(slide);
    setSlideFormData({
      title: slide.title || '',
      subtitle: slide.subtitle || '',
      label: slide.label || 'Collection Officielle 2026',
      backgroundImage: slide.backgroundImage || '',
      btn1Text: slide.btn1Text || 'Shop Collection',
      btn1Target: slide.btn1Target || '#shop',
      btn2Text: slide.btn2Text || 'Meet the Pack',
      btn2Target: slide.btn2Target || '#teams',
      order: slide.order !== undefined ? slide.order : 0,
      isActive: slide.isActive !== false
    });
    setSlideUploadError('');
    setShowSlideModal(true);
  };

  const handleUploadSlideImageFile = async (file) => {
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) {
      setSlideUploadError('Fichier trop volumineux. Taille maximale : 25 Mo.');
      return;
    }
    if (!file.type.startsWith('image/')) {
      setSlideUploadError('Format non supporté. Veuillez choisir une image (JPG, PNG, WebP, etc.).');
      return;
    }

    setUploadingSlideImage(true);
    setSlideUploadError('');

    try {
      const formData = new FormData();
      formData.append('image', file);

      const res = await API.post('/upload', formData);
      const uploadedPath = res.data?.fileUrl || res.data?.filePath || res.data?.file?.path || res.data?.file?.url || res.data?.url;

      if (uploadedPath) {
        setSlideFormData(prev => ({
          ...prev,
          backgroundImage: uploadedPath
        }));
      } else {
        setSlideUploadError('Réponse invalide du serveur de téléversement');
      }
    } catch (err) {
      console.error('Erreur upload slide:', err);
      setSlideUploadError(err.response?.data?.message || 'Erreur lors du téléversement de l\'affiche');
    } finally {
      setUploadingSlideImage(false);
    }
  };

  const handleSaveSlide = async (e) => {
    e.preventDefault();
    if (!slideFormData.backgroundImage) {
      showToast('Veuillez téléverser une affiche de fond cinématique depuis votre PC ', 'error');
      return;
    }
    try {
      const payload = {
        title: slideFormData.title,
        subtitle: slideFormData.subtitle,
        label: slideFormData.label,
        backgroundImage: slideFormData.backgroundImage,
        btn1Text: slideFormData.btn1Text,
        btn1Target: slideFormData.btn1Target,
        btn2Text: slideFormData.btn2Text,
        btn2Target: slideFormData.btn2Target,
        order: Number(slideFormData.order) || 0,
        isActive: slideFormData.isActive
      };

      if (editingSlide) {
        await API.put(`/slides/${editingSlide._id}`, payload);
        showToast('Affiche cinématique mise à jour avec succès ! ', 'success');
      } else {
        await API.post('/slides', payload);
        showToast('Nouvelle affiche cinématique ajoutée au carrousel ! ', 'success');
      }

      setShowSlideModal(false);
      setEditingSlide(null);
      fetchAllData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Erreur lors de l\'enregistrement de la diapositive', 'error');
    }
  };

  const handleDeleteSlide = (slideId, title) => {
    openConfirm({
      title: 'Supprimer cette Affiche ?',
      message: `Supprimer l'affiche cinématique "${title || 'cette scène'}" ?`,
      subtext: 'Cette diapositive ne sera plus affichée dans le carrousel cinématique d\'accueil.',
      confirmText: 'Supprimer l\'Affiche',
      type: 'danger',
      onConfirm: async () => {
        try {
          await API.delete(`/slides/${slideId}`);
          setSlidesList(prev => prev.filter(s => s._id !== slideId));
          showToast('Affiche cinématique supprimée avec succès ! ', 'success');
          fetchAllData();
        } catch (err) {
          showToast(err.response?.data?.message || 'Erreur lors de la suppression', 'error');
        }
      }
    });
  };

  const handleToggleSlideActive = async (slide) => {
    try {
      const updatedStatus = !slide.isActive;
      await API.put(`/slides/${slide._id}`, { isActive: updatedStatus });
      setSlidesList(prev => prev.map(s => s._id === slide._id ? { ...s, isActive: updatedStatus } : s));
      showToast(updatedStatus ? 'Affiche cinématique activée ! ' : 'Affiche cinématique désactivée.', 'success');
    } catch (err) {
      showToast(err.response?.data?.message || 'Erreur lors du changement de statut', 'error');
    }
  };

  // Handlers pour la Gestion du Musée (Archive DWT)
  const handleOpenCreateMuseumItem = () => {
    setEditingMuseumItem(null);
    setMuseumFormData({
      name: '',
      cat: 'Pro Kit',
      year: new Date().getFullYear().toString(),
      price: 'TND 79',
      image: '',
      desc: '',
      order: museumList.length,
      isActive: true
    });
    setMuseumUploadError('');
    setShowMuseumModal(true);
  };

  const handleOpenEditMuseumItem = (item) => {
    setEditingMuseumItem(item);
    setMuseumFormData({
      name: item.name || '',
      cat: item.cat || 'Pro Kit',
      year: item.year || '2023',
      price: item.price || 'TND 0',
      image: item.image || '',
      desc: item.desc || '',
      order: item.order !== undefined ? item.order : 0,
      isActive: item.isActive !== false
    });
    setMuseumUploadError('');
    setShowMuseumModal(true);
  };

  const handleUploadMuseumImage = async (file) => {
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) {
      setMuseumUploadError('Fichier trop volumineux. Taille maximale : 25 Mo.');
      return;
    }
    if (!file.type.startsWith('image/')) {
      setMuseumUploadError('Format non supporté. Veuillez choisir une image (JPG, PNG, WebP).');
      return;
    }
    setUploadingMuseumImage(true);
    setMuseumUploadError('');
    try {
      const formData = new FormData();
      formData.append('image', file);
      const res = await API.post('/upload', formData);
      const uploadedPath = res.data?.fileUrl || res.data?.filePath || res.data?.file?.path || res.data?.file?.url || res.data?.url;
      if (uploadedPath) {
        setMuseumFormData(prev => ({ ...prev, image: uploadedPath }));
      } else {
        setMuseumUploadError('Réponse invalide du serveur de téléversement');
      }
    } catch (err) {
      setMuseumUploadError(err.response?.data?.message || 'Erreur lors du téléversement de la photo');
    } finally {
      setUploadingMuseumImage(false);
    }
  };

  const handleSaveMuseumItem = async (e) => {
    e.preventDefault();
    if (!museumFormData.image) {
      showToast('Veuillez téléverser une photo pour cette pièce d\'archive du musée ', 'error');
      return;
    }
    try {
      const payload = {
        name: museumFormData.name,
        cat: museumFormData.cat,
        year: museumFormData.year,
        price: museumFormData.price,
        image: museumFormData.image,
        desc: museumFormData.desc,
        order: Number(museumFormData.order) || 0,
        isActive: museumFormData.isActive
      };
      if (editingMuseumItem) {
        await API.put(`/museum/${editingMuseumItem._id}`, payload);
        showToast('Pièce du musée mise à jour avec succès ! ', 'success');
      } else {
        await API.post('/museum', payload);
        showToast('Nouvelle pièce d\'archive ajoutée au musée DWT ! ', 'success');
      }
      setShowMuseumModal(false);
      setEditingMuseumItem(null);
      fetchAllData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Erreur lors de l\'enregistrement de la pièce', 'error');
    }
  };

  const handleDeleteMuseumItem = (itemId, name) => {
    openConfirm({
      title: 'Supprimer Pièce d\'Archive ?',
      message: `Supprimer définitivement la pièce d'archive "${name}" du musée DWT ?`,
      subtext: 'Cet objet historique sera retiré définitivement des galeries de la meute.',
      confirmText: 'Supprimer du Musée',
      type: 'danger',
      onConfirm: async () => {
        try {
          await API.delete(`/museum/${itemId}`);
          setMuseumList(prev => prev.filter(item => item._id !== itemId));
          showToast(`Pièce "${name}" retirée du musée avec succès ! `, 'success');
        } catch (err) {
          showToast('Erreur lors de la suppression de la pièce', 'error');
        }
      }
    });
  };

  const handleToggleMuseumActive = async (item) => {
    try {
      const res = await API.put(`/museum/${item._id}`, { isActive: !item.isActive });
      if (res.data?.success) {
        setMuseumList(prev => prev.map(m => m._id === item._id ? res.data.item : m));
        showToast(!item.isActive ? 'Pièce d\'archive activée ! ' : 'Pièce d\'archive masquée.', 'success');
      }
    } catch (err) {
      showToast('Erreur modification statut actif', 'error');
    }
  };

  // --- GESTION DES VIDÉOS, TRAILERS & PUBS PRODUITS ---
  const handleOpenCreateVideo = () => {
    setEditingVideo(null);
    setVideoSourceMode('upload');
    setVideoFormData({
      title: '',
      subtitle: '',
      description: '',
      category: 'trailer',
      videoUrl: '',
      thumbnail: '',
      duration: '02:30',
      views: '100K vues',
      badge: 'TRAILER OFFICIEL',
      isMainTrailer: false,
      ctaText: 'Découvrir',
      ctaLink: '#shop',
      order: videosList.length,
      isActive: true
    });
    setVideoUploadError('');
    setVideoFileUploadError('');
    setShowVideoModal(true);
  };

  const handleOpenEditVideo = (video) => {
    setEditingVideo(video);
    const isDirectLocal = video.videoUrl?.startsWith('/uploads/') || /\.(mp4|webm|mov|ogg|mkv|m4v)(\?.*)?$/i.test(video.videoUrl || '');
    setVideoSourceMode(isDirectLocal ? 'upload' : 'youtube');
    setVideoFormData({
      title: video.title || '',
      subtitle: video.subtitle || '',
      description: video.description || '',
      category: video.category || 'trailer',
      videoUrl: video.videoUrl || '',
      thumbnail: video.thumbnail || '',
      duration: video.duration || '02:30',
      views: video.views || '100K vues',
      badge: video.badge || '',
      isMainTrailer: Boolean(video.isMainTrailer),
      ctaText: video.ctaText || 'Découvrir',
      ctaLink: video.ctaLink || '#shop',
      order: video.order !== undefined ? video.order : 0,
      isActive: video.isActive !== undefined ? video.isActive : true
    });
    setVideoUploadError('');
    setVideoFileUploadError('');
    setShowVideoModal(true);
  };

  const handleUploadVideoFile = async (file) => {
    if (!file) return;

    // Validation du format vidéo
    const validExtensions = /\.(mp4|webm|mov|mkv|avi|ogg|m4v)$/i;
    if (!file.type.startsWith('video/') && !validExtensions.test(file.name)) {
      setVideoFileUploadError('Format non supporté. Veuillez sélectionner une vidéo (MP4, WEBM, MOV, MKV).');
      return;
    }

    // Limite de taille 250 Mo
    const maxSizeBytes = 250 * 1024 * 1024;
    if (file.size > maxSizeBytes) {
      setVideoFileUploadError('La vidéo est trop volumineuse (taille max: 250 Mo).');
      return;
    }

    setUploadingVideoFile(true);
    setVideoFileUploadError('');
    setVideoFileUploadProgress(0);

    try {
      const formData = new FormData();
      formData.append('video', file);

      const res = await API.post('/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            setVideoFileUploadProgress(percentCompleted);
          }
        }
      });

      const uploadedPath = res.data?.filePath || res.data?.fileUrl || res.data?.file?.path || res.data?.url;
      if (uploadedPath) {
        setVideoFormData(prev => ({
          ...prev,
          videoUrl: uploadedPath,
          title: prev.title || file.name.replace(/\.[^/.]+$/, "").replace(/[-_]/g, " ").toUpperCase()
        }));
        showToast('Fichier vidéo MP4 téléversé avec succès sur le serveur ! ', 'success');
      } else {
        setVideoFileUploadError('Réponse inattendue du serveur lors du téléversement.');
      }
    } catch (err) {
      setVideoFileUploadError(err.response?.data?.message || 'Erreur lors du téléversement du fichier vidéo.');
    } finally {
      setUploadingVideoFile(false);
      setVideoFileUploadProgress(0);
    }
  };

  const handleUploadVideoThumbnail = async (file) => {
    if (!file) return;
    setUploadingVideoImage(true);
    setVideoUploadError('');
    try {
      const formData = new FormData();
      formData.append('image', file);
      const res = await API.post('/upload', formData);
      const uploadedPath = res.data?.fileUrl || res.data?.filePath || res.data?.file?.path || res.data?.file?.url || res.data?.url;
      if (uploadedPath) {
        setVideoFormData(prev => ({ ...prev, thumbnail: uploadedPath }));
        showToast('Miniature vidéo téléversée avec succès ! ', 'success');
      } else {
        setVideoUploadError('Réponse invalide du serveur de téléversement');
      }
    } catch (err) {
      setVideoUploadError(err.response?.data?.message || 'Erreur lors du téléversement de la miniature');
    } finally {
      setUploadingVideoImage(false);
    }
  };

  const handleSaveVideo = async (e) => {
    e.preventDefault();
    if (!videoFormData.title.trim()) {
      showToast('Veuillez renseigner un titre pour la vidéo ', 'error');
      return;
    }
    if (!videoFormData.videoUrl.trim()) {
      showToast('Veuillez téléverser un fichier MP4 ou saisir un lien vidéo YouTube ', 'error');
      return;
    }

    try {
      const payload = {
        title: videoFormData.title.trim(),
        subtitle: videoFormData.subtitle.trim(),
        description: videoFormData.description.trim(),
        category: videoFormData.category,
        videoUrl: videoFormData.videoUrl.trim(),
        thumbnail: videoFormData.thumbnail.trim() || '/backgrounds/hero-gaming-bg.jpg',
        duration: videoFormData.duration.trim() || '02:30',
        views: videoFormData.views.trim() || '100K vues',
        badge: videoFormData.badge.trim() || (videoFormData.category === 'trailer' ? 'TRAILER' : videoFormData.category === 'product_ad' ? 'SPOT PUB' : 'ANNONCE'),
        isMainTrailer: Boolean(videoFormData.isMainTrailer),
        ctaText: videoFormData.ctaText.trim(),
        ctaLink: videoFormData.ctaLink.trim(),
        order: Number(videoFormData.order) || 0,
        isActive: Boolean(videoFormData.isActive)
      };

      if (editingVideo) {
        const res = await API.put(`/videos/${editingVideo._id}`, payload);
        if (res.data?.success) {
          showToast('Vidéo mise à jour avec succès ! ', 'success');
        }
      } else {
        const res = await API.post('/videos', payload);
        if (res.data?.success) {
          showToast('Nouvelle vidéo ajoutée à la médiathèque DWT ! ', 'success');
        }
      }
      setShowVideoModal(false);
      setEditingVideo(null);
      fetchAllData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Erreur lors de l\'enregistrement de la vidéo', 'error');
    }
  };

  const handleToggleVideoActive = async (video) => {
    try {
      const res = await API.put(`/videos/${video._id}`, { isActive: !video.isActive });
      if (res.data?.success) {
        setVideosList(prev => prev.map(v => v._id === video._id ? res.data.video : v));
        showToast(!video.isActive ? 'Vidéo activée et visible sur le site ! ' : 'Vidéo masquée du site.', 'success');
      }
    } catch (err) {
      showToast('Erreur lors du changement de statut de la vidéo', 'error');
    }
  };

  const handleSetMainTrailer = async (video) => {
    try {
      const res = await API.put(`/videos/${video._id}/set-main`);
      if (res.data?.success) {
        showToast(`"${video.title}" est maintenant le Trailer Principal du site ! `, 'success');
        fetchAllData();
      }
    } catch (err) {
      showToast('Erreur lors de la définition du trailer principal', 'error');
    }
  };

  const handleDeleteVideo = (videoId, title) => {
    openConfirm({
      title: 'Supprimer cette vidéo ?',
      message: `Êtes-vous sûr de vouloir supprimer définitivement "${title}" ?`,
      subtext: 'Cette vidéo, spot publicitaire ou annonce sera retirée de la page d\'accueil.',
      confirmText: 'Supprimer définitivement',
      type: 'danger',
      onConfirm: async () => {
        try {
          await API.delete(`/videos/${videoId}`);
          setVideosList(prev => prev.filter(v => v._id !== videoId));
          showToast('Vidéo supprimée de la médiathèque avec succès ! ', 'success');
        } catch (err) {
          showToast('Erreur lors de la suppression de la vidéo', 'error');
        }
      }
    });
  };

  // --- ACTIONS COMPTEUR D'ATTENTE & EVENEMENTS (COUNTDOWN) ---
  const handleOpenCreateCountdown = () => {
    setEditingCountdown(null);
    const defaultFutureDate = new Date(Date.now() + 30 * 24 * 3600 * 1000);
    setCountdownFormData({
      title: '',
      subtitle: '— Next Major Event —',
      targetDate: formatDateTimeLocal(defaultFutureDate),
      description: '',
      badge: 'ÉVÉNEMENT MAJEUR',
      game: 'Valorant',
      buttonText: 'Voir le Tournoi',
      buttonLink: '#tournois',
      isActive: true
    });
    setShowCountdownModal(true);
  };

  const handleOpenEditCountdown = (item) => {
    setEditingCountdown(item);
    setCountdownFormData({
      title: item.title || '',
      subtitle: item.subtitle || '— Next Major Event —',
      targetDate: formatDateTimeLocal(item.targetDate),
      description: item.description || '',
      badge: item.badge || 'ÉVÉNEMENT MAJEUR',
      game: item.game || '',
      buttonText: item.buttonText || '',
      buttonLink: item.buttonLink || '#tournois',
      isActive: item.isActive !== undefined ? item.isActive : true
    });
    setShowCountdownModal(true);
  };

  const handleApplyDatePreset = (days) => {
    const newDate = new Date(Date.now() + days * 24 * 3600 * 1000);
    setCountdownFormData(prev => ({
      ...prev,
      targetDate: formatDateTimeLocal(newDate)
    }));
  };

  const handleSaveCountdown = async (e) => {
    if (e) e.preventDefault();
    if (!countdownFormData.title?.trim()) {
      showToast("Veuillez saisir le titre de l'événement ⏳", 'error');
      return;
    }
    if (!countdownFormData.targetDate) {
      showToast("Veuillez sélectionner la date et l'heure cibles de l'événement ", 'error');
      return;
    }

    setSavingCountdown(true);
    try {
      const payload = {
        title: countdownFormData.title.trim(),
        subtitle: countdownFormData.subtitle?.trim() || '— Next Major Event —',
        targetDate: new Date(countdownFormData.targetDate).toISOString(),
        description: countdownFormData.description?.trim() || '',
        badge: countdownFormData.badge?.trim() || 'ÉVÉNEMENT MAJEUR',
        game: countdownFormData.game?.trim() || '',
        buttonText: countdownFormData.buttonText?.trim() || '',
        buttonLink: countdownFormData.buttonLink?.trim() || '#tournois',
        isActive: countdownFormData.isActive
      };

      const targetId = editingCountdown?._id || activeCountdown?._id;
      let res;
      if (editingCountdown?._id) {
        res = await API.put(`/countdown/${editingCountdown._id}`, payload);
      } else if (activeCountdown?._id && !showCountdownModal) {
        res = await API.put(`/countdown/${activeCountdown._id}`, payload);
      } else {
        res = await API.post('/countdown', payload);
      }

      if (res.data?.success) {
        showToast(res.data.message || 'Compteur d\'attente de l\'événement configuré avec succès ! ⏳', 'success');
        setShowCountdownModal(false);
        setEditingCountdown(null);
        window.dispatchEvent(new Event('dwt_countdown_updated'));
        fetchAllData();
      }
    } catch (err) {
      console.error(err);
      showToast(err.response?.data?.message || 'Erreur lors de la sauvegarde du compte à rebours', 'error');
    } finally {
      setSavingCountdown(false);
    }
  };

  const handleActivateCountdown = async (item) => {
    try {
      const res = await API.put(`/countdown/${item._id}/activate`);
      if (res.data?.success) {
        showToast(`"${item.title}" est maintenant le compte à rebours actif sur le site ! `, 'success');
        window.dispatchEvent(new Event('dwt_countdown_updated'));
        fetchAllData();
      }
    } catch (err) {
      showToast('Erreur lors de l\'activation de l\'événement', 'error');
    }
  };

  const handleDeleteCountdown = (item) => {
    openConfirm({
      title: 'SUPPRIMER CET ÉVÉNEMENT ?',
      message: `Voulez-vous vraiment supprimer définitivement "${item.title}" ?`,
      subtext: 'Cet événement sera retiré de la liste des comptes à rebours.',
      confirmText: 'Supprimer',
      type: 'danger',
      onConfirm: async () => {
        try {
          await API.delete(`/countdown/${item._id}`);
          showToast('Événement supprimé avec succès ! ', 'success');
          window.dispatchEvent(new Event('dwt_countdown_updated'));
          fetchAllData();
        } catch (err) {
          showToast('Erreur lors de la suppression de l\'événement', 'error');
        }
      }
    });
  };

  const pendingAppsCount = recruitmentList.filter(a => a.status === 'pending').length;
  const totalUnreadMessages = conversations.reduce((acc, c) => acc + (c.unreadCount || 0), 0) + contactUnreadCount;

  const totalHighlightsCount = matches.reduce((acc, m) => acc + (m.analysis?.highlights?.length || 0), 0);

  const sidebarLinks = [
    { label: 'Tableau de Bord', icon: <LayoutDashboard size={18} /> },
    { label: 'Recrutement & Tests', icon: <UserCheck size={18} />, badge: pendingAppsCount },
    { label: 'Gestion des Joueurs', icon: <Users size={18} /> },
    { label: 'Securite & Acces', icon: <ShieldCheck size={18} />, badge: pendingCredentialRequestsCount || undefined },
    { label: 'Tournois', icon: <Trophy size={18} /> },
    { label: 'Analyses & Highlights', icon: <Film size={18} />, badge: totalHighlightsCount || undefined },
    { label: 'Planification Gifts', icon: <Gift size={18} /> },
    { label: 'Compte à Rebours', icon: <Timer size={18} />, badge: activeCountdown?.isActive ? 'Actif' : undefined },
    { label: 'Affiches Cinématiques', icon: <SlidersHorizontal size={18} />, badge: slidesList.length },
    { label: 'Sponsors & Marques', icon: <Shield size={18} /> },
    { label: 'Vidéos & Trailers', icon: <Film size={18} />, badge: videosList.length },
    { label: 'Gestion des Jeux', icon: <Gamepad2 size={18} />, badge: gamesList.length },
    { label: 'Museum (Archive)', icon: <Layers size={18} />, badge: museumList.length },
    { label: 'Boutique & Ventes', icon: <ShoppingBag size={18} /> },
    { label: 'Studio Custom', icon: <Palette size={18} />, badge: customGearList.length },
    { label: 'Messagerie & Contact', icon: <MessageSquare size={18} />, badge: totalUnreadMessages },
    { label: 'Controle & Discipline', icon: <ShieldAlert size={18} /> },
    { label: 'Actualités', icon: <FileText size={18} /> },
    { label: 'Paramètres', icon: <Settings size={18} /> },
  ];

  if (loading && !initialLoaded) {
    return (
      <SpaceLoader
        space="admin"
        title="Chargement de l Admin Dashboard"
        subtitle="Synchronisation des statistiques, matchs, membres, commandes et modération..."
      />
    );
  }

  return (
    <div className="dashboard-page-bg">
      {/* Cyber Design System Modals & Toasts */}
      <CyberConfirmModal {...confirmDialog} onCancel={closeConfirm} />
      <CyberToast toast={toast} onClose={() => setToast(null)} />

      <div className="dashboard-layout-container">
        
        {/* Left Sidebar */}
        <aside className="dash-sidebar">
          {sidebarLinks.map((item) => (
            <button
              key={item.label}
              className={`dash-nav-item ${activeNav === item.label ? 'active' : ''}`}
              onClick={() => setActiveNav(item.label)}
              style={{ position: 'relative' }}
            >
              {item.icon}
              <span style={{ flex: 1 }}>{item.label}</span>
              {item.badge > 0 && (
                <span style={{
                  background: 'rgba(56, 189, 248, 0.2)',
                  border: '1px solid rgba(56, 189, 248, 0.5)',
                  color: '#38bdf8',
                  fontSize: '11px',
                  fontWeight: '800',
                  padding: '1px 6px',
                  borderRadius: '10px'
                }}>
                  {item.badge}
                </span>
              )}
            </button>
          ))}
          <button 
            className="dash-nav-item" 
            onClick={fetchAllData}
            style={{ marginTop: '12px', color: '#64748b' }}
            title="Rafraîchir les données"
          >
            <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
            <span>Actualiser</span>
          </button>

          <button 
            type="button"
            className="dash-nav-item dash-nav-logout" 
            onClick={handleLogout}
            style={{ 
              marginTop: '16px', 
              color: '#ef4444',
              background: 'rgba(239, 68, 68, 0.08)',
              border: '1px solid rgba(239, 68, 68, 0.25)',
              display: 'flex',
              alignItems: 'center',
              gap: '10px'
            }}
            title="Se déconnecter de la session Administrateur"
          >
            <LogOut size={18} />
            <span>Déconnexion</span>
          </button>
        </aside>

        {/* Right Main Pane */}
        <main className="dash-main-pane">
          {loading && initialLoaded && <SpaceLoader space="admin" mode="banner" />}

          {/* Header Title Row with Notification Center */}
          <div className="dash-title-row">
            <div>
              <h1 className="dash-page-title">
                ADMIN <span className="red-glow-txt">DASHBOARD</span>
              </h1>
              <div style={{ color: '#94a3b8', fontSize: '13px', marginTop: '4px' }}>
                Gestion complète de la Dark Wolf Team & E-commerce
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', position: 'relative' }}>
              {/* Bouton Retour au Site */}
              <button 
                type="button"
                className="bnav-player"
                onClick={onBackToSite ? onBackToSite : () => window.location.href = '/'}
                title="Revenir à l'accueil du site"
              >
                <ExternalLink size={14} />
                <span>Voir le Site Public</span>
              </button>

              {/* Bouton Déconnexion Admin */}
              <button 
                type="button"
                className="bnav-player"
                onClick={handleLogout}
                title="Déconnexion sécurisée de la session administrateur"
                style={{
                  background: 'rgba(239, 68, 68, 0.12)',
                  borderColor: 'rgba(239, 68, 68, 0.4)',
                  color: '#ef4444',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <LogOut size={14} />
                <span>Déconnexion</span>
              </button>

              {/* Cloche de Notifications avec Ref Click-Outside */}
              <div ref={notifRef} style={{ position: 'relative' }}>
                <button 
                  type="button"
                  className="dash-bell-notify" 
                  onClick={() => setShowNotifPopup(!showNotifPopup)}
                  title="Notifications de commandes, recrutements et messages"
                  style={{ cursor: 'pointer', position: 'relative' }}
                >
                  <Bell size={18} color="#fff" />
                  {unreadNotifCount > 0 && (
                    <span className="dash-bell-badge">{unreadNotifCount}</span>
                  )}
                </button>

                {/* Popup des Notifications */}
                {showNotifPopup && (
                  <div className="notif-popup" style={{ width: '390px', right: 0 }}>
                    <div className="notif-header">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <WolfLogo size={18} />
                        <span style={{ fontWeight: '800', fontSize: '14px', color: '#fff' }}>
                          Notifications ({notifications.length})
                        </span>
                        {unreadNotifCount > 0 && (
                          <span style={{
                            fontSize: '11px',
                            background: 'rgba(230,0,0,0.2)',
                            border: '1px solid var(--red-primary)',
                            color: '#ff4d4d',
                            padding: '1px 6px',
                            borderRadius: '10px',
                            fontWeight: '800'
                          }}>
                            {unreadNotifCount} non lue{unreadNotifCount > 1 ? 's' : ''}
                          </span>
                        )}
                      </div>
                      {unreadNotifCount > 0 && (
                        <button 
                          onClick={handleMarkAllNotifsRead}
                          style={{ background: 'none', border: 'none', color: 'var(--red-primary)', fontSize: '12px', fontWeight: '800', cursor: 'pointer' }}
                        >
                          Tout marquer lu 
                        </button>
                      )}
                    </div>
                    <div className="notif-list wp-scrollbar" style={{ maxHeight: '380px', overflowY: 'auto' }}>
                      {notifications.length === 0 ? (
                        <div className="dash-empty-state" style={{ padding: '30px 20px', textAlign: 'center' }}>
                          <WolfLogo size={32} />
                          <div style={{ marginTop: '10px', fontWeight: '700', color: '#fff', fontSize: '13px' }}>
                            Aucune notification pour le moment
                          </div>
                          <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                            Tout est calme dans la meute ! 
                          </div>
                        </div>
                      ) : (
                        notifications.map(n => {
                          const isOrder = n.type === 'order' || n.title?.includes('Commande');
                          const isMsg = n.type === 'message' || n.title?.includes('Message');
                          const isApp = n.metadata?.applicationId || n.title?.includes('Candidature');
                          const isContact = n.metadata?.contactId || n.title?.includes('Contact');

                          return (
                            <div 
                              key={n._id} 
                              className={`notif-item ${!n.isRead ? 'unread' : ''}`}
                              style={{ cursor: 'pointer', transition: 'background 0.2s' }}
                              title="Cliquer pour accéder à cet élément et marquer comme lu"
                              onClick={() => handleMarkNotifRead(n._id, n)}
                            >
                              <div style={{ marginTop: '2px', flexShrink: 0 }}>
                                {isOrder ? (
                                  <ShoppingBag size={18} color="#4ade80" />
                                ) : isApp ? (
                                  <Users size={18} color="#f59e0b" />
                                ) : isContact ? (
                                  <Mail size={18} color="#eab308" />
                                ) : isMsg ? (
                                  <MessageSquare size={18} color="#38bdf8" />
                                ) : (
                                  <WolfLogo size={18} />
                                )}
                              </div>
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                                  <div style={{ fontWeight: '700', fontSize: '13px', color: '#fff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    {n.title}
                                  </div>
                                  {!n.isRead && (
                                    <span style={{
                                      width: '7px',
                                      height: '7px',
                                      borderRadius: '50%',
                                      background: 'var(--red-primary)',
                                      boxShadow: '0 0 6px var(--red-primary)',
                                      flexShrink: 0
                                    }} />
                                  )}
                                </div>
                                <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '2px', lineHeight: 1.4 }}>
                                  {n.message}
                                </div>
                                <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>
                                  {new Date(n.createdAt).toLocaleString('fr-FR')}
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="dash-badge-mode">
                <Shield size={14} /> Admin Mode
              </div>
            </div>
          </div>

          {/* TAB 1: TABLEAU DE BORD (APERÇU GLOBAL) */}
          {activeNav === 'Tableau de Bord' && (
            <>
              {/* Top KPI Cards (Finances + Roster) */}
              <div className="dash-kpi-grid">
                <div className="dash-kpi-card">
                  <div className="dash-kpi-icon">
                    <DollarSign size={24} />
                  </div>
                  <div>
                    <div className="dash-kpi-value">{revenueStats?.totalRevenue || 0} DT</div>
                    <div className="dash-kpi-label">Chiffre d'Affaires Total</div>
                  </div>
                </div>

                <div className="dash-kpi-card">
                  <div className="dash-kpi-icon" style={{ background: 'rgba(56, 189, 248, 0.12)', color: '#38bdf8' }}>
                    <ShoppingBag size={24} />
                  </div>
                  <div>
                    <div className="dash-kpi-value">{revenueStats?.totalOrders || storeOrders.length}</div>
                    <div className="dash-kpi-label">Commandes Boutique</div>
                  </div>
                </div>

                <div className="dash-kpi-card">
                  <div className="dash-kpi-icon" style={{ background: 'rgba(74, 222, 128, 0.12)', color: '#4ade80' }}>
                    <Package size={24} />
                  </div>
                  <div>
                    <div className="dash-kpi-value">{productsList.length}</div>
                    <div className="dash-kpi-label">Articles en Boutique</div>
                  </div>
                </div>

                <div className="dash-kpi-card">
                  <div className="dash-kpi-icon" style={{ background: 'rgba(251, 191, 36, 0.12)', color: '#fbbf24' }}>
                    <Users size={24} />
                  </div>
                  <div>
                    <div className="dash-kpi-value">{playersList.length}</div>
                    <div className="dash-kpi-label">Joueurs au Roster</div>
                  </div>
                </div>
              </div>

              {/* Widget Compteur d'Attente de l'Événement (Live Preview & Accès Rapide) */}
              <div className="dash-card" style={{
                background: 'linear-gradient(135deg, rgba(230,0,0,0.08) 0%, rgba(13,19,31,0.95) 100%)',
                border: '1px solid rgba(230,0,0,0.35)',
                boxShadow: '0 4px 20px rgba(0,0,0,0.5)',
                margin: '20px 0'
              }}>
                <div className="dash-card-header" style={{ flexWrap: 'wrap', gap: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: '8px',
                      background: 'rgba(230,0,0,0.2)',
                      border: '1px solid rgba(230,0,0,0.4)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'var(--red-primary)'
                    }}>
                      <Timer size={20} />
                    </div>
                    <div>
                      <span className="dash-card-title" style={{ fontSize: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        Compteur d'Attente de l'Événement sur le Site
                        <span style={{
                          fontSize: '10px',
                          fontWeight: '800',
                          padding: '2px 8px',
                          borderRadius: '10px',
                          background: activeCountdown?.isActive ? 'rgba(34,197,94,0.15)' : 'rgba(148,163,184,0.15)',
                          color: activeCountdown?.isActive ? '#22c55e' : '#94a3b8',
                          border: `1px solid ${activeCountdown?.isActive ? '#22c55e' : '#64748b'}`
                        }}>
                          {activeCountdown?.isActive ? 'EN LIGNE' : 'INACTIF'}
                        </span>
                      </span>
                      <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '2px' }}>
                        L'événement programmé ci-dessous décompte en temps réel sur la page d'accueil.
                      </div>
                    </div>
                  </div>
                  <button
                    className="btn-rejoindre"
                    style={{ padding: '8px 18px', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}
                    onClick={() => setActiveNav('Compte à Rebours')}
                  >
                    <Edit3 size={14} /> Régler le Compteur
                  </button>
                </div>

                <div style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '16px',
                  padding: '16px 20px',
                  background: '#070a10',
                  borderRadius: '8px',
                  border: '1px solid #1a2336'
                }}>
                  <div style={{ flex: '1 1 300px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                      <span style={{ fontSize: '11px', textTransform: 'uppercase', color: 'var(--red-primary)', fontWeight: '800', letterSpacing: '0.15em' }}>
                        {activeCountdown?.subtitle || '— Next Major Event —'}
                      </span>
                      {activeCountdown?.badge && (
                        <span style={{ fontSize: '10px', fontWeight: '800', background: 'rgba(230,0,0,0.15)', color: '#ff4d4d', padding: '1px 6px', borderRadius: '4px' }}>
                          {activeCountdown.badge}
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: '19px', fontWeight: '900', color: '#fff', fontFamily: 'Orbitron, sans-serif' }}>
                      {activeCountdown?.title || 'DWT Summer Championship 2026'}
                    </div>
                    <div style={{ fontSize: '12px', color: '#64748b', marginTop: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Calendar size={13} color="var(--red-primary)" />
                      <span>
                        Date cible : {activeCountdown?.targetDate ? new Date(activeCountdown.targetDate).toLocaleString('fr-FR', { dateStyle: 'full', timeStyle: 'short' }) : 'Non configurée'}
                      </span>
                    </div>
                  </div>

                  {/* Timer preview digits */}
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <div style={{ textAlign: 'center', background: '#0e1422', border: '1px solid #233047', borderRadius: '6px', padding: '8px 12px', minWidth: '55px' }}>
                      <div style={{ fontFamily: 'Orbitron', fontSize: '22px', fontWeight: '900', color: '#fff', lineHeight: 1 }}>{previewTimeLeft.days}</div>
                      <div style={{ fontSize: '9px', color: '#64748b', textTransform: 'uppercase', marginTop: '4px' }}>Jours</div>
                    </div>
                    <span style={{ color: 'var(--red-primary)', fontWeight: '900', fontSize: '18px' }}>:</span>
                    <div style={{ textAlign: 'center', background: '#0e1422', border: '1px solid #233047', borderRadius: '6px', padding: '8px 12px', minWidth: '55px' }}>
                      <div style={{ fontFamily: 'Orbitron', fontSize: '22px', fontWeight: '900', color: '#fff', lineHeight: 1 }}>{previewTimeLeft.hours}</div>
                      <div style={{ fontSize: '9px', color: '#64748b', textTransform: 'uppercase', marginTop: '4px' }}>Heures</div>
                    </div>
                    <span style={{ color: 'var(--red-primary)', fontWeight: '900', fontSize: '18px' }}>:</span>
                    <div style={{ textAlign: 'center', background: '#0e1422', border: '1px solid #233047', borderRadius: '6px', padding: '8px 12px', minWidth: '55px' }}>
                      <div style={{ fontFamily: 'Orbitron', fontSize: '22px', fontWeight: '900', color: '#fff', lineHeight: 1 }}>{previewTimeLeft.mins}</div>
                      <div style={{ fontSize: '9px', color: '#64748b', textTransform: 'uppercase', marginTop: '4px' }}>Min</div>
                    </div>
                    <span style={{ color: 'var(--red-primary)', fontWeight: '900', fontSize: '18px' }}>:</span>
                    <div style={{ textAlign: 'center', background: '#0e1422', border: '1px solid #233047', borderRadius: '6px', padding: '8px 12px', minWidth: '55px' }}>
                      <div style={{ fontFamily: 'Orbitron', fontSize: '22px', fontWeight: '900', color: '#fff', lineHeight: 1 }}>{previewTimeLeft.secs}</div>
                      <div style={{ fontSize: '9px', color: '#64748b', textTransform: 'uppercase', marginTop: '4px' }}>Sec</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Dernières Commandes Boutique */}
              <div className="dash-card">
                <div className="dash-card-header">
                  <span className="dash-card-title">Dernières Commandes Clients ({storeOrders.length})</span>
                  <button 
                    className="dash-subtab-btn"
                    onClick={() => { setActiveNav('Boutique & Ventes'); setShopSubTab('orders'); }}
                    style={{ fontSize: '12px', padding: '4px 10px' }}
                  >
                    Voir toutes
                  </button>
                </div>
                <div className="dash-list-col">
                  {storeOrders.length === 0 ? (
                    <div className="dash-empty-state">
                      Aucune commande passée dans la boutique pour le moment.
                    </div>
                  ) : (
                    storeOrders.slice(0, 5).map((order) => (
                      <div className="dash-list-item-row" key={order._id}>
                        <div className="dash-item-left">
                          <img 
                            src={order.orderItems?.[0]?.image || 'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?auto=format&fit=crop&w=150&q=80'} 
                            alt="article" 
                            className="dash-avatar-tiny" 
                          />
                          <div>
                            <span className="dash-item-title">
                              {order.shippingAddress?.fullName}
                              {order.user?.gamertag ? ` (${order.user.gamertag})` : ''} - {order.orderItems?.[0]?.name} (x{order.orderItems?.[0]?.qty})
                            </span>
                            <div style={{ fontSize: '12px', color: '#64748b' }}>
                              {order.shippingAddress?.phone ? `Tel: ${order.shippingAddress.phone} • ` : ''}
                              {order.shippingAddress?.city ? `${order.shippingAddress.city} • ` : ''}
                              {order.shippingAddress?.email}
                            </div>
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <span style={{ fontSize: '14px', color: 'var(--red-primary)', fontWeight: '800' }}>
                            {order.totalPrice} DT
                          </span>
                          <span className={`stock-badge ${order.orderStatus === 'delivered' ? 'in-stock' : order.orderStatus === 'shipped' ? 'low-stock' : 'out-stock'}`}>
                            {order.orderStatus}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Matchs en Attente */}
              <div className="dash-card">
                <div className="dash-card-header">
                  <span className="dash-card-title">Matchs à Venir / En Attente</span>
                  <span className="dash-status-dot-count">
                    {matches.filter(m => m.status === 'upcoming').length}
                  </span>
                </div>
                <div className="dash-list-col">
                  {matches.filter(m => m.status === 'upcoming').length === 0 ? (
                    <div className="dash-empty-state">
                      Aucun match en attente.
                    </div>
                  ) : (
                    matches.filter(m => m.status === 'upcoming').slice(0, 4).map((match) => (
                      <div className="dash-list-item-row" key={match._id}>
                        <div className="dash-item-left">
                          <div className="dash-wolf-badge-tiny">
                            <WolfLogo size={18} />
                          </div>
                          <span className="dash-item-title">
                            {match.game} vs {match.opponent}
                          </span>
                        </div>
                        <div className="dash-btn-group-actions">
                          <button 
                            className="btn-dash-approve"
                            onClick={() => handleApproveMatch(match._id)}
                          >
                            Approuver
                          </button>
                          <button 
                            className="btn-dash-reject"
                            onClick={() => handleRejectMatch(match._id)}
                          >
                            Rejeter
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Candidatures Recrutement */}
              <div className="dash-card">
                <div className="dash-card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="dash-card-title">Candidatures Recrutement ({recruitmentList.filter(a => a.status === 'pending').length} en attente)</span>
                  <button
                    type="button"
                    onClick={() => setActiveNav('Recrutement & Tests')}
                    style={{
                      background: 'rgba(56, 189, 248, 0.15)',
                      border: '1px solid #38bdf8',
                      color: '#38bdf8',
                      padding: '4px 12px',
                      borderRadius: '4px',
                      fontSize: '11px',
                      fontWeight: '800',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px'
                    }}
                  >
                    <UserCheck size={13} /> Ouvrir l'Espace Recrutement & Tests
                  </button>
                </div>
                <div className="dash-list-col">
                  {recruitmentList.length === 0 ? (
                    <div className="dash-empty-state">
                      Aucune candidature en attente de recrutement.
                    </div>
                  ) : (
                    recruitmentList.slice(0, 6).map((app) => (
                      <div className="dash-list-item-row" key={app._id}>
                        <div className="dash-item-left">
                          <div className="dash-avatar-tiny" style={{ background: '#1c2233', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: '12px', fontWeight: '700' }}>
                            {app.gamertag?.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <span className="dash-item-title">{app.gamertag} ({app.game})</span>
                              <span style={{
                                fontSize: '10px',
                                fontWeight: '800',
                                padding: '1px 6px',
                                borderRadius: '4px',
                                background: app.status === 'accepted' ? 'rgba(74, 222, 128, 0.15)' : app.status === 'rejected' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(251, 191, 36, 0.15)',
                                color: app.status === 'accepted' ? '#4ade80' : app.status === 'rejected' ? '#f87171' : '#fbbf24',
                                border: `1px solid ${app.status === 'accepted' ? '#4ade80' : app.status === 'rejected' ? '#f87171' : '#fbbf24'}`
                              }}>
                                {app.status === 'accepted' ? 'ACCEPTÉ' : app.status === 'rejected' ? 'REFUSÉ' : 'EN ATTENTE'}
                              </span>
                            </div>
                            <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                              Rôle: {app.rolePreference || app.role || 'Flexible'} • Rang: {app.rank} • Discord: {app.discordTag || '-'} • {app.email}
                            </div>
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <button
                            type="button"
                            className="btn-dash-approve"
                            style={{ padding: '4px 10px', fontSize: '12px', background: 'rgba(56, 189, 248, 0.15)', border: '1px solid #38bdf8', color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '4px' }}
                            title="Discuter avec ce candidat"
                            onClick={() => handleStartChatWithCandidate(app)}
                          >
                            <MessageSquare size={13} /> Discuter
                          </button>
                          {app.status !== 'accepted' && (
                            <button 
                              className="btn-dash-approve" 
                              style={{ padding: '4px 10px', fontSize: '12px' }}
                              onClick={() => handleUpdateAppStatus(app._id, 'accepted')}
                            >
                              Accepter
                            </button>
                          )}
                          {app.status !== 'rejected' && (
                            <button 
                              className="btn-dash-reject" 
                              style={{ padding: '4px 10px', fontSize: '12px' }}
                              onClick={() => handleUpdateAppStatus(app._id, 'rejected')}
                            >
                              Refuser
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          )}

          {/* TAB 2: BOUTIQUE & VENTES (GESTION COMPLÈTE DEMANDÉE) */}
          {activeNav === 'Boutique & Ventes' && (
            <div>
              {/* Sous-onglets de la Boutique */}
              <div className="dash-subtabs-bar">
                <button 
                  className={`dash-subtab-btn ${shopSubTab === 'revenue' ? 'active' : ''}`}
                  onClick={() => setShopSubTab('revenue')}
                >
                  <TrendingUp size={16} /> Chiffre d'Affaires & Finances
                </button>
                <button 
                  className={`dash-subtab-btn ${shopSubTab === 'products' ? 'active' : ''}`}
                  onClick={() => setShopSubTab('products')}
                >
                  <Package size={16} /> Produits & Ajout ({productsList.length})
                </button>
                <button 
                  className={`dash-subtab-btn ${shopSubTab === 'stocks' ? 'active' : ''}`}
                  onClick={() => setShopSubTab('stocks')}
                >
                  <Layers size={16} /> Gestion des Stocks
                </button>
                <button 
                  className={`dash-subtab-btn ${shopSubTab === 'categories' ? 'active' : ''}`}
                  onClick={() => setShopSubTab('categories')}
                >
                  <FileText size={16} /> Catégories ({categoriesList.length})
                </button>
                <button 
                  className={`dash-subtab-btn ${shopSubTab === 'orders' ? 'active' : ''}`}
                  onClick={() => setShopSubTab('orders')}
                >
                  <ShoppingBag size={16} /> Commandes ({storeOrders.length})
                </button>
                <button 
                  className={`dash-subtab-btn ${shopSubTab === 'coupons' ? 'active' : ''}`}
                  onClick={() => setShopSubTab('coupons')}
                >
                  <Tag size={16} /> Codes Promo ({couponsList.length})
                </button>
                <button 
                  className={`dash-subtab-btn ${shopSubTab === 'custom_gear' ? 'active' : ''}`}
                  onClick={() => setShopSubTab('custom_gear')}
                >
                  <Palette size={16} /> Équipement Custom ({customGearList.length})
                </button>
              </div>

              {/* SOUS-ONGLET 1: CHIFFRE D'AFFAIRES & FINANCES */}
              {shopSubTab === 'revenue' && (
                <div>
                  <div className="dash-kpi-grid">
                    <div className="dash-kpi-card">
                      <div className="dash-kpi-icon">
                        <DollarSign size={24} />
                      </div>
                      <div>
                        <div className="dash-kpi-value">{revenueStats?.totalRevenue || 0} DT</div>
                        <div className="dash-kpi-label">Chiffre d'Affaires Total</div>
                      </div>
                    </div>

                    <div className="dash-kpi-card">
                      <div className="dash-kpi-icon" style={{ background: 'rgba(74, 222, 128, 0.12)', color: '#4ade80' }}>
                        <TrendingUp size={24} />
                      </div>
                      <div>
                        <div className="dash-kpi-value">{revenueStats?.monthlyRevenue || 0} DT</div>
                        <div className="dash-kpi-label">CA du Mois en Cours</div>
                      </div>
                    </div>

                    <div className="dash-kpi-card">
                      <div className="dash-kpi-icon" style={{ background: 'rgba(251, 191, 36, 0.12)', color: '#fbbf24' }}>
                        <ShoppingBag size={24} />
                      </div>
                      <div>
                        <div className="dash-kpi-value">{revenueStats?.averageOrderValue || 0} DT</div>
                        <div className="dash-kpi-label">Panier Moyen</div>
                      </div>
                    </div>

                    <div className="dash-kpi-card">
                      <div className="dash-kpi-icon" style={{ background: 'rgba(239, 68, 68, 0.12)', color: '#f87171' }}>
                        <AlertTriangle size={24} />
                      </div>
                      <div>
                        <div className="dash-kpi-value">{revenueStats?.stockSummary?.lowStockCount || 0}</div>
                        <div className="dash-kpi-label">Alertes Stock Faible</div>
                      </div>
                    </div>
                  </div>

                  {/* Graphique Ventes 7 derniers jours */}
                  <div className="dash-card" style={{ marginBottom: '24px' }}>
                    <div className="dash-card-header">
                      <span className="dash-card-title">Évolution des Ventes (7 Derniers Jours)</span>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '12px', alignItems: 'end', height: '180px', paddingTop: '20px' }}>
                      {(revenueStats?.last7Days || []).map((day, idx) => {
                        const maxRev = Math.max(...(revenueStats?.last7Days || []).map(d => d.revenue), 100);
                        const heightPct = Math.max(12, Math.round((day.revenue / maxRev) * 100));
                        return (
                          <div key={idx} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end', gap: '8px' }}>
                            <span style={{ fontSize: '11px', color: '#fff', fontWeight: '700' }}>
                              {day.revenue > 0 ? `${day.revenue} DT` : ''}
                            </span>
                            <div 
                              style={{
                                width: '100%',
                                maxWidth: '38px',
                                height: `${heightPct}%`,
                                background: day.revenue > 0 ? 'linear-gradient(to top, var(--red-dark), var(--red-primary))' : '#141824',
                                borderRadius: '6px 6px 0 0',
                                transition: 'height 0.3s ease'
                              }}
                            />
                            <span style={{ fontSize: '11px', color: '#94a3b8' }}>{day.label}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* SOUS-ONGLET 2: PRODUITS & AJOUT DE PRODUITS */}
              {shopSubTab === 'products' && (
                <div className="dash-card">
                  <div className="dash-card-header">
                    <div>
                      <span className="dash-card-title">Catalogue des Produits ({productsList.length})</span>
                      <div style={{ fontSize: '12px', color: '#64748b' }}>Gérez les articles visibles dans la boutique officielle</div>
                    </div>
                    <button 
                      className="btn-rejoindre" 
                      style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 18px' }}
                      onClick={() => {
                        setEditingProduct(null);
                        setProductFormData({
                          name: '',
                          category: categoriesList[0]?.name || 'Maillots',
                          price: '',
                          comparePrice: '',
                          stockCount: 20,
                          sizes: ['M', 'L', 'XL'],
                          description: '',
                          images: [],
                          image: '',
                          isFeatured: true
                        });
                        setUploadError('');
                        setShowProductModal(true);
                      }}
                    >
                      <Plus size={16} /> Ajouter un Produit
                    </button>
                  </div>

                  <div className="dash-list-col">
                    {productsList.length === 0 ? (
                      <div className="dash-empty-state">
                        Aucun produit dans la boutique. Cliquez sur "+ Ajouter un Produit" pour commencer !
                      </div>
                    ) : (
                      productsList.map((p) => {
                        const pImgCount = Array.isArray(p.images) && p.images.length > 0 ? p.images.length : (p.image ? 1 : 0);
                        return (
                        <div className="dash-list-item-row" key={p._id}>
                          <div className="dash-item-left">
                            <img src={getImageUrl(p.images?.[0] || p.image)} alt="" className="dash-avatar-tiny" />
                            <div>
                              <div className="dash-item-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <span>{p.name}</span>
                                {pImgCount > 0 && (
                                  <span style={{ 
                                    background: 'rgba(56, 189, 248, 0.15)', 
                                    border: '1px solid rgba(56, 189, 248, 0.35)', 
                                    color: '#38bdf8', 
                                    fontSize: '11px', 
                                    padding: '1px 6px', 
                                    borderRadius: '4px', 
                                    fontWeight: '700' 
                                  }}>
                                     {pImgCount} photo{pImgCount > 1 ? 's' : ''}
                                  </span>
                                )}
                              </div>
                              <div style={{ fontSize: '12px', color: '#64748b' }}>
                                Catégorie: <strong>{p.category}</strong> • Stock: <strong>{p.stockCount} unités</strong> • Tailles: {Array.isArray(p.sizes) ? p.sizes.join(', ') : p.sizes}
                              </div>
                            </div>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                            <div style={{ textAlign: 'right' }}>
                              <div style={{ color: 'var(--red-primary)', fontWeight: '800', fontSize: '16px' }}>
                                {p.price} DT
                              </div>
                              {p.comparePrice > p.price && (
                                <div style={{ fontSize: '12px', color: '#64748b', textDecoration: 'line-through' }}>
                                  {p.comparePrice} DT
                                </div>
                              )}
                            </div>

                            <button 
                              className="dash-more-btn"
                              title="Modifier produit"
                              onClick={() => {
                                const pImages = Array.isArray(p.images) && p.images.length > 0 ? p.images : (p.image ? [p.image] : []);
                                setEditingProduct(p);
                                setProductFormData({
                                  name: p.name,
                                  category: p.category,
                                  price: p.price,
                                  comparePrice: p.comparePrice || '',
                                  stockCount: p.stockCount,
                                  sizes: Array.isArray(p.sizes) ? p.sizes : (typeof p.sizes === 'string' ? p.sizes.split(',').map(s => s.trim()).filter(Boolean) : ['M', 'L', 'XL']),
                                  description: p.description,
                                  images: pImages,
                                  image: pImages[0] || '',
                                  isFeatured: p.isFeatured || false
                                });
                                setUploadError('');
                                setShowProductModal(true);
                              }}
                            >
                              <Edit3 size={16} color="#38bdf8" />
                            </button>

                            <button 
                              className="dash-more-btn"
                              title="Supprimer produit"
                              onClick={() => handleDeleteProduct(p._id, p.name)}
                            >
                              <Trash2 size={16} color="#ff4d4d" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                  </div>
                </div>
              )}

              {/* SOUS-ONGLET 3: GESTION DES STOCKS */}
              {shopSubTab === 'stocks' && (
                <div className="dash-card">
                  <div className="dash-card-header">
                    <div>
                      <span className="dash-card-title">Gestion et Contrôle des Stocks</span>
                      <div style={{ fontSize: '12px', color: '#64748b' }}>Ajustez les quantités disponibles en temps réel</div>
                    </div>
                  </div>

                  <div className="dash-list-col">
                    {productsList.length === 0 ? (
                      <div className="dash-empty-state">Aucun produit configuré pour la gestion des stocks.</div>
                    ) : (
                      productsList.map((p) => {
                        const isOut = p.stockCount === 0 || !p.inStock;
                        const isLow = p.stockCount > 0 && p.stockCount <= 5;
                        return (
                          <div className="dash-list-item-row" key={p._id}>
                            <div className="dash-item-left">
                              <img src={getImageUrl(p.images?.[0])} alt="" className="dash-avatar-tiny" />
                              <div>
                                <div className="dash-item-title">{p.name} ({p.category})</div>
                                <div style={{ fontSize: '12px', marginTop: '3px' }}>
                                  <span className={`stock-badge ${isOut ? 'out-stock' : isLow ? 'low-stock' : 'in-stock'}`}>
                                    {isOut ? 'Rupture de Stock' : isLow ? `Stock Faible (${p.stockCount})` : `En Stock (${p.stockCount})`}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                              {/* Stepper rapide de stock */}
                              <div className="stock-stepper">
                                <button 
                                  className="stock-step-btn" 
                                  onClick={() => handleUpdateStockDelta(p._id, -1)}
                                  title="Diminuer stock"
                                >
                                  -
                                </button>
                                <span className="stock-step-input">{p.stockCount}</span>
                                <button 
                                  className="stock-step-btn" 
                                  onClick={() => handleUpdateStockDelta(p._id, 1)}
                                  title="Augmenter stock"
                                >
                                  +
                                </button>
                              </div>

                              <button
                                className="dash-subtab-btn"
                                style={{ fontSize: '11px', padding: '4px 8px' }}
                                onClick={() => handleUpdateStockDelta(p._id, 10)}
                              >
                                +10
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* SOUS-ONGLET 4: GESTION DES CATEGORIES */}
              {shopSubTab === 'categories' && (
                <div className="dash-card">
                  <div className="dash-card-header">
                    <div>
                      <span className="dash-card-title">Catégories de Produits ({categoriesList.length})</span>
                      <div style={{ fontSize: '12px', color: '#64748b' }}>Créez et organisez vos catégories de boutique</div>
                    </div>
                    <button 
                      className="btn-rejoindre" 
                      style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 16px' }}
                      onClick={() => setShowCategoryModal(true)}
                    >
                      <Plus size={16} /> Nouvelle Catégorie
                    </button>
                  </div>

                  <div className="dash-list-col">
                    {categoriesList.map((cat) => (
                      <div className="dash-list-item-row" key={cat._id}>
                        <div className="dash-item-left">
                          <div style={{
                            width: '38px', 
                            height: '38px', 
                            borderRadius: '8px', 
                            background: '#161b28', 
                            display: 'flex', 
                            alignItems: 'center', 
                            justifyContent: 'center',
                            color: 'var(--red-primary)'
                          }}>
                            <Layers size={18} />
                          </div>
                          <div>
                            <div className="dash-item-title">{cat.name}</div>
                            <div style={{ fontSize: '12px', color: '#64748b' }}>
                              {cat.description || 'Catégorie DWT'} • {cat.productCount || 0} produit(s) associé(s)
                            </div>
                          </div>
                        </div>

                        <button 
                          className="dash-more-btn"
                          title="Supprimer catégorie"
                          onClick={() => handleDeleteCategory(cat._id, cat.name)}
                        >
                          <Trash2 size={16} color="#ff4d4d" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* SOUS-ONGLET 5: COMMANDES BOUTIQUE */}
              {shopSubTab === 'orders' && (
                <div className="dash-card">
                  <div className="dash-card-header">
                    <span className="dash-card-title">Toutes les Commandes ({storeOrders.length})</span>
                  </div>

                  <div className="dash-list-col">
                    {storeOrders.length === 0 ? (
                      <div className="dash-empty-state">Aucune commande reçue pour le moment.</div>
                    ) : (
                      storeOrders.map((o) => (
                        <div className="dash-list-item-row" key={o._id} style={{ alignItems: 'flex-start' }}>
                          <div className="dash-item-left" style={{ alignItems: 'flex-start' }}>
                            <img src={o.orderItems?.[0]?.image} alt="" className="dash-avatar-tiny" style={{ marginTop: '4px' }} />
                            <div>
                              <div className="dash-item-title" style={{ fontSize: '15px' }}>
                                Commande #{o._id.slice(-6).toUpperCase()} • {o.shippingAddress?.fullName}
                                {o.user?.gamertag ? (
                                  <span style={{ fontSize: '11.5px', color: '#38bdf8', fontWeight: 700, marginLeft: '6px' }}>
                                    (Pseudo: {o.user.gamertag})
                                  </span>
                                ) : null}
                              </div>
                              <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '3px' }}>
                                <strong>Articles :</strong> {o.orderItems?.map(it => `${it.name} (x${it.qty}${it.size ? ` / ${it.size}` : ''})`).join(', ')}
                              </div>
                              <div style={{ fontSize: '12px', color: '#cbd5e1', marginTop: '3px' }}>
                                <strong>Livraison :</strong> {o.shippingAddress?.address}
                                {o.shippingAddress?.addressComplement ? `, ${o.shippingAddress.addressComplement}` : ''}, {o.shippingAddress?.postalCode} {o.shippingAddress?.city}
                                {o.shippingAddress?.governorate ? ` (${o.shippingAddress.governorate})` : ''} — {o.shippingAddress?.country || 'Tunisie'}
                              </div>
                              <div style={{ fontSize: '12px', color: '#64748b', marginTop: '3px' }}>
                                <strong>Contact :</strong> Tel {o.shippingAddress?.phone || 'Non renseigné'} • {o.shippingAddress?.email}
                                {o.shippingAddress?.deliveryNotes ? ` • Note: ${o.shippingAddress.deliveryNotes}` : ''}
                              </div>
                              <div style={{ fontSize: '11px', color: '#475569', marginTop: '3px' }}>
                                Date: {new Date(o.createdAt).toLocaleString('fr-FR')}
                              </div>
                              {o.couponCode && (
                                <div style={{ fontSize: '12px', color: '#10b981', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                  <Tag size={12} />
                                  <span>Code Promo appliqué :</span>
                                  <span className="coupon-code-badge" style={{ padding: '1px 6px', fontSize: '11px', borderColor: '#10b981', color: '#10b981', background: 'rgba(16, 185, 129, 0.1)' }}>
                                    {o.couponCode}
                                  </span>
                                  <span style={{ color: '#10b981', fontWeight: '700' }}>(-{o.discountAmount ? Number(o.discountAmount).toFixed(2) : 0} DT)</span>
                                </div>
                              )}
                            </div>
                          </div>

                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '8px' }}>
                            <div style={{ color: 'var(--red-primary)', fontWeight: '800', fontSize: '16px' }}>
                              {o.totalPrice} DT
                            </div>

                            <select
                              className="dash-form-select"
                              style={{ padding: '4px 8px', fontSize: '12px', width: 'auto' }}
                              value={o.orderStatus}
                              onChange={(e) => handleUpdateOrderStatus(o._id, e.target.value)}
                            >
                              <option value="pending">En attente</option>
                              <option value="processing">En préparation</option>
                              <option value="shipped">Expédiée</option>
                              <option value="delivered">Livrée</option>
                              <option value="cancelled">Annulée</option>
                            </select>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* SOUS-ONGLET 6: GESTION DES CODES PROMO & RÉDUCTIONS */}
              {shopSubTab === 'coupons' && (
                <div>
                  {/* KPI Cards pour les Réductions */}
                  <div className="dash-kpi-grid" style={{ marginBottom: '24px' }}>
                    <div className="dash-kpi-card">
                      <div className="dash-kpi-icon" style={{ background: 'rgba(230,0,0,0.15)', color: 'var(--red-primary)' }}>
                        <Tag size={24} />
                      </div>
                      <div>
                        <div className="dash-kpi-value">{couponsList.length}</div>
                        <div className="dash-kpi-label">Codes Promo Créés</div>
                      </div>
                    </div>

                    <div className="dash-kpi-card">
                      <div className="dash-kpi-icon" style={{ background: 'rgba(16,185,129,0.15)', color: '#10b981' }}>
                        <CheckCircle2 size={24} />
                      </div>
                      <div>
                        <div className="dash-kpi-value" style={{ color: '#10b981' }}>
                          {couponsList.filter(c => c.isActive).length}
                        </div>
                        <div className="dash-kpi-label">Autorisés par l'Admin (Actifs)</div>
                      </div>
                    </div>

                    <div className="dash-kpi-card">
                      <div className="dash-kpi-icon" style={{ background: 'rgba(56,189,248,0.15)', color: '#38bdf8' }}>
                        <Target size={24} />
                      </div>
                      <div>
                        <div className="dash-kpi-value" style={{ color: '#38bdf8' }}>
                          {couponsList.filter(c => c.isRestricted && ((c.assignedPlayers?.length > 0) || (c.assignedUsers?.length > 0))).length}
                        </div>
                        <div className="dash-kpi-label">Réservés aux Joueurs</div>
                      </div>
                    </div>

                    <div className="dash-kpi-card">
                      <div className="dash-kpi-icon" style={{ background: 'rgba(239,68,68,0.15)', color: '#ef4444' }}>
                        <AlertTriangle size={24} />
                      </div>
                      <div>
                        <div className="dash-kpi-value" style={{ color: '#f87171' }}>
                          {couponsList.filter(c => !c.isActive).length}
                        </div>
                        <div className="dash-kpi-label">Suspendus / Non Autorisés</div>
                      </div>
                    </div>

                    <div className="dash-kpi-card">
                      <div className="dash-kpi-icon" style={{ background: 'rgba(59,130,246,0.15)', color: '#3b82f6' }}>
                        <Ticket size={24} />
                      </div>
                      <div>
                        <div className="dash-kpi-value">
                          {couponsList.reduce((acc, c) => acc + (c.usedCount || 0), 0)}
                        </div>
                        <div className="dash-kpi-label">Utilisations Cumulées</div>
                      </div>
                    </div>
                  </div>

                  {/* Header de la section avec bouton Créer */}
                  <div className="dash-card">
                    <div className="dash-card-header" style={{ flexWrap: 'wrap', gap: '14px', alignItems: 'center' }}>
                      <div>
                        <span className="dash-card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <Tag size={20} color="var(--red-primary)" />
                          Gestion des Codes Promo & Réductions
                        </span>
                        <div style={{ color: '#94a3b8', fontSize: '13px', marginTop: '4px' }}>
                          Créez des remises en pourcentage (%) ou montant fixe (DT). L'autorisation de l'administrateur est obligatoire pour qu'un code soit accepté au paiement.
                        </div>
                      </div>

                      <button
                        type="button"
                        className="btn-rejoindre"
                        onClick={handleOpenCreateCoupon}
                        style={{ padding: '8px 18px', display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}
                      >
                        <Plus size={16} /> Nouveau Code Promo
                      </button>
                    </div>

                    {/* Liste des codes promo */}
                    <div style={{ padding: '20px' }}>
                      {couponsList.length === 0 ? (
                        <div className="dash-empty-state" style={{ padding: '60px 20px', textAlign: 'center' }}>
                          <div style={{ width: '56px', height: '56px', borderRadius: '50%', background: 'rgba(230,0,0,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px', color: 'var(--red-primary)' }}>
                            <Tag size={28} />
                          </div>
                          <div style={{ color: '#fff', fontSize: '16px', fontWeight: '700', marginBottom: '6px' }}>
                            Aucun code promo créé
                          </div>
                          <div style={{ color: '#94a3b8', fontSize: '13px', marginBottom: '20px', maxWidth: '420px', margin: '0 auto 20px' }}>
                            Proposez des offres spéciales à vos fans et membres de la meute en configurant un premier code promo avec réduction automatique.
                          </div>
                          <button
                            type="button"
                            className="btn-rejoindre"
                            onClick={handleOpenCreateCoupon}
                            style={{ padding: '8px 20px', display: 'inline-flex', alignItems: 'center', gap: '8px' }}
                          >
                            <Plus size={16} /> Créer un Code Promo
                          </button>
                        </div>
                      ) : (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))', gap: '18px' }}>
                          {couponsList.map((cpn) => {
                            const isExpired = cpn.endDate && new Date(cpn.endDate) < new Date();
                            const limitReached = cpn.usageLimit && cpn.usedCount >= cpn.usageLimit;

                            return (
                              <div
                                key={cpn._id}
                                onClick={() => handleOpenEditCoupon(cpn)}
                                title="Cliquer sur la case pour modifier ce code promo"
                                style={{
                                  background: 'linear-gradient(135deg, rgba(14, 20, 32, 0.95) 0%, rgba(9, 13, 22, 0.98) 100%)',
                                  border: cpn.isActive ? '1px solid rgba(16, 185, 129, 0.35)' : '1px solid #202b3f',
                                  borderRadius: '12px',
                                  padding: '20px',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  justifyContent: 'space-between',
                                  gap: '16px',
                                  position: 'relative',
                                  overflow: 'hidden',
                                  boxShadow: cpn.isActive ? '0 0 20px rgba(16, 185, 129, 0.08)' : 'none',
                                  transition: 'all 0.25s ease',
                                  cursor: 'pointer'
                                }}
                                onMouseEnter={(e) => {
                                  e.currentTarget.style.transform = 'translateY(-3px)';
                                  e.currentTarget.style.borderColor = cpn.isActive ? 'rgba(16, 185, 129, 0.75)' : 'rgba(230, 0, 0, 0.65)';
                                  e.currentTarget.style.boxShadow = cpn.isActive 
                                    ? '0 12px 28px rgba(16, 185, 129, 0.18)' 
                                    : '0 12px 28px rgba(230, 0, 0, 0.16)';
                                }}
                                onMouseLeave={(e) => {
                                  e.currentTarget.style.transform = 'translateY(0)';
                                  e.currentTarget.style.borderColor = cpn.isActive ? 'rgba(16, 185, 129, 0.35)' : '#202b3f';
                                  e.currentTarget.style.boxShadow = cpn.isActive ? '0 0 20px rgba(16, 185, 129, 0.08)' : 'none';
                                }}
                              >
                                {isExpired && (
                                  <div style={{
                                    position: 'absolute',
                                    top: '10px',
                                    right: '-32px',
                                    background: '#ef4444',
                                    color: '#fff',
                                    fontSize: '9px',
                                    fontWeight: '900',
                                    padding: '2px 36px',
                                    transform: 'rotate(45deg)',
                                    letterSpacing: '1px'
                                  }}>
                                    EXPIRÉ
                                  </div>
                                )}

                                {/* Top: Code & Discount Badge */}
                                <div>
                                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', marginBottom: '10px' }}>
                                    <span
                                      className="coupon-code-badge"
                                      title="Cliquer pour copier le code"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleCopyCouponCode(cpn.code);
                                      }}
                                    >
                                      <Tag size={13} />
                                      {cpn.code}
                                      <Copy size={11} style={{ opacity: 0.6 }} />
                                    </span>

                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                      <span style={{
                                        fontSize: '18px',
                                        fontWeight: '900',
                                        fontFamily: 'Orbitron, sans-serif',
                                        color: cpn.discountType === 'percentage' ? '#ff4d4d' : '#10b981'
                                      }}>
                                        {cpn.discountType === 'percentage' ? `-${cpn.discountValue}%` : `-${cpn.discountValue} DT`}
                                      </span>
                                    </div>
                                  </div>

                                  {cpn.description && (
                                    <div style={{ color: '#cbd5e1', fontSize: '13px', lineHeight: 1.4, marginBottom: '12px' }}>
                                      {cpn.description}
                                    </div>
                                  )}

                                  {/* Détails / Conditions */}
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', color: '#94a3b8' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                      <span>Achat minimum :</span>
                                      <strong style={{ color: '#e2e8f0' }}>{cpn.minOrderAmount ? `${cpn.minOrderAmount} DT` : 'Aucun'}</strong>
                                    </div>
                                    {cpn.maxDiscount && (
                                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                        <span>Plafond max remise :</span>
                                        <strong style={{ color: '#e2e8f0' }}>{cpn.maxDiscount} DT</strong>
                                      </div>
                                    )}
                                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                      <span>Utilisations :</span>
                                      <strong style={{ color: limitReached ? '#ef4444' : '#e2e8f0' }}>
                                        {cpn.usedCount || 0} {cpn.usageLimit ? `/ ${cpn.usageLimit}` : '(Illimité)'}
                                      </strong>
                                    </div>
                                    {cpn.startDate && (
                                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                        <span>Date de début :</span>
                                        <strong style={{ color: '#e2e8f0' }}>
                                          {new Date(cpn.startDate).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })}
                                        </strong>
                                      </div>
                                    )}
                                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                      <span>Expiration :</span>
                                      <strong style={{ color: isExpired ? '#ef4444' : '#e2e8f0' }}>
                                        {cpn.endDate ? new Date(cpn.endDate).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Permanent'}
                                      </strong>
                                    </div>
                                  </div>

                                  {/* Cible & Joueurs Attribués */}
                                  <div style={{ marginTop: '12px', paddingTop: '10px', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                                    {cpn.isRestricted && ((cpn.assignedPlayers?.length > 0) || (cpn.assignedUsers?.length > 0)) ? (
                                      <div>
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                                          <span style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '5px',
                                            fontSize: '11px',
                                            fontWeight: '700',
                                            color: '#38bdf8',
                                            background: 'rgba(56, 189, 248, 0.12)',
                                            padding: '2px 8px',
                                            borderRadius: '6px',
                                            border: '1px solid rgba(56, 189, 248, 0.3)'
                                          }}>
                                            <Target size={12} />
                                            Réservé Joueurs ({(cpn.assignedPlayers?.length || 0) + (cpn.assignedUsers?.length || 0)})
                                          </span>
                                        </div>

                                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '6px' }}>
                                          {[
                                            ...(cpn.assignedPlayers || []).map(p => ({
                                              id: p._id || p,
                                              name: p.gamertag || 'Joueur',
                                              avatar: p.avatar,
                                              tag: p.game || 'Roster'
                                            })),
                                            ...(cpn.assignedUsers || []).map(u => ({
                                              id: u._id || u,
                                              name: u.gamertag || 'Membre',
                                              avatar: u.avatar,
                                              tag: 'Membre'
                                            }))
                                          ].slice(0, 5).map((item, idx) => (
                                            <span
                                              key={item.id || idx}
                                              title={`${item.name} (${item.tag})`}
                                              style={{
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: '5px',
                                                fontSize: '11px',
                                                fontWeight: '600',
                                                background: '#151c2d',
                                                border: '1px solid #23304a',
                                                padding: '2px 8px 2px 4px',
                                                borderRadius: '12px',
                                                color: '#cbd5e1'
                                              }}
                                            >
                                              <img
                                                src={getImageUrl(item.avatar)}
                                                alt={item.name}
                                                style={{ width: '16px', height: '16px', borderRadius: '50%', objectFit: 'cover' }}
                                                onError={(e) => { e.target.src = 'https://images.unsplash.com/photo-1566492031773-4f4e44671857?auto=format&fit=crop&w=100&q=80'; }}
                                              />
                                              {item.name}
                                            </span>
                                          ))}
                                          {((cpn.assignedPlayers?.length || 0) + (cpn.assignedUsers?.length || 0)) > 5 && (
                                            <span style={{
                                              fontSize: '10px',
                                              fontWeight: '700',
                                              color: '#94a3b8',
                                              background: 'rgba(255,255,255,0.06)',
                                              padding: '2px 6px',
                                              borderRadius: '10px',
                                              alignSelf: 'center'
                                            }}>
                                              +{((cpn.assignedPlayers?.length || 0) + (cpn.assignedUsers?.length || 0)) - 5}
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    ) : (
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                        <span style={{
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '5px',
                                          fontSize: '11px',
                                          fontWeight: '700',
                                          color: '#10b981',
                                          background: 'rgba(16, 185, 129, 0.1)',
                                          padding: '2px 8px',
                                          borderRadius: '6px',
                                          border: '1px solid rgba(16, 185, 129, 0.25)'
                                        }}>
                                          <Globe size={12} />
                                          Public (Tous les Clients & Joueurs)
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                </div>

                                {/* Bottom: Admin Authorization Toggle + Action Buttons */}
                                <div style={{ borderTop: '1px solid rgba(255,255,255,0.07)', paddingTop: '14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                                  {/* Admin Authorization Switch Button */}
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleToggleCouponStatus(cpn);
                                    }}
                                    title={cpn.isActive ? 'Cliquez pour révoquer / désactiver' : 'Cliquez pour autoriser ce code'}
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '8px',
                                      padding: '6px 12px',
                                      borderRadius: '8px',
                                      border: cpn.isActive ? '1px solid rgba(16, 185, 129, 0.5)' : '1px solid rgba(239, 68, 68, 0.5)',
                                      background: cpn.isActive ? 'rgba(16, 185, 129, 0.12)' : 'rgba(239, 68, 68, 0.12)',
                                      color: cpn.isActive ? '#10b981' : '#f87171',
                                      fontSize: '11px',
                                      fontWeight: '800',
                                      cursor: 'pointer',
                                      letterSpacing: '0.5px',
                                      transition: 'all 0.2s ease'
                                    }}
                                  >
                                    <div style={{
                                      width: '8px',
                                      height: '8px',
                                      borderRadius: '50%',
                                      background: cpn.isActive ? '#10b981' : '#ef4444',
                                      boxShadow: cpn.isActive ? '0 0 8px #10b981' : '0 0 8px #ef4444'
                                    }} />
                                    {cpn.isActive ? 'AUTORISÉ (ACTIF)' : 'SUSPENDU / DÉSACTIVÉ'}
                                  </button>

                                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <button
                                      type="button"
                                      className="dash-action-btn"
                                      title="Modifier ce code"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleOpenEditCoupon(cpn);
                                      }}
                                      style={{ padding: '6px 10px' }}
                                    >
                                      <Edit3 size={15} />
                                    </button>
                                    <button
                                      type="button"
                                      className="dash-action-btn delete"
                                      title="Supprimer ce code"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleDeleteCoupon(cpn);
                                      }}
                                      style={{ padding: '6px 10px', color: '#ef4444' }}
                                    >
                                      <Trash2 size={15} />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* SOUS-ONGLET 7: ÉQUIPEMENT CUSTOM & PRIX EN DIRECT */}
              {shopSubTab === 'custom_gear' && (
                <CustomGearAdminSection
                  customGearList={customGearList}
                  onRefresh={fetchAllData}
                  showToast={(text, type) => setToast({ text, type })}
                  openConfirm={openConfirm}
                  onOpenCustomStudio={() => setPreviewStudioModal(true)}
                />
              )}
            </div>
          )}

          {/* TAB INDÉPENDANT DANS LA SIDEBAR : STUDIO CUSTOM */}
          {activeNav === 'Studio Custom' && (
            <CustomGearAdminSection
              customGearList={customGearList}
              onRefresh={fetchAllData}
              showToast={(text, type) => setToast({ text, type })}
              openConfirm={openConfirm}
              onOpenCustomStudio={() => setPreviewStudioModal(true)}
            />
          )}

          {/* TAB 3: SYSTEME DE MESSAGERIE & CONTACT (CHAT DIRECT + FORMULAIRES DE CONTACT) */}
          {(activeNav === 'Messagerie & Contact' || activeNav === 'Messagerie Joueurs') && (
            <div>
              {/* Sélecteur de sous-onglets : Chat Direct vs Formulaires de Contact vs Candidatures */}
              <div style={{ display: 'flex', gap: '10px', marginBottom: '20px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={`dash-subtab-btn ${msgSubTab === 'chat' ? 'active' : ''}`}
                  onClick={() => setMsgSubTab('chat')}
                  style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 18px', fontSize: '13px' }}
                >
                  <MessageSquare size={16} />
                  <span>Chat Direct Joueurs & Membres ({conversations.length})</span>
                </button>

                <button
                  type="button"
                  className={`dash-subtab-btn ${msgSubTab === 'candidatures' ? 'active' : ''}`}
                  onClick={() => setMsgSubTab('candidatures')}
                  style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 18px', fontSize: '13px', position: 'relative' }}
                >
                  <Users size={16} />
                  <span>Candidatures Recrutement ({recruitmentList.length})</span>
                  {pendingAppsCount > 0 && (
                    <span style={{
                      background: 'var(--red-primary)',
                      color: '#fff',
                      fontSize: '11px',
                      fontWeight: '800',
                      padding: '2px 7px',
                      borderRadius: '10px',
                      marginLeft: '4px'
                    }}>
                      {pendingAppsCount} en attente
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  className={`dash-subtab-btn ${msgSubTab === 'contact' ? 'active' : ''}`}
                  onClick={() => setMsgSubTab('contact')}
                  style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 18px', fontSize: '13px', position: 'relative' }}
                >
                  <Mail size={16} />
                  <span>Messages du Formulaire Contact ({contactMessages.length})</span>
                  {contactUnreadCount > 0 && (
                    <span style={{
                      background: 'var(--red-primary)',
                      color: '#fff',
                      fontSize: '11px',
                      fontWeight: '800',
                      padding: '2px 7px',
                      borderRadius: '10px',
                      marginLeft: '4px'
                    }}>
                      {contactUnreadCount} nouveau{contactUnreadCount > 1 ? 'x' : ''}
                    </span>
                  )}
                </button>
              </div>

              {/* SOUS-VUE 1 : CHAT DIRECT EN TEMPS RÉEL */}
              {msgSubTab === 'chat' && (() => {
                const filteredConversations = conversations.filter(conv => {
                  const q = chatSearchQuery.trim().toLowerCase();
                  const matchesSearch = !q ||
                    (conv.user?.gamertag || '').toLowerCase().includes(q) ||
                    (conv.user?.favoriteGame || '').toLowerCase().includes(q) ||
                    (conv.user?.email || '').toLowerCase().includes(q);

                  if (!matchesSearch) return false;
                  if (chatFilterRole === 'player') return conv.user?.role === 'player' || conv.isPlayer;
                  if (chatFilterRole === 'user') return conv.user?.role !== 'player' && !conv.isPlayer;
                  return true;
                });

                const recruitedPlayersCount = conversations.filter(c => c.user?.role === 'player' || c.isPlayer).length;

                return (
                  <div className="chat-container">
                    {/* Colonne de gauche : Utilisateurs / Joueurs */}
                    <div className="chat-user-list">
                      <div className="chat-user-header">
                        <div className="chat-user-title">
                          <span>Membres & Joueurs</span>
                          <span style={{
                            fontSize: '11px',
                            color: '#94a3b8',
                            background: '#121624',
                            border: '1px solid #1f273b',
                            padding: '2px 8px',
                            borderRadius: '10px'
                          }}>
                            {filteredConversations.length}
                          </span>
                        </div>

                        {/* Barre de recherche */}
                        <input
                          type="text"
                          className="chat-search-input"
                          placeholder="Rechercher un joueur, jeu..."
                          value={chatSearchQuery}
                          onChange={(e) => setChatSearchQuery(e.target.value)}
                        />

                        {/* Filtres rapides */}
                        <div className="chat-filter-bar">
                          <button
                            type="button"
                            className={`chat-filter-chip ${chatFilterRole === 'all' ? 'active' : ''}`}
                            onClick={() => setChatFilterRole('all')}
                          >
                            Tous ({conversations.length})
                          </button>
                          <button
                            type="button"
                            className={`chat-filter-chip ${chatFilterRole === 'player' ? 'active' : ''}`}
                            onClick={() => setChatFilterRole('player')}
                          >
                             Joueurs ({recruitedPlayersCount})
                          </button>
                          <button
                            type="button"
                            className={`chat-filter-chip ${chatFilterRole === 'user' ? 'active' : ''}`}
                            onClick={() => setChatFilterRole('user')}
                          >
                             Membres ({conversations.length - recruitedPlayersCount})
                          </button>
                        </div>
                      </div>

                      <div className="chat-players-scroll wp-scrollbar">
                        {filteredConversations.length === 0 ? (
                          <div style={{ padding: '30px 20px', color: '#64748b', fontSize: '13px', textAlign: 'center' }}>
                            Aucun joueur ou membre correspondant trouvé.
                          </div>
                        ) : (
                          filteredConversations.map(conv => {
                            const isPlayer = conv.user.role === 'player' || conv.isPlayer;
                            const isSelected = selectedUser?._id === conv.user._id;

                            return (
                              <div
                                key={conv.user._id}
                                className={`chat-user-item ${isSelected ? 'active' : ''}`}
                                onClick={() => setSelectedUser(conv.user)}
                              >
                                <div style={{ position: 'relative' }}>
                                  <img
                                    src={conv.user.avatar || 'https://images.unsplash.com/photo-1566492031773-4f4e44671857?auto=format&fit=crop&w=150&q=80'}
                                    alt=""
                                    style={{
                                      width: '38px',
                                      height: '38px',
                                      borderRadius: '50%',
                                      objectFit: 'cover',
                                      border: isPlayer ? '2px solid #e60000' : '1px solid #232b3e'
                                    }}
                                  />
                                  {isPlayer && (
                                    <span style={{
                                      position: 'absolute',
                                      bottom: '-2px',
                                      right: '-2px',
                                      width: '10px',
                                      height: '10px',
                                      borderRadius: '50%',
                                      background: '#10b981',
                                      border: '2px solid #080a10'
                                    }} />
                                  )}
                                </div>

                                <div style={{ flex: 1, minWidth: 0 }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2px' }}>
                                    <span style={{
                                      fontWeight: '700',
                                      fontSize: '13px',
                                      color: '#fff',
                                      whiteSpace: 'nowrap',
                                      overflow: 'hidden',
                                      textOverflow: 'ellipsis',
                                      maxWidth: '140px'
                                    }}>
                                      {conv.user.gamertag}
                                    </span>
                                    {conv.unreadCount > 0 && (
                                      <span style={{
                                        background: 'var(--red-primary)',
                                        color: '#fff',
                                        borderRadius: '10px',
                                        padding: '1px 6px',
                                        fontSize: '10px',
                                        fontWeight: '800'
                                      }}>
                                        {conv.unreadCount}
                                      </span>
                                    )}
                                  </div>

                                  {/* Badges rôle & jeu */}
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '3px' }}>
                                    {isPlayer ? (
                                      <span style={{
                                        background: 'rgba(230, 0, 0, 0.2)',
                                        color: '#ff4d4d',
                                        border: '1px solid rgba(230, 0, 0, 0.4)',
                                        borderRadius: '4px',
                                        fontSize: '9px',
                                        padding: '1px 5px',
                                        fontWeight: '800',
                                        letterSpacing: '0.4px'
                                      }}>
                                        JOUEUR {conv.user.favoriteGame ? `• ${conv.user.favoriteGame}` : ''}
                                      </span>
                                    ) : (
                                      <span style={{
                                        background: 'rgba(148, 163, 184, 0.12)',
                                        color: '#94a3b8',
                                        borderRadius: '4px',
                                        fontSize: '9px',
                                        padding: '1px 5px',
                                        fontWeight: '600'
                                      }}>
                                        {conv.user.role || 'Membre'}
                                      </span>
                                    )}
                                  </div>

                                  <div style={{ fontSize: '12px', color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                    {conv.lastMessage?.content || (isPlayer ? ' Joueur recruté dans la meute' : 'Aucun message')}
                                  </div>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>

                    {/* Colonne de droite : Fenêtre de discussion */}
                    <div className="chat-window">
                      <div className="chat-window-header">
                        {selectedUser ? (
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                              <img
                                src={selectedUser.avatar || 'https://images.unsplash.com/photo-1566492031773-4f4e44671857?auto=format&fit=crop&w=150&q=80'}
                                alt=""
                                style={{ width: '40px', height: '40px', borderRadius: '50%', objectFit: 'cover', border: '1px solid var(--red-primary)' }}
                              />
                              <div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                  <span style={{ fontWeight: '800', color: '#fff', fontSize: '15px' }}>
                                    Discussion avec {selectedUser.gamertag}
                                  </span>
                                  {selectedUser.role === 'player' && (
                                    <span style={{
                                      background: 'rgba(230, 0, 0, 0.2)',
                                      color: '#ff4d4d',
                                      border: '1px solid rgba(230, 0, 0, 0.4)',
                                      borderRadius: '4px',
                                      fontSize: '10px',
                                      padding: '1px 6px',
                                      fontWeight: '800'
                                    }}>
                                      JOUEUR OFFICIEL
                                    </span>
                                  )}
                                </div>
                                <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                                  {selectedUser.email} {selectedUser.favoriteGame ? `• Jeu : ${selectedUser.favoriteGame}` : ''}
                                </div>
                              </div>
                            </div>

                            <div style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px',
                              fontSize: '12px',
                              color: '#10b981',
                              fontWeight: '700',
                              background: 'rgba(16, 185, 129, 0.1)',
                              border: '1px solid rgba(16, 185, 129, 0.3)',
                              padding: '4px 10px',
                              borderRadius: '12px'
                            }}>
                              <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#10b981', boxShadow: '0 0 6px #10b981' }} />
                              Messagerie Active
                            </div>
                          </div>
                        ) : (
                          <span style={{ color: '#94a3b8' }}>Sélectionnez un joueur pour discuter</span>
                        )}
                      </div>

                      <div className="chat-messages-scroll wp-scrollbar" ref={chatScrollRef}>
                        {chatMessages.length === 0 ? (
                          <div className="dash-empty-state" style={{ marginTop: 'auto', marginBottom: 'auto' }}>
                            <WolfLogo size={40} />
                            <div style={{ marginTop: '12px', fontWeight: '800', color: '#fff', fontSize: '15px' }}>
                              Aucun message échangé pour le moment.
                            </div>
                            <div style={{ marginTop: '6px', fontSize: '13px', color: '#94a3b8' }}>
                              Envoyez un message pour démarrer la discussion officielle avec {selectedUser?.gamertag} ! 
                            </div>
                          </div>
                        ) : (
                          chatMessages.map(msg => {
                            const isMine = (msg.sender?._id || msg.sender) !== (selectedUser?._id || selectedUser);
                            return (
                              <div key={msg._id} className={`chat-bubble ${isMine ? 'mine' : 'theirs'}`}>
                                <div className="chat-bubble-name">
                                  {isMine ? 'Admin Staff (Moi)' : (msg.sender?.gamertag || selectedUser?.gamertag || 'Joueur')}
                                </div>

                                {/* Affichage Média / Vocal */}
                                {msg.mediaUrl && (
                                  <div style={{ marginTop: '6px', marginBottom: msg.content ? '6px' : '0' }}>
                                    {msg.mediaType === 'audio' ? (
                                      <div style={{
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: '4px',
                                        background: isMine ? 'rgba(0, 0, 0, 0.25)' : 'rgba(255, 255, 255, 0.05)',
                                        padding: '8px 12px',
                                        borderRadius: '8px',
                                        border: '1px solid rgba(255, 255, 255, 0.1)'
                                      }}>
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '11px', color: isMine ? '#ffd4d4' : '#94a3b8' }}>
                                          <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                                            <Mic size={13} /> Message vocal
                                          </span>
                                          {msg.mediaDuration ? <span>{Math.round(msg.mediaDuration)}s</span> : null}
                                        </div>
                                        <audio
                                          controls
                                          src={msg.mediaUrl.startsWith('http') ? msg.mediaUrl : (import.meta.env.VITE_SERVER_URL || '') + msg.mediaUrl}
                                          style={{ width: '100%', minWidth: '200px', height: '32px' }}
                                        />
                                      </div>
                                    ) : msg.mediaType === 'video' ? (
                                      <div style={{ borderRadius: '8px', overflow: 'hidden', border: '1px solid rgba(255, 255, 255, 0.1)' }}>
                                        <video
                                          controls
                                          src={msg.mediaUrl.startsWith('http') ? msg.mediaUrl : (import.meta.env.VITE_SERVER_URL || '') + msg.mediaUrl}
                                          style={{ maxWidth: '100%', maxHeight: '280px', display: 'block', borderRadius: '8px' }}
                                        />
                                      </div>
                                    ) : (
                                      <div style={{ borderRadius: '8px', overflow: 'hidden', border: '1px solid rgba(255, 255, 255, 0.1)' }}>
                                        <a
                                          href={msg.mediaUrl.startsWith('http') ? msg.mediaUrl : (import.meta.env.VITE_SERVER_URL || '') + msg.mediaUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                        >
                                          <img
                                            src={msg.mediaUrl.startsWith('http') ? msg.mediaUrl : (import.meta.env.VITE_SERVER_URL || '') + msg.mediaUrl}
                                            alt="Pièce jointe"
                                            style={{ maxWidth: '100%', maxHeight: '260px', objectFit: 'cover', display: 'block', borderRadius: '8px', cursor: 'pointer' }}
                                          />
                                        </a>
                                      </div>
                                    )}
                                  </div>
                                )}

                                {msg.content && <div className="chat-bubble-content">{msg.content}</div>}

                                <div className="chat-bubble-time">
                                  {new Date(msg.createdAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>

                      {/* Prévisualisation média avant envoi admin */}
                      {adminSelectedFile && (
                        <div className="chat-media-preview-bar">
                          <div className="chat-media-preview-content">
                            {adminFileType === 'image' && adminFilePreview ? (
                              <img src={adminFilePreview} alt="Aperçu" className="chat-media-thumb" />
                            ) : (
                              <div style={{ width: '42px', height: '42px', borderRadius: '6px', background: 'rgba(230,0,0,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ff4d4d', border: '1px solid var(--red-primary)' }}>
                                <Film size={20} />
                              </div>
                            )}
                            <div style={{ fontSize: '12px', color: '#cbd5e1' }}>
                              <div style={{ fontWeight: '700' }}>{adminSelectedFile.name}</div>
                              <div style={{ fontSize: '10px', color: '#64748b' }}>
                                {(adminSelectedFile.size / (1024 * 1024)).toFixed(2)} Mo • Prêt à envoyer
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={handleClearAdminSelectedFile}
                            className="chat-media-remove-btn"
                            title="Retirer le fichier"
                          >
                            <X size={18} />
                          </button>
                        </div>
                      )}

                      {selectedUser && (
                        <form className="chat-input-bar" onSubmit={handleSendMessage}>
                          <input
                            type="file"
                            ref={adminFileInputRef}
                            onChange={handleAdminFileSelect}
                            accept="image/*,video/*"
                            style={{ display: 'none' }}
                          />

                          {isAdminRecording ? (
                            <div className="chat-recording-bar">
                              <div className="chat-recording-indicator">
                                <span className="chat-recording-pulse" />
                                <span>Enregistrement vocal admin en cours... ({adminRecordingDuration}s)</span>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <button
                                  type="button"
                                  onClick={handleCancelAdminVoiceRecording}
                                  className="chat-action-btn"
                                  title="Annuler le vocal"
                                  style={{ color: '#ef4444', borderColor: '#ef4444' }}
                                >
                                  <Trash2 size={16} />
                                </button>
                                <button
                                  type="button"
                                  onClick={handleFinishAndSendAdminVoice}
                                  className="chat-send-btn"
                                  title="Envoyer le message vocal"
                                >
                                  <Send size={16} />
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => adminFileInputRef.current?.click()}
                                className={`chat-action-btn ${adminSelectedFile ? 'active' : ''}`}
                                title="Joindre une photo ou vidéo"
                                disabled={sendingMsg}
                              >
                                <Paperclip size={18} />
                              </button>

                              <input
                                type="text"
                                className="chat-input-field"
                                placeholder={`Écrire un message officiel à ${selectedUser.gamertag}...`}
                                value={chatInput}
                                onChange={(e) => setChatInput(e.target.value)}
                                disabled={sendingMsg}
                              />

                              <button
                                type="button"
                                onClick={handleStartAdminVoiceRecording}
                                className="chat-action-btn"
                                title="Enregistrer un message vocal"
                                disabled={sendingMsg}
                              >
                                <Mic size={18} />
                              </button>

                              <button
                                type="submit"
                                className="chat-send-btn"
                                disabled={sendingMsg || (!chatInput.trim() && !adminSelectedFile)}
                                title="Envoyer"
                              >
                                <Send size={18} />
                              </button>
                            </>
                          )}
                        </form>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* SOUS-VUE 2 : MESSAGES REÇUS DU FORMULAIRE DE CONTACT */}
              {msgSubTab === 'contact' && (
                <div className="dash-card">
                  <div className="dash-card-header">
                    <div>
                      <span className="dash-card-title">Messages du Formulaire de Contact ({contactMessages.length})</span>
                      <div style={{ fontSize: '12px', color: '#64748b' }}>
                        Messages envoyés depuis la page Contact par les visiteurs, partenaires et membres.
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '13px', color: '#94a3b8' }}>
                        Non lus : <strong style={{ color: 'var(--red-primary)' }}>{contactUnreadCount}</strong>
                      </span>
                    </div>
                  </div>

                  <div className="dash-list-col">
                    {contactMessages.length === 0 ? (
                      <div className="dash-empty-state" style={{ padding: '40px 20px' }}>
                        <Mail size={36} color="#64748b" style={{ margin: '0 auto 12px' }} />
                        <div style={{ fontWeight: '700', color: '#fff' }}>Aucun message de contact pour l'instant</div>
                        <div style={{ fontSize: '13px', color: '#64748b', marginTop: '4px' }}>
                          Tous les messages envoyés depuis la page <strong>/contact</strong> apparaîtront ici avec possibilité de répondre par email en un clic.
                        </div>
                      </div>
                    ) : (
                      contactMessages.map((msg) => {
                        const isUnread = msg.status === 'unread';
                        const isReplied = msg.status === 'replied';

                        return (
                          <div 
                            key={msg._id} 
                            className="dash-list-item-row"
                            style={{
                              alignItems: 'flex-start',
                              background: isUnread ? 'rgba(230,0,0,0.04)' : undefined,
                              borderLeft: isUnread ? '3px solid var(--red-primary)' : '3px solid transparent'
                            }}
                          >
                            <div className="dash-item-left" style={{ alignItems: 'flex-start', flex: 1 }}>
                              <div style={{
                                width: '40px',
                                height: '40px',
                                borderRadius: '8px',
                                background: isUnread ? 'rgba(230,0,0,0.15)' : '#161b28',
                                color: isUnread ? 'var(--red-primary)' : '#64748b',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                marginTop: '2px',
                                flexShrink: 0
                              }}>
                                <Mail size={18} />
                              </div>

                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                                  <span className="dash-item-title" style={{ fontSize: '15px' }}>
                                    {msg.name}
                                  </span>
                                  <span style={{ fontSize: '13px', color: '#38bdf8' }}>
                                    &lt;{msg.email}&gt;
                                  </span>
                                  <span style={{
                                    fontSize: '10px',
                                    fontWeight: '800',
                                    padding: '2px 7px',
                                    borderRadius: '4px',
                                    background: isReplied ? 'rgba(74, 222, 128, 0.15)' : isUnread ? 'rgba(230,0,0,0.15)' : 'rgba(100,116,139,0.15)',
                                    color: isReplied ? '#4ade80' : isUnread ? '#ff6666' : '#94a3b8',
                                    border: `1px solid ${isReplied ? '#4ade80' : isUnread ? 'var(--red-primary)' : '#475569'}`
                                  }}>
                                    {isReplied ? 'RÉPONDU ' : isUnread ? 'NOUVEAU NON LU' : 'LU'}
                                  </span>
                                </div>

                                <div style={{ fontSize: '13px', fontWeight: '700', color: '#fff', marginTop: '4px' }}>
                                  Sujet : {msg.subject}
                                </div>

                                <div style={{
                                  fontSize: '13px',
                                  color: '#cbd5e1',
                                  background: '#090d16',
                                  border: '1px solid #1a2234',
                                  padding: '12px 14px',
                                  borderRadius: '8px',
                                  marginTop: '8px',
                                  lineHeight: '1.5',
                                  whiteSpace: 'pre-wrap'
                                }}>
                                  {msg.message}
                                </div>

                                <div style={{ fontSize: '11px', color: '#64748b', marginTop: '6px' }}>
                                  Reçu le : {new Date(msg.createdAt).toLocaleString('fr-FR')}
                                </div>
                              </div>
                            </div>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'flex-end', flexShrink: 0, marginLeft: '16px' }}>
                              <button
                                type="button"
                                className="btn-dash-approve"
                                style={{ padding: '6px 14px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}
                                title="Répondre par email au contact"
                                onClick={() => {
                                  setSelectedContact(msg);
                                  setShowReplyModal(true);
                                }}
                              >
                                <Reply size={14} /> Répondre par Email
                              </button>

                              <button
                                type="button"
                                className="btn-dash-approve"
                                style={{ padding: '6px 14px', fontSize: '12px', background: 'rgba(56, 189, 248, 0.15)', border: '1px solid #38bdf8', color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '6px' }}
                                title="Discuter sur le chat ou par email"
                                onClick={() => handleStartChatWithContactSender(msg)}
                              >
                                <MessageSquare size={14} /> Ouvrir Chat
                              </button>

                              <button
                                type="button"
                                className="dash-subtab-btn"
                                style={{ padding: '4px 10px', fontSize: '11px' }}
                                onClick={() => handleToggleContactStatus(msg._id, msg.status)}
                              >
                                {isUnread ? 'Marquer comme lu' : 'Marquer comme non lu'}
                              </button>

                              <button
                                type="button"
                                className="dash-more-btn"
                                style={{ padding: '4px 8px' }}
                                title="Supprimer ce message"
                                onClick={() => handleDeleteContact(msg._id)}
                              >
                                <Trash2 size={15} color="#ff4d4d" />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* SOUS-VUE 3 : CANDIDATURES RECRUTEMENT REÇUES */}
              {msgSubTab === 'candidatures' && (
                <div className="dash-card">
                  <div className="dash-card-header">
                    <div>
                      <span className="dash-card-title">Candidatures & Demandes de Recrutement ({recruitmentList.length})</span>
                      <div style={{ fontSize: '12px', color: '#64748b' }}>
                        Postulants ayant rempli le formulaire « Rejoindre la Meute » depuis la page Contact / Recrutement.
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '13px', color: '#94a3b8' }}>
                        En attente : <strong style={{ color: 'var(--red-primary)' }}>{pendingAppsCount}</strong>
                      </span>
                    </div>
                  </div>

                  <div className="dash-list-col">
                    {recruitmentList.length === 0 ? (
                      <div className="dash-empty-state" style={{ padding: '40px 20px' }}>
                        <Users size={36} color="#64748b" style={{ margin: '0 auto 12px' }} />
                        <div style={{ fontWeight: '700', color: '#fff' }}>Aucune candidature pour le moment</div>
                        <div style={{ fontSize: '13px', color: '#64748b', marginTop: '4px' }}>
                          Les joueurs postulant sur <strong>/contact</strong> ou <strong>/recrutement</strong> apparaîtront ici avec tous leurs détails.
                        </div>
                      </div>
                    ) : (
                      recruitmentList.map((app) => {
                        const isPending = app.status === 'pending';
                        const isAccepted = app.status === 'accepted';
                        const isRejected = app.status === 'rejected';

                        return (
                          <div
                            key={app._id}
                            className="dash-list-item-row"
                            style={{
                              alignItems: 'flex-start',
                              background: isPending ? 'rgba(230,0,0,0.04)' : undefined,
                              borderLeft: isPending ? '3px solid var(--red-primary)' : isAccepted ? '3px solid #22c55e' : '3px solid #64748b'
                            }}
                          >
                            <div className="dash-item-left" style={{ alignItems: 'flex-start', flex: 1 }}>
                              <div style={{
                                width: '42px',
                                height: '42px',
                                borderRadius: '8px',
                                background: isPending ? 'rgba(230,0,0,0.15)' : '#161b28',
                                color: isPending ? 'var(--red-primary)' : isAccepted ? '#4ade80' : '#64748b',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                marginTop: '2px',
                                flexShrink: 0,
                                fontWeight: '800',
                                fontSize: '14px'
                              }}>
                                {app.gamertag?.slice(0, 2).toUpperCase()}
                              </div>

                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                                  <span className="dash-item-title" style={{ fontSize: '16px' }}>
                                    {app.gamertag}
                                  </span>
                                  <span style={{ fontSize: '13px', color: '#38bdf8', fontWeight: '700' }}>
                                     {app.game}
                                  </span>
                                  <span style={{
                                    fontSize: '10px',
                                    fontWeight: '800',
                                    padding: '2px 7px',
                                    borderRadius: '4px',
                                    background: isAccepted ? 'rgba(74, 222, 128, 0.15)' : isRejected ? 'rgba(239, 68, 68, 0.15)' : 'rgba(251, 191, 36, 0.15)',
                                    color: isAccepted ? '#4ade80' : isRejected ? '#f87171' : '#fbbf24',
                                    border: `1px solid ${isAccepted ? '#4ade80' : isRejected ? '#f87171' : '#fbbf24'}`
                                  }}>
                                    {isAccepted ? 'ACCEPTÉ AU ROSTER ' : isRejected ? 'REFUSÉ' : 'NOUVELLE CANDIDATURE (EN ATTENTE)'}
                                  </span>
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '6px', fontSize: '12px', color: '#94a3b8', marginTop: '6px' }}>
                                  <div> <strong>Email :</strong> {app.email}</div>
                                  <div> <strong>Discord :</strong> {app.discordTag || '-'}</div>
                                  <div> <strong>Rang :</strong> {app.rank}</div>
                                  <div> <strong>Rôle visé :</strong> {app.rolePreference || app.role || 'Flexible'}</div>
                                  <div> <strong>Âge :</strong> {app.age} ans</div>
                                  <div> <strong>Reçu le :</strong> {new Date(app.createdAt).toLocaleString('fr-FR')}</div>
                                </div>

                                <div style={{
                                  fontSize: '13px',
                                  color: '#cbd5e1',
                                  background: '#090d16',
                                  border: '1px solid #1a2234',
                                  padding: '12px 14px',
                                  borderRadius: '8px',
                                  marginTop: '10px',
                                  lineHeight: '1.5'
                                }}>
                                  <div style={{ fontSize: '11px', color: '#64748b', fontWeight: '700', textTransform: 'uppercase', marginBottom: '4px' }}>
                                    Expérience compétitive & Motivation :
                                  </div>
                                  {app.experience}
                                </div>
                              </div>
                            </div>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'flex-end', flexShrink: 0, marginLeft: '16px' }}>
                              {app.status !== 'accepted' && (
                                <button
                                  type="button"
                                  className="btn-dash-approve"
                                  style={{ padding: '8px 16px', fontSize: '13px', fontWeight: '800' }}
                                  onClick={() => handleUpdateAppStatus(app._id, 'accepted')}
                                >
                                   Accepter le Joueur
                                </button>
                              )}

                              <button
                                type="button"
                                className="btn-dash-approve"
                                style={{ padding: '6px 14px', fontSize: '12px', background: 'rgba(56, 189, 248, 0.15)', border: '1px solid #38bdf8', color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '6px' }}
                                title="Discuter directement avec le candidat"
                                onClick={() => handleStartChatWithCandidate(app)}
                              >
                                <MessageSquare size={14} /> Discuter
                              </button>

                              {app.status !== 'rejected' && (
                                <button
                                  type="button"
                                  className="btn-dash-reject"
                                  style={{ padding: '6px 14px', fontSize: '12px' }}
                                  onClick={() => handleUpdateAppStatus(app._id, 'rejected')}
                                >
                                  Refuser
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB RECRUTEMENT & TESTS: ESPACE INDEPENDANT DEDIE */}
          {activeNav === 'Recrutement & Tests' && (() => {
            const allRecruitmentGames = Array.from(
              new Set([
                ...gamesList.map((g) => g.name),
                ...recruitmentList.map((a) => a.game)
              ].filter(Boolean))
            );

            const filteredRecruitmentList = recruitmentList.filter((app) => {
              if (recruitmentStatusFilter !== 'all' && app.status !== recruitmentStatusFilter) return false;
              if (
                recruitmentGameFilter !== 'all' &&
                (app.game || '').toLowerCase() !== recruitmentGameFilter.toLowerCase()
              ) {
                return false;
              }
              if (recruitmentSearchQuery.trim()) {
                const q = recruitmentSearchQuery.toLowerCase();
                const matchG = (app.gamertag || '').toLowerCase().includes(q);
                const matchE = (app.email || '').toLowerCase().includes(q);
                const matchD = (app.discordTag || '').toLowerCase().includes(q);
                const matchR = (app.rank || '').toLowerCase().includes(q);
                const matchGame = (app.game || '').toLowerCase().includes(q);
                if (!matchG && !matchE && !matchD && !matchR && !matchGame) return false;
              }
              return true;
            });

            const totalApps = recruitmentList.length;
            const pendingApps = recruitmentList.filter((a) => a.status === 'pending').length;
            const scheduledApps = recruitmentList.filter((a) => a.status === 'test_scheduled').length;
            const acceptedApps = recruitmentList.filter((a) => a.status === 'accepted').length;
            const rejectedApps = recruitmentList.filter((a) => a.status === 'rejected').length;

            return (
              <div className="dash-card">
                {/* Header Espace Recrutement */}
                <div className="dash-card-header" style={{ flexWrap: 'wrap', gap: '14px', alignItems: 'center' }}>
                  <div>
                    <h2 className="dash-card-title" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <UserCheck size={24} color="var(--red-primary)" />
                      <span>Espace Recrutement & Tests de Sélection ({totalApps})</span>
                    </h2>
                    <div style={{ color: '#94a3b8', fontSize: '13px', marginTop: '4px', maxWidth: '750px', lineHeight: 1.5 }}>
                      Gérez les candidatures reçues, fixez la date et l'heure du test pratique avec envoi automatique de convocation par email au joueur, et validez l'admission officielle au sein du roster Dark Wolf Team.
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="dash-more-btn"
                      onClick={fetchAllData}
                      style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', fontSize: '12px' }}
                      title="Actualiser les candidatures"
                    >
                      <RefreshCw size={14} /> Actualiser
                    </button>
                    <a
                      href="/recrutement"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-dash-approve"
                      style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', fontSize: '12px', background: 'rgba(56, 189, 248, 0.15)', border: '1px solid #38bdf8', color: '#38bdf8', textDecoration: 'none' }}
                    >
                      <ExternalLink size={14} /> Voir Formulaire Public
                    </a>
                  </div>
                </div>

                {/* 5 Stats Cards Grid */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px', margin: '20px 0' }}>
                  <div
                    onClick={() => setRecruitmentStatusFilter('all')}
                    style={{
                      background: recruitmentStatusFilter === 'all' ? 'linear-gradient(135deg, rgba(255,255,255,0.08), rgba(10,14,24,0.9))' : '#0a0d14',
                      border: recruitmentStatusFilter === 'all' ? '1px solid rgba(255,255,255,0.4)' : '1px solid #1a2336',
                      borderRadius: '8px',
                      padding: '14px',
                      cursor: 'pointer',
                      transition: 'all 0.2s'
                    }}
                  >
                    <div style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase', fontWeight: '700' }}>Total Dossiers</div>
                    <div style={{ fontSize: '24px', fontWeight: '900', color: '#ffffff', marginTop: '4px' }}>{totalApps}</div>
                  </div>

                  <div
                    onClick={() => setRecruitmentStatusFilter('pending')}
                    style={{
                      background: recruitmentStatusFilter === 'pending' ? 'linear-gradient(135deg, rgba(251,191,36,0.15), rgba(10,14,24,0.9))' : '#0a0d14',
                      border: recruitmentStatusFilter === 'pending' ? '1px solid #fbbf24' : '1px solid #1a2336',
                      borderRadius: '8px',
                      padding: '14px',
                      cursor: 'pointer',
                      transition: 'all 0.2s'
                    }}
                  >
                    <div style={{ fontSize: '11px', color: '#fbbf24', textTransform: 'uppercase', fontWeight: '700' }}>En Attente d'Examen</div>
                    <div style={{ fontSize: '24px', fontWeight: '900', color: '#fbbf24', marginTop: '4px' }}>{pendingApps}</div>
                  </div>

                  <div
                    onClick={() => setRecruitmentStatusFilter('test_scheduled')}
                    style={{
                      background: recruitmentStatusFilter === 'test_scheduled' ? 'linear-gradient(135deg, rgba(56,189,248,0.15), rgba(10,14,24,0.9))' : '#0a0d14',
                      border: recruitmentStatusFilter === 'test_scheduled' ? '1px solid #38bdf8' : '1px solid #1a2336',
                      borderRadius: '8px',
                      padding: '14px',
                      cursor: 'pointer',
                      transition: 'all 0.2s'
                    }}
                  >
                    <div style={{ fontSize: '11px', color: '#38bdf8', textTransform: 'uppercase', fontWeight: '700' }}>Tests Programmés</div>
                    <div style={{ fontSize: '24px', fontWeight: '900', color: '#38bdf8', marginTop: '4px' }}>{scheduledApps}</div>
                  </div>

                  <div
                    onClick={() => setRecruitmentStatusFilter('accepted')}
                    style={{
                      background: recruitmentStatusFilter === 'accepted' ? 'linear-gradient(135deg, rgba(74,222,128,0.15), rgba(10,14,24,0.9))' : '#0a0d14',
                      border: recruitmentStatusFilter === 'accepted' ? '1px solid #4ade80' : '1px solid #1a2336',
                      borderRadius: '8px',
                      padding: '14px',
                      cursor: 'pointer',
                      transition: 'all 0.2s'
                    }}
                  >
                    <div style={{ fontSize: '11px', color: '#4ade80', textTransform: 'uppercase', fontWeight: '700' }}>Admis au Roster</div>
                    <div style={{ fontSize: '24px', fontWeight: '900', color: '#4ade80', marginTop: '4px' }}>{acceptedApps}</div>
                  </div>

                  <div
                    onClick={() => setRecruitmentStatusFilter('rejected')}
                    style={{
                      background: recruitmentStatusFilter === 'rejected' ? 'linear-gradient(135deg, rgba(239,68,68,0.15), rgba(10,14,24,0.9))' : '#0a0d14',
                      border: recruitmentStatusFilter === 'rejected' ? '1px solid #f87171' : '1px solid #1a2336',
                      borderRadius: '8px',
                      padding: '14px',
                      cursor: 'pointer',
                      transition: 'all 0.2s'
                    }}
                  >
                    <div style={{ fontSize: '11px', color: '#f87171', textTransform: 'uppercase', fontWeight: '700' }}>Refusés</div>
                    <div style={{ fontSize: '24px', fontWeight: '900', color: '#f87171', marginTop: '4px' }}>{rejectedApps}</div>
                  </div>
                </div>

                {/* Toolbar Filtres & Recherche */}
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '12px',
                  background: '#090d16',
                  border: '1px solid #1e293b',
                  borderRadius: '8px',
                  padding: '12px 16px',
                  marginBottom: '20px'
                }}>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    {[
                      { key: 'all', label: 'Toutes' },
                      { key: 'pending', label: 'En attente' },
                      { key: 'test_scheduled', label: 'Tests fixés' },
                      { key: 'accepted', label: 'Admis' },
                      { key: 'rejected', label: 'Refusés' },
                    ].map((tab) => (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setRecruitmentStatusFilter(tab.key)}
                        style={{
                          background: recruitmentStatusFilter === tab.key ? 'var(--red-primary)' : 'rgba(255,255,255,0.05)',
                          border: recruitmentStatusFilter === tab.key ? '1px solid #ff3333' : '1px solid rgba(255,255,255,0.1)',
                          color: '#fff',
                          padding: '6px 14px',
                          borderRadius: '4px',
                          fontSize: '12px',
                          fontWeight: '700',
                          cursor: 'pointer'
                        }}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Gamepad2 size={16} color="#94a3b8" />
                      <select
                        className="dash-form-select"
                        style={{ padding: '6px 10px', fontSize: '12px', width: 'auto', minWidth: '140px' }}
                        value={recruitmentGameFilter}
                        onChange={(e) => setRecruitmentGameFilter(e.target.value)}
                      >
                        <option value="all">Tous les jeux</option>
                        {allRecruitmentGames.map((g) => (
                          <option key={g} value={g}>{g}</option>
                        ))}
                      </select>
                    </div>

                    <div style={{ position: 'relative', width: '220px' }}>
                      <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                      <input
                        type="text"
                        placeholder="Rechercher..."
                        value={recruitmentSearchQuery}
                        onChange={(e) => setRecruitmentSearchQuery(e.target.value)}
                        className="dash-form-input"
                        style={{ padding: '6px 10px 6px 30px', fontSize: '12px', width: '100%' }}
                      />
                    </div>
                  </div>
                </div>

                {/* Liste des Candidatures */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  {filteredRecruitmentList.length === 0 ? (
                    <div className="dash-empty-state" style={{ padding: '40px 20px', textAlign: 'center' }}>
                      Aucune candidature ne correspond aux critères sélectionnés.
                    </div>
                  ) : (
                    filteredRecruitmentList.map((app) => (
                      <div
                        key={app._id}
                        style={{
                          background: 'linear-gradient(145deg, #0d1220 0%, #080b12 100%)',
                          border: app.status === 'test_scheduled'
                            ? '1px solid rgba(56, 189, 248, 0.4)'
                            : app.status === 'accepted'
                            ? '1px solid rgba(74, 222, 128, 0.4)'
                            : '1px solid #1a2336',
                          borderRadius: '8px',
                          padding: '18px 20px',
                          boxShadow: '0 6px 18px rgba(0, 0, 0, 0.4)'
                        }}
                      >
                        {/* Top Line: Gamertag, Game, Status, Date */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', borderBottom: '1px solid rgba(255,255,255,0.06)', paddingBottom: '12px', marginBottom: '14px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                            <div style={{
                              width: '40px',
                              height: '40px',
                              borderRadius: '8px',
                              background: '#151d2e',
                              border: '1px solid rgba(255,255,255,0.1)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              color: '#fff',
                              fontSize: '14px',
                              fontWeight: '800'
                            }}>
                              {app.gamertag?.slice(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                <span style={{ color: '#fff', fontSize: '18px', fontWeight: '800' }}>{app.gamertag}</span>
                                <span style={{
                                  background: 'rgba(230, 0, 0, 0.2)',
                                  border: '1px solid var(--red-primary)',
                                  color: '#ff6666',
                                  fontSize: '11px',
                                  fontWeight: '800',
                                  padding: '2px 8px',
                                  borderRadius: '4px'
                                }}>
                                  {app.game}
                                </span>
                                <span style={{
                                  background: 'rgba(255, 255, 255, 0.08)',
                                  color: '#cbd5e1',
                                  fontSize: '11px',
                                  fontWeight: '700',
                                  padding: '2px 8px',
                                  borderRadius: '4px'
                                }}>
                                  Rang: {app.rank}
                                </span>
                              </div>
                              <div style={{ color: '#64748b', fontSize: '12px', marginTop: '2px' }}>
                                Rôle souhaité : <strong style={{ color: '#94a3b8' }}>{app.rolePreference || 'Flexible'}</strong> • Âge : <strong style={{ color: '#94a3b8' }}>{app.age} ans</strong>
                              </div>
                            </div>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <span style={{
                              fontSize: '11px',
                              fontWeight: '800',
                              padding: '3px 10px',
                              borderRadius: '4px',
                              background: app.status === 'accepted' ? 'rgba(74, 222, 128, 0.15)' : app.status === 'test_scheduled' ? 'rgba(56, 189, 248, 0.15)' : app.status === 'rejected' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(251, 191, 36, 0.15)',
                              color: app.status === 'accepted' ? '#4ade80' : app.status === 'test_scheduled' ? '#38bdf8' : app.status === 'rejected' ? '#f87171' : '#fbbf24',
                              border: `1px solid ${app.status === 'accepted' ? '#4ade80' : app.status === 'test_scheduled' ? '#38bdf8' : app.status === 'rejected' ? '#f87171' : '#fbbf24'}`
                            }}>
                              {app.status === 'accepted' ? 'ADMIS AU ROSTER' : app.status === 'test_scheduled' ? 'TEST PROGRAMME' : app.status === 'rejected' ? 'REFUSE' : 'EN ATTENTE D EXAMEN'}
                            </span>
                            <span style={{ fontSize: '11px', color: '#64748b' }}>
                              Déposé le {new Date(app.createdAt).toLocaleDateString('fr-FR')}
                            </span>
                          </div>
                        </div>

                        {/* Coordonnées & Liens */}
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px', marginBottom: '12px', fontSize: '12px', color: '#cbd5e1' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <Mail size={14} color="#64748b" />
                            <span>Email : <strong style={{ color: '#fff' }}>{app.email}</strong></span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <Shield size={14} color="#64748b" />
                            <span>Discord : <strong style={{ color: '#fff' }}>{app.discordTag || '-'}</strong></span>
                          </div>
                          {app.trackerUrl && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <ExternalLink size={14} color="#38bdf8" />
                              <a href={app.trackerUrl} target="_blank" rel="noopener noreferrer" style={{ color: '#38bdf8', textDecoration: 'underline' }}>
                                Profil Tracker / VOD
                              </a>
                            </div>
                          )}
                        </div>

                        {/* Expérience & Motivations */}
                        <div style={{
                          background: '#070a10',
                          border: '1px solid rgba(255,255,255,0.06)',
                          borderRadius: '6px',
                          padding: '10px 14px',
                          fontSize: '12px',
                          color: '#cbd5e1',
                          marginBottom: '14px',
                          lineHeight: 1.5
                        }}>
                          <strong style={{ color: '#94a3b8', display: 'block', marginBottom: '4px', textTransform: 'uppercase', fontSize: '10px', letterSpacing: '1px' }}>
                            Expérience & Motivations du Candidat :
                          </strong>
                          "{app.experience}"
                        </div>

                        {/* BLOC CONVOCATION TEST (SI FIXÉ) */}
                        {app.testDate && (
                          <div style={{
                            background: 'rgba(56, 189, 248, 0.08)',
                            border: '1px solid rgba(56, 189, 248, 0.35)',
                            borderRadius: '6px',
                            padding: '12px 16px',
                            marginBottom: '14px',
                            fontSize: '12px'
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', marginBottom: '6px' }}>
                              <div style={{ color: '#38bdf8', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
                                <Calendar size={16} />
                                <span>TEST FIXE LE : {new Date(app.testDate).toLocaleDateString('fr-FR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })} à {app.testTime}</span>
                              </div>
                              <span style={{ color: '#4ade80', fontSize: '11px', fontWeight: '700' }}>
                                ✓ Email officiel envoyé au candidat
                              </span>
                            </div>
                            <div style={{ color: '#cbd5e1', fontSize: '12px' }}>
                              Lieu / Salon : <strong style={{ color: '#fff' }}>{app.testLocation || 'Serveur Discord Vocal DWT'}</strong>
                            </div>
                            {app.testNotes && (
                              <div style={{ color: '#94a3b8', fontSize: '11px', marginTop: '4px' }}>
                                Consignes du staff : {app.testNotes}
                              </div>
                            )}
                          </div>
                        )}

                        {/* BLOC COMPTE JOUEUR CRÉÉ (SI ACCEPTÉ) */}
                        {app.status === 'accepted' && (
                          <div style={{
                            background: 'rgba(74, 222, 128, 0.08)',
                            border: '1px solid rgba(74, 222, 128, 0.35)',
                            borderRadius: '6px',
                            padding: '12px 16px',
                            marginBottom: '14px',
                            fontSize: '12px'
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', marginBottom: '4px' }}>
                              <div style={{ color: '#4ade80', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
                                <CheckCircle2 size={16} />
                                <span>JOUEUR OFFICIEL ADMIS AU ROSTER {app.game?.toUpperCase()}</span>
                              </div>
                              <span style={{ color: '#4ade80', fontSize: '11px', fontWeight: '700' }}>
                                ✓ Espace Joueur & Roster Activés
                              </span>
                            </div>
                            <div style={{ color: '#cbd5e1', fontSize: '12px' }}>
                              Identifiant de connexion : <strong style={{ color: '#fff' }}>{app.email}</strong>
                              {app.generatedPassword ? (
                                <span style={{ marginLeft: '14px' }}>
                                  Mot de passe généré : <code style={{ color: '#4ade80', background: '#0a1420', padding: '2px 8px', borderRadius: '4px', fontWeight: 'bold' }}>{app.generatedPassword}</code>
                                </span>
                              ) : null}
                            </div>
                          </div>
                        )}

                        {/* ACTION BUTTONS BAR */}
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px', flexWrap: 'wrap', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '12px' }}>
                          {/* Bouton Fixer la date et l'heure du test */}
                          {app.status !== 'accepted' && (
                            <button
                              type="button"
                              onClick={() => handleOpenScheduleTest(app)}
                              style={{
                                background: '#0284c7',
                                border: '1px solid #38bdf8',
                                color: '#ffffff',
                                padding: '8px 16px',
                                borderRadius: '6px',
                                fontSize: '12px',
                                fontWeight: '800',
                                textTransform: 'uppercase',
                                letterSpacing: '0.5px',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px',
                                boxShadow: '0 2px 10px rgba(2, 132, 199, 0.4)'
                              }}
                            >
                              <Calendar size={14} />
                              <span>{app.testDate ? 'Modifier le Test' : 'Fixer la date et l\'heure du test'}</span>
                            </button>
                          )}

                          {/* Bouton Valider le Test (Accepter dans la Team) */}
                          {app.status !== 'accepted' && (
                            <button
                              type="button"
                              onClick={() => handleUpdateAppStatus(app._id, 'accepted')}
                              style={{
                                background: '#16a34a',
                                border: '1px solid #22c55e',
                                color: '#ffffff',
                                padding: '8px 16px',
                                borderRadius: '6px',
                                fontSize: '12px',
                                fontWeight: '800',
                                textTransform: 'uppercase',
                                letterSpacing: '0.5px',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px',
                                boxShadow: '0 2px 10px rgba(22, 163, 74, 0.4)'
                              }}
                            >
                              <CheckCircle2 size={14} />
                              <span>Valider le Test (Accepter dans la Team)</span>
                            </button>
                          )}

                          {/* Bouton Discuter */}
                          <button
                            type="button"
                            onClick={() => handleStartChatWithCandidate(app)}
                            style={{
                              background: '#1c2438',
                              border: '1px solid #334155',
                              color: '#ffffff',
                              padding: '8px 14px',
                              borderRadius: '6px',
                              fontSize: '12px',
                              fontWeight: '700',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px'
                            }}
                          >
                            <MessageSquare size={14} />
                            <span>Discuter</span>
                          </button>

                          {/* Bouton Refuser */}
                          {app.status !== 'rejected' && (
                            <button
                              type="button"
                              onClick={() => handleUpdateAppStatus(app._id, 'rejected')}
                              style={{
                                background: 'rgba(239, 68, 68, 0.12)',
                                border: '1px solid #ef4444',
                                color: '#f87171',
                                padding: '8px 14px',
                                borderRadius: '6px',
                                fontSize: '12px',
                                fontWeight: '700',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px'
                              }}
                            >
                              <X size={14} />
                              <span>Refuser</span>
                            </button>
                          )}

                          {/* Bouton Supprimer */}
                          <button
                            type="button"
                            onClick={() => handleDeleteApplication(app._id)}
                            style={{
                              background: 'transparent',
                              border: '1px solid rgba(255,255,255,0.1)',
                              color: '#64748b',
                              padding: '8px 10px',
                              borderRadius: '6px',
                              fontSize: '12px',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center'
                            }}
                            title="Supprimer la candidature"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })()}

          {/* TAB 4: GESTION DES JOUEURS & SÉLECTION PAR JEU */}
          {activeNav === 'Gestion des Joueurs' && (() => {
            const allAvailableGames = Array.from(new Set([
              ...gamesList.map(g => g.name),
              ...playersList.map(p => p.game)
            ].filter(Boolean)));

            const currentFilteredPlayers = selectedPlayerGameFilter === 'Tous'
              ? playersList
              : playersList.filter(p => (p.game || '').toLowerCase() === selectedPlayerGameFilter.toLowerCase());

            const currentFilteredApps = selectedPlayerGameFilter === 'Tous'
              ? recruitmentList
              : recruitmentList.filter(a => (a.game || '').toLowerCase() === selectedPlayerGameFilter.toLowerCase());

            const currentPendingApps = currentFilteredApps.filter(a => a.status === 'pending').length;

            return (
              <div className="dash-card">
                {/* 1. SÉLECTION DU JEU ESPORTS - CAROUSEL / GRID DÉDIÉ */}
                <div style={{ marginBottom: '24px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
                    <div>
                      <span className="dash-card-title" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <Gamepad2 size={20} color="var(--red-primary)" />
                        SÉLECTION DU JEU & GESTION DES ROSTERS
                      </span>
                      <div style={{ fontSize: '13px', color: '#94a3b8', marginTop: '4px' }}>
                        Sélectionnez un jeu ci-dessous pour gérer l'équipe officielle, composer l'effectif et traiter les candidatures associées.
                      </div>
                    </div>
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      background: 'rgba(230,0,0,0.1)',
                      border: '1px solid rgba(230,0,0,0.3)',
                      padding: '6px 14px',
                      borderRadius: '4px',
                      fontFamily: '"Rajdhani", sans-serif',
                      fontWeight: '700',
                      fontSize: '13px',
                      letterSpacing: '0.05em',
                      color: '#fff'
                    }}>
                      <span style={{ color: 'var(--red-primary)' }}>JEU ACTIF :</span>
                      <span style={{ color: '#38bdf8', textTransform: 'uppercase' }}>{selectedPlayerGameFilter}</span>
                    </div>
                  </div>

                  {/* Grille de sélection des jeux */}
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))',
                    gap: '12px',
                    marginBottom: '10px'
                  }}>
                    {/* Carte "Tous les Jeux" */}
                    <div
                      onClick={() => setSelectedPlayerGameFilter('Tous')}
                      style={{
                        padding: '14px',
                        background: selectedPlayerGameFilter === 'Tous' ? 'linear-gradient(135deg, rgba(230,0,0,0.25), rgba(10,14,24,0.96))' : 'rgba(10,14,24,0.75)',
                        border: selectedPlayerGameFilter === 'Tous' ? '2px solid var(--red-primary)' : '1px solid rgba(255,255,255,0.1)',
                        boxShadow: selectedPlayerGameFilter === 'Tous' ? '0 0 16px rgba(230,0,0,0.45)' : 'none',
                        clipPath: 'polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 0 100%)',
                        cursor: 'pointer',
                        transition: 'all 0.2s ease',
                        position: 'relative',
                        overflow: 'hidden'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px', position: 'relative', zIndex: 1 }}>
                        <div style={{
                          width: '38px',
                          height: '38px',
                          borderRadius: '6px',
                          background: 'rgba(230,0,0,0.15)',
                          border: '1px solid var(--red-primary)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0
                        }}>
                          <WolfLogo size={22} />
                        </div>
                        <span style={{
                          fontSize: '11px',
                          fontWeight: '800',
                          color: '#38bdf8',
                          background: 'rgba(56, 189, 248, 0.15)',
                          padding: '3px 8px',
                          borderRadius: '4px',
                          border: '1px solid rgba(56, 189, 248, 0.3)'
                        }}>
                          {playersList.length} Joueurs
                        </span>
                      </div>
                      <div style={{ position: 'relative', zIndex: 1, fontFamily: '"Orbitron", sans-serif', fontWeight: '800', fontSize: '13px', color: '#fff', letterSpacing: '0.05em' }}>
                        TOUS LES JEUX
                      </div>
                      <div style={{ position: 'relative', zIndex: 1, fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}>
                        Vue d'ensemble du club
                      </div>
                    </div>

                    {/* Cartes pour chaque jeu spécifique avec la photo officielle de ses réglages */}
                    {allAvailableGames.map(gameName => {
                      const gameData = gamesList.find(g => (g.name || '').toLowerCase().trim() === gameName.toLowerCase().trim())
                        || gamesList.find(g => (g.slug || '').toLowerCase().trim() === gameName.toLowerCase().trim().replace(/\s+/g, '-'))
                        || gamesList.find(g => {
                          const n = (g.name || '').toLowerCase();
                          const gn = gameName.toLowerCase();
                          return n.includes(gn) || gn.includes(n);
                        });

                      const pCount = playersList.filter(p => (p.game || '').toLowerCase() === gameName.toLowerCase()).length;
                      const appCount = recruitmentList.filter(a => (a.game || '').toLowerCase() === gameName.toLowerCase() && a.status === 'pending').length;
                      const isSelected = selectedPlayerGameFilter.toLowerCase() === gameName.toLowerCase();

                      // Photo configurée dans les réglages du jeu
                      const rawGameImg = gameData?.posterImage || gameData?.bannerImage || (gameData?.logo && (gameData.logo.startsWith('/') || gameData.logo.startsWith('http') || gameData.logo.startsWith('data:')) ? gameData.logo : null);
                      const gamePosterUrl = rawGameImg ? getImageUrl(rawGameImg) : null;
                      const accentColor = gameData?.color || 'var(--red-primary)';

                      return (
                        <div
                          key={gameName}
                          onClick={() => setSelectedPlayerGameFilter(gameName)}
                          style={{
                            padding: '14px',
                            background: isSelected ? 'linear-gradient(135deg, rgba(230,0,0,0.22), rgba(10,14,24,0.96))' : 'rgba(10,14,24,0.75)',
                            border: isSelected ? '2px solid var(--red-primary)' : '1px solid rgba(255,255,255,0.1)',
                            boxShadow: isSelected ? '0 0 16px rgba(230,0,0,0.45)' : 'none',
                            clipPath: 'polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 0 100%)',
                            cursor: 'pointer',
                            transition: 'all 0.2s ease',
                            position: 'relative',
                            overflow: 'hidden'
                          }}
                        >
                          {/* Artwork en arrière-plan discret issu des réglages */}
                          {gamePosterUrl && (
                            <div
                              style={{
                                position: 'absolute',
                                top: 0,
                                right: 0,
                                bottom: 0,
                                width: '60%',
                                backgroundImage: `url(${gamePosterUrl})`,
                                backgroundSize: 'cover',
                                backgroundPosition: 'center',
                                opacity: isSelected ? 0.28 : 0.14,
                                maskImage: 'linear-gradient(to right, transparent, black 80%)',
                                WebkitMaskImage: 'linear-gradient(to right, transparent, black 80%)',
                                pointerEvents: 'none',
                                transition: 'opacity 0.2s ease',
                                zIndex: 0
                              }}
                            />
                          )}

                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px', position: 'relative', zIndex: 1 }}>
                            {/* Miniature de l'affiche configurée dans les réglages */}
                            <div style={{
                              width: '38px',
                              height: '38px',
                              borderRadius: '6px',
                              background: '#04060a',
                              border: `1px solid ${isSelected ? 'var(--red-primary)' : (gameData?.color || 'rgba(255,255,255,0.18)')}`,
                              boxShadow: isSelected ? '0 0 10px rgba(230,0,0,0.4)' : 'none',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              overflow: 'hidden',
                              flexShrink: 0
                            }}>
                              {gamePosterUrl ? (
                                <img 
                                  src={gamePosterUrl} 
                                  alt={gameName} 
                                  style={{ width: '100%', height: '100%', objectFit: 'cover' }} 
                                  onError={(e) => {
                                    e.currentTarget.style.display = 'none';
                                  }}
                                />
                              ) : (
                                <Gamepad2 size={18} color={accentColor} />
                              )}
                            </div>

                            <div style={{ display: 'flex', gap: '4px' }}>
                              <span style={{
                                fontSize: '11px',
                                fontWeight: '800',
                                color: isSelected ? '#ff4d4d' : '#cbd5e1',
                                background: isSelected ? 'rgba(230,0,0,0.25)' : 'rgba(255,255,255,0.06)',
                                border: isSelected ? '1px solid rgba(230,0,0,0.4)' : '1px solid rgba(255,255,255,0.08)',
                                padding: '2px 7px',
                                borderRadius: '4px'
                              }}>
                                {pCount} Joueur{pCount > 1 ? 's' : ''}
                              </span>
                              {appCount > 0 && (
                                <span style={{
                                  fontSize: '10px',
                                  fontWeight: '900',
                                  color: '#fff',
                                  background: 'var(--red-primary)',
                                  padding: '2px 5px',
                                  borderRadius: '4px'
                                }} title={`${appCount} candidature(s) en attente pour ce jeu`}>
                                  +{appCount}
                                </span>
                              )}
                            </div>
                          </div>

                          <div style={{ position: 'relative', zIndex: 1, fontFamily: '"Orbitron", sans-serif', fontWeight: '800', fontSize: '13px', color: isSelected ? '#fff' : '#cbd5e1', letterSpacing: '0.05em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {gameName}
                          </div>
                          <div style={{ position: 'relative', zIndex: 1, fontSize: '11px', color: isSelected ? '#ff8080' : '#64748b', marginTop: '2px' }}>
                            {isSelected ? 'Sélection active' : 'Cliquer pour gérer'}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 2. HEADER DE SECTION & SOUS-ONGLETS */}
                <div className="dash-card-header" style={{ paddingTop: '16px', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                  <div>
                    <span className="dash-card-title">
                      {selectedPlayerGameFilter === 'Tous' ? "Roster Global Dark Wolf Team" : `Équipe Officielle & Roster : ${selectedPlayerGameFilter}`}
                    </span>
                    <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                      {currentFilteredPlayers.length} joueur(s) sous contrat officiel • {currentFilteredApps.length} candidature(s)
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                    <button 
                      type="button"
                      className={`dash-subtab-btn ${playerSubTab === 'roster' ? 'active' : ''}`}
                      onClick={() => setPlayerSubTab('roster')}
                      style={{ fontSize: '12px', padding: '6px 14px' }}
                    >
                      Roster Officiel ({currentFilteredPlayers.length})
                    </button>
                    <button 
                      type="button"
                      className={`dash-subtab-btn ${playerSubTab === 'candidatures' ? 'active' : ''}`}
                      onClick={() => setPlayerSubTab('candidatures')}
                      style={{ fontSize: '12px', padding: '6px 14px', position: 'relative' }}
                    >
                      Candidatures ({currentFilteredApps.length})
                      {currentPendingApps > 0 && (
                        <span style={{
                          background: 'var(--red-primary)',
                          color: '#fff',
                          fontSize: '10px',
                          fontWeight: '800',
                          padding: '1px 5px',
                          borderRadius: '8px',
                          marginLeft: '6px'
                        }}>
                          {currentPendingApps}
                        </span>
                      )}
                    </button>
                    <button 
                      type="button"
                      className="btn-rejoindre" 
                      style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 16px', fontSize: '12px' }}
                      onClick={() => handleOpenCreatePlayer(selectedPlayerGameFilter)}
                    >
                      <Plus size={15} /> Ajouter un Joueur {selectedPlayerGameFilter !== 'Tous' ? `à ${selectedPlayerGameFilter}` : ''}
                    </button>
                  </div>
                </div>

                {/* 3. SOUS-ONGLET JOUEURS DU ROSTER */}
                {playerSubTab === 'roster' && (
                  <div>
                    <div className="dash-list-col wp-scrollbar" style={{ maxHeight: '560px', overflowY: 'auto', paddingRight: '6px' }}>
                      {currentFilteredPlayers.length === 0 ? (
                        <div className="dash-empty-state" style={{ padding: '40px 20px', textAlign: 'center' }}>
                          <Gamepad2 size={36} color="var(--red-primary)" style={{ margin: '0 auto 12px', opacity: 0.8 }} />
                          <div style={{ fontSize: '15px', color: '#fff', fontWeight: '700', marginBottom: '6px' }}>
                            Aucun joueur enregistré pour {selectedPlayerGameFilter === 'Tous' ? "le moment" : `l'équipe ${selectedPlayerGameFilter}`}
                          </div>
                          <div style={{ fontSize: '13px', color: '#64748b', marginBottom: '16px' }}>
                            Constituez votre line-up officiel pour les compétitions et tournois esport.
                          </div>
                          <button
                            type="button"
                            className="btn-rejoindre"
                            style={{ margin: '0 auto', display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 18px', fontSize: '13px' }}
                            onClick={() => handleOpenCreatePlayer(selectedPlayerGameFilter)}
                          >
                            <Plus size={16} /> Ajouter un Joueur à {selectedPlayerGameFilter === 'Tous' ? "l'Équipe" : selectedPlayerGameFilter}
                          </button>
                        </div>
                      ) : (
                        currentFilteredPlayers.map((p) => (
                          <div className="dash-list-item-row" key={p._id}>
                            <div className="dash-item-left">
                              <img src={p.avatar} alt={p.gamertag} className="dash-avatar-tiny" />
                              <div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                  <span className="dash-item-title">{p.gamertag}</span>
                                  <span style={{
                                    background: 'rgba(56, 189, 248, 0.15)',
                                    border: '1px solid #38bdf8',
                                    color: '#38bdf8',
                                    fontSize: '10px',
                                    fontWeight: '800',
                                    padding: '1px 6px',
                                    borderRadius: '6px'
                                  }}>
                                    {p.game}
                                  </span>
                                  <span style={{
                                    background: 'rgba(34, 197, 94, 0.15)',
                                    border: '1px solid #22c55e',
                                    color: '#22c55e',
                                    fontSize: '10px',
                                    fontWeight: '700',
                                    padding: '1px 6px',
                                    borderRadius: '6px'
                                  }}>
                                    {p.team || 'Équipe Principale'}
                                  </span>
                                  <span style={{
                                    background: 'rgba(255, 255, 255, 0.08)',
                                    border: '1px solid rgba(255, 255, 255, 0.2)',
                                    color: '#cbd5e1',
                                    fontSize: '10px',
                                    fontWeight: '700',
                                    padding: '1px 6px',
                                    borderRadius: '6px'
                                  }}>
                                    {p.role || 'Titulaire'}
                                  </span>
                                </div>
                                <div style={{ fontSize: '12px', color: '#64748b', marginTop: '3px' }}>
                                  Nom réel: {p.realName || '-'} | Rang: {p.rank || 'Compétiteur'} {p.socialLinks?.discord ? `| Discord: ${p.socialLinks.discord}` : ''}
                                </div>
                              </div>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <button
                                type="button"
                                className="btn-dash-approve"
                                style={{
                                  padding: '6px 12px',
                                  fontSize: '12px',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '6px',
                                  background: 'rgba(230, 0, 0, 0.12)',
                                  border: '1px solid var(--red-primary)',
                                  color: '#ff4d4d'
                                }}
                                title="Modifier les informations de ce joueur"
                                onClick={() => handleOpenEditPlayer(p)}
                              >
                                <Edit3 size={14} /> Éditer
                              </button>
                              <button
                                type="button"
                                className="btn-dash-approve"
                                style={{
                                  padding: '6px 12px',
                                  fontSize: '12px',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '6px',
                                  background: 'rgba(56, 189, 248, 0.15)',
                                  border: '1px solid #38bdf8',
                                  color: '#38bdf8'
                                }}
                                title="Envoyer un message / Discuter avec ce joueur"
                                onClick={() => handleStartChatWithPlayer(p)}
                              >
                                <MessageSquare size={14} /> Discuter
                              </button>
                              <button 
                                type="button"
                                className="dash-more-btn"
                                onClick={() => {
                                  openConfirm({
                                    title: 'Retirer le Joueur ?',
                                    message: `Supprimer le joueur ${p.gamertag} de l'équipe ${p.game} ?`,
                                    subtext: 'Le joueur sera retiré du roster officiel de la meute.',
                                    confirmText: 'Retirer du Roster',
                                    type: 'danger',
                                    onConfirm: async () => {
                                      try {
                                        await API.delete(`/players/${p._id}`);
                                        showToast(`Joueur ${p.gamertag} retiré avec succès ! `, 'success');
                                        fetchAllData();
                                      } catch (err) {
                                        showToast(err.response?.data?.message || 'Erreur lors de la suppression', 'error');
                                      }
                                    }
                                  });
                                }}
                                title="Supprimer joueur"
                              >
                                <Trash2 size={16} color="#ff4d4d" />
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {/* 4. SOUS-ONGLET CANDIDATURES RECUES */}
                {playerSubTab === 'candidatures' && (
                  <div className="dash-list-col">
                    {selectedPlayerGameFilter !== 'Tous' && (
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '10px 14px',
                        background: 'rgba(56, 189, 248, 0.08)',
                        border: '1px solid rgba(56, 189, 248, 0.25)',
                        borderRadius: '6px',
                        marginBottom: '12px',
                        fontSize: '12px',
                        color: '#cbd5e1'
                      }}>
                        <span>
                          Affichage des candidatures pour le jeu : <strong style={{ color: '#38bdf8' }}>{selectedPlayerGameFilter}</strong> ({currentFilteredApps.length})
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedPlayerGameFilter('Tous')}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            color: '#38bdf8',
                            cursor: 'pointer',
                            textDecoration: 'underline',
                            fontSize: '12px',
                            fontWeight: '700'
                          }}
                        >
                          Voir toutes les candidatures ({recruitmentList.length})
                        </button>
                      </div>
                    )}

                    {currentFilteredApps.length === 0 ? (
                      <div className="dash-empty-state" style={{ padding: '30px 20px', textAlign: 'center' }}>
                        Aucune candidature reçue {selectedPlayerGameFilter !== 'Tous' ? `pour le jeu "${selectedPlayerGameFilter}"` : 'pour le moment'}.
                      </div>
                    ) : (
                      currentFilteredApps.map((app) => (
                        <div className="dash-list-item-row" key={app._id} style={{ alignItems: 'flex-start' }}>
                          <div className="dash-item-left" style={{ alignItems: 'flex-start', flex: 1 }}>
                            <div className="dash-avatar-tiny" style={{ background: '#1c2233', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: '12px', fontWeight: '700' }}>
                              {app.gamertag?.slice(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <span className="dash-item-title">{app.gamertag} ({app.game})</span>
                                <span style={{
                                  fontSize: '10px',
                                  fontWeight: '800',
                                  padding: '1px 6px',
                                  borderRadius: '4px',
                                  background: app.status === 'accepted' ? 'rgba(74, 222, 128, 0.15)' : app.status === 'test_scheduled' ? 'rgba(56, 189, 248, 0.15)' : app.status === 'rejected' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(251, 191, 36, 0.15)',
                                  color: app.status === 'accepted' ? '#4ade80' : app.status === 'test_scheduled' ? '#38bdf8' : app.status === 'rejected' ? '#f87171' : '#fbbf24',
                                  border: `1px solid ${app.status === 'accepted' ? '#4ade80' : app.status === 'test_scheduled' ? '#38bdf8' : app.status === 'rejected' ? '#f87171' : '#fbbf24'}`
                                }}>
                                  {app.status === 'accepted' ? 'ACCEPTE (JOUEUR OFFICIEL)' : app.status === 'test_scheduled' ? 'TEST PROGRAMME' : app.status === 'rejected' ? 'REFUSE' : 'EN ATTENTE D EXAMEN'}
                                </span>
                              </div>
                              <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                                Email: {app.email} • Discord: {app.discordTag || '-'} • Rang: {app.rank} • Rôle: {app.rolePreference || app.role || 'Flexible'} • Âge: {app.age} ans
                              </div>
                              <div style={{ fontSize: '12px', color: '#cbd5e1', background: '#090d16', padding: '8px 12px', borderRadius: '6px', marginTop: '6px' }}>
                                "{app.experience}"
                              </div>

                              {/* Détails du Test de Recrutement si programmé */}
                              {app.testDate && (
                                <div style={{
                                  marginTop: '8px',
                                  padding: '8px 12px',
                                  borderRadius: '6px',
                                  background: 'rgba(56, 189, 248, 0.08)',
                                  border: '1px solid rgba(56, 189, 248, 0.3)',
                                  fontSize: '11px',
                                  color: '#cbd5e1'
                                }}>
                                  <div style={{ color: '#38bdf8', fontWeight: '800', marginBottom: '2px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                    <Calendar size={13} />
                                    <span>CONVOCATION TEST : {new Date(app.testDate).toLocaleDateString('fr-FR')} à {app.testTime}</span>
                                  </div>
                                  <div>Lieu : <strong style={{ color: '#fff' }}>{app.testLocation || 'Serveur Discord Vocal DWT'}</strong></div>
                                  {app.testNotes && <div style={{ color: '#94a3b8', marginTop: '2px' }}>Instructions : {app.testNotes}</div>}
                                </div>
                              )}

                              {/* Identifiants si accepté */}
                              {app.status === 'accepted' && (
                                <div style={{
                                  marginTop: '8px',
                                  padding: '8px 12px',
                                  borderRadius: '6px',
                                  background: 'rgba(74, 222, 128, 0.08)',
                                  border: '1px solid rgba(74, 222, 128, 0.3)',
                                  fontSize: '11px',
                                  color: '#cbd5e1'
                                }}>
                                  <div style={{ color: '#4ade80', fontWeight: '800', marginBottom: '2px' }}>
                                    COMPTE JOUEUR ACTIF DANS LE ROSTER {app.game?.toUpperCase()}
                                  </div>
                                  <div>Email : <strong style={{ color: '#fff' }}>{app.email}</strong> {app.generatedPassword ? <span>• Mot de passe généré : <code style={{ color: '#4ade80', background: '#0a1420', padding: '1px 5px', borderRadius: '3px' }}>{app.generatedPassword}</code></span> : ''}</div>
                                </div>
                              )}
                            </div>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            {app.status !== 'accepted' && (
                              <button
                                type="button"
                                className="btn-dash-approve"
                                style={{
                                  padding: '6px 12px',
                                  fontSize: '11px',
                                  fontWeight: '800',
                                  background: 'rgba(56, 189, 248, 0.15)',
                                  border: '1px solid #38bdf8',
                                  color: '#38bdf8',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '5px'
                                }}
                                onClick={() => handleOpenScheduleTest(app)}
                              >
                                <Calendar size={13} /> {app.status === 'test_scheduled' ? 'Modifier Test' : 'Planifier Test'}
                              </button>
                            )}

                            {app.status !== 'accepted' && (
                              <button
                                type="button"
                                className="btn-dash-approve"
                                style={{ padding: '6px 12px', fontSize: '11px', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '5px' }}
                                onClick={() => handleUpdateAppStatus(app._id, 'accepted')}
                              >
                                <CheckCircle2 size={13} /> Valider (Test Réussi)
                              </button>
                            )}

                            <button
                              type="button"
                              className="btn-dash-approve"
                              style={{ padding: '6px 12px', fontSize: '11px', background: 'rgba(255, 255, 255, 0.08)', border: '1px solid rgba(255, 255, 255, 0.2)', color: '#fff', display: 'flex', alignItems: 'center', gap: '5px' }}
                              onClick={() => handleStartChatWithCandidate(app)}
                            >
                              <MessageSquare size={13} /> Discuter
                            </button>

                            {app.status !== 'rejected' && (
                              <button
                                type="button"
                                className="btn-dash-reject"
                                style={{ padding: '6px 12px', fontSize: '11px' }}
                                onClick={() => handleUpdateAppStatus(app._id, 'rejected')}
                              >
                                Refuser
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })()}

          {/* TAB 5: TOURNOIS */}
          {activeNav === 'Tournois' && (() => {
            const availableTournamentGames = Array.from(
              new Set(matches.map((m) => m.game).filter(Boolean))
            );
            const filteredMatches = matches.filter(
              (m) =>
                tournamentGameFilter === 'all' ||
                (m.game || '').toLowerCase() === tournamentGameFilter.toLowerCase()
            );

            return (
            <div className="dash-card">
              <div className="dash-card-header" style={{ flexWrap: 'wrap', gap: '14px' }}>
                <div>
                  <span className="dash-card-title">Tous les Matchs & Diffusions ({matches.length})</span>
                  <div style={{ color: '#94a3b8', fontSize: '13px', marginTop: '4px' }}>
                    Programmez vos tournois, lancez les diffusions LIVE en direct et ajustez les scores affichés sur le site.
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    className="btn-secondaire"
                    style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 16px', cursor: 'pointer' }}
                    onClick={() => setActiveNav('Analyses & Highlights')}
                  >
                    <Film size={15} color="#ff4d4d" />
                    <span>Studio Highlights ({totalHighlightsCount})</span>
                  </button>
                  <button 
                    className="btn-rejoindre" 
                    style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 18px', cursor: 'pointer' }}
                    onClick={handleOpenCreateMatch}
                  >
                    <Plus size={16} /> Programmer un Match
                  </button>
                </div>
              </div>

              {/* Quick Status Stats */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px', margin: '20px 0 14px' }}>
                <div style={{ background: '#0a0d14', border: '1px solid #1a2336', borderRadius: '8px', padding: '14px' }}>
                  <div style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700' }}>Matchs en Direct</div>
                  <div style={{ fontSize: '22px', fontWeight: '900', color: '#ff4d4d', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#ff0000', display: 'inline-block' }}></span>
                    {matches.filter(m => m.status === 'live').length}
                  </div>
                </div>
                <div style={{ background: '#0a0d14', border: '1px solid #1a2336', borderRadius: '8px', padding: '14px' }}>
                  <div style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700' }}>Matchs à Venir</div>
                  <div style={{ fontSize: '22px', fontWeight: '900', color: '#38bdf8', marginTop: '4px' }}>
                    {matches.filter(m => m.status === 'upcoming' || !m.status).length}
                  </div>
                </div>
                <div style={{ background: '#0a0d14', border: '1px solid #1a2336', borderRadius: '8px', padding: '14px' }}>
                  <div style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700' }}>Matchs Terminés</div>
                  <div style={{ fontSize: '22px', fontWeight: '900', color: '#22c55e', marginTop: '4px' }}>
                    {matches.filter(m => m.status === 'finished').length}
                  </div>
                </div>
              </div>

              {/* Tri et Filtre des Tournois par Jeu */}
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '20px', alignItems: 'center' }}>
                <span style={{ fontSize: '12px', color: '#94a3b8', fontWeight: '700', textTransform: 'uppercase', marginRight: '6px' }}>
                  Filtrer par Jeu :
                </span>
                <button
                  type="button"
                  onClick={() => setTournamentGameFilter('all')}
                  style={{
                    background: tournamentGameFilter === 'all' ? 'var(--red-primary)' : '#111726',
                    color: '#fff',
                    border: tournamentGameFilter === 'all' ? '1px solid var(--red-glow)' : '1px solid #1f293d',
                    padding: '6px 14px',
                    borderRadius: '20px',
                    fontSize: '12px',
                    fontWeight: '700',
                    cursor: 'pointer'
                  }}
                >
                  Tous les Jeux ({matches.length})
                </button>
                {availableTournamentGames.map((gameName) => {
                  const count = matches.filter(
                    (m) => (m.game || '').toLowerCase() === gameName.toLowerCase()
                  ).length;
                  const active = tournamentGameFilter.toLowerCase() === gameName.toLowerCase();
                  return (
                    <button
                      key={gameName}
                      type="button"
                      onClick={() => setTournamentGameFilter(gameName)}
                      style={{
                        background: active ? 'var(--red-primary)' : '#111726',
                        color: '#fff',
                        border: active ? '1px solid var(--red-glow)' : '1px solid #1f293d',
                        padding: '6px 14px',
                        borderRadius: '20px',
                        fontSize: '12px',
                        fontWeight: '700',
                        cursor: 'pointer'
                      }}
                    >
                      {gameName} ({count})
                    </button>
                  );
                })}
              </div>

              <div className="dash-list-col">
                {filteredMatches.length === 0 ? (
                  <div className="dash-empty-state">
                    Aucun tournoi ni match programmé pour {tournamentGameFilter === 'all' ? 'le moment' : tournamentGameFilter}.
                  </div>
                ) : (
                  filteredMatches.map((m) => {
                  const isLive = m.status === 'live';
                  const isFinished = m.status === 'finished';
                  const isCancelled = m.status === 'cancelled';
                  const invites = Array.isArray(m.invitedPlayers) ? m.invitedPlayers : [];
                  const acceptedInvites = invites.filter((i) => i.status === 'accepted');
                  const declinedInvites = invites.filter((i) => i.status === 'declined');
                  const isValidated = m.lineupStatus === 'validated' || invites.length === 0;

                  return (
                    <div 
                      className="dash-list-item-row" 
                      key={m._id}
                      style={{
                        borderColor: isLive ? 'rgba(230,0,0,0.4)' : isCancelled ? 'rgba(100,116,139,0.35)' : undefined,
                        background: isLive ? 'rgba(230,0,0,0.03)' : isCancelled ? 'rgba(15,23,42,0.5)' : undefined,
                        opacity: isCancelled ? 0.72 : 1
                      }}
                    >
                      <div className="dash-item-left" style={{ flex: 1 }}>
                        <div className="dash-wolf-badge-tiny" style={{ background: isLive ? 'rgba(230,0,0,0.2)' : undefined }}>
                          <WolfLogo size={18} />
                        </div>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                            <span className="dash-item-title" style={{ fontSize: '15px' }}>
                              {m.game} : {formatMatchTitle(m)}
                            </span>
                            <span style={{
                              fontSize: '10px',
                              fontWeight: '800',
                              padding: '2px 8px',
                              borderRadius: '10px',
                              background: isLive ? 'rgba(230,0,0,0.2)' : isFinished ? 'rgba(34,197,94,0.15)' : isCancelled ? 'rgba(100,116,139,0.2)' : isValidated ? 'rgba(34,197,94,0.15)' : 'rgba(245,158,11,0.16)',
                              border: isLive ? '1px solid #e60000' : isFinished ? '1px solid #22c55e' : isCancelled ? '1px solid #64748b' : isValidated ? '1px solid #22c55e' : '1px solid #f59e0b',
                              color: isLive ? '#ff4d4d' : isFinished ? '#22c55e' : isCancelled ? '#94a3b8' : isValidated ? '#4ade80' : '#fbbf24'
                            }}>
                              {isLive ? '● EN DIRECT (LIVE)' : isFinished ? 'TERMINÉ' : isCancelled ? 'ANNULÉ' : isValidated ? 'VALIDÉ (PRÊT)' : 'ATTENTE CONFIRMATION'}
                            </span>
                            <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                              Format : {m.format || 'BO3'}
                            </span>
                          </div>

                          <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                            Tournoi : <strong style={{ color: '#cbd5e1' }}>{m.tournamentName || 'DWT Championship'}</strong> • Date : {new Date(m.matchDate).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                          </div>

                          {m.streamUrl && (
                            <div style={{ fontSize: '11px', color: '#38bdf8', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                              <span> Flux stream : {m.streamUrl}</span>
                            </div>
                          )}

                          {invites.length > 0 ? (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '6px', alignItems: 'center' }}>
                              <span style={{ fontSize: '11px', color: '#94a3b8', fontWeight: '700' }}>
                                Convoqués ({acceptedInvites.length}/{invites.length} acceptés) :
                              </span>
                              {invites.map((inv) => {
                                const isAcc = inv.status === 'accepted';
                                const isDec = inv.status === 'declined';
                                return (
                                  <span
                                    key={inv.gamertag}
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '4px',
                                      padding: '2px 8px',
                                      borderRadius: '12px',
                                      fontSize: '11px',
                                      fontWeight: '800',
                                      background: isAcc ? 'rgba(34, 197, 94, 0.22)' : isDec ? 'rgba(239, 68, 68, 0.2)' : 'rgba(245, 158, 11, 0.16)',
                                      border: isAcc ? '1px solid #22c55e' : isDec ? '1px solid #ef4444' : '1px solid #f59e0b',
                                      color: isAcc ? '#4ade80' : isDec ? '#f87171' : '#fbbf24'
                                    }}
                                  >
                                    {isAcc ? <Check size={11} /> : isDec ? <XCircle size={11} /> : <Clock size={11} />}
                                    <span>{inv.gamertag}</span>
                                    {inv.originGame && inv.originGame.toLowerCase() !== (m.game || '').toLowerCase() && (
                                      <span style={{ fontSize: '9px', opacity: 0.85 }}>[{inv.originGame}]</span>
                                    )}
                                  </span>
                                );
                              })}
                            </div>
                          ) : Array.isArray(m.confirmedPlayers) && m.confirmedPlayers.length > 0 && (
                            <div style={{ fontSize: '11px', color: '#cbd5e1', marginTop: '4px' }}>
                              Joueurs : <strong style={{ color: '#4ade80' }}>{m.confirmedPlayers.join(', ')}</strong>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Score Controls (optionnels et adaptés au match joué) */}
                      {hasMatchScore(m) ? (() => {
                        const mHasOpp = hasMatchOpponent(m);
                        const mScoreSpec = getScoreFormConfig(m.game, m.format, mHasOpp);
                        return (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: '0 12px' }}>
                          <div style={{ textAlign: 'center', background: '#05070c', padding: '6px 12px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.1)' }}>
                            <div style={{ fontSize: '10px', color: '#64748b' }}>SCORE ({mScoreSpec.unit.toUpperCase()})</div>
                            <div style={{ fontFamily: '"Orbitron", monospace', fontSize: '16px', fontWeight: '900', color: '#fff' }}>
                              {mHasOpp ? `${m.scoreDWT ?? 0} : ${m.scoreOpponent ?? 0}` : `${m.scoreDWT ?? 0}${m.placement ? ` (${m.placement})` : ''}`}
                            </div>
                          </div>

                          {/* Quick +/- score buttons */}
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                            <button
                              type="button"
                              title="+1 Dark Wolf"
                              onClick={() => handleQuickScoreMatch(m, 1, 0)}
                              style={{ background: '#1a2336', border: 'none', color: '#22c55e', fontSize: '10px', fontWeight: '800', padding: '2px 6px', borderRadius: '3px', cursor: 'pointer' }}
                            >
                              + DWT
                            </button>
                            <button
                              type="button"
                              title="-1 Dark Wolf"
                              onClick={() => handleQuickScoreMatch(m, -1, 0)}
                              style={{ background: '#1a2336', border: 'none', color: '#94a3b8', fontSize: '10px', padding: '2px 6px', borderRadius: '3px', cursor: 'pointer' }}
                            >
                              - DWT
                            </button>
                          </div>

                          {mHasOpp && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                              <button
                                type="button"
                                title="+1 Adversaire"
                                onClick={() => handleQuickScoreMatch(m, 0, 1)}
                                style={{ background: '#1a2336', border: 'none', color: '#eab308', fontSize: '10px', fontWeight: '800', padding: '2px 6px', borderRadius: '3px', cursor: 'pointer' }}
                              >
                                + ADV
                              </button>
                              <button
                                type="button"
                                title="-1 Adversaire"
                                onClick={() => handleQuickScoreMatch(m, 0, -1)}
                                style={{ background: '#1a2336', border: 'none', color: '#94a3b8', fontSize: '10px', padding: '2px 6px', borderRadius: '3px', cursor: 'pointer' }}
                              >
                                - ADV
                              </button>
                            </div>
                          )}

                          <button
                            type="button"
                            title="Retirer le score optionnel de ce match"
                            onClick={() => handleToggleOptionalScore(m, false)}
                            style={{ background: 'none', border: '1px solid #1e293b', color: '#64748b', fontSize: '10px', padding: '4px 6px', borderRadius: '4px', cursor: 'pointer' }}
                          >
                            Sans score
                          </button>
                        </div>
                        );
                      })() : (
                        <div style={{ margin: '0 12px', textAlign: 'center', background: '#05070c', padding: '6px 12px', borderRadius: '8px', border: '1px solid rgba(56,189,248,0.2)', display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'center' }}>
                          <div style={{ fontSize: '10px', color: '#38bdf8', fontWeight: '800' }}>
                            {getGameScoringConfig(m.game).hasScore ? 'SCORE OPTIONNEL' : 'SANS SCORE (BR)'}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleToggleOptionalScore(m, true)}
                            style={{ background: 'rgba(56,189,248,0.14)', border: '1px solid #38bdf8', color: '#38bdf8', fontSize: '10px', fontWeight: '700', padding: '2px 8px', borderRadius: '4px', cursor: 'pointer' }}
                          >
                            + Ajouter Score ({getScoreFormConfig(m.game, m.format, hasMatchOpponent(m)).unit})
                          </button>
                        </div>
                      )}

                      {/* Action buttons */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        {!isFinished && !isCancelled && (
                          <button
                            type="button"
                            onClick={() => setShowInvitesModalMatch(m)}
                            style={{
                              padding: '6px 10px',
                              borderRadius: '6px',
                              fontSize: '11px',
                              fontWeight: '800',
                              cursor: 'pointer',
                              background: declinedInvites.length > 0 ? 'rgba(239, 68, 68, 0.16)' : 'rgba(245, 158, 11, 0.14)',
                              border: declinedInvites.length > 0 ? '1px solid #ef4444' : '1px solid #f59e0b',
                              color: declinedInvites.length > 0 ? '#f87171' : '#fbbf24',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px'
                            }}
                            title="Gérer les invitations, voir les joueurs acceptés/refusés et inviter des remplaçants"
                          >
                            <Users size={12} />
                            <span>Confirmations ({acceptedInvites.length}/{invites.length})</span>
                          </button>
                        )}

                        {!isFinished && !isCancelled && !isLive && m.lineupStatus !== 'validated' && (
                          <button
                            type="button"
                            onClick={() => handleValidateMatchLineup(m)}
                            style={{
                              padding: '6px 11px',
                              borderRadius: '6px',
                              fontSize: '11px',
                              fontWeight: '800',
                              cursor: 'pointer',
                              background: 'rgba(34, 197, 94, 0.18)',
                              border: '1px solid #22c55e',
                              color: '#4ade80',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px'
                            }}
                            title="Valider la feuille de match avec les joueurs acceptés pour effectuer la rencontre"
                          >
                            <ShieldCheck size={13} />
                            <span>Valider Match</span>
                          </button>
                        )}

                        {!isFinished && !isCancelled && !isLive && (
                          <button
                            type="button"
                            onClick={() => handleCancelMatch(m)}
                            style={{
                              padding: '6px 10px',
                              borderRadius: '6px',
                              fontSize: '11px',
                              fontWeight: '800',
                              cursor: 'pointer',
                              background: 'rgba(100, 116, 139, 0.16)',
                              border: '1px solid #475569',
                              color: '#cbd5e1',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px'
                            }}
                            title="Annuler le match si aucun remplaçant n est disponible"
                          >
                            <Ban size={12} />
                            <span>Annuler</span>
                          </button>
                        )}

                        {!isCancelled && (
                          <button
                            type="button"
                            onClick={() => handleLaunchLiveSafely(m)}
                            style={{
                              padding: '6px 10px',
                              borderRadius: '6px',
                              fontSize: '11px',
                              fontWeight: '800',
                              cursor: 'pointer',
                              background: 'rgba(230,0,0,0.18)',
                              border: '1px solid #e60000',
                              color: '#ff4d4d',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px'
                            }}
                            title="Diffuser directement avec le propre studio DWT (capture écran + auto highlights)"
                          >
                            <Radio size={12} />
                            <span>Mon Diffuseur Live</span>
                          </button>
                        )}

                        {!isCancelled && (
                          <button
                            type="button"
                            onClick={() => {
                              if (m.broadcastMode === 'native' && !isLive) {
                                handleLaunchLiveSafely(m);
                              } else {
                                handleToggleMatchLive(m);
                              }
                            }}
                            style={{
                              padding: '6px 12px',
                              borderRadius: '6px',
                              fontSize: '11px',
                              fontWeight: '800',
                              cursor: 'pointer',
                              background: isLive ? 'rgba(34,197,94,0.15)' : 'rgba(56,189,248,0.12)',
                              border: isLive ? '1px solid #22c55e' : '1px solid #38bdf8',
                              color: isLive ? '#22c55e' : '#38bdf8'
                            }}
                          >
                            {isLive ? 'Terminer Live' : 'Passer Live'}
                          </button>
                        )}

                        <button 
                          className="btn-dash-approve"
                          style={{ padding: '6px 12px', fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px' }}
                          onClick={() => handleOpenBroadcastMatch(m)}
                        >
                          <Edit3 size={13} /> Régler Diffusion
                        </button>

                        <button 
                          className="dash-more-btn"
                          title="Supprimer ce match"
                          onClick={() => {
                            openConfirm({
                              title: 'Supprimer ce Match ?',
                              message: `Supprimer le match contre ${m.opponent} (${m.game}) ?`,
                              subtext: 'Toutes les prédictions et scores associés seront supprimés de la plateforme.',
                              confirmText: 'Supprimer le Match',
                              type: 'danger',
                              onConfirm: async () => {
                                try {
                                  await API.delete(`/matches/${m._id}`);
                                  showToast('Match supprimé avec succès ! ', 'success');
                                  fetchAllData();
                                } catch (err) {
                                  showToast(err.response?.data?.message || 'Erreur lors de la suppression du match', 'error');
                                }
                              }
                            });
                          }}
                        >
                          <Trash2 size={16} color="#ff4d4d" />
                        </button>
                      </div>
                    </div>
                  );
                }))}
              </div>
            </div>
          );
        })()}

          {/* TAB: ANALYSES & HIGHLIGHTS */}
          {activeNav === 'Analyses & Highlights' && (
            <SectionErrorBoundary sectionName="Analyses & Highlights" onReset={fetchAllData}>
              <MatchHighlightsAdminSection
                matches={matches}
                onRefreshMatches={refreshMatchesOnly}
                showToast={showToast}
                openConfirm={openConfirm}
              />
            </SectionErrorBoundary>
          )}

          {/* TAB: CONTROLE CONVERSATIONS, DISCIPLINE & REGLES */}
          {activeNav === 'Controle & Discipline' && (
            <SectionErrorBoundary sectionName="Controle & Discipline" onReset={fetchAllData}>
              <ModerationAdminSection showToast={showToast} />
            </SectionErrorBoundary>
          )}

          {/* TAB: SECURITE & ACCES (DEMANDES EMAIL / MOT DE PASSE) */}
          {activeNav === 'Securite & Acces' && (
            <SectionErrorBoundary sectionName="Securite & Acces" onReset={fetchAllData}>
              <CredentialRequestsAdminSection
                showToast={showToast}
                onPendingCountChange={setPendingCredentialRequestsCount}
              />
            </SectionErrorBoundary>
          )}

          {/* TAB: PLANIFICATION GIFTS & RÉCOMPENSES */}
          {activeNav === 'Planification Gifts' && (
            <SectionErrorBoundary sectionName="Planification Gifts" onReset={fetchAllData}>
              <GiftsAdminSection
                showToast={showToast}
                openConfirm={openConfirm}
              />
            </SectionErrorBoundary>
          )}

          {/* TAB 6: ACTUALITES */}
          {activeNav === 'Actualités' && (
            <div className="dash-card">
              <div className="dash-card-header">
                <span className="dash-card-title">Articles Publiés ({newsList.length})</span>
                <button 
                  className="btn-rejoindre" 
                  style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 16px' }}
                  onClick={() => setShowNewsModal(true)}
                >
                  <Plus size={16} /> Écrire un Article
                </button>
              </div>
              <div className="dash-list-col">
                {newsList.map((n) => (
                  <div className="dash-list-item-row" key={n._id}>
                    <div className="dash-item-left">
                      <img src={n.coverImage || 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=150&q=80'} alt="" className="dash-avatar-tiny" />
                      <div>
                        <div className="dash-item-title">{n.title}</div>
                        <div style={{ fontSize: '12px', color: '#64748b' }}>Catégorie: {n.category} | {new Date(n.createdAt).toLocaleDateString('fr-FR')}</div>
                      </div>
                    </div>
                    <button 
                      className="dash-more-btn"
                      onClick={() => {
                        openConfirm({
                          title: 'Supprimer cet Article ?',
                          message: `Supprimer l'article "${n.title}" des actualités ?`,
                          subtext: 'L\'article ne sera plus visible sur le portail public de la meute.',
                          confirmText: 'Supprimer l\'Article',
                          type: 'danger',
                          onConfirm: async () => {
                            try {
                              await API.delete(`/news/${n._id}`);
                              showToast('Article supprimé avec succès ! ', 'success');
                              fetchAllData();
                            } catch (err) {
                              showToast(err.response?.data?.message || 'Erreur suppression article', 'error');
                            }
                          }
                        });
                      }}
                      title="Supprimer cet article"
                    >
                      <Trash2 size={16} color="#ff4d4d" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB: GESTION DES JEUX & AFFICHES */}
          {activeNav === 'Gestion des Jeux' && (
            <div className="dash-card">
              <div className="dash-card-header" style={{ flexWrap: 'wrap', gap: '14px' }}>
                <div>
                  <span className="dash-card-title">Titres Esports & Affiches ({gamesList.length})</span>
                  <div style={{ color: '#94a3b8', fontSize: '13px', marginTop: '4px' }}>
                    Gérez les jeux affichés sur le site, leurs effectifs et téléversez leurs affiches officielles.
                  </div>
                </div>
                <button 
                  className="btn-rejoindre" 
                  style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 20px', cursor: 'pointer' }}
                  onClick={handleOpenCreateGame}
                >
                  <Plus size={16} /> Ajouter un Jeu & Affiche
                </button>
              </div>

              {/* KPI Mini-bar */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px', margin: '20px 0' }}>
                <div style={{ background: '#0a0d14', border: '1px solid #1a2336', borderRadius: '8px', padding: '14px' }}>
                  <div style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700' }}>Total Jeux</div>
                  <div style={{ fontSize: '22px', fontWeight: '900', color: '#fff', marginTop: '4px' }}>{gamesList.length}</div>
                </div>
                <div style={{ background: '#0a0d14', border: '1px solid #1a2336', borderRadius: '8px', padding: '14px' }}>
                  <div style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700' }}>Jeux Actifs</div>
                  <div style={{ fontSize: '22px', fontWeight: '900', color: '#22c55e', marginTop: '4px' }}>
                    {gamesList.filter(g => g.isActive).length}
                  </div>
                </div>
                <div style={{ background: '#0a0d14', border: '1px solid #1a2336', borderRadius: '8px', padding: '14px' }}>
                  <div style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700' }}>Affiches Importées</div>
                  <div style={{ fontSize: '22px', fontWeight: '900', color: '#38bdf8', marginTop: '4px' }}>
                    {gamesList.filter(g => g.posterImage).length}
                  </div>
                </div>
              </div>

              {/* Grid of games */}
              {gamesList.length === 0 ? (
                <div className="dash-empty-state">
                  Aucun jeu configuré. Cliquez sur "Ajouter un Jeu & Affiche" pour commencer.
                </div>
              ) : (
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
                  gap: '20px',
                  marginTop: '16px'
                }}>
                  {gamesList.map((g) => (
                    <div 
                      key={g._id || g.name}
                      style={{
                        background: '#0d131f',
                        border: '1px solid #1c2638',
                        borderRadius: '10px',
                        overflow: 'hidden',
                        display: 'flex',
                        flexDirection: 'column',
                        transition: 'transform 0.2s, border-color 0.2s',
                        boxShadow: '0 4px 15px rgba(0,0,0,0.4)'
                      }}
                    >
                      {/* Poster image container */}
                      <div style={{ position: 'relative', height: '180px', background: '#06080e', overflow: 'hidden' }}>
                        {g.posterImage ? (
                          <img 
                            src={getImageUrl(g.posterImage)} 
                            alt={g.name}
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                        ) : (
                          <div style={{
                            width: '100%',
                            height: '100%',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            background: `linear-gradient(135deg, ${g.color || '#ff4655'}22, #0a0a0a)`,
                            color: '#64748b',
                            fontSize: '12px'
                          }}>
                            <ImageIcon size={32} style={{ opacity: 0.4, marginBottom: '6px' }} />
                            <span>Aucune affiche</span>
                          </div>
                        )}

                        <div style={{
                          position: 'absolute',
                          inset: 0,
                          background: 'linear-gradient(to top, #0d131f 0%, transparent 60%)'
                        }}></div>

                        {/* Top Tag Badges */}
                        <div style={{ position: 'absolute', top: '10px', left: '10px', display: 'flex', gap: '6px' }}>
                          <span style={{
                            background: 'rgba(6, 8, 14, 0.85)',
                            border: `1px solid ${g.color || '#ff4655'}`,
                            color: g.color || '#ff4655',
                            padding: '3px 8px',
                            borderRadius: '4px',
                            fontSize: '11px',
                            fontWeight: '900',
                            letterSpacing: '0.08em'
                          }}>
                            {g.logo || g.name.slice(0, 4).toUpperCase()}
                          </span>
                        </div>

                        <div style={{ position: 'absolute', top: '10px', right: '10px' }}>
                          <span style={{
                            background: g.isActive ? 'rgba(34, 197, 94, 0.25)' : 'rgba(100, 116, 139, 0.25)',
                            border: g.isActive ? '1px solid #22c55e' : '1px solid #64748b',
                            color: g.isActive ? '#4ade80' : '#94a3b8',
                            fontSize: '11px',
                            fontWeight: '700',
                            padding: '2px 8px',
                            borderRadius: '12px'
                          }}>
                            {g.isActive ? 'Actif' : 'Inactif'}
                          </span>
                        </div>
                      </div>

                      {/* Card Content */}
                      <div style={{ padding: '16px', flex: 1, display: 'flex', flexDirection: 'column' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                          <h3 style={{ fontSize: '18px', fontWeight: '800', color: '#fff', margin: 0 }}>
                            {g.name}
                          </h3>
                          <span 
                            title={`Couleur d'accent: ${g.color}`}
                            style={{
                              width: '14px',
                              height: '14px',
                              borderRadius: '50%',
                              background: g.color || '#ff4655',
                              border: '2px solid rgba(255,255,255,0.4)'
                            }}
                          ></span>
                        </div>

                        <div style={{ fontSize: '13px', color: '#94a3b8', marginBottom: '8px' }}>
                          Effectif : <strong style={{ color: g.color || '#fff' }}>{g.mem || 'Non spécifié'}</strong>
                        </div>

                        {/* Joueurs assignés à ce jeu */}
                        {(() => {
                          const assignedPlayers = playersList.filter(p => (p.game || '').toLowerCase() === g.name.toLowerCase());
                          return (
                            <div style={{ background: '#080c14', border: '1px solid #141c2b', borderRadius: '8px', padding: '10px 12px', marginBottom: '14px' }}>
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                                <span style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700' }}>
                                  Roster assigné ({assignedPlayers.length} joueurs)
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedPlayerGameFilter(g.name);
                                    setActiveNav('Gestion des Joueurs');
                                    setPlayerSubTab('roster');
                                  }}
                                  style={{ background: 'none', border: 'none', color: '#38bdf8', fontSize: '11px', fontWeight: '700', cursor: 'pointer', padding: 0 }}
                                >
                                  Gérer Roster →
                                </button>
                              </div>
                              {assignedPlayers.length > 0 ? (
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                  {assignedPlayers.slice(0, 5).map((pl) => (
                                    <span
                                      key={pl._id}
                                      style={{
                                        fontSize: '11px',
                                        color: '#cbd5e1',
                                        background: 'rgba(255,255,255,0.06)',
                                        padding: '2px 6px',
                                        borderRadius: '4px',
                                        border: '1px solid rgba(255,255,255,0.1)'
                                      }}
                                    >
                                      {pl.gamertag} ({pl.role || 'Titulaire'})
                                    </span>
                                  ))}
                                  {assignedPlayers.length > 5 && (
                                    <span style={{ fontSize: '10px', color: '#64748b' }}>+{assignedPlayers.length - 5}</span>
                                  )}
                                </div>
                              ) : (
                                <div style={{ fontSize: '11px', color: '#475569', fontStyle: 'italic' }}>
                                  Aucun joueur encore assigné à cette équipe.
                                </div>
                              )}
                            </div>
                          );
                        })()}

                        <div style={{
                          fontSize: '12px',
                          color: '#64748b',
                          lineHeight: '1.4',
                          minHeight: '34px',
                          marginBottom: '16px',
                          flex: 1
                        }}>
                          {g.description || 'Aucune description rédigée.'}
                        </div>

                        {/* Card Actions */}
                        <div style={{ display: 'flex', gap: '8px', paddingTop: '12px', borderTop: '1px solid #1a2336' }}>
                          <button
                            type="button"
                            className="btn-dash-approve"
                            style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', fontSize: '12px', padding: '6px 12px' }}
                            onClick={() => handleOpenEditGame(g)}
                          >
                            <Edit3 size={14} /> Modifier / Affiche
                          </button>
                          <button
                            type="button"
                            className="btn-dash-reject"
                            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '6px 10px' }}
                            title="Supprimer ce jeu"
                            onClick={() => handleDeleteGame(g._id)}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB: GESTION DU MUSEUM (ARCHIVE DWT) */}
          {activeNav === 'Museum (Archive)' && (
            <div className="dash-card">
              <div className="dash-card-header" style={{ flexWrap: 'wrap', gap: '14px' }}>
                <div>
                  <span className="dash-card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Layers size={20} color="#38bdf8" />
                    Museum DWT • Pièces d'Archives & Drops Historiques ({museumList.length})
                  </span>
                  <div style={{ color: '#94a3b8', fontSize: '13px', marginTop: '4px' }}>
                    Gérez les maillots rétro, drops rares, hoodies collector et pièces d'archives affichés dans le Museum du site.
                  </div>
                </div>
                <button 
                  className="btn-rejoindre" 
                  style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 20px', cursor: 'pointer' }}
                  onClick={handleOpenCreateMuseumItem}
                >
                  <Plus size={16} /> Ajouter une Pièce d'Archive
                </button>
              </div>

              {/* KPI Mini-bar */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px', margin: '20px 0' }}>
                <div style={{ background: '#0a0d14', border: '1px solid #1a2336', borderRadius: '8px', padding: '14px' }}>
                  <div style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700' }}>Total Pièces</div>
                  <div style={{ fontSize: '22px', fontWeight: '900', color: '#fff', marginTop: '4px' }}>{museumList.length}</div>
                </div>
                <div style={{ background: '#0a0d14', border: '1px solid #1a2336', borderRadius: '8px', padding: '14px' }}>
                  <div style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700' }}>Pièces Actives</div>
                  <div style={{ fontSize: '22px', fontWeight: '900', color: '#22c55e', marginTop: '4px' }}>
                    {museumList.filter(m => m.isActive !== false).length}
                  </div>
                </div>
                <div style={{ background: '#0a0d14', border: '1px solid #1a2336', borderRadius: '8px', padding: '14px' }}>
                  <div style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700' }}>Catégories Rares</div>
                  <div style={{ fontSize: '22px', fontWeight: '900', color: '#38bdf8', marginTop: '4px' }}>
                    {new Set(museumList.map(m => m.cat)).size}
                  </div>
                </div>
              </div>

              {/* Grid of Museum Items */}
              {museumList.length === 0 ? (
                <div className="dash-empty-state">
                  Aucune pièce dans le musée pour le moment. Cliquez sur "Ajouter une Pièce d'Archive" pour commencer.
                </div>
              ) : (
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
                  gap: '20px',
                  marginTop: '16px'
                }}>
                  {museumList.map((item) => (
                    <div 
                      key={item._id || item.name}
                      style={{
                        background: '#0d131f',
                        border: '1px solid #1c2638',
                        borderRadius: '10px',
                        overflow: 'hidden',
                        display: 'flex',
                        flexDirection: 'column',
                        boxShadow: '0 4px 15px rgba(0,0,0,0.4)'
                      }}
                    >
                      <div style={{ position: 'relative', height: '220px', background: '#06080e', overflow: 'hidden' }}>
                        {item.image ? (
                          <img 
                            src={getImageUrl(item.image)} 
                            alt={item.name}
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                        ) : (
                          <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b' }}>
                            <ImageIcon size={32} />
                          </div>
                        )}
                        <div style={{ position: 'absolute', top: '10px', left: '10px', display: 'flex', gap: '6px' }}>
                          <span style={{
                            background: 'rgba(6, 8, 14, 0.85)',
                            border: '1px solid rgba(255,255,255,0.2)',
                            color: '#fff',
                            padding: '3px 8px',
                            borderRadius: '4px',
                            fontSize: '11px',
                            fontWeight: '700'
                          }}>
                            {item.cat || 'Archive'} • {item.year || '2023'}
                          </span>
                        </div>
                        <div style={{ position: 'absolute', top: '10px', right: '10px' }}>
                          <button
                            type="button"
                            onClick={() => handleToggleMuseumActive(item)}
                            style={{
                              background: item.isActive !== false ? 'rgba(34, 197, 94, 0.25)' : 'rgba(100, 116, 139, 0.25)',
                              border: item.isActive !== false ? '1px solid #22c55e' : '1px solid #64748b',
                              color: item.isActive !== false ? '#4ade80' : '#94a3b8',
                              fontSize: '11px',
                              fontWeight: '700',
                              padding: '2px 8px',
                              borderRadius: '12px',
                              cursor: 'pointer'
                            }}
                          >
                            {item.isActive !== false ? 'Actif' : 'Masqué'}
                          </button>
                        </div>
                      </div>

                      <div style={{ padding: '16px', flex: 1, display: 'flex', flexDirection: 'column' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                          <h3 style={{ fontSize: '17px', fontWeight: '800', color: '#fff', margin: 0 }}>
                            {item.name}
                          </h3>
                          <span style={{ fontSize: '13px', fontWeight: '800', color: '#38bdf8', fontFamily: '"Orbitron", monospace' }}>
                            {item.price || 'TND 0'}
                          </span>
                        </div>
                        <p style={{ fontSize: '12px', color: '#94a3b8', lineHeight: 1.5, flex: 1, margin: '0 0 16px' }}>
                          {item.desc || 'Aucune description rédigée.'}
                        </p>
                        <div style={{ display: 'flex', gap: '8px', paddingTop: '12px', borderTop: '1px solid #1a2336' }}>
                          <button
                            type="button"
                            className="btn-dash-approve"
                            style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', fontSize: '12px', padding: '6px 12px' }}
                            onClick={() => handleOpenEditMuseumItem(item)}
                          >
                            <Edit3 size={14} /> Modifier
                          </button>
                          <button
                            type="button"
                            className="btn-dash-reject"
                            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '6px 10px' }}
                            title="Supprimer cette pièce"
                            onClick={() => handleDeleteMuseumItem(item._id, item.name)}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB: AFFICHES CINEMATIQUES (HERO SLIDER) */}
          {activeNav === 'Affiches Cinématiques' && (
            <div className="dash-card">
              <div className="dash-card-header" style={{ flexWrap: 'wrap', gap: '14px' }}>
                <div>
                  <span className="dash-card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <SlidersHorizontal size={20} color="var(--red-primary)" />
                    Carrousel & Affiches Cinématiques ({slidesList.length})
                  </span>
                  <div style={{ color: '#94a3b8', fontSize: '13px', marginTop: '4px' }}>
                    Gérez les bannières et scènes cinématographiques plein écran affichées dans le Hero Slider de la page d'accueil.
                  </div>
                </div>
                <button 
                  className="btn-rejoindre" 
                  style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 20px', cursor: 'pointer' }}
                  onClick={handleOpenCreateSlide}
                >
                  <Plus size={16} /> Ajouter une Affiche Cinématique
                </button>
              </div>

              {/* KPI Mini-bar */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px', margin: '20px 0' }}>
                <div style={{ background: '#0a0d14', border: '1px solid #1a2336', borderRadius: '8px', padding: '14px' }}>
                  <div style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700' }}>Total Diapositives</div>
                  <div style={{ fontSize: '22px', fontWeight: '900', color: '#fff', marginTop: '4px' }}>{slidesList.length}</div>
                </div>
                <div style={{ background: '#0a0d14', border: '1px solid #1a2336', borderRadius: '8px', padding: '14px' }}>
                  <div style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700' }}>Affiches Actives</div>
                  <div style={{ fontSize: '22px', fontWeight: '900', color: '#22c55e', marginTop: '4px' }}>
                    {slidesList.filter(s => s.isActive).length}
                  </div>
                </div>
                <div style={{ background: '#0a0d14', border: '1px solid #1a2336', borderRadius: '8px', padding: '14px' }}>
                  <div style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700' }}>Mode Défilement</div>
                  <div style={{ fontSize: '14px', fontWeight: '800', color: '#38bdf8', marginTop: '8px' }}>
                    Carrousel Auto (7s)
                  </div>
                </div>
              </div>

              {/* Grid of slides */}
              {slidesList.length === 0 ? (
                <div className="dash-empty-state">
                  Aucune affiche cinématique configurée. Cliquez sur "Ajouter une Affiche Cinématique" pour créer votre première scène !
                </div>
              ) : (
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))',
                  gap: '20px',
                  marginTop: '16px'
                }}>
                  {slidesList.map((slide, sIdx) => (
                    <div 
                      key={slide._id || sIdx}
                      style={{
                        background: '#0d131f',
                        border: '1px solid #1c2638',
                        borderRadius: '10px',
                        overflow: 'hidden',
                        display: 'flex',
                        flexDirection: 'column',
                        boxShadow: '0 4px 15px rgba(0,0,0,0.4)',
                        transition: 'transform 0.2s, border-color 0.2s'
                      }}
                    >
                      {/* Background Visual Preview */}
                      <div style={{ position: 'relative', height: '190px', background: '#06080e', overflow: 'hidden' }}>
                        {slide.backgroundImage ? (
                          <img 
                            src={getImageUrl(slide.backgroundImage)} 
                            alt={slide.title}
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                        ) : (
                          <div style={{
                            width: '100%',
                            height: '100%',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            background: 'linear-gradient(135deg, rgba(230,0,0,0.1), #0a0a0a)',
                            color: '#64748b',
                            fontSize: '12px'
                          }}>
                            <ImageIcon size={32} style={{ opacity: 0.4, marginBottom: '6px' }} />
                            <span>Aucune affiche</span>
                          </div>
                        )}

                        {/* Dark Gradient Overlay for Cinematic Feel */}
                        <div style={{
                          position: 'absolute',
                          inset: 0,
                          background: 'linear-gradient(to top, rgba(13,19,31,0.95) 0%, rgba(13,19,31,0.3) 50%, rgba(0,0,0,0.6) 100%)'
                        }}></div>

                        {/* Top Badges */}
                        <div style={{ position: 'absolute', top: '10px', left: '10px', display: 'flex', gap: '6px', alignItems: 'center' }}>
                          <span style={{
                            background: 'var(--red-primary)',
                            color: '#fff',
                            padding: '3px 8px',
                            borderRadius: '4px',
                            fontSize: '11px',
                            fontWeight: '900',
                            letterSpacing: '0.05em'
                          }}>
                            #{slide.order !== undefined ? slide.order + 1 : sIdx + 1}
                          </span>
                          <span style={{
                            background: 'rgba(6, 8, 14, 0.85)',
                            border: '1px solid #334155',
                            color: '#cbd5e1',
                            padding: '3px 8px',
                            borderRadius: '4px',
                            fontSize: '11px',
                            fontWeight: '700'
                          }}>
                            {slide.label || 'Collection'}
                          </span>
                        </div>

                        <div style={{ position: 'absolute', top: '10px', right: '10px' }}>
                          <button
                            type="button"
                            onClick={() => handleToggleSlideActive(slide)}
                            style={{
                              background: slide.isActive ? 'rgba(34, 197, 94, 0.25)' : 'rgba(100, 116, 139, 0.25)',
                              border: slide.isActive ? '1px solid #22c55e' : '1px solid #64748b',
                              color: slide.isActive ? '#4ade80' : '#94a3b8',
                              fontSize: '11px',
                              fontWeight: '700',
                              padding: '2px 8px',
                              borderRadius: '12px',
                              cursor: 'pointer'
                            }}
                            title="Cliquer pour activer/désactiver"
                          >
                            {slide.isActive ? '● Actif' : '○ Inactif'}
                          </button>
                        </div>

                        {/* Title inside visual preview */}
                        <div style={{ position: 'absolute', bottom: '12px', left: '14px', right: '14px' }}>
                          <h4 style={{ 
                            fontSize: '16px', 
                            fontWeight: '900', 
                            color: '#fff', 
                            margin: 0, 
                            textTransform: 'uppercase',
                            letterSpacing: '0.05em',
                            textShadow: '0 2px 4px rgba(0,0,0,0.8)'
                          }}>
                            {slide.title}
                          </h4>
                        </div>
                      </div>

                      {/* Card Content & Details */}
                      <div style={{ padding: '14px 16px', flex: 1, display: 'flex', flexDirection: 'column' }}>
                        <p style={{
                          fontSize: '12px',
                          color: '#94a3b8',
                          lineHeight: '1.4',
                          minHeight: '34px',
                          margin: '0 0 12px',
                          flex: 1
                        }}>
                          {slide.subtitle || 'Aucun sous-titre.'}
                        </p>

                        {/* Buttons config preview */}
                        <div style={{ 
                          background: '#070a10', 
                          border: '1px solid #1a2233', 
                          borderRadius: '6px', 
                          padding: '8px 10px', 
                          marginBottom: '14px',
                          fontSize: '11px',
                          color: '#64748b',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '4px'
                        }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span>Btn 1: <strong style={{ color: '#fff' }}>{slide.btn1Text || 'Non défini'}</strong></span>
                            <span style={{ color: '#38bdf8' }}>{slide.btn1Target || '#'}</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span>Btn 2: <strong style={{ color: '#fff' }}>{slide.btn2Text || 'Non défini'}</strong></span>
                            <span style={{ color: '#38bdf8' }}>{slide.btn2Target || '#'}</span>
                          </div>
                        </div>

                        {/* Actions buttons */}
                        <div style={{ display: 'flex', gap: '8px', paddingTop: '10px', borderTop: '1px solid #1a2336' }}>
                          <button
                            type="button"
                            className="btn-dash-approve"
                            style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', fontSize: '12px', padding: '6px 12px' }}
                            onClick={() => handleOpenEditSlide(slide)}
                          >
                            <Edit3 size={14} /> Modifier / Affiche
                          </button>
                          <button
                            type="button"
                            className="btn-dash-reject"
                            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '6px 10px' }}
                            title="Supprimer cette diapositive"
                            onClick={() => handleDeleteSlide(slide._id, slide.title)}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB: GESTION DES SPONSORS & MARQUES PARTENAIRES */}
          {activeNav === 'Sponsors & Marques' && (
            <SponsorsAdminSection showToast={showToast} />
          )}

          {/* TAB: GESTION DES VIDÉOS, TRAILERS & PUBS PRODUITS */}
          {activeNav === 'Vidéos & Trailers' && (
            <div className="dash-card">
              <div className="dash-card-header" style={{ flexWrap: 'wrap', gap: '14px' }}>
                <div>
                  <span className="dash-card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Film size={20} color="var(--red-primary)" />
                    Médiathèque, Trailers & Pubs Produits ({videosList.length})
                  </span>
                  <div style={{ color: '#94a3b8', fontSize: '13px', marginTop: '4px' }}>
                    Gérez le trailer cinématique de l'équipe, les spots publicitaires pour vos articles de boutique et les annonces vidéo.
                  </div>
                </div>
                <button 
                  type="button"
                  className="btn-rejoindre" 
                  style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 20px', cursor: 'pointer' }}
                  onClick={handleOpenCreateVideo}
                >
                  <Plus size={16} /> Ajouter une Vidéo / Trailer
                </button>
              </div>

              {/* KPI Mini-bar */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px', margin: '20px 0' }}>
                <div style={{ background: '#0a0d14', border: '1px solid #1a2336', borderRadius: '8px', padding: '14px' }}>
                  <div style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700' }}>Total Vidéos</div>
                  <div style={{ fontSize: '22px', fontWeight: '900', color: '#fff', marginTop: '4px' }}>{videosList.length}</div>
                </div>
                <div style={{ background: '#0a0d14', border: '1px solid #1a2336', borderRadius: '8px', padding: '14px' }}>
                  <div style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700' }}>Trailer Principal</div>
                  <div style={{ fontSize: '14px', fontWeight: '900', color: '#ff4d4d', marginTop: '8px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {videosList.find(v => v.isMainTrailer)?.title || 'Par défaut'}
                  </div>
                </div>
                <div style={{ background: '#0a0d14', border: '1px solid #1a2336', borderRadius: '8px', padding: '14px' }}>
                  <div style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700' }}>Pubs Boutique</div>
                  <div style={{ fontSize: '22px', fontWeight: '900', color: '#f59e0b', marginTop: '4px' }}>
                    {videosList.filter(v => v.category === 'product_ad').length}
                  </div>
                </div>
                <div style={{ background: '#0a0d14', border: '1px solid #1a2336', borderRadius: '8px', padding: '14px' }}>
                  <div style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700' }}>Annonces Vidéos</div>
                  <div style={{ fontSize: '22px', fontWeight: '900', color: '#38bdf8', marginTop: '4px' }}>
                    {videosList.filter(v => v.category === 'announcement').length}
                  </div>
                </div>
              </div>

              {/* Filter Tabs */}
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '20px' }}>
                {[
                  { id: 'all', label: `Toutes (${videosList.length})` },
                  { id: 'trailer', label: ` Trailers (${videosList.filter(v => v.category === 'trailer').length})` },
                  { id: 'product_ad', label: ` Pubs Produits (${videosList.filter(v => v.category === 'product_ad').length})` },
                  { id: 'announcement', label: ` Annonces (${videosList.filter(v => v.category === 'announcement').length})` },
                  { id: 'match_highlight', label: ` Matchs (${videosList.filter(v => v.category === 'match_highlight').length})` }
                ].map(tab => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setVideoFilter(tab.id)}
                    style={{
                      background: videoFilter === tab.id ? 'var(--red-primary)' : 'rgba(255,255,255,0.04)',
                      border: videoFilter === tab.id ? '1px solid var(--red-primary)' : '1px solid rgba(255,255,255,0.1)',
                      color: videoFilter === tab.id ? '#fff' : '#94a3b8',
                      padding: '6px 14px',
                      borderRadius: '20px',
                      fontSize: '12px',
                      fontWeight: '700',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      fontFamily: 'inherit'
                    }}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Grid of videos */}
              {videosList.filter(v => videoFilter === 'all' || v.category === videoFilter).length === 0 ? (
                <div className="dash-empty-state">
                  Aucune vidéo trouvée dans cette catégorie. Cliquez sur "Ajouter une Vidéo / Trailer" pour publier votre premier contenu !
                </div>
              ) : (
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))',
                  gap: '20px',
                  marginTop: '16px'
                }}>
                  {videosList.filter(v => videoFilter === 'all' || v.category === videoFilter).map((video, vIdx) => {
                    const isMain = video.isMainTrailer;
                    return (
                      <div 
                        key={video._id || vIdx}
                        style={{
                          background: '#0d131f',
                          border: isMain ? '2px solid #e60000' : '1px solid #1c2638',
                          borderRadius: '10px',
                          overflow: 'hidden',
                          display: 'flex',
                          flexDirection: 'column',
                          boxShadow: isMain ? '0 0 25px rgba(230,0,0,0.3)' : '0 4px 15px rgba(0,0,0,0.4)',
                          transition: 'transform 0.2s, border-color 0.2s',
                          position: 'relative'
                        }}
                      >
                        {/* Video Thumbnail Preview */}
                        <div 
                          style={{ position: 'relative', height: '180px', background: '#06080e', overflow: 'hidden', cursor: 'pointer' }}
                          onClick={() => setPreviewVideoModal(video)}
                          title="Cliquer pour prévisualiser la vidéo"
                        >
                          <img 
                            src={getImageUrl(video.thumbnail || '/backgrounds/hero-gaming-bg.jpg')} 
                            alt={video.title}
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />

                          {/* Overlay play button */}
                          <div style={{
                            position: 'absolute',
                            inset: 0,
                            background: 'rgba(0,0,0,0.45)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            transition: 'background 0.2s'
                          }}>
                            <div style={{
                              width: '44px',
                              height: '44px',
                              borderRadius: '50%',
                              background: 'rgba(230,0,0,0.9)',
                              boxShadow: '0 0 20px rgba(230,0,0,0.6)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center'
                            }}>
                              <Play size={20} color="#fff" style={{ marginLeft: '2px' }} />
                            </div>
                          </div>

                          {/* Top Left Badges */}
                          <div style={{ position: 'absolute', top: '10px', left: '10px', display: 'flex', flexDirection: 'column', gap: '4px', zIndex: 2 }}>
                            {isMain && (
                              <span style={{
                                background: 'linear-gradient(135deg, #e60000, #ff4d4d)',
                                color: '#fff',
                                padding: '3px 8px',
                                borderRadius: '4px',
                                fontSize: '10px',
                                fontWeight: '900',
                                letterSpacing: '0.05em',
                                boxShadow: '0 0 10px rgba(230,0,0,0.6)',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '4px'
                              }}>
                                <Sparkles size={11} />  TRAILER PRINCIPAL
                              </span>
                            )}
                            <span style={{
                              background: video.category === 'product_ad' ? 'rgba(245, 158, 11, 0.9)' : video.category === 'announcement' ? 'rgba(56, 189, 248, 0.9)' : 'rgba(6, 8, 14, 0.85)',
                              color: '#fff',
                              border: '1px solid rgba(255,255,255,0.2)',
                              padding: '2px 7px',
                              borderRadius: '4px',
                              fontSize: '10px',
                              fontWeight: '800'
                            }}>
                              {video.category === 'trailer' ? ' TRAILER' : video.category === 'product_ad' ? ' PUB PRODUIT' : video.category === 'announcement' ? ' ANNONCE' : ' MATCH'}
                            </span>
                            <span style={{
                              background: video.videoUrl?.startsWith('/uploads/') || /\.(mp4|webm|mov|ogg|mkv|m4v)(\?.*)?$/i.test(video.videoUrl || '') ? 'rgba(34, 197, 94, 0.2)' : 'rgba(230, 0, 0, 0.2)',
                              color: video.videoUrl?.startsWith('/uploads/') || /\.(mp4|webm|mov|ogg|mkv|m4v)(\?.*)?$/i.test(video.videoUrl || '') ? '#22c55e' : '#ff4d4d',
                              border: video.videoUrl?.startsWith('/uploads/') || /\.(mp4|webm|mov|ogg|mkv|m4v)(\?.*)?$/i.test(video.videoUrl || '') ? '1px solid rgba(34, 197, 94, 0.4)' : '1px solid rgba(230, 0, 0, 0.4)',
                              padding: '2px 7px',
                              borderRadius: '4px',
                              fontSize: '9px',
                              fontWeight: '900',
                              letterSpacing: '0.04em'
                            }}>
                              {video.videoUrl?.startsWith('/uploads/') || /\.(mp4|webm|mov|ogg|mkv|m4v)(\?.*)?$/i.test(video.videoUrl || '') ? ' MP4 LOCAL' : ' YOUTUBE'}
                            </span>
                          </div>

                          {/* Duration bottom-right */}
                          {video.duration && (
                            <span style={{
                              position: 'absolute',
                              bottom: '8px',
                              right: '8px',
                              background: 'rgba(0,0,0,0.85)',
                              color: '#fff',
                              padding: '2px 6px',
                              borderRadius: '4px',
                              fontSize: '10px',
                              fontWeight: '700'
                            }}>
                              {video.duration}
                            </span>
                          )}

                          {/* Active Status top-right */}
                          <div style={{ position: 'absolute', top: '10px', right: '10px' }} onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() => handleToggleVideoActive(video)}
                              style={{
                                background: video.isActive ? 'rgba(34, 197, 94, 0.25)' : 'rgba(100, 116, 139, 0.25)',
                                border: video.isActive ? '1px solid #22c55e' : '1px solid #64748b',
                                color: video.isActive ? '#4ade80' : '#94a3b8',
                                fontSize: '10px',
                                fontWeight: '700',
                                padding: '2px 8px',
                                borderRadius: '12px',
                                cursor: 'pointer'
                              }}
                              title="Activer ou masquer cette vidéo sur le site"
                            >
                              {video.isActive ? '● En ligne' : '○ Masquée'}
                            </button>
                          </div>
                        </div>

                        {/* Card Content & Details */}
                        <div style={{ padding: '14px 16px', flex: 1, display: 'flex', flexDirection: 'column' }}>
                          <h4 style={{ 
                            fontSize: '15px', 
                            fontWeight: '800', 
                            color: '#fff', 
                            margin: '0 0 4px', 
                            lineHeight: '1.3'
                          }}>
                            {video.title}
                          </h4>

                          {video.subtitle && (
                            <div style={{ fontSize: '12px', color: '#38bdf8', fontWeight: '600', marginBottom: '8px' }}>
                              {video.subtitle}
                            </div>
                          )}

                          <p style={{
                            fontSize: '12px',
                            color: '#94a3b8',
                            lineHeight: '1.4',
                            minHeight: '34px',
                            margin: '0 0 10px',
                            flex: 1,
                            overflow: 'hidden',
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical'
                          }}>
                            {video.description || 'Aucune description.'}
                          </p>

                          {/* CTA info pill */}
                          {video.ctaText && video.ctaLink && (
                            <div style={{
                              background: '#070a10',
                              border: '1px solid #1a2233',
                              borderRadius: '6px',
                              padding: '6px 10px',
                              marginBottom: '12px',
                              fontSize: '11px',
                              color: '#64748b',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center'
                            }}>
                              <span style={{ color: '#cbd5e1' }}>Bouton: <strong>{video.ctaText}</strong></span>
                              <span style={{ color: '#38bdf8', fontSize: '10px' }}>{video.ctaLink}</span>
                            </div>
                          )}

                          {/* Stats info */}
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#64748b', marginBottom: '12px' }}>
                            <span>{video.views || '0 vues'}</span>
                            <span>Ordre: #{video.order !== undefined ? video.order : 0}</span>
                          </div>

                          {/* Action Buttons */}
                          <div style={{ display: 'flex', gap: '6px', paddingTop: '10px', borderTop: '1px solid #1a2336' }}>
                            {!isMain && (
                              <button
                                type="button"
                                className="btn-dash-approve"
                                style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px', fontSize: '11px', padding: '6px 8px', background: 'rgba(230,0,0,0.15)', borderColor: 'rgba(230,0,0,0.5)', color: '#ff4d4d' }}
                                onClick={() => handleSetMainTrailer(video)}
                                title="Mettre cette vidéo en vedette comme Trailer Principal sur le site"
                              >
                                <Star size={13} /> Trailer Vedette
                              </button>
                            )}

                            <button
                              type="button"
                              className="btn-dash-approve"
                              style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px', fontSize: '11px', padding: '6px 8px' }}
                              onClick={() => handleOpenEditVideo(video)}
                              title="Modifier la vidéo"
                            >
                              <Edit3 size={13} /> Modifier
                            </button>

                            <button
                              type="button"
                              className="btn-dash-reject"
                              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '6px 10px' }}
                              title="Supprimer cette vidéo"
                              onClick={() => handleDeleteVideo(video._id, video.title)}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB: COMPTEUR D'ATTENTE & EVENEMENTS (COUNTDOWN) */}
          {activeNav === 'Compte à Rebours' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              
              {/* Header Card */}
              <div className="dash-card">
                <div className="dash-card-header" style={{ flexWrap: 'wrap', gap: '14px' }}>
                  <div>
                    <span className="dash-card-title" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <Timer size={22} color="var(--red-primary)" />
                      Compteur d'Attente de l'Événement (Compte à Rebours)
                    </span>
                    <div style={{ color: '#94a3b8', fontSize: '13px', marginTop: '4px' }}>
                      Réglez l'événement en vedette, son titre et la date limite du compte à rebours affiché sur la page d'accueil du site.
                    </div>
                  </div>
                  <button
                    className="btn-rejoindre"
                    style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 20px', cursor: 'pointer' }}
                    onClick={handleOpenCreateCountdown}
                  >
                    <Plus size={16} /> Programmer un Nouvel Événement
                  </button>
                </div>

                {/* KPI Overview Bar */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', marginTop: '16px' }}>
                  <div style={{ background: '#0a0d14', border: '1px solid #1a2336', borderRadius: '8px', padding: '14px' }}>
                    <div style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700' }}>Événement Actif</div>
                    <div style={{ fontSize: '15px', fontWeight: '800', color: '#fff', marginTop: '6px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {activeCountdown?.title || 'Aucun'}
                    </div>
                  </div>
                  <div style={{ background: '#0a0d14', border: '1px solid #1a2336', borderRadius: '8px', padding: '14px' }}>
                    <div style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700' }}>Statut Affichage</div>
                    <div style={{ fontSize: '15px', fontWeight: '800', color: activeCountdown?.isActive ? '#22c55e' : '#f87171', marginTop: '6px' }}>
                      {activeCountdown?.isActive ? '● En Direct sur la Page d\'Accueil' : '○ Masqué / Inactif'}
                    </div>
                  </div>
                  <div style={{ background: '#0a0d14', border: '1px solid #1a2336', borderRadius: '8px', padding: '14px' }}>
                    <div style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700' }}>Temps Restant Estimé</div>
                    <div style={{ fontSize: '15px', fontWeight: '800', color: '#38bdf8', marginTop: '6px' }}>
                      {previewTimeLeft.days}j {previewTimeLeft.hours}h {previewTimeLeft.mins}m {previewTimeLeft.secs}s
                    </div>
                  </div>
                  <div style={{ background: '#0a0d14', border: '1px solid #1a2336', borderRadius: '8px', padding: '14px' }}>
                    <div style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700' }}>Total Événements</div>
                    <div style={{ fontSize: '15px', fontWeight: '800', color: '#fff', marginTop: '6px' }}>
                      {countdownList.length} configuré{countdownList.length > 1 ? 's' : ''}
                    </div>
                  </div>
                </div>
              </div>

              {/* SECTION: APERÇU EN DIRECT DU SITE (CYBER PREVIEW) */}
              <div className="dash-card" style={{
                background: 'radial-gradient(ellipse at top, #0f0a1c 0%, #06080e 80%)',
                border: '1px solid rgba(230,0,0,0.4)',
                boxShadow: '0 8px 32px rgba(0,0,0,0.7)',
                position: 'relative',
                overflow: 'hidden'
              }}>
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '20px',
                  borderBottom: '1px solid #1a2336',
                  paddingBottom: '12px'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--red-primary)', fontSize: '12px', fontWeight: '800', letterSpacing: '0.15em', textTransform: 'uppercase' }}>
                    <Eye size={16} /> Aperçu en Temps Réel (Comme sur la page d'accueil)
                  </div>
                  <span style={{
                    fontSize: '11px',
                    fontWeight: '700',
                    color: countdownFormData.isActive ? '#22c55e' : '#94a3b8',
                    background: countdownFormData.isActive ? 'rgba(34,197,94,0.12)' : 'rgba(148,163,184,0.12)',
                    padding: '2px 10px',
                    borderRadius: '12px',
                    border: `1px solid ${countdownFormData.isActive ? 'rgba(34,197,94,0.3)' : '#334155'}`
                  }}>
                    {countdownFormData.isActive ? '● Visible sur le site' : '○ Masqué sur le site'}
                  </span>
                </div>

                {/* The actual live countdown preview element */}
                <div style={{ textAlign: 'center', padding: '20px 10px' }}>
                  {countdownFormData.badge && (
                    <div style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      background: 'rgba(230, 0, 0, 0.15)',
                      border: '1px solid rgba(230, 0, 0, 0.4)',
                      color: 'var(--red-primary)',
                      fontSize: '11px',
                      fontWeight: '800',
                      letterSpacing: '0.2em',
                      padding: '3px 12px',
                      borderRadius: '20px',
                      textTransform: 'uppercase',
                      marginBottom: '10px'
                    }}>
                      <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--red-primary)', display: 'inline-block', boxShadow: '0 0 8px #ff0000' }}></span>
                      {countdownFormData.badge}
                    </div>
                  )}

                  <div style={{
                    fontFamily: 'Rajdhani, sans-serif',
                    fontSize: '12px',
                    fontWeight: '600',
                    letterSpacing: '0.28em',
                    color: '#94a3b8',
                    textTransform: 'uppercase',
                    marginBottom: '6px'
                  }}>
                    {countdownFormData.subtitle || '— Next Major Event —'}
                  </div>

                  <h2 style={{
                    fontFamily: 'Orbitron, monospace',
                    fontSize: 'clamp(20px, 3vw, 32px)',
                    fontWeight: '800',
                    color: '#fff',
                    textTransform: 'uppercase',
                    margin: '0 auto 16px',
                    letterSpacing: '0.04em'
                  }}>
                    {countdownFormData.title || 'DWT Summer Championship 2026'}
                  </h2>

                  {countdownFormData.description && (
                    <p style={{
                      color: '#94a3b8',
                      fontSize: '14px',
                      maxWidth: '600px',
                      margin: '0 auto 24px',
                      lineHeight: '1.6'
                    }}>
                      {countdownFormData.description}
                    </p>
                  )}

                  {/* Timer preview digits */}
                  <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '14px', flexWrap: 'wrap', margin: '20px 0' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
                      <div style={{
                        fontFamily: 'Orbitron, monospace',
                        fontSize: 'clamp(36px, 5vw, 64px)',
                        fontWeight: '900',
                        color: '#fff',
                        lineHeight: 1,
                        minWidth: '90px',
                        textShadow: '0 0 20px rgba(255,255,255,0.2)'
                      }}>
                        {previewTimeLeft.days}
                      </div>
                      <div style={{ fontFamily: 'Rajdhani', fontSize: '11px', fontWeight: '700', letterSpacing: '0.2em', color: '#64748b', textTransform: 'uppercase' }}>Jours</div>
                    </div>
                    <div style={{ fontFamily: 'Orbitron', fontSize: 'clamp(24px, 4vw, 44px)', fontWeight: '900', color: 'var(--red-primary)', paddingBottom: '16px' }}>:</div>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
                      <div style={{
                        fontFamily: 'Orbitron, monospace',
                        fontSize: 'clamp(36px, 5vw, 64px)',
                        fontWeight: '900',
                        color: '#fff',
                        lineHeight: 1,
                        minWidth: '90px',
                        textShadow: '0 0 20px rgba(255,255,255,0.2)'
                      }}>
                        {previewTimeLeft.hours}
                      </div>
                      <div style={{ fontFamily: 'Rajdhani', fontSize: '11px', fontWeight: '700', letterSpacing: '0.2em', color: '#64748b', textTransform: 'uppercase' }}>Heures</div>
                    </div>
                    <div style={{ fontFamily: 'Orbitron', fontSize: 'clamp(24px, 4vw, 44px)', fontWeight: '900', color: 'var(--red-primary)', paddingBottom: '16px' }}>:</div>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
                      <div style={{
                        fontFamily: 'Orbitron, monospace',
                        fontSize: 'clamp(36px, 5vw, 64px)',
                        fontWeight: '900',
                        color: '#fff',
                        lineHeight: 1,
                        minWidth: '90px',
                        textShadow: '0 0 20px rgba(255,255,255,0.2)'
                      }}>
                        {previewTimeLeft.mins}
                      </div>
                      <div style={{ fontFamily: 'Rajdhani', fontSize: '11px', fontWeight: '700', letterSpacing: '0.2em', color: '#64748b', textTransform: 'uppercase' }}>Minutes</div>
                    </div>
                    <div style={{ fontFamily: 'Orbitron', fontSize: 'clamp(24px, 4vw, 44px)', fontWeight: '900', color: 'var(--red-primary)', paddingBottom: '16px' }}>:</div>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
                      <div style={{
                        fontFamily: 'Orbitron, monospace',
                        fontSize: 'clamp(36px, 5vw, 64px)',
                        fontWeight: '900',
                        color: '#fff',
                        lineHeight: 1,
                        minWidth: '90px',
                        textShadow: '0 0 20px rgba(255,255,255,0.2)'
                      }}>
                        {previewTimeLeft.secs}
                      </div>
                      <div style={{ fontFamily: 'Rajdhani', fontSize: '11px', fontWeight: '700', letterSpacing: '0.2em', color: '#64748b', textTransform: 'uppercase' }}>Secondes</div>
                    </div>
                  </div>

                  {countdownFormData.buttonText && (
                    <div style={{ marginTop: '20px' }}>
                      <span className="btn-rejoindre" style={{ padding: '10px 28px', fontSize: '13px', display: 'inline-block' }}>
                        {countdownFormData.buttonText}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* FORMULAIRE DE CONFIGURATION PRINCIPALE DU COMPTEUR (CYBER DESIGN) */}
              <div className="dash-card" style={{
                background: 'linear-gradient(180deg, rgba(13, 18, 30, 0.95) 0%, rgba(8, 11, 18, 0.98) 100%)',
                border: '1px solid #1c263c',
                boxShadow: '0 8px 30px rgba(0,0,0,0.6)'
              }}>
                <div className="dash-card-header" style={{ flexWrap: 'wrap', gap: '14px', borderBottom: '1px solid #1c263c', paddingBottom: '16px' }}>
                  <div>
                    <span className="dash-card-title" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <SlidersHorizontal size={20} color="var(--red-primary)" />
                      Configuration Avancée de l'Événement & du Compteur
                    </span>
                    <div style={{ color: '#94a3b8', fontSize: '13px', marginTop: '4px' }}>
                      Renseignez les informations de l'événement ci-dessous. Les modifications s'appliquent en temps réel sur la page d'accueil.
                    </div>
                  </div>
                  {activeCountdown && (
                    <span style={{
                      fontSize: '11px',
                      fontWeight: '800',
                      padding: '4px 12px',
                      borderRadius: '20px',
                      background: countdownFormData.isActive ? 'rgba(34,197,94,0.15)' : 'rgba(148,163,184,0.15)',
                      color: countdownFormData.isActive ? '#22c55e' : '#94a3b8',
                      border: `1px solid ${countdownFormData.isActive ? 'rgba(34,197,94,0.35)' : '#334155'}`
                    }}>
                      {countdownFormData.isActive ? '● COMPTEUR EN DIRECT' : '○ COMPTEUR DÉSACTIVÉ'}
                    </span>
                  )}
                </div>

                <form onSubmit={handleSaveCountdown} style={{ marginTop: '20px' }}>
                  
                  {/* SECTION 1: IDENTITÉ DE L'ÉVÉNEMENT */}
                  <div className="cyber-form-section">
                    <div className="cyber-section-header">
                      <div className="cyber-section-title">
                        <Trophy size={16} color="var(--red-primary)" /> 1. Identité de l'Événement & Titre
                      </div>
                      <span style={{ fontSize: '11px', color: '#64748b' }}>Textes mis en valeur sur le site</span>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '20px' }}>
                      {/* CHAMP: TITRE */}
                      <div className="dash-form-group" style={{ margin: 0 }}>
                        <label className="dash-form-label" style={{ display: 'flex', justifyContent: 'space-between', color: '#fff', fontWeight: '800' }}>
                          <span>Titre de l'Événement *</span>
                          <span style={{ fontSize: '11px', color: 'var(--red-primary)' }}>Obligatoire</span>
                        </label>
                        <input
                          type="text"
                          className="cyber-form-input"
                          placeholder="ex: DWT Summer Championship 2026"
                          value={countdownFormData.title}
                          onChange={(e) => setCountdownFormData({ ...countdownFormData, title: e.target.value })}
                          required
                          style={{ fontSize: '15px', fontWeight: '700', letterSpacing: '0.02em', color: '#fff' }}
                        />
                        {/* Suggestions de titres rapides */}
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
                          <span style={{ fontSize: '10px', color: '#64748b', alignSelf: 'center', marginRight: '4px' }}>Suggestions :</span>
                          {[
                            'DWT Summer Championship 2026',
                            'Valorant Pro Series Grand Finals',
                            'Dark Wolf Alpha Drop 2.0',
                            'FC 25 International Cup'
                          ].map(t => (
                            <button
                              key={t}
                              type="button"
                              className={`cyber-chip ${countdownFormData.title === t ? 'active' : ''}`}
                              onClick={() => setCountdownFormData({ ...countdownFormData, title: t })}
                            >
                              {t}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* CHAMP: SOUS-TITRE / TYPE */}
                      <div className="dash-form-group" style={{ margin: 0 }}>
                        <label className="dash-form-label" style={{ color: '#fff', fontWeight: '800' }}>
                          Type d'Événement / Sous-titre
                        </label>
                        <input
                          type="text"
                          className="cyber-form-input"
                          placeholder="ex: — Next Major Event — ou Grande Finale"
                          value={countdownFormData.subtitle}
                          onChange={(e) => setCountdownFormData({ ...countdownFormData, subtitle: e.target.value })}
                          style={{ fontSize: '14px', color: '#e2e8f0' }}
                        />
                        {/* Suggestions de sous-titres rapides */}
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
                          <span style={{ fontSize: '10px', color: '#64748b', alignSelf: 'center', marginRight: '4px' }}>Presets :</span>
                          {[
                            '— Next Major Event —',
                            'Grande Finale Mondiale',
                            'Tournoi Officiel Esport',
                            'Drop Exclusif Dark Lab',
                            'Match Showcase'
                          ].map(st => (
                            <button
                              key={st}
                              type="button"
                              className={`cyber-chip ${countdownFormData.subtitle === st ? 'active' : ''}`}
                              onClick={() => setCountdownFormData({ ...countdownFormData, subtitle: st })}
                            >
                              {st}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* SECTION 2: PROGRAMMATION TEMPORELLE & DATE CIBLE */}
                  <div className="cyber-form-section">
                    <div className="cyber-section-header">
                      <div className="cyber-section-title">
                        <Calendar size={16} color="#38bdf8" /> 2. Date & Heure Cibles du Compte à Rebours
                      </div>
                      {/* Raccourcis temporels */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '11px', color: '#94a3b8', marginRight: '4px' }}>Raccourcis :</span>
                        {[
                          { label: '+24h', days: 1 },
                          { label: '+3 jours', days: 3 },
                          { label: '+7 jours', days: 7 },
                          { label: '+14 jours', days: 14 },
                          { label: '+30 jours', days: 30 },
                          { label: '+3 mois', days: 90 }
                        ].map(preset => (
                          <button
                            key={preset.label}
                            type="button"
                            className="cyber-chip"
                            onClick={() => handleApplyDatePreset(preset.days)}
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="dash-form-group" style={{ margin: 0 }}>
                      <input
                        type="datetime-local"
                        className="cyber-form-input"
                        value={countdownFormData.targetDate}
                        onChange={(e) => setCountdownFormData({ ...countdownFormData, targetDate: e.target.value })}
                        required
                        style={{
                          fontSize: '16px',
                          color: '#38bdf8',
                          fontWeight: '800',
                          fontFamily: 'Orbitron, monospace',
                          padding: '14px 18px',
                          background: '#070a14',
                          border: '1px solid #1e2c45'
                        }}
                      />
                    </div>

                    {/* Rappel lisible en français & temps restant estimé */}
                    {countdownFormData.targetDate && (
                      <div style={{
                        marginTop: '12px',
                        padding: '10px 16px',
                        background: '#070a10',
                        borderRadius: '6px',
                        border: '1px solid #1a2233',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '10px',
                        fontSize: '12px'
                      }}>
                        <div style={{ color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <Clock size={14} color="#38bdf8" />
                          <span>
                            Prévu pour : <strong style={{ color: '#fff' }}>{new Date(countdownFormData.targetDate).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</strong>
                          </span>
                        </div>
                        <div style={{
                          color: new Date(countdownFormData.targetDate) < new Date() ? '#f87171' : '#22c55e',
                          fontWeight: '800',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px'
                        }}>
                          {new Date(countdownFormData.targetDate) < new Date() ? (
                            ' Date déjà expirée (Événement en direct)'
                          ) : (
                            `⏳ Temps restant : ${previewTimeLeft.days}j ${previewTimeLeft.hours}h ${previewTimeLeft.mins}m ${previewTimeLeft.secs}s`
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* SECTION 3: DISCIPLINE, JEU & BADGE */}
                  <div className="cyber-form-section">
                    <div className="cyber-section-header">
                      <div className="cyber-section-title">
                        <Gamepad2 size={16} color="#a855f7" /> 3. Discipline, Roster & Badge de Mise en Avant
                      </div>
                      <span style={{ fontSize: '11px', color: '#64748b' }}>Associer un jeu officiel et une étiquette</span>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '20px' }}>
                      {/* CHAMP: JEU OU ROSTER */}
                      <div className="dash-form-group" style={{ margin: 0 }}>
                        <label className="dash-form-label" style={{ color: '#fff', fontWeight: '800' }}>
                          Jeu ou Roster Associé
                        </label>
                        <input
                          type="text"
                          className="cyber-form-input"
                          placeholder="ex: Valorant, FC 25, Boutique Dark Lab..."
                          value={countdownFormData.game}
                          onChange={(e) => setCountdownFormData({ ...countdownFormData, game: e.target.value })}
                        />
                        {/* Suggestions de jeux */}
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
                          {[
                            'Valorant',
                            'FC 25',
                            'Counter-Strike 2',
                            'Rocket League',
                            'Fortnite',
                            'Boutique Dark Lab'
                          ].map(g => (
                            <button
                              key={g}
                              type="button"
                              className={`cyber-chip ${countdownFormData.game === g ? 'active' : ''}`}
                              onClick={() => setCountdownFormData({ ...countdownFormData, game: g })}
                            >
                              {g}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* CHAMP: BADGE DE MISE EN AVANT */}
                      <div className="dash-form-group" style={{ margin: 0 }}>
                        <label className="dash-form-label" style={{ color: '#fff', fontWeight: '800' }}>
                          Badge de Mise en Avant
                        </label>
                        <input
                          type="text"
                          className="cyber-form-input"
                          placeholder="ex: ÉVÉNEMENT MAJEUR, DROP ALPHA..."
                          value={countdownFormData.badge}
                          onChange={(e) => setCountdownFormData({ ...countdownFormData, badge: e.target.value })}
                        />
                        {/* Suggestions de badges */}
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
                          {[
                            'ÉVÉNEMENT MAJEUR',
                            'FINALE MONDIALE',
                            'DROP LIMITÉ',
                            'TOURNOI OFFICIEL',
                            'EN DIRECT'
                          ].map(b => (
                            <button
                              key={b}
                              type="button"
                              className={`cyber-chip ${countdownFormData.badge === b ? 'active' : ''}`}
                              onClick={() => setCountdownFormData({ ...countdownFormData, badge: b })}
                            >
                              {b}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* SECTION 4: CALL TO ACTION (BOUTON DE REDIRECTION) */}
                  <div className="cyber-form-section">
                    <div className="cyber-section-header">
                      <div className="cyber-section-title">
                        <Zap size={16} color="#eab308" /> 4. Bouton d'Action & Redirection Visiteurs
                      </div>
                      <span style={{ fontSize: '11px', color: '#64748b' }}>Permet aux visiteurs d'accéder au tournoi ou à la boutique</span>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '20px' }}>
                      {/* CHAMP: TEXTE DU BOUTON */}
                      <div className="dash-form-group" style={{ margin: 0 }}>
                        <label className="dash-form-label" style={{ color: '#fff', fontWeight: '800' }}>
                          Texte du Bouton (CTA)
                        </label>
                        <input
                          type="text"
                          className="cyber-form-input"
                          placeholder="ex: Voir le Tournoi, Découvrir le Drop, Rejoindre..."
                          value={countdownFormData.buttonText}
                          onChange={(e) => setCountdownFormData({ ...countdownFormData, buttonText: e.target.value })}
                        />
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
                          {[
                            'Voir le Tournoi',
                            'Découvrir le Drop',
                            'Rejoindre la Meute',
                            'Voir les Détails'
                          ].map(btnT => (
                            <button
                              key={btnT}
                              type="button"
                              className={`cyber-chip ${countdownFormData.buttonText === btnT ? 'active' : ''}`}
                              onClick={() => setCountdownFormData({ ...countdownFormData, buttonText: btnT })}
                            >
                              {btnT}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* CHAMP: LIEN / CIBLE DU BOUTON */}
                      <div className="dash-form-group" style={{ margin: 0 }}>
                        <label className="dash-form-label" style={{ color: '#fff', fontWeight: '800' }}>
                          Lien / Cible du Bouton
                        </label>
                        <input
                          type="text"
                          className="cyber-form-input"
                          placeholder="ex: #tournois, #shop, ou https://..."
                          value={countdownFormData.buttonLink}
                          onChange={(e) => setCountdownFormData({ ...countdownFormData, buttonLink: e.target.value })}
                        />
                        {/* Raccourcis de cibles de section */}
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
                          {[
                            { label: '#tournois (Matchs)', val: '#tournois' },
                            { label: '#shop (Boutique)', val: '#shop' },
                            { label: '#teams (Roster)', val: '#teams' },
                            { label: '#join (Tryouts)', val: '#join' }
                          ].map(t => (
                            <button
                              key={t.val}
                              type="button"
                              className={`cyber-chip ${countdownFormData.buttonLink === t.val ? 'active' : ''}`}
                              onClick={() => setCountdownFormData({ ...countdownFormData, buttonLink: t.val })}
                            >
                              {t.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* SECTION 5: DESCRIPTION DE L'ÉVÉNEMENT */}
                  <div className="cyber-form-section">
                    <div className="cyber-section-header">
                      <div className="cyber-section-title">
                        <FileText size={16} color="#94a3b8" /> 5. Description / Détails de l'Événement
                      </div>
                      <span style={{ fontSize: '11px', color: '#64748b' }}>Texte affiché sous le titre de l'événement</span>
                    </div>

                    <div className="dash-form-group" style={{ margin: 0 }}>
                      <textarea
                        className="cyber-form-textarea"
                        rows={3}
                        placeholder="Donnez quelques détails sur ce qui attend la communauté lors de cet événement..."
                        value={countdownFormData.description}
                        onChange={(e) => setCountdownFormData({ ...countdownFormData, description: e.target.value })}
                        style={{ resize: 'vertical', lineHeight: '1.6' }}
                      />
                    </div>
                  </div>

                  {/* SECTION 6: INTERRUPTEUR SWITCH VISIBILITÉ CYBER */}
                  <div 
                    className="cyber-switch-container"
                    onClick={() => setCountdownFormData({ ...countdownFormData, isActive: !countdownFormData.isActive })}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                      <div className={`cyber-switch-track ${countdownFormData.isActive ? 'on' : ''}`}>
                        <div className="cyber-switch-thumb" />
                      </div>
                      <div>
                        <div style={{ color: '#fff', fontSize: '14px', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '8px' }}>
                          Activer ce compte à rebours sur la page d'accueil du site
                        </div>
                        <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                          {countdownFormData.isActive 
                            ? "L'événement et son compte à rebours sont immédiatement visibles par tous les visiteurs sur le site."
                            : "Le compte à rebours est masqué sur la page d'accueil (brouillon administrateur)."}
                        </div>
                      </div>
                    </div>

                    <span style={{
                      fontSize: '11px',
                      fontWeight: '800',
                      padding: '4px 12px',
                      borderRadius: '16px',
                      background: countdownFormData.isActive ? 'rgba(34,197,94,0.15)' : 'rgba(239,68,68,0.15)',
                      color: countdownFormData.isActive ? '#22c55e' : '#f87171',
                      border: `1px solid ${countdownFormData.isActive ? '#22c55e' : '#f87171'}`
                    }}>
                      {countdownFormData.isActive ? '● EN LIGNE' : '○ MASQUÉ'}
                    </span>
                  </div>

                  {/* BOUTON D'ENREGISTREMENT & ACTION */}
                  <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '14px', marginTop: '24px' }}>
                    <button
                      type="submit"
                      className="btn-rejoindre"
                      disabled={savingCountdown}
                      style={{
                        padding: '14px 38px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        fontSize: '15px',
                        fontWeight: '800',
                        cursor: savingCountdown ? 'not-allowed' : 'pointer',
                        background: 'linear-gradient(135deg, #e60000 0%, #a80000 100%)',
                        boxShadow: '0 4px 25px rgba(230, 0, 0, 0.45)',
                        borderRadius: '6px'
                      }}
                    >
                      {savingCountdown ? (
                        <>
                          <RefreshCw size={18} className="animate-spin" /> Enregistrement en cours...
                        </>
                      ) : (
                        <>
                          <Check size={20} /> Enregistrer et Publier le Compteur
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>

              {/* LISTE DE TOUS LES EVENEMENTS CONFIGURÉS */}
              <div className="dash-card">
                <div className="dash-card-header" style={{ flexWrap: 'wrap', gap: '10px' }}>
                  <div>
                    <span className="dash-card-title">Tous les Événements & Historique ({countdownList.length})</span>
                    <div style={{ color: '#94a3b8', fontSize: '13px', marginTop: '2px' }}>
                      Sélectionnez un événement en un clic pour le définir comme compte à rebours officiel du site.
                    </div>
                  </div>
                  <button
                    className="dash-subtab-btn"
                    onClick={handleOpenCreateCountdown}
                    style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                  >
                    <Plus size={14} /> Nouvel Événement
                  </button>
                </div>

                <div className="dash-list-col" style={{ marginTop: '16px' }}>
                  {countdownList.length === 0 ? (
                    <div className="dash-empty-state">
                      Aucun événement enregistré. Créez-en un pour lancer votre premier compte à rebours !
                    </div>
                  ) : (
                    countdownList.map((item) => {
                      const isCurrentActive = item._id === activeCountdown?._id || item.isActive;
                      const dateObj = item.targetDate ? new Date(item.targetDate) : null;
                      const isPast = dateObj ? dateObj < new Date() : false;

                      return (
                        <div
                          key={item._id}
                          className="dash-list-item-row"
                          style={{
                            borderColor: isCurrentActive ? 'rgba(230,0,0,0.45)' : undefined,
                            background: isCurrentActive ? 'rgba(230,0,0,0.04)' : undefined,
                            padding: '16px 20px',
                            gap: '16px'
                          }}
                        >
                          <div className="dash-item-left" style={{ flex: 1 }}>
                            <div
                              className="dash-wolf-badge-tiny"
                              style={{
                                background: isCurrentActive ? 'rgba(230,0,0,0.2)' : undefined,
                                borderColor: isCurrentActive ? 'rgba(230,0,0,0.4)' : undefined
                              }}
                            >
                              <Timer size={18} color={isCurrentActive ? 'var(--red-primary)' : '#64748b'} />
                            </div>
                            <div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                                <span className="dash-item-title" style={{ fontSize: '16px', fontWeight: '800' }}>
                                  {item.title}
                                </span>
                                <span style={{
                                  fontSize: '10px',
                                  fontWeight: '800',
                                  padding: '2px 8px',
                                  borderRadius: '10px',
                                  background: isCurrentActive ? 'rgba(34,197,94,0.15)' : 'rgba(100,116,139,0.15)',
                                  color: isCurrentActive ? '#22c55e' : '#94a3b8',
                                  border: `1px solid ${isCurrentActive ? 'rgba(34,197,94,0.3)' : 'rgba(100,116,139,0.3)'}`
                                }}>
                                  {isCurrentActive ? 'ACTIF SUR LE SITE' : 'INACTIF'}
                                </span>
                                {item.game && (
                                  <span style={{ fontSize: '10px', color: '#38bdf8', background: 'rgba(56,189,248,0.1)', padding: '2px 6px', borderRadius: '4px' }}>
                                    {item.game}
                                  </span>
                                )}
                              </div>
                              <div style={{ fontSize: '13px', color: '#64748b', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                                <span> {item.subtitle || '— Next Major Event —'}</span>
                                <span>
                                   {dateObj ? dateObj.toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }) : 'Pas de date'}
                                </span>
                                {isPast && (
                                  <span style={{ color: '#f87171', fontWeight: '700' }}> Date passée</span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            {!isCurrentActive && (
                              <button
                                type="button"
                                className="btn-dash-approve"
                                style={{ padding: '6px 14px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px' }}
                                onClick={() => handleActivateCountdown(item)}
                              >
                                <CheckCircle2 size={14} /> Activer sur le site
                              </button>
                            )}
                            <button
                              type="button"
                              className="dash-subtab-btn"
                              style={{ padding: '6px 12px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px' }}
                              onClick={() => {
                                handleOpenEditCountdown(item);
                              }}
                            >
                              <Edit3 size={14} /> Modifier
                            </button>
                            {countdownList.length > 1 && (
                              <button
                                type="button"
                                className="btn-dash-reject"
                                style={{ padding: '6px 12px', fontSize: '12px' }}
                                onClick={() => handleDeleteCountdown(item)}
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

            </div>
          )}

          {/* TAB 7: PARAMETRES */}
          {activeNav === 'Paramètres' && (
            <div className="dash-card">
              <div className="dash-card-header">
                <span className="dash-card-title">Paramètres de la Plateforme</span>
              </div>
              <p style={{ color: '#94a3b8', fontSize: '14px', lineHeight: '1.6' }}>
                Plateforme Dark Wolf Team connectée à la base de données MongoDB.<br />
                Comptes administrateurs et joueurs protégés. Système de notifications et messagerie instantanée actifs.
              </p>
            </div>
          )}

        </main>
      </div>

      {/* MODAL: AJOUTER / MODIFIER PRODUIT */}
      {showProductModal && (
        <div className="dash-modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) setShowProductModal(false); }}>
          <div className="dash-modal-box dash-modal-box-lg">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <div>
                <h3 className="dash-modal-title" style={{ margin: 0 }}>
                  {editingProduct ? 'Modifier le Produit' : 'Ajouter un Produit à la Boutique'}
                </h3>
                <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#64748b' }}>
                  Téléversez la photo depuis votre PC et configurez les détails de l'article
                </p>
              </div>
              <button 
                type="button" 
                onClick={() => setShowProductModal(false)}
                className="dash-more-btn"
                style={{ padding: '6px' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveProduct}>
              {/* SECTION 1: PHOTOS DU PRODUIT DEPUIS LE PC (MULTI-IMAGES) */}
              <div className="dash-form-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <label className="dash-form-label" style={{ margin: 0 }}>
                    Photos du produit (Depuis votre PC) *
                    {Array.isArray(productFormData.images) && productFormData.images.length > 0 && (
                      <span style={{ marginLeft: '8px', color: '#38bdf8', fontWeight: '700', fontSize: '13px' }}>
                        ({productFormData.images.length} photo{productFormData.images.length > 1 ? 's' : ''} importée{productFormData.images.length > 1 ? 's' : ''})
                      </span>
                    )}
                  </label>
                  {uploadingImage && (
                    <span style={{ color: 'var(--red-primary)', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <RefreshCw size={14} className="animate-spin" /> Téléversement en cours...
                    </span>
                  )}
                </div>

                {/* Input file caché déclenché au clic (Supporte plusieurs photos simultanées) */}
                <input 
                  type="file" 
                  multiple
                  ref={fileInputRef}
                  accept="image/png, image/jpeg, image/jpg, image/webp, image/gif, image/avif" 
                  style={{ display: 'none' }}
                  onClick={(e) => { e.target.value = null; }}
                  onChange={(e) => {
                    if (e.target.files?.length) handleUploadProductImages(e.target.files);
                  }}
                />

                {Array.isArray(productFormData.images) && productFormData.images.length > 0 ? (
                  <div style={{ background: '#080c14', border: '1px solid #1e283d', borderRadius: '10px', padding: '16px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
                      <div style={{ fontSize: '13px', color: '#94a3b8' }}>
                        La 1ère photo (<strong>#1 Recto</strong>) sert de couverture. La 2ème (<strong>#2 Verso</strong>) s'affiche au survol sur la boutique.
                      </div>
                      <button 
                        type="button"
                        className="btn-dash-approve"
                        style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 12px', fontSize: '12px' }}
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <Plus size={14} /> Ajouter d'autres photos
                      </button>
                    </div>

                    {/* Grille des photos importées */}
                    <div style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))',
                      gap: '12px'
                    }}>
                      {productFormData.images.map((imgUrl, idx) => (
                        <div 
                          key={idx}
                          style={{
                            position: 'relative',
                            background: '#0d131f',
                            border: idx === 0 ? '2px solid var(--red-primary)' : '1px solid #1e293b',
                            borderRadius: '8px',
                            overflow: 'hidden',
                            boxShadow: '0 4px 12px rgba(0,0,0,0.3)'
                          }}
                        >
                          <div style={{ width: '100%', height: '110px', background: '#05070c' }}>
                            <img 
                              src={getImageUrl(imgUrl)} 
                              alt={`Produit ${idx + 1}`}
                              style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                            />
                          </div>

                          {/* Badge de position */}
                          <div style={{
                            position: 'absolute',
                            top: '6px',
                            left: '6px',
                            background: idx === 0 ? 'var(--red-primary)' : (idx === 1 ? '#0284c7' : 'rgba(15, 23, 42, 0.85)'),
                            color: '#fff',
                            fontSize: '10px',
                            fontWeight: '800',
                            padding: '2px 6px',
                            borderRadius: '4px',
                            boxShadow: '0 2px 5px rgba(0,0,0,0.5)'
                          }}>
                            {idx === 0 ? '#1 Recto' : (idx === 1 ? '#2 Verso' : `#${idx + 1}`)}
                          </div>

                          {/* Bouton de suppression */}
                          <button
                            type="button"
                            title="Supprimer cette photo"
                            onClick={() => handleRemoveProductImage(idx)}
                            style={{
                              position: 'absolute',
                              top: '6px',
                              right: '6px',
                              background: 'rgba(239, 68, 68, 0.85)',
                              border: 'none',
                              color: '#fff',
                              borderRadius: '4px',
                              padding: '3px',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center'
                            }}
                          >
                            <Trash2 size={12} />
                          </button>

                          {/* Actions en bas de vignette */}
                          {idx !== 0 && (
                            <button
                              type="button"
                              onClick={() => handleSetMainProductImage(idx)}
                              style={{
                                width: '100%',
                                background: '#131b2c',
                                border: 'none',
                                borderTop: '1px solid #1e293b',
                                color: '#94a3b8',
                                fontSize: '10px',
                                padding: '4px 0',
                                cursor: 'pointer',
                                transition: 'all 0.2s',
                                fontWeight: '600'
                              }}
                              onMouseOver={(e) => { e.currentTarget.style.color = '#38bdf8'; e.currentTarget.style.background = '#1e293b'; }}
                              onMouseOut={(e) => { e.currentTarget.style.color = '#94a3b8'; e.currentTarget.style.background = '#131b2c'; }}
                            >
                              Mettre en Recto
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div 
                    className={`product-upload-zone ${isDragOver ? 'drag-active' : ''}`}
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
                    onDragLeave={() => setIsDragOver(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDragOver(false);
                      if (e.dataTransfer.files?.length) handleUploadProductImages(e.dataTransfer.files);
                    }}
                  >
                    <div className="product-upload-icon-circle">
                      {uploadingImage ? <RefreshCw className="animate-spin" size={24} /> : <Upload size={24} />}
                    </div>
                    <div>
                      <div style={{ color: '#fff', fontWeight: '700', fontSize: '14px' }}>
                        {uploadingImage ? 'Téléversement des photos...' : 'Cliquez ici ou glissez une ou plusieurs photos depuis votre PC'}
                      </div>
                      <div style={{ color: '#64748b', fontSize: '12px', marginTop: '4px' }}>
                        Formats acceptés : PNG, JPG, JPEG, WEBP, AVIF (Max 15 Mo / image) • Vous pouvez en sélectionner plusieurs !
                      </div>
                    </div>
                  </div>
                )}

                {uploadError && (
                  <div style={{ color: '#ff4d4d', fontSize: '12px', marginTop: '6px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <AlertTriangle size={14} /> {uploadError}
                  </div>
                )}
              </div>

              {/* SECTION 2: INFOS PRINCIPALES */}
              <div className="dash-form-group">
                <label className="dash-form-label">Nom du produit *</label>
                <input 
                  type="text" 
                  className="dash-form-input" 
                  value={productFormData.name}
                  onChange={(e) => setProductFormData({ ...productFormData, name: e.target.value })}
                  placeholder="Ex: Maillot Officiel DWT 2026 - Black Wolf Edition" 
                  required 
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="dash-form-group">
                  <label className="dash-form-label">Catégorie *</label>
                  <select 
                    className="dash-form-select"
                    value={productFormData.category}
                    onChange={(e) => setProductFormData({ ...productFormData, category: e.target.value })}
                    required
                  >
                    {categoriesList.map(cat => (
                      <option key={cat._id} value={cat.name}>{cat.name}</option>
                    ))}
                    {!categoriesList.some(c => c.name === productFormData.category) && (
                      <option value={productFormData.category}>{productFormData.category}</option>
                    )}
                  </select>
                </div>

                <div className="dash-form-group">
                  <label className="dash-form-label">Quantité en Stock *</label>
                  <input 
                    type="number" 
                    min="0"
                    className="dash-form-input" 
                    value={productFormData.stockCount}
                    onChange={(e) => setProductFormData({ ...productFormData, stockCount: e.target.value })}
                    placeholder="Ex: 25" 
                    required 
                  />
                </div>
              </div>

              {/* SECTION 3: PRIX & REMISE */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="dash-form-group">
                  <label className="dash-form-label">Prix de vente (DT) *</label>
                  <input 
                    type="number" 
                    step="0.01"
                    min="0"
                    className="dash-form-input" 
                    value={productFormData.price}
                    onChange={(e) => setProductFormData({ ...productFormData, price: e.target.value })}
                    placeholder="Ex: 69.99" 
                    required 
                  />
                </div>

                <div className="dash-form-group">
                  <label className="dash-form-label">Prix Barré / Comparatif (DT)</label>
                  <input 
                    type="number" 
                    step="0.01"
                    min="0"
                    className="dash-form-input" 
                    value={productFormData.comparePrice}
                    onChange={(e) => setProductFormData({ ...productFormData, comparePrice: e.target.value })}
                    placeholder="Ex: 89.99 (Optionnel)" 
                  />
                </div>
              </div>

              {/* Badge dynamique de remise */}
              {Number(productFormData.comparePrice) > Number(productFormData.price) && Number(productFormData.price) > 0 && (
                <div style={{ 
                  background: 'rgba(230, 0, 0, 0.12)', 
                  border: '1px solid rgba(230, 0, 0, 0.3)', 
                  borderRadius: '6px', 
                  padding: '8px 12px', 
                  marginBottom: '16px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '13px',
                  color: '#fff'
                }}>
                  <span style={{ 
                    background: 'var(--red-primary)', 
                    color: '#fff', 
                    padding: '2px 8px', 
                    borderRadius: '4px', 
                    fontWeight: '800', 
                    fontSize: '11px' 
                  }}>
                    -{Math.round(((Number(productFormData.comparePrice) - Number(productFormData.price)) / Number(productFormData.comparePrice)) * 100)}%
                  </span>
                  <span>
                    Économie de <strong>{(Number(productFormData.comparePrice) - Number(productFormData.price)).toFixed(2)} DT</strong> pour l'acheteur
                  </span>
                </div>
              )}

              {/* SECTION 4: TAILLES DISPONIBLES */}
              <div className="dash-form-group">
                <label className="dash-form-label">
                  Tailles disponibles (Cliquez pour activer/désactiver)
                </label>
                <div className="size-selector-pills">
                  {['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Unique'].map((sz) => {
                    const isSelected = Array.isArray(productFormData.sizes) && productFormData.sizes.includes(sz);
                    return (
                      <button
                        key={sz}
                        type="button"
                        className={`size-pill-btn ${isSelected ? 'active' : ''}`}
                        onClick={() => handleToggleSize(sz)}
                      >
                        {sz} {isSelected && ''}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* SECTION 5: DESCRIPTION */}
              <div className="dash-form-group">
                <label className="dash-form-label">Description détaillée du produit *</label>
                <textarea 
                  rows={4} 
                  className="dash-form-textarea" 
                  value={productFormData.description}
                  onChange={(e) => setProductFormData({ ...productFormData, description: e.target.value })}
                  placeholder="Composition 100% respirante, coupe sportive officielle Dark Wolf Team, flocage résistant..." 
                  required 
                />
              </div>

              {/* SECTION 6: EN VEDETTE */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '24px', background: '#0a0d14', padding: '12px 14px', borderRadius: '8px', border: '1px solid #1a2030' }}>
                <input 
                  type="checkbox" 
                  id="isFeaturedProd"
                  style={{ width: '18px', height: '18px', accentColor: 'var(--red-primary)', cursor: 'pointer' }}
                  checked={productFormData.isFeatured}
                  onChange={(e) => setProductFormData({ ...productFormData, isFeatured: e.target.checked })}
                />
                <label htmlFor="isFeaturedProd" style={{ fontSize: '14px', color: '#fff', cursor: 'pointer', userSelect: 'none' }}>
                  <strong>Mettre ce produit en vedette</strong> sur la page d'accueil (Scoop Boutique DWT)
                </label>
              </div>

              <div className="dash-modal-btn-row">
                <button type="button" className="btn-dash-approve" onClick={() => setShowProductModal(false)}>
                  Annuler
                </button>
                <button type="submit" className="btn-dash-reject" disabled={uploadingImage}>
                  {editingProduct ? 'Mettre à jour le Produit' : 'Publier dans la Boutique '}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: NOUVELLE CATEGORIE */}
      {showCategoryModal && (
        <div className="dash-modal-backdrop">
          <div className="dash-modal-box" style={{ maxWidth: '440px' }}>
            <h3 className="dash-modal-title">Nouvelle Catégorie de Boutique</h3>
            <form onSubmit={handleCreateCategory}>
              <div className="dash-form-group">
                <label className="dash-form-label">Nom de la catégorie *</label>
                <input 
                  type="text" 
                  className="dash-form-input" 
                  value={categoryFormData.name}
                  onChange={(e) => setCategoryFormData({ ...categoryFormData, name: e.target.value })}
                  placeholder="Ex: Casquettes, Goodies, Claviers..." 
                  required 
                />
              </div>

              <div className="dash-form-group">
                <label className="dash-form-label">Description</label>
                <input 
                  type="text" 
                  className="dash-form-input" 
                  value={categoryFormData.description}
                  onChange={(e) => setCategoryFormData({ ...categoryFormData, description: e.target.value })}
                  placeholder="Bref descriptif..." 
                />
              </div>

              <div className="dash-modal-btn-row">
                <button type="button" className="btn-dash-approve" onClick={() => setShowCategoryModal(false)}>
                  Annuler
                </button>
                <button type="submit" className="btn-dash-reject">
                  Créer Catégorie
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: PUBLIER UNE ACTUALITE */}
      {showNewsModal && (
        <div className="dash-modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) setShowNewsModal(false); }}>
          <div className="dash-modal-box dash-modal-box-lg" style={{ maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h3 className="dash-modal-title" style={{ margin: 0 }}>Publier une Actualité</h3>
              <button 
                type="button" 
                onClick={() => setShowNewsModal(false)}
                className="dash-more-btn"
                style={{ padding: '6px' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateNews}>
              {/* SECTION: IMAGE DE COUVERTURE DEPUIS LE PC */}
              <div className="dash-form-group">
                <label className="dash-form-label" style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Image de couverture / Bannière (Depuis votre PC)</span>
                  {uploadingNewsImage && <span style={{ color: 'var(--red-primary)' }}>Téléversement en cours...</span>}
                </label>

                {/* Input file caché déclenché au clic */}
                <input 
                  type="file" 
                  ref={newsFileInputRef}
                  accept="image/png, image/jpeg, image/jpg, image/webp, image/gif, image/avif" 
                  style={{ display: 'none' }}
                  onClick={(e) => { e.target.value = null; }}
                  onChange={(e) => {
                    if (e.target.files?.[0]) handleUploadNewsImageFile(e.target.files[0]);
                  }}
                />

                {newsFormData.coverImage ? (
                  <div className="product-upload-preview-card">
                    <img 
                      src={getImageUrl(newsFormData.coverImage)} 
                      alt="Aperçu article" 
                      className="product-upload-thumbnail"
                      style={{ width: '130px', height: '75px', objectFit: 'cover' }}
                    />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '14px', color: '#fff', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <CheckCircle2 size={16} color="#22c55e" /> Image prête pour la publication
                      </div>
                      <div style={{ fontSize: '12px', color: '#64748b', marginTop: '3px' }}>
                        Fichier hébergé pour la Gazette DWT
                      </div>
                      <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                        <button 
                          type="button"
                          className="btn-dash-approve"
                          style={{ padding: '4px 10px', fontSize: '12px' }}
                          onClick={() => newsFileInputRef.current?.click()}
                        >
                          Changer l'image
                        </button>
                        <button 
                          type="button"
                          className="btn-dash-reject"
                          style={{ padding: '4px 10px', fontSize: '12px' }}
                          onClick={() => setNewsFormData(prev => ({ ...prev, coverImage: '' }))}
                        >
                          Supprimer
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div 
                    className={`product-upload-zone ${isNewsDragOver ? 'drag-active' : ''}`}
                    onClick={() => newsFileInputRef.current?.click()}
                    onDragOver={(e) => { e.preventDefault(); setIsNewsDragOver(true); }}
                    onDragLeave={() => setIsNewsDragOver(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsNewsDragOver(false);
                      if (e.dataTransfer.files?.[0]) handleUploadNewsImageFile(e.dataTransfer.files[0]);
                    }}
                  >
                    <div className="product-upload-icon-circle">
                      {uploadingNewsImage ? <RefreshCw className="animate-spin" size={24} /> : <Upload size={24} />}
                    </div>
                    <div>
                      <div style={{ color: '#fff', fontWeight: '700', fontSize: '14px' }}>
                        {uploadingNewsImage ? 'Téléversement de la photo...' : 'Cliquez ici ou glissez votre photo depuis votre PC'}
                      </div>
                      <div style={{ color: '#64748b', fontSize: '12px', marginTop: '4px' }}>
                        Formats acceptés : PNG, JPG, JPEG, WEBP, AVIF (Max 15 Mo)
                      </div>
                    </div>
                  </div>
                )}

                {newsUploadError && (
                  <div style={{ color: '#ff4d4d', fontSize: '12px', marginTop: '6px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <AlertTriangle size={14} /> {newsUploadError}
                  </div>
                )}
              </div>

              <div className="dash-form-group">
                <label className="dash-form-label">Titre de l'article *</label>
                <input 
                  type="text" 
                  className="dash-form-input" 
                  value={newsFormData.title}
                  onChange={(e) => setNewsFormData({ ...newsFormData, title: e.target.value })}
                  placeholder="Ex: Victoire éclatante contre Tunisia Esports" 
                  required 
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="dash-form-group">
                  <label className="dash-form-label">Catégorie</label>
                  <select 
                    className="dash-form-select"
                    value={newsFormData.category}
                    onChange={(e) => setNewsFormData({ ...newsFormData, category: e.target.value })}
                  >
                    <option value="Tournoi">Tournoi</option>
                    <option value="Esport">Esport</option>
                    <option value="Annonce">Annonce</option>
                    <option value="Recrutement">Recrutement</option>
                    <option value="Mise à jour">Mise à jour</option>
                    <option value="Communauté">Communauté</option>
                  </select>
                </div>

                <div className="dash-form-group">
                  <label className="dash-form-label">Jeu concerné</label>
                  <input 
                    type="text" 
                    className="dash-form-input" 
                    value={newsFormData.game}
                    onChange={(e) => setNewsFormData({ ...newsFormData, game: e.target.value })}
                    placeholder="CS2, Valorant, LoL, etc." 
                  />
                </div>
              </div>

              <div className="dash-form-group">
                <label className="dash-form-label">Résumé court *</label>
                <input 
                  type="text" 
                  className="dash-form-input" 
                  value={newsFormData.summary}
                  onChange={(e) => setNewsFormData({ ...newsFormData, summary: e.target.value })}
                  placeholder="Bref résumé accrocheur..." 
                  required 
                />
              </div>

              <div className="dash-form-group">
                <label className="dash-form-label">Contenu complet de l'article *</label>
                <textarea 
                  rows={5} 
                  className="dash-form-textarea" 
                  value={newsFormData.content}
                  onChange={(e) => setNewsFormData({ ...newsFormData, content: e.target.value })}
                  placeholder="Rédigez ici le compte rendu..." 
                  required 
                />
              </div>

              <div className="dash-modal-btn-row">
                <button type="button" className="btn-dash-approve" onClick={() => setShowNewsModal(false)}>
                  Annuler
                </button>
                <button type="submit" className="btn-dash-reject" disabled={newsSubmitting || uploadingNewsImage}>
                  {newsSubmitting ? 'Publication...' : 'Publier Maintenant'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: PROGRAMMER OU DIFFUSER UN MATCH */}
      {showMatchModal && (
        <div className="dash-modal-backdrop">
          <div className="dash-modal-box" style={{ maxWidth: '640px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <h3 className="dash-modal-title" style={{ margin: 0 }}>
                {editingMatch ? 'Diffuser / Modifier le Match' : 'Programmer un Match'}
              </h3>
              {matchFormData.status === 'live' && (
                <span style={{
                  background: 'rgba(230,0,0,0.2)',
                  border: '1px solid #e60000',
                  color: '#ff4d4d',
                  fontSize: '11px',
                  fontWeight: '800',
                  padding: '2px 8px',
                  borderRadius: '10px'
                }}>
                  DIFFUSION EN DIRECT 
                </span>
              )}
            </div>

            <form onSubmit={handleSaveMatch}>
              <div className="dash-form-group">
                <label className="dash-form-label">Nom de la Compétition / Tournoi *</label>
                <input 
                  type="text" 
                  className="dash-form-input" 
                  value={matchFormData.tournamentName}
                  onChange={(e) => setMatchFormData({ ...matchFormData, tournamentName: e.target.value })}
                  placeholder="Ex: Tunisia Cup CS2, Valorant Champions Tour MENA" 
                  required 
                />
              </div>

              <div className="dash-form-group">
                <label className="dash-form-label">Type de Rencontre / Opposition</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                  {[
                    { mode: 'versus', hasOpp: true, title: 'Contre un Adversaire', desc: '1v1 ou Équipe vs Équipe' },
                    { mode: 'multi_team', hasOpp: false, title: 'Multi-Équipes / Lobby', desc: 'Sans adversaire unique (BR, Tournoi)' },
                    { mode: 'internal_scrim', hasOpp: false, title: 'Scrim Interne / Session', desc: 'Entraînement entre membres DWT' }
                  ].map((opt) => {
                    const active = (matchFormData.hasOpponent ? 'versus' : matchFormData.matchMode) === opt.mode;
                    return (
                      <button
                        key={opt.mode}
                        type="button"
                        onClick={() =>
                          setMatchFormData((prev) => ({
                            ...prev,
                            matchMode: opt.mode,
                            hasOpponent: opt.hasOpp,
                            opponent: opt.hasOpp ? prev.opponent : '',
                            scoreOpponent: opt.hasOpp ? prev.scoreOpponent : ''
                          }))
                        }
                        style={{
                          padding: '9px 10px',
                          borderRadius: '8px',
                          textAlign: 'left',
                          cursor: 'pointer',
                          background: active ? 'rgba(230,0,0,0.16)' : '#090d16',
                          border: active ? '1px solid #e60000' : '1px solid rgba(255,255,255,0.1)',
                          color: '#fff'
                        }}
                      >
                        <div style={{ fontSize: '11px', fontWeight: '800', color: active ? '#ff4d4d' : '#fff' }}>{opt.title}</div>
                        <div style={{ fontSize: '10px', color: '#94a3b8', marginTop: '2px' }}>{opt.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: matchFormData.hasOpponent ? '1fr 1fr' : '1fr', gap: '14px' }}>
                <div className="dash-form-group">
                  <label className="dash-form-label">Jeu (ex: CS2, Valorant, Blood Strike, FC 25) *</label>
                  <input 
                    type="text" 
                    className="dash-form-input" 
                    value={matchFormData.game}
                    onChange={(e) => {
                      const nextGame = e.target.value;
                      const brPreset = !getGameScoringConfig(nextGame).hasScore;
                      setMatchFormData((prev) => ({
                        ...prev,
                        game: nextGame,
                        scoreEnabled: brPreset ? false : prev.scoreEnabled,
                        hasOpponent: brPreset && !String(prev.opponent || '').trim() ? false : prev.hasOpponent,
                        matchMode: brPreset && !String(prev.opponent || '').trim() ? 'multi_team' : prev.matchMode
                      }));
                    }}
                    required 
                  />
                </div>
                {matchFormData.hasOpponent && (
                  <div className="dash-form-group">
                    <label className="dash-form-label">Équipe / Joueur Adverse (Optionnel)</label>
                    <input 
                      type="text" 
                      className="dash-form-input" 
                      value={matchFormData.opponent}
                      onChange={(e) => setMatchFormData({ ...matchFormData, opponent: e.target.value })}
                      placeholder="Laissez vide si sans adversaire unique..."
                    />
                  </div>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                <div className="dash-form-group">
                  <label className="dash-form-label">Statut du Match *</label>
                  <select 
                    className="dash-form-select"
                    value={matchFormData.status}
                    onChange={(e) => setMatchFormData({ ...matchFormData, status: e.target.value })}
                  >
                    <option value="upcoming">À venir / En attente de confirmation</option>
                    <option value="live">EN DIRECT (Live Now)</option>
                    <option value="finished">Terminé (Finished)</option>
                    <option value="cancelled">Annulé (Cancelled)</option>
                  </select>
                </div>

                <div className="dash-form-group">
                  <label className="dash-form-label">Format de la rencontre</label>
                  <select 
                    className="dash-form-select"
                    value={matchFormData.format}
                    onChange={(e) => setMatchFormData({ ...matchFormData, format: e.target.value })}
                  >
                    <option value="BO1">Best of 1 (BO1)</option>
                    <option value="BO3">Best of 3 (BO3)</option>
                    <option value="BO5">Best of 5 (BO5)</option>
                    <option value="Tournoi / Lobby">Tournoi / Lobby Ouvert</option>
                    <option value="Match Unique">Match Unique</option>
                  </select>
                </div>
              </div>

              <div className="dash-form-group">
                <label className="dash-form-label">Source de Diffusion du Match (Diffuseur) *</label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '12px' }}>
                  <button
                    type="button"
                    onClick={() => setMatchFormData({ ...matchFormData, broadcastMode: 'native' })}
                    style={{
                      padding: '12px',
                      borderRadius: '8px',
                      textAlign: 'left',
                      cursor: 'pointer',
                      background: matchFormData.broadcastMode === 'native' ? 'rgba(230,0,0,0.18)' : '#090d16',
                      border: matchFormData.broadcastMode === 'native' ? '1px solid #e60000' : '1px solid rgba(255,255,255,0.1)',
                      color: '#fff'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: '800', color: matchFormData.broadcastMode === 'native' ? '#ff4d4d' : '#fff' }}>
                      <Monitor size={14} />
                      <span>Mon Propre Diffuseur (DWT)</span>
                    </div>
                    <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '4px', lineHeight: 1.4 }}>
                      Capture directe depuis le site (sans app externe), enregistrement auto et création de highlights.
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMatchFormData({ ...matchFormData, broadcastMode: 'external' })}
                    style={{
                      padding: '12px',
                      borderRadius: '8px',
                      textAlign: 'left',
                      cursor: 'pointer',
                      background: matchFormData.broadcastMode === 'external' ? 'rgba(56,189,248,0.15)' : '#090d16',
                      border: matchFormData.broadcastMode === 'external' ? '1px solid #38bdf8' : '1px solid rgba(255,255,255,0.1)',
                      color: '#fff'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: '800', color: matchFormData.broadcastMode === 'external' ? '#38bdf8' : '#fff' }}>
                      <Radio size={14} />
                      <span>Diffuseur Externe (Twitch / Kick)</span>
                    </div>
                    <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '4px', lineHeight: 1.4 }}>
                      Intégration d'une chaîne Twitch, Kick ou YouTube Live déjà configurée.
                    </div>
                  </button>
                </div>

                {matchFormData.broadcastMode === 'native' ? (
                  <div style={{ background: 'rgba(230,0,0,0.08)', border: '1px solid rgba(230,0,0,0.3)', borderRadius: '8px', padding: '12px', fontSize: '12px', color: '#cbd5e1', lineHeight: 1.5 }}>
                    Avec <strong>Mon Propre Diffuseur</strong>, lancez votre live directement depuis la fiche du match (ou passez le statut sur « EN DIRECT » ci-dessus) : vous pourrez naviguer librement sur tout le site en tant que visiteur pendant la diffusion.
                  </div>
                ) : (
                  <>
                    <label className="dash-form-label">Lien du Flux Vidéo Externe (Twitch, Kick, YouTube)</label>
                    <input 
                      type="text" 
                      className="dash-form-input" 
                      value={matchFormData.streamUrl}
                      onChange={(e) => setMatchFormData({ ...matchFormData, streamUrl: e.target.value })}
                      placeholder="https://www.twitch.tv/... ou https://kick.com/..." 
                    />
                    
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '8px', alignItems: 'center' }}>
                      <span style={{ fontSize: '11px', color: '#64748b', fontWeight: '700' }}>Flux Rapides :</span>
                      <button
                        type="button"
                        onClick={() => setMatchFormData({ ...matchFormData, streamUrl: 'https://www.twitch.tv/darkw0lfteam' })}
                        style={{ background: 'rgba(145, 70, 255, 0.2)', border: '1px solid #9146FF', color: '#c084fc', fontSize: '11px', padding: '3px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}
                      >
                        Twitch DWT
                      </button>
                      <button
                        type="button"
                        onClick={() => setMatchFormData({ ...matchFormData, streamUrl: 'https://kick.com/darkwolfteam' })}
                        style={{ background: 'rgba(83, 252, 24, 0.14)', border: '1px solid #53fc18', color: '#53fc18', fontSize: '11px', padding: '3px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}
                      >
                        Kick DWT
                      </button>
                      <button
                        type="button"
                        onClick={() => setMatchFormData({ ...matchFormData, streamUrl: 'https://www.twitch.tv/valorant' })}
                        style={{ background: '#131b2c', border: '1px solid #1e293b', color: '#38bdf8', fontSize: '11px', padding: '3px 8px', borderRadius: '4px', cursor: 'pointer' }}
                      >
                        Twitch Valorant
                      </button>
                      <button
                        type="button"
                        onClick={() => setMatchFormData({ ...matchFormData, streamUrl: 'https://www.twitch.tv/eslcs' })}
                        style={{ background: '#131b2c', border: '1px solid #1e293b', color: '#38bdf8', fontSize: '11px', padding: '3px 8px', borderRadius: '4px', cursor: 'pointer' }}
                      >
                        Twitch CS2
                      </button>
                      <button
                        type="button"
                        onClick={() => setMatchFormData({ ...matchFormData, streamUrl: 'https://www.twitch.tv/riotgames' })}
                        style={{ background: '#131b2c', border: '1px solid #1e293b', color: '#38bdf8', fontSize: '11px', padding: '3px 8px', borderRadius: '4px', cursor: 'pointer' }}
                      >
                        Twitch LoL
                      </button>
                    </div>
                  </>
                )}
              </div>

              {/* Bloc Score Optionnel qui suit dynamiquement le jeu & le format choisis */}
              {(() => {
                const effHasOpp = Boolean(matchFormData.hasOpponent && String(matchFormData.opponent || '').trim()) || matchFormData.hasOpponent;
                const scoreSpec = getScoreFormConfig(matchFormData.game, matchFormData.format, effHasOpp);
                return (
                  <div style={{ marginBottom: '14px', background: '#070a12', border: '1px solid #1e293b', borderRadius: '10px', padding: '12px 14px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '12px', fontWeight: '800', color: '#fff' }}>
                        <input
                          type="checkbox"
                          checked={Boolean(matchFormData.scoreEnabled)}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setMatchFormData((prev) => ({
                              ...prev,
                              scoreEnabled: checked,
                              scoreDWT: checked ? (prev.scoreDWT !== '' ? prev.scoreDWT : 0) : '',
                              scoreOpponent: checked && prev.hasOpponent ? (prev.scoreOpponent !== '' ? prev.scoreOpponent : 0) : ''
                            }));
                          }}
                        />
                        <span>Ajouter un Score (Optionnel — suivi {matchFormData.game || 'jeu'} • {scoreSpec.unit})</span>
                      </label>
                      <span style={{ fontSize: '10px', fontWeight: '800', color: matchFormData.scoreEnabled ? '#4ade80' : '#94a3b8' }}>
                        {matchFormData.scoreEnabled ? 'ACTIF' : 'DÉSACTIVÉ'}
                      </span>
                    </div>
                    <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '4px' }}>
                      {scoreSpec.hint}
                    </div>

                    {matchFormData.scoreEnabled && (
                      <div style={{ display: 'grid', gridTemplateColumns: effHasOpp ? '1fr 1fr' : '1fr 1fr', gap: '12px', marginTop: '10px' }}>
                        <div className="dash-form-group" style={{ marginBottom: 0 }}>
                          <label className="dash-form-label">{effHasOpp ? scoreSpec.dwtLabel : scoreSpec.soloLabel}</label>
                          <input
                            type="number"
                            min="0"
                            max={scoreSpec.maxHint || undefined}
                            className="dash-form-input"
                            value={matchFormData.scoreDWT}
                            onChange={(e) => setMatchFormData({ ...matchFormData, scoreDWT: e.target.value })}
                          />
                        </div>
                        {effHasOpp ? (
                          <div className="dash-form-group" style={{ marginBottom: 0 }}>
                            <label className="dash-form-label">{scoreSpec.oppLabel}</label>
                            <input
                              type="number"
                              min="0"
                              max={scoreSpec.maxHint || undefined}
                              className="dash-form-input"
                              value={matchFormData.scoreOpponent}
                              onChange={(e) => setMatchFormData({ ...matchFormData, scoreOpponent: e.target.value })}
                            />
                          </div>
                        ) : (
                          <div className="dash-form-group" style={{ marginBottom: 0 }}>
                            <label className="dash-form-label">Classement / Top (Optionnel)</label>
                            <input
                              type="text"
                              className="dash-form-input"
                              value={matchFormData.placement || ''}
                              onChange={(e) => setMatchFormData({ ...matchFormData, placement: e.target.value })}
                              placeholder="Ex : Top 1, #2 / 20..."
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Sélection multi-jeux / multi-joueurs des joueurs invités au match */}
              <div className="dash-form-group">
                <label className="dash-form-label">
                  Joueurs Invités au Match ({(matchFormData.invitedPlayers || []).length}) — Emails & Notifications envoyés automatiquement
                </label>

                <MatchCandidatePicker
                  matchGame={matchFormData.game}
                  playersList={playersList}
                  usersList={allUsersList}
                  selectedInvites={matchFormData.invitedPlayers || []}
                  onChangeInvites={(nextList) =>
                    setMatchFormData((prev) => ({
                      ...prev,
                      invitedPlayers: nextList,
                      confirmedPlayers: nextList.filter((i) => i.status === 'accepted').map((i) => i.gamertag)
                    }))
                  }
                />

                {(matchFormData.invitedPlayers || []).length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '10px' }}>
                    {matchFormData.invitedPlayers.map((inv) => {
                      const isAcc = inv.status === 'accepted';
                      const isDec = inv.status === 'declined';
                      return (
                        <span
                          key={inv.gamertag}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '4px 9px',
                            borderRadius: '6px',
                            background: isAcc ? 'rgba(34, 197, 94, 0.2)' : isDec ? 'rgba(239, 68, 68, 0.18)' : 'rgba(245, 158, 11, 0.14)',
                            border: isAcc ? '1px solid #22c55e' : isDec ? '1px solid #ef4444' : '1px solid #f59e0b',
                            color: isAcc ? '#4ade80' : isDec ? '#f87171' : '#fbbf24',
                            fontSize: '11px',
                            fontWeight: '700'
                          }}
                        >
                          <span>{inv.gamertag}</span>
                          {inv.originGame && <span style={{ opacity: 0.8 }}>({inv.originGame})</span>}
                          <button
                            type="button"
                            onClick={() =>
                              setMatchFormData((prev) => {
                                const nextList = (prev.invitedPlayers || []).filter((i) => i.gamertag !== inv.gamertag);
                                return {
                                  ...prev,
                                  invitedPlayers: nextList,
                                  confirmedPlayers: nextList.filter((i) => i.status === 'accepted').map((i) => i.gamertag)
                                };
                              })
                            }
                            style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer', padding: 0, fontWeight: '900' }}
                          >
                            ×
                          </button>
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="dash-form-group">
                <label className="dash-form-label">Consignes / Informations complémentaires (envoyées par Email & Notification)</label>
                <input
                  type="text"
                  className="dash-form-input"
                  value={matchFormData.notes || ''}
                  onChange={(e) => setMatchFormData({ ...matchFormData, notes: e.target.value })}
                  placeholder="Ex : Présence vocale Discord 15 min avant, serveur Paris..."
                />
              </div>

              <div className="dash-form-group">
                <label className="dash-form-label">Date et Heure du Match *</label>
                <input 
                  type="datetime-local" 
                  className="dash-form-input" 
                  value={matchFormData.matchDate}
                  onChange={(e) => setMatchFormData({ ...matchFormData, matchDate: e.target.value })}
                  required 
                />
              </div>

              <div className="dash-modal-btn-row">
                <button type="button" className="btn-dash-approve" onClick={() => setShowMatchModal(false)}>
                  Annuler
                </button>
                <button type="submit" className="btn-dash-reject">
                  {editingMatch
                    ? (matchFormData.status === 'live' ? 'Diffuser en Direct' : 'Sauvegarder & Notifier')
                    : ((matchFormData.invitedPlayers || []).length > 0 ? 'Programmer & Envoyer Invitations' : 'Programmer le Match')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL : CONFIRMATIONS, REMPLACEMENTS & VALIDATION DU MATCH */}
      <MatchInvitationsModal
        isOpen={Boolean(showInvitesModalMatch)}
        onClose={() => setShowInvitesModalMatch(null)}
        match={showInvitesModalMatch}
        playersList={playersList}
        usersList={allUsersList}
        onMatchUpdated={(updated) => {
          if (updated) {
            setMatches((prev) => prev.map((m) => (m._id === updated._id ? updated : m)));
            setShowInvitesModalMatch(updated);
          }
          refreshMatchesOnly();
        }}
        showToast={showToast}
      />

      {/* MODAL: AJOUTER OU MODIFIER UN JOUEUR */}
      {showPlayerModal && (
        <div className="dash-modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) { setShowPlayerModal(false); setEditingPlayer(null); } }}>
          <div className="dash-modal-box" style={{ maxWidth: '620px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <div>
                <h3 className="dash-modal-title" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Gamepad2 size={20} color="var(--red-primary)" />
                  {editingPlayer ? `Modifier le Joueur : ${editingPlayer.gamertag}` : 'Ajouter un Joueur au Roster & Équipe'}
                </h3>
                <div style={{ fontSize: '13px', color: '#64748b', marginTop: '4px' }}>
                  {editingPlayer ? 'Ajustez le jeu assigné, le poste, l\'équipe et le statut compétitif.' : 'Enregistrez un nouveau joueur dans l\'effectif officiel de la Dark Wolf Team.'}
                </div>
              </div>
              <button 
                type="button" 
                onClick={() => { setShowPlayerModal(false); setEditingPlayer(null); }}
                className="dash-more-btn"
                style={{ padding: '6px' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSavePlayer}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                <div className="dash-form-group">
                  <label className="dash-form-label">Gamertag (Pseudo) *</label>
                  <input 
                    type="text" 
                    className="dash-form-input" 
                    value={playerFormData.gamertag}
                    onChange={(e) => setPlayerFormData({ ...playerFormData, gamertag: e.target.value })}
                    placeholder="Ex: Hannibal, Shadow, Nova"
                    required 
                  />
                </div>
                <div className="dash-form-group">
                  <label className="dash-form-label">Nom réel</label>
                  <input 
                    type="text" 
                    className="dash-form-input" 
                    value={playerFormData.realName}
                    onChange={(e) => setPlayerFormData({ ...playerFormData, realName: e.target.value })}
                    placeholder="Ex: Yassine F., Karim B."
                  />
                </div>
              </div>

              {/* Sélection du Jeu Vidéo */}
              <div className="dash-form-group">
                <label className="dash-form-label">Sélection du Jeu Vidéo *</label>
                <select 
                  className="dash-form-select"
                  value={playerFormData.game}
                  onChange={(e) => setPlayerFormData({ ...playerFormData, game: e.target.value })}
                  required
                >
                  {Array.from(new Set([
                    ...gamesList.map(g => g.name),
                    'Valorant',
                    'CS2',
                    'Free Fire',
                    'League of Legends',
                    'EA Sports FC 25',
                    'Call of Duty',
                    'Rocket League',
                    'Fortnite'
                  ].filter(Boolean))).map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                {/* Sélection de l'Équipe */}
                <div className="dash-form-group">
                  <label className="dash-form-label">Équipe / Roster *</label>
                  <select
                    className="dash-form-select"
                    value={playerFormData.team || 'Équipe Principale'}
                    onChange={(e) => setPlayerFormData({ ...playerFormData, team: e.target.value })}
                  >
                    <option value="Équipe Principale">Équipe Principale (Main Roster)</option>
                    <option value="Équipe Académie">Équipe Académie (Academy)</option>
                    <option value="Équipe Espoir">Équipe Espoir / Réserve</option>
                  </select>
                </div>

                {/* Rôle */}
                <div className="dash-form-group">
                  <label className="dash-form-label">Rôle / Poste *</label>
                  <select
                    className="dash-form-select"
                    value={playerFormData.role || 'Titulaire'}
                    onChange={(e) => setPlayerFormData({ ...playerFormData, role: e.target.value })}
                  >
                    <option value="Capitaine / IGL">Capitaine / IGL</option>
                    <option value="Sniper / AWP">Sniper / AWP</option>
                    <option value="Dueliste / Entry">Dueliste / Entry</option>
                    <option value="Support / Initiateur">Support / Initiateur</option>
                    <option value="Flex / Lurker">Flex / Lurker</option>
                    <option value="Coach / Manager">Coach / Manager</option>
                    <option value="Titulaire">Titulaire</option>
                    <option value="Remplaçant">Remplaçant</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                <div className="dash-form-group">
                  <label className="dash-form-label">Rang / Niveau</label>
                  <input 
                    type="text" 
                    className="dash-form-input" 
                    value={playerFormData.rank || ''}
                    onChange={(e) => setPlayerFormData({ ...playerFormData, rank: e.target.value })}
                    placeholder="Ex: Radiant, Global Elite, Master, Grandmaster"
                  />
                </div>
                <div className="dash-form-group">
                  <label className="dash-form-label">Photo / Avatar URL</label>
                  <input 
                    type="text" 
                    className="dash-form-input" 
                    value={playerFormData.avatar || ''}
                    onChange={(e) => setPlayerFormData({ ...playerFormData, avatar: e.target.value })}
                    placeholder="URL d'image ou laisser vide"
                  />
                </div>
              </div>

              <div className="dash-modal-btn-row" style={{ marginTop: '20px', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button 
                  type="button" 
                  className="btn-dash-approve" 
                  style={{ background: '#1c2438', color: '#fff', border: '1px solid #334155' }}
                  onClick={() => { setShowPlayerModal(false); setEditingPlayer(null); }}
                >
                  Annuler
                </button>
                <button 
                  type="submit" 
                  className="auth-submit-btn" 
                  style={{ width: 'auto', padding: '10px 24px', display: 'flex', alignItems: 'center', gap: '8px' }}
                >
                  {editingPlayer ? 'Enregistrer les Modifications ' : 'Ajouter Joueur à l\'Équipe '}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: REPONDRE PAR EMAIL A UN MESSAGE DE CONTACT */}
      {showReplyModal && selectedContact && (
        <div className="dash-modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) setShowReplyModal(false); }}>
          <div className="dash-modal-box" style={{ maxWidth: '620px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <div>
                <h3 className="dash-modal-title" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Reply size={20} color="var(--red-primary)" /> Répondre à {selectedContact.name}
                </h3>
                <div style={{ fontSize: '13px', color: '#64748b', marginTop: '4px' }}>
                  Email de destination : <strong style={{ color: '#38bdf8' }}>{selectedContact.email}</strong>
                </div>
              </div>
              <button 
                type="button" 
                onClick={() => setShowReplyModal(false)}
                className="dash-more-btn"
                style={{ padding: '6px' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{
              background: '#0a0e17',
              border: '1px solid #1c2438',
              padding: '12px 16px',
              borderRadius: '8px',
              marginBottom: '20px',
              fontSize: '13px'
            }}>
              <div style={{ color: '#94a3b8', marginBottom: '4px' }}>
                <strong>Sujet d'origine :</strong> {selectedContact.subject}
              </div>
              <div style={{ color: '#cbd5e1', fontStyle: 'italic', maxHeight: '100px', overflowY: 'auto' }}>
                "{selectedContact.message}"
              </div>
            </div>

            <form onSubmit={handleSendContactReply}>
              <div className="dash-form-group">
                <label className="dash-form-label">Votre Réponse Officielle (Envoyée par email) *</label>
                <textarea
                  className="dash-form-textarea"
                  rows={6}
                  placeholder="Bonjour, nous avons bien reçu votre demande concernant..."
                  value={replyEmailText}
                  onChange={(e) => setReplyEmailText(e.target.value)}
                  style={{ width: '100%', resize: 'vertical' }}
                  required
                />
              </div>

              <div className="dash-modal-btn-row" style={{ marginTop: '20px', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button 
                  type="button" 
                  className="btn-dash-approve" 
                  style={{ background: '#1c2438', color: '#fff', border: '1px solid #334155' }}
                  onClick={() => setShowReplyModal(false)}
                >
                  Annuler
                </button>
                <button 
                  type="submit" 
                  className="auth-submit-btn" 
                  style={{ width: 'auto', padding: '10px 24px', display: 'flex', alignItems: 'center', gap: '8px' }}
                  disabled={sendingReply}
                >
                  <Send size={16} />
                  <span>{sendingReply ? 'Envoi de l\'email...' : 'Envoyer la Réponse par Email'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: PLANIFIER LE TEST DE RECRUTEMENT */}
      {showScheduleTestModal && selectedAppForTest && (
        <div className="dash-modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) setShowScheduleTestModal(false); }}>
          <div className="dash-modal-box" style={{ maxWidth: '620px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <div>
                <h3 className="dash-modal-title" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Calendar size={20} color="var(--red-primary)" /> Planifier le Test : {selectedAppForTest.gamertag}
                </h3>
                <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>
                  Roster visé : <strong style={{ color: '#fff' }}>{selectedAppForTest.game}</strong> • Email candidat : <strong style={{ color: '#fff' }}>{selectedAppForTest.email}</strong>
                </div>
              </div>
              <button 
                type="button" 
                onClick={() => setShowScheduleTestModal(false)}
                className="dash-more-btn"
                style={{ padding: '6px' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleConfirmScheduleTest}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '14px' }}>
                <div className="dash-form-group">
                  <label className="dash-form-label">Date du Test *</label>
                  <input
                    type="date"
                    className="dash-form-input"
                    value={testFormData.testDate}
                    onChange={(e) => setTestFormData({ ...testFormData, testDate: e.target.value })}
                    required
                  />
                </div>
                <div className="dash-form-group">
                  <label className="dash-form-label">Heure du Test *</label>
                  <input
                    type="time"
                    className="dash-form-input"
                    value={testFormData.testTime}
                    onChange={(e) => setTestFormData({ ...testFormData, testTime: e.target.value })}
                    required
                  />
                </div>
              </div>

              {/* Sélection et Détection de Conflit de la Salle de Test Discord */}
              {(() => {
                const isCurrentRoomConflict = recruitmentList.some(
                  (a) =>
                    a._id !== selectedAppForTest._id &&
                    a.status === 'test_scheduled' &&
                    a.testRoom === testFormData.testRoom &&
                    a.testDate &&
                    new Date(a.testDate).toISOString().split('T')[0] === testFormData.testDate &&
                    a.testTime === testFormData.testTime
                );

                return (
                  <div className="dash-form-group" style={{ marginBottom: '14px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                      <label className="dash-form-label" style={{ margin: 0 }}>
                        Salle de Test Discord *
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          const freePublicRooms = PUBLIC_TEST_ROOMS.filter(
                            (r) =>
                              !recruitmentList.some(
                                (a) =>
                                  a._id !== selectedAppForTest._id &&
                                  a.status === 'test_scheduled' &&
                                  a.testRoom === r &&
                                  a.testDate &&
                                  new Date(a.testDate).toISOString().split('T')[0] === testFormData.testDate &&
                                  a.testTime === testFormData.testTime
                              )
                          );
                          const chosen = freePublicRooms.length > 0
                            ? freePublicRooms[Math.floor(Math.random() * freePublicRooms.length)]
                            : RESERVED_TEST_ROOMS[0];
                          setTestFormData({ ...testFormData, testRoom: chosen });
                        }}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#38bdf8',
                          fontSize: '11px',
                          fontWeight: '700',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px'
                        }}
                      >
                        <RefreshCw size={12} /> Tirer une salle publique aléatoire
                      </button>
                    </div>

                    <select
                      className="dash-form-input"
                      value={testFormData.testRoom}
                      onChange={(e) => setTestFormData({ ...testFormData, testRoom: e.target.value })}
                      style={{
                        borderColor: isCurrentRoomConflict ? '#ef4444' : undefined,
                        background: isCurrentRoomConflict ? 'rgba(239, 68, 68, 0.05)' : undefined
                      }}
                      required
                    >
                      <optgroup label="Salles Publiques Aléatoires">
                        {PUBLIC_TEST_ROOMS.map((room) => {
                          const booked = recruitmentList.some(
                            (a) =>
                              a._id !== selectedAppForTest._id &&
                              a.status === 'test_scheduled' &&
                              a.testRoom === room &&
                              a.testDate &&
                              new Date(a.testDate).toISOString().split('T')[0] === testFormData.testDate &&
                              a.testTime === testFormData.testTime
                          );
                          return (
                            <option key={room} value={room}>
                              {room} {booked ? '[OCCUPÉE POUR CE CRÉNEAU]' : '[LIBRE]'}
                            </option>
                          );
                        })}
                      </optgroup>
                      <optgroup label="Salles Privées Réservées (Staff & Tryouts)">
                        {RESERVED_TEST_ROOMS.map((room) => (
                          <option key={room} value={room}>
                            {room}
                          </option>
                        ))}
                      </optgroup>
                    </select>

                    {isCurrentRoomConflict && (
                      <div
                        style={{
                          marginTop: '6px',
                          color: '#f87171',
                          fontSize: '11px',
                          fontWeight: '700',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px'
                        }}
                      >
                        <AlertCircle size={14} /> Attention : Cette salle est déjà réservée par un autre test à cette date et heure ! Veuillez changer de salle.
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Lien Discord Officiel */}
              <div className="dash-form-group" style={{ marginBottom: '14px' }}>
                <label className="dash-form-label">Lien d'Invitation Discord Dark Wolf Team *</label>
                <input
                  type="url"
                  className="dash-form-input"
                  placeholder="https://discord.gg/darkwolfteam"
                  value={testFormData.discordUrl}
                  onChange={(e) => setTestFormData({ ...testFormData, discordUrl: e.target.value })}
                  required
                />
              </div>

              {/* Membre / Testeur Assigné */}
              {(() => {
                const candidateGamePlayers = playersList.filter(
                  (p) => (p.game || '').toLowerCase() === (selectedAppForTest.game || '').toLowerCase()
                );

                return (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '14px' }}>
                    <div className="dash-form-group">
                      <label className="dash-form-label">Membre / Testeur Assigné *</label>
                      <select
                        className="dash-form-input"
                        value={testFormData.assignedTester}
                        onChange={(e) => {
                          const val = e.target.value;
                          setTestFormData({
                            ...testFormData,
                            assignedTester: val
                          });
                        }}
                        required
                      >
                        <option value="Direction Esport Dark Wolf Team">Direction Esport Dark Wolf Team (Admin)</option>
                        {candidateGamePlayers.map((player) => (
                          <option key={player._id} value={`${player.gamertag} (${player.role || 'Joueur'} ${selectedAppForTest.game})`}>
                            {player.gamertag} - {player.role || 'Capitaine'} ({selectedAppForTest.game})
                          </option>
                        ))}
                        <option value="Capitaine Roster DWT">Capitaine Roster DWT</option>
                        <option value="Coach Principal DWT">Coach Principal DWT</option>
                      </select>
                    </div>

                    <div className="dash-form-group">
                      <label className="dash-form-label">Email du Testeur (Optionnel)</label>
                      <input
                        type="email"
                        className="dash-form-input"
                        placeholder="Pour recevoir sa convocation par email"
                        value={testFormData.assignedTesterEmail}
                        onChange={(e) => setTestFormData({ ...testFormData, assignedTesterEmail: e.target.value })}
                      />
                    </div>
                  </div>
                );
              })()}

              <div className="dash-form-group" style={{ marginBottom: '18px' }}>
                <label className="dash-form-label">Instructions / Notes pour le candidat & le testeur</label>
                <textarea
                  className="dash-form-input"
                  rows={2}
                  placeholder="Ex: Merci de vous connecter 10 minutes à l'avance avec votre micro configuré et le jeu mis à jour. Test 1v1 + match scrim 5v5."
                  value={testFormData.testNotes}
                  onChange={(e) => setTestFormData({ ...testFormData, testNotes: e.target.value })}
                />
              </div>

              <div style={{
                padding: '12px 14px',
                borderRadius: '6px',
                background: 'rgba(56, 189, 248, 0.08)',
                border: '1px solid rgba(56, 189, 248, 0.25)',
                color: '#cbd5e1',
                fontSize: '12px',
                marginBottom: '20px',
                lineHeight: 1.5
              }}>
                <div style={{ fontWeight: '800', color: '#38bdf8', marginBottom: '4px' }}>
                  Synchronisation des Convocations & Calendrier :
                </div>
                • Convocation officielle au joueur envoyée par email à <strong style={{ color: '#fff' }}>{selectedAppForTest.email}</strong>.<br />
                • Rendez-vous notifié dans le planning administrateur avec verrouillage de salle.<br />
                • Alerte et notification envoyées au membre/testeur désigné pour éviter toute erreur de présence.
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="button"
                  className="btn-dash-approve"
                  style={{ background: '#1c2438', color: '#fff', border: '1px solid #334155' }}
                  onClick={() => setShowScheduleTestModal(false)}
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="auth-submit-btn"
                  style={{ width: 'auto', padding: '10px 24px', display: 'flex', alignItems: 'center', gap: '8px' }}
                  disabled={schedulingTest}
                >
                  <Send size={16} />
                  <span>{schedulingTest ? 'Convocation en cours...' : 'Confirmer & Envoyer la Convocation'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: IDENTIFIANTS DU JOUEUR ADMIS */}
      {passwordAlertModal && (
        <div className="dash-modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) setPasswordAlertModal(null); }}>
          <div className="dash-modal-box" style={{ maxWidth: '520px', textAlign: 'center' }}>
            <div style={{
              width: '56px',
              height: '56px',
              borderRadius: '50%',
              background: 'rgba(34, 197, 94, 0.15)',
              border: '1px solid #22c55e',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px',
              color: '#4ade80'
            }}>
              <CheckCircle2 size={32} />
            </div>

            <h3 className="dash-modal-title" style={{ margin: '0 0 8px 0', fontSize: '20px' }}>
              Candidat Admis dans le Roster
            </h3>
            <p style={{ color: '#94a3b8', fontSize: '13px', margin: '0 0 20px 0', lineHeight: 1.5 }}>
              Le compte joueur officiel de <strong>{passwordAlertModal.gamertag}</strong> a été créé et activé avec le rôle joueur. L'email officiel contenant ses identifiants lui a été transmis.
            </p>

            <div style={{
              background: '#090d16',
              border: '1px solid #1e293b',
              borderRadius: '8px',
              padding: '16px',
              textAlign: 'left',
              marginBottom: '20px',
              fontSize: '13px'
            }}>
              <div style={{ marginBottom: '8px' }}>
                <span style={{ color: '#64748b', display: 'inline-block', width: '120px' }}>Identifiant :</span>
                <strong style={{ color: '#fff' }}>{passwordAlertModal.email}</strong>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div>
                  <span style={{ color: '#64748b', display: 'inline-block', width: '120px' }}>Mot de passe :</span>
                  <code style={{ color: '#4ade80', fontSize: '15px', fontWeight: 'bold', background: '#141824', padding: '3px 8px', borderRadius: '4px' }}>
                    {passwordAlertModal.password}
                  </code>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(passwordAlertModal.password);
                    showToast('Mot de passe copié !', 'success');
                  }}
                  style={{
                    background: 'rgba(255, 255, 255, 0.08)',
                    border: '1px solid rgba(255, 255, 255, 0.2)',
                    color: '#fff',
                    padding: '4px 10px',
                    borderRadius: '4px',
                    fontSize: '11px',
                    cursor: 'pointer'
                  }}
                >
                  Copier
                </button>
              </div>
            </div>

            <button
              type="button"
              className="btn-dash-approve"
              style={{ width: '100%', padding: '10px', fontSize: '13px', fontWeight: '700' }}
              onClick={() => setPasswordAlertModal(null)}
            >
              Fermer
            </button>
          </div>
        </div>
      )}

      {/* MODAL: AJOUTER / MODIFIER UN JEU & SON AFFICHE */}
      {showGameModal && (
        <div className="dash-modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) setShowGameModal(false); }}>
          <div className="dash-modal-box dash-modal-box-lg" style={{ maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <div>
                <h3 className="dash-modal-title" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Gamepad2 size={22} color="var(--red-primary)" />
                  {editingGame ? `Modifier le Jeu : ${editingGame.name}` : 'Ajouter un Nouveau Jeu & son Affiche'}
                </h3>
                <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#64748b' }}>
                  Configurez le titre esport, importez l'affiche officielle et définissez l'effectif.
                </p>
              </div>
              <button 
                type="button" 
                onClick={() => setShowGameModal(false)}
                className="dash-more-btn"
                style={{ padding: '6px' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveGame}>
              {/* SECTION: IMPORTATION DE L'AFFICHE DU JEU */}
              <div className="dash-form-group">
                <label className="dash-form-label" style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Affiche Officielle du Jeu (Depuis votre PC) *</span>
                  {uploadingGamePoster && <span style={{ color: 'var(--red-primary)' }}>Téléversement en cours...</span>}
                </label>

                {/* Input file caché */}
                <input 
                  type="file" 
                  ref={gameFileInputRef}
                  accept="image/png, image/jpeg, image/jpg, image/webp, image/gif, image/avif" 
                  style={{ display: 'none' }}
                  onClick={(e) => { e.target.value = null; }}
                  onChange={(e) => {
                    if (e.target.files?.[0]) handleUploadGamePosterFile(e.target.files[0]);
                  }}
                />

                {gameFormData.posterImage ? (
                  <div className="product-upload-preview-card" style={{ background: '#080c14', border: '1px solid #1e283d' }}>
                    <img 
                      src={getImageUrl(gameFormData.posterImage)} 
                      alt="Aperçu Affiche" 
                      className="product-upload-thumbnail"
                      style={{ width: '100px', height: '120px', objectFit: 'cover', borderRadius: '6px' }}
                    />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '14px', color: '#fff', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <CheckCircle2 size={16} color="#22c55e" /> Affiche importée avec succès !
                      </div>
                      <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px', wordBreak: 'break-all' }}>
                        {gameFormData.posterImage}
                      </div>
                      <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
                        <button 
                          type="button"
                          className="btn-dash-approve"
                          style={{ padding: '4px 12px', fontSize: '12px' }}
                          onClick={() => gameFileInputRef.current?.click()}
                        >
                          Changer l'affiche
                        </button>
                        <button 
                          type="button"
                          className="btn-dash-reject"
                          style={{ padding: '4px 12px', fontSize: '12px' }}
                          onClick={() => setGameFormData(prev => ({ ...prev, posterImage: '' }))}
                        >
                          Supprimer
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div 
                    className={`product-upload-zone ${isGameDragOver ? 'drag-active' : ''}`}
                    onClick={() => gameFileInputRef.current?.click()}
                    onDragOver={(e) => { e.preventDefault(); setIsGameDragOver(true); }}
                    onDragLeave={() => setIsGameDragOver(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsGameDragOver(false);
                      if (e.dataTransfer.files?.[0]) handleUploadGamePosterFile(e.dataTransfer.files[0]);
                    }}
                    style={{ padding: '24px 16px', background: '#0a0d17', border: '2px dashed #202b42' }}
                  >
                    <div className="product-upload-icon-circle">
                      {uploadingGamePoster ? <RefreshCw className="animate-spin" size={24} /> : <Upload size={24} />}
                    </div>
                    <div>
                      <div style={{ color: '#fff', fontWeight: '700', fontSize: '14px' }}>
                        {uploadingGamePoster ? 'Téléversement de l\'affiche...' : 'Cliquez ici ou glissez l\'affiche du jeu depuis votre PC'}
                      </div>
                      <div style={{ color: '#64748b', fontSize: '12px', marginTop: '4px' }}>
                        Formats acceptés : PNG, JPG, JPEG, WEBP, AVIF (Max 15 Mo)
                      </div>
                    </div>
                  </div>
                )}

                {gameUploadError && (
                  <div style={{ color: '#ff4d4d', fontSize: '12px', marginTop: '6px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <AlertTriangle size={14} /> {gameUploadError}
                  </div>
                )}
              </div>

              {/* GRID 2 COLONNES: NOM ET LOGO */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="dash-form-group">
                  <label className="dash-form-label">Nom du Jeu *</label>
                  <input 
                    type="text" 
                    className="dash-form-input" 
                    value={gameFormData.name}
                    onChange={(e) => setGameFormData({ ...gameFormData, name: e.target.value })}
                    placeholder="Ex: Valorant, FC 25, Counter-Strike 2" 
                    required 
                  />
                </div>

                <div className="dash-form-group">
                  <label className="dash-form-label">Abréviation / Tag Logo *</label>
                  <input 
                    type="text" 
                    className="dash-form-input" 
                    value={gameFormData.logo}
                    onChange={(e) => setGameFormData({ ...gameFormData, logo: e.target.value.toUpperCase() })}
                    placeholder="Ex: VAL, FC25, CS2, COD" 
                    required 
                  />
                </div>
              </div>

              {/* GRID 2 COLONNES: COULEUR ET EFFECTIF */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="dash-form-group">
                  <label className="dash-form-label">Couleur d'accent thématique</label>
                  <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                    <input 
                      type="color" 
                      value={gameFormData.color}
                      onChange={(e) => setGameFormData({ ...gameFormData, color: e.target.value })}
                      style={{ width: '44px', height: '40px', padding: '2px', background: '#0a0d17', border: '1px solid #1c2638', borderRadius: '6px', cursor: 'pointer' }}
                    />
                    <input 
                      type="text" 
                      className="dash-form-input"
                      value={gameFormData.color}
                      onChange={(e) => setGameFormData({ ...gameFormData, color: e.target.value })}
                      placeholder="#ff4655" 
                      style={{ flex: 1 }}
                    />
                  </div>
                </div>

                <div className="dash-form-group">
                  <label className="dash-form-label">Effectif de l'équipe</label>
                  <input 
                    type="text" 
                    className="dash-form-input" 
                    value={gameFormData.mem}
                    onChange={(e) => setGameFormData({ ...gameFormData, mem: e.target.value })}
                    placeholder="Ex: 5 Players, 6 Players, Trio" 
                  />
                </div>
              </div>

              {/* DESCRIPTION DU JEU */}
              <div className="dash-form-group">
                <label className="dash-form-label">Description / Roster info</label>
                <textarea 
                  rows={3}
                  className="dash-form-textarea"
                  value={gameFormData.description}
                  onChange={(e) => setGameFormData({ ...gameFormData, description: e.target.value })}
                  placeholder="Équipe participant aux tournois officiels..." 
                />
              </div>

              {/* ACTIF / VISIBLE */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px', background: '#0a0d14', padding: '12px 14px', borderRadius: '8px', border: '1px solid #1a2030' }}>
                <input 
                  type="checkbox" 
                  id="isGameActiveCheck"
                  style={{ width: '18px', height: '18px', accentColor: 'var(--red-primary)', cursor: 'pointer' }}
                  checked={gameFormData.isActive}
                  onChange={(e) => setGameFormData({ ...gameFormData, isActive: e.target.checked })}
                />
                <label htmlFor="isGameActiveCheck" style={{ fontSize: '14px', color: '#fff', cursor: 'pointer', userSelect: 'none' }}>
                  <strong>Afficher ce jeu et son affiche sur le site public</strong> (Visible dans la section DWT Teams)
                </label>
              </div>

              <div className="dash-modal-btn-row">
                <button type="button" className="btn-dash-approve" onClick={() => setShowGameModal(false)}>
                  Annuler
                </button>
                <button type="submit" className="btn-dash-reject" disabled={uploadingGamePoster}>
                  {editingGame ? 'Enregistrer les Modifications ' : 'Ajouter le Titre & Affiche '}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: AJOUTER / MODIFIER UNE AFFICHE CINEMATIQUE (HERO SLIDER) */}
      {showSlideModal && (
        <div className="dash-modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) setShowSlideModal(false); }}>
          <div className="dash-modal-box dash-modal-box-lg" style={{ maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <div>
                <h3 className="dash-modal-title" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <SlidersHorizontal size={22} color="var(--red-primary)" />
                  {editingSlide ? 'Modifier l\'Affiche Cinématique' : 'Ajouter une Affiche Cinématique'}
                </h3>
                <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#64748b' }}>
                  Téléversez votre affiche HD depuis votre PC et personnalisez les textes percutants et boutons.
                </p>
              </div>
              <button 
                type="button" 
                onClick={() => setShowSlideModal(false)}
                className="dash-more-btn"
                style={{ padding: '6px' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveSlide}>
              {/* SECTION: IMPORTATION DE L'AFFICHE HD */}
              <div className="dash-form-group">
                <label className="dash-form-label" style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Affiche de Fond HD (Depuis votre PC) *</span>
                  {uploadingSlideImage && <span style={{ color: 'var(--red-primary)' }}>Téléversement en cours...</span>}
                </label>

                {/* Input file caché */}
                <input 
                  type="file" 
                  ref={slideFileInputRef}
                  accept="image/png, image/jpeg, image/jpg, image/webp, image/gif, image/avif" 
                  style={{ display: 'none' }}
                  onClick={(e) => { e.target.value = null; }}
                  onChange={(e) => {
                    if (e.target.files?.[0]) handleUploadSlideImageFile(e.target.files[0]);
                  }}
                />

                {slideFormData.backgroundImage ? (
                  <div className="product-upload-preview-card" style={{ background: '#080c14', border: '1px solid #1e283d' }}>
                    <img 
                      src={getImageUrl(slideFormData.backgroundImage)} 
                      alt="Aperçu Affiche" 
                      className="product-upload-thumbnail"
                      style={{ width: '160px', height: '90px', objectFit: 'cover', borderRadius: '6px' }}
                    />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '14px', color: '#fff', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <CheckCircle2 size={16} color="#22c55e" /> Affiche HD prête pour le carrousel
                      </div>
                      <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px', wordBreak: 'break-all' }}>
                        {slideFormData.backgroundImage}
                      </div>
                      <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
                        <button 
                          type="button"
                          className="btn-dash-approve"
                          style={{ padding: '4px 12px', fontSize: '12px' }}
                          onClick={() => slideFileInputRef.current?.click()}
                        >
                          Changer l'affiche
                        </button>
                        <button 
                          type="button"
                          className="btn-dash-reject"
                          style={{ padding: '4px 12px', fontSize: '12px' }}
                          onClick={() => setSlideFormData(prev => ({ ...prev, backgroundImage: '' }))}
                        >
                          Retirer
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div 
                    className={`product-upload-zone ${isSlideDragOver ? 'drag-active' : ''}`}
                    onClick={() => slideFileInputRef.current?.click()}
                    onDragOver={(e) => { e.preventDefault(); setIsSlideDragOver(true); }}
                    onDragLeave={() => setIsSlideDragOver(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsSlideDragOver(false);
                      if (e.dataTransfer.files?.[0]) handleUploadSlideImageFile(e.dataTransfer.files[0]);
                    }}
                  >
                    <div className="product-upload-icon-circle">
                      {uploadingSlideImage ? <RefreshCw className="animate-spin" size={24} /> : <Upload size={24} />}
                    </div>
                    <div>
                      <div style={{ color: '#fff', fontWeight: '700', fontSize: '14px' }}>
                        {uploadingSlideImage ? 'Téléversement de l\'affiche...' : 'Cliquez ici ou glissez votre affiche HD depuis votre PC'}
                      </div>
                      <div style={{ color: '#64748b', fontSize: '12px', marginTop: '4px' }}>
                        Formats recommandés : 1920x1080 (16:9) • PNG, JPG, JPEG, WEBP (Max 25 Mo)
                      </div>
                    </div>
                  </div>
                )}

                {slideUploadError && (
                  <div style={{ color: '#ff4d4d', fontSize: '12px', marginTop: '6px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <AlertTriangle size={14} /> {slideUploadError}
                  </div>
                )}
              </div>

              {/* TITRE & SOUS-TITRE */}
              <div className="dash-form-group">
                <label className="dash-form-label">Titre Principal de la Scène *</label>
                <input 
                  type="text" 
                  className="dash-form-input" 
                  value={slideFormData.title}
                  onChange={(e) => setSlideFormData({ ...slideFormData, title: e.target.value })}
                  placeholder="Ex: HUNT. DOMINATE. CONQUER." 
                  required 
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="dash-form-group">
                  <label className="dash-form-label">Étiquette / Badge *</label>
                  <input 
                    type="text" 
                    className="dash-form-input" 
                    value={slideFormData.label}
                    onChange={(e) => setSlideFormData({ ...slideFormData, label: e.target.value })}
                    placeholder="Ex: New Collection 2026, Dark Lab Pro Kit" 
                    required 
                  />
                </div>
                <div className="dash-form-group">
                  <label className="dash-form-label">Ordre d'affichage (0, 1, 2...)</label>
                  <input 
                    type="number" 
                    className="dash-form-input" 
                    value={slideFormData.order}
                    onChange={(e) => setSlideFormData({ ...slideFormData, order: e.target.value })}
                    min="0"
                  />
                </div>
              </div>

              <div className="dash-form-group">
                <label className="dash-form-label">Sous-titre / Description</label>
                <textarea 
                  rows={2} 
                  className="dash-form-textarea" 
                  value={slideFormData.subtitle}
                  onChange={(e) => setSlideFormData({ ...slideFormData, subtitle: e.target.value })}
                  placeholder="Ex: Dark Wolf Team — Elite esports. Dark Lab — Équipements d'élite conçus pour les champions." 
                />
              </div>

              {/* BOUTONS D'ACTION RELIÉS AUX PAGES */}
              <div style={{ background: '#0a0d14', border: '1px solid #1a2233', borderRadius: '8px', padding: '16px', marginBottom: '18px' }}>
                <div style={{ fontSize: '13px', fontWeight: '800', color: '#fff', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Boutons d'Action & Liaisons aux Pages
                </div>
                <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '16px' }}>
                  Sélectionnez la page ou la section correspondante pour chaque bouton, ou saisissez un lien personnalisé.
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                  {/* BOUTON 1 */}
                  <div style={{ background: '#0d131f', border: '1px solid #1c2638', borderRadius: '8px', padding: '14px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <label className="dash-form-label" style={{ margin: 0, color: 'var(--red-primary)' }}>Bouton 1 (Principal)</label>
                    </div>

                    <div style={{ marginBottom: '10px' }}>
                      <label style={{ fontSize: '11px', color: '#64748b', display: 'block', marginBottom: '4px' }}>Lier à une page du site :</label>
                      <select 
                        className="dash-form-input" 
                        style={{ fontSize: '12px', padding: '6px 10px', background: '#080b11', borderColor: '#232d40', color: '#38bdf8' }}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (!val) return;
                          const presets = [
                            { target: '#shop', text: 'Shop Collection' },
                            { target: '#shop:pro-kit', text: 'View Pro Kit' },
                            { target: '#shop:collabs', text: 'See Collabs' },
                            { target: '#shop:best-sellers', text: 'Best Sellers' },
                            { target: '#teams', text: 'Meet the Pack' },
                            { target: '#matches-live', text: 'Matchs en Direct' },
                            { target: '#countdown', text: 'Next Drop Timer' },
                            { target: '#news', text: 'Actualités Club' },
                            { target: '#join', text: 'Rejoindre la Meute' },
                            { target: '#contact', text: 'Contactez-nous' },
                            { target: '#museum', text: 'Musée DWT' },
                            { target: '#achievements', text: 'Palmarès & Trophées' },
                            { target: '#partners', text: 'Partenaires DWT' },
                            { target: '#player', text: 'Espace Joueur' },
                            { target: '#player:pronostics', text: 'Pronostics' },
                            { target: '#social', text: 'Rejoindre le Discord' },
                            { target: '#cart', text: 'Mon Panier' },
                          ];
                          const found = presets.find(p => p.target === val);
                          setSlideFormData(prev => ({
                            ...prev,
                            btn1Target: val,
                            btn1Text: prev.btn1Text ? prev.btn1Text : (found ? found.text : '')
                          }));
                        }}
                        defaultValue=""
                      >
                        <option value="" disabled>-- Choisir une page / section --</option>
                        <option value="#shop"> Boutique Officielle (#shop)</option>
                        <option value="#shop:pro-kit"> Pro Kit & Maillots (#shop:pro-kit)</option>
                        <option value="#shop:collabs"> Collabs Exclusives (#shop:collabs)</option>
                        <option value="#shop:best-sellers"> Best Sellers Store (#shop:best-sellers)</option>
                        <option value="#teams"> Équipes & Rosters (#teams)</option>
                        <option value="#matches-live"> Matchs & Live Stream (#matches-live)</option>
                        <option value="#countdown">⏳ Compte à Rebours Drop (#countdown)</option>
                        <option value="#news"> Actualités & Scoops (#news)</option>
                        <option value="#join"> Recrutement / Tryouts (#join)</option>
                        <option value="#contact"> Contact Staff (#contact)</option>
                        <option value="#museum"> Musée DWT Archives (#museum)</option>
                        <option value="#achievements"> Palmarès & Trophées (#achievements)</option>
                        <option value="#partners"> Partenaires & Sponsors (#partners)</option>
                        <option value="#player"> Espace Joueur & Fan Zone (#player)</option>
                        <option value="#player:pronostics"> Pronostics de Matchs (#player:pronostics)</option>
                        <option value="#social"> Discord & Réseaux (#social)</option>
                        <option value="#cart"> Panier d'achat (#cart)</option>
                      </select>
                    </div>

                    <div className="dash-form-group" style={{ marginBottom: '10px' }}>
                      <label className="dash-form-label">Texte du Bouton</label>
                      <input 
                        type="text" 
                        className="dash-form-input" 
                        value={slideFormData.btn1Text}
                        onChange={(e) => setSlideFormData({ ...slideFormData, btn1Text: e.target.value })}
                        placeholder="Ex: Shop Collection" 
                      />
                    </div>
                    <div className="dash-form-group" style={{ marginBottom: 0 }}>
                      <label className="dash-form-label">Cible / Page</label>
                      <input 
                        type="text" 
                        className="dash-form-input" 
                        value={slideFormData.btn1Target}
                        onChange={(e) => setSlideFormData({ ...slideFormData, btn1Target: e.target.value })}
                        placeholder="Ex: #shop ou /boutique" 
                      />
                    </div>
                  </div>

                  {/* BOUTON 2 */}
                  <div style={{ background: '#0d131f', border: '1px solid #1c2638', borderRadius: '8px', padding: '14px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <label className="dash-form-label" style={{ margin: 0, color: '#cbd5e1' }}>Bouton 2 (Secondaire)</label>
                    </div>

                    <div style={{ marginBottom: '10px' }}>
                      <label style={{ fontSize: '11px', color: '#64748b', display: 'block', marginBottom: '4px' }}>Lier à une page du site :</label>
                      <select 
                        className="dash-form-input" 
                        style={{ fontSize: '12px', padding: '6px 10px', background: '#080b11', borderColor: '#232d40', color: '#38bdf8' }}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (!val) return;
                          const presets = [
                            { target: '#teams', text: 'Meet the Pack' },
                            { target: '#shop', text: 'Shop Collection' },
                            { target: '#countdown', text: 'Next Drop Timer' },
                            { target: '#matches-live', text: 'Matchs en Direct' },
                            { target: '#news', text: 'Actualités Club' },
                            { target: '#join', text: 'Rejoindre la Meute' },
                            { target: '#contact', text: 'Contactez-nous' },
                            { target: '#museum', text: 'Musée DWT' },
                            { target: '#achievements', text: 'Palmarès & Trophées' },
                            { target: '#partners', text: 'Partenaires DWT' },
                            { target: '#player', text: 'Espace Joueur' },
                            { target: '#social', text: 'Rejoindre le Discord' },
                            { target: '#cart', text: 'Mon Panier' },
                          ];
                          const found = presets.find(p => p.target === val);
                          setSlideFormData(prev => ({
                            ...prev,
                            btn2Target: val,
                            btn2Text: prev.btn2Text ? prev.btn2Text : (found ? found.text : '')
                          }));
                        }}
                        defaultValue=""
                      >
                        <option value="" disabled>-- Choisir une page / section --</option>
                        <option value="#teams"> Équipes & Rosters (#teams)</option>
                        <option value="#shop"> Boutique Officielle (#shop)</option>
                        <option value="#countdown">⏳ Compte à Rebours Drop (#countdown)</option>
                        <option value="#matches-live"> Matchs & Live Stream (#matches-live)</option>
                        <option value="#news"> Actualités & Scoops (#news)</option>
                        <option value="#join"> Recrutement / Tryouts (#join)</option>
                        <option value="#contact"> Contact Staff (#contact)</option>
                        <option value="#museum"> Musée DWT Archives (#museum)</option>
                        <option value="#achievements"> Palmarès & Trophées (#achievements)</option>
                        <option value="#partners"> Partenaires & Sponsors (#partners)</option>
                        <option value="#player"> Espace Joueur & Fan Zone (#player)</option>
                        <option value="#social"> Discord & Réseaux (#social)</option>
                        <option value="#cart"> Panier d'achat (#cart)</option>
                      </select>
                    </div>

                    <div className="dash-form-group" style={{ marginBottom: '10px' }}>
                      <label className="dash-form-label">Texte du Bouton</label>
                      <input 
                        type="text" 
                        className="dash-form-input" 
                        value={slideFormData.btn2Text}
                        onChange={(e) => setSlideFormData({ ...slideFormData, btn2Text: e.target.value })}
                        placeholder="Ex: Meet the Pack" 
                      />
                    </div>
                    <div className="dash-form-group" style={{ marginBottom: 0 }}>
                      <label className="dash-form-label">Cible / Page</label>
                      <input 
                        type="text" 
                        className="dash-form-input" 
                        value={slideFormData.btn2Target}
                        onChange={(e) => setSlideFormData({ ...slideFormData, btn2Target: e.target.value })}
                        placeholder="Ex: #teams ou /teams" 
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* ACTIF / VISIBLE */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px', background: '#0a0d14', padding: '12px 14px', borderRadius: '8px', border: '1px solid #1a2030' }}>
                <input 
                  type="checkbox" 
                  id="isSlideActiveCheck"
                  style={{ width: '18px', height: '18px', accentColor: 'var(--red-primary)', cursor: 'pointer' }}
                  checked={slideFormData.isActive}
                  onChange={(e) => setSlideFormData({ ...slideFormData, isActive: e.target.checked })}
                />
                <label htmlFor="isSlideActiveCheck" style={{ fontSize: '14px', color: '#fff', cursor: 'pointer', userSelect: 'none' }}>
                  <strong>Afficher cette affiche cinématique dans le carrousel d'accueil</strong> (Rotation automatique)
                </label>
              </div>

              <div className="dash-modal-btn-row">
                <button type="button" className="btn-dash-approve" onClick={() => setShowSlideModal(false)}>
                  Annuler
                </button>
                <button type="submit" className="btn-dash-reject" disabled={uploadingSlideImage}>
                  {editingSlide ? 'Enregistrer les Modifications ' : 'Ajouter au Carrousel Cinématique '}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: AJOUTER / MODIFIER UNE PIÈCE DE MUSÉE (ARCHIVE DWT) */}
      {showMuseumModal && (
        <div className="dash-modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) setShowMuseumModal(false); }}>
          <div className="dash-modal-box dash-modal-box-lg" style={{ maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <div>
                <h3 className="dash-modal-title" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Layers size={22} color="#38bdf8" />
                  {editingMuseumItem ? 'Modifier la Pièce d\'Archive' : 'Ajouter une Pièce d\'Archive au Musée'}
                </h3>
                <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#64748b' }}>
                  Téléversez une photo de la pièce d'archive et détaillez son histoire dans la culture DWT.
                </p>
              </div>
              <button 
                type="button" 
                onClick={() => setShowMuseumModal(false)}
                className="dash-more-btn"
                style={{ padding: '6px' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveMuseumItem}>
              {/* SECTION: TÉLÉVERSEMENT DE LA PHOTO */}
              <div className="dash-form-group">
                <label className="dash-form-label" style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Photo de la Pièce d'Archive (Depuis votre PC) *</span>
                  {uploadingMuseumImage && <span style={{ color: '#38bdf8' }}>Téléversement en cours...</span>}
                </label>

                {/* Input file caché */}
                <input 
                  type="file" 
                  ref={museumFileInputRef}
                  accept="image/png, image/jpeg, image/jpg, image/webp, image/gif, image/avif" 
                  style={{ display: 'none' }}
                  onClick={(e) => { e.target.value = null; }}
                  onChange={(e) => {
                    if (e.target.files?.[0]) handleUploadMuseumImage(e.target.files[0]);
                  }}
                />

                {museumFormData.image ? (
                  <div className="product-upload-preview-card" style={{ background: '#080c14', border: '1px solid #1e283d' }}>
                    <img 
                      src={getImageUrl(museumFormData.image)} 
                      alt="Aperçu Pièce" 
                      className="product-upload-thumbnail"
                      style={{ width: '120px', height: '120px', objectFit: 'cover', borderRadius: '8px' }}
                    />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '14px', color: '#fff', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <CheckCircle2 size={16} color="#22c55e" /> Photo prête pour le musée DWT
                      </div>
                      <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px', wordBreak: 'break-all' }}>
                        {museumFormData.image}
                      </div>
                      <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
                        <button 
                          type="button" 
                          className="btn-dash-approve"
                          style={{ padding: '4px 12px', fontSize: '12px' }}
                          onClick={() => museumFileInputRef.current?.click()}
                        >
                          Changer la photo
                        </button>
                        <button 
                          type="button" 
                          className="btn-dash-reject"
                          style={{ padding: '4px 12px', fontSize: '12px' }}
                          onClick={() => setMuseumFormData(prev => ({ ...prev, image: '' }))}
                        >
                          Retirer
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div 
                    className={`product-upload-dropzone ${isMuseumDragOver ? 'dragover' : ''}`}
                    onClick={() => museumFileInputRef.current?.click()}
                    onDragOver={(e) => { e.preventDefault(); setIsMuseumDragOver(true); }}
                    onDragLeave={() => setIsMuseumDragOver(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsMuseumDragOver(false);
                      if (e.dataTransfer.files?.[0]) handleUploadMuseumImage(e.dataTransfer.files[0]);
                    }}
                    style={{
                      background: '#080c14',
                      border: isMuseumDragOver ? '2px dashed #38bdf8' : '2px dashed #1e283d',
                      borderRadius: '10px',
                      padding: '30px',
                      textAlign: 'center',
                      cursor: 'pointer',
                      transition: 'all 0.2s'
                    }}
                  >
                    <Upload size={36} style={{ color: '#38bdf8', margin: '0 auto 10px', display: 'block' }} />
                    <div style={{ fontSize: '14px', color: '#fff', fontWeight: '700', marginBottom: '4px' }}>
                      Cliquez pour importer la photo de la pièce d'archive
                    </div>
                    <div style={{ fontSize: '12px', color: '#64748b' }}>
                      Ou glissez-déposez le fichier ici (JPG, PNG, WebP jusqu'à 25 Mo)
                    </div>
                  </div>
                )}

                {museumUploadError && (
                  <div style={{ color: '#ff4d4d', fontSize: '12px', marginTop: '6px' }}>
                    {museumUploadError}
                  </div>
                )}
              </div>

              {/* DETAILS DE LA PIECE */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="dash-form-group">
                  <label className="dash-form-label">Nom de la Pièce / Titre *</label>
                  <input 
                    type="text" 
                    className="dash-form-input" 
                    value={museumFormData.name}
                    onChange={(e) => setMuseumFormData({ ...museumFormData, name: e.target.value })}
                    placeholder="Ex: Season 1 Jersey, OG Wolf Tee" 
                    required 
                  />
                </div>
                <div className="dash-form-group">
                  <label className="dash-form-label">Catégorie *</label>
                  <select 
                    className="dash-form-select"
                    value={museumFormData.cat}
                    onChange={(e) => setMuseumFormData({ ...museumFormData, cat: e.target.value })}
                  >
                    <option value="Pro Kit">Pro Kit</option>
                    <option value="Limited Drop">Limited Drop</option>
                    <option value="New Collection">New Collection</option>
                    <option value="Collabs">Collabs</option>
                    <option value="Accessories">Accessories</option>
                    <option value="Collector">Collector</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px' }}>
                <div className="dash-form-group">
                  <label className="dash-form-label">Année du Drop</label>
                  <input 
                    type="text" 
                    className="dash-form-input" 
                    value={museumFormData.year}
                    onChange={(e) => setMuseumFormData({ ...museumFormData, year: e.target.value })}
                    placeholder="Ex: 2021, 2022, 2023" 
                  />
                </div>
                <div className="dash-form-group">
                  <label className="dash-form-label">Prix / Valeur Initiale</label>
                  <input 
                    type="text" 
                    className="dash-form-input" 
                    value={museumFormData.price}
                    onChange={(e) => setMuseumFormData({ ...museumFormData, price: e.target.value })}
                    placeholder="Ex: TND 79" 
                  />
                </div>
                <div className="dash-form-group">
                  <label className="dash-form-label">Ordre d'affichage</label>
                  <input 
                    type="number" 
                    min="0"
                    className="dash-form-input" 
                    value={museumFormData.order}
                    onChange={(e) => setMuseumFormData({ ...museumFormData, order: e.target.value })}
                  />
                </div>
              </div>

              <div className="dash-form-group">
                <label className="dash-form-label">Histoire / Description de la Pièce d'Archive</label>
                <textarea 
                  className="dash-form-textarea" 
                  rows={3}
                  value={museumFormData.desc}
                  onChange={(e) => setMuseumFormData({ ...museumFormData, desc: e.target.value })}
                  placeholder="Racontez la légende de cette pièce : tournois remportés, tirage limité, anecdotes de l'équipe..." 
                />
              </div>

              {/* ACTIF / VISIBLE DANS LE MUSEE */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px', background: '#0a0d14', padding: '12px 14px', borderRadius: '8px', border: '1px solid #1a2030' }}>
                <input 
                  type="checkbox" 
                  id="isMuseumActiveCheck"
                  style={{ width: '18px', height: '18px', accentColor: '#38bdf8', cursor: 'pointer' }}
                  checked={museumFormData.isActive}
                  onChange={(e) => setMuseumFormData({ ...museumFormData, isActive: e.target.checked })}
                />
                <label htmlFor="isMuseumActiveCheck" style={{ fontSize: '14px', color: '#fff', cursor: 'pointer', userSelect: 'none' }}>
                  <strong>Exposer cette pièce dans le Museum officiel</strong> (Visible par les fans)
                </label>
              </div>

              <div className="dash-modal-btn-row">
                <button type="button" className="btn-dash-approve" onClick={() => setShowMuseumModal(false)}>
                  Annuler
                </button>
                <button type="submit" className="btn-dash-reject" disabled={uploadingMuseumImage}>
                  {editingMuseumItem ? 'Enregistrer les Modifications ' : 'Ajouter au Museum DWT '}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: AJOUTER / MODIFIER UNE VIDÉO / TRAILER / PUB */}
      {showVideoModal && (
        <div className="dash-modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) setShowVideoModal(false); }}>
          <div className="dash-modal-box dash-modal-box-lg" style={{ maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <div>
                <h3 className="dash-modal-title" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Film size={22} color="var(--red-primary)" />
                  {editingVideo ? 'Modifier la Vidéo / Trailer' : 'Ajouter une Vidéo / Trailer / Pub'}
                </h3>
                <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#64748b' }}>
                  Diffusez vos trailers cinématiques, spots publicitaires de maillots et annonces officielles.
                </p>
              </div>
              <button 
                type="button" 
                onClick={() => setShowVideoModal(false)}
                className="dash-more-btn"
                style={{ padding: '6px' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveVideo}>
              {/* TITRE & SOUS-TITRE */}
              <div className="dash-form-group">
                <label className="dash-form-label">Titre de la Vidéo *</label>
                <input 
                  type="text" 
                  className="dash-form-input" 
                  value={videoFormData.title}
                  onChange={(e) => setVideoFormData({ ...videoFormData, title: e.target.value })}
                  placeholder="Ex: DARK WOLF TEAM — RISE OF THE PACK (Trailer Officiel)" 
                  required 
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="dash-form-group">
                  <label className="dash-form-label">Sous-titre / Slogan</label>
                  <input 
                    type="text" 
                    className="dash-form-input" 
                    value={videoFormData.subtitle}
                    onChange={(e) => setVideoFormData({ ...videoFormData, subtitle: e.target.value })}
                    placeholder="Ex: Trailer cinématique officiel saison 2026" 
                  />
                </div>

                <div className="dash-form-group">
                  <label className="dash-form-label">Type / Catégorie *</label>
                  <select 
                    className="dash-form-input"
                    value={videoFormData.category}
                    onChange={(e) => setVideoFormData({ ...videoFormData, category: e.target.value })}
                  >
                    <option value="trailer"> Trailer Officiel de l'équipe</option>
                    <option value="product_ad"> Spot Publicitaire / Produit Boutique</option>
                    <option value="announcement"> Annonce Officielle / Recrutement</option>
                    <option value="match_highlight"> Best-Of & Temps Forts Match</option>
                  </select>
                </div>
              </div>

              {/* SOURCE DE LA VIDÉO : UPLOAD MP4 LOCAL OU LIEN YOUTUBE */}
              <div className="dash-form-group">
                <label className="dash-form-label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontWeight: '800' }}>Source de la Vidéo *</span>
                  <span style={{ fontSize: '11px', color: '#94a3b8' }}>Deux modes au choix</span>
                </label>

                {/* Sélecteur de mode */}
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '10px',
                  marginBottom: '12px'
                }}>
                  <button
                    type="button"
                    onClick={() => setVideoSourceMode('upload')}
                    style={{
                      padding: '10px 14px',
                      borderRadius: '8px',
                      border: videoSourceMode === 'upload' ? '1px solid var(--red-primary)' : '1px solid #1e283d',
                      background: videoSourceMode === 'upload' ? 'rgba(230,0,0,0.18)' : '#080c14',
                      color: videoSourceMode === 'upload' ? '#fff' : '#94a3b8',
                      fontWeight: '700',
                      fontSize: '12px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      transition: 'all 0.2s ease',
                      boxShadow: videoSourceMode === 'upload' ? '0 0 15px rgba(230,0,0,0.3)' : 'none'
                    }}
                  >
                    <Upload size={15} color={videoSourceMode === 'upload' ? 'var(--red-primary)' : '#94a3b8'} />
                    <span> Téléverser un fichier MP4 / WEBM (PC)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setVideoSourceMode('youtube')}
                    style={{
                      padding: '10px 14px',
                      borderRadius: '8px',
                      border: videoSourceMode === 'youtube' ? '1px solid var(--red-primary)' : '1px solid #1e283d',
                      background: videoSourceMode === 'youtube' ? 'rgba(230,0,0,0.18)' : '#080c14',
                      color: videoSourceMode === 'youtube' ? '#fff' : '#94a3b8',
                      fontWeight: '700',
                      fontSize: '12px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      transition: 'all 0.2s ease',
                      boxShadow: videoSourceMode === 'youtube' ? '0 0 15px rgba(230,0,0,0.3)' : 'none'
                    }}
                  >
                    <Film size={15} color={videoSourceMode === 'youtube' ? 'var(--red-primary)' : '#94a3b8'} />
                    <span> Lien YouTube (ou externe)</span>
                  </button>
                </div>

                {/* MODE 1: UPLOAD DEPUIS LE PC */}
                {videoSourceMode === 'upload' && (
                  <div>
                    <input 
                      type="file" 
                      ref={videoMediaFileInputRef}
                      accept="video/mp4,video/webm,video/quicktime,video/x-matroska,video/ogg,.mp4,.webm,.mov" 
                      style={{ display: 'none' }}
                      onClick={(e) => { e.target.value = null; }}
                      onChange={(e) => {
                        if (e.target.files?.[0]) handleUploadVideoFile(e.target.files[0]);
                      }}
                    />

                    {/* Si un fichier vidéo local est présent */}
                    {videoFormData.videoUrl && (videoFormData.videoUrl.startsWith('/uploads/') || /\.(mp4|webm|mov|ogg|mkv|m4v)(\?.*)?$/i.test(videoFormData.videoUrl)) ? (
                      <div style={{
                        background: '#070b13',
                        border: '1px solid rgba(34, 197, 94, 0.4)',
                        borderRadius: '8px',
                        padding: '14px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '10px'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#22c55e', fontWeight: '800', fontSize: '13px' }}>
                            <CheckCircle2 size={16} /> Fichier vidéo MP4 prêt et hébergé
                          </div>
                          <span style={{ fontSize: '10px', background: 'rgba(34,197,94,0.15)', color: '#22c55e', padding: '2px 8px', borderRadius: '4px', fontWeight: '800' }}>
                            HÉBERGÉ LOCALEMENT
                          </span>
                        </div>

                        <div style={{ fontSize: '11px', color: '#94a3b8', background: '#030508', padding: '6px 10px', borderRadius: '4px', fontFamily: 'monospace', wordBreak: 'break-all' }}>
                          {videoFormData.videoUrl}
                        </div>

                        {/* Mini lecteur d'aperçu HTML5 intégré */}
                        <div style={{ position: 'relative', width: '100%', height: '170px', background: '#000', borderRadius: '6px', overflow: 'hidden' }}>
                          <video 
                            src={videoFormData.videoUrl.startsWith('/uploads/') ? `${import.meta.env.VITE_BACKEND_URL || ''}${videoFormData.videoUrl}` : videoFormData.videoUrl} 
                            controls 
                            style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                          />
                        </div>

                        <div style={{ display: 'flex', gap: '8px' }}>
                          <button 
                            type="button"
                            className="btn-dash-approve"
                            style={{ padding: '6px 12px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}
                            onClick={() => videoMediaFileInputRef.current?.click()}
                          >
                            <Upload size={14} /> Remplacer par un autre fichier MP4
                          </button>
                          <button 
                            type="button"
                            className="btn-dash-reject"
                            style={{ padding: '6px 12px', fontSize: '12px' }}
                            onClick={() => setVideoFormData(prev => ({ ...prev, videoUrl: '' }))}
                          >
                            Retirer la vidéo
                          </button>
                        </div>
                      </div>
                    ) : (
                      /* Zone Drag & Drop pour fichier vidéo */
                      <div 
                        className={`product-upload-zone ${isVideoFileDragOver ? 'drag-active' : ''}`}
                        onClick={() => !uploadingVideoFile && videoMediaFileInputRef.current?.click()}
                        onDragOver={(e) => { e.preventDefault(); setIsVideoFileDragOver(true); }}
                        onDragLeave={() => setIsVideoFileDragOver(false)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setIsVideoFileDragOver(false);
                          if (!uploadingVideoFile && e.dataTransfer.files?.[0]) handleUploadVideoFile(e.dataTransfer.files[0]);
                        }}
                        style={{
                          cursor: uploadingVideoFile ? 'wait' : 'pointer',
                          padding: '28px 20px',
                          borderColor: isVideoFileDragOver ? 'var(--red-primary)' : 'rgba(230,0,0,0.3)',
                          background: isVideoFileDragOver ? 'rgba(230,0,0,0.08)' : '#070b13'
                        }}
                      >
                        <div className="product-upload-icon-circle" style={{ width: '50px', height: '50px', background: 'rgba(230,0,0,0.15)', color: 'var(--red-primary)' }}>
                          {uploadingVideoFile ? <RefreshCw className="animate-spin" size={24} /> : <Upload size={24} />}
                        </div>
                        <div style={{ textAlign: 'center' }}>
                          <div style={{ color: '#fff', fontWeight: '800', fontSize: '14px' }}>
                            {uploadingVideoFile ? 'Téléversement de la vidéo MP4 en cours...' : 'Cliquez ici ou glissez votre vidéo (MP4, WEBM)'}
                          </div>
                          <div style={{ color: '#94a3b8', fontSize: '12px', marginTop: '4px' }}>
                            Formats supportés : <strong>MP4, WEBM, MOV</strong> • Taille max : <strong>250 Mo</strong>
                          </div>
                          {uploadingVideoFile && (
                            <div style={{ marginTop: '12px', width: '220px', marginInline: 'auto' }}>
                              <div style={{ background: '#1c2538', height: '6px', borderRadius: '3px', overflow: 'hidden' }}>
                                <div 
                                  style={{ 
                                    width: `${videoFileUploadProgress}%`, 
                                    height: '100%', 
                                    background: 'linear-gradient(90deg, #e60000, #ff4d4d)',
                                    transition: 'width 0.3s ease'
                                  }} 
                                />
                              </div>
                              <div style={{ fontSize: '11px', color: '#ff4d4d', marginTop: '4px', fontWeight: '700' }}>
                                {videoFileUploadProgress > 0 ? `${videoFileUploadProgress}%` : 'Traitement serveur...'}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {videoFileUploadError && (
                      <div style={{ color: '#ff4d4d', fontSize: '12px', marginTop: '6px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <AlertTriangle size={14} /> {videoFileUploadError}
                      </div>
                    )}
                  </div>
                )}

                {/* MODE 2: LIEN YOUTUBE OU EXTERNE */}
                {videoSourceMode === 'youtube' && (
                  <div>
                    <input 
                      type="text" 
                      className="dash-form-input" 
                      value={videoFormData.videoUrl}
                      onChange={(e) => setVideoFormData({ ...videoFormData, videoUrl: e.target.value })}
                      placeholder="Ex: https://www.youtube.com/watch?v=... ou https://youtu.be/..." 
                    />
                    <span style={{ fontSize: '11px', color: '#64748b', marginTop: '4px', display: 'block' }}>
                      Collez le lien YouTube, il sera automatiquement intégré dans le lecteur sécurisé sans pubs tierces.
                    </span>
                  </div>
                )}
              </div>

              {/* MINIATURE VIDÉO */}
              <div className="dash-form-group">
                <label className="dash-form-label" style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Image Miniature / Poster de la Vidéo</span>
                  {uploadingVideoImage && <span style={{ color: 'var(--red-primary)' }}>Téléversement en cours...</span>}
                </label>

                <input 
                  type="file" 
                  ref={videoFileInputRef}
                  accept="image/png, image/jpeg, image/jpg, image/webp, image/gif, image/avif" 
                  style={{ display: 'none' }}
                  onClick={(e) => { e.target.value = null; }}
                  onChange={(e) => {
                    if (e.target.files?.[0]) handleUploadVideoThumbnail(e.target.files[0]);
                  }}
                />

                {videoFormData.thumbnail ? (
                  <div className="product-upload-preview-card" style={{ background: '#080c14', border: '1px solid #1e283d' }}>
                    <img 
                      src={getImageUrl(videoFormData.thumbnail)} 
                      alt="Miniature Vidéo" 
                      className="product-upload-thumbnail"
                      style={{ width: '160px', height: '90px', objectFit: 'cover', borderRadius: '6px' }}
                    />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '14px', color: '#fff', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <CheckCircle2 size={16} color="#22c55e" /> Miniature prête
                      </div>
                      <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px', wordBreak: 'break-all' }}>
                        {videoFormData.thumbnail}
                      </div>
                      <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
                        <button 
                          type="button"
                          className="btn-dash-approve"
                          style={{ padding: '4px 12px', fontSize: '12px' }}
                          onClick={() => videoFileInputRef.current?.click()}
                        >
                          Changer l'image
                        </button>
                        <button 
                          type="button"
                          className="btn-dash-reject"
                          style={{ padding: '4px 12px', fontSize: '12px' }}
                          onClick={() => setVideoFormData(prev => ({ ...prev, thumbnail: '' }))}
                        >
                          Retirer
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div 
                    className={`product-upload-zone ${isVideoDragOver ? 'drag-active' : ''}`}
                    onClick={() => videoFileInputRef.current?.click()}
                    onDragOver={(e) => { e.preventDefault(); setIsVideoDragOver(true); }}
                    onDragLeave={() => setIsVideoDragOver(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsVideoDragOver(false);
                      if (e.dataTransfer.files?.[0]) handleUploadVideoThumbnail(e.dataTransfer.files[0]);
                    }}
                  >
                    <div className="product-upload-icon-circle">
                      {uploadingVideoImage ? <RefreshCw className="animate-spin" size={24} /> : <Upload size={24} />}
                    </div>
                    <div>
                      <div style={{ color: '#fff', fontWeight: '700', fontSize: '14px' }}>
                        {uploadingVideoImage ? 'Téléversement...' : 'Cliquez ici ou glissez votre affiche / miniature HD'}
                      </div>
                      <div style={{ color: '#64748b', fontSize: '12px', marginTop: '4px' }}>
                        Format 16:9 recommandé (1920x1080) • PNG, JPG, WEBP
                      </div>
                    </div>
                  </div>
                )}

                {videoUploadError && (
                  <div style={{ color: '#ff4d4d', fontSize: '12px', marginTop: '6px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <AlertTriangle size={14} /> {videoUploadError}
                  </div>
                )}
              </div>

              {/* STATS & BADGES (DURÉE, VUES, BADGE) */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px' }}>
                <div className="dash-form-group">
                  <label className="dash-form-label">Durée</label>
                  <input 
                    type="text" 
                    className="dash-form-input" 
                    value={videoFormData.duration}
                    onChange={(e) => setVideoFormData({ ...videoFormData, duration: e.target.value })}
                    placeholder="Ex: 02:45" 
                  />
                </div>

                <div className="dash-form-group">
                  <label className="dash-form-label">Vues affichées</label>
                  <input 
                    type="text" 
                    className="dash-form-input" 
                    value={videoFormData.views}
                    onChange={(e) => setVideoFormData({ ...videoFormData, views: e.target.value })}
                    placeholder="Ex: 185K vues" 
                  />
                </div>

                <div className="dash-form-group">
                  <label className="dash-form-label">Badge Personnalisé</label>
                  <input 
                    type="text" 
                    className="dash-form-input" 
                    value={videoFormData.badge}
                    onChange={(e) => setVideoFormData({ ...videoFormData, badge: e.target.value })}
                    placeholder="Ex: TRAILER OFFICIEL, SPOT PUB" 
                  />
                </div>
              </div>

              {/* OPTION TRAILER PRINCIPAL */}
              <div style={{
                background: 'linear-gradient(90deg, rgba(230,0,0,0.12), rgba(10,13,20,0.8))',
                border: '1px solid rgba(230,0,0,0.3)',
                padding: '12px 16px',
                borderRadius: '8px',
                marginBottom: '16px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px'
              }}>
                <input 
                  type="checkbox" 
                  id="isMainTrailerCheck"
                  checked={videoFormData.isMainTrailer}
                  onChange={(e) => setVideoFormData({ ...videoFormData, isMainTrailer: e.target.checked })}
                  style={{ width: '18px', height: '18px', accentColor: 'var(--red-primary)', cursor: 'pointer' }}
                />
                <label htmlFor="isMainTrailerCheck" style={{ color: '#fff', fontSize: '13px', cursor: 'pointer', userSelect: 'none' }}>
                  <strong style={{ color: '#ff4d4d' }}> Définir comme Trailer Principal de la Dark Wolf Team</strong>
                  <div style={{ color: '#94a3b8', fontSize: '12px', marginTop: '2px' }}>
                    Cette vidéo occupera le grand écran vedette à gauche de la section Watch DWT.
                  </div>
                </label>
              </div>

              {/* BOUTON D'ACTION (CALL TO ACTION / PUB PRODUIT) */}
              <div style={{ background: '#0a0d14', border: '1px solid #1a2233', borderRadius: '8px', padding: '14px', marginBottom: '16px' }}>
                <div style={{ fontSize: '13px', fontWeight: '800', color: '#fff', marginBottom: '8px' }}>
                  Bouton d'Action Associé (Lien Boutique, Recrutement, etc.)
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                  <div>
                    <label className="dash-form-label">Texte du Bouton</label>
                    <input 
                      type="text" 
                      className="dash-form-input" 
                      value={videoFormData.ctaText}
                      onChange={(e) => setVideoFormData({ ...videoFormData, ctaText: e.target.value })}
                      placeholder="Ex: Commander le Maillot, Rejoindre l'équipe" 
                    />
                  </div>
                  <div>
                    <label className="dash-form-label">Lien Cible</label>
                    <input 
                      type="text" 
                      className="dash-form-input" 
                      value={videoFormData.ctaLink}
                      onChange={(e) => setVideoFormData({ ...videoFormData, ctaLink: e.target.value })}
                      placeholder="Ex: #shop, #shop:pro-kit, #join" 
                    />
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '8px' }}>
                  <span style={{ fontSize: '11px', color: '#64748b' }}>Raccourcis :</span>
                  {[
                    { label: 'Boutique Pro Kit', link: '#shop:pro-kit', text: 'Commander le Maillot' },
                    { label: 'Toute la Boutique', link: '#shop', text: 'Voir la Boutique' },
                    { label: 'Recrutement Meute', link: '#join', text: 'Postuler aux Tryouts' },
                    { label: 'Matchs Live', link: '#matches-live', text: 'Voir les Matchs' },
                  ].map(p => (
                    <button
                      key={p.link}
                      type="button"
                      onClick={() => setVideoFormData(prev => ({ ...prev, ctaLink: p.link, ctaText: p.text }))}
                      style={{
                        background: 'rgba(56, 189, 248, 0.1)',
                        border: '1px solid rgba(56, 189, 248, 0.3)',
                        color: '#38bdf8',
                        padding: '2px 8px',
                        borderRadius: '4px',
                        fontSize: '10px',
                        cursor: 'pointer'
                      }}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* DESCRIPTION */}
              <div className="dash-form-group">
                <label className="dash-form-label">Description / Synopsis de la Vidéo</label>
                <textarea 
                  className="dash-form-textarea" 
                  rows={3}
                  value={videoFormData.description}
                  onChange={(e) => setVideoFormData({ ...videoFormData, description: e.target.value })}
                  placeholder="Présentez la vidéo, les coulisses, les caractéristiques du produit ou les détails de l'annonce..." 
                />
              </div>

              {/* ORDRE & STATUT ACTIF */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '20px' }}>
                <div className="dash-form-group">
                  <label className="dash-form-label">Ordre d'affichage (0, 1, 2...)</label>
                  <input 
                    type="number" 
                    className="dash-form-input" 
                    value={videoFormData.order}
                    onChange={(e) => setVideoFormData({ ...videoFormData, order: e.target.value })}
                    min="0"
                  />
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '24px' }}>
                  <input 
                    type="checkbox" 
                    id="isVideoActiveCheck"
                    style={{ width: '18px', height: '18px', accentColor: 'var(--red-primary)', cursor: 'pointer' }}
                    checked={videoFormData.isActive}
                    onChange={(e) => setVideoFormData({ ...videoFormData, isActive: e.target.checked })}
                  />
                  <label htmlFor="isVideoActiveCheck" style={{ fontSize: '13px', color: '#fff', cursor: 'pointer', userSelect: 'none' }}>
                    <strong>Publier cette vidéo sur le site</strong> (Visible dans Watch DWT)
                  </label>
                </div>
              </div>

              <div className="dash-modal-btn-row">
                <button type="button" className="btn-dash-approve" onClick={() => setShowVideoModal(false)}>
                  Annuler
                </button>
                <button type="submit" className="btn-dash-reject" disabled={uploadingVideoImage || uploadingVideoFile}>
                  {editingVideo ? 'Enregistrer les Modifications ' : 'Publier la Vidéo '}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: APERÇU VIDÉO LECTEUR (PREVIEW) */}
      {previewVideoModal && (
        <div className="dash-modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) setPreviewVideoModal(null); }}>
          <div className="dash-modal-box dash-modal-box-lg" style={{ padding: 0, overflow: 'hidden', background: '#090d16' }}>
            <div style={{ padding: '14px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #1e283d' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Film size={18} color="var(--red-primary)" />
                <span style={{ fontWeight: '800', color: '#fff', fontSize: '15px' }}>{previewVideoModal.title}</span>
              </div>
              <button 
                type="button" 
                onClick={() => setPreviewVideoModal(null)}
                className="dash-more-btn"
                style={{ padding: '4px' }}
              >
                <X size={18} />
              </button>
            </div>
            <div style={{ position: 'relative', width: '100%', paddingTop: '56.25%', background: '#000' }}>
              {previewVideoModal.videoUrl.startsWith('/uploads/') || /\.(mp4|webm|mov|ogg|mkv|m4v)(\?.*)?$/i.test(previewVideoModal.videoUrl) ? (
                <video
                  src={previewVideoModal.videoUrl.startsWith('/uploads/') ? `${import.meta.env.VITE_BACKEND_URL || ''}${previewVideoModal.videoUrl}` : previewVideoModal.videoUrl}
                  controls
                  autoPlay
                  style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', objectFit: 'contain' }}
                />
              ) : (
                <iframe
                  src={previewVideoModal.videoUrl.includes('v=') ? `https://www.youtube-nocookie.com/embed/${previewVideoModal.videoUrl.split('v=')[1]?.split('&')[0]}?autoplay=1` : previewVideoModal.videoUrl.includes('youtu.be/') ? `https://www.youtube-nocookie.com/embed/${previewVideoModal.videoUrl.split('youtu.be/')[1]?.split('?')[0]}?autoplay=1` : previewVideoModal.videoUrl}
                  title={previewVideoModal.title}
                  style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', border: 'none' }}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              )}
            </div>
            <div style={{ padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#94a3b8', fontSize: '12px' }}>
              <span>{previewVideoModal.description}</span>
              <button
                type="button"
                className="btn-dash-approve"
                style={{ padding: '6px 14px' }}
                onClick={() => setPreviewVideoModal(null)}
              >
                Fermer l'aperçu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: AJOUTER / MODIFIER UN ÉVÉNEMENT DU COMPTEUR */}
      {showCountdownModal && (
        <div className="dash-modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) setShowCountdownModal(false); }}>
          <div className="dash-modal-box dash-modal-box-lg" style={{ maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <div>
                <h3 className="dash-modal-title" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Timer size={22} color="var(--red-primary)" />
                  {editingCountdown ? 'Modifier l\'Événement du Compte à Rebours' : 'Ajouter un Nouvel Événement'}
                </h3>
                <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#64748b' }}>
                  Configurez le titre de l'événement, son sous-titre et sa date limite
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCountdownModal(false)}
                className="dash-more-btn"
                style={{ padding: '6px' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveCountdown}>
              <div className="dash-form-group">
                <label className="dash-form-label" style={{ color: '#fff', fontWeight: '800' }}>Titre de l'Événement *</label>
                <input
                  type="text"
                  className="cyber-form-input"
                  placeholder="ex: DWT Summer Championship 2026"
                  value={countdownFormData.title}
                  onChange={(e) => setCountdownFormData({ ...countdownFormData, title: e.target.value })}
                  required
                  style={{ fontSize: '15px', fontWeight: '700' }}
                />
              </div>

              <div className="dash-form-group">
                <label className="dash-form-label" style={{ color: '#fff', fontWeight: '800' }}>Sous-titre / Catégorie de l'Événement</label>
                <input
                  type="text"
                  className="cyber-form-input"
                  placeholder="ex: — Next Major Event —"
                  value={countdownFormData.subtitle}
                  onChange={(e) => setCountdownFormData({ ...countdownFormData, subtitle: e.target.value })}
                />
              </div>

              <div className="dash-form-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <label className="dash-form-label" style={{ margin: 0, color: '#fff', fontWeight: '800' }}>Date et Heure Cibles *</label>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button type="button" className="cyber-chip" onClick={() => handleApplyDatePreset(7)}>+7j</button>
                    <button type="button" className="cyber-chip" onClick={() => handleApplyDatePreset(30)}>+30j</button>
                    <button type="button" className="cyber-chip" onClick={() => handleApplyDatePreset(90)}>+3 mois</button>
                  </div>
                </div>
                <input
                  type="datetime-local"
                  className="cyber-form-input"
                  value={countdownFormData.targetDate}
                  onChange={(e) => setCountdownFormData({ ...countdownFormData, targetDate: e.target.value })}
                  required
                  style={{ color: '#38bdf8', fontWeight: '800', fontFamily: 'Orbitron, monospace' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="dash-form-group">
                  <label className="dash-form-label">Jeu / Roster</label>
                  <input
                    type="text"
                    className="cyber-form-input"
                    placeholder="ex: Valorant"
                    value={countdownFormData.game}
                    onChange={(e) => setCountdownFormData({ ...countdownFormData, game: e.target.value })}
                  />
                </div>

                <div className="dash-form-group">
                  <label className="dash-form-label">Badge</label>
                  <input
                    type="text"
                    className="cyber-form-input"
                    placeholder="ex: ÉVÉNEMENT MAJEUR"
                    value={countdownFormData.badge}
                    onChange={(e) => setCountdownFormData({ ...countdownFormData, badge: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="dash-form-group">
                  <label className="dash-form-label">Bouton d'Action</label>
                  <input
                    type="text"
                    className="cyber-form-input"
                    placeholder="ex: Voir le Tournoi"
                    value={countdownFormData.buttonText}
                    onChange={(e) => setCountdownFormData({ ...countdownFormData, buttonText: e.target.value })}
                  />
                </div>

                <div className="dash-form-group">
                  <label className="dash-form-label">Lien Cible</label>
                  <input
                    type="text"
                    className="cyber-form-input"
                    placeholder="ex: #tournois"
                    value={countdownFormData.buttonLink}
                    onChange={(e) => setCountdownFormData({ ...countdownFormData, buttonLink: e.target.value })}
                  />
                </div>
              </div>

              <div className="dash-form-group">
                <label className="dash-form-label">Description</label>
                <textarea
                  className="cyber-form-textarea"
                  rows={3}
                  placeholder="Détails de l'événement..."
                  value={countdownFormData.description}
                  onChange={(e) => setCountdownFormData({ ...countdownFormData, description: e.target.value })}
                />
              </div>

              <div 
                className="cyber-switch-container"
                style={{ padding: '12px 16px', margin: '14px 0' }}
                onClick={() => setCountdownFormData({ ...countdownFormData, isActive: !countdownFormData.isActive })}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div className={`cyber-switch-track ${countdownFormData.isActive ? 'on' : ''}`} style={{ width: '44px', height: '24px' }}>
                    <div className="cyber-switch-thumb" style={{ width: '18px', height: '18px' }} />
                  </div>
                  <div>
                    <div style={{ color: '#fff', fontSize: '13px', fontWeight: '700' }}>
                      Activer sur la page d'accueil du site
                    </div>
                  </div>
                </div>
                <span style={{
                  fontSize: '10px',
                  fontWeight: '800',
                  padding: '2px 8px',
                  borderRadius: '10px',
                  background: countdownFormData.isActive ? 'rgba(34,197,94,0.15)' : 'rgba(239,68,68,0.15)',
                  color: countdownFormData.isActive ? '#22c55e' : '#f87171'
                }}>
                  {countdownFormData.isActive ? 'EN LIGNE' : 'MASQUÉ'}
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' }}>
                <button
                  type="button"
                  className="dash-subtab-btn"
                  onClick={() => setShowCountdownModal(false)}
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="btn-rejoindre"
                  disabled={savingCountdown}
                  style={{ padding: '8px 24px', display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  {savingCountdown ? <RefreshCw size={14} className="animate-spin" /> : <Check size={16} />}
                  {editingCountdown ? 'Mettre à Jour' : 'Créer l\'Événement'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL AJOUT / MODIFICATION CODE PROMO (AVEC AUTORISATION ADMIN) */}
      {showCouponModal && (
        <div 
          className="dash-modal-backdrop" 
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            width: '100vw',
            height: '100vh',
            background: 'rgba(5, 8, 14, 0.88)',
            backdropFilter: 'blur(10px)',
            WebkitBackdropFilter: 'blur(10px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 99999,
            padding: '20px',
            margin: 0
          }}
          onClick={(e) => { if (e.target === e.currentTarget) setShowCouponModal(false); }}
        >
          <div 
            className="dash-modal-box" 
            style={{ 
              maxWidth: '820px', 
              width: '100%', 
              maxHeight: '90vh', 
              display: 'flex', 
              flexDirection: 'column',
              background: '#0d111a',
              border: '1px solid rgba(230, 0, 0, 0.45)',
              borderRadius: '16px',
              boxShadow: '0 25px 70px rgba(0, 0, 0, 0.95), 0 0 35px rgba(230, 0, 0, 0.15)',
              overflow: 'hidden',
              padding: 0,
              position: 'relative'
            }} 
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '20px 24px',
              borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
              background: 'linear-gradient(90deg, rgba(230,0,0,0.1) 0%, rgba(13,17,26,0.95) 100%)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '10px',
                  background: 'rgba(230, 0, 0, 0.15)',
                  border: '1px solid var(--red-primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--red-primary)'
                }}>
                  <Tag size={20} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '18px', fontWeight: '800', color: '#fff', fontFamily: 'Orbitron, sans-serif' }}>
                    {editingCoupon ? `Modifier le Code Promo : ${editingCoupon.code}` : 'Créer un Nouveau Code Promo'}
                  </h3>
                  <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '3px' }}>
                    Configurez la remise, attribuez aux joueurs et autorisez son utilisation
                  </div>
                </div>
              </div>
              <button 
                type="button" 
                className="dash-more-btn" 
                style={{ padding: '8px', cursor: 'pointer', borderRadius: '8px' }}
                onClick={() => setShowCouponModal(false)}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveCoupon} style={{ padding: '24px', overflowY: 'auto', flex: 1 }}>
              {/* Presets rapides si nouveau code */}
              {!editingCoupon && (
                <div style={{ marginBottom: '16px' }}>
                  <label className="dash-form-label" style={{ marginBottom: '8px', display: 'block' }}>
                    Suggestions de Codes Rapides :
                  </label>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {[
                      { code: 'WOLF10', type: 'percentage', val: 10, desc: '10% de réduction sur tout le shop' },
                      { code: 'ALPHA20', type: 'percentage', val: 20, desc: '20% de remise spéciale Alpha' },
                      { code: 'FREEDWT', type: 'fixed', val: 5, desc: '5 DT de réduction immédiate' },
                      { code: 'MEUTE50', type: 'fixed', val: 15, desc: '15 DT offerts dès 100 DT d\'achat' }
                    ].map((pre) => (
                      <button
                        key={pre.code}
                        type="button"
                        className="cyber-chip"
                        onClick={() => {
                          setCouponFormData({
                            ...couponFormData,
                            code: pre.code,
                            discountType: pre.type,
                            discountValue: pre.val,
                            description: pre.desc
                          });
                        }}
                      >
                        +{pre.code} ({pre.type === 'percentage' ? `-${pre.val}%` : `-${pre.val} DT`})
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Code et Description */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                <div className="dash-form-group" style={{ marginBottom: 0 }}>
                  <label className="dash-form-label">Code Promo *</label>
                  <input
                    type="text"
                    required
                    className="cyber-form-input"
                    placeholder="ex: WOLF10"
                    style={{ textTransform: 'uppercase', fontFamily: 'Orbitron, sans-serif', letterSpacing: '1px' }}
                    value={couponFormData.code}
                    onChange={(e) => setCouponFormData({ ...couponFormData, code: e.target.value.toUpperCase().replace(/\s+/g, '') })}
                  />
                </div>

                <div className="dash-form-group" style={{ marginBottom: 0 }}>
                  <label className="dash-form-label">Type de Remise *</label>
                  <select
                    className="dash-form-select"
                    value={couponFormData.discountType}
                    onChange={(e) => setCouponFormData({ ...couponFormData, discountType: e.target.value })}
                  >
                    <option value="percentage">Pourcentage (%)</option>
                    <option value="fixed">Montant Fixe (DT)</option>
                  </select>
                </div>
              </div>

              <div className="dash-form-group">
                <label className="dash-form-label">Description ou Message Client</label>
                <input
                  type="text"
                  className="cyber-form-input"
                  placeholder="ex: Réduction de bienvenue pour la communauté DWT"
                  value={couponFormData.description}
                  onChange={(e) => setCouponFormData({ ...couponFormData, description: e.target.value })}
                />
              </div>

              {/* Valeur et Montant Minimum */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                <div className="dash-form-group" style={{ marginBottom: 0 }}>
                  <label className="dash-form-label">
                    Valeur de la Réduction * {couponFormData.discountType === 'percentage' ? '(%)' : '(DT)'}
                  </label>
                  <input
                    type="number"
                    required
                    min="0.1"
                    step="0.1"
                    className="cyber-form-input"
                    placeholder={couponFormData.discountType === 'percentage' ? '15' : '10'}
                    value={couponFormData.discountValue}
                    onChange={(e) => setCouponFormData({ ...couponFormData, discountValue: e.target.value })}
                  />
                </div>

                <div className="dash-form-group" style={{ marginBottom: 0 }}>
                  <label className="dash-form-label">Montant Minimum d'Achat (DT)</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    className="cyber-form-input"
                    placeholder="0 = Pas de minimum"
                    value={couponFormData.minOrderAmount}
                    onChange={(e) => setCouponFormData({ ...couponFormData, minOrderAmount: e.target.value })}
                  />
                </div>
              </div>

              {/* Plafond Max et Limite d'utilisations */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                <div className="dash-form-group" style={{ marginBottom: 0 }}>
                  <label className="dash-form-label">Plafond Maximum de Remise (DT)</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    className="cyber-form-input"
                    placeholder="ex: 50 (facultatif)"
                    value={couponFormData.maxDiscount}
                    onChange={(e) => setCouponFormData({ ...couponFormData, maxDiscount: e.target.value })}
                  />
                  <span style={{ fontSize: '11px', color: '#64748b' }}>Plafonne la remise si gros panier</span>
                </div>

                <div className="dash-form-group" style={{ marginBottom: 0 }}>
                  <label className="dash-form-label">Nombre Max d'Utilisations</label>
                  <input
                    type="number"
                    min="1"
                    className="cyber-form-input"
                    placeholder="ex: 100 (vide = illimité)"
                    value={couponFormData.usageLimit}
                    onChange={(e) => setCouponFormData({ ...couponFormData, usageLimit: e.target.value })}
                  />
                  <span style={{ fontSize: '11px', color: '#64748b' }}>Nombre total de commandes éligibles</span>
                </div>
              </div>

              {/* Dates de début et fin de validité */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                <div className="dash-form-group" style={{ marginBottom: 0 }}>
                  <label className="dash-form-label">Date et Heure de Début (Optionnel)</label>
                  <input
                    type="datetime-local"
                    className="cyber-form-input"
                    value={couponFormData.startDate}
                    onChange={(e) => setCouponFormData({ ...couponFormData, startDate: e.target.value })}
                  />
                  <span style={{ fontSize: '11px', color: '#64748b' }}>Actif dès la création si vide</span>
                </div>

                <div className="dash-form-group" style={{ marginBottom: 0 }}>
                  <label className="dash-form-label">Date et Heure d'Expiration (Optionnel)</label>
                  <input
                    type="datetime-local"
                    className="cyber-form-input"
                    value={couponFormData.endDate}
                    onChange={(e) => setCouponFormData({ ...couponFormData, endDate: e.target.value })}
                  />
                  <span style={{ fontSize: '11px', color: '#64748b' }}>Permanent si vide</span>
                </div>
              </div>

              {/* SECTION ATTRIBUTION ET CIBLAGE JOUEURS */}
              <div style={{
                background: 'rgba(10, 15, 26, 0.7)',
                border: couponFormData.isRestricted ? '1px solid rgba(56, 189, 248, 0.4)' : '1px solid #1e293b',
                borderRadius: '12px',
                padding: '16px',
                marginBottom: '18px',
                transition: 'all 0.2s ease'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Target size={18} color={couponFormData.isRestricted ? '#38bdf8' : '#94a3b8'} />
                    <span style={{ fontSize: '14px', fontWeight: '800', color: '#fff', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      Attribution & Public Cible
                    </span>
                  </div>
                  <span style={{
                    fontSize: '11px',
                    fontWeight: '700',
                    color: couponFormData.isRestricted ? '#38bdf8' : '#10b981',
                    background: couponFormData.isRestricted ? 'rgba(56, 189, 248, 0.12)' : 'rgba(16, 185, 129, 0.12)',
                    padding: '2px 8px',
                    borderRadius: '8px',
                    border: couponFormData.isRestricted ? '1px solid rgba(56, 189, 248, 0.3)' : '1px solid rgba(16, 185, 129, 0.3)'
                  }}>
                    {couponFormData.isRestricted ? 'CIBLÉ (JOUEURS SÉLECTIONNÉS)' : 'ACCÈS UNIVERSEL (TOUS)'}
                  </span>
                </div>

                {/* 2 boutons segmentés */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: couponFormData.isRestricted ? '16px' : '0' }}>
                  <button
                    type="button"
                    onClick={() => setCouponFormData({ ...couponFormData, isRestricted: false })}
                    style={{
                      padding: '12px',
                      borderRadius: '8px',
                      background: !couponFormData.isRestricted ? 'rgba(16, 185, 129, 0.12)' : '#111827',
                      border: !couponFormData.isRestricted ? '1px solid #10b981' : '1px solid #1f293d',
                      color: !couponFormData.isRestricted ? '#10b981' : '#94a3b8',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '4px',
                      transition: 'all 0.2s ease'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: '800', fontSize: '13px' }}>
                      <Globe size={16} />
                      Tous les Clients (Public)
                    </div>
                    <span style={{ fontSize: '11px', opacity: 0.8 }}>Valable pour tous les visiteurs du site</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setCouponFormData({ ...couponFormData, isRestricted: true })}
                    style={{
                      padding: '12px',
                      borderRadius: '8px',
                      background: couponFormData.isRestricted ? 'rgba(56, 189, 248, 0.12)' : '#111827',
                      border: couponFormData.isRestricted ? '1px solid #38bdf8' : '1px solid #1f293d',
                      color: couponFormData.isRestricted ? '#38bdf8' : '#94a3b8',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '4px',
                      transition: 'all 0.2s ease'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: '800', fontSize: '13px' }}>
                      <Target size={16} />
                      Joueurs Spécifiés Uniquement
                    </div>
                    <span style={{ fontSize: '11px', opacity: 0.8 }}>Attribution nominative exclusive</span>
                  </button>
                </div>

                {/* Si ciblage actif : panneau de recherche et sélection des joueurs */}
                {couponFormData.isRestricted && (() => {
                  const rosterPlayers = (eligibleRecipients.players?.length > 0 ? eligibleRecipients.players : playersList) || [];
                  const userMembers = (eligibleRecipients.users?.length > 0 ? eligibleRecipients.users : allUsersList) || [];

                  // Jeux disponibles pour filtre
                  const availableGames = Array.from(new Set(rosterPlayers.map(p => p.game).filter(Boolean)));

                  // Filtrage
                  const searchLower = couponPlayerSearch.toLowerCase().trim();

                  const filteredRoster = rosterPlayers.filter(p => {
                    const matchSearch = !searchLower ||
                      (p.gamertag && p.gamertag.toLowerCase().includes(searchLower)) ||
                      (p.realName && p.realName.toLowerCase().includes(searchLower)) ||
                      (p.game && p.game.toLowerCase().includes(searchLower));
                    const matchGame = couponPlayerGameFilter === 'all' || (p.game && p.game.toLowerCase() === couponPlayerGameFilter.toLowerCase());
                    return matchSearch && matchGame;
                  });

                  const filteredUsers = userMembers.filter(u => {
                    if (couponPlayerGameFilter !== 'all') return false;
                    const matchSearch = !searchLower ||
                      (u.gamertag && u.gamertag.toLowerCase().includes(searchLower)) ||
                      (u.email && u.email.toLowerCase().includes(searchLower));
                    return matchSearch;
                  });

                  const totalSelected = couponFormData.assignedPlayers.length + couponFormData.assignedUsers.length;

                  return (
                    <div style={{ marginTop: '14px', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '14px' }}>
                      {/* Barre d'outils : recherche, filtres de type et boutons rapides */}
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                        {/* Recherche */}
                        <div style={{ position: 'relative', flex: '1 1 200px' }}>
                          <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                          <input
                            type="text"
                            className="cyber-form-input"
                            style={{ paddingLeft: '32px', height: '36px', fontSize: '12px' }}
                            placeholder="Rechercher par pseudo, nom ou jeu..."
                            value={couponPlayerSearch}
                            onChange={(e) => setCouponPlayerSearch(e.target.value)}
                          />
                        </div>

                        {/* Type Tabs */}
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <button
                            type="button"
                            className={`chat-filter-chip ${couponRecipientType === 'all' ? 'active' : ''}`}
                            style={{ fontSize: '11px', padding: '5px 10px' }}
                            onClick={() => setCouponRecipientType('all')}
                          >
                            Tous ({filteredRoster.length + filteredUsers.length})
                          </button>
                          <button
                            type="button"
                            className={`chat-filter-chip ${couponRecipientType === 'players' ? 'active' : ''}`}
                            style={{ fontSize: '11px', padding: '5px 10px' }}
                            onClick={() => setCouponRecipientType('players')}
                          >
                            Roster ({filteredRoster.length})
                          </button>
                          <button
                            type="button"
                            className={`chat-filter-chip ${couponRecipientType === 'users' ? 'active' : ''}`}
                            style={{ fontSize: '11px', padding: '5px 10px' }}
                            onClick={() => setCouponRecipientType('users')}
                          >
                            Membres ({filteredUsers.length})
                          </button>
                        </div>

                        {/* Actions Rapides */}
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <button
                            type="button"
                            className="cyber-chip"
                            style={{ fontSize: '11px', padding: '4px 8px' }}
                            onClick={() => handleSelectAllVisibleRecipients(
                              couponRecipientType === 'users' ? [] : filteredRoster,
                              couponRecipientType === 'players' ? [] : filteredUsers
                            )}
                          >
                            + Tout Sélectionner
                          </button>
                          <button
                            type="button"
                            className="cyber-chip"
                            style={{ fontSize: '11px', padding: '4px 8px', color: '#f87171' }}
                            onClick={handleDeselectAllRecipients}
                          >
                             Désélectionner
                          </button>
                        </div>
                      </div>

                      {/* Filtres par jeu si Roster ou Tous */}
                      {availableGames.length > 0 && couponRecipientType !== 'users' && (
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '10px' }}>
                          <button
                            type="button"
                            className={`cyber-chip ${couponPlayerGameFilter === 'all' ? 'active' : ''}`}
                            style={{
                              fontSize: '10px',
                              padding: '3px 8px',
                              background: couponPlayerGameFilter === 'all' ? 'rgba(56,189,248,0.2)' : undefined,
                              color: couponPlayerGameFilter === 'all' ? '#38bdf8' : undefined
                            }}
                            onClick={() => setCouponPlayerGameFilter('all')}
                          >
                            Tous les Jeux
                          </button>
                          {availableGames.map(g => (
                            <button
                              key={g}
                              type="button"
                              className={`cyber-chip ${couponPlayerGameFilter.toLowerCase() === g.toLowerCase() ? 'active' : ''}`}
                              style={{
                                fontSize: '10px',
                                padding: '3px 8px',
                                background: couponPlayerGameFilter.toLowerCase() === g.toLowerCase() ? 'rgba(56,189,248,0.2)' : undefined,
                                color: couponPlayerGameFilter.toLowerCase() === g.toLowerCase() ? '#38bdf8' : undefined
                              }}
                              onClick={() => setCouponPlayerGameFilter(g)}
                            >
                              {g}
                            </button>
                          ))}
                        </div>
                      )}

                      {/* Résumé des joueurs sélectionnés */}
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '8px 12px',
                        background: 'rgba(56, 189, 248, 0.08)',
                        borderRadius: '8px',
                        marginBottom: '10px',
                        fontSize: '12px'
                      }}>
                        <span style={{ color: '#38bdf8', fontWeight: '700' }}>
                          {totalSelected} joueur(s) ou membre(s) sélectionné(s)
                        </span>
                        {totalSelected > 0 && (
                          <span style={{ fontSize: '11px', color: '#94a3b8' }}>
                            Ces comptes recevront l'autorisation d'utiliser ce code.
                          </span>
                        )}
                      </div>

                      {/* Chips des joueurs sélectionnés */}
                      {totalSelected > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '12px', maxHeight: '70px', overflowY: 'auto' }}>
                          {couponFormData.assignedPlayers.map(pId => {
                            const pDoc = rosterPlayers.find(p => p._id === pId);
                            if (!pDoc) return null;
                            return (
                              <span
                                key={pId}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '6px',
                                  fontSize: '11px',
                                  background: 'rgba(56, 189, 248, 0.15)',
                                  border: '1px solid rgba(56, 189, 248, 0.4)',
                                  color: '#38bdf8',
                                  padding: '2px 8px 2px 4px',
                                  borderRadius: '12px'
                                }}
                              >
                                <img
                                  src={getImageUrl(pDoc.avatar)}
                                  alt={pDoc.gamertag}
                                  style={{ width: '16px', height: '16px', borderRadius: '50%', objectFit: 'cover' }}
                                />
                                {pDoc.gamertag}
                                <X
                                  size={12}
                                  style={{ cursor: 'pointer', opacity: 0.8 }}
                                  onClick={() => handleTogglePlayerSelection(pId)}
                                />
                              </span>
                            );
                          })}
                          {couponFormData.assignedUsers.map(uId => {
                            const uDoc = userMembers.find(u => u._id === uId);
                            if (!uDoc) return null;
                            return (
                              <span
                                key={uId}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '6px',
                                  fontSize: '11px',
                                  background: 'rgba(168, 85, 247, 0.15)',
                                  border: '1px solid rgba(168, 85, 247, 0.4)',
                                  color: '#c084fc',
                                  padding: '2px 8px 2px 4px',
                                  borderRadius: '12px'
                                }}
                              >
                                <img
                                  src={getImageUrl(uDoc.avatar)}
                                  alt={uDoc.gamertag}
                                  style={{ width: '16px', height: '16px', borderRadius: '50%', objectFit: 'cover' }}
                                />
                                {uDoc.gamertag}
                                <X
                                  size={12}
                                  style={{ cursor: 'pointer', opacity: 0.8 }}
                                  onClick={() => handleToggleUserSelection(uId)}
                                />
                              </span>
                            );
                          })}
                        </div>
                      )}

                      {/* Liste Déroulante / Grille des Joueurs Sélectionnables */}
                      <div style={{
                        maxHeight: '220px',
                        overflowY: 'auto',
                        border: '1px solid #1f293d',
                        borderRadius: '8px',
                        background: '#0a0e17',
                        padding: '6px'
                      }}>
                        {/* Section 1 : Joueurs du Roster */}
                        {couponRecipientType !== 'users' && filteredRoster.length > 0 && (
                          <div style={{ marginBottom: '8px' }}>
                            <div style={{ fontSize: '10px', textTransform: 'uppercase', color: '#64748b', fontWeight: '800', padding: '4px 8px' }}>
                              Joueurs du Roster Officiel ({filteredRoster.length})
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '6px' }}>
                              {filteredRoster.map(p => {
                                const isSelected = couponFormData.assignedPlayers.includes(p._id);
                                return (
                                  <div
                                    key={p._id}
                                    onClick={() => handleTogglePlayerSelection(p._id)}
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '8px',
                                      padding: '6px 10px',
                                      borderRadius: '6px',
                                      background: isSelected ? 'rgba(56, 189, 248, 0.15)' : '#101623',
                                      border: isSelected ? '1px solid #38bdf8' : '1px solid #1c2436',
                                      cursor: 'pointer',
                                      transition: 'all 0.15s ease'
                                    }}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={isSelected}
                                      onChange={() => {}}
                                      style={{ accentColor: '#38bdf8', cursor: 'pointer' }}
                                    />
                                    <img
                                      src={getImageUrl(p.avatar)}
                                      alt={p.gamertag}
                                      style={{ width: '26px', height: '26px', borderRadius: '50%', objectFit: 'cover' }}
                                      onError={(e) => { e.target.src = 'https://images.unsplash.com/photo-1566492031773-4f4e44671857?auto=format&fit=crop&w=100&q=80'; }}
                                    />
                                    <div style={{ overflow: 'hidden' }}>
                                      <div style={{ fontSize: '12px', fontWeight: '700', color: isSelected ? '#38bdf8' : '#e2e8f0', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                                        {p.gamertag}
                                      </div>
                                      <div style={{ fontSize: '10px', color: '#94a3b8' }}>
                                        {p.game} • {p.role || 'Joueur'}
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {/* Section 2 : Membres & Utilisateurs */}
                        {couponRecipientType !== 'players' && filteredUsers.length > 0 && (
                          <div>
                            <div style={{ fontSize: '10px', textTransform: 'uppercase', color: '#64748b', fontWeight: '800', padding: '4px 8px' }}>
                              Membres Inscrits ({filteredUsers.length})
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '6px' }}>
                              {filteredUsers.map(u => {
                                const isSelected = couponFormData.assignedUsers.includes(u._id);
                                return (
                                  <div
                                    key={u._id}
                                    onClick={() => handleToggleUserSelection(u._id)}
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '8px',
                                      padding: '6px 10px',
                                      borderRadius: '6px',
                                      background: isSelected ? 'rgba(168, 85, 247, 0.15)' : '#101623',
                                      border: isSelected ? '1px solid #c084fc' : '1px solid #1c2436',
                                      cursor: 'pointer',
                                      transition: 'all 0.15s ease'
                                    }}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={isSelected}
                                      onChange={() => {}}
                                      style={{ accentColor: '#c084fc', cursor: 'pointer' }}
                                    />
                                    <img
                                      src={getImageUrl(u.avatar)}
                                      alt={u.gamertag}
                                      style={{ width: '26px', height: '26px', borderRadius: '50%', objectFit: 'cover' }}
                                      onError={(e) => { e.target.src = 'https://images.unsplash.com/photo-1566492031773-4f4e44671857?auto=format&fit=crop&w=100&q=80'; }}
                                    />
                                    <div style={{ overflow: 'hidden' }}>
                                      <div style={{ fontSize: '12px', fontWeight: '700', color: isSelected ? '#c084fc' : '#e2e8f0', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                                        {u.gamertag}
                                      </div>
                                      <div style={{ fontSize: '10px', color: '#94a3b8', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                                        {u.email || u.role}
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {filteredRoster.length === 0 && filteredUsers.length === 0 && (
                          <div style={{ padding: '20px', textAlign: 'center', color: '#64748b', fontSize: '12px' }}>
                            Aucun joueur ou membre correspondant à la recherche.
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* AUTORISATION ADMINISTRATEUR DANS LE DASHBOARD */}
              <div 
                className="cyber-switch-container"
                style={{ padding: '14px 18px', margin: '18px 0', border: couponFormData.isActive ? '1px solid rgba(16, 185, 129, 0.4)' : '1px solid #202b3f' }}
                onClick={() => setCouponFormData({ ...couponFormData, isActive: !couponFormData.isActive })}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                  <div className={`cyber-switch-track ${couponFormData.isActive ? 'on green' : ''}`} style={{ width: '48px', height: '26px' }}>
                    <div className="cyber-switch-thumb" style={{ width: '20px', height: '20px' }} />
                  </div>
                  <div>
                    <div style={{ color: '#fff', fontSize: '13px', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Shield size={14} color={couponFormData.isActive ? '#10b981' : '#f87171'} />
                      Autorisation Administrateur
                    </div>
                    <div style={{ color: '#94a3b8', fontSize: '11px', marginTop: '2px' }}>
                      {couponFormData.isActive 
                        ? 'Ce code est approuvé par l\'admin et peut être utilisé immédiatement au panier' 
                        : 'Code désactivé / en pause. Les clients ne pourront pas l\'appliquer au paiement.'}
                    </div>
                  </div>
                </div>
                <span style={{
                  fontSize: '10px',
                  fontWeight: '800',
                  padding: '3px 10px',
                  borderRadius: '10px',
                  background: couponFormData.isActive ? 'rgba(16,185,129,0.15)' : 'rgba(239,68,68,0.15)',
                  color: couponFormData.isActive ? '#10b981' : '#f87171',
                  border: couponFormData.isActive ? '1px solid rgba(16,185,129,0.3)' : '1px solid rgba(239,68,68,0.3)'
                }}>
                  {couponFormData.isActive ? 'AUTORISÉ' : 'DÉSACTIVÉ'}
                </span>
              </div>

              {/* Boutons d'action */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' }}>
                <button
                  type="button"
                  className="dash-subtab-btn"
                  onClick={() => setShowCouponModal(false)}
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="btn-rejoindre"
                  disabled={savingCoupon}
                  style={{ padding: '8px 24px', display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  {savingCoupon ? <RefreshCw size={14} className="animate-spin" /> : <Check size={16} />}
                  {editingCoupon ? 'Enregistrer les Modifications' : 'Créer & Autoriser le Code'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ATELIER CUSTOM TESTABLE DIRECTEMENT EN MODE ADMIN */}
      <CustomizerModal
        isOpen={previewStudioModal}
        onClose={() => setPreviewStudioModal(false)}
        onOpenCart={() => {
          setPreviewStudioModal(false);
          setActiveNav('Boutique & Ventes');
          setShopSubTab('orders');
        }}
      />

    </div>
  );
};

export default AdminDashboardPage;