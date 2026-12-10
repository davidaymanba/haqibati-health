import { type ComponentProps, useId } from "react";

type FieldProps = ComponentProps<"input"> & {
  label: string;
  error?: string;
};

/** Labelled input with an accessible error message. Logical properties only (RTL-safe). */
export function Field({ label, error, className, ...props }: FieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={`block w-full rounded-md border border-line bg-surface px-3 py-2.5 text-foreground placeholder:text-muted focus:border-vital-green ${className ?? ""}`}
        {...props}
      />
      {error ? (
        <p id={errorId} role="alert" className="text-sm text-pulse-red">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function SubmitButton({
  children,
  pending,
  variant = "primary",
}: {
  children: React.ReactNode;
  pending?: boolean;
  variant?: "primary" | "secondary";
}) {
  const styles =
    variant === "primary"
      ? "bg-pulse-red text-white hover:bg-pulse-deep"
      : "border border-line bg-surface text-foreground hover:bg-surface-2";
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending || undefined}
      className={`w-full rounded-md px-4 py-2.5 font-medium transition-colors disabled:opacity-60 ${styles}`}
    >
      {children}
    </button>
  );
}

export function FormAlert({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="rounded-md border border-pulse-red/40 bg-pulse-red/10 px-3 py-2 text-sm"
    >
      {message}
    </p>
  );
}

type TextareaFieldProps = ComponentProps<"textarea"> & { label: string; error?: string };

export function TextareaField({ label, error, className, ...props }: TextareaFieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      <textarea
        id={id}
        rows={6}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={`block w-full rounded-md border border-line bg-surface px-3 py-2.5 text-foreground placeholder:text-muted focus:border-vital-green ${className ?? ""}`}
        {...props}
      />
      {error ? (
        <p id={errorId} role="alert" className="text-sm text-pulse-red">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Spam trap (§11): off-screen, out of the tab order, ignored by assistive tech. */
export function Honeypot({ label, ...props }: ComponentProps<"input"> & { label: string }) {
  return (
    <div aria-hidden="true" className="absolute -start-[9999px] h-px w-px overflow-hidden">
      <label>
        {label}
        <input type="text" tabIndex={-1} autoComplete="off" {...props} />
      </label>
    </div>
  );
}

/** Success message after a form is sent. */
export function FormSuccess({ message }: { message: string }) {
  return (
    <p
      role="status"
      className="rounded-md border border-vital-green/40 bg-vital-green/10 px-4 py-3"
    >
      {message}
    </p>
  );
}
