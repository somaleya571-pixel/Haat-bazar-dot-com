import React, { useState, useRef } from 'react';
import {
  Package,
  Plus,
  Edit2,
  Trash2,
  Search,
  Filter,
  CheckCircle,
  X,
  Calendar,
  AlertTriangle,
  Upload,
  Sparkles,
  Tag,
  DollarSign,
  Layers,
  Building,
  Image as ImageIcon,
  Truck,
} from 'lucide-react';
import { useShop } from '../../context/ShopContext';
import { Product } from '../../types';
import { calculateEffectivePrice, formatCurrency, formatLocalizedNumber } from '../../utils/pricing';
import {
  sanitizeBengaliName,
  isValidBengaliName,
  sanitizeEnglishName,
  isValidEnglishName,
  normalizeDigitsWithoutLeadingZeros,
} from '../../utils/productValidation';
import { CloudinaryImageUploader } from '../../components/CloudinaryImageUploader';
import { FormFooter } from '../../components/FormFooter';

const PRODUCT_CATEGORIES = [
  { id: 'Grocery', nameBn: 'মুদি বাজার (Grocery)' },
  { id: 'Vegetables', nameBn: 'তাজা শাকসবজি ও ফল (Fresh Produce)' },
  { id: 'Rice and Pulses', nameBn: 'চাল, ডাল ও খাদ্যশস্য (Rice & Dal)' },
  { id: 'Cooking Oil & Ghee', nameBn: 'রান্নার তেল ও ঘি (Oil & Ghee)' },
  { id: 'Spices', nameBn: 'খাঁটি মসলা ও চা (Spices & Tea)' },
  { id: 'Dairy Products', nameBn: 'দুধ ও দেশি ডিম (Dairy & Eggs)' },
  { id: 'Honey', nameBn: 'খাঁটি মধু (Honey)' },
  { id: 'Jaggery', nameBn: 'পাটালি ও গুড় (Jaggery)' },
  { id: 'Daily Necessities', nameBn: 'নিত্যপ্রয়োজনীয় (Daily Necessities)' },
  { id: 'Household Products', nameBn: 'গৃহস্থালি সামগ্রী (Household Products)' },
  { id: 'Food Products', nameBn: 'খাদ্যপণ্য ও স্ন্যাকস (Food Products)' },
  { id: 'Other Categories', nameBn: 'অন্যান্য ক্যাটাগরি (Other Categories)' },
];

