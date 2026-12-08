import { SpinnerIcon } from "@/components/ui/spinner-icon";
export default function LearnLoading() {
  return (
    <main className="route-state" aria-live="polite">
      <section className="route-state-card loading-card">
        <SpinnerIcon size={32} />
        <p className="route-kicker">PREPARING YOUR LESSON</p>
        <h1>Just a moment.</h1>
        <p className="route-copy">Getting your learning path ready.</p>
      </section>
    </main>
  );
}
