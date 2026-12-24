'use client';

// Last-resort error page: renders when the root layout itself crashes.
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'system-ui, sans-serif',
          background: '#f3f8f4',
          color: '#10281c',
          textAlign: 'center',
          padding: '1.5rem',
        }}
      >
        <p style={{ fontSize: 12, fontWeight: 700, letterSpacing: 2, color: '#dc2626' }}>500 ERROR</p>
        <h1 style={{ margin: '8px 0', fontSize: 28 }}>Something went wrong</h1>
        <p style={{ maxWidth: 420, color: '#4b6355', fontSize: 14 }}>
          An unexpected error occurred. Please try again or go back to the homepage.
        </p>
        <div style={{ marginTop: 20, display: 'flex', gap: 12 }}>
          <button
            onClick={reset}
            style={{ padding: '10px 18px', borderRadius: 8, border: 0, background: '#14532d', color: '#fff', fontWeight: 600, cursor: 'pointer' }}
          >
            Try again
          </button>
          <a
            href="/"
            style={{ padding: '10px 18px', borderRadius: 8, border: '1px solid #cfe0d4', color: '#10281c', fontWeight: 600, textDecoration: 'none', background: '#fff' }}
          >
            Go home
          </a>
        </div>
      </body>
    </html>
  );
}
