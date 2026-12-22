# Thạch Sanh: Diệt Chằn Tinh

Game sinh tồn 3D góc nhìn thứ 3, kiểu Vampire Survivors, làm bằng three.js.

**Chơi ngay:** https://useracc224.github.io/thachsanh/

Chạy trên máy:

```bash
npm install
npm run dev
```

Mở http://localhost:5190.

- **Cốt truyện:** sáu nhân vật, mỗi người một truyện bốn hồi, tổng cộng 24 màn trên sáu vùng đất. Xong hồi trước mới mở hồi sau.
- **Sinh tồn:** trụ 5 phút rồi hạ Chằn Tinh.
- Sáu nhân vật: Thạch Sanh, Thánh Gióng, Tấm, Sơn Tinh, Lạc Long Quân, Mai An Tiêm. Mỗi người có vũ khí và chiêu riêng.
- Điều khiển: WASD chạy, chuột xoay camera, Space lướt, F hoặc chuột phải ra chiêu khi đầy nộ, 1/2/3 chọn thẻ, P tạm dừng, M tắt tiếng.
- Ở chế độ sinh tồn, hạ Chằn Tinh xong có thể đánh tiếp vô tận. Kỷ lục và số sao từng hồi lưu trong trình duyệt.
- `npm run build`: tạo bản phát hành trong `dist/`.
- `npm run check`: kiểm tra luật chơi, rồi cho bot chơi thử mọi hồi truyện và chế độ sinh tồn, mất khoảng một đến hai phút. Chạy từng phần: `node check.mjs rules`, `bosses`, `story`, `survival`.
- Mỗi lần đẩy lên `main`, GitHub Actions kiểm tra luật chơi rồi tự đưa bản mới lên trang trên.
- Thiết kế và lộ trình: [PLAN.md](PLAN.md). Số liệu cân bằng: [data.js](data.js). Lời truyện và từng màn: [story.js](story.js).
