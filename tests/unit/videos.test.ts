import { describe, expect, it } from "vitest";

import { videoEmbed, youtubeId } from "@/lib/commerce/videos";

describe("videoEmbed", () => {
  it("accepts YouTube ids and URLs, privacy-enhanced embed", () => {
    for (const ref of [
      "dQw4w9WgXcQ",
      "https://youtu.be/dQw4w9WgXcQ",
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    ]) {
      expect(youtubeId(ref)).toBe("dQw4w9WgXcQ");
    }
    expect(videoEmbed("youtube_unlisted", "dQw4w9WgXcQ")).toEqual({
      kind: "iframe",
      src: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0",
    });
  });

  it("rejects unusable references", () => {
    expect(videoEmbed("youtube_unlisted", "javascript:alert(1)")).toBeNull();
    expect(videoEmbed("url", "http://insecure.test/v.mp4")).toBeNull();
    expect(videoEmbed("bunny", "nope")).toBeNull();
  });

  it("supports Bunny library/video references", () => {
    expect(videoEmbed("bunny", "1234/0b4f5e3a-1111-2222-3333-444455556666")).toEqual({
      kind: "iframe",
      src: "https://iframe.mediadelivery.net/embed/1234/0b4f5e3a-1111-2222-3333-444455556666",
    });
  });
});
