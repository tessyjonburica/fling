import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { ScreenRoom } from "@/components/screen/ScreenRoom";
import { normalizeRoomCode } from "@/lib/room-code";
import { roomMetadata } from "@/lib/room-metadata";

export async function generateMetadata({ params }: PageProps<"/screen/[code]">): Promise<Metadata> {
  const { code } = await params;
  return roomMetadata(code, "screen");
}

/** The big screen is the dark lounge, so browser chrome matches it. */
export const viewport: Viewport = { themeColor: "#1E1712" };

export default function ScreenPage({ params }: PageProps<"/screen/[code]">) {
  return (
    <Suspense fallback={<div className="night min-h-dvh" />}>
      {params.then(({ code }) => (
        <ScreenRoom code={normalizeRoomCode(code)} />
      ))}
    </Suspense>
  );
}
