# Thu gọn model Dạ Liêm

`optimize-hero.cjs` là bước cuối của chuỗi dựng model nhân vật chính:

1. `tools/model/fix_hero_weights.py`: sửa trọng số xương.
2. `tools/model/split_hero_parts.py`: tách lưỡi liềm và vầng trăng thành primitive riêng.
3. `tools/hero/optimize-hero.cjs`: thu gọn texture rồi ghi `public/assets/hero/hero_fixed.glb`.

Bước 3 chỉ đụng texture. Lưới, xương, clip và thứ tự đỉnh giữ nguyên, nên các số đo trong
`src/render/hero/rig.ts` và `BLADE_AXES` vẫn đúng.

- Bỏ texture kim loại/độ nhám (cùng che khuất, phát sáng nếu có). Vật liệu chia bậc của game
  (`src/render/materials/toon.ts`) chỉ đọc texture màu và bản đồ pháp tuyến.
- Thu texture màu và pháp tuyến từ 2048 về 1024 cạnh, nén WebP (`EXT_texture_webp`, loader của game đã hỗ trợ).
  Trong trận nhân vật chỉ cao khoảng 60 đến 120 điểm ảnh, card đồ họa dùng mức mipmap 128 đến 256.

Kết quả lần chạy đầu: 20 668 KiB còn 5 698 KiB (màu 5 414 KiB PNG thành 209 KiB, pháp tuyến 5 772 KiB thành
392 KiB, bỏ 4 053 KiB kim loại/độ nhám).

## File gốc

`source/hero_fixed.orig.glb` là bản `hero_fixed.glb` trước khi thu gọn (ảnh 2048, PNG). Giữ file này: script
luôn đọc từ nó và không cho ghi đè lên chính nó. Thư mục `tools/` không được đóng gói vào web, APK hay EXE.

Nếu dựng lại model qua bước 1 và 2, ghi kết quả bước 2 vào `source/hero_fixed.orig.glb` rồi chạy lại bước 3.

Chân dung chụp bằng `src/render/dev/portraitShot.html` (ảnh đại diện, chân dung truyện) nạp model của game nên
ở cận cảnh mềm hơn bản gốc một chút. Muốn chụp lại thật nét, tạm chép file gốc vào `public/assets/hero/hero_fixed.glb`,
chụp xong chạy lại bước 3.

## Cách chạy

Cài công cụ vào một thư mục riêng ngoài dự án (không thêm vào `package.json`):

```
mkdir %WORK%\nanosatthu-hero\node-tools
cd %WORK%\nanosatthu-hero\node-tools
npm init -y
npm install @gltf-transform/core@4 @gltf-transform/functions@4 @gltf-transform/extensions@4 sharp
```

Rồi từ thư mục dự án:

```
node tools/hero/optimize-hero.cjs --deps %WORK%\nanosatthu-hero\node-tools
```

Tham số tùy chọn: `--in`, `--out`, `--size 1024`, `--color-quality 85`, `--normal-quality 92`.
