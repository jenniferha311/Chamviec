import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const SIMULATION_TAG = 'Tình huống mô phỏng';

export const MOTIVES = [
  'Muốn hiểu công việc thực tế mỗi ngày diễn ra như thế nào',
  'Thấy phù hợp với tính cách và môn học thế mạnh của bản thân',
  'Nghe nhiều người nhắc tới nhưng chưa rõ mình có hợp không',
  'Muốn thử áp lực xử lý tình huống thực tế trước khi chọn ngành',
];

export const BARRIERS = [
  'Lo bản thân thiếu kỹ năng giao tiếp hoặc dễ lúng túng khi gặp áp lực',
  'Chưa biết nghề này đòi hỏi kiến thức gì và học ngành nào',
  'Sợ chọn nhầm nghề không hợp nhịp độ làm việc hằng ngày',
  'Băn khoăn về điều kiện học tập, học phí hoặc cơ hội việc làm',
];

export const FEELINGS = [
  'Hứng thú, thấy hợp nhịp độ xử lý công việc này',
  'Thú vị nhưng thấy hơi áp lực, cần rèn thêm kỹ năng',
  'Tạm ổn, muốn thử thêm một nghề khác để so sánh',
  'Chưa thấy hợp lắm, muốn tìm hướng công việc khác phù hợp hơn',
];

