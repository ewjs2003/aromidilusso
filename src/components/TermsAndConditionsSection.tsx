import React, { useEffect, useRef, useState } from 'react';
import { ChevronRight, FileText, X } from 'lucide-react';
import { LEGAL_DOCUMENTS, type LegalDocument } from '../data/legalDocuments';

const URL_REGEX = /(https:\/\/[^\s]+)/g;

function renderParagraphWithLinks(text: string): React.ReactNode {
  const parts = text.split(URL_REGEX);
  return parts.map((part, index) => {
    if (part.startsWith('https://')) {
      return (
        <a
          key={index}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#8C6834] dark:text-[#C5A065] underline break-all hover:opacity-80"
        >
          {part}
        </a>
      );
    }
    return <React.Fragment key={index}>{part}</React.Fragment>;
  });
}

export const TermsAndConditionsSection: React.FC = () => {
  const [activeDoc, setActiveDoc] = useState<LegalDocument | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!activeDoc) return;
    if (contentRef.current) {
      contentRef.current.scrollTop = 0;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setActiveDoc(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeDoc]);

  return (
    <section
      id="terminos-y-condiciones"
      aria-labelledby="terms-section-heading"
      className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-[#E6DFD5] dark:border-[#26221E]"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2
            id="terms-section-heading"
            className="font-display text-3xl sm:text-4xl font-semibold text-[#171513] dark:text-[#F4F1EC]"
          >
            Términos y Condiciones
          </h2>
          <p className="mt-2 text-sm text-[#5C554E] dark:text-[#A9A29A]">
            Consulta de forma individual nuestros documentos legales y políticas vigentes de AROMI DI LUSSO.
          </p>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {LEGAL_DOCUMENTS.map((doc) => (
          <button
            key={doc.id}
            type="button"
            onClick={() => setActiveDoc(doc)}
            className="group text-left p-5 bg-white dark:bg-[#181613] border border-[#E6DFD5] dark:border-[#2C2824] hover:border-[#8C6834] dark:hover:border-[#C5A065] transition-colors flex flex-col justify-between gap-5 cursor-pointer"
          >
            <div className="space-y-3">
              <FileText className="w-5 h-5 text-[#8C6834] dark:text-[#C5A065]" />
              <h3 className="font-display text-xl font-semibold text-[#171513] dark:text-[#F4F1EC] leading-snug">
                {doc.optionTitle}
              </h3>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8C6834] dark:text-[#C5A065] group-hover:underline">
              Leer documento completo
              <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
            </span>
          </button>
        ))}
      </div>

      {/* Individual Legal Document Modal */}
      {activeDoc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="legal-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/65"
          onClick={() => setActiveDoc(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[88vh] flex flex-col bg-[#FAF8F5] dark:bg-[#141210] border border-[#E6DFD5] dark:border-[#2C2824] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-[#E6DFD5] dark:border-[#26221E] flex items-start justify-between gap-4 bg-white dark:bg-[#181613]">
              <div className="min-w-0">
                <p className="text-xs text-[#787067] dark:text-[#9A938B]">
                  Términos y Condiciones · AROMI DI LUSSO
                </p>
                <h3
                  id="legal-modal-title"
                  className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#171513] dark:text-[#F4F1EC]"
                >
                  {activeDoc.documentTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveDoc(null)}
                aria-label="Cerrar documento"
                className="p-2 text-[#665E56] hover:text-[#171513] dark:text-[#A9A29A] dark:hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Document Body (Verbatim Content) */}
            <div
              ref={contentRef}
              className="flex-1 overflow-y-auto px-6 sm:px-8 py-6 space-y-4 text-sm text-[#2A2622] dark:text-[#DED8CE] leading-relaxed"
            >
              {activeDoc.blocks.map((block, idx) => {
                if (block.type === 'heading' && block.text) {
                  return (
                    <h4
                      key={idx}
                      className="pt-3 font-semibold text-sm sm:text-base tracking-wide text-[#171513] dark:text-[#F4F1EC]"
                    >
                      {block.text}
                    </h4>
                  );
                }
                if (block.type === 'subheading' && block.text) {
                  return (
                    <h5
                      key={idx}
                      className="pt-2 font-semibold text-sm text-[#171513] dark:text-[#F4F1EC]"
                    >
                      {block.text}
                    </h5>
                  );
                }
                if (block.type === 'bullets' && block.items) {
                  return (
                    <ul key={idx} className="list-disc pl-6 space-y-2.5">
                      {block.items.map((item, itemIdx) => (
                        <li key={itemIdx} className="leading-relaxed">
                          {renderParagraphWithLinks(item)}
                        </li>
                      ))}
                    </ul>
                  );
                }
                if (block.text) {
                  return (
                    <p key={idx} className="leading-relaxed">
                      {renderParagraphWithLinks(block.text)}
                    </p>
                  );
                }
                return null;
              })}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 border-t border-[#E6DFD5] dark:border-[#26221E] bg-white dark:bg-[#181613] flex items-center justify-end">
              <button
                type="button"
                onClick={() => setActiveDoc(null)}
                className="px-5 py-2 text-xs font-medium bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
