import { useAuth } from './AuthContext';
import { authFetch } from '../utils/authSession';
import { isEnterpriseBatchOpen } from '../utils/enterpriseAvailability';
import { EnterprisePartners } from './EnterprisePartners';
import React, { useState, useEffect } from 'react';
import { 
  Briefcase, 
  Calendar, 
  MapPin, 
  Clock, 
  Users, 
  CheckCircle2, 
  AlertCircle, 
  Ticket, 
  X, 
  ShieldCheck, 
  ExternalLink, 
  ChevronRight,
  Download,
  Filter,
  Search,
  Lock,
  Globe,
  Cloud
} from 'lucide-react';
import { EnterpriseBatch, EnterpriseRegistration } from '../types';
import { useLanguage } from '../i18n/LanguageContext';
import { localizeEnterpriseBatch } from '../utils/i18nData';
import { gradeToEnterpriseLabel, loadStudentProfile } from '../utils/storage';

export const EnterpriseExperienceView: React.FC = () => {
  const { t, language } = useLanguage();
  const { user, openAuthModal } = useAuth();
  const [batches, setBatches] = useState<EnterpriseBatch[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [batchError, setBatchError] = useState(false);
  const [viewMode, setViewMode] = useState<'partners' | 'batches'>('partners');
  const [selectedBatch, setSelectedBatch] = useState<EnterpriseBatch | null>(null);

  const localizedBatches = React.useMemo(
    () => batches.map((b) => localizeEnterpriseBatch(b, language)),
    [batches, language]
  );

  const activeBatch = React.useMemo(() => {
    if (!selectedBatch) return null;
    const raw = batches.find((b) => b.id === selectedBatch.id) || selectedBatch;
    return localizeEnterpriseBatch(raw, language);
  }, [selectedBatch, batches, language]);

  // Registration Form State
  const [studentName, setStudentName] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [grade, setGrade] = useState('Lớp 11');
  const [studentEmail, setStudentEmail] = useState('');
  const [studentPhone, setStudentPhone] = useState('');
  const [isInternational, setIsInternational] = useState(false);
  const [guardianName, setGuardianName] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [specialRequests, setSpecialRequests] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(false);

  // Submission State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmedRegistration, setConfirmedRegistration] = useState<EnterpriseRegistration | null>(null);

  // Admin View State
  const [showAdminTab, setShowAdminTab] = useState(false);
  const [adminToken, setAdminToken] = useState('');
  const [adminError, setAdminError] = useState<string | null>(null);
  const [adminRegistrations, setAdminRegistrations] = useState<EnterpriseRegistration[]>([]);
  const [adminSearch, setAdminSearch] = useState('');

  // Fetch batches on mount
  useEffect(() => {
    fetchBatches();
  }, []);

  const fetchBatches = async () => {
    setIsLoading(true);
    setBatchError(false);
    try {
      const res = await authFetch('/api/enterprise/batches');
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error('Cannot load programs');
      if (data.success && data.data) {
        setBatches(data.data);
      }
    } catch (e) {
      setBatchError(true);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchAdminRegistrations = async () => {
    try {
      setAdminError(null);
      const res = await authFetch('/api/enterprise/registrations', { headers: {} });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Unable to load registrations');
      setAdminRegistrations(data.data);
    } catch (e) {
      setAdminRegistrations([]);
      setAdminError(e instanceof Error ? e.message : 'Unable to load registrations');
    }
  };

  const handleOpenRegisterModal = (batch: EnterpriseBatch) => {
    const saved = loadStudentProfile(user?.id);
    if (!studentName.trim() && saved.name?.trim()) {
      setStudentName(saved.name.trim());
    }
    if (!schoolName.trim() && saved.schoolName?.trim()) {
      setSchoolName(saved.schoolName.trim());
    }
    if (!studentEmail.trim()) {
      const prefillEmail = user?.email || saved.email || '';
      if (prefillEmail) setStudentEmail(prefillEmail);
    }
    if (!studentPhone.trim() && saved.phone?.trim()) {
      setStudentPhone(saved.phone.trim());
    }
    if (saved.grade) {
      setGrade(gradeToEnterpriseLabel(saved.grade));
    }
    setSelectedBatch(batch);
    setSubmitError(null);
    setConfirmedRegistration(null);
  };

  const handleCloseModal = () => {
    setSelectedBatch(null);
    setConfirmedRegistration(null);
    setSubmitError(null);
  };

  const handleSubmitRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBatch) return;

    if (!user) {
      setSubmitError(
        language === 'vi'
          ? 'Vui lòng đăng nhập tài khoản CHẠM VIỆC để gửi đăng ký và lưu phiếu trải nghiệm vào hệ thống.'
          : 'Please sign in to your CHẠM VIỆC account to submit your registration and save your visit pass.'
      );
      openAuthModal('login');
      return;
    }

    if (!agreeTerms) {
      setSubmitError(language === 'vi' ? 'Vui lòng xác nhận đồng ý với quy định tham quan & an toàn doanh nghiệp.' : 'Please agree to corporate site tour and safety regulations.');
      return;
    }

    if (!isInternational && !studentPhone) {
      setSubmitError(language === 'vi' ? 'Học sinh trong nước vui lòng cung cấp số điện thoại liên hệ.' : 'Domestic students must provide a contact phone number.');
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    const isIndependentCandidate = grade === 'Thí sinh tự do' || grade === 'Sinh viên / Tự do';
    const submittedSchool = schoolName.trim() || (isIndependentCandidate ? 'Thí sinh tự do' : '');

    try {
      const response = await authFetch('/api/enterprise/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          batchId: selectedBatch.id,
          studentName,
          schoolName: submittedSchool,
          grade,
          studentEmail,
          studentPhone,
          isInternationalStudent: isInternational,
          guardianName,
          guardianPhone,
          specialRequests
        })
      });

      const resData = await response.json().catch(() => null);

      if (response.status === 401) {
        setSubmitError(
          resData?.message ||
            (language === 'vi'
              ? 'Phiên đăng nhập đã hết hạn hoặc chưa đăng nhập. Vui lòng đăng nhập lại để gửi đăng ký.'
              : 'Your session expired or you are not signed in. Please sign in to submit your registration.')
        );
        openAuthModal('login');
        return;
      }

      if (!response.ok || !resData?.success) {
        setSubmitError(resData?.message || (language === 'vi' ? 'Đăng ký không thành công. Vui lòng thử lại.' : 'Registration failed. Please try again.'));
        return;
      }

      setConfirmedRegistration(resData.data);
      // Refresh batch slots
      fetchBatches();
    } catch (err: any) {
      setSubmitError(language === 'vi' ? 'Lỗi kết nối máy chủ. Vui lòng kiểm tra mạng và thử lại.' : 'Network error. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleExportCSV = () => {
    if (adminRegistrations.length === 0) return;
    const headers = ['Mã phiếu', 'Tên học sinh', 'Đợt trải nghiệm', 'Doanh nghiệp', 'Trường', 'Khối', 'Email', 'SĐT', 'Quốc tế', 'Người giám hộ', 'Trạng thái', 'Ngày đăng ký'];
    const rows = adminRegistrations.map(r => [
      r.registrationCode,
      `"${r.studentName}"`,
      `"${r.batchName}"`,
      `"${r.enterpriseName}"`,
      `"${r.schoolName}"`,
      r.grade,
      r.studentEmail,
      r.studentPhone || 'N/A',
      r.isInternationalStudent ? 'Có' : 'Không',
      `"${r.guardianName || 'N/A'}"`,
      r.status,
      r.registeredAt
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `CHAM_VIEC_Dang_Ky_Doanh_Nghiep_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleStatusChange = async (code: string, newStatus: string) => {
    try {
      const res = await authFetch(`/api/enterprise/registrations/${code}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || 'Unable to update registration');
      }
      await fetchAdminRegistrations();
    } catch (e) {
      setAdminError(e instanceof Error ? e.message : 'Unable to update registration');
    }
  };

  return (
    <div className="space-y-5 sm:space-y-8 pb-16 min-w-0 overflow-x-clip">
      {/* Header Banner */}
      <div className="cv-float-card p-4 sm:p-8 space-y-3 sm:space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="cv-eyebrow hidden md:inline-flex">
            <Briefcase className="w-3.5 h-3.5 shrink-0" />
            <span>
              {language === 'vi'
                ? 'Kết nối với môi trường làm việc'
                : 'Connect with real workplaces'}
            </span>
          </div>

          {user?.role==='admin' && <button
            onClick={() => {
              setShowAdminTab(!showAdminTab);
              setAdminRegistrations([]);
              setAdminToken('');
              setAdminError(null);
            }}
            className="cv-btn cv-btn--outlined !min-h-[44px] !px-4 !text-[13px]"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>
              {showAdminTab
                ? (language === 'vi' ? 'Xem danh sách đợt mở' : 'View Open Batches')
                : t.enterprise.adminPortal}
            </span>
          </button>}
        </div>

        <h1 className="cv-heading text-2xl sm:text-3xl">
          {language === 'vi' ? 'Trải nghiệm doanh nghiệp' : 'Enterprise experiences'}
        </h1>

        <p className="hidden md:block text-sm text-[var(--md-sys-color-on-surface-variant)] max-w-3xl leading-relaxed">
          {language === 'vi' ? 'Tìm hiểu đơn vị hỗ trợ và theo dõi các đợt trải nghiệm thực tế.' : 'Meet supporting organizations and explore workplace experience programs.'}
        </p>

        {viewMode === 'batches' && <div className="space-y-2.5">
          <div className="hidden md:flex cv-tonal-card p-4 text-sm text-[var(--md-sys-color-on-surface)] items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0 mt-0.5" />
            <span>
              {language === 'vi'
                ? 'Giấy xác nhận hỗ trợ là cơ sở để phối hợp tổ chức. Lịch, chi phí, phương tiện và các điều kiện tham gia cần được xác nhận riêng cho từng đợt.'
                : 'Partner confirmations establish a basis for coordination. Dates, costs, transport and participation conditions must be confirmed for each visit.'}
            </span>
          </div>
          <details className="md:hidden cv-tonal-card px-4 text-sm text-[var(--md-sys-color-on-surface)]">
            <summary className="flex min-h-[44px] cursor-pointer items-center gap-2 font-semibold">
              <ShieldCheck className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" />
              <span>{language === 'vi' ? 'Lưu ý về xác nhận của đơn vị hỗ trợ' : 'About partner confirmations'}</span>
            </summary>
            <p className="pb-3 leading-relaxed">
              {language === 'vi'
                ? 'Giấy xác nhận hỗ trợ là cơ sở để phối hợp tổ chức. Lịch, chi phí, phương tiện và các điều kiện tham gia cần được xác nhận riêng cho từng đợt.'
                : 'Partner confirmations establish a basis for coordination. Dates, costs, transport and participation conditions must be confirmed for each visit.'}
            </p>
          </details>
          <div className="p-4 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-sm font-medium flex items-start gap-2.5">
            <MapPin className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{t.enterprise.offlineEventNotice}</span>
          </div>
          {!user && (
            <div className="flex items-center justify-between gap-2.5 px-3 py-2 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] text-xs text-[var(--md-sys-color-on-surface-variant)]">
              <span className="flex items-center gap-2 min-w-0">
                <Cloud className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {language === 'vi'
                    ? 'Cần đăng nhập tài khoản để gửi đăng ký & lưu phiếu trải nghiệm trên hệ thống'
                    : 'Sign in required to submit registrations & save your visit passes'}
                </span>
              </span>
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="shrink-0 min-h-[36px] px-3 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] font-semibold text-xs"
              >
                {language === 'vi' ? 'Đăng nhập' : 'Sign in'}
              </button>
            </div>
          )}
        </div>}
      </div>

      {!showAdminTab && <div className="grid grid-cols-2 gap-1 rounded-full bg-[var(--md-sys-color-surface-container)] p-1" role="group" aria-label={language === 'vi' ? 'Nội dung trải nghiệm doanh nghiệp' : 'Enterprise experience sections'}>
        {(['partners', 'batches'] as const).map(mode => (
          <button
            key={mode}
            aria-pressed={viewMode === mode}
            onClick={() => setViewMode(mode)}
            className={`min-h-[44px] rounded-full px-3 text-sm font-semibold transition-colors ${viewMode === mode ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]' : 'text-[var(--md-sys-color-on-surface)]'}`}
          >
            {mode === 'partners'
              ? (language === 'vi' ? 'Đơn vị hỗ trợ' : 'Supporting organizations')
              : (language === 'vi' ? 'Đợt trải nghiệm' : 'Visit programs')}
          </button>
        ))}
      </div>}
      {!showAdminTab && viewMode === 'partners' && <EnterprisePartners/>}
      {!showAdminTab && viewMode === 'batches' && isLoading && <p role="status">{language === 'vi' ? 'Đang cập nhật các đợt trải nghiệm…' : 'Updating visit programs…'}</p>}
      {!showAdminTab && viewMode === 'batches' && batchError && <div className="cv-tonal-card p-4 space-y-3"><p role="alert" className="text-sm">{language === 'vi' ? 'Chưa kết nối được danh sách đợt trải nghiệm. Vui lòng thử lại sau.' : 'The visit programs are currently unavailable. Please try again later.'}</p><button className="cv-btn cv-btn--tonal" onClick={fetchBatches}>{language === 'vi' ? 'Thử lại' : 'Retry'}</button></div>}

      {/* ADMIN VIEW PORTAL */}
      {showAdminTab ? (
        <div className="cv-surface-card p-5 sm:p-8 space-y-6 min-w-0">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-[var(--md-sys-color-outline-variant)]">
            <div>
              <h3 className="cv-heading text-lg">
                {language === 'vi'
                  ? 'Quản trị danh sách học sinh đăng ký trải nghiệm'
                  : 'Enterprise Immersion Student Registration Management'}
              </h3>
              <p className="text-xs text-slate-500">
                {language === 'vi' ? (
                  <>Tổng cộng có <strong>{adminRegistrations.length}</strong> hồ sơ đã đăng ký qua hệ thống.</>
                ) : (
                  <>Total of <strong>{adminRegistrations.length}</strong> student registrations recorded.</>
                )}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleExportCSV}
                className="cv-btn cv-btn--tonal !min-h-[44px] !px-4 !text-[13px]"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{language === 'vi' ? 'Xuất file Excel/CSV' : 'Export Excel/CSV'}</span>
              </button>
            </div>
          </div>

          <button onClick={fetchAdminRegistrations} className="cv-btn cv-btn--filled">Tải danh sách</button>
          {adminError && <p role="alert" className="text-sm text-rose-700">{adminError}</p>}

          <div className="max-w-full overflow-x-auto">
            <table className="w-full min-w-[720px] text-xs text-left">
              <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200">
                <tr>
                  <th className="p-3">{language === 'vi' ? 'Mã phiếu' : 'Pass Code'}</th>
                  <th className="p-3">{language === 'vi' ? 'Học sinh' : 'Student'}</th>
                  <th className="p-3">{language === 'vi' ? 'Trường / Khối' : 'School / Grade'}</th>
                  <th className="p-3">{language === 'vi' ? 'Chương trình' : 'Program'}</th>
                  <th className="p-3">{language === 'vi' ? 'Liên hệ' : 'Contact'}</th>
                  <th className="p-3">{language === 'vi' ? 'Trạng thái' : 'Status'}</th>
                  <th className="p-3">{language === 'vi' ? 'Hành động' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {adminRegistrations.map((reg) => (
                  <tr key={reg.registrationCode} className="hover:bg-slate-50/60">
                    <td className="p-3 font-mono font-bold text-indigo-700">{reg.registrationCode}</td>
                    <td className="p-3">
                      <div className="font-bold text-slate-900">{reg.studentName}</div>
                      {reg.isInternationalStudent && (
                        <span className="text-[10px] text-amber-700 bg-amber-50 px-1.5 py-0.2 rounded font-medium">
                          {language === 'vi' ? 'Quốc tế' : 'International'}
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-slate-600">{reg.schoolName} ({reg.grade})</td>
                    <td className="p-3">
                      <div className="font-medium text-slate-900">{reg.batchName}</div>
                      <div className="text-[11px] text-slate-500">{reg.enterpriseName}</div>
                    </td>
                    <td className="p-3 text-slate-600">
                      <div>{reg.studentEmail}</div>
                      <div className="text-[11px] text-slate-400">
                        {reg.studentPhone || (language === 'vi' ? 'Chưa cung cấp' : 'Not provided')}
                      </div>
                    </td>
                    <td className="p-3">
                      <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                        reg.status === 'DA_XAC_NHAN' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                        reg.status === 'DA_TIEP_NHAN' ? 'bg-blue-50 text-blue-700 border border-blue-200' :
                        reg.status === 'CHO_THANH_TOAN' ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                        'bg-slate-100 text-slate-600'
                      }`}>
                        {reg.status === 'DA_XAC_NHAN'
                          ? (language === 'vi' ? 'Đã xác nhận' : 'Confirmed')
                          : reg.status === 'DA_TIEP_NHAN'
                          ? (language === 'vi' ? 'Đã tiếp nhận' : 'Received')
                          : reg.status === 'CHO_THANH_TOAN'
                          ? (language === 'vi' ? 'Chờ thanh toán' : 'Pending Payment')
                          : reg.status}
                      </span>
                    </td>
                    <td className="p-3">
                      <select
                        value={reg.status}
                        onChange={(e) => handleStatusChange(reg.registrationCode, e.target.value)}
                        className="py-1 px-2 rounded-lg border border-slate-300 text-[11px] font-medium bg-white"
                      >
                        <option value="DA_TIEP_NHAN">{language === 'vi' ? 'Đã tiếp nhận' : 'Received'}</option>
                        <option value="CHO_THANH_TOAN">{language === 'vi' ? 'Chờ thanh toán' : 'Pending Payment'}</option>
                        <option value="DA_THANH_TOAN">{language === 'vi' ? 'Đã thanh toán' : 'Paid'}</option>
                        <option value="DA_XAC_NHAN">{language === 'vi' ? 'Đã xác nhận' : 'Confirmed'}</option>
                        <option value="DA_HUY">{language === 'vi' ? 'Đã hủy' : 'Cancelled'}</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : viewMode === 'batches' ? (
        /* PUBLIC BATCHES LIST */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
          {localizedBatches.map((batch) => {
            const slotsRemaining = batch.totalSlots - batch.registeredSlots;
            const isFull = slotsRemaining <= 0 || batch.status === 'HET_CHO';
            const isClosed = !isEnterpriseBatchOpen(batch);

            return (
              <div
                key={batch.id}
                className="cv-surface-card min-w-0 overflow-hidden flex flex-col justify-between"
              >
                <div>
                  {/* Photo Header */}
                  <div className="relative aspect-[16/9] overflow-hidden bg-slate-900">
                    <img
                      src={batch.imageUrl || 'https://images.unsplash.com/photo-1497215728101-856f4ea42174?auto=format&fit=crop&w=800&q=80'}
                      alt={batch.imageAlt || batch.programName}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      loading="lazy"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1497215728101-856f4ea42174?auto=format&fit=crop&w=800&q=80';
                      }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent pointer-events-none" />

                    <div className="absolute top-3 left-3">
                      <span className="px-2.5 py-1 rounded-lg bg-slate-900/80 backdrop-blur-md text-white text-[11px] font-semibold border border-white/20">
                        {batch.careerCategory}
                      </span>
                    </div>

                    <div className="absolute top-3 right-3">
                      <span className="px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[10px] font-black uppercase">
                        {batch.code}
                      </span>
                    </div>

                    <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-1.5 text-xs text-white">
                      <span className="font-bold flex items-center gap-1.5 min-w-0">
                        <Briefcase className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                        <span className="break-words">{batch.enterpriseName}</span>
                      </span>
                      <span className="text-[11px] font-medium bg-[var(--md-sys-color-primary)] px-2 py-0.5 rounded">
                        {batch.location}
                      </span>
                    </div>
                  </div>

                  <div className="p-4 sm:p-6 space-y-4">
                    {/* Program Title */}
                    <div className="space-y-1">
                      <h3 className="cv-heading text-lg sm:text-xl leading-snug break-words">
                        {batch.programName}
                      </h3>
                    </div>

                  {/* Key Logistics Grid */}
                  <div className="cv-tonal-card grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 text-sm text-[var(--md-sys-color-on-surface)]">
                    <div className="flex items-start gap-2 min-w-0">
                      <Calendar className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <span className="text-xs text-[var(--md-sys-color-on-surface-variant)] block">{t.enterprise.schedule}</span>
                        <strong className="text-[var(--md-sys-color-ink)]">{batch.scheduleDate}</strong>
                        <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">{batch.timeRange}</div>
                      </div>
                    </div>

                    <div className="flex items-start gap-2 min-w-0">
                      <MapPin className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <span className="text-xs text-[var(--md-sys-color-on-surface-variant)] block">{t.enterprise.location}</span>
                        <strong className="text-[var(--md-sys-color-ink)]">{batch.location}</strong>
                        <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] break-words">{batch.address}</div>
                      </div>
                    </div>

                    <div className="flex items-start gap-2 min-w-0">
                      <Users className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <span className="text-xs text-[var(--md-sys-color-on-surface-variant)] block">{language === 'vi' ? 'Số lượng & Đối tượng:' : 'Slots & Eligibility:'}</span>
                        <strong className={isFull ? 'text-[var(--md-sys-color-error)]' : 'text-[var(--md-sys-color-primary)]'}>
                          {isFull ? t.enterprise.fullSlots : `${slotsRemaining} ${t.enterprise.slotsLeft}`}
                        </strong>
                        <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">{batch.targetGrade}</div>
                      </div>
                    </div>

                    <div className="flex items-start gap-2 min-w-0">
                      <Clock className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <span className="text-xs text-[var(--md-sys-color-on-surface-variant)] block">{t.enterprise.deadline}</span>
                        <strong className="text-[var(--md-sys-color-ink)]">{batch.deadlineDate}</strong>
                        <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                          {batch.ticketPriceVND === 0 ? (
                            <span className="text-[var(--md-sys-color-primary)] font-bold">{t.enterprise.freePrice}</span>
                          ) : (
                            <span className="font-mono">{batch.ticketPriceVND.toLocaleString()} đ</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Program Highlights */}
                  <div className="hidden md:block space-y-1.5 text-sm text-[var(--md-sys-color-on-surface)]">
                    <span className="font-bold text-[var(--md-sys-color-ink)] block">{t.enterprise.included}</span>
                    <ul className="space-y-1.5 text-[13px]">
                      {batch.inclusions.slice(0, 3).map((inc, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0 mt-0.5" />
                          <span>{inc}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <details className="md:hidden rounded-2xl border border-[var(--md-sys-color-outline-variant)] px-3 text-sm text-[var(--md-sys-color-on-surface)]">
                    <summary className="flex min-h-[44px] cursor-pointer items-center font-semibold text-[var(--md-sys-color-ink)]">
                      {language === 'vi' ? 'Xem hoạt động & quyền lợi' : 'See activities & benefits'}
                    </summary>
                    <ul className="space-y-1.5 pb-3 text-[13px]">
                      {batch.inclusions.slice(0, 3).map((inc, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0 mt-0.5" />
                          <span>{inc}</span>
                        </li>
                      ))}
                    </ul>
                  </details>
                  </div>
                </div>

                {/* Footer Action */}
                <div className="p-4 sm:p-6 pt-4 border-t border-[var(--md-sys-color-outline-variant)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[var(--md-sys-color-surface-container-low)]">
                  <div>
                    <span className="text-xs text-[var(--md-sys-color-on-surface-variant)] block">{t.enterprise.price}</span>
                    <span className="cv-heading text-base block">
                      {batch.ticketPriceVND === 0 ? (
                        <span className="text-[var(--md-sys-color-primary)]">{language === 'vi' ? '0 VNĐ (Tài trợ 100%)' : '0 VND (Fully Sponsored)'}</span>
                      ) : (
                        <span>{batch.ticketPriceVND.toLocaleString()} VNĐ</span>
                      )}
                    </span>
                    <span className="text-xs text-[var(--md-sys-color-primary)] font-medium block mt-0.5">
                      {t.enterprise.offlineEventShortTag}
                    </span>
                  </div>

                  <button
                    disabled={isClosed}
                    onClick={() => handleOpenRegisterModal(batch)}
                    className={`cv-btn w-full sm:w-auto ${
                      isClosed
                        ? 'bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)] cursor-not-allowed'
                        : 'cv-btn--filled'
                    }`}
                  >
                    <span>{isFull ? t.enterprise.fullSlots : isClosed ? (language === 'vi' ? 'Đã đóng / Chưa mở đăng ký' : 'Registration closed / Not open') : t.enterprise.registerBtn}</span>
                    {!isClosed && <ChevronRight className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {/* REGISTRATION MODAL WITH PROMINENT CLOSE BUTTON */}
      {activeBatch && (
        <div 
          onClick={handleCloseModal}
          className="fixed inset-0 z-50 bg-[rgb(11_60_93/0.55)] backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-6 animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[var(--md-sys-color-surface)] rounded-t-[28px] sm:rounded-[28px] max-w-xl w-full p-5 sm:p-8 pb-[calc(20px+env(safe-area-inset-bottom))] space-y-5 shadow-2xl max-h-[92dvh] overflow-y-auto overflow-x-hidden relative"
          >
            {/* Header */}
            <div className="flex items-start justify-between pb-4 border-b border-[var(--md-sys-color-outline-variant)] gap-3">
              <div className="min-w-0">
                <span className="cv-eyebrow">
                  {activeBatch.careerCategory}
                </span>
                <h3 className="cv-heading text-lg sm:text-xl mt-1 break-words">
                  {language === 'vi' ? `Đăng ký: ${activeBatch.programName}` : `Register: ${activeBatch.programName}`}
                </h3>
                <div className="text-sm text-[var(--md-sys-color-on-surface-variant)]">
                  {language === 'vi' ? 'Doanh nghiệp tiếp nhận:' : 'Host Enterprise:'}{' '}
                  <strong>{activeBatch.enterpriseName}</strong>
                </div>
                <p className="text-xs text-[var(--md-sys-color-on-primary-container)] bg-[var(--md-sys-color-primary-container)] rounded-xl px-3 py-2 mt-2 leading-relaxed font-medium">
                  {t.enterprise.offlineEventNotice}
                </p>
              </div>

              {/* Close Button X */}
              <button
                type="button"
                onClick={handleCloseModal}
                className="grid h-11 w-11 place-items-center rounded-full bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] shrink-0"
                aria-label={t.common.close}
                title={t.common.close}
              >
                <X className="w-5 h-5 stroke-[2.5]" />
              </button>
            </div>

            {/* If Confirmed Success, display Voucher Pass */}
            {confirmedRegistration ? (
              <div className="space-y-6 text-center py-4">
                <div className="w-16 h-16 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-primary)] flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-8 h-8" />
                </div>

                <div className="space-y-2">
                  <h4 className="cv-heading text-xl">
                    {t.enterprise.regSuccessTitle}
                  </h4>
                  <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] max-w-md mx-auto">
                    {t.enterprise.regSuccessNote}
                  </p>
                </div>

                {/* Voucher Pass Card */}
                <div className="p-5 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border-2 border-dashed border-[var(--md-sys-color-primary)] text-left space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--md-sys-color-outline-variant)]">
                    <span className="text-xs font-bold text-[var(--md-sys-color-ink)] uppercase">{language === 'vi' ? 'Phiếu Trải Nghiệm Doanh Nghiệp' : 'Enterprise Immersion Pass'}</span>
                    <span className="font-mono font-extrabold text-[var(--md-sys-color-primary)] text-sm bg-white px-2 py-0.5 rounded-lg border border-[var(--md-sys-color-outline-variant)] break-all">
                      {confirmedRegistration.registrationCode}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    <div>
                      <span className="text-xs text-[var(--md-sys-color-on-surface-variant)] block">{language === 'vi' ? 'Học sinh:' : 'Student:'}</span>
                      <strong className="text-[var(--md-sys-color-ink)] break-words">{confirmedRegistration.studentName}</strong>
                    </div>
                    <div>
                      <span className="text-xs text-[var(--md-sys-color-on-surface-variant)] block">{language === 'vi' ? 'Trường & Khối:' : 'School & Grade:'}</span>
                      <strong className="text-[var(--md-sys-color-ink)] break-words">{confirmedRegistration.schoolName} ({confirmedRegistration.grade})</strong>
                    </div>
                    <div>
                      <span className="text-xs text-[var(--md-sys-color-on-surface-variant)] block">{language === 'vi' ? 'Địa điểm:' : 'Location:'}</span>
                      <strong className="text-[var(--md-sys-color-ink)] break-words">{activeBatch.location}</strong>
                    </div>
                    <div>
                      <span className="text-xs text-[var(--md-sys-color-on-surface-variant)] block">{language === 'vi' ? 'Thời gian:' : 'Schedule:'}</span>
                      <strong className="text-[var(--md-sys-color-ink)]">{activeBatch.scheduleDate}</strong>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-center gap-3 pt-2">
                  <button
                    onClick={handleCloseModal}
                    className="cv-btn cv-btn--filled w-full sm:w-auto"
                  >
                    {t.common.close}
                  </button>
                </div>
              </div>
            ) : !user ? (
              <div className="cv-tonal-card p-5 space-y-4 text-center">
                <div className="w-12 h-12 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-primary)] flex items-center justify-center mx-auto">
                  <Lock className="w-6 h-6" aria-hidden="true" />
                </div>
                <div className="space-y-1.5">
                  <h4 className="cv-heading text-lg">
                    {language === 'vi'
                      ? 'Đăng nhập để đăng ký Trải nghiệm Doanh nghiệp'
                      : 'Sign in to Register for Enterprise Experience'}
                  </h4>
                  <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed max-w-md mx-auto">
                    {language === 'vi'
                      ? 'Vui lòng đăng nhập hoặc tạo tài khoản CHẠM VIỆC miễn phí để phiếu đăng ký của em được lưu an toàn trên hệ thống và đồng bộ giữa Web & Android.'
                      : 'Please sign in or create a free CHẠM VIỆC account so your visit registration and pass code are securely saved and synced across Web & Android.'}
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => openAuthModal('login')}
                    className="cv-btn cv-btn--filled"
                  >
                    {language === 'vi' ? 'Đăng nhập / Đăng ký' : 'Sign in / Sign up'}
                  </button>
                  <button
                    type="button"
                    onClick={handleCloseModal}
                    className="cv-btn cv-btn--outlined"
                  >
                    {t.common.close}
                  </button>
                </div>
              </div>
            ) : (
              /* Registration Form */
              <form onSubmit={handleSubmitRegistration} className="space-y-4 text-sm">
                {submitError && (
                  <div className="p-3 rounded-xl bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)] text-sm flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{submitError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[var(--md-sys-color-ink)] mb-1">{language === 'vi' ? 'Họ và tên học sinh *' : 'Student Full Name *'}</label>
                    <input
                      required
                      type="text"
                      value={studentName}
                      onChange={(e) => setStudentName(e.target.value)}
                      placeholder={language === "vi" ? "Nguyễn Văn A" : "Alex Nguyen"}
                      className="w-full min-h-[46px] px-3 rounded-xl border border-[var(--md-sys-color-outline)] bg-[var(--md-sys-color-surface-container-lowest)] text-base sm:text-sm"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[var(--md-sys-color-ink)] mb-1">{language === 'vi' ? 'Khối lớp / Đối tượng *' : 'Grade Level / Status *'}</label>
                    <select
                      value={grade}
                      onChange={(e) => setGrade(e.target.value)}
                      className="w-full min-h-[46px] px-3 rounded-xl border border-[var(--md-sys-color-outline)] bg-[var(--md-sys-color-surface-container-lowest)] text-base sm:text-sm"
                    >
                      <option value="Lớp 10">{language === "vi" ? "Lớp 10 (THPT)" : "Grade 10"}</option>
                      <option value="Lớp 11">{language === "vi" ? "Lớp 11 (THPT)" : "Grade 11"}</option>
                      <option value="Lớp 12">{language === "vi" ? "Lớp 12 (THPT)" : "Grade 12"}</option>
                      <option value="Thí sinh tự do">{language === "vi" ? "Thí sinh tự do" : "Independent candidate"}</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-[var(--md-sys-color-ink)] mb-1">
                    {grade === 'Thí sinh tự do'
                      ? language === 'vi'
                        ? 'Trường THPT cũ / Đang học hoặc làm việc (tùy chọn)'
                        : 'Former High School / Study or Work (optional)'
                      : language === 'vi'
                        ? 'Trường THPT đang theo học *'
                        : 'Current High School *'}
                  </label>
                  <input
                    required={grade !== 'Thí sinh tự do'}
                    type="text"
                    value={schoolName}
                    onChange={(e) => setSchoolName(e.target.value)}
                    placeholder={
                      grade === 'Thí sinh tự do'
                        ? language === 'vi'
                          ? 'Có thể bỏ trống nếu là thí sinh tự do'
                          : 'Optional for independent candidates'
                        : language === 'vi'
                          ? 'THPT Chuyên Chu Văn An, THPT Dân tộc nội trú...'
                          : 'High School name...'
                    }
                    className="w-full min-h-[46px] px-3 rounded-xl border border-[var(--md-sys-color-outline)] bg-[var(--md-sys-color-surface-container-lowest)] text-base sm:text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[var(--md-sys-color-ink)] mb-1">{language === 'vi' ? 'Email nhận vé trải nghiệm *' : 'Email to Receive Pass *'}</label>
                    <input
                      required
                      type="email"
                      value={studentEmail}
                      onChange={(e) => setStudentEmail(e.target.value)}
                      placeholder="student@gmail.com"
                      className="w-full min-h-[46px] px-3 rounded-xl border border-[var(--md-sys-color-outline)] bg-[var(--md-sys-color-surface-container-lowest)] text-base sm:text-sm"
                    />
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-x-2 mb-1">
                      <label className="font-semibold text-[var(--md-sys-color-ink)]">{language === 'vi' ? 'Số điện thoại' : 'Phone Number'} {!isInternational && '*'}</label>
                      <label className="inline-flex items-center gap-2 min-h-[44px] text-xs text-[var(--md-sys-color-on-surface-variant)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isInternational}
                          onChange={(e) => setIsInternational(e.target.checked)}
                          className="h-5 w-5 rounded accent-[var(--md-sys-color-primary)]"
                        />
                        <span>{language === 'vi' ? 'Học sinh quốc tế' : 'International Student'}</span>
                      </label>
                    </div>
                    <input
                      type="tel"
                      value={studentPhone}
                      onChange={(e) => setStudentPhone(e.target.value)}
                      placeholder={isInternational ? (language === 'vi' ? 'Không bắt buộc nếu chưa có SIM VN' : 'Optional if no VN SIM') : '0912 345 678'}
                      className="w-full min-h-[46px] px-3 rounded-xl border border-[var(--md-sys-color-outline)] bg-[var(--md-sys-color-surface-container-lowest)] text-base sm:text-sm"
                    />
                  </div>
                </div>

                {/* Minor Guardian Contact */}
                <div className="cv-tonal-card p-4 space-y-2">
                  <span className="font-bold text-[var(--md-sys-color-ink)] block text-xs">
                    {language === 'vi' ? 'Thông tin Phụ huynh / Người giám hộ (dành cho học sinh dưới 18 tuổi):' : 'Parent / Guardian Contact (for students under 18):'}
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={guardianName}
                      onChange={(e) => setGuardianName(e.target.value)}
                      placeholder={language === "vi" ? "Họ tên phụ huynh" : "Parent / Guardian Name"}
                      className="w-full min-h-[46px] px-3 rounded-xl border border-[var(--md-sys-color-outline)] bg-[var(--md-sys-color-surface-container-lowest)] text-base sm:text-sm"
                    />
                    <input
                      type="tel"
                      value={guardianPhone}
                      onChange={(e) => setGuardianPhone(e.target.value)}
                      placeholder={language === "vi" ? "Số điện thoại phụ huynh" : "Guardian Phone Number"}
                      className="w-full min-h-[46px] px-3 rounded-xl border border-[var(--md-sys-color-outline)] bg-[var(--md-sys-color-surface-container-lowest)] text-base sm:text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-[var(--md-sys-color-ink)] mb-1">{language === 'vi' ? 'Ghi chú hoặc nguyện vọng đặc biệt (nếu có)' : 'Special Requests or Notes (Optional)'}</label>
                  <input
                    type="text"
                    value={specialRequests}
                    onChange={(e) => setSpecialRequests(e.target.value)}
                    placeholder={language === "vi" ? "Ví dụ: Ăn chay, say xe, cần hỗ trợ nghe thuyết minh song ngữ..." : "E.g. Vegetarian meal, motion sickness, bilingual commentary..."}
                    className="w-full min-h-[46px] px-3 rounded-xl border border-[var(--md-sys-color-outline)] bg-[var(--md-sys-color-surface-container-lowest)] text-base sm:text-sm"
                  />
                </div>

                {/* Consent Checkbox */}
                <label className="flex items-start gap-3 pt-2 cursor-pointer">
                  <input
                    required
                    type="checkbox"
                    checked={agreeTerms}
                    onChange={(e) => setAgreeTerms(e.target.checked)}
                    className="mt-0.5 h-5 w-5 shrink-0 rounded accent-[var(--md-sys-color-primary)]"
                  />
                  <span className="text-xs text-[var(--md-sys-color-on-surface)] leading-relaxed">
                    {language === 'vi'
                      ? 'Tôi cam kết thông tin khai báo là chính xác, đồng ý tuân thủ nội quy an toàn lao động và hướng dẫn của trưởng đoàn CHẠM VIỆC trong suốt hành trình trải nghiệm.'
                      : 'I certify that the provided information is accurate and agree to adhere to workplace safety rules and CHẠM VIỆC trip coordinator instructions.'}
                  </span>
                </label>

                {/* Modal Footer */}
                <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-4 border-t border-[var(--md-sys-color-outline-variant)]">
                  <button
                    type="button"
                    onClick={handleCloseModal}
                    className="cv-btn cv-btn--outlined"
                  >
                    {t.common.cancel}
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="cv-btn cv-btn--filled disabled:opacity-50"
                  >
                    {isSubmitting ? t.common.loading : (language === 'vi' ? 'Xác nhận giữ chỗ ngay' : 'Confirm Registration')}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
