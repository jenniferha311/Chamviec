# Báo cáo Kiểm toán Dữ liệu CHẠM VIỆC (Trước & Sau Chuẩn hóa)

- **Ngày kiểm toán:** 2026-12-09
- **Nhánh triển khai:** `main` (nền so sánh: commit `adea15a`)
- **Trạng thái kiểm tra tự động (`npx tsx scripts/auditCatalogData.ts`):** **ĐẠT (0 lỗi toàn vẹn)**
- **Nguồn đối chiếu ngành chuẩn:** Thông tư 09/2022/TT-BGDĐT (`https://vanban.chinhphu.vn/?docid=205986&pageid=27160`)
- **Snapshot tuyển sinh:** `20261209` (SHA-256 kiểm khớp 100% với `public/data/admissions/manifest.json`, không chỉnh sửa hash gốc)

---

## 1. Bảng so sánh Trước (`adea15a`) và Sau chuẩn hóa

| Hạng mục kiểm toán | Trước (`adea15a`) | Sau chuẩn hóa | Ghi chú |
|---|---:|---:|---|
| Tổng số hồ sơ nghề (`CAREERS_DATA`) | 203 | 211 | Giữ nguyên 203 ID cũ, bổ sung mới không trùng lặp |
| Trùng ID (nghề / ngành / trường / lab / bản ghi / chương trình) | 0 | 0 | Kiểm tra tự động toàn bộ tập dữ liệu |
| Liên kết mồ côi `MAJORS_DATA.linkedCareerIds` | **38** | **0** | Toàn bộ liên kết ngành → nghề đều trỏ tới ID tồn tại |
| Liên kết mồ côi `CAREERS_DATA.linkedMajorIds` | 0 (chỉ 3/203 nghề có liên kết) | **0** (211/211 nghề có liên kết) | Quan hệ nhiều-nhiều nhất quán hai chiều |
| Liên kết mồ côi `LAB_REGISTRY.careerIds` | Chưa có registry | **0** | Toàn bộ 16 phòng 3D map tới ID nghề hợp lệ |
| Nghề có `group` lệch bộ lọc kho nghề | **19/20 nhóm UI không khớp** | **0** (21/21 nhóm hoạt động) | Hợp nhất qua `src/data/careerTaxonomy.ts` (`editorial_navigation`) |
| Tổng số ngành trong `MAJORS_DATA` | 25 (2 mã sai/ghép: `7480107` ghép AI+DS, `7480199` tự đặt) | 43 (41 mã chuẩn TT 09/2022 + 2 nhãn ghép `officialCode: null`) | Gỡ hoàn toàn mã tự đặt; tách rõ `7480107` & `7460108` |
| Nhãn ghép tự gắn mã 7 chữ số | **2** (`ai-ds`, `cong-nghe-luong-tu`) | **0** | Để `officialCode: null`, `isCompositeLabel: true` |
| Nghề `has3D: true` nhưng không có phòng 3D khả dụng | Không kiểm soát tự động | **0** (62 nghề ↔ 16 phòng 3D) | Đồng bộ 100% từ `src/data/labRegistry.ts` |
| Ảnh thumbnail phòng 3D bị thiếu trên đĩa | Không kiểm soát tự động | **0** (16/16 ảnh hợp lệ) | Kiểm tra trực tiếp file `public/assets/labs/*.webp` |
| Kỳ thi (TSA/HSA/ĐGNL/SPT) lẫn vào danh sách tổ hợp môn | **Có (TSA, ĐGNL trong dropdown tổ hợp)** | **0** | Tách biệt `classifyAdmissionMethod` và `extractSubjectCombinations` |
| Ánh xạ `UniversityProgram` (4606 mục) bằng quy tắc xác minh | Chưa có (dùng substring 2 chiều) | **1555/4606** (`1426` mã chuẩn + `129` đối chiếu mã trường) | 3051 mục chưa ánh xạ được gắn trạng thái rõ, vẫn xem được ở bộ lọc Tất cả |
| Toàn vẹn SHA-256 snapshot tuyển sinh `20261209` | Khớp | **Khớp 100%** | Không sửa file snapshot gốc |

---

## 2. Phân loại & chất lượng dữ liệu Tuyển sinh (Snapshot `20261209`)

