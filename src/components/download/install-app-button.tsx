"use client";

import * as React from "react";
import { Download, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/**
 * Browser PWA install trigger shown on /download when Chrome/Edge fires
 * `beforeinstallprompt`, giving users a 1-tap browser install option alongside the APK.
 */
export function InstallAppButton({
  className,
  label = "Install web app",
}: {
  className?: string;
  label?: string;
}) {
  const [deferredPrompt, setDeferredPrompt] =
    React.useState<BeforeInstallPromptEvent | null>(null);
  const [installing, setInstalling] = React.useState(false);

  React.useEffect(() => {
    function handleBeforeInstall(e: Event) {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    }
    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    return () =>
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
  }, []);

  if (!deferredPrompt) return null;

  async function handleInstall() {
    if (!deferredPrompt) return;
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        toast.success("Put Hisab installed on your device");
        setDeferredPrompt(null);
      }
    } catch {
      toast.error("Could not start browser install. Use your browser menu instead.");
    } finally {
      setInstalling(false);
    }
  }

  return (
    <Button
      type="button"
      size="lg"
      loading={installing}
      onClick={() => void handleInstall()}
      className={className}
    >
      <Smartphone className="h-5 w-5" aria-hidden="true" />
      <Download className="hidden" aria-hidden="true" />
      {label}
    </Button>
  );
}
