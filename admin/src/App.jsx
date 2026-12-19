import { HashRouter as Router, Routes, Route, Link, useNavigate, useLocation } from 'react-router-dom';
import Dashboard from './pages/Dashboard';
import Orders from './pages/Orders';
import Login from './pages/Login';
import Products from './pages/Products';
import Services from './pages/Services';
import Settings from './pages/Settings';
import Invoices from './pages/Invoices';
import ManageAdmins from './pages/ManageAdmins';
import AcceptInvite from './pages/AcceptInvite';
import Inquiries from './pages/Inquiries';
import InvoiceSettings from './pages/InvoiceSettings';
import InvoicePreview from './pages/InvoicePreview';
import FarmerProducts from './pages/FarmerProducts';
import BusinessIntelligence from './pages/bi/BusinessIntelligence';
import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import axios from 'axios';
import NotificationDropdown from './components/NotificationDropdown';

const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:5000' : '');

function AdminLayout({ children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [userRole, setUserRole] = useState(null);

  useEffect(() => {
    const token = localStorage.getItem('adminToken');
    if (token) {
      // Fetch user profile to get role
      axios.get(`${API_URL}/api/auth/me`, { headers: { Authorization: `Bearer ${token}` } })
        .then(res => {
           setUserRole(res.data.data.role);
        })
        .catch(err => {
           console.error("Failed to fetch user profile", err);
           handleLogout();
        });

      const socket = io(API_URL, { auth: { token } });
      socket.on('new_order', (data) => console.log('New Order:', data));
      return () => socket.disconnect();
    } else {
      navigate('/login');
    }
  }, [navigate]);

  const handleLogout = () => {
    localStorage.removeItem('adminToken');
    navigate('/login');
  };

  const navLinkClass = (path) => 
    `hover:text-[#5CE0AB] transition-colors ${location.pathname === path ? 'text-[#5CE0AB] font-bold border-b-2 border-[#16865D]/50 pb-1' : ''}`;

  return (
    <div className="min-h-screen bg-[#F2F6F3] font-sans">
      <nav className="bg-[#102A43] text-white p-4 shadow-md flex flex-wrap justify-between items-center gap-3 border-b-2 border-[#D4A64A]/60 print:hidden">
        <div className="font-bold text-xl tracking-wider whitespace-nowrap">VSRT Admin Portal</div>
        <div className="flex flex-wrap gap-x-5 gap-y-2 items-center text-sm">
          <Link to="/" className={navLinkClass('/')}>Dashboard</Link>
          <Link to="/business-intelligence" className={`hover:text-[#5CE0AB] transition-colors ${location.pathname.startsWith('/business-intelligence') ? 'text-[#5CE0AB] font-bold border-b-2 border-[#D4A64A] pb-1' : ''}`}>Business Intelligence</Link>
          <Link to="/orders" className={navLinkClass('/orders')}>Orders</Link>
          <Link to="/invoices" className={navLinkClass('/invoices')}>Invoices</Link>
          <Link to="/products" className={navLinkClass('/products')}>Products</Link>
          <Link to="/services" className={navLinkClass('/services')}>Services</Link>
          <Link to="/farmer-products" className={navLinkClass('/farmer-products')}>Farmer Portal</Link>
          {userRole === 'SUPER_ADMIN' && (
            <Link to="/inquiries" className={navLinkClass('/inquiries')}>Inquiries</Link>
          )}
          {userRole === 'SUPER_ADMIN' && (
            <Link to="/admins" className={navLinkClass('/admins')}>Manage Admins</Link>
          )}
          <Link to="/settings" className={navLinkClass('/settings')}>Settings</Link>
          
          <div className="flex items-center ml-2 border-l border-white/20 pl-4">
            <NotificationDropdown />
            <button onClick={handleLogout} className="text-red-300 hover:text-red-100 ml-4 font-bold bg-white/10 px-3 py-1 rounded-md transition-colors">Logout</button>
          </div>
        </div>
      </nav>
      <main className="p-8">
        {children}
      </main>
    </div>
  );
}

function App() {
  // Fix for email clients stripping the hash fragment or old links
  useEffect(() => {
    if (window.location.pathname.includes('/accept-invite')) {
      const search = window.location.search;
      window.location.replace(`${window.location.origin}/admin/#/accept-invite${search}`);
    }
  }, []);

  return (
    <Router>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/accept-invite" element={<AcceptInvite />} />
        <Route path="/" element={<AdminLayout><Dashboard /></AdminLayout>} />
        <Route path="/business-intelligence" element={<AdminLayout><BusinessIntelligence /></AdminLayout>} />
        <Route path="/business-intelligence/:section" element={<AdminLayout><BusinessIntelligence /></AdminLayout>} />
        <Route path="/orders" element={<AdminLayout><Orders /></AdminLayout>} />
        <Route path="/orders/:id" element={<AdminLayout><Orders /></AdminLayout>} />
        <Route path="/quotations/:id" element={<AdminLayout><Orders /></AdminLayout>} />
        <Route path="/invoices" element={<AdminLayout><Invoices /></AdminLayout>} />
        <Route path="/invoices/:id" element={<AdminLayout><InvoicePreview /></AdminLayout>} />
        <Route path="/products" element={<AdminLayout><Products /></AdminLayout>} />
        <Route path="/services" element={<AdminLayout><Services /></AdminLayout>} />
        <Route path="/farmer-products" element={<AdminLayout><FarmerProducts /></AdminLayout>} />
        <Route path="/inquiries" element={<AdminLayout><Inquiries /></AdminLayout>} />
        <Route path="/admins" element={<AdminLayout><ManageAdmins /></AdminLayout>} />
        <Route path="/settings" element={<AdminLayout><Settings /></AdminLayout>} />
        <Route path="/settings/invoice" element={<AdminLayout><InvoiceSettings /></AdminLayout>} />
      </Routes>
    </Router>
  );
}

export default App;
