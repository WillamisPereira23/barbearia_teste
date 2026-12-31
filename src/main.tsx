import { createRoot } from 'react-dom/client';
import App from './app/App';
import { ToastProvider } from './components/ui';
import './index.css';
createRoot(document.getElementById('root')!).render(<ToastProvider><App/></ToastProvider>);
