import React, { useEffect, useMemo, useState } from 'react';
import { Heart, Maximize2, Minimize2, Minus, Plus, ShieldCheck, ShoppingBag, Truck, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { ProductVariant } from '../types';
import {
  formatPen,
  getDefaultVariant,
  getEffectivePricePen,
  getProductImages,
  getPromoDiscountPercent,
} from '../utils/commerce';

export const ProductDetailModal: React.FC = () => {
  const { selectedProduct, setSelectedProduct, addToCart, toggleFavorite, profile, setCartOpen } = useApp();
  const [quantity, setQuantity] = useState(1);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [fitToWidth, setFitToWidth] = useState(true);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedProduct) return;
    setQuantity(1);
    setActiveImageIdx(0);
    setFitToWidth(true);
    const defaultVar = getDefaultVariant(selectedProduct);
    setSelectedVariantId(defaultVar?.id ?? null);
  }, [selectedProduct?.id]);

  const variants = useMemo(() => selectedProduct?.variants ?? [], [selectedProduct]);

  const selectedVariant: ProductVariant | undefined = useMemo(() => {
    if (!variants.length) return undefined;
    return variants.find((v) => v.id === selectedVariantId) ?? variants[0];
  }, [variants, selectedVariantId]);

  const availableTypes = useMemo(
    () => Array.from(new Set(variants.map((v) => v.type))),
    [variants]
  );

  const sizesForActiveType = useMemo(() => {
    if (!selectedVariant) return [];
    return variants.filter((v) => v.type === selectedVariant.type);
  }, [variants, selectedVariant]);

  if (!selectedProduct) return null;

  const images = getProductImages(selectedProduct);
  const mainImage = images[activeImageIdx] || selectedProduct.imageUrl;
  const isFav = profile?.favorites?.includes(selectedProduct.id) ?? false;

  const activeSku = selectedVariant?.sku || selectedProduct.sku;
  const basePricePen = selectedVariant ? selectedVariant.pricePen : selectedProduct.pricePen;
  const promoPricePen = selectedVariant ? selectedVariant.promoPricePen : selectedProduct.promoPricePen;
  const effectivePricePen = getEffectivePricePen(basePricePen, promoPricePen);
  const promoDiscountPct = getPromoDiscountPercent(basePricePen, promoPricePen);
  const activeStock = selectedVariant ? selectedVariant.stock : selectedProduct.stock;
  const maxQty = Math.max(1, Math.min(10, activeStock));

  const handleSelectType = (type: string) => {
    const matching = variants.filter((v) => v.type === type);
    const preferred = matching.find((v) => v.stock > 0) || matching[0];
    if (preferred) {
      setSelectedVariantId(preferred.id);
      setQuantity(1);
    }
  };

  const handleBuyNow = () => {
    addToCart(selectedProduct, quantity, selectedVariant);
    setSelectedProduct(null);
    setCartOpen(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
    >
      <div className="w-full max-w-4xl bg-white dark:bg-[#181613] border border-[#E6DFD5] dark:border-[#2C2824] overflow-hidden my-auto">
        <div className="grid grid-cols-1 md:grid-cols-12">
          {/* Left 3-Image Gallery */}
          <div className="md:col-span-6 bg-[#F2ECE3] dark:bg-[#201D19] flex flex-col justify-between">
            <div className="relative flex-1 min-h-[290px] md:min-h-[420px] flex items-center justify-center overflow-hidden bg-[#F2ECE3] dark:bg-[#201D19]">
              <img
                src={mainImage}
                alt={`${selectedProduct.name} — vista ${activeImageIdx + 1}`}
                referrerPolicy="no-referrer"
                className={
                  fitToWidth
                    ? 'w-full h-auto max-h-[620px] object-contain block'
                    : 'w-full h-full object-cover'
                }
              />
              <button
                type="button"
                onClick={() => setFitToWidth((prev) => !prev)}
                aria-label={fitToWidth ? 'Cambiar a vista rellenar espacio' : 'Ajustar imagen al ancho'}
                className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium whitespace-nowrap bg-white/90 dark:bg-[#141210]/85 text-[#171513] dark:text-[#F4F1EC] border border-[#D8CEC0] dark:border-[#342F2A] hover:border-[#8C6834] dark:hover:border-[#C5A065] transition-colors cursor-pointer"
              >
                {fitToWidth ? (
                  <>
                    <Maximize2 className="w-3.5 h-3.5" />
                    Rellenar
                  </>
                ) : (
                  <>
                    <Minimize2 className="w-3.5 h-3.5" />
                    Ajustar al ancho
                  </>
                )}
              </button>
              <button
                onClick={() => setSelectedProduct(null)}
                aria-label="Cerrar detalle"
                className="md:hidden absolute top-3 right-3 w-9 h-9 flex items-center justify-center bg-white/90 dark:bg-[#141210]/90 text-[#171513] dark:text-[#F4F1EC] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {images.length > 1 && (
              <div className="p-3 bg-[#EAE3D9] dark:bg-[#191714] border-t border-[#DFD7CB] dark:border-[#2C2824] grid grid-cols-3 gap-2.5">
                {images.map((url, idx) => (
                  <button
                    key={`${url}-${idx}`}
                    type="button"
                    onClick={() => setActiveImageIdx(idx)}
                    aria-label={`Ver fotografía ${idx + 1} de ${selectedProduct.name}`}
                    className={`aspect-[4/3] overflow-hidden bg-[#F2ECE3] dark:bg-[#201D19] border-2 transition-opacity cursor-pointer ${
                      activeImageIdx === idx
                        ? 'border-[#9C7640] dark:border-[#C5A065] opacity-100'
                        : 'border-transparent opacity-65 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={url}
                      alt={`${selectedProduct.name} miniatura ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Contiguous Purchase Module */}
          <div className="md:col-span-6 p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between gap-4">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#787067] dark:text-[#9A938B]">
                  <span className="font-mono-tabular">{activeSku}</span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedProduct.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedProduct.olfactiveFamily}</span>
                </div>
                <button
                  onClick={() => setSelectedProduct(null)}
                  aria-label="Cerrar detalle"
                  className="hidden md:flex p-1.5 text-[#787067] hover:text-[#171513] dark:text-[#A9A29A] dark:hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <h2
                id="pdp-title"
                className="mt-2 font-display text-3xl sm:text-4xl font-semibold text-[#171513] dark:text-[#F4F1EC]"
              >
                {selectedProduct.name}
              </h2>
              <p className="mt-1 text-sm text-[#8C6834] dark:text-[#C5A065]">
                {selectedProduct.inspiredBy}
              </p>

              {/* Price + Promo Discount % */}
              <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="font-mono-tabular text-2xl font-semibold text-[#171513] dark:text-[#F4F1EC]">
                  {formatPen(effectivePricePen)}
                </span>
                {promoDiscountPct > 0 && (
                  <>
                    <span className="font-mono-tabular text-sm line-through text-[#8C837A]">
                      {formatPen(basePricePen)}
                    </span>
                    <span className="font-mono-tabular text-xs font-semibold text-[#8C6834] dark:text-[#C5A065]">
                      -{promoDiscountPct}% de rebaja
                    </span>
                  </>
                )}
                <span className="text-xs text-[#665E56] dark:text-[#A9A29A]">
                  {selectedVariant
                    ? `${selectedVariant.type} · ${selectedVariant.size}`
                    : `${selectedProduct.volumeMl} ml · ${selectedProduct.concentration}`}
                </span>
              </div>

              <p className="mt-4 text-sm text-[#524B44] dark:text-[#B4ADA5] leading-relaxed">
                {selectedProduct.description}
              </p>

              {/* Interactive Variant Selectors (TIPO & TAMAÑO) */}
              {variants.length > 0 && (
                <div className="mt-5 pt-4 border-t border-[#EAE3D9] dark:border-[#282420] space-y-3.5">
                  <div>
                    <p className="text-xs font-semibold text-[#171513] dark:text-[#F4F1EC] mb-2">
                      Tipo de presentación
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {availableTypes.map((type) => {
                        const active = selectedVariant?.type === type;
                        return (
                          <button
                            key={type}
                            type="button"
                            onClick={() => handleSelectType(type)}
                            className={`px-3 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#171513] text-[#FAF8F5] border-[#171513] dark:bg-[#C5A065] dark:text-[#141210] dark:border-[#C5A065]'
                                : 'border-[#D8CEC0] dark:border-[#342F2A] text-[#524B44] dark:text-[#B4ADA5] hover:border-[#9C7640]'
                            }`}
                          >
                            {type}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-[#171513] dark:text-[#F4F1EC] mb-2">
                      Tamaño disponible
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {sizesForActiveType.map((v) => {
                        const active = selectedVariant?.id === v.id;
                        const varEff = getEffectivePricePen(v.pricePen, v.promoPricePen);
                        const varPct = getPromoDiscountPercent(v.pricePen, v.promoPricePen);
                        return (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => {
                              setSelectedVariantId(v.id);
                              setQuantity(1);
                            }}
                            className={`px-3 py-2 text-xs border text-left transition-colors cursor-pointer ${
                              active
                                ? 'border-[#171513] dark:border-[#C5A065] bg-[#FAF8F5] dark:bg-[#221F1B] text-[#171513] dark:text-[#F4F1EC]'
                                : 'border-[#D8CEC0] dark:border-[#342F2A] text-[#524B44] dark:text-[#B4ADA5] hover:border-[#9C7640]'
                            }`}
                          >
                            <span className="font-semibold block">{v.size}</span>
                            <span className="font-mono-tabular text-[11px] opacity-85">
                              {formatPen(varEff)}
                              {varPct > 0 ? ` (-${varPct}%)` : ''}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Olfactive Pyramid */}
              <div className="mt-5 pt-4 border-t border-[#EAE3D9] dark:border-[#282420] space-y-2 text-sm">
                <p className="text-xs font-semibold text-[#171513] dark:text-[#F4F1EC]">
                  Pirámide Olfativa · {selectedProduct.concentration}
                </p>
                <div className="grid grid-cols-1 gap-1.5 text-xs">
                  <div className="flex gap-2">
                    <span className="w-16 shrink-0 text-[#787067] dark:text-[#9A938B]">Salida:</span>
                    <span className="text-[#171513] dark:text-[#F4F1EC]">{selectedProduct.topNotes}</span>
                  </div>
                  <div className="flex gap-2">
                    <span className="w-16 shrink-0 text-[#787067] dark:text-[#9A938B]">Corazón:</span>
                    <span className="text-[#171513] dark:text-[#F4F1EC]">{selectedProduct.heartNotes}</span>
                  </div>
                  <div className="flex gap-2">
                    <span className="w-16 shrink-0 text-[#787067] dark:text-[#9A938B]">Fondo:</span>
                    <span className="text-[#171513] dark:text-[#F4F1EC]">{selectedProduct.baseNotes}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Purchase Controls */}
            <div className="mt-6 pt-5 border-t border-[#EAE3D9] dark:border-[#282420] space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div className="inline-flex items-center border border-[#D8CEC0] dark:border-[#342F2A]">
                  <button
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Reducir cantidad"
                    className="w-10 h-10 flex items-center justify-center text-[#171513] dark:text-[#F4F1EC] hover:bg-[#FAF8F5] dark:hover:bg-[#221F1B] cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-10 text-center font-mono-tabular text-sm font-medium text-[#171513] dark:text-[#F4F1EC]">
                    {quantity}
                  </span>
                  <button
                    onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                    aria-label="Aumentar cantidad"
                    className="w-10 h-10 flex items-center justify-center text-[#171513] dark:text-[#F4F1EC] hover:bg-[#FAF8F5] dark:hover:bg-[#221F1B] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <span className="text-xs text-[#665E56] dark:text-[#A9A29A] tabular-nums">
                  {activeStock > 0 ? `${activeStock} unidades disponibles` : 'Sin stock'}
                </span>

                <button
                  onClick={() => toggleFavorite(selectedProduct.id)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#524B44] dark:text-[#B4ADA5] hover:text-[#9C7640] cursor-pointer"
                >
                  <Heart className={`w-4 h-4 ${isFav ? 'fill-[#9C7640] text-[#9C7640] dark:fill-[#C5A065] dark:text-[#C5A065]' : ''}`} />
                  {isFav ? 'Guardado' : 'Favorito'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  disabled={activeStock <= 0}
                  onClick={() => {
                    addToCart(selectedProduct, quantity, selectedVariant);
                    setSelectedProduct(null);
                  }}
                  className="inline-flex items-center justify-center gap-2 py-3 px-4 text-sm font-medium bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210] hover:opacity-90 disabled:opacity-40 transition-opacity cursor-pointer"
                >
                  <ShoppingBag className="w-4 h-4" />
                  Añadir · {formatPen(effectivePricePen * quantity)}
                </button>
                <button
                  disabled={activeStock <= 0}
                  onClick={handleBuyNow}
                  className="py-3 px-4 text-sm font-medium border border-[#171513] dark:border-[#C5A065] text-[#171513] dark:text-[#C5A065] hover:bg-[#171513] hover:text-[#FAF8F5] dark:hover:bg-[#C5A065] dark:hover:text-[#141210] disabled:opacity-40 transition-colors cursor-pointer"
                >
                  Comprar ahora
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#787067] dark:text-[#9A938B]">
                <span className="inline-flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5" /> Envío Lima 24h · Provincias 48-72h
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" /> Pago bancario cifrado
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
