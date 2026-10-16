"use client";

import { useState, type ReactNode } from "react";

type PopOnChangeProps = { value: number; className?: string; children: ReactNode };

/**
 * Re-keys its span so the content "pops" when `value` changes after the page has loaded (the cart count after an add),
 * not on every page load as a plain keyed `.pop` would.
 */
export default function PopOnChange({ value, className = "", children }: PopOnChangeProps) {
  const [initial] = useState(value); // the value the page loaded with
  return (
    <span key={value} className={`${className} ${value === initial ? "" : "pop"}`.trim()}>
      {children}
    </span>
  );
}
