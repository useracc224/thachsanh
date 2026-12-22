# Thạch Sanh: Diệt Chằn Tinh

Game sinh tồn kiểu Vampire Survivors, 3D, camera góc nhìn thứ 3, chạy trên trình duyệt bằng three.js.
Tham khảo cơ chế và cảm giác từ clip Horde Bowl 3D. Chủ đề, nhân vật, bản đồ và hình ảnh làm riêng, không dùng lại tài sản của game đó.

## 1. Trải nghiệm cần đạt

- Người chơi chỉ lo **di chuyển và lướt**. Vũ khí tự đánh.
- 30 giây đầu thấy hơi yếu, đến phút 4 thì quét sạch màn hình.
- Một hồi truyện khoảng 2 đến 4 phút, một ván sinh tồn 5 phút cộng trận trùm. Thua là muốn bấm chơi lại ngay.
- Hình ảnh tươi, viền mực đậm như tranh Đông Hồ, nhìn một giây là hiểu chỗ nào nguy hiểm.

## 2. Vòng lặp chơi

Né quái → vũ khí tự hạ quái → nhặt ngọc kinh nghiệm → lên cấp, chọn 1 trong 3 thẻ → mạnh hơn → quái đông hơn → trùm xuất hiện → hạ nó là thắng.

- **Cốt truyện:** xong nhiệm vụ của hồi thì trùm tới. Bốn kiểu nhiệm vụ: trụ đủ giờ, hạ đủ quái, gom đủ đồ, giữ một vật khỏi bị cắn phá.
- **Sinh tồn:** 5:00 Chằn Tinh xuất hiện.

## 3. Điều khiển

| Hành động | Bàn phím và chuột | Cảm ứng |
|---|---|---|
| Di chuyển (theo hướng camera) | WASD hoặc phím mũi tên | Kéo nửa trái màn hình |
| Xoay camera | Chuột, hoặc Q / E | Kéo nửa phải màn hình |
| Lướt, bất tử trong lúc lướt | Space | Nút Lướt |
| Chiêu của nhân vật, theo hướng đang chạy | F hoặc chuột phải | Nút Chiêu |
| Chọn thẻ / đổi thẻ | 1 2 3 / R | Chạm |
| Tạm dừng / tắt tiếng | P hoặc Esc / M | Nút góc phải |

## 4. Nhân vật và vũ khí

| Nhân vật | Lối chơi | Vũ khí riêng | Chiêu |
|---|---|---|---|
| Thạch Sanh | Cân bằng | Rìu Thần | Bổ Núi: nứt đất thành đường dài, hất quái sang hai bên |
| Thánh Gióng | Trâu, chậm | Gậy Tre | Ngựa Sắt: húc văng quái, để lại vệt lửa |
| Tấm | Nhanh, ít máu | Cá Bống | Hoá Vàng Anh: bất tử, bay qua vật cản |
| Sơn Tinh | Khống chế | Đá Núi | Dời Núi: núi mọc thành vòng rộng dần, hất và làm chậm quái |
| Lạc Long Quân | Đánh rộng | Rồng Nước | Gọi Rồng: rồng thần cuộn quanh người, vòng lượn rộng dần |
| Mai An Tiêm | Hồi máu | Dưa Hấu | Mưa Dưa: dưa khổng lồ rơi xuống đầu quái và hồi máu |

Chiêu dùng khi thanh **nộ** đầy. Nộ tăng khi hạ quái, đánh quái đầu đàn hoặc trùm, và khi bị đánh trúng. Quái càng đông thì mỗi con cho càng ít nộ, nên thanh thường đầy sau 7 đến 20 giây, tuỳ nhân vật và thời điểm. Quái chết vì chiêu không cho nộ.

Vũ khí riêng không xuất hiện trong thẻ của nhân vật khác. Các vũ khí còn lại ai cũng nhặt được.

Tối đa 4 vũ khí và 4 bảo vật mỗi ván, nên mỗi ván là một lối chơi khác nhau. Vũ khí tối đa cấp 6. Đạt cấp 6 và có đúng bảo vật đi kèm thì thẻ **tiến hoá** xuất hiện.

