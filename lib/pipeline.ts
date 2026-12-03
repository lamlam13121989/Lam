import { fetchTTS, generateVeoVideo } from "./client-api";
import { renderFromImage, renderFromVideo } from "./ffmpeg";
import { getAudioDuration, type PreparedMedia } from "./media";
import type { ApiKeys, StepProgress, VoiceId } from "./types";

export interface PipelineInput {
  keys: ApiKeys;
  media: PreparedMedia;
  script: string;
  videoPrompt: string;
  voice: VoiceId;
}

export interface PipelineResult {
  blob: Blob;
  url: string;
  mode: "veo" | "original-video" | "photo-motion";
}

export const PIPELINE_STEPS = [
  "Đang tạo giọng đọc AI",
  "Đang dựng chuyển động video",
  "Đang ghép âm thanh & xuất file",
];

function errMsg(e: unknown): string {
  return e instanceof Error ? e.message : "lỗi không rõ";
}

export async function runPipeline(
  input: PipelineInput,
  update: (step: number, progress: StepProgress) => void,
): Promise<PipelineResult> {
  const { keys, media } = input;

  // ── Bước 1: Giọng đọc ──────────────────────────────
  update(0, { state: "running", detail: "AI đang đọc kịch bản của bạn..." });
  let audio: Blob;
  try {
    audio = await fetchTTS(keys, input.script, input.voice);
  } catch (e) {
    update(0, { state: "error", detail: errMsg(e) });
    throw e;
  }
  const duration = Math.max(3, Math.min(180, await getAudioDuration(audio)));
  update(0, { state: "done", detail: `Xong! Giọng đọc dài khoảng ${Math.round(duration)} giây` });

  // ── Bước 2: Chuyển động video ──────────────────────
  update(1, { state: "running", detail: "Đang chuẩn bị..." });
  let clip: Blob | null = null;
  let mode: PipelineResult["mode"] = "photo-motion";
  let warning = "";

  if (media.kind === "video") {
    clip = media.file;
    mode = "original-video";
  } else if (keys.veo) {
    try {
      clip = await generateVeoVideo(keys, media.veoImage, input.videoPrompt, (sec) =>
        update(1, {
          state: "running",
          detail: `Google Veo đang dựng video... đã ${Math.round(sec)} giây (thường mất 1–4 phút, cứ để máy chạy nhé)`,
        }),
      );
      mode = "veo";
    } catch (e) {
      warning = `Google Veo chưa tạo được (${errMsg(e)}). Đã tự chuyển sang hiệu ứng chuyển động từ ảnh.`;
      clip = null;
      mode = "photo-motion";
    }
  }

  const step2Detail =
    mode === "veo"
      ? "Xong! Google Veo đã tạo clip chuyển động"
      : mode === "original-video"
        ? "Dùng video gốc của bạn, tự cắt về khung dọc 9:16"
        : warning || "Dùng hiệu ứng Zoom/Pan mượt mà từ ảnh gốc";
  update(1, { state: warning ? "warn" : "done", detail: step2Detail });

  // ── Bước 3: Ghép & xuất file ───────────────────────
  update(2, { state: "running", detail: "Đang tải bộ ghép video (lần đầu hơi lâu, khoảng 30MB)...", percent: 0 });
  const onProgress = (p: number) =>
    update(2, { state: "running", detail: `Đang ghép video... ${p}%`, percent: p });

  let out: Blob;
  try {
    out = clip
      ? await renderFromVideo(clip, audio, duration, onProgress)
      : await renderFromImage(media.verticalImage, audio, duration, onProgress);
  } catch (e) {
    if (!clip) {
      update(2, { state: "error", detail: `Ghép video lỗi: ${errMsg(e)}` });
      throw e;
    }
    // Clip lỗi định dạng → quay về hiệu ứng từ ảnh để vẫn có video
    update(2, { state: "running", detail: "Clip gặp lỗi định dạng, đang chuyển sang hiệu ứng từ ảnh...", percent: 0 });
    mode = "photo-motion";
    try {
      out = await renderFromImage(media.verticalImage, audio, duration, onProgress);
    } catch (e2) {
      update(2, { state: "error", detail: `Ghép video lỗi: ${errMsg(e2)}` });
      throw e2;
    }
  }

  update(2, { state: "done", detail: "Xong! Video đã sẵn sàng", percent: 100 });
  return { blob: out, url: URL.createObjectURL(out), mode };
}
