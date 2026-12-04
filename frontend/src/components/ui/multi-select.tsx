"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown } from "lucide-react";
import type { SelectOption } from "./single-select";

export interface MultiSelectProps {
  options: (string | number | SelectOption)[];
  onChange: (values: (string | number)[]) => void;
  value: (string | number)[];
  placeholder?: string;
  className?: string;
  selectStyle?: string;
  optionStyle?: string;
  disabled?: boolean;
  isSearch?: boolean;
}

export default function MultiSelect({
  options,
  onChange,
  value,
  placeholder = "options",
  className = "",
  selectStyle = "",
  optionStyle = "",
  disabled = false,
  isSearch = false,
}: MultiSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [menuPos, setMenuPos] = useState<{ top: number; left: number; minWidth: number } | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const selectAllCheckboxRef = useRef<HTMLInputElement>(null);

  const normalizedOptions: SelectOption[] = useMemo(
    () =>
      options.map((opt) =>
        typeof opt === "object" && opt !== null ? opt : { value: opt, label: String(opt) }
      ),
    [options]
  );

  const selectedOptions = useMemo(() => {
    if (!Array.isArray(value)) return [];
    return value
      .map((v) => normalizedOptions.find((opt) => opt.value === v))
      .filter((opt): opt is SelectOption => Boolean(opt));
  }, [value, normalizedOptions]);

  const filteredOptions = normalizedOptions.filter((opt) =>
    opt.label.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const allSelected =
    selectedOptions.length === normalizedOptions.length && normalizedOptions.length > 0;
  const someSelected = selectedOptions.length > 0 && !allSelected;

  useEffect(() => {
    if (selectAllCheckboxRef.current) {
      selectAllCheckboxRef.current.indeterminate = someSelected;
    }
  }, [someSelected]);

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

  const toggleOption = (option: SelectOption) => {
    const isSelected = selectedOptions.some((item) => item.value === option.value);
    const newSelection = isSelected
      ? selectedOptions.filter((item) => item.value !== option.value)
      : [...selectedOptions, option];
    onChange(newSelection.map((opt) => opt.value));
  };

  const toggleAll = () => {
    if (allSelected) {
      onChange([]);
    } else {
      onChange(normalizedOptions.map((opt) => opt.value));
    }
  };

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
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const renderValue = () => {
    if (selectedOptions.length === normalizedOptions.length && normalizedOptions.length > 0) {
      return `All ${placeholder}`;
    }
    if (selectedOptions.length > 0) {
      return selectedOptions.length === 1
        ? selectedOptions[0].label
        : `${selectedOptions.length} selected`;
    }
    return `All ${placeholder}`;
  };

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
              className="w-full p-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-blue-500"
              placeholder="Search..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        )}
        <div className="overflow-y-auto">
          {searchQuery === "" && (
            <div
              className={`w-full px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer border-b border-slate-200 dark:border-slate-700 min-w-0 text-xs ${optionStyle}`}
              onClick={toggleAll}
            >
              <div className="flex items-center min-w-0">
                <input
                  type="checkbox"
                  ref={selectAllCheckboxRef}
                  className="h-3.5 w-3.5 text-blue-600 rounded shrink-0"
                  checked={allSelected}
                  readOnly
                />
                <span className="ml-2 text-slate-800 dark:text-slate-200 font-semibold whitespace-nowrap">
                  Select All
                </span>
              </div>
            </div>
          )}

          {filteredOptions.length > 0 ? (
            filteredOptions.map((option) => (
              <div
                key={String(option.value)}
                className={`w-full px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer min-w-0 text-xs ${optionStyle}`}
                onClick={() => toggleOption(option)}
              >
                <div className="flex items-center pointer-events-none min-w-0">
                  <input
                    type="checkbox"
                    className="h-3.5 w-3.5 text-blue-600 rounded pointer-events-none shrink-0"
                    checked={selectedOptions.some((item) => item.value === option.value)}
                    readOnly
                  />
                  <span className="ml-2 text-slate-700 dark:text-slate-200 whitespace-nowrap">
                    {option.label}
                  </span>
                </div>
              </div>
            ))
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
        className={`w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800/90 cursor-pointer flex items-center justify-between min-w-0 text-xs transition-colors ${
          selectedOptions.length === 0
            ? "text-slate-600 dark:text-slate-300"
            : "text-blue-700 dark:text-blue-300 font-semibold"
        } ${disabled ? "!bg-slate-100 dark:!bg-slate-800/40 !cursor-not-allowed opacity-60" : ""} ${selectStyle}`}
        onClick={() => !disabled && setIsOpen(!isOpen)}
      >
        <span className="truncate pr-2">{renderValue()}</span>
        <ChevronDown
          className={`w-4 h-4 text-slate-400 transition-transform shrink-0 ${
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
