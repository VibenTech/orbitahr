"use client";

// Last-resort boundary: catches errors thrown by the ROOT layout itself.
// Because it replaces the root layout, it must render its own <html>/<body>
// and cannot depend on providers, the theme, or Tailwind — hence inline styles.
import * as React from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
          background: "#f8fafc",
          color: "#0f172a",
        }}
      >
        <div style={{ maxWidth: 420, padding: 32, textAlign: "center" }}>
          <h2 style={{ fontSize: 18, fontWeight: 600, margin: "0 0 8px" }}>Something went wrong</h2>
          <p style={{ fontSize: 14, color: "#64748b", margin: "0 0 20px", lineHeight: 1.6 }}>
            The application ran into an unexpected error. Please try reloading.
          </p>
          <button
            onClick={() => reset()}
            style={{
              cursor: "pointer",
              border: "none",
              borderRadius: 8,
              padding: "9px 18px",
              fontSize: 14,
              fontWeight: 500,
              color: "#ffffff",
              background: "#4f46e5",
            }}
          >
            Reload
          </button>
        </div>
      </body>
    </html>
  );
}
