"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  findFirstEnabledIndex,
  findInitialActiveIndex,
  findLastEnabledIndex,
  findNextEnabledIndex,
} from "@/lib/dropdown";
import { IconCheck } from "./icons";

export interface DropdownOption {
  value: string;
  label: string;
  sublabel?: string;
  disabled?: boolean;
}

export interface DropdownProps {
  value: string;
  onChange: (value: string) => void;
  options: DropdownOption[];
  placeholder?: string;
  className?: string;
  ariaLabel?: string;
  disabled?: boolean;
}

export default function Dropdown({
  value,
  onChange,
  options,
  placeholder = "Select an option…",
  className = "",
  ariaLabel,
  disabled = false,
}: DropdownProps) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listboxRef = useRef<HTMLUListElement>(null);
  const optionRefs = useRef<(HTMLLIElement | null)[]>([]);
  const baseId = useId();
  const listboxId = `${baseId}-listbox`;

  const selected = options.find((o) => o.value === value);

  function openMenu() {
    if (disabled) return;
    setActiveIndex(findInitialActiveIndex(options, value));
    setOpen(true);
  }

  function closeMenu(returnFocus = true) {
    setOpen(false);
    if (returnFocus) {
      requestAnimationFrame(() => buttonRef.current?.focus());
    }
  }

  function selectOption(opt: DropdownOption) {
    if (opt.disabled) return;
    onChange(opt.value);
    closeMenu(true);
  }

  // Focus listbox when opened and close on outside click
  useEffect(() => {
    if (!open) return;

    listboxRef.current?.focus();

    function handleClickOutside(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [open]);

  // Keep highlighted option scrolled into view
  useEffect(() => {
    if (open && activeIndex >= 0) {
      optionRefs.current[activeIndex]?.scrollIntoView({ block: "nearest" });
    }
  }, [open, activeIndex]);

  function handleButtonKeyDown(e: React.KeyboardEvent<HTMLButtonElement>) {
    if (disabled) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        openMenu();
      }
    }
  }

  function handleListboxKeyDown(e: React.KeyboardEvent<HTMLUListElement>) {
    switch (e.key) {
      case "ArrowDown": {
        e.preventDefault();
        setActiveIndex((prev) =>
          prev < 0 ? findFirstEnabledIndex(options) : findNextEnabledIndex(options, prev, 1)
        );
        break;
      }
      case "ArrowUp": {
        e.preventDefault();
        setActiveIndex((prev) =>
          prev < 0 ? findLastEnabledIndex(options) : findNextEnabledIndex(options, prev, -1)
        );
        break;
      }
      case "Home": {
        e.preventDefault();
        setActiveIndex(findFirstEnabledIndex(options));
        break;
      }
      case "End": {
        e.preventDefault();
        setActiveIndex(findLastEnabledIndex(options));
        break;
      }
      case "Enter":
      case " ": {
        e.preventDefault();
        const opt = activeIndex >= 0 ? options[activeIndex] : undefined;
        if (opt && !opt.disabled) {
          selectOption(opt);
        }
        break;
      }
      case "Escape": {
        e.preventDefault();
        closeMenu(true);
        break;
      }
      case "Tab": {
        setOpen(false);
        break;
      }
    }
  }

  return (
    <div ref={rootRef} className={`relative inline-block ${className}`}>
      {/* Trigger Button */}
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        onClick={() => (open ? closeMenu(true) : openMenu())}
        onKeyDown={handleButtonKeyDown}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-label={ariaLabel || placeholder}
        className={`flex w-full items-center justify-between gap-3 rounded-xl border bg-surface/90 px-3.5 py-2 text-xs font-medium text-ink transition select-none disabled:opacity-50 disabled:cursor-not-allowed ${
          open
            ? "border-accent/60 ring-1 ring-accent/30 shadow-[0_0_20px_-6px_rgba(94,240,136,0.25)]"
            : "border-line hover:border-line/90 hover:bg-surface"
        }`}
      >
        <span className="truncate">
          {selected ? selected.label : <span className="text-muted">{placeholder}</span>}
        </span>
        <svg
          className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
            open ? "rotate-180 text-accent" : "text-muted"
          }`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.8}
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
        </svg>
      </button>

      {/* Flyout Menu */}
      {open && (
        <ul
          ref={listboxRef}
          id={listboxId}
          role="listbox"
          tabIndex={-1}
          onKeyDown={handleListboxKeyDown}
          aria-activedescendant={activeIndex >= 0 ? `${baseId}-option-${activeIndex}` : undefined}
          aria-label={ariaLabel || placeholder}
          className="absolute left-0 z-50 mt-1.5 max-h-60 w-full min-w-[200px] overflow-y-auto rounded-xl border border-line bg-panel p-1.5 shadow-2xl backdrop-blur-md focus:outline-none"
        >
          {options.length === 0 ? (
            <li className="px-3 py-2 text-xs text-muted">No options available</li>
          ) : (
            options.map((opt, idx) => {
              const isSelected = opt.value === value;
              const isActive = idx === activeIndex;
              return (
                <li
                  key={opt.value}
                  ref={(el) => {
                    optionRefs.current[idx] = el;
                  }}
                  id={`${baseId}-option-${idx}`}
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={opt.disabled || undefined}
                  onMouseEnter={() => {
                    if (!opt.disabled) setActiveIndex(idx);
                  }}
                  onClick={() => selectOption(opt)}
                  className={`flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs font-medium transition ${
                    opt.disabled
                      ? "opacity-40 cursor-not-allowed text-muted"
                      : isSelected
                      ? `bg-accent/15 text-accent font-semibold ${isActive ? "ring-1 ring-accent/50" : ""}`
                      : isActive
                      ? "bg-surface text-ink ring-1 ring-accent/40"
                      : "text-ink/80 hover:bg-surface hover:text-ink"
                  }`}
                >
                  <div className="flex flex-col truncate">
                    <span className="truncate">{opt.label}</span>
                    {opt.sublabel && (
                      <span className="text-[10px] text-muted">{opt.sublabel}</span>
                    )}
                  </div>
                  {isSelected && (
                    <IconCheck className="ml-2 h-3.5 w-3.5 shrink-0 text-accent" />
                  )}
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}
