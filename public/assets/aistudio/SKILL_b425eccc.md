---
name: character-controller
description: Skill chuyên biệt hướng dẫn lập trình hệ thống điều khiển nhân vật 3D mượt mà (bàn phím WASD/mũi tên, chuẩn hóa đi chéo, chạy nhanh, leo dốc, va chạm trượt tường tách trục, giảm chấn, chống kẹt phím và điều khiển cảm ứng).
---

# Skill: Điều Khiển Nhân Vật 3D (Character Controller)

Tài liệu tập trung **riêng vào điều khiển nhân vật** — dùng chung được cho mọi game 3D (góc nhìn thứ nhất, góc nhìn thứ ba, thành phố hoặc địa hình đồi núi / sạt lở).

---

## 1. Quản lý Input an toàn (không bao giờ kẹt phím)

- Lưu phím đang giữ trong `Set<string>` hoặc object cờ boolean (`keys.w`, `keys.a`, `keys.s`, `keys.d`, `keys.shift`, `keys.space`).
- Dùng `e.code` (`KeyW`, `KeyA`, `KeyS`, `KeyD`, `ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight`, `ShiftLeft`, `Space`) để hoạt động đúng cả khi người chơi bật bộ gõ tiếng Việt (Telex/VNI) hoặc Caps Lock.
- Chặn cuộn trang trình duyệt với phím `Arrow*` và `Space` bằng `e.preventDefault()`, nhưng **bỏ qua** nếu người chơi đang gõ trong `<input>` / `<textarea>`.
- **Bắt buộc xóa sạch phím khi mất tiêu điểm**:
  ```ts
  window.addEventListener('blur', () => pressedKeys.clear());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pressedKeys.clear();
  });
  ```

---

## 2. Tính hướng di chuyển theo camera & chuẩn hóa đi chéo

1. Đọc trục nhập:
   - `moveFwd = (W || ArrowUp ? 1 : 0) - (S || ArrowDown ? 1 : 0)`
   - `moveRight = (D || ArrowRight ? 1 : 0) - (A || ArrowLeft ? 1 : 0)`
2. **Chuẩn hóa vector** để đi chéo (`W + D`) không nhanh hơn 1.41× so với đi thẳng:
   ```ts
   const len = Math.hypot(moveFwd, moveRight);
   const nFwd = len > 0 ? moveFwd / len : 0;
   const nRight = len > 0 ? moveRight / len : 0;
   ```
3. Chiếu lên mặt phẳng `XZ` theo góc `yaw` của camera (hệ tọa độ Three.js nhìn về `-Z` khi `yaw = 0`):
   ```ts
   const sinY = Math.sin(yaw);
   const cosY = Math.cos(yaw);
   const fwdX = -sinY, fwdZ = -cosY;
   const rightX = cosY, rightZ = -sinY;

   const dirX = fwdX * nFwd + rightX * nRight;
   const dirZ = fwdZ * nFwd + rightZ * nRight;
   ```

---

## 3. Tốc độ, gia tốc mượt & ảnh hưởng địa hình

- Giới hạn `dt` an toàn: `const safeDt = Math.min(Math.max(dt, 0.0001), 0.05);`
- Dùng giảm chấn độc lập FPS (`damp`) thay vì đổi vận tốc đột ngột:
  ```ts
  export function damp(cur: number, target: number, lambda: number, dt: number): number {
    return cur + (target - cur) * (1 - Math.exp(-lambda * Math.max(0, dt)));
  }
  ```
- **Hằng số chuẩn đơn vị mét**:
  - Đi bộ: `2.4 m/s` (trong mưa/bùn: `2.0 m/s` hoặc `1.6 m/s`).
  - Chạy nhanh (`Shift`): `4.4 m/s` (~`1.83×`).
  - Leo dốc (địa hình đồi núi / sạt lở): giảm tốc theo độ dốc dương (`uphillFactor = clamp(1 - slopeAhead * 0.7, 0.45, 1.0)`), tăng nhẹ khi chạy xuống dốc nhưng không mất kiểm soát.
- **Xoay thân nhân vật (chế độ góc nhìn thứ 3)**:
  Chỉ cập nhật góc quay thân khi đang di chuyển (`len > 0.01`), nội suy góc ngắn nhất qua `atan2(sin(diff), cos(diff))` để tránh xoay vòng 360° qua mốc `±π`.

---

## 4. Va chạm trượt tường mượt (Axis-Separated Collision)

Để nhân vật **trượt êm dọc tường/vách đá** thay vì dính cứng:

1. Giải trục **X** trước (giữ nguyên `Z`): `nextX = resolveAabbAxisX(curX + dx, curZ, radius, aabbs)`.
2. Giải trục **Z** sau (dùng `nextX`): `nextZ = resolveAabbAxisZ(nextX, curZ + dz, radius, aabbs)`.
3. Đẩy khỏi vật cản hình tròn (gốc cây, đá tảng, cột đèn, NPC) với `minDist = radius + obs.r`.
4. Nếu bước đẩy tròn làm chạm vào AABB, gọi `pushOutOfObstacles(..., maxPasses = 2)` để gỡ kẹt góc.
5. Kẹp cuối cùng trong `bounds` của màn chơi.

- Bán kính người chuẩn: `PLAYER_RADIUS_M = 0.34`.

---

## 5. Bám mặt đất & Nhảy / Trượt (cho địa hình gồ ghề)

- **Bám heightmap**: Đặt `playerY = damp(playerY, getTerrainHeight(x, z) + eyeHeight, 16, safeDt)` khi đang đứng trên đất để leo bậc/dốc mượt không bị giật camera.
- **Nhảy cơ bản (tùy chọn)**:
  - Lưu `velY`, `grounded`, và **coyote time** `0.10s` (vẫn cho nhảy ngay khi vừa rời mép dốc).
  - Rơi theo trọng lực `velY -= 18 * safeDt`; khi `y <= groundY` thì `y = groundY`, `velY = 0`, `grounded = true`.
- **Chế độ bay thử map (`/fly`, tùy chọn)**: `Space` bay lên (`+1.95 m/s`), `Shift` hạ xuống (`-1.95 m/s`).

---

## 6. Trạng thái nhân vật & Hỗ trợ Mobile / Touch

- Gom các trạng thái rõ ràng để dễ điều khiển animation & âm thanh bước chân:
  `idle` → `walk` → `sprint` → `airborne` / `sliding` / `frozen` (khi mở modal hội thoại).
- Khi mở modal/pause: **khóa input di chuyển ngay** và reset vận tốc về `0` để nhân vật không tự chạy sau lưng hộp thoại.
- **Hỗ trợ màn hình cảm ứng**:
  - Nửa trái màn hình: joystick ảo xuất cặp `(moveRight, moveFwd) ∈ [-1, 1]`.
  - Nửa phải màn hình: kéo tay xoay góc nhìn `yaw`/`pitch` dùng chung bộ lọc quán tính `LookGlide`.

---

## 7. Checklist chống lỗi điều khiển

- [ ] Bật bộ gõ tiếng Việt vẫn đi `W A S D` bình thường (nhờ dùng `e.code`).
- [ ] Đi chéo `W + D` có tốc độ bằng đi thẳng `W`.
- [ ] Chuyển tab trình duyệt rồi quay lại nhân vật không tự chạy hoặc dịch chuyển xa.
- [ ] Mở menu / hội thoại nhân vật đứng yên hoàn toàn.
- [ ] Đi chéo vào tường hoặc gốc cây trượt êm, không kẹt góc.
