import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { AdminSidebar, AdminTopbar } from "@/components/admin/shell/admin-chrome";
import { Skeleton } from "@/components/admin/ui/primitives";

/**
 * The admin panel shell: sidebar (filtered by role) + top bar (⌘K, theme, sign out).
 * Both read the session, so they stream inside Suspense; every page still calls requireStaff
 * with its own permission.
 */
export default async function PanelLayout({ children }: LayoutProps<"/admin">) {
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  return (
    <div className="flex min-h-dvh">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-cta px-4 py-2 text-white focus:not-sr-only focus:fixed focus:start-4 focus:top-4"
      >
        {t("skip")}
      </a>
      <Suspense fallback={<div className="hidden w-60 shrink-0 border-e border-line lg:block" />}>
        <AdminSidebar />
      </Suspense>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-background/95 px-4 backdrop-blur lg:px-6">
          <Suspense fallback={<Skeleton className="h-8 w-72" />}>
            <AdminTopbar />
          </Suspense>
        </header>
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 lg:px-6">
          {children}
        </main>
      </div>
    </div>
  );
}
