import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-[color,background-color,box-shadow,transform,filter] duration-200 focus-visible:outline-none motion-safe:hover:-translate-y-0.5 motion-safe:active:translate-y-0 motion-safe:active:scale-[0.99] disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "bg-[image:var(--gradient)] text-white shadow-[0_14px_32px_-16px_rgba(37,117,252,0.65)] hover:brightness-110",
        accent: "bg-accent2 text-white shadow-[0_14px_32px_-16px_rgba(37,117,252,0.65)] hover:brightness-110",
        outline: "border border-input bg-transparent text-foreground hover:border-accent/50 hover:bg-muted",
        ghost: "text-muted-foreground hover:bg-muted hover:text-foreground",
        destructive: "bg-destructive text-white hover:brightness-110",
      },
      size: {
        default: "h-10 px-4",
        sm: "h-8 rounded-lg px-3 text-xs",
        lg: "h-12 rounded-xl px-6 text-base",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, ...p }, ref) =>
  <button ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...p} />);
Button.displayName = "Button";
