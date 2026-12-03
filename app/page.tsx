"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import ApiKeyModal from "@/components/ApiKeyModal";
import ProgressSteps from "@/components/ProgressSteps";
import UploadDropzone from "@/components/UploadDropzone";
import { fetchIdeas, fetchScript } from "@/lib/client-api";
import { prepareMedia, type PreparedMedia } from "@/lib/media";
import { PIPELINE_STEPS, runPipeline, type PipelineResult } from "@/lib/pipeline";
import { EMPTY_KEYS, loadKeys, saveKeys } from "@/lib/storage";
import {
  GOALS,
  VOICES,
  type ApiKeys,
  type Goal,
  type Idea,
  type ScriptResult,
  type StepProgress,
  type VoiceId,
} from "@/lib/types";

const INITIAL_PROGRESS: StepProgress[] = PIPELINE_STEPS.map(() => ({ state: "waiting" }));

function countWords(text: string) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function StepHeader({ n, title, hint, active }: { n: number; title: string; hint?: string; active: boolean }) {
  return (
    <div className={`mb-5 flex items-start gap-3 ${active ? "" : "opacity-60"}`}>
      <div className="step-badge">{n}</div>
      <div>
        <h2 className="text-xl font-black sm:text-2xl">{title}</h2>
        {hint && <p className="text-white/60">{hint}</p>}
      </div>
    </div>
  );
}

function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="mt-4 rounded-2xl border border-red-400/40 bg-red-500/10 p-4 text-red-200">
      <p>😥 {message}</p>
      {onRetry && (
        <button className="btn-secondary mt-3" onClick={onRetry}>
          🔄 Thử lại
        </button>
      )}
    </div>
  );
}

