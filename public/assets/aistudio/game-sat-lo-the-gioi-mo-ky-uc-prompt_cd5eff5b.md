# Game sạt lở: thế giới mở + nhập vai ký ức nhân chứng

Dự án AI Studio: https://ai.studio/apps/2c89c3b9-b297-41aa-b15f-78197abf75f4

## Ý tưởng cốt lõi

Không dạy hậu quả sạt lở bằng đoạn chữ giảng bài. Người chơi tự đi khắp làng ở hiện tại, hỏi chuyện những người từng chứng kiến vụ sạt lở, rồi **nhập vai vào chính người đó trong đêm xảy ra sự cố**.

Vòng lặp chính:

1. **Hiện tại — đi tự do trong làng:** nhân vật A khám phá làng, nhận nhiệm vụ, gặp NPC.
2. **Hỏi chuyện:** A hỏi NPC B về vụ sạt lở. B bắt đầu kể: "Đêm đó mưa không ngớt..."
3. **Ký ức — nhập vai B:** màn hình chuyển cảnh, người chơi điều khiển B trong quá khứ, tự nhìn thấy dấu hiệu nguy hiểm và tự ra quyết định.
4. **Hậu quả:** lựa chọn của người chơi quyết định B cứu được ai, mất gì, bị thương hay thoát an toàn. Không "game over" rẻ tiền; hậu quả ở lại trong câu chuyện.
5. **Trở về hiện tại:** B nói câu chốt, người chơi nhận "Bài học ký ức", thế giới hiện tại thay đổi: NPC tin tưởng hơn, mở khu vực/nhiệm vụ mới, có thêm thông tin để ghép bức tranh toàn cảnh.
6. **Chương cuối:** một đợt mưa lớn mới sắp đến. Người chơi phải dùng tất cả bài học từ các ký ức để nhận diện dấu hiệu và sơ tán làng kịp thời. Đây là lúc kiến thức biến thành hành động.

Điểm hay nhất: nhiều nhân chứng cùng kể về **một đêm duy nhất** nhưng mỗi người thấy một mảnh khác nhau. Ghép các mảnh lại, người chơi mới hiểu toàn bộ chuyện đã xảy ra — và biết phải làm gì khi nó sắp lặp lại.

## Thế giới mở kiểu "nhỏ mà sống"

Đừng làm bản đồ khổng lồ. Một ngôi làng miền núi duy nhất, đi bộ 1–2 phút là qua hết, nhưng mọi góc đều có việc để làm:

- **Trường học / nhà văn hóa:** điểm sơ tán, nơi nhận nhiệm vụ chính.
- **Nhà dân dưới chân đồi:** nơi ở của các nhân chứng, mỗi nhà một câu chuyện.
- **Suối và cầu nhỏ:** nước đổi màu, chảy xiết là dấu hiệu cảnh báo.
- **Sườn đồi có vết nứt:** khu vực nguy hiểm, thay đổi theo tiến trình truyện.
- **Chợ nhỏ / quán tạp hóa:** mua/nhận vật phẩm khẩn cấp (đèn pin, áo mưa, túi sơ cứu).
- **Trạm y tế:** chữa thương, nghe chuyện người bị thương sau vụ sạt lở.
- **Ruộng bậc thang và đường đèo:** cảnh đẹp, đường tắt, điểm ngắm toàn làng.

Hệ thống đi kèm: bản đồ nhỏ (minimap), dấu nhiệm vụ, nhật ký nhiệm vụ, túi đồ, chu kỳ sáng/chiều/tối đơn giản, NPC đi lại theo lịch cố định, vật phẩm thu thập "Dấu hiệu nguy cơ" (vết nứt, cây nghiêng, đá rơi...) để khuyến khích khám phá.

## Các nhân chứng và bài học của họ

Mỗi ký ức dạy đúng một bài học, qua trải nghiệm chứ không qua lời giảng:

