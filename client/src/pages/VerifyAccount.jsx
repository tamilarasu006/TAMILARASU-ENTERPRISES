import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Mail, Smartphone, CheckCircle, ArrowRight, Loader2, AlertCircle } from 'lucide-react';
import PageTransition from '../components/PageTransition';
import PhoneOtpVerification from '../components/PhoneOtpVerification';

const API_URL = import.meta.env.VITE_API_URL || '';

export default function VerifyAccount() {
  const [searchParams] = useSearchParams();
  const emailParam = searchParams.get('email');
  const navigate = useNavigate();

  const [step, setStep] = useState(1); // 1: Email, 2: Success
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [countdown, setCountdown] = useState(0);

  useEffect(() => {
    if (!emailParam) {
      navigate('/login');
    } else {
      // Check current user status (assuming we'd want to skip steps if already verified)
      // For now, we assume if they are here, they need to verify whatever step they're on.
      // We will automatically trigger the first OTP send.
      sendEmailOtp();
    }
  }, [emailParam, navigate]);

  useEffect(() => {
    let timer;
    if (countdown > 0) {
      timer = setTimeout(() => setCountdown(countdown - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [countdown]);

  const sendEmailOtp = async () => {
    try {
      setLoading(true);
      setError('');
      await axios.post(`${API_URL}/api/auth/send-email-otp`, { email: emailParam });
      setCountdown(60);
    } catch (err) {
      if (err.response?.data?.message === 'Email already verified') {
        setStep(2);
      } else {
        setError(err.response?.data?.message || 'Unable to send verification code. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const verifyEmailOtp = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      setError('');
      const res = await axios.post(`${API_URL}/api/auth/verify-email-otp`, { email: emailParam, otp });
      
      // Auto login after verification
      if (res.data.data && res.data.data.token) {
        login(res.data.data.user, res.data.data.token);
        navigate('/products');
      } else {
        // Fallback if no token returned
        navigate('/login?verified=true');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid Email OTP');
    } finally {
      setLoading(false);
    }
  };



  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <PageTransition>
      <div className="min-h-[calc(100vh-88px)] bg-[#F2F6F3] flex items-center justify-center p-4 relative overflow-hidden">
        {/* Decorative Background */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-[#16865D]/40 rounded-full mix-blend-multiply filter blur-3xl opacity-20 translate-x-1/2 -translate-y-1/2"></div>
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-green-400 rounded-full mix-blend-multiply filter blur-3xl opacity-20 -translate-x-1/2 translate-y-1/2"></div>

        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-8 relative z-10 border border-[#D9E2DC]"
        >
          <div className="text-center mb-8">
            <h2 className="text-3xl font-extrabold text-[#102A43] mb-2">Verify Your Account</h2>
            <p className="text-gray-500 text-sm">Secure your account in a few simple steps.</p>
          </div>

          {/* Progress Indicator */}
          <div className="flex justify-center items-center mb-10">
            <div className={`flex flex-col items-center text-[#16865D]`}>
              <div className={`w-10 h-10 rounded-full flex items-center justify-center mb-2 bg-[#E6F4EE]`}>
                <Mail className="w-5 h-5" />
              </div>
              <span className="text-xs font-semibold">Email Verification</span>
            </div>
          </div>

          {error && (
            <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className="mb-6 p-4 bg-red-50 border-l-4 border-red-500 rounded flex items-start">
              <AlertCircle className="w-5 h-5 text-red-500 mr-2 shrink-0 mt-0.5" />
              <p className="text-sm text-red-700">{error}</p>
            </motion.div>
          )}

          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.form key="step1" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} onSubmit={verifyEmailOtp}>
                <div className="text-center mb-6">
                  <p className="text-[#52606D]">Enter the 6-digit OTP sent to</p>
                  <p className="font-bold text-[#263238]">{emailParam}</p>
                </div>

                <div className="mb-6">
                  <input 
                    type="text" 
                    maxLength="6"
                    placeholder="Enter Email OTP" 
                    className="w-full text-center text-2xl tracking-[0.5em] bg-[#F2F6F3] border border-[#D9E2DC] text-[#102A43] rounded-xl px-4 py-4 focus:ring-2 focus:ring-[#16865D] focus:border-transparent outline-none transition-all" 
                    value={otp} 
                    onChange={e => setOtp(e.target.value.replace(/\D/g, ''))} 
                    required 
                  />
                </div>

                <button 
                  type="submit" 
                  disabled={loading || otp.length !== 6}
                  className="w-full bg-[#102A43] text-white font-bold py-4 rounded-xl shadow-lg hover:bg-[#0B1F33] transition-all flex items-center justify-center disabled:opacity-70"
                >
                  {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Verify Email'}
                </button>

                <div className="mt-6 text-center text-sm">
                  {countdown > 0 ? (
                    <span className="text-gray-500">Resend available in {formatTime(countdown)}</span>
                  ) : (
                    <button type="button" onClick={sendEmailOtp} className="text-[#16865D] font-semibold hover:underline">Resend OTP</button>
                  )}
                </div>
              </motion.form>
            )}
          </AnimatePresence>

        </motion.div>
      </div>
    </PageTransition>
  );
}
