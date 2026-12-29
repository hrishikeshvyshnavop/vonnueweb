"use client";

/** For when even the layout breaks: it cannot count on the site's styles, so it brings its own. */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ display: "grid", placeContent: "center", justifyItems: "center", gap: "1.5rem", minHeight: "100svh", margin: 0, background: "#000", color: "#fff", fontFamily: "system-ui, sans-serif", textAlign: "center" }}>
        <title>Something went wrong | Vonnue</title>
        <h1 style={{ margin: 0, fontWeight: 300 }}>Something went wrong.</h1>
        <button type="button" onClick={() => retry()} style={{ padding: "0.8rem 1.9rem", border: 0, borderRadius: 999, background: "#6fe4f5", color: "#00161c", font: "inherit", fontWeight: 700, cursor: "pointer" }}>Try again</button>
      </body>
    </html>
  );
}
