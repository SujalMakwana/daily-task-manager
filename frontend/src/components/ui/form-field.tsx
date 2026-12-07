"use client";

import React, { forwardRef } from "react";

const BASE_FIELD_CLASS =
  "w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/90 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-600 dark:focus:border-blue-500 focus:ring-3 focus:ring-blue-500/15 dark:focus:ring-blue-500/25 disabled:opacity-60 disabled:cursor-not-allowed transition-colors";

const ERROR_FIELD_CLASS =
  "border-rose-500 dark:border-rose-500 focus:border-rose-500 dark:focus:border-rose-500 focus:ring-rose-500/20";

const BASE_LABEL_CLASS =
  "block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1";

interface CommonFieldProps {
  label?: React.ReactNode;
  required?: boolean;
  error?: string;
  hint?: string;
  containerClassName?: string;
  labelClassName?: string;
}

export interface FormInputProps
  extends React.InputHTMLAttributes<HTMLInputElement>,
    CommonFieldProps {
  leftIcon?: React.ReactNode;
  rightElement?: React.ReactNode;
}

/**
 * Reusable, theme-aware text/email/password/number input component.
 */
export const FormInput = forwardRef<HTMLInputElement, FormInputProps>(function FormInput(
  {
    label,
    required,
    error,
    hint,
    leftIcon,
    rightElement,
    containerClassName = "",
    labelClassName = "",
    className = "",
    id,
    ...props
  },
  ref
) {
  const inputEl = (
    <input
      ref={ref}
      id={id}
      required={required}
      className={`${BASE_FIELD_CLASS} ${error ? ERROR_FIELD_CLASS : ""} ${
        leftIcon ? "pl-9" : ""
      } ${rightElement ? "pr-10" : ""} ${className}`.trim()}
      {...props}
    />
  );

  return (
    <div className={containerClassName}>
      {label && (
        <label htmlFor={id} className={`${BASE_LABEL_CLASS} ${labelClassName}`.trim()}>
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}
      {leftIcon || rightElement ? (
        <div className="relative">
          {leftIcon && (
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 flex items-center">
              {leftIcon}
            </span>
          )}
          {inputEl}
          {rightElement && (
            <span className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center">
              {rightElement}
            </span>
          )}
        </div>
      ) : (
        inputEl
      )}
      {error ? (
        <p className="mt-1 text-[11px] font-medium text-rose-600 dark:text-rose-400">{error}</p>
      ) : hint ? (
        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{hint}</p>
      ) : null}
    </div>
  );
});

export interface FormTextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement>,
    CommonFieldProps {}

/**
 * Reusable, theme-aware textarea component.
 */
export const FormTextarea = forwardRef<HTMLTextAreaElement, FormTextareaProps>(
  function FormTextarea(
    {
      label,
      required,
      error,
      hint,
      containerClassName = "",
      labelClassName = "",
      className = "",
      id,
      ...props
    },
    ref
  ) {
    return (
      <div className={containerClassName}>
        {label && (
          <label htmlFor={id} className={`${BASE_LABEL_CLASS} ${labelClassName}`.trim()}>
            {label} {required && <span className="text-rose-500">*</span>}
          </label>
        )}
        <textarea
          ref={ref}
          id={id}
          required={required}
          className={`${BASE_FIELD_CLASS} ${error ? ERROR_FIELD_CLASS : ""} ${className}`.trim()}
          {...props}
        />
        {error ? (
          <p className="mt-1 text-[11px] font-medium text-rose-600 dark:text-rose-400">{error}</p>
        ) : hint ? (
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{hint}</p>
        ) : null}
      </div>
    );
  }
);

export interface FormSelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement>,
    CommonFieldProps {}

/**
 * Reusable, theme-aware native select component.
 */
export const FormSelect = forwardRef<HTMLSelectElement, FormSelectProps>(function FormSelect(
  {
    label,
    required,
    error,
    hint,
    containerClassName = "",
    labelClassName = "",
    className = "",
    id,
    children,
    ...props
  },
  ref
) {
  return (
    <div className={containerClassName}>
      {label && (
        <label htmlFor={id} className={`${BASE_LABEL_CLASS} ${labelClassName}`.trim()}>
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}
      <select
        ref={ref}
        id={id}
        required={required}
        className={`${BASE_FIELD_CLASS} ${error ? ERROR_FIELD_CLASS : ""} ${className}`.trim()}
        {...props}
      >
        {children}
      </select>
      {error ? (
        <p className="mt-1 text-[11px] font-medium text-rose-600 dark:text-rose-400">{error}</p>
      ) : hint ? (
        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{hint}</p>
      ) : null}
    </div>
  );
});
