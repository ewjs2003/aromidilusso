import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Heart,
  Moon,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Sun,
  Truck,
  UserCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { TermsAndConditionsSection } from './TermsAndConditionsSection';
import type { OlfactiveFamily, PerfumeCategory, Product } from '../types';
import {
  formatPen,
  getDefaultVariant,
  getEffectivePricePen,
  getProductImages,
  getPromoDiscountPercent,
} from '../utils/commerce';
import { PWAInstallButton } from './PWAInstallButton';



function resolveDefaultPerfumeType(types: string[]): string {
  const exactPlural = types.find((t) => t.trim().toLowerCase() === 'perfumes');
  if (exactPlural) return exactPlural;
  const exactSingular = types.find((t) => t.trim().toLowerCase() === 'perfume');
  if (exactSingular) return exactSingular;
  const prefixMatch = types.find((t) => t.trim().toLowerCase().startsWith('perfum'));
  if (prefixMatch) return prefixMatch;
  return types[0] || 'Perfume';
}

const ProductImage: React.FC<{ product: Product }> = ({ product }) => {
  const [failed, setFailed] = useState(false);
  const images = getProductImages(product);
  const primaryImg = images[0] || product.imageUrl;
  const secondaryImg = images[1];

  if (failed || !primaryImg) {
    return (
      <div className="w-full aspect-[4/3] flex flex-col items-center justify-center bg-[#EFE9DF] dark:bg-[#211E1A] p-6 text-center">
        <span className="font-display text-2xl text-[#171513] dark:text-[#F4F1EC]">{product.name}</span>
        <span className="mt-1 text-xs text-[#665E56] dark:text-[#A9A29A]">{product.concentration}</span>
      </div>
    );
  }

  return (
    <div className="relative w-full bg-[#F2ECE3] dark:bg-[#201D19] overflow-hidden">
      <img
        src={primaryImg}
        alt={`${product.name} — ${product.concentration} ${product.volumeMl}ml`}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`w-full h-auto max-h-[460px] object-contain block transition-all duration-300 ease-out group-hover:scale-[1.02] ${
          secondaryImg ? 'group-hover:opacity-0' : ''
        }`}
      />
      {secondaryImg && (
        <img
          src={secondaryImg}
          alt={`${product.name} — vista alternativa`}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-contain bg-[#F2ECE3] dark:bg-[#201D19] opacity-0 transition-all duration-300 ease-out group-hover:opacity-100 group-hover:scale-[1.02]"
        />
      )}
    </div>
  );
};