1. **Bà cụ ở nhà dưới chân đồi** — nghe tiếng đất rầm, thấy tường nứt. Bài học: *dấu hiệu từ đất và nhà ở*. Lựa chọn khó: quay lại lấy ảnh thờ/tiền tiết kiệm hay chạy ngay.
2. **Thầy giáo** — thấy vết nứt trên sườn đồi từ mấy ngày trước nhưng chưa báo ai. Bài học: *phát hiện sớm phải báo chính quyền*. Lựa chọn: tự đi kiểm tra một mình hay gọi người cùng đi.
3. **Anh lái xe / người đi đường đèo** — đá rơi, đường bị chặn trong mưa. Bài học: *không cố qua đường ngập, cầu ngập, khu vực đá rơi*. Lựa chọn: cố lái qua hay quay đầu chờ.
4. **Bé gái bên suối** — nước suối bỗng đục ngầu, chảy mạnh bất thường. Bài học: *dấu hiệu từ nước*. Lựa chọn: chạy về báo người lớn hay ở lại xem.

Chương cuối "Đêm mưa trở lại": mưa lớn, các dấu hiệu xuất hiện lần lượt đúng như trong ký ức. Người chơi phải nhận ra, báo động, dẫn dân lên điểm sơ tán, quyết định thứ tự cứu người. Kết thúc xếp hạng theo số người an toàn và thời gian phản ứng.

## Cách triển khai an toàn trên AI Studio

Đừng dán một prompt khổng lồ bắt nó làm tất cả cùng lúc — dễ vỡ game đang chạy. Làm 3 giai đoạn, kiểm thử xong giai đoạn nào mới sang giai đoạn sau. Cả 3 prompt đều dặn AI Studio giữ nguyên đồ họa, điều khiển và cơ chế sạt lở hiện có, chỉ đắp thêm lên trên.

### Prompt 1 — Thế giới mở ở hiện tại + 1 NPC mẫu

```text
Hãy nâng cấp game sạt lở hiện tại của tôi theo hướng thế giới mở nhỏ, nhưng KHÔNG viết lại từ đầu. Giữ nguyên đồ họa, phong cách, điều khiển và cơ chế sạt lở đang có. Tôi sẽ kiểm thử sau bước này nên chỉ làm đúng phạm vi dưới đây, đừng tự thêm tính năng ngoài danh sách.

BỐI CẢNH: Người chơi là nhân vật A, vừa đến một ngôi làng miền núi từng xảy ra sạt lở. Ở hiện tại, A đi tự do trong làng, gặp gỡ người dân và hỏi chuyện họ về đêm sạt lở.

YÊU CẦU:
1. Biến màn chơi hiện tại thành một bản đồ làng mở duy nhất, đi lại tự do, gồm các khu vực: trường học/nhà văn hóa (điểm sơ tán), 3-4 nhà dân dưới chân đồi, suối và cầu nhỏ, sườn đồi có vết nứt, chợ/quán tạp hóa, trạm y tế, ruộng bậc thang, đường đèo. Có va chạm để nhân vật không đi xuyên nhà/cây/đá.
2. Thêm minimap góc màn hình, dấu chấm nhiệm vụ trên đầu NPC quan trọng và mũi tên chỉ hướng tới mục tiêu hiện tại.
3. Thêm hệ thống tương tác: đến gần NPC thì hiện gợi ý phím (ưu tiên phím E nếu chưa trùng với điều khiển hiện tại), bấm để mở hộp thoại tiếng Việt, bấm tiếp để qua câu, có nút lựa chọn hội thoại khi cần.
4. Đặt sẵn 4 NPC nhân chứng trong làng (bà cụ, thầy giáo, anh lái xe, bé gái) với tên và vài câu thoại chào hỏi. Riêng bà cụ có lựa chọn hội thoại "Bà kể cho cháu nghe đêm đó được không?" — khi chọn, hiện màn hình chuyển cảnh ghi "Ký ức của bà..." rồi tạm dừng ở đó (phần nhập vai sẽ làm ở bước sau). Các NPC còn lại chỉ thoại thường.
5. Thêm nhật ký nhiệm vụ (phím J hoặc nút trên màn hình) ghi nhiệm vụ hiện tại, và lưu tiến trình bằng localStorage để tải lại trang không mất.
6. Nhiệm vụ mở đầu: "Đi quanh làng, hỏi chuyện 4 người từng chứng kiến vụ sạt lở" với bộ đếm tiến độ.
7. Đảm bảo chạy mượt: tái sử dụng mô hình/asset sẵn có, giới hạn số vật thể, không tải thêm thư viện nặng. Giao diện tiếng Việt, chữ dễ đọc.

Sau khi làm xong, hãy liệt kê ngắn gọn: đã thêm gì, phím điều khiển mới, và cách kiểm thử từng mục.
```

