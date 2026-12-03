"use client";

import type { StepProgress } from "@/lib/types";

interface Props {
  titles: string[];
  steps: StepProgress[];
}

function icon(state: StepProgress["state"]) {
  switch (state) {
    case "done":
      return <span className="text-2xl">✅</span>;
    case "warn":
      return <span className="text-2xl">⚠️</span>;
    case "error":
      return <span className="text-2xl">❌</span>;
    case "running":
      return <div className="h-7 w-7 animate-spin rounded-full border-4 border-white/20 border-t-tiktok-pink" />;
    default:
      return <div className="h-7 w-7 rounded-full border-4 border-white/15" />;
  }
}

export default function ProgressSteps({ titles, steps }: Props) {
  const doneCount = steps.filter((s) => s.state === "done" || s.state === "warn").length;
  const running = steps.find((s) => s.state === "running");
  const overall = Math.round(((doneCount + (running?.percent ? running.percent / 100 : running ? 0.3 : 0)) / steps.length) * 100);

  return (
    <div className="space-y-4">
      <div className="h-4 w-full overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full bg-gradient-to-r from-tiktok-pink to-tiktok-cyan transition-all duration-500"
          style={{ width: `${Math.min(100, overall)}%` }}
        />
      </div>
      <ol className="space-y-3">
        {titles.map((title, i) => {
          const s = steps[i] ?? { state: "waiting" };
          return (
            <li
              key={title}
              className={`flex items-start gap-4 rounded-2xl border p-4 transition ${
                s.state === "running" ? "border-tiktok-pink/60 bg-tiktok-pink/10" : "border-white/10 bg-white/5"
              }`}
            >
              <div className="mt-0.5">{icon(s.state)}</div>
              <div className="min-w-0 flex-1">
                <p className="text-lg font-bold">
                  {i + 1}. {title}
                  {s.state === "running" ? "..." : ""}
                </p>
                {s.detail && (
                  <p className={`mt-1 text-sm ${s.state === "error" ? "text-red-300" : s.state === "warn" ? "text-yellow-200" : "text-white/70"}`}>
                    {s.detail}
                  </p>
                )}
                {s.state === "running" && typeof s.percent === "number" && s.percent > 0 && (
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
                    <div className="h-full bg-tiktok-cyan transition-all" style={{ width: `${s.percent}%` }} />
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
