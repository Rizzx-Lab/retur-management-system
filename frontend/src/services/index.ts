/**
 * API Services - Frontend API integration layer
 *
 * Central axios instance with auth interceptor + barrel exports.
 *
 * IMPORTANT: semua API service (resiApi, produkApi, dll.) HARUS menggunakan
 * instance 'api' dari file ini agar request interceptor (AuthContext) berjalan.
 * DILARANG pakai fetch() langsung di dalam service files.
 *
 * NOTE: Content-Type is NOT set globally. Per-request Content-Type rules:
 *   - FormData bodies (file uploads): axios auto-sets multipart/form-data; boundary=...
 *     The request interceptor below removes any stale default Content-Type so axios
 *     can do this correctly. Do NOT add a global 'Content-Type': 'application/json'
 *     default — it would break FormData uploads (axios 1.x sends 'Content-Type: undefined'
 *     instead of removing it, corrupting the multipart body).
 *   - JSON object bodies: each service function sets 'Content-Type': 'application/json'
 *     explicitly per-request. See produkApi.ts and resiApi.ts.
 */

import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api';

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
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
  // Remove any default Content-Type when sending FormData — axios will auto-set
  // multipart/form-data; boundary=... correctly for FormData bodies. Without this,
  // axios 1.x sends 'Content-Type: undefined' (not removed, just set to undefined),
  // causing the Laravel backend to treat the multipart body as JSON and lose the
  // uploaded file field.
  if (config.data instanceof FormData) {
    delete config.headers['Content-Type'];
  }
  return config;
});

export * from './resiApi';
export * from './imageResize';
export * from './produkApi';
export * from './dashboardApi';
export * from './masterDataApi';
export * from './userApi';
