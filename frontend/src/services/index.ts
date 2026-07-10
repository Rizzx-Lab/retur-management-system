/**
 * API Services - Frontend API integration layer
 *
 * Services for communicating with Laravel backend:
 * - Resi/OCR service
 * - Product/Barcode service
 * - Dashboard service
 */

import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api';

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
});

// Interceptor: tambahkan token ke setiap request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export * from './resiApi';
export * from './imageResize';
export * from './produkApi';
export * from './dashboardApi';
export * from './masterDataApi';
export * from './userApi';
