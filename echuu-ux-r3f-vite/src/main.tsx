import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import VRMDressingRoom from './components/VRMDressingRoom';
import './styles/global.css';

const path = window.location.pathname.replace(/\/$/, '');
const isVrmDressingRoom = path === '/vrm-dressing-room' || window.location.hash === '#vrm-dressing-room';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {isVrmDressingRoom ? <VRMDressingRoom /> : <App />}
  </React.StrictMode>
);