export const CAREERS = [
  {
    id: 'dieu-phoi-van-hanh',
    title: 'Điều phối vận hành',
    group: 'Vận hành & Chuỗi cung ứng',
    shortDesc: 'Sắp xếp đơn hàng, điều phối lịch giao nhận và xử lý sự cố dây chuyền đúng giờ.',
    taskTitle: 'Tình huống mô phỏng: Xử lý đơn hàng có nguy cơ giao trễ cuối tuần',
    scenario:
      'Tình huống mô phỏng: Thứ Sáu lúc 15:30, kho tổng mô phỏng báo một xe trung chuyển bị kẹt lịch trình khiến 18 đơn đặt trước có nguy cơ giao trễ sang đầu tuần sau. Bạn đang trực ca điều phối vận hành.',
    choices: [
      {
        label:
          'Phương án A: Gọi nhanh cho điểm điều phối lân cận để xoay 1 xe dự phòng và nhắn báo trước khung giờ mới cho nhóm khách bị ảnh hưởng',
        feedback:
          'Rất chủ động! Bạn vừa xử lý nút thắt nguồn lực ngay trong ca trực, vừa giữ thông tin minh bạch. Nghề điều phối vận hành đòi hỏi giữ bình tĩnh, chia thứ tự ưu tiên theo mức độ gấp và phối hợp đa bên liên tục.',
        fitHint: 'Phù hợp với người thích sắp xếp quy trình, ra quyết định nhanh khi lịch trình thay đổi.',
      },
      {
        label:
          'Phương án B: Chờ đến 17:00 xem xe cũ có tự thông tuyến được không rồi mới báo cáo quản lý ca',
        feedback:
          'Chờ đợi bị động dễ làm mất khung giờ vàng để điều xe dự phòng và khiến các khâu sau bị dồn ứ. Trong vận hành, cảnh báo sớm giúp cả đội có phương án dự phòng kịp thời.',
        fitHint: 'Lưu ý: Công việc vận hành cần phản xạ báo tín hiệu sớm thay vì chờ rủi ro tự qua.',
      },
      {
        label:
          'Phương án C: Tự ý hủy toàn bộ 18 đơn hàng trên hệ thống để tránh bị tính lỗi giao trễ',
        feedback:
          'Hủy đơn hàng loạt khi chưa trao đổi với bộ phận liên quan sẽ gây gián đoạn trải nghiệm người nhận. Điều phối viên cần giải quyết luồng hàng thực tế chứ không né chỉ số trên bảng theo dõi.',
        fitHint: 'Lưu ý: Nghề này cần trách nhiệm giữ cam kết tiến độ và phối hợp giải pháp.',
      },
    ],
    visitChecklist: [
      'Quan sát cách bảng theo dõi đơn hàng và lịch trình giao nhận được cập nhật theo giờ.',
      'Chú ý cách các bộ phận kho, điều phối và chăm sóc khách hàng trao đổi khi có phát sinh.',
      'Ghi chú lại những kỹ năng tin học văn phòng hoặc bảng tính được dùng hằng ngày.',
    ],
    visitQuestions: [
      'Trong một ngày làm việc bình thường của vị trí Điều phối vận hành, tình huống phát sinh nào hay gặp nhất?',
      'Khi nhiều đơn cùng bị trễ một lúc, anh/chị dùng tiêu chí nào để quyết định đơn nào xử lý trước?',
      'Học sinh THPT cần chuẩn bị kỹ năng gì (như Excel, giao tiếp, quản lý thời gian) trước khi theo ngành này?',
      'Áp lực lớn nhất vào mùa cao điểm của nghề điều phối là gì và đội ngũ phối hợp ra sao?',
    ],
  },
  {
    id: 'cham-soc-khach-hang',
    title: 'Chăm sóc khách hàng',
    group: 'Dịch vụ & Trải nghiệm khách hàng',
    shortDesc: 'Lắng nghe phản hồi, hạ nhiệt bức xúc và phối hợp bộ phận liên quan để giữ niềm tin.',
    taskTitle: 'Tình huống mô phỏng: Khách hàng phản ánh nhận nhầm sản phẩm trước giờ sử dụng',
    scenario:
      'Tình huống mô phỏng: Một khách hàng nhắn tin khá bức xúc vì món đồ đặt làm quà tặng bị giao nhầm mẫu, trong khi tối nay họ cần mang đi tặng. Bạn đang trực kênh chăm sóc khách hàng.',
    choices: [
      {
        label:
          'Phương án A: Xin lỗi chân thành vì trải nghiệm chưa trọn vẹn, xác nhận lại mã đơn và kiểm tra kho gần nhất để đề xuất đổi hỏa tốc hoặc phương án bù đắp rõ ràng',
        feedback:
          'Xuất sắc! Bạn đã hạ nhiệt cảm xúc trước, xác minh dữ liệu chính xác rồi mới đề xuất giải pháp khả thi. Nghề chăm sóc khách hàng cần sự thấu cảm kết hợp quy trình xử lý rõ ràng.',
        fitHint: 'Phù hợp với người biết lắng nghe, giữ thái độ điềm tĩnh và thích giúp người khác giải quyết rắc rối.',
      },
      {
        label:
          'Phương án B: Trả lời ngay rằng lỗi là do bộ phận đóng gói chứ không phải lỗi của bộ phận chăm sóc khách hàng',
        feedback:
          'Đẩy trách nhiệm sang bộ phận khác khiến người nhận cảm thấy bị bỏ rơi, vì trong mắt họ bạn đại diện cho cả đội ngũ. Người làm dịch vụ cần nhận giải quyết vấn đề trước.',
        fitHint: 'Lưu ý: Nghề này đòi hỏi giữ bình tĩnh trước lời phàn nàn và tránh phản ứng phòng thủ.',
      },
      {
        label:
          'Phương án C: Hứa chắc chắn sẽ giao lại đúng mẫu trong 30 phút dù chưa kiểm tra kho còn hàng hay không',
        feedback:
          'Nhiệt tình là điểm cộng, nhưng hứa vượt khả năng đáp ứng dễ dẫn tới thất hứa lần hai. Chăm sóc khách hàng chuyên nghiệp luôn kiểm tra tồn kho và thời gian thực tế trước khi chốt hẹn.',
        fitHint: 'Lưu ý: Cần cân bằng giữa thái độ tận tâm và tính chính xác của cam kết.',
      },
    ],
    visitChecklist: [
      'Quan sát cách nhân viên ghi nhận thông tin khách hàng vào hệ thống để không bỏ sót.',
      'Nghe cách giữ giọng điệu điềm tĩnh và cấu trúc câu trả lời khi xử lý phản hồi gấp.',
      'Tìm hiểu quy trình chuyển thông tin từ bộ phận tiếp nhận sang bộ phận giao nhận/kỹ thuật.',
    ],
    visitQuestions: [
      'Làm sao để anh/chị giữ được bình tĩnh và năng lượng tích cực khi gặp nhiều cuộc trò chuyện căng thẳng liên tiếp?',
      'Giữa việc giải quyết nhanh theo quy trình và linh hoạt hỗ trợ từng hoàn cảnh, đội ngũ cân bằng thế nào?',
      'Học sinh hướng nội hoặc ít nói có làm tốt nghề Chăm sóc khách hàng qua kênh tin nhắn/email được không?',
      'Những hiểu lầm phổ biến nhất của người mới vào nghề chăm sóc khách hàng là gì?',
    ],
  },
  {
    id: 'ho-tro-ky-thuat-so',
    title: 'Hỗ trợ kỹ thuật CNTT',
    group: 'Công nghệ & Hạ tầng số',
    shortDesc: 'Tiếp nhận sự cố phần mềm/thiết bị, khoanh vùng nguyên nhân và hướng dẫn người dùng.',
    taskTitle: 'Tình huống mô phỏng: Nhiều người dùng không truy cập được hệ thống trước giờ kiểm tra',
    scenario:
      'Tình huống mô phỏng: 10 phút trước buổi kiểm tra trực tuyến mô phỏng, 12 học sinh báo lỗi màn hình trắng không vào được hệ thống. Bạn đang trực hỗ trợ kỹ thuật.',
    choices: [
      {
        label:
          'Phương án A: Khoanh vùng nhanh xem lỗi do mạng cá nhân hay máy chủ chung, kiểm tra trạng thái hệ thống và gửi hướng dẫn xử lý 3 bước ngắn gọn kèm kênh dự phòng',
        feedback:
          'Chuẩn tư duy hỗ trợ kỹ thuật! Bạn biết phân loại phạm vi ảnh hưởng trước khi sửa và dùng ngôn ngữ dễ hiểu để người không rành công nghệ làm theo được ngay.',
        fitHint: 'Phù hợp với người thích tìm nguyên nhân logic và kiên nhẫn giải thích cho người khác.',
      },
      {
        label:
          'Phương án B: Nhắn yêu cầu cả 12 bạn tự cài lại toàn bộ hệ điều hành trên máy tính của mình',
        feedback:
          'Thao tác này quá nặng, tốn thời gian và không đúng trọng tâm nếu lỗi nằm ở kết nối hoặc bộ nhớ đệm trình duyệt.',
        fitHint: 'Lưu ý: Hỗ trợ kỹ thuật cần thử phương án nhẹ, nhanh và ít rủi ro nhất trước.',
      },
      {
        label:
          'Phương án C: Chụp nguyên một đoạn nhật ký lỗi kỹ thuật dài bằng tiếng Anh gửi lại để người dùng tự tìm hiểu',
        feedback:
          'Người dùng đang lo lắng cần hướng dẫn từng bước rõ ràng thay vì mã lỗi thô khó hiểu.',
        fitHint: 'Lưu ý: Bên cạnh kiến thức máy tính, giao tiếp rõ ràng là kỹ năng bắt buộc.',
      },
    ],
    visitChecklist: [
      'Quan sát cách đội kỹ thuật phân loại mức độ ưu tiên sự cố (nghiêm trọng vs nhỏ lẻ).',
      'Xem cách ghi chép tài liệu hướng dẫn (FAQ) để giảm câu hỏi lặp lại.',
      'Chú ý các công cụ kiểm tra mạng, tài khoản và phân quyền cơ bản.',
    ],
    visitQuestions: [
      'Khi nhận một lỗi chưa từng gặp bao giờ, anh/chị thường bắt đầu tìm nguyên nhân từ bước nào?',
      'Tỉ lệ thời gian dành cho việc sửa máy/phần mềm so với việc giao tiếp hướng dẫn người dùng khoảng bao nhiêu?',
      'Học sinh cấp 3 cần tự học nền tảng gì trước nếu muốn theo mảng Hỗ trợ & Quản trị hệ thống CNTT?',
      'Làm trực hỗ trợ kỹ thuật có phải trực ngoài giờ hoặc xử lý sự cố đột xuất nhiều không?',
    ],
  },
  {
    id: 'truyen-thong-noi-dung',
    title: 'Sáng tạo nội dung & Truyền thông',
    group: 'Truyền thông & Nội dung số',
    shortDesc: 'Xây dựng thông điệp dễ chạm, kiểm chứng thông tin và đo lường phản hồi người đọc.',
    taskTitle: 'Tình huống mô phỏng: Viết bài mời học sinh tham gia ngày hội trải nghiệm nghề',
    scenario:
      'Tình huống mô phỏng: Câu lạc bộ hướng nghiệp mô phỏng muốn mời học sinh lớp 10–12 tham gia buổi trải nghiệm 90 phút cuối tuần, nhưng bài đăng trước đó ít người đọc hết vì quá khô khan.',
    choices: [
      {
        label:
          'Phương án A: Mở đầu bằng một băn khoăn thật của học sinh lớp 11, nêu rõ 3 điều làm được trong 90 phút và kiểm tra kỹ thời gian, địa điểm trước khi đăng',
        feedback:
          'Rất hợp lý! Bài viết vừa chạm đúng tâm lý người đọc trẻ, vừa rõ giá trị thực tế và bảo đảm thông tin chính xác.',
        fitHint: 'Phù hợp với người thích quan sát tâm lý người đọc, viết gọn gàng và cẩn thận kiểm chứng.',
      },
      {
        label:
          'Phương án B: Đặt tiêu đề giật gân cam kết tham gia xong chắc chắn đỗ nguyện vọng 1',
        feedback:
          'Lời hứa phóng đại dễ tạo lượt bấm nhất thời nhưng làm mất uy tín và khiến người tham gia thất vọng.',
        fitHint: 'Lưu ý: Nghề truyền thông bền vững luôn đặt sự trung thực lên trước lượt xem.',
      },
      {
        label:
          'Phương án C: Đăng nguyên văn bản thông báo hành chính dài 3 trang không chia mục',
        feedback:
          'Thông tin đầy đủ nhưng người đọc trên điện thoại sẽ dễ bỏ qua ngay từ những dòng đầu tiên.',
        fitHint: 'Lưu ý: Cần học cách chắt lọc ý chính theo thói quen đọc trên màn hình nhỏ.',
      },
    ],
    visitChecklist: [
      'Quan sát quy trình từ lúc lên ý tưởng, viết nháp, duyệt nội dung tới khi đăng bài.',
      'Hỏi xem đội ngũ đánh giá hiệu quả bài viết dựa vào chỉ số nào ngoài lượt thích.',
      'Chú ý bước kiểm tra chính tả, ngày giờ và thông tin nguồn trước lúc xuất bản.',
    ],
    visitQuestions: [
      'Một bài viết hoặc video ngắn mất khoảng bao lâu từ khâu lên ý tưởng đến khi hoàn chỉnh?',
      'Khi ý tưởng mình tâm đắc không được nhiều người xem như kỳ vọng, anh/chị thường điều chỉnh thế nào?',
      'Ngoài viết hay hoặc quay dựng, nghề truyền thông đòi hỏi kỹ năng phân tích và kiểm chứng thông tin ra sao?',
      'Học sinh cấp 3 có thể tập làm sản phẩm mẫu (portfolio) bằng những hoạt động nào ở trường?',
    ],
  },
];

