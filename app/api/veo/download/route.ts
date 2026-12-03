import { UserError, errorResponse, requireHeader } from "@/lib/server";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(req: Request) {
  try {
    const apiKey = requireHeader(req, "x-veo-key", "API Key Google Veo");
    const uri = new URL(req.url).searchParams.get("uri") ?? "";
    let target: URL;
    try {
      target = new URL(uri);
    } catch {
      throw new UserError("Đường dẫn video không hợp lệ.", 400);
    }
    // Chỉ cho phép tải từ máy chủ của Google
    if (target.protocol !== "https:" || target.hostname !== "generativelanguage.googleapis.com") {
      throw new UserError("Đường dẫn video không phải của Google.", 400);
    }

    const res = await fetch(target.toString(), {
      headers: { "x-goog-api-key": apiKey },
      redirect: "follow",
      cache: "no-store",
    });
    if (!res.ok || !res.body) throw new UserError(`Không tải được video từ Google (${res.status}).`, 502);

    return new Response(res.body, {
      headers: { "Content-Type": "video/mp4", "Cache-Control": "no-store" },
    });
  } catch (e) {
    return errorResponse(e);
  }
}