export default function Home() {
  // ── Cài đặt key ───────────────────────────
  const [keys, setKeys] = useState<ApiKeys>(EMPTY_KEYS);
  const [keysLoaded, setKeysLoaded] = useState(false);
  const [showKeys, setShowKeys] = useState(false);

  useEffect(() => {
    const k = loadKeys();
    setKeys(k);
    setKeysLoaded(true);
    if (!k.openai) setShowKeys(true);
  }, []);

  // ── Bước 1 ────────────────────────────────
  const [media, setMedia] = useState<PreparedMedia | null>(null);
  const [mediaBusy, setMediaBusy] = useState(false);
  const [mediaError, setMediaError] = useState("");
  const [note, setNote] = useState("");
  const [goal, setGoal] = useState<Goal>("affiliate");
  const [voice, setVoice] = useState<VoiceId>("female_south");

  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [ideasLoading, setIdeasLoading] = useState(false);
  const [ideasError, setIdeasError] = useState("");
  const [selectedIdea, setSelectedIdea] = useState<number | null>(null);

  // ── Bước 2 ────────────────────────────────
  const [script, setScript] = useState<ScriptResult | null>(null);
  const [scriptLoading, setScriptLoading] = useState(false);
  const [scriptError, setScriptError] = useState("");
  const [showPrompt, setShowPrompt] = useState(false);

  // ── Bước 3 & 4 ────────────────────────────
  const [progress, setProgress] = useState<StepProgress[]>(INITIAL_PROGRESS);
  const [rendering, setRendering] = useState(false);
  const [renderError, setRenderError] = useState("");
  const [result, setResult] = useState<PipelineResult | null>(null);
  const [copied, setCopied] = useState(false);

  const step2Ref = useRef<HTMLDivElement>(null);
  const step3Ref = useRef<HTMLDivElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const scrollTo = (ref: React.RefObject<HTMLDivElement | null>) =>
    setTimeout(() => ref.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 150);

  const requireOpenAI = useCallback(() => {
    if (!keys.openai) {
      setShowKeys(true);
      return false;
    }
    return true;
  }, [keys.openai]);

  // ── Hành động ─────────────────────────────
  const generateIdeas = useCallback(
    async (m: PreparedMedia | null = media, g: Goal = goal) => {
      if (!m) return;
      if (!requireOpenAI()) return;
      setIdeasLoading(true);
      setIdeasError("");
      setIdeas([]);
      setSelectedIdea(null);
      setScript(null);
      setResult(null);
      try {
        const list = await fetchIdeas(keys, { image: m.aiImage, note, goal: g });
        setIdeas(list);
      } catch (e) {
        setIdeasError(e instanceof Error ? e.message : "Không lấy được ý tưởng.");
      } finally {
        setIdeasLoading(false);
      }
    },
    [media, goal, note, keys, requireOpenAI],
  );

  const handleFile = async (file: File) => {
    setMediaBusy(true);
    setMediaError("");
    setIdeas([]);
    setSelectedIdea(null);
    setScript(null);
    setResult(null);
    setRenderError("");
    setProgress(INITIAL_PROGRESS);
    try {
      if (media) URL.revokeObjectURL(media.previewUrl);
      const prepared = await prepareMedia(file);
      setMedia(prepared);
      setMediaBusy(false);
      if (keys.openai) void generateIdeas(prepared, goal);
    } catch (e) {
      setMedia(null);
      setMediaError(e instanceof Error ? e.message : "Không đọc được file.");
      setMediaBusy(false);
    }
  };

  const chooseIdea = async (index: number) => {
    if (!media || !requireOpenAI()) return;
    setSelectedIdea(index);
    setScript(null);
    setScriptError("");
    setResult(null);
    setRenderError("");
    setProgress(INITIAL_PROGRESS);
    setScriptLoading(true);
    scrollTo(step2Ref);
    try {
      const s = await fetchScript(keys, { image: media.aiImage, note, goal, voice, idea: ideas[index] });
      setScript(s);
    } catch (e) {
      setScriptError(e instanceof Error ? e.message : "Không viết được kịch bản.");
    } finally {
      setScriptLoading(false);
    }
  };

  const createVideo = async () => {
    if (!media || !script || !requireOpenAI()) return;
    if (!script.script.trim()) {
      setRenderError("Lời thoại đang trống, bạn hãy nhập lời thoại trước nhé.");
      return;
    }
    if (result) URL.revokeObjectURL(result.url);
    setResult(null);
    setRenderError("");
    setRendering(true);
    setProgress(INITIAL_PROGRESS);
    scrollTo(step3Ref);
    try {
      const out = await runPipeline(
        { keys, media, script: script.script, videoPrompt: script.videoPrompt, voice },
        (step, p) =>
          setProgress((prev) => {
            const next = [...prev];
            next[step] = p;
            return next;
          }),
      );
      setResult(out);
      scrollTo(resultRef);
    } catch (e) {
      setRenderError(e instanceof Error ? e.message : "Không tạo được video.");
    } finally {
      setRendering(false);
    }
  };

  const copyCaption = async () => {
    if (!script) return;
    const text = `${script.caption}\n\n${script.hashtags.map((h) => `#${h}`).join(" ")}`;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const startOver = () => {
    if (media) URL.revokeObjectURL(media.previewUrl);
    if (result) URL.revokeObjectURL(result.url);
    setMedia(null);
    setNote("");
    setIdeas([]);
    setSelectedIdea(null);
    setScript(null);
    setResult(null);
    setRenderError("");
    setProgress(INITIAL_PROGRESS);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const currentStep = result ? 4 : script ? 3 : selectedIdea !== null ? 2 : 1;
  const words = script ? countWords(script.script) : 0;
  const fileName = `video-tiktok-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")}.mp4`;

  return (
    <main className="mx-auto max-w-4xl px-4 pb-24 pt-6 sm:px-6">
      {/* ── Thanh trên cùng ── */}
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black sm:text-3xl">
            🎬 TikTok <span className="bg-gradient-to-r from-tiktok-pink to-tiktok-cyan bg-clip-text text-transparent">AI Video</span>
          </h1>
          <p className="text-white/60">Chỉ cần 1 tấm ảnh → có ngay video TikTok hoàn chỉnh</p>
        </div>
        <button className={`btn-secondary ${keysLoaded && !keys.openai ? "animate-pulse border-tiktok-pink" : ""}`} onClick={() => setShowKeys(true)}>
          🔑 {keys.openai ? "API Key ✓" : "Nhập API Key"}
        </button>
      </header>

      {/* ── Thanh các bước ── */}
      <nav className="mb-8 grid grid-cols-4 gap-2 text-center text-xs font-semibold sm:text-sm">
        {["Tải ảnh", "Chọn ý tưởng", "Kịch bản", "Video"].map((label, i) => (
          <div
            key={label}
            className={`rounded-xl px-2 py-2 ${
              currentStep === i + 1
                ? "bg-gradient-to-r from-tiktok-pink to-fuchsia-600 text-white"
                : currentStep > i + 1
                  ? "bg-white/15 text-white"
                  : "bg-white/5 text-white/40"
            }`}
          >
            {currentStep > i + 1 ? "✓ " : `${i + 1}. `}
            {label}
          </div>
        ))}
      </nav>

      <div className="space-y-6">
        {/* ═══════════ BƯỚC 1 ═══════════ */}
        <section className="card">
          <StepHeader n={1} title="Tải ảnh lên & chọn kiểu video" hint="Ảnh sản phẩm, ảnh bối cảnh, hoặc 1 đoạn video ngắn" active />

          <UploadDropzone media={media} busy={mediaBusy} onFile={handleFile} />
          {mediaError && <ErrorBox message={mediaError} />}

          <div className="mt-6 grid gap-6 sm:grid-cols-2">
            <div>
              <p className="mb-2 font-bold">🎯 Mục tiêu video</p>
              <div className="grid gap-2">
                {GOALS.map((g) => (
                  <button key={g.id} className={`chip ${goal === g.id ? "chip-on" : "chip-off"}`} onClick={() => setGoal(g.id)}>
                    <span className="text-lg font-bold">
                      {g.emoji} {g.label}
                    </span>
                    <span className="text-sm text-white/60">{g.desc}</span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-2 font-bold">🎙️ Giọng đọc AI</p>
              <div className="grid grid-cols-2 gap-2">
                {VOICES.map((v) => (
                  <button
                    key={v.id}
                    className={`chip items-center justify-center py-4 ${voice === v.id ? "chip-on" : "chip-off"}`}
                    onClick={() => setVoice(v.id)}
                  >
                    <span className="text-2xl">{v.emoji}</span>
                    <span className="font-bold">{v.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-6">
            <p className="mb-2 font-bold">
              📝 Ghi chú thêm <span className="font-normal text-white/50">(không bắt buộc – có thể bỏ trống)</span>
            </p>
            <textarea
              className="input min-h-[80px]"
              placeholder="Ví dụ: Son môi giá 99k, màu đỏ gạch, đang giảm 50%..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <button className="btn-primary mt-6 w-full" disabled={!media || ideasLoading || mediaBusy} onClick={() => void generateIdeas()}>
            {ideasLoading ? "⏳ AI đang xem ảnh và nghĩ ý tưởng..." : ideas.length ? "🔄 AI Nghĩ Lại Ý Tưởng Khác" : "✨ AI Tự Nghĩ Ý Tưởng"}
          </button>
          {!media && <p className="mt-2 text-center text-sm text-white/50">Hãy tải ảnh lên trước nhé 👆</p>}

          {ideasLoading && (
            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-40 animate-pulse rounded-2xl bg-white/10" />
              ))}
            </div>
          )}
          {ideasError && <ErrorBox message={ideasError} onRetry={() => void generateIdeas()} />}

          {ideas.length > 0 && (
            <div className="mt-6">
              <p className="mb-3 text-lg font-bold">👇 Bấm chọn 1 ý tưởng bạn thích nhất:</p>
              <div className="grid gap-3 sm:grid-cols-3">
                {ideas.map((idea, i) => (
                  <button
                    key={i}
                    disabled={scriptLoading || rendering}
                    onClick={() => void chooseIdea(i)}
                    className={`flex flex-col rounded-2xl border-2 p-4 text-left transition disabled:cursor-wait ${
                      selectedIdea === i
                        ? "border-tiktok-cyan bg-tiktok-cyan/10 shadow-lg shadow-cyan-500/20"
                        : "border-white/10 bg-white/5 hover:-translate-y-1 hover:border-tiktok-pink"
                    }`}
                  >
                    <span className="mb-1 text-xs font-bold uppercase tracking-wider text-tiktok-pink">Ý tưởng {i + 1}</span>
                    <span className="text-lg font-black leading-snug">{idea.title}</span>
                    <span className="mt-2 text-sm text-white/70">{idea.angle}</span>
                    <span className="mt-3 rounded-xl bg-black/30 p-2 text-sm italic text-tiktok-cyan">🎣 “{idea.hook}”</span>
                    <span className="mt-3 text-sm font-bold">{selectedIdea === i ? "✅ Đã chọn" : "👉 Chọn ý tưởng này"}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* ═══════════ BƯỚC 2 ═══════════ */}
        <section ref={step2Ref} className={`card scroll-mt-4 ${selectedIdea === null ? "opacity-50" : ""}`}>
          <StepHeader n={2} title="Kịch bản do AI viết" hint="Bạn có thể sửa lại chữ nếu muốn, hoặc giữ nguyên" active={selectedIdea !== null} />

          {selectedIdea === null && <p className="text-white/50">Chọn 1 ý tưởng ở Bước 1 để AI viết kịch bản.</p>}

          {scriptLoading && (
            <div className="flex items-center gap-3 rounded-2xl bg-white/5 p-5">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-white/20 border-t-tiktok-pink" />
              <p className="text-lg">AI đang viết lời thoại và mô tả cảnh quay...</p>
            </div>
          )}
          {scriptError && <ErrorBox message={scriptError} onRetry={() => selectedIdea !== null && void chooseIdea(selectedIdea)} />}

          {script && !scriptLoading && (
            <div className="space-y-5">
              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold">🗣️ Lời thoại tiếng Việt</p>
                  <span className={`rounded-full px-3 py-1 text-sm ${words > 170 ? "bg-yellow-500/20 text-yellow-200" : "bg-white/10 text-white/70"}`}>
                    {words} chữ · khoảng {Math.max(5, Math.round(words / 3.6))} giây
                  </span>
                </div>
                <textarea
                  className="input min-h-[180px] text-lg leading-relaxed"
                  value={script.script}
                  onChange={(e) => setScript({ ...script, script: e.target.value })}
                />
              </div>

              <div>
                <button className="text-sm font-semibold text-tiktok-cyan underline" onClick={() => setShowPrompt((v) => !v)}>
                  {showPrompt ? "▲ Ẩn mô tả cảnh quay (tiếng Anh)" : "▼ Xem mô tả cảnh quay gửi cho AI tạo video (tiếng Anh)"}
                </button>
                {showPrompt && (
                  <textarea
                    className="input mt-2 min-h-[130px] font-mono text-sm"
                    value={script.videoPrompt}
                    onChange={(e) => setScript({ ...script, videoPrompt: e.target.value })}
                  />
                )}
              </div>

              <div className="rounded-2xl bg-black/20 p-4">
                <p className="mb-1 font-bold">💬 Caption gợi ý</p>
                <p className="text-white/80">{script.caption}</p>
                <p className="mt-2 text-tiktok-cyan">{script.hashtags.map((h) => `#${h}`).join(" ")}</p>
              </div>
            </div>
          )}
        </section>

        {/* ═══════════ BƯỚC 3 ═══════════ */}
        <section ref={step3Ref} className={`card scroll-mt-4 ${!script ? "opacity-50" : ""}`}>
          <StepHeader
            n={3}
            title="Tạo video hoàn chỉnh"
            hint={keys.veo ? "Đang bật Google Veo: AI sẽ biến ảnh thành video chuyển động thật" : "Chế độ hiệu ứng ảnh Zoom/Pan (thêm key Google Veo để có chuyển động AI)"}
            active={!!script}
          />

          <button className="btn-primary w-full py-5 text-xl" disabled={!script || rendering || scriptLoading} onClick={() => void createVideo()}>
            {rendering ? "⏳ Đang tạo video, vui lòng đợi..." : result ? "🔁 Tạo Lại Video" : "🚀 Tự Động Tạo Video Hoàn Chỉnh"}
          </button>

          {(rendering || progress.some((p) => p.state !== "waiting")) && (
            <div className="mt-6">
              <ProgressSteps titles={PIPELINE_STEPS} steps={progress} />
              {rendering && (
                <p className="mt-4 text-center text-sm text-white/60">
                  💡 Đừng đóng tab này. Máy sẽ hơi nóng và chậm một chút trong lúc ghép video – đó là bình thường.
                </p>
              )}
            </div>
          )}
          {renderError && <ErrorBox message={renderError} onRetry={() => void createVideo()} />}
        </section>

        {/* ═══════════ BƯỚC 4 ═══════════ */}
        {result && script && (
          <section ref={resultRef} className="card scroll-mt-4 border-tiktok-cyan/40">
            <StepHeader n={4} title="🎉 Video của bạn đã xong!" hint="Xem thử, tải về rồi đăng lên TikTok thôi" active />

            <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
              <video
                src={result.url}
                controls
                autoPlay
                playsInline
                className="aspect-[9/16] w-full max-w-[300px] rounded-3xl bg-black shadow-2xl shadow-pink-500/20"
              />
              <div className="flex w-full flex-1 flex-col gap-3">
                <a href={result.url} download={fileName} className="btn-primary w-full py-5 text-xl">
                  ⬇️ Tải Video Về Đăng TikTok (.mp4)
                </a>
                <button className="btn-secondary w-full py-4 text-lg" onClick={() => void copyCaption()}>
                  {copied ? "✅ Đã copy! Dán vào ô mô tả TikTok" : "📋 Copy Caption & Hashtag"}
                </button>
                <div className="rounded-2xl bg-black/20 p-4 text-sm">
                  <p className="text-white/80">{script.caption}</p>
                  <p className="mt-2 text-tiktok-cyan">{script.hashtags.map((h) => `#${h}`).join(" ")}</p>
                </div>
                <p className="text-sm text-white/50">
                  {result.mode === "veo"
                    ? "🎥 Video được tạo bằng Google Veo."
                    : result.mode === "original-video"
                      ? "🎥 Video được dựng từ video gốc của bạn."
                      : "🎥 Video được tạo bằng hiệu ứng Zoom/Pan từ ảnh gốc."}{" "}
                  Dung lượng: {(result.blob.size / 1024 / 1024).toFixed(1)} MB
                </p>
                <button className="btn-secondary mt-2" onClick={startOver}>
                  ➕ Làm Video Mới
                </button>
              </div>
            </div>
          </section>
        )}
      </div>

      <footer className="mt-12 text-center text-xs text-white/40">
        Key của bạn chỉ lưu trên trình duyệt này. Hãy kiểm tra lại nội dung trước khi đăng và tuân thủ quy định của TikTok.
      </footer>

      <ApiKeyModal
        open={showKeys}
        initial={keys}
        onClose={() => setShowKeys(false)}
        onSave={(k) => {
          saveKeys(k);
          setKeys(k);
          setShowKeys(false);
        }}
      />
    </main>
  );
}
