<div align="center">

<img src="docs/media/banner.jpg" alt="Dạ Nguyệt Sát Thủ" width="100%" />

# Dạ Nguyệt Sát Thủ

**Game action roguelite 3D góc nhìn từ trên xuống · Web · Windows · Android**

[Tiếng Việt](README.md) &nbsp;|&nbsp; [English](README.en.md)

<a href="https://github.com/leepluss/DaNguyetSatThu/releases/tag/v0.0.1"><img alt="Phiên bản" src="https://img.shields.io/github/v/release/leepluss/DaNguyetSatThu?style=flat-square&label=phi%C3%AAn%20b%E1%BA%A3n&color=BB464B" /></a>
<a href="https://github.com/leepluss/DaNguyetSatThu/releases"><img alt="Lượt tải" src="https://img.shields.io/github/downloads/leepluss/DaNguyetSatThu/total?style=flat-square&label=l%C6%B0%E1%BB%A3t%20t%E1%BA%A3i&color=2EA043" /></a>
<img alt="Nền tảng" src="https://img.shields.io/badge/n%E1%BB%81n%20t%E1%BA%A3ng-Web%20%7C%20Windows%20%7C%20Android-6E7681?style=flat-square" />
<a href="LICENSE"><img alt="Giấy phép MIT" src="https://img.shields.io/badge/gi%E1%BA%A5y%20ph%C3%A9p-MIT-6E7681?style=flat-square" /></a>

<br/>

<a href="https://github.com/leepluss/DaNguyetSatThu/releases/download/v0.0.1/DaNguyetSatThu-0.0.1-portable.exe"><img alt="Tải cho Windows" src="https://img.shields.io/badge/Windows-T%E1%BA%A3i%20v%E1%BB%81%20(125%20MB)-0078D4?style=for-the-badge&logo=data:image/svg%2bxml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCI%2BPHBhdGggZmlsbD0id2hpdGUiIGQ9Ik0zIDNoOC40djguNEgzek0xMi42IDNIMjF2OC40aC04LjR6TTMgMTIuNmg4LjRWMjFIM3pNMTIuNiAxMi42SDIxVjIxaC04LjR6Ii8%2BPC9zdmc%2B" /></a>
<a href="https://github.com/leepluss/DaNguyetSatThu/releases/download/v0.0.1/DaNguyetSatThu-Android.apk"><img alt="Tải cho Android" src="https://img.shields.io/badge/Android-T%E1%BA%A3i%20v%E1%BB%81%20(29%2C9%20MB)-3DDC84?style=for-the-badge&logo=android&logoColor=white" /></a>
<a href="https://github.com/leepluss/DaNguyetSatThu/releases/tag/v0.0.1"><img alt="Ghi chú phát hành v0.0.1" src="https://img.shields.io/badge/Ghi%20ch%C3%BA%20ph%C3%A1t%20h%C3%A0nh-v0.0.1-24292F?style=for-the-badge&logo=github&logoColor=white" /></a>

<br/><br/>

<img src="docs/media/gameplay.gif" alt="Gameplay" width="780" />

<sub>🎬 Xem clip đầy đủ 42 giây có tiếng: <a href="docs/media/gameplay.mp4">gameplay.mp4</a></sub>

<br/><br/>

| 🗺 **3 chương · 9 ải** | 👹 **20 loại quái · 3 boss** | 🔊 **118 SFX tổng hợp bằng code** | 🤝 **Co-op LAN 4 người** |
|:---:|:---:|:---:|:---:|

