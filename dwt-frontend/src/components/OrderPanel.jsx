import React, { useState, useEffect, useMemo } from 'react';
import {
  MapPin,
  UserCheck,
  Phone,
  Mail,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Truck,
  ShieldCheck
} from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import API from '../services/api';

const TUNISIA_GOVERNORATES = [
  'Tunis',
  'Ariana',
  'Ben Arous',
  'Manouba',
  'Nabeul',
  'Zaghouan',
  'Bizerte',
  'Béja',
  'Jendouba',
  'Le Kef',
  'Siliana',
  'Sousse',
  'Monastir',
  'Mahdia',
  'Sfax',
  'Kairouan',
  'Kasserine',
  'Sidi Bouzid',
  'Gabès',
  'Médenine',
  'Tataouine',
  'Gafsa',
  'Tozeur',
  'Kébili',
  'Autre / International'
];

const extractSafeNameFromUser = (userObj) => {
  if (!userObj) return { firstName: '', lastName: '' };
  const tagLower = String(userObj.gamertag || '').trim().toLowerCase();

  const rawFirst = String(userObj.firstName || '').trim();
  const rawLast = String(userObj.lastName || '').trim();
  const combinedFL = `${rawFirst} ${rawLast}`.trim();

  if (rawFirst && rawLast && combinedFL.toLowerCase() !== tagLower) {
    return { firstName: rawFirst, lastName: rawLast };
  }

  const rawReal = String(userObj.realName || '').trim().replace(/\s+/g, ' ');
  if (!rawReal || (tagLower && rawReal.toLowerCase() === tagLower)) {
    return { firstName: '', lastName: '' };
  }

  const parts = rawReal.split(' ').filter(Boolean);
  if (parts.length === 1) {
    if (tagLower && parts[0].toLowerCase() === tagLower) {
      return { firstName: '', lastName: '' };
    }
    return { firstName: parts[0], lastName: '' };
  }
  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(' ')
  };
};

const inputBaseStyle = {
  width: '100%',
  background: '#0c0c0c',
  border: '1px solid #2a2a2a',
  borderRadius: '6px',
  padding: '9px 11px',
  color: '#f0f0f0',
  fontSize: '12.5px',
  fontFamily: 'Inter, sans-serif',
  outline: 'none',
  boxSizing: 'border-box'
};

const labelBaseStyle = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  fontSize: '11px',
  fontWeight: '700',
  color: '#b5b5b5',
  textTransform: 'uppercase',
  letterSpacing: '0.06em',
  marginBottom: '5px',
  fontFamily: 'Rajdhani, sans-serif'
};

