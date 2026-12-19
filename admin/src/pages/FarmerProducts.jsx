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
            <thead className="bg-gray-50">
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
                        <div className="text-sm font-medium text-gray-900">{product.name}</div>
                        <div className="text-sm text-gray-500">{product.category}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">{product.farmer.name}</div>
                    <div className="text-sm text-gray-500">{product.farmer.phone}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">{product.farmLocation}, {product.district}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900 font-bold">₹{product.expectedPrice} / {product.priceUnit}</div>
                    <div className="text-sm text-gray-500">{product.availableQty} {product.unit}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full 
                      ${product.status === 'SUBMITTED' ? 'bg-yellow-100 text-yellow-800' : 
                        product.status === 'UNDER_REVIEW' ? 'bg-blue-100 text-blue-800' :
                        product.status === 'SHORTLISTED' ? 'bg-green-100 text-green-800' : 
                        product.status === 'REJECTED' ? 'bg-red-100 text-red-800' : 'bg-gray-100 text-gray-800'}`}>
                      {product.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex space-x-2">
                      <button onClick={() => updateStatus(product.id, 'SHORTLISTED')} className="text-green-600 hover:text-green-900 border border-green-600 px-2 py-1 rounded text-xs">Approve</button>
                      <button onClick={() => updateStatus(product.id, 'REJECTED')} className="text-red-600 hover:text-red-900 border border-red-600 px-2 py-1 rounded text-xs">Reject</button>
                      <button onClick={() => openEnquiryModal(product)} className="text-blue-600 hover:text-blue-900 border border-blue-600 px-2 py-1 rounded text-xs flex items-center gap-1"><MessageSquare size={14}/> Enquire</button>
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
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                <X size={24} />
              </button>
            </div>
            <form onSubmit={handleEnquirySubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">Required Quantity ({selectedProduct.unit})</label>
                  <input type="number" required value={enquiryForm.reqQuantity} onChange={(e) => setEnquiryForm({...enquiryForm, reqQuantity: e.target.value})} className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:ring-blue-500 focus:border-blue-500 sm:text-sm" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Target Price (₹ / {selectedProduct.priceUnit})</label>
                  <input type="number" required value={enquiryForm.targetPrice} onChange={(e) => setEnquiryForm({...enquiryForm, targetPrice: e.target.value})} className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:ring-blue-500 focus:border-blue-500 sm:text-sm" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Required Delivery Date</label>
                  <input type="date" required value={enquiryForm.reqDeliveryDate} onChange={(e) => setEnquiryForm({...enquiryForm, reqDeliveryDate: e.target.value})} className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:ring-blue-500 focus:border-blue-500 sm:text-sm" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Delivery Location</label>
                  <input type="text" required value={enquiryForm.deliveryLoc} onChange={(e) => setEnquiryForm({...enquiryForm, deliveryLoc: e.target.value})} className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:ring-blue-500 focus:border-blue-500 sm:text-sm" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Required Grade/Quality</label>
                  <input type="text" value={enquiryForm.reqGrade} onChange={(e) => setEnquiryForm({...enquiryForm, reqGrade: e.target.value})} className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:ring-blue-500 focus:border-blue-500 sm:text-sm" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Packaging Requirements</label>
                  <input type="text" value={enquiryForm.packagingReq} onChange={(e) => setEnquiryForm({...enquiryForm, packagingReq: e.target.value})} className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:ring-blue-500 focus:border-blue-500 sm:text-sm" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Message to Farmer</label>
                <textarea rows="3" value={enquiryForm.message} onChange={(e) => setEnquiryForm({...enquiryForm, message: e.target.value})} className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:ring-blue-500 focus:border-blue-500 sm:text-sm" placeholder="Enter any initial negotiation message or conditions..."></textarea>
              </div>
              <div className="pt-4 flex justify-end gap-3">
                <button type="button" onClick={() => setIsModalOpen(false)} className="bg-white border border-gray-300 rounded-md shadow-sm py-2 px-4 inline-flex justify-center text-sm font-medium text-gray-700 hover:bg-gray-50">Cancel</button>
                <button type="submit" className="bg-blue-600 border border-transparent rounded-md shadow-sm py-2 px-4 inline-flex justify-center text-sm font-medium text-white hover:bg-blue-700">Send Enquiry</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
