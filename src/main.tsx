import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { initNative } from './platform/native';
import { ErrorBoundary } from './ui/ErrorBoundary';
import 'flag-icons/css/flag-icons.min.css';
import './styles/global.css';
import './styles/country-flag.css';
import './app/app.css';
import './ui/shell.css';

initNative();

const container = document.getElementById('root');
if (!container) throw new Error('Missing #root element');

createRoot(container).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
