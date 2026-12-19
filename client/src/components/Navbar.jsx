import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion, useScroll, useTransform, AnimatePresence } from 'framer-motion';
import { User, LogOut, Package, Menu, X, FileText } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import NotificationDropdown from './NotificationDropdown';

export default function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { scrollY } = useScroll();
  const location = useLocation();
  const navigate = useNavigate();

  const { isLoggedIn, logout, user } = useAuth();

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    logout();
    navigate('/login');
  };

  // Transparent only at top of homepage; deep navy #102A43 everywhere else and when scrolled
  const isHome = location.pathname === '/';

  const navBackground = useTransform(
    scrollY,
    [0, 50],
    [
      isHome ? 'rgba(16, 42, 67, 0.15)' : 'rgba(16, 42, 67, 1)',
      'rgba(16, 42, 67, 0.98)'
    ]
  );

  const navShadow = useTransform(
    scrollY,
    [0, 50],
    ['none', '0 8px 24px -4px rgba(16, 42, 67, 0.3)']
  );

  const navBackdropBlur = useTransform(
    scrollY,
    [0, 50],
    ['blur(4px)', 'blur(10px)']
  );

  const navPadding = useTransform(
    scrollY,
    [0, 50],
    ['1.25rem', '0.85rem']
  );

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 50);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const navLinks = [
    { name: 'Home', path: '/' },
    { name: 'About', path: '/about' },
    { name: 'Products', path: '/products' },
    { name: 'Services', path: '/services' },
    { name: 'Contact', path: '/contact' },
    { name: 'Farmer Portal', path: (isLoggedIn && user?.role === 'FARMER') ? '/farmer/dashboard' : '/farmer/login' },
  ];

  const isActivePath = (path) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path);
  };

  return (
    <motion.header
      style={{
        backgroundColor: navBackground,
        boxShadow: navShadow,
        backdropFilter: navBackdropBlur,
        paddingTop: navPadding,
        paddingBottom: navPadding,
      }}
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 border-b ${
        isScrolled || !isHome ? 'border-[#D4A64A]/35' : 'border-transparent'
      }`}
    >
      <div className="container mx-auto px-4 flex justify-between items-center">
        <Link to="/" className="flex items-center space-x-3 group">
          <motion.img
            initial={{ scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.4 }}
            src="/static/images/logo-1.jpg"
            alt="Tamilarasu Enterprises Logo"
            className="h-11 w-11 rounded-full bg-white object-cover ring-2 ring-[#D4A64A]/70 shadow-sm group-hover:scale-105 transition-transform"
            onError={(e) => { e.target.style.display = 'none'; }}
          />
          <motion.div
            initial={{ x: -16, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ duration: 0.45, delay: 0.1 }}
            className="leading-tight"
          >
            <span className="block text-lg lg:text-xl font-bold tracking-wider text-white">
              TAMILARASU ENTERPRISES
            </span>
            <span className="hidden sm:block text-[10px] tracking-[0.22em] uppercase text-[#D4A64A] font-medium">
              Global Import &amp; Export
            </span>
          </motion.div>
        </Link>

        <nav className="hidden md:flex items-center space-x-6 lg:space-x-8 font-medium text-sm">
          {navLinks.map((link, index) => {
            const active = isActivePath(link.path);
            return (
              <motion.div
                key={link.name}
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: index * 0.05 }}
              >
                <Link
                  to={link.path}
                  className={`relative py-1 transition-colors group ${
                    active ? 'text-[#5CE0AB] font-semibold' : 'text-white/95 hover:text-[#5CE0AB]'
                  }`}
                >
                  {link.name}
                  <span
                    className={`absolute -bottom-0.5 left-0 h-0.5 bg-[#16865D] transition-all duration-300 ${
                      active ? 'w-full' : 'w-0 group-hover:w-full'
                    }`}
                  />
                </Link>
              </motion.div>
            );
          })}

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.3, delay: 0.3 }}
          >
            {!isLoggedIn ? (
              <Link
                to="/login"
                className="bg-[#16865D] hover:bg-[#116D4B] text-white px-5 py-2.5 rounded-lg shadow-md hover:shadow-lg transition-all transform hover:-translate-y-0.5 active:translate-y-0 font-semibold text-sm ml-2 inline-block"
              >
                Login
              </Link>
            ) : (
              <div className="relative ml-2 flex items-center space-x-2">
                <NotificationDropdown />

                <div className="relative">
                  <button
                    onClick={() => setShowProfileMenu(!showProfileMenu)}
                    className="bg-white/15 hover:bg-[#16865D] border border-white/25 p-2 rounded-full text-white transition focus:outline-none flex items-center justify-center"
                    aria-label="User menu"
                  >
                    <User className="w-5 h-5" />
                  </button>

                  <AnimatePresence>
                    {showProfileMenu && (
                      <motion.div
                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10, scale: 0.95 }}
                        transition={{ duration: 0.18 }}
                        className="absolute right-0 mt-3 w-52 bg-white rounded-xl shadow-xl overflow-hidden border border-[#D9E2DC] py-2"
                      >
                        <Link
                          to="/profile"
                          onClick={() => setShowProfileMenu(false)}
                          className="flex items-center px-4 py-2.5 text-[#263238] hover:bg-[#F2F6F3] hover:text-[#16865D] transition-colors"
                        >
                          <User className="w-4 h-4 mr-3" />
                          <span className="font-medium text-sm">Profile &amp; Settings</span>
                        </Link>
                        <Link
                          to="/orders"
                          onClick={() => setShowProfileMenu(false)}
                          className="flex items-center px-4 py-2.5 text-[#263238] hover:bg-[#F2F6F3] hover:text-[#16865D] transition-colors"
                        >
                          <Package className="w-4 h-4 mr-3" />
                          <span className="font-medium text-sm">My Orders</span>
                        </Link>
                        <Link
                          to="/invoices"
                          onClick={() => setShowProfileMenu(false)}
                          className="flex items-center px-4 py-2.5 text-[#263238] hover:bg-[#F2F6F3] hover:text-[#16865D] transition-colors"
                        >
                          <FileText className="w-4 h-4 mr-3" />
                          <span className="font-medium text-sm">My Invoices</span>
                        </Link>
                        <div className="h-px bg-[#D9E2DC] my-1" />
                        <button
                          onClick={() => {
                            setShowProfileMenu(false);
                            handleLogout();
                          }}
                          className="flex items-center w-full px-4 py-2.5 text-red-600 hover:bg-red-50 transition-colors"
                        >
                          <LogOut className="w-4 h-4 mr-3" />
                          <span className="font-medium text-sm">Logout</span>
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            )}
          </motion.div>
        </nav>

        {/* Mobile menu button */}
        <div className="md:hidden flex items-center">
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="text-white hover:text-[#5CE0AB] p-2 focus:outline-none transition-colors"
            aria-label="Toggle navigation menu"
          >
            {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Dropdown */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden bg-[#102A43] border-t border-[#D4A64A]/30 overflow-hidden"
          >
            <div className="px-4 py-5 flex flex-col space-y-3">
              {navLinks.map((link) => (
                <Link
                  key={link.name}
                  to={link.path}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={`py-1.5 font-semibold text-base transition-colors ${
                    isActivePath(link.path) ? 'text-[#5CE0AB]' : 'text-white hover:text-[#5CE0AB]'
                  }`}
                >
                  {link.name}
                </Link>
              ))}

              <div className="h-px bg-white/15 my-2" />

              {!isLoggedIn ? (
                <Link
                  to="/login"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="bg-[#16865D] hover:bg-[#116D4B] text-white px-5 py-3 rounded-lg text-center font-semibold transition-colors"
                >
                  Login
                </Link>
              ) : (
                <>
                  <Link
                    to="/profile"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="text-white hover:text-[#5CE0AB] font-medium flex items-center text-base py-1"
                  >
                    <User className="w-5 h-5 mr-3" /> Profile &amp; Settings
                  </Link>
                  <Link
                    to="/orders"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="text-white hover:text-[#5CE0AB] font-medium flex items-center text-base py-1"
                  >
                    <Package className="w-5 h-5 mr-3" /> My Orders
                  </Link>
                  <Link
                    to="/invoices"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="text-white hover:text-[#5CE0AB] font-medium flex items-center text-base py-1"
                  >
                    <FileText className="w-5 h-5 mr-3" /> My Invoices
                  </Link>
                  <button
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      handleLogout();
                    }}
                    className="text-red-300 hover:text-red-200 font-medium flex items-center text-base text-left py-1"
                  >
                    <LogOut className="w-5 h-5 mr-3" /> Logout
                  </button>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  );
}
