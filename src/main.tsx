import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/inter/800.css';
import { CssBaseline, ThemeProvider } from '@mui/material';
import React, { useMemo, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { AuthProvider } from './auth/AuthContext';
import { ConfirmProvider } from './components/ConfirmDialog';
import { ToastProvider } from './components/Toast';
import { makeTheme } from './theme';

function Root() {
  const [mode, setMode] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('aura.mode') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const theme = useMemo(() => makeTheme(mode), [mode]);
  const toggle = () =>
    setMode((m) => {
      const n = m === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem('aura.mode', n); } catch { /* storage unavailable */ }
      return n;
    });
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <ToastProvider>
        <ConfirmProvider>
          <AuthProvider>
            <BrowserRouter>
              <App mode={mode} onToggleMode={toggle} />
            </BrowserRouter>
          </AuthProvider>
        </ConfirmProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><Root /></React.StrictMode>);
