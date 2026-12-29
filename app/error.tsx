"use client";

import { useEffect } from "react";
import { contactEmail } from "./glow-forest/story";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <main className="quiet-page">
      <h1>Something went wrong.</h1>
      <p>Please try again, or write to us at {contactEmail}.</p>
      <button type="button" onClick={() => retry()}>Try again</button>
    </main>
  );
}
