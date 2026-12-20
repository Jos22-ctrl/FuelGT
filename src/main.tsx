import {createRoot} from 'react-dom/client';
import {initializeThemeBeforeRender} from './context/PreferencesContext.tsx';
import App from './App.tsx';
import './index.css';

initializeThemeBeforeRender();

createRoot(document.getElementById('root')!).render(<App />);
