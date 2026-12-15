"use client";

import dynamic from "next/dynamic";
import { Dialog } from "@/components/ui/dialog";
import type { TripFilmData } from "@/lib/trip-film";

// Remotion is only downloaded when somebody opens a film
const TripFilmPlayer = dynamic(
  () => import("@/components/trip-film/trip-film-player"),
  {
    ssr: false,
    loading: () => <div className="h-full w-full animate-pulse bg-skeleton" />,
  },
);

export function TripFilmDialog({
  film,
  open,
  onClose,
}: {
  film: TripFilmData;
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Trip film"
      description={film.tripName}
      className="sm:max-w-md"
    >
      <div className="mx-auto aspect-[4/5] max-h-[70dvh] overflow-hidden rounded-xl">
        {open && <TripFilmPlayer film={film} />}
      </div>
    </Dialog>
  );
}