Kiểm thử Prompt 1: đi hết làng không kẹt/xuyên tường, nói chuyện được với 4 NPC, chọn hỏi bà cụ thì hiện chuyển cảnh ký ức, nhật ký nhiệm vụ đúng, tải lại trang vẫn giữ tiến trình.

### Prompt 2 — Hệ thống ký ức + ký ức đầu tiên trọn vẹn

```text
Tiếp tục từ phiên bản hiện tại, giữ nguyên mọi thứ đang chạy. Bây giờ triển khai hệ thống "nhập vai ký ức" và hoàn thiện ký ức đầu tiên của bà cụ. Chỉ làm đúng phạm vi này.

CƠ CHẾ KÝ ỨC:
1. Khi người chơi chọn hỏi chuyện một nhân chứng và xác nhận nghe kể, màn hình mờ dần, hiện tiêu đề "Ký ức của [tên nhân vật] — Đêm sạt lở", rồi người chơi điều khiển chính nhân vật đó trong quá khứ. Nhân vật A và bản đồ hiện tại được lưu lại nguyên trạng để quay về đúng vị trí cũ.
2. Trong ký ức, tông màu/ánh sáng khác hiện tại (tối hơn, mưa lớn, tiếng mưa/gió nếu có sẵn hệ thống âm thanh), có thanh "Nguy cơ" tăng dần theo thời gian và sự kiện.
3. Ký ức có các điểm quyết định: hiện 2-3 lựa chọn, mỗi lựa chọn dẫn tới hậu quả khác nhau ngay trong cảnh (không chỉ đổi câu thoại). Không có game over đột ngột; lựa chọn sai khiến nhân vật mất đồ, bị thương nhẹ, chậm trễ hoặc không cứu kịp ai đó, rồi câu chuyện vẫn tiếp diễn.
4. Kết thúc ký ức: chuyển cảnh về hiện tại, nhân chứng nói 1-2 câu chốt, người chơi nhận thẻ "Bài học ký ức" hiện trên màn hình và lưu vào nhật ký. NPC đó sau này đổi thoại, và một thay đổi nhỏ xuất hiện ở hiện tại (ví dụ bà cụ tặng đèn pin, hoặc mở đường tắt sau nhà bà).

KÝ ỨC CỦA BÀ CỤ (dạy dấu hiệu từ đất và nhà ở):
- Bắt đầu trong nhà vào đêm mưa lớn. Người chơi đi lại trong nhà, lần lượt phát hiện: tường nứt to dần, tiếng đất rầm từ sườn đồi, cửa sổ rung, nước bùn rỉ vào nền nhà.
- Điểm quyết định 1: ở lại thu dọn tiền/ảnh thờ (mất thời gian, nguy cơ tăng nhanh) hay chạy ngay lên nhà văn hóa.
- Điểm quyết định 2: trên đường chạy, nghe tiếng hàng xóm kêu cứu — ghé qua gọi họ cùng chạy (chậm hơn nhưng cứu được người) hay chạy thẳng.
- Cao trào: đất sạt xuống sau lưng khi nhân vật vừa tới nơi cao; dùng lại cơ chế sạt lở hiện có của game cho cảnh này. Nhà của bà bị vùi một phần.
- Câu chốt khi về hiện tại: "Đất đã lên tiếng trước cả đêm đó, cháu ạ. Chỉ là bà không chịu nghe."
- Bài học ký ức: "Tường nứt, tiếng rầm trong đất, nước bùn rỉ nền nhà là dấu hiệu sạt lở sắp xảy ra — rời nhà ngay, đừng quay lại lấy đồ."

Yêu cầu kỹ thuật: trạng thái ký ức tách riêng, không làm hỏng tiến trình hiện tại; chơi lại ký ức được từ nhật ký; giao diện tiếng Việt; giữ hiệu năng như cũ. Làm xong hãy liệt kê cách kiểm thử từng điểm quyết định.
```

Kiểm thử Prompt 2: vào/ra ký ức đúng vị trí, thử cả hai nhánh lựa chọn, hậu quả khác nhau thật, thẻ bài học lưu được, chơi lại ký ức không lỗi.

