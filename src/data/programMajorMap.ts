import type {
  AdmissionRecord,
  CanonicalMajor,
  ProgramMajorMappingResult,
  UniversityProgram,
} from '../types/index.ts';
import { MAJORS_DATA, getCanonicalMajorById, getCanonicalMajorByOfficialCode } from './majors.ts';

/**
 * Extracts a strict 7-digit MOET Circular 09/2022/TT-BGDĐT code from an admission or major code.
 * Accepts common university prefixes/suffixes (e.g. "7420201T", "BC7320104", "7720101TH", "7310101P1", "731010201").
 * Rejects pilot/non-numeric codes such as "75202A1" so they are never silently coerced.
 */
export function extractStrictMoetCode(rawCode: string | undefined | null): string | null {
  if (!rawCode) return null;
  const trimmed = rawCode.trim();
  if (!trimmed) return null;
  // Standard 7-digit MOET higher-education codes begin with '7' followed by 6 digits.
  // Allows common institutional prefixes (e.g. "BC7320104", "QHF7220201", "SPK-7480201")
  // and track suffixes (e.g. "7420201T", "7480201_CLC", "7480201-E", "731010201"),
  // while strictly rejecting pilot/alphanumeric-inside-code values such as "75202A1".
  const match = trimmed.match(/^(?:[A-Z]{2,4}[-_]?)?(7\d{6})(?:$|[-_]?[A-Za-z0-9]{1,8}$)/);
  return match ? match[1] : null;
}

interface VerifiedOverrideEntry {
  canonicalMajorId: string;
  evidence: string;
}

/**
 * Audited institutional-code -> canonical MOET major overrides for universities that publish
 * institutional admission codes (e.g. HUST, UET-VNU, HCMUT, TMU, FTU, AJC, VNUA, NEU).
 * Multi-major admission groups, dual-degree combinations, and pilot codes are intentionally excluded.
 */
