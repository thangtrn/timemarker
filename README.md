# Timemark Photo Editor (Vite + React + TypeScript)

Trình chỉnh sửa ảnh cơ bản (điều chỉnh sáng/tương phản/bão hòa, bộ lọc, xoay/lật)
kèm chức năng **Timemark**: 5 theme tem thời gian, chỉnh ngày/giờ/địa chỉ, kéo thả
vị trí và kéo resize trực tiếp trên ảnh.

## Cài đặt

```bash
npm install
npm run dev
```

Mở http://localhost:5173

## Build production

```bash
npm run build
npm run preview
```

## Xuất ảnh đúng định dạng gốc

Khi bạn tải ảnh lên (JPG/PNG/WEBP), ứng dụng ghi nhớ định dạng gốc (`file.type` /
phần mở rộng file) và khi bấm **Tải xuống** sẽ encode canvas ra đúng
`image/jpeg`, `image/png` hoặc `image/webp` tương ứng, với tên file dạng
`ten-anh-goc-timemark.<đuôi gốc>` — thay vì luôn ép về PNG.

- Ảnh JPEG: canvas được tô nền trắng trước khi vẽ (vì JPEG không hỗ trợ alpha),
  tránh viền đen khi xuất.
- Định dạng trình duyệt không tự encode lại được (HEIC, GIF, BMP, TIFF, AVIF...)
  sẽ tự động rơi về PNG (không mất chất lượng) kèm cảnh báo nhỏ trên giao diện.

Logic nằm trong `src/lib/imageFormat.ts`.

## Cấu trúc

```
src/
  components/PhotoTimemarkEditor.tsx  # component chính (canvas, UI, kéo-thả, resize)
  lib/stamps.ts                       # 5 theme timemark + hàm vẽ canvas (typed)
  lib/imageFormat.ts                  # nhận diện & xuất đúng định dạng ảnh gốc
  App.tsx / main.tsx / index.css
```