### Prompt 3 — Thêm 3 ký ức còn lại + chương cuối sơ tán

```text
Tiếp tục từ phiên bản hiện tại, giữ nguyên hệ thống ký ức đang chạy. Thêm 3 ký ức còn lại theo đúng khuôn mẫu ký ức của bà cụ, rồi thêm chương cuối. Làm lần lượt từng ký ức, dùng lại code hệ thống ký ức, không sao chép code thừa.

1. KÝ ỨC THẦY GIÁO (phát hiện sớm và báo cáo): vài ngày trước vụ sạt lở, thầy thấy vết nứt dài trên sườn đồi sau trường. Quyết định: tự leo lên kiểm tra một mình, báo trưởng thôn ngay, hay để mai tính. Hậu quả cho thấy báo sớm giúp cả làng chuẩn bị. Bài học: "Thấy vết nứt, cây nghiêng, đất sụt bất thường — báo ngay cho chính quyền địa phương."
2. KÝ ỨC ANH LÁI XE (đường ngập và đá rơi): đêm mưa, anh lái xe trên đường đèo, đá rơi chặn một phần đường, đoạn cầu phía trước ngập nước chảy xiết. Quyết định: cố lái qua, xuống xe dọn đá, hay quay đầu chờ ở nơi an toàn và gọi báo. Bài học: "Không cố qua cầu ngập, đường ngập hay khu vực đá rơi — quay đầu và báo cho người khác biết."
3. KÝ ỨC BÉ GÁI (dấu hiệu từ nước): chiều trước vụ sạt lở, bé chơi gần suối, nước bỗng đục ngầu, chảy mạnh và cuốn theo cành cây dù trời chưa mưa to tại chỗ. Quyết định: ở lại xem, chạy về báo người lớn, hay gọi bạn lại xem cùng. Bài học: "Nước suối bỗng đục, chảy xiết bất thường là dấu hiệu nguy hiểm — rời xa suối và báo người lớn ngay."
4. CHƯƠNG CUỐI "ĐÊM MƯA TRỞ LẠI" (mở khi đã đủ 4 bài học ký ức): một đợt mưa lớn mới đến làng ở hiện tại. Các dấu hiệu xuất hiện lần lượt đúng như trong ký ức (nước suối đục, vết nứt rộng ra, tiếng rầm). Người chơi phải: nhận diện dấu hiệu, chạy báo trưởng thôn/kích hoạt loa cảnh báo, dẫn dân lên điểm sơ tán theo thứ tự ưu tiên (người già, trẻ em trước), quyết định có quay lại cứu người còn kẹt hay không khi nguy cơ lên cao. Kết thúc xếp hạng 1-3 sao theo số người an toàn và tốc độ phản ứng, kèm màn hình tổng kết các bài học.
5. Sau chương cuối, làng ở trạng thái sau mưa: NPC cảm ơn người chơi, mở chế độ đi dạo tự do và chơi lại mọi ký ức.

Giữ giao diện tiếng Việt, hiệu năng ổn định, lưu tiến trình đầy đủ. Làm xong liệt kê cách kiểm thử từng ký ức và chương cuối.
```

Kiểm thử Prompt 3: đủ 4 ký ức mới mở chương cuối, chương cuối dùng đúng các dấu hiệu đã học, xếp hạng kết thúc đúng, chơi lại không mất tiến trình.

## Gợi ý tên game

- **Ký Ức Dưới Chân Đồi** — hợp nhất với cơ chế nhập vai ký ức.
- **Làng Sau Mưa** — nhẹ nhàng, đời thường.
- **Dấu Nứt** — ngắn, gợi tò mò.

## Lưu ý khi làm

- Thế giới mở chỉ là "sân khấu"; trái tim game là ký ức. Nếu AI Studio làm bản đồ quá nặng, cắt bớt khu vực chứ đừng cắt ký ức.
- Hậu quả nên buồn và thật (mất nhà, mất đồ kỷ niệm) nhưng tránh cảnh chết chóc đồ họa — game giáo dục sẽ dễ được trường học/đoàn thể chấp nhận hơn.
- Mỗi ký ức 3–5 phút là đủ. Dài hơn sẽ loãng bài học.
