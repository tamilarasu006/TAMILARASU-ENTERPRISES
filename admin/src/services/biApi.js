import axios from 'axios';

export const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:5000' : '');

const getHeaders = () => {
  const token = localStorage.getItem('adminToken');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const cleanParams = (params = {}) => {
  const out = {};
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '' && v !== 'ALL') {
      out[k] = v;
    }
  });
  return out;
};

export const biGet = async (path, params = {}) => {
  const res = await axios.get(`${API_URL}/api/bi${path}`, {
    headers: getHeaders(),
    params: cleanParams(params),
  });
  return res.data;
};

export const biPost = async (path, body = {}, params = {}) => {
  const res = await axios.post(`${API_URL}/api/bi${path}`, body, {
    headers: getHeaders(),
    params: cleanParams(params),
  });
  return res.data;
};

export const biPut = async (path, body = {}) => {
  const res = await axios.put(`${API_URL}/api/bi${path}`, body, {
    headers: getHeaders(),
  });
  return res.data;
};

export const biDownloadExport = async (reportType, format, params = {}) => {
  const res = await axios.get(`${API_URL}/api/bi/reports/${reportType}/export`, {
    headers: getHeaders(),
    params: cleanParams({ ...params, format }),
    responseType: 'blob',
  });
  const ext = format === 'excel' ? 'xlsx' : format;
  const filename = `TAMILARASU_BI_${reportType}_${new Date().toISOString().slice(0, 10)}.${ext}`;
  const url = window.URL.createObjectURL(new Blob([res.data]));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};
