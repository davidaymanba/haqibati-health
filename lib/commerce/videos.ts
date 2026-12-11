import type { VIDEO_PROVIDERS } from "@/db/schema/catalog";

/**
 * Video providers (§7.4). v1 shows unlisted YouTube videos to buyers inside /account; the
 * provider column lets a product switch to Bunny Stream (signed, protected) later without
 * changing the pages. Returns null when the reference is not usable.
 */
export type VideoProvider = (typeof VIDEO_PROVIDERS)[number];

export type VideoEmbed = { kind: "iframe"; src: string } | { kind: "link"; href: string };

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

export function youtubeId(ref: string): string | null {
  if (YOUTUBE_ID.test(ref)) return ref;
  try {
    const url = new URL(ref);
    const id =
      url.hostname === "youtu.be"
        ? url.pathname.slice(1)
        : (url.searchParams.get("v") ?? url.pathname.split("/").pop() ?? "");
    return YOUTUBE_ID.test(id) ? id : null;
  } catch {
    return null;
  }
}

export function videoEmbed(provider: VideoProvider, ref: string): VideoEmbed | null {
  switch (provider) {
    case "youtube_unlisted": {
      const id = youtubeId(ref);
      return id
        ? { kind: "iframe", src: `https://www.youtube-nocookie.com/embed/${id}?rel=0` }
        : null;
    }
    case "bunny": {
      // "libraryId/videoId". Token-signed URLs arrive with the Bunny integration.
      const match = /^(\d+)\/([0-9a-f-]{36})$/i.exec(ref);
      return match
        ? { kind: "iframe", src: `https://iframe.mediadelivery.net/embed/${match[1]}/${match[2]}` }
        : null;
    }
    case "url":
      return /^https:\/\//.test(ref) ? { kind: "link", href: ref } : null;
  }
}
