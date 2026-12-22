# Phần 1: Nhân vật, vũ khí, vô tận

Ngày 2026-12-22. Trạng thái: đã làm, cùng phần 2 và 3. Số liệu cuối cùng nằm trong `data.js`.

## 1. Mục đích

Mỗi ván hiện nay đều bắt đầu bằng cùng một nhân vật và cùng Rìu Thần. Ngoài di chuyển, người chơi chỉ có một nút lướt. Phần này làm cho việc chọn nhân vật đổi hẳn cách chơi, để người chơi muốn chơi lại nhiều lần.

**Đạt khi**

- Ba nhân vật cho ba cách di chuyển khác nhau: Thạch Sanh canh góc, Thánh Gióng lao vào, Tấm né và dụ.
- Mỗi nhân vật có một chiêu bấm tay. Bấm đúng lúc cứu được mạng.
- Hạ Chằn Tinh xong có thể chơi tiếp.

**Không làm trong phần này**

- Quái mới, trùm mới, giãn độ khó đoạn 2:20–3:10 (phần 2).
- Nâng chất đồ họa toàn game (phần 3). Mô hình mới ở phần này phải hoàn chỉnh và cùng nét với mô hình cũ.
- Tiền vàng, mở khóa, lưu kỷ lục. Cả ba nhân vật dùng được ngay.

**Phải tránh**

- Nhân vật chỉ khác chỉ số.
- Một nhân vật mạnh vượt trội.
- Phải ngắm bằng chuột. Vũ khí vẫn tự đánh; chiêu bắn theo hướng nhân vật đang quay, giống cú lướt.

## 2. Các cách làm đã cân nhắc

| Cách | Được | Mất |
|---|---|---|
| **A. Nhân vật là dữ liệu trong `data.js`, mỗi chiêu là một hàm trong `sim.js`** (chọn) | Giống cách vũ khí đang làm (`WEAPONS` và `FIRE`). Bot trong `check.mjs` thử được | Vài trạng thái chiêu nằm trong `player` |
| B. Mỗi nhân vật là một lớp riêng | Tách biệt rõ | Kiểu tổ chức mới, quá nặng cho ba nhân vật |
| C. Chỉ đổi chỉ số và vũ khí đầu | Ít việc nhất | Không thêm quyết định nào khi chơi, trái mục đích |

Người dùng đã duyệt ba nhân vật có chiêu riêng. Chọn A thay vì B là quyết định kỹ thuật của người viết.

## 3. Nhân vật

Các con số là điểm xuất phát. Bot sẽ dùng để cân lại (mục 9).

| | Thạch Sanh `sanh` | Thánh Gióng `giong` | Tấm `tam` |
|---|---|---|---|
| Máu | 100 | 140 | 75 |
| Tốc chạy (m/s) | 6,3 | 5,6 | 7,1 |
| Giáp sẵn | 0 | 1 | 0 |
| Vũ khí đầu | Rìu Thần | Gậy Tre | Cá Bống |
| Chiêu | Bổ Núi | Ngựa Sắt | Hoá Vàng Anh |
| Hồi chiêu | 12 s | 18 s | 14 s |

**Vũ khí riêng.** Rìu Thần, Gậy Tre và Cá Bống chỉ dành cho chủ của nó, không xuất hiện trong thẻ của nhân vật khác. Nhờ vậy ba nhân vật không trôi về cùng một bộ vũ khí. Đây là đề xuất của người viết. Hệ quả: chọn Gióng hoặc Tấm thì không nhặt được Rìu Thần.

### Chiêu

Luật chung:

- Sẵn sàng ngay đầu ván. Thời gian hồi tính từ lúc bấm.
- Chiêu dùng thanh nộ thay cho hồi theo thời gian (đổi sau khi duyệt, xem `RAGE` trong `data.js`). Sáo Trúc làm nộ đầy nhanh hơn.
- Sát thương = gốc × (1 + 0,1 × cấp nhân vật) × thưởng Trầu Cau. Nhờ vậy chiêu còn giá trị ở cuối ván.
- Bấm khi đang hồi thì không có gì xảy ra, và lần bấm đó không được giữ lại.

**Bổ Núi.** Bổ rìu theo hướng nhân vật quay. Đất nứt thành dải dài 12 m, nửa bề rộng 1,6 m. Quái trong dải chịu 90 sát thương gốc và bị hất sang hai bên. Đòn xảy ra ngay, dùng để mở đường thoát.

