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
  /** Array of completed step numbers (e.g., [1] means step 1 is completed) */
  completedSteps?: number[];
  /** Optional custom onClick for the back button (defaults to browser back) */
  onBack?: () => void;
}

export function WorkerStepHeader({ title, activeStep, completedSteps = [], onBack }: WorkerStepHeaderProps) {
  const navigate = useNavigate();

  const isStepCompleted = (step: number) => completedSteps.includes(step);

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else {
      navigate(-1); // browser back
    }
  };

  // Determine step state: 'active' | 'completed' | 'pending'
  const getStep1State = () => {
    if (activeStep === 1) return 'active';
    if (isStepCompleted(1)) return 'completed';
    return 'pending';
  };

  const getStep2State = () => {
    if (activeStep === 2) return 'active';
    if (isStepCompleted(2)) return 'completed';
    return 'pending';
  };

  const getStepClass = (state: 'active' | 'completed' | 'pending') => {
    return `step-indicator__item--${state}`;
  };

  const renderStepNumber = (step: number, state: 'active' | 'completed' | 'pending') => {
    if (state === 'completed') {
      return <CheckIcon />;
    }
    return String(step);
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
        {/* Step 1: Resi */}
        <div className={`step-indicator__item ${getStepClass(getStep1State())}`}>
          <div className="step-indicator__number">{renderStepNumber(1, getStep1State())}</div>
          <span className="step-indicator__label">Resi</span>
        </div>
        <div className="step-indicator__line"></div>
        {/* Step 2: Produk */}
        <div className={`step-indicator__item ${getStepClass(getStep2State())}`}>
          <div className="step-indicator__number">{renderStepNumber(2, getStep2State())}</div>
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
