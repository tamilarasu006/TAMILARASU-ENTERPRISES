import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'react-hot-toast';
import { Leaf, MessageCircle, Send, CheckCircle2, Package, MapPin, IndianRupee, Calendar } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function FarmerEnquiries() {
  const [enquiries, setEnquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedEnquiry, setSelectedEnquiry] = useState(null);
  const [replyMessage, setReplyMessage] = useState('');
  const [sending, setSending] = useState(false);
  const { user } = useAuth();
  
  const API_URL = import.meta.env.VITE_API_URL || '';

  const fetchEnquiries = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await axios.get(`${API_URL}/api/farmers/enquiries`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.data.success) {
        setEnquiries(res.data.data);
      }
    } catch (error) {
      toast.error('Failed to load enquiries');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEnquiries();
  }, []);

  const handleReply = async (e) => {
    e.preventDefault();
    if (!replyMessage.trim()) return;
    setSending(true);
    try {
      const token = localStorage.getItem('token');
      const res = await axios.post(`${API_URL}/api/farmers/enquiries/${selectedEnquiry.id}/messages`, { message: replyMessage }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.data.success) {
        toast.success('Reply sent!');
        setReplyMessage('');
        // Append new message locally
        const newMsg = res.data.data;
        setSelectedEnquiry({
          ...selectedEnquiry,
          messages: [...(selectedEnquiry.messages || []), newMsg]
        });
        fetchEnquiries(); // background refresh
      }
    } catch (error) {
      toast.error('Failed to send reply');
    } finally {
      setSending(false);
    }
  };

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-[#F2F6F3]">
      <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1 }} className="text-[#16865D]">
        <Leaf size={48} />
      </motion.div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F2F6F3] via-white to-[#F2F6F3] pt-32 pb-12 relative overflow-x-hidden">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 0.1 }} className="absolute -top-24 -left-24">
        <Leaf size={400} className="text-[#102A43] -rotate-12" />
      </motion.div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="mb-8">
          <h2 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-[#102A43] to-[#116D4B]">
            Business Enquiries
          </h2>
          <p className="mt-2 text-[#52606D] font-medium">Review and negotiate purchase requests from administrators.</p>
        </motion.div>

        {enquiries.length === 0 ? (
          <div className="bg-white/80 backdrop-blur-xl shadow-xl rounded-3xl p-12 text-center border border-white">
            <MessageCircle size={64} className="mx-auto text-green-200 mb-4" />
            <h3 className="text-2xl font-bold text-[#263238] mb-2">No Enquiries Yet</h3>
            <p className="text-gray-500">When the admin shortlists your products, their requests will appear here.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Enquiry List */}
            <div className="lg:col-span-1 space-y-4">
              {enquiries.map((enq, idx) => (
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.1 }}
                  key={enq.id}
                  onClick={() => setSelectedEnquiry(enq)}
                  className={`p-5 rounded-2xl cursor-pointer transition-all border ${
                    selectedEnquiry?.id === enq.id 
                      ? 'bg-gradient-to-br from-[#16865D] to-[#116D4B] text-white shadow-lg border-transparent' 
                      : 'bg-white/80 backdrop-blur border-white shadow-sm hover:shadow-md text-[#263238]'
                  }`}
                >
                  <div className="flex justify-between items-start mb-2">
                    <h4 className="font-bold truncate pr-2">{enq.farmerProduct.name}</h4>
                    <span className={`text-xs px-2 py-1 rounded-full font-bold whitespace-nowrap ${
                      selectedEnquiry?.id === enq.id ? 'bg-white/20 text-white' : 'bg-[#E6F4EE] text-[#102A43]'
                    }`}>
                      {enq.status}
                    </span>
                  </div>
                  <p className={`text-sm mb-1 ${selectedEnquiry?.id === enq.id ? 'text-green-50' : 'text-gray-500'}`}>
                    {enq.enquiryNumber}
                  </p>
                  <div className={`text-sm font-semibold flex justify-between ${selectedEnquiry?.id === enq.id ? 'text-white' : 'text-[#16865D]'}`}>
                    <span>{enq.reqQuantity} {enq.farmerProduct.unit}</span>
                    <span>₹{enq.targetPrice} / {enq.farmerProduct.priceUnit}</span>
                  </div>
                </motion.div>
              ))}
            </div>

            {/* Enquiry Details / Chat */}
            <div className="lg:col-span-2">
              {selectedEnquiry ? (
                <motion.div
                  key={selectedEnquiry.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-white/90 backdrop-blur-xl rounded-3xl shadow-xl border border-white overflow-hidden flex flex-col h-[600px]"
                >
                  {/* Header */}
                  <div className="bg-gradient-to-r from-[#F2F6F3] to-[#F2F6F3] p-6 border-b border-[#D9E2DC]">
                    <h3 className="text-2xl font-bold text-[#263238] mb-4">{selectedEnquiry.farmerProduct.name} - Requirements</h3>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="flex items-center gap-2 text-sm text-[#52606D]">
                        <Package className="text-[#16865D] w-4 h-4" />
                        <div><p className="text-xs text-gray-400">Req. Qty</p><p className="font-bold text-[#263238]">{selectedEnquiry.reqQuantity} {selectedEnquiry.farmerProduct.unit}</p></div>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-[#52606D]">
                        <IndianRupee className="text-[#16865D] w-4 h-4" />
                        <div><p className="text-xs text-gray-400">Target Price</p><p className="font-bold text-[#263238]">₹{selectedEnquiry.targetPrice}</p></div>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-[#52606D]">
                        <MapPin className="text-[#16865D] w-4 h-4" />
                        <div><p className="text-xs text-gray-400">Delivery Loc</p><p className="font-bold text-[#263238] truncate" title={selectedEnquiry.deliveryLoc}>{selectedEnquiry.deliveryLoc}</p></div>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-[#52606D]">
                        <Calendar className="text-[#16865D] w-4 h-4" />
                        <div><p className="text-xs text-gray-400">Req. Date</p><p className="font-bold text-[#263238]">{new Date(selectedEnquiry.reqDeliveryDate).toLocaleDateString()}</p></div>
                      </div>
                    </div>
                  </div>

                  {/* Chat Area */}
                  <div className="flex-1 p-6 overflow-y-auto space-y-4 bg-[#F2F6F3]/50">
                    {selectedEnquiry.messages && selectedEnquiry.messages.length > 0 ? (
                      selectedEnquiry.messages.map((msg, i) => {
                        const isMe = msg.senderId === user.id;
                        return (
                          <div key={i} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                            <div className={`max-w-[75%] p-4 rounded-2xl ${
                              isMe 
                                ? 'bg-gradient-to-r from-[#16865D] to-[#116D4B] text-white rounded-tr-sm shadow-md' 
                                : 'bg-white border border-[#D9E2DC] text-[#263238] rounded-tl-sm shadow-sm'
                            }`}>
                              <p className="text-sm whitespace-pre-wrap">{msg.message}</p>
                              <span className={`text-[10px] block mt-2 text-right ${isMe ? 'text-green-100' : 'text-gray-400'}`}>
                                {new Date(msg.createdAt).toLocaleString()}
                              </span>
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div className="text-center text-gray-400 py-10">No messages yet.</div>
                    )}
                  </div>

                  {/* Input Area */}
                  <div className="p-4 bg-white border-t border-[#D9E2DC]">
                    <form onSubmit={handleReply} className="flex gap-2">
                      <input
                        type="text"
                        value={replyMessage}
                        onChange={(e) => setReplyMessage(e.target.value)}
                        placeholder="Type your response to the admin..."
                        className="flex-1 bg-[#F2F6F3] border border-[#D9E2DC] rounded-full px-6 py-3 focus:outline-none focus:ring-2 focus:ring-[#16865D] focus:border-transparent transition-all"
                      />
                      <button 
                        type="submit" 
                        disabled={sending || !replyMessage.trim()}
                        className="bg-gradient-to-r from-[#16865D] to-[#116D4B] text-white p-3 rounded-full hover:shadow-lg disabled:opacity-50 transition-all flex items-center justify-center w-12 h-12"
                      >
                        <Send className="w-5 h-5" />
                      </button>
                    </form>
                  </div>
                </motion.div>
              ) : (
                <div className="h-full flex items-center justify-center bg-white/50 backdrop-blur rounded-3xl border border-white border-dashed text-gray-400">
                  Select an enquiry to view details
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
