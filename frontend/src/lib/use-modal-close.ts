"use client";

import React, { useEffect, useRef } from "react";

/**
 * Registers an Escape-key listener while a modal/drawer is open and returns
 * a backdrop onMouseDown handler that closes only when clicking the backdrop itself.
 */
export function useModalClose(isOpen: boolean, onClose: () => void, disabled = false) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen || disabled) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onCloseRef.current();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, disabled]);

  const handleBackdropMouseDown = (e: React.MouseEvent<HTMLElement>) => {
    if (!disabled && e.target === e.currentTarget) {
      onCloseRef.current();
    }
  };

  return { handleBackdropMouseDown };
}
