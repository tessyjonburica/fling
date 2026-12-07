import { Suspense } from "react";
import { ScreenRoom } from "@/components/screen/ScreenRoom";
import { normalizeRoomCode } from "@/lib/room-code";

export default function ScreenPage({ params }: PageProps<"/screen/[code]">) {
  return (
    <Suspense fallback={<div className="night min-h-dvh" />}>
      {params.then(({ code }) => (
        <ScreenRoom code={normalizeRoomCode(code)} />
      ))}
    </Suspense>
  );
}
