import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import InstallPrompt from './components/InstallPrompt';
import { registerServiceWorker } from './utils/pwa';
import './index.css';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Could not find root element to mount to');
}

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <App />
    <InstallPrompt />
  </React.StrictMode>
);

registerServiceWorker();
