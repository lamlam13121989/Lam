import { NextResponse } from "next/server";
import { GEMINI_BASE, UserError, errorResponse, requireHeader } from "@/lib/server";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function GET(req: Request) {
  try {
    const apiKey = requireHeader(req, "x-veo-key", "API Key Google Veo");
    const name = new URL(req.url).searchParams.get("name") ?? "";
    if (!/^[a-zA-Z0-9.\-_\/]+$/.test(name) || name.includes("..")) {
      throw new UserError("Mã tiến trình Google Veo không hợp lệ.", 400);
    }

    const res = await fetch(`${GEMINI_BASE}/${name}`, {
      headers: { "x-goog-api-key": apiKey },
      cache: "no-store",
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new UserError(`Google Veo lỗi: ${data?.error?.message || res.status}`, 502);

    if (!data?.done) return NextResponse.json({ done: false });
    if (data?.error) throw new UserError(`Google Veo không tạo được video: ${data.error.message || "không rõ"}`, 502);

    const r = data?.response ?? {};
    const videoUri: string | undefined =
      r?.generateVideoResponse?.generatedSamples?.[0]?.video?.uri ??
      r?.generatedVideos?.[0]?.video?.uri ??
      r?.videos?.[0]?.uri;

    if (!videoUri) {
      const reasons = r?.generateVideoResponse?.raiMediaFilteredReasons;
      const why = Array.isArray(reasons) && reasons.length ? reasons.join("; ") : "bị bộ lọc an toàn của Google chặn";
      throw new UserError(`Google Veo không trả video (${why}).`, 502);
    }
    return NextResponse.json({ done: true, videoUri });
  } catch (e) {
    return errorResponse(e);
  }
}
