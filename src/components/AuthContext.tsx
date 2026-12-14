import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Cloud,
  KeyRound,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { CanonicalGrade } from "../types";
import { resolveApiUrl } from "../utils/apiBase";
import { authFetch, currentSession, sessionGeneration, setSession } from "../utils/authSession";
import { formatGradeLabel, loadStudentProfile, ownerKey, removeStudentProfile, normalizeGrade, saveStudentProfile } from "../utils/storage";
import { AI_REPORTS_STORAGE_KEY, BOOKMARK_BASE_KEY, RIASEC_ANSWERS_KEY } from "../utils/cloudSync";
import { useLanguage } from "../i18n/LanguageContext";

interface AuthContextValue {
  user: any;
  ready: boolean;
  requireLogin: () => boolean;
  logout: () => void;
  openAuthModal: (mode?: "login" | "signup") => void;
  openAccountModal: () => void;
  deleteAccount: () => Promise<{ ok: boolean; message: string }>;
}

const Context = createContext<AuthContextValue>({
  user: null,
  ready: false,
  requireLogin: () => true,
  logout: () => {},
  openAuthModal: () => {},
  openAccountModal: () => {},
  deleteAccount: async () => ({ ok: false, message: "" }),
});

export const useAuth = () => useContext(Context);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { language } = useLanguage();
  const vi = language === "vi";

  const [user, setUser] = useState<any>(null);
  const [ready, setReady] = useState(false);

  // Auth modal (Login / Signup / 6-digit Email OTP)
  const [authOpen, setAuthOpen] = useState(false);
  const [signup, setSignup] = useState(false);
  const [otpStep, setOtpStep] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [grade, setGrade] = useState<CanonicalGrade>("11");
  const [schoolName, setSchoolName] = useState("");
  const [phone, setPhone] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendBusy, setResendBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [messageTone, setMessageTone] = useState<"error" | "info">("error");
  const [busy, setBusy] = useState(false);

  // Account & 2-step Delete Account modal
  const [accountOpen, setAccountOpen] = useState(false);
  const [confirmDeleteStep, setConfirmDeleteStep] = useState(false);
  const [deleteAcknowledged, setDeleteAcknowledged] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  // Brief M3 snackbar feedback
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((text: string) => {
    setToast(text);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4800);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Resend OTP 60s countdown
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const serverMessage = useCallback(
    (data: any, status: number) => {
      if (data?.code === "DATABASE_NOT_CONFIGURED") {
        return vi
          ? "Máy chủ chưa được cấu hình kết nối dữ liệu. Vui lòng liên hệ quản trị viên."
          : "The server database connection is not configured. Please contact the administrator.";
      }
      if (status === 429) {
        return (
          data?.message ||
          (vi
            ? "Hệ thống gửi email đang tạm quá tải. Vui lòng thử lại sau ít phút."
            : "Email delivery is temporarily rate-limited. Please try again in a few minutes.")
        );
      }
      if (status >= 500) {
        return vi
          ? "Máy chủ đang gặp lỗi kết nối dữ liệu. Vui lòng thử lại sau hoặc liên hệ quản trị viên."
          : "The server is having a data connection problem. Please try again later or contact the administrator.";
      }
      return (
        data?.message ||
        (vi
          ? "Không thể xử lý yêu cầu. Vui lòng thử lại."
          : "Unable to complete the request. Please try again.")
      );
    },
    [vi],
  );

  const load = useCallback(async () => {
    try {
      if (!currentSession()) return;
      const started = sessionGeneration();
      const response = await authFetch("/api/account");
      const data = await response.json().catch(() => null);
      if (started !== sessionGeneration()) return;
      if (!response.ok) {
        if (response.status === 401) {
          setSession(null);
          setUser(null);
        }
        throw new Error(serverMessage(data, response.status));
      }
      if (!data?.user) throw new Error(serverMessage(null, 500));
      setUser(data.user);
    } finally {
      setReady(true);
    }
  }, [serverMessage]);

  useEffect(() => {
    void load().catch(() => {});
  }, [load]);

  const closeAuthModal = useCallback(() => {
    if (busy || resendBusy) return;
    setAuthOpen(false);
    setOtpStep(false);
    setOtpCode("");
    setPassword("");
    setMessage("");
    setMessageTone("error");
  }, [busy, resendBusy]);

  const closeAccountModal = useCallback(() => {
    if (deleteBusy) return;
    setAccountOpen(false);
    setConfirmDeleteStep(false);
    setDeleteAcknowledged(false);
    setDeleteError("");
  }, [deleteBusy]);

  const openAuthModal = useCallback((mode: "login" | "signup" = "login") => {
    setAccountOpen(false);
    setSignup(mode === "signup");
    setOtpStep(false);
    setOtpCode("");
    setMessage("");
    setMessageTone("error");
    setPassword("");
    setAuthOpen(true);
  }, []);

  const openAccountModal = useCallback(() => {
    setAuthOpen(false);
    setConfirmDeleteStep(false);
    setDeleteAcknowledged(false);
    setDeleteError("");
    setAccountOpen(true);
  }, []);

  const logout = useCallback(() => {
    setSession(null);
    setUser(null);
    setAccountOpen(false);
    setConfirmDeleteStep(false);
    setDeleteAcknowledged(false);
    showToast(vi ? "Đã đăng xuất tài khoản." : "Signed out.");
  }, [showToast, vi]);

  const deleteAccount = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    setDeleteBusy(true);
    setDeleteError("");
    try {
      const response = await authFetch("/api/account?action=delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: true }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.success) {
        const errMsg = serverMessage(data, response.status);
        setDeleteError(errMsg);
        return { ok: false, message: errMsg };
      }

      setSession(null);
      setUser(null);
      try {
        if (user?.id) {
          for (const key of [RIASEC_ANSWERS_KEY, AI_REPORTS_STORAGE_KEY, BOOKMARK_BASE_KEY]) {
            localStorage.removeItem(ownerKey(key, user.id));
          }
          sessionStorage.removeItem(ownerKey("cham_viec_test_idem_key", user.id));
          removeStudentProfile(user.id);
        }
      } catch {
        // ignore storage errors
      }

      const okMsg =
        data.message ||
        (vi
          ? "Tài khoản và toàn bộ dữ liệu liên quan đã được xóa vĩnh viễn."
          : "Your account and all associated data have been permanently deleted.");
      setAccountOpen(false);
      setConfirmDeleteStep(false);
      setDeleteAcknowledged(false);
      showToast(okMsg);
      return { ok: true, message: okMsg };
    } catch (error: any) {
      const errMsg =
        error?.message ||
        (vi ? "Không thể kết nối máy chủ để xóa tài khoản." : "Unable to reach the server to delete account.");
      setDeleteError(errMsg);
      return { ok: false, message: errMsg };
    } finally {
      setDeleteBusy(false);
    }
  }, [serverMessage, showToast, vi, user?.id]);

  // Capture-phase Capacitor hardware back + Escape key support so modals close before App pops tab history
  const modalStateRef = useRef({ authOpen, accountOpen, busy, resendBusy, deleteBusy, confirmDeleteStep });
  modalStateRef.current = { authOpen, accountOpen, busy, resendBusy, deleteBusy, confirmDeleteStep };

  useEffect(() => {
    const onBack = (event: Event) => {
      const st = modalStateRef.current;
      if (st.authOpen) {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (!st.busy && !st.resendBusy) {
          setAuthOpen(false);
          setOtpStep(false);
          setOtpCode("");
          setPassword("");
          setMessage("");
        }
        return;
      }
      if (st.accountOpen) {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (!st.deleteBusy) {
          if (st.confirmDeleteStep) {
            setConfirmDeleteStep(false);
            setDeleteAcknowledged(false);
            setDeleteError("");
          } else {
            setAccountOpen(false);
          }
        }
      }
    };
    window.addEventListener("chamviec:back", onBack, { capture: true });
    return () => window.removeEventListener("chamviec:back", onBack, { capture: true });
  }, []);

  useEffect(() => {
    if (!authOpen && !accountOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (authOpen) closeAuthModal();
      else if (accountOpen) closeAccountModal();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [authOpen, accountOpen, closeAuthModal, closeAccountModal]);

  const buildRegProfilePayload = () => ({
    fullName: fullName.trim(),
    grade,
    schoolName: schoolName.trim(),
    phone: phone.trim(),
  });

  const persistLocalRegProfile = (userEmail: string, id?: string) => {
    if (!id) return;
    try {
      const current = loadStudentProfile(id);
      const updated = {
        ...current,
        name: fullName.trim() || current.name || "",
        grade,
        schoolName: schoolName.trim(),
        phone: phone.trim() || current.phone || "",
        email: userEmail || current.email || "",
        updatedAt: new Date().toISOString(),
      };
      saveStudentProfile(updated);
    } catch {
      // ignore localStorage failures
    }
  };

  async function submitAuth(event: React.FormEvent) {
    event.preventDefault();
    setMessage("");
    setMessageTone("error");

    const cleanEmail = email.trim();
    if (signup) {
      if (fullName.trim().length < 2) {
        setMessage(vi ? "Vui lòng nhập họ và tên (tối thiểu 2 ký tự)." : "Please enter your full name (at least 2 characters).");
        return;
      }
      if (grade !== "tu_do" && !schoolName.trim()) {
        setMessage(vi ? "Vui lòng nhập tên trường THPT đang theo học." : "Please enter your current high school.");
        return;
      }
      if (phone.trim() && !/^[0-9+\s().-]{8,20}$/.test(phone.trim())) {
        setMessage(vi ? "Số điện thoại chưa đúng định dạng (8–20 ký tự số)." : "Please enter a valid phone number (8–20 digits).");
        return;
      }
    }

    setBusy(true);
    try {
      const payload = signup
        ? { email: cleanEmail, password, profile: buildRegProfilePayload() }
        : { email: cleanEmail, password };

      const response = await fetch(
        resolveApiUrl(`/api/account?action=${signup ? "signup" : "login"}`),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const data = await response.json().catch(() => null);
      if (!response.ok || !data) {
        throw new Error(serverMessage(data, response.status));
      }

      if (data.session) {
        if (signup) persistLocalRegProfile(cleanEmail, data.session.user?.id);
        setSession(data.session);
        await load();
        setAuthOpen(false);
        setOtpStep(false);
        setOtpCode("");
        setPassword("");
        setMessage("");
        showToast(
          signup
            ? vi
              ? "Tạo tài khoản & đăng nhập thành công!"
              : "Account created & signed in!"
            : vi
              ? "Đăng nhập thành công! Hồ sơ sẽ được đồng bộ."
              : "Signed in! Your profile will now sync.",
        );
      } else if (signup || data.requiresOtp) {
        setOtpCode("");
        setResendCooldown(0);
        setOtpStep(true);
        setMessageTone("info");
        setMessage(
          data.message ||
            (vi
              ? "Đã gửi mã xác nhận 6 chữ số tới email của bạn. Vui lòng kiểm tra hộp thư (kể cả mục Spam/Quảng cáo)."
              : "A 6-digit verification code has been sent to your email. Please check your inbox (including Spam/Promotions)."),
        );
      } else {
        setMessageTone("info");
        setMessage(
          vi
            ? "Hãy mở email xác nhận tài khoản, sau đó quay lại đăng nhập."
            : "Please check your email to confirm your account, then sign in.",
        );
      }
    } catch (error: any) {
      setMessageTone("error");
      setMessage(
        error?.message ||
          (vi ? "Không thể kết nối máy chủ." : "Unable to reach the server."),
      );
    } finally {
      setBusy(false);
    }
  }

  async function submitOtp(event: React.FormEvent) {
    event.preventDefault();
    setMessage("");
    setMessageTone("error");

    const cleanToken = otpCode.replace(/\D/g, "").trim();
    if (!/^\d{6,8}$/.test(cleanToken)) {
      setMessage(
        vi
          ? "Vui lòng nhập đầy đủ mã xác nhận 6 chữ số từ email."
          : "Please enter the full 6-digit verification code from your email.",
      );
      return;
    }

    setBusy(true);
    try {
      const cleanEmail = email.trim();
      const response = await fetch(resolveApiUrl("/api/account?action=verify-otp"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: cleanEmail,
          token: cleanToken,
          profile: buildRegProfilePayload(),
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.session) {
        throw new Error(
          data?.message ||
            (vi
              ? "Mã xác nhận không đúng hoặc đã hết hạn. Vui lòng kiểm tra lại hoặc gửi lại mã."
              : "Invalid or expired code. Please check your code or resend a new one."),
        );
      }

      persistLocalRegProfile(cleanEmail, data.session.user?.id);
      setSession(data.session);
      await load();
      setAuthOpen(false);
      setOtpStep(false);
      setOtpCode("");
      setPassword("");
      setMessage("");
      showToast(
        vi
          ? "Xác nhận email & đăng nhập thành công!"
          : "Email verified & signed in!",
      );
    } catch (error: any) {
      setMessageTone("error");
      setMessage(
        error?.message ||
          (vi ? "Không thể xác nhận mã lúc này." : "Unable to verify code right now."),
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleResendOtp() {
    if (resendCooldown > 0 || resendBusy || busy) return;
    setResendBusy(true);
    setMessage("");
    try {
      const response = await fetch(resolveApiUrl("/api/account?action=resend-otp"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.success) {
        throw new Error(serverMessage(data, response.status));
      }
      setResendCooldown(60);
      setMessageTone("info");
      setMessage(
        data.message ||
          (vi
            ? "Đã gửi lại mã xác nhận 6 chữ số tới email của bạn."
            : "A new 6-digit verification code has been sent to your email."),
      );
    } catch (error: any) {
      setMessageTone("error");
      setMessage(
        error?.message ||
          (vi ? "Không thể gửi lại mã lúc này." : "Unable to resend code right now."),
      );
    } finally {
      setResendBusy(false);
    }
  }

  const gradeOptions: Array<{ id: CanonicalGrade; label: string }> = [
    { id: "10", label: vi ? "Lớp 10" : "Grade 10" },
    { id: "11", label: vi ? "Lớp 11" : "Grade 11" },
    { id: "12", label: vi ? "Lớp 12" : "Grade 12" },
    { id: "tu_do", label: vi ? "Thí sinh tự do" : "Independent" },
  ];

  const accountProfile = accountOpen ? loadStudentProfile(user?.id) : null;
  const displayName = user?.fullName || user?.profile?.fullName || accountProfile?.name?.trim() || "";
  const displayGrade = user?.grade || user?.profile?.grade || accountProfile?.grade;
  const userInitial = (displayName[0] || user?.email?.trim?.()[0] || "U").toUpperCase();
  const inputClass =
    "w-full min-h-[46px] px-3.5 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline)] text-base sm:text-sm text-[var(--md-sys-color-on-surface)] font-normal";

  return (
    <Context.Provider
      value={{
        user,
        ready,
        requireLogin: () => true,
        logout,
        openAuthModal,
        openAccountModal,
        deleteAccount,
      }}
    >
      {children}

      {/* Login / Signup / 6-Digit Email OTP Modal */}
      {authOpen && (
        <div
          className="fixed inset-0 z-[100] bg-[rgb(31_27_19/0.46)] flex items-end sm:items-center justify-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeAuthModal();
          }}
        >
          {otpStep ? (
            <form
              onSubmit={submitOtp}
              className="w-full max-w-md rounded-t-[28px] sm:rounded-[28px] bg-[var(--md-sys-elevation-float-surface)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] shadow-[var(--md-sys-elevation-float)] p-5 sm:p-7 pb-[calc(20px+env(safe-area-inset-bottom,0px))] sm:pb-7 space-y-4 max-h-[90dvh] overflow-y-auto"
            >
              <span
                className="block sm:hidden w-8 h-1 rounded-full bg-[var(--md-sys-color-on-surface-variant)]/40 mx-auto -mt-1 mb-1"
                aria-hidden="true"
              />
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <span className="cv-eyebrow">
                    <KeyRound className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{vi ? "Bước 2/2 • Mã OTP 6 chữ số" : "Step 2/2 • 6-Digit OTP"}</span>
                  </span>
                  <h2 id="auth-modal-title" className="cv-heading text-xl sm:text-2xl">
                    {vi ? "Xác nhận email" : "Verify your email"}
                  </h2>
                </div>
                <button
                  type="button"
                  disabled={busy || resendBusy}
                  aria-label={vi ? "Đóng" : "Close"}
                  onClick={closeAuthModal}
                  className="inline-grid place-items-center min-w-11 min-h-11 rounded-full bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] shrink-0"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed break-words">
                {vi ? (
                  <>
                    Mã xác nhận 6 chữ số đã được gửi tới{" "}
                    <strong className="text-[var(--md-sys-color-ink)]">{email.trim()}</strong>. Hãy kiểm tra hộp thư đến (kể cả mục Spam / Quảng cáo).
                  </>
                ) : (
                  <>
                    We sent a 6-digit verification code to{" "}
                    <strong className="text-[var(--md-sys-color-ink)]">{email.trim()}</strong>. Check your inbox (including Spam / Promotions).
                  </>
                )}
              </p>

              <label className="block space-y-1.5 text-sm font-semibold text-[var(--md-sys-color-on-surface)]">
                <span>{vi ? "Nhập mã xác nhận (6 chữ số)" : "Enter 6-digit verification code"}</span>
                <input
                  type="text"
                  name="otp"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={8}
                  required
                  autoFocus
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 8))}
                  placeholder="000000"
                  className="w-full min-h-[56px] px-4 rounded-2xl bg-[var(--md-sys-color-surface)] border-2 border-[var(--md-sys-color-outline)] focus:border-[var(--md-sys-color-primary)] text-center font-mono tabular-nums text-2xl font-bold tracking-[0.35em] text-[var(--md-sys-color-ink)]"
                />
              </label>

              {message && (
                <div
                  role="alert"
                  className={`p-3.5 rounded-2xl text-xs sm:text-sm leading-relaxed flex items-start gap-2.5 ${
                    messageTone === "info"
                      ? "bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]"
                      : "bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)]"
                  }`}
                >
                  {messageTone === "info" ? (
                    <Mail className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  )}
                  <span>{message}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={busy || otpCode.length < 6}
                className="cv-btn cv-btn--filled w-full disabled:opacity-50"
              >
                {busy
                  ? vi
                    ? "Đang xác nhận…"
                    : "Verifying…"
                  : vi
                    ? "Xác nhận & Đăng nhập"
                    : "Verify & Sign in"}
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={resendCooldown > 0 || resendBusy || busy}
                  onClick={() => void handleResendOtp()}
                  className="cv-btn cv-btn--tonal !min-h-[44px] !px-4 !text-xs w-full disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${resendBusy ? "animate-spin" : ""}`} aria-hidden="true" />
                  <span>
                    {resendCooldown > 0
                      ? vi
                        ? `Gửi lại mã (${resendCooldown}s)`
                        : `Resend (${resendCooldown}s)`
                      : vi
                        ? "Gửi lại mã"
                        : "Resend code"}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={busy || resendBusy}
                  onClick={() => {
                    setOtpStep(false);
                    setOtpCode("");
                    setMessage("");
                  }}
                  className="cv-btn cv-btn--outlined !min-h-[44px] !px-4 !text-xs w-full"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{vi ? "Quay lại sửa thông tin" : "Edit signup info"}</span>
                </button>
              </div>

              <p className="text-[11px] text-center text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                {vi
                  ? "Nếu email chỉ hiện nút xác nhận, bạn có thể bấm nút đó rồi quay lại tab Đăng nhập."
                  : "If your email only shows a confirmation button, tap it and return to the Sign in tab."}
              </p>
            </form>
          ) : (
            <form
              onSubmit={submitAuth}
              className="w-full max-w-md rounded-t-[28px] sm:rounded-[28px] bg-[var(--md-sys-elevation-float-surface)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] shadow-[var(--md-sys-elevation-float)] p-5 sm:p-7 pb-[calc(20px+env(safe-area-inset-bottom,0px))] sm:pb-7 space-y-3.5 max-h-[90dvh] overflow-y-auto"
            >
              <span
                className="block sm:hidden w-8 h-1 rounded-full bg-[var(--md-sys-color-on-surface-variant)]/40 mx-auto -mt-1 mb-1"
                aria-hidden="true"
              />
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <span className="cv-eyebrow">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{vi ? "Tài khoản tùy chọn • Đồng bộ Web & Android" : "Optional Account • Web & Android Sync"}</span>
                  </span>
                  <h2 id="auth-modal-title" className="cv-heading text-xl sm:text-2xl">
                    {signup
                      ? vi
                        ? "Tạo tài khoản CHẠM VIỆC"
                        : "Create CHẠM VIỆC account"
                      : vi
                        ? "Đăng nhập CHẠM VIỆC"
                        : "Sign in to CHẠM VIỆC"}
                  </h2>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  aria-label={vi ? "Đóng" : "Close"}
                  onClick={closeAuthModal}
                  className="inline-grid place-items-center min-w-11 min-h-11 rounded-full bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] shrink-0"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              {/* Segmented Login / Signup switch */}
              <div
                role="tablist"
                aria-label={vi ? "Chọn đăng nhập hoặc đăng ký" : "Choose sign in or sign up"}
                className="grid grid-cols-2 gap-1 p-1 rounded-full bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={!signup}
                  disabled={busy}
                  onClick={() => {
                    setSignup(false);
                    setMessage("");
                  }}
                  className={`min-h-[44px] rounded-full text-sm font-semibold transition-colors ${
                    !signup
                      ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                      : "text-[var(--md-sys-color-on-surface)]"
                  }`}
                >
                  {vi ? "Đăng nhập" : "Sign in"}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={signup}
                  disabled={busy}
                  onClick={() => {
                    setSignup(true);
                    setMessage("");
                  }}
                  className={`min-h-[44px] rounded-full text-sm font-semibold transition-colors ${
                    signup
                      ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                      : "text-[var(--md-sys-color-on-surface)]"
                  }`}
                >
                  {vi ? "Đăng ký" : "Sign up"}
                </button>
              </div>

              {!signup && (
                <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                  {vi
                    ? "Bạn luôn có thể khám phá miễn phí không cần tài khoản. Đăng nhập để đồng bộ hồ sơ RIASEC và phiếu đăng ký giữa Web và Android."
                    : "Browse freely as a guest anytime. Sign in to sync your RIASEC profile and registrations across Web and Android."}
                </p>
              )}

              <div className="space-y-3">
                {signup && (
                  <>
                    <label className="block space-y-1 text-sm font-semibold text-[var(--md-sys-color-on-surface)]">
                      <span>{vi ? "Họ và tên *" : "Full name *"}</span>
                      <input
                        type="text"
                        name="fullName"
                        required
                        minLength={2}
                        maxLength={120}
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        autoComplete="name"
                        placeholder={vi ? "VD: Nguyễn Minh Châu" : "e.g. Nguyen Minh Chau"}
                        className={inputClass}
                      />
                    </label>

                    <fieldset className="space-y-1.5">
                      <legend className="text-sm font-semibold text-[var(--md-sys-color-on-surface)]">
                        {vi ? "Khối lớp / Đối tượng *" : "Grade / Student type *"}
                      </legend>
                      <div className="grid grid-cols-2 gap-2">
                        {gradeOptions.map((opt) => {
                          const active = grade === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() => setGrade(opt.id)}
                              className={`min-h-[44px] px-3 rounded-full text-xs sm:text-sm font-semibold border transition-colors ${
                                active
                                  ? "bg-[var(--md-sys-color-primary-container)] border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary-container)] font-bold"
                                  : "bg-[var(--md-sys-color-surface-container-low)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)]"
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </fieldset>

                    <label className="block space-y-1 text-sm font-semibold text-[var(--md-sys-color-on-surface)]">
                      <span>
                        {grade === "tu_do"
                          ? vi
                            ? "Trường THPT cũ / Đang học hoặc làm việc (tùy chọn)"
                            : "Former school / Study or work (optional)"
                          : vi
                            ? "Trường THPT *"
                            : "High School *"}
                      </span>
                      <input
                        type="text"
                        name="schoolName"
                        required={grade !== "tu_do"}
                        maxLength={160}
                        value={schoolName}
                        onChange={(e) => setSchoolName(e.target.value)}
                        placeholder={
                          grade === "tu_do"
                            ? vi
                              ? "Có thể bỏ trống nếu không còn học THPT"
                              : "Optional if no longer in high school"
                            : vi
                              ? "VD: THPT Chuyên Hà Nội - Amsterdam"
                              : "e.g. Hanoi - Amsterdam High School"
                        }
                        className={inputClass}
                      />
                    </label>

                    <label className="block space-y-1 text-sm font-semibold text-[var(--md-sys-color-on-surface)]">
                      <span>{vi ? "Số điện thoại (tùy chọn)" : "Phone number (optional)"}</span>
                      <input
                        type="tel"
                        name="phone"
                        inputMode="tel"
                        autoComplete="tel"
                        maxLength={20}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder={vi ? "Không bắt buộc" : "Optional"}
                        className={inputClass}
                      />
                    </label>
                  </>
                )}

                <label className="block space-y-1 text-sm font-semibold text-[var(--md-sys-color-on-surface)]">
                  <span>{signup ? "Email *" : "Email"}</span>
                  <input
                    type="email"
                    name="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    autoComplete="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    inputMode="email"
                    placeholder="tenban@example.com"
                    className={inputClass}
                  />
                </label>

                <label className="block space-y-1 text-sm font-semibold text-[var(--md-sys-color-on-surface)]">
                  <span>{signup ? (vi ? "Mật khẩu *" : "Password *") : vi ? "Mật khẩu" : "Password"}</span>
                  <input
                    type="password"
                    name="password"
                    minLength={8}
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete={signup ? "new-password" : "current-password"}
                    placeholder={vi ? "Tối thiểu 8 ký tự" : "At least 8 characters"}
                    className={inputClass}
                  />
                </label>
              </div>

              {message && (
                <div
                  role="alert"
                  className={`p-3.5 rounded-2xl text-xs sm:text-sm leading-relaxed flex items-start gap-2.5 ${
                    messageTone === "info"
                      ? "bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]"
                      : "bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)]"
                  }`}
                >
                  {messageTone === "info" ? (
                    <Mail className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  )}
                  <span>{message}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="cv-btn cv-btn--filled w-full disabled:opacity-50"
              >
                {busy
                  ? vi
                    ? "Đang xử lý…"
                    : "Please wait…"
                  : signup
                    ? vi
                      ? "Tạo tài khoản"
                      : "Create account"
                    : vi
                      ? "Đăng nhập"
                      : "Sign in"}
              </button>

              <p className="text-[11px] text-center text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                {vi
                  ? "Bạn có thể xóa tài khoản và toàn bộ dữ liệu bất kỳ lúc nào trong mục Tài khoản."
                  : "You can permanently delete your account and all data anytime in Account settings."}
              </p>
            </form>
          )}
        </div>
      )}

      {/* Logged-in Account Management & 2-Step Deletion Modal */}
      {accountOpen && user && (
        <div
          className="fixed inset-0 z-[100] bg-[rgb(31_27_19/0.46)] flex items-end sm:items-center justify-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="account-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeAccountModal();
          }}
        >
          <div className="w-full max-w-md rounded-t-[28px] sm:rounded-[28px] bg-[var(--md-sys-elevation-float-surface)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] shadow-[var(--md-sys-elevation-float)] p-5 sm:p-7 pb-[calc(20px+env(safe-area-inset-bottom,0px))] sm:pb-7 space-y-4 max-h-[92dvh] overflow-y-auto">
            <span
              className="block sm:hidden w-8 h-1 rounded-full bg-[var(--md-sys-color-on-surface-variant)]/40 mx-auto -mt-1 mb-1"
              aria-hidden="true"
            />
            <div className="flex items-start justify-between gap-3">
              <h2 id="account-modal-title" className="cv-heading text-xl sm:text-2xl">
                {confirmDeleteStep
                  ? vi
                    ? "Xóa vĩnh viễn tài khoản?"
                    : "Permanently delete account?"
                  : vi
                    ? "Tài khoản của bạn"
                    : "Your account"}
              </h2>
              <button
                type="button"
                disabled={deleteBusy}
                aria-label={vi ? "Đóng" : "Close"}
                onClick={closeAccountModal}
                className="inline-grid place-items-center min-w-11 min-h-11 rounded-full bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] shrink-0"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {!confirmDeleteStep ? (
              <>
                <div className="cv-tonal-card p-4 flex items-center gap-3.5">
                  <span
                    className="w-12 h-12 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] font-bold text-lg inline-grid place-items-center shrink-0 cv-font-display"
                    aria-hidden="true"
                  >
                    {userInitial}
                  </span>
                  <div className="min-w-0 flex-1">
                    {displayName && (
                      <div className="font-bold text-base text-[var(--md-sys-color-ink)] truncate">
                        {displayName}
                      </div>
                    )}
                    <div className={`${displayName ? "text-xs text-[var(--md-sys-color-on-surface-variant)]" : "font-bold text-sm text-[var(--md-sys-color-ink)]"} break-all`}>
                      {user.email}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--md-sys-color-primary)]">
                        <UserRound className="w-3.5 h-3.5" aria-hidden="true" />
                        {user.role === "admin"
                          ? vi
                            ? "Quản trị viên"
                            : "Administrator"
                          : vi
                            ? "Thành viên CHẠM VIỆC"
                            : "CHẠM VIỆC Member"}
                      </span>
                      {displayGrade && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                          {formatGradeLabel(normalizeGrade(displayGrade), language)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-[var(--md-sys-color-primary-container)]/60 text-[var(--md-sys-color-on-primary-container)] text-xs sm:text-sm flex items-start gap-2.5 leading-relaxed">
                  <Cloud className="w-4 h-4 shrink-0 mt-0.5 text-[var(--md-sys-color-primary)]" aria-hidden="true" />
                  <span>
                    {vi
                      ? "Đang đồng bộ hồ sơ RIASEC & phiếu đăng ký trên Supabase (Web ↔ Android)."
                      : "Syncing your RIASEC profile & registrations via Supabase (Web ↔ Android)."}
                  </span>
                </div>

                <div className="space-y-2.5 pt-1">
                  <button
                    type="button"
                    onClick={logout}
                    className="cv-btn cv-btn--tonal w-full"
                  >
                    <LogOut className="w-4 h-4" aria-hidden="true" />
                    <span>{vi ? "Đăng xuất" : "Sign out"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDeleteStep(true);
                      setDeleteAcknowledged(false);
                      setDeleteError("");
                    }}
                    className="cv-btn w-full bg-transparent text-[var(--md-sys-color-error)] border border-[var(--md-sys-color-error)]/60 hover:bg-[var(--md-sys-color-error-container)]/40"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                    <span>{vi ? "Xóa tài khoản" : "Delete account"}</span>
                  </button>
                </div>
              </>
            ) : (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)] text-xs sm:text-sm space-y-2 leading-relaxed">
                  <div className="font-bold flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>
                      {vi
                        ? "Toàn bộ dữ liệu sau sẽ bị xóa vĩnh viễn:"
                        : "All of the following data will be permanently deleted:"}
                    </span>
                  </div>
                  <ul className="list-disc pl-5 space-y-1">
                    <li>{vi ? `Tài khoản đăng nhập (${user.email}) & User ID` : `Sign-in account (${user.email}) & User ID`}</li>
                    <li>{vi ? "Hồ sơ hướng nghiệp đã đồng bộ & kết quả RIASEC" : "Synced student profile & RIASEC history"}</li>
                    <li>{vi ? "Phiếu đăng ký Trải nghiệm Doanh nghiệp & EIE Education" : "Enterprise Experience & EIE Education registrations"}</li>
                    <li>{vi ? "Dữ liệu hồ sơ lưu cục bộ trên thiết bị này" : "Cached student profile data on this device"}</li>
                  </ul>
                </div>

                <label className="flex items-start gap-3 p-3 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] cursor-pointer min-h-[48px]">
                  <input
                    type="checkbox"
                    checked={deleteAcknowledged}
                    onChange={(e) => setDeleteAcknowledged(e.target.checked)}
                    disabled={deleteBusy}
                    className="mt-1 w-5 h-5 shrink-0 accent-[var(--md-sys-color-error)]"
                  />
                  <span className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface)] leading-relaxed">
                    {vi
                      ? "Tôi hiểu hành động này không thể hoàn tác và muốn xóa vĩnh viễn tài khoản của mình."
                      : "I understand this action cannot be undone and want to permanently delete my account."}
                  </span>
                </label>

                {deleteError && (
                  <div
                    role="alert"
                    className="p-3 rounded-2xl bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)] text-xs sm:text-sm flex items-start gap-2"
                  >
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{deleteError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={deleteBusy}
                    onClick={() => {
                      setConfirmDeleteStep(false);
                      setDeleteAcknowledged(false);
                      setDeleteError("");
                    }}
                    className="cv-btn cv-btn--outlined w-full"
                  >
                    {vi ? "Quay lại" : "Back"}
                  </button>
                  <button
                    type="button"
                    disabled={!deleteAcknowledged || deleteBusy}
                    onClick={() => void deleteAccount()}
                    className="cv-btn w-full bg-[var(--md-sys-color-error)] text-[var(--md-sys-color-on-error)] disabled:opacity-45"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {deleteBusy
                        ? vi
                          ? "Đang xóa…"
                          : "Deleting…"
                        : vi
                          ? "Xác nhận xóa vĩnh viễn"
                          : "Confirm permanent delete"}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* M3 Snackbar Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-1/2 -translate-x-1/2 bottom-[calc(88px+env(safe-area-inset-bottom,0px))] md:bottom-6 z-[110] max-w-[calc(100vw-32px)] px-4 py-2.5 min-h-[44px] inline-flex items-center gap-2 rounded-full bg-[var(--md-sys-color-inverse-surface,#343027)] text-[var(--md-sys-color-inverse-on-surface,#f9f0e2)] text-xs sm:text-sm font-semibold shadow-lg"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 text-[#8ce6d5]" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}
    </Context.Provider>
  );
}
