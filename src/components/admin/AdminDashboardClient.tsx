'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { 
  Package, Wrench, DollarSign, AlertCircle, Plus, Edit2, Trash2, 
  LogOut, Search, ArrowUpDown, X, CheckCircle, TrendingUp, ShieldAlert, Sparkles 
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useToast } from '../NotificationProvider';
import { logoutAdmin } from '@/app/actions/admin-actions';
import { createProduct, updateProduct, deleteProduct } from '@/app/actions/product-actions';
import { createService, updateService, deleteService } from '@/app/actions/service-actions';

interface Product {
  id: string;
  name: string;
  category: string;
  getting_price: number;
  selling_price: number;
  stock_quantity: number;
  status: string;
  created_date?: Date | string | null;
  expiry_date?: Date | string | null;
  weight_g?: number | null;
}

interface Service {
  id: string;
  name: string;
  price: number;
  duration: number;
  description: string;
}

interface AdminDashboardClientProps {
  initialProducts: Product[];
  initialServices: Service[];
}

type SortField = 'name' | 'category' | 'getting_price' | 'selling_price' | 'stock_quantity' | 'status' | 'price' | 'duration' | 'expiry_date' | 'weight_g';
type SortOrder = 'asc' | 'desc';

export default function AdminDashboardClient({ initialProducts, initialServices }: AdminDashboardClientProps) {
  const router = useRouter();
  const { showToast } = useToast();

  // Active DB list states
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [services, setServices] = useState<Service[]>(initialServices);

  // Sync with prop updates
  useEffect(() => {
    setProducts(initialProducts);
    setServices(initialServices);
  }, [initialProducts, initialServices]);

  // Tab Navigation: 'products' | 'services'
  const [activeTab, setActiveTab] = useState<'products' | 'services'>('products');

  // Search & Filtering States
  const [productSearch, setProductSearch] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState('all');
  const [productStatusFilter, setProductStatusFilter] = useState('all');
  const [productSortField, setProductSortField] = useState<SortField>('name');
  const [productSortOrder, setProductSortOrder] = useState<SortOrder>('asc');

  const [serviceSearch, setServiceSearch] = useState('');
  const [serviceSortField, setServiceSortField] = useState<SortField>('name');
  const [serviceSortOrder, setServiceSortOrder] = useState<SortOrder>('asc');

  // Dialog Modals State
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [productForm, setProductForm] = useState({
    name: '',
    category: '',
    getting_price: '',
    selling_price: '',
    stock_quantity: '',
    status: 'active',
    created_date: '',
    expiry_date: '',
    weight_value: '',
    weight_unit: 'g'
  });
  const [productErrors, setProductErrors] = useState<Record<string, string[]>>({});
  const [isProductSubmitting, setIsProductSubmitting] = useState(false);

  const [isServiceModalOpen, setIsServiceModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<Service | null>(null);
  const [serviceForm, setServiceForm] = useState({
    name: '',
    price: '',
    duration: '',
    description: ''
  });
  const [serviceErrors, setServiceErrors] = useState<Record<string, string[]>>({});
  const [isServiceSubmitting, setIsServiceSubmitting] = useState(false);

  // Delete Confirmation State
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deletingType, setDeletingType] = useState<'product' | 'service' | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Fetch unique categories for dropdowns
  const categories = useMemo(() => {
    const cats = new Set(products.map(p => p.category));
    return Array.from(cats);
  }, [products]);

  // Statistics Computations
  const stats = useMemo(() => {
    const totalProducts = products.length;
    const totalServices = services.length;
    
    let totalStockValueWholesale = 0;
    let totalStockValueRetail = 0;
    let lowStockCount = 0;
    let totalStockWeightKg = 0;

    products.forEach(p => {
      if (p.status === 'active') {
        totalStockValueWholesale += p.getting_price * p.stock_quantity;
        totalStockValueRetail += p.selling_price * p.stock_quantity;
        if (p.stock_quantity < 5) {
          lowStockCount++;
        }
        if (p.weight_g) {
          totalStockWeightKg += (p.weight_g * p.stock_quantity) / 1000;
        }
      }
    });

    const projectedProfit = totalStockValueRetail - totalStockValueWholesale;
    // Markup ROI calculation
    const markupROI = totalStockValueWholesale > 0 ? (projectedProfit / totalStockValueWholesale) * 100 : 0;

    return {
      totalProducts,
      totalServices,
      totalStockValueWholesale,
      totalStockValueRetail,
      projectedProfit,
      markupROI,
      lowStockCount,
      totalStockWeightKg
    };
  }, [products, services]);

  // Expiry notifications (expiring in 7 days or already expired!)
  const expiryAlerts = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const sevenDaysFromNow = new Date();
    sevenDaysFromNow.setDate(today.getDate() + 7);

    return products
      .filter(p => p.status === 'active' && p.expiry_date)
      .map(p => {
        const expiry = new Date(p.expiry_date!);
        expiry.setHours(0, 0, 0, 0);
        
        const timeDiff = expiry.getTime() - today.getTime();
        const daysRemaining = Math.ceil(timeDiff / (1000 * 60 * 60 * 24));
        
        return {
          ...p,
          daysRemaining,
          isExpired: daysRemaining < 0
        };
      })
      .filter(p => p.daysRemaining <= 7)
      .sort((a, b) => a.daysRemaining - b.daysRemaining);
  }, [products]);

  // Sort & Filter Products
  const sortedAndFilteredProducts = useMemo(() => {
    return products
      .filter(p => {
        const matchesSearch = p.name.toLowerCase().includes(productSearch.toLowerCase()) || p.category.toLowerCase().includes(productSearch.toLowerCase());
        const matchesCategory = productCategoryFilter === 'all' || p.category === productCategoryFilter;
        const matchesStatus = productStatusFilter === 'all' || p.status === productStatusFilter;
        return matchesSearch && matchesCategory && matchesStatus;
      })
      .sort((a, b) => {
        let fieldA = a[productSortField as keyof Product];
        let fieldB = b[productSortField as keyof Product];

        if (fieldA === undefined || fieldA === null) return 1;
        if (fieldB === undefined || fieldB === null) return -1;

        if (productSortField === 'expiry_date') {
          const dateA = new Date(fieldA as string);
          const dateB = new Date(fieldB as string);
          return productSortOrder === 'asc' ? dateA.getTime() - dateB.getTime() : dateB.getTime() - dateA.getTime();
        }

        if (typeof fieldA === 'string' && typeof fieldB === 'string') {
          return productSortOrder === 'asc' 
            ? fieldA.localeCompare(fieldB)
            : fieldB.localeCompare(fieldA);
        } else if (typeof fieldA === 'number' && typeof fieldB === 'number') {
          return productSortOrder === 'asc' ? fieldA - fieldB : fieldB - fieldA;
        }
        return 0;
      });
  }, [products, productSearch, productCategoryFilter, productStatusFilter, productSortField, productSortOrder]);

  // Sort & Filter Services
  const sortedAndFilteredServices = useMemo(() => {
    return services
      .filter(s => s.name.toLowerCase().includes(serviceSearch.toLowerCase()) || s.description.toLowerCase().includes(serviceSearch.toLowerCase()))
      .sort((a, b) => {
        let fieldA = a[serviceSortField as keyof Service];
        let fieldB = b[serviceSortField as keyof Service];

        if (typeof fieldA === 'string' && typeof fieldB === 'string') {
          return serviceSortOrder === 'asc' 
            ? fieldA.localeCompare(fieldB)
            : fieldB.localeCompare(fieldA);
        } else if (typeof fieldA === 'number' && typeof fieldB === 'number') {
          return serviceSortOrder === 'asc' ? fieldA - fieldB : fieldB - fieldA;
        }
        return 0;
      });
  }, [services, serviceSearch, serviceSortField, serviceSortOrder]);

  // Sorting handlers
  const handleProductSort = (field: SortField) => {
    if (productSortField === field) {
      setProductSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setProductSortField(field);
      setProductSortOrder('asc');
    }
  };

  const handleServiceSort = (field: SortField) => {
    if (serviceSortField === field) {
      setServiceSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setServiceSortField(field);
      setServiceSortOrder('asc');
    }
  };

  // Product CRUD Action Triggers
  const openAddProduct = () => {
    setEditingProduct(null);
    setProductForm({
      name: '',
      category: '',
      getting_price: '',
      selling_price: '',
      stock_quantity: '',
      status: 'active',
      created_date: '',
      expiry_date: '',
      weight_value: '',
      weight_unit: 'g'
    });
    setProductErrors({});
    setIsProductModalOpen(true);
  };

  const openEditProduct = (product: Product) => {
    setEditingProduct(product);
    
    // Convert weight in grams back to value/unit
    let weightVal = '';
    let weightUnit = 'g';
    if (product.weight_g !== undefined && product.weight_g !== null) {
      if (product.weight_g >= 1000 && product.weight_g % 100 === 0) {
        weightVal = (product.weight_g / 1000).toString();
        weightUnit = 'kg';
      } else {
        weightVal = product.weight_g.toString();
        weightUnit = 'g';
      }
    }

    setProductForm({
      name: product.name,
      category: product.category,
      getting_price: product.getting_price.toString(),
      selling_price: product.selling_price.toString(),
      stock_quantity: product.stock_quantity.toString(),
      status: product.status,
      created_date: product.created_date ? new Date(product.created_date).toISOString().split('T')[0] : '',
      expiry_date: product.expiry_date ? new Date(product.expiry_date).toISOString().split('T')[0] : '',
      weight_value: weightVal,
      weight_unit: weightUnit
    });
    setProductErrors({});
    setIsProductModalOpen(true);
  };

  const handleProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsProductSubmitting(true);
    setProductErrors({});

    // Convert value + unit to raw grams
    const weightGrams = productForm.weight_value 
      ? (productForm.weight_unit === 'kg' ? Number(productForm.weight_value) * 1000 : Number(productForm.weight_value))
      : null;

    const submitData = {
      name: productForm.name,
      category: productForm.category,
      getting_price: productForm.getting_price,
      selling_price: productForm.selling_price,
      stock_quantity: productForm.stock_quantity,
      status: productForm.status,
      created_date: productForm.created_date || null,
      expiry_date: productForm.expiry_date || null,
      weight_g: weightGrams
    };

    try {
      const response = editingProduct 
        ? await updateProduct(editingProduct.id, submitData)
        : await createProduct(submitData);

      if (response.success) {
        showToast(editingProduct ? 'Product updated successfully!' : 'Product added successfully!', 'success');
        setIsProductModalOpen(false);
        router.refresh();
      } else {
        if (response.errors) {
          setProductErrors(response.errors);
          showToast('Please correct validation errors.', 'error');
        } else {
          showToast(response.error || 'Operation failed', 'error');
        }
      }
    } catch (err: any) {
      showToast(err.message || 'Operation failed', 'error');
    } finally {
      setIsProductSubmitting(false);
    }
  };

  // Service CRUD Action Triggers
  const openAddService = () => {
    setEditingService(null);
    setServiceForm({
      name: '',
      price: '',
      duration: '',
      description: ''
    });
    setServiceErrors({});
    setIsServiceModalOpen(true);
  };

  const openEditService = (service: Service) => {
    setEditingService(service);
    setServiceForm({
      name: service.name,
      price: service.price.toString(),
      duration: service.duration.toString(),
      description: service.description
    });
    setServiceErrors({});
    setIsServiceModalOpen(true);
  };

  const handleServiceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsServiceSubmitting(true);
    setServiceErrors({});

    try {
      const response = editingService 
        ? await updateService(editingService.id, serviceForm)
        : await createService(serviceForm);

      if (response.success) {
        showToast(editingService ? 'Service updated successfully!' : 'Service added successfully!', 'success');
        setIsServiceModalOpen(false);
        router.refresh();
      } else {
        if (response.errors) {
          setServiceErrors(response.errors);
          showToast('Please correct validation errors.', 'error');
        } else {
          showToast(response.error || 'Operation failed', 'error');
        }
      }
    } catch (err: any) {
      showToast(err.message || 'Operation failed', 'error');
    } finally {
      setIsServiceSubmitting(false);
    }
  };

  // Delete Action Handles
  const triggerDelete = (id: string, type: 'product' | 'service') => {
    setDeletingId(id);
    setDeletingType(type);
  };

  const handleDeleteConfirm = async () => {
    if (!deletingId || !deletingType) return;
    setIsDeleting(true);

    try {
      const response = deletingType === 'product'
        ? await deleteProduct(deletingId)
        : await deleteService(deletingId);

      if (response.success) {
        showToast(`${deletingType === 'product' ? 'Product' : 'Service'} deleted successfully!`, 'success');
        setDeletingId(null);
        setDeletingType(null);
        router.refresh();
      } else {
        showToast(response.error || 'Failed to delete item', 'error');
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to delete item', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  // Logout Admin Dashboard Session
  const handleLogout = async () => {
    await logoutAdmin();
    showToast('Admin session closed.', 'info');
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-8">
      {/* Banner / Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/60 pb-6">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2 text-primary font-semibold tracking-wider text-xs uppercase">
            <Sparkles className="w-4 h-4" />
            Administrative Operations
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight">Admin Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Configure goods and services catalog and audit global database stock lists.
          </p>
        </div>

        <button
          onClick={handleLogout}
          className="bg-secondary text-secondary-foreground hover:bg-secondary/80 px-4 py-2.5 rounded-xl font-bold text-xs tracking-wide border border-border/80 flex items-center justify-center gap-1.5 active:scale-95 transition-all w-fit"
        >
          <LogOut className="w-4 h-4" />
          Close Session
        </button>
      </div>

      {/* Database Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Active Value (Retail) */}
        <div className="bg-card border border-border/80 rounded-2xl p-5 shadow-sm flex items-center gap-4">
          <div className="p-3.5 bg-emerald-500/10 rounded-xl text-emerald-600 dark:text-emerald-400">
            <DollarSign className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-muted-foreground uppercase font-bold tracking-wide">Stock Retail Value</span>
            <h3 className="text-xl font-extrabold mt-0.5">Rs. {stats.totalStockValueRetail.toLocaleString()}</h3>
            <p className="text-[10px] text-muted-foreground mt-0.5">
              Wholesale: Rs. {stats.totalStockValueWholesale.toLocaleString()}
            </p>
          </div>
        </div>

        {/* Projected Profit Margin */}
        <div className="bg-card border border-border/80 rounded-2xl p-5 shadow-sm flex items-center gap-4">
          <div className="p-3.5 bg-primary/10 rounded-xl text-primary">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-muted-foreground uppercase font-bold tracking-wide">Projected Profits</span>
            <h3 className="text-xl font-extrabold mt-0.5">Rs. {stats.projectedProfit.toLocaleString()}</h3>
            <p className="text-[10px] text-emerald-500 font-semibold mt-0.5">
              Markup: {Math.round(stats.markupROI)}% average ROI
            </p>
          </div>
        </div>

        {/* Goods Count */}
        <div className="bg-card border border-border/80 rounded-2xl p-5 shadow-sm flex items-center gap-4">
          <div className="p-3.5 bg-teal-500/10 rounded-xl text-teal-600 dark:text-teal-400">
            <Package className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-muted-foreground uppercase font-bold tracking-wide">Total Products</span>
            <h3 className="text-xl font-extrabold mt-0.5">{stats.totalProducts} items</h3>
            <p className="text-[10px] text-muted-foreground mt-0.5">
              Net Weight: <strong>{Math.round(stats.totalStockWeightKg)} kg</strong> total
            </p>
          </div>
        </div>

        {/* Low Stock Alerts */}
        <div className={`border rounded-2xl p-5 shadow-sm flex items-center gap-4 transition-all ${
          stats.lowStockCount > 0
            ? 'bg-amber-500/5 border-amber-500/20'
            : 'bg-card border-border/80'
        }`}>
          <div className={`p-3.5 rounded-xl ${
            stats.lowStockCount > 0
              ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
              : 'bg-secondary text-muted-foreground'
          }`}>
            <AlertCircle className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-muted-foreground uppercase font-bold tracking-wide">Low Stock Alert</span>
            <h3 className="text-xl font-extrabold mt-0.5">{stats.lowStockCount} items</h3>
            <p className="text-[10px] text-muted-foreground mt-0.5">
              {stats.lowStockCount > 0 ? 'Requires stock replenishing' : 'All stock levels healthy'}
            </p>
          </div>
        </div>
      </div>

      {/* Expiry Warning Notifications Panel */}
      {expiryAlerts.length > 0 && (
        <div className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-5 shadow-sm animate-in fade-in duration-300">
          <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 font-bold mb-3">
            <AlertCircle className="w-5 h-5 text-amber-500" />
            <span className="text-xs tracking-tight font-extrabold uppercase">⚠️ Active Expiry Alerts (7 Days Threshold)</span>
            <span className="text-[10px] bg-amber-500/25 px-2.5 py-0.5 rounded-full font-bold">
              {expiryAlerts.length} items needing attention
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {expiryAlerts.map(item => (
              <div
                key={item.id}
                className={`p-3.5 rounded-xl border flex flex-col justify-between ${
                  item.isExpired
                    ? 'bg-red-500/5 border-red-500/20 text-red-800 dark:text-red-300'
                    : 'bg-amber-500/5 border-amber-500/20 text-amber-800 dark:text-amber-300'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-extrabold text-xs capitalize leading-tight">{item.name}</span>
                    <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full shrink-0 ${
                      item.isExpired ? 'bg-red-500/20 text-red-600 dark:text-red-400' : 'bg-amber-500/20'
                    }`}>
                      {item.isExpired ? 'EXPIRED' : `${item.daysRemaining} days left`}
                    </span>
                  </div>
                  <p className="text-[9px] text-muted-foreground mt-1 capitalize">Category: {item.category}</p>
                </div>
                <div className="flex justify-between items-center mt-3 pt-2 border-t border-border/20 text-[9px] text-muted-foreground">
                  <span>Stock: <strong className="font-extrabold text-foreground">{item.stock_quantity}</strong> left</span>
                  <span className="font-medium">Expiry: {item.expiry_date ? new Date(item.expiry_date).toISOString().split('T')[0] : 'N/A'}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Workspace Interface */}
      <div className="glass rounded-2xl p-6 shadow-sm flex flex-col gap-6">
        {/* Workspace Tab switcher */}
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 border-b border-border/50 pb-4">
          <div className="flex bg-muted p-1 rounded-xl w-fit">
            <button
              onClick={() => setActiveTab('products')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold tracking-wide transition-all flex items-center gap-2 ${
                activeTab === 'products'
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Package className="w-4 h-4" />
              Manage Products ({products.length})
            </button>
            <button
              onClick={() => setActiveTab('services')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold tracking-wide transition-all flex items-center gap-2 ${
                activeTab === 'services'
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Wrench className="w-4 h-4" />
              Manage Services ({services.length})
            </button>
          </div>

          {/* Action Trigger */}
          <button
            onClick={activeTab === 'products' ? openAddProduct : openAddService}
            className="bg-primary text-primary-foreground hover:bg-primary/95 px-4 py-2.5 rounded-xl font-bold text-xs tracking-wide shadow transition-all flex items-center justify-center gap-1.5 active:scale-95 w-fit"
          >
            <Plus className="w-4 h-4" />
            Add {activeTab === 'products' ? 'Product' : 'Service'}
          </button>
        </div>

        {/* PRODUCTS MANAGEMENT WORKSPACE */}
        {activeTab === 'products' && (
          <div className="flex flex-col gap-4">
            {/* Table filters */}
            <div className="flex flex-col md:flex-row gap-3 items-center justify-between">
              <div className="relative w-full md:max-w-xs">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Search products..."
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 text-xs bg-background border border-border/80 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary transition-all"
                />
              </div>

              <div className="flex gap-2 w-full md:w-auto items-center">
                {/* Category select */}
                <select
                  value={productCategoryFilter}
                  onChange={(e) => setProductCategoryFilter(e.target.value)}
                  className="py-1.5 px-3 text-xs bg-background border border-border/80 rounded-xl capitalize"
                >
                  <option value="all">All Categories</option>
                  {categories.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>

                {/* Status Filter */}
                <select
                  value={productStatusFilter}
                  onChange={(e) => setProductStatusFilter(e.target.value)}
                  className="py-1.5 px-3 text-xs bg-background border border-border/80 rounded-xl"
                >
                  <option value="all">All Statuses</option>
                  <option value="active">Active</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
            </div>

            {/* Products Table */}
            <div className="overflow-x-auto rounded-xl border border-border/80">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-muted text-muted-foreground font-bold border-b border-border/60">
                  <tr>
                    <th onClick={() => handleProductSort('name')} className="p-4 cursor-pointer hover:text-foreground select-none">
                      <div className="flex items-center gap-1.5">
                        Product Name <ArrowUpDown className="w-3.5 h-3.5" />
                      </div>
                    </th>
                    <th onClick={() => handleProductSort('category')} className="p-4 cursor-pointer hover:text-foreground select-none">
                      <div className="flex items-center gap-1.5">
                        Category <ArrowUpDown className="w-3.5 h-3.5" />
                      </div>
                    </th>
                    <th onClick={() => handleProductSort('weight_g')} className="p-4 cursor-pointer hover:text-foreground select-none text-center">
                      <div className="flex items-center gap-1.5 justify-center">
                        Net Weight <ArrowUpDown className="w-3.5 h-3.5" />
                      </div>
                    </th>
                    <th onClick={() => handleProductSort('getting_price')} className="p-4 cursor-pointer hover:text-foreground select-none text-right">
                      <div className="flex items-center gap-1.5 justify-end">
                        Wholesale <ArrowUpDown className="w-3.5 h-3.5" />
                      </div>
                    </th>
                    <th onClick={() => handleProductSort('selling_price')} className="p-4 cursor-pointer hover:text-foreground select-none text-right">
                      <div className="flex items-center gap-1.5 justify-end">
                        Retail Price <ArrowUpDown className="w-3.5 h-3.5" />
                      </div>
                    </th>
                    <th className="p-4 text-right">Unit Profit / Markup</th>
                    <th onClick={() => handleProductSort('stock_quantity')} className="p-4 cursor-pointer hover:text-foreground select-none text-center">
                      <div className="flex items-center gap-1.5 justify-center">
                        Stock Qty <ArrowUpDown className="w-3.5 h-3.5" />
                      </div>
                    </th>
                    <th onClick={() => handleProductSort('expiry_date')} className="p-4 cursor-pointer hover:text-foreground select-none text-center">
                      <div className="flex items-center gap-1.5 justify-center">
                        Expiry Date <ArrowUpDown className="w-3.5 h-3.5" />
                      </div>
                    </th>
                    <th onClick={() => handleProductSort('status')} className="p-4 cursor-pointer hover:text-foreground select-none text-center">
                      <div className="flex items-center gap-1.5 justify-center">
                        Status <ArrowUpDown className="w-3.5 h-3.5" />
                      </div>
                    </th>
                    <th className="p-4 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60 bg-card">
                  {sortedAndFilteredProducts.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="p-8 text-center text-muted-foreground bg-card shadow-inner">
                        No products found matching the criteria.
                      </td>
                    </tr>
                  ) : (
                    sortedAndFilteredProducts.map(p => (
                      <tr key={p.id} className="hover:bg-secondary/20 transition-colors">
                        <td className="p-4 font-bold text-foreground capitalize">{p.name}</td>
                        <td className="p-4 text-muted-foreground capitalize">{p.category}</td>
                        {/* Net Weight Display Column */}
                        <td className="p-4 text-center font-bold text-slate-700 dark:text-slate-300">
                          {p.weight_g ? (
                            p.weight_g >= 1000 ? `${p.weight_g / 1000} kg` : `${p.weight_g} g`
                          ) : (
                            <span className="text-muted-foreground/30 font-normal">N/A</span>
                          )}
                        </td>
                        <td className="p-4 text-right font-medium">Rs. {p.getting_price.toLocaleString()}</td>
                        <td className="p-4 text-right font-semibold text-primary">Rs. {p.selling_price.toLocaleString()}</td>
                        {/* Profit and ROI column */}
                        <td className="p-4 text-right font-medium text-emerald-600 dark:text-emerald-400">
                          <div className="font-extrabold">Rs. {(p.selling_price - p.getting_price).toLocaleString()}</div>
                          <div className="text-[9px] text-muted-foreground font-semibold">
                            ({Math.round(((p.selling_price - p.getting_price) / p.getting_price) * 100)}% markup)
                          </div>
                        </td>
                        <td className="p-4 text-center">
                          <span className={`px-2 py-0.5 rounded-full font-bold ${
                            p.stock_quantity === 0
                              ? 'bg-red-500/10 text-red-500'
                              : p.stock_quantity < 5
                              ? 'bg-amber-500/10 text-amber-500'
                              : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                          }`}>
                            {p.stock_quantity}
                          </span>
                        </td>
                        <td className="p-4 text-center font-bold text-[10px]">
                          {p.expiry_date ? (
                            (() => {
                              const today = new Date();
                              today.setHours(0, 0, 0, 0);
                              const expDate = new Date(p.expiry_date);
                              expDate.setHours(0, 0, 0, 0);
                              const days = Math.ceil((expDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
                              const dateStr = expDate.toISOString().split('T')[0];

                              if (days < 0) {
                                return <span className="text-red-500 font-extrabold bg-red-500/10 px-2 py-0.5 rounded" title="Expired!">{dateStr} (Expired)</span>;
                              } else if (days <= 7) {
                                return <span className="text-amber-500 font-extrabold bg-amber-500/10 px-2 py-0.5 rounded" title={`Expiring in ${days} days!`}>{dateStr} ({days}d left)</span>;
                              }
                              return <span className="text-muted-foreground font-normal">{dateStr}</span>;
                            })()
                          ) : (
                            <span className="text-muted-foreground/30 font-normal">N/A</span>
                          )}
                        </td>
                        <td className="p-4 text-center">
                          <span className={`px-2 py-0.5 rounded-full uppercase font-bold text-[9px] tracking-wide ${
                            p.status === 'active'
                              ? 'bg-teal-500/10 text-teal-600 dark:text-teal-400'
                              : 'bg-muted text-muted-foreground'
                          }`}>
                            {p.status}
                          </span>
                        </td>
                        <td className="p-4">
                          <div className="flex justify-center gap-2">
                            <button
                              onClick={() => openEditProduct(p)}
                              className="p-1.5 text-muted-foreground hover:text-primary hover:bg-secondary rounded-lg transition-colors"
                              title="Edit product"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => triggerDelete(p.id, 'product')}
                              className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-secondary rounded-lg transition-colors"
                              title="Delete product"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SERVICES MANAGEMENT WORKSPACE */}
        {activeTab === 'services' && (
          <div className="flex flex-col gap-4">
            {/* Table filters */}
            <div className="flex justify-between items-center">
              <div className="relative w-full max-w-xs">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Search services..."
                  value={serviceSearch}
                  onChange={(e) => setServiceSearch(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 text-xs bg-background border border-border/80 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary transition-all"
                />
              </div>
            </div>

            {/* Services Table */}
            <div className="overflow-x-auto rounded-xl border border-border/80">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-muted text-muted-foreground font-bold border-b border-border/60">
                  <tr>
                    <th onClick={() => handleServiceSort('name')} className="p-4 cursor-pointer hover:text-foreground select-none">
                      <div className="flex items-center gap-1.5">
                        Service Name <ArrowUpDown className="w-3.5 h-3.5" />
                      </div>
                    </th>
                    <th onClick={() => handleServiceSort('price')} className="p-4 cursor-pointer hover:text-foreground select-none text-right">
                      <div className="flex items-center gap-1.5 justify-end">
                        Price <ArrowUpDown className="w-3.5 h-3.5" />
                      </div>
                    </th>
                    <th onClick={() => handleServiceSort('duration')} className="p-4 cursor-pointer hover:text-foreground select-none text-center">
                      <div className="flex items-center gap-1.5 justify-center">
                        Duration <ArrowUpDown className="w-3.5 h-3.5" />
                      </div>
                    </th>
                    <th className="p-4">Description</th>
                    <th className="p-4 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60 bg-card">
                  {sortedAndFilteredServices.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-muted-foreground bg-card shadow-inner">
                        No services found matching the search criteria.
                      </td>
                    </tr>
                  ) : (
                    sortedAndFilteredServices.map(s => (
                      <tr key={s.id} className="hover:bg-secondary/20 transition-colors">
                        <td className="p-4 font-bold text-foreground capitalize">{s.name}</td>
                        <td className="p-4 text-right font-semibold text-primary">Rs. {s.price.toLocaleString()}</td>
                        <td className="p-4 text-center font-medium">{s.duration} mins</td>
                        <td className="p-4 text-muted-foreground max-w-sm truncate">{s.description}</td>
                        <td className="p-4">
                          <div className="flex justify-center gap-2">
                            <button
                              onClick={() => openEditService(s)}
                              className="p-1.5 text-muted-foreground hover:text-primary hover:bg-secondary rounded-lg transition-colors"
                              title="Edit service"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => triggerDelete(s.id, 'service')}
                              className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-secondary rounded-lg transition-colors"
                              title="Delete service"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* PRODUCT DIALOG FORM MODAL */}
      {isProductModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-card w-full max-w-md rounded-2xl shadow-2xl border border-border overflow-hidden animate-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="p-4 border-b border-border/60 bg-muted/50 flex items-center justify-between">
              <h2 className="font-extrabold text-base flex items-center gap-1.5">
                <Package className="w-5 h-5 text-primary" />
                {editingProduct ? 'Edit Product Details' : 'Add New Goods Product'}
              </h2>
              <button
                onClick={() => setIsProductModalOpen(false)}
                className="p-1 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleProductSubmit} className="p-6 flex flex-col gap-4 text-xs font-semibold">
              {/* Product Name */}
              <div className="flex flex-col gap-1.5">
                <label className="text-muted-foreground">Product Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Premium White Rice 5kg"
                  value={productForm.name}
                  onChange={(e) => setProductForm(prev => ({ ...prev, name: e.target.value }))}
                  className="px-3.5 py-2.5 bg-background border border-border/80 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary"
                />
                {productErrors.name && (
                  <p className="text-red-500 text-[10px] font-bold mt-0.5">{productErrors.name[0]}</p>
                )}
              </div>

              {/* Category and Net Weight */}
              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-muted-foreground">Category</label>
                  <input
                    type="text"
                    required
                    placeholder="Grocery, Spices"
                    value={productForm.category}
                    onChange={(e) => setProductForm(prev => ({ ...prev, category: e.target.value }))}
                    className="px-3.5 py-2.5 bg-background border border-border/80 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary capitalize"
                  />
                  {productErrors.category && (
                    <p className="text-red-500 text-[10px] font-bold mt-0.5">{productErrors.category[0]}</p>
                  )}
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-muted-foreground">Net Weight (Optional)</label>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      placeholder="e.g. 500 or 2"
                      value={productForm.weight_value}
                      onChange={(e) => setProductForm(prev => ({ ...prev, weight_value: e.target.value }))}
                      className="flex-1 px-3 py-2.5 bg-background border border-border/80 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                    <select
                      value={productForm.weight_unit}
                      onChange={(e) => setProductForm(prev => ({ ...prev, weight_unit: e.target.value }))}
                      className="px-2 py-2.5 bg-background border border-border/80 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary"
                    >
                      <option value="g">g</option>
                      <option value="kg">kg</option>
                    </select>
                  </div>
                  {productErrors.weight_g && (
                    <p className="text-red-500 text-[10px] font-bold mt-0.5">{productErrors.weight_g[0]}</p>
                  )}
                </div>
              </div>

              {/* Pricing dual fields */}
              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-muted-foreground">Wholesale Price (Rs.)</label>
                  <input
                    type="number"
                    required
                    min="0.01"
                    step="0.01"
                    placeholder="getting_price"
                    value={productForm.getting_price}
                    onChange={(e) => setProductForm(prev => ({ ...prev, getting_price: e.target.value }))}
                    className="px-3.5 py-2.5 bg-background border border-border/80 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                  {productErrors.getting_price && (
                    <p className="text-red-500 text-[10px] font-bold mt-0.5">{productErrors.getting_price[0]}</p>
                  )}
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-muted-foreground">Retail Price (Rs.)</label>
                  <input
                    type="number"
                    required
                    min="0.01"
                    step="0.01"
                    placeholder="selling_price"
                    value={productForm.selling_price}
                    onChange={(e) => setProductForm(prev => ({ ...prev, selling_price: e.target.value }))}
                    className="px-3.5 py-2.5 bg-background border border-border/80 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                  {productErrors.selling_price && (
                    <p className="text-red-500 text-[10px] font-bold mt-0.5">{productErrors.selling_price[0]}</p>
                  )}
                </div>
              </div>

              {/* Stock and status */}
              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-muted-foreground">Initial Stock Qty</label>
                  <input
                    type="number"
                    required
                    min="0"
                    placeholder="stock_quantity"
                    value={productForm.stock_quantity}
                    onChange={(e) => setProductForm(prev => ({ ...prev, stock_quantity: e.target.value }))}
                    className="px-3.5 py-2.5 bg-background border border-border/80 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                  {productErrors.stock_quantity && (
                    <p className="text-red-500 text-[10px] font-bold mt-0.5">{productErrors.stock_quantity[0]}</p>
                  )}
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-muted-foreground">Catalog Status</label>
                  <select
                    value={productForm.status}
                    onChange={(e) => setProductForm(prev => ({ ...prev, status: e.target.value }))}
                    className="px-3.5 py-2.5 bg-background border border-border/80 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary capitalize"
                  >
                    <option value="active">Active</option>
                    <option value="archived">Archived</option>
                  </select>
                  {productErrors.status && (
                    <p className="text-red-500 text-[10px] font-bold mt-0.5">{productErrors.status[0]}</p>
                  )}
                </div>
              </div>

              {/* Manufactured/Created and Expiry Dates */}
              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-muted-foreground">Mfg/Created Date</label>
                  <input
                    type="date"
                    value={productForm.created_date}
                    onChange={(e) => setProductForm(prev => ({ ...prev, created_date: e.target.value }))}
                    className="px-3.5 py-2.5 bg-background border border-border/80 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                  {productErrors.created_date && (
                    <p className="text-red-500 text-[10px] font-bold mt-0.5">{productErrors.created_date[0]}</p>
                  )}
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-muted-foreground">Expiry Date</label>
                  <input
                    type="date"
                    value={productForm.expiry_date}
                    onChange={(e) => setProductForm(prev => ({ ...prev, expiry_date: e.target.value }))}
                    className="px-3.5 py-2.5 bg-background border border-border/80 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                  {productErrors.expiry_date && (
                    <p className="text-red-500 text-[10px] font-bold mt-0.5">{productErrors.expiry_date[0]}</p>
                  )}
                </div>
              </div>

              {/* Actions footer */}
              <div className="border-t border-border/60 pt-4 mt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsProductModalOpen(false)}
                  className="flex-1 bg-secondary text-secondary-foreground hover:bg-secondary/90 py-3 rounded-xl border border-border/80"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isProductSubmitting}
                  className="flex-1 bg-primary text-primary-foreground hover:bg-primary/95 py-3 rounded-xl shadow flex items-center justify-center gap-1.5"
                >
                  {isProductSubmitting ? (
                    <span className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                  ) : (
                    editingProduct ? 'Save Changes' : 'Create Product'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SERVICE DIALOG FORM MODAL */}
      {isServiceModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-card w-full max-w-md rounded-2xl shadow-2xl border border-border overflow-hidden animate-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="p-4 border-b border-border/60 bg-muted/50 flex items-center justify-between">
              <h2 className="font-extrabold text-base flex items-center gap-1.5">
                <Wrench className="w-5 h-5 text-primary" />
                {editingService ? 'Edit Service Details' : 'Add New Service Directory'}
              </h2>
              <button
                onClick={() => setIsServiceModalOpen(false)}
                className="p-1 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleServiceSubmit} className="p-6 flex flex-col gap-4 text-xs font-semibold">
              {/* Service Name */}
              <div className="flex flex-col gap-1.5">
                <label className="text-muted-foreground">Service Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Standard Haircut & Grooming"
                  value={serviceForm.name}
                  onChange={(e) => setServiceForm(prev => ({ ...prev, name: e.target.value }))}
                  className="px-3.5 py-2.5 bg-background border border-border/80 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary"
                />
                {serviceErrors.name && (
                  <p className="text-red-500 text-[10px] font-bold mt-0.5">{serviceErrors.name[0]}</p>
                )}
              </div>

              {/* Price and Duration */}
              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-muted-foreground">Pricing Fee (Rs.)</label>
                  <input
                    type="number"
                    required
                    min="0.01"
                    step="0.01"
                    placeholder="price"
                    value={serviceForm.price}
                    onChange={(e) => setServiceForm(prev => ({ ...prev, price: e.target.value }))}
                    className="px-3.5 py-2.5 bg-background border border-border/80 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                  {serviceErrors.price && (
                    <p className="text-red-500 text-[10px] font-bold mt-0.5">{serviceErrors.price[0]}</p>
                  )}
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-muted-foreground">Duration (Minutes)</label>
                  <input
                    type="number"
                    required
                    min="1"
                    placeholder="duration in minutes"
                    value={serviceForm.duration}
                    onChange={(e) => setServiceForm(prev => ({ ...prev, duration: e.target.value }))}
                    className="px-3.5 py-2.5 bg-background border border-border/80 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                  {serviceErrors.duration && (
                    <p className="text-red-500 text-[10px] font-bold mt-0.5">{serviceErrors.duration[0]}</p>
                  )}
                </div>
              </div>

              {/* Description */}
              <div className="flex flex-col gap-1.5">
                <label className="text-muted-foreground">Description</label>
                <textarea
                  required
                  rows={3}
                  placeholder="Summarize the service parameters..."
                  value={serviceForm.description}
                  onChange={(e) => setServiceForm(prev => ({ ...prev, description: e.target.value }))}
                  className="px-3.5 py-2.5 bg-background border border-border/80 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary resize-none"
                />
                {serviceErrors.description && (
                  <p className="text-red-500 text-[10px] font-bold mt-0.5">{serviceErrors.description[0]}</p>
                )}
              </div>

              {/* Actions footer */}
              <div className="border-t border-border/60 pt-4 mt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsServiceModalOpen(false)}
                  className="flex-1 bg-secondary text-secondary-foreground hover:bg-secondary/90 py-3 rounded-xl border border-border/80"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isServiceSubmitting}
                  className="flex-1 bg-primary text-primary-foreground hover:bg-primary/95 py-3 rounded-xl shadow flex items-center justify-center gap-1.5"
                >
                  {isServiceSubmitting ? (
                    <span className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                  ) : (
                    editingService ? 'Save Changes' : 'Create Service'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRM DELETE MODAL */}
      {deletingId && deletingType && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-card w-full max-w-sm rounded-2xl shadow-2xl border border-border overflow-hidden animate-in zoom-in-95 duration-150">
            <div className="p-6 flex flex-col items-center gap-4 text-center">
              <div className="p-3 bg-red-500/10 rounded-full text-red-500 border border-red-500/20">
                <ShieldAlert className="w-7 h-7" />
              </div>
              <div>
                <h3 className="font-extrabold text-base text-foreground">Confirm Delete Operation</h3>
                <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                  Are you sure you want to delete this {deletingType === 'product' ? 'product' : 'service'}?
                  This action is permanent and cannot be undone in the database.
                </p>
              </div>
            </div>
            <div className="p-4 bg-muted/50 border-t border-border/60 flex gap-3 text-xs font-semibold">
              <button
                disabled={isDeleting}
                onClick={() => { setDeletingId(null); setDeletingType(null); }}
                className="flex-1 bg-secondary text-secondary-foreground hover:bg-secondary/90 py-2.5 rounded-xl border border-border/80 transition-all"
              >
                Cancel
              </button>
              <button
                disabled={isDeleting}
                onClick={handleDeleteConfirm}
                className="flex-1 bg-destructive text-destructive-foreground hover:bg-destructive/95 py-2.5 rounded-xl transition-all flex items-center justify-center"
              >
                {isDeleting ? (
                  <span className="w-4 h-4 border-2 border-destructive-foreground border-t-transparent rounded-full animate-spin" />
                ) : (
                  'Delete Permanently'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
