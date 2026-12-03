/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { RotateCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Произошла непредвиденная ошибка'
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('App ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-screen flex items-center justify-center bg-[var(--bg)] text-[var(--text)] p-6">
          <div className="max-w-2xl w-full rounded-2xl bg-[var(--surface)] border border-[var(--line)] p-6 text-center shadow-[var(--shadow)] flex flex-col items-center gap-3">
            <img
              src="/seo-assets/error-radio.jpg"
              alt=""
              width={1672}
              height={941}
              decoding="async"
              className="block w-full h-auto rounded-xl mb-2"
            />
            <h2 className="text-base font-bold">Что-то пошло не так</h2>
            <p className="text-xs text-[var(--dim)] break-words max-w-full">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, errorMessage: '' })}
              className="mt-1 h-9 px-4 rounded-full bg-[var(--primary)] text-[var(--primary-ink)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:brightness-110 transition-all"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>Повторить</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
