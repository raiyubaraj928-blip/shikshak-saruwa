import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let message = 'एप लोड गर्दा अप्रत्याशित समस्या आयो।';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string };
      if (parsed?.error?.includes('Quota exceeded')) {
        message =
          'दैनिक डेटाबेस सीमा (Quota) पूरा भएको छ। कृपया भोलि पुनः प्रयास गर्नुहोस्।';
      } else if (parsed?.error?.includes('Missing or insufficient permissions')) {
        message = 'तपाईंलाई यो डेटा हेर्न वा परिवर्तन गर्न अनुमति छैन। कृपया पुनः लगइन गर्नुहोस्।';
      }
    } catch {
      if (error.message.includes('Quota exceeded')) {
        message =
          'दैनिक डेटाबेस सीमा (Quota) पूरा भएको छ। कृपया भोलि पुनः प्रयास गर्नुहोस्।';
      }
    }
    return { hasError: true, message };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled UI Error:', error, info);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#f4f6f9] flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6 max-w-md w-full text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-red-50 text-[#c8102e] mx-auto grid place-items-center">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="text-lg font-bold text-[#172554]">केही समस्या देखियो</h1>
            <p className="text-sm text-slate-600 leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-1.5 bg-[#1e3a8a] hover:bg-[#172554] text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              पुनः लोड गर्नुहोस्
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
