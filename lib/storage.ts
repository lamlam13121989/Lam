import { DEFAULT_VEO_MODEL, type ApiKeys } from "./types";

const STORAGE_KEY = "tiktok-ai-video-keys-v1";

export const EMPTY_KEYS: ApiKeys = { openai: "", veo: "", veoModel: DEFAULT_VEO_MODEL };

export function loadKeys(): ApiKeys {
  if (typeof window === "undefined") return EMPTY_KEYS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_KEYS;
    const parsed = JSON.parse(raw) as Partial<ApiKeys>;
    return {
      openai: parsed.openai ?? "",
      veo: parsed.veo ?? "",
      veoModel: parsed.veoModel || DEFAULT_VEO_MODEL,
    };
  } catch {
    return EMPTY_KEYS;
  }
}

export function saveKeys(keys: ApiKeys): void {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        openai: keys.openai.trim(),
        veo: keys.veo.trim(),
        veoModel: keys.veoModel.trim() || DEFAULT_VEO_MODEL,
      }),
    );
  } catch {
    // Trình duyệt chặn lưu trữ (chế độ ẩn danh) → bỏ qua, key vẫn dùng được trong phiên này
  }
}
