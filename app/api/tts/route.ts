import { UserError, errorResponse, openAIError, requireHeader } from "@/lib/server";

export const runtime = "nodejs";
export const maxDuration = 60;

const VOICE_MAP: Record<string, { voice: string; legacyVoice: string; instructions: string }> = {
  female_south: {
    voice: "nova",
    legacyVoice: "nova",
    instructions:
      "Speak Vietnamese as a young woman from Ho Chi Minh City with a natural Southern Vietnamese (Saigon) accent. Warm, friendly, energetic like a popular TikTok creator. Natural pace, clear pronunciation of Vietnamese tones.",
  },
  female_north: {
    voice: "coral",
    legacyVoice: "shimmer",
    instructions:
      "Speak Vietnamese as a young woman from Hanoi with a natural Northern Vietnamese (Hanoi) accent. Sweet, clear, lively like a popular TikTok creator. Natural pace, precise Vietnamese tones.",
  },
  male_south: {
    voice: "ash",
    legacyVoice: "echo",
    instructions:
      "Speak Vietnamese as a young man from Ho Chi Minh City with a natural Southern Vietnamese (Saigon) accent. Friendly, confident, energetic like a TikTok reviewer. Natural pace, clear Vietnamese tones.",
  },
  male_north: {
    voice: "onyx",
    legacyVoice: "onyx",
    instructions:
      "Speak Vietnamese as a young man from Hanoi with a natural Northern Vietnamese (Hanoi) accent. Confident, warm, engaging like a TikTok reviewer. Natural pace, precise Vietnamese tones.",
  },
};

async function callTTS(apiKey: string, body: Record<string, unknown>) {
  return fetch("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify(body),
  });
}

export async function POST(req: Request) {
  try {
    const apiKey = requireHeader(req, "x-openai-key", "API Key OpenAI");
    const body = await req.json();
    const text: string = (body?.text ?? "").toString().trim().slice(0, 4000);
    const voiceId: string = body?.voice ?? "female_south";
    if (!text) throw new UserError("Kịch bản đang trống, chưa có gì để đọc.", 400);
    const cfg = VOICE_MAP[voiceId] ?? VOICE_MAP.female_south;

    // Ưu tiên model mới có thể chỉnh giọng vùng miền
    let res = await callTTS(apiKey, {
      model: "gpt-4o-mini-tts",
      voice: cfg.voice,
      input: text,
      instructions: cfg.instructions,
      response_format: "mp3",
    });

    // Nếu tài khoản chưa dùng được model mới → dùng model cũ
    if (!res.ok && res.status !== 401 && res.status !== 429) {
      res = await callTTS(apiKey, {
        model: "tts-1-hd",
        voice: cfg.legacyVoice,
        input: text,
        response_format: "mp3",
      });
    }
    if (!res.ok) throw await openAIError(res);

    const audio = await res.arrayBuffer();
    return new Response(audio, {
      headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" },
    });
  } catch (e) {
    return errorResponse(e);
  }
}