export const StorefrontView: React.FC = () => {
  const {
    products,
    productsLoading,
    variantOptions,
    promotions,
    profile,
    user,
    darkMode,
    toggleDarkMode,
    addToCart,
    toggleFavorite,
    setSelectedProduct,
    setActiveSection,
    pushPermission,
    requestPushPermission,
  } = useApp();

  const [selectedCategory, setSelectedCategory] = useState<'Todos' | PerfumeCategory>('Todos');
  const [selectedFamily, setSelectedFamily] = useState<'Todas' | OlfactiveFamily>('Todas');
  const [selectedType, setSelectedType] = useState<string>(() =>
    resolveDefaultPerfumeType(variantOptions.types)
  );
  const [userChangedType, setUserChangedType] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showPromoBar, setShowPromoBar] = useState(true);

  useEffect(() => {
    if (userChangedType) return;
    setSelectedType(resolveDefaultPerfumeType(variantOptions.types));
  }, [variantOptions.types, userChangedType]);

  const activePromo = promotions.find((p) => p.active);

  const categoryOptions = useMemo<('Todos' | PerfumeCategory)[]>(() => {
    const activeCategories = products
      .filter((p) => p.active && p.category)
      .map((p) => p.category);
    return ['Todos', ...Array.from(new Set([...variantOptions.categories, ...activeCategories]))];
  }, [variantOptions.categories, products]);

  const familyOptions = useMemo<('Todas' | OlfactiveFamily)[]>(() => {
    const activeFamilies = products
      .filter((p) => p.active && p.olfactiveFamily)
      .map((p) => p.olfactiveFamily);
    return ['Todas', ...Array.from(new Set([...variantOptions.olfactiveFamilies, ...activeFamilies]))];
  }, [variantOptions.olfactiveFamilies, products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (!p.active) return false;
      if (selectedCategory !== 'Todos' && p.category !== selectedCategory) return false;
      if (selectedFamily !== 'Todas' && p.olfactiveFamily !== selectedFamily) return false;
      if (selectedType !== 'Todos') {
        const matchesMain = (p.productType || 'Perfume') === selectedType;
        const matchesVariant = (p.variants ?? []).some((v) => v.type === selectedType);
        if (!matchesMain && !matchesVariant) return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.inspiredBy.toLowerCase().includes(q) ||
        p.topNotes.toLowerCase().includes(q) ||
        p.heartNotes.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.olfactiveFamily.toLowerCase().includes(q) ||
        (p.productType || '').toLowerCase().includes(q) ||
        (p.variants ?? []).some(
          (v) => v.size.toLowerCase().includes(q) || v.type.toLowerCase().includes(q)
        )
      );
    });
  }, [products, selectedCategory, selectedFamily, selectedType, searchQuery]);

  const scrollToCatalog = () => {
    document.getElementById('coleccion-aromi')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen">
      {/* Slim dismissible promotional bar (<= 40px) */}
      {showPromoBar && activePromo && (
        <div className="bg-[#171513] dark:bg-[#1E1B18] text-[#F4F1EC] border-b border-[#2D2925]">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-9 flex items-center justify-between gap-4 text-xs">
            <p className="truncate">
              <span className="text-[#C5A065] font-medium">{activePromo.title}</span>
              <span className="mx-2 opacity-40">·</span>
              <span className="text-[#D8D1C8]">Código: {activePromo.discountCode} ({activePromo.discountPercent}% dto.)</span>
            </p>
            <button
              onClick={() => setShowPromoBar(false)}
              className="text-[#A9A29A] hover:text-white text-xs whitespace-nowrap shrink-0 cursor-pointer"
            >
              Ocultar
            </button>
          </div>
        </div>
      )}

      {/* Section 1: Editorial Luxury Hero (2-column items-stretch) */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-12 lg:pt-12 lg:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-between py-2">
            <div>
              <p className="text-xs font-medium tracking-[0.14em] text-[#8C6834] dark:text-[#C5A065]">
                Atelier de Alta Perfumería Alternativa · Lima, Perú
              </p>
              <h1 className="mt-4 font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-semibold leading-[1.08] tracking-[-0.01em] text-[#171513] dark:text-[#F4F1EC] text-balance">
                El arte olfativo de lujo, ahora en Soles.
              </h1>
              <p className="mt-5 text-base text-[#5C554E] dark:text-[#B4ADA5] leading-relaxed max-w-prose">
                Extractos de alta concentración formulados con esencias europeas importadas. Fijación superior a 12 horas, pago bancario verificado en S/ y seguimiento de envío en tiempo real a todo el Perú.
              </p>
            </div>

            <div className="mt-8 space-y-6">
              <div className="flex flex-wrap items-center gap-4">
                <button
                  onClick={scrollToCatalog}
                  className="inline-flex items-center gap-2.5 px-7 py-3.5 text-sm font-medium bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Explorar Colección
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setActiveSection('seguimiento')}
                  className="px-5 py-3.5 text-sm font-medium text-[#171513] dark:text-[#F4F1EC] border border-[#D8CEC0] dark:border-[#342F2A] hover:border-[#9C7640] dark:hover:border-[#C5A065] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Rastrear mi pedido
                </button>
              </div>

              <div className="pt-5 border-t border-[#E6DFD5] dark:border-[#26221E] flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#665E56] dark:text-[#A9A29A]">
                <span>30% Extrait de Parfum</span>
                <span aria-hidden="true">·</span>
                <span>Envío gratis desde S/ 150</span>
                <span aria-hidden="true">·</span>
                <span>Visa, Mastercard, Yape y Plin</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="relative w-full aspect-square lg:aspect-auto lg:h-full min-h-[340px] overflow-hidden bg-[#0B0908] flex items-center justify-center">
              <img
                src="/assets/aistudio/Aromas_de_lujo_en_Lima_3e9e15a4.png"
                alt="AROMI DI LUSSO Esencias Alternativas — Tu estilo también tiene aroma"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </div>
          </div>
        </div>

        {/* Workspace utility bar (Dark Mode, Push Alerts, PWA Install, OAuth2 Account) */}
        <div className="mt-8 pt-6 border-t border-[#E6DFD5] dark:border-[#26221E] flex flex-wrap items-center justify-between gap-4">
          <div className="relative flex-1 min-w-[240px] max-w-md">
            <Search className="w-4 h-4 text-[#787067] dark:text-[#9A938B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar fragancia, nota o inspiración (ej. Oud, Rosa, Neroli)..."
              aria-label="Buscar perfumes en el catálogo"
              className="w-full pl-10 pr-4 py-2 text-sm bg-white dark:bg-[#191714] border border-[#E6DFD5] dark:border-[#2C2824] text-[#171513] dark:text-[#F4F1EC] placeholder:text-[#8A8279] focus:outline-none focus:border-[#9C7640] dark:focus:border-[#C5A065]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={toggleDarkMode}
              aria-label={darkMode ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border border-[#D8CEC0] dark:border-[#342F2A] text-[#171513] dark:text-[#F4F1EC] hover:border-[#9C7640] dark:hover:border-[#C5A065] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              {darkMode ? 'Modo Claro' : 'Modo Oscuro'}
            </button>

            <button
              onClick={requestPushPermission}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border border-[#D8CEC0] dark:border-[#342F2A] text-[#171513] dark:text-[#F4F1EC] hover:border-[#9C7640] dark:hover:border-[#C5A065] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5" />
              {pushPermission === 'granted' ? 'Alertas Activas' : 'Activar Ofertas Push'}
            </button>

            <PWAInstallButton />

            {user ? (
              <button
                onClick={() => setActiveSection('cuenta')}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border border-[#D8CEC0] dark:border-[#342F2A] text-[#171513] dark:text-[#F4F1EC] hover:border-[#9C7640] dark:hover:border-[#C5A065] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span className="max-w-[120px] truncate">{profile?.displayName || user.displayName || 'Mi Perfil'}</span>
              </button>
            ) : (
              <button
                onClick={() => setActiveSection('cuenta')}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border border-[#171513] dark:border-[#C5A065] text-[#171513] dark:text-[#C5A065] hover:bg-[#171513] hover:text-[#FAF8F5] dark:hover:bg-[#C5A065] dark:hover:text-[#141210] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Iniciar Sesión / Registro
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Section 2: Featured Perfume Catalog */}
      <section
        id="coleccion-aromi"
        className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 border-t border-[#E6DFD5] dark:border-[#26221E]"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#171513] dark:text-[#F4F1EC]">
              Catálogo de Fragancias
            </h2>
            <p className="mt-2 text-sm text-[#5C554E] dark:text-[#A9A29A]">
              {filteredProducts.length} creaciones disponibles · Precios finales en Soles
            </p>
          </div>

          {/* Interactive Filter Controls */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div
              role="group"
              aria-label="Filtrar por categoría"
              className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#EFE9DF] dark:bg-[#1C1916]"
            >
              {categoryOptions.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-white dark:bg-[#2C2722] text-[#171513] dark:text-[#F4F1EC] shadow-xs'
                      : 'text-[#665E56] dark:text-[#A9A29A] hover:text-[#171513] dark:hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <select
              value={selectedType}
              onChange={(e) => {
                setUserChangedType(true);
                setSelectedType(e.target.value);
              }}
              aria-label="Filtrar por tipo de producto"
              className="px-3.5 py-2 text-xs font-medium bg-white dark:bg-[#191714] border border-[#E6DFD5] dark:border-[#2C2824] text-[#171513] dark:text-[#F4F1EC] focus:outline-none focus:border-[#9C7640] cursor-pointer"
            >
              <option value="Todos">Tipo: Todos</option>
              {variantOptions.types.map((t) => (
                <option key={t} value={t}>
                  Tipo: {t}
                </option>
              ))}
            </select>

            <select
              value={selectedFamily}
              onChange={(e) => setSelectedFamily(e.target.value as 'Todas' | OlfactiveFamily)}
              aria-label="Filtrar por familia olfativa"
              className="px-3.5 py-2 text-xs font-medium bg-white dark:bg-[#191714] border border-[#E6DFD5] dark:border-[#2C2824] text-[#171513] dark:text-[#F4F1EC] focus:outline-none focus:border-[#9C7640] cursor-pointer"
            >
              {familyOptions.map((fam) => (
                <option key={fam} value={fam}>
                  Familia: {fam}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 3-Column Product Grid */}
        {productsLoading && products.length === 0 ? (
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {[1, 2, 3].map((i) => (
              <div key={i} className="animate-pulse bg-[#EFE9DF] dark:bg-[#1D1A17] aspect-[4/5]" />
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="mt-12 py-16 text-center border border-[#E6DFD5] dark:border-[#2C2824] bg-white dark:bg-[#191714]">
            <p className="font-display text-2xl text-[#171513] dark:text-[#F4F1EC]">
              No encontramos productos con ese filtro
            </p>
            <button
              onClick={() => {
                setSelectedCategory('Todos');
                setSelectedFamily('Todas');
                setUserChangedType(true);
                setSelectedType('Todos');
                setSearchQuery('');
              }}
              className="mt-4 px-5 py-2 text-xs font-medium bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210] cursor-pointer"
            >
              Restablecer filtros
            </button>
          </div>
        ) : (
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredProducts.map((product) => {
              const isFav = profile?.favorites?.includes(product.id) ?? false;
              const outOfStock = product.stock <= 0;
              const variants = product.variants ?? [];
              const hasMultiVariants = variants.length > 1;
              const images = getProductImages(product);
              const effectivePrice = getEffectivePricePen(product.pricePen, product.promoPricePen);
              const promoDiscount = getPromoDiscountPercent(product.pricePen, product.promoPricePen);
              const uniqueSizes = Array.from(new Set(variants.map((v) => v.size)));
              const uniqueTypes = Array.from(new Set(variants.map((v) => v.type)));

              return (
                <article
                  key={product.id}
                  className="group flex flex-col bg-white dark:bg-[#181613] border border-[#EAE3D9] dark:border-[#282420] transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <div className="relative w-full overflow-hidden bg-[#F2ECE3] dark:bg-[#201D19]">
                    <button
                      onClick={() => setSelectedProduct(product)}
                      className="w-full block text-left cursor-pointer"
                      aria-label={`Ver detalles de ${product.name}`}
                    >
                      <ProductImage product={product} />
                    </button>
                    <button
                      onClick={() => toggleFavorite(product.id)}
                      aria-label={isFav ? `Quitar ${product.name} de favoritos` : `Guardar ${product.name} en favoritos`}
                      className="absolute top-3 right-3 w-9 h-9 flex items-center justify-center bg-white/90 dark:bg-[#141210]/85 text-[#171513] dark:text-[#F4F1EC] hover:text-[#9C7640] dark:hover:text-[#C5A065] transition-colors cursor-pointer"
                    >
                      <Heart className={`w-4 h-4 ${isFav ? 'fill-[#9C7640] text-[#9C7640] dark:fill-[#C5A065] dark:text-[#C5A065]' : ''}`} />
                    </button>
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#787067] dark:text-[#9A938B]">
                        <span>{product.productType || 'Perfume'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{product.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{product.olfactiveFamily}</span>
                        {images.length > 1 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{images.length} fotos</span>
                          </>
                        )}
                      </div>

                      <button
                        onClick={() => setSelectedProduct(product)}
                        className="mt-2 block text-left font-display text-2xl font-semibold text-[#171513] dark:text-[#F4F1EC] hover:text-[#8C6834] dark:hover:text-[#C5A065] transition-colors cursor-pointer"
                      >
                        {product.name}
                      </button>
                      <p className="mt-1 text-xs text-[#665E56] dark:text-[#A9A29A] line-clamp-1">
                        {product.inspiredBy}
                      </p>
                      <p className="mt-3 text-sm text-[#524B44] dark:text-[#B4ADA5] line-clamp-2 leading-relaxed">
                        {product.description}
                      </p>

                      {variants.length > 0 && (
                        <p className="mt-3 text-xs text-[#665E56] dark:text-[#A9A29A]">
                          <span className="text-[#171513] dark:text-[#F4F1EC] font-medium">
                            {variants.length} {variants.length === 1 ? 'variante' : 'variantes'}:
                          </span>{' '}
                          {uniqueSizes.join(' / ')}
                          {uniqueTypes.length > 1 ? ` · ${uniqueTypes.join(', ')}` : ''}
                        </p>
                      )}
                    </div>

                    <div className="mt-5 pt-4 border-t border-[#EFE9DF] dark:border-[#26221E] flex items-center justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <span className="font-mono-tabular text-lg font-semibold text-[#171513] dark:text-[#F4F1EC]">
                            {formatPen(effectivePrice)}
                          </span>
                          {promoDiscount > 0 ? (
                            <>
                              <span className="font-mono-tabular text-xs line-through text-[#8C837A]">
                                {formatPen(product.pricePen)}
                              </span>
                              <span className="font-mono-tabular text-xs font-semibold text-[#8C6834] dark:text-[#C5A065]">
                                -{promoDiscount}%
                              </span>
                            </>
                          ) : (
                            product.originalPricePen &&
                            product.originalPricePen > product.pricePen && (
                              <span className="font-mono-tabular text-xs line-through text-[#8C837A]">
                                {formatPen(product.originalPricePen)}
                              </span>
                            )
                          )}
                        </div>
                        <p className="text-[11px] text-[#787067] dark:text-[#9A938B]">
                          {outOfStock ? 'Agotado temporalmente' : `${product.stock} en stock`}
                        </p>
                      </div>

                      {hasMultiVariants ? (
                        <button
                          disabled={outOfStock}
                          onClick={() => setSelectedProduct(product)}
                          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210] hover:opacity-90 disabled:opacity-40 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Elegir variante
                        </button>
                      ) : (
                        <button
                          disabled={outOfStock}
                          onClick={() => addToCart(product, 1, getDefaultVariant(product))}
                          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210] hover:opacity-90 disabled:opacity-40 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          Añadir
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 3: Craftsmanship & Guarantees */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-[#E6DFD5] dark:border-[#26221E]">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="space-y-2.5">
            <Sparkles className="w-5 h-5 text-[#8C6834] dark:text-[#C5A065]" />
            <h3 className="font-display text-2xl font-semibold text-[#171513] dark:text-[#F4F1EC]">
              Alta Concentración Real
            </h3>
            <p className="text-sm text-[#5C554E] dark:text-[#A9A29A] leading-relaxed">
              Cada fragancia es preparada con aceites esenciales provenientes de Grasse - Francia (capital de la perfumería) en concentraciones puras del 30% al 40%.
            </p>
          </div>
          <div className="space-y-2.5">
            <Truck className="w-5 h-5 text-[#8C6834] dark:text-[#C5A065]" />
            <h3 className="font-display text-2xl font-semibold text-[#171513] dark:text-[#F4F1EC]">
              Envío Rastreado en Vivo
            </h3>
            <p className="text-sm text-[#5C554E] dark:text-[#A9A29A] leading-relaxed">
              Entrega en 24 horas en Lima Metropolitana y 48–72 horas en provincias con seguimiento paso a paso sincronizado en tiempo real.
            </p>
          </div>
          <div className="space-y-2.5">
            <ShieldCheck className="w-5 h-5 text-[#8C6834] dark:text-[#C5A065]" />
            <h3 className="font-display text-2xl font-semibold text-[#171513] dark:text-[#F4F1EC]">
              Pasarela Bancaria & 2FA
            </h3>
            <p className="text-sm text-[#5C554E] dark:text-[#A9A29A] leading-relaxed">
              Pagos cifrados en Soles con Visa, Mastercard, Yape, Plin, efectivo o transferencia BCP/BBVA, acceso con correo y clave o Google y verificación de dos factores.
            </p>
          </div>
        </div>
      </section>

      {/* Section 4: Términos y Condiciones */}
      <TermsAndConditionsSection />
    </div>
  );
};
