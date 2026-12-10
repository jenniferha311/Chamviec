# Hướng dẫn Khai báo Data Safety & App Content trên Google Play Console — CHẠM VIỆC (v1.0.0)

Tài liệu này được đối chiếu trực tiếp từ mã nguồn thực tế của **CHẠM VIỆC** (`com.chamviec.app`, `https://chamviec2026.vercel.app/`):
- `src/utils/storage.ts` (lưu trữ cục bộ `localStorage` cho khách và bộ nhớ đệm trên thiết bị)
- `src/components/AuthContext.tsx` & `api/account.ts` (tài khoản Email/Mật khẩu **tùy chọn** qua Supabase Auth để đồng bộ hồ sơ & đăng ký giữa Web ↔ Android, kèm xóa tài khoản trực tiếp trong ứng dụng `POST /api/account?action=delete`; chế độ khách miễn phí không cần đăng nhập vẫn mở toàn bộ tính năng chính)
- `public/privacy.html`, `src/components/PrivacyPolicyView.tsx` & `public/delete-account.html` (trang Chính sách Quyền riêng tư `/privacy` và trang Xóa tài khoản `/delete-account`)
- `src/components/EnterpriseExperienceView.tsx` & `src/server/persistentHandlers.ts` (`POST /api/enterprise/register`)
- `src/components/Admission2026Center.tsx` & `src/server/persistentHandlers.ts` (`POST /api/eie/register-english-account`)
- `src/components/ChamAiChatbot.tsx`, `api/cham-ai-stream.ts` & `src/server/chamAiService.ts` (`POST /api/cham-ai/stream`, `@google/genai`)
- `src/components/VideoStoriesView.tsx` (nhúng video qua `youtube-nocookie.com`)
- `package.json`, `capacitor.config.json` & `android/` (ứng dụng Android native bọc bằng **Capacitor 7**, không tích hợp SDK quảng cáo, không tích hợp SDK phân tích/theo dõi, chỉ dùng quyền `INTERNET`, `usesCleartextTraffic="false"`)

> **Lưu ý trước khi gửi xét duyệt:** Thông tin nhà phát triển **Kaio Works (phối hợp cùng Nhóm dự án CHẠM VIỆC)** và email hỗ trợ **`jenniferha311@gmail.com`** đã được điền đồng bộ trong `public/privacy.html`, `public/delete-account.html` và `src/components/PrivacyPolicyView.tsx`. Hãy đảm bảo đã deploy bản mới nhất lên cả `https://chamviec2026.vercel.app/privacy` và `https://chamviec2026.vercel.app/delete-account` trước khi bấm gửi xét duyệt trên Play Console.

---

## PHẦN 1: DATA SAFETY (AN TOÀN DỮ LIỆU) — ĐIỀN TỪNG MỤC

### 1.1. Tổng quan thu thập & bảo mật (Data collection and security)

| Câu hỏi trên Play Console | Lựa chọn chính xác | Giải thích dựa trên mã nguồn |
| :--- | :--- | :--- |
| **Does your app collect or share any of the required user data types?** | **Yes** | Ứng dụng hỗ trợ tạo tài khoản Email/Mật khẩu **tùy chọn** (Supabase Auth) để đồng bộ hồ sơ hướng nghiệp & lịch sử RIASEC, có 2 biểu mẫu đăng ký tự nguyện (`POST /api/enterprise/register`, `POST /api/eie/register-english-account`), và hộp thoại **CHẠM AI** gửi câu hỏi + ngữ cảnh học tập lên máy chủ để gọi Google Gemini API. |
| **Is all of the user data collected by your app encrypted in transit?** | **Yes** | Toàn bộ kết nối sử dụng HTTPS/TLS (`https://chamviec2026.vercel.app`, Supabase HTTPS, Google Gemini API HTTPS, `usesCleartextTraffic="false"`). |
| **Which of the following methods of account creation does your app support?** | **Username, password, and other authentication** *(Tên người dùng, mật khẩu và thông tin xác thực khác)* | Người dùng có thể **tùy chọn** đăng ký/đăng nhập bằng Email & Mật khẩu (Supabase Auth) để đồng bộ hồ sơ và phiếu đăng ký giữa Web ↔ Android. Không bắt buộc đăng nhập để trải nghiệm toàn bộ tính năng chính ở chế độ khách. |
| **Do you provide a way for users to request that their account and associated data are deleted?** | **Yes** — điền **Delete account URL**: `https://chamviec2026.vercel.app/delete-account` | Đáp ứng đầy đủ chính sách *Google Play Account Deletion* ở **cả 2 kênh**: (1) **Xóa ngay trong ứng dụng** (mở Tài khoản → **Xóa tài khoản** → xác nhận 2 bước gọi `POST /api/account?action=delete`, xóa vĩnh viễn tài khoản Supabase Auth + toàn bộ hồ sơ/RIASEC/đăng ký liên quan + xóa cache cục bộ); (2) **Trang web công khai không cần cài lại app** tại `https://chamviec2026.vercel.app/delete-account` (hướng dẫn tự xóa trong app hoặc gửi yêu cầu qua email `jenniferha311@gmail.com`, xử lý trong vòng 7 ngày làm việc, không giữ lại dữ liệu cá nhân). |
| **Independent security review** | **No** *(bỏ qua / không đánh dấu)* | Không cần nếu chưa có chứng nhận MASA. |