**Ngựa Sắt.** Cưỡi ngựa 4 giây, tốc chạy × 1,7.

- Quái thường và quái đầu đàn chạm vào không gây sát thương. Chúng bị húc 30 sát thương gốc, mỗi con tối đa một lần mỗi 0,4 giây.
- Trùm, đạn và vùng đỏ vẫn gây sát thương, giảm một nửa.
- Mỗi 0,25 giây để lại một vệt lửa bán kính 1,3 m, cháy 3 giây, gây 12 sát thương gốc mỗi 0,5 giây. Vệt lửa chồng nhau không cộng dồn lên cùng một con quái.
- Vẫn lướt được khi cưỡi.

**Hoá Vàng Anh.** Hoá chim 2,2 giây, tốc chạy × 1,35.

- Không nhận sát thương, bay qua cây, nhà và ao. Vẫn không ra khỏi rìa bản đồ.
- Vẫn hút ngọc. Vũ khí vẫn đánh.
- Khi trở lại người: lông vàng nổ ra, bán kính 4 m, 40 sát thương gốc, đẩy lùi quái. Nếu đang ở trên vật cản thì bị đẩy ra mép.

## 4. Vũ khí mới

`up[i]` theo đúng quy ước hiện tại: phần cộng thêm khi lên cấp i + 2.

| | Gậy Tre `gay` | Cá Bống `bong` | Nỏ Thần `no` | Bánh Chưng `banh` |
|---|---|---|---|---|
| Ai dùng | Gióng | Tấm | Mọi người | Mọi người |
| Cách đánh | Đâm thẳng về quái gần nhất, đẩy lùi mạnh | Cá bơi quanh người, tự lao vào cắn quái | Bắn chùm tên hình quạt, tầm 11 m | Đặt bánh dưới chân, quái lại gần thì nổ |
| Khác vũ khí cũ ở đâu | Xa và hẹp, Rìu thì gần và rộng | Tự tìm quái, không theo vòng cố định như Trống | Mạnh khi áp sát, Cung thì xa và xuyên | Thưởng cho người biết dụ quái |
| Gốc | dmg 30, cd 1,25, size 4,6, n 1 | dmg 16, cd 0,55, size 1,1, n 1 | dmg 11, cd 1,5, n 5, pierce 0 | dmg 55, cd 2,2, size 2,6, n 1 |
| Cấp 2 | dmg +12 | n +1 | n +2 | dmg +20 |
| Cấp 3 | size +0,7 | dmg +8 | dmg +5 | size +0,4 |
| Cấp 4 | n +1 | cd −0,1 | cd −0,25 | n +1 |
| Cấp 5 | dmg +18, cd −0,15 | n +1 | n +2, pierce +1 | cd −0,4 |
| Cấp 6 | size +0,8, dmg +16 | dmg +12, n +1 | dmg +8 | dmg +35, size +0,4 |
| Bảo vật | Nón Lá | Đèn Lồng | Trầu Cau | Sáo Trúc |
| Tiến hoá | **Tre Đằng Ngà**: măng tre đâm lên ở đầu gậy, nổ bán kính 2,5 m, 60% sát thương. dmg +40, size +0,8 | **Đàn Bống Vàng**: vết cắn lan bán kính 1,8 m, mỗi vết cắn hồi 0,15 máu. dmg +14, n +1 | **Nỏ Liên Châu**: mỗi lần bắn ba loạt, cách nhau 0,12 giây. dmg +6 | **Bánh Chưng Ngày Tết**: hút quái trong 5 m suốt 0,6 giây rồi mới nổ. dmg +50, size +0,6 |

Chi tiết:

- **Gậy Tre:** dải đâm có nửa bề rộng 0,9 m. Từ nhát thứ hai, mỗi nhát cách nhau 0,2 giây và đổi hướng 180° như Rìu.
- **Cá Bống:** `size` là tầm cắn, `cd` là nhịp cắn của từng con. Cá tìm quái trong 9 m quanh người chơi, mỗi con ưu tiên một mục tiêu khác nhau. Không có quái thì bơi về cạnh người chơi. Cá không bị đánh.
- **Bánh Chưng:** nổ được sau 0,4 giây, khi có quái trong 1,2 m hoặc sau 6 giây. Khi `n` lớn hơn 1, bánh rải quanh chân cách nhau 1,2 m. Tối đa 24 bánh trên bản đồ; đặt thêm thì bánh cũ nhất nổ ngay.

