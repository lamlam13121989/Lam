import { NextResponse } from "next/server";
import { UserError, errorResponse, goalText, openAIChatJSON, requireHeader } from "@/lib/server";
import type { Idea } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const apiKey = requireHeader(req, "x-openai-key", "API Key OpenAI");
    const body = await req.json();
    const image: string | undefined = body?.image;
    const note: string = (body?.note ?? "").toString().slice(0, 500);
    const goal: string = body?.goal ?? "affiliate";
    if (!image || !image.startsWith("data:image")) throw new UserError("Chưa có ảnh để AI xem.", 400);

    const system =
      "Bạn là chuyên gia sáng tạo nội dung TikTok tại Việt Nam, rất hiểu xu hướng, tâm lý người xem và TikTok Shop Affiliate. Luôn trả lời bằng JSON hợp lệ.";

    const prompt = `Hãy nhìn kỹ bức ảnh (sản phẩm hoặc bối cảnh) và đề xuất ĐÚNG 3 ý tưởng video TikTok dọc dài 30-40 giây. Mỗi ý tưởng phải là một góc khai thác KHÁC NHAU (ví dụ: review thật, kể chuyện tình huống, so sánh trước/sau, một ngày của tôi, mẹo hay...).

Mục tiêu video: ${goalText(goal)}
Ghi chú của người dùng: ${note.trim() || "(không có)"}

Mỗi ý tưởng gồm:
- "title": tên ý tưởng ngắn gọn, tối đa 8 chữ
- "angle": 1-2 câu mô tả góc quay và nội dung
- "hook": câu nói mở đầu trong 3 giây đầu, cực kỳ thu hút, tự nhiên như người thật nói, tối đa 20 chữ

Không bịa công dụng chữa bệnh, không cam kết quá đà, không nói sai sự thật về sản phẩm.
Trả về JSON đúng dạng: {"ideas":[{"title":"...","angle":"...","hook":"..."}]}`;

    const data = await openAIChatJSON<{ ideas?: Partial<Idea>[] }>(apiKey, [
      { role: "system", content: system },
      {
        role: "user",
        content: [
          { type: "text", text: prompt },
          { type: "image_url", image_url: { url: image, detail: "auto" } },
        ],
      },
    ]);

    const ideas: Idea[] = (Array.isArray(data.ideas) ? data.ideas : [])
      .map((i) => ({
        title: String(i?.title ?? "").trim(),
        angle: String(i?.angle ?? "").trim(),
        hook: String(i?.hook ?? "").trim(),
      }))
      .filter((i) => i.title && i.hook)
      .slice(0, 3);

    if (ideas.length === 0) throw new UserError("AI chưa nghĩ ra ý tưởng, bạn bấm thử lại nhé.", 502);
    return NextResponse.json({ ideas });
  } catch (e) {
    return errorResponse(e);
  }
}