---

### 1.2. Các loại dữ liệu cần khai báo (Data types)

> **Lưu ý quy tắc của Google Play Data Safety:**
> - Khi người dùng sử dụng **chế độ khách (không đăng nhập)**, dữ liệu chỉ lưu cục bộ trong `localStorage` trên thiết bị (`cham_viec_student_profile_v2`, `cham_viec_riasec_answers`, `cham_viec_lang`, `cham_lab_quality`, `cham_viec_ai_reports`) **KHÔNG** bị tính là "collected" vì không rời khỏi thiết bị; `POST /api/test-attempts` ở chế độ khách cũng chỉ tính điểm tức thời và không ghi vào cơ sở dữ liệu (`persistentHandlers.ts` dòng 95–126).
> - Khi người dùng **tùy chọn đăng ký/đăng nhập**, hệ thống tạo `User ID` (UUID của Supabase Auth) và đồng bộ hồ sơ hướng nghiệp, kết quả khảo sát RIASEC, cùng các phiếu đăng ký Enterprise/EIE lên Supabase (`api/account.ts`, `persistentHandlers.ts`).
> - Theo định nghĩa của Google Play, việc chuyển tiếp prompt cho **Google Gemini API** để xử lý sinh câu trả lời dưới vai trò **Service Provider** (nhà cung cấp hạ tầng xử lý theo ủy quyền của ứng dụng, không bán hay dùng cho quảng cáo) **không** được tính là "Shared with third parties", nhưng vẫn cần công bố rõ ràng trong Chính sách Quyền riêng tư (đã có sẵn trong `public/privacy.html`).

Hãy đánh dấu **CHỈ** các mục sau trong bảng **Data types**:

#### Nhóm 1: **Personal info** (Thông tin cá nhân)
| Mục con | Chọn? | Collected / Shared | Processed ephemerally? | Required or Optional? | Purpose (Mục đích) | Nguồn trong mã nguồn |
| :--- | :---: | :--- | :---: | :--- | :--- | :--- |
| **Name** | **Có** | **Collected** *(không Shared)* | **No** *(lưu khi đăng ký)* | **Users can choose** (Optional) | **App functionality** | `studentName`, `guardianName` trong `EnterpriseExperienceView.tsx`; `fullName` trong `Admission2026Center.tsx` (EIE). |
| **Email address** | **Có** | **Collected** *(không Shared)* | **No** | **Users can choose** (Optional) | **App functionality, Account management** | Email đăng ký/đăng nhập tùy chọn qua Supabase Auth (`AuthContext.tsx`, `api/account.ts`); `studentEmail` (`EnterpriseExperienceView.tsx`); `contactEmail` (`Admission2026Center.tsx`). |
| **User IDs** *(Mã người dùng)* | **Có** | **Collected** *(không Shared)* | **No** | **Users can choose** (Optional — chế độ khách vẫn khả dụng) | **App functionality, Account management** | Supabase Auth UUID (`user.id`) gắn với hồ sơ đồng bộ (`profiles`), lịch sử khảo sát (`survey_attempts`), phiếu đăng ký (`enterprise_registrations`, `eie_registrations`) trong `api/account.ts` và `persistentHandlers.ts`. |
| **Phone number** | **Có** | **Collected** *(không Shared)* | **No** | **Users can choose** (Optional) | **App functionality** | `studentPhone`, `guardianPhone` trong `EnterpriseExperienceView.tsx`. |
| **Other info** | **Có** | **Collected** *(không Shared)* | **No** | **Users can choose** (Optional) | **App functionality** | `schoolName`, `grade`, `isInternationalStudent`, `specialRequests` (`EnterpriseExperienceView.tsx`); `gradeLevel` (`Admission2026Center.tsx`); hồ sơ sở thích/môn học/RIASEC khi người dùng chọn đăng nhập đồng bộ (`profiles` trong `api/account.ts`). |
| Address / Race / Political / Sexual orientation | **Không** | — | — | — | — | Không thu thập. |

