export type SceneShot = 'room' | 'close' | 'calendar' | 'wide' | 'hidden';
export type SlideVisual =
  | 'cover'
  | 'problem'
  | 'roles'
  | 'scope'
  | 'journey'
  | 'demo'
  | 'architecture'
  | 'data'
  | 'race'
  | 'constraint'
  | 'atomic'
  | 'security'
  | 'quality'
  | 'closing'
  | 'technical';

export interface Point {
  title: string;
  text: string;
}

export interface CodeReference {
  path: string;
  symbol: string;
}

export interface Slide {
  id: string;
  chapter: string;
  title: string;
  lead: string;
  visual: SlideVisual;
  shot: SceneShot;
  points: readonly Point[];
  note: string;
  seconds: number;
  references: readonly CodeReference[];
  appendix?: string;
  code?: string;
}

const bookings: CodeReference = {
  path: 'apps/api/src/modules/bookings/bookings.service.ts',
  symbol: 'BookingsService',
};
const integrity: CodeReference = {
  path: 'apps/api/prisma/migrations/20261125135230_enforce_room_booking_integrity/migration.sql',
  symbol: 'bookings_confirmed_no_overlap_excl',
};
const auth: CodeReference = {
  path: 'apps/api/src/modules/auth/session.service.ts',
  symbol: 'SessionService',
};
const tests: CodeReference = {
  path: 'apps/api/test/bookings.integration.spec.ts',
  symbol: 'booking writes and queries',
};

