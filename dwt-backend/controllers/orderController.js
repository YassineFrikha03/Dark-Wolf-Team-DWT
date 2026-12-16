const mongoose = require('mongoose');
const Order = require('../models/Order');
const Product = require('../models/Product');
const Coupon = require('../models/Coupon');
const User = require('../models/User');
const Player = require('../models/Player');
const Application = require('../models/Application');
const Notification = require('../models/Notification');
const {
  sendOrderConfirmationEmail,
  sendAdminNewOrderAlert,
  sendOrderShippedEmail
} = require('../config/mailer');

const PLACEHOLDER_NAMES = new Set([
  'client meute dwt',
  'client dwt',
  'visiteur',
  'joueur',
  'admin',
  'membre dwt'
]);

const isPseudoOrPlaceholder = (candidate = '', gamertag = '') => {
  const clean = String(candidate || '').trim().replace(/\s+/g, ' ').toLowerCase();
  if (!clean) return true;
  if (PLACEHOLDER_NAMES.has(clean)) return true;
  const tagLower = String(gamertag || '').trim().toLowerCase();
  if (tagLower && clean === tagLower) return true;
  return false;
};

const extractFirstAndLastName = (rawFull = '', gamertag = '') => {
  const clean = String(rawFull || '').trim().replace(/\s+/g, ' ');
  if (isPseudoOrPlaceholder(clean, gamertag)) {
    return { firstName: '', lastName: '', fullName: '' };
  }
  const parts = clean.split(' ').filter(Boolean);
  if (parts.length === 1) {
    return { firstName: parts[0], lastName: '', fullName: clean };
  }
  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(' '),
    fullName: clean
  };
};

