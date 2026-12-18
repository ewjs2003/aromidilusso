import React, { useEffect, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  Eye,
  EyeOff,
  Heart,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  ShieldCheck,
  ShoppingBag,
  User,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { OlfactiveFamily } from '../types';
import {
  formatPen,
  getDefaultVariant,
  getEffectivePricePen,
  getPromoDiscountPercent,
} from '../utils/commerce';

interface TwoFactorSetupData {
  secret: string;
  secretHash: string;
  otpauthUri: string;
  currentCode: string;
  recoveryCodes: string[];
}

export const AccountProfileView: React.FC = () => {
  const {
    user,
    profile,
    products,
    variantOptions,
    promotions,
    shippingZones,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    logout,
    updateProfileFields,
    toggleFavorite,
    addToCart,
    pushPermission,
    requestPushPermission,
    notifyUser,
  } = useApp();

  const defaultCityName = shippingZones[0]?.name || 'Lima Metropolitana';

  // Auth form state (Correo electrónico y clave)
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authConfirmPassword, setAuthConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Profile fields (shared for registration & authenticated profile editor)
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState(defaultCityName);
  const [district, setDistrict] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // 2FA TOTP state
  const [setup2FA, setSetup2FA] = useState<TwoFactorSetupData | null>(null);
  const [totpInput, setTotpInput] = useState('');
  const [twoFaMessage, setTwoFaMessage] = useState('');
  const [verifying2FA, setVerifying2FA] = useState(false);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName || '');
      setPhone(profile.phone || '');
      setCity(profile.city || defaultCityName);
      setDistrict(profile.district || '');
      setShippingAddress(profile.shippingAddress || '');
    } else if (!city && defaultCityName) {
      setCity(defaultCityName);
    }
  }, [profile, defaultCityName]);

  const handleEmailAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');

    const trimmedEmail = authEmail.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setAuthError('Ingresa un correo electrónico válido.');
      return;
    }
    if (authPassword.length < 6) {
      setAuthError('La clave debe tener al menos 6 caracteres.');
      return;
    }

    if (authMode === 'register') {
      if (displayName.trim().length < 2) {
        setAuthError('Ingresa tu nombre completo para crear tu perfil.');
        return;
      }
      if (authPassword !== authConfirmPassword) {
        setAuthError('Las claves ingresadas no coinciden.');
        return;
      }
      setAuthSubmitting(true);
      const res = await registerWithEmail({
        email: trimmedEmail,
        password: authPassword,
        displayName: displayName.trim(),
        phone: phone.trim(),
        city: city || defaultCityName,
        district: district.trim(),
        shippingAddress: shippingAddress.trim(),
      });
      setAuthSubmitting(false);
      if (!res.ok && res.error) {
        setAuthError(res.error);
      }
      return;
    }

    setAuthSubmitting(true);
    const res = await signInWithEmail(trimmedEmail, authPassword);
    setAuthSubmitting(false);
    if (!res.ok && res.error) {
      setAuthError(res.error);
    }
  };

  if (!user) {
    const cityExistsInZones = shippingZones.some((z) => z.name === city);

    return (
      <section className="max-w-[780px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="border border-[#E6DFD5] dark:border-[#2C2824] bg-white dark:bg-[#181613] p-6 sm:p-10 space-y-6">
          <div className="text-center space-y-2.5">
            <User className="w-9 h-9 mx-auto text-[#8C6834] dark:text-[#C5A065]" />
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#171513] dark:text-[#F4F1EC]">
              Tu Perfil Privado AROMI DI LUSSO
            </h1>
            <p className="text-sm text-[#5C554E] dark:text-[#A9A29A] max-w-lg mx-auto leading-relaxed">
              Regístrate o inicia sesión con tu correo electrónico y clave para sincronizar tus perfumes favoritos, gestionar tus alertas push personalizadas y activar la protección 2FA en todos tus dispositivos.
            </p>
          </div>

          {/* Mode Tabs */}
          <div className="grid grid-cols-2 border border-[#D8CEC0] dark:border-[#2C2824] bg-[#FAF8F5] dark:bg-[#11100E] p-1">
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setAuthError('');
              }}
              className={`py-2.5 text-xs font-medium transition-colors cursor-pointer ${
                authMode === 'login'
                  ? 'bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210]'
                  : 'text-[#665E56] dark:text-[#A9A29A] hover:text-[#171513] dark:hover:text-white'
              }`}
            >
              Iniciar Sesión
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('register');
                setAuthError('');
              }}
              className={`py-2.5 text-xs font-medium transition-colors cursor-pointer ${
                authMode === 'register'
                  ? 'bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210]'
                  : 'text-[#665E56] dark:text-[#A9A29A] hover:text-[#171513] dark:hover:text-white'
              }`}
            >
              Crear Cuenta Nueva
            </button>
          </div>

          <form onSubmit={handleEmailAuthSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className={authMode === 'login' ? 'sm:col-span-2' : ''}>
                <label className="block text-xs text-[#665E56] dark:text-[#A9A29A] mb-1">
                  Correo electrónico
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#8C837A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    required
                    type="email"
                    autoComplete="email"
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    placeholder="tu.correo@ejemplo.com"
                    className="w-full pl-9 pr-3 py-2.5 text-sm bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                  />
                </div>
              </div>

              {authMode === 'register' && (
                <div>
                  <label className="block text-xs text-[#665E56] dark:text-[#A9A29A] mb-1">
                    Nombre completo
                  </label>
                  <input
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Ej. Camila Mendoza"
                    className="w-full px-3 py-2.5 text-sm bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                  />
                </div>
              )}

              <div className={authMode === 'login' ? 'sm:col-span-2' : ''}>
                <label className="block text-xs text-[#665E56] dark:text-[#A9A29A] mb-1">
                  Clave {authMode === 'register' ? '(mín. 6 caracteres)' : ''}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#8C837A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    required
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
                    minLength={6}
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-9 pr-10 py-2.5 text-sm bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Ocultar clave' : 'Mostrar clave'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8C837A] hover:text-[#171513] dark:hover:text-white cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {authMode === 'register' && (
                <div>
                  <label className="block text-xs text-[#665E56] dark:text-[#A9A29A] mb-1">
                    Confirmar clave
                  </label>
                  <input
                    required
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    minLength={6}
                    value={authConfirmPassword}
                    onChange={(e) => setAuthConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3 py-2.5 text-sm bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                  />
                </div>
              )}
            </div>

            {authMode === 'register' && (
              <div className="pt-3 border-t border-[#EAE3D9] dark:border-[#282420] space-y-3.5">
                <p className="text-xs font-medium text-[#5C554E] dark:text-[#B4ADA5]">
                  Datos de envío predeterminado (opcionales, editables luego)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs text-[#665E56] dark:text-[#A9A29A] mb-1">
                      Teléfono / WhatsApp
                    </label>
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="999 000 000"
                      className="w-full px-3 py-2 text-sm bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#665E56] dark:text-[#A9A29A] mb-1">
                      Ciudad / Región
                    </label>
                    <select
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                    >
                      {!cityExistsInZones && city && (
                        <option value={city}>{city}</option>
                      )}
                      {shippingZones.map((zone) => (
                        <option key={zone.id} value={zone.name}>
                          {zone.name} — Envío {formatPen(zone.shippingPen)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-[#665E56] dark:text-[#A9A29A] mb-1">
                      Distrito
                    </label>
                    <input
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      placeholder="San Isidro / Miraflores"
                      className="w-full px-3 py-2 text-sm bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#665E56] dark:text-[#A9A29A] mb-1">
                      Dirección de entrega
                    </label>
                    <input
                      value={shippingAddress}
                      onChange={(e) => setShippingAddress(e.target.value)}
                      placeholder="Av. Conquistadores 620, Dpto 401"
                      className="w-full px-3 py-2 text-sm bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                    />
                  </div>
                </div>
              </div>
            )}

            {authError && (
              <p className="text-xs text-red-600 dark:text-red-400 bg-red-50/70 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 px-3.5 py-2.5">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full py-3 text-sm font-medium bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210] hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer"
            >
              {authSubmitting
                ? authMode === 'register'
                  ? 'Creando perfil...'
                  : 'Verificando credenciales...'
                : authMode === 'register'
                  ? 'Registrarme con Correo y Clave'
                  : 'Ingresar con Correo y Clave'}
            </button>
          </form>

          <div className="relative flex items-center py-1">
            <div className="flex-1 border-t border-[#E6DFD5] dark:border-[#2C2824]" />
            <span className="px-3 text-[11px] text-[#787067] dark:text-[#9A938B]">
              o continúa también con
            </span>
            <div className="flex-1 border-t border-[#E6DFD5] dark:border-[#2C2824]" />
          </div>

          <button
            type="button"
            onClick={signInWithGoogle}
            className="w-full py-2.5 text-xs font-medium border border-[#D8CEC0] dark:border-[#342F2A] text-[#171513] dark:text-[#F4F1EC] hover:border-[#9C7640] dark:hover:border-[#C5A065] transition-colors cursor-pointer"
          >
            Continuar con Google (OAuth2)
          </button>
        </div>
      </section>
    );
  }

  const favoriteProducts = products.filter((p) => profile?.favorites?.includes(p.id));
  const preferredFamilies = profile?.pushPreferences ?? [];
  const personalizedOffers = promotions.filter(
    (p) => p.active && (p.targetFamily === 'Todas' || preferredFamilies.includes(p.targetFamily))
  );

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    await updateProfileFields({
      displayName,
      phone,
      city,
      district,
      shippingAddress,
    });
    setSavingProfile(false);
    notifyUser('Perfil actualizado', 'Tus datos se sincronizaron en todos tus dispositivos.');
  };

  const togglePushFamily = async (family: OlfactiveFamily) => {
    const exists = preferredFamilies.includes(family);
    const next = exists
      ? preferredFamilies.filter((f) => f !== family)
      : [...preferredFamilies, family];
    await updateProfileFields({ pushPreferences: next });
  };

  const handleInit2FA = async () => {
    setTwoFaMessage('');
    const res = await fetch('/api/v1/security/2fa/setup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: user.email }),
    });
    const data = await res.json();
    if (data.ok) {
      setSetup2FA(data);
    }
  };

  const handleVerify2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!setup2FA) return;
    setVerifying2FA(true);
    setTwoFaMessage('');
    const res = await fetch('/api/v1/security/2fa/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret: setup2FA.secret, token: totpInput }),
    });
    const data = await res.json();
    setVerifying2FA(false);

    if (data.verified && data.secretHash) {
      await updateProfileFields({
        twoFactorEnabled: true,
        twoFactorSecretHash: data.secretHash,
      });
      setSetup2FA(null);
      setTotpInput('');
      setTwoFaMessage('Autenticación de dos factores (2FA) activada correctamente.');
      notifyUser('Seguridad 2FA activada', 'Tu cuenta ahora cuenta con verificación TOTP de 6 dígitos.');
    } else {
      setTwoFaMessage('El código de 6 dígitos no coincide. Verifica tu app autenticadora.');
    }
  };

  const handleDisable2FA = async () => {
    await updateProfileFields({ twoFactorEnabled: false, twoFactorSecretHash: '' });
    notifyUser('2FA desactivado', 'Puedes volver a activarlo en cualquier momento.');
  };

  const usesPasswordAuth = user.providerData?.some((p) => p.providerId === 'password');
  const cityExistsInZones = shippingZones.some((z) => z.name === city);

  return (
    <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#E6DFD5] dark:border-[#26221E]">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#171513] dark:text-[#F4F1EC]">
            {profile?.displayName || user.displayName || user.email}
          </h1>
          <p className="mt-1 text-xs text-[#665E56] dark:text-[#A9A29A]">
            {user.email} · Sincronización en tiempo real activa ·{' '}
            {usesPasswordAuth ? 'Cuenta Correo y Clave' : 'Google OAuth2'}
          </p>
        </div>
        <button
          onClick={logout}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-[#D8CEC0] dark:border-[#342F2A] text-[#171513] dark:text-[#F4F1EC] hover:border-red-500 hover:text-red-600 transition-colors cursor-pointer self-start"
        >
          <LogOut className="w-3.5 h-3.5" />
          Cerrar sesión
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left: Profile & Saved Address + 2FA */}
        <div className="lg:col-span-6 space-y-8">
          <form
            onSubmit={handleSaveProfile}
            className="border border-[#E6DFD5] dark:border-[#2C2824] bg-white dark:bg-[#181613] p-6 space-y-4"
          >
            <h2 className="font-display text-2xl font-semibold text-[#171513] dark:text-[#F4F1EC]">
              Datos de Perfil y Envío Predeterminado
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs text-[#665E56] dark:text-[#A9A29A] mb-1">Nombre completo</label>
                <input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#665E56] dark:text-[#A9A29A] mb-1">Teléfono</label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="999 000 000"
                  className="w-full px-3 py-2 text-sm bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#665E56] dark:text-[#A9A29A] mb-1">
                  Ciudad / Región
                </label>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                >
                  {!cityExistsInZones && city && (
                    <option value={city}>{city}</option>
                  )}
                  {shippingZones.map((zone) => (
                    <option key={zone.id} value={zone.name}>
                      {zone.name} — {formatPen(zone.shippingPen)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#665E56] dark:text-[#A9A29A] mb-1">Distrito</label>
                <input
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  placeholder="San Isidro / Miraflores"
                  className="w-full px-3 py-2 text-sm bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#665E56] dark:text-[#A9A29A] mb-1">Dirección de entrega</label>
              <input
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                placeholder="Av. Conquistadores 620, Dpto 401"
                className="w-full px-3 py-2 text-sm bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
              />
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="px-5 py-2.5 text-xs font-medium bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210] cursor-pointer"
            >
              {savingProfile ? 'Guardando...' : 'Guardar Cambios'}
            </button>
          </form>

          {/* 2FA Security Module */}
          <div className="border border-[#E6DFD5] dark:border-[#2C2824] bg-white dark:bg-[#181613] p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#171513] dark:text-[#F4F1EC] flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-[#8C6834] dark:text-[#C5A065]" />
                  Autenticación de Dos Factores (2FA)
                </h2>
                <p className="mt-1 text-xs text-[#665E56] dark:text-[#A9A29A]">
                  Protege tus pedidos y datos privados con códigos TOTP RFC 6238 de 6 dígitos.
                </p>
              </div>
              <span className="text-xs font-medium text-[#171513] dark:text-[#F4F1EC] whitespace-nowrap">
                {profile?.twoFactorEnabled ? 'Activa' : 'Inactiva'}
              </span>
            </div>

            {profile?.twoFactorEnabled ? (
              <div className="space-y-3">
                <p className="text-xs text-[#265C3A] dark:text-[#7CD49B] flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  Tu cuenta está protegida con verificación TOTP de dos factores.
                </p>
                <button
                  onClick={handleDisable2FA}
                  className="px-4 py-2 text-xs font-medium border border-[#D8CEC0] dark:border-[#342F2A] text-[#5C554E] dark:text-[#A9A29A] hover:text-red-600 cursor-pointer"
                >
                  Desactivar 2FA
                </button>
              </div>
            ) : !setup2FA ? (
              <button
                onClick={handleInit2FA}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210] cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                Configurar 2FA (TOTP)
              </button>
            ) : (
              <form onSubmit={handleVerify2FA} className="space-y-4 pt-2 border-t border-[#EAE3D9] dark:border-[#282420]">
                <div className="p-3.5 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#E6DFD5] dark:border-[#2C2824] space-y-2 text-xs">
                  <p className="font-medium text-[#171513] dark:text-[#F4F1EC]">
                    1. Registra esta clave en Google Authenticator o Authy:
                  </p>
                  <p className="font-mono-tabular text-sm tracking-wider text-[#8C6834] dark:text-[#C5A065] break-all">
                    {setup2FA.secret}
                  </p>
                  <p className="text-[11px] text-[#787067] dark:text-[#9A938B]">
                    Códigos de respaldo: {setup2FA.recoveryCodes.join(' · ')}
                  </p>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-medium text-[#5C554E] dark:text-[#A9A29A]">
                      2. Ingresa el código TOTP de 6 dígitos
                    </label>
                    <button
                      type="button"
                      onClick={() => setTotpInput(setup2FA.currentCode)}
                      className="text-[11px] text-[#8C6834] dark:text-[#C5A065] underline cursor-pointer"
                    >
                      Autocompletar código actual ({setup2FA.currentCode})
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <input
                      required
                      value={totpInput}
                      onChange={(e) => setTotpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="123456"
                      className="flex-1 px-3 py-2 text-sm font-mono-tabular tracking-[0.25em] bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                    />
                    <button
                      type="submit"
                      disabled={verifying2FA}
                      className="px-4 py-2 text-xs font-medium bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210] cursor-pointer"
                    >
                      Verificar
                    </button>
                  </div>
                </div>
              </form>
            )}

            {twoFaMessage && <p className="text-xs text-[#8C6834] dark:text-[#C5A065]">{twoFaMessage}</p>}
          </div>
        </div>

        {/* Right: Personalized Push Preferences + Saved Favorites */}
        <div className="lg:col-span-6 space-y-8">
          <div className="border border-[#E6DFD5] dark:border-[#2C2824] bg-white dark:bg-[#181613] p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#171513] dark:text-[#F4F1EC] flex items-center gap-2">
                  <Bell className="w-5 h-5 text-[#8C6834] dark:text-[#C5A065]" />
                  Alertas Push Personalizadas
                </h2>
                <p className="mt-1 text-xs text-[#665E56] dark:text-[#A9A29A]">
                  Elige tus familias olfativas favoritas para recibir lanzamientos y cupones exclusivos.
                </p>
              </div>
              <button
                onClick={requestPushPermission}
                className="px-3.5 py-2 text-xs font-medium border border-[#D8CEC0] dark:border-[#342F2A] whitespace-nowrap cursor-pointer"
              >
                {pushPermission === 'granted' ? 'Push Activado' : 'Activar Push'}
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {variantOptions.olfactiveFamilies.map((fam) => {
                const active = preferredFamilies.includes(fam);
                return (
                  <button
                    key={fam}
                    onClick={() => togglePushFamily(fam)}
                    className={`px-3.5 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#171513] text-[#FAF8F5] border-[#171513] dark:bg-[#C5A065] dark:text-[#141210] dark:border-[#C5A065]'
                        : 'border-[#D8CEC0] dark:border-[#342F2A] text-[#5C554E] dark:text-[#A9A29A]'
                    }`}
                  >
                    {fam}
                  </button>
                );
              })}
            </div>

            <div className="pt-3 border-t border-[#EAE3D9] dark:border-[#282420] space-y-2.5">
              <p className="text-xs font-semibold text-[#171513] dark:text-[#F4F1EC]">
                Ofertas Activas para tu Perfil ({personalizedOffers.length})
              </p>
              {personalizedOffers.map((promo) => (
                <div
                  key={promo.id}
                  className="p-3.5 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#EAE3D9] dark:border-[#282420] flex items-start justify-between gap-4"
                >
                  <div>
                    <p className="text-xs font-semibold text-[#171513] dark:text-[#F4F1EC]">{promo.title}</p>
                    <p className="mt-0.5 text-xs text-[#665E56] dark:text-[#A9A29A]">{promo.message}</p>
                  </div>
                  <span className="font-mono-tabular text-xs font-semibold text-[#8C6834] dark:text-[#C5A065] whitespace-nowrap">
                    {promo.discountCode}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Saved Favorite Perfumes */}
          <div className="border border-[#E6DFD5] dark:border-[#2C2824] bg-white dark:bg-[#181613] p-6 space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#171513] dark:text-[#F4F1EC] flex items-center gap-2">
              <Heart className="w-5 h-5 text-[#8C6834] dark:text-[#C5A065]" />
              Perfumes Favoritos ({favoriteProducts.length})
            </h2>

            {favoriteProducts.length === 0 ? (
              <p className="text-xs text-[#665E56] dark:text-[#A9A29A]">
                Marca con el corazón tus fragancias preferidas en el catálogo para acceder a ellas rápidamente desde cualquier dispositivo.
              </p>
            ) : (
              <div className="divide-y divide-[#EAE3D9] dark:divide-[#282420]">
                {favoriteProducts.map((p) => {
                  const effectivePrice = getEffectivePricePen(p.pricePen, p.promoPricePen);
                  const discountPct = getPromoDiscountPercent(p.pricePen, p.promoPricePen);
                  return (
                    <div key={p.id} className="py-3.5 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={p.imageUrl}
                          alt={p.name}
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 object-cover shrink-0 bg-[#EFE9DF]"
                        />
                        <div className="min-w-0">
                          <p className="font-display text-lg font-semibold text-[#171513] dark:text-[#F4F1EC] truncate">
                            {p.name}
                          </p>
                          <p className="font-mono-tabular text-xs text-[#665E56] dark:text-[#A9A29A]">
                            {formatPen(effectivePrice)}
                            {discountPct > 0 && (
                              <span className="ml-1.5 text-[#8C6834] dark:text-[#C5A065]">
                                (-{discountPct}%)
                              </span>
                            )}{' '}
                            · {p.productType || 'Perfume'} · {p.volumeMl} ml
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => addToCart(p, 1, getDefaultVariant(p))}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210] cursor-pointer"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          Añadir
                        </button>
                        <button
                          onClick={() => toggleFavorite(p.id)}
                          className="px-2.5 py-1.5 text-xs text-[#787067] hover:text-red-600 cursor-pointer"
                        >
                          Quitar
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
