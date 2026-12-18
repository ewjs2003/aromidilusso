import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Ha ocurrido un inconveniente inesperado.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('AROMI DI LUSSO ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FAF8F5] dark:bg-[#11100E] px-6">
          <div className="max-w-md w-full border border-[#E6DFD5] dark:border-[#2C2824] bg-white dark:bg-[#191714] p-8 text-center">
            <h2 className="font-display text-2xl font-semibold text-[#171513] dark:text-[#F4F1EC]">
              AROMI DI LUSSO
            </h2>
            <p className="mt-3 text-sm text-[#5C554E] dark:text-[#A9A29A] leading-relaxed">
              No pudimos completar esta operación en este momento. Verifica tu sesión o recarga la página.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="mt-6 px-5 py-2.5 text-sm font-medium bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210] hover:opacity-90 transition-opacity cursor-pointer"
            >
              Recargar aplicación
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
