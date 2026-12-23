import * as React from "react";
import { BrandMark } from "@/components/brand/brand-mark";
import { Car } from "@/components/brand/car";
import { SignRow, Signboard } from "@/components/ui/signboard";

const EXAMPLE_BALANCES = [
  { name: "Priya", detail: "pays you", amount: "₹2,400" },
  { name: "Rahul", detail: "pays you", amount: "₹1,150" },
  { name: "Aman", detail: "you pay", amount: "₹600" },
];

export function AuthLayout({
  title,
  description,
  children,
}: {
  title: React.ReactNode;
  description: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-card lg:grid lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
      <RoadScene />
      <main className="flex flex-col items-center px-5 py-9 lg:justify-center">
        <div className="w-full max-w-sm">
          <h1 className="text-3xl font-extrabold tracking-tight">{title}</h1>
          <div className="mt-1.5 text-base text-muted-foreground">
            {description}
          </div>
          <div className="mt-7">{children}</div>
        </div>
      </main>
    </div>
  );
}

/** A highway sign with example balances; a thin strip of the same road on phones. */
function RoadScene() {
  return (
    <aside className="relative flex h-40 flex-col overflow-hidden bg-sky [container-type:inline-size] lg:h-auto lg:min-h-screen">
      <div className="relative z-10 p-5 lg:px-12 lg:pt-10">
        <BrandMark className="w-fit rounded-xl bg-road py-2 pl-3 pr-4 text-road-foreground" />
        <p className="mt-9 hidden max-w-lg text-5xl font-black leading-[1.05] tracking-tight lg:block">
          Enjoy the trip.
          <br />
          The hisab is done.
        </p>
      </div>

      {/* Hills */}
      <svg
        viewBox="0 0 800 260"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="absolute inset-x-0 bottom-10 h-24 w-full lg:bottom-28 lg:h-72"
      >
        <path
          d="M0 150C120 40 200 60 320 120S560 30 680 60S780 110 800 120V260H0z"
          className="fill-hill-far"
        />
        <path
          d="M0 200C140 110 240 130 380 190S640 130 800 170V260H0z"
          className="fill-hill-near"
        />
      </svg>

      <div className="relative z-10 mt-auto hidden w-full max-w-md flex-col self-center px-6 lg:flex">
        <Signboard aria-label="Example of a trip's balances">
          <div className="space-y-3.5">
            {EXAMPLE_BALANCES.map((row) => (
              <SignRow
                key={row.name}
                label={row.name}
                detail={row.detail}
                value={row.amount}
              />
            ))}
          </div>
        </Signboard>
        <div
          aria-hidden="true"
          className="mx-auto flex h-24 w-2/3 justify-between"
        >
          <span className="w-3 bg-[#8d9891]" />
          <span className="w-3 bg-[#8d9891]" />
        </div>
      </div>

      <div
        aria-hidden="true"
        className="relative z-10 mt-auto flex h-10 shrink-0 items-center bg-road lg:mt-0 lg:h-28"
      >
        <div className="lane-x h-1 w-full text-white/85 lg:h-1.5" />
        <div className="animate-drive-past absolute bottom-5 left-0 w-20 motion-reduce:left-[60%] lg:bottom-14 lg:w-36">
          <Car spinning />
        </div>
      </div>
    </aside>
  );
}
