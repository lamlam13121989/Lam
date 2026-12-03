export type Goal = "affiliate" | "lifestyle";
export type VoiceId = "female_south" | "female_north" | "male_south" | "male_north";
export type MediaKind = "image" | "video";

export interface Idea {
  title: string;
  angle: string;
  hook: string;
}

export interface ScriptResult {
  script: string;
  videoPrompt: string;
  caption: string;
  hashtags: string[];
}

export interface ApiKeys {
  openai: string;
  veo: string;
  veoModel: string;
}

export const DEFAULT_VEO_MODEL = "veo-3.1-generate-preview";

export const GOALS: { id: Goal; label: string; emoji: string; desc: string }[] = [
  { id: "affiliate", label: "Bán hàng Affiliate", emoji: "🛒", desc: "Chốt đơn, kêu gọi bấm giỏ hàng" },
  { id: "lifestyle", label: "Chia sẻ đời sống", emoji: "🌿", desc: "Vlog, chill, kể chuyện" },
];

export const VOICES: { id: VoiceId; label: string; emoji: string }[] = [
  { id: "female_south", label: "Nữ miền Nam", emoji: "👩" },
  { id: "female_north", label: "Nữ miền Bắc", emoji: "👩" },
  { id: "male_south", label: "Nam miền Nam", emoji: "👨" },
  { id: "male_north", label: "Nam miền Bắc", emoji: "👨" },
];

export type StepState = "waiting" | "running" | "done" | "warn" | "error";

export interface StepProgress {
  state: StepState;
  detail?: string;
  percent?: number;
}
