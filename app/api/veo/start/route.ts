import { NextResponse } from "next/server";
import { GEMINI_BASE, UserError, errorResponse, requireHeader } from "@/lib/server";
import { DEFAULT_VEO_MODEL } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const apiKey = requireHeader(req, "x-veo-key", "API Key Google Veo");
    const body = await req.json();
    const image: string = body?.image ?? "";
    const prompt: string = (body?.prompt ?? "").toString().slice(0, 2000);
    const model = ((body?.model as string) || DEFAULT_VEO_MODEL).replace(/[^a-zA-Z0-9.\-]/g, "") || DEFAULT_VEO_MODEL;

    const match = image.match(/^data:(image\/[a-zA-Z+]+);base64,(.+)$/);
    if (!match) throw new UserError("Ảnh gửi sang Google Veo không hợp lệ.", 400);
    const mimeType = match[1];
    const b64 = match[2];

    const url = `${GEMINI_BASE}/models/${model}:predictLongRunning`;
    // Google có 2 kiểu khai báo ảnh, thử lần lượt để luôn chạy được
    const instanceVariants = [
      { prompt, image: { bytesBase64Encoded: b64, mimeType } },
      { prompt, image: { inlineData: { mimeType, data: b64 } } },
    ];

    let lastError = "";
    for (const instance of instanceVariants) {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({ instances: [instance], parameters: { aspectRatio: "9:16" } }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.name) {
        return NextResponse.json({ operation: data.name as string });
      }
      lastError = data?.error?.message || `HTTP ${res.status}`;
      if (res.status === 401 || res.status === 403) {
        throw new UserError(`API Key Google Veo không dùng được: ${lastError}`, 401);
      }
      if (res.status !== 400) break;
    }
    throw new UserError(`Google Veo từ chối yêu cầu: ${lastError}`, 502);
  } catch (e) {
    return errorResponse(e);
  }
}
