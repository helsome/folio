import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/index.css';
import '@finagent/ui/components/layout/shell.css';
import '@finagent/ui/components/today/today.css';
import '@finagent/ui/components/agent/copilot.css';

const container = document.getElementById('root');
if (!container) {
  throw new Error('Root element not found');
}

const root = createRoot(container);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);