import { NextResponse } from "next/server";

/** Lỗi có thông báo tiếng Việt dễ hiểu để hiện thẳng cho người dùng. */
export class UserError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function requireHeader(req: Request, name: string, label: string): string {
  const value = req.headers.get(name)?.trim();
  if (!value) {
    throw new UserError(`Bạn chưa nhập ${label}. Bấm nút "🔑 Nhập API Key" ở góc trên màn hình.`, 401);
  }
  return value;
}

export function errorResponse(e: unknown) {
  const status = e instanceof UserError ? e.status : 500;
  const message = e instanceof Error ? e.message : "Có lỗi không xác định, vui lòng thử lại.";
  console.error("[API]", message);
  return NextResponse.json({ error: message }, { status });
}

export async function openAIError(res: Response): Promise<UserError> {
  let detail = "";
  try {
    const data = await res.json();
    detail = data?.error?.message ?? "";
  } catch {
    detail = "";
  }
  if (res.status === 401) {
    return new UserError("API Key OpenAI không đúng hoặc đã bị xóa. Hãy kiểm tra lại trong mục 🔑 Nhập API Key.", 401);
  }
  if (res.status === 429) {
    return new UserError(
      "Tài khoản OpenAI đã hết tiền hoặc đang bị giới hạn tốc độ. Hãy nạp thêm tiền tại platform.openai.com (mục Billing) rồi thử lại sau ít phút.",
      429,
    );
  }
  if (res.status === 403) {
    return new UserError(`Tài khoản OpenAI chưa được phép dùng tính năng này. ${detail}`, 403);
  }
  return new UserError(`OpenAI báo lỗi (${res.status}): ${detail || "không rõ nguyên nhân"}`, 502);
}

/** Gọi GPT-4o và bắt buộc trả về JSON. */
export async function openAIChatJSON<T>(apiKey: string, messages: unknown[], temperature = 0.9): Promise<T> {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "gpt-4o",
      messages,
      temperature,
      response_format: { type: "json_object" },
    }),
  });
  if (!res.ok) throw await openAIError(res);
  const data = await res.json();
  const content: string | undefined = data?.choices?.[0]?.message?.content;
  if (!content) throw new UserError("AI không trả lời, vui lòng bấm thử lại.", 502);
  try {
    return JSON.parse(content) as T;
  } catch {
    throw new UserError("AI trả lời sai định dạng, vui lòng bấm thử lại.", 502);
  }
}

export function goalText(goal: string): string {
  return goal === "lifestyle"
    ? "Chia sẻ đời sống (vlog, chill, kể chuyện nhẹ nhàng, tạo cảm xúc và tương tác)"
    : "Bán hàng Affiliate trên TikTok Shop (thu hút, nêu lợi ích rõ ràng, chốt đơn)";
}

export function dialectFromVoice(voice: string): { label: string; words: string } {
  if (voice === "female_north" || voice === "male_north") {
    return {
      label: "giọng miền Bắc (Hà Nội)",
      words: "miền Bắc tự nhiên (ví dụ: nhé, ạ, dùng, thế này, cực kỳ, xinh xắn)",
    };
  }
  return {
    label: "giọng miền Nam (Sài Gòn)",
    words: "miền Nam tự nhiên (ví dụ: nha, nè, xài, vầy nè, quá trời, dễ thương xỉu)",
  };
}

export const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta";
