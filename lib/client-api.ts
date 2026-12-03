import type { ApiKeys, Goal, Idea, ScriptResult, VoiceId } from "./types";

async function readError(res: Response): Promise<string> {
  try {
    const data = await res.json();
    if (data?.error) return String(data.error);
  } catch {
    // bỏ qua
  }
  return `Có lỗi xảy ra (mã ${res.status}). Vui lòng thử lại.`;
}

async function postJSON<T>(url: string, body: unknown, headers: Record<string, string>): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Mất kết nối tới ứng dụng. Kiểm tra cửa sổ đen (start) còn mở và mạng Internet còn hoạt động.");
  }
  if (!res.ok) throw new Error(await readError(res));
  return (await res.json()) as T;
}

async function getJSON<T>(url: string, headers: Record<string, string>): Promise<T> {
  const res = await fetch(url, { headers, cache: "no-store" });
  if (!res.ok) throw new Error(await readError(res));
  return (await res.json()) as T;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function fetchIdeas(
  keys: ApiKeys,
  payload: { image: string; note: string; goal: Goal },
): Promise<Idea[]> {
  const data = await postJSON<{ ideas: Idea[] }>("/api/ideas", payload, { "x-openai-key": keys.openai });
  return data.ideas;
}

export async function fetchScript(
  keys: ApiKeys,
  payload: { image: string; note: string; goal: Goal; voice: VoiceId; idea: Idea },
): Promise<ScriptResult> {
  return postJSON<ScriptResult>("/api/script", payload, { "x-openai-key": keys.openai });
}

export async function fetchTTS(keys: ApiKeys, text: string, voice: VoiceId): Promise<Blob> {
  const res = await fetch("/api/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-openai-key": keys.openai },
    body: JSON.stringify({ text, voice }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return await res.blob();
}

/**
 * Tải video Veo về. Ưu tiên tải thẳng từ Google trong trình duyệt (khi đưa lên mạng,
 * máy chủ miễn phí chỉ cho trả về file khoảng 4.5MB), nếu Google chặn thì tải qua máy chủ của app.
 */
async function downloadVeoVideo(videoUri: string, veoKey: string, headers: Record<string, string>): Promise<Blob> {
  try {
    const direct = new URL(videoUri);
    if (direct.hostname === "generativelanguage.googleapis.com") {
      direct.searchParams.set("key", veoKey);
      const res = await fetch(direct.toString(), { redirect: "follow" });
      if (res.ok) {
        const blob = await res.blob();
        if (blob.size > 10_000) return blob;
      }
    }
  } catch {
    // Trình duyệt chặn tải thẳng → dùng cách dưới
  }
  const res = await fetch(`/api/veo/download?uri=${encodeURIComponent(videoUri)}`, { headers });
  if (!res.ok) throw new Error(await readError(res));
  const blob = await res.blob();
  if (blob.size < 10_000) throw new Error("Video tải về từ Google bị lỗi");
  return blob;
}

/** Gửi ảnh + prompt sang Google Veo, chờ tạo xong rồi tải video về */
export async function generateVeoVideo(
  keys: ApiKeys,
  image: string,
  prompt: string,
  onTick: (seconds: number) => void,
): Promise<Blob> {
  const headers = { "x-veo-key": keys.veo };
  const { operation } = await postJSON<{ operation: string }>(
    "/api/veo/start",
    { image, prompt, model: keys.veoModel },
    headers,
  );

  const started = Date.now();
  const MAX_WAIT_SECONDS = 600;
  for (;;) {
    await sleep(8000);
    const elapsed = (Date.now() - started) / 1000;
    onTick(elapsed);
    if (elapsed > MAX_WAIT_SECONDS) throw new Error("Google Veo chạy quá lâu (hơn 10 phút)");

    let status: { done: boolean; videoUri?: string };
    try {
      status = await getJSON<{ done: boolean; videoUri?: string }>(
        `/api/veo/status?name=${encodeURIComponent(operation)}`,
        headers,
      );
    } catch (e) {
      // Lỗi mạng thoáng qua thì thử lại; lỗi thật từ Google thì dừng
      const msg = e instanceof Error ? e.message : "";
      if (msg.includes("Google Veo")) throw e;
      continue;
    }

    if (status.done) {
      if (!status.videoUri) throw new Error("Google Veo không trả về video");
      return await downloadVeoVideo(status.videoUri, keys.veo, headers);
    }
  }
}
