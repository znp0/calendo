# Calendo — Bài thuyết trình

Chạy `pnpm dev` từ thư mục gốc để mở cả bài thuyết trình và Calendo; bài chiếu ở <http://localhost:3002>. Dùng `pnpm dev:presentation` nếu chỉ cần soạn bài hoặc chạy mô phỏng. Phím mũi tên, Page Up/Down, Space và Home/End chuyển slide; `M` mở mục lục, `F` đổi toàn màn hình. Chuyển cảnh mặc định bật và tôn trọng cài đặt giảm chuyển động của thiết bị. In PDF bằng lệnh in của trình duyệt, không có nút in trên bài chiếu.

Nhấn `P` trên bài chiếu để mở cửa sổ người trình bày (`/presenter`): script và điều khiển đồng bộ theo slide, cùng liên kết ôn tập ở `/study`. Có thể mở `/presenter` trực tiếp rồi chọn “Mở bài chiếu”. Chỉ chia sẻ cửa sổ bài chiếu; giữ script trên màn hình riêng hoặc dùng để chuẩn bị trước nếu đang phản chiếu toàn bộ màn hình. Không có script hay liên kết ôn tập trong giao diện khán giả.

Demo mô phỏng chạy độc lập. Để nhúng ứng dụng thật, chạy Calendo ở <http://localhost:3000> trên cùng hostname; thay địa chỉ bằng `NEXT_PUBLIC_CALENDO_URL` trong `.env.local` của app này và khởi động lại. Đăng nhập bằng tài khoản demo đã chuẩn bị. Có nút mở tab riêng nếu trình duyệt hoặc máy chủ không cho nhúng. Chế độ ứng dụng thật thao tác dữ liệu thật của địa chỉ đã cấu hình.

Kiểm tra: `pnpm --filter @calendo/presentation lint`, `check-types`, `test`, `build`, `test:e2e`. Browser tests tự chạy app trên cổng 3102; không cần database. Đặt `PRESENTATION_REAL_DEMO=1` để chạy thêm bài kiểm tra với app thật; bài này cần `CALENDO_DEMO_EMAIL`, `CALENDO_DEMO_PASSWORD` và một Calendo dùng database kiểm thử riêng có phòng đang hoạt động. Nó tạo và hủy một lịch có tiêu đề riêng, không tự tạo tài khoản.
