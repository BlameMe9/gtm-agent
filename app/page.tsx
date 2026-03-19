import { Dashboard } from "./dashboard";

export default function Home() {
  return (
    <main className="min-h-screen bg-neutral-50 p-8">
      <div className="mx-auto max-w-5xl">
        <h1 className="text-3xl font-bold tracking-tight text-neutral-900">
          GetUp TikTok Agent
        </h1>
        <p className="mt-1 text-sm text-neutral-500">
          Autonomous self-improving content pipeline
        </p>
        <Dashboard />
      </div>
    </main>
  );
}
