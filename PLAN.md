# Thạch Sanh: Diệt Chằn Tinh

Game sinh tồn kiểu Vampire Survivors, 3D, camera góc nhìn thứ 3, chạy trên trình duyệt bằng three.js.
Tham khảo cơ chế và cảm giác từ clip Horde Bowl 3D. Chủ đề, nhân vật, bản đồ và hình ảnh làm riêng, không dùng lại tài sản của game đó.

## 1. Trải nghiệm cần đạt

- Người chơi chỉ lo **di chuyển và lướt**. Vũ khí tự đánh.
- 30 giây đầu thấy hơi yếu, đến phút 4 thì quét sạch màn hình.
- Mỗi ván 5 phút cộng trận boss. Thua là muốn bấm chơi lại ngay.
- Hình ảnh tươi, viền mực đậm như tranh Đông Hồ, nhìn một giây là hiểu chỗ nào nguy hiểm.

## 2. Vòng lặp chơi

Né quái → vũ khí tự hạ quái → nhặt ngọc kinh nghiệm → lên cấp, chọn 1 trong 3 thẻ → mạnh hơn → quái đông hơn → 5:00 Chằn Tinh xuất hiện → hạ nó là thắng.

## 3. Điều khiển

| Hành động | Bàn phím và chuột | Cảm ứng |
|---|---|---|
| Di chuyển (theo hướng camera) | WASD hoặc phím mũi tên | Kéo nửa trái màn hình |
| Xoay camera | Chuột, hoặc Q / E | Kéo nửa phải màn hình |
| Lướt, bất tử trong lúc lướt | Space | Nút Lướt |
| Chọn thẻ / đổi thẻ | 1 2 3 / R | Chạm |
| Tạm dừng / tắt tiếng | P hoặc Esc / M | Nút góc phải |

## 4. Vũ khí

Tối đa 4 vũ khí và 4 bảo vật mỗi ván, nên mỗi ván là một lối chơi khác nhau. Vũ khí tối đa cấp 6. Đạt cấp 6 và có đúng bảo vật đi kèm thì thẻ **tiến hoá** xuất hiện.

| Vũ khí | Cách đánh | Bảo vật đi kèm | Tiến hoá |
|---|---|---|---|
| Rìu Thần (có sẵn) | Quét vòng cung quanh người | Trầu Cau | Rìu Phá Núi: xoay trọn vòng, nứt đất |
| Cung Vàng | Tên bay thẳng, xuyên quái | Dép Cỏ | Mưa Tên Vàng: xuyên tất cả |
| Đàn Thần | Sóng âm toả tròn, đẩy lùi | Sáo Trúc | Khúc Lui Binh: làm chậm và hồi máu |
| Trống Đồng | Mặt trống bay quanh người | Nón Lá | Trống Đông Sơn: thêm vòng ngoài |
| Pháo Thăng Thiên | Bắn cầu vồng, nổ vùng | Bùa Ngũ Sắc | Pháo Hoa Hội: nổ chùm |
| Lưỡi Tầm Sét | Sét đánh quái ngẫu nhiên | Đèn Lồng | Thiên Lôi: sét lan |

Bảo vật: Trầu Cau (sát thương), Dép Cỏ (tốc chạy), Sáo Trúc (hồi chiêu), Nón Lá (máu, giáp, hồi phục), Bùa Ngũ Sắc (tầm đánh), Đèn Lồng (tầm hút, kinh nghiệm).

## 5. Quái và nhịp trận

| Từ | Xuất hiện | Vai trò |
|---|---|---|
| 0:00 | Quỷ Lùn | Đông, yếu |
| 0:35 | Ma Trơi | Nhanh, bay lượn |
| 1:15 | Cua Đá | Chậm, trâu máu |
| 2:00 | Cóc Độc | Đứng xa phun độc |
| 0:45, 1:45, 3:15, 4:15 | Quái đầu đàn | Rơi rương: chọn thẻ miễn phí |
| 2:30 | Đại Bàng | Trùm nhỏ, lao theo vạch đỏ báo trước |
| 5:00 | Chằn Tinh | Lao húc, dậm đất, phun lửa. Dưới nửa máu thì nổi điên |

Số quái cùng lúc tăng dần, trần 260 con. Quái bị bỏ xa được đưa về vòng ngoài tầm nhìn để áp lực không tụt.
Rơi đồ: ngọc kinh nghiệm, Niêu Cơm (hồi máu), Ngọc Hút (hút toàn bộ ngọc trên bản đồ).

## 6. Bản đồ

Thung lũng tròn bán kính 60 m: sân đình lát mặt trống đồng ở giữa, đường đá, cổng làng, cây đa và miếu, nhà tranh, ao sen, bụi tre, đống rơm. Rìa là ruộng bậc thang, phía xa là núi đá vôi. Boss xuất hiện thì trời chuyển sang hoàng hôn đỏ.

## 7. Kỹ thuật

- three.js 0.170 và Vite. Không dùng thư viện nào khác ngoài phông chữ Nunito, không tải mô hình ngoài: mọi hình khối dựng bằng mã.
- **Logic tách khỏi hình ảnh.** `sim.js` không biết gì về three.js, nên chạy được trong Node để kiểm tra và cân bằng bằng bot.
- Mỗi loại quái là một `InstancedMesh`, hoạt ảnh tay chân nằm trong vertex shader. 260 quái chỉ tốn vài draw call.
- Viền mực: vẽ lại khối ở mặt sau, phồng theo pháp tuyến đã làm mượt.
- Số sát thương: một lưới instanced dùng atlas chữ số.
- Lưới không gian ô 3 m cho va chạm và tìm mục tiêu.
- Vật cản giữa camera và nhân vật tự mờ dạng chấm.
- Âm thanh và nhạc tổng hợp bằng WebAudio.

| Tệp | Việc |
|---|---|
| `data.js` | Toàn bộ số liệu cân bằng. Muốn chỉnh độ khó thì sửa ở đây |
| `map.js` | Địa hình, đường, vị trí vật cản |
| `sim.js` | Luật chơi |
| `models.js`, `world.js`, `view.js` | Hình khối, cảnh, đồng bộ hình với luật chơi |
| `hud.js`, `sound.js`, `main.js` | Giao diện, âm thanh, vòng lặp và điều khiển |
| `check.mjs` | Kiểm tra luật chơi và bot chơi thử nhiều ván |

## 8. Lộ trình

1. **Bản này:** một ván hoàn chỉnh từ đầu đến boss, đủ 6 vũ khí, 6 bảo vật, 6 tiến hoá.
2. **Giữ chân người chơi:** tiền vàng, nâng cấp vĩnh viễn giữa các ván, kỷ lục.
3. **Nội dung:** nhân vật thứ hai (Thánh Gióng), bản đồ hang Chằn Tinh, chế độ vô tận, thêm độ khó.
4. **Phát hành:** bảng xếp hạng, tay cầm, tối ưu cho điện thoại yếu.