export const VERIFIED_PROGRAM_OVERRIDES: Record<string, VerifiedOverrideEntry> = {
  // HUST (Đại học Bách khoa Hà Nội)
  'hust:IT1': { canonicalMajorId: 'khmt', evidence: 'HUST IT1 — CNTT: Khoa học Máy tính (7480101)' },
  'hust:TROY-IT': { canonicalMajorId: 'khmt', evidence: 'HUST TROY-IT — Khoa học máy tính hợp tác ĐH Troy (7480101)' },
  'hust:IT2': { canonicalMajorId: 'kt-may-tinh', evidence: 'HUST IT2 — CNTT: Kỹ thuật Máy tính (7480106)' },
  'hust:IT-E6': { canonicalMajorId: 'cntt', evidence: 'HUST IT-E6 — Công nghệ thông tin Việt - Nhật (7480201)' },
  'hust:IT-E7': { canonicalMajorId: 'cntt', evidence: 'HUST IT-E7 — Công nghệ thông tin Global ICT (7480201)' },
  'hust:IT-EP': { canonicalMajorId: 'cntt', evidence: 'HUST IT-EP — Công nghệ thông tin Việt - Pháp (7480201)' },
  'hust:IT-E15': { canonicalMajorId: 'attt', evidence: 'HUST IT-E15 — An toàn không gian số / Cyber Security (7480202)' },
  'hust:EE1': { canonicalMajorId: 'kt-dien', evidence: 'HUST EE1 — Kỹ thuật Điện (7520201)' },
  'hust:EE-E18': { canonicalMajorId: 'kt-dien', evidence: 'HUST EE-E18 — Hệ thống điện và năng lượng tái tạo thuộc ngành Kỹ thuật điện (7520201)' },
  'hust:EE2': { canonicalMajorId: 'kt-dk-tdh', evidence: 'HUST EE2 — Kỹ thuật Điều khiển - Tự động hoá (7520216)' },
  'hust:EE-E8': { canonicalMajorId: 'kt-dk-tdh', evidence: 'HUST EE-E8 — Kỹ thuật Điều khiển - Tự động hoá CT tiên tiến (7520216)' },
  'hust:ET1': { canonicalMajorId: 'kt-dien-tu-vt', evidence: 'HUST ET1 — Kỹ thuật Điện tử - Viễn thông (7520207)' },
  'hust:ET-E4': { canonicalMajorId: 'kt-dien-tu-vt', evidence: 'HUST ET-E4 — Kỹ thuật Điện tử - Viễn thông CT tiên tiến (7520207)' },
  'hust:ET-LUH': { canonicalMajorId: 'kt-dien-tu-vt', evidence: 'HUST ET-LUH — Điện tử - Viễn thông hợp tác ĐH Leibniz Hannover (7520207)' },
  'hust:ME1': { canonicalMajorId: 'kt-co-dien-tu', evidence: 'HUST ME1 — Kỹ thuật Cơ điện tử (7520114)' },
  'hust:ME-E1': { canonicalMajorId: 'kt-co-dien-tu', evidence: 'HUST ME-E1 — Kỹ thuật Cơ điện tử CT tiên tiến (7520114)' },
  'hust:ME-LUH': { canonicalMajorId: 'kt-co-dien-tu', evidence: 'HUST ME-LUH — Cơ điện tử hợp tác ĐH Leibniz Hannover (7520114)' },
  'hust:ME-NUT': { canonicalMajorId: 'kt-co-dien-tu', evidence: 'HUST ME-NUT — Cơ điện tử hợp tác ĐH Nagaoka (7520114)' },
  'hust:ME2': { canonicalMajorId: 'kt-co-khi', evidence: 'HUST ME2 — Kỹ thuật Cơ khí (7520103)' },
  'hust:ME-GU': { canonicalMajorId: 'kt-co-khi', evidence: 'HUST ME-GU — Cơ khí - Chế tạo máy hợp tác ĐH Griffith (7520103)' },
  'hust:TE1': { canonicalMajorId: 'kt-o-to', evidence: 'HUST TE1 — Kỹ thuật Ô tô (7520130)' },
  'hust:TEE2': { canonicalMajorId: 'kt-o-to', evidence: 'HUST TEE2 — Kỹ thuật Ô tô CT tiên tiến (7520130)' },
  'hust:HE1': { canonicalMajorId: 'kt-nhiet', evidence: 'HUST HE1 — Kỹ thuật Nhiệt (7520115)' },
  'hust:EV1': { canonicalMajorId: 'kt-moi-truong', evidence: 'HUST EV1 — Kỹ thuật Môi trường (7520320)' },
  'hust:EM1': { canonicalMajorId: 'quan-ly-nang-luong', evidence: 'HUST EM1 — Quản lý năng lượng (7510602)' },
  'hust:EM-E14': { canonicalMajorId: 'logistics', evidence: 'HUST EM-E14 — Logistics và Quản lý chuỗi cung ứng (7510605)' },
  'hust:EM3': { canonicalMajorId: 'qtkd', evidence: 'HUST EM3 — Quản trị kinh doanh (7340101)' },
  'hust:EM5': { canonicalMajorId: 'tckt', evidence: 'HUST EM5 — Tài chính - Ngân hàng (7340201)' },
  'hust:EM-E17': { canonicalMajorId: 'ke-toan', evidence: 'HUST EM-E17 — Kế toán CT tiên tiến (7340301)' },
  'hust:FL1': { canonicalMajorId: 'nna', evidence: 'HUST FL1 — Tiếng Anh KHKT và Công nghệ thuộc ngành Ngôn ngữ Anh (7220201)' },
  'hust:FL2': { canonicalMajorId: 'nna', evidence: 'HUST FL2 — Tiếng Anh chuyên nghiệp quốc tế thuộc ngành Ngôn ngữ Anh (7220201)' },
  'hust:FL3': { canonicalMajorId: 'nnt', evidence: 'HUST FL3 — Tiếng Trung Khoa học và Công nghệ thuộc ngành Ngôn ngữ Trung Quốc (7220204)' },

  // UET-VNU (Trường ĐH Công nghệ – ĐHQGHN)
  'uet-vnu:CN1': { canonicalMajorId: 'cntt', evidence: 'UET CN1 — Công nghệ thông tin (7480201)' },
  'uet-vnu:CN2': { canonicalMajorId: 'kt-may-tinh', evidence: 'UET CN2 — Kỹ thuật máy tính (7480106)' },
  'uet-vnu:CN5': { canonicalMajorId: 'ktxd', evidence: 'UET CN5 — Kỹ thuật xây dựng (7580201)' },
  'uet-vnu:CN6': { canonicalMajorId: 'kt-co-dien-tu', evidence: 'UET CN6 — Kỹ thuật cơ điện tử (7520114)' },
  'uet-vnu:CN8': { canonicalMajorId: 'khmt', evidence: 'UET CN8 — Khoa học máy tính (7480101)' },
  'uet-vnu:CN9': { canonicalMajorId: 'kt-dien-tu-vt', evidence: 'UET CN9 — Kỹ thuật điện tử - viễn thông (7520207)' },
  'uet-vnu:CN11': { canonicalMajorId: 'kt-dk-tdh', evidence: 'UET CN11 — Kỹ thuật điều khiển và tự động hoá (7520216)' },
  'uet-vnu:CN12': { canonicalMajorId: 'tri-tue-nhan-tao', evidence: 'UET CN12 — Trí tuệ nhân tạo (7480107)' },
  'uet-vnu:CN20': { canonicalMajorId: 'khoa-hoc-du-lieu', evidence: 'UET CN20 — Khoa học dữ liệu (7460108)' },
  'uet-vnu:CN21': { canonicalMajorId: 'cong-nghe-sinh-hoc', evidence: 'UET CN21 — Công nghệ sinh học (7420201)' },

  // HCMUT (Trường ĐH Bách khoa – ĐHQG TP.HCM) — excludes multi-major admission groups (108, 114, 115, 125, 128...)
  'hcmut-vnuhcm:106': { canonicalMajorId: 'khmt', evidence: 'HCMUT 106 — Khoa học Máy tính (7480101)' },
  'hcmut-vnuhcm:206': { canonicalMajorId: 'khmt', evidence: 'HCMUT 206 — Khoa học Máy tính giảng dạy tiếng Anh (7480101)' },
  'hcmut-vnuhcm:266': { canonicalMajorId: 'khmt', evidence: 'HCMUT 266 — Khoa học Máy tính định hướng Nhật Bản (7480101)' },
  'hcmut-vnuhcm:306': { canonicalMajorId: 'khmt', evidence: 'HCMUT 306 — Khoa học Máy tính chuyển tiếp quốc tế (7480101)' },
  'hcmut-vnuhcm:107': { canonicalMajorId: 'kt-may-tinh', evidence: 'HCMUT 107 — Kỹ thuật Máy tính (7480106)' },
  'hcmut-vnuhcm:207': { canonicalMajorId: 'kt-may-tinh', evidence: 'HCMUT 207 — Kỹ thuật Máy tính giảng dạy tiếng Anh (7480106)' },
  'hcmut-vnuhcm:307': { canonicalMajorId: 'kt-may-tinh', evidence: 'HCMUT 307 — Kỹ thuật Máy tính chuyển tiếp quốc tế (7480106)' },
  'hcmut-vnuhcm:109': { canonicalMajorId: 'kt-co-khi', evidence: 'HCMUT 109 — Kỹ thuật Cơ khí (7520103)' },
  'hcmut-vnuhcm:209': { canonicalMajorId: 'kt-co-khi', evidence: 'HCMUT 209 — Kỹ thuật Cơ khí giảng dạy tiếng Anh (7520103)' },
  'hcmut-vnuhcm:309': { canonicalMajorId: 'kt-co-khi', evidence: 'HCMUT 309 — Kỹ thuật Cơ khí chuyển tiếp quốc tế (7520103)' },
  'hcmut-vnuhcm:110': { canonicalMajorId: 'kt-co-dien-tu', evidence: 'HCMUT 110 — Kỹ thuật Cơ Điện tử (7520114)' },
  'hcmut-vnuhcm:210': { canonicalMajorId: 'kt-co-dien-tu', evidence: 'HCMUT 210 — Kỹ thuật Cơ Điện tử giảng dạy tiếng Anh (7520114)' },
  'hcmut-vnuhcm:310': { canonicalMajorId: 'kt-co-dien-tu', evidence: 'HCMUT 310 — Kỹ thuật Cơ Điện tử chuyển tiếp quốc tế (7520114)' },
  'hcmut-vnuhcm:117': { canonicalMajorId: 'kien-truc', evidence: 'HCMUT 117 — Kiến trúc (7580101)' },
  'hcmut-vnuhcm:140': { canonicalMajorId: 'kt-nhiet', evidence: 'HCMUT 140 — Kỹ thuật Nhiệt (7520115)' },
  'hcmut-vnuhcm:142': { canonicalMajorId: 'kt-o-to', evidence: 'HCMUT 142 — Kỹ thuật Ô tô (7520130)' },
  'hcmut-vnuhcm:242': { canonicalMajorId: 'kt-o-to', evidence: 'HCMUT 242 — Kỹ thuật Ô tô giảng dạy tiếng Anh (7520130)' },
  'hcmut-vnuhcm:342': { canonicalMajorId: 'kt-o-to', evidence: 'HCMUT 342 — Kỹ thuật Ô tô chuyển tiếp quốc tế (7520130)' },
  'hcmut-vnuhcm:146': { canonicalMajorId: 'khoa-hoc-du-lieu', evidence: 'HCMUT 146 — Khoa học Dữ liệu (7460108)' },
  'hcmut-vnuhcm:251': { canonicalMajorId: 'khoa-hoc-du-lieu', evidence: 'HCMUT 251 — Khoa học Dữ liệu giảng dạy tiếng Anh (7460108)' },
  'hcmut-vnuhcm:153': { canonicalMajorId: 'qtkd', evidence: 'HCMUT 153 — Quản trị Kinh doanh (7340101)' },
  'hcmut-vnuhcm:218': { canonicalMajorId: 'cong-nghe-sinh-hoc', evidence: 'HCMUT 218 — Công nghệ Sinh học giảng dạy tiếng Anh (7420201)' },
  'hcmut-vnuhcm:228': { canonicalMajorId: 'logistics', evidence: 'HCMUT 228 — Logistics và Quản lý Chuỗi Cung ứng (7510605)' },
  'hcmut-vnuhcm:315': { canonicalMajorId: 'ktxd', evidence: 'HCMUT 315 — Kỹ thuật Xây dựng chuyển tiếp quốc tế (7580201)' },
  'hcmut-vnuhcm:406': { canonicalMajorId: 'tri-tue-nhan-tao', evidence: 'HCMUT 406 — Trí tuệ Nhân tạo liên kết UTS (7480107)' },
  'hcmut-vnuhcm:416': { canonicalMajorId: 'cntt', evidence: 'HCMUT 416 — Công nghệ Thông tin liên kết UTS (7480201)' },

  // TMU (Trường ĐH Thương mại)
  'tmu:TM01': { canonicalMajorId: 'qtkd', evidence: 'TMU TM01 — Quản trị kinh doanh (7340101)' },
  'tmu:TM02': { canonicalMajorId: 'qtkd', evidence: 'TMU TM02 — Quản trị kinh doanh IPOP (7340101)' },
  'tmu:TM03': { canonicalMajorId: 'qtkd', evidence: 'TMU TM03 — Quản trị kinh doanh - Khởi nghiệp (7340101)' },
  'tmu:TM42': { canonicalMajorId: 'qtkd', evidence: 'TMU TM42 — Quản trị kinh doanh Tiếng Pháp thương mại (7340101)' },
  'tmu:TM45': { canonicalMajorId: 'qtkd', evidence: 'TMU TM45 — Quản trị kinh doanh CT tiên tiến (7340101)' },
  'tmu:TM06': { canonicalMajorId: 'quan-tri-du-lich', evidence: 'TMU TM06 — Quản trị dịch vụ du lịch và lữ hành (7810103)' },
  'tmu:TM50': { canonicalMajorId: 'quan-tri-du-lich', evidence: 'TMU TM50 — Quản trị dịch vụ du lịch và lữ hành IPOP (7810103)' },
  'tmu:TM07': { canonicalMajorId: 'marketing', evidence: 'TMU TM07 — Marketing thương mại (7340115)' },
  'tmu:TM08': { canonicalMajorId: 'marketing', evidence: 'TMU TM08 — Marketing thương mại IPOP (7340115)' },
  'tmu:TM09': { canonicalMajorId: 'marketing', evidence: 'TMU TM09 — Marketing số (7340115)' },
  'tmu:TM10': { canonicalMajorId: 'marketing', evidence: 'TMU TM10 — Quản trị thương hiệu thuộc ngành Marketing (7340115)' },
  'tmu:TM11': { canonicalMajorId: 'marketing', evidence: 'TMU TM11 — Quản trị thương hiệu IPOP thuộc ngành Marketing (7340115)' },
  'tmu:TM12': { canonicalMajorId: 'ke-toan', evidence: 'TMU TM12 — Kế toán doanh nghiệp (7340301)' },
  'tmu:TM13': { canonicalMajorId: 'ke-toan', evidence: 'TMU TM13 — Kế toán tích hợp ICAEW CFAB (7340301)' },
  'tmu:TM14': { canonicalMajorId: 'ke-toan', evidence: 'TMU TM14 — Kế toán công (7340301)' },
  'tmu:TM17': { canonicalMajorId: 'logistics', evidence: 'TMU TM17 — Logistics và Quản lý chuỗi cung ứng (7510605)' },
  'tmu:TM18': { canonicalMajorId: 'logistics', evidence: 'TMU TM18 — Logistics và Quản lý chuỗi cung ứng IPOP (7510605)' },
  'tmu:TM48': { canonicalMajorId: 'logistics', evidence: 'TMU TM48 — Logistics và Quản lý vận tải đa phương thức (7510605)' },
  'tmu:TM19': { canonicalMajorId: 'kdqt', evidence: 'TMU TM19 — Kinh doanh quốc tế (7340120)' },
  'tmu:TM20': { canonicalMajorId: 'kdqt', evidence: 'TMU TM20 — Kinh doanh quốc tế IPOP (7340120)' },
  'tmu:TM24': { canonicalMajorId: 'tckt', evidence: 'TMU TM24 — Tài chính - Ngân hàng (7340201)' },
  'tmu:TM25': { canonicalMajorId: 'tckt', evidence: 'TMU TM25 — Tài chính - Ngân hàng IPOP (7340201)' },
  'tmu:TM26': { canonicalMajorId: 'tckt', evidence: 'TMU TM26 — Tài chính công thuộc ngành Tài chính - Ngân hàng (7340201)' },
  'tmu:TM27': { canonicalMajorId: 'tckt', evidence: 'TMU TM27 — Công nghệ tài chính ngân hàng thuộc ngành Tài chính - Ngân hàng (7340201)' },
  'tmu:TM28': { canonicalMajorId: 'tmdt', evidence: 'TMU TM28 — Thương mại điện tử (7340122)' },
  'tmu:TM29': { canonicalMajorId: 'tmdt', evidence: 'TMU TM29 — Thương mại điện tử IPOP (7340122)' },
  'tmu:TM30': { canonicalMajorId: 'tmdt', evidence: 'TMU TM30 — Kinh doanh số thuộc ngành Thương mại điện tử (7340122)' },
  'tmu:TM33': { canonicalMajorId: 'nna', evidence: 'TMU TM33 — Ngôn ngữ Anh (7220201)' },
  'tmu:TM40': { canonicalMajorId: 'nnt', evidence: 'TMU TM40 — Ngôn ngữ Trung Quốc (7220204)' },
  'tmu:TM41': { canonicalMajorId: 'nnt', evidence: 'TMU TM41 — Ngôn ngữ Trung Quốc IPOP (7220204)' },
  'tmu:TM51': { canonicalMajorId: 'khmt', evidence: 'TMU TM51 — Khoa học máy tính (7480101)' },

  // FTU (Trường ĐH Ngoại thương) — single-major institutional codes only
  'ftu:NTHKT03': { canonicalMajorId: 'logistics', evidence: 'FTU NTHKT03 — Logistics toàn cầu và đổi mới chuỗi cung ứng (7510605)' },
  'ftu:NTSKT02': { canonicalMajorId: 'logistics', evidence: 'FTU NTSKT02 — Logistics toàn cầu và đổi mới chuỗi cung ứng CSII (7510605)' },
  'ftu:NTHKD06': { canonicalMajorId: 'kdqt', evidence: 'FTU NTHKD06 — Kinh doanh quốc tế (7340120)' },
  'ftu:NTHQT09': { canonicalMajorId: 'qtkd', evidence: 'FTU NTHQT09 — Quản trị kinh doanh CT tiên tiến (7340101)' },
  'ftu:NTSQT03': { canonicalMajorId: 'qtkd', evidence: 'FTU NTSQT03 — Quản trị kinh doanh CSII (7340101)' },
  'ftu:NTHTC14': { canonicalMajorId: 'tckt', evidence: 'FTU NTHTC14 — Tài chính - Ngân hàng CT tiên tiến (7340201)' },
  'ftu:NTSTC05': { canonicalMajorId: 'tckt', evidence: 'FTU NTSTC05 — Tài chính - Ngân hàng CSII (7340201)' },
  'ftu:NTHNN19': { canonicalMajorId: 'nna', evidence: 'FTU NTHNN19 — Tiếng Anh thương mại thuộc ngành Ngôn ngữ Anh (7220201)' },
  'ftu:NTHNN20': { canonicalMajorId: 'nnt', evidence: 'FTU NTHNN20 — Tiếng Trung thương mại thuộc ngành Ngôn ngữ Trung Quốc (7220204)' },

  // AJC (Học viện Báo chí và Tuyên truyền)
  'ajc:BC602': { canonicalMajorId: 'bao-chi', evidence: 'AJC BC602 — Báo chí, chuyên ngành Báo in (7320101)' },
  'ajc:BC603': { canonicalMajorId: 'bao-chi', evidence: 'AJC BC603 — Báo chí, chuyên ngành Ảnh báo chí (7320101)' },
  'ajc:BC604': { canonicalMajorId: 'bao-chi', evidence: 'AJC BC604 — Báo chí, chuyên ngành Báo phát thanh (7320101)' },
  'ajc:BC605': { canonicalMajorId: 'bao-chi', evidence: 'AJC BC605 — Báo chí, chuyên ngành Báo truyền hình (7320101)' },
  'ajc:BC606': { canonicalMajorId: 'bao-chi', evidence: 'AJC BC606 — Báo chí, chuyên ngành Quay phim truyền hình (7320101)' },
  'ajc:BC607': { canonicalMajorId: 'bao-chi', evidence: 'AJC BC607 — Báo chí, chuyên ngành Báo mạng điện tử (7320101)' },

  // VNUA (Học viện Nông nghiệp Việt Nam) — single-major codes only (excludes multi-major HVN02, HVN04, HVN06, HVN08, HVN09, HVN11, HVN15)
  'vnua:HVN05': { canonicalMajorId: 'kt-co-khi', evidence: 'VNUA HVN05 — Kỹ thuật cơ khí (7520103)' },
  'vnua:HVN07': { canonicalMajorId: 'logistics', evidence: 'VNUA HVN07 — Logistics và Quản lý chuỗi cung ứng (7510605)' },
  'vnua:HVN13': { canonicalMajorId: 'luat', evidence: 'VNUA HVN13 — Luật (7380101)' },
  'vnua:HVN17': { canonicalMajorId: 'nna', evidence: 'VNUA HVN17 — Ngôn ngữ Anh (7220201)' },
  'vnua:HVN18': { canonicalMajorId: 'nnt', evidence: 'VNUA HVN18 — Ngôn ngữ Trung Quốc (7220204)' },

  // NEU (ĐH Kinh tế Quốc dân) — single-major EP/EBBA codes only (excludes multi-major CLC1..3, TT1..2)
  'neu:EP04': { canonicalMajorId: 'ke-toan', evidence: 'NEU EP04 — Kế toán tích hợp ICAEW CFAB (7340301)' },
  'neu:EP14': { canonicalMajorId: 'logistics', evidence: 'NEU EP14 — Logistics và Quản lý chuỗi cung ứng LSIC (7510605)' },
  'neu:EP15': { canonicalMajorId: 'khoa-hoc-du-lieu', evidence: 'NEU EP15 — Khoa học dữ liệu (7460108)' },
  'neu:EP16': { canonicalMajorId: 'tri-tue-nhan-tao', evidence: 'NEU EP16 — Trí tuệ nhân tạo (7480107)' },
  'neu:EP17': { canonicalMajorId: 'ktpm', evidence: 'NEU EP17 — Kỹ thuật phần mềm (7480103)' },
  'neu:EP19': { canonicalMajorId: 'marketing', evidence: 'NEU EP19 — Công nghệ Marketing (7340115)' },
  'neu:EP20': { canonicalMajorId: 'logistics', evidence: 'NEU EP20 — Công nghệ Logistics và quản trị chuỗi cung ứng (7510605)' },
  'neu:EP31': { canonicalMajorId: 'tckt', evidence: 'NEU EP31 — Thẩm định giá thuộc ngành Tài chính - Ngân hàng (7340201)' },
  'neu:EBBA': { canonicalMajorId: 'qtkd', evidence: 'NEU EBBA — Quản trị kinh doanh E-BBA (7340101)' },
};

