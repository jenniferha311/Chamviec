import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Compass,
  Sparkles,
  PlayCircle,
  GraduationCap,
  MoreHorizontal,
  LayoutGrid,
  Globe,
  Briefcase,
  BookOpen,
  FileText,
  Sliders,
  Home,
  UserRound,
  UserCheck,
  ShieldCheck,
  LogOut,
  type LucideIcon,
} from "lucide-react";
import { StudentProfile } from "../types";
import { useLanguage } from "../i18n/LanguageContext";
import { useAuth } from "./AuthContext";
import {
  getKaioGlassEnabled,
  isNativeCapacitorApp,
  setKaioGlassEnabled,
  subscribeKaioGlass,
} from "../utils/capacitorBridge";
import { kaioHaptics } from "../utils/kaioHaptics";
import { LayoutGroup, motion, useReducedMotion } from "motion/react";
import {
  KAIO_INSTANT_TRANSITION,
  KAIO_SPRINGS,
  KaioBottomSheet,
  KaioVoiceOrb,
} from "./kaio";

interface NavbarProps {
  currentTab: string;
  setCurrentTab: (tab: string, opts?: { fromBottomNav?: boolean }) => void;
  profile: StudentProfile;
  onOpenAssistant: () => void;
  /** Controlled state of the mobile "More" bottom sheet (so the hardware back button can close it). */
  isMoreOpen?: boolean;
  setIsMoreOpen?: (open: boolean) => void;
}

interface NavItem {
  id: string;
  label: string;
  subtitle?: string;
  icon: LucideIcon;
}

