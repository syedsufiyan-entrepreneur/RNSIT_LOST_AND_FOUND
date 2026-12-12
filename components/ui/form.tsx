import * as React from "react";
import { cn } from "@/lib/utils";

const field = "w-full rounded-xl border border-input bg-surface2/50 px-3.5 py-2.5 text-sm text-foreground shadow-inner transition-[border-color,box-shadow,background-color] placeholder:text-muted-foreground hover:border-accent/40 focus:border-accent focus:bg-surface2/70 focus:outline-none focus:ring-2 focus:ring-accent/25 disabled:cursor-not-allowed disabled:opacity-60";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, ref) =>
  <input ref={ref} className={cn(field, "h-11", className)} {...p} />);
Input.displayName = "Input";

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...p }, ref) =>
  <textarea ref={ref} className={cn(field, "min-h-[112px] resize-y", className)} {...p} />);
Textarea.displayName = "Textarea";

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(({ className, ...p }, ref) =>
  <select ref={ref} className={cn(field, "h-11 pr-9", className)} {...p} />);
Select.displayName = "Select";

export const Label = ({ className, ...p }: React.LabelHTMLAttributes<HTMLLabelElement>) => (
  <label className={cn("mb-1.5 block text-sm font-medium text-foreground/90", className)} {...p} />
);

export const FieldError = ({ msg }: { msg?: string }) =>
  msg ? <p role="alert" className="mt-1.5 text-xs font-medium text-destructive">{msg}</p> : null;