- Tổng bản ghi điểm: **16756** (Nguồn chính thức trường: **2484**, Nguồn tham khảo: **14272**)
- Bản ghi tương thích so sánh điểm thi THPT thang 30 (`isThptComparable`): **12488**
- Bản ghi chưa đối chiếu thang điểm (bị loại khỏi so sánh điểm THPT dự kiến): **3162**
- Bản ghi chưa rõ tỉnh/thành cơ sở (`campusProvince: null` → hiển thị `Chưa rõ`, không suy đoán trụ sở): **34**
- Bản ghi ánh xạ ngành chuẩn: **6098/16756** (mã 7 chữ số: 5459, đối chiếu mã trường: 639, chưa ánh xạ: 10658)
- Bản ghi chưa suy được nhóm lĩnh vực (vẫn hiển thị ở bộ lọc Tất cả): **3251**

### Phân bố theo Phương thức / Kỳ thi (`classifyAdmissionMethod`)

| Phương thức / Kỳ thi | Số bản ghi |
|---|---:|
| `THPT` | 14601 |
| `COMBINED` | 1889 |
| `HOC_BA` | 214 |
| `HSA` | 28 |
| `DGNL_HCM` | 24 |

---

## 3. Ánh xạ `UniversityProgram` & Danh sách chưa ánh xạ (Unmapped)

Nguyên tắc ánh xạ (`src/data/programMajorMap.ts`):
1. Chỉ gán `exact_code` khi mã xét tuyển mang mã 7 chữ số đúng chuẩn Thông tư 09/2022/TT-BGDĐT thuộc bộ ngành chuẩn.
2. Chỉ gán `verified_override` cho các mã xét tuyển riêng của trường (HUST, UET, HCMUT, TMU, FTU, AJC, VNUA, NEU) đã kiểm chứng 1-1 với ngành chuẩn.
3. **Không dùng substring hai chiều**. Nhóm ngành gộp (`kind: 'group'`), chương trình liên ngành/song ngành, mã thí điểm (`75202A1`), chương trình cấp bằng quốc tế (RMIT) và các mã ngoài bộ ngành trọng tâm giữ trạng thái `unmapped` minh bạch và luôn hiển thị trong bộ lọc Tất cả.

### Thống kê lý do chưa ánh xạ (3051/4606 mục)

| Lý do chưa ánh xạ | Số mục |
|---|---:|
| Mã 7 chữ số ngoài bộ ngành trọng tâm hiện tại (giữ nguyên mã & tên gốc) | 1927 |
| Chương trình dùng mã xét tuyển riêng hoặc liên ngành chưa có bảng đối chiếu 1-1 chính thức. | 1073 |
| Nhóm ngành hoặc cụm chương trình gộp nhiều ngành chuẩn; không gán cứng về một ngành đơn lẻ. | 25 |
| Chương trình đại học quốc tế (RMIT Việt Nam) không dùng mã ngành 7 chữ số của Bộ GD&ĐT. | 20 |
| Mã thí điểm/riêng của trường (75202A1); chưa có mã 7 chữ số chuẩn Thông tư 09/2022/TT-BGDĐT. | 1 |
| Mã thí điểm/riêng của trường (75202A1TA); chưa có mã 7 chữ số chuẩn Thông tư 09/2022/TT-BGDĐT. | 1 |
| Mã thí điểm/riêng của trường (75202a1TA); chưa có mã 7 chữ số chuẩn Thông tư 09/2022/TT-BGDĐT. | 1 |
| Mã thí điểm/riêng của trường (74401a1); chưa có mã 7 chữ số chuẩn Thông tư 09/2022/TT-BGDĐT. | 1 |
| Mã thí điểm/riêng của trường (75202a1); chưa có mã 7 chữ số chuẩn Thông tư 09/2022/TT-BGDĐT. | 1 |
| Mã thí điểm/riêng của trường (73106A1); chưa có mã 7 chữ số chuẩn Thông tư 09/2022/TT-BGDĐT. | 1 |

### Số mục chưa ánh xạ theo trường

