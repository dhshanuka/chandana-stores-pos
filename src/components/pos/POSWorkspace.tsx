'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { Search, Plus, Minus, Trash2, ShoppingCart, Clock, Tag, AlertTriangle, Printer, X, Sparkles } from 'lucide-react';
import { checkoutCart } from '@/app/actions/product-actions';
import { useToast } from '../NotificationProvider';
import { useRouter } from 'next/navigation';

interface Product {
  id: string;
  name: string;
  category: string;
  getting_price: number;
  selling_price: number;
  stock_quantity: number;
  status: string;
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

interface CartItem {
  id: string;
  name: string;
  type: 'product' | 'service';
  price: number;
  quantity: number;
  availableStock?: number;
  weight_g?: number | null;
}

interface POSWorkspaceProps {
  initialProducts: Product[];
  initialServices: Service[];
}

export default function POSWorkspace({ initialProducts, initialServices }: POSWorkspaceProps) {
  const { showToast } = useToast();
  const router = useRouter();

  // Active db states
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [services, setServices] = useState<Service[]>(initialServices);

  // Sync with prop changes on database revalidations
  useEffect(() => {
    setProducts(initialProducts);
    setServices(initialServices);
  }, [initialProducts, initialServices]);

  // Cart & POS UI States
  const [cart, setCart] = useState<CartItem[]>([]);
  const [search, setSearch] = useState('');
  const [selectedTab, setSelectedTab] = useState<'all' | 'products' | 'services'>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  
  // Mobile cart view toggle
  const [isMobileCartOpen, setIsMobileCartOpen] = useState(false);

  // Receipt Modal State
  const [completedOrder, setCompletedOrder] = useState<{
    items: CartItem[];
    total: number;
    totalWeight: number;
    receiptNo: string;
    date: string;
  } | null>(null);

  // Get active categories of products
  const categories = useMemo(() => {
    const cats = new Set(products.filter(p => p.status === 'active').map(p => p.category));
    return ['all', ...Array.from(cats)];
  }, [products]);

  // Filter Catalog
  const filteredCatalog = useMemo(() => {
    const query = search.toLowerCase().trim();

    const matchedProducts = products
      .filter(p => p.status === 'active')
      .filter(p => {
        const matchesSearch = p.name.toLowerCase().includes(query) || p.category.toLowerCase().includes(query);
        const matchesCategory = selectedCategory === 'all' || p.category === selectedCategory;
        return matchesSearch && matchesCategory;
      })
      .map(p => ({ ...p, type: 'product' as const }));

    const matchedServices = services
      .filter(s => {
        // Services don't have categories in schema, so they match only if category filter is 'all'
        const matchesSearch = s.name.toLowerCase().includes(query) || s.description.toLowerCase().includes(query);
        const matchesCategory = selectedCategory === 'all';
        return matchesSearch && matchesCategory;
      })
      .map(s => ({ ...s, type: 'service' as const }));

    let result: Array<any> = [];
    if (selectedTab === 'all') {
      result = [...matchedProducts, ...matchedServices];
    } else if (selectedTab === 'products') {
      result = matchedProducts;
    } else {
      result = matchedServices;
    }

    return result.sort((a, b) => a.name.localeCompare(b.name));
  }, [products, services, search, selectedTab, selectedCategory]);

  // Add Item to POS Cart
  const addToCart = (item: { id: string; name: string; type: 'product' | 'service'; price: number; stock_quantity?: number; expiry_date?: Date | string | null; weight_g?: number | null }) => {
    // Expiry check - prevent adding expired goods to sales bill
    if (item.expiry_date) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const expDate = new Date(item.expiry_date);
      expDate.setHours(0, 0, 0, 0);
      if (expDate < today) {
        showToast(`Cannot sell expired item: ${item.name}!`, 'error');
        return;
      }
    }

    const existing = cart.find(i => i.id === item.id);
    
    // Stock check for products
    if (item.type === 'product' && item.stock_quantity !== undefined) {
      const currentQty = existing ? existing.quantity : 0;
      if (currentQty >= item.stock_quantity) {
        showToast(`Cannot add more. Only ${item.stock_quantity} in stock.`, 'error');
        return;
      }
    }

    showToast(`Added ${item.name} to cart.`, 'success');

    setCart(prevCart => {
      const exists = prevCart.find(i => i.id === item.id);
      if (exists) {
        return prevCart.map(i => i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i);
      }

      return [...prevCart, {
        id: item.id,
        name: item.name,
        type: item.type,
        price: item.price,
        quantity: 1,
        availableStock: item.stock_quantity,
        weight_g: item.weight_g
      }];
    });
  };

