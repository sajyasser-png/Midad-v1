import React, { Component, ErrorInfo, ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-sys-canvas text-sys-text p-4 text-center">
          <div className="max-w-md p-8 bg-sys-surface rounded-3xl shadow-2xl border border-rose-500/30">
            <h1 className="text-2xl font-bold text-rose-600 dark:text-rose-400 mb-4">عذراً، حدث خطأ غير متوقع</h1>
            <p className="text-sys-muted mb-6">
              نعتذر عن هذا الخلل. يرجى محاولة إعادة تحميل الصفحة.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-6 py-3 bg-sys-accent text-sys-accent-text rounded-xl font-bold hover:opacity-90 transition-opacity cursor-pointer"
            >
              إعادة تحميل الصفحة
            </button>
            {(import.meta as any).env?.DEV && (
              <pre className="mt-6 p-4 bg-sys-surface-2 rounded-lg text-left text-xs overflow-auto max-h-40 text-rose-600 dark:text-rose-400">
                {this.state.error?.toString()}
              </pre>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
