<p align="center">
  <img src="docs/media/banner.jpg" alt="Dạ Nguyệt Sát Thủ" width="100%" />
</p>

<h1 align="center">Dạ Nguyệt Sát Thủ</h1>

<p align="center">
  <b>Game hành động roguelite góc nhìn từ trên xuống, một mã nguồn chạy trên Web, Windows và Android.</b><br/>
  <sub>A top-down action roguelite: one codebase for the web, Windows and Android.</sub>
</p>

<p align="center">
  <img alt="Babylon.js 9" src="https://img.shields.io/badge/Babylon.js-9-BB464B?style=flat-square&logo=babylondotjs&logoColor=white" />
  <img alt="TypeScript strict" src="https://img.shields.io/badge/TypeScript-strict-3178C6?style=flat-square&logo=typescript&logoColor=white" />
  <img alt="Vite 8" src="https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white" />
  <img alt="Web Audio API" src="https://img.shields.io/badge/Web%20Audio-API-E8590C?style=flat-square" />
  <img alt="WebRTC" src="https://img.shields.io/badge/WebRTC-LAN%20co--op-333333?style=flat-square&logo=webrtc&logoColor=white" />
  <img alt="Tests" src="https://img.shields.io/badge/tests-648%20passed-2EA043?style=flat-square&logo=vitest&logoColor=white" />
  <img alt="License MIT" src="https://img.shields.io/badge/license-MIT-6E7681?style=flat-square" />
</p>

<p align="center">
  <a href="../../releases/download/v0.0.1/DaNguyetSatThu-0.0.1-portable.exe"><b>🪟 Tải cho Windows</b></a> &nbsp;·&nbsp;
  <a href="../../releases/download/v0.0.1/DaNguyetSatThu-Android.apk"><b>🤖 Tải cho Android</b></a> &nbsp;·&nbsp;
  <a href="docs/media/gameplay.mp4"><b>🎬 Xem clip 42 giây</b></a> &nbsp;·&nbsp;
  <a href="#-điểm-nhấn-kỹ-thuật"><b>🧠 Điểm nhấn kỹ thuật</b></a> &nbsp;·&nbsp;
  <a href="#english"><b>🌐 English</b></a>
</p>

<p align="center">
  <img src="docs/media/gameplay.gif" alt="Gameplay" width="780" />
</p>

<div align="center">

| 🗺️ 3 chương · 9 ải | 👹 20 loại quái · 3 boss | 🔊 118 SFX tổng hợp bằng code | 🤝 Co-op LAN 4 người | ✅ 648 test | 📦 Web · Windows · Android |
|:---:|:---:|:---:|:---:|:---:|:---:|

</div>

---

## 🌙 Về dự án

> *Một nghìn năm trước, Thực Nguyệt cắn mất nửa vầng trăng. Mảnh trăng rơi xuống, đục thủng mặt đất thành Vực.*

Người chơi vào vai **Dạ Liêm**, sát thủ song kiếm mang Huyết Nguyệt Ấn bị cấm, chém đường xuống từng tầng của Vực.
Mỗi lượt là 10 phòng đấu: dọn quái, chọn 1 trong 3 ân thưởng, rồi đối mặt boss hai giai đoạn. Hết lượt, người chơi về
trại lửa nâng trang bị, mở cây Nguyệt Ấn và tiếp tục xuống sâu hơn.

```
 Trại lửa ─► Chọn ải ─► 10 phòng: dọn quái → chọn ân thưởng ─► Boss ─► Bảng kết quả
    ▲                                                                       │
    └──────────── trang bị · Nguyệt Ấn · rương · Codex · ký ức ◄────────────┘
```

Đây là dự án cá nhân làm trọn vòng đời một game: thiết kế gameplay, lập trình engine và giao diện, thiết kế âm thanh,
dựng pipeline xử lý asset, kiểm thử tự động và đóng gói cho ba nền tảng.

