"use client";

import { useRef, useState } from "react";
import type { PreparedMedia } from "@/lib/media";

interface Props {
  media: PreparedMedia | null;
  busy: boolean;
  onFile: (file: File) => void;
}

export default function UploadDropzone({ media, busy, onFile }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const pick = () => inputRef.current?.click();

  const handleFiles = (files: FileList | null) => {
    const file = files?.[0];
    if (file) onFile(file);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={pick}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && pick()}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        handleFiles(e.dataTransfer.files);
      }}
      className={`relative flex min-h-[260px] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-3xl border-[3px] border-dashed p-6 text-center transition ${
        dragging ? "border-tiktok-cyan bg-tiktok-cyan/10" : "border-white/25 bg-black/20 hover:border-tiktok-pink hover:bg-tiktok-pink/5"
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,.jpg,.jpeg,.png,.webp,.mp4,.mov"
        className="hidden"
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = "";
        }}
      />

      {busy ? (
        <div className="flex flex-col items-center gap-3">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-white/20 border-t-tiktok-pink" />
          <p className="text-lg font-semibold">Đang xử lý file...</p>
        </div>
      ) : media ? (
        <div className="flex w-full flex-col items-center gap-4 sm:flex-row sm:justify-center">
          {media.kind === "video" ? (
            <video src={media.previewUrl} className="max-h-60 rounded-2xl shadow-lg" muted playsInline autoPlay loop />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={media.previewUrl} alt="Ảnh đã tải lên" className="max-h-60 rounded-2xl object-contain shadow-lg" />
          )}
          <div className="text-left">
            <p className="text-lg font-bold text-green-400">✅ Đã tải lên!</p>
            <p className="max-w-[240px] truncate text-sm text-white/60">{media.file.name}</p>
            <p className="mt-3 text-sm text-white/70">Muốn đổi file khác? Bấm vào đây hoặc kéo file mới vào.</p>
          </div>
        </div>
      ) : (
        <>
          <div className="mb-3 text-6xl">📸</div>
          <p className="text-xl font-bold sm:text-2xl">Bấm vào đây để chọn ảnh hoặc video</p>
          <p className="mt-2 text-white/60">hoặc kéo thả file vào ô này</p>
          <p className="mt-4 rounded-full bg-white/10 px-4 py-1 text-sm text-white/70">Ảnh JPG · PNG · WebP · Video MP4</p>
        </>
      )}
    </div>
  );
}
