import { type ComponentProps, type ReactNode, useId } from "react";

import { cx } from "./primitives";

/**
 * Labelled admin inputs. They take `ref` as a prop (React 19), so react-hook-form's
 * `register()` spreads straight in. `dir` defaults to the field's language: Arabic fields RTL,
 * English, slugs, URLs and codes LTR.
 */
const CONTROL =
  "block w-full rounded-md border border-line bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted focus:border-vital-green disabled:opacity-60 aria-[invalid=true]:border-pulse-red";

type Common = { label: string; error?: string; hint?: ReactNode; className?: string };

function Wrap({
  id,
  label,
  error,
  hint,
  className,
  children,
}: Common & { id: string; children: ReactNode }) {
  return (
    <div className={cx("space-y-1.5", className)}>
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      {children}
      {hint && !error ? (
        <p id={`${id}-hint`} className="text-xs text-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-xs text-pulse-red">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function describedBy(id: string, error?: string, hint?: ReactNode) {
  return error ? `${id}-error` : hint ? `${id}-hint` : undefined;
}

export function TextField({
  label,
  error,
  hint,
  className,
  ...props
}: Common & Omit<ComponentProps<"input">, "className">) {
  const id = useId();
  return (
    <Wrap id={id} label={label} error={error} hint={hint} className={className}>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        className={CONTROL}
        {...props}
      />
    </Wrap>
  );
}

export function TextArea({
  label,
  error,
  hint,
  className,
  rows = 4,
  ...props
}: Common & Omit<ComponentProps<"textarea">, "className">) {
  const id = useId();
  return (
    <Wrap id={id} label={label} error={error} hint={hint} className={className}>
      <textarea
        id={id}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        className={cx(CONTROL, "leading-relaxed")}
        {...props}
      />
    </Wrap>
  );
}

export function SelectField({
  label,
  error,
  hint,
  className,
  options,
  ...props
}: Common &
  Omit<ComponentProps<"select">, "className"> & {
    options: readonly { value: string; label: string }[];
  }) {
  const id = useId();
  return (
    <Wrap id={id} label={label} error={error} hint={hint} className={className}>
      <select
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        className={CONTROL}
        {...props}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Wrap>
  );
}

export function CheckboxField({
  label,
  hint,
  className,
  ...props
}: { label: string; hint?: ReactNode; className?: string } & Omit<
  ComponentProps<"input">,
  "className" | "type"
>) {
  const id = useId();
  return (
    <div className={cx("flex items-start gap-2.5", className)}>
      <input
        id={id}
        type="checkbox"
        className="mt-0.5 size-4 accent-[var(--vital-green)]"
        aria-describedby={hint ? `${id}-hint` : undefined}
        {...props}
      />
      <div>
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        {hint ? (
          <p id={`${id}-hint`} className="text-xs text-muted">
            {hint}
          </p>
        ) : null}
      </div>
    </div>
  );
}

/** Arabic and English side by side (§8): Arabic first (start side), English LTR. */
export function Bilingual({ ar, en }: { ar: ReactNode; en: ReactNode }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {ar}
      {en}
    </div>
  );
}

export function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-4 rounded-lg border border-line bg-surface p-4">
      <legend className="px-1 text-sm font-semibold">{title}</legend>
      {children}
    </fieldset>
  );
}
