/**
 * SearchableDropdown Component
 *
 * A combobox-style dropdown where user can:
 * - Type to filter options
 * - Click to see all options
 * - Select from filtered list
 *
 * Per context.md: workers need fast data entry, this enables typing instead of scrolling
 */

import { useState, useRef, useEffect, useCallback } from 'react';
import { ChevronDown, ChevronUp, Search } from 'lucide-react';
import type { EnumOption } from '../../types';

interface SearchableDropdownProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: EnumOption[];
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  helpText?: string;
}

export function SearchableDropdown({
  label,
  value,
  onChange,
  options,
  placeholder = '— Ketik untuk mencari —',
  required = false,
  disabled = false,
  className = '',
  helpText,
}: SearchableDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  // Filter options based on search term
  const filteredOptions = options.filter((opt) =>
    opt.nama.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Get selected option
  const selectedOption = options.find((opt) => opt.nama === value);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
        setSearchTerm('');
        setHighlightedIndex(-1);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Scroll highlighted item into view
  useEffect(() => {
    if (highlightedIndex >= 0 && listRef.current) {
      const highlightedElement = listRef.current.children[highlightedIndex] as HTMLElement;
      if (highlightedElement) {
        highlightedElement.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [highlightedIndex]);

  const handleOpen = useCallback(() => {
    if (disabled) return;
    setIsOpen(true);
    setSearchTerm('');
    setHighlightedIndex(-1);
    setTimeout(() => inputRef.current?.focus(), 0);
  }, [disabled]);

  const handleClose = useCallback(() => {
    setIsOpen(false);
    setSearchTerm('');
    setHighlightedIndex(-1);
  }, []);

  const handleSelect = useCallback((optionName: string) => {
    onChange(optionName);
    handleClose();
  }, [onChange, handleClose]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (!isOpen) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
        e.preventDefault();
        handleOpen();
      }
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setHighlightedIndex((prev) =>
          prev < filteredOptions.length - 1 ? prev + 1 : prev
        );
        break;
      case 'ArrowUp':
        e.preventDefault();
        setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : -1));
        break;
      case 'Enter':
        e.preventDefault();
        if (highlightedIndex >= 0 && filteredOptions[highlightedIndex]) {
          handleSelect(filteredOptions[highlightedIndex].nama);
        }
        break;
      case 'Escape':
        e.preventDefault();
        handleClose();
        break;
      case 'Tab':
        handleClose();
        break;
    }
  }, [isOpen, filteredOptions, highlightedIndex, handleOpen, handleSelect, handleClose]);

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const term = e.target.value;
    setSearchTerm(term);
    setIsOpen(true);
    setHighlightedIndex(-1);

    // If exact match found, select it
    const exactMatch = options.find(
      (opt) => opt.nama.toLowerCase() === term.toLowerCase()
    );
    if (exactMatch) {
      onChange(exactMatch.nama);
      setSearchTerm('');
    }
  }, [options, onChange]);

  const handleClear = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    onChange('');
    setSearchTerm('');
    inputRef.current?.focus();
  }, [onChange]);

  return (
    <div className={`searchable-dropdown ${className}`} ref={dropdownRef}>
      <label className="searchable-dropdown__label">
        {label}
        {required && <span className="searchable-dropdown__required">*</span>}
      </label>

      <div
        className={`searchable-dropdown__control ${isOpen ? 'searchable-dropdown__control--open' : ''} ${disabled ? 'searchable-dropdown__control--disabled' : ''}`}
        onClick={handleOpen}
        onKeyDown={handleKeyDown}
        role="combobox"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-disabled={disabled}
        tabIndex={disabled ? -1 : 0}
      >
        <div className="searchable-dropdown__input-wrapper">
          {isOpen ? (
            <Search size={16} className="searchable-dropdown__search-icon" />
          ) : (
            <span className="searchable-dropdown__placeholder-icon">
              {selectedOption ? '' : '🔍'}
            </span>
          )}
          <input
            ref={inputRef}
            type="text"
            className="searchable-dropdown__input"
            value={isOpen ? searchTerm : (selectedOption?.nama ?? '')}
            onChange={handleInputChange}
            onFocus={handleOpen}
            placeholder={selectedOption ? '' : placeholder}
            disabled={disabled}
            aria-label={label}
            autoComplete="off"
          />
          {value && isOpen && (
            <button
              type="button"
              className="searchable-dropdown__clear"
              onClick={handleClear}
              aria-label="Hapus pilihan"
            >
              ×
            </button>
          )}
          <span className="searchable-dropdown__arrow">
            {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </span>
        </div>

        {isOpen && (
          <ul
            ref={listRef}
            className="searchable-dropdown__list"
            role="listbox"
          >
            {filteredOptions.length === 0 ? (
              <li className="searchable-dropdown__empty">
                Tidak ada hasil
              </li>
            ) : (
              filteredOptions.map((option, index) => (
                <li
                  key={option.id}
                  className={`searchable-dropdown__option ${index === highlightedIndex ? 'searchable-dropdown__option--highlighted' : ''} ${option.nama === value ? 'searchable-dropdown__option--selected' : ''}`}
                  role="option"
                  aria-selected={option.nama === value}
                  onClick={() => handleSelect(option.nama)}
                  onMouseEnter={() => setHighlightedIndex(index)}
                >
                  {option.nama}
                  {option.nama === value && (
                    <span className="searchable-dropdown__check">✓</span>
                  )}
                </li>
              ))
            )}
          </ul>
        )}
      </div>

      {helpText && (
        <p className="searchable-dropdown__help">{helpText}</p>
      )}
    </div>
  );
}
