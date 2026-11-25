export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-border">
        <div className="mx-auto flex min-h-20 max-w-7xl items-center px-6">
          <span className="brand">Calendo</span>
        </div>
      </header>
      <main
        id="main-content"
        className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-6 py-12"
        tabIndex={-1}
      >
        <h1 className="page-title">A shared space for your next meeting.</h1>
        <p className="max-w-prose text-body">
          Your meeting rooms and schedules, together in one place.
        </p>
        <p className="max-w-prose text-muted-foreground">
          Room booking will be available here soon.
        </p>
      </main>
      <footer className="border-t border-border px-6 py-6 text-sm text-muted-foreground">
        <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-4">
          <span>Calendo</span>
          <span>All schedules use Vietnam time (UTC+7).</span>
        </div>
      </footer>
    </div>
  );
}
