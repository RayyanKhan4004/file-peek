"use client";
import { SpinnerGapIcon } from "@phosphor-icons/react/SpinnerGap";

type SpinnerIconProps = { size?: number; label?: string; className?: string };
export function SpinnerIcon({
  size = 32,
  label = "Loading",
  className = "",
}: SpinnerIconProps) {
  return (
    <SpinnerGapIcon
      size={size}
      weight="bold"
      role="img"
      aria-label={label}
      className={`spinner-icon ${className}`}
    />
  );
}
