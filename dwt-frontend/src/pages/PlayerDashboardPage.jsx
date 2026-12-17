import React, { useState, useEffect, useRef } from 'react';
import {
  User,
  Trophy,
  ShoppingBag,
  FileText,
  LogOut,
  Bell,
  MoreHorizontal,
  Eye,
  ArrowRight,
  Star,
  RefreshCw,
  CheckCircle2,
  Calendar,
  PackageCheck,
  MessageSquare,
  Send,
  Target,
  Award,
  Crown,
  Sparkles,
  TrendingUp,
  Clock,
  Tv,
  Users,
  Check,
  ArrowLeft,
  Settings,
  Shield,
  Flame,
  CheckCheck,
  ExternalLink,
  Download,
  Gamepad2,
  Mic,
  MicOff,
  Paperclip,
  Image as ImageIcon,
  Video,
  Trash2,
  StopCircle,
  Play,
  Pause,
  X,
  Search,
  Zap,
  ShieldCheck,
  AlertTriangle,
  Edit3,
  Camera,
  Gift,
  KeyRound,
  Film
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { WolfLogo } from '../components/WolfLogo';
import { CyberToast } from '../components/CyberToast';
import SpaceLoader from '../components/SpaceLoader';
import LiveMatchModal from '../components/LiveMatchModal';
import MemberActivitiesSection from '../components/MemberActivitiesSection';
import EditPlayerProfileModal from '../components/EditPlayerProfileModal';
import PlayerGiftsShowcaseCard from '../components/PlayerGiftsShowcaseCard';
import PlayerCredentialRequestModal from '../components/PlayerCredentialRequestModal';
import PlayerPerformancesSection from '../components/PlayerPerformancesSection';
import API from '../services/api';
import { getImageUrl } from '../utils/imageUrl';
import { computeUnifiedNicknameCheck } from '../utils/nicknamePolicy';
import {
  getGameStatLabels,
  getGameScoringConfig,
  getScoreFormConfig,
  hasMatchOpponent,
  formatMatchTitle,
  hasMatchScore,
  formatMatchScore
} from '../utils/gameStatsLabels';
import '../styles/wolfpack.css';

const PlayerDashboardPage = ({ onBackToSite, onGoToAdmin, onLogout, initialTab = 'Mon Profil' }) => {
  const { user, logout, updateUser } = useAuth();
  const [activeNav, setActiveNav] = useState(initialTab || 'Mon Profil');
  const [loading, setLoading] = useState(true);
  const [initialLoaded, setInitialLoaded] = useState(false);
  const [uploadingQuickAvatar, setUploadingQuickAvatar] = useState(false);
  const quickAvatarInputRef = useRef(null);
  const [toastMessage, setToastMessage] = useState(null);
  const [selectedLiveMatch, setSelectedLiveMatch] = useState(null);

  // Données réelles
  const [myOrders, setMyOrders] = useState([]);
  const [matches, setMatches] = useState([]);
  const [newsList, setNewsList] = useState([]);
  const [readNewsIds, setReadNewsIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('dwt_read_news') || '[]');
    } catch {
      return [];
    }
  });

  // Wolf Pack & Gamification Data
  const [wolfProfile, setWolfProfile] = useState(null);
  const [myPredictions, setMyPredictions] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [missionsData, setMissionsData] = useState(null);
  const [activitiesData, setActivitiesData] = useState(null);
  const [publishedGifts, setPublishedGifts] = useState([]);
  const [giftRankings, setGiftRankings] = useState(null);
  const [predictionInputs, setPredictionInputs] = useState({});
  const [submittingPred, setSubmittingPred] = useState({});
  const [rosterPlayers, setRosterPlayers] = useState([]);

  // Modal d'édition de profil et securite identifiants
  const [showEditProfileModal, setShowEditProfileModal] = useState(false);
  const [showCredentialModal, setShowCredentialModal] = useState(false);
  const [targetPerfMatchId, setTargetPerfMatchId] = useState(null);

  // Messagerie Joueur & Coéquipiers
  const [chatConversations, setChatConversations] = useState([]);
  const [activeContact, setActiveContact] = useState(null);
  const [chatContactSearch, setChatContactSearch] = useState('');
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);
  const playerChatScrollRef = useRef(null);

  // Média & Message Vocal (Joueur)
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [selectedFile, setSelectedFile] = useState(null);
  const [filePreview, setFilePreview] = useState(null);
  const [fileType, setFileType] = useState(null); // 'image' | 'video'
  const fileInputRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recordingTimerRef = useRef(null);

  // Notifications Joueur
  const [notifications, setNotifications] = useState([]);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [showNotifPopup, setShowNotifPopup] = useState(false);
  const notifRef = useRef(null);

  // Filtres et RSVP pour Matchs & Scrims Joueur
  const [playerMatchFilter, setPlayerMatchFilter] = useState('my-game');
  const [scrimAttendance, setScrimAttendance] = useState({});
  const [moderationStatus, setModerationStatus] = useState({
    rules: [],
    warnings: [],
    sanctionState: null
  });

  const isPlayerMatchBanned = Boolean(
    moderationStatus?.sanctionState?.isMatchBanned ||
    moderationStatus?.sanctionState?.isSpaceSuspended ||
    moderationStatus?.sanctionState?.isExpelled
  );

  const handleRsvpMatch = async (matchId, status) => {
    try {
      const res = await API.post(`/matches/${matchId}/rsvp`, {
        status,
        gamertag: user?.gamertag
      });
      showToast(res.data?.message || 'Statut de présence mis à jour', status === 'confirmed' ? 'success' : 'info');
      setMatches((prev) =>
        prev.map((m) =>
          m._id === matchId
            ? (res.data?.match || {
                ...m,
                confirmedPlayers: res.data.confirmedPlayers || [],
                invitedPlayers: res.data.invitedPlayers || m.invitedPlayers
              })
            : m
        )
      );
      API.get('/notifications')
        .then((nRes) => {
          if (nRes.data?.success) {
            setNotifications(nRes.data.notifications || []);
            setUnreadNotifCount(nRes.data.unreadCount || 0);
          }
        })
        .catch(() => {});
      refreshMissionsAndActivities();
    } catch (err) {
      showToast(err.response?.data?.message || 'Erreur lors de la mise à jour de présence', 'error');
    }
  };

  const handleToggleScrimAttendance = (scrimId, status) => {
    if (status === 'confirmed' && isPlayerMatchBanned) {
      showToast(
        `${moderationStatus?.sanctionState?.sanctionLabel || 'Suspension matchs active'} : participation interdite meme aux matchs amicaux / scrims.`,
        'error'
      );
      return;
    }
    setScrimAttendance((prev) => ({
      ...prev,
      [scrimId]: status
    }));
    showToast(status === 'confirmed' ? 'Présence au scrim confirmée' : 'Absence au scrim signalée', 'info');
  };

  // Toast feedback helper
  const showToast = (text, type = 'success', duration = 4000) => {
    setToastMessage({ id: Date.now(), text, type, duration });
  };

  // Chargement réel depuis l'API MongoDB
  const fetchPlayerData = async () => {
    setLoading(true);
    try {
      const [
        ordersRes,
        matchesRes,
        newsRes,
        convsRes,
        playersRes,
        leaderRes,
        missionsRes,
        activitiesRes,
        giftsRes,
        giftRankingsRes,
        profileRes,
        myPredRes,
        notifRes
      ] = await Promise.all([
        API.get('/orders/my-orders').catch(() => ({ data: { orders: [] } })),
        API.get('/matches').catch(() => ({ data: { matches: [] } })),
        API.get('/news').catch(() => ({ data: { articles: [] } })),
        API.get('/messages/conversations').catch(() => ({ data: { conversations: [] } })),
        API.get('/players').catch(() => ({ data: { players: [] } })),
        API.get('/predictions/leaderboard').catch(() => ({ data: { leaderboard: [] } })),
        API.get('/missions/weekly').catch(() => ({ data: null })),
        API.get('/missions/activities').catch(() => ({ data: null })),
        API.get('/gifts').catch(() => ({ data: { gifts: [] } })),
        API.get('/gifts/rankings').catch(() => ({ data: null })),
        API.get('/wolfpack/profile').catch(() => ({ data: null })),
        API.get('/predictions/my').catch(() => ({ data: { predictions: [] } })),
        API.get('/notifications').catch(() => ({ data: { notifications: [], unreadCount: 0 } }))
      ]);

      setMyOrders(ordersRes.data?.orders || []);
      setMatches(matchesRes.data?.matches || []);
      setNewsList(newsRes.data?.articles || []);
      setRosterPlayers(playersRes.data?.players || []);
      setLeaderboard(leaderRes.data?.leaderboard || []);
      setMissionsData(missionsRes.data || null);
      setActivitiesData(activitiesRes.data || null);
      setPublishedGifts(giftsRes.data?.gifts || []);
      setGiftRankings(giftRankingsRes.data?.success ? giftRankingsRes.data : null);
      if (profileRes.data?.profile) setWolfProfile(profileRes.data.profile);
      setMyPredictions(myPredRes.data?.predictions || []);
      setNotifications(notifRes.data?.notifications || []);
      setUnreadNotifCount(notifRes.data?.unreadCount || 0);

      API.get('/moderation/my-status')
        .then((modRes) => {
          if (modRes?.data?.success) {
            setModerationStatus({
              rules: modRes.data.rules || [],
              warnings: modRes.data.warnings || [],
              sanctionState: modRes.data.sanctionState || null
            });
          }
        })
        .catch(() => {});

      // Initialiser les choix de pronostics par défaut
      const matchesList = matchesRes.data?.matches || [];
      const initPred = {};
      matchesList.filter((m) => m.status === 'upcoming').forEach((m) => {
        initPred[m._id] = {
          predictedWinner: 'DWT',
          scoreDWT: 2,
          scoreOpponent: 1,
          predictedMVP: playersRes.data?.players?.[0]?.gamertag || 'ShadowFang'
        };
      });
      setPredictionInputs(initPred);

      const convs = convsRes.data?.conversations || [];
      setChatConversations(convs);
      if (convs.length > 0) {
        setActiveContact((prev) => {
          if (prev) {
            const found = convs.find(c => c.user._id === prev._id);
            return found ? found.user : prev;
          }
          return convs[0].user;
        });
      }
    } catch (err) {
      console.error('Erreur lors du chargement des données joueur:', err);
    } finally {
      setLoading(false);
      setInitialLoaded(true);
    }
  };

  useEffect(() => {
    fetchPlayerData();
  }, [user]);

  const refreshMissionsAndActivities = async () => {
    try {
      const [missRes, actRes, profRes, giftsRes, gRankRes] = await Promise.all([
        API.get('/missions/weekly').catch(() => null),
        API.get('/missions/activities').catch(() => null),
        API.get('/wolfpack/profile').catch(() => null),
        API.get('/gifts').catch(() => null),
        API.get('/gifts/rankings').catch(() => null)
      ]);
      if (missRes?.data) setMissionsData(missRes.data);
      if (actRes?.data) setActivitiesData(actRes.data);
      if (profRes?.data?.profile) setWolfProfile(profRes.data.profile);
      if (giftsRes?.data?.gifts) setPublishedGifts(giftsRes.data.gifts);
      if (gRankRes?.data?.success) setGiftRankings(gRankRes.data);
    } catch (err) {
      // Ignore refresh failure
    }
  };

  useEffect(() => {
    const onMatchesUpdated = () => {
      fetchPlayerData();
    };
    const onMissionsUpdated = () => {
      refreshMissionsAndActivities();
    };
    const onGiftsUpdated = () => {
      refreshMissionsAndActivities();
    };
    window.addEventListener('dwt_matches_updated', onMatchesUpdated);
    window.addEventListener('dwt_missions_updated', onMissionsUpdated);
    window.addEventListener('dwt_gifts_updated', onGiftsUpdated);
    return () => {
      window.removeEventListener('dwt_matches_updated', onMatchesUpdated);
      window.removeEventListener('dwt_missions_updated', onMissionsUpdated);
      window.removeEventListener('dwt_gifts_updated', onGiftsUpdated);
    };
  }, []);

  // Synchroniser onglet initial si fourni
  useEffect(() => {
    if (initialTab) setActiveNav(initialTab);
  }, [initialTab]);

  // Polling de chat messages avec contact sélectionné
  useEffect(() => {
    if (!activeContact?._id) return;
    const fetchChat = async () => {
      try {
        const res = await API.get(`/messages/conversation/${activeContact._id}`);
        if (res.data?.success) {
          setChatMessages(res.data.messages || []);
        }
      } catch (err) {
        console.error('Erreur chat messages:', err);
      }
    };
    fetchChat();
    const interval = setInterval(fetchChat, 4000);
    return () => clearInterval(interval);
  }, [activeContact?._id]);

  // Polling doux de la liste des conversations (toutes les 10s)
  useEffect(() => {
    if (!user?._id) return;
    const fetchConvs = async () => {
      try {
        const res = await API.get('/messages/conversations');
        if (res.data?.success) {
          setChatConversations(res.data.conversations || []);
        }
      } catch (err) {
        // Ignorer
      }
    };
    const interval = setInterval(fetchConvs, 10000);
    return () => clearInterval(interval);
  }, [user?._id]);

  useEffect(() => {
    if (playerChatScrollRef.current) {
      playerChatScrollRef.current.scrollTop = playerChatScrollRef.current.scrollHeight;
    }
  }, [chatMessages]);

  // Sélectionner un contact et marquer ses messages comme lus
  const handleSelectContact = async (contactUser) => {
    setActiveContact(contactUser);
    try {
      await API.put(`/messages/read/${contactUser._id}`);
      setChatConversations((prev) =>
        prev.map((c) =>
          c.user._id === contactUser._id ? { ...c, unreadCount: 0 } : c
        )
      );
    } catch (err) {
      // Ignorer
    }
  };

  // Démarrer l'enregistrement vocal
  const handleStartVoiceRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : 'audio/ogg';
      const recorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      recorder.start(200);
      setIsRecording(true);
      setRecordingDuration(0);

      recordingTimerRef.current = setInterval(() => {
        setRecordingDuration((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      console.error('Erreur micro :', err);
      showToast('Impossible d\'accéder au microphone. Veuillez autoriser l\'accès dans votre navigateur.', 'error');
    }
  };

  // Annuler l'enregistrement vocal
  const handleCancelVoiceRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current.stream.getTracks().forEach((t) => t.stop());
    }
    clearInterval(recordingTimerRef.current);
    setIsRecording(false);
    setRecordingDuration(0);
    audioChunksRef.current = [];
  };

  // Terminer et envoyer le message vocal
  const handleFinishAndSendVoice = () => {
    if (!mediaRecorderRef.current || mediaRecorderRef.current.state === 'inactive') return;
    clearInterval(recordingTimerRef.current);
    const duration = recordingDuration;

    mediaRecorderRef.current.onstop = async () => {
      try {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        audioChunksRef.current = [];
        mediaRecorderRef.current.stream.getTracks().forEach((t) => t.stop());
        setIsRecording(false);
        setRecordingDuration(0);

        if (duration < 1) {
          showToast('Message vocal trop court', 'warning');
          return;
        }

        if (!activeContact?._id) {
          showToast('Veuillez sélectionner un destinataire', 'warning');
          return;
        }

        setSendingMsg(true);
        const formData = new FormData();
        formData.append('file', audioBlob, `vocal-${Date.now()}.webm`);

        const uploadRes = await API.post('/upload', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });

        if (uploadRes.data?.success) {
          const fileUrl = uploadRes.data.fileUrl || uploadRes.data.url;
          const msgRes = await API.post('/messages', {
            receiverId: activeContact._id,
            content: '',
            mediaUrl: fileUrl,
            mediaType: 'audio',
            mediaDuration: duration
          });

          if (msgRes.data?.success) {
            setChatMessages((prev) => [...prev, msgRes.data.message]);
            API.get('/messages/conversations').then((res) => {
              if (res.data?.success) setChatConversations(res.data.conversations || []);
            });
          }
        }
      } catch (err) {
        showToast(err.response?.data?.message || 'Erreur lors de l\'envoi du vocal', 'error');
      } finally {
        setSendingMsg(false);
      }
    };

    mediaRecorderRef.current.stop();
  };

  // Sélection de photo ou vidéo
  const handleFileSelect = (e) => {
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

    setSelectedFile(file);
    setFileType(isVid ? 'video' : 'image');
    setFilePreview(URL.createObjectURL(file));
  };

  const handleClearSelectedFile = () => {
    if (filePreview) URL.revokeObjectURL(filePreview);
    setSelectedFile(null);
    setFilePreview(null);
    setFileType(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Envoyer un message (texte et/ou photo/vidéo)
  const handleSendPlayerMessage = async (e) => {
    e.preventDefault();
    if ((!chatInput.trim() && !selectedFile) || sendingMsg) return;
    if (!activeContact?._id) {
      showToast('Veuillez sélectionner un destinataire', 'warning');
      return;
    }

    setSendingMsg(true);
    try {
      let mediaUrl = '';
      let mediaType = 'text';

      if (selectedFile) {
        const formData = new FormData();
        formData.append('file', selectedFile);
        const uploadRes = await API.post('/upload', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });

        if (uploadRes.data?.success) {
          mediaUrl = uploadRes.data.fileUrl || uploadRes.data.url;
          mediaType = fileType || 'image';
        }
      }

      const res = await API.post('/messages', {
        receiverId: activeContact._id,
        content: chatInput.trim(),
        mediaUrl,
        mediaType
      });

      if (res.data?.success) {
        setChatMessages((prev) => [...prev, res.data.message]);
        setChatInput('');
        handleClearSelectedFile();
        API.get('/messages/conversations').then((cRes) => {
          if (cRes.data?.success) setChatConversations(cRes.data.conversations || []);
        });
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Erreur lors de l\'envoi du message', 'error');
    } finally {
      setSendingMsg(false);
    }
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

  // Polling doux des notifications en arrière-plan
  useEffect(() => {
    if (!user?._id) return;
    const pollNotifs = async () => {
      try {
        const res = await API.get('/notifications');
        if (res.data?.success) {
          setNotifications(res.data.notifications || []);
          setUnreadNotifCount(res.data.unreadCount || 0);
          if ((res.data.notifications || []).some((n) => n.type === 'gift_announcement' && !n.isRead)) {
            API.get('/gifts').then((gRes) => {
              if (gRes.data?.gifts) setPublishedGifts(gRes.data.gifts);
            }).catch(() => {});
          }
        }
      } catch (_) {}
    };
    const interval = setInterval(pollNotifs, 8000);
    return () => clearInterval(interval);
  }, [user]);

  // Marquer une notification comme lue et naviguer vers la section appropriée
  const handleMarkNotifRead = async (notifId, notif) => {
    try {
      await API.put(`/notifications/${notifId}/read`);
      setNotifications((prev) =>
        prev.map((n) => (n._id === notifId ? { ...n, isRead: true } : n))
      );
      setUnreadNotifCount((prev) => Math.max(0, prev - 1));

      // Navigation contextuelle
      if (notif.type === 'player_performance' || notif.metadata?.performanceId) {
        if (notif.metadata?.matchId) setTargetPerfMatchId(notif.metadata.matchId);
        setActiveNav('Mes Performances');
      } else if (notif.type === 'disciplinary_warning' || notif.metadata?.warningId) {
        setActiveNav('Kit Joueur & Charte');
      } else if (notif.type === 'credential_change' || notif.metadata?.credentialRequestId) {
        setActiveNav('Mon Profil');
        setShowCredentialModal(true);
      } else if (notif.type === 'gift_announcement' || notif.metadata?.giftId) {
        setActiveNav('Classement');
      } else if (notif.type === 'match_invite' || notif.type === 'match_update') {
        setActiveNav('Mes Matchs');
      } else if (notif.type === 'message' || notif.title?.includes('Message') || notif.title?.includes('Staff')) {
        setActiveNav('Messagerie Staff');
      } else if (notif.type === 'order' || notif.title?.includes('Commande')) {
        setActiveNav('Ma Boutique');
      } else if (notif.type === 'mission' || notif.title?.includes('Quête') || notif.title?.includes('Mission')) {
        setActiveNav('Quêtes');
      } else if (notif.title?.includes('Match') || notif.title?.includes('Prono')) {
        setActiveNav('Mes Matchs');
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
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadNotifCount(0);
      showToast('Toutes tes notifications ont été marquées comme lues ! ✓', 'success');
    } catch (err) {
      console.error('Erreur lecture notifications :', err);
    }
  };

  const handleMarkAsRead = (id) => {
    const updated = [...readNewsIds, id];
    setReadNewsIds(updated);
    localStorage.setItem('dwt_read_news', JSON.stringify(updated));
  };

  const handleLogout = () => {
    if (onLogout) {
      onLogout();
    } else {
      logout();
      if (onBackToSite) onBackToSite();
      else window.location.href = '/';
    }
  };

  const handleJoinMatch = (match) => {
    setSelectedLiveMatch(match);
  };

  const handleProfileSaved = (updatedUser) => {
    if (updatedUser) {
      updateUser(updatedUser);
      if (updatedUser.avatar && updatedUser.gamertag) {
        const tagLower = updatedUser.gamertag.trim().toLowerCase();
        setRosterPlayers((prev) =>
          prev.map((p) =>
            (p.gamertag || '').trim().toLowerCase() === tagLower
              ? { ...p, avatar: updatedUser.avatar }
              : p
          )
        );
      }
    }
    refreshMissionsAndActivities();
  };

  const handleQuickAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast('Veuillez sélectionner un fichier image valide (JPG, PNG, WEBP...).', 'error');
      e.target.value = '';
      return;
    }

    setUploadingQuickAvatar(true);
    try {
      const formBody = new FormData();
      formBody.append('file', file);
      const upRes = await API.post('/upload', formBody, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      const uploadedPath = upRes.data?.fileUrl || upRes.data?.filePath || upRes.data?.url;
      if (!uploadedPath) {
        throw new Error('Chemin de la photo introuvable après téléversement.');
      }

      const saveRes = await API.put('/auth/avatar', { avatar: uploadedPath });
      if (saveRes.data?.success && saveRes.data?.user) {
        updateUser(saveRes.data.user);
        const tagLower = String(saveRes.data.user.gamertag || user?.gamertag || '').trim().toLowerCase();
        if (tagLower) {
          setRosterPlayers((prev) =>
            prev.map((p) =>
              (p.gamertag || '').trim().toLowerCase() === tagLower
                ? { ...p, avatar: uploadedPath }
                : p
            )
          );
        }
        showToast('Votre photo de profil a été modifiée avec succès.', 'success');
      }
    } catch (err) {
      showToast(
        err.response?.data?.message || err.message || 'Erreur lors de la modification de votre photo de profil.',
        'error'
      );
    } finally {
      setUploadingQuickAvatar(false);
      e.target.value = '';
    }
  };

  // Enregistrer un pronostic
  const handleSavePrediction = async (matchId) => {
    if (!user) {
      showToast('Veuillez vous connecter pour faire un pronostic', 'error');
      return;
    }

    const input = predictionInputs[matchId] || {
      predictedWinner: 'DWT',
      scoreDWT: 2,
      scoreOpponent: 1,
      predictedMVP: 'ShadowFang'
    };

    setSubmittingPred((prev) => ({ ...prev, [matchId]: true }));
    try {
      const res = await API.post('/predictions', {
        matchId,
        predictedWinner: input.predictedWinner,
        predictedScore: {
          scoreDWT: Number(input.scoreDWT),
          scoreOpponent: Number(input.scoreOpponent)
        },
        predictedMVP: input.predictedMVP
      });

      if (res.data?.success) {
        showToast(res.data.message || 'Pronostic enregistré avec succès ! ');
        const [myPredRes, missRes, profRes] = await Promise.all([
          API.get('/predictions/my'),
          API.get('/missions/weekly'),
          API.get('/wolfpack/profile').catch(() => null)
        ]);
        if (myPredRes.data?.predictions) setMyPredictions(myPredRes.data.predictions);
        if (missRes.data) setMissionsData(missRes.data);
        if (profRes?.data?.profile) setWolfProfile(profRes.data.profile);
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Erreur enregistrement pronostic', 'error');
    } finally {
      setSubmittingPred((prev) => ({ ...prev, [matchId]: false }));
    }
  };

  // Compléter une mission UNIQUEMENT après vérification réelle de l'action côté serveur
  const handleCompleteMission = async (missionObj) => {
    const { code, actionType, isEligibleToClaim, requirementHint } = missionObj;

    if (!isEligibleToClaim) {
      if (actionType === 'predict_match') {
        setActiveNav('Pronostics');
      } else if (actionType === 'vote_mvp') {
        const liveM = matches.find((m) => m.status === 'live') || myPlayedFinishedMatches[0];
        if (liveM) {
          handleJoinMatch(liveM);
        } else {
          setActiveNav('Mes Matchs');
        }
      } else if (actionType === 'watch_video') {
        const videoMatch = matches.find((m) => m.vodUrl || m.streamUrl || (Array.isArray(m.highlights) && m.highlights.length > 0));
        if (videoMatch) {
          handleJoinMatch(videoMatch);
        } else if (onBackToSite) {
          onBackToSite();
          setTimeout(() => {
            document.querySelector('#media-videos, #media')?.scrollIntoView({ behavior: 'smooth' });
          }, 200);
        }
      } else if (actionType === 'community_challenge') {
        const nickAudit = computeUnifiedNicknameCheck(user || {});
        if (!nickAudit.discordMatched) {
          setShowEditProfileModal(true);
        } else {
          setActiveNav('Activités & Défis');
        }
      } else if (actionType === 'visit_shop') {
        if (onBackToSite) {
          onBackToSite();
          setTimeout(() => {
            document.querySelector('#custom-gear, #shop')?.scrollIntoView({ behavior: 'smooth' });
          }, 200);
        } else {
          setActiveNav('Ma Boutique');
        }
      }
      showToast(requirementHint || 'Effectuez d abord l action requise avant de réclamer cette quête.', 'error', 5000);
      return;
    }

    try {
      const res = await API.post(`/missions/${code}/complete`);
      if (res.data?.success) {
        showToast(res.data.message || 'Quête validée et récompensée !');
        await refreshMissionsAndActivities();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Action requise non vérifiée pour cette quête', 'error');
      await refreshMissionsAndActivities();
    }
  };

  // Réclamer bonus hebdo
  const handleClaimWeeklyBonus = async () => {
    try {
      const res = await API.post('/missions/claim-bonus');
      if (res.data?.success) {
        showToast(res.data.message || 'Bonus Alpha réclamé avec succès ! ');
        const [missRes, profRes] = await Promise.all([
          API.get('/missions/weekly'),
          API.get('/wolfpack/profile').catch(() => null)
        ]);
        if (missRes.data) setMissionsData(missRes.data);
        if (profRes?.data?.profile) setWolfProfile(profRes.data.profile);
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Conditions non remplies pour ce bonus', 'error');
    }
  };

  // Équiper un cadre
  const handleEquipFrame = async (frameId) => {
    try {
      const res = await API.put('/wolfpack/frame', { frameId });
      if (res.data?.success) {
        showToast(res.data.message || 'Nouveau cadre équipé !');
        setWolfProfile((prev) => (prev ? { ...prev, avatarFrame: frameId } : prev));
        if (updateUser) updateUser({ ...user, avatarFrame: frameId });
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Impossible d\'équiper ce cadre', 'error');
    }
  };

  // Vote MVP
  const handleVoteMvp = async (matchId, playerName) => {
    try {
      const res = await API.post('/wolfpack/vote-mvp', { matchId, playerName });
      if (res.data?.success) {
        showToast(res.data.message || `Vote enregistré pour ${playerName} !`);
        const [missRes, profRes] = await Promise.all([
          API.get('/missions/weekly'),
          API.get('/wolfpack/profile').catch(() => null)
        ]);
        if (missRes.data) setMissionsData(missRes.data);
        if (profRes?.data?.profile) setWolfProfile(profRes.data.profile);
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Erreur lors du vote', 'error');
    }
  };

  const upcomingMatch = matches.find((m) => m.status === 'live') || matches.find((m) => m.status === 'upcoming') || matches[0];
  const upcomingMatchesList = matches.filter((m) => m.status === 'upcoming');
  const latestOrderItem = myOrders[0]?.orderItems?.[0];

  const currentRankName = wolfProfile?.rank?.currentRank || user?.wolfRank || 'Cub';
  const currentFrame = wolfProfile?.avatarFrame || user?.avatarFrame || 'default';
  const xp = wolfProfile?.wolfXP || user?.wolfXP || 150;
  const points = wolfProfile?.wolfPoints || user?.wolfPoints || 150;
  const progressPercent = wolfProfile?.rank?.progressPercent ?? 30;
  const nextRank = wolfProfile?.rank?.nextRank || 'Scout';
  const xpForNext = wolfProfile?.rank?.xpForNext || 150;

  const myRosterPlayer = rosterPlayers.find(
    (p) => (p.gamertag || '').toLowerCase() === (user?.gamertag || '').toLowerCase()
  );
  const myGame = myRosterPlayer?.game || user?.favoriteGame || 'Valorant';
  const myTeammates = rosterPlayers.filter(
    (p) => (p.game || '').toLowerCase() === myGame.toLowerCase()
  );

  const myGamertagLower = (user?.gamertag || myRosterPlayer?.gamertag || user?.name || '').trim().toLowerCase();
  const getMyStatInMatch = (matchObj) => {
    if (!myGamertagLower || !Array.isArray(matchObj?.analysis?.playerStats)) return null;
    return matchObj.analysis.playerStats.find(
      (p) => p.team === 'DWT' && p.gamertag?.trim().toLowerCase() === myGamertagLower
    ) || null;
  };
  const didPlayerPlayMatch = (matchObj) => {
    if (!myGamertagLower) return false;
    const inConfirmed = (matchObj?.confirmedPlayers || []).some(
      (g) => g?.trim().toLowerCase() === myGamertagLower
    );
    return inConfirmed || Boolean(getMyStatInMatch(matchObj));
  };
  const myPlayedFinishedMatches = matches.filter(
    (m) => m.status === 'finished' && didPlayerPlayMatch(m)
  );

  const findMyInviteInMatch = (matchObj) => {
    const invites = matchObj?.invitedPlayers;
    if (!Array.isArray(invites) || invites.length === 0) return null;
    const uid = user?._id ? String(user._id) : '';
    const uEmail = (user?.email || '').trim().toLowerCase();
    return invites.find((inv) => {
      if (uid && inv.userId && String(inv.userId) === uid) return true;
      const t = (inv.gamertag || '').trim().toLowerCase();
      if (myGamertagLower && t === myGamertagLower) return true;
      if (uEmail && (inv.email || '').trim().toLowerCase() === uEmail) return true;
      return false;
    }) || null;
  };

  const myInvitedMatches = matches.filter(
    (m) => m.status !== 'finished' && m.status !== 'cancelled' && Boolean(findMyInviteInMatch(m))
  );
  const myPendingInvites = myInvitedMatches.filter(
    (m) => findMyInviteInMatch(m)?.status === 'pending'
  );

  const totalUnreadMessages = chatConversations.reduce((acc, c) => acc + (c.unreadCount || 0), 0);

  const sidebarLinks = [
    { label: 'Mon Profil', icon: <User size={18} /> },
    { label: 'Mon Équipe', icon: <Users size={18} /> },
    { label: 'Planning & Scrims', icon: <Clock size={18} /> },
    { label: 'Mes Matchs', icon: <Calendar size={18} /> },
    { label: 'Mes Performances', icon: <Film size={18} /> },
    { label: 'Kit Joueur & Charte', icon: <Shield size={18} /> },
    { label: 'Messagerie & Équipe', icon: <MessageSquare size={18} /> },
    { label: 'Pronostics', icon: <Target size={18} /> },
    { label: 'Classement', icon: <Trophy size={18} /> },
    { label: 'Quêtes', icon: <Award size={18} /> },
    { label: 'Activités & Défis', icon: <Zap size={18} /> },
    { label: 'Ma Boutique', icon: <ShoppingBag size={18} /> },
    { label: 'Actualités', icon: <FileText size={18} /> },
  ];

  if (loading && !initialLoaded) {
    return (
      <SpaceLoader
        space="player"
        title="Chargement de votre Espace Joueur"
        subtitle="Synchronisation de votre profil, convocations, quêtes, classement et performances..."
      />
    );
  }

  return (
    <div className="dashboard-page-bg" style={{ minHeight: '100vh', padding: '24px 20px 80px' }}>
      {/* Cyber Design System Toast Notification */}
      <CyberToast toast={toastMessage} onClose={() => setToastMessage(null)} />

      {/* Top Bar with Brand & Back Button */}
      <div
        style={{
          maxWidth: '1320px',
          margin: '0 auto 28px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '14px',
          paddingBottom: '16px',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <button
            type="button"
            className="bnav-player"
            onClick={() => {
              if (onBackToSite) onBackToSite();
              else window.location.href = '/';
            }}
            title="Revenir au site public officiel"
          >
            <ArrowLeft size={15} />
            <span>Retour au Site Public</span>
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <WolfLogo size={24} />
            <span style={{ fontFamily: '"Orbitron", sans-serif', fontWeight: '900', fontSize: '15px', color: '#fff', letterSpacing: '1px' }}>
              DARK WOLF TEAM • ESPACE JOUEUR & MEUTE
            </span>
          </div>
        </div>

        {/* User Badges in Top Bar */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span className={`rank-pill ${currentRankName}`}>
            {currentRankName === 'Cub' && ' Cub'}
            {currentRankName === 'Scout' && ' Scout'}
            {currentRankName === 'Hunter' && ' Hunter'}
            {currentRankName === 'Alpha' && ' Alpha'}
          </span>

          <span
            style={{
              fontFamily: '"Orbitron", monospace',
              fontSize: '12px',
              fontWeight: '800',
              color: '#38bdf8',
              background: 'rgba(56, 189, 248, 0.12)',
              border: '1px solid rgba(56, 189, 248, 0.3)',
              padding: '6px 14px',
              borderRadius: '4px',
              letterSpacing: '0.05em'
            }}
          >
            {points} POINTS WOLF
          </span>

          {/* Bouton Retour au Site */}
          <button
            type="button"
            className="bnav-player"
            onClick={onBackToSite ? onBackToSite : () => window.location.href = '/'}
            title="Revenir au site principal"
            style={{ padding: '6px 12px', fontSize: '11px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <ExternalLink size={13} />
            <span>Voir le Site</span>
          </button>

          {/* Bouton Déconnexion Joueur */}
          <button
            type="button"
            className="bnav-player"
            onClick={handleLogout}
            title="Se déconnecter de votre compte joueur"
            style={{
              padding: '6px 12px',
              fontSize: '11px',
              cursor: 'pointer',
              color: '#ef4444',
              borderColor: 'rgba(239, 68, 68, 0.4)',
              background: 'rgba(239, 68, 68, 0.1)',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <LogOut size={13} />
            <span>Déconnexion</span>
          </button>
        </div>
      </div>

      {/* Main Dashboard Layout Container */}
      <div className="dashboard-layout-container">
        {/* Left Sidebar */}
        <aside className="dash-sidebar">
          {sidebarLinks.map((item) => (
            <button
              key={item.label}
              className={`dash-nav-item ${activeNav === item.label ? 'active' : ''}`}
              onClick={() => setActiveNav(item.label)}
            >
              {item.icon}
              <span>{item.label}</span>
              {item.label === 'Mes Matchs' && myPendingInvites.length > 0 && (
                <span style={{ marginLeft: 'auto', background: '#22c55e', color: '#05070c', fontSize: '10px', padding: '1px 6px', borderRadius: '10px', fontWeight: '900' }}>
                  {myPendingInvites.length}
                </span>
              )}
              {item.label === 'Mes Performances' && myPlayedFinishedMatches.length > 0 && (
                <span style={{ marginLeft: 'auto', background: '#38bdf8', color: '#05070c', fontSize: '10px', padding: '1px 6px', borderRadius: '10px', fontWeight: '900' }}>
                  {myPlayedFinishedMatches.length}
                </span>
              )}
              {item.label === 'Classement' && publishedGifts.length > 0 && (
                <span style={{ marginLeft: 'auto', background: '#f59e0b', color: '#05070c', fontSize: '10px', padding: '1px 6px', borderRadius: '10px', fontWeight: '900' }}>
                  {publishedGifts.length}
                </span>
              )}
              {item.label === 'Quêtes' && missionsData && missionsData.completedCount < missionsData.totalMissions && (
                <span style={{ marginLeft: 'auto', background: '#e60000', color: '#fff', fontSize: '10px', padding: '1px 6px', borderRadius: '10px', fontWeight: '800' }}>
                  {missionsData.totalMissions - missionsData.completedCount}
                </span>
              )}
              {item.label === 'Activités & Défis' && activitiesData && !activitiesData.checkedInToday && (
                <span style={{ marginLeft: 'auto', background: '#f59e0b', color: '#000', fontSize: '10px', padding: '1px 6px', borderRadius: '10px', fontWeight: '800' }}>
                  1
                </span>
              )}
              {item.label === 'Messagerie & Équipe' && totalUnreadMessages > 0 && (
                <span style={{ marginLeft: 'auto', background: '#e60000', color: '#fff', fontSize: '10px', padding: '1px 6px', borderRadius: '10px', fontWeight: '800' }}>
                  {totalUnreadMessages}
                </span>
              )}
            </button>
          ))}

          <button
            className="dash-nav-item"
            onClick={handleLogout}
            style={{ marginTop: '16px', color: '#64748b' }}
          >
            <LogOut size={18} />
            <span>Déconnexion</span>
          </button>
        </aside>

        {/* Right Main Pane */}
        <main className="dash-main-pane">
          {loading && initialLoaded && <SpaceLoader space="player" mode="banner" />}

          {/* Header Title Row avec Système de Notifications */}
          <div className="dash-title-row" style={{ position: 'relative' }}>
            <h1 className="dash-page-title">
              ESPACE <span className="red-glow-txt">JOUEUR & MEUTE</span>
            </h1>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <button
                type="button"
                onClick={fetchPlayerData}
                disabled={loading}
                className="bnav-player"
                title="Rafraîchir les données de votre espace"
                style={{ padding: '7px 12px', fontSize: '11.5px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
                <span>{loading ? 'Chargement...' : 'Actualiser'}</span>
              </button>

            <div style={{ position: 'relative' }} ref={notifRef}>
              <div
                className="dash-bell-notify"
                title="Notifications"
                onClick={() => setShowNotifPopup(!showNotifPopup)}
                style={{ cursor: 'pointer' }}
              >
                <Bell size={18} />
                {unreadNotifCount > 0 ? (
                  <span className="dash-bell-badge">{unreadNotifCount}</span>
                ) : (
                  (newsList.length - readNewsIds.length > 0) && <span className="dash-bell-dot"></span>
                )}
              </div>

              {/* Popup des Notifications Joueur */}
              {showNotifPopup && (
                <div className="notif-popup">
                  <div className="notif-header">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <WolfLogo size={18} />
                      <span style={{ fontWeight: '800', fontSize: '14px', color: '#fff' }}>
                        Notifications ({notifications.length})
                      </span>
                    </div>
                    {unreadNotifCount > 0 && (
                      <button
                        onClick={handleMarkAllNotifsRead}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--red-primary)',
                          fontSize: '12px',
                          fontWeight: '800',
                          cursor: 'pointer'
                        }}
                      >
                        Tout marquer lu ✓
                      </button>
                    )}
                  </div>

                  <div className="notif-list wp-scrollbar">
                    {notifications.length === 0 ? (
                      <div className="dash-empty-state" style={{ padding: '30px 20px' }}>
                        <WolfLogo size={32} />
                        <div style={{ marginTop: '10px', fontWeight: '700', color: '#fff', fontSize: '13px' }}>
                          Aucune notification pour le moment
                        </div>
                        <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                          Tu es parfaitement à jour sur tes alertes et actualités ! 
                        </div>
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n._id}
                          className={`notif-item ${!n.isRead ? 'unread' : ''}`}
                          onClick={() => handleMarkNotifRead(n._id, n)}
                          title="Cliquer pour voir et marquer comme lu"
                        >
                          <div style={{ marginTop: '2px', flexShrink: 0 }}>
                            {n.type === 'player_performance' ? (
                              <Film size={18} color="#38bdf8" />
                            ) : n.type === 'disciplinary_warning' ? (
                              <AlertTriangle size={18} color="#ef4444" />
                            ) : n.type === 'credential_change' ? (
                              <KeyRound size={18} color="#38bdf8" />
                            ) : n.type === 'gift_announcement' ? (
                              <Gift size={18} color="#f59e0b" />
                            ) : n.type === 'match_invite' || n.type === 'match_update' ? (
                              <Calendar size={18} color="#22c55e" />
                            ) : n.type === 'message' ? (
                              <MessageSquare size={18} color="#38bdf8" />
                            ) : n.type === 'order' ? (
                              <ShoppingBag size={18} color="#4ade80" />
                            ) : n.type === 'mission' ? (
                              <Award size={18} color="#f59e0b" />
                            ) : (
                              <WolfLogo size={18} />
                            )}
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontWeight: '700', fontSize: '13px', color: '#fff' }}>
                              {n.title}
                            </div>
                            <div style={{ fontSize: '12px', color: '#cbd5e1', marginTop: '2px', lineHeight: 1.4 }}>
                              {n.message}
                            </div>
                            <div style={{ fontSize: '11px', color: '#64748b', marginTop: '5px' }}>
                              {new Date(n.createdAt).toLocaleDateString('fr-FR', {
                                day: '2-digit',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit'
                              })}
                            </div>
                          </div>
                          {!n.isRead && (
                            <span style={{
                              width: '8px',
                              height: '8px',
                              borderRadius: '50%',
                              background: 'var(--red-primary)',
                              boxShadow: '0 0 6px var(--red-primary)',
                              flexShrink: 0,
                              marginTop: '6px'
                            }} />
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
            </div>
          </div>

          {/* Input fichier caché pour changement direct de photo de profil en 1 clic */}
          <input
            type="file"
            ref={quickAvatarInputRef}
            accept="image/*"
            style={{ display: 'none' }}
            onChange={handleQuickAvatarChange}
          />

          {/* Player Welcome Hero Banner */}
          <div className="player-hero-banner" style={{ position: 'relative', overflow: 'hidden' }}>
            <div
              className={`avatar-frame-wrapper avatar-frame-${currentFrame}`}
              onClick={() => {
                if (!uploadingQuickAvatar) quickAvatarInputRef.current?.click();
              }}
              style={{ cursor: uploadingQuickAvatar ? 'wait' : 'pointer', position: 'relative' }}
              title="Cliquer pour changer ma photo de profil"
            >
              <div
                style={{
                  width: '68px',
                  height: '68px',
                  borderRadius: '50%',
                  background: 'linear-gradient(135deg, #1e293b, #0f172a)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                  position: 'relative'
                }}
              >
                <img
                  src={getImageUrl(user?.avatar) || 'https://images.unsplash.com/photo-1566492031773-4f4e44671857?auto=format&fit=crop&w=250&q=80'}
                  alt={user?.gamertag || 'Joueur'}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    opacity: uploadingQuickAvatar ? 0.35 : 1,
                    transition: 'opacity 0.2s ease'
                  }}
                />
                {uploadingQuickAvatar && (
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: 'rgba(7, 8, 12, 0.55)'
                    }}
                  >
                    <RefreshCw size={20} color="#ffffff" className="animate-spin" />
                  </div>
                )}
              </div>
              <span
                style={{
                  position: 'absolute',
                  right: '-2px',
                  bottom: '-2px',
                  width: '24px',
                  height: '24px',
                  borderRadius: '50%',
                  background: '#e60000',
                  border: '2px solid #0b0f19',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 2px 8px rgba(0, 0, 0, 0.6)'
                }}
              >
                <Camera size={12} />
              </span>
            </div>

            <div className="player-greeting-col" style={{ flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <h2 style={{ margin: 0 }}>
                  Bienvenue, <span className="gamertag-red">{user?.gamertag || 'JOUEUR'}</span>
                </h2>
                <span className={`rank-pill ${currentRankName}`} style={{ fontSize: '10px' }}>
                  {currentRankName}
                </span>
                {(() => {
                  const nickOk = computeUnifiedNicknameCheck(user || {}).compliant;
                  return (
                    <button
                      type="button"
                      onClick={() => setShowEditProfileModal(true)}
                      style={{
                        background: nickOk ? 'rgba(34, 197, 94, 0.14)' : 'rgba(245, 158, 11, 0.14)',
                        border: nickOk ? '1px solid rgba(34, 197, 94, 0.45)' : '1px solid rgba(245, 158, 11, 0.45)',
                        color: nickOk ? '#4ade80' : '#fbbf24',
                        padding: '3px 9px',
                        borderRadius: '12px',
                        fontSize: '10px',
                        fontWeight: '800',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                      title="Politique Pseudo Unifié : Espace DWT = Discord = Jeux"
                    >
                      {nickOk ? <ShieldCheck size={12} /> : <AlertTriangle size={12} />}
                      <span>{nickOk ? 'Pseudo Unifié Certifié' : 'Unifier Pseudo & Profil'}</span>
                    </button>
                  );
                })()}
                <button
                  type="button"
                  onClick={() => quickAvatarInputRef.current?.click()}
                  disabled={uploadingQuickAvatar}
                  style={{
                    background: 'rgba(230, 0, 0, 0.16)',
                    border: '1px solid rgba(230, 0, 0, 0.55)',
                    color: '#ffffff',
                    padding: '4px 10px',
                    borderRadius: '8px',
                    fontSize: '11px',
                    fontWeight: '700',
                    cursor: uploadingQuickAvatar ? 'wait' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px'
                  }}
                >
                  <Camera size={12} />
                  <span>{uploadingQuickAvatar ? 'Téléversement...' : 'Changer ma Photo'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowEditProfileModal(true)}
                  style={{
                    background: 'rgba(255,255,255,0.06)',
                    border: '1px solid rgba(255,255,255,0.16)',
                    color: '#fff',
                    padding: '4px 10px',
                    borderRadius: '8px',
                    fontSize: '11px',
                    fontWeight: '700',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px'
                  }}
                >
                  <Edit3 size={12} />
                  <span>Modifier Profil</span>
                </button>
              </div>
              <div className="player-role-label">
                Rôle : {user?.role === 'admin' ? 'Leader & Staff DWT' : user?.role === 'player' ? 'Joueur Officiel' : 'Membre de la Meute'} • Jeu : {user?.favoriteGame || 'Valorant'}{user?.discordTag ? ` • Discord : ${user.discordTag}` : ''}
              </div>

              {/* XP Progress Bar */}
              <div style={{ marginTop: '10px', maxWidth: '450px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#94a3b8', marginBottom: '4px', fontWeight: '700' }}>
                  <span>{xp} XP Réputation</span>
                  {nextRank ? (
                    <span style={{ color: '#38bdf8' }}>
                      {progressPercent}% vers {nextRank} ({xpForNext} XP restants)
                    </span>
                  ) : (
                    <span style={{ color: '#ff4d4d' }}>RANG MAXIMAL ALPHA </span>
                  )}
                </div>
                <div style={{ width: '100%', height: '6px', background: 'rgba(255,255,255,0.08)', borderRadius: '3px', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${progressPercent}%`,
                      height: '100%',
                      background: currentRankName === 'Alpha' ? 'linear-gradient(90deg, #ff4d4d, #e60000)' : 'linear-gradient(90deg, #38bdf8, #818cf8)',
                      borderRadius: '3px',
                      transition: 'width 0.4s ease'
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Quick Points Widget */}
            <div
              style={{
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(255,255,255,0.12)',
                borderRadius: '12px',
                padding: '12px 18px',
                textAlign: 'center',
                minWidth: '120px'
              }}
            >
              <div style={{ fontSize: '11px', color: '#94a3b8', fontWeight: '700', textTransform: 'uppercase' }}>Points Meute</div>
              <div style={{ fontSize: '22px', fontWeight: '900', color: '#38bdf8', fontFamily: '"Orbitron", monospace', marginTop: '2px' }}>
                {points}
              </div>
              <div style={{ fontSize: '10px', color: '#22c55e', marginTop: '2px' }}>Disponibles</div>
            </div>
          </div>

          {/* ALERTE DISCIPLINAIRE SI AVERTISSEMENTS OU SUSPENSION MATCHS */}
          {moderationStatus?.sanctionState && moderationStatus.sanctionState.warningCount > 0 && (
            <div
              style={{
                background: isPlayerMatchBanned ? 'rgba(230, 0, 0, 0.14)' : 'rgba(245, 158, 11, 0.1)',
                border: isPlayerMatchBanned ? '1px solid rgba(239, 68, 68, 0.6)' : '1px solid rgba(245, 158, 11, 0.45)',
                borderRadius: '10px',
                padding: '12px 16px',
                marginBottom: '16px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '12px',
                flexWrap: 'wrap'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <AlertTriangle size={18} color={isPlayerMatchBanned ? '#ef4444' : '#fbbf24'} />
                <div style={{ fontSize: '12px', color: '#f8fafc', lineHeight: 1.45 }}>
                  <strong>
                    Suivi Discipline : {moderationStatus.sanctionState.warningCount} / 7 avertissement(s)
                  </strong>{' '}
                  — {moderationStatus.sanctionState.sanctionLabel}.
                  {isPlayerMatchBanned && (
                    <span style={{ display: 'block', color: '#fca5a5', marginTop: '2px' }}>
                      Participation aux tournois et matchs (meme amicaux / scrims) temporairement bloquee.
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                className="btn-mark-read"
                onClick={() => setActiveNav('Kit Joueur & Charte')}
                style={{ fontSize: '11px' }}
              >
                Voir mon dossier & reglement
              </button>
            </div>
          )}

          {/* =========================================================================
              VUE 1 : MON PROFIL (IDENTITY, CADRES, STATS, PROCHAINS MATCHS)
              ========================================================================= */}
          {activeNav === 'Mon Profil' && (
            <>
              {/* Annonces Officielles Gifts & Récompenses Publiées */}
              <PlayerGiftsShowcaseCard
                user={user}
                publishedGifts={publishedGifts}
                giftRankings={giftRankings}
                onGiftClaimed={refreshMissionsAndActivities}
                showToast={showToast}
                compact
              />

              {/* Convocations & Invitations de Matchs Envoyées par l'Admin */}
              {myInvitedMatches.length > 0 && (
                <div className="dash-card" style={{ borderColor: myPendingInvites.length > 0 ? 'rgba(34, 197, 94, 0.5)' : undefined }}>
                  <div className="dash-card-header" style={{ flexWrap: 'wrap', gap: '8px' }}>
                    <span className="dash-card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Calendar size={18} color="#22c55e" />
                      Mes Convocations Officiels de Match ({myInvitedMatches.length})
                    </span>
                    <button
                      type="button"
                      className="btn-mark-read"
                      style={{ padding: '5px 10px', fontSize: '11px' }}
                      onClick={() => setActiveNav('Mes Matchs')}
                    >
                      Voir tous mes matchs →
                    </button>
                  </div>
                  <div className="dash-list-col" style={{ marginTop: '10px' }}>
                    {myInvitedMatches.map((m) => {
                      const myInv = findMyInviteInMatch(m);
                      const isAccepted = myInv?.status === 'accepted';
                      const isDeclined = myInv?.status === 'declined';
                      const acceptedList = (m.invitedPlayers || []).filter((i) => i.status === 'accepted');
                      return (
                        <div
                          key={m._id}
                          className="dash-list-item-row"
                          style={{
                            borderLeft: isAccepted ? '4px solid #22c55e' : isDeclined ? '4px solid #ef4444' : '4px solid #f59e0b',
                            background: isAccepted ? 'rgba(34, 197, 94, 0.05)' : 'rgba(245, 158, 11, 0.04)',
                            alignItems: 'flex-start'
                          }}
                        >
                          <div className="dash-item-left" style={{ flex: 1 }}>
                            <div className="dash-wolf-badge-tiny">
                              <WolfLogo size={18} />
                            </div>
                            <div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                <strong style={{ color: '#fff', fontSize: '14px' }}>
                                  {m.game} : {formatMatchTitle(m)} ({m.format || 'BO3'})
                                </strong>
                                <span
                                  style={{
                                    fontSize: '10px',
                                    fontWeight: '800',
                                    padding: '2px 8px',
                                    borderRadius: '10px',
                                    background: isAccepted ? 'rgba(34, 197, 94, 0.2)' : isDeclined ? 'rgba(239, 68, 68, 0.2)' : 'rgba(245, 158, 11, 0.2)',
                                    color: isAccepted ? '#4ade80' : isDeclined ? '#f87171' : '#fbbf24'
                                  }}
                                >
                                  {isAccepted ? 'ACCEPTÉ PAR VOUS' : isDeclined ? 'REFUSÉ PAR VOUS' : 'ATTENTE DE VOTRE CONFIRMATION'}
                                </span>
                                {m.lineupStatus === 'validated' && (
                                  <span style={{ fontSize: '10px', fontWeight: '800', padding: '2px 7px', borderRadius: '6px', background: 'rgba(56, 189, 248, 0.16)', color: '#38bdf8' }}>
                                    MATCH VALIDÉ PAR LE STAFF
                                  </span>
                                )}
                              </div>
                              <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>
                                Tournoi : <strong style={{ color: '#cbd5e1' }}>{m.tournamentName || 'DWT Championship'}</strong> •{' '}
                                Date : <strong style={{ color: '#fff' }}>{new Date(m.matchDate).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</strong> •{' '}
                                Diffusion : {m.broadcastMode === 'external' ? 'Externe' : 'Diffuseur DWT'}
                              </div>
                              {m.notes && (
                                <div style={{ fontSize: '11px', color: '#cbd5e1', marginTop: '4px' }}>
                                  Consignes : {m.notes}
                                </div>
                              )}
                              {acceptedList.length > 0 && (
                                <div style={{ fontSize: '11px', color: '#4ade80', marginTop: '4px' }}>
                                  Joueurs déjà acceptés : <strong>{acceptedList.map((i) => i.gamertag).join(', ')}</strong>
                                </div>
                              )}
                            </div>
                          </div>

                          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                            <button
                              type="button"
                              disabled={isPlayerMatchBanned}
                              onClick={() => handleRsvpMatch(m._id, 'confirmed')}
                              style={{
                                background: isAccepted ? '#16a34a' : 'rgba(34, 197, 94, 0.18)',
                                border: '1px solid #22c55e',
                                color: '#fff',
                                padding: '7px 14px',
                                borderRadius: '6px',
                                fontSize: '12px',
                                fontWeight: '800',
                                cursor: isPlayerMatchBanned ? 'not-allowed' : 'pointer',
                                opacity: isPlayerMatchBanned ? 0.5 : 1,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '5px'
                              }}
                              title={isPlayerMatchBanned ? 'Participation bloquee pendant votre suspension' : ''}
                            >
                              <Check size={14} />
                              <span>{isAccepted ? 'Accepté' : isPlayerMatchBanned ? 'Suspendu' : 'Accepter le Match'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRsvpMatch(m._id, 'declined')}
                              style={{
                                background: isDeclined ? '#dc2626' : 'rgba(239, 68, 68, 0.14)',
                                border: '1px solid rgba(239, 68, 68, 0.55)',
                                color: isDeclined ? '#fff' : '#f87171',
                                padding: '7px 12px',
                                borderRadius: '6px',
                                fontSize: '12px',
                                fontWeight: '800',
                                cursor: 'pointer'
                              }}
                            >
                              {isDeclined ? 'Refusé' : 'Refuser'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Prochain Match en Direct / Prioritaire */}
              <div className="dash-card">
                <div className="dash-card-header">
                  <span className="dash-card-title">Prochain Match Officiel</span>
                  <button className="dash-more-btn" onClick={() => setActiveNav('Mes Matchs')} title="Voir tous les matchs">
                    <MoreHorizontal size={18} />
                  </button>
                </div>
                {upcomingMatch ? (
                  <div className="match-player-card">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                      <div className="dash-wolf-badge-tiny">
                        <WolfLogo size={20} />
                      </div>
                      <div>
                        <div style={{ fontSize: '15px', fontWeight: '700', color: '#ffffff' }}>
                          {upcomingMatch.game} : {formatMatchTitle(upcomingMatch)} ({upcomingMatch.format || 'BO3'})
                        </div>
                        <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '2px' }}>
                          {new Date(upcomingMatch.matchDate).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} • {upcomingMatch.tournamentName}
                        </div>
                        <div style={{ width: '60px', height: '3px', background: 'var(--red-primary)', borderRadius: '2px', marginTop: '6px' }}></div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button className="btn-rejoindre" onClick={() => handleJoinMatch(upcomingMatch)}>
                        {upcomingMatch.status === 'live' ? 'Regarder le Live ' : 'Rejoindre'}
                      </button>
                      <button
                        className="btn-mark-read"
                        style={{ padding: '6px 14px' }}
                        onClick={() => setActiveNav('Pronostics')}
                      >
                         Pronostiquer
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="dash-empty-state">Aucun match programmé pour l'instant.</div>
                )}
              </div>

              {/* Matchs Terminés Joués par ce Joueur (Replay Complet & Stats Personnelles) */}
              <div className="dash-card">
                <div className="dash-card-header" style={{ flexWrap: 'wrap', gap: '10px' }}>
                  <div>
                    <span className="dash-card-title">Mes Matchs Terminés & Mes Statistiques ({myPlayedFinishedMatches.length})</span>
                    <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}>
                      Matchs terminés auxquels vous avez participé : cliquez sur « Revoir le Match Complet » pour consulter la vidéo intégrale et vos statistiques détaillées en dessous.
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn-mark-read"
                    onClick={() => {
                      setPlayerMatchFilter('my-finished');
                      setActiveNav('Mes Matchs');
                    }}
                  >
                    Tous mes replays
                  </button>
                </div>

                {myPlayedFinishedMatches.length === 0 ? (
                  <div className="dash-empty-state">
                    Aucun match terminé enregistré à votre nom pour le moment. Vos prochains matchs joués et vos stats apparaîtront automatiquement ici.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {myPlayedFinishedMatches.map((m) => {
                      const myStat = getMyStatInMatch(m);
                      const hasOpp = hasMatchOpponent(m);
                      const showScore = hasMatchScore(m);
                      const isWin = hasOpp && showScore && (m.scoreDWT ?? 0) > (m.scoreOpponent ?? 0);
                      const isDraw = hasOpp && showScore && (m.scoreDWT ?? 0) === (m.scoreOpponent ?? 0);
                      return (
                        <div
                          key={m._id}
                          style={{
                            background: '#090d16',
                            border: '1px solid rgba(34, 197, 94, 0.25)',
                            borderRadius: '10px',
                            padding: '14px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            flexWrap: 'wrap',
                            gap: '12px'
                          }}
                        >
                          <div style={{ flex: 1, minWidth: '240px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                              <span style={{ fontSize: '14px', fontWeight: '800', color: '#fff' }}>
                                {m.game} : {formatMatchTitle(m)}{showScore ? ` (${formatMatchScore(m)})` : ''}
                              </span>
                              {showScore && hasOpp ? (
                                <span
                                  style={{
                                    fontSize: '10px',
                                    fontWeight: '800',
                                    padding: '2px 8px',
                                    borderRadius: '4px',
                                    background: isDraw ? 'rgba(56, 189, 248, 0.16)' : isWin ? 'rgba(34, 197, 94, 0.16)' : 'rgba(239, 68, 68, 0.16)',
                                    color: isDraw ? '#38bdf8' : isWin ? '#4ade80' : '#f87171'
                                  }}
                                >
                                  {isDraw ? 'MATCH NUL' : isWin ? 'VICTOIRE' : 'DÉFAITE'}
                                </span>
                              ) : (
                                <span
                                  style={{
                                    fontSize: '10px',
                                    fontWeight: '800',
                                    padding: '2px 8px',
                                    borderRadius: '4px',
                                    background: 'rgba(56, 189, 248, 0.16)',
                                    color: '#38bdf8'
                                  }}
                                >
                                  {hasOpp ? 'TERMINÉ' : 'SESSION MULTI-ÉQUIPES • TERMINÉE'}
                                </span>
                              )}
                              {myStat?.mvpBadge && (
                                <span style={{ fontSize: '10px', fontWeight: '900', padding: '2px 7px', borderRadius: '4px', background: '#e60000', color: '#fff' }}>
                                  MVP ÉLU
                                </span>
                              )}
                            </div>

                            <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '4px' }}>
                              {m.tournamentName || 'DWT Championship'} • {new Date(m.matchDate).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                            </div>

                            {myStat && (() => {
                              const gMeta = getGameStatLabels(m.game);
                              return (
                              <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginTop: '8px', fontSize: '11px', color: '#cbd5e1' }}>
                                <span>{gMeta.roleLabel} : <strong style={{ color: '#38bdf8' }}>{myStat.agentOrChampion}</strong></span>
                                <span>{gMeta.kdaLabel} : <strong style={{ color: '#fff' }}>{myStat.kills}/{myStat.deaths}/{myStat.assists}</strong></span>
                                <span>{gMeta.ratingLabel} : <strong style={{ color: '#facc15' }}>{myStat.rating}</strong></span>
                                <span>{gMeta.col4Label} : <strong style={{ color: '#22c55e' }}>{myStat.acs}</strong></span>
                              </div>
                              );
                            })()}
                          </div>

                          <button
                            type="button"
                            className="btn-rejoindre"
                            onClick={() => handleJoinMatch(m)}
                            style={{ padding: '8px 14px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}
                          >
                            <Play size={13} fill="#fff" />
                            <span>Revoir le Match Complet & Stats</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 2 Colonnes: Mes Stats & Mon Inventaire */}
              <div className="player-mid-grid">
                {/* Mes Stats */}
                <div className="dash-card">
                  <div className="dash-card-header">
                    <span className="dash-card-title">Mes Stats & Identité</span>
                    <button
                      type="button"
                      className="btn-mark-read"
                      style={{ padding: '4px 10px', fontSize: '11px' }}
                      onClick={() => setShowEditProfileModal(true)}
                    >
                      Éditer
                    </button>
                  </div>
                  <div className="player-stats-list">
                    <div>Rang de Meute : <span className="val-red">{currentRankName}</span></div>
                    <div>Pronostics Gagnés : <span className="val-red">{wolfProfile?.predictionStats?.won ?? 0}</span> / {wolfProfile?.predictionStats?.total ?? 0}</div>
                    <div>Points Gagnés aux Pronos : <span className="val-red">{wolfProfile?.predictionStats?.pointsWon ?? 0} pts</span></div>
                    <div>Jeu Favori : <span className="val-red">{user?.favoriteGame || 'Valorant'}</span></div>
                    {user?.realName && <div>Nom : <span style={{ color: '#fff', fontWeight: '700' }}>{user.realName}</span></div>}
                    {user?.nationality && <div>Nationalité : <span style={{ color: '#fff', fontWeight: '700' }}>{user.nationality}</span></div>}
                    <div>
                      Discord & Jeux :{' '}
                      <span style={{ color: computeUnifiedNicknameCheck(user || {}).compliant ? '#4ade80' : '#fbbf24', fontWeight: '800' }}>
                        {computeUnifiedNicknameCheck(user || {}).compliant ? 'Pseudo Unifié OK' : 'À synchroniser'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Mon Inventaire / Commande */}
                <div className="dash-card">
                  <div className="dash-card-header">
                    <span className="dash-card-title">Mon Inventaire Boutique</span>
                    <span className="inventory-badge-recu">
                      {latestOrderItem ? 'Reçu' : 'Catalogue'}
                    </span>
                  </div>
                  <div className="inventory-item-preview">
                    <div className="inventory-img-box">
                      <img
                        src={latestOrderItem?.image || 'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?auto=format&fit=crop&w=200&q=80'}
                        alt="Article"
                      />
                    </div>
                    <div className="inventory-item-info">
                      <span className="inventory-item-name">{latestOrderItem?.name || 'Wolf Jersey Pro'}</span>
                      <span className="inventory-item-tag">
                        <Star size={12} fill="var(--red-primary)" color="var(--red-primary)" /> {latestOrderItem ? 'Reçu' : ' Officiel DWT'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Cadres de Profil Déblocables & Équipables */}
              <div className="dash-card">
                <div className="dash-card-header">
                  <span className="dash-card-title">Cadres d'Avatar Débloqués</span>
                  <span style={{ fontSize: '12px', color: '#94a3b8' }}>Équipez le cadre selon votre rang de meute</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '12px' }}>
                  {[
                    { id: 'default', name: 'Standard', unlocked: true, isEquipped: currentFrame === 'default' },
                    { id: 'cub_bronze', name: 'Cub Bronze', unlocked: true, isEquipped: currentFrame === 'cub_bronze' },
                    { id: 'scout_silver', name: 'Scout Argent', unlocked: xp >= 300, isEquipped: currentFrame === 'scout_silver' },
                    { id: 'hunter_gold', name: 'Hunter Or', unlocked: xp >= 800, isEquipped: currentFrame === 'hunter_gold' },
                    { id: 'alpha_fire', name: 'Aura Alpha', unlocked: xp >= 1800, isEquipped: currentFrame === 'alpha_fire' }
                  ].map((f) => (
                    <div
                      key={f.id}
                      style={{
                        background: f.isEquipped ? 'rgba(230,0,0,0.1)' : 'rgba(255,255,255,0.02)',
                        border: f.isEquipped ? '1px solid #e60000' : '1px solid rgba(255,255,255,0.08)',
                        borderRadius: '10px',
                        padding: '12px',
                        textAlign: 'center',
                        opacity: f.unlocked ? 1 : 0.45
                      }}
                    >
                      <div className={`avatar-frame-wrapper avatar-frame-${f.id}`} style={{ width: '40px', height: '40px', margin: '0 auto 8px' }}>
                        <span style={{ fontSize: '18px' }}></span>
                      </div>
                      <div style={{ fontSize: '11px', fontWeight: '700', color: '#fff' }}>{f.name}</div>
                      {f.unlocked ? (
                        f.isEquipped ? (
                          <span style={{ fontSize: '10px', color: '#22c55e', fontWeight: '800', marginTop: '6px', display: 'block' }}>
                            ÉQUIPÉ ✓
                          </span>
                        ) : (
                          <button
                            onClick={() => handleEquipFrame(f.id)}
                            style={{
                              marginTop: '6px',
                              padding: '3px 8px',
                              fontSize: '10px',
                              fontWeight: '700',
                              borderRadius: '6px',
                              background: 'rgba(255,255,255,0.1)',
                              border: '1px solid rgba(255,255,255,0.2)',
                              color: '#fff',
                              cursor: 'pointer'
                            }}
                          >
                            Équiper
                          </button>
                        )
                      ) : (
                        <span style={{ fontSize: '9px', color: '#64748b', marginTop: '6px', display: 'block' }}>
                          Verrouillé 
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Vitrine de Badges */}
              <div className="dash-card">
                <div className="dash-card-header">
                  <span className="dash-card-title">Vitrine de Badges & Trophées</span>
                  <span style={{ fontSize: '12px', color: '#f59e0b', fontWeight: '700' }}>
                    {wolfProfile?.badges?.length || 1} Badges Débloqués
                  </span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
                  {(wolfProfile?.badges?.length ? wolfProfile.badges : [
                    { id: 'welcome', title: 'Bienvenue dans la Meute', description: 'Membre officiel Dark Wolf Team.', icon: 'Award' }
                  ]).map((b, i) => (
                    <div
                      key={i}
                      style={{
                        background: 'rgba(255,255,255,0.02)',
                        border: '1px solid rgba(255,255,255,0.08)',
                        borderRadius: '8px',
                        padding: '12px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px'
                      }}
                    >
                      <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: 'rgba(245, 158, 11, 0.15)', border: '1px solid rgba(245, 158, 11, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Award size={16} color="#f59e0b" />
                      </div>
                      <div>
                        <div style={{ fontSize: '12px', fontWeight: '700', color: '#fff' }}>{b.title}</div>
                        <div style={{ fontSize: '10px', color: '#94a3b8', marginTop: '2px' }}>{b.description}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Boutons d'édition du profil et securite identifiants */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', marginTop: '8px' }}>
                <button
                  className="dash-bottom-action-btn"
                  style={{ flex: 1, minWidth: '240px', marginTop: 0 }}
                  onClick={() => setShowEditProfileModal(true)}
                >
                  Modifier mes Informations Personnelles
                </button>
                <button
                  className="dash-bottom-action-btn"
                  style={{
                    flex: 1,
                    minWidth: '240px',
                    marginTop: 0,
                    background: 'rgba(56, 189, 248, 0.14)',
                    borderColor: '#38bdf8',
                    color: '#38bdf8'
                  }}
                  onClick={() => setShowCredentialModal(true)}
                >
                  Modifier Email / Mot de Passe (Demande Admin)
                </button>
              </div>
            </>
          )}

          {/* =========================================================================
              VUE 2 : PRONOSTICS DE MATCHS (PREDICTIONS)
              ========================================================================= */}
          {activeNav === 'Pronostics' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div className="dash-card">
                <div className="dash-card-header">
                  <span className="dash-card-title">Pronostics des Matchs Officiels (100% Points)</span>
                  <span style={{ fontSize: '12px', color: '#22c55e', fontWeight: '700' }}>
                    Gagnez jusqu'à +130 Points & XP par match !
                  </span>
                </div>
                <p style={{ fontSize: '13px', color: '#94a3b8', margin: '4px 0 16px', lineHeight: 1.5 }}>
                  Pronostiquez le vainqueur (+50 pts), le score exact (+50 pts) et le MVP (+30 pts). Aucun pari d'argent réel — 100% esport et gamification.
                </p>

                {upcomingMatchesList.length === 0 ? (
                  <div className="dash-empty-state">
                    Aucun match à venir actuellement. Revenez bientôt !
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    {upcomingMatchesList.map((m) => {
                      const mScoring = getGameScoringConfig(m.game);
                      const mCandidates = (Array.isArray(m.confirmedPlayers) && m.confirmedPlayers.length > 0)
                        ? m.confirmedPlayers.map((name) => {
                            const matchDb = rosterPlayers.find((p) => (p.gamertag || '').toLowerCase() === name.toLowerCase());
                            return matchDb || { _id: name, gamertag: name, role: 'Titulaire' };
                          })
                        : (rosterPlayers.filter((p) => (p.game || '').toLowerCase() === (m.game || '').toLowerCase()).length
                            ? rosterPlayers.filter((p) => (p.game || '').toLowerCase() === (m.game || '').toLowerCase())
                            : rosterPlayers);
                      const defaultMvpPick = mCandidates[0]?.gamertag || 'Titulaire DWT';
                      const input = predictionInputs[m._id] || {
                        predictedWinner: 'DWT',
                        scoreDWT: mScoring.hasScore ? 2 : 0,
                        scoreOpponent: mScoring.hasScore ? 1 : 0,
                        predictedMVP: defaultMvpPick
                      };
                      const isSubmitting = submittingPred[m._id];
                      const existingUserPred = myPredictions.find((p) => p.match?._id === m._id || p.match === m._id);

                      return (
                        <div
                          key={m._id}
                          style={{
                            background: 'rgba(255,255,255,0.02)',
                            border: existingUserPred ? '1px solid rgba(34, 197, 94, 0.4)' : '1px solid rgba(255,255,255,0.08)',
                            borderRadius: '12px',
                            padding: '18px'
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                            <span style={{ fontSize: '11px', fontWeight: '800', background: 'rgba(230,0,0,0.2)', color: '#ff4d4d', padding: '3px 8px', borderRadius: '8px', border: '1px solid rgba(230,0,0,0.4)' }}>
                              {m.game} • {m.tournamentName} ({m.format || 'BO3'})
                            </span>
                            <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                              {new Date(m.matchDate).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>

                          {/* Winner Pick (ou pronostic Top / DWT si lobby multi-équipes sans adversaire unique) */}
                          <div style={{ display: 'grid', gridTemplateColumns: hasMatchOpponent(m) ? '1fr auto 1fr' : '1fr', gap: '12px', alignItems: 'center', marginBottom: '14px' }}>
                            <button
                              type="button"
                              onClick={() => setPredictionInputs((prev) => ({ ...prev, [m._id]: { ...input, predictedWinner: 'DWT' } }))}
                              style={{
                                padding: '12px',
                                borderRadius: '8px',
                                background: input.predictedWinner === 'DWT' ? 'linear-gradient(135deg, rgba(230,0,0,0.3), rgba(0,0,0,0.5))' : 'rgba(255,255,255,0.02)',
                                border: input.predictedWinner === 'DWT' ? '2px solid #e60000' : '1px solid rgba(255,255,255,0.1)',
                                color: '#fff',
                                cursor: 'pointer',
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                gap: '4px'
                              }}
                            >
                              <img src="/logo-dwt.png" alt="DWT" style={{ width: '26px', height: '26px', objectFit: 'contain' }} />
                              <span style={{ fontWeight: '800', fontSize: '12px' }}>
                                {hasMatchOpponent(m) ? 'DARK WOLF TEAM' : `${formatMatchTitle(m)} — VICTOIRE / TOP 1 DWT`}
                              </span>
                              {input.predictedWinner === 'DWT' && <span style={{ fontSize: '9px', color: '#ff4d4d', fontWeight: '800' }}>MON CHOIX ✓</span>}
                            </button>

                            {hasMatchOpponent(m) && (
                              <>
                                <span style={{ fontFamily: '"Orbitron", monospace', fontWeight: '800', color: '#64748b' }}>VS</span>

                                <button
                                  type="button"
                                  onClick={() => setPredictionInputs((prev) => ({ ...prev, [m._id]: { ...input, predictedWinner: m.opponent } }))}
                                  style={{
                                    padding: '12px',
                                    borderRadius: '8px',
                                    background: input.predictedWinner === m.opponent ? 'linear-gradient(135deg, rgba(56,189,248,0.2), rgba(0,0,0,0.5))' : 'rgba(255,255,255,0.02)',
                                    border: input.predictedWinner === m.opponent ? '2px solid #38bdf8' : '1px solid rgba(255,255,255,0.1)',
                                    color: '#fff',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    gap: '4px'
                                  }}
                                >
                                  <div style={{ width: '26px', height: '26px', borderRadius: '50%', background: '#1f2430', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '800', fontSize: '10px' }}>
                                    {m.opponent.slice(0, 3).toUpperCase()}
                                  </div>
                                  <span style={{ fontWeight: '800', fontSize: '12px' }}>{m.opponent}</span>
                                  {input.predictedWinner === m.opponent && <span style={{ fontSize: '9px', color: '#38bdf8', fontWeight: '800' }}>MON CHOIX ✓</span>}
                                </button>
                              </>
                            )}
                          </div>

                          {/* Score & MVP inputs */}
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', background: 'rgba(0,0,0,0.3)', padding: '12px', borderRadius: '8px', marginBottom: '12px' }}>
                            {mScoring.hasScore && hasMatchOpponent(m) && hasMatchScore(m) ? (
                              <div>
                                <label style={{ fontSize: '11px', color: '#94a3b8', display: 'block', marginBottom: '4px', fontWeight: '700' }}>
                                  Score Prédit ({getScoreFormConfig(m.game, m.format, true).unit})
                                </label>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                  <input
                                    type="number"
                                    min="0"
                                    max="30"
                                    value={input.scoreDWT}
                                    onChange={(e) => setPredictionInputs((prev) => ({ ...prev, [m._id]: { ...input, scoreDWT: e.target.value } }))}
                                    style={{ width: '45px', padding: '5px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '6px', color: '#fff', textAlign: 'center', fontWeight: '800' }}
                                  />
                                  <span style={{ color: '#64748b' }}>-</span>
                                  <input
                                    type="number"
                                    min="0"
                                    max="30"
                                    value={input.scoreOpponent}
                                    onChange={(e) => setPredictionInputs((prev) => ({ ...prev, [m._id]: { ...input, scoreOpponent: e.target.value } }))}
                                    style={{ width: '45px', padding: '5px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '6px', color: '#fff', textAlign: 'center', fontWeight: '800' }}
                                  />
                                </div>
                              </div>
                            ) : (
                              <div style={{ display: 'flex', alignItems: 'center', fontSize: '11px', color: '#38bdf8', fontWeight: '700' }}>
                                {hasMatchOpponent(m) ? `${m.game} • Score optionnel (pronostic Vainqueur & MVP)` : `${formatMatchTitle(m)} • Pronostic MVP`}
                              </div>
                            )}

                            <div>
                              <label style={{ fontSize: '11px', color: '#94a3b8', display: 'block', marginBottom: '4px', fontWeight: '700' }}>MVP Prédit (+30 pts)</label>
                              <select
                                value={input.predictedMVP}
                                onChange={(e) => setPredictionInputs((prev) => ({ ...prev, [m._id]: { ...input, predictedMVP: e.target.value } }))}
                                style={{ width: '100%', padding: '6px 10px', background: '#151a26', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '6px', color: '#fff', fontSize: '12px' }}
                              >
                                {mCandidates.map((p) => (
                                  <option key={p._id || p.gamertag} value={p.gamertag}>
                                    {p.gamertag} ({p.role || p.game})
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                            <button
                              onClick={() => handleSavePrediction(m._id)}
                              disabled={isSubmitting}
                              className="btn-rejoindre"
                              style={{ padding: '8px 18px', fontSize: '12px' }}
                            >
                              {isSubmitting ? 'Validation...' : existingUserPred ? 'Mettre à jour mon prono ✓' : 'Valider mon pronostic '}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Mes Pronostics Récents */}
              {myPredictions.length > 0 && (
                <div className="dash-card">
                  <div className="dash-card-header">
                    <span className="dash-card-title">Mes Pronostics Passés ({myPredictions.length})</span>
                  </div>
                  <div className="dash-list-col">
                    {myPredictions.map((p, idx) => (
                      <div className="dash-list-item-row" key={p._id || idx}>
                        <div className="dash-item-left">
                          <div className="dash-wolf-badge-tiny">
                            <Target size={18} />
                          </div>
                          <div>
                            <div className="dash-item-title">
                              DWT vs {p.match?.opponent || 'Rival'} ({p.match?.game || 'Esport'})
                            </div>
                            <div style={{ fontSize: '12px', color: '#94a3b8' }}>
                              Choix : <strong>{p.predictedWinner}</strong> • Score : <strong>{p.predictedScore?.scoreDWT} - {p.predictedScore?.scoreOpponent}</strong> • MVP : <strong>{p.predictedMVP || 'N/A'}</strong>
                            </div>
                          </div>
                        </div>
                        <div>
                          {p.status === 'pending' && <span style={{ fontSize: '11px', color: '#eab308', fontWeight: '700' }}>⏳ En attente</span>}
                          {p.status === 'won' && <span style={{ fontSize: '11px', color: '#22c55e', fontWeight: '800' }}> Victoire (+{p.pointsEarned} pts)</span>}
                          {p.status === 'partial' && <span style={{ fontSize: '11px', color: '#38bdf8', fontWeight: '800' }}> Partiel (+{p.pointsEarned} pts)</span>}
                          {p.status === 'lost' && <span style={{ fontSize: '11px', color: '#ef4444', fontWeight: '700' }}> Manqué (0 pt)</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* =========================================================================
              VUE 3 : CLASSEMENT DE LA SAISON (LEADERBOARD)
              ========================================================================= */}
          {activeNav === 'Classement' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <PlayerGiftsShowcaseCard
                user={user}
                publishedGifts={publishedGifts}
                giftRankings={giftRankings}
                onGiftClaimed={refreshMissionsAndActivities}
                showToast={showToast}
              />
              <div className="dash-card">
                <div className="dash-card-header">
                  <span className="dash-card-title">Classement de la Meute • Saison 2026</span>
                  <span style={{ fontSize: '12px', color: '#f59e0b', fontWeight: '800' }}>Podium des Fans d'Élite</span>
                </div>

                {/* Top 3 Podium */}
                {leaderboard.length >= 3 && (
                  <div style={{ display: 'flex', gap: '12px', margin: '14px 0 24px', alignItems: 'flex-end' }}>
                    {/* 2nd Place */}
                    <div className="wp-podium-card wp-podium-2nd">
                      <div style={{ position: 'absolute', top: '-10px', background: '#94a3b8', color: '#000', fontWeight: '900', padding: '2px 8px', borderRadius: '10px', fontSize: '10px' }}>
                        #2 ARGENT 
                      </div>
                      <div className={`avatar-frame-wrapper avatar-frame-${leaderboard[1]?.avatarFrame || 'scout_silver'}`} style={{ width: '50px', height: '50px', marginTop: '8px' }}>
                        <span style={{ fontSize: '22px' }}></span>
                      </div>
                      <div style={{ fontWeight: '800', color: '#fff', fontSize: '13px', marginTop: '6px' }}>{leaderboard[1]?.gamertag}</div>
                      <span className={`rank-pill ${leaderboard[1]?.wolfRank || 'Hunter'}`} style={{ marginTop: '2px', fontSize: '9px' }}>
                        {leaderboard[1]?.wolfRank}
                      </span>
                      <div style={{ fontSize: '15px', fontWeight: '900', color: '#38bdf8', marginTop: '6px', fontFamily: '"Orbitron", monospace' }}>
                        {leaderboard[1]?.wolfPoints} pts
                      </div>
                    </div>

                    {/* 1st Place */}
                    <div className="wp-podium-card wp-podium-1st">
                      <div style={{ position: 'absolute', top: '-12px', background: 'linear-gradient(135deg, #f59e0b, #d97706)', color: '#000', fontWeight: '900', padding: '3px 10px', borderRadius: '12px', fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <Crown size={12} /> #1 OR 
                      </div>
                      <div className={`avatar-frame-wrapper avatar-frame-${leaderboard[0]?.avatarFrame || 'alpha_fire'}`} style={{ width: '60px', height: '60px', marginTop: '8px' }}>
                        <span style={{ fontSize: '26px' }}></span>
                      </div>
                      <div style={{ fontWeight: '900', color: '#fff', fontSize: '15px', marginTop: '6px' }}>{leaderboard[0]?.gamertag}</div>
                      <span className={`rank-pill ${leaderboard[0]?.wolfRank || 'Alpha'}`} style={{ marginTop: '2px', fontSize: '9px' }}>
                        {leaderboard[0]?.wolfRank}
                      </span>
                      <div style={{ fontSize: '18px', fontWeight: '900', color: '#f59e0b', marginTop: '6px', fontFamily: '"Orbitron", monospace' }}>
                        {leaderboard[0]?.wolfPoints} pts
                      </div>
                    </div>

                    {/* 3rd Place */}
                    <div className="wp-podium-card wp-podium-3rd">
                      <div style={{ position: 'absolute', top: '-10px', background: '#cd7f32', color: '#fff', fontWeight: '900', padding: '2px 8px', borderRadius: '10px', fontSize: '10px' }}>
                        #3 BRONZE 
                      </div>
                      <div className={`avatar-frame-wrapper avatar-frame-${leaderboard[2]?.avatarFrame || 'cub_bronze'}`} style={{ width: '50px', height: '50px', marginTop: '8px' }}>
                        <span style={{ fontSize: '22px' }}></span>
                      </div>
                      <div style={{ fontWeight: '800', color: '#fff', fontSize: '13px', marginTop: '6px' }}>{leaderboard[2]?.gamertag}</div>
                      <span className={`rank-pill ${leaderboard[2]?.wolfRank || 'Scout'}`} style={{ marginTop: '2px', fontSize: '9px' }}>
                        {leaderboard[2]?.wolfRank}
                      </span>
                      <div style={{ fontSize: '15px', fontWeight: '900', color: '#cd7f32', marginTop: '6px', fontFamily: '"Orbitron", monospace' }}>
                        {leaderboard[2]?.wolfPoints} pts
                      </div>
                    </div>
                  </div>
                )}

                {/* Table */}
                <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '10px', overflow: 'hidden' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '50px 1fr 120px 100px', padding: '10px 16px', background: 'rgba(255,255,255,0.04)', fontSize: '11px', color: '#94a3b8', fontWeight: '700' }}>
                    <span>#</span>
                    <span>JOUEUR</span>
                    <span>RANG</span>
                    <span style={{ textAlign: 'right' }}>POINTS</span>
                  </div>
                  {leaderboard.map((item, idx) => {
                    const isCurrentUser = user && (user._id === item.id || user.gamertag === item.gamertag);
                    return (
                      <div
                        key={item.id || idx}
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '50px 1fr 120px 100px',
                          padding: '10px 16px',
                          borderBottom: '1px solid rgba(255,255,255,0.04)',
                          alignItems: 'center',
                          background: isCurrentUser ? 'rgba(230,0,0,0.1)' : 'transparent'
                        }}
                      >
                        <span style={{ fontFamily: '"Orbitron", monospace', color: idx < 3 ? '#f59e0b' : '#94a3b8', fontSize: '13px', fontWeight: '800' }}>
                          #{item.position || idx + 1}
                        </span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span></span>
                          <span style={{ color: '#fff', fontSize: '13px', fontWeight: isCurrentUser ? '800' : '500' }}>{item.gamertag}</span>
                          {isCurrentUser && <span style={{ fontSize: '9px', background: '#e60000', color: '#fff', padding: '1px 5px', borderRadius: '6px' }}>MOI</span>}
                        </div>
                        <div>
                          <span className={`rank-pill ${item.wolfRank}`} style={{ fontSize: '9px' }}>
                            {item.wolfRank}
                          </span>
                        </div>
                        <span style={{ textAlign: 'right', fontFamily: '"Orbitron", monospace', color: '#38bdf8', fontWeight: '800', fontSize: '13px' }}>
                          {item.wolfPoints} pts
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* =========================================================================
              VUE 4 : QUÊTES & MISSIONS HEBDOMADAIRES
              ========================================================================= */}
          {activeNav === 'Quêtes' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <PlayerGiftsShowcaseCard
                user={user}
                publishedGifts={publishedGifts}
                giftRankings={giftRankings}
                onGiftClaimed={refreshMissionsAndActivities}
                showToast={showToast}
                compact
              />
              <div className="dash-card">
                <div className="dash-card-header">
                  <span className="dash-card-title">Quêtes Hebdomadaires de la Meute</span>
                  <span style={{ fontSize: '12px', color: '#38bdf8', fontWeight: '700' }}>
                    Reset chaque Lundi 00:00
                  </span>
                </div>

                {/* Progress bar */}
                <div style={{ margin: '10px 0 16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: '700', color: '#fff', marginBottom: '6px' }}>
                    <span>Progression : {missionsData?.completedCount || 0} / {missionsData?.totalMissions || 5} Quêtes Complétées</span>
                    <span style={{ color: '#38bdf8' }}>{missionsData?.progressPercent || 0}%</span>
                  </div>
                  <div style={{ width: '100%', height: '8px', background: 'rgba(255,255,255,0.08)', borderRadius: '4px', overflow: 'hidden' }}>
                    <div style={{ width: `${missionsData?.progressPercent || 0}%`, height: '100%', background: 'linear-gradient(90deg, #38bdf8, #22c55e)', borderRadius: '4px', transition: 'width 0.4s ease' }} />
                  </div>
                </div>

                {/* Super Weekly Bonus Banner */}
                <div
                  style={{
                    padding: '14px 18px',
                    borderRadius: '10px',
                    background: missionsData?.canClaimBonus ? 'linear-gradient(135deg, rgba(230,0,0,0.25), rgba(245,158,11,0.15))' : 'rgba(255,255,255,0.02)',
                    border: missionsData?.canClaimBonus ? '1px solid #e60000' : '1px solid rgba(255,255,255,0.08)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    flexWrap: 'wrap',
                    marginBottom: '18px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <Crown size={22} color={missionsData?.bonusClaimed ? '#22c55e' : '#f59e0b'} />
                    <div>
                      <div style={{ fontSize: '13px', fontWeight: '800', color: '#fff' }}>Bonus Alpha Hebdo (+100 XP & +100 Points)</div>
                      <div style={{ fontSize: '11px', color: '#94a3b8' }}>Complétez toutes les 5 quêtes pour réclamer ce pack.</div>
                    </div>
                  </div>
                  {missionsData?.bonusClaimed ? (
                    <span style={{ fontSize: '11px', fontWeight: '800', color: '#22c55e' }}>✓ Bonus Réclamé cette semaine</span>
                  ) : missionsData?.canClaimBonus ? (
                    <button className="btn-rejoindre" onClick={handleClaimWeeklyBonus}>
                      Réclamer le Bonus Alpha 
                    </button>
                  ) : (
                    <span style={{ fontSize: '11px', color: '#64748b', fontWeight: '700' }}>En cours de complétion</span>
                  )}
                </div>

                {/* Missions List */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {(missionsData?.missions || []).map((m) => (
                    <div key={m.code} className={`wp-mission-card ${m.isCompleted ? 'completed' : ''}`}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: m.isCompleted ? 'rgba(34, 197, 94, 0.15)' : m.isEligibleToClaim ? 'rgba(56, 189, 248, 0.15)' : 'rgba(255,255,255,0.04)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          {m.isCompleted ? <Check size={18} color="#22c55e" /> : m.isEligibleToClaim ? <ShieldCheck size={18} color="#4ade80" /> : <Award size={18} color="#f59e0b" />}
                        </div>
                        <div>
                          <div style={{ fontSize: '13px', fontWeight: '800', color: '#fff' }}>{m.title}</div>
                          <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}>{m.description}</div>
                          {!m.isCompleted && m.requirementHint && (
                            <div style={{ fontSize: '10px', color: m.isEligibleToClaim ? '#4ade80' : '#fbbf24', marginTop: '4px', fontWeight: '600' }}>
                              {m.isEligibleToClaim ? 'Action vérifiée : ' : 'Action requise : '}
                              {m.requirementHint}
                            </div>
                          )}
                          <div style={{ display: 'flex', gap: '6px', marginTop: '5px' }}>
                            <span style={{ fontSize: '10px', background: 'rgba(56,189,248,0.15)', color: '#38bdf8', padding: '1px 5px', borderRadius: '4px', fontWeight: '700' }}>
                              +{m.points} Points
                            </span>
                            <span style={{ fontSize: '10px', background: 'rgba(168,85,247,0.15)', color: '#c084fc', padding: '1px 5px', borderRadius: '4px', fontWeight: '700' }}>
                              +{m.xp} XP
                            </span>
                          </div>
                        </div>
                      </div>

                      <div>
                        {m.isCompleted ? (
                          <span style={{ fontSize: '11px', fontWeight: '800', color: '#22c55e' }}>Complétée ✓</span>
                        ) : (
                          <button
                            className="btn-mark-read"
                            onClick={() => handleCompleteMission(m)}
                            style={{
                              padding: '7px 13px',
                              fontSize: '11px',
                              background: m.isEligibleToClaim ? 'rgba(34, 197, 94, 0.18)' : undefined,
                              borderColor: m.isEligibleToClaim ? '#22c55e' : undefined,
                              color: m.isEligibleToClaim ? '#4ade80' : undefined
                            }}
                          >
                            {m.isEligibleToClaim
                              ? `Valider (+${m.points} pts)`
                              : m.actionType === 'predict_match'
                                ? 'Pronostiquer →'
                                : m.actionType === 'visit_shop'
                                  ? 'Ouvrir Dark Lab →'
                                  : m.actionType === 'watch_video'
                                    ? 'Regarder Vidéo →'
                                    : m.actionType === 'vote_mvp'
                                      ? 'Aller sur Live →'
                                      : 'Réaliser Défi →'}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Passerelle rapide vers Activités & Défis */}
                <div
                  style={{
                    marginTop: '18px',
                    padding: '14px 16px',
                    borderRadius: '10px',
                    background: 'rgba(56, 189, 248, 0.06)',
                    border: '1px solid rgba(56, 189, 248, 0.25)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    flexWrap: 'wrap'
                  }}
                >
                  <div>
                    <div style={{ fontSize: '13px', fontWeight: '800', color: '#fff' }}>
                      Envie de plus d XP ? Check-in Quotidien, Arène Réflexes & Quiz Tactique
                    </div>
                    <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                      Accomplissez nos défis interactifs pour débloquer des récompenses hebdomadaires et valider le Défi Communautaire.
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn-rejoindre"
                    onClick={() => setActiveNav('Activités & Défis')}
                    style={{ padding: '8px 14px', fontSize: '12px' }}
                  >
                    Ouvrir Activités & Défis →
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================================
              VUE : ACTIVITÉS & DÉFIS INTERACTIFS DE LA MEUTE
              ========================================================================= */}
          {activeNav === 'Activités & Défis' && (
            <MemberActivitiesSection
              user={user}
              activitiesData={activitiesData}
              onRefreshActivities={refreshMissionsAndActivities}
              onOpenProfileEdit={() => setShowEditProfileModal(true)}
              showToast={showToast}
            />
          )}

          {/* =========================================================================
              VUE 5 : MES MATCHS & TOURNOIS (TRIÉS PAR JEU SANS FAUTE DE PARTICIPATION)
              ========================================================================= */}
          {activeNav === 'Mes Matchs' && (() => {
            const allMatchGames = Array.from(
              new Set(matches.map((m) => m.game).filter(Boolean))
            );

            const filteredMatches = matches.filter((m) => {
              const hasInvite = Boolean(findMyInviteInMatch(m));
              if (playerMatchFilter === 'invited') {
                return hasInvite;
              }
              if (playerMatchFilter === 'my-finished') {
                return m.status === 'finished' && didPlayerPlayMatch(m);
              }
              if (playerMatchFilter === 'my-game') {
                return (m.game || '').toLowerCase() === myGame.toLowerCase() || hasInvite;
              }
              if (playerMatchFilter !== 'all') {
                return (m.game || '').toLowerCase() === playerMatchFilter.toLowerCase();
              }
              return true;
            });

            return (
              <div className="dash-card">
                <div className="dash-card-header" style={{ flexWrap: 'wrap', gap: '12px' }}>
                  <div>
                    <span className="dash-card-title">Tournois & Matchs Officiels ({matches.length})</span>
                    <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>
                      Division principale : <strong style={{ color: 'var(--red-primary)' }}>{myGame}</strong>. Vous pouvez également être convoqué par l'admin sur d'autres jeux.
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '11px', background: 'rgba(34, 197, 94, 0.15)', color: '#4ade80', border: '1px solid #22c55e', padding: '4px 10px', borderRadius: '4px', fontWeight: '800' }}>
                      ROSTER ACTIF : {myGame.toUpperCase()}
                    </span>
                  </div>
                </div>

                {/* Filtres par Jeu & Convocations */}
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', margin: '16px 0 20px', alignItems: 'center' }}>
                  <button
                    type="button"
                    onClick={() => setPlayerMatchFilter('my-game')}
                    style={{
                      background: playerMatchFilter === 'my-game' ? 'var(--red-primary)' : '#0d1322',
                      color: '#fff',
                      border: playerMatchFilter === 'my-game' ? '1px solid var(--red-glow)' : '1px solid #1e293b',
                      padding: '6px 14px',
                      borderRadius: '20px',
                      fontSize: '12px',
                      fontWeight: '800',
                      cursor: 'pointer'
                    }}
                  >
                    Mon Roster & Convocations [{matches.filter((m) => (m.game || '').toLowerCase() === myGame.toLowerCase() || Boolean(findMyInviteInMatch(m))).length}]
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlayerMatchFilter('invited')}
                    style={{
                      background: playerMatchFilter === 'invited' ? '#16a34a' : '#0d1322',
                      color: '#fff',
                      border: playerMatchFilter === 'invited' ? '1px solid #22c55e' : '1px solid #1e293b',
                      padding: '6px 14px',
                      borderRadius: '20px',
                      fontSize: '12px',
                      fontWeight: '800',
                      cursor: 'pointer'
                    }}
                  >
                    Mes Invitations ({matches.filter((m) => Boolean(findMyInviteInMatch(m))).length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlayerMatchFilter('my-finished')}
                    style={{
                      background: playerMatchFilter === 'my-finished' ? 'var(--red-primary)' : '#0d1322',
                      color: '#fff',
                      border: playerMatchFilter === 'my-finished' ? '1px solid var(--red-glow)' : '1px solid #1e293b',
                      padding: '6px 14px',
                      borderRadius: '20px',
                      fontSize: '12px',
                      fontWeight: '800',
                      cursor: 'pointer'
                    }}
                  >
                    Mes Matchs Terminés ({myPlayedFinishedMatches.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlayerMatchFilter('all')}
                    style={{
                      background: playerMatchFilter === 'all' ? 'var(--red-primary)' : '#0d1322',
                      color: '#fff',
                      border: playerMatchFilter === 'all' ? '1px solid var(--red-glow)' : '1px solid #1e293b',
                      padding: '6px 14px',
                      borderRadius: '20px',
                      fontSize: '12px',
                      fontWeight: '700',
                      cursor: 'pointer'
                    }}
                  >
                    Tous les Tournois ({matches.length})
                  </button>
                  {allMatchGames
                    .filter((g) => g.toLowerCase() !== myGame.toLowerCase())
                    .map((gameName) => (
                      <button
                        key={gameName}
                        type="button"
                        onClick={() => setPlayerMatchFilter(gameName)}
                        style={{
                          background: playerMatchFilter.toLowerCase() === gameName.toLowerCase() ? 'var(--red-primary)' : '#0d1322',
                          color: '#fff',
                          border: playerMatchFilter.toLowerCase() === gameName.toLowerCase() ? '1px solid var(--red-glow)' : '1px solid #1e293b',
                          padding: '6px 14px',
                          borderRadius: '20px',
                          fontSize: '12px',
                          fontWeight: '700',
                          cursor: 'pointer'
                        }}
                      >
                        {gameName} ({matches.filter((m) => (m.game || '').toLowerCase() === gameName.toLowerCase()).length})
                      </button>
                    ))}
                </div>

                <div className="dash-list-col">
                  {filteredMatches.length === 0 ? (
                    <div className="dash-empty-state">
                      Aucun tournoi ni match trouvé pour cette sélection ({playerMatchFilter === 'my-game' ? myGame : playerMatchFilter}).
                    </div>
                  ) : (
                    filteredMatches.map((m) => {
                      const isMyGame = (m.game || '').toLowerCase() === myGame.toLowerCase();
                      const myInvite = findMyInviteInMatch(m);
                      const isInvited = Boolean(myInvite);
                      const hasExplicitInviteList = Array.isArray(m.invitedPlayers) && m.invitedPlayers.length > 0;
                      const canRespondRsvp = isInvited || (!hasExplicitInviteList && isMyGame);
                      const playedThisMatch = didPlayerPlayMatch(m);
                      const myStatInMatch = getMyStatInMatch(m);
                      const isConfirmed = isInvited
                        ? myInvite.status === 'accepted'
                        : (m.confirmedPlayers || []).some((g) => g?.trim().toLowerCase() === myGamertagLower);
                      const isDeclinedInvite = myInvite?.status === 'declined';
                      const isLive = m.status === 'live';
                      const isFinished = m.status === 'finished';
                      const isCancelled = m.status === 'cancelled';
                      const invitesList = Array.isArray(m.invitedPlayers) ? m.invitedPlayers : [];

                      return (
                        <div
                          className="dash-list-item-row"
                          key={m._id}
                          style={{
                            borderLeft: isCancelled
                              ? '4px solid #64748b'
                              : playedThisMatch && isFinished
                                ? '4px solid #38bdf8'
                                : (isMyGame || isInvited)
                                  ? '4px solid #22c55e'
                                  : '4px solid #334155',
                            background: isCancelled ? 'rgba(15, 23, 42, 0.5)' : (isMyGame || isInvited) ? 'rgba(34, 197, 94, 0.03)' : undefined,
                            opacity: isCancelled ? 0.72 : 1
                          }}
                        >
                          <div className="dash-item-left" style={{ flex: 1 }}>
                            <div className="dash-wolf-badge-tiny" style={{ background: (isMyGame || isInvited) ? 'rgba(34,197,94,0.15)' : undefined }}>
                              <WolfLogo size={18} />
                            </div>
                            <div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                <span className="dash-item-title">
                                  {m.game} : {formatMatchTitle(m)}
                                </span>
                                <span
                                  style={{
                                    fontSize: '10px',
                                    fontWeight: '800',
                                    padding: '2px 8px',
                                    borderRadius: '4px',
                                    background: isCancelled
                                      ? 'rgba(100, 116, 139, 0.2)'
                                      : (isMyGame || isInvited)
                                        ? 'rgba(34, 197, 94, 0.15)'
                                        : 'rgba(148, 163, 184, 0.15)',
                                    color: isCancelled ? '#94a3b8' : (isMyGame || isInvited) ? '#4ade80' : '#94a3b8',
                                    border: isCancelled ? '1px solid #475569' : (isMyGame || isInvited) ? '1px solid #22c55e' : '1px solid #475569'
                                  }}
                                >
                                  {isCancelled
                                    ? 'ANNULÉ'
                                    : playedThisMatch && isFinished
                                      ? 'MATCH JOUÉ [TITULAIRE]'
                                      : isInvited
                                        ? (isMyGame ? 'CONVOQUÉ [ROSTER DWT]' : `CONVOQUÉ INTER-JEUX (${m.game.toUpperCase()})`)
                                        : isMyGame
                                          ? 'ÉLIGIBLE [ROSTER DWT]'
                                          : `SPECTATEUR (${m.game.toUpperCase()})`}
                                </span>
                                {!isFinished && !isCancelled && m.lineupStatus === 'validated' && (
                                  <span style={{ fontSize: '10px', fontWeight: '800', padding: '2px 6px', borderRadius: '4px', background: 'rgba(56, 189, 248, 0.16)', color: '#38bdf8' }}>
                                    FEUILLE VALIDÉE
                                  </span>
                                )}
                                <span style={{ fontSize: '11px', color: '#94a3b8' }}>Format : {m.format || 'BO3'}</span>
                              </div>

                              <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                                Tournoi : <strong style={{ color: '#cbd5e1' }}>{m.tournamentName || 'DWT Championship'}</strong> • Date : {new Date(m.matchDate).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                                {isFinished && hasMatchScore(m) && ` • Score Final : ${formatMatchScore(m)}`}
                                {isFinished && !hasMatchScore(m) && ' • Partie terminée (Sans Score)'}
                                {isCancelled && m.cancellationReason && ` • Motif : ${m.cancellationReason}`}
                              </div>

                              {m.notes && (
                                <div style={{ fontSize: '11px', color: '#cbd5e1', marginTop: '4px' }}>
                                  Consignes staff : {m.notes}
                                </div>
                              )}

                              {invitesList.length > 0 && (
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', marginTop: '6px', alignItems: 'center' }}>
                                  <span style={{ fontSize: '11px', color: '#94a3b8' }}>Effectif convoqué :</span>
                                  {invitesList.map((inv) => {
                                    const invAcc = inv.status === 'accepted';
                                    const invDec = inv.status === 'declined';
                                    return (
                                      <span
                                        key={inv.gamertag}
                                        style={{
                                          fontSize: '10px',
                                          fontWeight: '800',
                                          padding: '2px 7px',
                                          borderRadius: '10px',
                                          background: invAcc ? 'rgba(34, 197, 94, 0.2)' : invDec ? 'rgba(239, 68, 68, 0.16)' : 'rgba(245, 158, 11, 0.14)',
                                          border: invAcc ? '1px solid #22c55e' : invDec ? '1px solid #ef4444' : '1px solid #f59e0b',
                                          color: invAcc ? '#4ade80' : invDec ? '#f87171' : '#fbbf24'
                                        }}
                                      >
                                        {inv.gamertag} ({invAcc ? 'Accepté' : invDec ? 'Refusé' : 'Attente'})
                                      </span>
                                    );
                                  })}
                                </div>
                              )}

                              {isFinished && myStatInMatch && (() => {
                                const gMeta = getGameStatLabels(m.game);
                                return (
                                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginTop: '6px', padding: '6px 10px', borderRadius: '6px', background: 'rgba(56, 189, 248, 0.08)', border: '1px solid rgba(56, 189, 248, 0.25)', fontSize: '11px', color: '#cbd5e1' }}>
                                  <span>Mes Stats ({myStatInMatch.agentOrChampion}) :</span>
                                  <span>{gMeta.kdaLabel} <strong style={{ color: '#fff' }}>{myStatInMatch.kills}/{myStatInMatch.deaths}/{myStatInMatch.assists}</strong></span>
                                  <span>{gMeta.ratingLabel} <strong style={{ color: '#facc15' }}>{myStatInMatch.rating}</strong></span>
                                  <span>{gMeta.col4Label} <strong style={{ color: '#22c55e' }}>{myStatInMatch.acs}</strong></span>
                                  {myStatInMatch.mvpBadge && <strong style={{ color: '#ff4d4d' }}>MVP</strong>}
                                </div>
                                );
                              })()}

                              {canRespondRsvp && !isFinished && !isCancelled && (
                                <div style={{ fontSize: '11px', color: isConfirmed ? '#4ade80' : isDeclinedInvite ? '#f87171' : '#fbbf24', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                  <CheckCircle2 size={13} />
                                  <span>
                                    Votre statut : <strong>{isConfirmed ? 'Accepté pour jouer ce match' : isDeclinedInvite ? 'Décliné' : 'En attente de votre confirmation'}</strong> ({m.confirmedPlayers?.length || 0} accepté(s))
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>

                          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                            {/* Confirmation Accepter / Refuser pour joueurs convoqués (ou roster ouvert) */}
                            {isCancelled ? (
                              <span style={{ fontSize: '11px', color: '#94a3b8', padding: '6px 10px', background: '#0a0d16', borderRadius: '4px', border: '1px solid #334155', fontWeight: '700' }}>
                                Match Annulé
                              </span>
                            ) : canRespondRsvp && !isFinished ? (
                              <>
                                <button
                                  type="button"
                                  disabled={isPlayerMatchBanned}
                                  onClick={() => handleRsvpMatch(m._id, 'confirmed')}
                                  style={{
                                    background: isConfirmed ? '#16a34a' : 'rgba(34, 197, 94, 0.16)',
                                    border: '1px solid #22c55e',
                                    color: '#ffffff',
                                    padding: '6px 13px',
                                    borderRadius: '6px',
                                    fontSize: '12px',
                                    fontWeight: '800',
                                    cursor: isPlayerMatchBanned ? 'not-allowed' : 'pointer',
                                    opacity: isPlayerMatchBanned ? 0.5 : 1,
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '6px'
                                  }}
                                  title={isPlayerMatchBanned ? 'Suspension matchs active' : ''}
                                >
                                  <Check size={14} />
                                  <span>{isConfirmed ? 'Accepté' : isPlayerMatchBanned ? 'Suspendu' : 'Accepter'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRsvpMatch(m._id, 'declined')}
                                  style={{
                                    background: isDeclinedInvite ? '#dc2626' : 'rgba(239, 68, 68, 0.14)',
                                    border: '1px solid rgba(239, 68, 68, 0.55)',
                                    color: isDeclinedInvite ? '#fff' : '#f87171',
                                    padding: '6px 11px',
                                    borderRadius: '6px',
                                    fontSize: '12px',
                                    fontWeight: '800',
                                    cursor: 'pointer'
                                  }}
                                >
                                  {isDeclinedInvite ? 'Refusé' : 'Refuser'}
                                </button>
                              </>
                            ) : isFinished ? (
                              <>
                                <span style={{ fontSize: '11px', color: playedThisMatch ? '#4ade80' : '#94a3b8', padding: '6px 10px', background: '#0a0d16', borderRadius: '4px', border: playedThisMatch ? '1px solid rgba(34,197,94,0.4)' : '1px solid #1e293b', fontWeight: '700' }}>
                                  {playedThisMatch ? 'Match Joué • Stats Prêtes' : 'Match Terminé'}
                                </span>
                                {playedThisMatch && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setTargetPerfMatchId(m._id);
                                      setActiveNav('Mes Performances');
                                    }}
                                    style={{
                                      background: 'rgba(56, 189, 248, 0.16)',
                                      border: '1px solid #38bdf8',
                                      color: '#38bdf8',
                                      padding: '6px 12px',
                                      borderRadius: '6px',
                                      fontSize: '12px',
                                      fontWeight: '800',
                                      cursor: 'pointer',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '5px'
                                    }}
                                  >
                                    <Film size={13} /> Mon Highlight Prive & Rapport
                                  </button>
                                )}
                              </>
                            ) : (
                              <span style={{ fontSize: '11px', color: '#64748b', padding: '6px 10px', background: '#0a0d16', borderRadius: '4px', border: '1px solid #1e293b' }}>
                                Spectateur uniquement
                              </span>
                            )}

                            {!isCancelled && (
                              <button
                                className="btn-rejoindre"
                                style={{ padding: '6px 14px', fontSize: '12px' }}
                                onClick={() => handleJoinMatch(m)}
                              >
                                {isLive ? 'Regarder LIVE' : isFinished ? 'Revoir le Match Complet & Stats' : 'Détails Match'}
                              </button>
                            )}

                            {m.status === 'upcoming' && (
                              <button
                                className="btn-mark-read"
                                style={{ padding: '6px 12px', fontSize: '12px' }}
                                onClick={() => setActiveNav('Pronostics')}
                              >
                                Pronostiquer
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })()}

          {/* =========================================================================
              VUE NOUVELLE : MON ÉQUIPE & ROSTER OFFICIEL
              ========================================================================= */}
          {activeNav === 'Mon Équipe' && (
            <div className="dash-card">
              <div className="dash-card-header" style={{ flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <h2 className="dash-card-title" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Users size={22} color="var(--red-primary)" /> Roster Officiel : {myGame} ({myTeammates.length} joueurs)
                  </h2>
                  <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>
                    Retrouvez vos coéquipiers, capitaines et remplaçants pour votre discipline esportive.
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-dash-approve"
                  style={{ background: 'rgba(56, 189, 248, 0.15)', border: '1px solid #38bdf8', color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', fontSize: '12px' }}
                  onClick={() => setActiveNav('Messagerie Staff')}
                >
                  <MessageSquare size={14} /> Contacter le Staff / Capitaine
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '16px', margin: '20px 0' }}>
                {myTeammates.length === 0 ? (
                  <div className="dash-empty-state" style={{ gridColumn: '1 / -1' }}>
                    Aucun coéquipier répertorié pour le moment dans la division {myGame}. L'administration est en train de finaliser la composition.
                  </div>
                ) : (
                  myTeammates.map((player) => {
                    const isMe = (player.gamertag || '').toLowerCase() === (user?.gamertag || '').toLowerCase();

                    return (
                      <div
                        key={player._id}
                        style={{
                          background: isMe ? 'linear-gradient(135deg, rgba(230,0,0,0.1), #0a0d14)' : '#0a0d14',
                          border: isMe ? '1px solid rgba(230,0,0,0.4)' : '1px solid #1a2336',
                          borderRadius: '10px',
                          padding: '18px',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '12px',
                          position: 'relative'
                        }}
                      >
                        {isMe && (
                          <div style={{ position: 'absolute', top: '12px', right: '12px', background: 'var(--red-primary)', color: '#fff', fontSize: '10px', fontWeight: '900', padding: '2px 8px', borderRadius: '4px', textTransform: 'uppercase' }}>
                            Vous
                          </div>
                        )}

                        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                          <img
                            src={getImageUrl(player.avatar) || 'https://images.unsplash.com/photo-1566492031773-4f4e44671857?auto=format&fit=crop&w=400&q=80'}
                            alt={player.gamertag}
                            style={{ width: '56px', height: '56px', borderRadius: '50%', objectFit: 'cover', border: '2px solid rgba(255,255,255,0.1)' }}
                          />
                          <div>
                            <div style={{ fontSize: '16px', fontWeight: '900', color: '#ffffff' }}>
                              {player.gamertag}
                            </div>
                            <div style={{ fontSize: '12px', color: 'var(--red-primary)', fontWeight: '700' }}>
                              {player.role || 'Joueur Compétitif'}
                            </div>
                            <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}>
                              Rang : <strong style={{ color: '#cbd5e1' }}>{player.rank || player.wolfRank || 'Compétiteur'}</strong>
                            </div>
                          </div>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', background: '#05070c', padding: '10px', borderRadius: '6px', border: '1px solid #131926', fontSize: '11px' }}>
                          <div>
                            <span style={{ color: '#64748b' }}>Statut : </span>
                            <span style={{ color: player.isStarter ? '#4ade80' : '#fbbf24', fontWeight: '700' }}>
                              {player.isStarter ? 'Titulaire' : 'Remplaçant'}
                            </span>
                          </div>
                          <div>
                            <span style={{ color: '#64748b' }}>Nationalité : </span>
                            <span style={{ color: '#fff', fontWeight: '700' }}>{player.nationality || 'TN'}</span>
                          </div>
                          <div>
                            <span style={{ color: '#64748b' }}>{player.stats?.winRate ? 'Winrate : ' : 'Grade Meute : '}</span>
                            <span style={{ color: '#38bdf8', fontWeight: '700' }}>{player.stats?.winRate || player.wolfRank || 'Membre'}</span>
                          </div>
                          <div>
                            <span style={{ color: '#64748b' }}>{player.stats?.kda ? 'KDA : ' : 'Points / Matchs : '}</span>
                            <span style={{ color: '#c084fc', fontWeight: '700' }}>
                              {player.stats?.kda || `${Number(player.wolfPoints || 0)} pts (${Number(player.gamesPlayed || 0)} M)`}
                            </span>
                          </div>
                        </div>

                        <div style={{ display: 'flex', gap: '8px', marginTop: 'auto' }}>
                          {player.socialLinks?.discord && (
                            <div style={{ fontSize: '11px', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '4px' }}>
                              <Shield size={12} color="#38bdf8" /> {player.socialLinks.discord}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* =========================================================================
              VUE NOUVELLE : PLANNING DES ENTRAÎNEMENTS & SCRIMS
              ========================================================================= */}
          {activeNav === 'Planning & Scrims' && (
            <div className="dash-card">
              <div className="dash-card-header" style={{ flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <h2 className="dash-card-title" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Clock size={22} color="var(--red-primary)" /> Planning des Scrims & Entraînements
                  </h2>
                  <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>
                    Planning officiel des entraînements de la semaine pour votre division {myGame}. Confirmez votre présence obligatoire 24h avant chaque session.
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <a
                    href="https://discord.gg/darkwolfteam"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-dash-approve"
                    style={{ background: 'rgba(56, 189, 248, 0.15)', border: '1px solid #38bdf8', color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', fontSize: '12px', textDecoration: 'none' }}
                  >
                    <ExternalLink size={14} /> Salon Vocal Discord Tryouts
                  </a>
                </div>
              </div>

              <div className="dash-list-col" style={{ marginTop: '20px' }}>
                {[
                  {
                    id: 'scrim-1',
                    title: `Scrim Officiel 5v5 vs Team Vitality Academy (${myGame})`,
                    date: 'Mardi 20h30 - 23h00',
                    location: 'Discord Salon Vocal Scrims #01 (Arène DWT)',
                    type: 'Match d Entraînement Compétitif (BO3)',
                    objective: 'Travail des exécutions de sites et communication sous pression.'
                  },
                  {
                    id: 'scrim-2',
                    title: `Session Théorie, Analyse VOD & Stratégies (${myGame})`,
                    date: 'Jeudi 19h30 - 21h30',
                    location: 'Discord Salon Conférence & Écran Partagé',
                    type: 'VOD Review & Débrief Staff',
                    objective: 'Correction des erreurs de positionnement et calage des timers d utilitaires.'
                  },
                  {
                    id: 'scrim-3',
                    title: `Warmup Équipe & Scrim Pratique vs Karmine Corp Youth (${myGame})`,
                    date: 'Dimanche 18h00 - 21h00',
                    location: 'Discord Salon Vocal Scrims #02',
                    type: 'Scrim Préparatoire de Tournoi (BO5)',
                    objective: 'Répétition générale avant les qualifications officielles du week-end.'
                  }
                ].map((scrim) => {
                  const status = scrimAttendance[scrim.id] || 'pending';

                  return (
                    <div
                      key={scrim.id}
                      className="dash-list-item-row"
                      style={{
                        borderLeft: status === 'confirmed' ? '4px solid #22c55e' : status === 'declined' ? '4px solid #ef4444' : '4px solid #f59e0b',
                        background: status === 'confirmed' ? 'rgba(34,197,94,0.03)' : undefined
                      }}
                    >
                      <div className="dash-item-left" style={{ flex: 1 }}>
                        <div className="dash-wolf-badge-tiny" style={{ background: 'rgba(56,189,248,0.15)' }}>
                          <Clock size={18} color="#38bdf8" />
                        </div>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span className="dash-item-title">{scrim.title}</span>
                            <span style={{ fontSize: '10px', fontWeight: '800', padding: '2px 8px', borderRadius: '4px', background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8', border: '1px solid #38bdf8' }}>
                              {scrim.type}
                            </span>
                          </div>
                          <div style={{ fontSize: '12px', color: '#cbd5e1', marginTop: '4px' }}>
                            Horaire : <strong style={{ color: '#fff' }}>{scrim.date}</strong> • Lieu : <span style={{ color: '#38bdf8' }}>{scrim.location}</span>
                          </div>
                          <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}>
                            Objectif : {scrim.objective}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <button
                          type="button"
                          onClick={() => handleToggleScrimAttendance(scrim.id, 'confirmed')}
                          style={{
                            background: status === 'confirmed' ? '#16a34a' : 'rgba(34, 197, 94, 0.15)',
                            border: '1px solid #22c55e',
                            color: '#ffffff',
                            padding: '6px 14px',
                            borderRadius: '6px',
                            fontSize: '12px',
                            fontWeight: '700',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}
                        >
                          <Check size={14} />
                          <span>{status === 'confirmed' ? 'Présent ✓' : 'Confirmer Présence'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleScrimAttendance(scrim.id, 'declined')}
                          style={{
                            background: status === 'declined' ? 'rgba(239, 68, 68, 0.3)' : 'transparent',
                            border: '1px solid #ef4444',
                            color: '#f87171',
                            padding: '6px 12px',
                            borderRadius: '6px',
                            fontSize: '12px',
                            cursor: 'pointer'
                          }}
                        >
                          Signaler Absence
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* =========================================================================
              VUE NOUVELLE : KIT JOUEUR & CHARTE DE L'ÉQUIPE
              ========================================================================= */}
          {activeNav === 'Kit Joueur & Charte' && (
            <div className="dash-card">
              <div className="dash-card-header" style={{ flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <h2 className="dash-card-title" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Shield size={22} color="var(--red-primary)" /> Kit Joueur Officiel & Charte Esport
                  </h2>
                  <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>
                    Téléchargez vos ressources graphiques officielles pour vos streams, réseaux sociaux et tournois.
                  </div>
                </div>
              </div>

              {/* Grid des packs de ressources à télécharger */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px', margin: '20px 0' }}>
                {[
                  {
                    title: 'Pack Logos Officiels HD',
                    desc: 'Logos Dark Wolf Team en haute résolution, fonds transparents PNG et formats vectoriels SVG.',
                    tag: 'Graphismes & Identité',
                    actionLabel: 'Télécharger le Pack Logos'
                  },
                  {
                    title: 'Overlays Streaming DWT',
                    desc: 'Cadres webcam animés, barres HUD, bannières d attente et écrans de pause aux couleurs de la Meute.',
                    tag: 'Twitch / Kick / YouTube',
                    actionLabel: 'Télécharger les Overlays'
                  },
                  {
                    title: 'Bannières Réseaux Sociaux',
                    desc: 'Habillages officiels pour Twitter / X, bannières Discord personnalisables avec votre gamertag.',
                    tag: 'Réseaux & Branding',
                    actionLabel: 'Télécharger les Bannières'
                  },
                  {
                    title: 'Charte & Règlement Compétitif',
                    desc: 'Règlement intérieur de l équipe : ponctualité, engagement tournois, code de conduite et fair-play.',
                    tag: 'Document Officiel',
                    actionLabel: 'Consulter la Charte (PDF)'
                  }
                ].map((item, idx) => (
                  <div
                    key={idx}
                    style={{
                      background: '#0a0d14',
                      border: '1px solid #1a2336',
                      borderRadius: '10px',
                      padding: '20px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '12px'
                    }}
                  >
                    <span style={{ fontSize: '10px', fontWeight: '800', color: 'var(--red-primary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      {item.tag}
                    </span>
                    <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800', color: '#fff' }}>
                      {item.title}
                    </h3>
                    <p style={{ margin: 0, fontSize: '12px', color: '#94a3b8', lineHeight: 1.5 }}>
                      {item.desc}
                    </p>
                    <button
                      type="button"
                      onClick={() => showToast(`Téléchargement initié : ${item.title}`, 'info')}
                      style={{
                        marginTop: 'auto',
                        background: 'rgba(230, 0, 0, 0.15)',
                        border: '1px solid var(--red-primary)',
                        color: '#ffffff',
                        padding: '10px 16px',
                        borderRadius: '6px',
                        fontSize: '12px',
                        fontWeight: '800',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px'
                      }}
                    >
                      <Download size={14} />
                      <span>{item.actionLabel}</span>
                    </button>
                  </div>
                ))}
              </div>

              {/* Reglement Officiel & Dossier Disciplinaire Dynamique */}
              <div style={{ background: '#05070c', border: '1px solid #1e293b', borderRadius: '10px', padding: '20px', marginTop: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
                  <h4 style={{ margin: 0, fontSize: '14px', fontWeight: '800', color: '#fff', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    Reglement Officiel Dark Wolf Team & Bareme des Sanctions :
                  </h4>
                  <span style={{ fontSize: '12px', fontWeight: '800', padding: '4px 10px', borderRadius: '999px', background: isPlayerMatchBanned ? 'rgba(230,0,0,0.18)' : 'rgba(34,197,94,0.14)', color: isPlayerMatchBanned ? '#f87171' : '#4ade80', border: isPlayerMatchBanned ? '1px solid #ef4444' : '1px solid rgba(34,197,94,0.4)' }}>
                    Vos Avertissements : {moderationStatus?.sanctionState?.warningCount || 0} / 7
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px', marginBottom: '16px', fontSize: '11px' }}>
                  <div style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.35)', borderRadius: '8px', padding: '10px', color: '#fde68a' }}>
                    <strong>3 Avertissements :</strong> Interdiction de participer aux tournois et matchs (meme amicaux) pendant <strong>1 semaine</strong>.
                  </div>
                  <div style={{ background: 'rgba(249,115,22,0.08)', border: '1px solid rgba(249,115,22,0.35)', borderRadius: '8px', padding: '10px', color: '#fed7aa' }}>
                    <strong>5 Avertissements :</strong> Fermeture de votre <strong>Espace Joueur pendant 2 semaines</strong>.
                  </div>
                  <div style={{ background: 'rgba(230,0,0,0.1)', border: '1px solid rgba(230,0,0,0.4)', borderRadius: '8px', padding: '10px', color: '#fecaca' }}>
                    <strong>7 Avertissements :</strong> Retrait et sortie definitive de l equipe Dark Wolf Team.
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px', fontSize: '12px', color: '#cbd5e1' }}>
                  {(moderationStatus?.rules || []).map((r, i) => (
                    <div key={r._id || i} style={{ background: 'rgba(255,255,255,0.02)', padding: '12px', borderRadius: '6px', borderLeft: '3px solid var(--red-primary)' }}>
                      <strong style={{ color: '#fff' }}>{i + 1}. {r.title} :</strong>{' '}
                      {r.tunisianCodeLabel && (
                        <span style={{ display: 'inline-block', fontSize: '10px', padding: '1px 6px', borderRadius: '4px', background: 'rgba(230,0,0,0.16)', color: '#fca5a5', marginRight: '4px' }}>
                          {r.tunisianCodeLabel}
                        </span>
                      )}
                      {r.description}
                    </div>
                  ))}
                  <div style={{ background: 'rgba(230,0,0,0.08)', padding: '12px', borderRadius: '6px', borderLeft: '3px solid var(--red-primary)', gridColumn: '1 / -1', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                    <div>
                      <strong style={{ color: '#fff' }}>Regle du Pseudo Unifie (Obligatoire) :</strong>{' '}
                      Votre pseudonyme doit être strictement identique dans votre <strong>Espace Joueur DWT</strong>, sur votre compte <strong>Discord officiel</strong> et dans <strong>tous les jeux</strong> auxquels vous participez ({user?.gamertag || 'Gamertag'}).
                    </div>
                    <button
                      type="button"
                      className="btn-mark-read"
                      onClick={() => setShowEditProfileModal(true)}
                      style={{ padding: '6px 12px', fontSize: '11px', whiteSpace: 'nowrap' }}
                    >
                      {computeUnifiedNicknameCheck(user || {}).compliant ? 'Identité Certifiée' : 'Synchroniser mon Pseudo ->'}
                    </button>
                  </div>
                </div>

                {(moderationStatus?.warnings || []).length > 0 && (
                  <div style={{ marginTop: '16px', borderTop: '1px solid #1e293b', paddingTop: '12px' }}>
                    <div style={{ fontSize: '12px', fontWeight: '800', color: '#fbbf24', marginBottom: '8px' }}>
                      Historique de vos avertissements ({moderationStatus.warnings.length})
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      {moderationStatus.warnings.map((w) => (
                        <div key={w._id} style={{ background: '#070a12', border: '1px solid #1e293b', borderRadius: '6px', padding: '8px 10px', fontSize: '11px', color: '#cbd5e1', opacity: w.isRevoked ? 0.55 : 1 }}>
                          <strong style={{ color: '#fff' }}>Avertissement #{w.warningNumberAtIssue}</strong>
                          {w.isRevoked ? ' [ANNULE] ' : ' '} — {w.ruleTitle} | Motif : {w.reason} ({new Date(w.createdAt).toLocaleDateString('fr-FR')})
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* =========================================================================
              VUE 6 : MA BOUTIQUE / MES COMMANDES
              ========================================================================= */}
          {activeNav === 'Ma Boutique' && (
            <div className="dash-card">
              <div className="dash-card-header">
                <span className="dash-card-title">Mes Commandes Boutique ({myOrders.length})</span>
                <button
                  className="btn-rejoindre"
                  style={{ padding: '6px 14px', fontSize: '12px' }}
                  onClick={() => {
                    API.post('/missions/track-activity', {
                      actionType: 'visit_shop',
                      detail: 'dashboard-shop-btn'
                    })
                      .then(() => refreshMissionsAndActivities())
                      .catch(() => {});
                    if (onBackToSite) onBackToSite();
                    setTimeout(() => {
                      document.querySelector('#shop')?.scrollIntoView({ behavior: 'smooth' });
                    }, 200);
                  }}
                >
                  Visiter le Shop Dark Lab →
                </button>
              </div>
              <div className="dash-list-col">
                {myOrders.length === 0 ? (
                  <div className="dash-empty-state">
                    Vous n'avez pas encore passé de commande. Découvrez les équipements officiels sur la Boutique Dark Lab !
                  </div>
                ) : (
                  myOrders.map((ord) => (
                    <div className="dash-list-item-row" key={ord._id}>
                      <div className="dash-item-left">
                        <img src={getImageUrl(ord.orderItems?.[0]?.image) || 'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?auto=format&fit=crop&w=200&q=80'} alt="" className="dash-avatar-tiny" />
                        <div>
                          <div className="dash-item-title">
                            {ord.orderItems?.map((it) => `${it.name} x${it.qty}`).join(', ')} (Total: {Number(ord.totalPrice || 0).toFixed(2)} TND)
                          </div>
                          <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '2px' }}>
                            Destinataire : <strong style={{ color: '#e2e8f0' }}>{ord.shippingAddress?.fullName}</strong>
                            {ord.shippingAddress?.phone ? ` • Tel : ${ord.shippingAddress.phone}` : ''}
                            {ord.shippingAddress?.address ? ` • Livraison : ${ord.shippingAddress.address}, ${ord.shippingAddress.city} (${ord.shippingAddress.postalCode})` : ''}
                          </div>
                          <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                            Statut : <span style={{ color: 'var(--red-primary)', fontWeight: '700' }}>{ord.orderStatus}</span> • Date: {new Date(ord.createdAt).toLocaleDateString('fr-FR')}
                          </div>
                        </div>
                      </div>
                      <span className="inventory-badge-recu">
                        {ord.orderStatus === 'delivered' ? 'Livré' : 'En cours'}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* =========================================================================
              VUE 7 : ACTUALITÉS
              ========================================================================= */}
          {activeNav === 'Actualités' && (
            <div className="dash-card">
              <div className="dash-card-header">
                <span className="dash-card-title">Toutes les Actualités de la Meute ({newsList.length})</span>
                <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                  {newsList.filter((n) => !readNewsIds.includes(n._id)).length} non lues
                </span>
              </div>
              <div className="dash-list-col">
                {newsList.map((item) => (
                  <div className="dash-list-item-row" key={item._id}>
                    <div className="dash-item-left">
                      <div className="dash-wolf-badge-tiny">
                        <WolfLogo size={18} />
                      </div>
                      <div>
                        <div className="dash-item-title">{item.title}</div>
                        <div style={{ fontSize: '12px', color: '#64748b' }}>
                          Catégorie: {item.category || 'Esport'} | {item.createdAt ? new Date(item.createdAt).toLocaleDateString('fr-FR') : 'Récent'}
                        </div>
                      </div>
                    </div>
                    <button
                      className="btn-mark-read"
                      onClick={() => handleMarkAsRead(item._id)}
                    >
                      {readNewsIds.includes(item._id) ? 'Lu ✓' : 'Marquer comme lu →'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* =========================================================================
              VUE 8 : MESSAGERIE OFFICIELLE (STAFF & COÉQUIPIERS DE MÊME JEU)
              ========================================================================= */}
          {(activeNav === 'Messagerie Staff' || activeNav === 'Messagerie & Équipe') && (() => {
            const staffList = chatConversations.filter(
              (c) => c.isStaff || c.user?.role === 'admin' || c.user?.role === 'moderator'
            );
            const teammatesList = chatConversations.filter(
              (c) => !c.isStaff && c.user?.role !== 'admin' && c.user?.role !== 'moderator'
            );

            const filterQuery = chatContactSearch.trim().toLowerCase();
            const filteredStaff = staffList.filter((c) =>
              (c.user?.gamertag || '').toLowerCase().includes(filterQuery)
            );
            const filteredTeammates = teammatesList.filter((c) =>
              (c.user?.gamertag || '').toLowerCase().includes(filterQuery) ||
              (c.user?.favoriteGame || '').toLowerCase().includes(filterQuery)
            );

            return (
              <div className="chat-container">
                {/* Colonne de Gauche : Liste des Contacts (Staff & Coéquipiers) */}
                <div className="chat-user-list">
                  <div className="chat-user-header">
                    <div className="chat-user-title">
                      <span>Messagerie & Contacts</span>
                      <span style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        fontSize: '11px',
                        color: '#10b981',
                        fontWeight: '700',
                        textTransform: 'none'
                      }}>
                        <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#10b981', boxShadow: '0 0 6px #10b981' }} />
                        Actif
                      </span>
                    </div>
                    <div style={{ position: 'relative', marginTop: '4px' }}>
                      <Search size={14} style={{ position: 'absolute', left: '10px', top: '10px', color: '#64748b' }} />
                      <input
                        type="text"
                        className="chat-search-input"
                        placeholder="Rechercher contact ou coéquipier..."
                        value={chatContactSearch}
                        onChange={(e) => setChatContactSearch(e.target.value)}
                        style={{ paddingLeft: '32px' }}
                      />
                    </div>
                  </div>

                  <div className="chat-players-scroll wp-scrollbar">
                    {/* SECTION 1 : STAFF & DIRECTION */}
                    <div style={{ padding: '10px 14px 4px', fontSize: '11px', fontWeight: '800', color: '#64748b', letterSpacing: '0.6px', textTransform: 'uppercase' }}>
                      Direction & Staff DWT
                    </div>

                    {filteredStaff.length === 0 ? (
                      <div style={{ padding: '10px 16px', fontSize: '12px', color: '#64748b' }}>
                        Aucun membre du staff trouvé
                      </div>
                    ) : (
                      filteredStaff.map((conv) => {
                        const isSelected = activeContact?._id === conv.user?._id;
                        return (
                          <div
                            key={conv.user?._id}
                            className={`chat-user-item ${isSelected ? 'active' : ''}`}
                            onClick={() => handleSelectContact(conv.user)}
                          >
                            <div className="dash-wolf-badge-tiny" style={{ background: '#0a0d16', border: '1px solid #e60000', width: '36px', height: '36px', flexShrink: 0 }}>
                              <WolfLogo size={20} />
                            </div>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '2px' }}>
                                <span style={{ fontWeight: '800', color: '#fff', fontSize: '13px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                  {conv.user?.gamertag || 'Direction DWT'}
                                </span>
                                {conv.unreadCount > 0 && (
                                  <span style={{ background: 'var(--red-primary)', color: '#fff', borderRadius: '10px', padding: '1px 6px', fontSize: '10px', fontWeight: '800' }}>
                                    {conv.unreadCount}
                                  </span>
                                )}
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '2px' }}>
                                <span style={{ background: 'rgba(230, 0, 0, 0.2)', color: '#ff4d4d', border: '1px solid rgba(230, 0, 0, 0.4)', borderRadius: '4px', fontSize: '9px', padding: '1px 5px', fontWeight: '800' }}>
                                  STAFF OFFICIEL
                                </span>
                              </div>
                              <div style={{ fontSize: '11px', color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {conv.lastMessage?.mediaType === 'audio'
                                  ? 'Message vocal'
                                  : conv.lastMessage?.mediaType === 'image'
                                  ? 'Photo'
                                  : conv.lastMessage?.mediaType === 'video'
                                  ? 'Vidéo'
                                  : conv.lastMessage?.content || 'Canal officiel d\'échange'}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}

                    {/* SECTION 2 : COÉQUIPIERS DE MÊME JEU */}
                    <div style={{ padding: '16px 14px 4px', fontSize: '11px', fontWeight: '800', color: '#64748b', letterSpacing: '0.6px', textTransform: 'uppercase' }}>
                      Coéquipiers • {(myGame || 'Mon Jeu').toUpperCase()}
                    </div>

                    {filteredTeammates.length === 0 ? (
                      <div style={{ padding: '10px 16px', fontSize: '12px', color: '#64748b', lineHeight: 1.4 }}>
                        Aucun autre joueur enregistré sur {myGame || 'ce jeu'} pour le moment.
                      </div>
                    ) : (
                      filteredTeammates.map((conv) => {
                        const isSelected = activeContact?._id === conv.user?._id;
                        return (
                          <div
                            key={conv.user?._id}
                            className={`chat-user-item ${isSelected ? 'active' : ''}`}
                            onClick={() => handleSelectContact(conv.user)}
                          >
                            <img
                              src={getImageUrl(conv.user?.avatar) || 'https://images.unsplash.com/photo-1566492031773-4f4e44671857?auto=format&fit=crop&w=150&q=80'}
                              alt=""
                              style={{ width: '36px', height: '36px', borderRadius: '50%', objectFit: 'cover', border: '1px solid #232c40', flexShrink: 0 }}
                            />
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '2px' }}>
                                <span style={{ fontWeight: '800', color: '#fff', fontSize: '13px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                  {conv.user?.gamertag}
                                </span>
                                {conv.unreadCount > 0 && (
                                  <span style={{ background: 'var(--red-primary)', color: '#fff', borderRadius: '10px', padding: '1px 6px', fontSize: '10px', fontWeight: '800' }}>
                                    {conv.unreadCount}
                                  </span>
                                )}
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '2px' }}>
                                <span style={{ background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8', border: '1px solid rgba(56, 189, 248, 0.3)', borderRadius: '4px', fontSize: '9px', padding: '1px 5px', fontWeight: '800' }}>
                                  COÉQUIPIER {conv.user?.favoriteGame ? `• ${conv.user.favoriteGame}` : ''}
                                </span>
                              </div>
                              <div style={{ fontSize: '11px', color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {conv.lastMessage?.mediaType === 'audio'
                                  ? 'Message vocal'
                                  : conv.lastMessage?.mediaType === 'image'
                                  ? 'Photo'
                                  : conv.lastMessage?.mediaType === 'video'
                                  ? 'Vidéo'
                                  : conv.lastMessage?.content || 'Cliquez pour discuter'}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Colonne de Droite : Fenêtre de Discussion */}
                <div className="chat-window">
                  <div className="chat-window-header">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      {activeContact?.role === 'admin' || activeContact?.role === 'moderator' ? (
                        <div className="dash-wolf-badge-tiny">
                          <WolfLogo size={20} />
                        </div>
                      ) : (
                        <img
                          src={getImageUrl(activeContact?.avatar) || 'https://images.unsplash.com/photo-1566492031773-4f4e44671857?auto=format&fit=crop&w=150&q=80'}
                          alt=""
                          style={{ width: '38px', height: '38px', borderRadius: '50%', objectFit: 'cover', border: '1px solid var(--red-primary)' }}
                        />
                      )}
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ fontWeight: '800', color: '#fff', fontSize: '15px' }}>
                            {activeContact?.gamertag ? `Discussion avec ${activeContact.gamertag}` : 'Messagerie Officielle DWT'}
                          </span>
                          {activeContact?.role === 'admin' || activeContact?.role === 'moderator' ? (
                            <span style={{ background: 'rgba(230, 0, 0, 0.2)', color: '#ff4d4d', border: '1px solid rgba(230, 0, 0, 0.4)', borderRadius: '4px', fontSize: '10px', padding: '1px 6px', fontWeight: '800' }}>
                              STAFF DIRECTION
                            </span>
                          ) : (
                            <span style={{ background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8', border: '1px solid rgba(56, 189, 248, 0.3)', borderRadius: '4px', fontSize: '10px', padding: '1px 6px', fontWeight: '800' }}>
                              COÉQUIPIER {activeContact?.favoriteGame || myGame}
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                          Canal sécurisé de messagerie instantanée, vocaux et fichiers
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
                      Canal Actif
                    </div>
                  </div>

                  <div className="chat-messages-scroll wp-scrollbar" ref={playerChatScrollRef}>
                    {chatMessages.length === 0 ? (
                      <div className="dash-empty-state" style={{ marginTop: 'auto', marginBottom: 'auto' }}>
                        <WolfLogo size={42} />
                        <div style={{ marginTop: '14px', fontWeight: '800', color: '#fff', fontSize: '16px' }}>
                          Bienvenue dans votre discussion avec {activeContact?.gamertag || 'le Staff'} !
                        </div>
                        <div style={{ marginTop: '6px', fontSize: '13px', color: '#94a3b8', maxWidth: '440px' }}>
                          Échangez des messages écrits, envoyez des notes vocales ou partagez des photos et vidéos.
                        </div>
                      </div>
                    ) : (
                      chatMessages.map((msg) => {
                        const isMine = (msg.sender?._id || msg.sender) === (user?._id || user);
                        const senderName = isMine
                          ? (user?.gamertag || 'Moi')
                          : (msg.sender?.gamertag || activeContact?.gamertag || 'Correspondant');

                        return (
                          <div key={msg._id} className={`chat-bubble ${isMine ? 'mine' : 'theirs'}`}>
                            <div className="chat-bubble-name">
                              {senderName}
                            </div>

                            {/* Fichier média / vocal */}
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

                  {/* Prévisualisation d'une pièce jointe sélectionnée */}
                  {selectedFile && (
                    <div className="chat-media-preview-bar">
                      <div className="chat-media-preview-content">
                        {fileType === 'image' && filePreview ? (
                          <img src={filePreview} alt="Aperçu" className="chat-media-thumb" />
                        ) : (
                          <div style={{ width: '42px', height: '42px', borderRadius: '6px', background: 'rgba(230,0,0,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ff4d4d', border: '1px solid var(--red-primary)' }}>
                            <Video size={20} />
                          </div>
                        )}
                        <div style={{ fontSize: '12px', color: '#cbd5e1' }}>
                          <div style={{ fontWeight: '700' }}>{selectedFile.name}</div>
                          <div style={{ fontSize: '10px', color: '#64748b' }}>
                            {(selectedFile.size / (1024 * 1024)).toFixed(2)} Mo • Prêt à envoyer
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleClearSelectedFile}
                        className="chat-media-remove-btn"
                        title="Retirer le fichier"
                      >
                        <X size={18} />
                      </button>
                    </div>
                  )}

                  {/* Suggestions de questions rapides (si staff sélectionné) */}
                  {(activeContact?.role === 'admin' || activeContact?.role === 'moderator') && (
                    <div className="chat-quick-prompts">
                      <button
                        type="button"
                        className="chat-prompt-pill"
                        onClick={() => setChatInput('Bonjour, quand a lieu la prochaine session de scrims ?')}
                      >
                        Horaires des scrims
                      </button>
                      <button
                        type="button"
                        className="chat-prompt-pill"
                        onClick={() => setChatInput('Bonjour, pouvez-vous me donner des nouvelles de ma commande de maillot ?')}
                      >
                        Info maillot / boutique
                      </button>
                      <button
                        type="button"
                        className="chat-prompt-pill"
                        onClick={() => setChatInput('Je confirme ma disponibilité pour le prochain tournoi !')}
                      >
                        Confirmation tournoi
                      </button>
                    </div>
                  )}

                  {/* Barre d'action et de saisie */}
                  <form className="chat-input-bar" onSubmit={handleSendPlayerMessage}>
                    {/* Input caché pour photo/vidéo */}
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleFileSelect}
                      accept="image/*,video/*"
                      style={{ display: 'none' }}
                    />

                    {isRecording ? (
                      <div className="chat-recording-bar">
                        <div className="chat-recording-indicator">
                          <span className="chat-recording-pulse" />
                          <span>Enregistrement vocal en cours... ({recordingDuration}s)</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <button
                            type="button"
                            onClick={handleCancelVoiceRecording}
                            className="chat-action-btn"
                            title="Annuler le vocal"
                            style={{ color: '#ef4444', borderColor: '#ef4444' }}
                          >
                            <Trash2 size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={handleFinishAndSendVoice}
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
                          onClick={() => fileInputRef.current?.click()}
                          className={`chat-action-btn ${selectedFile ? 'active' : ''}`}
                          title="Joindre une photo ou vidéo"
                          disabled={sendingMsg}
                        >
                          <Paperclip size={18} />
                        </button>

                        <input
                          type="text"
                          className="chat-input-field"
                          placeholder={
                            activeContact
                              ? `Écrire à ${activeContact.gamertag}...`
                              : 'Écrire un message...'
                          }
                          value={chatInput}
                          onChange={(e) => setChatInput(e.target.value)}
                          disabled={sendingMsg}
                        />

                        <button
                          type="button"
                          onClick={handleStartVoiceRecording}
                          className="chat-action-btn"
                          title="Enregistrer un message vocal"
                          disabled={sendingMsg}
                        >
                          <Mic size={18} />
                        </button>

                        <button
                          type="submit"
                          className="chat-send-btn"
                          disabled={sendingMsg || (!chatInput.trim() && !selectedFile)}
                          title="Envoyer"
                        >
                          <Send size={18} />
                        </button>
                      </>
                    )}
                  </form>
                </div>
              </div>
            );
          })()}

          {/* =========================================================================
              VUE : MES PERFORMANCES & HIGHLIGHTS PRIVES INDIVIDUELS
              ========================================================================= */}
          {activeNav === 'Mes Performances' && (
            <PlayerPerformancesSection
              user={user}
              initialMatchId={targetPerfMatchId}
              onClearInitialMatchId={() => setTargetPerfMatchId(null)}
              showToast={showToast}
            />
          )}
        </main>
      </div>

      {/* MODAL : EDITER LE PROFIL JOUEUR & IDENTITÉ UNIFIÉE */}
      <EditPlayerProfileModal
        isOpen={showEditProfileModal}
        onClose={() => setShowEditProfileModal(false)}
        user={user}
        onSaved={handleProfileSaved}
        showToast={showToast}
        onOpenCredentialRequest={() => setShowCredentialModal(true)}
      />

      {/* MODAL : DEMANDE MODIFICATION EMAIL / MOT DE PASSE AVEC DOUBLE VERIFICATION */}
      <PlayerCredentialRequestModal
        isOpen={showCredentialModal}
        onClose={() => setShowCredentialModal(false)}
        user={user}
        onUserUpdated={(updatedUser) => {
          if (updatedUser && user) {
            updateUser?.({ ...user, ...updatedUser });
          }
          fetchPlayerData();
        }}
        showToast={showToast}
      />

      {/* Visionnage du Match et Analyse 3 Colonnes */}
      {selectedLiveMatch && (
        <LiveMatchModal
          match={selectedLiveMatch}
          isOpen={Boolean(selectedLiveMatch)}
          currentPlayerGamertag={user?.gamertag || myRosterPlayer?.gamertag || user?.name || ''}
          onClose={() => {
            setSelectedLiveMatch(null);
            refreshMissionsAndActivities();
          }}
        />
      )}
    </div>
  );
};

export default PlayerDashboardPage;