export const AdminProductsPage: React.FC = () => {
  const { products, addProduct, updateProduct, deleteProduct, adminLanguage, showToast } = useShop();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [deletingProductId, setDeletingProductId] = useState<string | null>(null);

  // New Product Form State
  const initialNewProduct: Omit<Product, 'id'> = {
    name: '',
    nameBn: '',
    category: 'Grocery',
    categoryBn: 'মুদি বাজার',
    regularPrice: 150,
    discountPercentage: 0,
    discountStartDate: '',
    discountEndDate: '',
    expiryDate: '2027-12-31',
    description: '',
    descriptionBn: '',
    stock: 50,
    rating: 5.0,
    reviewCount: 0,
    image: '/assets/products/fresh-produce.jpg',
    images: [],
    unit: '১ কেজি প্যাকেট',
    supplierName: 'Haatbazar.com Direct Sourcing',
    isAvailable: true,
    isFreeDelivery: false,
    isPopular: false,
    isFlashSale: false,
    isNewArrival: true,
    isRecommended: false,
    specifications: {},
  };

  const [newProductForm, setNewProductForm] = useState(initialNewProduct);
  const [addDiscountInput, setAddDiscountInput] = useState<string>('0');
  const [editDiscountInput, setEditDiscountInput] = useState<string>('0');
  const [nameBnWarning, setNameBnWarning] = useState<string | null>(null);
  const [nameEnWarning, setNameEnWarning] = useState<string | null>(null);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [isImageUploading, setIsImageUploading] = useState(false);

  const isComposingBnRef = useRef(false);
  const isComposingEnRef = useRef(false);

  // Filtered Products List
  const filteredProducts = products.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.nameBn.includes(searchTerm) ||
      p.category.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory =
      selectedCategory === 'all' || p.category.toLowerCase() === selectedCategory.toLowerCase();
    return matchesSearch && matchesCategory;
  });

  const resolveCategoryBn = (categoryId: string) =>
    PRODUCT_CATEGORIES.find((c) => c.id === categoryId)?.nameBn.split(' (')[0] || categoryId;

  const handleBnNameInput = (raw: string, isEdit: boolean, finalize = false) => {
    const { value, hadInvalidChars } = sanitizeBengaliName(raw, finalize);
    if (hadInvalidChars) {
      setNameBnWarning('বাংলা নামের ঘরে শুধুমাত্র বাংলা অক্ষর লেখা যাবে।');
    } else {
      setNameBnWarning(null);
    }
    if (isEdit) {
      setEditingProduct((prev) => (prev ? { ...prev, nameBn: value } : prev));
    } else {
      setNewProductForm((prev) => ({ ...prev, nameBn: value }));
    }
  };

  const handleEnNameInput = (raw: string, isEdit: boolean, finalize = false) => {
    const { value, hadInvalidChars } = sanitizeEnglishName(raw, finalize);
    if (hadInvalidChars) {
      setNameEnWarning('ইংরেজি নামের ঘরে শুধুমাত্র ইংরেজি অক্ষর ব্যবহার করুন।');
    } else {
      setNameEnWarning(null);
    }
    if (isEdit) {
      setEditingProduct((prev) => (prev ? { ...prev, name: value } : prev));
    } else {
      setNewProductForm((prev) => ({ ...prev, name: value }));
    }
  };

  const handleCreateProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (isImageUploading) {
      showToast('ছবি আপলোড সম্পন্ন হওয়া পর্যন্ত অনুগ্রহ করে অপেক্ষা করুন');
      return;
    }
    const cleanNameBn = sanitizeBengaliName(newProductForm.nameBn, true).value;
    const cleanNameEn = sanitizeEnglishName(newProductForm.name, true).value;

    if (!isValidBengaliName(cleanNameBn)) {
      setNameBnWarning('বাংলা নামে শুধুমাত্র বাংলা অক্ষর প্রদান করুন।');
      showToast('বাংলা নামে শুধুমাত্র বাংলা অক্ষর প্রদান করুন');
      return;
    }
    if (!isValidEnglishName(cleanNameEn)) {
      setNameEnWarning('ইংরেজি নামে শুধুমাত্র ইংরেজি অক্ষর (Title Case) প্রদান করুন।');
      showToast('ইংরেজি নামে শুধুমাত্র ইংরেজি অক্ষর প্রদান করুন');
      return;
    }
    if (newProductForm.regularPrice <= 0) {
      showToast('পণ্যের সঠিক নিয়মিত মূল্য প্রদান করুন');
      return;
    }

    const mergedImages = Array.from(
      new Set([newProductForm.image, ...(newProductForm.images || [])].filter(Boolean))
    );

    const newProd: Product = {
      ...newProductForm,
      id: `hb-prod-${Date.now()}`,
      name: cleanNameEn,
      nameBn: cleanNameBn,
      categoryBn: resolveCategoryBn(newProductForm.category),
      images: mergedImages,
    };

    addProduct(newProd);
    setIsAddModalOpen(false);
    setNewProductForm(initialNewProduct);
    setAddDiscountInput('0');
    setNameBnWarning(null);
    setNameEnWarning(null);
    setImageUrlInput('');
  };

  const handleSaveEditedProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    if (isImageUploading) {
      showToast('ছবি আপলোড সম্পন্ন হওয়া পর্যন্ত অনুগ্রহ করে অপেক্ষা করুন');
      return;
    }
    const cleanNameBn = sanitizeBengaliName(editingProduct.nameBn, true).value;
    const cleanNameEn = sanitizeEnglishName(editingProduct.name, true).value;

    if (!isValidBengaliName(cleanNameBn)) {
      setNameBnWarning('বাংলা নামে শুধুমাত্র বাংলা অক্ষর প্রদান করুন।');
      showToast('বাংলা নামে শুধুমাত্র বাংলা অক্ষর প্রদান করুন');
      return;
    }
    if (!isValidEnglishName(cleanNameEn)) {
      setNameEnWarning('ইংরেজি নামে শুধুমাত্র ইংরেজি অক্ষর (Title Case) প্রদান করুন।');
      showToast('ইংরেজি নামে শুধুমাত্র ইংরেজি অক্ষর প্রদান করুন');
      return;
    }
    if (editingProduct.regularPrice <= 0) {
      showToast('পণ্যের সঠিক নিয়মিত মূল্য প্রদান করুন');
      return;
    }

    const mergedImages = Array.from(
      new Set([editingProduct.image, ...(editingProduct.images || [])].filter(Boolean))
    );

    updateProduct({
      ...editingProduct,
      name: cleanNameEn,
      nameBn: cleanNameBn,
      categoryBn: resolveCategoryBn(editingProduct.category),
      images: mergedImages,
    });
    setEditingProduct(null);
    setEditDiscountInput('0');
    setNameBnWarning(null);
    setNameEnWarning(null);
    setImageUrlInput('');
  };

  const handleConfirmDelete = () => {
    if (deletingProductId) {
      deleteProduct(deletingProductId);
      setDeletingProductId(null);
    }
  };

  const handleAddImageToForm = (isEdit: boolean) => {
    if (!imageUrlInput.trim()) return;
    if (isEdit && editingProduct) {
      const curImages = editingProduct.images || [editingProduct.image];
      setEditingProduct({
        ...editingProduct,
        images: [...curImages, imageUrlInput.trim()],
      });
    } else {
      const curImages = newProductForm.images || [];
      setNewProductForm({
        ...newProductForm,
        images: [...curImages, imageUrlInput.trim()],
      });
    }
    setImageUrlInput('');
    showToast('ছবি যুক্ত হয়েছে');
  };

  return (
    <div className="space-y-6 viewport-padding-safe pb-28 sm:pb-12">
      {/* 1. HEADER & ACTION BAR */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E2E8F0] shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-[#17231B] flex items-center gap-2">
            <Package className="w-6 h-6 text-[#006B35]" />
            <span>পণ্য ব্যবস্থাপনা ও ক্যাটালগ (Product Management)</span>
          </h1>
          <p className="text-xs text-[#64748B]">
            পণ্য যোগ, মূল্য, ডিসকাউন্ট সময়সীমা, এক্সপায়ারি ডেট ও স্টক নিয়ন্ত্রণ করুন
          </p>
        </div>

        <button
          onClick={() => {
            setNameBnWarning(null);
            setNameEnWarning(null);
            setAddDiscountInput(String(newProductForm.discountPercentage ?? 0));
            setIsAddModalOpen(true);
          }}
          className="px-5 py-2.5 bg-[#006B35] hover:bg-[#005229] text-white text-xs font-bold rounded-2xl shadow-xs transition-transform hover:scale-102 flex items-center gap-2 cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>নতুন পণ্য যুক্ত করুন (+ Add Product)</span>
        </button>
      </div>

      {/* 2. SEARCH & CATEGORY FILTER */}
      <div className="bg-white rounded-3xl p-4 border border-[#E2E8F0] shadow-xs flex flex-col md:flex-row items-center justify-between gap-3 text-xs">
        {/* Search */}
        <div className="relative w-full md:w-80">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="নাম বা ক্যাটাগরি দিয়ে খুঁজুন..."
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-gray-300 focus:border-[#006B35] outline-hidden bg-gray-50/50"
          />
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
        </div>

        {/* Category Dropdown */}
        <div className="flex items-center gap-2 w-full md:w-auto">
          <Filter className="w-4 h-4 text-gray-500 shrink-0" />
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="w-full md:w-auto p-2 rounded-xl border border-gray-300 bg-white font-bold text-gray-700 focus:border-[#006B35] outline-hidden"
          >
            <option value="all">
              সকল ক্যাটাগরি (All Categories - {formatLocalizedNumber(products.length, adminLanguage)})
            </option>
            {PRODUCT_CATEGORIES.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.nameBn}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 3. PRODUCTS DATA TABLE */}
      <div className="bg-white rounded-3xl p-6 border border-[#E2E8F0] shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
          <span className="text-xs font-bold text-gray-500">
            মোট তালিকাভুক্ত পণ্য: <strong>{formatLocalizedNumber(filteredProducts.length, adminLanguage)}</strong> টি
          </span>
          <span className="text-[11px] text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full font-bold">
            কাস্টমার প্যানেলে সরাসরি সিঙ্ক্রোনাইজড
          </span>
        </div>

        <div className="divide-y divide-gray-100 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="text-gray-400 border-b border-gray-100 text-[11px] font-bold uppercase">
                <th className="py-3">পণ্য</th>
                <th className="py-3">ক্যাটাগরি</th>
                <th className="py-3">নিয়মিত মূল্য</th>
                <th className="py-3">ছাড় (%)</th>
                <th className="py-3">কার্যকর মূল্য</th>
                <th className="py-3">স্টক</th>
                <th className="py-3">মেয়াদ (Expiry)</th>
                <th className="py-3">স্ট্যাটাস</th>
                <th className="py-3 text-right">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredProducts.map((prod) => {
                const priceCalc = calculateEffectivePrice(
                  prod.regularPrice,
                  prod.discountPercentage,
                  prod.discountStartDate,
                  prod.discountEndDate
                );

                return (
                  <tr key={prod.id} className="hover:bg-gray-50/70 transition-colors">
                    <td className="py-3 flex items-center gap-2.5 max-w-xs">
                      <img
                        src={prod.image}
                        alt=""
                        className="w-10 h-10 object-contain rounded-xl bg-gray-50 p-1 border border-gray-100 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="font-bold text-gray-900 truncate">{prod.nameBn}</p>
                          {prod.isFreeDelivery && (
                            <span className="shrink-0 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-100 text-[#006B35] text-[9px] font-bold">
                              <Truck className="w-2.5 h-2.5" />
                              ফ্রি ডেলিভারি
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-gray-400 truncate">{prod.name}</p>
                      </div>
                    </td>
                    <td className="py-3 font-semibold text-gray-700">{prod.category}</td>
                    <td className="py-3 font-semibold text-gray-600">
                      {formatCurrency(prod.regularPrice, adminLanguage)}
                    </td>
                    <td className="py-3">
                      {prod.discountPercentage > 0 ? (
                        <span className="bg-rose-100 text-rose-700 px-2 py-0.5 rounded-md font-bold text-[10px]">
                          {formatLocalizedNumber(prod.discountPercentage, adminLanguage)}% OFF
                        </span>
                      ) : (
                        <span className="text-gray-400">{adminLanguage === 'bn' ? '০%' : '0%'}</span>
                      )}
                    </td>
                    <td className="py-3 font-bold text-[#006B35] font-mono text-sm">
                      {formatCurrency(priceCalc.effectivePrice, adminLanguage)}
                    </td>
                    <td className="py-3">
                      <span
                        className={`font-bold px-2 py-0.5 rounded text-[10px] ${
                          prod.stock > 10
                            ? 'bg-emerald-50 text-emerald-800'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {formatLocalizedNumber(prod.stock, adminLanguage)} টি
                      </span>
                    </td>
                    <td className="py-3 font-mono text-gray-600">{prod.expiryDate}</td>
                    <td className="py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          prod.isAvailable !== false
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {prod.isAvailable !== false ? 'ইন স্টক' : 'স্টক আউট'}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            setNameBnWarning(null);
                            setNameEnWarning(null);
                            setEditDiscountInput(String(prod.discountPercentage ?? 0));
                            setEditingProduct({ ...prod });
                          }}
                          className="p-1.5 bg-emerald-50 hover:bg-emerald-100 text-[#006B35] rounded-lg transition-colors cursor-pointer"
                          title="সম্পাদনা করুন"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setDeletingProductId(prod.id)}
                          className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-lg transition-colors cursor-pointer"
                          title="মুছে ফেলুন"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. ADD NEW PRODUCT MODAL */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in overflow-y-auto">
          <form
            onSubmit={handleCreateProduct}
            className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-gray-200 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-emerald-50 text-[#006B35]">
                  <Plus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-gray-900">নতুন পণ্য তালিকাভুক্তি</h3>
                  <p className="text-xs text-gray-500">সকল তথ্য নির্ভুলভাবে ইনপুট দিন</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-gray-100 text-gray-400 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
              <div className="space-y-1">
                <label className="font-bold text-gray-700">
                  বাংলা নাম (Bangla Name) *{' '}
                  <span className="text-[10px] font-normal text-emerald-700">(শুধু বাংলা)</span>
                </label>
                <input
                  type="text"
                  value={newProductForm.nameBn}
                  onCompositionStart={() => {
                    isComposingBnRef.current = true;
                  }}
                  onCompositionEnd={(e) => {
                    isComposingBnRef.current = false;
                    handleBnNameInput(e.currentTarget.value, false, false);
                  }}
                  onChange={(e) => {
                    if (isComposingBnRef.current || (e.nativeEvent as InputEvent).isComposing) {
                      setNewProductForm((prev) => ({ ...prev, nameBn: e.target.value }));
                      return;
                    }
                    handleBnNameInput(e.target.value, false, false);
                  }}
                  onBlur={(e) => handleBnNameInput(e.target.value, false, true)}
                  placeholder="যেমন: সুন্দরবনের খাঁটি মধু"
                  className="w-full p-2.5 rounded-xl border border-gray-300 focus:border-[#006B35] outline-hidden"
                  required
                />
                {nameBnWarning && (
                  <p className="text-[10px] font-semibold text-rose-600">{nameBnWarning}</p>
                )}
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-700">
                  ইংরেজি নাম (English Name) *{' '}
                  <span className="text-[10px] font-normal text-emerald-700">(Title Case)</span>
                </label>
                <input
                  type="text"
                  value={newProductForm.name}
                  onCompositionStart={() => {
                    isComposingEnRef.current = true;
                  }}
                  onCompositionEnd={(e) => {
                    isComposingEnRef.current = false;
                    handleEnNameInput(e.currentTarget.value, false, false);
                  }}
                  onChange={(e) => {
                    if (isComposingEnRef.current || (e.nativeEvent as InputEvent).isComposing) {
                      setNewProductForm((prev) => ({ ...prev, name: e.target.value }));
                      return;
                    }
                    handleEnNameInput(e.target.value, false, false);
                  }}
                  onBlur={(e) => handleEnNameInput(e.target.value, false, true)}
                  placeholder="e.g. Pure Sundarban Honey"
                  className="w-full p-2.5 rounded-xl border border-gray-300 focus:border-[#006B35] outline-hidden"
                  required
                />
                {nameEnWarning && (
                  <p className="text-[10px] font-semibold text-rose-600">{nameEnWarning}</p>
                )}
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-700">ক্যাটাগরি *</label>
                <select
                  value={newProductForm.category}
                  onChange={(e) => setNewProductForm({ ...newProductForm, category: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-gray-300 focus:border-[#006B35] outline-hidden bg-white"
                >
                  {PRODUCT_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.nameBn}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-700">সাপ্লায়ার / ব্র্যান্ড কোম্পানি</label>
                <input
                  type="text"
                  value={newProductForm.supplierName || ''}
                  onChange={(e) =>
                    setNewProductForm({ ...newProductForm, supplierName: e.target.value })
                  }
                  placeholder="যেমন: সুন্দরবন মধুহাব"
                  className="w-full p-2.5 rounded-xl border border-gray-300 focus:border-[#006B35] outline-hidden"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-700">নিয়মিত মূল্য (৳) *</label>
                <input
                  type="number"
                  min="1"
                  value={newProductForm.regularPrice}
                  onChange={(e) =>
                    setNewProductForm({ ...newProductForm, regularPrice: Number(e.target.value) })
                  }
                  className="w-full p-2.5 rounded-xl border border-gray-300 focus:border-[#006B35] outline-hidden"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-700">ডিসকাউন্ট শতকরা (%)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={addDiscountInput}
                  onFocus={(e) => {
                    if (e.currentTarget.value === '0') {
                      e.currentTarget.select();
                    }
                  }}
                  onChange={(e) => {
                    const normalized = normalizeDigitsWithoutLeadingZeros(e.target.value, {
                      max: 100,
                      allowEmpty: true,
                    });
                    setAddDiscountInput(normalized);
                    setNewProductForm((prev) => ({
                      ...prev,
                      discountPercentage: normalized === '' ? 0 : Number(normalized),
                    }));
                  }}
                  onBlur={() => {
                    if (addDiscountInput === '') {
                      setAddDiscountInput('0');
                    }
                  }}
                  placeholder="0"
                  className="w-full p-2.5 rounded-xl border border-gray-300 focus:border-[#006B35] outline-hidden font-mono"
                />
                {newProductForm.discountPercentage > 0 && newProductForm.regularPrice > 0 && (
                  <p className="text-[10px] font-bold text-[#006B35]">
                    ডিসকাউন্ট পরবর্তী মূল্য:{' '}
                    {formatCurrency(
                      Math.round(
                        newProductForm.regularPrice * (1 - newProductForm.discountPercentage / 100)
                      ),
                      adminLanguage
                    )}{' '}
                    <span className="text-gray-400 line-through">
                      {formatCurrency(newProductForm.regularPrice, adminLanguage)}
                    </span>
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-700">ছাড় শুরুর তারিখ</label>
                <input
                  type="date"
                  value={newProductForm.discountStartDate?.substring(0, 10) || ''}
                  onChange={(e) =>
                    setNewProductForm({
                      ...newProductForm,
                      discountStartDate: e.target.value || '',
                    })
                  }
                  className="w-full p-2.5 rounded-xl border border-gray-300 focus:border-[#006B35] outline-hidden"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-700">ছাড় শেষের তারিখ</label>
                <input
                  type="date"
                  value={newProductForm.discountEndDate?.substring(0, 10) || ''}
                  onChange={(e) =>
                    setNewProductForm({
                      ...newProductForm,
                      discountEndDate: e.target.value || '',
                    })
                  }
                  className="w-full p-2.5 rounded-xl border border-gray-300 focus:border-[#006B35] outline-hidden"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-700">স্টক পরিমাণ *</label>
                <input
                  type="number"
                  min="0"
                  value={newProductForm.stock}
                  onChange={(e) =>
                    setNewProductForm({ ...newProductForm, stock: Number(e.target.value) })
                  }
                  className="w-full p-2.5 rounded-xl border border-gray-300 focus:border-[#006B35] outline-hidden"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-700">প্যাকেজিং ইউনিট</label>
                <input
                  type="text"
                  value={newProductForm.unit}
                  onChange={(e) => setNewProductForm({ ...newProductForm, unit: e.target.value })}
                  placeholder="যেমন: ১ কেজি বয়াম"
                  className="w-full p-2.5 rounded-xl border border-gray-300 focus:border-[#006B35] outline-hidden"
                />
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label className="font-bold text-gray-700">মেয়াদোত্তীর্ণের তারিখ (Expiry Date) *</label>
                <input
                  type="date"
                  value={newProductForm.expiryDate}
                  onChange={(e) =>
                    setNewProductForm({ ...newProductForm, expiryDate: e.target.value })
                  }
                  className="w-full p-2.5 rounded-xl border border-gray-300 focus:border-[#006B35] outline-hidden font-mono"
                  required
                />
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label className="font-bold text-gray-700">পণ্যের বিবরণ (বাংলা)</label>
                <textarea
                  rows={2}
                  value={newProductForm.descriptionBn}
                  onChange={(e) =>
                    setNewProductForm({ ...newProductForm, descriptionBn: e.target.value })
                  }
                  placeholder="পণ্যের গুণগত মান, উৎস ও ব্যবহারবিধি লিখুন..."
                  className="w-full p-2.5 rounded-xl border border-gray-300 focus:border-[#006B35] outline-hidden"
                />
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label className="font-bold text-gray-700">Product Description (English)</label>
                <textarea
                  rows={2}
                  value={newProductForm.description}
                  onChange={(e) =>
                    setNewProductForm({ ...newProductForm, description: e.target.value })
                  }
                  placeholder="Enter product description in English (optional)..."
                  className="w-full p-2.5 rounded-xl border border-gray-300 focus:border-[#006B35] outline-hidden"
                />
              </div>

              {/* Direct Cloudinary Image Uploader for Primary Product Image */}
              <div className="sm:col-span-2 pt-1">
                <CloudinaryImageUploader
                  label="পণ্যের মূল কভার ছবি (Cloudinary Direct Upload)"
                  currentImageUrl={newProductForm.image}
                  onImageUploaded={(url) =>
                    setNewProductForm((prev) => ({ ...prev, image: url }))
                  }
                  onUploadingChange={setIsImageUploading}
                  aspectRatio="square"
                  helperText="সরাসরি Cloudinary বা কমপ্রেসড ফরম্যাটে পণ্যের ছবি আপলোড হবে।"
                />
              </div>

              {/* Multi-image Gallery with Cloudinary and URL Support */}
              <div className="space-y-2 sm:col-span-2 p-3.5 bg-gray-50 dark:bg-gray-800/60 rounded-2xl border border-gray-200 dark:border-gray-700 text-xs">
                <label className="font-bold text-gray-700 dark:text-gray-200 block">
                  অতিরিক্ত গ্যালারি ছবিসমূহ (Additional Gallery Images)
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    inputMode="url"
                    value={imageUrlInput}
                    onChange={(e) => setImageUrlInput(e.target.value)}
                    placeholder="ছবির URL পেস্ট করুন..."
                    className="flex-1 p-2 rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddImageToForm(false)}
                    className="px-4 py-2 bg-[#006B35] text-white rounded-xl font-bold cursor-pointer shrink-0"
                  >
                    গ্যালারিতে যোগ করুন
                  </button>
                </div>
                {newProductForm.images && newProductForm.images.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-2">
                    {newProductForm.images.map((img, i) => (
                      <div key={i} className="relative group">
                        <img
                          src={img}
                          alt=""
                          className="w-12 h-12 object-cover rounded-xl border border-gray-300 dark:border-gray-600 shadow-2xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const updated = newProductForm.images?.filter((_, idx) => idx !== i) || [];
                            setNewProductForm({ ...newProductForm, images: updated });
                          }}
                          className="absolute -top-1 -right-1 bg-rose-600 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Feature Toggles */}
              <div className="sm:col-span-2 flex flex-wrap gap-4 pt-1">
                <label className="flex items-center gap-2 cursor-pointer font-bold text-gray-700 dark:text-gray-300">
                  <input
                    type="checkbox"
                    checked={newProductForm.isFlashSale}
                    onChange={(e) =>
                      setNewProductForm({ ...newProductForm, isFlashSale: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#006B35]"
                  />
                  <span>ফ্ল্যাশ সেল (Flash Sale)</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer font-bold text-gray-700 dark:text-gray-300">
                  <input
                    type="checkbox"
                    checked={newProductForm.isPopular}
                    onChange={(e) =>
                      setNewProductForm({ ...newProductForm, isPopular: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#006B35]"
                  />
                  <span>জনপ্রিয় পণ্য (Popular)</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer font-bold text-gray-700 dark:text-gray-300">
                  <input
                    type="checkbox"
                    checked={newProductForm.isAvailable}
                    onChange={(e) =>
                      setNewProductForm({ ...newProductForm, isAvailable: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#006B35]"
                  />
                  <span>উপলব্ধ (Available in Stock)</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer font-bold text-[#006B35] bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200">
                  <input
                    type="checkbox"
                    checked={Boolean(newProductForm.isFreeDelivery)}
                    onChange={(e) =>
                      setNewProductForm({ ...newProductForm, isFreeDelivery: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#006B35]"
                  />
                  <Truck className="w-3.5 h-3.5" />
                  <span>ফ্রি ডেলিভারি (Free Delivery)</span>
                </label>
              </div>
            </div>

            {/* Dynamic Form Footer with distinct Save and Clear buttons */}
            <FormFooter
              onClear={() => {
                setNewProductForm(initialNewProduct);
                setAddDiscountInput('0');
                setNameBnWarning(null);
                setNameEnWarning(null);
                setImageUrlInput('');
              }}
              isDirty={Boolean(newProductForm.nameBn || newProductForm.regularPrice !== 150 || newProductForm.description)}
              saveText="পণ্য প্রকাশ করুন (Save Product)"
              clearText="ফর্ম রিসেট করুন (Clear)"
            />
          </form>
        </div>
      )}

      {/* 5. EDIT PRODUCT MODAL */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in overflow-y-auto">
          <form
            onSubmit={handleSaveEditedProduct}
            className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-gray-200 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="font-bold text-base text-gray-900">
                পণ্য সম্পাদনা: {editingProduct.nameBn}
              </h3>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="p-1 rounded-full text-gray-400 hover:bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="space-y-1">
                <label className="font-bold text-gray-700">
                  বাংলা নাম (Bangla Name) *{' '}
                  <span className="text-[10px] font-normal text-emerald-700">(শুধু বাংলা)</span>
                </label>
                <input
                  type="text"
                  value={editingProduct.nameBn}
                  onCompositionStart={() => {
                    isComposingBnRef.current = true;
                  }}
                  onCompositionEnd={(e) => {
                    isComposingBnRef.current = false;
                    handleBnNameInput(e.currentTarget.value, true, false);
                  }}
                  onChange={(e) => {
                    if (isComposingBnRef.current || (e.nativeEvent as InputEvent).isComposing) {
                      setEditingProduct((prev) =>
                        prev ? { ...prev, nameBn: e.target.value } : prev
                      );
                      return;
                    }
                    handleBnNameInput(e.target.value, true, false);
                  }}
                  onBlur={(e) => handleBnNameInput(e.target.value, true, true)}
                  placeholder="যেমন: সুন্দরবনের খাঁটি মধু"
                  className="w-full p-2.5 rounded-xl border border-gray-300 focus:border-[#006B35]"
                  required
                />
                {nameBnWarning && (
                  <p className="text-[10px] font-semibold text-rose-600">{nameBnWarning}</p>
                )}
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-700">
                  ইংরেজি নাম (English Name) *{' '}
                  <span className="text-[10px] font-normal text-emerald-700">(Title Case)</span>
                </label>
                <input
                  type="text"
                  value={editingProduct.name}
                  onCompositionStart={() => {
                    isComposingEnRef.current = true;
                  }}
                  onCompositionEnd={(e) => {
                    isComposingEnRef.current = false;
                    handleEnNameInput(e.currentTarget.value, true, false);
                  }}
                  onChange={(e) => {
                    if (isComposingEnRef.current || (e.nativeEvent as InputEvent).isComposing) {
                      setEditingProduct((prev) =>
                        prev ? { ...prev, name: e.target.value } : prev
                      );
                      return;
                    }
                    handleEnNameInput(e.target.value, true, false);
                  }}
                  onBlur={(e) => handleEnNameInput(e.target.value, true, true)}
                  placeholder="e.g. Pure Sundarban Honey"
                  className="w-full p-2.5 rounded-xl border border-gray-300 focus:border-[#006B35]"
                  required
                />
                {nameEnWarning && (
                  <p className="text-[10px] font-semibold text-rose-600">{nameEnWarning}</p>
                )}
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-700">ক্যাটাগরি</label>
                <select
                  value={editingProduct.category}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      category: e.target.value,
                      categoryBn: resolveCategoryBn(e.target.value),
                    })
                  }
                  className="w-full p-2.5 rounded-xl border border-gray-300 bg-white"
                >
                  {PRODUCT_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.nameBn}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-700">সাপ্লায়ার / ব্র্যান্ড কোম্পানি</label>
                <input
                  type="text"
                  value={editingProduct.supplierName || ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, supplierName: e.target.value })
                  }
                  className="w-full p-2.5 rounded-xl border border-gray-300"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-700">নিয়মিত মূল্য (৳) *</label>
                <input
                  type="number"
                  min="1"
                  value={editingProduct.regularPrice}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      regularPrice: Number(e.target.value),
                    })
                  }
                  className="w-full p-2.5 rounded-xl border border-gray-300"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-700">ডিসকাউন্ট (%)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={editDiscountInput}
                  onFocus={(e) => {
                    if (e.currentTarget.value === '0') {
                      e.currentTarget.select();
                    }
                  }}
                  onChange={(e) => {
                    const normalized = normalizeDigitsWithoutLeadingZeros(e.target.value, {
                      max: 100,
                      allowEmpty: true,
                    });
                    setEditDiscountInput(normalized);
                    setEditingProduct((prev) =>
                      prev
                        ? {
                            ...prev,
                            discountPercentage: normalized === '' ? 0 : Number(normalized),
                          }
                        : prev
                    );
                  }}
                  onBlur={() => {
                    if (editDiscountInput === '') {
                      setEditDiscountInput('0');
                    }
                  }}
                  placeholder="0"
                  className="w-full p-2.5 rounded-xl border border-gray-300 font-mono"
                />
                {editingProduct.discountPercentage > 0 && editingProduct.regularPrice > 0 && (
                  <p className="text-[10px] font-bold text-[#006B35]">
                    ডিসকাউন্ট পরবর্তী মূল্য:{' '}
                    {formatCurrency(
                      Math.round(
                        editingProduct.regularPrice * (1 - editingProduct.discountPercentage / 100)
                      ),
                      adminLanguage
                    )}{' '}
                    <span className="text-gray-400 line-through">
                      {formatCurrency(editingProduct.regularPrice, adminLanguage)}
                    </span>
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-700">ছাড় শুরুর তারিখ</label>
                <input
                  type="date"
                  value={editingProduct.discountStartDate?.substring(0, 10) || ''}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      discountStartDate: e.target.value || '',
                    })
                  }
                  className="w-full p-2.5 rounded-xl border border-gray-300"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-700">ছাড় শেষের তারিখ</label>
                <input
                  type="date"
                  value={editingProduct.discountEndDate?.substring(0, 10) || ''}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      discountEndDate: e.target.value || '',
                    })
                  }
                  className="w-full p-2.5 rounded-xl border border-gray-300"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-700">স্টক পরিমাণ *</label>
                <input
                  type="number"
                  min="0"
                  value={editingProduct.stock}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      stock: Number(e.target.value),
                    })
                  }
                  className="w-full p-2.5 rounded-xl border border-gray-300"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-700">প্যাকেজিং ইউনিট</label>
                <input
                  type="text"
                  value={editingProduct.unit || ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, unit: e.target.value })
                  }
                  className="w-full p-2.5 rounded-xl border border-gray-300"
                />
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label className="font-bold text-gray-700">মেয়াদোত্তীর্ণের তারিখ *</label>
                <input
                  type="date"
                  value={editingProduct.expiryDate}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, expiryDate: e.target.value })
                  }
                  className="w-full p-2.5 rounded-xl border border-gray-300 font-mono"
                  required
                />
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label className="font-bold text-gray-700">পণ্যের বিবরণ (বাংলা)</label>
                <textarea
                  rows={2}
                  value={editingProduct.descriptionBn || ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, descriptionBn: e.target.value })
                  }
                  className="w-full p-2.5 rounded-xl border border-gray-300"
                />
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label className="font-bold text-gray-700">Product Description (English)</label>
                <textarea
                  rows={2}
                  value={editingProduct.description || ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, description: e.target.value })
                  }
                  className="w-full p-2.5 rounded-xl border border-gray-300"
                />
              </div>

              {/* Direct Cloudinary Image Uploader for Edit Product Modal */}
              <div className="sm:col-span-2 pt-1">
                <CloudinaryImageUploader
                  label="পণ্যের কভার ছবি পরিবর্তন (Cloudinary Direct Upload)"
                  currentImageUrl={editingProduct.image}
                  onImageUploaded={(url) =>
                    setEditingProduct((prev) => (prev ? { ...prev, image: url } : prev))
                  }
                  onUploadingChange={setIsImageUploading}
                  aspectRatio="square"
                  helperText="নতুন ছবি আপলোড করতে ডিভাইস থেকে নির্বাচন করুন বা ড্রপ করুন।"
                />
              </div>

              {/* Multi-image Gallery in Edit Modal */}
              <div className="space-y-2 sm:col-span-2 p-3.5 bg-gray-50 rounded-2xl border border-gray-200 text-xs">
                <label className="font-bold text-gray-700 block">
                  অতিরিক্ত গ্যালারি ছবিসমূহ (Additional Gallery Images)
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    inputMode="url"
                    value={imageUrlInput}
                    onChange={(e) => setImageUrlInput(e.target.value)}
                    placeholder="ছবির URL পেস্ট করুন..."
                    className="flex-1 p-2 rounded-xl border border-gray-300 bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddImageToForm(true)}
                    className="px-4 py-2 bg-[#006B35] text-white rounded-xl font-bold cursor-pointer shrink-0"
                  >
                    গ্যালারিতে যোগ করুন
                  </button>
                </div>
                {editingProduct.images && editingProduct.images.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-2">
                    {editingProduct.images.map((img, i) => (
                      <div key={i} className="relative group">
                        <img
                          src={img}
                          alt=""
                          className="w-12 h-12 object-cover rounded-xl border border-gray-300 shadow-2xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const updated = editingProduct.images?.filter((_, idx) => idx !== i) || [];
                            setEditingProduct({ ...editingProduct, images: updated });
                          }}
                          className="absolute -top-1 -right-1 bg-rose-600 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Feature Toggles in Edit Modal */}
              <div className="sm:col-span-2 flex flex-wrap gap-4 pt-1">
                <label className="flex items-center gap-2 cursor-pointer font-bold text-gray-700">
                  <input
                    type="checkbox"
                    checked={Boolean(editingProduct.isFlashSale)}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, isFlashSale: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#006B35]"
                  />
                  <span>ফ্ল্যাশ সেল (Flash Sale)</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer font-bold text-gray-700">
                  <input
                    type="checkbox"
                    checked={Boolean(editingProduct.isPopular)}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, isPopular: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#006B35]"
                  />
                  <span>জনপ্রিয় পণ্য (Popular)</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer font-bold text-gray-700">
                  <input
                    type="checkbox"
                    checked={Boolean(editingProduct.isRecommended)}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, isRecommended: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#006B35]"
                  />
                  <span>রেকমেন্ডেড (Recommended)</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer font-bold text-gray-700">
                  <input
                    type="checkbox"
                    checked={editingProduct.isAvailable !== false}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, isAvailable: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#006B35]"
                  />
                  <span>উপলব্ধ (Available in Stock)</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer font-bold text-[#006B35] bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200">
                  <input
                    type="checkbox"
                    checked={Boolean(editingProduct.isFreeDelivery)}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, isFreeDelivery: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#006B35]"
                  />
                  <Truck className="w-3.5 h-3.5" />
                  <span>ফ্রি ডেলিভারি (Free Delivery)</span>
                </label>
              </div>
            </div>

            {/* Dynamic Form Footer with distinct Save and Clear buttons */}
            <FormFooter
              onClear={() => {
                const original = products.find((p) => p.id === editingProduct.id);
                if (original) {
                  setEditingProduct({ ...original });
                  setEditDiscountInput(String(original.discountPercentage ?? 0));
                  setNameBnWarning(null);
                  setNameEnWarning(null);
                }
              }}
              isDirty={true}
              saveText="পরিবর্তন সংরক্ষণ করুন (Save Changes)"
              clearText="পূর্বাবস্থায় রিসেট (Clear)"
            />
          </form>
        </div>
      )}

      {/* 6. DELETE CONFIRMATION DIALOG */}
      {deletingProductId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-gray-200 space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="p-2.5 rounded-2xl bg-rose-50">
                <AlertTriangle className="w-6 h-6 text-rose-600" />
              </div>
              <h3 className="font-bold text-base text-gray-900">স্থায়ীভাবে পণ্য অপসারণ (Permanent Delete)</h3>
            </div>
            <p className="text-xs text-gray-600 leading-relaxed">
              আপনি কি নিশ্চিত যে এই পণ্যটি <span className="font-bold text-rose-600">স্থায়ীভাবে মুছে ফেলতে</span> চান? এটি ক্লাউড ডাটাবেস ও সকল ডিভাইস থেকে চিরতরে মুছে যাবে এবং কখনো ফিরে আসবে না।
            </p>
            <div className="pt-2 flex gap-3">
              <button
                type="button"
                onClick={() => setDeletingProductId(null)}
                className="w-1/2 py-2.5 border border-gray-300 text-gray-700 text-xs font-bold rounded-xl hover:bg-gray-50 cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="w-1/2 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-xs cursor-pointer"
              >
                হ্যাঁ, মুছে ফেলুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
