import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'خطای غیرمنتظره رخ داد.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Visitor Ai ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen flex items-center justify-center bg-[#f4f6f8] dark:bg-[#0d1117] p-6"
        >
          <div className="max-w-md w-full bg-white dark:bg-[#161c24] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 text-right">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              خطا در اجرای برنامه
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 break-words">
              در ارتباط یا پردازش داده‌ها مشکلی پیش آمد. لطفاً صفحه را دوباره بارگذاری کنید.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-[#0b6e63] dark:bg-teal-400 text-white dark:text-[#06201c] text-sm font-semibold cursor-pointer"
            >
              بارگذاری مجدد
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