[Giới thiệu](#-giới-thiệu) · [Tải game](#-tải-game) · [Hình ảnh](#-hình-ảnh) · [Tính năng](#-tính-năng) · [Điểm nhấn kỹ thuật](#-điểm-nhấn-kỹ-thuật) · [Kiến trúc](#-kiến-trúc) · [Điều khiển](#-điều-khiển) · [Lập trình viên](#-dành-cho-lập-trình-viên) · [Giấy phép](#-giấy-phép-và-ghi-công)

</div>

---

## 📖 Giới thiệu

> *Một nghìn năm trước, Thực Nguyệt cắn mất nửa vầng trăng. Mảnh trăng rơi xuống, đục thủng mặt đất thành Vực.*

Người chơi vào vai **Dạ Liêm**, sát thủ song kiếm mang Huyết Nguyệt Ấn bị cấm, chém đường xuống từng tầng của Vực.
Mỗi lượt gồm 10 phòng đấu: dọn quái, chọn 1 trong 3 ân thưởng, rồi đối mặt boss hai giai đoạn. Hết lượt, người chơi về
trại lửa nâng trang bị, mở cây Nguyệt Ấn và tiếp tục xuống sâu hơn.

```
 Trại lửa ─► Chọn ải ─► 10 phòng: dọn quái → chọn ân thưởng ─► Boss ─► Bảng kết quả
    ▲                                                                       │
    └──────────── trang bị · Nguyệt Ấn · rương · Codex · ký ức ◄────────────┘
```

Đây là dự án cá nhân làm trọn vòng đời một game: thiết kế gameplay, lập trình engine và giao diện, thiết kế âm thanh,
dựng pipeline xử lý asset, kiểm thử tự động và đóng gói cho ba nền tảng.

## 📥 Tải game

> [!TIP]
> **Bản phát hành mới nhất: [v0.0.1](https://github.com/leepluss/DaNguyetSatThu/releases/tag/v0.0.1)**. Có sẵn bản Windows và Android, tải về là chơi.
> Xem [ghi chú phát hành](https://github.com/leepluss/DaNguyetSatThu/releases/tag/v0.0.1) hoặc [tất cả phiên bản](https://github.com/leepluss/DaNguyetSatThu/releases).

| Nền tảng | File | Dung lượng | Cách cài |
|---|---|:---:|---|
| 🖥 **Windows 10/11** (64-bit) | [`DaNguyetSatThu-0.0.1-portable.exe`](https://github.com/leepluss/DaNguyetSatThu/releases/download/v0.0.1/DaNguyetSatThu-0.0.1-portable.exe) | 125 MB | Bấm đúp để chạy, không cần cài. Nếu SmartScreen cảnh báo, chọn **More info → Run anyway** |
| 📱 **Android 8.0+** | [`DaNguyetSatThu-Android.apk`](https://github.com/leepluss/DaNguyetSatThu/releases/download/v0.0.1/DaNguyetSatThu-Android.apk) | 29,9 MB | Mở file, cho phép cài từ nguồn không xác định, rồi cài |
| 🌐 **Trình duyệt** | [Mã nguồn (ZIP)](https://github.com/leepluss/DaNguyetSatThu/archive/refs/heads/main.zip) | | Làm theo [hướng dẫn bên dưới](#chơi-trên-trình-duyệt) |

<details>
<summary><b>Mã kiểm tra SHA-256</b></summary>
<br/>

| File | SHA-256 |
|---|---|
| `DaNguyetSatThu-0.0.1-portable.exe` | `ebec43b439d75b5320fe6bb02b69469ab15bc3f974c37eca20f7ef85aa7445a5` |
| `DaNguyetSatThu-Android.apk` | `2731e69810570bddf865fefb4c39c08fcf3b68ec1d1053089527d9720b8d0a33` |

Trên Windows, mở PowerShell trong thư mục chứa file, gõ `Get-FileHash <tên file>` rồi so với bảng trên.

</details>

### Chơi trên trình duyệt

> [!NOTE]
> Game chưa có bản chơi online. Bạn chạy game ngay trên máy mình, chỉ cần cài đặt một lần.

1. **Cài Node.js.** Vào [nodejs.org](https://nodejs.org), tải bản **LTS** rồi cài như phần mềm bình thường.
2. **Tải game.** Tải [mã nguồn (ZIP)](https://github.com/leepluss/DaNguyetSatThu/archive/refs/heads/main.zip) rồi **giải nén**. Đừng chạy thẳng trong file ZIP.
3. **Mở game.** Trong thư mục vừa giải nén:
   - **Windows**: bấm đúp `play.bat`. Nếu Windows báo *"Windows protected your PC"*, chọn **More info → Run anyway**.
   - **macOS**: bấm chuột phải vào `play.command`, chọn **Open**. Nếu báo không chạy được, mở Terminal, gõ `chmod +x ` (có dấu cách), kéo file `play.command` vào cửa sổ rồi nhấn Enter.
   - **Linux**: mở Terminal trong thư mục đó, gõ `bash play.command`.
4. **Chờ lần đầu.** Cửa sổ dòng lệnh tự tải thư viện (khoảng 800 MB, cần mạng) và dựng game trong vài phút, xong thì trình duyệt tự mở game. Nên dùng **Chrome** hoặc **Edge**.
5. **Chơi.** Giữ cửa sổ dòng lệnh mở trong lúc chơi, đóng nó khi muốn tắt game. Lần sau chỉ cần bấm đúp lại, game mở nhanh hơn nhiều.

<details>
<summary><b>Chơi trên điện thoại, máy tính bảng</b></summary>
<br/>

1. Chạy game trên máy tính như các bước trên. Điện thoại và máy tính phải **cùng một mạng Wi-Fi**.
2. Trong cửa sổ dòng lệnh, tìm dòng `Network:`, ví dụ `http://192.168.1.5:4173/`.
3. Mở địa chỉ đó bằng Chrome (Android) hoặc Safari (iPhone, iPad).
4. Nếu Windows hỏi có cho Node.js truy cập mạng không, chọn **Allow access**, nếu không điện thoại sẽ không vào được.

</details>

<details>
<summary><b>Gặp lỗi?</b></summary>
<br/>

| Hiện tượng | Cách xử lý |
|---|---|
| Cửa sổ báo *"Chưa có Node.js"* | Cài Node.js ở bước 1, tắt cửa sổ rồi chạy lại `play.bat` |
| Báo lỗi lúc tải thư viện | Kiểm tra mạng, xóa thư mục `node_modules` trong thư mục game (nếu có) rồi chạy lại |
| Trình duyệt không tự mở | Copy địa chỉ ở dòng `Local:` (ví dụ `http://localhost:4173/`) dán vào trình duyệt |
| Mở lại game mà mất tiến độ | Game lưu theo địa chỉ trong trình duyệt. Nếu cổng 4173 bận, game chạy ở cổng khác (4174, 4175...) với bản lưu riêng. Tắt các cửa sổ game cũ rồi mở lại, hoặc dùng **Cài đặt → File lưu → Xuất / Nhập** để chuyển tiến độ |
| Game giật, chậm | Vào **Cài đặt → Đồ họa** và hạ mức chất lượng |

</details>

## 📸 Hình ảnh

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

## ✨ Tính năng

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
- Lưu bằng IndexedDB, xuất và nhập file lưu để chuyển máy

**🎨 Trình bày**
- Đổ bóng chia bậc kèm viền mực, hợp tranh mực trong truyện
- Texture VFX đen trắng tô màu lúc chạy bằng shader dải màu
- Tranh truyện, thoại ở trại lửa, hướng dẫn chơi lần đầu
- Giao diện tiếng Việt và tiếng Anh

</td>
</tr>
</table>

## 🧠 Điểm nhấn kỹ thuật

<table>
  <tr>
    <td width="30%" valign="top"><b>🎯 Mô phỏng tất định</b></td>
    <td valign="top">Luật chơi chạy ở bước cố định <b>60 Hz</b>, dùng RNG có seed, <b>không chạm DOM hay Babylon</b>. Ranh giới này được canh tự động bằng một <code>tsconfig</code> riêng và một test ranh giới. Cùng một mô phỏng dùng cho trò chơi, test chạy không giao diện trên Node, bộ mô phỏng cân bằng độ khó và co-op mạng.</td>
  </tr>
  <tr>
    <td valign="top"><b>📡 Co-op LAN không server</b></td>
    <td valign="top">Tối đa 4 người qua <b>WebRTC DataChannel</b>. Thông tin kết nối (SDP) được nén còn khoảng <b>120 ký tự</b> để vừa một <b>mã QR</b>: quét là vào phòng, không cần server tín hiệu hay STUN. Máy chủ phòng giữ mô phỏng duy nhất và gửi <b>snapshot nén delta 30 lần mỗi giây</b>.</td>
  </tr>
  <tr>
    <td valign="top"><b>💥 "Cảm giác đánh" điều khiển bằng dữ liệu</b></td>
    <td valign="top">Mọi đòn đánh là dữ liệu: khung ra đòn, vùng trúng, khoảng hủy đòn, bộ đệm phím. <b>Dừng hình riêng từng thực thể</b>, rung camera tích lũy, số sát thương và vạch cảnh báo ba pha của quái đều phản ứng theo sự kiện, nên chỉnh nhịp trận đấu không phải sửa logic.</td>
  </tr>
  <tr>
    <td valign="top"><b>🔊 Âm thanh thủ tục, trộn thích ứng</b></td>
    <td valign="top"><b>118 SFX tổng hợp hoàn toàn bằng code</b> (Python DSP, seed cố định, tự kiểm tra clip, tiếng tách, DC, chỗ nối vòng lặp). Âm giao diện tổng hợp lúc chạy bằng <b>Web Audio API</b>. Nhạc crossfade giữa các khu vực, tự hạ nhỏ ở cú kết liễu và khi hạ boss, bị lọc thông thấp kèm tiếng tim đập khi máu thấp. Tiếng vung kiếm đổi cao độ theo nhịp combo.</td>
  </tr>
  <tr>
    <td valign="top"><b>🧰 Pipeline asset tự động</b></td>
    <td valign="top">Script Node (glTF-Transform, meshoptimizer) và Python (Pillow, numpy, scipy) chuẩn hóa model, gắn vũ khí, cắt animation, gộp atlas texture, đổi màu quái theo chương, xử lý texture VFX và ảnh giao diện.</td>
  </tr>
  <tr>
    <td valign="top"><b>📦 Một mã nguồn, ba nền tảng</b></td>
    <td valign="top"><b>PWA</b> chơi offline với service worker tự viết. <b>Electron</b> cho EXE portable trên Windows, <b>Capacitor</b> cho APK Android. Hỗ trợ bàn phím, chuột, cảm ứng và ba mức chất lượng đồ họa.</td>
  </tr>
  <tr>
    <td valign="top"><b>✅ Chất lượng mã</b></td>
    <td valign="top">TypeScript chế độ strict nhất (<code>exactOptionalPropertyTypes</code>, <code>noUncheckedIndexedAccess</code>), <b>653 test Vitest</b> trên 68 file, CI GitHub Actions kiểm kiểu, chạy test và build ở mỗi lần push.</td>
  </tr>
</table>

**Công nghệ sử dụng**

<p>
  <img alt="Babylon.js" src="https://img.shields.io/badge/Babylon.js-9-BB464B?style=flat-square&logo=babylondotjs&logoColor=white" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178C6?style=flat-square&logo=typescript&logoColor=white" />
  <img alt="Vite" src="https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white" />
  <img alt="Web Audio API" src="https://img.shields.io/badge/Web%20Audio-API-E8590C?style=flat-square&logo=data:image/svg%2bxml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCI%2BPHBhdGggZmlsbD0id2hpdGUiIGQ9Ik0zIDloNGw1LTR2MTRsLTUtNEgzeiIvPjxwYXRoIGZpbGw9Im5vbmUiIHN0cm9rZT0id2hpdGUiIHN0cm9rZS13aWR0aD0iMiIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBkPSJNMTUuNSA4LjVhNSA1IDAgMCAxIDAgN00xOC41IDUuNWE5IDkgMCAwIDEgMCAxMyIvPjwvc3ZnPg%3D%3D" />
  <img alt="WebRTC" src="https://img.shields.io/badge/WebRTC-DataChannel-333333?style=flat-square&logo=webrtc&logoColor=white" />
  <img alt="PWA" src="https://img.shields.io/badge/PWA-offline-5A0FC8?style=flat-square&logo=pwa&logoColor=white" />
  <img alt="Electron" src="https://img.shields.io/badge/Electron-Windows-47848F?style=flat-square&logo=electron&logoColor=white" />
  <img alt="Capacitor" src="https://img.shields.io/badge/Capacitor-Android-119EFF?style=flat-square&logo=capacitor&logoColor=white" />
  <img alt="Vitest" src="https://img.shields.io/badge/Vitest-653%20test-6E9F18?style=flat-square&logo=vitest&logoColor=white" />
  <img alt="Python" src="https://img.shields.io/badge/Python-c%C3%B4ng%20c%E1%BB%A5%20asset-3776AB?style=flat-square&logo=python&logoColor=white" />
</p>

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
<summary><b>Cấu trúc thư mục</b></summary>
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

## 🎮 Điều khiển

| Hành động | Bàn phím, chuột | Cảm ứng |
|---|:---:|:---:|
| Di chuyển | <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> hoặc phím mũi tên | Cần ảo bên trái |
| Đánh thường (giữ để đánh liên tục) | Chuột trái | Nút đánh |
| Lướt | <kbd>Space</kbd> | Nút lướt |
| Kỹ năng | <kbd>Q</kbd> <kbd>E</kbd> <kbd>R</kbd> | Nút kỹ năng |
| Chiêu cuối Huyết Nguyệt Thực | <kbd>F</kbd> | Nút chiêu cuối |
| Xem ân thưởng đã nhặt | <kbd>Tab</kbd> | |
| Tự đánh (mở ở ải đã qua) | <kbd>T</kbd> | Nút Tự đánh |
| Tạm dừng, cài đặt | <kbd>Esc</kbd> | Nút tạm dừng |
| Ở trại: Trang bị, Nguyệt Ấn, Rương, Codex, Xuất chinh | <kbd>C</kbd> <kbd>N</kbd> <kbd>B</kbd> <kbd>J</kbd> <kbd>F</kbd> | Chạm nút |

## 💻 Dành cho lập trình viên

Cần Node 22 trở lên.

```bash
git clone https://github.com/leepluss/DaNguyetSatThu.git
cd DaNguyetSatThu
npm install
npm run dev          # http://localhost:5173
```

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

## 📄 Giấy phép và ghi công

- **Mã nguồn**: giấy phép [MIT](LICENSE), bản quyền thuộc leepluss.
- **Hình ảnh, model, texture, SFX làm riêng cho game**: thuộc quyền sở hữu của tác giả, không nằm trong giấy phép MIT.
- **Model và nhạc nền**: tài nguyên CC0 của KayKit (Kay Lousberg), Quaternius, Tennessippi, cộng đồng Meshy và các tác giả trên OpenGameArt.
- **SFX**: tự tổng hợp bằng code trong [`tools/sfx/`](tools/sfx/README.md).
- **Tranh truyện, ảnh Codex, ảnh giao diện, texture VFX**: tạo riêng cho dự án bằng GPT Image (OpenAI), xử lý bằng script trong `tools/`.

Danh sách đầy đủ kèm tác giả, đường dẫn gốc và giấy phép từng file: [docs/ASSET_CREDITS.md](docs/ASSET_CREDITS.md).

## 👤 Tác giả

<table>
  <tr>
    <td>
      <b>Lê Văn Phú</b> · Game Developer<br/>
      <sub>Thiết kế gameplay, lập trình, âm thanh và pipeline asset</sub><br/>
      <a href="https://github.com/leepluss">github.com/leepluss</a>
    </td>
  </tr>
</table>

<div align="center">
<br/>
<sub>Nếu thấy dự án thú vị, hãy để lại một ⭐ cho repo.</sub>
</div>
