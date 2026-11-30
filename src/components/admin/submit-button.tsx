"use client";

import { useFormStatus } from "react-dom";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type SubmitButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type"> & {
  children: ReactNode;
  pendingLabel?: ReactNode;
};

export function SubmitButtonView({ pending, pendingLabel, children, className, disabled, ...rest }: SubmitButtonProps & { pending: boolean }) {
  const classes = [className, pending ? "is-pending" : ""].filter(Boolean).join(" ") || undefined;
  return <button {...rest} type="submit" className={classes} disabled={pending || disabled} aria-busy={pending || undefined}>
    {pending ? <><span className="spinner" aria-hidden="true" />{pendingLabel ?? children}</> : children}
  </button>;
}

/** Submit button that reflects the pending state of its parent form's server action. */
export function SubmitButton(props: SubmitButtonProps) {
  const { pending } = useFormStatus();
  return <SubmitButtonView {...props} pending={pending} />;
}
