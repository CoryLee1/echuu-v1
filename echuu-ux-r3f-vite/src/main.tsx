import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import VRMDressingRoom from './components/VRMDressingRoom';
import Brandbook from './components/lab/Brandbook';
import LissajousPreview from './components/LissajousPreview';
import Step2RetargetDebug from './components/debug/Step2RetargetDebug';
import './styles/global.css';

const path = window.location.pathname.replace(/\/$/, '');
const isTauriDesktop = '__TAURI_INTERNALS__' in window;
const isVrmDressingRoom = isTauriDesktop || path === '/vrm-dressing-room' || window.location.hash === '#vrm-dressing-room';
const isBrandbook = path === '/brandbook' || window.location.hash === '#brandbook';
const isLissajousPreview = path === '/lissajous-logo' || window.location.hash === '#lissajous-logo';
const isStep2RetargetDebug =
  path === '/step2-retarget' || window.location.hash === '#step2-retarget';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {isBrandbook ? (
      <Brandbook />
    ) : isVrmDressingRoom ? (
      <VRMDressingRoom />
    ) : isLissajousPreview ? (
      <LissajousPreview />
    ) : isStep2RetargetDebug ? (
      <Step2RetargetDebug />
    ) : (
      <App />
    )}
  </React.StrictMode>
);
