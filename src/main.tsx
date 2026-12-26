import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { RegionProvider } from './context/RegionContext.tsx';
import './index.css';

// Clean up legacy dark-mode key and ensure default white/light mode on fresh load
try {
  localStorage.removeItem('betterment_theme');
  if (localStorage.getItem('betterment_theme_v2') !== 'dark') {
    document.documentElement.classList.remove('dark');
  }
} catch {
  document.documentElement.classList.remove('dark');
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RegionProvider>
      <App />
    </RegionProvider>
  </StrictMode>
);
