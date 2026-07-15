/**
 * API Services - Frontend API integration layer
 *
 * Central axios instance with auth interceptor + barrel exports.
 *
 * IMPORTANT: semua API service (resiApi, produkApi, dll.) HARUS menggunakan
 * instance 'api' dari file ini agar request interceptor (AuthContext) berjalan.
 * DILARANG pakai fetch() langsung di dalam service files.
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

// Interceptor: tambahkan token ke setiap request.
// Token dibaca dari sessionStorage, KONSISTEN dengan AuthContext yang menyimpan
// token di sana (sessionStorage = hilang saat tab ditutup).
api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('token');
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