const OrderPanel = ({ isOpen, onClose, onOpenAuth }) => {
  const {
    cartItems,
    removeFromCart,
    addToCart,
    clearCart,
    totalItems,
    itemsPrice,
    shippingPrice
  } = useCart();
  const { user, updateUser } = useAuth();

  const [step, setStep] = useState('cart'); // 'cart' | 'shipping'
  const [submitting, setSubmitting] = useState(false);
  const [prefillLoading, setPrefillLoading] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState(null);
  const [formError, setFormError] = useState('');

  const [prefillMeta, setPrefillMeta] = useState({
    hasSavedRealName: false,
    hasSavedPhone: false,
    hasSavedAddress: false
  });

  const [orderForm, setOrderForm] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    email: '',
    address: '',
    addressComplement: '',
    governorate: 'Tunis',
    city: '',
    postalCode: '',
    country: 'Tunisie',
    deliveryNotes: '',
    paymentMethod: 'Paiement à la livraison'
  });

  // Gestion des Codes Promo & Réductions
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [promoLoading, setPromoLoading] = useState(false);
  const [promoError, setPromoError] = useState('');

  const discountAmount = appliedCoupon ? appliedCoupon.discountAmount : 0;
  const finalTotal = Math.max(0, Number((itemsPrice - discountAmount + shippingPrice).toFixed(2)));

  // Pré-remplissage automatique des coordonnées personnelles réelles (Nom, Prénom — jamais le pseudo — Téléphone, Email et Adresse mémorisée)
  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;

    const hydrateFromLocalUser = () => {
      if (!user) return;
      const safeName = extractSafeNameFromUser(user);
      const savedShip = user.shippingAddress || {};
      const cleanSavedAddr =
        savedShip.address && String(savedShip.address).trim().toLowerCase() !== 'adresse client'
          ? String(savedShip.address).trim()
          : '';

      setOrderForm((prev) => ({
        ...prev,
        firstName: safeName.firstName || prev.firstName,
        lastName: safeName.lastName || prev.lastName,
        phone: user.phone || prev.phone,
        email: user.email || prev.email,
        address: cleanSavedAddr || prev.address,
        addressComplement: savedShip.addressComplement || prev.addressComplement,
        governorate: savedShip.governorate || prev.governorate || 'Tunis',
        city: savedShip.city || prev.city,
        postalCode: savedShip.postalCode || prev.postalCode,
        country: savedShip.country || prev.country || 'Tunisie'
      }));
    };

    hydrateFromLocalUser();

    const fetchServerPrefill = async () => {
      if (!user) return;
      setPrefillLoading(true);
      try {
        const res = await API.get('/orders/checkout-prefill');
        if (cancelled || !res.data?.success || !res.data?.prefill) return;
        const pf = res.data.prefill;
        if (res.data.sources) {
          setPrefillMeta(res.data.sources);
        }
        setOrderForm((prev) => ({
          ...prev,
          firstName: pf.firstName || prev.firstName,
          lastName: pf.lastName || prev.lastName,
          phone: pf.phone || prev.phone,
          email: pf.email || prev.email,
          address: pf.address || prev.address,
          addressComplement: pf.addressComplement || prev.addressComplement,
          governorate: pf.governorate || prev.governorate || 'Tunis',
          city: pf.city || prev.city,
          postalCode: pf.postalCode || prev.postalCode,
          country: pf.country || prev.country || 'Tunisie'
        }));
      } catch (_) {
        // Le pré-remplissage local reste actif en cas d'erreur réseau
      } finally {
        if (!cancelled) setPrefillLoading(false);
      }
    };

    fetchServerPrefill();

    return () => {
      cancelled = true;
    };
  }, [isOpen, user?._id, user?.realName, user?.firstName, user?.lastName, user?.phone, user?.email]);

  // Réinitialiser sur l'étape panier quand le panier devient vide
  useEffect(() => {
    if (cartItems.length === 0 && !confirmedOrder) {
      setStep('cart');
      setFormError('');
    }
  }, [cartItems.length, confirmedOrder]);

  const pseudoConflictWarning = useMemo(() => {
    const tag = String(user?.gamertag || '').trim();
    if (!tag) return '';
    const tagLower = tag.toLowerCase();
    const f = orderForm.firstName.trim().toLowerCase();
    const l = orderForm.lastName.trim().toLowerCase();
    const full = `${f} ${l}`.trim();
    if ((f && f === tagLower) || (l && l === tagLower) || (full && full === tagLower)) {
      return `Veuillez indiquer vos vrais Nom et Prénom civils, et non votre pseudo (${tag}).`;
    }
    return '';
  }, [orderForm.firstName, orderForm.lastName, user?.gamertag]);

  const isShippingFormComplete = useMemo(() => {
    const f = orderForm.firstName.trim();
    const l = orderForm.lastName.trim();
    const phoneDigits = orderForm.phone.replace(/\D/g, '');
    const emailOk = /^\S+@\S+\.\S+$/.test(orderForm.email.trim());
    const addr = orderForm.address.trim();
    const city = orderForm.city.trim();
    const postal = orderForm.postalCode.trim();

    return (
      f.length >= 2 &&
      l.length >= 2 &&
      !pseudoConflictWarning &&
      phoneDigits.length >= 8 &&
      emailOk &&
      addr.length >= 4 &&
      addr.toLowerCase() !== 'adresse client' &&
      city.length >= 2 &&
      postal.length >= 3
    );
  }, [orderForm, pseudoConflictWarning]);

  const handleFieldChange = (field, value) => {
    setFormError('');
    setOrderForm((prev) => ({
      ...prev,
      [field]: value
    }));
  };

  const handleApplyPromo = async (e) => {
    if (e) e.preventDefault();
    if (!promoCodeInput.trim()) return;
    setPromoLoading(true);
    setPromoError('');
    try {
      const res = await API.post('/coupons/validate', {
        code: promoCodeInput.trim().toUpperCase(),
        orderAmount: itemsPrice,
        userId: user?._id,
        email: user?.email || orderForm.email,
        gamertag: user?.gamertag || `${orderForm.firstName} ${orderForm.lastName}`.trim()
      });
      if (res.data.success) {
        setAppliedCoupon({
          code: res.data.coupon.code,
          discountType: res.data.coupon.discountType,
          discountValue: res.data.coupon.discountValue,
          discountAmount: res.data.discountAmount,
          description: res.data.coupon.description
        });
      }
    } catch (err) {
      setPromoError(err.response?.data?.message || 'Code promo invalide ou non autorisé');
    } finally {
      setPromoLoading(false);
    }
  };

  const handleRemovePromo = () => {
    setAppliedCoupon(null);
    setPromoCodeInput('');
    setPromoError('');
  };

  const handleUpdateQty = (item, delta) => {
    if (delta > 0) {
      addToCart({ _id: item.product, name: item.name, price: item.price, images: [item.image] }, item.size, 1);
    } else if (item.qty <= 1) {
      removeFromCart(item.product, item.size);
    } else {
      addToCart({ _id: item.product, name: item.name, price: item.price, images: [item.image] }, item.size, -1);
    }
  };

  const validateBeforeSubmit = () => {
    const firstName = orderForm.firstName.trim();
    const lastName = orderForm.lastName.trim();
    const phoneDigits = orderForm.phone.replace(/\D/g, '');
    const email = orderForm.email.trim();
    const address = orderForm.address.trim();
    const city = orderForm.city.trim();
    const postalCode = orderForm.postalCode.trim();

    if (!firstName || firstName.length < 2 || !lastName || lastName.length < 2) {
      return 'Veuillez renseigner votre Prénom et votre Nom de famille réels.';
    }
    if (pseudoConflictWarning) {
      return pseudoConflictWarning;
    }
    if (phoneDigits.length < 8) {
      return 'Veuillez renseigner un numéro de téléphone valide (au moins 8 chiffres).';
    }
    if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
      return 'Veuillez renseigner une adresse email valide.';
    }
    if (!address || address.length < 4 || address.toLowerCase() === 'adresse client') {
      return 'Veuillez remplir votre adresse complète de livraison (rue, numéro, quartier).';
    }
    if (!city || city.length < 2) {
      return 'Veuillez renseigner votre ville ou délégation.';
    }
    if (!postalCode || postalCode.length < 3) {
      return 'Veuillez renseigner votre code postal.';
    }
    return '';
  };

  const handleConfirmOrder = async (e) => {
    if (e) e.preventDefault();
    if (!cartItems.length) return;

    const validationMessage = validateBeforeSubmit();
    if (validationMessage) {
      setFormError(validationMessage);
      return;
    }

    setSubmitting(true);
    setFormError('');

    try {
      const cleanFirst = orderForm.firstName.trim().replace(/\s+/g, ' ');
      const cleanLast = orderForm.lastName.trim().replace(/\s+/g, ' ');
      const composedFullName = `${cleanFirst} ${cleanLast}`.trim();

      const orderPayload = {
        orderItems: cartItems.map((item) => ({
          product: item.product,
          name: item.name,
          qty: item.qty,
          price: item.price,
          size: item.size,
          image: item.image,
          isCustom: Boolean(item.isCustom),
          customDetails:
            item.customDetails ||
            (item.customConfig
              ? {
                  gamertag: item.customConfig.gamertag || '',
                  model: item.customConfig.category || '',
                  color: item.customConfig.colors?.body || '',
                  position: item.customConfig.playerNumber || '',
                  style: item.customConfig.playerRole || ''
                }
              : undefined)
        })),
        shippingAddress: {
          firstName: cleanFirst,
          lastName: cleanLast,
          fullName: composedFullName,
          phone: orderForm.phone.trim(),
          email: orderForm.email.trim().toLowerCase(),
          address: orderForm.address.trim(),
          addressComplement: orderForm.addressComplement.trim(),
          governorate: orderForm.governorate.trim(),
          city: orderForm.city.trim(),
          postalCode: orderForm.postalCode.trim(),
          country: orderForm.country.trim() || 'Tunisie',
          deliveryNotes: orderForm.deliveryNotes.trim()
        },
        itemsPrice,
        shippingPrice,
        discountAmount,
        couponCode: appliedCoupon ? appliedCoupon.code : '',
        totalPrice: finalTotal,
        paymentMethod: orderForm.paymentMethod || 'Paiement à la livraison'
      };

      const res = await API.post('/orders', orderPayload);

      if (res.data?.updatedProfile && updateUser) {
        updateUser(res.data.updatedProfile);
      }

      setConfirmedOrder(res.data?.order || {
        _id: `DWT${Date.now().toString().slice(-6)}`,
        shippingAddress: orderPayload.shippingAddress,
        totalPrice: finalTotal
      });
      clearCart();
      setAppliedCoupon(null);
      setPromoCodeInput('');
      setStep('cart');
    } catch (err) {
      setFormError(
        err.response?.data?.message ||
          'Impossible de confirmer la commande. Vérifiez vos informations de livraison.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleClosePanel = () => {
    if (confirmedOrder) {
      setConfirmedOrder(null);
      setStep('cart');
    }
    setFormError('');
    onClose();
  };

  return (
    <div className={`opanel ${isOpen ? 'open' : ''}`} id="opanel">
      <div className="ophdr" style={{ flexDirection: 'column', alignItems: 'stretch', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div className="optitle">
            {confirmedOrder
              ? 'Commande Confirmée'
              : step === 'shipping'
                ? 'Livraison & Coordonnées'
                : 'Votre Commande'}
          </div>
          <button className="bcp" onClick={handleClosePanel} aria-label="Fermer le panneau de commande">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Barre de progression 2 étapes : 1. Panier -> 2. Adresse & Coordonnées */}
        {!confirmedOrder && cartItems.length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <button
              type="button"
              onClick={() => {
                setFormError('');
                setStep('cart');
              }}
              style={{
                padding: '6px 10px',
                borderRadius: '5px',
                border: step === 'cart' ? '1px solid #cc2222' : '1px solid #262626',
                background: step === 'cart' ? 'rgba(204, 34, 34, 0.18)' : '#111111',
                color: step === 'cart' ? '#ffffff' : '#9a9a9a',
                fontFamily: 'Rajdhani, sans-serif',
                fontSize: '11.5px',
                fontWeight: 700,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                cursor: 'pointer'
              }}
            >
              1. Panier ({totalItems})
            </button>
            <button
              type="button"
              onClick={() => {
                setFormError('');
                setStep('shipping');
              }}
              style={{
                padding: '6px 10px',
                borderRadius: '5px',
                border: step === 'shipping' ? '1px solid #cc2222' : '1px solid #262626',
                background: step === 'shipping' ? 'rgba(204, 34, 34, 0.18)' : '#111111',
                color: step === 'shipping' ? '#ffffff' : '#9a9a9a',
                fontFamily: 'Rajdhani, sans-serif',
                fontSize: '11.5px',
                fontWeight: 700,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                cursor: 'pointer'
              }}
            >
              2. Adresse & Coordonnées
            </button>
          </div>
        )}
      </div>

      <div className="opbody" id="opitems">
        {confirmedOrder ? (
          <div style={{ padding: '28px 6px', textAlign: 'center' }}>
            <div
              style={{
                width: '60px',
                height: '60px',
                borderRadius: '50%',
                background: 'rgba(16, 185, 129, 0.14)',
                border: '2px solid #10b981',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 14px',
                color: '#10b981'
              }}
            >
              <CheckCircle2 size={28} />
            </div>

            <div
              style={{
                fontFamily: 'Orbitron, sans-serif',
                fontSize: '16px',
                fontWeight: '900',
                color: '#ffffff',
                textTransform: 'uppercase',
                letterSpacing: '0.08em'
              }}
            >
              Commande Enregistrée
            </div>

            <div style={{ color: '#9a9a9a', fontSize: '12.5px', marginTop: '6px' }}>
              Référence #{String(confirmedOrder._id || '').slice(-8).toUpperCase()}
            </div>

            <div
              style={{
                marginTop: '18px',
                textAlign: 'left',
                background: '#111111',
                border: '1px solid #262626',
                borderLeft: '3px solid #10b981',
                borderRadius: '8px',
                padding: '14px',
                fontSize: '12px',
                color: '#d4d4d4',
                lineHeight: 1.55
              }}
            >
              <div style={{ fontWeight: 700, color: '#ffffff', marginBottom: '6px', textTransform: 'uppercase', fontFamily: 'Rajdhani, sans-serif', letterSpacing: '0.08em' }}>
                Récapitulatif de Livraison
              </div>
              <div>
                <strong>Destinataire :</strong> {confirmedOrder.shippingAddress?.fullName}
              </div>
              <div>
                <strong>Téléphone :</strong> {confirmedOrder.shippingAddress?.phone}
              </div>
              <div>
                <strong>Adresse :</strong> {confirmedOrder.shippingAddress?.address}
                {confirmedOrder.shippingAddress?.addressComplement
                  ? `, ${confirmedOrder.shippingAddress.addressComplement}`
                  : ''}
              </div>
              <div>
                <strong>Localité :</strong> {confirmedOrder.shippingAddress?.postalCode}{' '}
                {confirmedOrder.shippingAddress?.city}
                {confirmedOrder.shippingAddress?.governorate
                  ? ` (${confirmedOrder.shippingAddress.governorate})`
                  : ''}
                {' — '}
                {confirmedOrder.shippingAddress?.country}
              </div>
              <div style={{ marginTop: '6px', color: '#10b981', fontWeight: 700 }}>
                Total : TND {Number(confirmedOrder.totalPrice || 0).toFixed(2)}
              </div>
            </div>

            <button
              type="button"
              className="bconf"
              onClick={handleClosePanel}
              style={{ marginTop: '18px' }}
            >
              Fermer
            </button>
          </div>
        ) : !cartItems.length ? (
          <div
            style={{
              textAlign: 'center',
              color: 'var(--gray3)',
              padding: '60px 0',
              fontFamily: 'Rajdhani, sans-serif',
              fontSize: '14px',
              letterSpacing: '.1em',
              textTransform: 'uppercase'
            }}
          >
            Votre panier est vide
          </div>
        ) : step === 'cart' ? (
          <>
            {cartItems.map((item, i) => {
              const lineTotal = item.price * item.qty;
              const imgStyle = item.image
                ? {
                    backgroundImage: `url(${
                      item.image.startsWith('http') || item.image.startsWith('data:')
                        ? item.image
                        : item.image.startsWith('/')
                          ? item.image
                          : `/${item.image}`
                    })`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center'
                  }
                : { background: 'linear-gradient(135deg,#1a1416,#0e0e0e)' };

              return (
                <div key={`${item.product}-${item.size}-${i}`} className="oitem">
                  <div className="oimg" style={imgStyle}></div>
                  <div className="oinfo">
                    <div className="oname">{item.name}</div>
                    <div className="ocat">
                      Taille: {item.size || 'M'}
                      {item.isCustom && item.customDetails?.gamertag && (
                        <span style={{ color: '#ff6b6b', marginLeft: '6px' }}>
                          · {item.customDetails.gamertag} #{item.customDetails.number || ''}
                        </span>
                      )}
                    </div>
                    <div className="qc">
                      <button className="qb" onClick={() => handleUpdateQty(item, -1)}>
                        -
                      </button>
                      <div className="qn">{item.qty}</div>
                      <button className="qb" onClick={() => handleUpdateQty(item, 1)}>
                        +
                      </button>
                      <span
                        className="oprm"
                        onClick={() => removeFromCart(item.product, item.size)}
                      >
                        x
                      </span>
                    </div>
                  </div>
                  <div className="oamt">TND {lineTotal.toFixed(2)}</div>
                </div>
              );
            })}

            <div
              style={{
                marginTop: '14px',
                padding: '10px 12px',
                borderRadius: '6px',
                background: 'rgba(204, 34, 34, 0.08)',
                border: '1px solid rgba(204, 34, 34, 0.3)',
                fontSize: '11.5px',
                color: '#d4d4d4',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}
            >
              <MapPin size={15} color="#ef4444" style={{ flexShrink: 0 }} />
              <span>
                Étape suivante obligatoire : vérifiez vos coordonnées auto-remplies (Nom, Prénom, Téléphone) et renseignez votre adresse de livraison.
              </span>
            </div>
          </>
        ) : (
          /* ÉTAPE 2 : FORMULAIRE D'ADRESSE OBLIGATOIRE & COORDONNÉES AUTO-REMPLIES */
          <form id="dwt-checkout-shipping-form" onSubmit={handleConfirmOrder} style={{ display: 'flex', flexDirection: 'column', gap: '14px', paddingBottom: '8px' }}>
            {/* Bloc 1 : Coordonnées Personnelles Auto-remplies (Nom & Prénom réels, PAS le pseudo + Téléphone) */}
            <div
              style={{
                background: '#111111',
                border: '1px solid #262626',
                borderLeft: '3px solid #cc2222',
                borderRadius: '8px',
                padding: '13px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontFamily: 'Rajdhani, sans-serif', fontSize: '13px', fontWeight: 700, color: '#ffffff', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                  <UserCheck size={15} color="#ef4444" />
                  <span>Coordonnées Personnelles</span>
                </div>
                {user && (
                  <span
                    style={{
                      fontSize: '10px',
                      fontWeight: 700,
                      padding: '2px 7px',
                      borderRadius: '999px',
                      background:
                        prefillMeta.hasSavedRealName && prefillMeta.hasSavedPhone
                          ? 'rgba(16, 185, 129, 0.16)'
                          : 'rgba(204, 34, 34, 0.18)',
                      color:
                        prefillMeta.hasSavedRealName && prefillMeta.hasSavedPhone
                          ? '#34d399'
                          : '#fca5a5',
                      border:
                        prefillMeta.hasSavedRealName && prefillMeta.hasSavedPhone
                          ? '1px solid rgba(16, 185, 129, 0.4)'
                          : '1px solid rgba(204, 34, 34, 0.45)',
                      fontFamily: 'Rajdhani, sans-serif',
                      textTransform: 'uppercase',
                      letterSpacing: '0.06em'
                    }}
                  >
                    {prefillLoading
                      ? 'Chargement...'
                      : prefillMeta.hasSavedRealName && prefillMeta.hasSavedPhone
                        ? 'Auto-rempli'
                        : 'Profil connecté'}
                  </span>
                )}
              </div>

              <div style={{ fontSize: '11px', color: '#9a9a9a', marginBottom: '10px', lineHeight: 1.4 }}>
                {user ? (
                  <>
                    Compte connecté (<strong style={{ color: '#ffffff' }}>{user.gamertag}</strong>) : vos{' '}
                    <strong style={{ color: '#e5e5e5' }}>Nom, Prénom réels (pas le pseudo)</strong> et{' '}
                    <strong style={{ color: '#e5e5e5' }}>Numéro de téléphone</strong> sont pré-remplis depuis votre profil et mémorisés automatiquement.
                  </>
                ) : (
                  <>
                    Renseignez vos véritables Nom, Prénom (pas un pseudo) et votre numéro de téléphone joignable par le livreur.
                  </>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '10px' }}>
                <div>
                  <label style={labelBaseStyle}>
                    <span>Prénom réel *</span>
                    {prefillMeta.hasSavedRealName && orderForm.firstName && (
                      <span style={{ color: '#34d399', fontSize: '9.5px' }}>Auto</span>
                    )}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Yassine"
                    value={orderForm.firstName}
                    onChange={(e) => handleFieldChange('firstName', e.target.value)}
                    style={{
                      ...inputBaseStyle,
                      borderColor: pseudoConflictWarning ? '#ef4444' : '#2a2a2a'
                    }}
                  />
                </div>

                <div>
                  <label style={labelBaseStyle}>
                    <span>Nom de famille *</span>
                    {prefillMeta.hasSavedRealName && orderForm.lastName && (
                      <span style={{ color: '#34d399', fontSize: '9.5px' }}>Auto</span>
                    )}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Frikha"
                    value={orderForm.lastName}
                    onChange={(e) => handleFieldChange('lastName', e.target.value)}
                    style={{
                      ...inputBaseStyle,
                      borderColor: pseudoConflictWarning ? '#ef4444' : '#2a2a2a'
                    }}
                  />
                </div>
              </div>

              {pseudoConflictWarning && (
                <div
                  style={{
                    marginBottom: '10px',
                    padding: '7px 9px',
                    borderRadius: '5px',
                    background: 'rgba(239, 68, 68, 0.14)',
                    border: '1px solid rgba(239, 68, 68, 0.5)',
                    color: '#fca5a5',
                    fontSize: '11px'
                  }}
                >
                  {pseudoConflictWarning}
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '10px' }}>
                <div>
                  <label style={labelBaseStyle}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <Phone size={11} /> Numéro de Téléphone *
                    </span>
                    {prefillMeta.hasSavedPhone && orderForm.phone && (
                      <span style={{ color: '#34d399', fontSize: '9.5px' }}>Auto</span>
                    )}
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="Ex: +216 55 123 456"
                    value={orderForm.phone}
                    onChange={(e) => handleFieldChange('phone', e.target.value)}
                    style={inputBaseStyle}
                  />
                </div>

                <div>
                  <label style={labelBaseStyle}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <Mail size={11} /> Email de suivi *
                    </span>
                    {user?.email && <span style={{ color: '#34d399', fontSize: '9.5px' }}>Auto</span>}
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="votre.email@exemple.com"
                    value={orderForm.email}
                    onChange={(e) => handleFieldChange('email', e.target.value)}
                    readOnly={Boolean(user?.email)}
                    style={{
                      ...inputBaseStyle,
                      opacity: user?.email ? 0.85 : 1
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Bloc 2 : Formulaire d'Adresse de Livraison Obligatoire */}
            <div
              style={{
                background: '#111111',
                border: '1px solid #262626',
                borderLeft: '3px solid #ef4444',
                borderRadius: '8px',
                padding: '13px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontFamily: 'Rajdhani, sans-serif', fontSize: '13px', fontWeight: 700, color: '#ffffff', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                  <Truck size={15} color="#ef4444" />
                  <span>Adresse de Livraison (Obligatoire)</span>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div>
                  <label style={labelBaseStyle}>
                    <span>Adresse complète (Rue, N°, Quartier) *</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: 14 Rue de Marseille, Résidence Les Jasmins"
                    value={orderForm.address}
                    onChange={(e) => handleFieldChange('address', e.target.value)}
                    style={inputBaseStyle}
                  />
                </div>

                <div>
                  <label style={labelBaseStyle}>
                    <span>Complément d'adresse / Point de repère</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Appartement, étage, point de repère (optionnel)"
                    value={orderForm.addressComplement}
                    onChange={(e) => handleFieldChange('addressComplement', e.target.value)}
                    style={inputBaseStyle}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label style={labelBaseStyle}>
                      <span>Gouvernorat *</span>
                    </label>
                    <select
                      value={orderForm.governorate}
                      onChange={(e) => handleFieldChange('governorate', e.target.value)}
                      style={inputBaseStyle}
                    >
                      {TUNISIA_GOVERNORATES.map((gov) => (
                        <option key={gov} value={gov} style={{ background: '#111111', color: '#ffffff' }}>
                          {gov}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label style={labelBaseStyle}>
                      <span>Ville / Délégation *</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ex: La Marsa"
                      value={orderForm.city}
                      onChange={(e) => handleFieldChange('city', e.target.value)}
                      style={inputBaseStyle}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label style={labelBaseStyle}>
                      <span>Code Postal *</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ex: 2070"
                      value={orderForm.postalCode}
                      onChange={(e) => handleFieldChange('postalCode', e.target.value)}
                      style={inputBaseStyle}
                    />
                  </div>

                  <div>
                    <label style={labelBaseStyle}>
                      <span>Pays *</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={orderForm.country}
                      onChange={(e) => handleFieldChange('country', e.target.value)}
                      style={inputBaseStyle}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '10px' }}>
                  <div>
                    <label style={labelBaseStyle}>
                      <span>Mode de règlement</span>
                    </label>
                    <select
                      value={orderForm.paymentMethod}
                      onChange={(e) => handleFieldChange('paymentMethod', e.target.value)}
                      style={inputBaseStyle}
                    >
                      <option value="Paiement à la livraison" style={{ background: '#111111', color: '#ffffff' }}>
                        Paiement à la livraison (Espèces)
                      </option>
                      <option value="Carte Bancaire" style={{ background: '#111111', color: '#ffffff' }}>
                        Carte Bancaire / Paiement en ligne
                      </option>
                    </select>
                  </div>

                  <div>
                    <label style={labelBaseStyle}>
                      <span>Instructions livreur (Optionnel)</span>
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: Appeler 15 min avant la livraison"
                      value={orderForm.deliveryNotes}
                      onChange={(e) => handleFieldChange('deliveryNotes', e.target.value)}
                      style={inputBaseStyle}
                    />
                  </div>
                </div>
              </div>
            </div>

            {formError && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '8px',
                  padding: '10px 12px',
                  borderRadius: '6px',
                  background: 'rgba(239, 68, 68, 0.14)',
                  border: '1px solid rgba(239, 68, 68, 0.55)',
                  color: '#fecaca',
                  fontSize: '12px',
                  lineHeight: 1.4
                }}
              >
                <AlertCircle size={16} color="#f87171" style={{ flexShrink: 0, marginTop: '1px' }} />
                <span>{formError}</span>
              </div>
            )}
          </form>
        )}
      </div>

      {!confirmedOrder && (
        <div className="opftr">
          {/* Section Code Promo */}
          {cartItems.length > 0 && (
            <div style={{ marginBottom: '12px', borderBottom: '1px solid #1f1f1f', paddingBottom: '10px' }}>
              {!appliedCoupon ? (
                <div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <input
                      type="text"
                      placeholder="Code promo (ex: WOLF10)"
                      value={promoCodeInput}
                      onChange={(e) => {
                        setPromoCodeInput(e.target.value.toUpperCase().replace(/\s+/g, ''));
                        setPromoError('');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleApplyPromo();
                        }
                      }}
                      style={{
                        flex: 1,
                        background: '#0c0c0c',
                        border: promoError ? '1px solid #ef4444' : '1px solid #262626',
                        borderRadius: '6px',
                        padding: '7px 10px',
                        color: '#fff',
                        fontSize: '11.5px',
                        fontFamily: 'Orbitron, sans-serif',
                        textTransform: 'uppercase',
                        letterSpacing: '1px'
                      }}
                    />
                    <button
                      type="button"
                      onClick={handleApplyPromo}
                      disabled={promoLoading || !promoCodeInput.trim()}
                      style={{
                        background: promoCodeInput.trim() ? '#cc2222' : '#1f1f1f',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '6px',
                        padding: '0 12px',
                        fontSize: '11px',
                        fontWeight: '700',
                        cursor: promoCodeInput.trim() ? 'pointer' : 'default',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {promoLoading ? '...' : 'Appliquer'}
                    </button>
                  </div>

                  {promoError && (
                    <div style={{ color: '#f87171', fontSize: '11px', marginTop: '5px' }}>
                      {promoError}
                    </div>
                  )}
                </div>
              ) : (
                <div
                  style={{
                    background: 'rgba(16, 185, 129, 0.12)',
                    border: '1px solid rgba(16, 185, 129, 0.35)',
                    borderRadius: '6px',
                    padding: '7px 10px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px'
                  }}
                >
                  <div>
                    <div style={{ color: '#10b981', fontSize: '11.5px', fontWeight: '800', fontFamily: 'Orbitron, sans-serif' }}>
                      Code {appliedCoupon.code} (-
                      {appliedCoupon.discountType === 'percentage'
                        ? `${appliedCoupon.discountValue}%`
                        : `${appliedCoupon.discountValue} TND`}
                      )
                    </div>
                    <div style={{ color: '#9a9a9a', fontSize: '10px' }}>
                      Remise appliquée : -TND {appliedCoupon.discountAmount.toFixed(2)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleRemovePromo}
                    title="Retirer le code promo"
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: '#9a9a9a',
                      cursor: 'pointer',
                      fontSize: '13px',
                      padding: '2px 6px'
                    }}
                  >
                    x
                  </button>
                </div>
              )}
            </div>
          )}

          {cartItems.length > 0 && (
            <div style={{ fontSize: '11.5px', color: '#9a9a9a', marginBottom: '6px', display: 'flex', justifyContent: 'space-between' }}>
              <span>Sous-total ({totalItems} art.)</span>
              <span>TND {itemsPrice.toFixed(2)}</span>
            </div>
          )}

          {cartItems.length > 0 && (
            <div style={{ fontSize: '11.5px', color: '#9a9a9a', marginBottom: '6px', display: 'flex', justifyContent: 'space-between' }}>
              <span>Livraison</span>
              <span style={{ color: shippingPrice === 0 ? '#10b981' : '#d4d4d4', fontWeight: 700 }}>
                {shippingPrice === 0 ? 'Gratuite' : `TND ${shippingPrice.toFixed(2)}`}
              </span>
            </div>
          )}

          {appliedCoupon && (
            <div className="otrow" style={{ color: '#10b981', fontSize: '12.5px', marginBottom: '6px' }}>
              <span className="otlbl" style={{ color: '#10b981' }}>Réduction ({appliedCoupon.code})</span>
              <span className="otamt" style={{ color: '#10b981' }}>- TND {appliedCoupon.discountAmount.toFixed(2)}</span>
            </div>
          )}

          <div className="otrow">
            <span className="otlbl">Total à payer</span>
            <span className="otamt" id="ototal" style={{ color: appliedCoupon ? '#10b981' : undefined }}>
              TND {finalTotal.toFixed(2)}
            </span>
          </div>

          {step === 'cart' ? (
            <button
              type="button"
              className="bconf"
              onClick={() => {
                setFormError('');
                setStep('shipping');
              }}
              disabled={!cartItems.length}
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
            >
              <span>Remplir l'Adresse & Livraison</span>
              <ArrowRight size={15} />
            </button>
          ) : (
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                onClick={() => {
                  setFormError('');
                  setStep('cart');
                }}
                style={{
                  background: '#171717',
                  border: '1px solid #2e2e2e',
                  color: '#e5e5e5',
                  borderRadius: '4px',
                  padding: '0 13px',
                  fontFamily: 'Rajdhani, sans-serif',
                  fontSize: '12px',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px'
                }}
              >
                <ArrowLeft size={14} />
                <span>Panier</span>
              </button>

              <button
                type="button"
                className="bconf"
                onClick={handleConfirmOrder}
                disabled={!cartItems.length || submitting}
                style={{
                  flex: 1,
                  opacity: !isShippingFormComplete ? 0.88 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '7px'
                }}
              >
                <ShieldCheck size={15} />
                <span>{submitting ? 'Confirmation...' : 'Confirmer la Commande'}</span>
              </button>
            </div>
          )}

          {!user && (
            <button
              type="button"
              className="bsip"
              onClick={() => {
                onClose();
                onOpenAuth('login');
              }}
            >
              Se connecter (Pré-remplissage auto)
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default OrderPanel;