#### Nhóm 2: **Messages** hoặc **App activity** (cho tính năng hỏi đáp CHẠM AI)
| Mục con | Chọn? | Collected / Shared | Processed ephemerally? | Required or Optional? | Purpose (Mục đích) | Nguồn trong mã nguồn |
| :--- | :---: | :--- | :---: | :--- | :--- | :--- |
| **Messages → Other in-app messages** *(hoặc App activity → Other user-generated content)* | **Có** | **Collected** *(không Shared)* | **Yes** *(xử lý tức thời, máy chủ CHẠM VIỆC không lưu lịch sử chat vào DB)* | **Users can choose** (Optional) | **App functionality** | `ChamAiChatbot.tsx` gửi `message`, `chatHistory` (tối đa 10 lượt gần nhất) và ngữ cảnh học tập không định danh tới `/api/cham-ai/stream` để gọi Google Gemini API. |

> **Lưu ý chọn 1 trong 2 cho CHẠM AI:** Với chatbot AI, Play Console chấp nhận khai báo ở **Messages → Other in-app messages** (hoặc **App activity → Other user-generated content**), đánh dấu **Collected = Yes**, **Processed ephemerally = Yes**, **Optional = Yes**, **Purpose = App functionality**. Không cần đánh dấu cả hai nếu không trùng chức năng; khuyến nghị chọn **Messages → Other in-app messages** vì phản ánh sát nhất tin nhắn chat với trợ lý AI.

#### Các nhóm KHÔNG thu thập (Để trống / KHÔNG chọn):
- **Location** (Approximate / Precise): **KHÔNG** (không xin quyền vị trí, không đọc GPS/IP để định vị).
- **Financial info** (User payment info, Purchase history, Credit score...): **KHÔNG** (không có cổng thanh toán trực tuyến, `paymentGatewayStatus: 'NOT_CONFIGURED'`, không có IAP; chi phí tham quan doanh nghiệp nếu có là hoạt động ngoại khóa trực tiếp bên ngoài ứng dụng).
- **Health and fitness**: **KHÔNG**.
- **Photos and videos / Audio / Files and docs / Calendar / Contacts**: **KHÔNG**.
- **Web browsing**: **KHÔNG**.
- **App info and performance** (Crash logs, Diagnostics): **KHÔNG** (không cài Crashlytics, Sentry hay SDK telemetry).
- **Device or other IDs**: **KHÔNG** (không dùng Advertising ID, không gắn Google Analytics / Firebase Analytics / Meta SDK).

---

## PHẦN 2: CÁC KHAI BÁO APP CONTENT BẮT BUỘC KHÁC

### 2.1. Privacy Policy & Delete Account URL (Chính sách quyền riêng tư & Xóa tài khoản)
- **Privacy Policy URL điền vào Play Console:** `https://chamviec2026.vercel.app/privacy`
  - Trang HTML tĩnh độc lập (`public/privacy.html` qua rewrite `/privacy -> /privacy.html` trong `vercel.json`), zero `<script>`, song ngữ Việt/Anh, cập nhật đầy đủ về tài khoản tùy chọn Supabase Auth và liên kết tới trang xóa tài khoản.