| Mã trường (`universityId`) | Số mục chưa ánh xạ |
|---|---:|
| `uda` | 109 |
| `tdtu` | 106 |
| `phenikaa` | 85 |
| `ctu` | 76 |
| `utt` | 75 |
| `neu` | 66 |
| `uth` | 64 |
| `hcmute` | 63 |
| `vmu` | 56 |
| `utc` | 54 |
| `aof` | 48 |
| `haui` | 48 |
| `hcmut-vnuhcm` | 47 |
| `tlu` | 46 |
| `hnue` | 45 |
| `ba` | 45 |
| `huce` | 44 |
| `hdu` | 44 |
| `vinhuni` | 43 |
| `hcmue` | 43 |
| `nlu` | 43 |
| `iuh` | 42 |
| `ftu` | 41 |
| `hcmussh` | 40 |
| `vlute` | 40 |
| `dthu` | 39 |
| `dtu` | 38 |
| `uel` | 38 |
| `ueh` | 37 |
| `hust` | 37 |
| `humg` | 36 |
| `nttu` | 36 |
| `qnu` | 35 |
| `hutech` | 34 |
| `uneti` | 32 |
| `tvu` | 32 |
| `ued-udn` | 31 |
| `hcmus` | 31 |
| `vlu` | 30 |
| `ussh-vnu` | 29 |
| `dlu` | 29 |
| `agu` | 29 |
| `hus-vnu` | 28 |
| `ou-hcm` | 28 |
| `sgu` | 27 |
| `tdmu` | 26 |
| `ajc` | 24 |
| `ute-udn` | 24 |
| `ntu` | 24 |
| `epu` | 23 |
| `ttn` | 23 |
| `husc` | 22 |
| `huit` | 22 |
| `ctut` | 22 |
| `vaa` | 21 |
| `uef` | 21 |
| `tmu` | 20 |
| `rmit-vn` | 20 |
| `hanu` | 20 |
| `utehy` | 19 |
| `vnua` | 18 |
| `hpu2` | 18 |
| `tnut` | 18 |
| `hucsp-hue` | 18 |
| `huaf` | 17 |
| `hcmunre` | 17 |
| `dut-udn` | 16 |
| `huc` | 16 |
| `dhhp` | 16 |
| `ufl-udn` | 16 |
| `ufm` | 16 |
| `hsu` | 16 |
| `hmu` | 15 |
| `tnue` | 15 |
| `kgu` | 15 |
| `ictu` | 14 |
| `hunre` | 14 |
| `ump-hcm` | 13 |
| `ulis-vnu` | 13 |
| `hau` | 13 |
| `hce-hue` | 13 |
| `lhu` | 13 |
| `tgu` | 13 |
| `ued-vnu` | 12 |
| `ukh` | 12 |
| `dav` | 11 |
| `uhl` | 11 |
| `usth` | 11 |
| `tueba` | 11 |
| `hvu` | 11 |
| `uet-vnu` | 10 |
| `ptit` | 10 |
| `due-udn` | 10 |
| `vku-udn` | 10 |
| `huflis` | 10 |
| `vuted` | 10 |
| `hcmiu` | 10 |
| `hub` | 10 |
| `pntu` | 10 |
| `ctump` | 10 |
| `hue-med` | 8 |
| `thanglong` | 8 |
| `hou` | 7 |
| `dnu` | 7 |
| `uit-vnuhcm` | 6 |
| `fpt-hn` | 6 |
| `tnu-med` | 6 |
| `pdu` | 6 |
| `ptit-hcm` | 6 |
| `dau` | 5 |
| `huht` | 5 |
| `htu` | 5 |
| `hpmu` | 4 |
| `dumtp` | 4 |
| `bmu` | 4 |
| `ulaw` | 4 |
| `ueb-vnu` | 3 |
| `ump-vnu` | 3 |
| `ul-vnu` | 3 |
| `tbump` | 3 |
| `uah` | 3 |
| `hlu` | 2 |
| `hup` | 2 |
| `ndun` | 2 |
| `vmu-vinh` | 2 |
| `uhs-vnuhcm` | 2 |
| `eiu` | 2 |
| `hul-hue` | 1 |

### Trích lục các mục chưa ánh xạ (60 mục đầu tiên — toàn bộ danh sách xuất qua `getUnmappedPrograms()`)