## 🖼️ Hình ảnh

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/media/shot-menu.jpg" alt="Menu chính" width="100%" /><br/>
      <b>Menu chính</b><br/>
      <sub>Nền tranh mực chuyển cảnh, đốm lửa, hiệu ứng rê chuột</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/media/shot-combat.jpg" alt="Chiến đấu" width="100%" /><br/>
      <b>Chiến đấu</b><br/>
      <sub>Liên kích, vòng hồi chiêu, thanh chiêu cuối</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/media/shot-camp.jpg" alt="Trại lửa" width="100%" /><br/>
      <b>Trại lửa</b><br/>
      <sub>Nhân vật phụ, Lực chiến, các bảng nâng cấp</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/media/shot-gear.jpg" alt="Trang bị" width="100%" /><br/>
      <b>Trang bị</b><br/>
      <sub>6 ô đồ, 5 độ hiếm, mặc nhanh, phân giải nhanh</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/media/shot-stage.jpg" alt="Chọn ải" width="100%" /><br/>
      <b>Chọn ải</b><br/>
      <sub>Lộ trình phòng, điều kiện huy hiệu, quà mốc</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/media/shot-story.jpg" alt="Tranh truyện" width="100%" /><br/>
      <b>Tranh truyện</b><br/>
      <sub>Mở đầu và giới thiệu từng chương</sub>
    </td>
  </tr>
</table>

<p align="center"><img src="docs/media/screens.jpg" alt="Khoảnh khắc chiến đấu" width="100%" /></p>

## 🧠 Điểm nhấn kỹ thuật

<table>
<tr><td width="34%" valign="top">

### 🎯 Mô phỏng tất định
</td><td valign="top">

Luật chơi chạy ở bước cố định **60 Hz**, dùng RNG có seed, **không chạm DOM hay Babylon**. Ranh giới này được canh tự động
bằng một `tsconfig` riêng và một test ranh giới. Nhờ vậy cùng một mô phỏng dùng được cho cả trò chơi, test chạy
không giao diện trên Node, bộ mô phỏng cân bằng độ khó và co-op mạng.
</td></tr>
<tr><td valign="top">

### 🤝 Co-op LAN không server
</td><td valign="top">

Tối đa 4 người qua **WebRTC DataChannel**. Thông tin kết nối (SDP) được nén còn khoảng **120 ký tự** để nhét vừa một
**mã QR**: quét là vào phòng, không cần server tín hiệu hay STUN. Máy chủ phòng giữ mô phỏng duy nhất và gửi
**snapshot nén delta 30 lần mỗi giây**.
</td></tr>
<tr><td valign="top">

### ⚔️ "Cảm giác đánh" điều khiển bằng dữ liệu
</td><td valign="top">

Mọi đòn đánh là dữ liệu: khung ra đòn, vùng trúng, khoảng hủy đòn, bộ đệm phím. Các hiệu ứng **dừng hình riêng từng
thực thể**, rung camera tích lũy, số sát thương và vạch cảnh báo ba pha của quái đều phản ứng theo sự kiện, nên chỉnh
nhịp trận đấu không phải sửa logic.
</td></tr>
<tr><td valign="top">

### 🔊 Âm thanh thủ tục và trộn thích ứng
</td><td valign="top">

**118 SFX tổng hợp hoàn toàn bằng code** (Python DSP, seed cố định, tự kiểm tra clip, tiếng tách, DC, chỗ nối vòng lặp).
Âm giao diện tổng hợp lúc chạy bằng **Web Audio API**. Nhạc crossfade giữa các khu vực, tự hạ nhỏ ở cú kết liễu và khi hạ boss,
bị lọc thông thấp kèm tiếng tim đập khi máu thấp. Tiếng vung kiếm đổi cao độ theo nhịp combo.
</td></tr>
<tr><td valign="top">

### 🧰 Pipeline asset tự động
</td><td valign="top">

Script Node (glTF-Transform, meshoptimizer) và Python (Pillow, numpy, scipy) chuẩn hóa model, gắn vũ khí, cắt animation,
gộp atlas texture, đổi màu quái theo chương, xử lý texture VFX và ảnh giao diện. Asset gốc vào, asset tối ưu cho game ra.
</td></tr>
<tr><td valign="top">

