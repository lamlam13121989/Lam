"use client";

import { useEffect, useState } from "react";
import { DEFAULT_VEO_MODEL, type ApiKeys } from "@/lib/types";

interface Props {
  open: boolean;
  initial: ApiKeys;
  onClose: () => void;
  onSave: (keys: ApiKeys) => void;
}

export default function ApiKeyModal({ open, initial, onClose, onSave }: Props) {
  const [openai, setOpenai] = useState(initial.openai);
  const [veo, setVeo] = useState(initial.veo);
  const [veoModel, setVeoModel] = useState(initial.veoModel || DEFAULT_VEO_MODEL);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [reveal, setReveal] = useState(false);

  useEffect(() => {
    if (open) {
      setOpenai(initial.openai);
      setVeo(initial.veo);
      setVeoModel(initial.veoModel || DEFAULT_VEO_MODEL);
    }
  }, [open, initial]);

  if (!open) return null;

  const openaiLooksWrong = openai.trim() !== "" && !openai.trim().startsWith("sk-");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-white/10 bg-[#17171f] p-6 shadow-2xl sm:p-8">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-2xl font-black">🔑 Nhập API Key</h2>
            <p className="mt-1 text-white/60">Chỉ cần làm 1 lần. Key được lưu ngay trên trình duyệt của bạn, không gửi cho ai khác.</p>
          </div>
          <button onClick={onClose} className="rounded-full bg-white/10 px-3 py-1 text-xl hover:bg-white/20" aria-label="Đóng">
            ✕
          </button>
        </div>

        {/* OpenAI */}
        <section className="mb-6 rounded-2xl border border-white/10 bg-white/5 p-4">
          <label className="mb-2 block text-lg font-bold">
            1. Key OpenAI <span className="text-tiktok-pink">(bắt buộc)</span>
          </label>
          <p className="mb-3 text-sm text-white/60">Dùng để AI xem ảnh, nghĩ ý tưởng, viết kịch bản và đọc giọng.</p>
          <input
            className="input font-mono"
            type={reveal ? "text" : "password"}
            placeholder="sk-..."
            value={openai}
            onChange={(e) => setOpenai(e.target.value)}
            autoComplete="off"
          />
          {openaiLooksWrong && <p className="mt-2 text-sm text-yellow-300">⚠️ Key OpenAI thường bắt đầu bằng chữ &quot;sk-&quot;. Bạn kiểm tra lại nhé.</p>}
          <details className="mt-3 text-sm text-white/80">
            <summary className="cursor-pointer font-semibold text-tiktok-cyan">📖 Lấy key OpenAI ở đâu? (bấm để xem)</summary>
            <ol className="mt-2 list-decimal space-y-1 pl-5">
              <li>
                Vào trang{" "}
                <a className="text-tiktok-cyan underline" href="https://platform.openai.com/api-keys" target="_blank" rel="noreferrer">
                  platform.openai.com/api-keys
                </a>{" "}
                và đăng nhập (dùng tài khoản Google cũng được).
              </li>
              <li>Bấm nút <b>“Create new secret key”</b>, đặt tên bất kỳ rồi bấm <b>Create</b>.</li>
              <li>Bấm <b>Copy</b> rồi dán vào ô phía trên.</li>
              <li>
                Vào mục{" "}
                <a className="text-tiktok-cyan underline" href="https://platform.openai.com/settings/organization/billing" target="_blank" rel="noreferrer">
                  Billing
                </a>{" "}
                nạp tối thiểu 5 USD bằng thẻ Visa/Mastercard. Mỗi video tốn khoảng vài trăm đồng đến vài nghìn đồng.
              </li>
            </ol>
          </details>
        </section>

        {/* Google Veo */}
        <section className="mb-6 rounded-2xl border border-white/10 bg-white/5 p-4">
          <label className="mb-2 block text-lg font-bold">
            2. Key Google Veo <span className="text-white/50">(không bắt buộc)</span>
          </label>
          <p className="mb-3 text-sm text-white/60">
            Có key này thì AI sẽ “thổi hồn” cho ảnh thành video chuyển động thật. Không có thì app tự làm hiệu ứng Zoom/Pan mượt mà – vẫn ra video bình thường.
          </p>
          <input
            className="input font-mono"
            type={reveal ? "text" : "password"}
            placeholder="AIza..."
            value={veo}
            onChange={(e) => setVeo(e.target.value)}
            autoComplete="off"
          />
          <details className="mt-3 text-sm text-white/80">
            <summary className="cursor-pointer font-semibold text-tiktok-cyan">📖 Lấy key Google Veo ở đâu? (bấm để xem)</summary>
            <ol className="mt-2 list-decimal space-y-1 pl-5">
              <li>
                Vào trang{" "}
                <a className="text-tiktok-cyan underline" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">
                  aistudio.google.com/apikey
                </a>{" "}
                và đăng nhập Gmail.
              </li>
              <li>Bấm <b>“Create API key”</b> rồi bấm <b>Copy</b> và dán vào ô phía trên.</li>
              <li>
                Lưu ý: Google chỉ cho tạo video khi tài khoản đã <b>bật thanh toán (Billing)</b>. Nếu chưa bật, app sẽ tự chuyển sang chế độ hiệu ứng ảnh, không báo lỗi.
              </li>
            </ol>
          </details>

          <button type="button" className="mt-3 text-sm text-white/50 underline" onClick={() => setShowAdvanced((v) => !v)}>
            {showAdvanced ? "Ẩn cài đặt nâng cao" : "Cài đặt nâng cao (thường không cần đụng tới)"}
          </button>
          {showAdvanced && (
            <div className="mt-2">
              <label className="mb-1 block text-sm text-white/70">Tên model Veo</label>
              <input className="input font-mono text-sm" value={veoModel} onChange={(e) => setVeoModel(e.target.value)} />
              <p className="mt-1 text-xs text-white/50">
                Mặc định: {DEFAULT_VEO_MODEL}. Có thể đổi thành model Veo mới hơn khi Google ra mắt.
              </p>
            </div>
          )}
        </section>

        <label className="mb-5 flex items-center gap-2 text-sm text-white/70">
          <input type="checkbox" checked={reveal} onChange={(e) => setReveal(e.target.checked)} />
          Hiện key để kiểm tra
        </label>

        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            className="btn-primary flex-1"
            disabled={!openai.trim()}
            onClick={() => onSave({ openai: openai.trim(), veo: veo.trim(), veoModel: veoModel.trim() || DEFAULT_VEO_MODEL })}
          >
            💾 Lưu lại
          </button>
          <button className="btn-secondary" onClick={onClose}>
            Để sau
          </button>
        </div>
      </div>
    </div>
  );
}
