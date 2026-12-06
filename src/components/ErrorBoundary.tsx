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
      message: error?.message || 'Unexpected application error.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto max-w-2xl px-4 py-14">
          <div className="rounded-xl border border-[#F6465D]/40 bg-[#181A20] p-6 text-white">
            <h2 className="font-display text-lg font-bold text-[#F6465D]">
              Console Recovery Notice
            </h2>
            <p className="mt-2 font-mono-num text-xs text-[#EAECEF] break-all">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="rm-btn-cyan mt-4 rounded-lg px-4 py-2 text-xs uppercase"
            >
              Reload Console View
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
