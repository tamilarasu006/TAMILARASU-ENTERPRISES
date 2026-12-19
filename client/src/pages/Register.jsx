import React, { useState } from 'react';
import axios from 'axios';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { AlertCircle, CheckCircle, Loader2 } from 'lucide-react';
import { GoogleLogin } from '@react-oauth/google';
import PageTransition from '../components/PageTransition';
import { useAuth } from '../context/AuthContext';
import { countryCodes } from '../data/countryCodes';

const API_URL = import.meta.env.VITE_API_URL || '';

export default function Register() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState({ countryCode: '+91', number: '' });
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { login } = useAuth();

  const navigate = useNavigate();

  const handleGoogleSuccess = async (credentialResponse) => {
    try {
      setLoading(true);
      setError('');
      const res = await axios.post(`${API_URL}/api/auth/google`, {
        credential: credentialResponse.credential,
      });
      login(res.data.data.user, res.data.data.token);
      navigate('/products');
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to register with Google. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleError = () => {
    setError('Google sign-in was cancelled.');
  };


  const validatePassword = (pass) => {
    const minLength = pass.length >= 8;
    const hasUpper = /[A-Z]/.test(pass);
    const hasLower = /[a-z]/.test(pass);
    const hasNumber = /[0-9]/.test(pass);
    const hasSpecial = /[^A-Za-z0-9]/.test(pass);
    return minLength && hasUpper && hasLower && hasNumber && hasSpecial;
  };

  const validatePhone = (ph) => {
    // Basic validation, since the user might enter without a plus, we construct it.
    // The constructed phone will be E.164: +[1-9]\d{1,14}
    return /^\+[1-9]\d{1,14}$/.test(ph);
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');

    if (name.trim().length < 2) {
      return setError('Name must be at least 2 characters long.');
    }
    
    const fullPhone = `${phone.countryCode}${phone.number.trim().replace(/^0+/, '')}`; // Ensure no extra 0s
    if (!validatePhone(fullPhone)) {
      return setError('Mobile must be a valid number (e.g. 9876543210).');
    }
    
    if (!validatePassword(password)) {
      return setError('Password must be at least 8 characters, with 1 uppercase, 1 lowercase, 1 number, and 1 special character.');
    }
    if (password !== confirmPassword) {
      return setError('Passwords do not match.');
    }

    try {
      setLoading(true);
      await axios.post(`${API_URL}/api/auth/register`, { name, email, phone: fullPhone, password });
      
      // On success, redirect to verify account
      navigate(`/verify-account?email=${encodeURIComponent(email)}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageTransition>
      <div className="min-h-[calc(100vh-88px)] flex items-center justify-center bg-[#F2F6F3] py-12 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-[#16865D]/40 rounded-full mix-blend-multiply filter blur-3xl opacity-20 translate-x-1/2 -translate-y-1/2"></div>
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-green-400 rounded-full mix-blend-multiply filter blur-3xl opacity-20 -translate-x-1/2 translate-y-1/2"></div>

        <motion.form 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={handleRegister} 
          className="bg-white p-10 rounded-3xl shadow-2xl w-full max-w-lg relative z-10 border border-[#D9E2DC]"
        >
          <div className="text-center mb-8">
            <h2 className="text-3xl font-extrabold text-[#102A43] mb-2">Create Account</h2>
            <p className="text-gray-500">Join us to access premium agricultural exports.</p>
          </div>

          {error && (
            <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className="mb-6 p-4 bg-red-50 border-l-4 border-red-500 rounded flex items-start">
              <AlertCircle className="w-5 h-5 text-red-500 mr-2 shrink-0 mt-0.5" />
              <p className="text-sm text-red-700">{error}</p>
            </motion.div>
          )}

          <div className="google-login-container mb-6">
            <GoogleLogin
              onSuccess={handleGoogleSuccess}
              onError={handleGoogleError}
              theme="outline"
              size="large"
              text="continue_with"
              shape="pill"
            />
          </div>

          <div className="flex items-center my-6">
            <div className="flex-grow border-t border-[#D9E2DC]"></div>
            <span className="px-4 text-sm text-gray-400 font-semibold uppercase tracking-wider">OR</span>
            <div className="flex-grow border-t border-[#D9E2DC]"></div>
          </div>

          <div className="space-y-5">
            <div>
              <label className="block text-sm font-semibold text-[#263238] mb-1">Full Name</label>
              <input type="text" placeholder="e.g. Rahul Sharma" className="w-full bg-[#F2F6F3] border border-[#D9E2DC] text-[#102A43] rounded-xl px-4 py-3 focus:ring-2 focus:ring-[#16865D] outline-none transition-all" value={name} onChange={e => setName(e.target.value)} required />
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#263238] mb-1">Email Address</label>
              <input type="email" placeholder="e.g. rahul@example.com" className="w-full bg-[#F2F6F3] border border-[#D9E2DC] text-[#102A43] rounded-xl px-4 py-3 focus:ring-2 focus:ring-[#16865D] outline-none transition-all" value={email} onChange={e => setEmail(e.target.value)} required />
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#263238] mb-1">Mobile Number</label>
              <div className="flex">
                <select
                  value={phone.countryCode || '+91'}
                  onChange={e => setPhone({ ...phone, countryCode: e.target.value })}
                  className="px-3 py-3 rounded-l-xl border border-r-0 border-[#D9E2DC] bg-[#F2F6F3] text-[#263238] focus:ring-2 focus:ring-[#16865D] outline-none transition-all w-28 overflow-hidden text-ellipsis"
                >
                  {countryCodes.map((country, idx) => (
                    <option key={idx} value={country.code}>
                      {country.iso} ({country.code})
                    </option>
                  ))}
                </select>
                <input 
                  type="tel" 
                  placeholder="9876543210" 
                  className="w-full bg-[#F2F6F3] border border-[#D9E2DC] text-[#102A43] rounded-r-xl px-4 py-3 focus:ring-2 focus:ring-[#16865D] outline-none transition-all" 
                  value={phone.number || ''} 
                  onChange={e => setPhone({ ...phone, number: e.target.value })} 
                  required 
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-[#263238] mb-1">Password</label>
                <input type="password" placeholder="••••••••" className="w-full bg-[#F2F6F3] border border-[#D9E2DC] text-[#102A43] rounded-xl px-4 py-3 focus:ring-2 focus:ring-[#16865D] outline-none transition-all" value={password} onChange={e => setPassword(e.target.value)} required />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#263238] mb-1">Confirm Password</label>
                <input type="password" placeholder="••••••••" className="w-full bg-[#F2F6F3] border border-[#D9E2DC] text-[#102A43] rounded-xl px-4 py-3 focus:ring-2 focus:ring-[#16865D] outline-none transition-all" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required />
              </div>
            </div>
          </div>

          <button type="submit" disabled={loading} className="mt-8 w-full bg-[#102A43] text-white font-bold py-4 rounded-xl shadow-lg hover:bg-[#0B1F33] transition-all flex justify-center items-center disabled:opacity-70">
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Register & Verify'}
          </button>
          
          <div className="mt-6 text-center text-sm text-gray-500">
            Already have an account? <Link to="/login" className="text-[#16865D] font-semibold hover:underline">Login here</Link>
          </div>
        </motion.form>
      </div>
    </PageTransition>
  );
}
