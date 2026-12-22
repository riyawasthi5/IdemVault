import { Toaster } from 'react-hot-toast';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import { VaultProvider } from './context/VaultContext';
import Balance from './pages/Balance';
import CreateAccount from './pages/CreateAccount';
import Dashboard from './pages/Dashboard';
import Payments from './pages/Payments';
import Transactions from './pages/Transactions';

export default function App() {
  return (
    <BrowserRouter>
      <VaultProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/accounts/new" element={<CreateAccount />} />
            <Route path="/payments" element={<Payments />} />
            <Route path="/balance" element={<Balance />} />
            <Route path="/transactions" element={<Transactions />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>

        <Toaster
          position="top-right"
          toastOptions={{
            duration: 3800,
            style: {
              background: '#0f172a',
              color: '#f1f5f9',
              border: '1px solid #334155',
              borderRadius: '0.75rem',
              fontSize: '0.8125rem',
            },
            success: {
              iconTheme: { primary: '#34d399', secondary: '#0f172a' },
            },
            error: {
              iconTheme: { primary: '#fb7185', secondary: '#0f172a' },
            },
          }}
        />
      </VaultProvider>
    </BrowserRouter>
  );
}
