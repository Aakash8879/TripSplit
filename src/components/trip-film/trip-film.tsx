import * as React from "react";
import {
  AbsoluteFill,
  Easing,
  Series,
  interpolate,
  interpolateColors,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Car } from "@/components/brand/car";
import { getCategoryMeta } from "@/lib/categories";
import {
  FILM_SCENES,
  FILM_WIDTH,
  stopsSceneLength,
  type TripFilmData,
} from "@/lib/trip-film";
import { formatMinorCurrency } from "@/lib/utils";

const INK = "#18201c";
const ROAD = "#222926";
const SIGN = "#046a4a";
const YELLOW = "#ffc629";
const ROAD_HEIGHT = 230;
/** Pixels the ground moves per frame */
const SPEED = 13;

const clamp = {
  extrapolateLeft: "clamp",
  extrapolateRight: "clamp",
} as const;

/** One continuous drive from morning to dusk, with the trip's numbers along the way. */
export function TripFilm(film: TripFilmData) {
  return (
    <AbsoluteFill
      style={{ fontFamily: "var(--font-overpass), sans-serif", color: INK }}
    >
      <Landscape />
      <Series>
        <Series.Sequence durationInFrames={FILM_SCENES.title}>
          <TitleScene film={film} />
        </Series.Sequence>
        <Series.Sequence durationInFrames={stopsSceneLength(film)}>
          <StopsScene film={film} />
        </Series.Sequence>
        <Series.Sequence durationInFrames={FILM_SCENES.categories}>
          <CategoriesScene film={film} />
        </Series.Sequence>
        {film.topPayer && (
          <Series.Sequence durationInFrames={FILM_SCENES.topPayer}>
            <TopPayerScene film={film} />
          </Series.Sequence>
        )}
        <Series.Sequence durationInFrames={FILM_SCENES.settle}>
          <SettleScene film={film} />
        </Series.Sequence>
      </Series>
      <TravellingCar />
    </AbsoluteFill>
  );
}

function Landscape() {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const stops = [0, durationInFrames * 0.55, durationInFrames];
  const sky = interpolateColors(frame, stops, [
    "#cfe6e6",
    "#f8dfa6",
    "#f0a878",
  ]);
  const far = interpolateColors(frame, stops, [
    "#9cc7a8",
    "#a9bd86",
    "#84795f",
  ]);
  const near = interpolateColors(frame, stops, [
    "#5fa07a",
    "#6d9562",
    "#4d5f4a",
  ]);

  return (
    <AbsoluteFill style={{ backgroundColor: sky }}>
      <div
        style={{
          position: "absolute",
          left: 760,
          top: interpolate(frame, [0, durationInFrames], [150, 880]),
          width: 170,
          height: 170,
          borderRadius: "50%",
          backgroundColor: "#fff3c4",
        }}
      />
      <Hills color={far} offset={frame * 1.2} height={420} variant="far" />
      <Hills color={near} offset={frame * 3.2} height={270} variant="near" />
      <div
        style={{
          position: "absolute",
          inset: "auto 0 0 0",
          height: ROAD_HEIGHT,
          backgroundColor: ROAD,
          borderTop: "10px solid #e9ede6",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 120,
            left: 0,
            right: 0,
            height: 14,
            backgroundImage:
              "repeating-linear-gradient(to right, #fff 0 110px, transparent 110px 200px)",
            backgroundPositionX: -((frame * SPEED) % 200),
          }}
        />
      </div>
    </AbsoluteFill>
  );
}

// Whole sine waves, so a tile's right edge meets the next one's left without a seam
function hillPath(height: number, swell: number, ripple: number): string {
  const points = Array.from({ length: 61 }, (_, i) => {
    const t = (i / 60) * Math.PI * 2;
    const y =
      height * 0.45 - Math.sin(t) * swell - Math.sin(t * 2 + 1) * ripple;
    return `${((i / 60) * FILM_WIDTH).toFixed(1)} ${y.toFixed(1)}`;
  });
  return `M${points.join("L")}V${height}H0z`;
}

