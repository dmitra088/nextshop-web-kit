"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

/** Disables itself while its form's Server Action runs, so a slow "Place order" can't be submitted twice. */
export default function SubmitButton({
  children,
  pendingLabel,
  className = "btn btn-primary",
}: {
  children: ReactNode;
  pendingLabel: string;
  className?: string;
}) {
  const { pending } = useFormStatus();

  return (
    <button type="submit" disabled={pending} className={`${className} disabled:opacity-70`}>
      {pending ? pendingLabel : children}
    </button>
  );
}
