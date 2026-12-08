"use client";
import { useEffect } from "react";
import { ArrowCounterClockwiseIcon } from "@phosphor-icons/react/ArrowCounterClockwise";
import { WarningCircleIcon } from "@phosphor-icons/react/WarningCircle";
import { Button } from "@/components/ui/button";
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="route-state">
      <section className="route-state-card">
        <span className="route-state-icon route-state-error">
          <WarningCircleIcon size={26} />
        </span>
        <p className="route-kicker">A SMALL SETBACK</p>
        <h1>This page hit a snag.</h1>
        <p className="route-copy">Try loading the viewer again.</p>
        <Button
          variant="primary"
          icon={<ArrowCounterClockwiseIcon size={16} />}
          onClick={reset}
        >
          Try again
        </Button>
      </section>
    </main>
  );
}
