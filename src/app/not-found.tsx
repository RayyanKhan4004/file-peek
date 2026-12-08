"use client";
import Link from "next/link";
import { ArrowLeftIcon } from "@phosphor-icons/react/ArrowLeft";
import { BookOpenIcon } from "@phosphor-icons/react/BookOpen";
export default function NotFound() {
  return (
    <main className="route-state">
      <section className="route-state-card">
        <span className="route-state-icon">
          <BookOpenIcon size={26} />
        </span>
        <p className="route-kicker">PAGE NOT FOUND</p>
        <h1>Let’s find your place.</h1>
        <p className="route-copy">
          That page isn’t part of this learning path.
        </p>
        <Link className="ui-button ui-button-primary" href="/learn">
          <ArrowLeftIcon size={16} /> Back to the curriculum
        </Link>
      </section>
    </main>
  );
}
