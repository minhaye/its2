import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import {BrowserRouter} from 'react-router-dom';
import {AppProvider} from './state/AppContext';
import App from './App';
import {RequireSupabase} from './components/RequireSupabase';
import {isSupabaseConfigured} from './lib/supabase';
import './generated/legacy.css';
import './styles.css';
import './theme.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RequireSupabase configured={isSupabaseConfigured}>
      <BrowserRouter>
        <AppProvider><App /></AppProvider>
      </BrowserRouter>
    </RequireSupabase>
  </StrictMode>,
);
