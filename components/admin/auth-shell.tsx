import { BRAND } from "@/lib/brand";

/** Centered card used by the admin login and 2FA screens. */
export function AuthShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center px-6 py-16">
      <div className="w-full max-w-sm space-y-6 rounded-xl border border-line bg-surface p-8">
        <p className="text-sm text-muted">{BRAND.ar}</p>
        <h1 className="text-2xl font-bold">{title}</h1>
        {children}
      </div>
    </main>
  );
}
