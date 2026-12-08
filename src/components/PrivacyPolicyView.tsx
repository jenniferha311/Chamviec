import React from 'react';
import {
  ShieldCheck,
  HardDrive,
  ClipboardList,
  Bot,
  Globe,
  Users,
  Trash2,
  Mail,
  ArrowLeft,
  ExternalLink,
  AlertTriangle,
  Lock,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuth } from './AuthContext';

interface PrivacyPolicyViewProps {
  onBack?: () => void;
}

export const PrivacyPolicyView: React.FC<PrivacyPolicyViewProps> = ({ onBack }) => {
  const { language } = useLanguage();
  const { user, openAccountModal } = useAuth();
  const vi = language === 'vi';

  const developerName = vi
    ? 'Kaio Works (phối hợp cùng Nhóm dự án CHẠM VIỆC)'
    : 'Kaio Works (in collaboration with CHẠM VIỆC Project Team)';
  const supportEmail = 'jenniferha311@gmail.com';

  return (
    <div className="max-w-4xl mx-auto space-y-4 sm:space-y-6 pb-16 overflow-x-clip">
      {/* Header Banner */}
      <div className="cv-float-card p-5 sm:p-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="cv-btn cv-btn--tonal !min-h-[44px] !px-4 !text-[13px]"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{vi ? 'Quay lại trang chủ' : 'Back to Home'}</span>
            </button>
          ) : (
            <span />
          )}

          <a
            href="https://chamviec2026.vercel.app/privacy"
            target="_blank"
            rel="noopener noreferrer"
            className="cv-btn cv-btn--outlined !min-h-[44px] !px-4 !text-[13px]"
          >
            <span>{vi ? 'Mở bản trang tĩnh (/privacy)' : 'Open Static Page (/privacy)'}</span>
            <ExternalLink className="w-4 h-4" />
          </a>
        </div>

        <div className="space-y-2">
          <div className="cv-eyebrow">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>
              {vi
                ? 'CHẠM VIỆC - Hướng Nghiệp • Chính sách Bảo mật'
                : 'CHẠM VIỆC - Career Guidance • Privacy & Safety'}
            </span>
          </div>
          <h1 className="cv-heading text-2xl sm:text-3xl">
            {vi ? 'Chính sách Quyền riêng tư' : 'Privacy Policy'}
          </h1>
          <p className="text-sm leading-relaxed max-w-2xl text-[var(--md-sys-color-on-surface-variant)]">
            {vi
              ? 'Minh bạch về cách ứng dụng CHẠM VIỆC xử lý dữ liệu học sinh THPT: duyệt tự do ở Chế độ Khách, tài khoản Email/Mật khẩu tùy chọn (Supabase Auth), lưu trữ cục bộ, trợ lý CHẠM AI, biểu mẫu đăng ký và quyền xóa tài khoản.'
              : 'Transparent overview of how CHẠM VIỆC handles high school student data: free Guest Mode browsing, optional Email/Password accounts (Supabase Auth), on-device storage, CHẠM AI assistant, registration forms, and account deletion.'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-sm">
          <div className="cv-tonal-card p-4 space-y-1 break-words">
            <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-semibold">
              {vi ? 'Đơn vị phát triển / Tổ chức:' : 'Developer / Organization:'}
            </div>
            <div className="font-bold text-[var(--md-sys-color-ink)] break-words">{developerName}</div>
          </div>
          <div className="cv-tonal-card p-4 space-y-1 break-words">
            <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-semibold">
              {vi ? 'Email hỗ trợ & xóa dữ liệu:' : 'Support & Data Deletion Email:'}
            </div>
            <a
              href={`mailto:${supportEmail}`}
              className="inline-block font-bold text-[var(--md-sys-color-primary)] underline underline-offset-2 break-all"
            >
              {supportEmail}
            </a>
          </div>
        </div>
      </div>

      {/* Quick Highlights */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="cv-surface-card p-4 sm:p-5 space-y-1.5">
          <div className="cv-heading flex items-center gap-2 text-sm">
            <Lock className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" />
            <span>{vi ? 'Tài khoản tùy chọn — Dùng tự do ở Chế độ Khách' : 'Optional Account — Free Guest Browsing'}</span>
          </div>
          <p className="text-sm text-[var(--md-sys-color-on-surface)] leading-relaxed">
            {vi
              ? 'Học sinh có thể làm trắc nghiệm RIASEC, thử nghề 3D, tra cứu điểm chuẩn và trò chuyện với CHẠM AI mà không cần đăng nhập; hoặc tạo tài khoản Email/Mật khẩu tùy chọn để đồng bộ hồ sơ & đăng ký giữa Web và Android.'
              : 'Students can take RIASEC, try 3D labs, browse cutoffs, and chat with CHẠM AI without signing in; or optionally create an Email/Password account to sync profiles and registrations across Web and Android.'}
          </p>
        </div>

        <div className="cv-surface-card p-4 sm:p-5 space-y-1.5">
          <div className="cv-heading flex items-center gap-2 text-sm">
            <ShieldCheck className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" />
            <span>{vi ? 'Không quảng cáo • Không bán dữ liệu' : 'No Ads • No Data Selling'}</span>
          </div>
          <p className="text-sm text-[var(--md-sys-color-on-surface)] leading-relaxed">
            {vi
              ? 'Ứng dụng không gắn SDK quảng cáo bên thứ ba, không thu thập CCCD, vị trí GPS, danh bạ, camera hay micro và không bán dữ liệu học sinh.'
              : 'The app contains no third-party advertising SDKs, never collects national IDs, GPS location, contacts, camera or microphone data, and never sells user data.'}
          </p>
        </div>
      </div>

      {/* Section 1: Local Storage */}
      <section className="cv-surface-card p-5 sm:p-7 space-y-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
            <HardDrive className="w-5 h-5" />
          </div>
          <h2 className="cv-heading text-base sm:text-lg">
            {vi
              ? '1. Lưu trữ cục bộ & Tài khoản tùy chọn (Supabase Auth)'
              : '1. On-Device Storage & Optional Accounts (Supabase Auth)'}
          </h2>
        </div>
        <p className="text-sm text-[var(--md-sys-color-on-surface)] leading-relaxed">
          {vi
            ? 'Khi sử dụng ở Chế độ Khách, tiến trình khám phá được lưu cục bộ trên thiết bị (localStorage và sessionStorage). Nếu bạn tự nguyện đăng ký tài khoản Email/Mật khẩu qua Supabase Auth, hệ thống lưu thêm Email, Mã người dùng (User ID) cùng bản đồng bộ hồ sơ hướng nghiệp, lượt khảo sát RIASEC và phiếu đăng ký để bạn truy cập trên cả Web và Android:'
            : 'In Guest Mode, progress is saved locally on your device (localStorage and sessionStorage). If you optionally sign up with Email/Password via Supabase Auth, we store your email, User ID, synced career profile, RIASEC attempts, and registrations so you can access them across Web and Android:'}
        </p>
        <ul className="list-disc pl-5 space-y-2 text-sm text-[var(--md-sys-color-on-surface)] leading-relaxed">
          <li>
            <strong className="text-[var(--md-sys-color-ink)]">
              {vi ? 'Hồ sơ hướng nghiệp học sinh' : 'Student Career Profile'}
            </strong>{' '}
            (<code className="bg-[var(--md-sys-color-surface-container)] px-1.5 py-0.5 rounded text-xs break-all">cham_viec_student_profile_v2</code>):{' '}
            {vi
              ? 'Khối lớp, môn học yêu thích, thế mạnh học tập, hoạt động ngoại khóa, giá trị nghề nghiệp, khu vực/tỉnh thành mong muốn, mức học phí tham khảo, quan tâm học bổng, điểm thi dự kiến, tổ hợp môn mục tiêu, điểm RIASEC, nghề/ngành/trường/video đã lưu, nhiệm vụ 3D đã làm, ghi chú và bài phản tư.'
              : 'Grade level, favorite subjects, academic strengths, activities, career values, preferred regions/provinces, tuition budget, scholarship interest, estimated score, target combinations, RIASEC scores, saved careers/majors/universities/videos, completed labs, notes, and reflections.'}
          </li>
          <li>
            <strong className="text-[var(--md-sys-color-ink)]">
              {vi ? 'Câu trả lời khảo sát RIASEC' : 'RIASEC Assessment Responses'}
            </strong>{' '}
            (<code className="bg-[var(--md-sys-color-surface-container)] px-1.5 py-0.5 rounded text-xs break-all">cham_viec_riasec_answers</code>):{' '}
            {vi
              ? '24 câu trả lời sở thích nghề nghiệp và khóa phiên tạm thời (cham_viec_test_idem_key) giúp tránh gửi trùng lặp.'
              : 'Your 24 interest ratings and a temporary session retry key (cham_viec_test_idem_key).'}
          </li>
          <li>
            <strong className="text-[var(--md-sys-color-ink)]">
              {vi ? 'Tùy chọn & báo cáo nội dung AI' : 'Preferences & AI Content Reports'}
            </strong>{' '}
            (<code className="bg-[var(--md-sys-color-surface-container)] px-1.5 py-0.5 rounded text-xs break-all">cham_viec_lang</code>,{' '}
            <code className="bg-[var(--md-sys-color-surface-container)] px-1.5 py-0.5 rounded text-xs break-all">cham_lab_quality</code>,{' '}
            <code className="bg-[var(--md-sys-color-surface-container)] px-1.5 py-0.5 rounded text-xs break-all">cham_viec_ai_reports</code>):{' '}
            {vi
              ? 'Ngôn ngữ hiển thị, chất lượng đồ họa xưởng 3D, nhật ký thử nghề CHẠM AI và các phản hồi AI bạn đã báo cáo/ẩn trên thiết bị.'
              : 'Interface language, 3D lab graphics quality, local CHẠM AI coaching journal, and local records of AI replies you have reported or hidden.'}
          </li>
        </ul>
      </section>

      {/* Section 2: Voluntary Forms */}
      <section className="cv-surface-card p-5 sm:p-7 space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
            <ClipboardList className="w-5 h-5" />
          </div>
          <h2 className="cv-heading text-base sm:text-lg">
            {vi
              ? '2. Thông tin tự nguyện qua biểu mẫu đăng ký'
              : '2. Optional Registration Forms'}
          </h2>
        </div>

        <div className="cv-tonal-card space-y-2 p-4">
          <h3 className="cv-heading text-sm">
            {vi
              ? 'A. Đăng ký Trải nghiệm Doanh nghiệp (Sự kiện trực tiếp ngoài đời thực)'
              : 'A. Enterprise Experience Registration (Offline In-Person Visits)'}
          </h3>
          <p className="text-sm text-[var(--md-sys-color-on-surface)] leading-relaxed">
            {vi
              ? 'Khi bạn tự nguyện đăng ký tham gia chuyến tham quan doanh nghiệp thực tế, biểu mẫu thu thập: Họ và tên học sinh, Trường THPT, Khối lớp, Email liên hệ, Số điện thoại (không bắt buộc với học sinh quốc tế), Trạng thái học sinh quốc tế, và thông tin tùy chọn gồm Họ tên & Số điện thoại Phụ huynh/Người giám hộ (cho học sinh dưới 18 tuổi) cùng Ghi chú/nguyện vọng đặc biệt.'
              : 'When you voluntarily enroll in an offline site visit, the form collects: student full name, high school name, grade level, contact email, phone number (optional for international students), international student flag, optional Parent/Guardian name and phone number (for students under 18), and optional special requests/notes.'}
          </p>
          <p className="text-[13px] text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
            {vi
              ? 'Mục đích: Xếp suất tham gia, cấp mã phiếu trải nghiệm, phối hợp tổ chức và bảo đảm an toàn thực địa cùng doanh nghiệp đối tác. Các đợt trải nghiệm là sự kiện giáo dục trực tiếp (offline), không phải sản phẩm số hay giao dịch mua trong ứng dụng.'
              : 'Purpose: Seat reservation, pass code issuance, safety coordination, and trip communication with students, guardians, and host organizations. Visits are offline educational events, not digital goods or in-app purchases.'}
          </p>
        </div>

        <div className="cv-tonal-card space-y-2 p-4">
          <h3 className="cv-heading text-sm">
            {vi
              ? 'B. Đăng ký nhận Tài khoản Tiếng Anh miễn phí (EIE Education)'
              : 'B. EIE Education Free Academic English Account Registration'}
          </h3>
          <p className="text-sm text-[var(--md-sys-color-on-surface)] leading-relaxed">
            {vi
              ? 'Khi bạn tự nguyện đăng ký gói tài khoản luyện Tiếng Anh học thuật miễn phí, hệ thống chỉ thu thập tối thiểu 3 trường: Họ và tên hiển thị, Khối lớp (Lớp 10, 11 hoặc 12) và 01 Email liên hệ (có thể dùng email phụ huynh).'
              : 'When you voluntarily register for the sponsored academic English practice account, we collect only 3 fields: display full name, grade level (Grade 10, 11, or 12), and one contact email (student or parent email accepted).'}
          </p>
          <p className="text-[13px] text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
            {vi
              ? 'Mục đích: Chuyển thông tin đăng ký tới đối tác đồng hành EIE Education để kích hoạt và gửi tài khoản học miễn phí.'
              : 'Purpose: Forwarded strictly to partner EIE Education to issue and activate your free English prep account.'}
          </p>
        </div>
      </section>

      {/* Section 3: CHẠM AI */}
      <section className="cv-surface-card p-5 sm:p-7 space-y-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
            <Bot className="w-5 h-5" />
          </div>
          <h2 className="cv-heading text-base sm:text-lg">
            {vi
              ? '3. Trợ lý hướng nghiệp CHẠM AI & Google Gemini API'
              : '3. CHẠM AI Assistant & Google Gemini API'}
          </h2>
        </div>
        <p className="text-sm text-[var(--md-sys-color-on-surface)] leading-relaxed">
          {vi
            ? 'Mặc định khi bạn gửi câu hỏi trong CHẠM AI, nội dung câu hỏi, lịch sử trò chuyện gần nhất trong phiên và ngữ cảnh hướng nghiệp không định danh (khối lớp, môn yêu thích, điểm RIASEC, mục đã lưu, tiến độ thử nghề — tuyệt đối không gửi họ tên, email, SĐT hay CCCD) được gửi qua HTTPS tới máy chủ CHẠM VIỆC và chuyển tiếp tới Google Gemini API để tạo câu trả lời. Bạn cũng có thể chủ động chuyển sang chế độ tư vấn theo kịch bản / dữ liệu tham khảo cục bộ bất kỳ lúc nào (hoặc khi mất mạng). Nội dung trò chuyện không được lưu trữ vĩnh viễn thành hồ sơ trò chuyện trên máy chủ.'
            : 'By default when you send a message in CHẠM AI, your prompt, recent in-session chat history, and non-identifying study context (grade level, favorite subjects, RIASEC summary, saved interests, simulation progress — never full name, email, phone, or national ID) are sent over HTTPS to CHẠM VIỆC servers and forwarded to the Google Gemini API to generate guidance replies. You can also optionally switch to local scripted/reference mode at any time (or when offline). Chat logs are not permanently stored in our server database.'}
        </p>
        <div className="p-4 rounded-2xl bg-[var(--cv-amber-container)] text-[var(--cv-on-amber-container)] text-sm leading-relaxed flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-[var(--cv-amber)] shrink-0 mt-0.5" />
          <span>
            {vi
              ? 'Lưu ý vai trò: CHẠM AI là trợ lý AI hỗ trợ gợi mở và cung cấp thông tin, không thay thế chuyên viên hướng nghiệp và không quyết định thay học sinh. Không nhập thông tin cá nhân nhạy cảm (họ tên đầy đủ, số CCCD, số điện thoại, địa chỉ nhà, mật khẩu) vào khung chat; bạn có thể dùng nút "Báo cáo" hoặc "Xóa nhật ký trên thiết bị này" bất cứ lúc nào.'
              : 'Role Notice: CHẠM AI is an AI assistant providing prompts and information, without replacing career counselors or making decisions for students. Do not enter sensitive personal data (full name, national ID, phone, home address, passwords); you can use "Report" or "Clear journal on this device" anytime.'}
          </span>
        </div>
      </section>

      {/* Section 4: Third-Party Services & Embedded Media */}
      <section className="cv-surface-card p-5 sm:p-7 space-y-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
            <Globe className="w-5 h-5" />
          </div>
          <h2 className="cv-heading text-base sm:text-lg">
            {vi
              ? '4. Dịch vụ bên thứ ba, Video YouTube & Liên kết ngoài'
              : '4. Third-Party Services, YouTube Embeds & External Links'}
          </h2>
        </div>
        <ul className="list-disc pl-5 space-y-2 text-sm text-[var(--md-sys-color-on-surface)] leading-relaxed">
          <li>
            <strong className="text-[var(--md-sys-color-ink)]">Google Gemini API (Google LLC):</strong>{' '}
            {vi
              ? 'Xử lý câu hỏi CHẠM AI và ngữ cảnh học tập không định danh để sinh phản hồi hướng nghiệp (mặc định khi trực tuyến; người dùng có thể chuyển sang chế độ kịch bản cục bộ).'
              : 'Processes CHẠM AI prompts and non-identifying study context to generate career guidance replies (enabled by default when online; users can switch to local scripted mode anytime).'}
          </li>
          <li>
            <strong className="text-[var(--md-sys-color-ink)]">Vercel Inc. &amp; Supabase Inc.:</strong>{' '}
            {vi
              ? 'Hạ tầng lưu trữ web, API và cơ sở dữ liệu phục vụ danh mục và biểu mẫu đăng ký (áp dụng bảo mật đường truyền HTTPS/TLS).'
              : 'Cloud hosting, serverless API, and managed database infrastructure for catalog and optional registration storage (protected by HTTPS/TLS in transit).'}
          </li>
          <li>
            <strong className="text-[var(--md-sys-color-ink)]">
              {vi ? 'Video YouTube nhúng (youtube-nocookie.com):' : 'Embedded YouTube Videos (youtube-nocookie.com):'}
            </strong>{' '}
            {vi
              ? 'Mục "Chuyện nghề thật" dùng tên miền tăng cường quyền riêng tư youtube-nocookie.com và ảnh thu nhỏ img.youtube.com, kèm nút mở trên YouTube. Khi phát video hoặc mở YouTube, chính sách của Google/YouTube sẽ áp dụng.'
              : 'Career stories embed videos using YouTube’s privacy-enhanced domain (youtube-nocookie.com) and thumbnails from img.youtube.com, plus links to open on YouTube. Playback is subject to Google/YouTube’s Privacy Policy.'}
          </li>
          <li>
            <strong className="text-[var(--md-sys-color-ink)]">
              {vi ? 'Website chính thức các trường Đại học & Bộ GD&ĐT:' : 'Official University & MOET Websites:'}
            </strong>{' '}
            {vi
              ? 'Ứng dụng dẫn link tới cổng tuyển sinh chính thức của các trường ĐH, văn bản Bộ GD&ĐT và tải ảnh minh họa công khai (như Unsplash). Các website bên ngoài có chính sách quyền riêng tư riêng.'
              : 'The app links directly to official university admission portals, MOET regulations, and loads public illustrative images (e.g., Unsplash). External sites have their own privacy policies.'}
          </li>
        </ul>
      </section>

      {/* Section 5: Student / Minor Privacy */}
      <section className="cv-surface-card p-5 sm:p-7 space-y-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <h2 className="cv-heading text-base sm:text-lg">
            {vi
              ? '5. Quyền riêng tư của học sinh THPT'
              : '5. High School Student & Teen Privacy'}
          </h2>
        </div>
        <p className="text-sm text-[var(--md-sys-color-on-surface)] leading-relaxed">
          {vi
            ? 'CHẠM VIỆC dành cho học sinh THPT (lớp 10–12, từ 13 tuổi trở lên) và không hướng tới trẻ em dưới 13 tuổi. Học sinh dưới 18 tuổi được khuyến khích trao đổi cùng phụ huynh/người giám hộ trước khi gửi biểu mẫu đăng ký tham quan doanh nghiệp thực tế hoặc nhận tài khoản đối tác EIE Education.'
            : 'CHẠM VIỆC is designed for high school students (Grades 10–12, ages 13+) and is not directed to children under 13. Students under 18 are encouraged to involve a parent or guardian before submitting optional enterprise visit or EIE partner registration forms.'}
        </p>
      </section>

      {/* Section 6: Retention & Data Deletion */}
      <section className="cv-surface-card p-5 sm:p-7 space-y-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-[var(--cv-amber-container)] text-[var(--cv-on-amber-container)] flex items-center justify-center shrink-0">
            <Trash2 className="w-5 h-5" />
          </div>
          <h2 className="cv-heading text-base sm:text-lg">
            {vi
              ? '6. Lưu trữ, Quyền người dùng & Xóa tài khoản / dữ liệu'
              : '6. Retention, User Rights & Account / Data Deletion'}
          </h2>
        </div>
        <ul className="list-disc pl-5 space-y-2 text-sm text-[var(--md-sys-color-on-surface)] leading-relaxed">
          <li>
            <strong className="text-[var(--md-sys-color-ink)]">
              {vi ? 'Xóa tài khoản trực tiếp ngay trong ứng dụng (tức thì):' : 'Instant in-app account deletion:'}
            </strong>{' '}
            {vi
              ? 'Đăng nhập → mở mục Tài khoản (biểu tượng góc trên hoặc mục Thêm) → chọn "Xóa tài khoản" → xác nhận xóa vĩnh viễn. Tài khoản Supabase Auth (Email & User ID), hồ sơ đồng bộ, lịch sử khảo sát RIASEC, phiếu đăng ký Doanh nghiệp & EIE cùng dữ liệu cục bộ trên thiết bị sẽ bị xóa vĩnh viễn và không giữ lại dữ liệu cá nhân nào.'
              : 'Sign in → open Account (top bar icon or More menu) → tap "Delete account" → confirm permanent deletion. Your Supabase Auth account (email & User ID), synced profile, RIASEC history, Enterprise & EIE registrations, and local device cache are permanently deleted with zero personal data retained.'}
          </li>
          <li className="break-words">
            <strong className="text-[var(--md-sys-color-ink)]">
              {vi ? 'Trang web yêu cầu xóa tài khoản (không cần cài lại ứng dụng):' : 'Web account deletion page (without reinstalling the app):'}
            </strong>{' '}
            <a
              href="https://chamviec2026.vercel.app/delete-account"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[var(--md-sys-color-primary)] underline underline-offset-2 break-all"
            >
              https://chamviec2026.vercel.app/delete-account
            </a>
          </li>
          <li>
            <strong className="text-[var(--md-sys-color-ink)]">
              {vi ? 'Xóa dữ liệu cục bộ ngay lập tức:' : 'Erase on-device data anytime:'}
            </strong>{' '}
            {vi
              ? 'Bạn có thể tự xuất hồ sơ (JSON) hoặc chọn Đặt lại hồ sơ trong mục Khám phá bản thân, hoặc xóa dữ liệu ứng dụng/trình duyệt bất kỳ lúc nào.'
              : 'You can export your profile (JSON), click Reset Profile in Self-Exploration, or clear browser/app storage at any time.'}
          </li>
          <li className="break-words">
            <strong className="text-[var(--md-sys-color-ink)]">
              {vi ? 'Yêu cầu xóa qua email:' : 'Email deletion request:'}
            </strong>{' '}
            {vi ? (
              <>
                Gửi email đến{' '}
                <a
                  href={`mailto:${supportEmail}`}
                  className="font-semibold text-[var(--md-sys-color-primary)] underline underline-offset-2 break-all"
                >
                  {supportEmail}
                </a>{' '}
                với tiêu đề &ldquo;[Yêu cầu xóa tài khoản CHẠM VIỆC]&rdquo;, kèm email đã đăng ký hoặc mã đăng ký (CV-REG-... / EIE-...). Yêu cầu được xử lý trong vòng 7 ngày làm việc.
              </>
            ) : (
              <>
                Email{' '}
                <a
                  href={`mailto:${supportEmail}`}
                  className="font-semibold text-[var(--md-sys-color-primary)] underline underline-offset-2 break-all"
                >
                  {supportEmail}
                </a>{' '}
                with subject &ldquo;[CHẠM VIỆC Account Deletion Request]&rdquo;, including your registered email or registration code (CV-REG-... / EIE-...). Requests are processed within 7 business days.
              </>
            )}
          </li>
        </ul>
        {user && (
          <div className="pt-2">
            <button
              type="button"
              onClick={openAccountModal}
              className="cv-btn cv-btn--outlined !min-h-[44px] !px-4 !text-sm"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              <span>{vi ? 'Mở quản lý & Xóa tài khoản ngay' : 'Open Account & Deletion settings'}</span>
            </button>
          </div>
        )}
      </section>

      {/* Contact Card */}
      <section className="cv-tonal-card p-5 sm:p-7 space-y-2.5">
        <div className="cv-heading flex items-center gap-2 text-sm sm:text-base">
          <Mail className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" />
          <span>{vi ? '7. Thông tin liên hệ' : '7. Contact Information'}</span>
        </div>
        <div className="text-sm text-[var(--md-sys-color-on-surface)] space-y-1 break-words">
          <div>
            <strong>{vi ? 'Đơn vị phát triển / Tổ chức:' : 'Developer / Organization:'}</strong>{' '}
            {developerName}
          </div>
          <div>
            <strong>{vi ? 'Email hỗ trợ & quyền riêng tư:' : 'Support & Privacy Email:'}</strong>{' '}
            <a href={`mailto:${supportEmail}`} className="footer-link break-all">
              {supportEmail}
            </a>
          </div>
          <div>
            <strong>{vi ? 'Website chính thức:' : 'Official Website:'}</strong>{' '}
            <a
              href="https://chamviec2026.vercel.app/"
              target="_blank"
              rel="noopener noreferrer"
              className="footer-link break-all"
            >
              https://chamviec2026.vercel.app/
            </a>
          </div>
        </div>
      </section>
    </div>
  );
};
