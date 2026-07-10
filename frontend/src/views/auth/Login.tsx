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
            <span className="material-symbols-outlined login-brand__icon">inventory_2</span>
          </div>
          <h1 className="login-brand__title">ReturApp</h1>
          <div className="login-brand__badge">
            <span className="material-symbols-outlined login-brand__badge-icon">devices</span>
            <span>WORKER EDITION</span>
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
        <p className="login-footer__version">ReturApp v2.4.0</p>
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