export const mainSlides: readonly Slide[] = [
  {
    id: 'mo-dau',
    chapter: 'Calendo',
    title: 'Giới thiệu Calendo',
    lead: 'Calendo là ứng dụng đặt phòng họp nội bộ, gồm tìm phòng, xem lịch và quản lý lịch đặt.',
    visual: 'cover',
    shot: 'room',
    points: [],
    seconds: 30,
    note: 'Calendo là ứng dụng đặt phòng họp dùng trong nội bộ một công ty. Trong bài này, mình sẽ giới thiệu cách người dùng tìm và đặt phòng, sau đó giải thích cách ứng dụng xử lý dữ liệu, phân quyền và các yêu cầu đặt trùng giờ.',
    references: [{ path: 'docs/BRD.md', symbol: 'Purpose' }],
  },
  {
    id: 'bai-toan',
    chapter: 'Bài toán',
    title: 'Tìm phòng cho một cuộc họp',
    lead: 'Người tổ chức cần tìm phòng đủ chỗ, có thiết bị phù hợp và còn trống vào giờ muốn họp.',
    visual: 'problem',
    shot: 'close',
    points: [
      {
        title: 'Sức chứa và thiết bị',
        text: 'Đủ chỗ, đúng vị trí và có thiết bị cần dùng.',
      },
      {
        title: 'Thời gian còn trống',
        text: 'Xem lịch theo ngày hoặc tuần để chọn thời gian.',
      },
      {
        title: 'Các lịch đã đặt',
        text: 'Biết ai đã đặt phòng và vào khung giờ nào.',
      },
    ],
    seconds: 45,
    note: 'Ví dụ, một nhóm cần phòng cho tám người, có bảng viết, từ 9 đến 10 giờ. Người tổ chức cần xem thông tin phòng, lịch đã đặt và người đặt trước đó. Calendo cung cấp các thông tin này để họ chọn phòng mà không phải hỏi riêng từng người.',
    references: [
      { path: 'docs/BRD.md', symbol: 'Room discovery and availability' },
    ],
  },
  {
    id: 'nguoi-dung',
    chapter: 'Sản phẩm',
    title: 'Người dùng và quyền hạn',
    lead: 'Ứng dụng có hai vai trò: thành viên và quản trị viên.',
    visual: 'roles',
    shot: 'hidden',
    points: [
      {
        title: 'Thành viên',
        text: 'Tìm phòng, đặt lịch, sửa hoặc hủy lịch sắp tới của mình.',
      },
      {
        title: 'Quản trị viên',
        text: 'Có các quyền của thành viên, đồng thời quản lý người dùng, phòng và lịch sắp tới của mọi người.',
      },
    ],
    seconds: 40,
    note: 'Thành viên có thể tìm phòng, tạo lịch và quản lý lịch sắp tới của mình. Quản trị viên có thêm quyền tạo tài khoản, quản lý phòng và xử lý lịch sắp tới của mọi người. Tài khoản do quản trị viên tạo; phiên bản này chưa có tự đăng ký. Các quyền này đều được kiểm tra ở backend.',
    references: [
      {
        path: 'apps/api/src/modules/auth/roles.guard.ts',
        symbol: 'RolesGuard',
      },
      bookings,
    ],
    appendix: 'quyen-va-csrf',
  },
  {
    id: 'pham-vi',
    chapter: 'Sản phẩm',
    title: 'Phạm vi phiên bản hiện tại',
    lead: 'Phiên bản này phục vụ một công ty và xác nhận lịch ngay khi thông tin hợp lệ, không cần phê duyệt.',
    visual: 'scope',
    shot: 'hidden',
    points: [
      {
        title: 'Chức năng hiện có',
        text: 'Tìm phòng, xem lịch ngày hoặc tuần, đặt và quản lý lịch, quản trị tài khoản và phòng.',
      },
      {
        title: 'Chưa triển khai',
        text: 'Lịch lặp, email nhắc họp, đồng bộ lịch ngoài và quy trình phê duyệt.',
      },
    ],
    seconds: 35,
    note: 'Phiên bản hiện tại có tìm phòng, xem lịch theo ngày hoặc tuần, đặt, sửa và hủy lịch, cùng các chức năng quản trị tài khoản và phòng. Lịch lặp, email nhắc họp, đồng bộ lịch ngoài và phê duyệt chưa được triển khai. Phạm vi sử dụng hiện tại là một công ty.',
    references: [{ path: 'docs/BRD.md', symbol: 'Later phases' }],
  },
  {
    id: 'hanh-trinh',
    chapter: 'Trải nghiệm',
    title: 'Các bước đặt phòng',
    lead: 'Người dùng lọc phòng theo nhu cầu, xem lịch rồi điền thông tin cuộc họp để xác nhận.',
    visual: 'journey',
    shot: 'calendar',
    points: [
      {
        title: 'Tìm phòng phù hợp',
        text: 'Lọc theo tầng, sức chứa, tiện ích và thời gian cần dùng.',
      },
      {
        title: 'Kiểm tra lịch phòng',
        text: 'Xem các cuộc họp đã có để chọn khung giờ còn trống.',
      },
      {
        title: 'Xác nhận đặt phòng',
        text: 'Lịch vừa tạo xuất hiện trên lịch phòng và trong danh sách cá nhân.',
      },
    ],
    seconds: 40,
    note: 'Với cuộc họp tám người có bảng viết, mình chọn các bộ lọc tương ứng rồi mở lịch của một phòng phù hợp. Tiếp theo, mình chọn giờ, điền thông tin cuộc họp và xác nhận. Khi đặt thành công, lịch mới xuất hiện trên lịch phòng và trong danh sách cá nhân. Ứng dụng cũng tải lại kết quả tìm phòng để cập nhật tình trạng còn trống.',
    references: [
      {
        path: 'apps/web/src/features/bookings/booking-queries.ts',
        symbol: 'refreshBookingViews',
      },
    ],
  },
  {
    id: 'trai-nghiem',
    chapter: 'Trải nghiệm',
    title: 'Demo đặt và hủy lịch',
    lead: 'Ví dụ gồm đặt một lịch, thử giờ bị trùng, đặt giờ nối tiếp và hủy lịch đã tạo.',
    visual: 'demo',
    shot: 'hidden',
    points: [],
    seconds: 100,
    note: 'Mình đặt phòng từ 9 đến 10 giờ, rồi thử đặt thêm từ 9 giờ 30 đến 10 giờ 30. Yêu cầu thứ hai bị từ chối vì trùng giờ. Chọn từ 10 đến 11 giờ thì đặt được vì lịch trước đã kết thúc. Sau khi hủy lịch đầu, mình có thể đặt lại vào giờ đó. Mục Mô phỏng minh họa các thao tác này; mục Ứng dụng thật mở Calendo đang chạy để demo trực tiếp.',
    references: [bookings, tests],
  },
  {
    id: 'kien-truc',
    chapter: 'Kỹ thuật',
    title: 'Kiến trúc ứng dụng',
    lead: 'Frontend dùng Next.js, backend dùng NestJS và Prisma để truy cập PostgreSQL.',
    visual: 'architecture',
    shot: 'hidden',
    points: [
      {
        title: 'Next.js',
        text: 'Hiển thị giao diện, xử lý biểu mẫu và gọi REST API.',
      },
      {
        title: 'NestJS + Prisma',
        text: 'Xác thực, phân quyền và thực hiện các thao tác đặt lịch trong transaction.',
      },
      {
        title: 'PostgreSQL',
        text: 'Lưu dữ liệu, phiên đăng nhập và ngăn lịch trùng bằng ràng buộc dữ liệu.',
      },
    ],
    seconds: 60,
    note: 'Dự án có hai ứng dụng trong cùng monorepo: web dùng Next.js và API dùng NestJS. Khi người dùng đặt phòng, frontend gửi thông tin qua REST API. Backend kiểm tra quyền và các quy tắc đặt lịch, rồi dùng Prisma để ghi vào PostgreSQL. Khi triển khai, Caddy chuyển các đường dẫn /api sang NestJS và các trang web sang Next.js, nên trình duyệt dùng một địa chỉ chung.',
    references: [
      { path: 'deploy/Caddyfile', symbol: 'handle @api' },
      { path: 'apps/api/src/app.ts', symbol: 'configureApp' },
    ],
    appendix: 'api-va-du-lieu',
  },
  {
    id: 'du-lieu',
    chapter: 'Kỹ thuật',
    title: 'Mô hình dữ liệu',
    lead: 'Ba đối tượng chính là người dùng, phòng họp và lịch đặt.',
    visual: 'data',
    shot: 'hidden',
    points: [
      {
        title: 'Người dùng',
        text: 'Thông tin tài khoản, vai trò và trạng thái hoạt động.',
      },
      {
        title: 'Lịch đặt',
        text: 'Người tổ chức, phòng, tiêu đề cuộc họp, thời gian và trạng thái.',
      },
      {
        title: 'Phòng',
        text: 'Vị trí, sức chứa, tiện ích và trạng thái hoạt động.',
      },
    ],
    seconds: 45,
    note: 'Ba đối tượng chính là người dùng, phòng và lịch đặt. Một người có thể tạo nhiều lịch, và một phòng có thể được đặt nhiều lần ở các thời điểm khác nhau. Khi hủy, lịch chuyển sang CANCELLED thay vì bị xóa. Tương tự, vô hiệu hóa tài khoản hoặc phòng vẫn giữ các quan hệ và lịch đã có; quản trị viên sẽ xử lý riêng những lịch sắp tới nếu cần.',
    references: [
      {
        path: 'apps/api/prisma/schema.prisma',
        symbol: 'User, Room, Booking, Session',
      },
    ],
  },
  {
    id: 'dong-thoi',
    chapter: 'Xử lý đặt lịch',
    title: 'Khi hai người đặt cùng giờ',
    lead: 'Hai người có thể cùng thấy phòng trống, nhưng chỉ một yêu cầu đặt được xác nhận nếu bị trùng giờ.',
    visual: 'race',
    shot: 'hidden',
    points: [
      {
        title: 'Trước khi đặt',
        text: 'Hai người có thể xem lịch trước khi có ai đặt thành công.',
      },
      {
        title: 'Khi xử lý yêu cầu',
        text: 'Hệ thống không cho phép hai lịch trùng giờ trong cùng phòng.',
      },
      {
        title: 'Khi bị trùng giờ',
        text: 'API trả HTTP 409 để người dùng chọn phòng hoặc thời gian khác.',
      },
    ],
    seconds: 60,
    note: 'Giả sử An và Bình cùng mở lịch khi phòng còn trống, rồi gửi hai yêu cầu đặt có thời gian chồng nhau. Nếu chỉ kiểm tra phòng trống trước khi lưu, cả hai có thể cùng vượt qua bước kiểm tra. Calendo khóa phòng trong transaction và có ràng buộc chống trùng ở database. Một yêu cầu được xác nhận; yêu cầu còn lại nhận HTTP 409 để chọn lại phòng hoặc giờ.',
    references: [bookings, integrity, tests],
    appendix: 'transaction-va-khoa',
  },
  {
    id: 'chong-trung',
    chapter: 'Xử lý đặt lịch',
    title: 'Ràng buộc chống trùng lịch',
    lead: 'PostgreSQL kiểm tra để hai lịch CONFIRMED không trùng thời gian trong cùng một phòng.',
    visual: 'constraint',
    shot: 'calendar',
    points: [
      {
        title: 'Lịch nối tiếp',
        text: 'Lịch 09:00–10:00 và 10:00–11:00 được chấp nhận nhờ khoảng [bắt đầu, kết thúc).',
      },
      {
        title: 'Lịch đã hủy',
        text: 'Lịch đã hủy vẫn được lưu, nhưng không ngăn người khác đặt vào giờ đó.',
      },
    ],
    seconds: 60,
    note: 'PostgreSQL dùng GiST exclusion constraint để kiểm tra hai điều: cùng phòng và có khoảng thời gian giao nhau. Quy tắc này chỉ áp dụng cho lịch CONFIRMED. Khoảng thời gian được viết theo dạng [bắt đầu, kết thúc), nên cuộc họp sau được bắt đầu đúng lúc cuộc họp trước kết thúc. Nếu vi phạm, database từ chối thao tác và backend trả HTTP 409.',
    references: [integrity, bookings],
    appendix: 'rang-buoc',
  },
  {
    id: 'sua-va-huy',
    chapter: 'Xử lý đặt lịch',
    title: 'Cập nhật và hủy lịch',
    lead: 'Nếu đổi sang giờ đã có người đặt, thao tác bị từ chối và lịch trước đó được giữ nguyên.',
    visual: 'atomic',
    shot: 'hidden',
    points: [
      {
        title: 'Khi sửa lịch',
        text: 'Khóa lịch, kiểm tra quyền và khóa các phòng liên quan trước khi cập nhật.',
      },
      {
        title: 'Nếu giờ mới bị trùng',
        text: 'Rollback toàn bộ thao tác, giữ nguyên tiêu đề, phòng và thời gian cũ.',
      },
      {
        title: 'Khi hủy lịch',
        text: 'Chuyển sang trạng thái đã hủy, trả lại giờ trống và giữ lịch sử.',
      },
    ],
    seconds: 50,
    note: 'Ví dụ, mình đang có lịch từ 9 đến 10 giờ và muốn chuyển sang một giờ đã có người đặt. Toàn bộ thao tác sửa nằm trong cùng transaction, nên khi có xung đột, cả tiêu đề, phòng và thời gian đều được giữ nguyên. Hệ thống chỉ cho sửa hoặc hủy lịch đã xác nhận mà chưa bắt đầu. Khi chuyển phòng, cả phòng cũ và phòng mới được khóa theo thứ tự ID để giảm nguy cơ deadlock.',
    references: [bookings, tests],
    appendix: 'sua-huy-dong-thoi',
  },
  {
    id: 'bao-mat-thoi-gian',
    chapter: 'Bảo mật và thời gian',
    title: 'Phiên đăng nhập và múi giờ',
    lead: 'Backend kiểm tra phiên và quyền truy cập. Thời gian nhập và hiển thị được tính theo giờ Việt Nam.',
    visual: 'security',
    shot: 'hidden',
    points: [
      {
        title: 'Quản lý phiên đăng nhập',
        text: 'Cookie HttpOnly, session lưu trong PostgreSQL; thao tác thay đổi dữ liệu cần CSRF token.',
      },
      {
        title: 'Xử lý thời gian',
        text: 'API nhận thời gian có múi giờ, lưu theo UTC và hiển thị theo giờ Việt Nam.',
      },
    ],
    seconds: 55,
    note: 'Về đăng nhập, trình duyệt giữ cookie định danh phiên, còn dữ liệu phiên nằm trong PostgreSQL. Mỗi yêu cầu đều được kiểm tra tài khoản và phiên bản session; đổi mật khẩu sẽ làm các phiên cũ mất hiệu lực. Về thời gian, hệ thống lưu theo UTC nhưng nhập và hiển thị lịch theo Asia/Ho_Chi_Minh. Vì thế, dù máy người dùng đặt ở múi giờ khác, cuộc họp lúc 9 giờ vẫn hiện là 9 giờ Việt Nam.',
    references: [
      auth,
      {
        path: 'apps/web/src/lib/schedule-time.ts',
        symbol: 'schedule time conversion',
      },
    ],
    appendix: 'phien-dang-nhap',
  },
  {
    id: 'kiem-chung',
    chapter: 'Kiểm thử',
    title: 'Kiểm thử và triển khai',
    lead: 'Các kiểm thử bao gồm luồng sử dụng, phân quyền, đặt lịch đồng thời và xử lý múi giờ.',
    visual: 'quality',
    shot: 'hidden',
    points: [
      {
        title: 'Đã kiểm thử',
        text: 'Đăng nhập, phân quyền, đặt và quản lý lịch, xung đột đồng thời, rollback và múi giờ.',
      },
      {
        title: 'Đã có cấu hình triển khai',
        text: 'Docker Compose chạy Caddy, web, API, migration và PostgreSQL.',
      },
    ],
    seconds: 55,
    note: 'Các test không chỉ kiểm tra luồng đặt thành công. Phần backend dùng PostgreSQL riêng cho kiểm thử để xác nhận hành vi đặt trùng, khóa dữ liệu và rollback. Phần trình duyệt kiểm tra cả desktop, mobile và máy đặt múi giờ khác Việt Nam. Dự án đã có cấu hình Docker Compose để chạy web, API và PostgreSQL qua Caddy.',
    references: [
      tests,
      { path: 'apps/web/playwright.config.ts', symbol: 'timezoneId' },
      { path: 'compose.production.yaml', symbol: 'services' },
    ],
    appendix: 'kiem-thu-trien-khai',
  },
  {
    id: 'ket-thuc',
    chapter: 'Kết quả',
    title: 'Kết quả và hướng phát triển',
    lead: 'Các chức năng đặt phòng hiện có và những tính năng có thể bổ sung trong giai đoạn tiếp theo.',
    visual: 'closing',
    shot: 'wide',
    points: [
      {
        title: 'Kết quả hiện tại',
        text: 'Đã có tìm phòng, đặt và quản lý lịch, quản trị tài khoản và phòng, phân quyền và chống trùng lịch.',
      },
      {
        title: 'Hướng phát triển',
        text: 'Lịch lặp, email nhắc họp, đồng bộ lịch ngoài và quy trình phê duyệt.',
      },
    ],
    seconds: 40,
    note: 'Ứng dụng hiện đã có các chức năng tìm phòng, đặt, sửa và hủy lịch, cùng phần quản trị tài khoản và phòng. Backend kiểm tra quyền, còn PostgreSQL có ràng buộc chống trùng lịch. Trong giai đoạn tiếp theo, có thể bổ sung lịch lặp, email nhắc họp, đồng bộ với lịch ngoài và phê duyệt nếu công ty có nhu cầu. Đây là các hướng phát triển, chưa phải chức năng hiện có. Cảm ơn mọi người đã theo dõi, mình xin nhận câu hỏi và góp ý.',
    references: [{ path: 'docs/BRD.md', symbol: 'Later phases' }],
  },
];

