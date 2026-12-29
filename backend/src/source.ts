import type { SourceType } from "@prisma/client";

const IG_POST = /^\/(?:[\w.]+\/)?(?:p|reel|reels|tv)\/([\w-]+)/i;
const TRACKING = /^(utm_\w+|fbclid|gclid|igsh|igshid)$/i;

/** Skrót posta z linku Instagrama albo null, gdy to inny adres. */
export function instagramPostId(url: string): string | null {
  const u = new URL(url);
  if (!/(^|\.)instagram\.com$/i.test(u.hostname)) return null;
  return u.pathname.match(IG_POST)?.[1] ?? null;
}

/** Ten sam przepis ma mieć jeden adres, niezależnie od sposobu udostępnienia. */
export function normalizeSourceUrl(raw: string): {
  sourceUrl: string;
  sourceType: SourceType;
} {
  const postId = instagramPostId(raw);
  if (postId) {
    return {
      sourceUrl: `https://www.instagram.com/p/${postId}/`,
      sourceType: "instagram",
    };
  }
  const u = new URL(raw);
  for (const key of [...u.searchParams.keys()]) {
    if (TRACKING.test(key)) u.searchParams.delete(key);
  }
  u.hash = "";
  return { sourceUrl: u.toString(), sourceType: "website" };
}