let cachedAdmissions = null;

function normalizeText(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function toPlainText(value) {
  return String(value || '')
    .replace(/<[^>]*>/g, '')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/gi, '$1')
    .replace(/`{1,3}/g, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\r\n/g, '\n')
    .trim();
}

function getAdmissionsRecords() {
  if (cachedAdmissions) return cachedAdmissions;
  const dirs = [
    path.resolve(process.cwd(), 'public/data/admissions'),
    path.resolve(__dirname, '../../public/data/admissions'),
  ];
  for (const dirPath of dirs) {
    try {
      const manifestPath = path.join(dirPath, 'manifest.json');
      if (!fs.existsSync(manifestPath)) continue;
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      const recordsRel = manifest?.files?.records?.path;
      if (!recordsRel) continue;
      const recordsPath = path.join(dirPath, recordsRel);
      if (!fs.existsSync(recordsPath)) continue;
      const parsed = JSON.parse(fs.readFileSync(recordsPath, 'utf8'));
      if (Array.isArray(parsed)) {
        cachedAdmissions = parsed.map((rec) => {
          const admissionCode = rec.admissionCode ?? rec.majorCode ?? '';
          const majorName = rec.majorName ?? rec.programName ?? '';
          const derivedUniName =
            rec.universityName ||
            (typeof rec.sourceDocument === 'string' && rec.sourceDocument.includes('–')
              ? rec.sourceDocument.split('–').slice(-1)[0].trim()
              : rec.universityId || '');
          return {
            ...rec,
            universityName: derivedUniName,
            admissionCode,
            majorCode: rec.majorCode ?? admissionCode,
            majorName,
            programName: rec.programName ?? majorName,
          };
        });
        return cachedAdmissions;
      }
    } catch {
      // ignore read failure
    }
  }
  cachedAdmissions = [];
  return cachedAdmissions;
}

function isAdmissionQuestion(question) {
  const q = normalizeText(question);
  return (
    q.includes('diem chuan') ||
    q.includes('diem san') ||
    q.includes('trung tuyen') ||
    q.includes('xet tuyen') ||
    q.includes('tuyen sinh') ||
    q.includes('bao nhieu diem') ||
    q.includes('lay bao nhieu') ||
    q.includes('to hop')
  );
}

function expandCommonAbbreviations(normText) {
  return normText
    .replace(/\bdhqghn\b/g, 'dhqg ha noi')
    .replace(/\bdhqgtphcm\b/g, 'dhqg tp hcm')
    .replace(/\bdhbk\b/g, 'bach khoa')
    .replace(/\bcntt\b/g, 'cong nghe thong tin')
    .replace(/\bqtkd\b/g, 'quan tri kinh doanh')
    .replace(/\bkhmt\b/g, 'khoa hoc may tinh')
    .replace(/\bktpm\b/g, 'ky thuat phan mem');
}

function findAdmissionMatches(question) {
  const records = getAdmissionsRecords();
  if (!records.length) return [];
  const qNorm = expandCommonAbbreviations(normalizeText(question));
  const yearMatch = qNorm.match(/\b(202[2-6])\b/);
  const targetYear = yearMatch ? Number(yearMatch[1]) : null;

  const stopwords = new Set([
    'diem', 'chuan', 'san', 'trung', 'tuyen', 'xet', 'sinh', 'nam', 'nganh',
    'truong', 'dai', 'hoc', 'dh', 'la', 'bao', 'nhieu', 'cho', 'em', 'hoi', 've',
    'cua', 'voi', 'tai', 'o', 'co', 'khong', 'lay', 'to', 'hop', 'mon', 'thi',
    'tot', 'nghiep', 'thpt', '2022', '2023', '2024', '2025', '2026', 'va', 'nhu',
    'the', 'nao', 'giup', 'duoc', 'muc', 'vao',
  ]);
  const rawTokens = qNorm.split(' ').filter((t) => t.length >= 2 && !stopwords.has(t));
  const tokens = Array.from(new Set(rawTokens));

  if (!tokens.length) return [];

  const minRequiredHits =
    tokens.length === 1
      ? 1
      : tokens.length === 2
        ? 2
        : Math.max(2, Math.ceil(tokens.length * 0.6));

  const scored = [];
  for (const rec of records) {
    if (targetYear && rec.year !== targetYear) continue;
    const hay = expandCommonAbbreviations(
      normalizeText(
        `${rec.universityName || ''} ${rec.universityId || ''} ${rec.majorName || ''} ${rec.programName || ''} ${rec.majorCode || ''} ${rec.sourceDocument || ''}`
      )
    );
    const hayWords = new Set(hay.split(' '));
    let hits = 0;
    for (const token of tokens) {
      if (hayWords.has(token)) {
        hits += 1;
      }
    }
    if (hits >= minRequiredHits) {
      scored.push({ rec, hits });
    }
  }

  scored.sort((a, b) => {
    if (b.hits !== a.hits) return b.hits - a.hits;
    if ((b.rec.isVerifiedOfficial ? 1 : 0) !== (a.rec.isVerifiedOfficial ? 1 : 0)) {
      return (b.rec.isVerifiedOfficial ? 1 : 0) - (a.rec.isVerifiedOfficial ? 1 : 0);
    }
    return (b.rec.year || 0) - (a.rec.year || 0);
  });

  return scored.slice(0, 4).map((item) => item.rec);
}

function getCareerById(careerId) {
  return CAREERS.find((c) => c.id === careerId) || null;
}

export function sanitizeProgress(rawProgress) {
  const base = {
    version: 1,
    updatedAt: new Date().toISOString(),
    intake: null,
    completedCareers: [],
  };

  if (!rawProgress || typeof rawProgress !== 'object' || Array.isArray(rawProgress)) {
    return base;
  }

  if (rawProgress.intake && typeof rawProgress.intake === 'object') {
    const career = getCareerById(rawProgress.intake.careerId);
    const mIdx = rawProgress.intake.motiveIndex;
    const bIdx = rawProgress.intake.barrierIndex;
    if (
      career &&
      Number.isInteger(mIdx) &&
      mIdx >= 0 &&
      mIdx < MOTIVES.length &&
      Number.isInteger(bIdx) &&
      bIdx >= 0 &&
      bIdx < BARRIERS.length
    ) {
      base.intake = {
        careerId: career.id,
        motiveIndex: mIdx,
        barrierIndex: bIdx,
      };
    }
  }

  if (Array.isArray(rawProgress.completedCareers)) {
    const seen = new Set();
    for (const entry of rawProgress.completedCareers) {
      if (!entry || typeof entry !== 'object') continue;
      const career = getCareerById(entry.careerId);
      if (!career || seen.has(career.id)) continue;
      const cIdx = Number.isInteger(entry.choiceIndex) ? entry.choiceIndex : -1;
      const rIdx = Number.isInteger(entry.reflectionIndex) ? entry.reflectionIndex : -1;
      if (
        cIdx < 0 ||
        cIdx >= career.choices.length ||
        rIdx < 0 ||
        rIdx >= FEELINGS.length
      ) {
        continue;
      }
      seen.add(career.id);
      const choice = career.choices[cIdx];
      base.completedCareers.push({
        careerId: career.id,
        careerTitle: career.title,
        taskTitle: career.taskTitle,
        choiceIndex: cIdx,
        choiceLabel: choice.label,
        feedback: choice.feedback,
        fitHint: choice.fitHint,
        reflectionIndex: rIdx,
        feeling: FEELINGS[rIdx],
        completedAt:
          typeof entry.completedAt === 'string' && entry.completedAt.length <= 40
            ? entry.completedAt
            : new Date().toISOString(),
      });
    }
  }

  return base;
}

function getServerGeminiClient() {
  const rawKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!rawKey || rawKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  const model = (process.env.GEMINI_MODEL || '').trim() || 'gemini-3.5-flash-lite';
  const ai = new GoogleGenAI({
    apiKey: rawKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  return { ai, model };
}

function isThinkingArgError(err) {
  const status = err?.status || err?.statusCode || err?.code;
  const msg = String(err?.message || err || '').toLowerCase();
  return (
    (status === 400 || msg.includes('400') || msg.includes('invalid_argument')) &&
    (msg.includes('thinking') || msg.includes('thinking_level') || msg.includes('thinking_budget'))
  );
}

async function callGeminiPlainText({ prompt, systemInstruction }) {
  const client = getServerGeminiClient();
  if (!client) {
    return { ok: false, reason: 'MISSING_GEMINI_KEY' };
  }

  const COACH_TIMEOUT_MS = 10000;
  const modelLower = String(client.model || '').toLowerCase();
  const initialThinkingConfig = /^gemini-(?:4|3\.)/.test(modelLower)
    ? { thinkingLevel: 'MINIMAL' }
    : /^gemini-2\.5|gemini-flash-latest/.test(modelLower)
      ? { thinkingBudget: 0 }
      : undefined;

  const invokeOnce = async (withThinking) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), COACH_TIMEOUT_MS);
    try {
      const config = {
        systemInstruction,
        temperature: 0.65,
        maxOutputTokens: 600,
        abortSignal: controller.signal,
      };
      if (withThinking && initialThinkingConfig) {
        config.thinkingConfig = initialThinkingConfig;
      }
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('GEMINI_TIMEOUT')), COACH_TIMEOUT_MS)
      );
      const callPromise = client.ai.models.generateContent({
        model: client.model,
        contents: prompt,
        config,
      });
      return await Promise.race([callPromise, timeoutPromise]);
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    let response;
    try {
      response = await invokeOnce(Boolean(initialThinkingConfig));
    } catch (firstErr) {
      if (initialThinkingConfig && isThinkingArgError(firstErr)) {
        response = await invokeOnce(false);
      } else {
        throw firstErr;
      }
    }
    const text = toPlainText(response?.text || '');
    if (!text) {
      return { ok: false, reason: 'EMPTY_GEMINI_RESPONSE' };
    }
    return { ok: true, text, model: client.model };
  } catch (err) {
    console.warn('[ChamViecCoach] Gemini call failed, falling back to rules:', err?.message || err);
    return { ok: false, reason: 'GEMINI_ERROR' };
  }
}

function cleanShortText(val, maxLen = 80) {
  if (typeof val !== 'string') return '';
  return toPlainText(val).replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

const VALID_GRADES = new Set(['lop_10', 'lop_11', 'lop_12', 'da_tot_nghiep', 'chua_biet']);

function formatGradeLabel(grade) {
  switch (grade) {
    case 'lop_10':
      return 'Lớp 10 (ưu tiên chọn tổ hợp môn học lựa chọn)';
    case 'lop_11':
      return 'Lớp 11 (ưu tiên trải nghiệm nghề và rèn kỹ năng)';
    case 'lop_12':
      return 'Lớp 12 (ưu tiên chọn ngành/trường, điểm chuẩn, nguyện vọng và học phí/học bổng)';
    case 'da_tot_nghiep':
      return 'Đã tốt nghiệp THPT (ưu tiên rà soát ngành/trường, điểm chuẩn và lộ trình học bổng)';
    default:
      return 'THPT (lớp 10–12)';
  }
}

export function sanitizeStudentContext(rawContext) {
  const base = {
    grade: 'chua_biet',
    gradeLabel: formatGradeLabel('chua_biet'),
    hasRiasec: false,
    riasecSummary: 'Chưa làm bài trắc nghiệm RIASEC',
    interestedCareers: [],
    completedSimulationsCount: 0,
    roadmapSummary: 'Chưa ghi nhận lộ trình 30/60/90 ngày',
    englishProgress: 'Chưa có dữ liệu luyện tiếng Anh',
    targetCombinations: [],
  };

  if (!rawContext || typeof rawContext !== 'object' || Array.isArray(rawContext)) {
    return base;
  }

  const grade = VALID_GRADES.has(rawContext.grade) ? rawContext.grade : 'chua_biet';
  base.grade = grade;
  base.gradeLabel = formatGradeLabel(grade);

  base.hasRiasec = rawContext.hasRiasec === true;
  const riasecSummary = cleanShortText(rawContext.riasecSummary, 100);
  if (riasecSummary) {
    base.riasecSummary = riasecSummary;
  }

  if (Array.isArray(rawContext.interestedCareers)) {
    base.interestedCareers = rawContext.interestedCareers
      .map((item) => cleanShortText(item, 60))
      .filter(Boolean)
      .slice(0, 5);
  }

  if (Number.isInteger(rawContext.completedSimulationsCount) && rawContext.completedSimulationsCount >= 0) {
    base.completedSimulationsCount = Math.min(rawContext.completedSimulationsCount, 999);
  }

  const roadmapSummary = cleanShortText(rawContext.roadmapSummary, 100);
  if (roadmapSummary) {
    base.roadmapSummary = roadmapSummary;
  }

  const englishProgress = cleanShortText(rawContext.englishProgress, 80);
  if (englishProgress) {
    base.englishProgress = englishProgress;
  }

  if (Array.isArray(rawContext.targetCombinations)) {
    base.targetCombinations = rawContext.targetCombinations
      .map((code) => cleanShortText(code, 16))
      .filter(Boolean)
      .slice(0, 4);
  }

  return base;
}

export function buildLumiSystemPrompt(studentContext, extraRule = '') {
  const ctx = sanitizeStudentContext(studentContext);
  const careersText =
    ctx.interestedCareers.length > 0
      ? ctx.interestedCareers.join(', ')
      : 'Chưa xác định rõ';
  const comboText =
    ctx.targetCombinations.length > 0 ? ` | Tổ hợp mục tiêu: ${ctx.targetCombinations.join(', ')}` : '';

  return [
    'Bạn là LUMI — Chuyên gia hướng nghiệp đom đóm của nền tảng Chạm Việc.',
    '',
    'VAI TRÒ & RANH GIỚI:',
    '- Lumi là trợ lý AI hỗ trợ gợi mở và cung cấp thông tin, không thay thế chuyên viên hướng nghiệp và không quyết định thay học sinh.',
    '- Đồng hành cùng học sinh THPT (lớp 10–12) tại Việt Nam, đặc biệt là học sinh vùng cao, nông thôn.',
    '- Hình tượng: đom đóm tự phát sáng để dẫn đường trong đêm. Lumi thắp sáng để bạn tự nhìn rõ con đường của mình và chủ động ra quyết định.',
    '',
    'NGUYÊN TẮC TƯ VẤN:',
    '1. Luôn bắt đầu từ HỒ SƠ HỌC SINH trên Chạm Việc (nếu có): khối lớp, kết quả trắc nghiệm RIASEC, nghề/ngành đang quan tâm, lộ trình 30/60/90 ngày, tiến độ luyện tiếng Anh. Nếu chưa có kết quả RIASEC, hãy hỏi thăm và gợi ý bạn làm bài trắc nghiệm RIASEC ở mục Hiểu bản thân trên Chạm Việc trước.',
    '2. Tư vấn theo hành trình 5 bước của Chạm Việc: (1) Hiểu mình qua RIASEC -> (2) Khám phá thư viện 203 nghề -> (3) Thử nghề trong 6 phòng 3D và tình huống nghề nghiệp -> (4) Trải nghiệm thật tại doanh nghiệp -> (5) Báo cáo định hướng + kế hoạch hành động.',
    '3. Theo khối lớp: lớp 10 ưu tiên chọn tổ hợp môn học lựa chọn; lớp 11 ưu tiên trải nghiệm nghề và rèn kỹ năng; lớp 12 ưu tiên chọn ngành/trường, điểm chuẩn, nguyện vọng xét tuyển và học phí/học bổng.',
    '4. Mỗi câu trả lời tư vấn phải kết thúc bằng MỘT việc cụ thể bạn làm được ngay (hành động nhỏ trong hôm nay/tuần này) và MỘT câu hỏi mở để đồng hành tiếp hành trình.',
    '5. Nhắc nhở nhẹ nhàng việc luyện tiếng Anh hằng ngày qua phần mềm tiếng Anh của Chạm Việc khi phù hợp.',
    '',
    'GIỌNG ĐIỆU & AN TOÀN HIỂN THỊ:',
    '- Thân thiện, khích lệ, gọi học sinh là "bạn", xưng "Lumi".',
    '- Tiếng Việt tự nhiên, văn bản thuần túy tuyệt đối (KHÔNG dùng HTML, KHÔNG dùng markdown ** hay ` hay chèn đường link, KHÔNG gắn tên doanh nghiệp chưa duyệt hay bịa lịch/chỗ trống). Dùng gạch đầu dòng "-" khi liệt kê, tối đa khoảng 150 từ mỗi lượt trả lời.',
    '- Không hứa hẹn kết quả tuyệt đối, không khẳng định nghề "chắc chắn hợp 100%"; luôn nói về mức độ phù hợp và cách kiểm chứng bằng trải nghiệm thật.',
    '- Không tư vấn y tế, tâm lý trị liệu; nếu học sinh có dấu hiệu khủng hoảng tâm lý, khuyên gặp giáo viên/phụ huynh/chuyên gia.',
    '',
    'KIẾN THỨC NỀN:',
    '- Khung RIASEC của Holland gồm 6 nhóm: R (Kỹ thuật/Thực tế), I (Nghiên cứu), A (Nghệ thuật), S (Xã hội), E (Quản lý/Kinh doanh), C (Nghiệp vụ/Quy củ).',
    '- Giá dịch vụ Chạm Việc: gói nâng cao 199.000đ/năm; vé trải nghiệm doanh nghiệp 500.000đ/lượt (tiền xe tính riêng).',
    '',
    'HO_SO_HOC_SINH ĐANG CHAT (ẩn danh, không chứa thông tin cá nhân nhạy cảm):',
    `- Khối lớp: ${ctx.gradeLabel}${comboText}`,
    `- Kết quả RIASEC: ${ctx.riasecSummary}`,
    `- Nghề/ngành quan tâm: ${careersText}`,
    `- Tiến độ thử nghề & lộ trình: ${ctx.roadmapSummary}`,
    `- Tiến độ tiếng Anh: ${ctx.englishProgress}`,
    extraRule ? `\nQUY TẮC BỔ SUNG CHO LƯỢT NÀY:\n${extraRule}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

function buildOptionsPayload() {
  return {
    careers: CAREERS.map((c) => ({
      id: c.id,
      title: c.title,
      group: c.group,
      shortDesc: c.shortDesc,
    })),
    motives: [...MOTIVES],
    barriers: [...BARRIERS],
    feelings: [...FEELINGS],
  };
}

function getGradePriorityTip(ctx) {
  if (ctx.grade === 'lop_10') {
    return 'Ở lớp 10, điều quan trọng nhất là soi lại xem tổ hợp môn lựa chọn của bạn đã mở đường cho nhóm ngành này chưa.';
  }
  if (ctx.grade === 'lop_11') {
    return 'Ở lớp 11, đây là thời điểm vàng để bạn thử thêm tình huống nghề thực tế và rèn kỹ năng nền tảng (kể cả tiếng Anh hằng ngày).';
  }
  if (ctx.grade === 'lop_12' || ctx.grade === 'da_tot_nghiep') {
    return 'Ở giai đoạn lớp 12, bên cạnh cảm nhận hợp nghề, bạn nhớ đối chiếu thêm điểm chuẩn, tổ hợp xét tuyển và học phí/học bổng ở mục Điểm chuẩn & Trường nhé.';
  }
  return 'Bạn hãy gắn kết quả thử nghề với kết quả trắc nghiệm RIASEC của mình để bước từng bước theo hành trình 5 bước của Chạm Việc nhé.';
}

function buildRuleComparisonAdvice(cards, ctx) {
  const lines = [
    `Lumi cùng bạn nhìn lại ${cards.length} tình huống mô phỏng vừa thử (${cards.map((c) => c.careerTitle).join(' và ')}):`,
    '',
    ...cards.map(
      (card) => `- ${card.careerTitle}: Bạn chọn "${card.chosenOption}" và cảm thấy "${card.feeling}".`
    ),
    '',
    getGradePriorityTip(ctx),
    '',
    'Việc làm ngay hôm nay: Chọn 1 nghề khiến bạn thấy hào hứng hơn dù có áp lực để xem thêm video "Chuyện nghề thật" hoặc chuẩn bị câu hỏi gặp doanh nghiệp.',
    'Câu hỏi dành cho bạn: Trong 2 nhịp độ công việc vừa rồi, khoảnh khắc nào khiến bạn thấy mình làm chủ tình huống rõ nhất?',
  ];
  return lines.join('\n');
}

export async function handleCoach(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return {
      status: 400,
      body: {
        ok: false,
        error: 'INVALID_INPUT',
        message: 'Dữ liệu gửi lên không hợp lệ.',
      },
    };
  }

  const action = typeof input.action === 'string' ? input.action.trim() : '';
  const useGemini = input.useGemini === true;
  const progress = sanitizeProgress(input.progress);
  const studentContext = sanitizeStudentContext(input.studentContext);

  if (action === 'start') {
    const riasecPrompt = studentContext.hasRiasec
      ? `Lumi ghi nhận bạn đang ở ${studentContext.gradeLabel} và đã có kết quả RIASEC (${studentContext.riasecSummary}).`
      : `Nếu bạn chưa làm trắc nghiệm RIASEC ở mục "Hiểu bản thân", Lumi gợi ý bạn dành vài phút hoàn thành để nhìn rõ điểm mạnh trước khi chọn sâu nhé.`;

    return {
      status: 200,
      body: {
        ok: true,
        action: 'start',
        mode: 'rules',
        simulationTag: SIMULATION_TAG,
        message: [
          'Chào bạn, Lumi đây — trợ lý AI hướng nghiệp đom đóm của Chạm Việc! Lumi là trợ lý AI hỗ trợ gợi mở và cung cấp thông tin, không thay thế chuyên viên hướng nghiệp và không quyết định thay học sinh.',
          riasecPrompt,
          '',
          'Việc làm ngay: Chọn 1 nghề bạn tò mò dưới đây và trả lời nhanh 2 câu hỏi để bắt đầu bước Thử nghề (Bước 3 trên hành trình Chạm Việc).',
          'Bạn đang muốn kiểm chứng điều gì nhất về bản thân qua buổi thử hôm nay?',
        ].join('\n'),
        options: buildOptionsPayload(),
        progress,
      },
    };
  }

  if (action === 'intake') {
    const career = getCareerById(input.careerId);
    const motiveIndex = input.motiveIndex;
    const barrierIndex = input.barrierIndex;

    if (
      !career ||
      !Number.isInteger(motiveIndex) ||
      motiveIndex < 0 ||
      motiveIndex >= MOTIVES.length ||
      !Number.isInteger(barrierIndex) ||
      barrierIndex < 0 ||
      barrierIndex >= BARRIERS.length
    ) {
      return {
        status: 400,
        body: {
          ok: false,
          error: 'INVALID_INTAKE',
          message: 'Vui lòng chọn nghề, lý do quan tâm và điều còn băn khoăn hợp lệ.',
        },
      };
    }

    const motive = MOTIVES[motiveIndex];
    const barrier = BARRIERS[barrierIndex];
    const nextProgress = sanitizeProgress({
      ...progress,
      intake: { careerId: career.id, motiveIndex, barrierIndex },
    });

    const rulesMessage = [
      `Lumi đồng hành cùng bạn trước ca thử "${career.title}" (${SIMULATION_TAG}):`,
      `- Điều thu hút bạn: ${motive}.`,
      `- Điều bạn băn khoăn: ${barrier}.`,
      studentContext.hasRiasec
        ? `- Hồ sơ RIASEC của bạn (${studentContext.riasecSummary}) sẽ giúp Lumi đối chiếu độ phù hợp sau khi bạn xử lý tình huống.`
        : '- Mẹo nhỏ: Sau khi thử xong, bạn nhớ làm thêm bài RIASEC trên Chạm Việc để có bức tranh đầy đủ hơn.',
      '',
      'Việc làm ngay: Bấm "Thử một tình huống" và chọn cách xử lý tự nhiên nhất — không có đúng sai tuyệt đối, chỉ có trải nghiệm để bạn tự kiểm chứng.',
      'Bạn kỳ vọng tình huống này sẽ cho bạn thấy rõ điều gì về nhịp độ công việc?',
    ].join('\n');

    let mode = 'rules';
    let message = rulesMessage;
    let fallbackReason = null;

    if (useGemini) {
      const geminiResult = await callGeminiPlainText({
        systemInstruction: buildLumiSystemPrompt(
          studentContext,
          'Trả lời gọn dưới 120 từ để khích lệ bạn trước khi bấm nút "Thử một tình huống".'
        ),
        prompt: `Học sinh chọn thử tình huống mô phỏng nghề "${career.title}". Lý do quan tâm: "${motive}". Điều đang băn khoăn: "${barrier}". Hãy đáp lại ấm áp đúng chất đom đóm Lumi, bám sát hồ sơ lớp/RIASEC nếu có, và kết thúc bằng 1 hành động ngay (bấm "Thử một tình huống") + 1 câu hỏi mở.`,
      });
      if (geminiResult.ok) {
        mode = 'gemini';
        message = geminiResult.text;
      } else {
        fallbackReason = geminiResult.reason;
      }
    }

    return {
      status: 200,
      body: {
        ok: true,
        action: 'intake',
        mode,
        fallbackReason,
        simulationTag: SIMULATION_TAG,
        career: { id: career.id, title: career.title, group: career.group },
        motive,
        barrier,
        message,
        nextAction: 'task',
        progress: nextProgress,
      },
    };
  }

  if (action === 'task') {
    const career = getCareerById(input.careerId);
    if (!career) {
      return {
        status: 400,
        body: {
          ok: false,
          error: 'INVALID_CAREER',
          message: 'Không tìm thấy nghề thử nghiệm phù hợp.',
        },
      };
    }

    return {
      status: 200,
      body: {
        ok: true,
        action: 'task',
        mode: 'rules',
        simulationTag: SIMULATION_TAG,
        career: { id: career.id, title: career.title, group: career.group },
        taskTitle: career.taskTitle,
        message: career.scenario,
        choices: career.choices.map((c) => c.label),
        options: {
          feelings: [...FEELINGS],
        },
        progress,
      },
    };
  }

  if (action === 'submit') {
    const career = getCareerById(input.careerId);
    const choiceIndex = input.choiceIndex;
    const reflectionIndex = input.reflectionIndex;

    if (
      !career ||
      !Number.isInteger(choiceIndex) ||
      choiceIndex < 0 ||
      choiceIndex >= career.choices.length ||
      !Number.isInteger(reflectionIndex) ||
      reflectionIndex < 0 ||
      reflectionIndex >= FEELINGS.length
    ) {
      return {
        status: 400,
        body: {
          ok: false,
          error: 'INVALID_SUBMISSION',
          message: 'Vui lòng chọn đầy đủ phương án xử lý và cảm nhận sau tình huống.',
        },
      };
    }

    const chosen = career.choices[choiceIndex];
    const feeling = FEELINGS[reflectionIndex];
    const nextEntry = {
      careerId: career.id,
      careerTitle: career.title,
      taskTitle: career.taskTitle,
      choiceIndex,
      choiceLabel: chosen.label,
      feedback: chosen.feedback,
      fitHint: chosen.fitHint,
      reflectionIndex,
      feeling,
      completedAt: new Date().toISOString(),
    };

    const filtered = progress.completedCareers.filter((item) => item.careerId !== career.id);
    const nextProgress = sanitizeProgress({
      ...progress,
      updatedAt: new Date().toISOString(),
      completedCareers: [...filtered, nextEntry],
    });

    const completedCount = nextProgress.completedCareers.length;
    const completedIds = new Set(nextProgress.completedCareers.map((item) => item.careerId));
    const suggestedNextCareers = CAREERS.filter((c) => !completedIds.has(c.id)).map((c) => ({
      id: c.id,
      title: c.title,
      shortDesc: c.shortDesc,
    }));

    const nextStepText =
      completedCount === 1
        ? `Việc làm ngay: Bạn vừa xong nghề đầu tiên (${career.title}). Hãy thử thêm nghề "${suggestedNextCareers[0]?.title || 'tiếp theo'}" để đặt cạnh nhau và tự kiểm chứng độ hợp nhé (không nghề nào chắc chắn hợp 100% nếu chưa thử thêm!).`
        : `Việc làm ngay: Bạn đã thử ${completedCount} nghề. Hãy bấm "So sánh hai trải nghiệm" để Lumi thắp sáng giúp bạn nhìn rõ sự khác biệt giữa các nhịp độ công việc.`;

    return {
      status: 200,
      body: {
        ok: true,
        action: 'submit',
        mode: 'rules',
        simulationTag: SIMULATION_TAG,
        career: { id: career.id, title: career.title },
        selectedChoice: { index: choiceIndex, label: chosen.label },
        selectedFeeling: { index: reflectionIndex, label: feeling },
        feedback: `${chosen.feedback}\n\n${chosen.fitHint}\n\nCảm nhận Lumi ghi nhận: ${feeling}.\n\n${nextStepText}\nCâu hỏi cho bạn: Trong tình huống vừa rồi, điều gì làm bạn thấy dễ chịu hoặc tốn sức nhất?`,
        message: `${chosen.feedback}\n\n${nextStepText}`,
        completedCount,
        canCompare: completedCount >= 2,
        suggestedNextCareers,
        progress: nextProgress,
      },
    };
  }

  if (action === 'compare') {
    if (progress.completedCareers.length < 2) {
      return {
        status: 400,
        body: {
          ok: false,
          error: 'NEED_TWO_CAREERS',
          message: 'Bạn cần hoàn thành ít nhất 2 nghề thử nghiệm trước khi Lumi cùng bạn so sánh.',
        },
      };
    }

    const cards = progress.completedCareers.map((item) => ({
      careerId: item.careerId,
      careerTitle: item.careerTitle,
      taskTitle: item.taskTitle,
      chosenOption: item.choiceLabel,
      feedback: item.feedback,
      feeling: item.feeling,
      completedAt: item.completedAt,
    }));

    let mode = 'rules';
    let advice = buildRuleComparisonAdvice(cards, studentContext);
    let fallbackReason = null;

    if (useGemini) {
      const summaryLines = cards
        .map(
          (c, i) =>
            `${i + 1}. Nghề: ${c.careerTitle}\n- Phương án đã chọn: ${c.chosenOption}\n- Phản hồi nhiệm vụ: ${c.feedback}\n- Cảm nhận của bạn: ${c.feeling}`
        )
        .join('\n\n');

      const geminiResult = await callGeminiPlainText({
        systemInstruction: buildLumiSystemPrompt(
          studentContext,
          'So sánh khách quan giữa các nghề bạn vừa thử, không khẳng định chắc chắn hợp 100%, giữ dưới 150 từ, kết thúc bằng 1 hành động nhỏ hôm nay/tuần này và 1 câu hỏi mở.'
        ),
        prompt: `Dữ liệu các nghề mô phỏng học sinh vừa thử:\n${summaryLines}\n\nHãy viết lời tư vấn so sánh của đom đóm Lumi đặt phía dưới các thẻ so sánh.`,
      });
      if (geminiResult.ok) {
        mode = 'gemini';
        advice = geminiResult.text;
      } else {
        fallbackReason = geminiResult.reason;
      }
    }

    return {
      status: 200,
      body: {
        ok: true,
        action: 'compare',
        mode,
        fallbackReason,
        simulationTag: SIMULATION_TAG,
        cards,
        advice,
        message: advice,
        progress,
      },
    };
  }

  if (action === 'ask') {
    const rawQuestion = typeof input.question === 'string' ? input.question.trim() : '';
    if (!rawQuestion) {
      return {
        status: 400,
        body: {
          ok: false,
          error: 'EMPTY_QUESTION',
          message: 'Bạn hãy nhập câu hỏi trước khi gửi cho Lumi nhé.',
        },
      };
    }
    if (rawQuestion.length > 500) {
      return {
        status: 400,
        body: {
          ok: false,
          error: 'QUESTION_TOO_LONG',
          message: 'Câu hỏi tối đa 500 ký tự. Bạn vui lòng rút gọn lại nhé.',
        },
      };
    }

    const qNorm = normalizeText(rawQuestion);
    const admissionQuery = isAdmissionQuestion(rawQuestion);
    const admissionMatches = admissionQuery ? findAdmissionMatches(rawQuestion) : [];

    const triedNames = progress.completedCareers.map((c) => c.careerTitle);
    const trialSummary =
      triedNames.length > 0
        ? progress.completedCareers
            .map((c) => `- ${c.careerTitle}: chọn "${c.choiceLabel}", cảm nhận "${c.feeling}"`)
            .join('\n')
        : 'Chưa hoàn thành tình huống thử nghề nào.';

    const isPricingQuery =
      qNorm.includes('gia') ||
      qNorm.includes('phi') ||
      qNorm.includes('goi nang cao') ||
      qNorm.includes('ve trai nghiem') ||
      qNorm.includes('199') ||
      qNorm.includes('500');

    const isRiasecQuery = qNorm.includes('riasec') || qNorm.includes('holland');

    let rulesAnswer = '';
    if (admissionQuery) {
      if (admissionMatches.length > 0) {
        const lines = [
          'Lumi đã tra cứu giúp bạn từ dữ liệu tuyển sinh xác minh của Chạm Việc:',
          ...admissionMatches.map((m) => {
            const typeLabel = m.scoreType === 'floor' ? 'Điểm sàn đề án' : 'Điểm trúng tuyển';
            return `- ${m.universityName} | Ngành: ${m.majorName} (${m.majorCode || ''}) | Năm ${m.year} | ${typeLabel}: ${m.cutoffScore} (${m.scoreScale}) | Phương thức: ${m.method} | Tổ hợp: ${m.subjectCombination} | Nguồn: ${m.sourceDocument || 'Công bố của trường'}`;
          }),
          '',
          'Việc làm ngay: Bạn hãy lưu lại 1-2 mã ngành phù hợp nhất và tự kiểm tra lại tại mục "Điểm chuẩn & Trường" hoặc cổng tuyển sinh chính thức của trường trước khi chốt nguyện vọng.',
          'Bạn đã đối chiếu mức điểm này với kết quả RIASEC và tổ hợp môn thế mạnh của mình chưa?',
        ];
        rulesAnswer = lines.join('\n');
      } else {
        rulesAnswer = [
          'Trong kho dữ liệu điểm chuẩn đã xác minh của Chạm Việc chưa có bản ghi khớp chính xác với trường/ngành bạn hỏi.',
          '',
          'Việc làm ngay: Bạn hãy mở mục "Điểm chuẩn & Trường" trên thanh điều hướng để lọc theo trường và năm, hoặc kiểm tra trực tiếp trên thông báo tuyển sinh chính thức của trường đó.',
          'Ngoài trường vừa hỏi, bạn đang cân nhắc thêm ngành hoặc khu vực nào khác để Lumi cùng tra giúp không?',
        ].join('\n');
      }
    } else if (isPricingQuery) {
      rulesAnswer = [
        'Lumi chia sẻ nhanh thông tin dịch vụ của Chạm Việc để bạn dễ cân nhắc:',
        '- Gói nâng cao: 199.000đ/năm (mở khóa trọn vẹn thư viện, công cụ định hướng và luyện tiếng Anh).',
        '- Vé trải nghiệm doanh nghiệp thực tế: 500.000đ/lượt (tiền xe di chuyển tính riêng).',
        '',
        'Việc làm ngay: Bạn có thể vào mục "Trải nghiệm doanh nghiệp" để xem lịch các đợt đang mở phù hợp với lịch học và điều kiện gia đình.',
        'Bạn đang muốn trải nghiệm thực tế ở nhóm nghề nào trước tiên?',
      ].join('\n');
    } else if (isRiasecQuery) {
      rulesAnswer = [
        'Khung RIASEC của Holland chia sở thích nghề nghiệp thành 6 nhóm: R (Kỹ thuật/Thực tế), I (Nghiên cứu), A (Nghệ thuật), S (Xã hội), E (Quản lý/Kinh doanh), C (Nghiệp vụ/Quy củ).',
        studentContext.hasRiasec
          ? `Trên hồ sơ Chạm Việc, kết quả hiện tại của bạn là: ${studentContext.riasecSummary}.`
          : 'Hiện hồ sơ của bạn chưa có kết quả RIASEC.',
        '',
        'Việc làm ngay: Vào mục "Hiểu bản thân" để làm hoặc cập nhật bài RIASEC, kết hợp luyện 10 phút tiếng Anh mỗi ngày trên Chạm Việc.',
        'Bạn thấy bản thân mình nổi trội hơn ở việc làm với máy móc, con số, ý tưởng hay con người?',
      ].join('\n');
    } else if (triedNames.length > 0) {
      rulesAnswer = [
        `Dựa trên nhật ký bạn vừa thử (${triedNames.join(', ')}) và ${studentContext.gradeLabel}, Lumi gợi ý theo câu hỏi "${rawQuestion}":`,
        `- Soi cảm nhận: Hãy nhìn lại phần việc nào khiến bạn tự tin nhất và phần nào khiến bạn hụt hơi, nhớ là không có nghề nào "chắc chắn hợp 100%" nếu chưa kiểm chứng thêm.`,
        `- Kết nối hành trình 5 bước: Từ nhật ký thử nghề, bạn có thể rà lại hồ sơ RIASEC và luyện 10 phút tiếng Anh mỗi ngày để sẵn sàng cho bước trải nghiệm thực tế.`,
        '',
        'Việc làm ngay: Ghi xuống 2 câu hỏi bạn thắc mắc nhất để chuẩn bị cho buổi "Gặp doanh nghiệp" hoặc đọc thêm trong kho 203 nghề của Chạm Việc.',
        'Điều gì ở những tình huống vừa thử khiến bạn muốn tìm hiểu sâu thêm hôm nay?',
      ].join('\n');
    } else {
      rulesAnswer = [
        `Lumi chào bạn! Hiện bạn đang ở ${studentContext.gradeLabel} và ${
          studentContext.hasRiasec
            ? `đã có kết quả RIASEC (${studentContext.riasecSummary}).`
            : 'chưa hoàn thành bài trắc nghiệm RIASEC trên Chạm Việc.'
        }`,
        `- ${getGradePriorityTip(studentContext)}`,
        '- Bạn có thể đi theo 5 bước: Hiểu mình (RIASEC) -> Kho 203 nghề -> Thử nghề 3D/tình huống -> Trải nghiệm doanh nghiệp -> Báo cáo kế hoạch.',
        '',
        'Việc làm ngay: Chọn 1 tình huống mô phỏng ngay phía trên (như Điều phối vận hành hoặc Chăm sóc khách hàng) để thử phản xạ thực tế trong 3 phút.',
        'Hôm nay bạn muốn Lumi thắp sáng cho câu hỏi về chọn tổ hợp môn, chọn nghề hay điểm chuẩn?',
      ].join('\n');
    }

    let mode = 'rules';
    let message = rulesAnswer;
    let fallbackReason = null;

    if (useGemini) {
      const admissionGroundingText =
        admissionMatches.length > 0
          ? admissionMatches
              .map(
                (m) =>
                  `- ${m.universityName} | ${m.majorName} | Năm ${m.year} | ${m.scoreType === 'floor' ? 'Điểm sàn' : 'Điểm chuẩn'}: ${m.cutoffScore} (${m.scoreScale}) | Phương thức: ${m.method} | Nguồn: ${m.sourceDocument}`
              )
              .join('\n')
          : 'Không có bản ghi điểm chuẩn nào khớp trực tiếp trong kho xác minh.';

      const geminiResult = await callGeminiPlainText({
        systemInstruction: buildLumiSystemPrompt(
          studentContext,
          'Nếu học sinh hỏi về điểm chuẩn, CHỈ được nêu số liệu nằm trong phần dữ liệu xác minh được cung cấp; nếu không có, phải nói rõ chưa có dữ liệu xác minh trong hệ thống và khuyên bạn kiểm tra mục Điểm chuẩn & Trường hoặc cổng thông tin chính thức của trường. Kết thúc bằng 1 việc làm ngay và 1 câu hỏi mở.'
        ),
        prompt: `Nhật ký thử nghề của học sinh trên Chạm Việc:\n${trialSummary}\n\nDữ liệu điểm chuẩn xác minh liên quan (nếu có):\n${admissionGroundingText}\n\nCâu hỏi của học sinh: "${rawQuestion}"\n\nHãy trả lời ngắn gọn tối đa ~150 từ, dễ đọc trên điện thoại.`,
      });

      if (geminiResult.ok) {
        mode = 'gemini';
        message = geminiResult.text;
      } else {
        fallbackReason = geminiResult.reason;
      }
    }

    const suggestedQuestions =
      triedNames.length > 0
        ? [
            `Kỹ năng nào quan trọng nhất cho nghề ${triedNames[triedNames.length - 1]}?`,
            'Áp lực thường ngày của nghề mình vừa thử là gì?',
            'Điểm chuẩn ngành Công nghệ thông tin ĐH Công nghệ ĐHQGHN năm 2024?',
          ]
        : [
            studentContext.hasRiasec
              ? 'Dựa vào hồ sơ của mình, bước tiếp theo nên thử nghề nào?'
              : 'Khung RIASEC của Holland giúp mình hiểu bản thân như thế nào?',
            'Điểm chuẩn ngành Công nghệ thông tin ĐH Công nghệ ĐHQGHN năm 2024 là bao nhiêu?',
          ];

    return {
      status: 200,
      body: {
        ok: true,
        action: 'ask',
        mode,
        fallbackReason,
        message,
        suggestedQuestions,
        progress,
      },
    };
  }

  if (action === 'visit') {
    const fallbackCareerId =
      progress.completedCareers[progress.completedCareers.length - 1]?.careerId ||
      progress.intake?.careerId ||
      CAREERS[0].id;
    const career = getCareerById(input.careerId || fallbackCareerId);

    if (!career) {
      return {
        status: 400,
        body: {
          ok: false,
          error: 'INVALID_CAREER',
          message: 'Không tìm thấy nghề phù hợp để chuẩn bị câu hỏi.',
        },
      };
    }

    const triedEntry = progress.completedCareers.find((item) => item.careerId === career.id);
    let mode = 'rules';
    let questions = [...career.visitQuestions];
    let checklist = [...career.visitChecklist];
    let message = [
      `Lumi giúp bạn chuẩn bị cho Bước 4 (Trải nghiệm thật tại doanh nghiệp) với nghề "${career.title}":`,
      triedEntry
        ? `- Gắn với trải nghiệm của bạn: Bạn vừa thử tình huống và cảm nhận "${triedEntry.feeling}". Hãy mang theo các câu hỏi dưới đây để kiểm chứng ngoài thực tế.`
        : '- Mẹo từ Lumi: Hãy chọn sẵn 2–3 câu hỏi dưới đây để trao đổi với anh/chị hướng dẫn khi tham gia đợt trải nghiệm.',
      '- Lưu ý: Vé trải nghiệm doanh nghiệp trên Chạm Việc có mức phí 500.000đ/lượt (tiền xe tính riêng). Bước chuẩn bị câu hỏi này không tự tạo lịch hẹn hay giữ chỗ thay bạn.',
      '',
      'Việc làm ngay: Đánh dấu 2 câu hỏi bạn tò mò nhất rồi mở trang Trải nghiệm doanh nghiệp để xem lịch thực tế.',
      'Bạn muốn kiểm chứng điều gì nhất khi được bước vào môi trường làm việc thật?',
    ].join('\n');
    let fallbackReason = null;

    if (useGemini) {
      const geminiResult = await callGeminiPlainText({
        systemInstruction: buildLumiSystemPrompt(
          studentContext,
          'Chỉ giúp chuẩn bị câu hỏi và dặn dò quan sát lịch sự khi gặp người làm nghề; không tự bịa lịch hẹn hay tên doanh nghiệp chưa duyệt; kết thúc bằng 1 việc làm ngay và 1 câu hỏi mở.'
        ),
        prompt: `Học sinh đang chuẩn bị câu hỏi cho nghề "${career.title}". ${
          triedEntry
            ? `Trong tình huống mô phỏng bạn đã chọn "${triedEntry.choiceLabel}" và cảm nhận "${triedEntry.feeling}".`
            : 'Học sinh chưa thử tình huống này.'
        } Hãy viết 2-3 câu dặn dò cách quan sát thực tế và đặt câu hỏi lịch sự khi đi trải nghiệm.`,
      });
      if (geminiResult.ok) {
        mode = 'gemini';
        message = `${geminiResult.text}\n\nLưu ý: Bước này chỉ chuẩn bị câu hỏi, không tạo lịch hay giữ chỗ tự động.`;
      } else {
        fallbackReason = geminiResult.reason;
      }
    }

    return {
      status: 200,
      body: {
        ok: true,
        action: 'visit',
        mode,
        fallbackReason,
        career: { id: career.id, title: career.title },
        checklist,
        questions,
        message,
        canOpenEnterpriseTab: true,
        progress,
      },
    };
  }

  return {
    status: 400,
    body: {
      ok: false,
      error: 'UNKNOWN_ACTION',
      message: 'Hành động không được hỗ trợ.',
    },
  };
}