### 📦 Một mã nguồn, ba nền tảng
</td><td valign="top">

**PWA** chơi offline với service worker tự viết, bảng phiên bản điền lúc build. **Electron** cho EXE portable trên Windows,
**Capacitor** cho APK Android. Hỗ trợ bàn phím, chuột và cảm ứng, ba mức chất lượng đồ họa.
</td></tr>
<tr><td valign="top">

### ✅ Chất lượng mã
</td><td valign="top">

TypeScript ở chế độ strict nhất (`exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`), **648 test Vitest** trên 67 file,
CI GitHub Actions kiểm kiểu, chạy test và build ở mỗi lần push.
</td></tr>
</table>

## 🧩 Kiến trúc

Mọi thứ nhìn thấy và nghe thấy chỉ phản ứng theo sự kiện do mô phỏng phát ra. Làm co-op vì thế chỉ còn là gửi lệnh đi
một chiều và gửi trạng thái về chiều kia.

```mermaid
flowchart LR
  input["input/<br/>bàn phím, chuột, cảm ứng"] -->|InputCommand| sim
  net["net/<br/>co-op WebRTC"] -->|InputCommand từ máy khác| sim
  sim["sim/ + data/<br/>bước cố định 60 Hz<br/>RNG có seed, không DOM"] -->|SimEvent| bus((bus sự kiện))
  bus --> render["render/<br/>scene Babylon"]
  bus --> vfx["vfx/"]
  bus --> audio["audio/"]
  bus --> ui["ui/<br/>HUD HTML"]
  sim -->|WorldSnapshot| net
  meta["meta/<br/>lưu game, trang bị, ấn"] --> sim
```

<details>
<summary><b>📁 Cấu trúc thư mục</b></summary>
<br/>

| Thư mục | Nội dung |
|---|---|
| `src/sim` | Luật chơi thuần: thực thể, chiến đấu, AI quái, điều phối lượt chơi |
| `src/data` | Mọi con số chỉnh được: đòn đánh, quái, ân thưởng, ải, trang bị, cây ấn, lời truyện |
| `src/render` | Scene Babylon, nhân vật, trộn animation, phòng đấu, trại lửa, viền mực |
| `src/vfx`, `src/audio` | Hiệu ứng hình và âm thanh, chạy theo `SimEvent` |
| `src/ui` | HUD, menu, các bảng ở trại, đa ngôn ngữ, hiệu ứng giao diện |
| `src/input` | Gộp bàn phím, chuột, cảm ứng thành `InputCommand` cho từng người chơi |
| `src/net` | Phiên co-op, nén SDP, snapshot delta, mã QR |
| `src/meta` | File lưu, đồ rơi, rương, tiến trình |
| `src/game` | Ghép các tầng, vòng lặp chính, chế độ tự đánh |
| `public/assets` | Model, nhạc, SFX, texture, tranh truyện, ảnh giao diện |
| `tools/` | Pipeline asset và bộ mô phỏng cân bằng |
| `sandbox/` | Trang thử độc lập cho VFX, HUD, trại lửa, co-op, xem model |
| `electron/`, `android/` | Vỏ đóng gói Windows và Android |

Tài liệu chi tiết: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

</details>

## ✨ Nội dung game

<table>
<tr>
<td width="50%" valign="top">

**⚔️ Chiến đấu**
- Chuỗi 4 đòn, lướt bất tử, 3 kỹ năng và chiêu cuối Huyết Nguyệt Thực
- Đâm lưng, đánh dấu rồi kết liễu, mốc liên kích
- Quái thường, tinh anh, boss hai giai đoạn có màn giới thiệu
- Chế độ tự đánh cho ải đã qua: AI tự né, dùng chiêu, chọn ân thưởng

