import type { MediaKind } from "./types";

export interface PreparedMedia {
  kind: MediaKind;
  file: File;
  /** Đường dẫn tạm để xem trước file gốc */
  previewUrl: string;
  /** Ảnh JPEG (tối đa 1024px) gửi cho GPT-4o Vision */
  aiImage: string;
  /** Ảnh dọc 720x1280 gửi cho Google Veo */
  veoImage: string;
  /** Ảnh dọc 1440x2560 dùng cho hiệu ứng Zoom/Pan dự phòng */
  verticalImage: Blob;
}

export const MAX_VIDEO_MB = 150;

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

function ctx2d(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Trình duyệt không hỗ trợ xử lý ảnh. Hãy dùng Chrome hoặc Edge bản mới.");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  return ctx;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(new Error("Không đọc được ảnh này. Hãy dùng ảnh JPG, PNG hoặc WebP (ảnh HEIC của iPhone cần chuyển sang JPG trước)."));
    img.src = url;
  });
}

/** Đưa nguồn (ảnh/khung hình video) về 1 canvas, cạnh dài tối đa 2560px */
function toSourceCanvas(src: CanvasImageSource, w: number, h: number): HTMLCanvasElement {
  const scale = Math.min(1, 2560 / Math.max(w, h));
  const c = makeCanvas(w * scale, h * scale);
  ctx2d(c).drawImage(src, 0, 0, c.width, c.height);
  return c;
}

function grabVideoFrame(url: string): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const v = document.createElement("video");
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    const timer = window.setTimeout(
      () => reject(new Error("Không đọc được video. Hãy dùng file MP4 quay từ điện thoại.")),
      20000,
    );
    v.onloadedmetadata = () => {
      const d = Number.isFinite(v.duration) ? v.duration : 2;
      v.currentTime = Math.min(1, d / 2);
    };
    v.onseeked = () => {
      window.clearTimeout(timer);
      try {
        resolve(toSourceCanvas(v, v.videoWidth, v.videoHeight));
      } catch (e) {
        reject(e);
      }
    };
    v.onerror = () => {
      window.clearTimeout(timer);
      reject(new Error("Không đọc được video. Hãy dùng file MP4 quay từ điện thoại."));
    };
    v.src = url;
  });
}

function drawScaled(src: HTMLCanvasElement, maxSide: number): HTMLCanvasElement {
  const scale = Math.min(1, maxSide / Math.max(src.width, src.height));
  const c = makeCanvas(src.width * scale, src.height * scale);
  ctx2d(c).drawImage(src, 0, 0, c.width, c.height);
  return c;
}

function drawCover(ctx: CanvasRenderingContext2D, src: HTMLCanvasElement, W: number, H: number) {
  const scale = Math.max(W / src.width, H / src.height);
  const dw = src.width * scale;
  const dh = src.height * scale;
  ctx.drawImage(src, (W - dw) / 2, (H - dh) / 2, dw, dh);
}

/** Tạo khung dọc 9:16: nền mờ + ảnh gốc đặt giữa (không bị cắt mất sản phẩm) */
function drawVertical(src: HTMLCanvasElement, W: number, H: number): HTMLCanvasElement {
  const c = makeCanvas(W, H);
  const ctx = ctx2d(c);
  const ratioDiff = Math.abs(src.width / src.height - W / H) / (W / H);

  if (ratioDiff < 0.08) {
    // Ảnh đã gần đúng tỷ lệ dọc → lấp đầy luôn
    drawCover(ctx, src, W, H);
    return c;
  }

  // Nền mờ: thu nhỏ rồi phóng to lại (chạy được trên mọi trình duyệt)
  const tiny = makeCanvas(Math.max(8, W / 28), Math.max(8, H / 28));
  drawCover(ctx2d(tiny), src, tiny.width, tiny.height);
  ctx.drawImage(tiny, 0, 0, W, H);
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.fillRect(0, 0, W, H);

  // Ảnh chính, vừa khít khung
  const scale = Math.min(W / src.width, H / src.height);
  const dw = src.width * scale;
  const dh = src.height * scale;
  ctx.shadowColor = "rgba(0,0,0,0.35)";
  ctx.shadowBlur = W / 30;
  ctx.drawImage(src, (W - dw) / 2, (H - dh) / 2, dw, dh);
  return c;
}

function canvasToBlob(c: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    c.toBlob((b) => (b ? resolve(b) : reject(new Error("Không xử lý được ảnh."))), "image/jpeg", quality);
  });
}

export function isVideoFile(file: File): boolean {
  return file.type.startsWith("video/") || /\.(mp4|mov|m4v|webm)$/i.test(file.name);
}

export async function prepareMedia(file: File): Promise<PreparedMedia> {
  const kind: MediaKind = isVideoFile(file) ? "video" : "image";
  if (kind === "video" && file.size > MAX_VIDEO_MB * 1024 * 1024) {
    throw new Error(`Video quá nặng (trên ${MAX_VIDEO_MB}MB). Hãy cắt ngắn video hoặc dùng ảnh.`);
  }
  if (kind === "image" && !/^image\/(jpeg|png|webp)$/.test(file.type) && !/\.(jpe?g|png|webp)$/i.test(file.name)) {
    throw new Error("Chỉ nhận ảnh JPG, PNG, WebP hoặc video MP4.");
  }

  const previewUrl = URL.createObjectURL(file);
  let source: HTMLCanvasElement;
  if (kind === "video") {
    source = await grabVideoFrame(previewUrl);
  } else {
    const img = await loadImage(previewUrl);
    source = toSourceCanvas(img, img.naturalWidth, img.naturalHeight);
  }

  const aiImage = drawScaled(source, 1024).toDataURL("image/jpeg", 0.85);
  const veoImage = drawVertical(source, 720, 1280).toDataURL("image/jpeg", 0.9);
  const verticalImage = await canvasToBlob(drawVertical(source, 1440, 2560), 0.92);

  return { kind, file, previewUrl, aiImage, veoImage, verticalImage };
}

export async function getAudioDuration(blob: Blob): Promise<number> {
  try {
    const W = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
    const Ctx = W.AudioContext ?? W.webkitAudioContext;
    if (!Ctx) throw new Error("no audio context");
    const ctx = new Ctx();
    try {
      const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
      return buf.duration;
    } finally {
      void ctx.close();
    }
  } catch {
    // Cách dự phòng: dùng thẻ <audio>
    return new Promise((resolve) => {
      const a = document.createElement("audio");
      const url = URL.createObjectURL(blob);
      a.preload = "metadata";
      a.onloadedmetadata = () => {
        const d = Number.isFinite(a.duration) ? a.duration : 35;
        URL.revokeObjectURL(url);
        resolve(d);
      };
      a.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(35);
      };
      a.src = url;
    });
  }
}