// @desc    Pré-remplir automatiquement les coordonnées réelles (Nom, Prénom, Téléphone, Email, Adresse) avant commande
// @route   GET /api/orders/checkout-prefill
// @access  Public / Connecté (optionalAuth)
const getCheckoutPrefill = async (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(200).json({
        success: true,
        isAuthenticated: false,
        prefill: {
          firstName: '',
          lastName: '',
          fullName: '',
          email: '',
          phone: '',
          address: '',
          addressComplement: '',
          governorate: '',
          city: '',
          postalCode: '',
          country: 'Tunisie'
        },
        sources: {
          hasSavedRealName: false,
          hasSavedPhone: false,
          hasSavedAddress: false
        }
      });
    }

    const user = await User.findById(req.user._id).lean();
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Utilisateur introuvable'
      });
    }

    const gamertag = String(user.gamertag || '').trim();
    let firstName = String(user.firstName || '').trim();
    let lastName = String(user.lastName || '').trim();

    if (isPseudoOrPlaceholder(`${firstName} ${lastName}`.trim(), gamertag)) {
      firstName = '';
      lastName = '';
    }

    if (!firstName && !lastName && user.realName) {
      const parsed = extractFirstAndLastName(user.realName, gamertag);
      firstName = parsed.firstName;
      lastName = parsed.lastName;
    }

    // Fallback 1 : Fiche Roster Player (realName officiel si distinct du pseudo)
    if ((!firstName || !lastName) && gamertag) {
      const escapedTag = gamertag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const linkedPlayer = await Player.findOne({
        gamertag: { $regex: new RegExp(`^${escapedTag}$`, 'i') }
      }).lean();
      if (linkedPlayer?.realName) {
        const parsedPlayer = extractFirstAndLastName(linkedPlayer.realName, gamertag);
        if (!firstName && parsedPlayer.firstName) firstName = parsedPlayer.firstName;
        if (!lastName && parsedPlayer.lastName) lastName = parsedPlayer.lastName;
      }
    }

    // Fallback 2 : Dossier de candidature / recrutement
    let phone = String(user.phone || '').trim();
    if ((!firstName || !lastName || !phone) && user.email) {
      const linkedApp = await Application.findOne({
        email: String(user.email).toLowerCase().trim()
      })
        .sort({ createdAt: -1 })
        .lean();

      if (linkedApp) {
        if ((!firstName || !lastName) && linkedApp.realName) {
          const parsedApp = extractFirstAndLastName(linkedApp.realName, gamertag);
          if (!firstName && parsedApp.firstName) firstName = parsedApp.firstName;
          if (!lastName && parsedApp.lastName) lastName = parsedApp.lastName;
        }
        if (!phone && linkedApp.phone) {
          phone = String(linkedApp.phone).trim();
        }
      }
    }

    // Fallback 3 : Dernières commandes validées de ce membre (hors valeurs fictives et hors pseudo)
    let savedAddr = {
      address: String(user.shippingAddress?.address || '').trim(),
      addressComplement: String(user.shippingAddress?.addressComplement || '').trim(),
      governorate: String(user.shippingAddress?.governorate || '').trim(),
      city: String(user.shippingAddress?.city || '').trim(),
      postalCode: String(user.shippingAddress?.postalCode || '').trim(),
      country: String(user.shippingAddress?.country || 'Tunisie').trim() || 'Tunisie'
    };

    if (savedAddr.address.toLowerCase() === 'adresse client') {
      savedAddr.address = '';
    }

    if (!firstName || !lastName || !phone || !savedAddr.address) {
      const recentOrders = await Order.find({
        $or: [
          { user: user._id },
          ...(user.email ? [{ 'shippingAddress.email': String(user.email).toLowerCase().trim() }] : [])
        ]
      })
        .sort({ createdAt: -1 })
        .limit(10)
        .lean();

      for (const ord of recentOrders) {
        const sa = ord.shippingAddress || {};
        if (!firstName || !lastName) {
          const candidateFull =
            sa.firstName && sa.lastName
              ? `${sa.firstName} ${sa.lastName}`
              : sa.fullName || '';
          const parsedOrd = extractFirstAndLastName(candidateFull, gamertag);
          if (parsedOrd.firstName && !firstName) firstName = parsedOrd.firstName;
          if (parsedOrd.lastName && !lastName) lastName = parsedOrd.lastName;
        }
        if (!phone && sa.phone && String(sa.phone).trim().length >= 8) {
          phone = String(sa.phone).trim();
        }
        if (
          !savedAddr.address &&
          sa.address &&
          String(sa.address).trim().toLowerCase() !== 'adresse client'
        ) {
          savedAddr = {
            address: String(sa.address || '').trim(),
            addressComplement: String(sa.addressComplement || '').trim(),
            governorate: String(sa.governorate || '').trim(),
            city: String(sa.city || '').trim(),
            postalCode: String(sa.postalCode || '').trim(),
            country: String(sa.country || 'Tunisie').trim() || 'Tunisie'
          };
        }
      }
    }

    const fullName = `${firstName} ${lastName}`.trim();

    return res.status(200).json({
      success: true,
      isAuthenticated: true,
      gamertag,
      prefill: {
        firstName,
        lastName,
        fullName,
        email: String(user.email || '').trim(),
        phone,
        address: savedAddr.address,
        addressComplement: savedAddr.addressComplement,
        governorate: savedAddr.governorate,
        city: savedAddr.city,
        postalCode: savedAddr.postalCode,
        country: savedAddr.country || 'Tunisie'
      },
      sources: {
        hasSavedRealName: Boolean(firstName && lastName),
        hasSavedPhone: Boolean(phone),
        hasSavedAddress: Boolean(savedAddr.address)
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Passer une nouvelle commande (Boutique)
// @route   POST /api/orders
// @access  Public (ou connecté)
const createOrder = async (req, res, next) => {
  try {
    const {
      orderItems,
      shippingAddress,
      paymentMethod,
      shippingPrice,
      couponCode
    } = req.body;

    if (!orderItems || !Array.isArray(orderItems) || orderItems.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Le panier de commande est vide'
      });
    }

    if (!shippingAddress || typeof shippingAddress !== 'object') {
      return res.status(400).json({
        success: false,
        message: 'Veuillez remplir le formulaire d adresse et de coordonnées avant de confirmer la commande.'
      });
    }

    // 1. Validation stricte Nom & Prénom (PAS le pseudo)
    let firstName = String(shippingAddress.firstName || '').trim().replace(/\s+/g, ' ');
    let lastName = String(shippingAddress.lastName || '').trim().replace(/\s+/g, ' ');
    const rawFullName = String(shippingAddress.fullName || '').trim().replace(/\s+/g, ' ');

    if ((!firstName || !lastName) && rawFullName) {
      const parts = rawFullName.split(' ').filter(Boolean);
      if (!firstName && parts.length >= 1) firstName = parts[0];
      if (!lastName && parts.length >= 2) lastName = parts.slice(1).join(' ');
    }

    const fullName = `${firstName} ${lastName}`.trim();
    if (!firstName || !lastName || fullName.split(' ').filter(Boolean).length < 2) {
      return res.status(400).json({
        success: false,
        field: 'fullName',
        message: 'Veuillez renseigner votre vrai Prénom et votre vrai Nom de famille (pas uniquement un pseudo).'
      });
    }

    const activeGamertag = req.user?.gamertag ? String(req.user.gamertag).trim() : '';
    if (activeGamertag) {
      const tagLower = activeGamertag.toLowerCase();
      if (
        fullName.toLowerCase() === tagLower ||
        firstName.toLowerCase() === tagLower ||
        lastName.toLowerCase() === tagLower
      ) {
        return res.status(400).json({
          success: false,
          field: 'fullName',
          message: `Les coordonnées de livraison doivent indiquer votre vrai Nom et Prénom (et non votre pseudo "${activeGamertag}").`
        });
      }
    }

    if (PLACEHOLDER_NAMES.has(fullName.toLowerCase())) {
      return res.status(400).json({
        success: false,
        field: 'fullName',
        message: 'Veuillez renseigner vos véritables Nom et Prénom.'
      });
    }

    // 2. Validation Téléphone & Email
    const cleanEmail = String(shippingAddress.email || req.user?.email || '').trim().toLowerCase();
    if (!cleanEmail || !/^\S+@\S+\.\S+$/.test(cleanEmail)) {
      return res.status(400).json({
        success: false,
        field: 'email',
        message: 'Veuillez renseigner une adresse email valide pour le suivi de commande.'
      });
    }

    const cleanPhone = String(shippingAddress.phone || '').trim();
    const phoneDigits = cleanPhone.replace(/\D/g, '');
    if (!cleanPhone || phoneDigits.length < 8) {
      return res.status(400).json({
        success: false,
        field: 'phone',
        message: 'Veuillez renseigner un numéro de téléphone valide (minimum 8 chiffres).'
      });
    }

    // 3. Validation obligatoire de l'adresse de livraison
    const cleanAddress = String(shippingAddress.address || '').trim();
    if (!cleanAddress || cleanAddress.length < 4 || cleanAddress.toLowerCase() === 'adresse client') {
      return res.status(400).json({
        success: false,
        field: 'address',
        message: 'Veuillez remplir votre adresse complète de livraison avant de confirmer la commande.'
      });
    }

    const cleanCity = String(shippingAddress.city || '').trim();
    if (!cleanCity || cleanCity.length < 2) {
      return res.status(400).json({
        success: false,
        field: 'city',
        message: 'Veuillez renseigner votre ville ou délégation de livraison.'
      });
    }

    const cleanPostalCode = String(shippingAddress.postalCode || '').trim();
    if (!cleanPostalCode || cleanPostalCode.length < 3) {
      return res.status(400).json({
        success: false,
        field: 'postalCode',
        message: 'Veuillez renseigner votre code postal.'
      });
    }

    const cleanGovernorate = String(shippingAddress.governorate || '').trim();
    const cleanComplement = String(shippingAddress.addressComplement || '').trim();
    const cleanCountry = String(shippingAddress.country || 'Tunisie').trim() || 'Tunisie';
    const cleanDeliveryNotes = String(shippingAddress.deliveryNotes || '').trim();

    // 4. Calcul sécurisé des articles (Catalogue MongoDB + Studio Custom 3D)
    let calculatedItemsPrice = 0;
    const sanitizedOrderItems = [];

    for (const item of orderItems) {
      const qty = Math.max(1, parseInt(item.qty, 10) || 1);
      const rawProdId = item.product ? String(item.product).trim() : '';
      const isCatalogObjectId = Boolean(rawProdId && mongoose.Types.ObjectId.isValid(rawProdId) && rawProdId.length === 24);

      if (isCatalogObjectId) {
        const product = await Product.findById(rawProdId);
        if (!product) {
          return res.status(404).json({
            success: false,
            message: `Produit introuvable : ${item.name}`
          });
        }
        if (product.stockCount < qty) {
          return res.status(400).json({
            success: false,
            message: `Stock insuffisant pour le produit : ${product.name}`
          });
        }
        calculatedItemsPrice += product.price * qty;

        product.stockCount -= qty;
        if (product.stockCount <= 0) {
          product.inStock = false;
        }
        await product.save({ validateBeforeSave: false });

        sanitizedOrderItems.push({
          product: product._id,
          name: item.name || product.name,
          qty,
          price: product.price,
          size: item.size || 'M',
          image: item.image || product.images?.[0] || '/logo-dwt.png',
          customDetails: item.customDetails || undefined
        });
      } else {
        const customPrice = Math.max(0, Number(item.price) || 0);
        if (!item.name || customPrice <= 0) {
          return res.status(400).json({
            success: false,
            message: 'Article personnalisé invalide dans le panier.'
          });
        }
        calculatedItemsPrice += customPrice * qty;
        sanitizedOrderItems.push({
          name: String(item.name).trim(),
          qty,
          price: customPrice,
          size: item.size || 'L',
          image: item.image || '/logo-dwt.png',
          customDetails: item.customDetails || undefined
        });
      }
    }

    calculatedItemsPrice = Number(calculatedItemsPrice.toFixed(2));

    // 5. Gestion et validation sécurisée du code promo
    let appliedDiscount = 0;
    let appliedCoupon = null;

    if (couponCode && typeof couponCode === 'string' && couponCode.trim()) {
      const cleanCode = couponCode.trim().toUpperCase();
      const foundCoupon = await Coupon.findOne({ code: cleanCode });

      if (foundCoupon && foundCoupon.isActive) {
        const now = new Date();
        const isExpired = foundCoupon.endDate && new Date(foundCoupon.endDate) < now;
        const isNotStarted = foundCoupon.startDate && new Date(foundCoupon.startDate) > now;
        const limitReached = foundCoupon.usageLimit && foundCoupon.usedCount >= foundCoupon.usageLimit;
        const meetsMinOrder = !foundCoupon.minOrderAmount || calculatedItemsPrice >= foundCoupon.minOrderAmount;

        let isEligible = true;
        const hasPlayers = foundCoupon.assignedPlayers && foundCoupon.assignedPlayers.length > 0;
        const hasUsers = foundCoupon.assignedUsers && foundCoupon.assignedUsers.length > 0;

        if (foundCoupon.isRestricted && (hasPlayers || hasUsers)) {
          isEligible = false;

          if (req.user) {
            const userId = req.user._id ? req.user._id.toString() : req.user.toString();
            const uGamertag = req.user.gamertag ? req.user.gamertag.toLowerCase().trim() : '';

            if (hasUsers && foundCoupon.assignedUsers.some((u) => (u._id ? u._id.toString() : u.toString()) === userId)) {
              isEligible = true;
            } else if (hasPlayers) {
              const assignedPlayerDocs = await Player.find({ _id: { $in: foundCoupon.assignedPlayers } });
              if (assignedPlayerDocs.some((p) => p.gamertag && p.gamertag.toLowerCase().trim() === uGamertag)) {
                isEligible = true;
              }
            }
          }

          if (!isEligible) {
            if (cleanEmail && hasUsers) {
              const userByEmail = await User.findOne({ email: cleanEmail });
              if (userByEmail && foundCoupon.assignedUsers.some((u) => (u._id ? u._id.toString() : u.toString()) === userByEmail._id.toString())) {
                isEligible = true;
              }
            }
          }
        }

        if (!isExpired && !isNotStarted && !limitReached && meetsMinOrder && isEligible) {
          if (foundCoupon.discountType === 'percentage') {
            let disc = (calculatedItemsPrice * foundCoupon.discountValue) / 100;
            if (foundCoupon.maxDiscount && disc > foundCoupon.maxDiscount) {
              disc = foundCoupon.maxDiscount;
            }
            appliedDiscount = disc;
          } else {
            appliedDiscount = Math.min(foundCoupon.discountValue, calculatedItemsPrice);
          }
          appliedDiscount = Number(appliedDiscount.toFixed(2));
          appliedCoupon = foundCoupon;

          foundCoupon.usedCount += 1;
          await foundCoupon.save();
        }
      }
    }

    const finalShippingPrice =
      shippingPrice !== undefined
        ? Math.max(0, Number(shippingPrice) || 0)
        : calculatedItemsPrice >= 150 || calculatedItemsPrice === 0
          ? 0
          : 7;

    const finalTotalPrice = Math.max(
      0,
      Number((calculatedItemsPrice - appliedDiscount + finalShippingPrice).toFixed(2))
    );

    const normalizedShippingAddress = {
      firstName,
      lastName,
      fullName,
      email: cleanEmail,
      phone: cleanPhone,
      address: cleanAddress,
      addressComplement: cleanComplement,
      governorate: cleanGovernorate,
      city: cleanCity,
      postalCode: cleanPostalCode,
      country: cleanCountry,
      deliveryNotes: cleanDeliveryNotes
    };

    const chosenPaymentMethod = paymentMethod || 'Paiement à la livraison';
    const isCashOnDelivery =
      chosenPaymentMethod.toLowerCase().includes('livraison') ||
      chosenPaymentMethod.toLowerCase().includes('cash');

    const orderData = {
      orderItems: sanitizedOrderItems,
      shippingAddress: normalizedShippingAddress,
      paymentMethod: chosenPaymentMethod,
      itemsPrice: calculatedItemsPrice,
      shippingPrice: finalShippingPrice,
      discountAmount: appliedDiscount,
      couponCode: appliedCoupon ? appliedCoupon.code : '',
      coupon: appliedCoupon ? appliedCoupon._id : null,
      totalPrice: finalTotalPrice,
      isPaid: !isCashOnDelivery,
      paidAt: !isCashOnDelivery ? new Date() : undefined,
      orderStatus: 'processing'
    };

    let updatedProfile = null;
    if (req.user) {
      orderData.user = req.user._id;

      // Mémoriser automatiquement Nom, Prénom, Téléphone et Adresse sur le compte utilisateur pour les futures commandes
      const userDoc = await User.findById(req.user._id);
      if (userDoc) {
        userDoc.firstName = firstName;
        userDoc.lastName = lastName;
        userDoc.realName = fullName;
        userDoc.phone = cleanPhone;
        userDoc.shippingAddress = {
          address: cleanAddress,
          addressComplement: cleanComplement,
          governorate: cleanGovernorate,
          city: cleanCity,
          postalCode: cleanPostalCode,
          country: cleanCountry
        };
        await userDoc.save({ validateBeforeSave: false });

        updatedProfile = {
          firstName: userDoc.firstName,
          lastName: userDoc.lastName,
          realName: userDoc.realName,
          phone: userDoc.phone,
          shippingAddress: userDoc.shippingAddress
        };
      }
    }

    const order = await Order.create(orderData);

    // Notification système pour l'administrateur
    const clientType = req.user ? `Membre (${req.user.gamertag || 'Inscrit'})` : 'Visiteur';
    const promoInfo = appliedCoupon ? ` (Code ${appliedCoupon.code} : -${appliedDiscount.toFixed(2)} TND)` : '';
    Notification.create({
      recipientRole: 'admin',
      type: 'order',
      title: 'Nouvelle Commande Boutique',
      message: `${order.shippingAddress.fullName} (Tel: ${order.shippingAddress.phone} | ${clientType}) a confirmé une commande de ${order.totalPrice} TND livrable à ${order.shippingAddress.address}, ${order.shippingAddress.city} (${order.shippingAddress.postalCode})${promoInfo}.`,
      orderId: order._id,
      metadata: {
        customerName: order.shippingAddress.fullName,
        firstName: order.shippingAddress.firstName,
        lastName: order.shippingAddress.lastName,
        email: order.shippingAddress.email,
        phone: order.shippingAddress.phone,
        address: order.shippingAddress.address,
        city: order.shippingAddress.city,
        postalCode: order.shippingAddress.postalCode,
        totalPrice: order.totalPrice,
        itemsCount: order.orderItems.length,
        discountAmount: order.discountAmount,
        couponCode: order.couponCode,
        isPlayer: Boolean(req.user),
        gamertag: req.user?.gamertag || null
      }
    }).catch((err) => console.error('Erreur création notification commande admin :', err.message));

    sendOrderConfirmationEmail(order).catch((err) =>
      console.error('Erreur email confirmation commande client :', err.message)
    );
    sendAdminNewOrderAlert(order).catch((err) =>
      console.error('Erreur email alerte admin commande :', err.message)
    );

    res.status(201).json({
      success: true,
      message: 'Commande confirmée avec succès. Un récapitulatif vous a été envoyé par email.',
      order,
      updatedProfile
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Obtenir les commandes de l'utilisateur connecté
// @route   GET /api/orders/my-orders
// @access  Privé
const getMyOrders = async (req, res, next) => {
  try {
    const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.status(200).json({
      success: true,
      count: orders.length,
      orders
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Obtenir les détails d'une commande
// @route   GET /api/orders/:id
// @access  Public / Privé (Propriétaire ou Admin)
const getOrderById = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Commande introuvable'
      });
    }

    res.status(200).json({
      success: true,
      order
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Obtenir toutes les commandes de la boutique
// @route   GET /api/orders
// @access  Privé (Admin)
const getAllOrders = async (req, res, next) => {
  try {
    const { status, limit = 50, page = 1 } = req.query;
    const query = {};
    if (status) query.orderStatus = status;

    const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const total = await Order.countDocuments(query);
    const orders = await Order.find(query)
      .populate('user', 'gamertag email realName phone')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit, 10));

    res.status(200).json({
      success: true,
      count: orders.length,
      total,
      orders
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Mettre à jour le statut d'une commande (expédiée, livrée, etc.)
// @route   PUT /api/orders/:id/status
// @access  Privé (Admin)
const updateOrderStatus = async (req, res, next) => {
  try {
    const { orderStatus, trackingNumber } = req.body;
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Commande introuvable'
      });
    }

    const previousStatus = order.orderStatus;
    if (orderStatus) order.orderStatus = orderStatus;
    if (trackingNumber) order.trackingNumber = trackingNumber;

    if (orderStatus === 'delivered' && !order.deliveredAt) {
      order.deliveredAt = new Date();
    }

    await order.save();

    if (orderStatus === 'shipped' && previousStatus !== 'shipped') {
      sendOrderShippedEmail(order).catch((err) =>
        console.error('Erreur email expédition commande :', err.message)
      );
    }

    res.status(200).json({
      success: true,
      message: `Statut de la commande mis à jour (${orderStatus})`,
      order
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Supprimer une commande
// @route   DELETE /api/orders/:id
// @access  Privé (Admin)
const deleteOrder = async (req, res, next) => {
  try {
    const order = await Order.findByIdAndDelete(req.params.id);
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Commande introuvable'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Commande supprimée'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Obtenir les statistiques de Chiffre d'Affaires et de Ventes de la Boutique
// @route   GET /api/orders/revenue-stats
// @access  Privé (Admin)
const getRevenueStats = async (req, res, next) => {
  try {
    const orders = await Order.find();

    const validOrders = orders.filter((o) => o.orderStatus !== 'cancelled');
    const totalRevenue = validOrders.reduce((sum, o) => sum + (o.totalPrice || 0), 0);

    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const monthlyOrders = validOrders.filter((o) => new Date(o.createdAt) >= startOfMonth);
    const monthlyRevenue = monthlyOrders.reduce((sum, o) => sum + (o.totalPrice || 0), 0);

    const averageOrderValue = validOrders.length > 0 ? (totalRevenue / validOrders.length).toFixed(2) : '0.00';

    const ordersByStatus = {
      pending: orders.filter((o) => o.orderStatus === 'pending').length,
      processing: orders.filter((o) => o.orderStatus === 'processing').length,
      shipped: orders.filter((o) => o.orderStatus === 'shipped').length,
      delivered: orders.filter((o) => o.orderStatus === 'delivered').length,
      cancelled: orders.filter((o) => o.orderStatus === 'cancelled').length
    };

    const products = await Product.find();
    const lowStockCount = products.filter((p) => p.stockCount <= 5).length;
    const outOfStockCount = products.filter((p) => p.stockCount === 0 || !p.inStock).length;
    const totalStockUnits = products.reduce((sum, p) => sum + (p.stockCount || 0), 0);

    const last7Days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dayStr = d.toISOString().slice(0, 10);
      const dayName = d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' });

      const dayOrders = validOrders.filter(
        (o) => new Date(o.createdAt).toISOString().slice(0, 10) === dayStr
      );
      const dayRev = dayOrders.reduce((sum, o) => sum + (o.totalPrice || 0), 0);

      last7Days.push({
        date: dayStr,
        label: dayName,
        revenue: Math.round(dayRev * 100) / 100,
        ordersCount: dayOrders.length
      });
    }

    res.status(200).json({
      success: true,
      stats: {
        totalRevenue: Math.round(totalRevenue * 100) / 100,
        monthlyRevenue: Math.round(monthlyRevenue * 100) / 100,
        totalOrders: orders.length,
        validOrdersCount: validOrders.length,
        averageOrderValue: Number(averageOrderValue),
        ordersByStatus,
        stockSummary: {
          totalProducts: products.length,
          totalStockUnits,
          lowStockCount,
          outOfStockCount
        },
        last7Days
      }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getCheckoutPrefill,
  createOrder,
  getMyOrders,
  getOrderById,
  getAllOrders,
  updateOrderStatus,
  deleteOrder,
  getRevenueStats
};
