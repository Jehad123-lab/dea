import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { getBus } from '../runtime/bus';

// P1: the page's inputs live in one bus; the editable runner (if this kit has one) reads it through window.__deaBus
getBus();
createRoot(document.getElementById('root')).render(<App />);
