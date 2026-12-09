export interface StudyQuestion {
  topic: string;
  question: string;
  shortAnswer: string;
  detail: string;
  tradeoff: string;
  source: string;
  appendix: string;
}

export const questions: readonly StudyQuestion[] = [
  {
    topic: 'Đồng thời',
    question: 'Tại sao kiểm tra phòng trống rồi mới insert vẫn chưa đủ?',
    shortAnswer:
      'Hai request có thể cùng đọc trạng thái trống trước khi request nào ghi.',
    detail:
      'Đó là race condition kiểu check-then-act. Giao diện và query availability chỉ cung cấp thông tin tại thời điểm đọc. Luồng ghi hiện tại khóa phòng trong transaction và database có exclusion constraint để giữ quy tắc không chồng lịch.',
    tradeoff:
      'Khóa theo phòng dễ giải thích nhưng các lượt ghi cùng phòng phải chờ nhau. Nếu cần tăng throughput phải đo trước khi thay cơ chế.',
    source:
      'apps/api/src/modules/bookings/bookings.service.ts · create, lockRoom, write',
    appendix: 'transaction-va-khoa',
  },
  {
    topic: 'PostgreSQL',
    question: 'Vì sao không dùng UNIQUE(roomId, startsAt)?',
    shortAnswer: 'Hai lịch khác giờ bắt đầu vẫn có thể chồng lên nhau.',
    detail:
      '09:00–10:00 và 09:30–10:30 có startsAt khác nhau nhưng cùng chiếm 30 phút. Exclusion constraint kết hợp cùng room_id và tstzrange giao nhau, chỉ áp dụng cho lịch CONFIRMED.',
    tradeoff:
      'Đây là khả năng riêng của PostgreSQL; đổi database sẽ cần thiết kế lại phần bảo vệ này.',
    source:
      'apps/api/prisma/migrations/20261125135230_enforce_room_booking_integrity/migration.sql',
    appendix: 'rang-buoc',
  },
  {
    topic: 'PostgreSQL',
    question: 'GiST và btree_gist làm gì ở đây?',
    shortAnswer:
      'GiST hỗ trợ ràng buộc giao khoảng; btree_gist cung cấp operator class để so UUID cùng chỉ mục.',
    detail:
      'Constraint dùng room_id WITH = và tstzrange(...) WITH &&. btree_gist được cài bằng migration để GiST kết hợp được phép so sánh UUID với range. Prisma model không biểu đạt toàn bộ constraint nên SQL migration là phần cần giữ.',
    tradeoff:
      'Cần quyền cài extension khi khởi tạo database và kiểm thử replay migration trên môi trường triển khai.',
    source:
      'apps/api/prisma/migrations/20261125135230_enforce_room_booking_integrity/migration.sql',
    appendix: 'rang-buoc',
  },
  {
    topic: 'Múi giờ',
    question: 'Tại sao dùng khoảng [) thay vì []?',
    shortAnswer:
      'Cho phép cuộc họp sau bắt đầu đúng lúc cuộc họp trước kết thúc.',
    detail:
      '[09:00,10:00) không chứa mốc 10:00. Vì thế [10:00,11:00) không giao khoảng trước. Cần dùng cùng ngữ nghĩa trong constraint và query calendar để tránh hiển thị lịch chạm biên như một lịch đang chiếm chỗ.',
    tradeoff:
      'Chưa có thời gian đệm dọn phòng. Nếu sản phẩm cần buffer thì quy tắc chiếm chỗ phải thay đổi rõ ràng.',
    source:
      'apps/api/src/modules/bookings/booking-queries.ts · confirmedBookingsDuringWindowWhere',
    appendix: 'mui-gio',
  },
  {
    topic: 'Transaction',
    question: 'Transaction bảo vệ điều gì khi sửa lịch?',
    shortAnswer: 'Mọi thay đổi cùng commit hoặc cùng rollback.',
    detail:
      'Service lấy khóa booking, kiểm tra quyền và trạng thái, khóa phòng rồi update trong một transaction. Nếu lịch mới xung đột, câu lệnh lỗi và toàn bộ transaction rollback; tiêu đề, phòng và thời gian cũ vẫn giữ nguyên.',
    tradeoff:
      'Atomicity không có nghĩa tự động xử lý mọi race condition; vẫn cần xác định khóa và invariant.',
    source: 'apps/api/src/modules/bookings/bookings.service.ts · update, write',
    appendix: 'sua-huy-dong-thoi',
  },
  {
    topic: 'Transaction',
    question: 'Tại sao booking dùng ReadCommitted?',
    shortAnswer:
      'Code phối hợp mức cô lập này với khóa hàng tường minh và constraint.',
    detail:
      'Mỗi statement đọc dữ liệu đã commit; sau khi đợi lấy khóa, luồng kiểm tra dựa trên hàng đang được khóa. Tài khoản dùng FOR SHARE, booking và phòng dùng FOR NO KEY UPDATE. Không suy luận rằng ReadCommitted tự ngăn write skew hoặc phantom trong mọi bài toán.',
    tradeoff:
      'Serializable là một lựa chọn khác nhưng có thể phát sinh serialization failure và cần retry. Không nên đổi isolation chỉ vì tên nghe mạnh hơn.',
    source: 'apps/api/src/modules/bookings/bookings.service.ts · write',
    appendix: 'transaction-va-khoa',
  },
  {
    topic: 'Transaction',
    question: 'Nếu hai lịch đổi phòng ngược chiều thì sao?',
    shortAnswer: 'Code khóa cả phòng cũ và mới theo cùng thứ tự ID.',
    detail:
      'ORDER BY id trước FOR NO KEY UPDATE giúp các transaction lấy nhóm khóa phòng theo cùng thứ tự. Có integration test chuyển phòng đối hướng. Đây là biện pháp cho luồng cụ thể, không phải chứng minh rằng toàn hệ thống không bao giờ deadlock.',
    tradeoff:
      'Khi thêm luồng khóa mới, phải xem lại thứ tự khóa chung. Cần xử lý và quan sát lỗi database thay vì bỏ qua chúng.',
    source:
      'apps/api/src/modules/bookings/bookings.service.ts · lockRoom; apps/api/test/bookings.integration.spec.ts',
    appendix: 'transaction-va-khoa',
  },
  {
    topic: 'Đồng thời',
    question: 'Nếu phòng bị vô hiệu hóa đúng lúc có người đặt?',
    shortAnswer:
      'Lượt ghi booking khóa phòng và đọc trạng thái đã commit trước khi tạo.',
    detail:
      'Nếu deactivation đang giữ khóa, request đặt chờ; khi lấy được khóa sẽ kiểm tra lại status. Nếu phòng đã INACTIVE thì từ chối. Lịch có sẵn được giữ lại; vô hiệu hóa không tự hủy lịch.',
    tradeoff:
      'Nếu muốn tự hủy lịch tương lai khi đóng phòng, đó là thay đổi nghiệp vụ cần thiết kế riêng.',
    source:
      'apps/api/src/modules/bookings/bookings.service.ts · lockRoom, ensureActiveRoom; apps/api/test/bookings.integration.spec.ts',
    appendix: 'transaction-va-khoa',
  },
  {
    topic: 'Đồng thời',
    question: 'Nếu một request sửa và một request hủy cùng lịch?',
    shortAnswer: 'Cả hai khóa cùng booking trước khi quyết định thay đổi.',
    detail:
      'Nếu hủy commit trước, lượt sửa sau đọc CANCELLED và bị từ chối. Nếu sửa commit trước, lượt hủy sau đọc trạng thái mới nhất và kiểm tra lại thời gian. Bản ghi đã hủy không bị một lượt sửa cũ biến trở lại thành CONFIRMED.',
    tradeoff:
      'Thứ tự nhận request từ browser không đảm bảo thứ tự commit; giải thích bằng thứ tự lấy khóa và trạng thái đã commit.',
    source:
      'apps/api/test/bookings.integration.spec.ts · edit races with cancellation',
    appendix: 'sua-huy-dong-thoi',
  },
  {
    topic: 'API',
    question: 'Lỗi PostgreSQL thành HTTP 409 như thế nào?',
    shortAnswer: 'Service nhận diện SQLSTATE 23P01 và trả BOOKING_CONFLICT.',
    detail:
      'Phiên bản Prisma/driver hiện tại bọc lỗi adapter trong PrismaClientKnownRequestError P2039. Code kiểm tra cause.originalCode là 23P01 rồi tạo ConflictException. Các lỗi không thuộc nhánh này tiếp tục được ném để xử lý chung.',
    tradeoff:
      'Cấu trúc lỗi adapter có thể thay đổi khi nâng version; integration test bảo vệ phép ánh xạ này.',
    source:
      'apps/api/src/modules/bookings/bookings.service.ts · write catch block',
    appendix: 'rang-buoc',
  },
  {
    topic: 'Xác thực',
    question: 'Tại sao dùng session thay vì JWT?',
    shortAnswer:
      'Session phía server phù hợp ứng dụng nội bộ một origin và nhu cầu thu hồi quyền.',
    detail:
      'Browser có cookie định danh, dữ liệu phiên nằm trong PostgreSQL. Guard kiểm tra tài khoản và sessionVersion mỗi request. Không cần thêm Redis ở phạm vi hiện tại. JWT không tự cung cấp thu hồi tức thì khi tài khoản bị vô hiệu hóa.',
    tradeoff:
      'Session cần kho lưu dùng chung và truy cập server; JWT có thể phù hợp hệ thống khác nếu thiết kế đủ expiry, rotation và revocation.',
    source:
      'apps/api/src/modules/auth/session.service.ts; apps/api/src/modules/auth/session-auth.guard.ts',
    appendix: 'phien-dang-nhap',
  },
  {
    topic: 'Xác thực',
    question: 'Đổi mật khẩu ảnh hưởng các thiết bị khác ra sao?',
    shortAnswer:
      'Tăng sessionVersion khiến các session có phiên bản cũ không vượt qua guard.',
    detail:
      'AuthService xác minh mật khẩu hiện tại, tạo hash mới và update có điều kiện theo thông tin đã xác minh. Sau thay đổi, các request dùng sessionVersion cũ bị từ chối. Không cần lần lượt tìm và xóa mọi session trong store để vô hiệu hóa quyền của chúng.',
    tradeoff:
      'Bản ghi session cũ có thể còn đến khi hết hạn, nhưng không còn đủ điều kiện xác thực.',
    source: 'apps/api/src/modules/auth/auth.service.ts · changePassword',
    appendix: 'phien-dang-nhap',
  },
  {
    topic: 'Bảo mật',
    question: 'Cookie HttpOnly và SameSite có thay CSRF token không?',
    shortAnswer:
      'Không; hệ thống vẫn yêu cầu X-CSRF-Token cho request thay đổi.',
    detail:
      'HttpOnly ngăn JavaScript đọc cookie qua document.cookie, không ngăn browser gửi cookie. SameSite Lax giảm một số request cross-site. CsrfGuard so sánh header với token trong session; token được lấy từ /api/v1/auth/csrf. Không mô tả HttpOnly là giải pháp chống toàn bộ XSS.',
    tradeoff:
      'Token cần được quản lý lại khi regenerate session. XSS vẫn có thể thực hiện thao tác thay người dùng trong origin bị xâm nhập.',
    source:
      'apps/api/src/modules/auth/csrf.guard.ts; apps/api/src/modules/auth/session.service.ts',
    appendix: 'quyen-va-csrf',
  },
  {
    topic: 'Phân quyền',
    question: 'Ẩn nút sửa có ngăn sửa lịch của người khác không?',
    shortAnswer: 'Không; quyền phải được kiểm tra trong backend.',
    detail:
      'Guard kiểm tra phiên và vai trò cho endpoint. BookingsService.lockBooking kiểm tra organizerId hoặc vai trò ADMIN trước khi thay đổi. Khi ghi, tài khoản được đọc lại và khóa để giữ vai trò/trạng thái ổn định trong transaction.',
    tradeoff:
      'Giữ cả kiểm tra UI và backend để trải nghiệm rõ ràng và dữ liệu an toàn; không coi UI là ranh giới tin cậy.',
    source:
      'apps/api/src/modules/bookings/bookings.service.ts · lockBooking, write',
    appendix: 'quyen-va-csrf',
  },
  {
    topic: 'Dữ liệu',
    question: 'Tại sao hủy hoặc vô hiệu hóa mà không xóa?',
    shortAnswer: 'Để giữ lịch sử và quan hệ người dùng, phòng, lịch đặt.',
    detail:
      'Hủy đổi booking sang CANCELLED; constraint không tính lịch này là chiếm giờ. User và Room có trạng thái ACTIVE/INACTIVE. Foreign key giữ quan hệ, các lịch đã tồn tại không tự biến mất khi phòng hoặc người dùng ngừng hoạt động.',
    tradeoff:
      'Giữ lịch sử không đồng nghĩa có audit log đầy đủ mọi phiên bản thay đổi. Chính sách retention dữ liệu còn là yêu cầu riêng.',
    source:
      'apps/api/prisma/schema.prisma; apps/api/src/modules/bookings/bookings.service.ts · cancel',
    appendix: 'sua-huy-dong-thoi',
  },
  {
    topic: 'Múi giờ',
    question: 'timestamptz có giữ nguyên timezone nhập vào không?',
    shortAnswer: 'Không; nó biểu diễn thời điểm, không giữ tên timezone gốc.',
    detail:
      'API nhận timestamp có offset để xác định thời điểm, lưu bằng timestamptz và trả ISO UTC. Frontend format và chuyển dữ liệu form theo Asia/Ho_Chi_Minh. Máy ở Mỹ hay Việt Nam phải nhìn cùng giờ làm việc của công ty.',
    tradeoff:
      'Ứng dụng dùng nội bộ trong một công ty và thống nhất giờ Việt Nam. Cần kiểm thử cả khi trình duyệt dùng múi giờ khác để bảo đảm lịch luôn hiển thị đúng giờ làm việc của công ty.',
    source: 'apps/api/prisma/schema.prisma; apps/web/src/lib/schedule-time.ts',
    appendix: 'mui-gio',
  },
  {
    topic: 'Múi giờ',
    question: 'Lịch qua nửa đêm được query thế nào?',
    shortAnswer:
      'Dùng giao khoảng: bắt đầu trước cuối cửa sổ và kết thúc sau đầu cửa sổ.',
    detail:
      'Nếu chỉ lấy booking.startsAt nằm trong ngày thì sẽ mất lịch bắt đầu hôm trước nhưng vẫn kéo dài sang hôm sau. Query chung dùng startsAt < end và endsAt > start, chỉ lấy CONFIRMED, phù hợp khoảng [).',
    tradeoff:
      'Calendar API giới hạn độ dài khoảng truy vấn để không trả dữ liệu không giới hạn.',
    source:
      'apps/api/src/modules/bookings/booking-queries.ts; apps/api/src/modules/rooms/rooms.service.ts',
    appendix: 'mui-gio',
  },
  {
    topic: 'Frontend',
    question: 'Sau khi đặt lịch, mọi browser có tự cập nhật ngay không?',
    shortAnswer:
      'Browser thực hiện thao tác sẽ invalidate các query liên quan; chưa có đồng bộ realtime.',
    detail:
      'refreshBookingViews yêu cầu đọc lại lịch phòng, kết quả tìm phòng và danh sách booking. Browser khác có thể giữ một bản dữ liệu cũ cho đến khi query được đọc lại. Backend vẫn bảo vệ lúc ghi, nên stale UI không cho phép ghi lịch trùng.',
    tradeoff:
      'Có thể thêm polling hoặc push/WebSocket khi có yêu cầu realtime; cần cân đối tải và độ phức tạp.',
    source: 'apps/web/src/features/bookings/booking-queries.ts',
    appendix: 'api-va-du-lieu',
  },
  {
    topic: 'API',
    question: 'Vì sao tách DTO khỏi Prisma types?',
    shortAnswer:
      'Hợp đồng HTTP không nên phụ thuộc trực tiếp cấu trúc lưu trữ.',
    detail:
      'DTO định nghĩa validation và Swagger, có thể ẩn passwordHash, sessionVersion hoặc trường nội bộ khỏi response phù hợp. Frontend dùng kiểu sinh từ OpenAPI thay vì import Prisma từ backend. Kiểu TypeScript không thay thế validation runtime.',
    tradeoff:
      'Có thêm lớp ánh xạ và cần kiểm tra generated types không lệch API.',
    source:
      'apps/api/src/modules/bookings/dto/booking.dto.ts; apps/web/scripts/generate-api-types.mjs',
    appendix: 'api-va-du-lieu',
  },
  {
    topic: 'Kiểm thử',
    question: 'Vì sao mock database không đủ cho chống trùng?',
    shortAnswer:
      'Mock không thực thi GiST constraint, locking hoặc isolation của PostgreSQL.',
    detail:
      'Integration tests chạy migration vào môi trường riêng rồi gửi request đồng thời hoặc ghi trực tiếp để kiểm chứng invariant. Unit test phù hợp logic thuần; E2E phù hợp luồng browser. Mỗi lớp kiểm thử chứng minh một loại hành vi.',
    tradeoff:
      'Test database thật chậm và cần môi trường cô lập, nhưng đổi lại kiểm chứng đúng nơi chịu trách nhiệm.',
    source:
      'apps/api/test/prisma.integration.spec.ts; apps/api/test/bookings.integration.spec.ts',
    appendix: 'kiem-thu-trien-khai',
  },
  {
    topic: 'Kiểm thử',
    question: 'Làm sao biết test concurrent write thực sự có ý nghĩa?',
    shortAnswer:
      'Kiểm tra số lượt thành công, phản hồi xung đột và trạng thái cuối trong database.',
    detail:
      'Test hai request chồng lịch đồng thời không chỉ kiểm tra một exception. Cần xác nhận một booking hợp lệ, request còn lại bị từ chối và không có dữ liệu thừa. Các test bổ sung giữ transaction mở để tạo cạnh tranh với deactivation hoặc edit.',
    tradeoff:
      'Không dùng arbitrary sleep để suy ra thứ tự chắc chắn; ưu tiên đồng bộ bằng kết nối/khóa và assertion trạng thái.',
    source:
      'apps/api/test/bookings.integration.spec.ts · simultaneous overlapping requests',
    appendix: 'kiem-thu-trien-khai',
  },
  {
    topic: 'Hiệu năng',
    question: 'Index hiện tại giúp gì, và giới hạn mở rộng ở đâu?',
    shortAnswer:
      'Index hỗ trợ lọc phòng và lịch; chưa có load test để kết luận công suất.',
    detail:
      'Schema có các index theo room/status/start, organizer/status/start, status/start và GIN cho amenities. Exclusion constraint có index phục vụ invariant. Khóa phòng và connection pool có thể thành điểm nghẽn nếu tải cao; cần đo query và lock wait thực tế.',
    tradeoff:
      'Index tăng chi phí ghi và lưu trữ. Chỉ thêm hoặc đổi index dựa vào query plan và dữ liệu đại diện.',
    source:
      'apps/api/prisma/schema.prisma; apps/api/src/modules/bookings/bookings.service.ts',
    appendix: 'kiem-thu-trien-khai',
  },
  {
    topic: 'Triển khai',
    question: 'Compose khởi động các thành phần ra sao?',
    shortAnswer:
      'PostgreSQL sẵn sàng, migration chạy, sau đó API/web được truy cập qua Caddy.',
    detail:
      'Compose có job migration, health check, persistent volume và reverse proxy. Caddy chuyển /api đến API, các route khác đến web, giữ một origin cho browser. Chỉ cổng reverse proxy được công khai trong cấu hình production.',
    tradeoff:
      'Một server vẫn là một điểm lỗi. Backup/restore, quan sát vận hành và release gate phải hoàn thiện, không chỉ build image thành công.',
    source: 'compose.production.yaml; deploy/Caddyfile; docs/PLAN.md · Phase 6',
    appendix: 'kiem-thu-trien-khai',
  },
  {
    topic: 'Giới hạn',
    question: 'Nếu bổ sung lịch họp lặp thì cần xử lý những gì?',
    shortAnswer:
      'Đây là thay đổi mô hình và invariant, chưa phải tính năng hiện có.',
    detail:
      'Lịch lặp cần quyết định cách tạo từng lần họp, giới hạn chuỗi, xử lý xung đột và sửa hoặc hủy một lần hay cả chuỗi. Mỗi lần họp vẫn phải tuân thủ quy tắc chống trùng phòng và phân quyền hiện có.',
    tradeoff:
      'Giữ phạm vi nội bộ hiện tại giúp hoàn thiện quy tắc cơ bản trước. Đề xuất mở rộng phải bắt đầu từ yêu cầu sản phẩm và bằng chứng sử dụng.',
    source: 'docs/BRD.md · Later phases',
    appendix: 'api-va-du-lieu',
  },
];