  // Adjust Cart Quantity
  const updateQuantity = (id: string, delta: number) => {
    const item = cart.find(i => i.id === id);
    if (!item) return;

    const newQty = item.quantity + delta;
    if (newQty <= 0) {
      removeFromCart(id);
      return;
    }

    // Stock check
    if (item.type === 'product' && item.availableStock !== undefined && newQty > item.availableStock) {
      showToast(`Cannot add. Only ${item.availableStock} items available.`, 'error');
      return;
    }

    setCart(prevCart => {
      return prevCart.map(i => {
        if (i.id === id) {
          return { ...i, quantity: newQty };
        }
        return i;
      });
    });
  };

  const removeFromCart = (id: string) => {
    setCart(prev => prev.filter(item => item.id !== id));
    showToast('Item removed from cart.', 'info');
  };

  // Cart calculations
  const cartSubtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const cartTotal = cartSubtotal; // Pure simple subtotal pricing, tax excluded as requested

  // Cart total net weight calculation
  const cartTotalWeightKg = useMemo(() => {
    return cart.reduce((sum, item) => {
      if (item.type === 'product' && item.weight_g) {
        return sum + (item.weight_g * item.quantity) / 1000;
      }
      return sum;
    }, 0);
  }, [cart]);

  // Checkout Handler
  const [isCheckingOut, setIsCheckingOut] = useState(false);

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    setIsCheckingOut(true);

