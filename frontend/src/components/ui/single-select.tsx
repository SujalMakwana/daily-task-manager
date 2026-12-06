"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";

export interface SelectOption {
  value: string | number;
  label: string;
}

export interface SingleSelectProps {
  options: (string | number | SelectOption)[];
  onChange: (value: string | number) => void;
  value: string | number | null | undefined;
  placeholder?: string;
  selectStyle?: string;
  optionStyle?: string;
  className?: string;
  disabled?: boolean;
  isSearch?: boolean;
}

export default function SingleSelect({
  options,
  onChange,
  value,
  placeholder = "Select an option",
  selectStyle = "",
  optionStyle = "",
  className = "",
  disabled = false,
  isSearch = false,
}: SingleSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [menuPos, setMenuPos] = useState<{ top: number; left: number; minWidth: number } | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(target) &&
        (!menuRef.current || !menuRef.current.contains(target))
      ) {
        setIsOpen(false);
        setSearchQuery("");
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  useEffect(() => {
    if (!isOpen || !dropdownRef.current) return;
    const updatePos = () => {
      if (!dropdownRef.current) return;
      const rect = dropdownRef.current.getBoundingClientRect();
      setMenuPos({
        top: rect.bottom + 4,
        left: rect.left,
        minWidth: rect.width,
      });
    };
    updatePos();
    window.addEventListener("scroll", updatePos, true);
    window.addEventListener("resize", updatePos);
    return () => {
      window.removeEventListener("scroll", updatePos, true);
      window.removeEventListener("resize", updatePos);
    };
  }, [isOpen]);

  const normalizedOptions: SelectOption[] = options.map((opt) =>
    typeof opt === "object" && opt !== null ? opt : { value: opt, label: String(opt) }
  );

  const filteredOptions = normalizedOptions.filter((opt) =>
    opt.label.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const selectedOption = normalizedOptions.find((opt) => opt.value === value);

  const menuContent =
    isOpen && menuPos ? (
      <div
        ref={menuRef}
        style={{
          position: "fixed",
          top: menuPos.top,
          left: menuPos.left,
          minWidth: menuPos.minWidth,
        }}
        className="z-[9999] w-max max-w-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg shadow-xl max-h-60 flex flex-col overflow-hidden"
      >
        {isSearch && (
          <div className="p-2 border-b border-slate-200 dark:border-slate-700">
            <input
              type="text"
              autoFocus
              className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all"
              placeholder="Search..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        )}
        <div className="overflow-y-auto">
          {filteredOptions.length > 0 ? (
            filteredOptions.map((option) => {
              const isSelected = value === option.value;
              return (
                <div
                  key={String(option.value)}
                  className={`px-3 py-2 flex items-center gap-2 cursor-pointer text-xs min-w-0 transition-colors ${
                    isSelected
                      ? "bg-blue-50 dark:bg-blue-950/60"
                      : "hover:bg-slate-100 dark:hover:bg-slate-800"
                  } ${optionStyle}`}
                  onClick={() => {
                    onChange(option.value);
                    setIsOpen(false);
                    setSearchQuery("");
                  }}
                >
                  {isSelected ? (
                    <Check className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                  ) : (
                    <div className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span
                    className={`flex-1 whitespace-nowrap ${
                      isSelected
                        ? "font-semibold text-blue-700 dark:text-blue-300"
                        : "text-slate-700 dark:text-slate-200"
                    }`}
                  >
                    {option.label}
                  </span>
                </div>
              );
            })
          ) : (
            <div className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400 text-center">
              No options found
            </div>
          )}
        </div>
      </div>
    ) : null;

  return (
    <div className={`relative w-full min-w-0 ${className}`} ref={dropdownRef}>
      <div
        className={`w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800/90 cursor-pointer flex items-center justify-between min-w-0 text-xs transition-colors ${
          !selectedOption
            ? "text-slate-400 dark:text-slate-500"
            : "text-slate-800 dark:text-slate-100"
        } ${disabled ? "!bg-slate-100 dark:!bg-slate-800/40 !cursor-not-allowed opacity-60" : ""} ${selectStyle}`}
        onClick={() => !disabled && setIsOpen(!isOpen)}
      >
        <span className="truncate pr-2">
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-slate-500 dark:text-slate-400 transition-transform shrink-0 ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </div>
      {typeof document !== "undefined" && menuContent
        ? createPortal(menuContent, document.body)
        : null}
    </div>
  );
}
