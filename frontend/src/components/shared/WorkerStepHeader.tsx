/**
 * WorkerStepHeader — Shared 2-step header for worker scan screens
 *
 * Provides a consistent header with:
 * - Back arrow button (←) on the left
 * - Page title in the center-left
 * - Profile avatar on the right
 * - A "1 Resi — 2 Produk" step indicator below the header
 *
 * Used by:
 *   - ResiScan.tsx   (activeStep={1})
 *   - ProdukScan.tsx (activeStep={2})
 *
 * Per design-system.md: no emoji, no exclamation points
 */

import { useNavigate } from 'react-router-dom';

interface WorkerStepHeaderProps {
  /** Page title shown in the header */
  title: string;
  /** Which step is currently active: 1 = Resi, 2 = Produk */
  activeStep: 1 | 2;
  /** Optional custom onClick for the back button (defaults to browser back) */
  onBack?: () => void;
}

export function WorkerStepHeader({ title, activeStep, onBack }: WorkerStepHeaderProps) {
  const navigate = useNavigate();

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else {
      navigate(-1); // browser back
    }
  };

  return (
    <>
      {/* Header */}
      <header className="resi-scan-header">
        <div className="resi-scan-header__left">
          <button
            type="button"
            className="resi-scan-header__back-btn"
            onClick={handleBack}
            aria-label="Kembali"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M19 12H5M12 19l-7-7 7-7"/>
            </svg>
          </button>
          <h1 className="resi-scan-header__title">{title}</h1>
        </div>
        <div className="resi-scan-header__avatar">
          <div className="resi-scan-header__avatar-placeholder">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/>
            </svg>
          </div>
        </div>
      </header>

      {/* Step Indicator */}
      <div className="step-indicator">
        <div className={`step-indicator__item ${activeStep === 1 ? 'step-indicator__item--active' : 'step-indicator__item--completed'}`}>
          <div className="step-indicator__number">{activeStep === 1 ? '1' : <CheckIcon />}</div>
          <span className="step-indicator__label">Resi</span>
        </div>
        <div className="step-indicator__line"></div>
        <div className={`step-indicator__item ${activeStep === 2 ? 'step-indicator__item--active' : 'step-indicator__item--completed'}`}>
          <div className="step-indicator__number">{activeStep === 2 ? '2' : <CheckIcon />}</div>
          <span className="step-indicator__label">Produk</span>
        </div>
      </div>
    </>
  );
}

/** Simple checkmark SVG used inside a step number circle */
function CheckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12"/>
    </svg>
  );
}