| Vũ khí | Cách đánh | Bảo vật đi kèm | Tiến hoá |
|---|---|---|---|
| Rìu Thần (Thạch Sanh) | Quét vòng cung quanh người | Trầu Cau | Rìu Phá Núi: xoay trọn vòng, nứt đất |
| Cung Vàng | Tên bay thẳng, xuyên quái | Dép Cỏ | Mưa Tên Vàng: xuyên tất cả |
| Đàn Thần | Sóng âm toả tròn, đẩy lùi | Sáo Trúc | Khúc Lui Binh: làm chậm và hồi máu |
| Trống Đồng | Mặt trống bay quanh người | Nón Lá | Trống Đông Sơn: thêm vòng ngoài |
| Pháo Thăng Thiên | Bắn cầu vồng, nổ vùng | Bùa Ngũ Sắc | Pháo Hoa Hội: nổ chùm |
| Lưỡi Tầm Sét | Sét đánh quái ngẫu nhiên | Đèn Lồng | Thiên Lôi: sét lan |
| Gậy Tre (Thánh Gióng) | Đâm thẳng, hất lùi mạnh | Nón Lá | Tre Đằng Ngà: măng tre đâm lên ở đầu gậy |
| Cá Bống (Tấm) | Cá tự lao vào cắn | Đèn Lồng | Đàn Bống Vàng: vết cắn lan và hồi máu |
| Đá Núi (Sơn Tinh) | Đá trồi thành hàng về phía quái | Bùa Ngũ Sắc | Tản Viên Sơn: ba hàng đá cùng lúc |
| Rồng Nước (Lạc Long Quân) | Rồng con lao ra rồi quay về | Sáo Trúc | Cửu Long: rồng toả ra mọi phía |
| Dưa Hấu (Mai An Tiêm) | Dưa lăn, nảy từ con này sang con khác | Dép Cỏ | Dưa Nổ Hạt: mỗi lần nảy thì nổ hạt |
| Nỏ Thần | Bắn chùm hình quạt, tầm gần | Trầu Cau | Nỏ Liên Châu: ba loạt liên tiếp |
| Bánh Chưng | Đặt bẫy dưới chân | Sáo Trúc | Bánh Chưng Ngày Tết: hút quái rồi nổ |

Bảo vật: Trầu Cau (sát thương), Dép Cỏ (tốc chạy), Sáo Trúc (tốc đánh, nộ), Nón Lá (máu, giáp, hồi phục), Bùa Ngũ Sắc (tầm đánh), Đèn Lồng (tầm hút, kinh nghiệm).

## 5. Cốt truyện

| Nhân vật | Hồi I | Hồi II | Hồi III | Hồi IV |
|---|---|---|---|---|
| Thạch Sanh | Miếu Chằn Tinh (Chằn Tinh) | Hang Đại Bàng (Đại Bàng) | Tiếng đàn kêu oan (Lý Thông Bọ Hung) | Quân mười tám nước (Tướng Chư Hầu) |
| Thánh Gióng | Làng Gióng góp gạo (Tướng Tiên Phong) | Ngựa sắt phun lửa (Voi Chiến Ân) | Nhổ tre đằng ngà (Tả Tướng Quân, Hữu Tướng Quân) | Ân Vương ở núi Trâu (Ân Vương) |
| Tấm | Con bống trong giếng (Thuồng Luồng) | Một đấu thóc, một đấu gạo (Gà Trống Thành Tinh) | Kẽo cà kẽo kẹt (Khung Cửi Ma) | Quả thị (Dì Ghẻ) |
| Sơn Tinh | Voi chín ngà (Voi Chín Ngà) | Gà chín cựa (Gà Chín Cựa) | Nước dâng ngập làng (Thuồng Luồng) | Thuỷ Tinh (Thuỷ Tinh) |
| Lạc Long Quân | Ngư Tinh (Ngư Tinh) | Hồ Tinh chín đuôi (Hồ Tinh Chín Đuôi) | Mộc Tinh (Mộc Tinh) | Bọc trăm trứng (Hồn Ngư Tinh, Hồn Hồ Tinh, Hồn Mộc Tinh) |
| Mai An Tiêm | Đảo hoang (Thuồng Luồng Biển) | Hạt lạ chim rơi (Chúa Chim Biển) | Bão biển (Cá Ông Nổi Giận) | Dưa đỏ về kinh (Chúa Giặc Biển) |

- Các mốc chính lấy từ truyện cổ. Một số trận là thêm vào cho đủ bốn hồi, ví dụ Gà Trống Thành Tinh, Khung Cửi Ma hay Chúa Giặc Biển.
- Hồi sau khó hơn hồi trước, nên mỗi hồi cho sẵn 1, 3, 5, 7 thẻ lúc bắt đầu.
- Sao theo máu còn lại khi thắng: từ 70% được ba sao, từ 35% được hai sao.
- Vật cần giữ mất máu khi quái chạm vào. Quái chỉ rủ nhau cắn tối đa một mức nhất định, nên lúc nào cũng cứu được nếu kịp quay lại.

Quái chỉ có trong truyện:

