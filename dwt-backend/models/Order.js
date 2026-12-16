const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: false
    },
    orderItems: [
      {
        product: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Product',
          required: false
        },
        name: { type: String, required: true },
        qty: { type: Number, required: true, min: 1 },
        image: { type: String, required: true },
        price: { type: Number, required: true },
        size: { type: String, default: '' },
        customDetails: {
          gamertag: { type: String, default: '' },
          model: { type: String, default: '' },
          color: { type: String, default: '' },
          position: { type: String, default: '' },
          style: { type: String, default: '' }
        }
      }
    ],
    shippingAddress: {
      firstName: { type: String, trim: true, default: '' },
      lastName: { type: String, trim: true, default: '' },
      fullName: { type: String, required: [true, 'Le nom et prénom sont requis'], trim: true },
      email: { type: String, required: [true, "L'email est requis"], lowercase: true, trim: true },
      phone: { type: String, required: [true, 'Le numéro de téléphone est requis'], trim: true },
      address: { type: String, required: [true, "L'adresse de livraison est requise"], trim: true },
      addressComplement: { type: String, trim: true, default: '' },
      governorate: { type: String, trim: true, default: '' },
      city: { type: String, required: [true, 'La ville est requise'], trim: true },
      postalCode: { type: String, required: [true, 'Le code postal est requis'], trim: true },
      country: { type: String, required: true, default: 'Tunisie', trim: true },
      deliveryNotes: { type: String, trim: true, default: '' }
    },
    paymentMethod: {
      type: String,
      default: 'Carte Bancaire'
    },
    paymentResult: {
      id: { type: String },
      status: { type: String },
      update_time: { type: String },
      email_address: { type: String }
    },
    itemsPrice: {
      type: Number,
      required: true,
      default: 0.0
    },
    shippingPrice: {
      type: Number,
      required: true,
      default: 0.0
    },
    discountAmount: {
      type: Number,
      default: 0.0
    },
    couponCode: {
      type: String,
      default: ''
    },
    coupon: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Coupon',
      required: false
    },
    totalPrice: {
      type: Number,
      required: true,
      default: 0.0
    },
    isPaid: {
      type: Boolean,
      default: true
    },
    paidAt: {
      type: Date,
      default: Date.now
    },
    orderStatus: {
      type: String,
      enum: ['pending', 'processing', 'shipped', 'delivered', 'cancelled'],
      default: 'processing'
    },
    trackingNumber: {
      type: String,
      default: ''
    },
    deliveredAt: {
      type: Date
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Order', orderSchema);
