import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { registerCustomFontsOnBoot } from './lib/fonts';
import './index.css';

registerCustomFontsOnBoot();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