const MORE_TABS = ["recommendations", "consultation", "enterprise", "videos", "report", "privacy", "admin"];

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  setCurrentTab,
  onOpenAssistant,
  isMoreOpen,
  setIsMoreOpen,
}) => {
  const { language, setLanguage, t } = useLanguage();
  const [isNativeApp] = useState(() => isNativeCapacitorApp());
  const reducedMotion = useReducedMotion();
  const [glassEnabled, setGlassEnabled] = useState<boolean>(() => getKaioGlassEnabled());
  const { user, logout, openAuthModal, openAccountModal } = useAuth();
  const userInitial = (user?.email?.trim?.()[0] || "U").toUpperCase();
  const userShortName = user?.email ? String(user.email).split("@")[0] : "";
  const menu = useRef<HTMLDetailsElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const moreButtonRef = useRef<HTMLButtonElement>(null);
  const [internalMore, setInternalMore] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const vi = language === "vi";

  const moreOpen = isMoreOpen ?? internalMore;
  const setMoreOpen = useCallback(
    (open: boolean) => {
      if (setIsMoreOpen) setIsMoreOpen(open);
      else setInternalMore(open);
    },
    [setIsMoreOpen],
  );

  // Desktop top bar destinations
  const primary: (NavItem & { mobileLabel?: string })[] = [
    { id: "home", label: vi ? "Trang chủ" : "Home", icon: Compass },
    { id: "profile", label: vi ? "Hiểu bản thân" : "Discover", icon: Sparkles },
    { id: "tasks", label: vi ? "Thử nghề 3D" : "3D Studios", icon: PlayCircle },
    {
      id: "admissions",
      label: vi ? "Điểm chuẩn & Trường" : "Scores & Universities",
      icon: GraduationCap,
    },
    {
      id: "enterprise",
      label: vi ? "Trải nghiệm doanh nghiệp" : "Enterprise visits",
      icon: Briefcase,
    },
  ];

  const secondaryDesktop: NavItem[] = [
    {
      id: "recommendations",
      label: vi ? "Khám phá nghề nghiệp" : "Career directory",
      icon: Compass,
    },
    {
      id: "consultation",
      label: vi ? "Tư vấn chuyên gia" : "Expert Consultation",
      icon: UserCheck,
    },
    {
      id: "videos",
      label: vi ? "Chuyện nghề thật" : "Career stories",
      icon: BookOpen,
    },
    {
      id: "report",
      label: vi ? "Báo cáo của bạn" : "Your report",
      icon: FileText,
    },
    {
      id: "privacy",
      label: vi ? "Chính sách quyền riêng tư" : "Privacy Policy",
      icon: ShieldCheck,
    },
    ...(user?.role === "admin"
      ? [{ id: "admin", label: vi ? "Quản trị" : "Administration", icon: Sliders }]
      : []),
  ];

  // Mobile bottom nav (5 destinations)
  const bottomItems: NavItem[] = [
    { id: "home", label: vi ? "Trang chủ" : "Home", icon: Home },
    { id: "profile", label: vi ? "Hồ sơ" : "Profile", icon: UserRound },
    { id: "tasks", label: vi ? "Thử nghề" : "3D Labs", icon: PlayCircle },
    { id: "admissions", label: vi ? "Tuyển sinh" : "Cutoffs", icon: GraduationCap },
  ];

  // Mobile "More" sheet rows
  const sheetItems: NavItem[] = [
    {
      id: "recommendations",
      label: vi ? "Kho nghề & Gợi ý" : "Career Directory & Matches",
      subtitle: vi ? "Khám phá nghề và ngành phù hợp với em" : "Explore careers that fit you",
      icon: Compass,
    },
    {
      id: "consultation",
      label: vi ? "Tư vấn chuyên gia" : "Expert Consultation",
      subtitle: vi
        ? "Giới thiệu dịch vụ & danh sách chuyên gia đang chuẩn bị"
        : "Service overview & upcoming verified experts",
      icon: UserCheck,
    },
    {
      id: "enterprise",
      label: vi ? "Trải nghiệm doanh nghiệp" : "Enterprise Visits",
      subtitle: vi ? "Đăng ký tham quan, quan sát nghề thật" : "Sign up for tours and job shadowing",
      icon: Briefcase,
    },
    {
      id: "videos",
      label: vi ? "Chuyện nghề thật" : "Real Career Stories",
      subtitle: vi ? "Lắng nghe người trong nghề chia sẻ" : "Hear from people in the field",
      icon: BookOpen,
    },
    {
      id: "report",
      label: vi ? "Báo cáo hướng nghiệp" : "Personal Career Report",
      subtitle: vi ? "Tổng hợp kết quả của riêng em" : "Your personal results summary",
      icon: FileText,
    },
    {
      id: "privacy",
      label: vi ? "Chính sách quyền riêng tư" : "Privacy Policy",
      subtitle: vi ? "Dữ liệu của em được bảo vệ thế nào" : "How your data is protected",
      icon: ShieldCheck,
    },
    ...(user?.role === "admin"
      ? [
          {
            id: "admin",
            label: vi ? "Quản trị" : "Administration",
            subtitle: vi ? "Công cụ dành cho quản trị viên" : "Admin tools",
            icon: Sliders,
          },
        ]
      : []),
  ];

  const allLabels: Record<string, string> = {
    home: vi ? "Trang chủ" : "Home",
    profile: vi ? "Hồ sơ & khám phá bản thân" : "Profile & self-discovery",
    tasks: vi ? "Thử nghề 3D" : "3D Career Labs",
    admissions: vi ? "Điểm chuẩn & Trường" : "Cutoffs & Universities",
    recommendations: vi ? "Kho nghề & Gợi ý" : "Career Directory",
    consultation: vi ? "Tư vấn chuyên gia" : "Expert Consultation",
    enterprise: vi ? "Trải nghiệm doanh nghiệp" : "Enterprise Visits",
    videos: vi ? "Chuyện nghề thật" : "Career Stories",
    report: vi ? "Báo cáo hướng nghiệp" : "Career Report",
    privacy: vi ? "Quyền riêng tư" : "Privacy Policy",
    admin: vi ? "Quản trị" : "Administration",
  };
  const tagline = isNativeApp
    ? vi
      ? "Hiểu mình · Thử nghề"
      : "Discover · Explore"
    : vi
      ? "Hiểu mình. Thử nghề. Chọn tương lai."
      : "Discover yourself. Explore your future.";
  const subtitle = currentTab === "home" ? tagline : allLabels[currentTab] || tagline;

  function navigate(tab: string, opts?: { fromBottomNav?: boolean }) {
    if (menu.current) menu.current.open = false;
    setMoreOpen(false);
    setCurrentTab(tab, opts);
  }

  // Hairline border once the page scrolls
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Desktop "More" menu: close on outside click
  useEffect(() => {
    const close = (e: PointerEvent) => {
      if (menu.current && !menu.current.contains(e.target as Node)) menu.current.open = false;
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);

  // Native Liquid Glass preference subscription
  useEffect(() => {
    if (!isNativeApp) return;
    setGlassEnabled(getKaioGlassEnabled());
    return subscribeKaioGlass(setGlassEnabled);
  }, [isNativeApp]);

  // Bottom sheet: focus, Escape, focus trap, body scroll lock, return focus (Web only; native uses KaioBottomSheet)
  useEffect(() => {
    if (!moreOpen || isNativeApp) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    sheetRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setMoreOpen(false);
        return;
      }
      if (e.key === "Tab" && sheetRef.current) {
        const focusable = sheetRef.current.querySelectorAll<HTMLElement>("button:not([disabled])");
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const active = document.activeElement;
        if (e.shiftKey && (active === first || active === sheetRef.current)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
      (moreButtonRef.current ?? previouslyFocused)?.focus?.();
    };
  }, [moreOpen, isNativeApp, setMoreOpen]);

  const moreActive = MORE_TABS.includes(currentTab);

  return (
    <>
      <header className="site-nav" data-scrolled={scrolled ? "true" : "false"}>
        <div className="site-nav-inner">
          <button
            className="site-brand"
            onClick={() => navigate("home")}
            aria-label={vi ? "CHẠM VIỆC — Trang chủ" : "CHAM VIEC — Home"}
          >
            <span className="site-brand__logo" aria-hidden="true">
              <img src="/logo.png" alt="" width={28} height={28} />
            </span>
            <span className="site-brand__text">
              <strong>CHẠM VIỆC</strong>
              <small>{subtitle}</small>
            </span>
          </button>

          <div className="nav-actions">
            {user ? (
              <button
                type="button"
                className="account-switch account-switch--signed-in md-sl"
                onClick={openAccountModal}
                aria-label={vi ? `Tài khoản ${user.email}` : `Account ${user.email}`}
                title={user.email}
              >
                <span className="account-switch__avatar" aria-hidden="true">
                  {userInitial}
                  <span className="account-switch__dot" />
                </span>
                <span className="account-switch__label">{userShortName}</span>
              </button>
            ) : (
              <button
                type="button"
                className="account-switch md-sl"
                onClick={() => openAuthModal("login")}
                aria-label={vi ? "Đăng nhập" : "Sign in"}
                title={vi ? "Đăng nhập / Đăng ký" : "Sign in / Sign up"}
              >
                <UserRound size={17} aria-hidden="true" />
                <span className="account-switch__label">
                  {vi ? "Đăng nhập" : "Sign in"}
                </span>
              </button>
            )}

            {isNativeApp && (
              <button
                ref={moreButtonRef}
                type="button"
                className="cv-top-more md-sl"
                data-active={moreActive || moreOpen ? "true" : "false"}
                aria-haspopup="dialog"
                aria-expanded={moreOpen}
                aria-label={vi ? "Thêm mục khác, tài khoản và ngôn ngữ" : "More pages, account and language"}
                title={vi ? "Thêm" : "More"}
                onClick={() => setMoreOpen(!moreOpen)}
              >
                <LayoutGrid size={20} aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              className="language-switch language-switch--top md-sl"
              onClick={() => setLanguage(vi ? "en" : "vi")}
              aria-label={vi ? "Switch to English" : "Chuyển sang tiếng Việt"}
            >
              <Globe size={16} aria-hidden="true" />
              {vi ? "VI" : "EN"}
            </button>
          </div>

          {/* Desktop top navigation */}
          <nav className="primary-nav" aria-label={vi ? "Điều hướng chính" : "Main navigation"}>
            {primary.map((item) => (
              <button
                key={item.id}
                className="md-sl"
                onClick={() => navigate(item.id)}
                aria-label={item.label}
                aria-current={currentTab === item.id ? "page" : undefined}
              >
                <item.icon size={17} aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            ))}
            <details
              ref={menu}
              className="more-nav"
              onKeyDown={(e) => {
                if (e.key === "Escape" && menu.current) {
                  menu.current.open = false;
                  menu.current.querySelector("summary")?.focus();
                }
              }}
            >
              <summary
                aria-label={vi ? "Mở các mục khác" : "More navigation"}
                className={`md-sl ${secondaryDesktop.some((x) => x.id === currentTab) ? "is-active" : ""}`}
              >
                <MoreHorizontal size={18} aria-hidden="true" />
                <span>{vi ? "Thêm" : "More"}</span>
              </summary>
              <div className="more-nav-panel">
                {secondaryDesktop.map((item) => (
                  <button
                    key={item.id}
                    className="md-sl"
                    onClick={() => navigate(item.id)}
                    aria-current={currentTab === item.id ? "page" : undefined}
                  >
                    <item.icon size={17} aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            </details>
          </nav>
        </div>
      </header>

      {/* Mobile bottom navigation bar */}
      {isNativeApp ? (
        /* App: floating dock — 4 destinations in a Liquid Glass pill + detached LUMI voice orb */
        <nav
          className="mobile-bottom-nav cv-dock"
          aria-label={vi ? "Điều hướng chính" : "Main navigation"}
        >
          <LayoutGroup id="kaio-dock">
            <div className="cv-dock__pill">
              {bottomItems.map((item) => {
                const active = currentTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="cv-dock__item"
                    data-active={active ? "true" : "false"}
                    aria-current={active ? "page" : undefined}
                    aria-label={item.label}
                    title={item.label}
                    onClick={() => {
                      if (item.id !== currentTab) kaioHaptics.selection();
                      navigate(item.id, { fromBottomNav: true });
                    }}
                  >
                    {active && (
                      <motion.span
                        layoutId="kaio-dock-active-pill"
                        className="cv-dock__active-pill"
                        aria-hidden="true"
                        transition={reducedMotion ? KAIO_INSTANT_TRANSITION : KAIO_SPRINGS.liquidPill}
                      />
                    )}
                    <item.icon size={22} strokeWidth={active ? 2.3 : 2} aria-hidden="true" />
                    <span className="cv-dock__label" aria-hidden="true">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </LayoutGroup>
          <KaioVoiceOrb>
            <button
              type="button"
              className="cv-dock__ai"
              onClick={() => {
                kaioHaptics.action();
                onOpenAssistant();
              }}
              aria-label={vi ? "Mở Đom đóm LUMI — Trợ lý hướng nghiệp AI" : "Open Firefly LUMI — AI career guide"}
              title={vi ? "Đom đóm LUMI" : "Firefly LUMI"}
            >
              <img src="/avatar-lumi.webp" alt="" width={44} height={44} />
              <span className="cv-dock__ai-dot" aria-hidden="true" />
            </button>
          </KaioVoiceOrb>
        </nav>
      ) : (
      <nav
        className="mobile-bottom-nav"
        aria-label={vi ? "Điều hướng chính" : "Main navigation"}
      >
        <div className="md-navbar">
          {bottomItems.map((item) => {
            const active = currentTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className="md-navbar__item"
                data-active={active ? "true" : "false"}
                aria-current={active ? "page" : undefined}
                onClick={() => navigate(item.id, { fromBottomNav: true })}
              >
                <span className="md-nav__pill">
                  <item.icon size={22} aria-hidden="true" />
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}
          <button
            ref={moreButtonRef}
            type="button"
            className="md-navbar__item"
            data-active={moreActive || moreOpen ? "true" : "false"}
            aria-current={moreActive ? "page" : undefined}
            aria-haspopup="dialog"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen(!moreOpen)}
          >
            <span className="md-nav__pill">
              <MoreHorizontal size={22} aria-hidden="true" />
            </span>
            <span>{vi ? "Thêm" : "More"}</span>
          </button>
        </div>
      </nav>
      )}

      {/* Mobile "More" bottom sheet */}
      {isNativeApp ? (
        <KaioBottomSheet
          open={moreOpen}
          onClose={() => setMoreOpen(false)}
          title={vi ? "Thêm" : "More"}
          titleId="more-sheet-title"
        >
          {user ? (
            <div className="more-sheet__account-card">
              <div className="more-sheet__account-head">
                <span className="more-sheet__avatar" aria-hidden="true">
                  {userInitial}
                </span>
                <div className="more-sheet__text">
                  <strong className="truncate">{user.email}</strong>
                  <small>
                    {vi ? "Đang đồng bộ trên Supabase" : "Syncing via Supabase"}
                  </small>
                </div>
              </div>
              <div className="more-sheet__account-actions">
                <button
                  type="button"
                  className="more-sheet__pill more-sheet__pill--primary"
                  onClick={() => {
                    setMoreOpen(false);
                    openAccountModal();
                  }}
                >
                  <UserRound size={16} aria-hidden="true" />
                  <span>{vi ? "Quản lý / Xóa tài khoản" : "Manage / Delete"}</span>
                </button>
                <button
                  type="button"
                  className="more-sheet__pill"
                  onClick={() => {
                    setMoreOpen(false);
                    logout();
                  }}
                >
                  <LogOut size={16} aria-hidden="true" />
                  <span>{vi ? "Đăng xuất" : "Sign out"}</span>
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="more-sheet__item more-sheet__item--account"
              onClick={() => {
                setMoreOpen(false);
                openAuthModal("login");
              }}
            >
              <span className="more-sheet__badge" aria-hidden="true">
                <UserRound size={20} />
              </span>
              <span className="more-sheet__text">
                <strong>{vi ? "Đăng nhập / Đăng ký" : "Sign in / Sign up"}</strong>
                <small>
                  {vi
                    ? "Đồng bộ hồ sơ & phiếu đăng ký Web ↔ Android"
                    : "Sync your profile & registrations across devices"}
                </small>
              </span>
            </button>
          )}
          <button
            type="button"
            className="more-sheet__item more-sheet__item--lang"
            onClick={() => {
              kaioHaptics.selection();
              setLanguage(vi ? "en" : "vi");
            }}
            aria-label={vi ? "Ngôn ngữ: Tiếng Việt. Chuyển sang English" : "Language: English. Switch to Tiếng Việt"}
          >
            <span className="more-sheet__badge" aria-hidden="true">
              <Globe size={20} />
            </span>
            <span className="more-sheet__text">
              <strong>{vi ? "Ngôn ngữ" : "Language"}</strong>
              <small>{vi ? "Tiếng Việt · chạm để chuyển sang English" : "English · tap to switch to Tiếng Việt"}</small>
            </span>
            <span className="more-sheet__trailing" aria-hidden="true">{vi ? "VI" : "EN"}</span>
          </button>
          <button
            type="button"
            role="switch"
            aria-checked={glassEnabled}
            className="more-sheet__item more-sheet__item--glass"
            onClick={() => {
              const next = !glassEnabled;
              kaioHaptics.selection();
              setKaioGlassEnabled(next);
            }}
            aria-label={
              vi
                ? `Hiệu ứng kính mờ: ${glassEnabled ? "Đang bật" : "Đang tắt"}`
                : `Liquid Glass effect: ${glassEnabled ? "On" : "Off"}`
            }
          >
            <span className="more-sheet__badge" aria-hidden="true">
              <Sparkles size={20} />
            </span>
            <span className="more-sheet__text">
              <strong>{vi ? "Hiệu ứng kính mờ" : "Liquid Glass"}</strong>
              <small>
                {vi
                  ? glassEnabled
                    ? "Đang bật · kính trong suốt & nền sáng dịu"
                    : "Đang tắt · bề mặt đặc độ tương phản cao"
                  : glassEnabled
                    ? "On · translucent glass & daylight backdrop"
                    : "Off · solid high-clarity surfaces"}
              </small>
            </span>
            <span
              className={`more-sheet__trailing ${
                glassEnabled ? "!bg-[var(--md-sys-color-primary)] !text-white" : ""
              }`}
              aria-hidden="true"
            >
              {glassEnabled ? (vi ? "BẬT" : "ON") : (vi ? "TẮT" : "OFF")}
            </span>
          </button>
          <hr className="more-sheet__divider" />
          <ul className="more-sheet__list">
            {sheetItems.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className="more-sheet__item"
                  aria-current={currentTab === item.id ? "page" : undefined}
                  onClick={() => {
                    kaioHaptics.selection();
                    navigate(item.id);
                  }}
                >
                  <span className="more-sheet__badge" aria-hidden="true">
                    <item.icon size={20} />
                  </span>
                  <span className="more-sheet__text">
                    <strong>{item.label}</strong>
                    <small>{item.subtitle}</small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <hr className="more-sheet__divider" />
          <button
            type="button"
            className="more-sheet__item more-sheet__item--ai"
            onClick={() => {
              kaioHaptics.action();
              setMoreOpen(false);
              onOpenAssistant();
            }}
          >
            <span className="more-sheet__badge overflow-hidden bg-[#DFF2EC] border border-[#E9B949]" aria-hidden="true">
              <img src="/avatar-lumi.webp" alt="" className="w-full h-full object-cover" />
            </span>
            <span className="more-sheet__text">
              <strong>{vi ? "Đom đóm LUMI" : "Ask Firefly LUMI"}</strong>
              <small>
                {vi ? "Trợ lý AI gợi mở & cung cấp thông tin hướng nghiệp" : "AI assistant for career exploration & info"}
              </small>
            </span>
          </button>
          <p className="more-sheet__note">{t.footer.disclaimer}</p>
        </KaioBottomSheet>
      ) : (
        moreOpen && (
          <div className="more-sheet-root">
            <div className="more-sheet-scrim" onClick={() => setMoreOpen(false)} aria-hidden="true" />
            <div
              ref={sheetRef}
              className="more-sheet"
              role="dialog"
              aria-modal="true"
              aria-labelledby="more-sheet-title"
              tabIndex={-1}
            >
              <span className="more-sheet__handle" aria-hidden="true" />
              <h2 id="more-sheet-title" className="more-sheet__title">
                {vi ? "Thêm" : "More"}
              </h2>
              {user ? (
                <div className="more-sheet__account-card">
                  <div className="more-sheet__account-head">
                    <span className="more-sheet__avatar" aria-hidden="true">
                      {userInitial}
                    </span>
                    <div className="more-sheet__text">
                      <strong className="truncate">{user.email}</strong>
                      <small>
                        {vi ? "Đang đồng bộ trên Supabase" : "Syncing via Supabase"}
                      </small>
                    </div>
                  </div>
                  <div className="more-sheet__account-actions">
                    <button
                      type="button"
                      className="more-sheet__pill more-sheet__pill--primary"
                      onClick={() => {
                        setMoreOpen(false);
                        openAccountModal();
                      }}
                    >
                      <UserRound size={16} aria-hidden="true" />
                      <span>{vi ? "Quản lý / Xóa tài khoản" : "Manage / Delete"}</span>
                    </button>
                    <button
                      type="button"
                      className="more-sheet__pill"
                      onClick={() => {
                        setMoreOpen(false);
                        logout();
                      }}
                    >
                      <LogOut size={16} aria-hidden="true" />
                      <span>{vi ? "Đăng xuất" : "Sign out"}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  className="more-sheet__item more-sheet__item--account"
                  onClick={() => {
                    setMoreOpen(false);
                    openAuthModal("login");
                  }}
                >
                  <span className="more-sheet__badge" aria-hidden="true">
                    <UserRound size={20} />
                  </span>
                  <span className="more-sheet__text">
                    <strong>{vi ? "Đăng nhập / Đăng ký" : "Sign in / Sign up"}</strong>
                    <small>
                      {vi
                        ? "Đồng bộ hồ sơ & phiếu đăng ký Web ↔ Android"
                        : "Sync your profile & registrations across devices"}
                    </small>
                  </span>
                </button>
              )}
              <hr className="more-sheet__divider" />
              <ul className="more-sheet__list">
                {sheetItems.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className="more-sheet__item"
                      aria-current={currentTab === item.id ? "page" : undefined}
                      onClick={() => navigate(item.id)}
                    >
                      <span className="more-sheet__badge" aria-hidden="true">
                        <item.icon size={20} />
                      </span>
                      <span className="more-sheet__text">
                        <strong>{item.label}</strong>
                        <small>{item.subtitle}</small>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <hr className="more-sheet__divider" />
              <button
                type="button"
                className="more-sheet__item more-sheet__item--ai"
                onClick={() => {
                  setMoreOpen(false);
                  onOpenAssistant();
                }}
              >
                <span className="more-sheet__badge overflow-hidden bg-[#DFF2EC] border border-[#E9B949]" aria-hidden="true">
                  <img src="/avatar-lumi.webp" alt="" className="w-full h-full object-cover" />
                </span>
                <span className="more-sheet__text">
                  <strong>{vi ? "Đom đóm LUMI" : "Ask Firefly LUMI"}</strong>
                  <small>
                    {vi ? "Trợ lý AI gợi mở & cung cấp thông tin hướng nghiệp" : "AI assistant for career exploration & info"}
                  </small>
                </span>
              </button>
            </div>
          </div>
        )
      )}
    </>
  );
};