const MULTI_MAJOR_NAME_PATTERN =
  /^(?:nhóm ngành|các chương trình:|song ngành|chương trình tích hợp)\b/i;

function normalizeExactTitle(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFC')
    .replace(/[–—-]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

const EXACT_OFFICIAL_TITLE_INDEX = new Map<string, CanonicalMajor>();
for (const major of MAJORS_DATA) {
  if (!major.isCompositeLabel && major.officialCode && major.officialName) {
    EXACT_OFFICIAL_TITLE_INDEX.set(normalizeExactTitle(major.officialName), major);
  }
}

/**
 * Deterministic, evidence-based mapper from a university program/group/specialization entry
 * to a canonical MOET major ID. Never uses loose 2-way substring guessing.
 */
export function mapProgramToCanonicalMajor(program: UniversityProgram): ProgramMajorMappingResult {
  if (program.kind === 'group' || MULTI_MAJOR_NAME_PATTERN.test(program.name.trim())) {
    return {
      canonicalMajorId: null,
      matchConfidence: 'unmapped',
      officialCodeMatched: null,
      reason: 'Nhóm ngành hoặc cụm chương trình gộp nhiều ngành chuẩn; không gán cứng về một ngành đơn lẻ.',
    };
  }

  if (program.universityId === 'rmit-vn') {
    return {
      canonicalMajorId: null,
      matchConfidence: 'unmapped',
      officialCodeMatched: null,
      reason: 'Chương trình đại học quốc tế (RMIT Việt Nam) không dùng mã ngành 7 chữ số của Bộ GD&ĐT.',
    };
  }

  const strictCode = extractStrictMoetCode(program.admissionCode);
  if (strictCode) {
    const exactMajor = getCanonicalMajorByOfficialCode(strictCode);
    if (exactMajor) {
      return {
        canonicalMajorId: exactMajor.id,
        matchConfidence: 'exact_code',
        officialCodeMatched: exactMajor.officialCode ?? strictCode,
        reason:
          program.kind === 'specialization'
            ? `Chuyên ngành trực thuộc ngành chuẩn ${exactMajor.officialName} (${strictCode}) theo mã trường công bố.`
            : `Khớp trực tiếp mã ngành chuẩn ${strictCode} (${exactMajor.officialName}) theo Thông tư 09/2022/TT-BGDĐT.`,
      };
    }
    return {
      canonicalMajorId: null,
      matchConfidence: 'unmapped',
      officialCodeMatched: strictCode,
      reason: `Mã ngành chuẩn ${strictCode} chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường.`,
    };
  }

  const overrideKey = `${program.universityId}:${(program.admissionCode || '').trim()}`;
  const override = VERIFIED_PROGRAM_OVERRIDES[overrideKey];
  if (override && getCanonicalMajorById(override.canonicalMajorId)) {
    const major = getCanonicalMajorById(override.canonicalMajorId)!;
    return {
      canonicalMajorId: major.id,
      matchConfidence: 'verified_override',
      officialCodeMatched: major.officialCode ?? null,
      reason: `Ánh xạ đối chiếu xác minh: ${override.evidence}.`,
    };
  }

  if (/7\d{4}[A-Za-z]\d/.test(program.admissionCode || '')) {
    return {
      canonicalMajorId: null,
      matchConfidence: 'unmapped',
      officialCodeMatched: null,
      reason: `Mã thí điểm/riêng của trường (${program.admissionCode}); chưa có mã 7 chữ số chuẩn Thông tư 09/2022/TT-BGDĐT.`,
    };
  }

  return {
    canonicalMajorId: null,
    matchConfidence: 'unmapped',
    officialCodeMatched: null,
    reason: 'Chương trình dùng mã xét tuyển riêng hoặc liên ngành chưa có bảng đối chiếu 1-1 chính thức.',
  };
}

/**
 * Deterministic canonical major resolver for AdmissionRecord entries.
 * Checks verified 7-digit MOET code first, then verified institutional override,
 * then exact official MOET major title match (never loose 2-way substring conflation!).
 */
export function mapAdmissionRecordToCanonicalMajor(
  record: Pick<AdmissionRecord, 'universityId' | 'majorCode' | 'admissionCode' | 'majorName'>,
): ProgramMajorMappingResult {
  if (MULTI_MAJOR_NAME_PATTERN.test((record.majorName || '').trim())) {
    return {
      canonicalMajorId: null,
      matchConfidence: 'unmapped',
      officialCodeMatched: null,
      reason: 'Bản ghi thuộc nhóm ngành/cụm chương trình gộp; không gán về một ngành chuẩn đơn lẻ.',
    };
  }

  const strictFromMajor = extractStrictMoetCode(record.majorCode);
  const strictFromAdmission = extractStrictMoetCode(record.admissionCode);
  const strictCode = strictFromMajor || strictFromAdmission;

  if (strictCode) {
    const exactMajor = getCanonicalMajorByOfficialCode(strictCode);
    if (exactMajor) {
      return {
        canonicalMajorId: exactMajor.id,
        matchConfidence: 'exact_code',
        officialCodeMatched: exactMajor.officialCode ?? strictCode,
        reason: `Khớp mã ngành chuẩn ${strictCode} (${exactMajor.officialName}).`,
      };
    }
    return {
      canonicalMajorId: null,
      matchConfidence: 'unmapped',
      officialCodeMatched: strictCode,
      reason: `Mã ngành ${strictCode} ngoài bộ ngành trọng tâm hiện tại.`,
    };
  }

  const candidates = [record.admissionCode, record.majorCode]
    .map((c) => (c || '').trim())
    .filter(Boolean);

  for (const code of candidates) {
    const override = VERIFIED_PROGRAM_OVERRIDES[`${record.universityId}:${code}`];
    if (override && getCanonicalMajorById(override.canonicalMajorId)) {
      const major = getCanonicalMajorById(override.canonicalMajorId)!;
      return {
        canonicalMajorId: major.id,
        matchConfidence: 'verified_override',
        officialCodeMatched: major.officialCode ?? null,
        reason: `Ánh xạ mã xét tuyển trường: ${override.evidence}.`,
      };
    }
  }

  // Exact official MOET title match ONLY (never substring matching!)
  const exactTitleMajor = EXACT_OFFICIAL_TITLE_INDEX.get(normalizeExactTitle(record.majorName || ''));
  if (exactTitleMajor) {
    return {
      canonicalMajorId: exactTitleMajor.id,
      matchConfidence: 'verified_override',
      officialCodeMatched: exactTitleMajor.officialCode ?? null,
      reason: `Khớp chính xác tên ngành chuẩn "${exactTitleMajor.officialName}" (${exactTitleMajor.officialCode}).`,
    };
  }

  return {
    canonicalMajorId: null,
    matchConfidence: 'unmapped',
    officialCodeMatched: null,
    reason: 'Bản ghi dùng mã xét tuyển hoặc tên chương trình riêng chưa ánh xạ 1-1 tới mã ngành chuẩn.',
  };
}

export interface UnmappedProgramEntry {
  id: string;
  universityId: string;
  admissionCode: string;
  name: string;
  kind: UniversityProgram['kind'];
  reason: string;
  officialCodeMatched?: string | null;
}

export function getUnmappedPrograms(programs: UniversityProgram[]): UnmappedProgramEntry[] {
  const unmapped: UnmappedProgramEntry[] = [];
  for (const program of programs) {
    const result = mapProgramToCanonicalMajor(program);
    if (!result.canonicalMajorId) {
      unmapped.push({
        id: program.id,
        universityId: program.universityId,
        admissionCode: program.admissionCode,
        name: program.name,
        kind: program.kind,
        reason: result.reason,
        officialCodeMatched: result.officialCodeMatched,
      });
    }
  }
  return unmapped;
}

export function summarizeProgramMapping(programs: UniversityProgram[]) {
  let exactCode = 0;
  let verifiedOverride = 0;
  let unmapped = 0;
  const byMajorId: Record<string, number> = {};
  for (const program of programs) {
    const res = mapProgramToCanonicalMajor(program);
    if (res.matchConfidence === 'exact_code') exactCode += 1;
    else if (res.matchConfidence === 'verified_override') verifiedOverride += 1;
    else unmapped += 1;
    if (res.canonicalMajorId) {
      byMajorId[res.canonicalMajorId] = (byMajorId[res.canonicalMajorId] ?? 0) + 1;
    }
  }
  return {
    total: programs.length,
    mapped: exactCode + verifiedOverride,
    exactCode,
    verifiedOverride,
    unmapped,
    byMajorId,
  };
}
