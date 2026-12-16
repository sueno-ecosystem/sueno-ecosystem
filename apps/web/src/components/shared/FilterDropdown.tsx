"use client";

import { useEffect, useId, useRef, useState } from "react";

export interface FilterOption<T extends string = string> {
  value: T;
  label: string;
}

export function FilterDropdown<T extends string = string>({
  title,
  value,
  defaultValue,
  options,
  onChange,
  align = "left",
}: {
  title: string;
  value: T;
  defaultValue?: T;
  options: FilterOption<T>[];
  onChange: (value: T) => void;
  align?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState<number>(() =>
    Math.max(0, options.findIndex((o) => o.value === value))
  );
  const rootRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const listId = useId();

  const activeOption = options.find((o) => o.value === value) ?? options[0];
  const isNonDefault =
    defaultValue !== undefined ? value !== defaultValue : value !== options[0]?.value;

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  function openMenu() {
    setHighlightIndex(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  }

  function selectOption(opt: FilterOption<T>) {
    onChange(opt.value);
    setOpen(false);
    buttonRef.current?.focus();
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      if (open) {
        e.preventDefault();
        setOpen(false);
        buttonRef.current?.focus();
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) {
        openMenu();
      } else {
        setHighlightIndex((i) => (i + 1) % options.length);
      }
      return;
    }

    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        openMenu();
      } else {
        setHighlightIndex((i) => (i - 1 + options.length) % options.length);
      }
      return;
    }

    if (e.key === "Home" && open) {
      e.preventDefault();
      setHighlightIndex(0);
      return;
    }

    if (e.key === "End" && open) {
      e.preventDefault();
      setHighlightIndex(options.length - 1);
      return;
    }

    if ((e.key === "Enter" || e.key === " ") && open) {
      e.preventDefault();
      const target = options[highlightIndex];
      if (target) selectOption(target);
    }
  }

  return (
    <div className="dd" ref={rootRef} onKeyDown={handleKeyDown}>
      <button
        ref={buttonRef}
        type="button"
        className={`dd-btn ${open ? "on" : ""} ${isNonDefault ? "set" : ""}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => (open ? setOpen(false) : openMenu())}
      >
        <span className="dd-t">{title}</span>
        <span className="dd-v">{activeOption?.label ?? ""}</span>
        <svg width="12" height="8" viewBox="0 0 12 8" aria-hidden="true">
          <path
            d="M1 1.5 6 6.5l5-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      </button>

      {open && (
        <div
          id={listId}
          role="listbox"
          aria-label={title}
          className={`dd-menu ${align === "right" ? "right" : ""}`}
        >
          {options.map((opt, idx) => {
            const isSelected = opt.value === value;
            const isHighlighted = idx === highlightIndex;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`dd-opt ${isSelected ? "on" : ""} ${isHighlighted ? "hi" : ""}`}
                onMouseEnter={() => setHighlightIndex(idx)}
                onClick={() => selectOption(opt)}
              >
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