**🗺️ Tiến trình**
- 3 chương: Rừng Rễ Đen, Hang Tinh Thể, Thành Chìm
- Ân thưởng trong lượt: biến thể chiêu, vòng nguyên tố, chỉ số
- Mỗi ải có đặc tính riêng và 3 điều kiện huy hiệu
- 20 bậc Độ sâu Vực sau khi phá đảo

</td>
<td width="50%" valign="top">

**🏕️ Ngoài trận**
- 6 ô trang bị, 5 độ hiếm, ngoại hình đổi theo đồ đang mặc
- Cây Nguyệt Ấn 17 nút trên 6 nhánh
- Rương có cơ chế bảo hiểm, Codex quái, 21 mảnh ký ức
- Lưu bằng IndexedDB, xuất và nhập mã lưu để chuyển máy

**🎨 Trình bày**
- Đổ bóng chia bậc kèm viền mực, hợp tranh mực trong truyện
- Texture VFX đen trắng tô màu lúc chạy bằng shader dải màu
- Tranh truyện, thoại ở trại lửa, hướng dẫn chơi lần đầu
- Giao diện tiếng Việt và tiếng Anh

</td>
</tr>
</table>

## 🎮 Chơi thử

| Nền tảng | Tải về | Cách chơi |
|---|---|---|
| 🪟 **Windows 10/11** | [**DaNguyetSatThu-0.0.1-portable.exe**](../../releases/download/v0.0.1/DaNguyetSatThu-0.0.1-portable.exe) · 125 MB | Bấm đúp để chạy, không cần cài. Nếu Windows SmartScreen cảnh báo, chọn **More info → Run anyway** |
| 🤖 **Android 8.0+** | [**DaNguyetSatThu-Android.apk**](../../releases/download/v0.0.1/DaNguyetSatThu-Android.apk) · 29,9 MB | Mở file, cho phép cài từ nguồn ngoài, rồi cài |
| 🌐 **Trình duyệt** (Windows, macOS, Linux, điện thoại cùng Wi-Fi) | [Tải bộ chạy game (ZIP)](../../archive/refs/heads/main.zip) | Xem hướng dẫn ngay bên dưới |

Phiên bản hiện tại: [**v0.0.1**](../../releases/tag/v0.0.1). Mọi phiên bản nằm ở trang [Releases](../../releases).

<details>
<summary><b>🔐 Mã kiểm tra SHA-256</b></summary>
<br/>

| File | SHA-256 |
|---|---|
| `DaNguyetSatThu-0.0.1-portable.exe` | `ebec43b439d75b5320fe6bb02b69469ab15bc3f974c37eca20f7ef85aa7445a5` |
| `DaNguyetSatThu-Android.apk` | `2731e69810570bddf865fefb4c39c08fcf3b68ec1d1053089527d9720b8d0a33` |

Kiểm tra trên Windows: mở PowerShell trong thư mục chứa file, gõ `Get-FileHash <tên file>` rồi so với bảng trên.

</details>

### 🌐 Chơi trên trình duyệt (không cần biết code)

Game chưa có bản chơi online. Bạn chạy game ngay trên máy mình theo các bước sau, chỉ cần làm một lần:

1. **Cài Node.js.** Vào [nodejs.org](https://nodejs.org), tải bản **LTS** rồi cài như phần mềm bình thường (bấm Next đến hết).
2. **Tải game.** Bấm [Tải bộ chạy game (ZIP)](../../archive/refs/heads/main.zip), rồi **giải nén** file vừa tải. Đừng chạy thẳng trong file ZIP.
3. **Mở game.** Trong thư mục vừa giải nén:
   - **Windows**: bấm đúp `play.bat`. Nếu Windows báo *"Windows protected your PC"*, chọn **More info → Run anyway**.
   - **macOS**: bấm chuột phải vào `play.command`, chọn **Open**. Nếu báo không chạy được, mở Terminal gõ `chmod +x ` (có dấu cách), kéo file `play.command` vào cửa sổ Terminal rồi Enter.
   - **Linux**: mở Terminal trong thư mục đó, gõ `bash play.command`.
4. **Chờ lần đầu.** Một cửa sổ chữ đen hiện ra, tự tải thư viện (khoảng 800 MB, cần mạng) và dựng game, mất vài phút.
   Xong là trình duyệt tự mở game. Nên dùng **Chrome** hoặc **Edge**.
5. **Chơi.** Giữ cửa sổ chữ đen mở trong lúc chơi. Muốn tắt game thì đóng cửa sổ đó.

**Lần sau** chỉ cần bấm đúp lại `play.bat` (hoặc `play.command`). Không phải tải lại thư viện nên mở nhanh hơn nhiều.

<details>
<summary><b>📱 Chơi trên điện thoại, máy tính bảng</b></summary>
<br/>

1. Chạy game trên máy tính như các bước trên. Điện thoại và máy tính phải **cùng một mạng Wi-Fi**.
2. Trong cửa sổ chữ đen, tìm dòng `Network:`, ví dụ `http://192.168.1.5:4173/`.
3. Mở địa chỉ đó bằng Chrome (Android) hoặc Safari (iPhone, iPad).
4. Nếu Windows hỏi có cho Node.js truy cập mạng không, chọn **Allow access**. Nếu không, điện thoại sẽ không vào được.

</details>

<details>
<summary><b>🛠️ Gặp lỗi?</b></summary>
<br/>

| Hiện tượng | Cách xử lý |
|---|---|
| Cửa sổ báo *"Chưa có Node.js"* | Cài Node.js ở bước 1, tắt cửa sổ rồi chạy lại `play.bat` |
| Báo lỗi lúc tải thư viện | Kiểm tra mạng, xóa thư mục `node_modules` trong thư mục game (nếu có) rồi chạy lại |
| Trình duyệt không tự mở | Copy địa chỉ dòng `Local:` (ví dụ `http://localhost:4173/`) dán vào trình duyệt |
| Mở lại game mà mất tiến độ | Game lưu theo địa chỉ trong trình duyệt. Nếu cổng 4173 bận, game chạy ở cổng khác (4174, 4175...) và đó là bản lưu riêng. Tắt các cửa sổ game cũ rồi mở lại, hoặc dùng **Cài đặt → File lưu → Xuất / Nhập** để chuyển tiến độ |
| Game giật, chậm | Vào **Cài đặt → Đồ họa** và hạ mức chất lượng |

</details>

<details>
<summary><b>⌨️ Điều khiển</b></summary>
<br/>

| Việc | Bàn phím, chuột | Cảm ứng |
|---|---|---|
| Di chuyển | WASD hoặc phím mũi tên | Cần ảo bên trái |
| Đánh thường | Chuột trái (giữ để đánh liên tục) | Nút đánh |
| Lướt | Space | Nút lướt |
| Kỹ năng | Q, E, R | Nút kỹ năng |
| Chiêu cuối | F | Nút chiêu cuối |
| Xem ân thưởng đã nhặt | Tab | |
| Tự đánh (mở ở ải đã qua) | T | Nút Tự đánh |
| Tạm dừng, cài đặt | Esc | Nút tạm dừng |
| Ở trại: Trang bị, Nguyệt Ấn, Rương, Codex, Xuất chinh | C, N, B, J, F | Chạm nút |

</details>

## 💻 Chạy từ mã nguồn

Cần Node 22 trở lên.

```bash
npm install
npm run dev          # http://localhost:5173
```

<details>
<summary><b>Tất cả lệnh</b></summary>
<br/>

| Lệnh | Việc |
|---|---|
| `npm run dev` | Bản dev |
| `npm run dev:lan` | Bản dev HTTPS trong mạng LAN (cổng 5182), để điện thoại quét mã QR co-op |
| `npm test` | Test đơn vị và test mô phỏng |
| `npm run typecheck` | Kiểm kiểu toàn bộ và riêng phần mô phỏng |
| `npm run build` | Kiểm kiểu rồi build ra `dist/` |
| `npm run preview` | Phục vụ thư mục `dist/` |
| `npm run build:exe` | Đóng gói EXE portable cho Windows |
| `npm run build:apk` | Đóng gói APK Android (cần Android SDK và JDK) |

Tham số URL: `?seed=123` cố định bố cục, `?run` bỏ qua trại lửa, `?trial` mở sân thử chiến đấu, `?debug` bật bảng chỉnh.

</details>

## 📜 Tài nguyên và giấy phép

- **Mã nguồn**: [MIT](LICENSE).
- **Model và nhạc nền**: tài nguyên CC0 của KayKit (Kay Lousberg), Quaternius, Tennessippi, cộng đồng Meshy và các tác giả trên OpenGameArt.
- **SFX**: tự tổng hợp bằng code trong [`tools/sfx/`](tools/sfx/README.md).
- **Tranh truyện, ảnh Codex, ảnh giao diện, texture VFX**: tạo riêng cho dự án bằng GPT Image (OpenAI), xử lý bằng script trong `tools/`.

Danh sách đầy đủ kèm tác giả, đường dẫn gốc và giấy phép từng file: [docs/ASSET_CREDITS.md](docs/ASSET_CREDITS.md).

---

## English

**Dạ Nguyệt Sát Thủ** (*Night Moon Assassin*) is a top-down action roguelite built with **Babylon.js 9** and **TypeScript**.
It runs in the browser as an offline PWA and ships as a portable Windows EXE (Electron) and an Android APK (Capacitor).
It is a solo project covering the whole pipeline: gameplay design, engine and UI programming, sound design, asset tooling,
automated testing and packaging.

**Engineering highlights**

- **Deterministic simulation.** Fixed 60 Hz step, seeded RNG, no DOM or rendering imports (enforced by a dedicated tsconfig and a boundary test). The same sim powers the game, headless tests, a balance simulator and networking.
- **Serverless LAN co-op.** Up to 4 players over WebRTC DataChannel. The SDP is compressed to about 120 characters so it fits in a QR code, with no signaling server or STUN. Host-authoritative, with delta-compressed snapshots at 30 Hz.
- **Data-driven game feel.** Moves are data: active frames, hit shapes, cancel windows, input buffering. Per-entity hitstop, accumulated camera shake and three-phase enemy telegraphs all react to sim events.
- **Procedural audio.** 118 SFX synthesized in Python DSP with fixed seeds and automatic QA. UI sounds are synthesized at runtime with the Web Audio API. An adaptive mix crossfades music, ducks on big kills and adds a low-pass filter plus a heartbeat at low health. Swing pitch follows the combo.
- **Quality.** Strictest TypeScript settings, 648 Vitest tests in 67 files, and GitHub Actions CI on every push.

**Content:** 3 chapters, 9 stages of 10 rooms, 20 enemy types, 3 two-phase bosses, in-run boons, 6 gear slots with 5 rarities, a 17-node sigil tree, 21 memory fragments and 20 post-game depth levels.

```bash
npm install
npm run dev      # http://localhost:5173
npm test
```

Download v0.0.1: [Windows EXE](../../releases/download/v0.0.1/DaNguyetSatThu-0.0.1-portable.exe) (125 MB) · [Android APK](../../releases/download/v0.0.1/DaNguyetSatThu-Android.apk) (29.9 MB) · [all releases](../../releases).

**Play in the browser without coding:** install [Node.js](https://nodejs.org) LTS, download the [ZIP](../../archive/refs/heads/main.zip) and extract it, then double-click `play.bat` (Windows) or `play.command` (macOS; on Linux run `bash play.command`). The first run downloads libraries and builds the game, which takes a few minutes. Your browser then opens the game. Keep the console window open while playing. Phones on the same Wi-Fi can open the `Network:` address it prints. Code is MIT-licensed. Asset sources are listed in [docs/ASSET_CREDITS.md](docs/ASSET_CREDITS.md).

---

<p align="center">
  <b>Lê Văn Phú</b> · Game Developer<br/>
  <sub>Thiết kế, lập trình và âm thanh · Design, programming and audio</sub>
</p>
