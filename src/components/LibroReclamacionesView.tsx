import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  FileDown,
  Mail,
  Printer,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type {
  ComplaintAssetType,
  ComplaintDocType,
  ComplaintKind,
  ComplaintRecord,
} from '../types';
import {
  addBusinessDaysPe,
  COMPANY_LEGAL_INFO,
  formatDateOnlyPe,
} from '../utils/complaints';
import { formatPen } from '../utils/commerce';
import { exportComplaintSheetPdf } from '../utils/pdfReports';

/**
 * Emblema visual estándar del Libro de Reclamaciones (Reglamento Indecopi — Perú)
 */
export const IndecopiBookEmblem: React.FC<{ className?: string }> = ({ className = 'w-14 h-10' }) => (
  <svg
    viewBox="0 0 120 84"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect x="2" y="2" width="116" height="80" rx="6" fill="#0B3B75" stroke="#C5A065" strokeWidth="2.5" />
    {/* Open book pages */}
    <path
      d="M22 24C34 20 48 21 58 27V62C48 56 34 55 22 59V24Z"
      fill="#FFFFFF"
      stroke="#0B3B75"
      strokeWidth="1.5"
    />
    <path
      d="M98 24C86 20 72 21 62 27V62C72 56 86 55 98 59V24Z"
      fill="#F4F1EC"
      stroke="#0B3B75"
      strokeWidth="1.5"
    />
    {/* Spine */}
    <path d="M60 27V63" stroke="#C5A065" strokeWidth="2.5" strokeLinecap="round" />
    {/* Page lines left */}
    <path d="M29 33H51M29 40H51M29 47H48" stroke="#0B3B75" strokeWidth="2" strokeLinecap="round" opacity="0.65" />
    {/* Page lines right */}
    <path d="M69 33H91M69 40H91M69 47H87" stroke="#0B3B75" strokeWidth="2" strokeLinecap="round" opacity="0.65" />
    {/* Indecopi top label bar */}
    <rect x="16" y="7" width="88" height="10" rx="2" fill="#C5A065" />
    <text
      x="60"
      y="14.5"
      textAnchor="middle"
      fill="#141210"
      fontSize="7"
      fontWeight="700"
      fontFamily="sans-serif"
      letterSpacing="0.8"
    >
      INDECOPI · PERÚ
    </text>
    {/* Bottom ribbon */}
    <text
      x="60"
      y="74"
      textAnchor="middle"
      fill="#FFFFFF"
      fontSize="6.5"
      fontWeight="700"
      fontFamily="sans-serif"
      letterSpacing="0.7"
    >
      LIBRO DE RECLAMACIONES
    </text>
  </svg>
);