**Bảo vật dùng chung.** Có 10 vũ khí nhưng vẫn 6 bảo vật, nên một bảo vật có thể đi với hai vũ khí. Với cả ba nhân vật, bảo vật nào cũng còn ít nhất một vũ khí đi kèm. Thẻ bảo vật chỉ nêu những vũ khí nhân vật này dùng được.

**Tỉ lệ thẻ.** Mỗi nhân vật có 7 vũ khí chưa sở hữu lúc đầu, trước đây là 5. Trọng số thẻ vũ khí mới giảm từ 2 xuống 1,4 để tổng giữ nguyên, tránh loãng bộ đồ.

## 5. Vô tận

Hạ Chằn Tinh vẫn là thắng. Màn kết thúc khi thắng có thêm nút **Đánh tiếp**. Bấm vào thì ván chạy tiếp với nguyên cấp, vũ khí và máu, được bất tử 2 giây.

- Số quái trở lại mức đầy đủ. Hiện khi `t` ≥ 300 chỉ còn 35%.
- Máu quái tiếp tục tăng theo `hpScale`.
- Cứ 45 giây có một quái đầu đàn ngẫu nhiên. Cứ 150 giây có Đại Bàng.
- Cứ 300 giây Chằn Tinh trở lại, máu × (1 + số lần đã hạ). Mốc trùng với Đại Bàng thì chỉ có Chằn Tinh.
- Hạ Chằn Tinh trong vô tận thì rơi rương, ván không dừng.
- Khi không còn gì để nâng, mỗi cấp hoặc rương tự cộng 3% sát thương và hồi 5% máu, không mở màn chọn thẻ. Chỉ áp dụng trong vô tận.
- Ván chỉ kết thúc khi người chơi gục hoặc bỏ ván.

## 6. Màn hình và điều khiển

Luồng: Màn đầu → **Chọn nhân vật** → Trận → Kết thúc.

```
┌──────────────────────────────────────────────────────┐
│ Chọn nhân vật                                        │
│ ┌──────────────────────────────┐                     │
│ │1 [rìu]  Thạch Sanh           │                     │
│ │  Cân bằng · Bổ Núi           │      (nhân vật      │
│ ├──────────────────────────────┤       đang chọn     │
│ │2 [gậy]  Thánh Gióng     ◄    │       đứng ở        │
│ │  Trâu, chậm · Ngựa Sắt       │       sân đình)     │
│ ├──────────────────────────────┤                     │
│ │3 [cá]   Tấm                  │                     │
│ │  Nhanh, ít máu · Hoá Vàng Anh│                     │
│ └──────────────────────────────┘                     │
│ Cưỡi ngựa sắt húc quái, để lại vệt lửa. Hồi 18s      │
│ [ Vào trận ]                                         │
└──────────────────────────────────────────────────────┘
```

- Bấm thẻ hoặc phím 1/2/3 để chọn, Enter hoặc nút để vào trận. Mô hình bên phải đổi ngay. Dùng lại góc máy của màn đầu.
- Màn hình dọc: nhân vật ở trên, thẻ ở dưới.
- Lần đầu chọn sẵn Thạch Sanh. Sau đó giữ nhân vật vừa chơi cho tới khi tải lại trang.
- Màn kết thúc: **Chơi lại** giữ nhân vật cũ, thêm nút **Đổi nhân vật**.
- Chiêu: phím **F** hoặc **chuột phải**. Q/E đã dùng để xoay camera. Cảm ứng có nút **Chiêu** cạnh nút Lướt.
- HUD: thanh nộ, khi đầy thì ghi tên chiêu, nằm cạnh thanh Lướt.
- Dòng mục tiêu trong vô tận: `Vô tận · Chằn Tinh trở lại sau 4:12`. Khi nó đang ở trên sân: `Hạ Chằn Tinh!`
- Thua thì ghi tên nhân vật đang chơi. Thua trong vô tận: `Trụ thêm 3:20 sau khi hạ Chằn Tinh.`

## 7. Hình và tiếng

Mọi hình vẫn dựng bằng mã trong `models.js`, viền mực như cũ, không tải tệp ngoài.

