import type { FFmpeg } from "@ffmpeg/ffmpeg";

const CORE_VERSION = "0.12.10";
const CORE_SOURCES = [
  `https://unpkg.com/@ffmpeg/core@${CORE_VERSION}/dist/umd`,
  `https://cdn.jsdelivr.net/npm/@ffmpeg/core@${CORE_VERSION}/dist/umd`,
];

const FPS = 30;
const OUT_W = 720;
const OUT_H = 1280;

let instance: FFmpeg | null = null;
let loading: Promise<FFmpeg> | null = null;

/** Tải bộ ghép video FFmpeg (chạy ngay trong trình duyệt, chỉ tải 1 lần) */
export async function getFFmpeg(): Promise<FFmpeg> {
  if (instance) return instance;
  if (loading) return loading;

  loading = (async () => {
    const { FFmpeg } = await import("@ffmpeg/ffmpeg");
    const { toBlobURL } = await import("@ffmpeg/util");
    let lastError: unknown = null;

    for (const base of CORE_SOURCES) {
      try {
        const ff = new FFmpeg();
        await ff.load({
          coreURL: await toBlobURL(`${base}/ffmpeg-core.js`, "text/javascript"),
          wasmURL: await toBlobURL(`${base}/ffmpeg-core.wasm`, "application/wasm"),
        });
        instance = ff;
        return ff;
      } catch (e) {
        lastError = e;
      }
    }
    throw new Error(
      `Không tải được bộ ghép video (cần mạng Internet). ${lastError instanceof Error ? lastError.message : ""}`,
    );
  })();

  try {
    return await loading;
  } finally {
    loading = null;
  }
}

function resetFFmpeg() {
  try {
    instance?.terminate();
  } catch {
    // bỏ qua
  }
  instance = null;
}

function parseTime(message: string): number | null {
  const m = message.match(/time=\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  if (!m) return null;
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

async function runJob(
  inputs: { name: string; data: Blob }[],
  args: string[],
  duration: number,
  onProgress: (percent: number) => void,
): Promise<Blob> {
  const ff = await getFFmpeg();
  const { fetchFile } = await import("@ffmpeg/util");

  const logHandler = ({ message }: { message: string }) => {
    const t = parseTime(message);
    if (t !== null && duration > 0) {
      onProgress(Math.max(1, Math.min(99, Math.round((t / duration) * 100))));
    }
  };
  ff.on("log", logHandler);

  try {
    for (const input of inputs) {
      await ff.writeFile(input.name, await fetchFile(input.data));
    }
    const code = await ff.exec(args);
    if (code !== 0) throw new Error(`FFmpeg dừng với mã ${code}`);
    const data = await ff.readFile("out.mp4");
    if (typeof data === "string" || data.length < 1000) throw new Error("File video xuất ra bị rỗng");
    onProgress(100);
    // Sao chép sang ArrayBuffer thường để tạo Blob an toàn
    const copy = new Uint8Array(data.length);
    copy.set(data);
    return new Blob([copy.buffer], { type: "video/mp4" });
  } catch (e) {
    resetFFmpeg();
    throw e;
  } finally {
    if (instance) {
      ff.off("log", logHandler);
      for (const name of [...inputs.map((i) => i.name), "out.mp4"]) {
        try {
          await ff.deleteFile(name);
        } catch {
          // file không tồn tại → bỏ qua
        }
      }
    }
  }
}

const ENCODE_ARGS = [
  "-c:v", "libx264",
  "-preset", "ultrafast",
  "-crf", "23",
  "-pix_fmt", "yuv420p",
  "-c:a", "aac",
  "-b:a", "128k",
  "-ar", "44100",
  "-movflags", "+faststart",
];

/** Chế độ dự phòng: tạo video chuyển động mượt từ ảnh (Zoom/Pan kiểu Ken Burns) + ghép giọng đọc */
export async function renderFromImage(
  image: Blob,
  audio: Blob,
  duration: number,
  onProgress: (percent: number) => void,
): Promise<Blob> {
  const frames = Math.ceil(duration * FPS) + FPS;
  const center = "x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'";
  const effects = [
    // Zoom vào chậm
    `zoompan=z='1+0.20*on/${frames}':${center}:d=${frames}:s=${OUT_W}x${OUT_H}:fps=${FPS}`,
    // Zoom ra chậm
    `zoompan=z='1.20-0.20*on/${frames}':${center}:d=${frames}:s=${OUT_W}x${OUT_H}:fps=${FPS}`,
    // Zoom nhẹ + lia từ trên xuống
    `zoompan=z='1.15':x='iw/2-(iw/zoom/2)':y='(ih-ih/zoom)*on/${frames}':d=${frames}:s=${OUT_W}x${OUT_H}:fps=${FPS}`,
    // Zoom nhẹ + lia ngang
    `zoompan=z='1.15':x='(iw-iw/zoom)*on/${frames}':y='ih/2-(ih/zoom/2)':d=${frames}:s=${OUT_W}x${OUT_H}:fps=${FPS}`,
  ];
  const effect = effects[Math.floor(Math.random() * effects.length)];

  return runJob(
    [
      { name: "bg.jpg", data: image },
      { name: "voice.mp3", data: audio },
    ],
    [
      "-i", "bg.jpg",
      "-i", "voice.mp3",
      "-filter_complex", `[0:v]${effect},format=yuv420p[v]`,
      "-map", "[v]",
      "-map", "1:a:0",
      "-r", String(FPS),
      ...ENCODE_ARGS,
      "-t", duration.toFixed(2),
      "out.mp4",
    ],
    duration,
    onProgress,
  );
}

/** Ghép clip video (Google Veo hoặc video gốc) với giọng đọc, lặp clip cho đủ độ dài, khung dọc 9:16 */
export async function renderFromVideo(
  video: Blob,
  audio: Blob,
  duration: number,
  onProgress: (percent: number) => void,
): Promise<Blob> {
  return runJob(
    [
      { name: "clip.mp4", data: video },
      { name: "voice.mp3", data: audio },
    ],
    [
      "-stream_loop", "-1",
      "-i", "clip.mp4",
      "-i", "voice.mp3",
      "-map", "0:v:0",
      "-map", "1:a:0",
      "-vf", `scale=${OUT_W}:${OUT_H}:force_original_aspect_ratio=increase,crop=${OUT_W}:${OUT_H},setsar=1,fps=${FPS},format=yuv420p`,
      ...ENCODE_ARGS,
      "-t", duration.toFixed(2),
      "out.mp4",
    ],
    duration,
    onProgress,
  );
}