export const LibroReclamacionesView: React.FC = () => {
  const { profile, submitComplaint, setActiveSection } = useApp();

  const today = useMemo(() => new Date(), []);
  const todayLabel = useMemo(() => formatDateOnlyPe(today), [today]);
  const estimatedDeadlineLabel = useMemo(
    () => formatDateOnlyPe(addBusinessDaysPe(today, COMPANY_LEGAL_INFO.responseWindowBusinessDays)),
    [today]
  );

  // 1. Identificación del consumidor
  const [consumerFullName, setConsumerFullName] = useState('');
  const [consumerAddress, setConsumerAddress] = useState('');
  const [docType, setDocType] = useState<ComplaintDocType>('DNI');
  const [docNumber, setDocNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');

  // Menor de edad / Padre, madre o apoderado
  const [isMinor, setIsMinor] = useState(false);
  const [guardianFullName, setGuardianFullName] = useState('');
  const [guardianDocType, setGuardianDocType] = useState<ComplaintDocType>('DNI');
  const [guardianDocNumber, setGuardianDocNumber] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [guardianEmail, setGuardianEmail] = useState('');

  // 2. Identificación del bien contratado (PRODUCTO seleccionado por defecto)
  const [assetType, setAssetType] = useState<ComplaintAssetType>('PRODUCTO');
  const [claimedAmountPen, setClaimedAmountPen] = useState('');
  const [assetDescription, setAssetDescription] = useState('');

  // 3. Detalle de la reclamación
  const [complaintKind, setComplaintKind] = useState<ComplaintKind>('RECLAMO');
  const [detail, setDetail] = useState('');
  const [consumerRequest, setConsumerRequest] = useState('');

  // Submission state
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [submittedRecord, setSubmittedRecord] = useState<ComplaintRecord | null>(null);
  const [emailConfirmationNote, setEmailConfirmationNote] = useState('');

  // Pre-fill gently if user happens to be signed in (never mandatory!)
  useEffect(() => {
    if (!profile) return;
    setConsumerFullName((prev) => prev || profile.displayName || '');
    setEmail((prev) => prev || profile.email || '');
    setPhone((prev) => prev || profile.phone || '');
    const fullAddr = [profile.shippingAddress, profile.district, profile.city]
      .filter(Boolean)
      .join(', ');
    if (fullAddr) {
      setConsumerAddress((prev) => prev || fullAddr);
    }
  }, [profile]);

  const handleResetForm = () => {
    setSubmittedRecord(null);
    setEmailConfirmationNote('');
    setFormError('');
    setDocNumber('');
    setIsMinor(false);
    setGuardianFullName('');
    setGuardianDocNumber('');
    setGuardianPhone('');
    setGuardianEmail('');
    setAssetType('PRODUCTO');
    setClaimedAmountPen('');
    setAssetDescription('');
    setComplaintKind('RECLAMO');
    setDetail('');
    setConsumerRequest('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);

    const parsedAmount = claimedAmountPen.trim() ? Number(claimedAmountPen) : undefined;

    const result = await submitComplaint({
      consumerFullName,
      consumerAddress,
      docType,
      docNumber,
      phone,
      email,
      isMinor,
      guardianFullName: isMinor ? guardianFullName : undefined,
      guardianDocType: isMinor ? guardianDocType : undefined,
      guardianDocNumber: isMinor ? guardianDocNumber : undefined,
      guardianPhone: isMinor ? guardianPhone : undefined,
      guardianEmail: isMinor ? guardianEmail : undefined,
      assetType,
      claimedAmountPen: parsedAmount && !Number.isNaN(parsedAmount) && parsedAmount > 0 ? parsedAmount : undefined,
      assetDescription,
      complaintKind,
      detail,
      consumerRequest,
    });

    setSubmitting(false);

    if (!result.ok || !result.complaint) {
      setFormError(result.error || 'No se pudo registrar la hoja de reclamación.');
      return;
    }

    setSubmittedRecord(result.complaint);
    setEmailConfirmationNote(
      result.emailNote ||
        `Se remitió una copia automática de su constancia al correo ${result.complaint.email}.`
    );
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <section className="max-w-[980px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Back navigation (hidden on print) */}
      <div className="no-print flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => setActiveSection('catalogo')}
          className="inline-flex items-center gap-2 text-xs font-medium text-[#665E56] dark:text-[#A9A29A] hover:text-[#171513] dark:hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Volver al catálogo
        </button>
        <span className="text-xs text-[#787067] dark:text-[#9A938B]">
          Acceso libre · No requiere iniciar sesión
        </span>
      </div>

      {/* AVISO OFICIAL DEL LIBRO DE RECLAMACIONES (INDECOPI PERÚ) */}
      <div className="border-2 border-[#0B3B75] dark:border-[#C5A065] bg-white dark:bg-[#181613] overflow-hidden">
        <div className="bg-[#0B3B75] dark:bg-[#1E1A15] text-white px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#C5A065]/40">
          <div className="flex items-center gap-4">
            <IndecopiBookEmblem className="w-20 h-14 shrink-0" />
            <div>
              <p className="text-[11px] uppercase tracking-[0.16em] text-[#E6C992] font-semibold">
                Aviso Oficial · Reglamento Indecopi (D.S. N° 011-2011-PCM)
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-wide text-white">
                Libro de Reclamaciones Virtual
              </h1>
            </div>
          </div>

          <div className="text-left sm:text-right text-xs space-y-0.5 shrink-0">
            <p className="text-[#E6C992] font-medium">HOJA DE RECLAMACIÓN</p>
            <p className="font-mono-tabular text-base font-semibold text-white">
              {submittedRecord ? `N° ${submittedRecord.complaintCode}` : `N° ${today.getFullYear()}-XXXXXX`}
            </p>
            <p className="text-[11px] text-white/80 font-mono-tabular">
              Fecha: {submittedRecord ? formatDateOnlyPe(submittedRecord.registeredDateIso) : todayLabel}
            </p>
          </div>
        </div>

        {/* Datos obligatorios del proveedor */}
        <div className="p-6 bg-[#FAF8F5] dark:bg-[#13110F] border-b border-[#E6DFD5] dark:border-[#2C2824]">
          <p className="text-xs text-[#4A443E] dark:text-[#CFC8BE] leading-relaxed mb-4">
            Conforme a lo establecido en el Código de Protección y Defensa del Consumidor (Ley N° 29571), este
            establecimiento cuenta con un <strong>Libro de Reclamaciones Virtual</strong> a su disposición. Solicite
            su registro y conserve su constancia.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs border-t border-[#E6DFD5] dark:border-[#2C2824] pt-4">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-[#787067] dark:text-[#9A938B]">
                Razón Social / Proveedor
              </p>
              <p className="mt-0.5 font-semibold text-[#171513] dark:text-[#F4F1EC]">
                {COMPANY_LEGAL_INFO.razonSocial}
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-[#787067] dark:text-[#9A938B]">
                RUC
              </p>
              <p className="mt-0.5 font-mono-tabular font-semibold text-[#171513] dark:text-[#F4F1EC]">
                {COMPANY_LEGAL_INFO.ruc}
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-[#787067] dark:text-[#9A938B]">
                Dirección Fiscal / Comercial
              </p>
              <p className="mt-0.5 font-semibold text-[#171513] dark:text-[#F4F1EC]">
                {COMPANY_LEGAL_INFO.address}
              </p>
            </div>
          </div>
        </div>

        {/* VISTA POST-ENVÍO: CONSTANCIA OFICIAL IMPRIMIBLE Y DESCARGABLE */}
        {submittedRecord ? (
          <div className="p-6 sm:p-8 space-y-6">
            <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-800 p-5 flex flex-col sm:flex-row sm:items-start gap-4">
              <CheckCircle2 className="w-6 h-6 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-1.5 text-xs">
                <p className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">
                  Hoja de Reclamación N° {submittedRecord.complaintCode} registrada correctamente
                </p>
                <p className="text-emerald-800 dark:text-emerald-300 leading-relaxed flex items-start gap-1.5">
                  <Mail className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Se ha remitido copia automática al correo{' '}
                    <strong className="font-mono-tabular">{submittedRecord.email}</strong>.{' '}
                    {emailConfirmationNote}
                  </span>
                </p>
                {submittedRecord.receiptEmailRef && (
                  <p className="font-mono-tabular text-[11px] text-emerald-700 dark:text-emerald-400">
                    Referencia de constancia: {submittedRecord.receiptEmailRef}
                  </p>
                )}
              </div>
            </div>

            {/* Key Dates & Status Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3.5 border border-[#E6DFD5] dark:border-[#2C2824] bg-[#FAF8F5] dark:bg-[#11100E]">
                <p className="text-[11px] text-[#787067] dark:text-[#9A938B]">Código Correlativo</p>
                <p className="mt-1 font-mono-tabular text-sm font-semibold text-[#171513] dark:text-[#F4F1EC]">
                  {submittedRecord.complaintCode}
                </p>
              </div>
              <div className="p-3.5 border border-[#E6DFD5] dark:border-[#2C2824] bg-[#FAF8F5] dark:bg-[#11100E]">
                <p className="text-[11px] text-[#787067] dark:text-[#9A938B]">Fecha de Registro</p>
                <p className="mt-1 font-mono-tabular text-sm font-semibold text-[#171513] dark:text-[#F4F1EC]">
                  {formatDateOnlyPe(submittedRecord.registeredDateIso)}
                </p>
              </div>
              <div className="p-3.5 border border-[#E6DFD5] dark:border-[#2C2824] bg-[#FAF8F5] dark:bg-[#11100E]">
                <p className="text-[11px] text-[#787067] dark:text-[#9A938B]">Plazo Máx. (15 días hábiles)</p>
                <p className="mt-1 font-mono-tabular text-sm font-semibold text-[#8C6834] dark:text-[#C5A065]">
                  {formatDateOnlyPe(submittedRecord.deadlineDateIso)}
                </p>
              </div>
              <div className="p-3.5 border border-[#E6DFD5] dark:border-[#2C2824] bg-[#FAF8F5] dark:bg-[#11100E]">
                <p className="text-[11px] text-[#787067] dark:text-[#9A938B]">Estado de Atención</p>
                <p className="mt-1 font-semibold text-amber-800 dark:text-amber-300">
                  {submittedRecord.status}
                </p>
              </div>
            </div>

            {/* Structured Printable Summary */}
            <div className="space-y-4 text-xs border border-[#E6DFD5] dark:border-[#2C2824] p-5">
              <div>
                <h2 className="font-semibold uppercase tracking-wider text-[#8C6834] dark:text-[#C5A065] pb-1.5 border-b border-[#EAE3D9] dark:border-[#282420]">
                  1. Identificación del Consumidor
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-3">
                  <p>
                    <span className="text-[#787067] dark:text-[#9A938B]">Nombres y Apellidos:</span>{' '}
                    <strong>{submittedRecord.consumerFullName}</strong>
                  </p>
                  <p>
                    <span className="text-[#787067] dark:text-[#9A938B]">Documento:</span>{' '}
                    <strong className="font-mono-tabular">
                      {submittedRecord.docType} {submittedRecord.docNumber}
                    </strong>
                  </p>
                  <p>
                    <span className="text-[#787067] dark:text-[#9A938B]">Domicilio:</span>{' '}
                    <strong>{submittedRecord.consumerAddress}</strong>
                  </p>
                  <p>
                    <span className="text-[#787067] dark:text-[#9A938B]">Teléfono / Correo:</span>{' '}
                    <strong className="font-mono-tabular">
                      {submittedRecord.phone} · {submittedRecord.email}
                    </strong>
                  </p>
                </div>
                {submittedRecord.isMinor && (
                  <div className="mt-3 p-3 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#E6DFD5] dark:border-[#2C2824]">
                    <p className="font-semibold text-[#171513] dark:text-[#F4F1EC] mb-1">
                      Datos del Padre, Madre o Apoderado (Consumidor menor de edad)
                    </p>
                    <p>
                      {submittedRecord.guardianFullName} · {submittedRecord.guardianDocType}{' '}
                      <span className="font-mono-tabular">{submittedRecord.guardianDocNumber}</span>
                      {submittedRecord.guardianPhone ? ` · Tel: ${submittedRecord.guardianPhone}` : ''}
                      {submittedRecord.guardianEmail ? ` · ${submittedRecord.guardianEmail}` : ''}
                    </p>
                  </div>
                )}
              </div>

              <div>
                <h2 className="font-semibold uppercase tracking-wider text-[#8C6834] dark:text-[#C5A065] pb-1.5 border-b border-[#EAE3D9] dark:border-[#282420]">
                  2. Identificación del Bien Contratado
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-3">
                  <p>
                    <span className="text-[#787067] dark:text-[#9A938B]">Tipo:</span>{' '}
                    <strong>{submittedRecord.assetType}</strong>
                  </p>
                  <p>
                    <span className="text-[#787067] dark:text-[#9A938B]">Monto reclamado:</span>{' '}
                    <strong className="font-mono-tabular">
                      {submittedRecord.claimedAmountPen && submittedRecord.claimedAmountPen > 0
                        ? formatPen(submittedRecord.claimedAmountPen)
                        : 'No especificado'}
                    </strong>
                  </p>
                  <p className="sm:col-span-2">
                    <span className="text-[#787067] dark:text-[#9A938B]">Descripción:</span>{' '}
                    {submittedRecord.assetDescription}
                  </p>
                </div>
              </div>

              <div>
                <h2 className="font-semibold uppercase tracking-wider text-[#8C6834] dark:text-[#C5A065] pb-1.5 border-b border-[#EAE3D9] dark:border-[#282420]">
                  3. Detalle de la Reclamación y Pedido del Consumidor
                </h2>
                <div className="space-y-2 pt-3">
                  <p>
                    <span className="text-[#787067] dark:text-[#9A938B]">Tipo de registro:</span>{' '}
                    <strong>{submittedRecord.complaintKind}</strong>
                  </p>
                  <div>
                    <p className="text-[#787067] dark:text-[#9A938B]">Detalle de los hechos:</p>
                    <p className="mt-1 whitespace-pre-wrap text-[#171513] dark:text-[#F4F1EC]">
                      {submittedRecord.detail}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#787067] dark:text-[#9A938B]">Pedido del consumidor:</p>
                    <p className="mt-1 whitespace-pre-wrap text-[#171513] dark:text-[#F4F1EC]">
                      {submittedRecord.consumerRequest}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Download / Print Actions */}
            <div className="no-print flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => exportComplaintSheetPdf(submittedRecord)}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210] hover:opacity-90 cursor-pointer"
              >
                <FileDown className="w-4 h-4" />
                Descargar Constancia PDF
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold border border-[#171513] dark:border-[#C5A065] text-[#171513] dark:text-[#C5A065] hover:bg-[#FAF8F5] dark:hover:bg-[#221F1B] cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                Imprimir Constancia
              </button>
              <button
                type="button"
                onClick={handleResetForm}
                className="px-4 py-2.5 text-xs font-medium border border-[#D8CEC0] dark:border-[#342F2A] text-[#5C554E] dark:text-[#A9A29A] cursor-pointer"
              >
                Registrar nueva hoja
              </button>
            </div>
          </div>
        ) : (
          /* FORMULARIO WEB DEL LIBRO DE RECLAMACIONES VIRTUAL */
          <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-8">
            {/* Auto-populated system metadata */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#EAE3D9] dark:border-[#282420]">
                <p className="text-[11px] text-[#787067] dark:text-[#9A938B]">Código Correlativo</p>
                <p className="mt-1 font-mono-tabular font-semibold text-[#171513] dark:text-[#F4F1EC]">
                  Automático ({today.getFullYear()}-000001)
                </p>
              </div>
              <div className="p-3 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#EAE3D9] dark:border-[#282420]">
                <p className="text-[11px] text-[#787067] dark:text-[#9A938B]">Fecha del Sistema</p>
                <p className="mt-1 font-mono-tabular font-semibold text-[#171513] dark:text-[#F4F1EC]">
                  {todayLabel}
                </p>
              </div>
              <div className="p-3 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#EAE3D9] dark:border-[#282420]">
                <p className="text-[11px] text-[#787067] dark:text-[#9A938B]">Plazo Máx. de Respuesta</p>
                <p className="mt-1 font-mono-tabular font-semibold text-[#8C6834] dark:text-[#C5A065]">
                  {estimatedDeadlineLabel} (15 d. háb.)
                </p>
              </div>
              <div className="p-3 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#EAE3D9] dark:border-[#282420]">
                <p className="text-[11px] text-[#787067] dark:text-[#9A938B]">Estado de Atención</p>
                <p className="mt-1 font-semibold text-amber-800 dark:text-amber-300">PENDIENTE</p>
              </div>
            </div>

            {formError && (
              <div
                role="alert"
                className="p-4 border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-xs text-red-800 dark:text-red-300"
              >
                {formError}
              </div>
            )}

            {/* 1. IDENTIFICACIÓN DEL CONSUMIDOR */}
            <fieldset className="space-y-4">
              <legend className="w-full pb-2 border-b border-[#EAE3D9] dark:border-[#282420] font-display text-xl font-semibold text-[#171513] dark:text-[#F4F1EC]">
                1. Identificación del Consumidor Reclamante
              </legend>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="md:col-span-2">
                  <label htmlFor="lr-fullname" className="block mb-1.5 font-medium text-[#5C554E] dark:text-[#B4ADA5]">
                    Nombres y apellidos completos <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="lr-fullname"
                    required
                    minLength={2}
                    maxLength={160}
                    value={consumerFullName}
                    onChange={(e) => setConsumerFullName(e.target.value)}
                    placeholder="Ej. María Fernanda Quispe Torres"
                    className="w-full px-3.5 py-2.5 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824] text-[#171513] dark:text-[#F4F1EC]"
                  />
                </div>

                <div className="md:col-span-2">
                  <label htmlFor="lr-address" className="block mb-1.5 font-medium text-[#5C554E] dark:text-[#B4ADA5]">
                    Domicilio <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="lr-address"
                    required
                    minLength={5}
                    maxLength={260}
                    value={consumerAddress}
                    onChange={(e) => setConsumerAddress(e.target.value)}
                    placeholder="Ej. Av. Larco 450, Dpto. 302, Miraflores, Lima"
                    className="w-full px-3.5 py-2.5 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824] text-[#171513] dark:text-[#F4F1EC]"
                  />
                </div>

                <div>
                  <label htmlFor="lr-doctype" className="block mb-1.5 font-medium text-[#5C554E] dark:text-[#B4ADA5]">
                    Tipo de documento <span className="text-red-600">*</span>
                  </label>
                  <select
                    id="lr-doctype"
                    value={docType}
                    onChange={(e) => setDocType(e.target.value as ComplaintDocType)}
                    className="w-full px-3.5 py-2.5 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824] text-[#171513] dark:text-[#F4F1EC]"
                  >
                    <option value="DNI">DNI</option>
                    <option value="CE">CE (Carné de Extranjería)</option>
                    <option value="Pasaporte">Pasaporte</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="lr-docnum" className="block mb-1.5 font-medium text-[#5C554E] dark:text-[#B4ADA5]">
                    Número de documento <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="lr-docnum"
                    required
                    minLength={6}
                    maxLength={24}
                    value={docNumber}
                    onChange={(e) => setDocNumber(e.target.value)}
                    placeholder={docType === 'DNI' ? '8 dígitos' : 'Número de documento'}
                    className="w-full px-3.5 py-2.5 font-mono-tabular bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824] text-[#171513] dark:text-[#F4F1EC]"
                  />
                </div>

                <div>
                  <label htmlFor="lr-phone" className="block mb-1.5 font-medium text-[#5C554E] dark:text-[#B4ADA5]">
                    Teléfono <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="lr-phone"
                    required
                    type="tel"
                    minLength={6}
                    maxLength={30}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Ej. 987 654 321"
                    className="w-full px-3.5 py-2.5 font-mono-tabular bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824] text-[#171513] dark:text-[#F4F1EC]"
                  />
                </div>

                <div>
                  <label htmlFor="lr-email" className="block mb-1.5 font-medium text-[#5C554E] dark:text-[#B4ADA5]">
                    Correo electrónico (recibirá constancia automática) <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="lr-email"
                    required
                    type="email"
                    maxLength={160}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ejemplo@correo.com"
                    className="w-full px-3.5 py-2.5 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824] text-[#171513] dark:text-[#F4F1EC]"
                  />
                </div>
              </div>

              {/* Casilla / sección desplegable para datos del padre, madre o apoderado (menor de edad) */}
              <div className="border border-[#E6DFD5] dark:border-[#2C2824] bg-[#FAF8F5] dark:bg-[#11100E] p-4 space-y-4">
                <label className="flex items-start gap-3 cursor-pointer text-xs">
                  <input
                    type="checkbox"
                    checked={isMinor}
                    onChange={(e) => setIsMinor(e.target.checked)}
                    className="mt-0.5 accent-[#171513] dark:accent-[#C5A065] w-4 h-4 shrink-0"
                  />
                  <span>
                    <strong className="text-[#171513] dark:text-[#F4F1EC] inline-flex items-center gap-1.5">
                      <UserCheck className="w-3.5 h-3.5 text-[#8C6834] dark:text-[#C5A065]" />
                      El consumidor es menor de edad (habilitar datos del padre, madre o apoderado)
                    </strong>
                    <span className="block mt-0.5 text-[#665E56] dark:text-[#A9A29A]">
                      Marca esta casilla únicamente si el reclamante tiene menos de 18 años.
                    </span>
                  </span>
                </label>

                {isMinor && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-3 border-t border-[#E6DFD5] dark:border-[#2C2824] text-xs">
                    <div className="md:col-span-2">
                      <label className="block mb-1 font-medium text-[#5C554E] dark:text-[#B4ADA5]">
                        Nombres y apellidos del padre, madre o apoderado <span className="text-red-600">*</span>
                      </label>
                      <input
                        required={isMinor}
                        minLength={2}
                        maxLength={160}
                        value={guardianFullName}
                        onChange={(e) => setGuardianFullName(e.target.value)}
                        placeholder="Nombres y apellidos completos del representante"
                        className="w-full px-3.5 py-2 bg-white dark:bg-[#181613] border border-[#D8CEC0] dark:border-[#2C2824]"
                      />
                    </div>
                    <div>
                      <label className="block mb-1 font-medium text-[#5C554E] dark:text-[#B4ADA5]">
                        Tipo de documento del representante <span className="text-red-600">*</span>
                      </label>
                      <select
                        value={guardianDocType}
                        onChange={(e) => setGuardianDocType(e.target.value as ComplaintDocType)}
                        className="w-full px-3.5 py-2 bg-white dark:bg-[#181613] border border-[#D8CEC0] dark:border-[#2C2824]"
                      >
                        <option value="DNI">DNI</option>
                        <option value="CE">CE (Carné de Extranjería)</option>
                        <option value="Pasaporte">Pasaporte</option>
                      </select>
                    </div>
                    <div>
                      <label className="block mb-1 font-medium text-[#5C554E] dark:text-[#B4ADA5]">
                        Número de documento del representante <span className="text-red-600">*</span>
                      </label>
                      <input
                        required={isMinor}
                        minLength={6}
                        maxLength={24}
                        value={guardianDocNumber}
                        onChange={(e) => setGuardianDocNumber(e.target.value)}
                        placeholder="Número de documento"
                        className="w-full px-3.5 py-2 font-mono-tabular bg-white dark:bg-[#181613] border border-[#D8CEC0] dark:border-[#2C2824]"
                      />
                    </div>
                    <div>
                      <label className="block mb-1 font-medium text-[#5C554E] dark:text-[#B4ADA5]">
                        Teléfono del padre / madre (opcional)
                      </label>
                      <input
                        type="tel"
                        maxLength={30}
                        value={guardianPhone}
                        onChange={(e) => setGuardianPhone(e.target.value)}
                        placeholder="Teléfono de contacto"
                        className="w-full px-3.5 py-2 font-mono-tabular bg-white dark:bg-[#181613] border border-[#D8CEC0] dark:border-[#2C2824]"
                      />
                    </div>
                    <div>
                      <label className="block mb-1 font-medium text-[#5C554E] dark:text-[#B4ADA5]">
                        Correo del padre / madre (opcional)
                      </label>
                      <input
                        type="email"
                        maxLength={160}
                        value={guardianEmail}
                        onChange={(e) => setGuardianEmail(e.target.value)}
                        placeholder="correo@ejemplo.com"
                        className="w-full px-3.5 py-2 bg-white dark:bg-[#181613] border border-[#D8CEC0] dark:border-[#2C2824]"
                      />
                    </div>
                  </div>
                )}
              </div>
            </fieldset>

            {/* 2. IDENTIFICACIÓN DEL BIEN CONTRATADO */}
            <fieldset className="space-y-4">
              <legend className="w-full pb-2 border-b border-[#EAE3D9] dark:border-[#282420] font-display text-xl font-semibold text-[#171513] dark:text-[#F4F1EC]">
                2. Identificación del Bien Contratado
              </legend>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="block mb-1.5 font-medium text-[#5C554E] dark:text-[#B4ADA5]">
                    Tipo de bien <span className="text-red-600">*</span>
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    {(['PRODUCTO', 'SERVICIO'] as ComplaintAssetType[]).map((type) => (
                      <label
                        key={type}
                        className={`flex items-center justify-center gap-2 px-4 py-2.5 border text-xs font-semibold cursor-pointer transition-colors ${
                          assetType === type
                            ? 'bg-[#171513] text-[#FAF8F5] border-[#171513] dark:bg-[#C5A065] dark:text-[#141210] dark:border-[#C5A065]'
                            : 'bg-[#FAF8F5] dark:bg-[#11100E] border-[#D8CEC0] dark:border-[#2C2824] text-[#5C554E] dark:text-[#A9A29A]'
                        }`}
                      >
                        <input
                          type="radio"
                          name="assetType"
                          value={type}
                          checked={assetType === type}
                          onChange={() => setAssetType(type)}
                          className="sr-only"
                        />
                        {type}
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <label htmlFor="lr-amount" className="block mb-1.5 font-medium text-[#5C554E] dark:text-[#B4ADA5]">
                    Monto reclamado en Soles S/ (opcional)
                  </label>
                  <input
                    id="lr-amount"
                    type="number"
                    min={0}
                    max={1000000}
                    step="0.01"
                    value={claimedAmountPen}
                    onChange={(e) => setClaimedAmountPen(e.target.value)}
                    placeholder="Ej. 169.00"
                    className="w-full px-3.5 py-2.5 font-mono-tabular bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824] text-[#171513] dark:text-[#F4F1EC]"
                  />
                </div>

                <div className="md:col-span-2">
                  <label htmlFor="lr-asset-desc" className="block mb-1.5 font-medium text-[#5C554E] dark:text-[#B4ADA5]">
                    Descripción del producto o servicio (puede incluir número de pedido) <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="lr-asset-desc"
                    required
                    minLength={3}
                    maxLength={600}
                    value={assetDescription}
                    onChange={(e) => setAssetDescription(e.target.value)}
                    placeholder="Ej. Pedido ADL-2026-0041 — Perfume Noir Ambre 100ml Extrait de Parfum"
                    className="w-full px-3.5 py-2.5 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824] text-[#171513] dark:text-[#F4F1EC]"
                  />
                </div>
              </div>
            </fieldset>

            {/* 3. DETALLE DE LA RECLAMACIÓN */}
            <fieldset className="space-y-4">
              <legend className="w-full pb-2 border-b border-[#EAE3D9] dark:border-[#282420] font-display text-xl font-semibold text-[#171513] dark:text-[#F4F1EC]">
                3. Detalle de la Reclamación y Pedido del Consumidor
              </legend>

              {/* Selector Reclamo vs Queja con leyenda oficial */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <label
                  className={`p-4 border cursor-pointer transition-colors ${
                    complaintKind === 'RECLAMO'
                      ? 'border-[#171513] dark:border-[#C5A065] bg-[#FAF8F5] dark:bg-[#221F1B]'
                      : 'border-[#E6DFD5] dark:border-[#2C2824] bg-white dark:bg-[#141210]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <input
                      type="radio"
                      name="complaintKind"
                      value="RECLAMO"
                      checked={complaintKind === 'RECLAMO'}
                      onChange={() => setComplaintKind('RECLAMO')}
                      className="accent-[#171513] dark:accent-[#C5A065]"
                    />
                    <span className="font-semibold text-sm text-[#171513] dark:text-[#F4F1EC]">
                      RECLAMO
                    </span>
                  </div>
                  <p className="mt-1.5 pl-6 text-[#5C554E] dark:text-[#A9A29A] leading-relaxed">
                    Disconformidad relacionada directamente con los productos o servicios adquiridos.
                  </p>
                </label>

                <label
                  className={`p-4 border cursor-pointer transition-colors ${
                    complaintKind === 'QUEJA'
                      ? 'border-[#171513] dark:border-[#C5A065] bg-[#FAF8F5] dark:bg-[#221F1B]'
                      : 'border-[#E6DFD5] dark:border-[#2C2824] bg-white dark:bg-[#141210]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <input
                      type="radio"
                      name="complaintKind"
                      value="QUEJA"
                      checked={complaintKind === 'QUEJA'}
                      onChange={() => setComplaintKind('QUEJA')}
                      className="accent-[#171513] dark:accent-[#C5A065]"
                    />
                    <span className="font-semibold text-sm text-[#171513] dark:text-[#F4F1EC]">
                      QUEJA
                    </span>
                  </div>
                  <p className="mt-1.5 pl-6 text-[#5C554E] dark:text-[#A9A29A] leading-relaxed">
                    Disconformidad no relacionada a los productos o servicios; o malestar o descontento respecto a la
                    atención al público.
                  </p>
                </label>
              </div>

              <div className="space-y-4 text-xs">
                <div>
                  <label htmlFor="lr-detail" className="block mb-1.5 font-medium text-[#5C554E] dark:text-[#B4ADA5]">
                    Detalle de los hechos <span className="text-red-600">*</span>
                  </label>
                  <textarea
                    id="lr-detail"
                    required
                    rows={5}
                    minLength={10}
                    maxLength={2500}
                    value={detail}
                    onChange={(e) => setDetail(e.target.value)}
                    placeholder="Describa con claridad lo sucedido, fechas, referencias del pedido o atención recibida..."
                    className="w-full px-3.5 py-2.5 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824] text-[#171513] dark:text-[#F4F1EC]"
                  />
                </div>

                <div>
                  <label htmlFor="lr-request" className="block mb-1.5 font-medium text-[#5C554E] dark:text-[#B4ADA5]">
                    Pedido del consumidor <span className="text-red-600">*</span>
                  </label>
                  <textarea
                    id="lr-request"
                    required
                    rows={3}
                    minLength={5}
                    maxLength={1200}
                    value={consumerRequest}
                    onChange={(e) => setConsumerRequest(e.target.value)}
                    placeholder="Indique la solución concreta que solicita (cambio de producto, devolución, aclaración, etc.)..."
                    className="w-full px-3.5 py-2.5 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824] text-[#171513] dark:text-[#F4F1EC]"
                  />
                </div>
              </div>
            </fieldset>

            {/* Legal note & frictionless submit (zero marketing gates, zero mandatory file uploads) */}
            <div className="border-t border-[#EAE3D9] dark:border-[#282420] pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-2.5 text-[11px] text-[#665E56] dark:text-[#A9A29A] max-w-xl leading-relaxed">
                <ShieldCheck className="w-4 h-4 text-[#8C6834] dark:text-[#C5A065] shrink-0 mt-0.5" />
                <p>
                  La formulación del reclamo no impide acudir a otras vías de solución de controversias ni es requisito
                  previo para interponer una denuncia ante el INDECOPI. El proveedor dará respuesta en un plazo máximo
                  de quince (15) días hábiles. Al enviar, recibirá copia inmediata en su correo y podrá descargarla o
                  imprimirla en pantalla.
                </p>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="px-7 py-3 text-xs font-semibold tracking-wide uppercase bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210] hover:opacity-90 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {submitting ? 'Registrando hoja...' : 'Enviar Hoja de Reclamación'}
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
};
