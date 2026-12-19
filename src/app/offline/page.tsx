"use client";

import Link from "next/link";
import { WifiOff, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function OfflinePage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="max-w-md w-full">
        <CardContent className="space-y-4 pt-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted">
            <WifiOff className="h-6 w-6 text-muted-foreground" />
          </div>
          <h1 className="text-2xl font-black tracking-tight">
            You&apos;re offline
          </h1>
          <p className="text-sm text-muted-foreground">
            Spotty signal on the highway? Any expenses you saved offline are
            stored safely on this device and will sync automatically once
            you&apos;re back online.
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            <Button
              type="button"
              onClick={() => window.location.reload()}
            >
              <RefreshCw className="h-4 w-4" />
              Try again
            </Button>
            <Button asChild variant="outline">
              <Link href="/expenses/new">Add expense</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