- **Delete Account URL điền vào mục Data Safety → Account deletion:** `https://chamviec2026.vercel.app/delete-account`
  - Trang HTML tĩnh độc lập (`public/delete-account.html` qua rewrite `/delete-account -> /delete-account.html` trong `vercel.json`), zero `<script>`, song ngữ Việt/Anh, hướng dẫn cả cách tự xóa tức thời trong ứng dụng và gửi yêu cầu qua `jenniferha311@gmail.com`, nêu rõ danh sách dữ liệu bị xóa vĩnh viễn và cam kết không lưu giữ dữ liệu cá nhân.

### 2.2. App Access (Quyền truy cập ứng dụng cho đội ngũ kiểm duyệt)
- Chọn: **All functionality in my app is available without any access restrictions** *(Toàn bộ tính năng chính đều truy cập được ngay mà không cần đăng nhập; tạo tài khoản Email/Mật khẩu là hoàn toàn tùy chọn để đồng bộ hồ sơ & phiếu đăng ký giữa Web và Android)*.
- Nếu cần để lại ghi chú cho reviewer (hoặc nếu Play Console hỏi về tài khoản tùy chọn):
  > *All core features of CHẠM VIỆC (24-question RIASEC assessment, 200+ careers, 11 simulation tasks & 3D labs, 17 career stories, 16,756 university admission cutoffs across 129 universities nationwide, 2026 Admissions Center, and CHẠM AI) are immediately accessible in guest mode with zero login wall. Optional Email/Password sign-up/sign-in (Supabase Auth) is provided solely for users who wish to sync their career profile and registrations across Web and Android, and includes instant in-app permanent account deletion as well as web deletion at https://chamviec2026.vercel.app/delete-account. Enterprise Experience programs listed in the app are real-world, offline in-person educational site visits organized outside the app (not digital goods or in-app purchases).*

### 2.3. Ads (Quảng cáo)
- **Does your app contain ads?** → **No, my app does not contain ads.**
- Lý do: Không tích hợp AdMob, LevelPlay hay bất kỳ mạng quảng cáo nào; không đặt banner/video quảng cáo trong web app.

### 2.4. Content Rating (Đánh giá độ tuổi — IARC Questionnaire)
- **Email nhận chứng nhận IARC:** `jenniferha311@gmail.com`
- **Category trong bảng hỏi IARC:** **Reference, News, or Educational** *(Ứng dụng giáo dục / tham khảo)*.
- **Câu trả lời đề xuất theo thực tế ứng dụng:**
  - Violence / Fear / Sexuality / Simulated Gambling / Controlled Substances / Crude Humor / Profanity: **No** (tất cả).
  - Does the app allow users to interact or exchange content with other users (user-to-user chat, forums, social sharing)? → **No** *(chỉ có chatbot AI 1-1 với học sinh, không có diễn đàn công khai hay nhắn tin giữa người dùng với nhau)*.
  - Does the app share user's current physical location with other users? → **No**.
  - Does the app allow users to purchase digital goods? → **No**.
  - Is the app a web browser or search engine? → **No** *(là ứng dụng hướng nghiệp chuyên biệt chạy trong Android WebView native bằng Capacitor 7, chỉ kết nối API tới backend `https://chamviec2026.vercel.app`)*.
- **Kết quả dự kiến:** **PEGI 3 / ESRB Everyone (E) / IARC 3+**.

### 2.5. Target Audience and Content (Đối tượng mục tiêu)
- **Target age groups:** Chọn **13–15**, **16–17**, và **18 and over** *(hoặc chỉ **16–17** và **18 and over** nếu muốn tối giản rủi ro xét duyệt độ tuổi)*.
- **TUYỆT ĐỐI KHÔNG chọn** các nhóm **Under 5**, **6–8**, hoặc **9–12**!
  - Lý do: CHẠM VIỆC phục vụ học sinh THPT lớp 10–12 (15–18 tuổi) chọn ngành đại học & nghề nghiệp. Việc chọn nhóm dưới 13 tuổi sẽ kích hoạt chính sách *Google Play Families Policy* không phù hợp với sản phẩm.
- **Could your store listing unintentionally appeal to children?** → **No** *(giao diện hướng nghiệp & tuyển sinh đại học thiết kế chững chạc dành cho học sinh THPT / thanh thiếu niên, không dùng nhân vật hoạt hình trẻ nhỏ)*.

