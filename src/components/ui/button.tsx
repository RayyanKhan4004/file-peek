"use client";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { SpinnerIcon } from "./spinner-icon";
type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "soft";
  loading?: boolean;
  icon?: ReactNode;
};
export function Button({
  variant = "primary",
  loading = false,
  icon,
  disabled,
  children,
  className = "",
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={`ui-button ui-button-${variant} ${className}`}
      aria-busy={loading || undefined}
    >
      {loading ? <SpinnerIcon size={18} label="Working" /> : icon}
      {children}
    </button>
  );
}
