"use client";

import { Player } from "@remotion/player";
import { TripFilm } from "@/components/trip-film/trip-film";
import {
  FILM_FPS,
  FILM_HEIGHT,
  FILM_WIDTH,
  filmLength,
  type TripFilmData,
} from "@/lib/trip-film";

export default function TripFilmPlayer({ film }: { film: TripFilmData }) {
  return (
    <Player
      component={TripFilm}
      inputProps={film}
      durationInFrames={filmLength(film)}
      fps={FILM_FPS}
      compositionWidth={FILM_WIDTH}
      compositionHeight={FILM_HEIGHT}
      style={{ width: "100%", height: "100%" }}
      controls
      autoPlay
      initiallyMuted
      showVolumeControls={false}
    />
  );
}
