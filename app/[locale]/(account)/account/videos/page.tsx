import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import { AccountShell, EmptyState } from "@/components/site/account/account-shell";
import type { Locale } from "@/i18n/routing";
import { requireSession } from "@/lib/auth/guards";
import { userVideos } from "@/lib/commerce/library";
import { videoEmbed } from "@/lib/commerce/videos";
import { localized } from "@/lib/i18n/pick";
import { pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Account");
  return pageMetadata({ href: "/account/videos", title: t("tabs.videos"), noindex: true });
}

async function Videos() {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("Account");
  const { user } = await requireSession(locale);
  const list = await userVideos(user.id);
  if (list.length === 0)
    return <EmptyState message={t("noVideos")} cta={{ href: "/shop", label: t("browse") }} />;
  return (
    <ul className="space-y-10">
      {list.map((v) => {
        const title = localized(v, "title", locale);
        const embed = videoEmbed(v.provider, v.videoRef);
        return (
          <li key={v.id} className="space-y-3">
            <h2 className="text-xl font-semibold">{title}</h2>
            {embed?.kind === "iframe" ? (
              <div className="aspect-video overflow-hidden rounded-2xl border border-line bg-black">
                <iframe
                  src={embed.src}
                  title={title}
                  loading="lazy"
                  allow="encrypted-media; picture-in-picture; fullscreen"
                  referrerPolicy="strict-origin-when-cross-origin"
                  className="size-full"
                />
              </div>
            ) : embed?.kind === "link" ? (
              <a
                href={embed.href}
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-4"
              >
                {t("watch")}
              </a>
            ) : (
              <p className="text-muted">{t("videoPending")}</p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export default function VideosPage() {
  return (
    <AccountShell active="videos">
      <Videos />
    </AccountShell>
  );
}
