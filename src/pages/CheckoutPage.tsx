import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Truck,
  Lock,
  MapPin,
  Ticket,
  CheckCircle2,
  X,
  Phone,
  User,
  AlertCircle,
  Home,
  Copy,
  Check,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { SearchableDropdown } from '../components/SearchableDropdown';
import {
  getDivisions,
  getDistricts,
  getUpazilas,
  getThanas,
  validateDeliveryAddress,
} from '../utils/location';
import { validateBangladeshPhoneNumber } from '../utils/phoneValidation';
import {
  formatCurrency,
  formatLocalizedNumber,
  toBengaliDigits,
  calculateEffectivePrice,
  calculateCourierDeliveryCharge,
} from '../utils/pricing';

export const CheckoutPage: React.FC = () => {
  const {
    cart,
    cartTotals,
    customer,
    updateCustomerProfile,
    placeOrder,
    navigateTo,
    language,
    showToast,
    couriers,
    selectedCourierId,
    setSelectedCourierId,
    paymentSettings,
    officialContact,
    websiteSettings,
    activeCoupon,
    applyCoupon,
    removeCoupon,
  } = useShop();

  // Customer Contact Fields (Prefilled from customer profile per Requirement G)
  const [name, setName] = useState(customer.name || '');
  const [phone, setPhone] = useState(customer.phone || '');
  const [email, setEmail] = useState(customer.email || '');

  // Address Fields (Prefilled & editable per customer profile)
  const [division, setDivision] = useState(customer.division || '');
  const [district, setDistrict] = useState(customer.district || '');
  const [upazila, setUpazila] = useState(customer.upazila || '');
  const [thana, setThana] = useState(customer.thana || '');
  const [village, setVillage] = useState(customer.village || '');
  const [addressDetails, setAddressDetails] = useState(customer.addressDetails || '');
  const [isManualAddress, setIsManualAddress] = useState(customer.isManualAddress || false);
  const [manualAddress, setManualAddress] = useState(customer.manualAddress || '');

  // Explicit Order Confirmation Modal state per Requirement G
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  // Automatically prefill previously saved customer information during checkout
  useEffect(() => {
    if (customer.name && !name) setName(customer.name);
    if (customer.phone && !phone) setPhone(customer.phone);
    if (customer.email && !email) setEmail(customer.email);
    if (customer.division && !division) setDivision(customer.division);
    if (customer.district && !district) setDistrict(customer.district);
    if (customer.upazila && !upazila) setUpazila(customer.upazila);
    if (customer.thana && !thana) setThana(customer.thana);
    if (customer.village && !village) setVillage(customer.village);
    if (customer.addressDetails && !addressDetails) setAddressDetails(customer.addressDetails);
    if (customer.isManualAddress !== undefined) setIsManualAddress(customer.isManualAddress);
    if (customer.manualAddress) setManualAddress(customer.manualAddress);
  }, [customer]);

  // Active Couriers synced with ShopContext
  const activeCouriers = couriers.filter((c) => c.isActive);
  useEffect(() => {
    if (activeCouriers.length > 0 && !activeCouriers.some((c) => c.id === selectedCourierId)) {
      setSelectedCourierId(activeCouriers[0].id);
    }
  }, [activeCouriers, selectedCourierId, setSelectedCourierId]);

  const selectedCourier =
    activeCouriers.find((c) => c.id === selectedCourierId) ||
    activeCouriers[0] ||
    couriers[0];

  // Payment Method (select first enabled gateway safely)
  const getFirstEnabledPaymentMethod = (): 'Cash on Delivery' | 'bKash' | 'Nagad' => {
    if (paymentSettings.codEnabled) return 'Cash on Delivery';
    if (paymentSettings.bKashEnabled) return 'bKash';
    if (paymentSettings.nagadEnabled) return 'Nagad';
    return 'Cash on Delivery';
  };
  const hasEnabledPaymentMethod = Boolean(
    paymentSettings.codEnabled || paymentSettings.bKashEnabled || paymentSettings.nagadEnabled
  );

  const [paymentMethod, setPaymentMethod] = useState<'Cash on Delivery' | 'bKash' | 'Nagad'>(
    getFirstEnabledPaymentMethod
  );
  const [bKashNumber, setBKashNumber] = useState(customer.phone || '');
  const [trxId, setTrxId] = useState('');
  const [copiedAccount, setCopiedAccount] = useState(false);

  useEffect(() => {
    const isCurrentValid =
      (paymentMethod === 'Cash on Delivery' && paymentSettings.codEnabled) ||
      (paymentMethod === 'bKash' && paymentSettings.bKashEnabled) ||
      (paymentMethod === 'Nagad' && paymentSettings.nagadEnabled);
    if (!isCurrentValid && hasEnabledPaymentMethod) {
      setPaymentMethod(getFirstEnabledPaymentMethod());
    }
  }, [
    paymentMethod,
    paymentSettings.codEnabled,
    paymentSettings.bKashEnabled,
    paymentSettings.nagadEnabled,
    hasEnabledPaymentMethod,
  ]);

  const handleCopyGatewayNumber = (num: string) => {
    if (!num) return;
    navigator.clipboard.writeText(num);
    setCopiedAccount(true);
    showToast(language === 'bn' ? 'পেমেন্ট নম্বর কপি হয়েছে' : 'Account number copied');
    setTimeout(() => setCopiedAccount(false), 2000);
  };

  // Coupon Input
  const [couponInput, setCouponInput] = useState('');

  // Form Validation Errors
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Address Options
  const districtList = getDistricts();
  const upazilaList = getUpazilas(district);
  const thanaList = getThanas(district, upazila);

  const handleDistrictChange = (d: string) => {
    setDistrict(d);
    const newUpazilas = getUpazilas(d);
    const defaultUpazila = newUpazilas[0] || '';
    setUpazila(defaultUpazila);
    const newThanas = getThanas(d, defaultUpazila);
    setThana(newThanas[0] || '');
  };

  const handleUpazilaChange = (u: string) => {
    setUpazila(u);
    const newThanas = getThanas(district, u);
    setThana(newThanas[0] || '');
  };

  // Compute total weight and per-product free delivery status
  const totalCartWeightKg = cart.length > 0 ? cart.reduce((sum, item) => sum + item.quantity * 0.5, 0.5) : 0;
  const allItemsFreeDelivery =
    cart.length > 0 && cart.every((item) => Boolean(item.product.isFreeDelivery));
  const globalFreeDeliveryEnabled = websiteSettings.freeDeliveryEnabled !== false;

  // Daraz-Style Dynamic Courier & Zone Delivery Charge
  const courierCalculation = calculateCourierDeliveryCharge({
    courier: selectedCourier,
    district: isManualAddress ? 'অন্যান্য' : district,
    upazila: isManualAddress ? '' : upazila,
    thana: isManualAddress ? '' : thana,
    weightKg: totalCartWeightKg,
    subtotal: cartTotals.subtotal,
    freeDeliveryThreshold: websiteSettings.freeDeliveryThreshold,
    freeDeliveryEnabled: globalFreeDeliveryEnabled,
    allItemsFreeDelivery,
  });

  const calculatedFreight = courierCalculation.charge;
  const finalOrderTotal = Math.max(0, cartTotals.subtotal + calculatedFreight - (cartTotals.couponDiscount || 0));

  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    const success = applyCoupon(couponInput.trim());
    if (success) {
      setCouponInput('');
    }
  };

  const isAccountRestricted =
    customer.status === 'Suspended' || customer.status === 'Cancelled';

  const handleSubmitOrder = (e: React.FormEvent) => {
    e.preventDefault();

    if (isAccountRestricted) {
      showToast(
        customer.status === 'Cancelled'
          ? language === 'bn'
            ? 'আপনার অ্যাকাউন্টটি ক্যানসেল করা হয়েছে। অর্ডার করা সম্ভব নয়।'
            : 'Your account is cancelled and cannot place orders.'
          : language === 'bn'
            ? 'আপনার অ্যাকাউন্টটি ডিজেবল করা হয়েছে। অর্ডার করা সম্ভব নয়।'
            : 'Your account is disabled and cannot place orders.'
      );
      return;
    }

    if (cart.length === 0) {
      showToast(language === 'bn' ? 'আপনার কার্ট খালি' : 'Your cart is empty');
      navigateTo('cart');
      return;
    }

    const newErrors: Record<string, string> = {};

    // Validate Customer Info
    if (!name.trim() || name.trim().length < 3) {
      newErrors.name = 'গ্রাহকের পুরো নাম আবশ্যক (Full name min 3 chars)';
    }

    const phoneCheck = validateBangladeshPhoneNumber(phone);
    if (!phoneCheck.isValid) {
      newErrors.phone = phoneCheck.errorBn || 'সঠিক ১১ সংখ্যার বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 016XXXXXXXX)';
    }

    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      newErrors.email = 'সঠিক জিমেইল বা ইমেইল ঠিকানা দিন (Valid Gmail required)';
    }

    // Validate Address via Location utility
    const addressValidation = validateDeliveryAddress({
      division,
      district,
      upazila,
      thana,
      village,
      addressDetails,
      isManualAddress,
      manualAddress,
    });

    if (!addressValidation.isValid) {
      Object.assign(newErrors, addressValidation.errors);
    }

    // Payment validation for bKash / Nagad
    if (paymentMethod === 'bKash' || paymentMethod === 'Nagad') {
      if (!bKashNumber.trim() || !/^01[3-9]\d{8}$/.test(bKashNumber.trim().replace(/\D/g, ''))) {
        newErrors.bKashNumber = `${paymentMethod} নম্বর প্রদান আবশ্যক (১১ সংখ্যা)`;
      }
      if (!trxId.trim() || trxId.trim().length < 6) {
        newErrors.trxId = 'সঠিক ট্রানজেকশন আইডি (TrxID) প্রদান করুন';
      }
    }

    if (!hasEnabledPaymentMethod) {
      showToast(language === 'bn' ? 'বর্তমানে কোনো পেমেন্ট মাধ্যম সক্রিয় নেই' : 'No payment methods are active');
      return;
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      showToast(language === 'bn' ? 'সকল আবশ্যক তথ্য সঠিকভাবে পূরণ করুন' : 'Please fix form errors');
      return;
    }

    setErrors({});
    // Requirement G: Require explicit order confirmation before placing an order
    setShowConfirmModal(true);
  };

  const executePlaceOrder = () => {
    if (isAccountRestricted) {
      setShowConfirmModal(false);
      return;
    }
    setIsSubmitting(true);
    setShowConfirmModal(false);

    // Save customer info
    updateCustomerProfile({
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim(),
      division,
      district: isManualAddress ? 'অন্যান্য' : district,
      upazila: isManualAddress ? 'অন্যান্য' : upazila,
      thana: isManualAddress ? 'অন্যান্য' : thana,
      village: isManualAddress ? 'অন্যান্য' : village.trim(),
      addressDetails: isManualAddress ? manualAddress.trim() : addressDetails.trim(),
      isManualAddress,
      manualAddress: isManualAddress ? manualAddress.trim() : undefined,
    });

    // Format Order Items
    const orderItems = cart.map((item) => {
      const priceCalc = calculateEffectivePrice(
        item.product.regularPrice,
        item.product.discountPercentage,
        item.product.discountStartDate,
        item.product.discountEndDate
      );
      return {
        productId: item.productId,
        name: item.product.name,
        nameBn: item.product.nameBn,
        image: item.product.image,
        price: priceCalc.effectivePrice,
        quantity: item.quantity,
      };
    });

    const paymentStatus =
      paymentMethod === 'Cash on Delivery'
        ? 'Cash on Delivery'
        : 'Pending Verification';

    const createdOrder = placeOrder({
      customer: {
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim(),
        division,
        district: isManualAddress ? 'অন্যান্য' : district,
        upazila: isManualAddress ? 'অন্যান্য' : upazila,
        thana: isManualAddress ? 'অন্যান্য' : thana,
        village: isManualAddress ? 'অন্যান্য' : village.trim(),
        addressDetails: isManualAddress ? manualAddress.trim() : addressDetails.trim(),
        isManualAddress,
        manualAddress: isManualAddress ? manualAddress.trim() : undefined,
      },
      items: orderItems,
      subtotal: cartTotals.subtotal,
      deliveryCharge: calculatedFreight,
      totalAmount: finalOrderTotal,
      paymentMethod,
      paymentStatus,
      bKashNumber: paymentMethod !== 'Cash on Delivery' ? bKashNumber : undefined,
      trxId: paymentMethod !== 'Cash on Delivery' ? trxId : undefined,
      assignedCourierId: selectedCourier?.id,
      assignedCourierName: selectedCourier?.name,
    });

    showToast(
      language === 'bn'
        ? 'আপনার অর্ডারটি সফলভাবে সম্পন্ন হয়েছে এবং প্রোফাইল তথ্য অটোমেটিকলি আপডেট হয়েছে!'
        : 'Order placed successfully and profile details updated automatically!'
    );

    setTimeout(() => {
      setIsSubmitting(false);
      navigateTo('order-confirmation', { orderId: createdOrder.id });
    }, 600);
  };

  return (
    <div className="space-y-6 pb-32 sm:pb-16 viewport-padding-safe">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 dark:border-[#27392c] pb-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigateTo('cart')}
            className="p-2 rounded-full border border-gray-200 dark:border-[#27392c] hover:bg-gray-100 dark:hover:bg-[#1a271e] text-gray-700 dark:text-slate-200 cursor-pointer"
            title={language === 'bn' ? 'কার্টে ফিরুন' : 'Back to Cart'}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-slate-100">
              {language === 'bn' ? 'চেকআউট ও অর্ডার সম্পন্নকরণ' : 'Checkout & Confirm Order'}
            </h1>
            <p className="text-xs text-gray-500 dark:text-slate-400">
              {language === 'bn'
                ? 'সরাসরি তথ্য পূরণ করুন - কোনো পূর্ব রেজিস্ট্রেশন আবশ্যক নয়'
                : 'Direct Guest Checkout - No mandatory prior account needed'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigateTo('delivery-address')}
            className="text-xs font-bold text-[#006B35] dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-3 py-1.5 rounded-full border border-[#006B35]/20 dark:border-emerald-800/60 hover:bg-emerald-100 dark:hover:bg-emerald-950 transition-colors flex items-center gap-1 cursor-pointer"
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>{language === 'bn' ? 'ঠিকানা পেজ' : 'Address Book'}</span>
          </button>
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className="text-xs font-bold text-gray-700 dark:text-slate-200 bg-white dark:bg-[#141f17] px-3 py-1.5 rounded-full border border-gray-200 dark:border-[#27392c] hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:border-[#006B35] hover:text-[#006B35] transition-colors flex items-center gap-1 cursor-pointer"
          >
            <Home className="w-3.5 h-3.5" />
            <span>{language === 'bn' ? 'হোম পেজ' : 'Home'}</span>
          </button>
        </div>
      </div>

      {isAccountRestricted && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800/60 flex items-start gap-3 text-rose-800 dark:text-rose-300 text-xs">
          <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-sm">
              {customer.status === 'Cancelled'
                ? language === 'bn'
                  ? 'অ্যাকাউন্ট ক্যানসেল করা হয়েছে'
                  : 'Account Cancelled'
                : language === 'bn'
                  ? 'অ্যাকাউন্ট ডিজেবল করা হয়েছে'
                  : 'Account Disabled'}
            </p>
            <p>
              {language === 'bn'
                ? 'অ্যাডমিন প্যানেল থেকে আপনার অ্যাকাউন্ট স্থগিত/ক্যানসেল করা থাকায় এই মুহূর্তে অর্ডার প্লেস করা যাচ্ছে না।'
                : 'Your account has been restricted by the admin and cannot place orders right now.'}
            </p>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmitOrder} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Customer Details & Cascading Address */}
        <div className="lg:col-span-2 space-y-5">
          {/* Section 1: Customer Contact Info */}
          <div className="bg-white dark:bg-[#141f17] rounded-3xl p-5 sm:p-6 border border-gray-200 dark:border-[#27392c] shadow-xs space-y-4">
            <h2 className="font-bold text-sm text-gray-900 dark:text-slate-100 border-b border-gray-100 dark:border-[#27392c] pb-2.5 flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-[#006B35] text-white text-xs flex items-center justify-center font-mono">
                {formatLocalizedNumber(1, language)}
              </span>
              <span>{language === 'bn' ? 'গ্রাহকের ব্যক্তিগত তথ্য (Customer Information)' : 'Customer Info'}</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="space-y-1">
                <label className="block font-bold text-gray-700 dark:text-slate-300">
                  {language === 'bn' ? 'গ্রাহকের পূর্ণ নাম' : 'Full Name'}{' '}
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="যেমন: মোঃ সাহাবুল ইসলাম"
                  className={`w-full px-3 py-2 rounded-xl border bg-white dark:bg-[#1a271e] text-gray-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 ${
                    errors.name ? 'border-rose-400 ring-2 ring-rose-100 dark:ring-rose-950/60' : 'border-gray-300 dark:border-[#27392c] focus:border-[#006B35]'
                  }`}
                />
                {errors.name && <p className="text-[11px] text-rose-500">{errors.name}</p>}
              </div>

              <div className="space-y-1">
                <label className="block font-bold text-gray-700 dark:text-slate-300">
                  {language === 'bn' ? 'সচল মোবাইল নম্বর' : 'Phone Number'}{' '}
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="016XXXXXXXX"
                  className={`w-full px-3 py-2 rounded-xl border bg-white dark:bg-[#1a271e] text-gray-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 ${
                    errors.phone ? 'border-rose-400 ring-2 ring-rose-100 dark:ring-rose-950/60' : 'border-gray-300 dark:border-[#27392c] focus:border-[#006B35]'
                  }`}
                />
                {errors.phone && <p className="text-[11px] text-rose-500">{errors.phone}</p>}
              </div>

              <div className="space-y-1">
                <label className="block font-bold text-gray-700 dark:text-slate-300">
                  {language === 'bn' ? 'জিমেইল / ইমেইল ঠিকানা' : 'Gmail Address'}{' '}
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="example@gmail.com"
                  className={`w-full px-3 py-2 rounded-xl border bg-white dark:bg-[#1a271e] text-gray-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 ${
                    errors.email ? 'border-rose-400 ring-2 ring-rose-100 dark:ring-rose-950/60' : 'border-gray-300 dark:border-[#27392c] focus:border-[#006B35]'
                  }`}
                />
                {errors.email && <p className="text-[11px] text-rose-500">{errors.email}</p>}
              </div>
            </div>
          </div>

          {/* Section 2: Exact Cascading Delivery Address */}
          <div className="bg-white dark:bg-[#141f17] rounded-3xl p-5 sm:p-6 border border-gray-200 dark:border-[#27392c] shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-[#27392c] pb-2.5">
              <h2 className="font-bold text-sm text-gray-900 dark:text-slate-100 flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-[#006B35] text-white text-xs flex items-center justify-center font-mono">
                  {formatLocalizedNumber(2, language)}
                </span>
                <span>{language === 'bn' ? 'ডেলিভারি ঠিকানা (বাংলাদেশ ৬৪ জেলা)' : 'Delivery Address'}</span>
              </h2>
              <span className="text-[11px] text-gray-400 dark:text-slate-500">প্রতিটি ফিল্ড বাধ্যতামূলক</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Searchable District */}
              <SearchableDropdown
                label={language === 'bn' ? 'জেলা (District)' : 'District'}
                placeholder="জেলা বাছাই করুন..."
                options={districtList}
                value={district}
                onChange={handleDistrictChange}
                required
                error={errors.district}
              />

              {/* Searchable Upazila (Cascading) */}
              <SearchableDropdown
                label={language === 'bn' ? 'উপজেলা (Upazila)' : 'Upazila'}
                placeholder="উপজেলা বাছাই করুন..."
                options={upazilaList}
                value={upazila}
                onChange={handleUpazilaChange}
                disabled={!district}
                required
                error={errors.upazila}
              />

              {/* Searchable Thana (Cascading) */}
              <SearchableDropdown
                label={language === 'bn' ? 'থানা (Thana)' : 'Thana'}
                placeholder="থানা বাছাই করুন..."
                options={thanaList}
                value={thana}
                onChange={setThana}
                disabled={!upazila}
                required
                error={errors.thana}
              />
            </div>

            {/* Village & Detailed Address */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="space-y-1 sm:col-span-1">
                <label className="block font-bold text-gray-700 dark:text-slate-300">
                  {language === 'bn' ? 'গ্রাম / মহল্লা (Village)' : 'Village Name'}{' '}
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={village}
                  onChange={(e) => setVillage(e.target.value)}
                  placeholder="গ্রাম বা এলাকার নাম..."
                  className={`w-full px-3 py-2 rounded-xl border bg-white dark:bg-[#1a271e] text-gray-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 ${
                    errors.village ? 'border-rose-400 ring-2 ring-rose-100 dark:ring-rose-950/60' : 'border-gray-300 dark:border-[#27392c] focus:border-[#006B35]'
                  }`}
                />
                {errors.village && <p className="text-[11px] text-rose-500">{errors.village}</p>}
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label className="block font-bold text-gray-700 dark:text-slate-300">
                  {language === 'bn' ? 'পূর্ণাঙ্গ বিস্তারিত ঠিকানা' : 'Detailed Address'}{' '}
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={addressDetails}
                  onChange={(e) => setAddressDetails(e.target.value)}
                  placeholder="বাড়ি নং, ফ্ল্যাট নং, রোডের নাম বা ল্যান্ডমার্ক..."
                  className={`w-full px-3 py-2 rounded-xl border bg-white dark:bg-[#1a271e] text-gray-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 ${
                    errors.addressDetails ? 'border-rose-400 ring-2 ring-rose-100 dark:ring-rose-950/60' : 'border-gray-300 dark:border-[#27392c] focus:border-[#006B35]'
                  }`}
                />
                {errors.addressDetails && (
                  <p className="text-[11px] text-rose-500">{errors.addressDetails}</p>
                )}
              </div>
            </div>
          </div>

          {/* Section 3: Courier Service Selection */}
          <div className="bg-white dark:bg-[#141f17] rounded-3xl p-5 sm:p-6 border border-gray-200 dark:border-[#27392c] shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 dark:border-[#27392c] pb-2.5">
              <h2 className="font-bold text-sm text-gray-900 dark:text-slate-100 flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-[#006B35] text-white text-xs flex items-center justify-center font-mono">
                  {formatLocalizedNumber(3, language)}
                </span>
                <span>{language === 'bn' ? 'কুরিয়ার ডেলিভারি সার্ভিস নির্বাচন' : 'Select Courier Service'}</span>
              </h2>
              <span className="text-[11px] text-[#006B35] dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800/60 font-semibold">
                {language === 'bn' ? courierCalculation.zoneLabelBn : courierCalculation.zoneLabelEn}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {activeCouriers.map((cr) => {
                const res = calculateCourierDeliveryCharge({
                  courier: cr,
                  district: isManualAddress ? 'অন্যান্য' : district,
                  upazila: isManualAddress ? '' : upazila,
                  thana: isManualAddress ? '' : thana,
                  weightKg: totalCartWeightKg,
                  subtotal: cartTotals.subtotal,
                  freeDeliveryThreshold: websiteSettings.freeDeliveryThreshold,
                  freeDeliveryEnabled: globalFreeDeliveryEnabled,
                  allItemsFreeDelivery,
                });
                const isSelected = cr.id === selectedCourierId;

                return (
                  <div
                    key={cr.id}
                    onClick={() => res.isAvailable && setSelectedCourierId(cr.id)}
                    className={`p-3 rounded-2xl border-2 transition-all ${
                      !res.isAvailable
                        ? 'border-slate-200 dark:border-[#27392c] bg-slate-50 dark:bg-[#1a271e] opacity-50 cursor-not-allowed'
                        : isSelected
                          ? 'border-[#006B35] bg-[#E8F7EC]/50 dark:bg-emerald-950/50 shadow-xs cursor-pointer'
                          : 'border-slate-200 dark:border-[#27392c] hover:border-slate-300 dark:hover:border-emerald-700 bg-white dark:bg-[#141f17] cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-xs text-[#17231B] dark:text-slate-100">{cr.name}</h4>
                      <Truck className={`w-4 h-4 ${isSelected ? 'text-[#006B35] dark:text-emerald-400' : 'text-slate-400'}`} />
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {language === 'bn' ? toBengaliDigits(res.estimatedDays) : res.estimatedDays}
                    </p>
                    <div className="mt-2 text-xs font-bold text-[#006B35] dark:text-emerald-400 tabular-nums">
                      {!res.isAvailable
                        ? 'সার্ভিস প্রযোজ্য নয়'
                        : res.isFree
                          ? res.isFreeByProduct
                            ? 'ফ্রি ডেলিভারি (পণ্য অফার)'
                            : 'ফ্রি ডেলিভারি (শর্ত পূরণ)'
                          : formatCurrency(res.charge, language)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section 4: Payment Method Selection */}
          <div className="bg-white dark:bg-[#141f17] rounded-3xl p-5 sm:p-6 border border-gray-200 dark:border-[#27392c] shadow-xs space-y-4">
            <h2 className="font-bold text-sm text-gray-900 dark:text-slate-100 border-b border-gray-100 dark:border-[#27392c] pb-2.5 flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-[#006B35] text-white text-xs flex items-center justify-center font-mono">
                {formatLocalizedNumber(4, language)}
              </span>
              <span>{language === 'bn' ? 'পেমেন্ট মেথড নির্বাচন (Payment Method)' : 'Select Payment Method'}</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Cash on Delivery */}
              {paymentSettings.codEnabled && (
                <label
                  className={`p-3.5 rounded-2xl border-2 flex items-center gap-3 cursor-pointer transition-all ${
                    paymentMethod === 'Cash on Delivery'
                      ? 'border-[#006B35] bg-[#E8F7EC]/50 dark:bg-emerald-950/50 shadow-xs'
                      : 'border-gray-200 dark:border-[#27392c] hover:border-gray-300 dark:hover:border-emerald-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="payment"
                    checked={paymentMethod === 'Cash on Delivery'}
                    onChange={() => setPaymentMethod('Cash on Delivery')}
                    className="w-4 h-4 text-[#006B35] accent-[#006B35]"
                  />
                  <div>
                    <h4 className="font-bold text-xs text-gray-900 dark:text-slate-100">ক্যাশ অন ডেলিভারি</h4>
                    <p className="text-[10px] text-gray-500 dark:text-slate-400">পণ্য হাতে পেয়ে টাকা দিন</p>
                  </div>
                </label>
              )}

              {/* bKash Payment */}
              {paymentSettings.bKashEnabled && (
                <label
                  className={`p-3.5 rounded-2xl border-2 flex items-center gap-3 cursor-pointer transition-all ${
                    paymentMethod === 'bKash'
                      ? 'border-[#e2136e] bg-pink-50/40 dark:bg-pink-950/30 shadow-xs'
                      : 'border-gray-200 dark:border-[#27392c] hover:border-gray-300 dark:hover:border-pink-800/60'
                  }`}
                >
                  <input
                    type="radio"
                    name="payment"
                    checked={paymentMethod === 'bKash'}
                    onChange={() => setPaymentMethod('bKash')}
                    className="w-4 h-4 text-[#e2136e] accent-[#e2136e]"
                  />
                  <div>
                    <h4 className="font-bold text-xs text-[#e2136e]">বিকাশ (bKash)</h4>
                    <p className="text-[10px] text-gray-500 dark:text-slate-400">{paymentSettings.bKashType}</p>
                  </div>
                </label>
              )}

              {/* Nagad Payment */}
              {paymentSettings.nagadEnabled && (
                <label
                  className={`p-3.5 rounded-2xl border-2 flex items-center gap-3 cursor-pointer transition-all ${
                    paymentMethod === 'Nagad'
                      ? 'border-[#f7931e] bg-orange-50/40 dark:bg-orange-950/30 shadow-xs'
                      : 'border-gray-200 dark:border-[#27392c] hover:border-gray-300 dark:hover:border-orange-800/60'
                  }`}
                >
                  <input
                    type="radio"
                    name="payment"
                    checked={paymentMethod === 'Nagad'}
                    onChange={() => setPaymentMethod('Nagad')}
                    className="w-4 h-4 text-[#f7931e] accent-[#f7931e]"
                  />
                  <div>
                    <h4 className="font-bold text-xs text-[#f7931e]">নগদ (Nagad)</h4>
                    <p className="text-[10px] text-gray-500 dark:text-slate-400">{paymentSettings.nagadType}</p>
                  </div>
                </label>
              )}
            </div>

            {!hasEnabledPaymentMethod && (
              <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-300 text-xs font-semibold">
                {language === 'bn'
                  ? 'এই মুহূর্তে কোনো পেমেন্ট মাধ্যম সক্রিয় নেই। অনুগ্রহ করে কাস্টমার সাপোর্টে যোগাযোগ করুন।'
                  : 'No payment methods are currently enabled. Please contact support.'}
              </div>
            )}

            {/* bKash / Nagad Transaction ID Input Box */}
            {hasEnabledPaymentMethod && (paymentMethod === 'bKash' || paymentMethod === 'Nagad') && (
              <div className="bg-gray-50 dark:bg-[#1a271e] rounded-2xl p-4 border border-gray-200 dark:border-[#27392c] space-y-3 text-xs animate-in fade-in duration-200">
                <div className="p-3 bg-white dark:bg-[#141f17] rounded-xl border border-gray-200 dark:border-[#27392c] space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-gray-800 dark:text-slate-100">
                      {paymentMethod} একাউন্ট নম্বর ({paymentMethod === 'bKash' ? paymentSettings.bKashType : paymentSettings.nagadType}):{' '}
                      <strong className="text-[#006B35] dark:text-emerald-400 font-mono text-sm">
                        {paymentMethod === 'bKash' ? paymentSettings.bKashNumber : paymentSettings.nagadNumber}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyGatewayNumber(
                          paymentMethod === 'bKash' ? paymentSettings.bKashNumber : paymentSettings.nagadNumber
                        )
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 text-[#006B35] dark:text-emerald-300 font-bold text-[11px] cursor-pointer"
                    >
                      {copiedAccount ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedAccount ? 'কপি হয়েছে' : 'নম্বর কপি করুন'}</span>
                    </button>
                  </div>
                  <p className="text-[11px] text-gray-500 dark:text-slate-400">
                    {paymentMethod === 'bKash' ? paymentSettings.bKashInstructions : paymentSettings.nagadInstructions}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block font-bold text-gray-700 dark:text-slate-300">
                      আপনার {paymentMethod} নম্বর <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="tel"
                      value={bKashNumber}
                      onChange={(e) => setBKashNumber(e.target.value)}
                      placeholder="016XXXXXXXX"
                      className={`w-full px-3 py-2 rounded-xl border bg-white dark:bg-[#141f17] text-slate-900 dark:text-slate-100 ${
                        errors.bKashNumber ? 'border-rose-400' : 'border-gray-300 dark:border-[#27392c]'
                      }`}
                    />
                    {errors.bKashNumber && (
                      <p className="text-[11px] text-rose-500">{errors.bKashNumber}</p>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label className="block font-bold text-gray-700 dark:text-slate-300">
                      ট্রানজেকশন আইডি (TrxID) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={trxId}
                      onChange={(e) => setTrxId(e.target.value.toUpperCase())}
                      placeholder="যেমন: BK9A82J103"
                      className={`w-full px-3 py-2 rounded-xl border bg-white dark:bg-[#141f17] text-slate-900 dark:text-slate-100 font-mono uppercase ${
                        errors.trxId ? 'border-rose-400' : 'border-gray-300 dark:border-[#27392c]'
                      }`}
                    />
                    {errors.trxId && <p className="text-[11px] text-rose-500">{errors.trxId}</p>}
                  </div>
                </div>

                <p className="text-[10px] text-amber-700 dark:text-amber-400 italic">
                  * পেমেন্ট যাচাইয়ের পর অর্ডার স্ট্যাটাস কনফার্মড হবে। কোনো ভুয়া ট্রানজেকশন নিশ্চিত করা হয় না।
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Order Review & Place Order Button */}
        <div className="space-y-4">
          <div className="bg-white dark:bg-[#141f17] rounded-3xl p-5 border border-gray-200 dark:border-[#27392c] shadow-xs space-y-4">
            <h3 className="font-bold text-sm text-gray-900 dark:text-slate-100 border-b border-gray-100 dark:border-[#27392c] pb-2.5 tabular-nums">
              {language === 'bn' ? 'অর্ডার আইটেম সমূহ' : 'Order Items'} ({formatLocalizedNumber(cart.length, language)})
            </h3>

            <div className="divide-y divide-gray-100 dark:divide-[#27392c] max-h-56 overflow-y-auto pr-1">
              {cart.map((item) => {
                const priceCalc = calculateEffectivePrice(
                  item.product.regularPrice,
                  item.product.discountPercentage,
                  item.product.discountStartDate,
                  item.product.discountEndDate
                );
                const hasActiveDiscount =
                  priceCalc.isDiscountActive && priceCalc.effectivePrice < priceCalc.regularPrice;
                return (
                  <div key={item.productId} className="py-2 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 min-w-0 pr-2">
                      <img
                        src={item.product.image}
                        alt=""
                        className="w-10 h-10 object-contain rounded-lg bg-gray-50 dark:bg-[#1a271e] p-1 shrink-0"
                      />
                      <div className="truncate">
                        <div className="flex items-center gap-1.5">
                          <p className="font-semibold text-gray-900 dark:text-slate-100 truncate">
                            {language === 'bn' ? item.product.nameBn : item.product.name}
                          </p>
                          {item.product.isFreeDelivery && (
                            <span className="shrink-0 text-[9px] font-bold bg-emerald-100 dark:bg-emerald-950/70 text-[#006B35] dark:text-emerald-400 px-1.5 py-0.5 rounded">
                              ফ্রি ডেলিভারি
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 text-[10px] font-mono">
                          <span className="text-gray-500 dark:text-slate-400 tabular-nums">
                            {formatLocalizedNumber(item.quantity, language)} x {formatCurrency(priceCalc.effectivePrice, language)}
                          </span>
                          {hasActiveDiscount && (
                            <span className="text-gray-400 dark:text-slate-500 line-through">
                              {formatCurrency(priceCalc.regularPrice, language)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-col items-end shrink-0">
                      <span className="font-bold text-[#007A3D] dark:text-emerald-400">
                        {formatCurrency(priceCalc.effectivePrice * item.quantity, language)}
                      </span>
                      {hasActiveDiscount && (
                        <span className="text-[10px] text-gray-400 dark:text-slate-500 line-through">
                          {formatCurrency(priceCalc.regularPrice * item.quantity, language)}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Coupon Application Box */}
            <div className="pt-2 border-t border-slate-100 dark:border-[#27392c]">
              {activeCoupon ? (
                <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/50 rounded-xl border border-emerald-200 dark:border-emerald-800/60 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5 text-emerald-800 dark:text-emerald-300 font-bold">
                    <Ticket className="w-3.5 h-3.5" />
                    <span>কুপন কোড: {activeCoupon.code}</span>
                  </div>
                  <button
                    type="button"
                    onClick={removeCoupon}
                    className="text-rose-600 dark:text-rose-400 hover:text-rose-800 text-[11px] font-semibold cursor-pointer"
                  >
                    মুছে ফেলুন
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleApplyCoupon(e);
                      }
                    }}
                    placeholder="কুপন কোড (যেমন: HAAT10)"
                    className="flex-1 px-3 py-1.5 border border-slate-200 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-gray-900 dark:text-slate-100 rounded-lg text-xs font-mono uppercase placeholder:text-gray-400 dark:placeholder:text-slate-500"
                  />
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    className="px-3 py-1.5 bg-[#006B35] hover:bg-[#005228] text-white rounded-lg text-xs font-bold cursor-pointer"
                  >
                    প্রয়োগ
                  </button>
                </div>
              )}
            </div>

            {/* Dynamic Shipping Zone Pill */}
            <div className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60 text-[11px] flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[#006B35] dark:text-emerald-400 font-bold min-w-0">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {isManualAddress
                    ? language === 'bn'
                      ? 'কাস্টম ঠিকানা'
                      : 'Custom Address'
                    : `${district || (language === 'bn' ? 'ঢাকা' : 'Dhaka')}${upazila ? `, ${upazila}` : ''}`}
                </span>
              </div>
              <span className="text-[10px] font-bold text-emerald-800 dark:text-emerald-300 bg-white dark:bg-[#141f17] px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800/60 shrink-0">
                {language === 'bn' ? courierCalculation.zoneLabelBn : courierCalculation.zoneLabelEn}
              </span>
            </div>

            {/* Calculations */}
            <div className="space-y-2 text-xs border-t border-gray-100 dark:border-[#27392c] pt-3 tabular-nums">
              <div className="flex justify-between text-gray-600 dark:text-slate-400">
                <span>{language === 'bn' ? 'উপমোট (Subtotal):' : 'Subtotal:'}</span>
                <span className="font-bold text-gray-900 dark:text-slate-100 tabular-nums">
                  {formatCurrency(cartTotals.subtotal, language)}
                </span>
              </div>

              {cartTotals.couponDiscount > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-semibold tabular-nums">
                  <span>{language === 'bn' ? 'কুপন ছাড় (Discount):' : 'Coupon Discount:'}</span>
                  <span>- {formatCurrency(cartTotals.couponDiscount, language)}</span>
                </div>
              )}

              <div className="flex justify-between text-gray-600 dark:text-slate-400 items-start">
                <div className="flex flex-col">
                  <span>
                    {language === 'bn'
                      ? `ডেলিভারি চার্জ (${selectedCourier?.name || ''}):`
                      : `Delivery Charge (${selectedCourier?.name || ''}):`}
                  </span>
                  <span className="text-[11px] text-gray-500 dark:text-slate-400">
                    {courierCalculation.isFree
                      ? courierCalculation.isFreeByProduct
                        ? 'সব পণ্যে ফ্রি ডেলিভারি সুবিধা প্রযোজ্য'
                        : `${formatCurrency(websiteSettings.freeDeliveryThreshold, language)}+ অর্ডারে ফ্রি ডেলিভারি`
                      : `${language === 'bn' ? courierCalculation.zoneLabelBn : courierCalculation.zoneLabelEn} (${language === 'bn' ? toBengaliDigits(courierCalculation.estimatedDays) : courierCalculation.estimatedDays})`}
                  </span>
                </div>
                <span
                  className={`font-bold shrink-0 tabular-nums ${
                    calculatedFreight === 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-gray-900 dark:text-slate-100'
                  }`}
                >
                  {calculatedFreight === 0
                    ? language === 'bn'
                      ? 'ফ্রি (FREE)'
                      : 'FREE'
                    : formatCurrency(calculatedFreight, language)}
                </span>
              </div>

              <div className="pt-2 border-t border-gray-200 dark:border-[#27392c] flex justify-between items-baseline">
                <span className="font-black text-sm text-gray-900 dark:text-slate-100">
                  {language === 'bn' ? 'সর্বমোট (Final Total):' : 'Final Total:'}
                </span>
                <span className="text-xl font-extrabold text-[#006B35] dark:text-emerald-400 tabular-nums tracking-tight">
                  {formatCurrency(finalOrderTotal, language)}
                </span>
              </div>
            </div>

            {/* Place Order Button */}
            <button
              type="submit"
              disabled={isSubmitting || cart.length === 0 || isAccountRestricted || !hasEnabledPaymentMethod}
              className={`w-full py-3.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer ${
                isSubmitting || cart.length === 0 || isAccountRestricted || !hasEnabledPaymentMethod
                  ? 'bg-gray-300 dark:bg-[#1a271e] text-gray-500 dark:text-slate-500 cursor-not-allowed'
                  : 'bg-[#006B35] hover:bg-[#005228] text-white hover:shadow-lg active:scale-98'
              }`}
            >
              <Lock className="w-4 h-4" />
              <span>
                {isSubmitting
                  ? 'অর্ডার প্রক্রিয়াধীন...'
                  : language === 'bn'
                  ? 'অর্ডার নিশ্চিত করুন (Confirm Order)'
                  : 'Place Order Now'}
              </span>
            </button>

            <div className="text-center text-[10px] text-gray-400 dark:text-slate-500 space-y-1 pt-1">
              <p>অর্ডার সাবমিট করার মাধ্যমে আপনি হাট বাজারের শর্তাবলীর সাথে সম্মত হচ্ছেন</p>
              <p className="text-[#006B35] dark:text-emerald-400 font-medium tabular-nums">
                ২৪/৭ হটলাইন সহায়তা: {language === 'bn' ? toBengaliDigits(officialContact.hotline) : officialContact.hotline}
              </p>
            </div>
          </div>
        </div>
      </form>

      {/* Explicit Order Confirmation Modal (Requirement G) */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-[#141f17] rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-gray-200 dark:border-[#27392c] space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-[#27392c] pb-3">
              <div className="flex items-center gap-2 text-[#006B35] dark:text-emerald-400">
                <CheckCircle2 className="w-5 h-5 text-[#006B35] dark:text-emerald-400" />
                <h3 className="font-bold text-base text-gray-900 dark:text-slate-100">
                  অর্ডার চূড়ান্ত নিশ্চিতকরণ (Order Confirmation)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-slate-200 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-gray-600 dark:text-slate-300 leading-relaxed">
              অনুগ্রহ করে আপনার ডেলিভারি ঠিকানা ও অর্ডারের বিবরণ পরীক্ষা করে নিশ্চিত করুন:
            </p>

            {/* Customer & Address Details */}
            <div className="bg-gray-50 dark:bg-[#1a271e] rounded-2xl p-4 border border-gray-200/80 dark:border-[#27392c] text-xs space-y-2">
              <div className="flex items-center gap-2 text-gray-900 dark:text-slate-100 font-bold">
                <User className="w-3.5 h-3.5 text-[#006B35] dark:text-emerald-400" />
                <span>প্রাপকের নাম: {name}</span>
              </div>
              <div className="flex items-center gap-2 text-gray-900 dark:text-slate-100 font-bold">
                <Phone className="w-3.5 h-3.5 text-[#006B35] dark:text-emerald-400" />
                <span className="font-mono">মোবাইল: {phone}</span>
              </div>
              <div className="flex items-start gap-2 text-gray-700 dark:text-slate-300 pt-1 border-t border-gray-200 dark:border-[#27392c]">
                <MapPin className="w-3.5 h-3.5 text-[#006B35] dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold block text-gray-900 dark:text-slate-100">ডেলিভারি ঠিকানা:</span>
                  {isManualAddress ? (
                    <p className="text-gray-800 dark:text-slate-200">{manualAddress}</p>
                  ) : (
                    <p className="text-gray-800 dark:text-slate-200">
                      {addressDetails}, {village}, {thana}, {upazila}, {district}
                      {division ? `, ${division} বিভাগ` : ''}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Courier & Payment */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-3 bg-emerald-50/60 dark:bg-emerald-950/40 rounded-xl border border-emerald-100 dark:border-emerald-800/60">
                <span className="text-gray-500 dark:text-slate-400 block text-[10px]">কুরিয়ার সার্ভিস</span>
                <span className="font-bold text-emerald-950 dark:text-emerald-200">{selectedCourier?.name || ''}</span>
              </div>
              <div className="p-3 bg-emerald-50/60 dark:bg-emerald-950/40 rounded-xl border border-emerald-100 dark:border-emerald-800/60">
                <span className="text-gray-500 dark:text-slate-400 block text-[10px]">পেমেন্ট মাধ্যম</span>
                <span className="font-bold text-emerald-950 dark:text-emerald-200">{paymentMethod}</span>
              </div>
            </div>

            {/* Items Summary */}
            <div className="space-y-1 pt-1 text-xs">
              <span className="font-bold text-gray-800 dark:text-slate-200 block text-[11px] tabular-nums">
                আইটেম সারসংক্ষেপ ({formatLocalizedNumber(cart.length, language)} টি পণ্য):
              </span>
              <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                {cart.map((item) => {
                  const priceCalc = calculateEffectivePrice(
                    item.product.regularPrice,
                    item.product.discountPercentage,
                    item.product.discountStartDate,
                    item.product.discountEndDate
                  );
                  const hasActiveDiscount =
                    priceCalc.isDiscountActive && priceCalc.effectivePrice < priceCalc.regularPrice;
                  return (
                    <div key={item.productId} className="flex items-center justify-between py-1 border-b border-gray-100 dark:border-[#27392c] text-gray-700 dark:text-slate-300">
                      <span className="truncate max-w-[180px] tabular-nums">
                        {item.product.nameBn} × {formatLocalizedNumber(item.quantity, language)}
                      </span>
                      <div className="flex items-baseline gap-1.5 shrink-0">
                        <span className="font-bold text-[#007A3D] dark:text-emerald-400">
                          {formatCurrency(priceCalc.effectivePrice * item.quantity, language)}
                        </span>
                        {hasActiveDiscount && (
                          <span className="text-[11px] text-gray-400 dark:text-slate-500 line-through">
                            {formatCurrency(priceCalc.regularPrice * item.quantity, language)}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Subtotal, Delivery Charge & Final Total Breakdown */}
            <div className="p-3.5 bg-[#006B35]/10 dark:bg-emerald-950/50 rounded-2xl space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-gray-700 dark:text-slate-300">
                <span>উপমোট (Subtotal):</span>
                <span className="font-bold text-gray-900 dark:text-slate-100">{formatCurrency(cartTotals.subtotal, language)}</span>
              </div>
              {cartTotals.couponDiscount > 0 && (
                <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400 font-semibold">
                  <span>কুপন ছাড় (Discount):</span>
                  <span>- {formatCurrency(cartTotals.couponDiscount, language)}</span>
                </div>
              )}
              <div className="flex items-center justify-between text-gray-700 dark:text-slate-300">
                <span>ডেলিভারি চার্জ ({courierCalculation.zoneLabelBn}):</span>
                <span className={`font-bold ${calculatedFreight === 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-gray-900 dark:text-slate-100'}`}>
                  {calculatedFreight === 0 ? 'ফ্রি (FREE)' : formatCurrency(calculatedFreight, language)}
                </span>
              </div>
              <div className="pt-1.5 border-t border-[#006B35]/20 dark:border-emerald-800/60 flex items-center justify-between">
                <span className="font-bold text-gray-900 dark:text-slate-100">সর্বমোট প্রদেয় মূল্য (Final Total):</span>
                <span className="text-base font-black text-[#006B35] dark:text-emerald-400">
                  {formatCurrency(finalOrderTotal, language)}
                </span>
              </div>
            </div>

            {/* Actions */}
            <div className="pt-2 flex gap-3">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="w-1/2 py-2.5 border border-gray-300 dark:border-[#27392c] text-gray-700 dark:text-slate-200 text-xs font-bold rounded-xl hover:bg-gray-50 dark:hover:bg-[#1a271e] cursor-pointer"
              >
                তথ্য পরিবর্তন (Edit)
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={executePlaceOrder}
                className="w-1/2 py-2.5 bg-[#006B35] hover:bg-[#005228] text-white text-xs font-bold rounded-xl shadow-md disabled:opacity-60 cursor-pointer"
              >
                {isSubmitting ? 'প্রসেসিং...' : 'হ্যাঁ, কনফার্ম করুন'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
