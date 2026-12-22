"use client";

import * as React from "react";
import { Car } from "@/components/brand/car";
import {
  MilestoneIcon,
  PutHisabEmblem,
} from "@/components/brand/brand-mark";

/**
 * Choreographed mobile icon-opening launch animation shown on cold app open:
 * opens seamlessly from the Put Hisab emerald gantry icon, traces its border
 * and ₹ strokes, rolls the yellow car across the split highway, and lifts into the app.
 */
export function AppLaunchIntro() {
  const dismiss = React.useCallback(() => {
    const root = document.documentElement;
    if (root.dataset.launch !== "play") return;
    root.dataset.launch = "fade";
    try {
      sessionStorage.setItem("puthisab:launch_seen", "1");
    } catch {
      // private mode
    }
    window.setTimeout(() => {
      if (root.dataset.launch === "fade") {
        root.dataset.launch = "done";
      }
    }, 340);
  }, []);

  React.useEffect(() => {
    const root = document.documentElement;
    if (root.dataset.launch !== "play") return;

    const timer = window.setTimeout(dismiss, 1780);
    return () => window.clearTimeout(timer);
  }, [dismiss]);

  return (
    <div
      id="app-launch-intro"
      role="presentation"
      onClick={dismiss}
      className="fixed inset-0 z-[100] hidden flex-col justify-between overflow-hidden bg-gradient-to-b from-[#057854] via-[#046A4A] to-[#1D2522] pt-[env(safe-area-inset-top)] text-white select-none"
    >
      {/* Subtle amber highway horizon glow behind the icon */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-1/4 mx-auto h-72 w-72 rounded-full bg-[#FFC629]/14 blur-3xl"
      />

      {/* Top tap-to-skip hint */}
      <div className="relative z-10 flex justify-end px-5 pt-4">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            dismiss();
          }}
          className="cursor-pointer rounded-full bg-white/12 px-3 py-1 text-xs font-semibold text-white/85 backdrop-blur-xs transition-colors hover:bg-white/20"
        >
          Tap to skip
        </button>
      </div>

      {/* Centered Animated Mobile Icon -> Wordmark Reveal */}
      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 text-center">
        <div className="animate-launch-sign flex flex-col items-center">
          <div className="rounded-[1.75rem] shadow-[0_22px_50px_rgba(0,0,0,0.34)] ring-1 ring-white/20">
            <PutHisabEmblem animated className="h-28 w-28 sm:h-32 sm:w-32" />
          </div>
          <h1 className="animate-launch-wordmark mt-5 text-4xl font-black text-white">
            Put Hisab
          </h1>
          <p className="mt-1.5 text-sm font-medium text-white/82">
            Every trip rupee, split cleanly
          </p>

          {/* Filling highway amber progress bar */}
          <div className="mt-6 h-1.5 w-44 overflow-hidden rounded-full bg-white/20">
            <div className="animate-launch-bar h-full rounded-full bg-[#FFC629]" />
          </div>
        </div>
      </div>

      {/* Animated highway road with passing milestones and spinning-wheel Car */}
      <div
        aria-hidden="true"
        className="relative z-10 bg-[#222926] pb-[env(safe-area-inset-bottom)]"
      >
        <svg
          viewBox="0 0 800 54"
          preserveAspectRatio="none"
          className="pointer-events-none absolute -top-11 left-0 h-12 w-full"
        >
          <path
            d="M0 54V32c90-24 190-22 290 0s200 18 300-6 140-12 210 6v22z"
            fill="#193A2E"
          />
        </svg>

        <div className="relative flex h-24 items-center overflow-hidden bg-[#222926]">
          <div className="animate-lane-scroll flex w-[200%] shrink-0 items-center">
            <div className="lane-x h-1.5 w-full text-white/80" />
          </div>

          <div className="animate-milestone-pass pointer-events-none absolute top-2 left-0 w-5 opacity-95">
            <MilestoneIcon className="h-7" />
          </div>

          <div className="pointer-events-none absolute bottom-5 left-1/2 w-28 -translate-x-1/2 sm:w-32">
            <div className="animate-car-bounce">
              <Car spinning />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
