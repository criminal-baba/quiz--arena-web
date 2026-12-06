export function PageHeader({ over, title }: { over: string; title: string }) {
  return (
    <header className="rounded-panel bg-strong px-5 py-4 text-white">
      <p>{over}</p>
      <h1 className="text-title font-bold">{title}</h1>
    </header>
  );
}
