import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './index.css';

// no StrictMode: the three.js scene mounts once and owns the canvas
createRoot(document.getElementById('root')).render(
  <App startView="room" startTime="night" neonIntensity={1} roomBrightness={1} playIntro introSpeed={1} />
);
