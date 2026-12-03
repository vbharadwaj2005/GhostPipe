// React Error Boundary — catches crashes in the canvas subtree and shows
// a recovery screen instead of a blank page.

import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Structured error log — no console.log in production
    if (typeof window !== 'undefined' && window.location.hostname !== 'localhost') return;
    console.error('[GhostPipe] Unhandled render error:', error.message, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div
          role="alert"
          aria-live="assertive"
          className="flex h-screen w-full items-center justify-center bg-halloween-void"
        >
          <div className="text-center space-y-4 max-w-md px-6">
            <div className="text-6xl animate-float inline-block">💀</div>
            <h1 className="text-xl font-bold text-halloween-bone">
              The pipe has broken
            </h1>
            <p className="text-sm text-halloween-ash leading-relaxed">
              Something went wrong in the canvas. Your pipe graph is safe — reload to continue.
            </p>
            <pre className="text-[10px] text-halloween-blood font-mono bg-halloween-grave rounded-lg p-3 text-left overflow-auto max-h-32 border border-halloween-blood/20">
              {this.state.error.message}
            </pre>
            <button
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold bg-gradient-to-r from-halloween-orange to-halloween-purple text-white shadow-orange hover:brightness-110 transition-all active:scale-[0.97]"
            >
              🔄 Reload GhostPipe
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
