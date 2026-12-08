import { TaskReviewer } from "@/components/TaskReviewer";

export default function HomePage() {
  return (
    <div className="relative min-h-screen overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-20 bg-grid mask-fade-b" />
      <div
        aria-hidden
        className="pointer-events-none absolute -top-48 left-1/2 -z-10 h-[38rem] w-[38rem] -translate-x-1/2 rounded-full bg-[radial-gradient(circle_at_center,hsl(var(--primary)/0.30),transparent_62%)] blur-3xl animate-glow-drift"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-40 top-24 -z-10 h-[26rem] w-[26rem] rounded-full bg-[radial-gradient(circle_at_center,hsl(280_80%_62%/0.22),transparent_65%)] blur-3xl"
      />

      <main className="relative px-4 py-14 sm:py-20">
        <TaskReviewer />
      </main>
    </div>
  );
}
