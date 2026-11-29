"use client";

import React from "react";
import { Tooltip } from "./Tooltip";

export type ButtonVariant =
  | "primary"
  | "emerald"
  | "secondary"
  | "outline"
  | "ghost"
  | "danger"
  | "amber";

export type ButtonSize = "sm" | "md" | "lg" | "icon" | "icon-md";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-white text-zinc-950 hover:bg-zinc-200 border border-transparent shadow-sm",
  emerald:
    "bg-emerald-500 text-zinc-950 hover:bg-emerald-400 border border-transparent shadow-sm",
  secondary:
    "bg-white/[0.06] text-zinc-100 hover:bg-white/[0.11] border border-white/10",
  outline:
    "bg-transparent text-zinc-200 hover:bg-white/[0.06] hover:text-white border border-white/15",
  ghost:
    "bg-transparent text-zinc-400 hover:bg-white/[0.06] hover:text-white border border-transparent",
  danger:
    "bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 border border-rose-500/30",
  amber:
    "bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 border border-amber-500/30",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-9 px-3 text-xs font-medium rounded-xl",
  md: "h-10 sm:h-11 px-4 text-sm font-semibold rounded-xl",
  lg: "h-11 sm:h-12 px-5 text-sm sm:text-base font-semibold rounded-xl",
  icon: "h-9 w-9 p-0 rounded-xl",
  "icon-md": "h-10 w-10 p-0 rounded-xl",
};

export function buttonClasses({
  variant = "primary",
  size = "md",
  fullWidth = false,
  pill = false,
  className = "",
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  pill?: boolean;
  className?: string;
} = {}): string {
  return [
    "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap transition active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none select-none",
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    pill ? "!rounded-full" : "",
    fullWidth ? "w-full" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");
}

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  pill?: boolean;
  tooltip?: string;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      variant = "primary",
      size = "md",
      fullWidth = false,
      pill = false,
      tooltip,
      type = "button",
      className = "",
      children,
      ...rest
    },
    ref
  ) {
    const btn = (
      <button
        ref={ref}
        type={type}
        className={buttonClasses({ variant, size, fullWidth, pill, className })}
        {...rest}
      >
        {children}
      </button>
    );

    if (tooltip) {
      return <Tooltip content={tooltip}>{btn}</Tooltip>;
    }
    return btn;
  }
);

export interface IconButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  variant?: ButtonVariant;
  size?: "icon" | "icon-md";
  pill?: boolean;
  tooltipSide?: "top" | "bottom" | "left" | "right";
}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  function IconButton(
    {
      label,
      variant = "secondary",
      size = "icon",
      pill = false,
      tooltipSide = "top",
      type = "button",
      className = "",
      children,
      ...rest
    },
    ref
  ) {
    return (
      <Tooltip content={label} side={tooltipSide}>
        <button
          ref={ref}
          type={type}
          aria-label={label}
          className={buttonClasses({ variant, size, pill, className })}
          {...rest}
        >
          {children}
        </button>
      </Tooltip>
    );
  }
);
