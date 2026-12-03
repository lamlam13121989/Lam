#!/bin/bash
cd "$(dirname "$0")" || exit 1
export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"

echo "=================================================="
echo "       TIKTOK AI VIDEO - ĐANG KHỞI ĐỘNG..."
echo "=================================================="
echo ""

if ! command -v node >/dev/null 2>&1; then
  echo "[!] Máy chưa có Node.js."
  if command -v brew >/dev/null 2>&1; then
    echo "Đang tự động cài Node.js bằng Homebrew..."
    brew install node
  fi
fi

if ! command -v node >/dev/null 2>&1; then
  open "https://nodejs.org/en/download"
  echo ""
  echo "Trình duyệt vừa mở trang tải Node.js."
  echo "Hãy tải bản LTS (file .pkg), mở ra và bấm Tiếp tục đến khi xong."
  echo "Cài xong thì BẤM ĐÚP lại file start.command"
  echo ""
  read -n 1 -s -r -p "Bấm phím bất kỳ để đóng..."
  exit 1
fi

if [ ! -f "node_modules/next/package.json" ]; then
  echo "Lần đầu chạy: đang tải các thành phần cần thiết."
  echo "Mất khoảng 1-3 phút, vui lòng chờ..."
  echo ""
  if ! npm install --no-audit --no-fund; then
    echo ""
    echo "[!] Cài đặt bị lỗi. Hãy kiểm tra mạng Internet rồi bấm đúp lại start.command"
    read -n 1 -s -r -p "Bấm phím bất kỳ để đóng..."
    exit 1
  fi
fi

echo ""
echo "=================================================="
echo " Đang mở trang web... Trình duyệt sẽ tự mở sau vài giây."
echo " Nếu không tự mở, hãy vào: http://localhost:3000"
echo ""
echo " KHÔNG ĐÓNG cửa sổ này trong lúc đang dùng web."
echo " Dùng xong thì chỉ cần đóng cửa sổ này lại."
echo "=================================================="
echo ""

(sleep 10; open "http://localhost:3000") &
npm run dev
