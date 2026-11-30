import React, { useState } from 'react';
import { ArrowLeft, MapPin, CheckCircle, Save, Plus, ShieldCheck, Home } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { SearchableDropdown } from '../components/SearchableDropdown';
import { FormFooter } from '../components/FormFooter';
import {
  getDistricts,
  getUpazilas,
  getThanas,
  validateDeliveryAddress,
} from '../utils/location';

export const DeliveryAddressPage: React.FC = () => {
  const { customer, updateCustomerProfile, navigateTo, language, showToast } = useShop();

  const [district, setDistrict] = useState(customer.district || '');
  const [upazila, setUpazila] = useState(customer.upazila || '');
  const [thana, setThana] = useState(customer.thana || '');
  const [village, setVillage] = useState(customer.village || '');
  const [addressDetails, setAddressDetails] = useState(customer.addressDetails || '');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const isDirty =
    district !== (customer.district || '') ||
    upazila !== (customer.upazila || '') ||
    thana !== (customer.thana || '') ||
    village !== (customer.village || '') ||
    addressDetails !== (customer.addressDetails || '');

  const handleClearAddress = () => {
    setDistrict(customer.district || '');
    setUpazila(customer.upazila || '');
    setThana(customer.thana || '');
    setVillage(customer.village || '');
    setAddressDetails(customer.addressDetails || '');
    setErrors({});
  };

  // District options
  const districtList = getDistricts();

  // Cascading Upazila options based on selected District
  const upazilaList = getUpazilas(district);

  // Cascading Thana options based on selected District & Upazila
  const thanaList = getThanas(district, upazila);

  const handleDistrictChange = (selectedDistrict: string) => {
    setDistrict(selectedDistrict);
    // Reset dependent upazila and thana
    const newUpazilas = getUpazilas(selectedDistrict);
    const defaultUpazila = newUpazilas[0] || '';
    setUpazila(defaultUpazila);

    const newThanas = getThanas(selectedDistrict, defaultUpazila);
    setThana(newThanas[0] || '');
  };

  const handleUpazilaChange = (selectedUpazila: string) => {
    setUpazila(selectedUpazila);
    const newThanas = getThanas(district, selectedUpazila);
    setThana(newThanas[0] || '');
  };

  const handleSaveAddress = (e: React.FormEvent) => {
    e.preventDefault();

    const validation = validateDeliveryAddress({
      district,
      upazila,
      thana,
      village,
      addressDetails,
    });

    if (!validation.isValid) {
      setErrors(validation.errors);
      showToast(language === 'bn' ? 'সকল আবশ্যক ঠিকানা তথ্য পূরণ করুন' : 'Please fill all mandatory address fields');
      return;
    }

    setErrors({});
    updateCustomerProfile({
      district,
      upazila,
      thana,
      village,
      addressDetails,
    });

    showToast(language === 'bn' ? 'ডেলিভারি ঠিকানা সফলভাবে সংরক্ষিত হয়েছে' : 'Delivery address saved');
    navigateTo('checkout');
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6 pb-32 sm:pb-16 viewport-padding-safe">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 dark:border-[#27392c] pb-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigateTo('checkout')}
            className="p-2 rounded-full border border-gray-200 dark:border-[#27392c] hover:bg-gray-100 dark:hover:bg-[#1a271e] text-gray-700 dark:text-slate-200 cursor-pointer"
            title={language === 'bn' ? 'চেকআউটে ফিরুন' : 'Back to Checkout'}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-slate-100">
              {language === 'bn' ? 'ডেলিভারি ঠিকানা (Delivery Address)' : 'Delivery Address'}
            </h1>
            <p className="text-xs text-gray-500 dark:text-slate-400">
              {language === 'bn'
                ? 'জেলা, উপজেলা ও থানা স্বতন্ত্র সার্চের মাধ্যমে নির্বাচন করুন'
                : 'Select District, Upazila & Thana with independent search'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigateTo('home')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-200 dark:border-[#27392c] bg-white dark:bg-[#141f17] hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:border-[#007A3D] text-gray-700 dark:text-slate-200 hover:text-[#007A3D] text-xs font-bold transition-colors cursor-pointer shrink-0"
        >
          <Home className="w-3.5 h-3.5" />
          <span>{language === 'bn' ? 'হোমে ফিরুন' : 'Home'}</span>
        </button>
      </div>

      {/* Address Form Card */}
      <form onSubmit={handleSaveAddress} className="bg-white dark:bg-[#141f17] rounded-3xl p-6 sm:p-8 border border-gray-200 dark:border-[#27392c] shadow-xs space-y-5">
        <div className="flex items-center gap-2 pb-3 border-b border-gray-100 dark:border-[#27392c] text-[#007A3D] dark:text-emerald-400">
          <MapPin className="w-5 h-5" />
          <h2 className="font-bold text-sm text-gray-900 dark:text-slate-100">
            {language === 'bn' ? 'বাধ্যতামূলক ঠিকানা ফরম (সকল ফিল্ড পূরণ করুন)' : 'Mandatory Address Fields'}
          </h2>
        </div>

        {/* 1. Searchable District Dropdown */}
        <SearchableDropdown
          label={language === 'bn' ? 'জেলা (District)' : 'District'}
          placeholder="জেলা সার্চ করুন ও বাছাই করুন..."
          options={districtList}
          value={district}
          onChange={handleDistrictChange}
          required
          error={errors.district}
        />

        {/* 2. Searchable Upazila Dropdown (Cascades from District) */}
        <SearchableDropdown
          label={language === 'bn' ? 'উপজেলা (Upazila - জেলার উপর নির্ভরশীল)' : 'Upazila (Depends on District)'}
          placeholder="উপজেলা সার্চ করুন..."
          options={upazilaList}
          value={upazila}
          onChange={handleUpazilaChange}
          disabled={!district}
          required
          error={errors.upazila}
        />

        {/* 3. Searchable Thana Dropdown (Cascades from District & Upazila) */}
        <SearchableDropdown
          label={language === 'bn' ? 'থানা (Thana - জেলা ও উপজেলার উপর নির্ভরশীল)' : 'Thana (Depends on District & Upazila)'}
          placeholder="থানা সার্চ করুন..."
          options={thanaList}
          value={thana}
          onChange={setThana}
          disabled={!upazila}
          required
          error={errors.thana}
        />

        {/* 4. Mandatory Village Name */}
        <div className="space-y-1">
          <label className="block text-xs font-bold text-gray-700 dark:text-slate-300">
            {language === 'bn' ? 'গ্রাম / মহল্লার নাম (Village Name)' : 'Village / Area Name'}{' '}
            <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            value={village}
            onChange={(e) => setVillage(e.target.value)}
            placeholder="আপনার গ্রাম, রোড বা ব্লকের নাম লিখুন..."
            className={`w-full px-3.5 py-2.5 rounded-xl border text-xs bg-white dark:bg-[#1a271e] text-gray-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 ${
              errors.village ? 'border-rose-400 ring-2 ring-rose-100 dark:ring-rose-950/60' : 'border-gray-300 dark:border-[#27392c] focus:border-[#007A3D]'
            }`}
          />
          {errors.village && <p className="text-[11px] text-rose-500 font-medium">{errors.village}</p>}
        </div>

        {/* 5. Mandatory Exact Detailed Delivery Address */}
        <div className="space-y-1">
          <label className="block text-xs font-bold text-gray-700 dark:text-slate-300">
            {language === 'bn' ? 'বিস্তারিত পূর্ণাঙ্গ ঠিকানা (Exact Detailed Address)' : 'Exact Detailed Address'}{' '}
            <span className="text-rose-500">*</span>
          </label>
          <textarea
            rows={3}
            value={addressDetails}
            onChange={(e) => setAddressDetails(e.target.value)}
            placeholder="বাড়ি নং, ফ্ল্যাট/তলা নং, রোডের নাম, ল্যান্ডমার্ক বা পরিচিত স্থান..."
            className={`w-full px-3.5 py-2.5 rounded-xl border text-xs bg-white dark:bg-[#1a271e] text-gray-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 ${
              errors.addressDetails ? 'border-rose-400 ring-2 ring-rose-100 dark:ring-rose-950/60' : 'border-gray-300 dark:border-[#27392c] focus:border-[#007A3D]'
            }`}
          />
          {errors.addressDetails && (
            <p className="text-[11px] text-rose-500 font-medium">{errors.addressDetails}</p>
          )}
        </div>

        {/* Dynamic Form Footer with distinct Save and Clear buttons */}
        <FormFooter
          onClear={handleClearAddress}
          isDirty={isDirty}
          saveText={language === 'bn' ? 'ঠিকানা সংরক্ষণ ও চেকআউটে ফিরুন' : 'Save Address & Return'}
          clearText="রিসেট করুন (Clear)"
        />
      </form>

      {/* Address Rules Notice */}
      <div className="bg-emerald-50 dark:bg-emerald-950/40 rounded-2xl p-4 border border-emerald-100 dark:border-emerald-800/60 text-xs text-emerald-800 dark:text-emerald-300 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
        <div>
          <strong>ঠিকানা নিয়মাবলী (Address Compliance):</strong>
          <p className="text-[11px] text-emerald-700 dark:text-emerald-300/90 mt-0.5">
            সঠিক ও দ্রুত ডেলিভারির স্বার্থে প্রতিটি ঠিকানা ফিল্ড পূরণ করা বাধ্যতামূলক। কুরিয়ার রাইডার আপনার উল্লেখিত থানা ও গ্রামে পৌঁছে সরাসরি ফোনে যোগাযোগ করবে।
          </p>
        </div>
      </div>
    </div>
  );
};
