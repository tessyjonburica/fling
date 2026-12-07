import { Suspense } from "react";
import { PhoneRoom } from "@/components/phone/PhoneRoom";
import { normalizeRoomCode } from "@/lib/room-code";

export default function PlayPage({ params }: PageProps<"/play/[code]">) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-paper" />}>
      {params.then(({ code }) => (
        <PhoneRoom code={normalizeRoomCode(code)} />
      ))}
    </Suspense>
  );
}
