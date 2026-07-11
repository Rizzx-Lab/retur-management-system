/**
 * Login - Authentication page for Worker and Admin/Atasan
 * Material Design 3 with mesh gradient background
 * Responsive: optimized for both mobile and desktop
 */

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export const Login: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const redirectTo = await login(email, password);
      navigate(redirectTo); // /worker atau /dashboard
    } catch (err: any) {
      // Extract the most helpful error message from Laravel's 422 response.
      // Laravel returns validation errors in:
      //   { errors: { field: ["message"] } }  for field-level errors
      //   { message: "..." }                  for custom thrown errors
      //   { message: "The email field is required." }  for built-in validation
      const data = err.response?.data;
      const errorMsg =
        // 1. Field-specific validation error (e.g. email field has a custom message)
        data?.errors?.email?.[0] ||
        // 2. Any other field-specific validation error (catch-all for unknown fields)
        Object.values(data?.errors || {}).flat()[0] ||
        // 3. Top-level message from ValidationException or server error
        data?.message ||
        // 4. Fallback for truly unexpected errors (network failure, etc.)
        'Terjadi kesalahan. Coba lagi.';

      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const togglePassword = () => {
    setShowPassword(!showPassword);
  };

  return (
    <div className="login-page">
      {/* Animated Background */}
      <div className="login-bg">
        <div className="login-bg__gradient login-bg__gradient--teal" />
        <div className="login-bg__gradient login-bg__gradient--blue" />
      </div>

      {/* Main Content */}
      <main className="login-main">
        {/* Brand Identity - Left side on desktop */}
        <div className="login-brand">
          <div className="login-brand__logo">
            <svg width="120" height="120" viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <linearGradient id="loginBg" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stop-color="#1BC7B5"/>
                  <stop offset="100%" stop-color="#0B8577"/>
                </linearGradient>
                <linearGradient id="coreGrad2" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stop-color="#FFFFFF"/>
                  <stop offset="100%" stop-color="#E9FBF8"/>
                </linearGradient>
              </defs>
              <rect width="200" height="200" rx="45" fill="url(#loginBg)"/>
              <g fill="none" stroke="#FFFFFF" stroke-linecap="round" opacity="0.85">
                <path d="M100 40 A60 60 0 0 1 155 75" stroke-width="5"/>
                <path d="M159 118 A60 60 0 0 1 129 162" stroke-width="5"/>
                <path d="M70 160 A60 60 0 0 1 42 108" stroke-width="5"/>
              </g>
              <circle cx="100" cy="40" r="7" fill="#FFFFFF"/>
              <circle cx="159" cy="118" r="7" fill="#FFFFFF"/>
              <circle cx="70" cy="160" r="7" fill="#FFFFFF"/>
              <path d="M42 108 A60 60 0 0 1 60 66" fill="none" stroke="#FF7A55" stroke-width="6" stroke-linecap="round"/>
              <path d="M60 66 l-3 12 l-13 -4 Z" fill="#FF7A55"/>
              <circle cx="100" cy="100" r="34" fill="url(#coreGrad2)"/>
              <g transform="translate(82, 83)">
                <path d="M0 9 L17 0 L34 9 L34 30 L17 39 L0 30 Z" fill="none" stroke="#0B8577" stroke-width="3.5" stroke-linejoin="round"/>
                <path d="M0 9 L17 18 L34 9 M17 18 L17 39" fill="none" stroke="#0B8577" stroke-width="3.5" stroke-linejoin="round"/>
              </g>
            </svg>
          </div>
          <h1 className="login-brand__title">Aaron</h1>
          <h1 className="login-brand__returhub">Retur<span className="login-brand__hub">Hub</span></h1>
          <div className="login-brand__badge">
            <span className="material-symbols-outlined login-brand__badge-icon">inventory_2</span>
            <span className="login-brand__badge-line1">Sistem Pencatatan Retur</span>
            <span className="login-brand__badge-line2">PT AARON INNOVATION INDONESIA</span>
          </div>
        </div>

        {/* Login Form Card - Right side on desktop */}
        <div className="login-form-wrapper">
          <section className="login-card">
            <header className="login-card__header">
              <h2 className="login-card__title">Selamat Datang Kembali</h2>
              <p className="login-card__subtitle">
                Masuk untuk mulai mendata paket return hari ini.
              </p>
            </header>

            <form className="login-form" onSubmit={handleSubmit}>
              {/* Email Input */}
              <div className="form-group">
                <label className="form-label" htmlFor="email">
                  Email Karyawan
                </label>
                <div className="input-wrapper">
                  <span className="material-symbols-outlined input-icon">mail</span>
                  <input
                    id="email"
                    type="email"
                    className="form-input"
                    placeholder="nama@perusahaan.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    disabled={loading}
                  />
                </div>
              </div>

              {/* Password Input */}
              <div className="form-group">
                <label className="form-label" htmlFor="password">
                  Kata Sandi
                </label>
                <div className="input-wrapper">
                  <span className="material-symbols-outlined input-icon">lock</span>
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    className="form-input"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    disabled={loading}
                  />
                  <button
                    type="button"
                    className="input-toggle"
                    onClick={togglePassword}
                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  >
                    <span className="material-symbols-outlined">
                      {showPassword ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Error Message */}
              {error && (
                <div className="login-error">
                  <span className="material-symbols-outlined">error</span>
                  <span>{error}</span>
                </div>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                className={`login-btn ${loading ? 'login-btn--loading' : ''}`}
                disabled={loading}
              >
                {loading ? (
                  <>
                    <span className="material-symbols-outlined login-btn__spinner">sync</span>
                    Memverifikasi...
                  </>
                ) : (
                  <>
                    Masuk Sekarang
                    <span className="material-symbols-outlined">login</span>
                  </>
                )}
              </button>
            </form>
          </section>

          {/* Security Info */}
          <div className="login-security">
            <span className="material-symbols-outlined login-security__icon">shield_person</span>
            <p className="login-security__text">
              Keamanan adalah prioritas kami. Pastikan Anda berada di jaringan gudang yang aman saat melakukan pemindaian.
            </p>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="login-footer">
        <p>Akun dikelola oleh Admin</p>
        <p className="login-footer__version">Aaron ReturHub v1.0.0</p>
      </footer>

      {/* Decorative Corner Visual (Desktop only) */}
      <div className="login-corner-decor">
        <div className="login-corner-decor__box">
          <div className="login-corner-decor__item login-corner-decor__item--1" />
          <div className="login-corner-decor__item login-corner-decor__item--2" />
          <div className="login-corner-decor__item login-corner-decor__item--3" />
          <div className="login-corner-decor__item login-corner-decor__item--4" />
          <div className="login-corner-decor__item login-corner-decor__item--5" />
        </div>
      </div>
    </div>
  );
};