| Trường | Mã xét tuyển | Loại | Tên công bố gốc | Lý do chưa ánh xạ |
|---|---|---|---|---|
| `uet-vnu` | `CN4` | program | Cơ kỹ thuật | Chương trình dùng mã xét tuyển riêng hoặc liên ngành chưa có bảng đối chiếu 1-1 chính thức. |
| `uet-vnu` | `CN7` | program | Kỹ thuật không gian | Chương trình dùng mã xét tuyển riêng hoặc liên ngành chưa có bảng đối chiếu 1-1 chính thức. |
| `uet-vnu` | `CN17` | program | Kỹ thuật Robot | Chương trình dùng mã xét tuyển riêng hoặc liên ngành chưa có bảng đối chiếu 1-1 chính thức. |
| `uet-vnu` | `CN19` | program | Kỹ thuật vật liệu | Chương trình dùng mã xét tuyển riêng hoặc liên ngành chưa có bảng đối chiếu 1-1 chính thức. |
| `uet-vnu` | `CN10` | program | Công nghệ nông nghiệp | Chương trình dùng mã xét tuyển riêng hoặc liên ngành chưa có bảng đối chiếu 1-1 chính thức. |
| `uet-vnu` | `CN18` | program | Thiết kế công nghiệp và Đồ họa | Chương trình dùng mã xét tuyển riêng hoặc liên ngành chưa có bảng đối chiếu 1-1 chính thức. |
| `uet-vnu` | `CN14` | program | Hệ thống thông tin | Chương trình dùng mã xét tuyển riêng hoặc liên ngành chưa có bảng đối chiếu 1-1 chính thức. |
| `uet-vnu` | `CN15` | program | Mạng máy tính và truyền thông dữ liệu | Chương trình dùng mã xét tuyển riêng hoặc liên ngành chưa có bảng đối chiếu 1-1 chính thức. |
| `uet-vnu` | `CN3` | program | Vật lý kỹ thuật | Chương trình dùng mã xét tuyển riêng hoặc liên ngành chưa có bảng đối chiếu 1-1 chính thức. |
| `uet-vnu` | `CN13` | program | Kỹ thuật năng lượng | Chương trình dùng mã xét tuyển riêng hoặc liên ngành chưa có bảng đối chiếu 1-1 chính thức. |
| `dut-udn` | `7510105` | program | Công nghệ kỹ thuật vật liệu xây dựng | Mã ngành chuẩn 7510105 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `dut-udn` | `7510202` | program | Công nghệ chế tạo máy | Mã ngành chuẩn 7510202 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `dut-udn` | `7510601` | program | Quản lý công nghiệp | Mã ngành chuẩn 7510601 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `dut-udn` | `7510701` | program | Công nghệ dầu khí và khai thác dầu | Mã ngành chuẩn 7510701 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `dut-udn` | `7520118` | program | Kỹ thuật hệ thống công nghiệp | Mã ngành chuẩn 7520118 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `dut-udn` | `7520122` | program | Kỹ thuật Tàu thủy | Mã ngành chuẩn 7520122 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `dut-udn` | `PFIEV` | program | Chương trình đào tạo kỹ sư chất lượng cao Việt - Pháp (PFIEV) | Chương trình dùng mã xét tuyển riêng hoặc liên ngành chưa có bảng đối chiếu 1-1 chính thức. |
| `dut-udn` | `7520215` | program | Chương trình tiên tiến Việt - Mỹ chuyên ngành Hệ thống nhúng và IoT thuộc ngành Kỹ thuật điện, điện tử | Mã ngành chuẩn 7520215 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `dut-udn` | `7520301` | program | Kỹ thuật hóa học | Mã ngành chuẩn 7520301 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `dut-udn` | `7540101` | program | Công nghệ thực phẩm | Mã ngành chuẩn 7540101 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `dut-udn` | `7580202` | program | Kỹ thuật xây dựng công trình thủy | Mã ngành chuẩn 7580202 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `dut-udn` | `7580205` | program | Kỹ thuật xây dựng công trình giao thông | Mã ngành chuẩn 7580205 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `dut-udn` | `7580205A` | program | Kỹ thuật xây dựng công trình giao thông, chuyên ngành Xây dựng đường sắt tốc độ cao và đường sắt đô thị | Mã ngành chuẩn 7580205 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `dut-udn` | `7580210` | program | Kỹ thuật cơ sở hạ tầng | Mã ngành chuẩn 7580210 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `dut-udn` | `7580301` | program | Kinh tế xây dựng | Mã ngành chuẩn 7580301 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `dut-udn` | `7850101` | program | Quản lý tài nguyên và môi trường | Mã ngành chuẩn 7850101 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `ued-udn` | `7140103` | program | Công nghệ giáo dục | Mã ngành chuẩn 7140103 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `ued-udn` | `7140201` | program | Giáo dục Mầm non | Mã ngành chuẩn 7140201 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `ued-udn` | `7140202` | program | Giáo dục Tiểu học | Mã ngành chuẩn 7140202 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `ued-udn` | `7140204` | program | Giáo dục Công dân | Mã ngành chuẩn 7140204 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `ued-udn` | `7140205` | program | Giáo dục Chính trị | Mã ngành chuẩn 7140205 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `ued-udn` | `7140206` | program | Giáo dục Thể chất | Mã ngành chuẩn 7140206 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `ued-udn` | `7140210` | program | Sư phạm Tin học | Mã ngành chuẩn 7140210 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `ued-udn` | `7140211` | program | Sư phạm Vật lý | Mã ngành chuẩn 7140211 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `ued-udn` | `7140212` | program | Sư phạm Hóa học | Mã ngành chuẩn 7140212 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `ued-udn` | `7140213` | program | Sư phạm Sinh học | Mã ngành chuẩn 7140213 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `ued-udn` | `7140218` | program | Sư phạm Lịch sử | Mã ngành chuẩn 7140218 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `ued-udn` | `7140219` | program | Sư phạm Địa lý | Mã ngành chuẩn 7140219 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `ued-udn` | `7140221` | program | Sư phạm Âm nhạc | Mã ngành chuẩn 7140221 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `ued-udn` | `7140222` | program | Sư phạm Mỹ thuật | Mã ngành chuẩn 7140222 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `ued-udn` | `7140247` | program | Sư phạm Khoa học tự nhiên | Mã ngành chuẩn 7140247 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `ued-udn` | `7140248` | program | Giáo dục pháp luật | Mã ngành chuẩn 7140248 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `ued-udn` | `7140249` | program | Sư phạm Lịch sử - Địa lý | Mã ngành chuẩn 7140249 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `ued-udn` | `7140250` | program | Sư phạm Tin học và Công nghệ Tiểu học | Mã ngành chuẩn 7140250 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `ued-udn` | `7229010` | program | Lịch sử (chuyên ngành Quan hệ quốc tế) | Mã ngành chuẩn 7229010 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `ued-udn` | `7229030` | program | Văn học | Mã ngành chuẩn 7229030 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `ued-udn` | `7229040` | program | Văn hóa học | Mã ngành chuẩn 7229040 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `ued-udn` | `7310501` | program | Địa lý học (chuyên ngành  Địa lý du lịch) | Mã ngành chuẩn 7310501 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `ued-udn` | `7310630` | program | Việt Nam học (chuyên ngành Văn hóa du lịch) | Mã ngành chuẩn 7310630 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `ued-udn` | `7320108` | program | Quan hệ công chúng | Mã ngành chuẩn 7320108 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `ued-udn` | `7440112A` | program | Hóa học (Chuyên ngành Hóa Dược) | Mã ngành chuẩn 7440112 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `ued-udn` | `7440112B` | program | Hóa học (Chuyên ngành Hóa phân tích - Ứng dụng) | Mã ngành chuẩn 7440112 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `ued-udn` | `7520401` | program | Vật lý kỹ thuật | Mã ngành chuẩn 7520401 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `ued-udn` | `7620101` | program | Nông nghiệp (chuyên ngành Nông nghiệp thông minh) | Mã ngành chuẩn 7620101 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `ued-udn` | `7760101` | program | Công tác xã hội | Mã ngành chuẩn 7760101 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `ued-udn` | `7760103` | program | Hỗ trợ giáo dục người khuyết tật | Mã ngành chuẩn 7760103 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `ued-udn` | `7850101` | program | Quản lý tài nguyên và môi trường | Mã ngành chuẩn 7850101 chưa nằm trong bộ ngành trọng tâm của CHẠM VIỆC; giữ nguyên tên và mã gốc của trường. |
| `hcmut-vnuhcm` | `108` | group | Nhóm ngành Điện - Điện tử - Viễn thông - Tự động hóa - Thiết kế vi mạch | Nhóm ngành hoặc cụm chương trình gộp nhiều ngành chuẩn; không gán cứng về một ngành đơn lẻ. |
| `hcmut-vnuhcm` | `112` | group | Nhóm ngành Dệt - May | Nhóm ngành hoặc cụm chương trình gộp nhiều ngành chuẩn; không gán cứng về một ngành đơn lẻ. |
| `hcmut-vnuhcm` | `114` | group | Nhóm ngành Hóa - Thực phẩm - Sinh học | Nhóm ngành hoặc cụm chương trình gộp nhiều ngành chuẩn; không gán cứng về một ngành đơn lẻ. |
