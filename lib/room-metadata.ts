import type { Metadata } from "next";
import { APP_NAME } from "@/lib/config";
import { normalizeRoomCode } from "@/lib/room-code";

// A page that sets its own openGraph/twitter replaces the root's, including the
// share image, so room pages name it again.
const shareImage = {
  url: "/opengraph-image.png",
  width: 1200,
  height: 630,
  alt: `${APP_NAME}: phones in hand, one big screen. Photo Wall, Shake Battle and Hot Potato party games.`,
};

/**
 * Titles and link-preview text for room pages. Room links get shared in group
 * chats, so the preview says which room it is. Rooms are short-lived, so they
 * stay out of search results.
 */
export function roomMetadata(rawCode: string, kind: "play" | "screen"): Metadata {
  const code = normalizeRoomCode(rawCode);
  const title = kind === "play" ? `Join room ${code}` : `Room ${code} on the big screen`;
  const description =
    kind === "play"
      ? `You're invited to a ${APP_NAME} room. Open it on your phone to join room ${code}.`
      : `The big screen for ${APP_NAME} room ${code}. Phones join with the code ${code}.`;
  const url = `/${kind}/${code}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: { index: false, follow: false },
    openGraph: {
      type: "website",
      siteName: APP_NAME,
      locale: "en_US",
      title: `${title} · ${APP_NAME}`,
      description,
      url,
      images: [shareImage],
    },
    twitter: { card: "summary_large_image", title: `${title} · ${APP_NAME}`, description, images: [shareImage] },
  };
}