const HILLS = { far: hillPath(420, 90, 60), near: hillPath(270, 45, 38) };

function Hills({
  color,
  offset,
  height,
  variant,
}: {
  color: string;
  offset: number;
  height: number;
  variant: "far" | "near";
}) {
  const path = HILLS[variant];
  return (
    <div
      style={{
        position: "absolute",
        bottom: ROAD_HEIGHT - 4,
        left: 0,
        display: "flex",
        transform: `translateX(${-(offset % FILM_WIDTH)}px)`,
      }}
    >
      {[0, 1].map((i) => (
        <svg
          key={i}
          width={FILM_WIDTH + 2}
          height={height}
          viewBox={`0 0 ${FILM_WIDTH} ${height}`}
          preserveAspectRatio="none"
          style={{ marginRight: -2, flexShrink: 0 }}
        >
          <path d={path} fill={color} />
        </svg>
      ))}
    </div>
  );
}

function TravellingCar() {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const x = interpolate(
    frame,
    [0, 45, durationInFrames - 40, durationInFrames],
    [-340, 90, 90, 1120],
    { ...clamp, easing: Easing.inOut(Easing.cubic) },
  );
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        bottom: ROAD_HEIGHT - 110 + Math.sin(frame / 2.6) * 2.5,
        width: 310,
      }}
    >
      <Car wheelAngle={frame * 14} />
    </div>
  );
}

/** Springs a scene's content in and slides it away before the next one. */
function useSceneMotion(duration: number) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 17, mass: 0.8 } });
  const exit = interpolate(frame, [duration - 12, duration], [0, 1], {
    ...clamp,
    easing: Easing.in(Easing.cubic),
  });
  return { enter, exit };
}

function TitleScene({ film }: { film: TripFilmData }) {
  const { enter, exit } = useSceneMotion(FILM_SCENES.title);
  return (
    <AbsoluteFill
      style={{
        alignItems: "center",
        justifyContent: "flex-end",
        paddingBottom: ROAD_HEIGHT - 6,
        transform: `translate(${-exit * 1200}px, ${(1 - enter) * 1000}px)`,
      }}
    >
      <div
        style={{
          width: 720,
          borderRadius: "360px 360px 0 0",
          overflow: "hidden",
          backgroundColor: "#fff",
          textAlign: "center",
        }}
      >
        <div
          style={{
            backgroundColor: YELLOW,
            height: 290,
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "center",
            paddingBottom: 34,
            fontSize: 46,
            fontWeight: 800,
          }}
        >
          {film.days} {film.days === 1 ? "day" : "days"}, {film.people}{" "}
          {film.people === 1 ? "person" : "people"}
        </div>
        <div style={{ padding: "52px 50px 190px" }}>
          <div
            style={{
              fontSize: fitText(film.tripName, 112, 12),
              fontWeight: 900,
              lineHeight: 1.02,
              letterSpacing: "-0.02em",
              overflowWrap: "anywhere",
            }}
          >
            {truncate(film.tripName, 44)}
          </div>
          <div
            style={{
              marginTop: 22,
              fontSize: 44,
              fontWeight: 600,
              color: "#556059",
            }}
          >
            {truncate(film.destination, 40)}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
}

function StopsScene({ film }: { film: TripFilmData }) {
  const frame = useCurrentFrame();
  const duration = stopsSceneLength(film);
  const { enter, exit } = useSceneMotion(duration);

  // The counter catches up as each sign reaches the middle of the frame
  const passedAt = film.stops.map((_, i) => i * FILM_SCENES.stop + 30);
  const counted = film.stops.reduce((value, stop, i) => {
    const previous = i === 0 ? 0 : film.stops[i - 1].runningMinor;
    const progress = interpolate(
      frame,
      [passedAt[i], passedAt[i] + 18],
      [0, 1],
      { ...clamp, easing: Easing.out(Easing.cubic) },
    );
    return value + (stop.runningMinor - previous) * progress;
  }, 0);
  // Expenses after the last sign are still part of the total
  const last = film.stops.at(-1)?.runningMinor ?? 0;
  const rest = interpolate(
    frame,
    [duration - 34, duration - 20],
    [0, film.totalMinor - last],
    clamp,
  );

  return (
    <AbsoluteFill>
      <div
        style={{
          position: "absolute",
          top: 90,
          width: "100%",
          textAlign: "center",
          opacity: enter * (1 - exit),
        }}
      >
        <div style={{ fontSize: 46, fontWeight: 700 }}>Spent so far</div>
        <div
          style={{
            fontSize: 150,
            fontWeight: 900,
            letterSpacing: "-0.03em",
            lineHeight: 1.05,
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {formatWhole(counted + rest, film.currency)}
        </div>
      </div>
      {film.stops.map((stop, i) => (
        <RoadSign
          key={i}
          stop={stop}
          currency={film.currency}
          x={interpolate(
            frame - i * FILM_SCENES.stop,
            [0, 24, 46, 72],
            [1150, 250, 210, -760],
            {
              ...clamp,
              easing: Easing.bezier(0.45, 0.05, 0.55, 0.95),
            },
          )}
        />
      ))}
    </AbsoluteFill>
  );
}

function RoadSign({
  stop,
  currency,
  x,
}: {
  stop: TripFilmData["stops"][number];
  currency: string;
  x: number;
}) {
  const { icon: Icon, color } = getCategoryMeta(stop.category);
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        bottom: ROAD_HEIGHT,
        width: 660,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
      }}
    >
      <SignPlate color={color}>
        <div style={{ display: "flex", alignItems: "center", gap: 34 }}>
          <Icon size={120} strokeWidth={2.2} style={{ flexShrink: 0 }} />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 48, fontWeight: 700, lineHeight: 1.1 }}>
              {truncate(stop.title, 34)}
            </div>
            <div
              style={{
                marginTop: 8,
                fontSize: 78,
                fontWeight: 900,
                lineHeight: 1,
                whiteSpace: "nowrap",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {formatMinorCurrency(stop.amountMinor, currency)}
            </div>
          </div>
        </div>
      </SignPlate>
      <div style={{ width: 22, height: 250, backgroundColor: "#8d9891" }} />
    </div>
  );
}

