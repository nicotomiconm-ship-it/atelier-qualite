import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Application } from './application/Application';
import './style/charte.css';

const racine = document.getElementById('racine');
if (!racine) throw new Error('Élément #racine absent de index.html.');

createRoot(racine).render(
  <StrictMode>
    <Application />
  </StrictMode>,
);
