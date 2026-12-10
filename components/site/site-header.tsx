import { ShoppingBag, UserRound } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { Link } from "@/i18n/navigation";
import { MAIN_NAV } from "@/lib/site/nav";

import { LocaleSwitcher } from "./locale-switcher";
import { BRAND } from "@/lib/brand";

import { Logo } from "./logo";
import { MobileMenu } from "./mobile-menu";

export async function SiteHeader() {
  const [t, locale] = await Promise.all([getTranslations("Common"), getLocale()]);
  const nav = await getTranslations("Nav");
  const items = MAIN_NAV.map((item) => ({ href: item.href, label: nav(item.key) }));
  const iconLink =
    "grid size-10 place-items-center rounded-md border border-line text-muted transition-colors hover:text-foreground";

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-background/80 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6">
        <Link href="/" aria-label={t("homeLink", { brand: BRAND[locale] })} className="shrink-0">
          <Logo />
        </Link>

        <nav aria-label={nav("label")} className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {items.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="rounded-md px-3 py-2 text-sm text-muted transition-colors hover:text-foreground"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <Suspense>
            <LocaleSwitcher />
          </Suspense>
          <Link href="/cart" aria-label={nav("cart")} className={iconLink}>
            <ShoppingBag aria-hidden="true" className="size-5" />
          </Link>
          {/* Below sm the account link lives in the mobile menu, so the header fits 320px. */}
          <Link href="/account" aria-label={nav("account")} className={`${iconLink} max-sm:hidden`}>
            <UserRound aria-hidden="true" className="size-5" />
          </Link>
          <MobileMenu
            items={[...items, { href: "/account", label: nav("account") }]}
            labels={{ open: nav("openMenu"), close: nav("closeMenu"), title: nav("menu") }}
          />
        </div>
      </div>
    </header>
  );
}
