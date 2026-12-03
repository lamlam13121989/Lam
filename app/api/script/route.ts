import { NextResponse } from "next/server";
import { UserError, dialectFromVoice, errorResponse, goalText, openAIChatJSON, requireHeader } from "@/lib/server";
import type { ScriptResult } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const apiKey = requireHeader(req, "x-openai-key", "API Key OpenAI");
    const body = await req.json();
    const image: string | undefined = body?.image;
    const note: string = (body?.note ?? "").toString().slice(0, 500);
    const goal: string = body?.goal ?? "affiliate";
    const voice: string = body?.voice ?? "female_south";
    const idea = body?.idea ?? {};
    if (!image || !image.startsWith("data:image")) throw new UserError("Chưa có ảnh để AI xem.", 400);

    const dialect = dialectFromVoice(voice);
    const isAffiliate = goal !== "lifestyle";
    const ctaRule = isAffiliate
      ? 'Kết thúc bằng lời kêu gọi bấm vào GIỎ HÀNG màu vàng ở GÓC TRÁI bên dưới màn hình để xem giá và đặt hàng (ví dụ: "Bấm ngay giỏ hàng góc trái để lấy liền nha").'
      : "Kết thúc nhẹ nhàng, rủ người xem follow hoặc bình luận chia sẻ cảm nhận.";
    const visualGoal = isAffiliate
      ? "the product is the hero: appealing close-ups, highlight texture, material and key features, premium commercial look"
      : "warm cozy lifestyle vlog feeling, natural candid moments, soft cinematic atmosphere";

    const prompt = `Viết kịch bản cho một video TikTok dọc dựa trên bức ảnh và ý tưởng đã chọn.

Ý tưởng: ${idea.title ?? ""} — ${idea.angle ?? ""}
Câu hook mở đầu: "${idea.hook ?? ""}"
Mục tiêu: ${goalText(goal)}
Giọng đọc: ${dialect.label}
Ghi chú của người dùng: ${note.trim() || "(không có)"}

Trả về JSON gồm 4 trường:
1. "script": Lời thoại tiếng Việt để AI đọc, dài 110-140 chữ (tương đương 30-40 giây). Mở đầu bằng câu hook. Văn nói tự nhiên, câu ngắn, có cảm xúc, dùng từ ngữ ${dialect.words}. ${ctaRule} Chỉ viết lời đọc thuần: KHÔNG ghi chú cảnh quay, KHÔNG emoji, KHÔNG ký hiệu, KHÔNG dấu ngoặc, KHÔNG hashtag. Không bịa công dụng chữa bệnh hay cam kết sai sự thật.
2. "videoPrompt": An ENGLISH prompt (60-120 words) for an image-to-video AI model (Google Veo), based on the reference image. Keep the exact product/scene from the image unchanged (same shape, colors, logo, packaging). Describe: camera movement (e.g. slow push-in, gentle orbit, smooth handheld), lighting, mood, subtle natural motion of elements, ${visualGoal}. Vertical 9:16 framing, photorealistic, smooth motion. No text overlays, no subtitles, no added logos, nobody talking to the camera (voice-over is added later).
3. "caption": Caption TikTok tiếng Việt 1-2 câu hấp dẫn, có vài emoji phù hợp.
4. "hashtags": Mảng 5-8 hashtag liên quan (viết liền không dấu cách, KHÔNG kèm dấu #), ví dụ ["reviewsanpham","tiktokshop"].

Trả về JSON đúng dạng: {"script":"...","videoPrompt":"...","caption":"...","hashtags":["..."]}`;

    const data = await openAIChatJSON<Partial<ScriptResult>>(
      apiKey,
      [
        {
          role: "system",
          content:
            "Bạn là biên kịch video TikTok chuyên nghiệp tại Việt Nam và cũng là chuyên gia viết prompt cho AI tạo video. Luôn trả lời bằng JSON hợp lệ.",
        },
        {
          role: "user",
          content: [
            { type: "text", text: prompt },
            { type: "image_url", image_url: { url: image, detail: "auto" } },
          ],
        },
      ],
      0.85,
    );

    const result: ScriptResult = {
      script: String(data.script ?? "").trim(),
      videoPrompt: String(data.videoPrompt ?? "").trim(),
      caption: String(data.caption ?? "").trim(),
      hashtags: (Array.isArray(data.hashtags) ? data.hashtags : [])
        .map((h) => String(h).replace(/#/g, "").replace(/\s+/g, "").trim())
        .filter(Boolean)
        .slice(0, 8),
    };
    if (!result.script) throw new UserError("AI chưa viết được kịch bản, bạn bấm thử lại nhé.", 502);
    if (!result.videoPrompt) {
      result.videoPrompt =
        "Slow cinematic push-in on the product from the reference image, soft natural daylight, shallow depth of field, gentle subtle motion, photorealistic, vertical 9:16, no text.";
    }
    return NextResponse.json(result);
  } catch (e) {
    return errorResponse(e);
  }
}