### 2.6. News Apps / COVID-19 / Health Apps / Government Apps / Financial Features
| Mục khai báo | Lựa chọn | Lưu ý tuân thủ |
| :--- | :--- | :--- |
| **News apps** | **No** | Dải "Tin Tuyển Sinh 2026" là thông tin tổng hợp quy chế & lịch tuyển sinh giáo dục, không phải báo chí/tin tức tổng hợp. |
| **Health apps** | **No** | Thông tin nghề Bác sĩ/Điều dưỡng/Dược sĩ chỉ nhằm mục đích hướng nghiệp giáo dục, không chẩn đoán hay tư vấn y tế. |
| **Government apps** | **No** | Ứng dụng độc lập, không đại diện cho Bộ GD&ĐT hay cơ quan nhà nước; luôn gắn liên kết nguồn chính thức để học sinh đối chiếu. |
| **Financial features** | **My app doesn't provide any financial features** | Không cho vay, ví điện tử hay thanh toán trong app. Ghi chú về `ticketPriceVND` ở tab Trải nghiệm doanh nghiệp đã ghi rõ là chương trình tham quan trực tiếp ngoài đời thực tổ chức bên ngoài ứng dụng. |

### 2.7. AI-Generated Content Policy (Chính sách nội dung do AI tạo)
- **Does your app use generative AI to create content for users?** → **Yes** (tính năng **CHẠM AI** sử dụng Google Gemini API).
- **Biện pháp tuân thủ đã tích hợp sẵn trong ứng dụng (`src/components/ChamAiChatbot.tsx`):**
  1. **Thông báo minh bạch (AI Disclaimer):** Banner rõ ràng ngay đầu khung chat CHẠM AI (song ngữ VI/EN) nhắc người dùng nội dung được tạo tự động bởi AI chỉ mang tính tham khảo hướng nghiệp và cần đối chiếu nguồn tuyển sinh chính thức.
  2. **Cơ chế báo cáo trong ứng dụng (In-app Reporting):** Mọi phản hồi của CHẠM AI đều có nút **"Báo cáo" / "Report"** mở hộp chọn lý do (`Thông tin không chính xác`, `Nội dung không phù hợp`, `Không an toàn cho học sinh`, `Khác` + ghi chú tùy chọn), lưu báo cáo (`cham_viec_ai_reports`), hiển thị xác nhận đã tiếp nhận và cho phép ẩn/hiện nội dung đã báo cáo.
  3. **Kiểm soát ngữ cảnh an toàn (System Prompt Guardrails):** `src/server/chamAiService.ts` giới hạn vai trò CHẠM AI trong tư vấn hướng nghiệp trung thực, phù hợp lứa tuổi học sinh THPT, không bịa đặt điểm chuẩn và khuyến cáo không nhập dữ liệu nhạy cảm.

---

## PHẦN 3: LƯU Ý VỀ DỊCH VỤ BÊN THỨ BA & QUYỀN ANDROID

1. **YouTube Embedded Videos (`VideoStoriesView.tsx`):**
   - Nhúng qua tên miền tăng cường riêng tư `https://www.youtube-nocookie.com/embed/...` và có nút mở trực tiếp sang YouTube khi cần.
   - Đã được công bố trong `public/privacy.html` (khi người dùng bấm phát video, YouTube/Google có thể xử lý dữ liệu kết nối theo Chính sách quyền riêng tư của Google).
2. **Quyền Android trong `android/app/src/main/AndroidManifest.xml` (Capacitor 7):**
   - Chỉ khai báo quyền tối thiểu `android.permission.INTERNET` và khóa `android:usesCleartextTraffic="false"` (chỉ cho phép HTTPS) — không xin quyền Camera, Micro, Vị trí, Bộ nhớ hay Danh bạ.
   - Các liên kết bên ngoài (website trường đại học, YouTube) được mở an toàn qua `@capacitor/browser` (Chrome Custom Tabs) và giao diện chính chạy trong WebView cục bộ (`https://localhost`) không có thanh địa chỉ trình duyệt.
   - Giúp quá trình kiểm duyệt tự động của Google Play nhanh chóng và không phát sinh cảnh báo quyền nhạy cảm.
