import React from 'react';
import ReactDOM from 'react-dom/client';
import { CanvasEditor } from './components/CanvasEditor.js';
import { ErrorBoundary } from './components/ErrorBoundary.js';
import './index.css';

const root = document.getElementById('root');
if (!root) throw new Error('Root element not found');

ReactDOM.createRoot(root).render(
  <React.StrictMode>
    <ErrorBoundary>
      <CanvasEditor />
    </ErrorBoundary>
  </React.StrictMode>
);
