import { Component, type ReactNode } from 'react';
import { translate } from '../i18n';

/** Shows a recoverable message instead of a blank page. Saves stay in the browser. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error?: string }> {
  state: { error?: string } = {};
  static getDerivedStateFromError(error: unknown) { return { error: error instanceof Error ? error.message : String(error) }; }
  render() {
    if (!this.state.error) return this.props.children;
    return <div className="empty" role="alert"><p>{translate('حدث خطأ غير متوقع. ملفات الحفظ لم تتأثر.')}</p><p><bdi>{this.state.error}</bdi></p>
      <button onClick={() => window.location.reload()}>{translate('إعادة التشغيل')}</button></div>;
  }
}
