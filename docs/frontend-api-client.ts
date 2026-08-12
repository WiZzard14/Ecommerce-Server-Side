// Copy this file into your frontend and install axios.
import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export const authApi = {
  register: (body: unknown) => api.post('/auth/register', body),
  login: (body: unknown) => api.post('/auth/login', body),
  me: () => api.get('/auth/me'),
};

export const usersApi = {
  create: (body: unknown) => api.post('/users', body),
  list: (params?: Record<string, unknown>) => api.get('/users', { params }),
  get: (id: string) => api.get(`/users/${id}`),
  update: (id: string, body: unknown) => api.patch(`/users/${id}`, body),
  remove: (id: string) => api.delete(`/users/${id}`),
};

export const categoriesApi = {
  create: (body: unknown) => api.post('/categories', body),
  list: (params?: Record<string, unknown>) => api.get('/categories', { params }),
  get: (id: string) => api.get(`/categories/${id}`),
  update: (id: string, body: unknown) => api.patch(`/categories/${id}`, body),
  remove: (id: string) => api.delete(`/categories/${id}`),
};

export const productsApi = {
  create: (body: unknown) => api.post('/products', body),
  list: (params?: Record<string, unknown>) => api.get('/products', { params }),
  get: (id: string) => api.get(`/products/${id}`),
  update: (id: string, body: unknown) => api.patch(`/products/${id}`, body),
  remove: (id: string) => api.delete(`/products/${id}`),
};

export const reviewsApi = {
  create: (body: unknown) => api.post('/reviews', body),
  list: (params?: Record<string, unknown>) => api.get('/reviews', { params }),
  get: (id: string) => api.get(`/reviews/${id}`),
  update: (id: string, body: unknown) => api.patch(`/reviews/${id}`, body),
  remove: (id: string) => api.delete(`/reviews/${id}`),
};

export const ordersApi = {
  create: (body: unknown) => api.post('/orders', body),
  list: (params?: Record<string, unknown>) => api.get('/orders', { params }),
  get: (id: string) => api.get(`/orders/${id}`),
  update: (id: string, body: unknown) => api.patch(`/orders/${id}`, body),
  remove: (id: string) => api.delete(`/orders/${id}`),
};
