import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Page not found | Vonnue" };

export default function NotFound() {
  return (
    <main className="quiet-page">
      <h1>This path ends here.</h1>
      <p>The page you were looking for is not here.</p>
      <Link href="/">Back to the forest</Link>
    </main>
  );
}