| Loại | Điều cần để ý |
|---|---|
| Chuột Đồng | Ăn trộm ngọc. Hạ nó thì ngọc rơi lại |
| Dơi Hang | Bay cả đàn |
| Nhện Tơ | Phun tơ làm chạy chậm |
| Gốc Cây Ma | Chết thì tách thành ba Mầm Ma |
| Lính Giặc, Xạ Thủ, Kỵ Binh | Đi theo tốp. Xạ Thủ bắn xa, Kỵ Binh lao theo vạch đỏ |
| Tôm Binh | Búng thẳng theo vạch đỏ |
| Ốc Giáp | Rụt vào vỏ thì gần như không đau |
| Sứa Điện | Phóng điện trong vòng đỏ quanh mình |

Trùm có thêm ba đòn: quạt vạch đỏ (nép vào khe), mưa vòng đỏ (chạy liên tục), gọi quân.

## 6. Quái và nhịp trận ở chế độ sinh tồn

| Từ | Xuất hiện | Vai trò |
|---|---|---|
| 0:00 | Quỷ Lùn | Đông, yếu |
| 0:35 | Ma Trơi | Nhanh, bay lượn |
| 1:00 | Lợn Rừng | Vạch đường đỏ rồi lao thẳng |
| 1:15 | Cua Đá | Chậm, trâu máu |
| 1:35 | Bọ Lửa | Chết thì nổ, làm đau cả quái lẫn người |
| 2:00 | Cóc Độc | Đứng xa phun độc |
| 2:50 | Hình Nhân Rơm | Khiên đỡ đòn phía trước, quay chậm nên vòng ra sau được |
| 3:25 | Thầy Mo | Đứng xa, hồi máu cho cả đàn |
| 0:45, 1:45, 3:15, 4:15 | Quái đầu đàn | Rơi rương: chọn thẻ miễn phí |
| 2:30 | Đại Bàng, Hồ Tinh, Gà Chín Cựa hoặc Mộc Tinh | Trùm nhỏ, chọn ngẫu nhiên. Đại Bàng lao theo vạch đỏ, Hồ Tinh toả lửa hồ ly và biến tới sau vòng đỏ |
| 5:00 | Chằn Tinh | Lao húc, dậm đất, phun lửa. Dưới nửa máu thì nổi điên |

Mỗi ván ưu tiên ngẫu nhiên một số loại quái, nên không ván nào gặp đúng một đội hình.

Hạ Chằn Tinh xong có thể đánh tiếp ở chế độ **vô tận**: cứ 45 giây một quái đầu đàn, 150 giây một trùm nhỏ, và 5 phút sau mỗi lần bị hạ thì Chằn Tinh trở lại, máu dày hơn.

Số quái cùng lúc tăng dần, trần 260 con. Quái bị bỏ xa được đưa về vòng ngoài tầm nhìn để áp lực không tụt.
Rơi đồ: ngọc kinh nghiệm, Niêu Cơm (hồi máu), Ngọc Hút (hút toàn bộ ngọc trên bản đồ).

## 7. Bản đồ

Sáu vùng đất dùng chung một thung lũng, khác nhau ở cây cỏ, màu đất, ánh sáng và vật cản: Bản Làng, Rừng Già, Hang Sâu, Đảo Hoang, Núi, Trại Giặc. Có hồi còn mưa hoặc ngập nước.

Bản Làng, cũng là nơi diễn ra chế độ sinh tồn:

Thung lũng tròn bán kính 60 m: sân đình lát mặt trống đồng ở giữa, đường đá, cổng làng, cây đa và miếu, nhà tranh, ao sen, bụi tre, đống rơm. Rìa là ruộng bậc thang, phía xa là núi đá vôi. Ánh sáng đi từ sáng sớm, trưa tới chiều vàng. Boss xuất hiện thì trời chuyển sang hoàng hôn đỏ, còn chế độ vô tận diễn ra ban đêm có đom đóm. Khoảng ba trên năm ván có một trận mưa.

## 8. Kỹ thuật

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
| `story.js` | Lời truyện, nhiệm vụ, quái và trùm của 24 hồi |
| `map.js` | Địa hình, đường, vị trí vật cản của sáu vùng đất |
| `sim.js` | Luật chơi |
| `models.js`, `bestiary.js`, `world.js`, `view.js` | Hình khối, cảnh, đồng bộ hình với luật chơi |
| `hud.js`, `sound.js`, `main.js` | Giao diện, âm thanh, vòng lặp và điều khiển |
| `check.mjs` | Kiểm tra luật chơi và bot chơi thử nhiều ván |

## 9. Lộ trình

1. **Bản này:** sáu nhân vật, 24 hồi truyện, 13 vũ khí và tiến hoá, 19 loại quái thường, 14 loại trùm, sáu vùng đất, vô tận, kỷ lục.
2. **Giữ chân người chơi:** tiền vàng, nâng cấp vĩnh viễn giữa các ván.
3. **Nội dung:** thêm truyện, chọn độ khó.
4. **Phát hành:** bảng xếp hạng, tay cầm, tối ưu cho điện thoại yếu.