    try {
      const response = await checkoutCart(
        cart.map(i => ({ id: i.id, type: i.type, quantity: i.quantity }))
      );

      if (response.success) {
        const receiptNo = 'CS-' + Math.floor(100000 + Math.random() * 900000);
        const orderDate = new Date().toLocaleString();
        
        setCompletedOrder({
          items: cart,
          total: cartTotal,
          totalWeight: cartTotalWeightKg,
          receiptNo,
          date: orderDate
        });

        setCart([]);
        setIsMobileCartOpen(false);
        showToast('POS checkout successful!', 'success');
        router.refresh();
      } else {
        showToast(response.error || 'Checkout failed', 'error');
      }
    } catch (err: any) {
      showToast(err.message || 'An unexpected error occurred during checkout', 'error');
    } finally {
      setIsCheckingOut(false);
    }
  };

  // Mock Thermal Print
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="flex flex-col gap-6 lg:flex-row min-h-[calc(100vh-10rem)]">
      {/* Catalog Main Panel */}
      <div className="flex-1 flex flex-col gap-6">
        {/* Banner with Premium Aesthetic */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-teal-900 to-emerald-950 px-6 py-8 text-white shadow-xl dark:from-teal-950 dark:to-slate-900 border border-teal-500/20">
          <div className="relative z-10 flex flex-col gap-2">
            <div className="flex items-center gap-2 text-teal-400 font-semibold tracking-wider text-xs uppercase">
              <Sparkles className="w-4 h-4 animate-pulse" />
              Storefront & POS Terminal
            </div>
            <h1 className="text-3xl font-bold tracking-tight">Chandana Stores</h1>
            <p className="text-teal-200/80 text-sm max-w-lg">
              Manage transactions in real-time. Search goods and services, add items to the cart, and proceed with checkouts instantly.
            </p>
          </div>
          <div className="absolute right-0 bottom-0 top-0 w-1/3 bg-[radial-gradient(circle_at_bottom_right,var(--color-primary),transparent)] opacity-40 pointer-events-none" />
        </div>

        {/* Filters and Search Bar */}
        <div className="glass rounded-2xl p-4 flex flex-col gap-4 md:flex-row md:items-center justify-between shadow-sm">
          {/* Tabs */}
          <div className="flex bg-muted p-1 rounded-xl w-fit">
            <button
              onClick={() => setSelectedTab('all')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold tracking-wide transition-all ${
                selectedTab === 'all'
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              All Items
            </button>
            <button
              onClick={() => setSelectedTab('products')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold tracking-wide transition-all ${
                selectedTab === 'products'
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Products
            </button>
            <button
              onClick={() => setSelectedTab('services')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold tracking-wide transition-all ${
                selectedTab === 'services'
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Services
            </button>
          </div>

          <div className="flex flex-1 max-w-md gap-2 items-center">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search name or category..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-sm bg-background border border-border/80 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground hover:text-foreground"
                >
                  Clear
                </button>
              )}
            </div>

            {/* Category Select (Visible for Products) */}
            {selectedTab !== 'services' && (
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="py-2 px-3 text-sm bg-background border border-border/80 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all capitalize"
              >
                <option value="all">All Categories</option>
                {categories.filter(c => c !== 'all').map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Catalog Grid */}
        {filteredCatalog.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-12 text-center border border-dashed border-border rounded-2xl bg-card shadow-inner">
            <Tag className="w-12 h-12 text-muted-foreground mb-4 opacity-50" />
            <h3 className="text-lg font-semibold">No items match your filters</h3>
            <p className="text-sm text-muted-foreground mt-1 max-w-xs">
              Try adjusting your search terms or filters to locate items in the inventory.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredCatalog.map((item) => {
              const isProduct = item.type === 'product';
              const inCartQty = cart.find(i => i.id === item.id)?.quantity || 0;
              const isLowStock = isProduct && item.stock_quantity > 0 && item.stock_quantity < 5;
              const isOutOfStock = isProduct && item.stock_quantity <= 0;

              return (
                <div
                  key={item.id}
                  className="relative group bg-card border border-border/80 hover:border-primary/40 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between"
                >
                  <div>
                    {/* Badge header */}
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className={`text-[10px] uppercase font-bold tracking-wider px-2 py-1 rounded-md ${
                        isProduct
                          ? 'bg-teal-500/10 text-teal-700 dark:text-teal-400'
                          : 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-400'
                      }`}>
                        {isProduct ? 'Product' : 'Service'}
                      </span>

                      {/* Display Category & Net Weight for Products */}
                      {isProduct ? (
                        <div className="flex flex-col items-end gap-0.5">
                          <span className="text-xs text-muted-foreground bg-secondary px-2.5 py-0.5 rounded-full capitalize">
                            {item.category}
                          </span>
                          {item.weight_g && (
                            <span className="text-[10px] text-muted-foreground font-bold tracking-tight" title="Unit Net Weight">
                              ⚖️ {item.weight_g >= 1000 ? `${item.weight_g / 1000} kg` : `${item.weight_g} g`}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="flex items-center text-xs text-muted-foreground gap-1 bg-secondary px-2.5 py-0.5 rounded-full">
                          <Clock className="w-3 h-3 text-indigo-500" />
                          {item.duration}m
                        </span>
                      )}
                    </div>

                    <h3 className="font-bold text-lg leading-tight tracking-tight group-hover:text-primary transition-colors">
                      {item.name}
                    </h3>

                    {/* Services description */}
                    {!isProduct && (
                      <p className="text-xs text-muted-foreground mt-2 line-clamp-2 leading-relaxed">
                        {item.description}
                      </p>
                    )}

                    {/* Product Stock warnings */}
                    {isProduct && (
                      <div className="mt-3 flex flex-col gap-1">
                        {isOutOfStock ? (
                          <span className="inline-flex items-center gap-1 text-xs text-red-500 font-semibold">
                            <AlertTriangle className="w-3 h-3" />
                            Out of stock
                          </span>
                        ) : isLowStock ? (
                          <span className="inline-flex items-center gap-1 text-xs text-amber-500 font-semibold">
                            <AlertTriangle className="w-3 h-3" />
                            Low stock: {item.stock_quantity} left
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground font-medium">
                            Stock: <strong className="text-foreground">{item.stock_quantity}</strong> available
                          </span>
                        )}

                        {/* Expiry Warning on storefront */}
                        {item.expiry_date && (
                          (() => {
                            const today = new Date();
                            today.setHours(0, 0, 0, 0);
                            const expDate = new Date(item.expiry_date);
                            expDate.setHours(0, 0, 0, 0);
                            const days = Math.ceil((expDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
                            const dateStr = expDate.toISOString().split('T')[0];

                            if (days < 0) {
                              return (
                                <div className="text-[9px] text-red-500 font-extrabold bg-red-500/10 px-2 py-0.5 rounded w-fit">
                                  EXPIRED! ({dateStr})
                                </div>
                              );
                            } else if (days <= 7) {
                              return (
                                <div className="text-[9px] text-amber-500 font-extrabold bg-amber-500/10 px-2 py-0.5 rounded w-fit animate-pulse">
                                  Expires in {days} days!
                                </div>
                              );
                            }
                            return null;
                          })()
                        )}
                      </div>
                    )}
                  </div>

                  {/* Pricing and Action */}
                  <div className="flex items-center justify-between border-t border-border/50 pt-4 mt-4">
                    <div className="flex flex-col">
                      <span className="text-[10px] text-muted-foreground uppercase tracking-wide font-bold">Selling Price</span>
                      <span className="text-xl font-extrabold text-foreground">
                        Rs. {isProduct ? item.selling_price.toLocaleString() : item.price.toLocaleString()}
                      </span>
                    </div>

                    <button
                      disabled={isOutOfStock}
                      onClick={() => addToCart({
                        id: item.id,
                        name: item.name,
                        type: isProduct ? 'product' : 'service',
                        price: isProduct ? item.selling_price : item.price,
                        stock_quantity: isProduct ? item.stock_quantity : undefined,
                        expiry_date: isProduct ? item.expiry_date : undefined,
                        weight_g: isProduct ? item.weight_g : undefined
                      })}
                      className={`relative overflow-hidden inline-flex items-center justify-center p-2.5 px-4 rounded-xl font-semibold text-xs tracking-wide shadow-sm active:scale-95 transition-all ${
                        isOutOfStock
                          ? 'bg-muted text-muted-foreground cursor-not-allowed'
                          : 'bg-primary text-primary-foreground hover:bg-primary/90 hover:shadow-md'
                      }`}
                    >
                      Add
                      {inCartQty > 0 && (
                        <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-accent text-[9px] font-extrabold text-accent-foreground ring-2 ring-card animate-bounce">
                          {inCartQty}
                        </span>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* POS Cart Sidebar - Desktop */}
      <div className="hidden lg:flex flex-col w-96 border border-border/60 bg-card rounded-2xl shadow-md overflow-hidden h-fit sticky top-24">
        {/* Cart Header */}
        <div className="p-4 bg-muted border-b border-border/60 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-foreground">
            <ShoppingCart className="w-5 h-5 text-primary" />
            <span>POS Bill (Cart)</span>
          </div>
          <span className="text-xs bg-primary/10 text-primary font-bold px-2 py-0.5 rounded-full">
            {cart.reduce((sum, item) => sum + item.quantity, 0)} items
          </span>
        </div>

        {/* Cart Contents */}
        <div className="flex-1 overflow-y-auto max-h-[30rem] p-4 flex flex-col gap-3 min-h-[15rem]">
          {cart.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-12 text-muted-foreground opacity-60">
              <ShoppingCart className="w-10 h-10 mb-2" />
              <p className="text-sm font-semibold">Cart is currently empty</p>
              <p className="text-xs mt-1">Select items in the catalog to prepare a bill.</p>
            </div>
          ) : (
            cart.map(item => (
              <div key={item.id} className="flex flex-col gap-2 p-3 bg-secondary/30 rounded-xl border border-border/40">
                <div className="flex items-start justify-between">
                  <div className="flex flex-col">
                    <span className="font-bold text-sm leading-tight text-foreground">{item.name}</span>
                    <span className="text-[10px] text-muted-foreground capitalize mt-0.5">
                      {item.type} {item.type === 'product' && item.weight_g ? `• ${item.weight_g >= 1000 ? `${item.weight_g/1000}kg` : `${item.weight_g}g`}` : ''}
                    </span>
                  </div>
                  <button
                    onClick={() => removeFromCart(item.id)}
                    className="text-muted-foreground hover:text-destructive p-1 rounded-lg hover:bg-secondary transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center justify-between mt-2 pt-2 border-t border-border/30">
                  <div className="flex items-center bg-background rounded-lg border border-border/60">
                    <button
                      onClick={() => updateQuantity(item.id, -1)}
                      className="p-1.5 hover:bg-secondary rounded-l-lg transition-colors"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="px-3 text-xs font-bold text-foreground">{item.quantity}</span>
                    <button
                      onClick={() => updateQuantity(item.id, 1)}
                      className="p-1.5 hover:bg-secondary rounded-r-lg transition-colors"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>

                  <span className="text-sm font-extrabold text-foreground">
                    Rs. {(item.price * item.quantity).toLocaleString()}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Pricing Subtotals & Actions */}
        <div className="p-4 bg-muted/30 border-t border-border/80 flex flex-col gap-2">
          {/* Real-time Cart Net Weight */}
          {cartTotalWeightKg > 0 && (
            <div className="flex justify-between text-xs text-slate-700 dark:text-slate-300 font-bold border-b border-border/40 pb-2 mb-1">
              <span>⚖️ Total Net Weight</span>
              <span className="text-primary">{cartTotalWeightKg.toFixed(2)} kg</span>
            </div>
          )}
          
          <div className="flex justify-between text-base font-extrabold text-foreground border-t border-border/60 pt-2 mt-1">
            <span>Total Bill</span>
            <span className="text-primary">Rs. {cartTotal.toLocaleString()}</span>
          </div>

          <button
            disabled={cart.length === 0 || isCheckingOut}
            onClick={handleCheckout}
            className="w-full mt-4 bg-primary text-primary-foreground hover:bg-primary/95 py-3 rounded-xl font-bold text-sm tracking-wide shadow-md hover:shadow-lg disabled:bg-muted disabled:text-muted-foreground disabled:shadow-none active:scale-[0.98] transition-all flex items-center justify-center gap-2"
          >
            {isCheckingOut ? (
              <span className="w-5 h-5 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <ShoppingCart className="w-4 h-4" />
                Proceed Checkout (Rs. {cartTotal.toLocaleString()})
              </>
            )}
          </button>
        </div>
      </div>

      {/* Floating Mobile Cart trigger button */}
      <button
        onClick={() => setIsMobileCartOpen(true)}
        className="lg:hidden fixed bottom-6 right-6 z-40 bg-primary text-primary-foreground p-4 rounded-full shadow-2xl hover:scale-105 active:scale-95 transition-all flex items-center justify-center gap-2"
      >
        <ShoppingCart className="w-6 h-6" />
        {cart.length > 0 && (
          <span className="absolute -top-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-accent text-xs font-extrabold text-accent-foreground ring-2 ring-card animate-bounce">
            {cart.reduce((sum, item) => sum + item.quantity, 0)}
          </span>
        )}
      </button>

      {/* Mobile Cart Overlay Drawer */}
      {isMobileCartOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex justify-end bg-background/80 backdrop-blur-sm">
          <div className="w-full max-w-md bg-card shadow-2xl flex flex-col h-full animate-in slide-in-from-right duration-300 border-l border-border">
            {/* Drawer Header */}
            <div className="p-4 bg-muted border-b border-border flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-foreground">
                <ShoppingCart className="w-5 h-5 text-primary" />
                <span>POS Bill (Cart)</span>
              </div>
              <button
                onClick={() => setIsMobileCartOpen(false)}
                className="p-1 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Contents */}
            <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
              {cart.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center py-12 text-muted-foreground opacity-60">
                  <ShoppingCart className="w-12 h-12 mb-2" />
                  <p className="font-semibold text-sm">Cart is currently empty</p>
                </div>
              ) : (
                cart.map(item => (
                  <div key={item.id} className="flex flex-col gap-2 p-3 bg-secondary/30 rounded-xl border border-border/40">
                    <div className="flex items-start justify-between">
                      <span className="font-bold text-sm text-foreground">{item.name}</span>
                      <button
                        onClick={() => removeFromCart(item.id)}
                        className="text-muted-foreground hover:text-destructive p-1 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-border/30">
                      <div className="flex items-center bg-background rounded-lg border border-border/60">
                        <button onClick={() => updateQuantity(item.id, -1)} className="p-1.5"><Minus className="w-3 h-3" /></button>
                        <span className="px-3 text-xs font-bold text-foreground">{item.quantity}</span>
                        <button onClick={() => updateQuantity(item.id, 1)} className="p-1.5"><Plus className="w-3 h-3" /></button>
                      </div>
                      <span className="text-sm font-extrabold text-foreground">Rs. {(item.price * item.quantity).toLocaleString()}</span>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Subtotal & Action */}
            <div className="p-4 bg-muted/30 border-t border-border/80 flex flex-col gap-2">
              {cartTotalWeightKg > 0 && (
                <div className="flex justify-between text-xs text-slate-700 dark:text-slate-300 font-bold border-b border-border/40 pb-2 mb-1">
                  <span>⚖️ Total Net Weight</span>
                  <span className="text-primary">{cartTotalWeightKg.toFixed(2)} kg</span>
                </div>
              )}
              
              <div className="flex justify-between text-base font-extrabold text-foreground border-t border-border/60 pt-2 mt-1">
                <span>Total Bill</span>
                <span className="text-primary">Rs. {cartTotal.toLocaleString()}</span>
              </div>

              <button
                disabled={cart.length === 0 || isCheckingOut}
                onClick={handleCheckout}
                className="w-full mt-4 bg-primary text-primary-foreground hover:bg-primary/95 py-3 rounded-xl font-bold text-sm shadow-md disabled:bg-muted active:scale-[0.98] transition-all flex items-center justify-center gap-2"
              >
                {isCheckingOut ? (
                  <span className="w-5 h-5 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <ShoppingCart className="w-4 h-4" />
                    Checkout Sale (Rs. {cartTotal.toLocaleString()})
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Completed Order/Thermal Receipt Modal */}
      {completedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-card w-full max-w-sm rounded-2xl shadow-2xl border border-border overflow-hidden animate-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="p-4 border-b border-border/60 bg-muted/50 flex items-center justify-between">
              <span className="font-bold flex items-center gap-1.5 text-sm text-foreground">
                <Printer className="w-4 h-4 text-primary" />
                Thermal Sale Receipt
              </span>
              <button
                onClick={() => setCompletedOrder(null)}
                className="p-1 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Receipt Content Container */}
            <div className="p-6 overflow-y-auto max-h-[30rem]">
              <div id="thermal-receipt" className="bg-white text-slate-900 p-4 border border-slate-200 font-mono text-xs rounded shadow-inner max-w-xs mx-auto">
                <div className="text-center flex flex-col gap-1 border-b border-dashed border-slate-400 pb-3 mb-3">
                  <h2 className="text-base font-extrabold tracking-tight uppercase">Chandana Stores</h2>
                  <p className="text-[10px] text-slate-500">Retail & Service Solutions</p>
                  <p className="text-[10px] text-slate-500">Galle Road, Colombo, SL</p>
                  <p className="text-[10px] text-slate-500">Tel: +94 11 234 5678</p>
                </div>

                <div className="flex flex-col gap-1 text-[10px] text-slate-600 border-b border-dashed border-slate-400 pb-3 mb-3">
                  <div className="flex justify-between">
                    <span>Receipt No:</span>
                    <span className="font-bold">{completedOrder.receiptNo}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Date:</span>
                    <span>{completedOrder.date}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Cashier:</span>
                    <span>System POS</span>
                  </div>
                </div>

                {/* Items */}
                <div className="flex flex-col gap-2 border-b border-dashed border-slate-400 pb-3 mb-3">
                  <div className="flex justify-between font-bold text-slate-800 text-[10px]">
                    <span className="w-1/2">Item Description</span>
                    <span className="w-1/6 text-right">Qty</span>
                    <span className="w-1/3 text-right">Amount</span>
                  </div>
                  {completedOrder.items.map((item, index) => (
                    <div key={index} className="flex justify-between text-[10px] text-slate-700 leading-tight">
                      <span className="w-1/2 break-words">{item.name}</span>
                      <span className="w-1/6 text-right">{item.quantity}</span>
                      <span className="w-1/3 text-right">Rs.{(item.price * item.quantity).toLocaleString()}</span>
                    </div>
                  ))}
                </div>

                {/* Totals */}
                <div className="flex flex-col gap-1 border-b border-dashed border-slate-400 pb-3 mb-3 font-bold text-slate-800">
                  {completedOrder.totalWeight > 0 && (
                    <div className="flex justify-between text-[10px] text-slate-500 font-normal">
                      <span>Total Weight:</span>
                      <span>{completedOrder.totalWeight.toFixed(2)} kg</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm pt-1 font-extrabold text-slate-900">
                    <span>TOTAL:</span>
                    <span>Rs. {completedOrder.total.toLocaleString()}</span>
                  </div>
                </div>

                <div className="text-center flex flex-col gap-1 text-[9px] text-slate-500 pt-2">
                  <p className="font-bold uppercase text-slate-700">Thank You for Your Business!</p>
                  <p>Software Powered by Antigravity</p>
                  <p>Please come again.</p>
                </div>
              </div>
            </div>

            {/* Print and Close Actions */}
            <div className="p-4 bg-muted/50 border-t border-border/60 flex gap-3">
              <button
                onClick={handlePrint}
                className="flex-1 bg-primary text-primary-foreground hover:bg-primary/95 py-2.5 rounded-xl font-bold text-xs tracking-wide shadow transition-all flex items-center justify-center gap-1.5"
              >
                <Printer className="w-4 h-4" />
                Print Receipt
              </button>
              <button
                onClick={() => setCompletedOrder(null)}
                className="flex-1 bg-secondary text-secondary-foreground hover:bg-secondary/90 py-2.5 rounded-xl font-bold text-xs tracking-wide border border-border/80 transition-all"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