export const appendixSlides: readonly Slide[] = [
  {
    id: 'rang-buoc',
    chapter: 'Phụ lục · PostgreSQL',
    title: 'Exclusion constraint trong PostgreSQL',
    lead: 'Ràng buộc kiểm tra cả phòng và khoảng thời gian. UNIQUE theo phòng và giờ bắt đầu chưa đủ để ngăn trùng lịch.',
    visual: 'technical',
    shot: 'hidden',
    seconds: 0,
    points: [
      {
        title: 'GiST + btree_gist',
        text: 'Kết hợp phép so sánh room_id với phép kiểm tra giao nhau của tstzrange.',
      },
      {
        title: 'Chỉ xét lịch CONFIRMED',
        text: 'Lịch CANCELLED vẫn được lưu nhưng không tham gia ràng buộc chống trùng.',
      },
      {
        title: 'Trả lỗi cho người dùng',
        text: 'Backend nhận diện lỗi PostgreSQL 23P01 và trả HTTP 409.',
      },
    ],
    code: 'EXCLUDE USING gist (\n  "room_id" WITH =,\n  tstzrange("starts_at", "ends_at", \'[)\') WITH &&\n) WHERE ("status" = \'CONFIRMED\');',
    note: 'Nếu dùng UNIQUE(room_id, starts_at), hai lịch bắt đầu lúc 9 giờ và 9 giờ 30 vẫn có thể trùng nhau mà không vi phạm UNIQUE. Exclusion constraint xử lý được cả phòng lẫn khoảng thời gian. Extension btree_gist bổ sung phép so sánh UUID trong chỉ mục GiST. Ràng buộc này được định nghĩa trong SQL migration vì Prisma schema chưa biểu diễn đầy đủ; test còn thử ghi trực tiếp vào database để kiểm tra nó hoạt động độc lập với API.',
    references: [
      integrity,
      bookings,
      {
        path: 'apps/api/test/prisma.integration.spec.ts',
        symbol: 'booking integrity',
      },
    ],
  },
  {
    id: 'transaction-va-khoa',
    chapter: 'Phụ lục · Đồng thời',
    title: 'Transaction và khóa bản ghi',
    lead: 'Luồng ghi dùng ReadCommitted, khóa các bản ghi liên quan và kiểm tra ràng buộc chống trùng.',
    visual: 'technical',
    shot: 'hidden',
    seconds: 0,
    points: [
      {
        title: 'Khóa bản ghi người dùng',
        text: 'FOR SHARE giữ vai trò, trạng thái và sessionVersion ổn định trong lúc ghi.',
      },
      {
        title: 'Khóa lịch và phòng',
        text: 'FOR NO KEY UPDATE; nếu liên quan nhiều phòng, khóa theo thứ tự ID.',
      },
      {
        title: 'Các yêu cầu phải chờ khóa',
        text: 'Các thao tác ghi cùng phòng phải chờ nhau, kể cả khi đặt vào giờ khác nhau.',
      },
    ],
    code: 'BEGIN ISOLATION LEVEL READ COMMITTED;\n-- giữ trạng thái tài khoản bằng FOR SHARE\n-- khóa booking nếu sửa hoặc hủy\n-- khóa các phòng ORDER BY id\n-- kiểm tra rồi ghi; constraint là lớp bảo vệ dữ liệu\nCOMMIT;',
    note: 'Transaction giúp các thay đổi cùng thành công hoặc cùng được hoàn tác, nhưng không tự ngăn mọi trường hợp cạnh tranh. Trong luồng hiện tại, khóa tài khoản giúp giữ thông tin phân quyền ổn định; khóa phòng giúp phối hợp với việc vô hiệu hóa phòng; constraint bảo vệ quy tắc không trùng lịch. Các phòng được khóa theo cùng thứ tự ID để giảm nguy cơ deadlock. Đổi lại, các thao tác ghi cùng phòng phải chờ nhau, nên cần đo thực tế nếu muốn tối ưu khi tải tăng.',
    references: [bookings, tests],
  },
  {
    id: 'sua-huy-dong-thoi',
    chapter: 'Phụ lục · Transaction',
    title: 'Sửa và hủy cùng một lịch',
    lead: 'Mỗi yêu cầu lấy khóa rồi đọc lại trạng thái hiện tại trước khi thay đổi lịch.',
    visual: 'technical',
    shot: 'hidden',
    seconds: 0,
    points: [
      {
        title: 'Hai yêu cầu sửa',
        text: 'Yêu cầu lấy khóa sau sẽ đọc dữ liệu mới nhất đã được lưu.',
      },
      {
        title: 'Một bên sửa, một bên hủy',
        text: 'Nếu hủy đã commit, yêu cầu sửa sau đó thấy CANCELLED và bị từ chối.',
      },
      {
        title: 'Đổi sang giờ đã có lịch',
        text: 'Rollback toàn bộ, giữ nguyên tiêu đề, phòng và thời gian trước khi sửa.',
      },
    ],
    note: 'Cả sửa và hủy đều phải lấy khóa trên cùng bản ghi lịch. Nếu hủy commit trước, yêu cầu sửa đến sau sẽ thấy lịch đã CANCELLED và không được tiếp tục. Nếu sửa commit trước, yêu cầu hủy sẽ đọc lịch mới nhất và kiểm tra lại thời gian bắt đầu. Điều quyết định là thứ tự lấy khóa và trạng thái đã commit, chứ không phải yêu cầu nào được gửi từ trình duyệt trước.',
    references: [bookings, tests],
  },
  {
    id: 'phien-dang-nhap',
    chapter: 'Phụ lục · Xác thực',
    title: 'Quản lý phiên đăng nhập',
    lead: 'Trình duyệt giữ mã định danh phiên trong cookie, còn PostgreSQL lưu dữ liệu phiên.',
    visual: 'technical',
    shot: 'hidden',
    seconds: 0,
    points: [
      {
        title: 'Khi đăng nhập',
        text: 'Xác minh mật khẩu bằng Argon2id và tạo lại mã định danh phiên.',
      },
      {
        title: 'Ở mỗi yêu cầu',
        text: 'Kiểm tra tài khoản còn ACTIVE và sessionVersion vẫn khớp.',
      },
      {
        title: 'Khi kết thúc hoặc thu hồi phiên',
        text: 'Đăng xuất hủy session; đổi mật khẩu tăng sessionVersion để các phiên cũ mất hiệu lực.',
      },
    ],
    note: 'Session được lưu phía server nên có thể kiểm tra và thu hồi quyền ở mỗi yêu cầu. Hiện tại, phiên có thời hạn cố định 8 giờ. Đăng xuất hủy session; đổi mật khẩu tăng sessionVersion, khiến các phiên mang phiên bản cũ bị từ chối. Cách này phù hợp ứng dụng nội bộ hiện tại và dùng luôn PostgreSQL, nhưng mỗi yêu cầu cần truy cập kho session. HttpOnly giúp ngăn JavaScript đọc cookie, còn CSRF token bảo vệ các thao tác thay đổi dữ liệu.',
    references: [
      auth,
      {
        path: 'apps/api/src/modules/auth/auth.service.ts',
        symbol: 'authenticate, changePassword',
      },
      {
        path: 'apps/api/src/modules/auth/session-auth.guard.ts',
        symbol: 'canActivate',
      },
    ],
  },
  {
    id: 'quyen-va-csrf',
    chapter: 'Phụ lục · Phân quyền',
    title: 'Phân quyền và kiểm tra CSRF',
    lead: 'Backend kiểm tra phiên đăng nhập, vai trò, quyền sửa từng lịch và CSRF token.',
    visual: 'technical',
    shot: 'hidden',
    seconds: 0,
    points: [
      {
        title: 'Kiểm tra quyền',
        text: 'Guard kiểm tra phiên và vai trò; service kiểm tra người dùng có quyền thay đổi lịch hay không.',
      },
      {
        title: 'Kiểm tra CSRF',
        text: 'Yêu cầu thay đổi dữ liệu phải gửi X-CSRF-Token khớp với token trong session.',
      },
      {
        title: 'Phản hồi từ API',
        text: '401: chưa xác thực; 403: không có quyền; 409: xung đột nghiệp vụ.',
      },
    ],
    note: 'Đăng nhập chỉ xác định người dùng là ai. Để sửa lịch, backend còn kiểm tra vai trò và người tổ chức: thành viên sửa lịch của mình, quản trị viên có quyền xử lý rộng hơn. Với CSRF, frontend lấy token qua GET /api/v1/auth/csrf rồi gửi token trong các yêu cầu thay đổi dữ liệu, kể cả đăng nhập. SameSite Lax là một lớp bảo vệ bổ sung, không thay thế bước kiểm tra token này.',
    references: [
      { path: 'apps/api/src/modules/auth/csrf.guard.ts', symbol: 'CsrfGuard' },
      {
        path: 'apps/api/src/modules/auth/roles.guard.ts',
        symbol: 'RolesGuard',
      },
      bookings,
    ],
  },
  {
    id: 'mui-gio',
    chapter: 'Phụ lục · Thời gian',
    title: 'Lưu và hiển thị thời gian',
    lead: 'Database lưu thời điểm theo UTC; giao diện nhập và hiển thị theo giờ Việt Nam.',
    visual: 'technical',
    shot: 'hidden',
    seconds: 0,
    points: [
      {
        title: 'Qua API và database',
        text: 'API nhận thời gian có offset, trả ISO UTC; PostgreSQL lưu bằng timestamptz.',
      },
      {
        title: 'Trên giao diện',
        text: 'Nhập và hiển thị theo Asia/Ho_Chi_Minh, kể cả khi máy dùng múi giờ khác.',
      },
      {
        title: 'Khi cuộc họp qua nửa đêm',
        text: 'Lịch xuất hiện ở cả hai ngày mà cuộc họp diễn ra.',
      },
    ],
    code: 'Hai khoảng thời gian [) giao nhau khi:\nbooking.startsAt < window.endsAt\nAND booking.endsAt > window.startsAt\n\nKết thúc lúc 10:00 không chặn lịch bắt đầu lúc 10:00.',
    note: 'Ví dụ, 9 giờ sáng ngày 4 tháng 12 tại Việt Nam chính là 2 giờ UTC cùng ngày. timestamptz biểu diễn thời điểm đó, không giữ tên múi giờ gốc. Frontend luôn chuyển dữ liệu nhập và hiển thị theo giờ Việt Nam. Khi lấy lịch trong ngày, truy vấn kiểm tra khoảng giao nhau để không bỏ sót cuộc họp bắt đầu từ tối hôm trước. E2E dùng cả múi giờ America/New_York để phát hiện lỗi phụ thuộc cài đặt máy.',
    references: [
      {
        path: 'apps/web/src/lib/schedule-time.ts',
        symbol: 'schedule time conversion',
      },
      {
        path: 'apps/api/src/modules/bookings/booking-queries.ts',
        symbol: 'confirmedBookingsDuringWindowWhere',
      },
      { path: 'apps/web/playwright.config.ts', symbol: 'timezoneId' },
    ],
  },
  {
    id: 'api-va-du-lieu',
    chapter: 'Phụ lục · Hợp đồng',
    title: 'Giao tiếp qua REST API',
    lead: 'Backend định nghĩa DTO và đặc tả OpenAPI. Frontend dùng các kiểu dữ liệu được sinh từ đặc tả này.',
    visual: 'technical',
    shot: 'hidden',
    seconds: 0,
    points: [
      {
        title: 'Đường đi của yêu cầu',
        text: 'Trình duyệt gọi /api/v1; reverse proxy chuyển yêu cầu đến NestJS.',
      },
      {
        title: 'Dữ liệu trao đổi',
        text: 'DTO có validation, phân trang và mã lỗi; tách riêng với kiểu dữ liệu của Prisma.',
      },
      {
        title: 'Sau khi thay đổi lịch',
        text: 'Yêu cầu tải lại lịch phòng, kết quả tìm phòng và danh sách lịch đặt.',
      },
    ],
    note: 'Frontend không truy cập database trực tiếp và cũng không dùng Prisma types làm kiểu dữ liệu API. Backend định nghĩa DTO, kiểm tra dữ liệu đầu vào và cung cấp đặc tả OpenAPI để sinh kiểu cho frontend. Sau thao tác đặt, sửa hoặc hủy, TanStack Query đánh dấu các dữ liệu liên quan cần tải lại. Đây là cập nhật sau thao tác trên trình duyệt đó; hiện chưa có WebSocket để đồng bộ ngay sang các trình duyệt khác.',
    references: [
      { path: 'apps/api/src/app.ts', symbol: 'SwaggerModule' },
      {
        path: 'apps/web/scripts/generate-api-types.mjs',
        symbol: 'OpenAPI generation',
      },
      {
        path: 'apps/web/src/features/bookings/booking-queries.ts',
        symbol: 'refreshBookingViews',
      },
      { path: 'deploy/Caddyfile', symbol: 'reverse_proxy' },
    ],
  },
  {
    id: 'kiem-thu-trien-khai',
    chapter: 'Phụ lục · Kiểm chứng',
    title: 'Cách tổ chức kiểm thử',
    lead: 'Kiểm thử tích hợp dùng PostgreSQL riêng. E2E kiểm tra các thao tác trên trình duyệt.',
    visual: 'technical',
    shot: 'hidden',
    seconds: 0,
    points: [
      {
        title: 'Kiểm thử tích hợp',
        text: 'Chạy migration trên database riêng, kiểm tra ghi đồng thời và rollback.',
      },
      {
        title: 'Kiểm thử E2E',
        text: 'Thử đăng nhập, đặt, sửa, hủy, phân quyền, giao diện mobile và múi giờ khác Việt Nam.',
      },
      {
        title: 'Chuẩn bị vận hành',
        text: 'Đã có Compose và tác vụ migration; cần hoàn thiện kiểm tra phát hành và diễn tập khôi phục.',
      },
    ],
    note: 'Mock database không thực thi constraint hay khóa của PostgreSQL, nên không đủ để chứng minh khả năng chống trùng. Các test tích hợp dùng database riêng và kiểm tra cả phản hồi API lẫn dữ liệu sau cùng. E2E kiểm tra luồng sử dụng trên trình duyệt. Những kết quả này xác nhận chức năng trong các tình huống đã thử; muốn biết hệ thống chịu được bao nhiêu người dùng thì cần đo tải riêng. Phần vận hành còn cần hoàn thiện quy trình phát hành và khôi phục.',
    references: [
      tests,
      {
        path: 'apps/api/test/support/migrated-test-database.ts',
        symbol: 'isolated migration fixture',
      },
      { path: 'compose.production.yaml', symbol: 'services' },
      { path: 'docs/PLAN.md', symbol: 'Phase 6' },
    ],
  },
];

export const allSlides = [...mainSlides, ...appendixSlides];
export const defaultSlide = mainSlides[0]!;

export function findSlide(id: string): Slide | undefined {
  return allSlides.find((slide) => slide.id === id);
}

export function slideHref(id: string): string {
  return `/#${id}`;
}