- **Gióng:** giáp sắt xám, khăn đỏ, gậy tre trên tay, vóc to hơn 10%. Ngựa sắt có mắt và bờm lửa.
- **Tấm:** yếm đỏ, áo tứ thân nâu, khăn mỏ quạ, tay không. Dạng chim vàng anh màu vàng.
- **Vũ khí:** cá bống, tên nỏ, bánh chưng xanh buộc lạt, gậy tre lúc đâm, măng tre lúc tiến hoá.
- **Biểu tượng:** 4 vũ khí mới và 3 chiêu, cùng nét với `ART` trong `hud.js`.
- **Âm thanh:** mỗi chiêu một tiếng riêng. Gậy, nỏ và cắn dùng lại các hàm tổng hợp sẵn có.

## 8. Chỗ phải sửa

| Tệp | Việc |
|---|---|
| `data.js` | `CHARACTERS`, 4 vũ khí, trường `owner` cho vũ khí riêng, mốc của vô tận |
| `sim.js` | `createGame(random, char = 'sanh')`, chiêu, 4 kiểu đánh, cá, bánh, vệt lửa, vô tận |
| `models.js`, `view.js` | Mô hình, hoạt ảnh và hiệu ứng ở mục 7 |
| `hud.js`, `index.html`, `style.css` | Màn chọn, thanh chiêu, nút mới, màn kết thúc |
| `main.js` | Phím F, chuột phải, luồng màn hình, tiếp tục ván |
| `sound.js` | Âm thanh mới |
| `check.mjs`, `package.json` | Mục 9 |
| `README.md`, `PLAN.md` | Điều khiển, bảng vũ khí, lộ trình |

Những chỗ dễ vỡ, đã thấy khi đọc mã:

- `stepShots` ghi cứng nguồn sát thương là `cung` và `phao`. Đạn cần mang theo nguồn của nó, nếu không Nỏ Thần bị tính cho Cung Vàng.
- `showEnd` tra mọi nguồn sát thương trong `WEAPONS`. Sát thương từ chiêu không có ở đó và sẽ làm vỡ màn kết thúc.
- `cardView` chỉ tìm một vũ khí cho mỗi bảo vật.
- `stepPlayer` ghi cứng tốc chạy 6,3; `hurt` chỉ tính giáp của Nón Lá.
- `kill` luôn đặt `state = 'win'` khi Chằn Tinh chết. Vô tận phải rẽ nhánh ở đây.
- `drawBoss` dừng hẳn sau hoạt ảnh Chằn Tinh chết vì `bossDying` chỉ được xoá khi bắt đầu ván mới. Phải xoá khi nó xuất hiện lại, nếu không Chằn Tinh lần hai sẽ tàng hình.
- Trời hoàng hôn bật theo `t >= 300`. Trong vô tận phải theo việc Chằn Tinh có mặt.
- `boom` chỉ phát tiếng và vẽ nổ khi nguồn là `phao`.
- Khi đang giữ chuột trái, chuột phải không tạo `pointerdown` mới. Phải nghe `mousedown` với `button === 2` và chặn menu chuột phải.

## 9. Kiểm tra

`npm run check` hiện không chạy trên Windows vì dùng cú pháp bash. `check.mjs` sẽ tự chia tiến trình bằng Node, lệnh còn lại là `node check.mjs`.

**Luật chơi**

- Vòng kiểm tra mọi vũ khí sẵn có tự bao gồm 4 vũ khí mới, thường và tiến hoá.
- Thẻ không bao giờ đưa vũ khí riêng của nhân vật khác.
- Với mỗi nhân vật, bảo vật nào cũng có vũ khí đi kèm dùng được.
- Mỗi chiêu gây sát thương, tôn trọng thời gian hồi, và kết thúc đúng lúc.
- Tấm không mất máu khi là chim, và không kẹt trong vật cản khi trở lại người.
- Hạ Chằn Tinh, đánh tiếp: ván chạy tiếp, Chằn Tinh trở lại đúng mốc, hạ lần hai không làm ván dừng.

**Cân bằng.** Bot học bấm chiêu khi bị vây, chơi 12 ván cho mỗi nhân vật. Hiện Thạch Sanh thắng 5/12. Mục tiêu: mỗi nhân vật thắng từ 4 đến 8 ván. Bot không chơi giống người, nên con số này chỉ dùng để phát hiện chênh lệch lớn.

**Trên trình duyệt.** Chơi thử cả ba nhân vật, đi hết luồng màn hình ở khổ máy tính và điện thoại dọc, không có lỗi console.

## 10. Để người làm tự quyết

Hình dáng chi tiết, màu, hạt, âm sắc, cách cá bơi, bố cục CSS chính xác, và mọi con số cân bằng miễn đạt mục tiêu ở mục 9.
