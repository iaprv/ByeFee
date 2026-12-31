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
      message: error?.message || 'Something went wrong loading ByeFee.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('ByeFee ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'We ran into an unexpected problem. Please reload to try again.';
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed?.error && String(parsed.error).includes('permission')) {
          friendly =
            'Your account does not have permission for this action yet. Please verify your email address or sign in again.';
        }
      } catch {
        // Keep generic friendly message
      }

      return (
        <div className="min-h-screen bg-white flex items-center justify-center p-6">
          <div className="max-w-md w-full liquid-glass-card rounded-[20px] p-8 text-center">
            <h1 className="font-display font-bold text-[26px] tracking-[-0.02em] text-black mb-2">
              Something went wrong
            </h1>
            <p className="text-[15px] leading-[1.6] text-black mb-6">
              {friendly}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="liquid-glass-cta rounded-[14px] px-6 py-3 text-[15px] font-medium text-white cursor-pointer"
            >
              Reload ByeFee
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