function SignPlate({
  color,
  children,
}: {
  color: string;
  children: React.ReactNode;
}) {
  return (
    <div
      style={{
        width: "100%",
        backgroundColor: color,
        color: "#fff",
        padding: 12,
        borderRadius: 36,
      }}
    >
      <div
        style={{
          border: "6px solid #fff",
          borderRadius: 26,
          padding: "38px 40px",
        }}
      >
        {children}
      </div>
    </div>
  );
}

function CategoriesScene({ film }: { film: TripFilmData }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { enter, exit } = useSceneMotion(FILM_SCENES.categories);
  const max = film.categories[0]?.share || 1;
  return (
    <AbsoluteFill
      style={{
        padding: "100px 80px",
        opacity: enter,
        transform: `translateX(${-exit * 1200}px)`,
      }}
    >
      <div style={{ fontSize: 88, fontWeight: 900, letterSpacing: "-0.02em" }}>
        Where it went
      </div>
      <div style={{ marginTop: 44, display: "grid", gap: 36 }}>
        {film.categories.map((c, i) => {
          const { icon: Icon, label, color } = getCategoryMeta(c.category);
          const grow = spring({
            frame: frame - 8 - i * 7,
            fps,
            config: { damping: 20 },
          });
          return (
            <div
              key={c.category}
              style={{ display: "flex", alignItems: "center", gap: 30 }}
            >
              <div
                style={{
                  width: 120,
                  height: 120,
                  borderRadius: 24,
                  backgroundColor: color,
                  color: "#fff",
                  display: "grid",
                  placeItems: "center",
                  flexShrink: 0,
                  transform: `scale(${grow})`,
                }}
              >
                <Icon size={68} />
              </div>
              <div style={{ flex: 1 }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: 48,
                    fontWeight: 800,
                    opacity: grow,
                  }}
                >
                  <span>{label}</span>
                  <span style={{ fontVariantNumeric: "tabular-nums" }}>
                    {formatMinorCurrency(c.amountMinor, film.currency)}
                  </span>
                </div>
                <div
                  style={{
                    marginTop: 8,
                    height: 34,
                    borderRadius: 17,
                    minWidth: 34,
                    width: `${(c.share / max) * 100 * grow}%`,
                    backgroundColor: color,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
}

function TopPayerScene({ film }: { film: TripFilmData }) {
  const { enter, exit } = useSceneMotion(FILM_SCENES.topPayer);
  if (!film.topPayer) return null;
  return (
    <AbsoluteFill
      style={{
        padding: "170px 80px",
        transform: `translateX(${(1 - enter) * 1100 - exit * 1200}px)`,
      }}
    >
      <div style={{ fontSize: 60, fontWeight: 700 }}>Paid the most</div>
      <div
        style={{
          fontSize: fitText(film.topPayer.name, 210, 8),
          fontWeight: 900,
          letterSpacing: "-0.035em",
          lineHeight: 1,
          marginTop: 10,
        }}
      >
        {truncate(film.topPayer.name, 18)}
      </div>
      <div
        style={{
          marginTop: 46,
          display: "inline-block",
          alignSelf: "flex-start",
          backgroundColor: YELLOW,
          borderRadius: 24,
          padding: "22px 38px 16px",
          fontSize: 92,
          fontWeight: 900,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {formatMinorCurrency(film.topPayer.amountMinor, film.currency)}
      </div>
    </AbsoluteFill>
  );
}

function SettleScene({ film }: { film: TripFilmData }) {
  const frame = useCurrentFrame();
  const { enter } = useSceneMotion(FILM_SCENES.settle);
  const settled = film.transfers.length === 0;
  return (
    <AbsoluteFill
      style={{
        padding: "0 80px",
        transform: `translateY(${(1 - enter) * -1000}px)`,
      }}
    >
      {/* Gantry arms the sign hangs from */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          padding: "0 150px",
        }}
      >
        {[0, 1].map((i) => (
          <div
            key={i}
            style={{ width: 22, height: 110, backgroundColor: "#8d9891" }}
          />
        ))}
      </div>
      <SignPlate color={SIGN}>
        <div
          style={{
            fontSize: 84,
            fontWeight: 900,
            letterSpacing: "-0.02em",
            lineHeight: 1.05,
          }}
        >
          {settled ? "Road clear. All settled." : "To settle up"}
        </div>
        {!settled && (
          <div style={{ marginTop: 34, display: "grid", gap: 30 }}>
            {film.transfers.map((t, i) => (
              <div
                key={i}
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  justifyContent: "space-between",
                  gap: 24,
                  fontSize: 52,
                  fontWeight: 700,
                  opacity: interpolate(
                    frame,
                    [18 + i * 9, 28 + i * 9],
                    [0, 1],
                    clamp,
                  ),
                }}
              >
                <span>
                  {truncate(t.from, 10)} pays {truncate(t.to, 10)}
                </span>
                <span
                  style={{
                    fontSize: 60,
                    fontWeight: 900,
                    whiteSpace: "nowrap",
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {formatMinorCurrency(t.amountMinor, film.currency)}
                </span>
              </div>
            ))}
            {film.moreTransfers > 0 && (
              <div style={{ fontSize: 44, fontWeight: 600 }}>
                and {film.moreTransfers} more
              </div>
            )}
          </div>
        )}
      </SignPlate>
    </AbsoluteFill>
  );
}

/** Whole units only, so the running counter doesn't flicker through paise. */
function formatWhole(amountMinor: number, currency: string): string {
  return formatMinorCurrency(Math.round(amountMinor / 100) * 100, currency);
}

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

/** Shrinks type once text is longer than `comfortable` characters. */
function fitText(text: string, size: number, comfortable: number): number {
  return Math.max(
    size * 0.55,
    size * Math.min(1, comfortable / Math.max(1, text.length)),
  );
}
