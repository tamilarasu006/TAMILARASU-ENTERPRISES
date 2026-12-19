import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import { X, MessageSquare } from 'lucide-react';

export default function FarmerProducts() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [enquiryForm, setEnquiryForm] = useState({
    reqQuantity: '', targetPrice: '', reqDeliveryDate: '', deliveryLoc: '', reqGrade: '', packagingReq: '', message: ''
  });
  const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:5000' : '');

  const fetchProducts = async () => {
    try {
      const token = localStorage.getItem('adminToken');
      const res = await axios.get(`${API_URL}/api/admin/farmers/products`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.data.success) {
        setProducts(res.data.data);
      }
    } catch (error) {
      toast.error('Failed to fetch farmer products');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const updateStatus = async (id, status) => {
    try {
      const token = localStorage.getItem('adminToken');
      const res = await axios.patch(`${API_URL}/api/admin/farmers/products/${id}/status`, { status }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.data.success) {
        toast.success(`Status updated to ${status}`);
        fetchProducts(); // refresh
      }
    } catch (error) {
      toast.error('Failed to update status');
    }
  };

  const openEnquiryModal = (product) => {
    setSelectedProduct(product);
    setEnquiryForm({ reqQuantity: product.availableQty || '', targetPrice: product.expectedPrice || '', reqDeliveryDate: '', deliveryLoc: '', reqGrade: product.grade || '', packagingReq: '', message: '' });
    setIsModalOpen(true);
  };

  const handleEnquirySubmit = async (e) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('adminToken');
      const payload = { ...enquiryForm, farmerProductId: selectedProduct.id };
      const res = await axios.post(`${API_URL}/api/admin/farmers/enquiries`, payload, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.data.success) {
        toast.success('Enquiry sent to farmer!');
        setIsModalOpen(false);
        fetchProducts(); // Update status
      }
    } catch (error) {
      toast.error('Failed to send enquiry');
    }
  };

  if (loading) return <div>Loading farmer products...</div>;

  return (
    <div className="bg-white p-6 rounded-lg shadow">
      <h2 className="text-2xl font-bold mb-6">Farmer Products Under Review</h2>
      
      {products.length === 0 ? (
        <p className="text-gray-500">No products submitted by farmers yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-[#F2F6F3]">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Product</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Farmer</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Details</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Price/Qty</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {products.map((product) => (
                <tr key={product.id}>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className="flex-shrink-0 h-10 w-10">
                        {product.images && product.images.length > 0 ? (
                          <img className="h-10 w-10 rounded-full object-cover" src={product.images[0].url} alt="" />
                        ) : (
                          <div className="h-10 w-10 rounded-full bg-gray-200 flex items-center justify-center">No Img</div>
                        )}
                      </div>
                      <div className="ml-4">
                        <div className="text-sm font-medium text-[#102A43]">{product.name}</div>
                        <div className="text-sm text-gray-500">{product.category}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-[#102A43]">{product.farmer.name}</div>
                    <div className="text-sm text-gray-500">{product.farmer.phone}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-[#102A43]">{product.farmLocation}, {product.district}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-[#102A43] font-bold">₹{product.expectedPrice} / {product.priceUnit}</div>
                    <div className="text-sm text-gray-500">{product.availableQty} {product.unit}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full 
                      ${product.status === 'SUBMITTED' ? 'bg-[#FBF4E4] text-yellow-800' : 
                        product.status === 'UNDER_REVIEW' ? 'bg-[#E6F4EE] text-[#102A43]' :
                        product.status === 'SHORTLISTED' ? 'bg-[#E6F4EE] text-[#102A43]' : 
                        product.status === 'REJECTED' ? 'bg-red-100 text-red-800' : 'bg-[#F2F6F3] text-[#263238]'}`}>
                      {product.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex space-x-2">
                      <button onClick={() => updateStatus(product.id, 'SHORTLISTED')} className="text-[#16865D] hover:text-[#102A43] border border-green-600 px-2 py-1 rounded text-xs">Approve</button>
                      <button onClick={() => updateStatus(product.id, 'REJECTED')} className="text-red-600 hover:text-red-900 border border-red-600 px-2 py-1 rounded text-xs">Reject</button>
                      <button onClick={() => openEnquiryModal(product)} className="text-[#16865D] hover:text-[#102A43] border border-blue-600 px-2 py-1 rounded text-xs flex items-center gap-1"><MessageSquare size={14}/> Enquire</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Enquiry Modal */}
      {isModalOpen && selectedProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center p-6 border-b">
              <h3 className="text-lg font-bold">Create Enquiry for {selectedProduct.name}</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-[#52606D]">
                <X size={24} />
              </button>
            </div>
            <form onSubmit={handleEnquirySubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-[#263238]">Required Quantity ({selectedProduct.unit})</label>
                  <input type="number" required value={enquiryForm.reqQuantity} onChange={(e) => setEnquiryForm({...enquiryForm, reqQuantity: e.target.value})} className="mt-1 block w-full border border-[#CBD5CE] rounded-md shadow-sm py-2 px-3 focus:ring-[#16865D] focus:border-[#16865D] sm:text-sm" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#263238]">Target Price (₹ / {selectedProduct.priceUnit})</label>
                  <input type="number" required value={enquiryForm.targetPrice} onChange={(e) => setEnquiryForm({...enquiryForm, targetPrice: e.target.value})} className="mt-1 block w-full border border-[#CBD5CE] rounded-md shadow-sm py-2 px-3 focus:ring-[#16865D] focus:border-[#16865D] sm:text-sm" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#263238]">Required Delivery Date</label>
                  <input type="date" required value={enquiryForm.reqDeliveryDate} onChange={(e) => setEnquiryForm({...enquiryForm, reqDeliveryDate: e.target.value})} className="mt-1 block w-full border border-[#CBD5CE] rounded-md shadow-sm py-2 px-3 focus:ring-[#16865D] focus:border-[#16865D] sm:text-sm" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#263238]">Delivery Location</label>
                  <input type="text" required value={enquiryForm.deliveryLoc} onChange={(e) => setEnquiryForm({...enquiryForm, deliveryLoc: e.target.value})} className="mt-1 block w-full border border-[#CBD5CE] rounded-md shadow-sm py-2 px-3 focus:ring-[#16865D] focus:border-[#16865D] sm:text-sm" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#263238]">Required Grade/Quality</label>
                  <input type="text" value={enquiryForm.reqGrade} onChange={(e) => setEnquiryForm({...enquiryForm, reqGrade: e.target.value})} className="mt-1 block w-full border border-[#CBD5CE] rounded-md shadow-sm py-2 px-3 focus:ring-[#16865D] focus:border-[#16865D] sm:text-sm" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#263238]">Packaging Requirements</label>
                  <input type="text" value={enquiryForm.packagingReq} onChange={(e) => setEnquiryForm({...enquiryForm, packagingReq: e.target.value})} className="mt-1 block w-full border border-[#CBD5CE] rounded-md shadow-sm py-2 px-3 focus:ring-[#16865D] focus:border-[#16865D] sm:text-sm" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-[#263238]">Message to Farmer</label>
                <textarea rows="3" value={enquiryForm.message} onChange={(e) => setEnquiryForm({...enquiryForm, message: e.target.value})} className="mt-1 block w-full border border-[#CBD5CE] rounded-md shadow-sm py-2 px-3 focus:ring-[#16865D] focus:border-[#16865D] sm:text-sm" placeholder="Enter any initial negotiation message or conditions..."></textarea>
              </div>
              <div className="pt-4 flex justify-end gap-3">
                <button type="button" onClick={() => setIsModalOpen(false)} className="bg-white border border-[#CBD5CE] rounded-md shadow-sm py-2 px-4 inline-flex justify-center text-sm font-medium text-[#263238] hover:bg-[#F2F6F3]">Cancel</button>
                <button type="submit" className="bg-[#16865D] border border-transparent rounded-md shadow-sm py-2 px-4 inline-flex justify-center text-sm font-medium text-white hover:bg-[#16865D]">Send Enquiry</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
