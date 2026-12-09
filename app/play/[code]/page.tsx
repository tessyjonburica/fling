import type { Metadata } from "next";
import { Suspense } from "react";
import { PhoneRoom } from "@/components/phone/PhoneRoom";
import { normalizeRoomCode } from "@/lib/room-code";
import { roomMetadata } from "@/lib/room-metadata";

export async function generateMetadata({ params }: PageProps<"/play/[code]">): Promise<Metadata> {
  const { code } = await params;
  return roomMetadata(code, "play");
}

export default function PlayPage({ params }: PageProps<"/play/[code]">) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-paper" />}>
      {params.then(({ code }) => (
        <PhoneRoom code={normalizeRoomCode(code)} />
      ))}
    </Suspense>
  );
}
