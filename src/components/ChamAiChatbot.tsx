import { ownerKey } from '../utils/storage';
import { authFetch } from '../utils/authSession';
import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Send,
  Sparkles,
  RotateCcw,
  Maximize2,
  Minimize2,
  RefreshCw,
  AlertCircle,
  Check,
  Square,
  BookOpen,
  ArrowRight,
  Flag,
  EyeOff,
  Eye,
  Info,
  CloudOff,
  Compass,
  Box,
} from 'lucide-react';
import type {
  AiReportReason,
  AiReportReceipt,
  AiReportSubmission,
  CoachProgress,
  LabId,
  StudentProfile,
} from '../types';
import { useLanguage } from '../i18n/LanguageContext';

export type ChatStatus = 'idle' | 'sending' | 'streaming' | 'completed' | 'interrupted' | 'error';

const AI_REPORTS_STORAGE_KEY = 'cham_viec_ai_reports';

export interface ChatSuggestedAction {
  type: 'tab' | 'lab';
  target: string;
  label: string;
}

export interface ChamAiSseEvent {
  type: 'start' | 'chunk' | 'error' | 'done';
  text?: string;
  requestId?: string;
  model?: string;
  error?: string;
  errorMessage?: string;
  canRetry?: boolean;
  intent?: string;
  persona?: string;
  presetId?: string;
  suggestedAction?: ChatSuggestedAction;
  sources?: string[];
  isOfflineMode?: boolean;
  errorDetail?: string;
}

/**
 * UTF-8 split-chunk safe SSE frame parser.
 * Uses streaming TextDecoder so multi-byte Vietnamese UTF-8 characters split across
 * network Uint8Array chunks never corrupt, and handles arbitrary event boundary splits.
 */
export function createSseStreamParser(onEvent: (event: ChamAiSseEvent) => void) {
  const decoder = new TextDecoder('utf-8');
  let buffer = '';

  const processBuffer = (flushAll: boolean) => {
    const normalized = buffer.replace(/\r\n/g, '\n');
    const blocks = normalized.split('\n\n');
    if (flushAll) {
      buffer = '';
    } else {
      buffer = blocks.pop() || '';
    }

    for (const block of blocks) {
      if (!block.trim()) continue;
      const dataLines: string[] = [];
      for (const line of block.split('\n')) {
        if (line.startsWith('data:')) {
          dataLines.push(line.slice(5).trimStart());
        }
      }
      if (dataLines.length === 0) continue;
      const payload = dataLines.join('\n').trim();
      if (!payload || payload === '[DONE]') continue;
      try {
        const parsed = JSON.parse(payload);
        if (parsed && typeof parsed === 'object' && typeof parsed.type === 'string') {
          onEvent(parsed as ChamAiSseEvent);
        }
      } catch {
        // Ignore non-JSON comments or truncated trailing fragments
      }
    }
  };

  return {
    push(chunk: Uint8Array) {
      buffer += decoder.decode(chunk, { stream: true });
      processBuffer(false);
    },
    end() {
      buffer += decoder.decode();
      processBuffer(true);
    },
  };
}

export type AiReportDeliveryStatus = 'sent' | 'draft_local';

export interface AiReportLocalRecord {
  id: string;
  messageId: string;
  reason: AiReportReason;
  note?: string;
  assistantExcerpt: string;
  language: 'vi' | 'en';
  contextTab: string;
  reportedAt: string;
  status: AiReportDeliveryStatus;
  serverReportId?: string;
  lastError?: string;
}

export async function submitAiReportToServer(
  submission: AiReportSubmission,
  fetchFn: typeof fetch = authFetch,
): Promise<{ delivered: boolean; receipt?: AiReportReceipt; errorMessage?: string }> {
  try {
    const response = await fetchFn('/api/ai-reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(submission),
    });

    let receipt: AiReportReceipt | undefined;
    try {
      receipt = await response.json();
    } catch {
      receipt = undefined;
    }

    if (response.ok && receipt?.delivered === true) {
      return { delivered: true, receipt };
    }

    return {
      delivered: false,
      receipt,
      errorMessage: receipt?.message,
    };
  } catch (err: any) {
    return {
      delivered: false,
      errorMessage: err?.message || 'NETWORK_ERROR',
    };
  }
}

interface ChamAiChatbotProps {
  isOpen: boolean;
  onClose: () => void;
  onOpen: () => void;
  profile: StudentProfile;
  userId?: string | null;
  onSyncCoachProgress?: (coachProgress: CoachProgress | null) => void;
  onOpenEnterpriseVisits?: () => void;
  currentContext: string;
  initialPrompt?: string | null;
  onClearInitialPrompt?: () => void;
  onNavigateTab?: (tab: string) => void;
  onOpenLab?: (labId: LabId) => void;
}

interface ChatMessage {
  id: string;
  sender: 'ai' | 'user';
  text: string;
  timestamp: string;
  isWelcome?: boolean;
  isError?: boolean;
  errorMessage?: string;
  failedPrompt?: string;
  sourcePrompt?: string;
  canRetry?: boolean;
  isOfflineMode?: boolean;
  suggestedAction?: ChatSuggestedAction;
  sources?: string[];
}

function buildCompactProfilePayload(profile: StudentProfile) {
  const completedCount = profile.riasecAnswerCount;
  const hasCompletedSurvey = completedCount === undefined || completedCount >= 24;
  const topRiasecList = hasCompletedSurvey
    ? Object.entries(profile.riasecScores || {})
        .sort((a, b) => b[1] - a[1])
        .filter(([, val]) => val > 0)
        .slice(0, 3)
        .map(([code, val]) => `Nhóm ${code} (${val} điểm)`)
    : [];

  return {
    grade: profile.grade,
    favoriteSubjects: profile.favoriteSubjects,
    academicStrengths: profile.academicStrengths,
    activities: profile.activities,
    riasecAnswerCount: profile.riasecAnswerCount,
    topRiasec: topRiasecList,
    riasecScores: hasCompletedSurvey ? profile.riasecScores : undefined,
    priorityValues: profile.priorityValues,
    savedCareers: profile.savedCareers,
    savedMajors: profile.savedMajors,
    preferredRegions: profile.preferredRegions,
    preferredProvinces: profile.preferredProvinces,
    budgetRange: profile.budgetRange,
    scholarshipInterest: profile.scholarshipInterest,
    estimatedScore: profile.estimatedScore,
    targetCombinations: profile.targetCombinations,
  };
}

function loadLocalReportRecords(profileId: string): AiReportLocalRecord[] {
  try {
    const raw = localStorage.getItem(ownerKey(AI_REPORTS_STORAGE_KEY, profileId));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalReportRecord(record: AiReportLocalRecord, profileId: string): void {
  try {
    const existing = loadLocalReportRecords(profileId).filter((item) => item.messageId !== record.messageId);
    const next = [...existing, record].slice(-100);
    localStorage.setItem(ownerKey(AI_REPORTS_STORAGE_KEY, profileId), JSON.stringify(next));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('cham-cloud-dirty'));
    }
  } catch (storageErr) {
    console.warn('[CHAM AI] Unable to persist report locally:', storageErr);
  }
}

export const ChamAiChatbot: React.FC<ChamAiChatbotProps> = ({
  isOpen,
  onClose,
  onOpen,
  profile,
  onSyncCoachProgress,
  currentContext,
  initialPrompt,
  onClearInitialPrompt,
  onNavigateTab,
  onOpenLab,
}) => {
  const { t, language } = useLanguage();

  const initialWelcomeText =
    language === 'vi'
      ? `Chào em! Mình là **Đom đóm LUMI** trên **CHẠM VIỆC**. Em cứ hỏi tự nhiên về nghề nghiệp, ngành học, điểm chuẩn hoặc chọn thử một phòng mô phỏng 3D nhé — hôm nay em đang băn khoăn điều gì nhất?`
      : `Hi! I'm **Firefly LUMI** on **CHẠM VIỆC**. Ask me naturally about careers, college majors, admissions data, or 3D career labs—what is on your mind today?`;

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome_1',
      sender: 'ai',
      text: initialWelcomeText,
      timestamp: language === 'vi' ? 'Vừa xong' : 'Just now',
      isWelcome: true,
    },
  ]);

  // Synchronize initial welcome message when user toggles language before starting conversation
  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].isWelcome) {
        return [
          {
            ...prev[0],
            text: initialWelcomeText,
            timestamp: language === 'vi' ? 'Vừa xong' : 'Just now',
          },
        ];
      }
      return prev;
    });
  }, [language, initialWelcomeText]);

  const [inputText, setInputText] = useState('');
  const [chatStatus, setChatStatus] = useState<ChatStatus>('idle');
  const [loadingStatus, setLoadingStatus] = useState(
    language === 'vi' ? 'Đom đóm LUMI đang suy nghĩ...' : 'Firefly LUMI is thinking...',
  );
  const [isExpanded, setIsExpanded] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  // Allow students to switch between full live Gemini guidance (default) and lightweight scripted/curated mode
  const [useScenarioMode, setUseScenarioMode] = useState(false);

  // Honest AI Report state
  const [reportingMessage, setReportingMessage] = useState<ChatMessage | null>(null);
  const [reportReason, setReportReason] = useState<AiReportReason>('inaccurate');
  const [reportNote, setReportNote] = useState('');
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportModalResult, setReportModalResult] = useState<{
    messageId: string;
    status: AiReportDeliveryStatus;
  } | null>(null);
  const [reportStatusByMessageId, setReportStatusByMessageId] = useState<
    Record<string, AiReportLocalRecord>
  >(() => {
    const map: Record<string, AiReportLocalRecord> = {};
    for (const rec of loadLocalReportRecords(profile.id)) {
      if (rec?.messageId) map[rec.messageId] = rec;
    }
    return map;
  });
  const [retryingReportId, setRetryingReportId] = useState<string | null>(null);
  const [hiddenMessageIds, setHiddenMessageIds] = useState<string[]>([]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const lastUserPromptRef = useRef<string>('');

  // UI quick prompts are short natural user conversation starters (strictly separate from server presets!)
  const quickPrompts =
    language === 'vi'
      ? [
          {
            label: '⚡ Thích điện nhưng sợ nặng Toán',
            text: 'Em thích điện nhưng sợ học nặng Toán thì nên bắt đầu từ hướng nào?',
          },
          {
            label: '🎭 Tình huống mô phỏng & 3D HVAC',
            text: 'Em tò mò về ngành nhiệt lạnh HVAC hoặc điện mặt trời, có phòng 3D nào thử trước không?',
          },
          {
            label: '🧭 Chưa biết chọn nghề gì',
            text: 'Em đang học THPT mà vẫn chưa biết mình hợp nghề nào, nên bắt đầu từ đâu?',
          },
          {
            label: '⚖️ So sánh KHMT và CNTT',
            text: 'So sánh giúp em ngành Khoa học máy tính và Công nghệ thông tin khác nhau ở điểm nào?',
          },
          {
            label: '🎓 Tra điểm chuẩn Bách khoa / UET',
            text: 'Điểm chuẩn ngành Công nghệ thông tin ĐH Công nghệ ĐHQGHN năm 2024 là bao nhiêu?',
          },
          {
            label: '👩‍🏫 Tư vấn cùng chuyên gia',
            text: 'Trên CHẠM VIỆC hiện có chuyên gia nào để em đặt buổi tư vấn không?',
          },
        ]
      : [
          {
            label: '⚡ Electrical vs. heavy math worry',
            text: 'I like electrical systems but worry about heavy math—where should I start?',
          },
          {
            label: '☀️ Try Solar or EV 3D lab',
            text: 'Can you suggest a 3D lab for solar energy or EV battery systems?',
          },
          {
            label: '🧭 Still undecided on a career',
            text: 'I am in high school and still unsure what career fits me. How should I start?',
          },
          {
            label: '⚖️ Compare CS vs. IT',
            text: 'What is the practical difference between Computer Science and Information Technology?',
          },
          {
            label: '👩‍🏫 Expert consultation status',
            text: 'Can I book a 1-on-1 career expert on CHẠM VIỆC right now?',
          },
        ];

  const scrollToBottom = (behavior: ScrollBehavior = 'smooth') => {
    messagesEndRef.current?.scrollIntoView({ behavior });
  };

  useEffect(() => {
    if (messages.length > 1 || chatStatus !== 'idle') {
      scrollToBottom();
    }
  }, [messages, chatStatus]);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      const scrollHeight = textareaRef.current.scrollHeight;
      textareaRef.current.style.height = `${Math.min(scrollHeight, 120)}px`;
    }
  }, [inputText]);

  useEffect(() => {
    if (initialPrompt && initialPrompt.trim()) {
      handleSendMessage(initialPrompt.trim());
      if (onClearInitialPrompt) onClearInitialPrompt();
    }
  }, [initialPrompt]);

  // Abort active stream on unmount
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const handleStopGeneration = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setChatStatus('interrupted');
  };

  const handleSuggestedActionClick = (action: ChatSuggestedAction) => {
    if (action.type === 'lab') {
      if (onOpenLab) {
        onOpenLab(action.target as LabId);
      } else if (onNavigateTab) {
        onNavigateTab('tasks');
      }
      onClose();
      return;
    }

    if (action.type === 'tab' && onNavigateTab) {
      onNavigateTab(action.target);
      if (typeof window !== 'undefined' && window.innerWidth < 768) {
        onClose();
      }
    }
  };

  const handleSendMessage = async (
    textToSend?: string,
    options?: { skipAppendUserMessage?: boolean; forceLiveGemini?: boolean; replaceMessageId?: string },
  ) => {
    const text = (textToSend ?? inputText).trim();
    if (!text || chatStatus === 'sending' || chatStatus === 'streaming') return;

    if (options?.forceLiveGemini && useScenarioMode) {
      setUseScenarioMode(false);
    }
    const effectiveMode: 'auto' | 'curated' =
      options?.forceLiveGemini ? 'auto' : useScenarioMode ? 'curated' : 'auto';

    lastUserPromptRef.current = text;
    const timeLabel = new Date().toLocaleTimeString(language === 'vi' ? 'vi-VN' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });

    // Build clean history snapshot BEFORE appending the current turn (shared pipeline also deduplicates)
    const chatHistory = messages
      .filter((m) => !m.isError && !m.isWelcome && m.id !== options?.replaceMessageId && m.text.trim())
      .slice(-8)
      .map((m) => ({
        sender: m.sender,
        text: m.text,
      }));

    if (options?.replaceMessageId) {
      setMessages((prev) => prev.filter((m) => m.id !== options.replaceMessageId));
    }

    if (!options?.skipAppendUserMessage) {
      const userMsg: ChatMessage = {
        id: 'usr_' + Date.now(),
        sender: 'user',
        text,
        timestamp: timeLabel,
      };
      setMessages((prev) => [...prev, userMsg]);
      setInputText('');
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    }

    setChatStatus('sending');
    setLoadingStatus(
      language === 'vi' ? 'Đom đóm LUMI đang suy nghĩ...' : 'Firefly LUMI is thinking...',
    );

    const controller = new AbortController();
    abortControllerRef.current = controller;

    const aiMsgId = 'ai_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
    let accumulatedText = '';
    let receivedAnyChunk = false;
    let streamErrorEvent: string | null = null;
    let finalAction: ChatSuggestedAction | undefined;
    let finalSources: string[] | undefined;
    let finalOffline = false;

    const requestPayload = {
      message: text,
      language,
      persona: 'cham_ai' as const,
      mode: effectiveMode,
      profile: buildCompactProfilePayload(profile),
      currentContext,
      chatHistory,
    };

    try {
      // 1. Try SSE Streaming endpoint first (/api/cham-ai/stream)
      try {
        const streamResponse = await authFetch('/api/cham-ai/stream', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify(requestPayload),
        });

        if (streamResponse.ok && streamResponse.body) {
          const reader = streamResponse.body.getReader();
          setChatStatus('streaming');

          setMessages((prev) => [
            ...prev,
            {
              id: aiMsgId,
              sender: 'ai',
              text: '',
              timestamp: timeLabel,
            },
          ]);

          const parser = createSseStreamParser((event) => {
            if (event.type === 'chunk' && event.text) {
              receivedAnyChunk = true;
              accumulatedText += event.text;
              setMessages((prev) =>
                prev.map((m) => (m.id === aiMsgId ? { ...m, text: accumulatedText } : m)),
              );
            } else if (event.type === 'done') {
              finalAction = event.suggestedAction;
              finalSources = event.sources;
              finalOffline = Boolean(event.isOfflineMode);
            } else if (event.type === 'error') {
              streamErrorEvent =
                event.errorMessage ||
                (language === 'vi'
                  ? 'AI đang bận, em vui lòng thử lại sau ít phút.'
                  : 'AI is currently busy. Please try again in a few moments.');
            }
          });

          try {
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              if (value) parser.push(value);
            }
            parser.end();
          } finally {
            reader.releaseLock?.();
          }

          if (controller.signal.aborted) {
            setChatStatus('interrupted');
            return;
          }

          if (receivedAnyChunk && accumulatedText.trim().length > 0) {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === aiMsgId
                  ? {
                      ...m,
                      text: accumulatedText,
                      suggestedAction: finalAction,
                      sources: finalSources,
                      isOfflineMode: finalOffline,
                      sourcePrompt: text,
                    }
                  : m,
              ),
            );
            setChatStatus('completed');
            return;
          }

          // Stream ended cleanly with an explicit server error and zero chunks -> remove empty placeholder
          setMessages((prev) => prev.filter((m) => m.id !== aiMsgId));
          if (streamErrorEvent) {
            throw new Error(streamErrorEvent);
          }
        }
      } catch (streamErr: any) {
        if (controller.signal.aborted) {
          setChatStatus('interrupted');
          return;
        }
        // CRITICAL: Never double-fallback if chunks were already streamed!
        if (receivedAnyChunk && accumulatedText.trim().length > 0) {
          setChatStatus('completed');
          return;
        }
        setMessages((prev) => prev.filter((m) => m.id !== aiMsgId));
        console.warn('[CHAM AI] SSE unavailable, trying non-streaming endpoint:', streamErr?.message || streamErr);
      }

      // 2. Non-streaming fallback (/api/cham-ai) — ONLY when zero chunks were streamed and not aborted
      if (!receivedAnyChunk && !controller.signal.aborted) {
        const response = await authFetch('/api/cham-ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify(requestPayload),
        });

        let data: any = null;
        try {
          data = await response.json();
        } catch {
          data = null;
        }

        if (!response.ok || data?.success === false) {
          const studentFriendlyMessage =
            data?.errorMessage ||
            (language === 'vi'
              ? 'AI đang bận, em vui lòng thử lại sau ít phút.'
              : 'AI is currently busy. Please try again in a few moments.');
          const errorReply: ChatMessage = {
            id: 'err_' + Date.now(),
            sender: 'ai',
            text: '',
            isError: true,
            errorMessage: studentFriendlyMessage,
            failedPrompt: text,
            canRetry: true,
            timestamp: timeLabel,
          };
          setMessages((prev) => prev.filter((m) => m.id !== aiMsgId).concat(errorReply));
          setChatStatus('error');
          return;
        }

        const replyText =
          data?.reply ||
          (language === 'vi'
            ? 'AI đang bận, em vui lòng thử lại sau ít phút.'
            : 'AI is currently busy. Please try again in a few moments.');
        const aiReply: ChatMessage = {
          id: aiMsgId,
          sender: 'ai',
          text: replyText,
          suggestedAction: data?.suggestedAction,
          sources: data?.sources,
          isOfflineMode: Boolean(data?.isOfflineMode),
          sourcePrompt: text,
          timestamp: timeLabel,
        };

        setMessages((prev) => prev.filter((m) => m.id !== aiMsgId).concat(aiReply));
        setChatStatus('completed');
      }
    } catch (err: any) {
      if (controller.signal.aborted) {
        setChatStatus('interrupted');
        return;
      }
      console.error('[CHAM AI Client fetch error]', err);

      const errorReply: ChatMessage = {
        id: 'err_' + Date.now(),
        sender: 'ai',
        text: '',
        isError: true,
        errorMessage:
          language === 'vi'
            ? 'Hiện chưa kết nối được tới máy chủ Đom đóm LUMI. Hồ sơ lưu trên máy vẫn dùng bình thường — em hãy thử gửi lại khi có mạng nhé.'
            : 'Could not reach the Firefly LUMI server right now. Your locally saved profile still works on-device—please retry when online.',
        failedPrompt: text,
        canRetry: true,
        timestamp: timeLabel,
      };
      setMessages((prev) => prev.filter((m) => m.id !== aiMsgId).concat(errorReply));
      setChatStatus('error');
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
    }
  };

  const handleRetry = (failedPrompt?: string) => {
    const prompt = (failedPrompt || lastUserPromptRef.current || '').trim();
    if (!prompt) return;
    // Remove only error bubbles for this prompt; do NOT duplicate the student's message!
    setMessages((prev) => prev.filter((m) => !(m.isError && m.failedPrompt === prompt)));
    handleSendMessage(prompt, { skipAppendUserMessage: true });
  };

  const handleEditFailedPrompt = (failedPrompt?: string) => {
    if (!failedPrompt) return;
    setInputText(failedPrompt);
    setMessages((prev) => prev.filter((m) => !(m.isError && m.failedPrompt === failedPrompt)));
    textareaRef.current?.focus();
  };

  const handleClearConversation = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    lastUserPromptRef.current = '';
    onSyncCoachProgress?.(null);
    setMessages([
      {
        id: 'welcome_' + Date.now(),
        sender: 'ai',
        text: initialWelcomeText,
        timestamp: language === 'vi' ? 'Vừa xong' : 'Just now',
        isWelcome: true,
      },
    ]);
    setShowClearConfirm(false);
    setReportingMessage(null);
    setReportModalResult(null);
    setReportNote('');
    setHiddenMessageIds([]);
    setChatStatus('idle');
  };

  const reportReasonOptions: Array<{ key: AiReportReason; label: string }> = [
    { key: 'inaccurate', label: t.chatbot.reportReasonInaccurate },
    { key: 'inappropriate', label: t.chatbot.reportReasonInappropriate },
    { key: 'unsafe', label: t.chatbot.reportReasonUnsafe },
    { key: 'other', label: t.chatbot.reportReasonOther },
  ];

  const handleOpenReport = (msg: ChatMessage) => {
    setReportingMessage(msg);
    const existing = reportStatusByMessageId[msg.id];
    setReportReason(existing?.reason || 'inaccurate');
    setReportNote(existing?.note || '');
    setReportModalResult(existing ? { messageId: msg.id, status: existing.status } : null);
  };

  const handleCloseReport = () => {
    setReportingMessage(null);
    setReportNote('');
    setReportModalResult(null);
  };

  const handleHideMessage = (messageId: string) => {
    setHiddenMessageIds((prev) => (prev.includes(messageId) ? prev : [...prev, messageId]));
  };

  const handleUnhideMessage = (messageId: string) => {
    setHiddenMessageIds((prev) => prev.filter((id) => id !== messageId));
  };

  const deliverReportRecord = async (record: AiReportLocalRecord) => {
    const submission: AiReportSubmission = {
      messageId: record.messageId,
      reason: record.reason,
      note: record.note?.slice(0, 500),
      assistantExcerpt: record.assistantExcerpt.slice(0, 600),
      language: record.language,
      contextTab: record.contextTab,
    };

    const result = await submitAiReportToServer(submission);
    const updated: AiReportLocalRecord = {
      ...record,
      status: result.delivered ? 'sent' : 'draft_local',
      serverReportId: result.receipt?.reportId,
      lastError: result.delivered ? undefined : result.errorMessage,
    };

    saveLocalReportRecord(updated, profile.id);
    setReportStatusByMessageId((prev) => ({
      ...prev,
      [updated.messageId]: updated,
    }));
    return updated;
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportingMessage || reportSubmitting) return;

    setReportSubmitting(true);
    try {
      const draft: AiReportLocalRecord = {
        id: 'rep_' + Date.now(),
        messageId: reportingMessage.id,
        reason: reportReason,
        note: reportNote.trim().slice(0, 500) || undefined,
        assistantExcerpt: reportingMessage.text.slice(0, 600),
        language,
        contextTab: currentContext,
        reportedAt: new Date().toISOString(),
        status: 'draft_local',
      };
      const updated = await deliverReportRecord(draft);
      setReportModalResult({ messageId: updated.messageId, status: updated.status });
    } finally {
      setReportSubmitting(false);
    }
  };

  const handleRetryDraftReport = async (messageId: string) => {
    const existing = reportStatusByMessageId[messageId];
    if (!existing || retryingReportId === messageId) return;
    setRetryingReportId(messageId);
    try {
      const updated = await deliverReportRecord(existing);
      if (reportingMessage?.id === messageId) {
        setReportModalResult({ messageId: updated.messageId, status: updated.status });
      }
    } finally {
      setRetryingReportId(null);
    }
  };

  useEffect(() => {
    if (!reportingMessage && !showClearConfirm) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (reportingMessage) handleCloseReport();
        else if (showClearConfirm) setShowClearConfirm(false);
      }
    };
    const onHardwareBack = (e: Event) => {
      if (reportingMessage) {
        e.preventDefault();
        e.stopImmediatePropagation();
        handleCloseReport();
      } else if (showClearConfirm) {
        e.preventDefault();
        e.stopImmediatePropagation();
        setShowClearConfirm(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('chamviec:back', onHardwareBack, { capture: true });
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('chamviec:back', onHardwareBack, { capture: true });
    };
  }, [reportingMessage, showClearConfirm]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const parseInlineStyles = (str: string) => {
    const parts = str.split(/(\*\*.*?\*\*|\*.*?\*)/g);
    return parts.map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={i} className="font-bold text-slate-950">
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (part.startsWith('*') && part.endsWith('*')) {
        return (
          <em key={i} className="italic text-slate-600">
            {part.slice(1, -1)}
          </em>
        );
      }
      return part;
    });
  };

  const renderFormattedMessage = (content: string, isStreamingThisMessage?: boolean) => {
    if (!content) {
      if (isStreamingThisMessage) {
        return (
          <span className="inline-flex items-center gap-1.5 text-xs text-teal-700 animate-pulse">
            <span className="w-2 h-2 rounded-full bg-teal-500 animate-ping" />
            <span>{language === 'vi' ? 'Đang phản hồi...' : 'Responding...'}</span>
          </span>
        );
      }
      return null;
    }

    const lines = content.split('\n');
    const elements: React.ReactNode[] = [];
    let tableBuffer: string[] = [];

    const flushTable = () => {
      if (tableBuffer.length === 0) return;
      const rows = tableBuffer
        .filter((l) => !/^\|[\s:-]+\|$/.test(l) && !l.includes('---'))
        .map((l) =>
          l
            .split('|')
            .filter((_, idx, arr) => idx > 0 && idx < arr.length - 1)
            .map((c) => c.trim()),
        );

      if (rows.length > 0) {
        const headerRow = rows[0];
        const bodyRows = rows.slice(1);

        elements.push(
          <div
            key={'tbl_' + elements.length}
            className="overflow-x-auto my-3 rounded-xl border border-teal-200/90 shadow-2xs"
          >
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-teal-100/80 text-teal-950 font-bold border-b border-teal-200">
                  {headerRow.map((th, i) => (
                    <th key={i} className="p-2 sm:p-2.5 whitespace-nowrap bg-teal-200/50">
                      {parseInlineStyles(th)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-teal-100 bg-white">
                {bodyRows.map((row, rIdx) => (
                  <tr key={rIdx} className={rIdx % 2 === 1 ? 'bg-teal-50/40' : 'bg-white'}>
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="p-2 sm:p-2.5 text-slate-700 align-top">
                        {parseInlineStyles(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>,
        );
      }
      tableBuffer = [];
    };

    lines.forEach((line, idx) => {
      const trimmed = line.trim();

      if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
        tableBuffer.push(trimmed);
      } else {
        flushTable();

        if (!trimmed) {
          elements.push(<div key={'sp_' + idx} className="h-2" />);
        } else if (trimmed.startsWith('### ')) {
          elements.push(
            <h4
              key={'h_' + idx}
              className="font-bold text-teal-950 text-sm mt-3 mb-1 flex items-center gap-1.5 border-b border-teal-100 pb-1"
            >
              <span className="w-2 h-2 rounded-full bg-teal-600 inline-block" />
              {parseInlineStyles(trimmed.slice(4))}
            </h4>,
          );
        } else if (trimmed.startsWith('## ')) {
          elements.push(
            <h3 key={'h2_' + idx} className="font-extrabold text-teal-900 text-sm mt-3 mb-1.5">
              {parseInlineStyles(trimmed.slice(3))}
            </h3>,
          );
        } else if (trimmed.startsWith('- ') || trimmed.startsWith('* ') || trimmed.startsWith('• ')) {
          const bulletText = trimmed.replace(/^[-*•]\s+/, '');
          elements.push(
            <div key={'li_' + idx} className="flex items-start gap-2 pl-1.5 my-1 text-slate-800">
              <span className="text-teal-600 font-bold text-sm leading-none shrink-0 mt-0.5">•</span>
              <div className="flex-1 leading-relaxed">{parseInlineStyles(bulletText)}</div>
            </div>,
          );
        } else if (/^\d+\.\s+/.test(trimmed)) {
          const numMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
          elements.push(
            <div key={'num_' + idx} className="flex items-start gap-2 pl-1.5 my-1 text-slate-800">
              <span className="font-bold text-teal-700 text-xs shrink-0 mt-0.5">
                {numMatch ? numMatch[1] + '.' : '•'}
              </span>
              <div className="flex-1 leading-relaxed">
                {parseInlineStyles(numMatch ? numMatch[2] : trimmed)}
              </div>
            </div>,
          );
        } else {
          elements.push(
            <p key={'p_' + idx} className="text-slate-800 leading-relaxed my-1">
              {parseInlineStyles(trimmed)}
            </p>,
          );
        }
      }
    });

    flushTable();

    return (
      <div className="space-y-0.5">
        {elements}
        {isStreamingThisMessage && (
          <span className="inline-block w-1.5 h-3.5 bg-teal-600 ml-1 animate-pulse align-middle" />
        )}
      </div>
    );
  };

  const isBusy = chatStatus === 'sending' || chatStatus === 'streaming';

  return (
    <>
      {/* FLOATING TRIGGER BUTTON */}
      {!isOpen && (
        <button
          type="button"
          onClick={onOpen}
          aria-label={
            language === 'vi'
              ? 'Mở Đom đóm LUMI — Chuyên gia hướng nghiệp AI'
              : 'Open Firefly LUMI — AI Career Guide'
          }
          className="chat-launcher cv-ai-fab fixed bottom-[calc(84px+env(safe-area-inset-bottom))] right-4 md:bottom-6 md:right-6 z-40"
        >
          <span className="cv-ai-fab__logo">
            <img src="/avatar-lumi.webp" alt="Đom đóm LUMI" width={40} height={40} />
            <span className="cv-ai-fab__dot" aria-hidden="true" />
          </span>
          <span className="flex flex-col items-start text-left leading-tight">
            <span className="cv-ai-fab__label">
              {language === 'vi' ? 'Đom đóm LUMI' : 'Firefly LUMI'}
            </span>
            <span className="hidden sm:block text-[11px] font-medium text-[#DFF2EC]">
              {language === 'vi' ? 'Hướng nghiệp AI' : 'AI Career Guide'}
            </span>
          </span>
          <Sparkles className="w-4 h-4 text-[#E9B949]" aria-hidden="true" />
        </button>
      )}

      {/* CHAT POPUP / DRAWER */}
      {isOpen && (
        <div className="chat-panel fixed inset-0 sm:inset-auto sm:bottom-4 sm:right-4 z-50 flex flex-col items-end w-full sm:w-auto animate-in fade-in slide-in-from-bottom-4 duration-200">
          <div
            className={`relative bg-(--md-sys-color-surface-container-lowest) sm:rounded-[28px] sm:border sm:border-(--md-sys-color-outline-variant) sm:shadow-(--md-sys-elevation-float) flex flex-col overflow-hidden transition-all duration-300 font-(family-name:--font-body) ${
              isExpanded
                ? 'w-full sm:w-[720px] h-dvh sm:h-[820px] sm:max-h-[95dvh]'
                : 'w-full sm:w-[460px] h-dvh sm:h-[640px] sm:max-h-[90dvh]'
            }`}
          >
            {/* Header */}
            <div className="bg-(--md-sys-color-ink) text-white px-3 pb-3 pt-[calc(12px+env(safe-area-inset-top))] sm:pt-3.5 sm:px-4 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-full overflow-hidden bg-[#DFF2EC] border border-[#E9B949] flex items-center justify-center shrink-0">
                  <img
                    src="/avatar-lumi.webp"
                    alt="Đom đóm LUMI"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h3 className="cv-font-display font-bold text-base leading-snug text-white">
                      {language === 'vi' ? 'Đom đóm LUMI' : 'Firefly LUMI'}
                    </h3>
                    <span className="text-[11px] font-semibold bg-(--cv-amber-container) text-(--cv-on-amber-container) px-2 py-0.5 rounded-full leading-snug">
                      {language === 'vi' ? 'Đồng hành hướng nghiệp' : 'Career Companion'}
                    </span>
                    {chatStatus === 'streaming' && (
                      <span className="text-[11px] font-medium text-teal-100 bg-white/15 px-2 py-0.5 rounded-full leading-snug">
                        {language === 'vi' ? 'Đang phản hồi...' : 'Streaming...'}
                      </span>
                    )}
                  </div>
                  <p className="text-xs leading-snug text-white/80 truncate">
                    {language === 'vi'
                      ? 'LUMI — Chuyên gia hướng nghiệp đom đóm'
                      : 'LUMI — Firefly AI Career Guide'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-0.5 text-white shrink-0">
                <button
                  type="button"
                  onClick={() => setShowClearConfirm(true)}
                  className="w-11 h-11 grid place-items-center rounded-full hover:bg-white/15 active:bg-white/20 transition-colors"
                  title={
                    language === 'vi' ? 'Xóa nhật ký trên thiết bị này' : 'Clear local conversation journal'
                  }
                  aria-label={language === 'vi' ? 'Xóa nhật ký trên thiết bị này' : 'Clear local conversation journal'}
                >
                  <RotateCcw className="w-5 h-5" />
                </button>

                <button
                  onClick={() => setIsExpanded(!isExpanded)}
                  className="w-11 h-11 hidden sm:grid place-items-center rounded-full hover:bg-white/15 active:bg-white/20 transition-colors"
                  title={
                    isExpanded
                      ? language === 'vi'
                        ? 'Thu nhỏ'
                        : 'Minimize'
                      : language === 'vi'
                        ? 'Mở rộng'
                        : 'Expand'
                  }
                  aria-label="Thu nhỏ hoặc mở rộng khung chat"
                >
                  {isExpanded ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
                </button>

                <button
                  onClick={onClose}
                  className="w-11 h-11 grid place-items-center rounded-full hover:bg-white/15 active:bg-white/20 transition-colors"
                  title={language === 'vi' ? 'Đóng cửa sổ chat' : 'Close chat'}
                  aria-label="Đóng cửa sổ chat"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
            </div>

            {/* Clear conversation confirmation banner */}
            {showClearConfirm && (
              <div className="bg-(--cv-amber-container) border-b border-(--md-sys-color-outline-variant) px-3.5 py-3 text-sm text-(--cv-on-amber-container) flex flex-wrap items-center justify-between gap-2 shrink-0 animate-in fade-in">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-(--cv-amber) shrink-0" />
                  <span>
                    {language === 'vi'
                      ? 'Xóa nhật ký trên thiết bị này để bắt đầu lại?'
                      : 'Clear local chat journal and start over?'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowClearConfirm(false)}
                    className="min-h-11 px-4 rounded-full bg-white text-(--md-sys-color-on-surface) text-xs font-semibold border border-(--md-sys-color-outline-variant) cursor-pointer"
                  >
                    {language === 'vi' ? 'Hủy' : 'Cancel'}
                  </button>
                  <button
                    type="button"
                    onClick={handleClearConversation}
                    className="min-h-11 px-4 rounded-full bg-(--md-sys-color-primary) text-white text-xs font-bold cursor-pointer"
                  >
                    {language === 'vi' ? 'Xóa nhật ký trên thiết bị này' : 'Clear journal'}
                  </button>
                </div>
              </div>
            )}

            {/* AI Role Boundary Disclaimer & Guidance Mode Strip */}
            <div
              role="note"
              className="bg-(--cv-amber-container) px-3.5 py-2 border-b border-(--md-sys-color-outline-variant) text-xs leading-snug text-(--cv-on-amber-container) space-y-1.5 shrink-0"
            >
              <div className="flex items-start gap-2">
                <Info className="w-4 h-4 text-(--cv-amber) shrink-0 mt-0.5" />
                <span>
                  {language === 'vi'
                    ? 'Lumi là trợ lý AI hỗ trợ gợi mở và cung cấp thông tin, không thay thế chuyên viên hướng nghiệp và không quyết định thay học sinh.'
                    : t.chatbot.aiDisclaimer}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 flex-wrap pl-6">
                <span className="text-[11px] font-semibold">
                  {useScenarioMode
                    ? language === 'vi'
                      ? 'Chế độ: Tư vấn theo kịch bản'
                      : 'Mode: Scripted Reference'
                    : language === 'vi'
                      ? 'Chế độ: Dùng Gemini để tư vấn'
                      : 'Mode: Live Gemini Guidance'}
                </span>
                <button
                  type="button"
                  onClick={() => setUseScenarioMode((prev) => !prev)}
                  className="text-[11px] font-bold underline text-(--md-sys-color-primary) cursor-pointer"
                >
                  {useScenarioMode
                    ? language === 'vi'
                      ? 'Dùng Gemini để tư vấn'
                      : 'Switch to Live Gemini'
                    : language === 'vi'
                      ? 'Tư vấn theo kịch bản'
                      : 'Switch to Scripted Mode'}
                </button>
              </div>
            </div>

            {/* Chat Messages scroll area */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3.5 sm:p-4 space-y-3.5 bg-(--md-sys-color-surface-container-low)">
              {messages.map((m, idx) => {
                const isLatestAi = m.sender === 'ai' && idx === messages.length - 1;
                const isCurrentlyStreaming = isLatestAi && chatStatus === 'streaming';
                const reportRec = reportStatusByMessageId[m.id];
                const isHidden = hiddenMessageIds.includes(m.id);
                const canReport =
                  m.sender === 'ai' &&
                  !m.isError &&
                  !m.isWelcome &&
                  !isCurrentlyStreaming &&
                  m.text.trim().length > 0;

                return (
                  <div
                    key={m.id}
                    className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    {/* Hidden placeholder */}
                    {!m.isError && isHidden && (
                      <div className="max-w-[92%] sm:max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs bg-(--md-sys-color-surface-container) border border-(--md-sys-color-outline-variant) text-(--md-sys-color-on-surface-variant) flex flex-wrap items-center justify-between gap-2.5">
                        <span className="inline-flex items-center gap-1.5">
                          <EyeOff className="w-3.5 h-3.5 shrink-0" />
                          <span>{t.chatbot.reportHiddenNotice}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => handleUnhideMessage(m.id)}
                          className="min-h-9 text-(--md-sys-color-primary) font-semibold underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3 h-3" />
                          <span>{t.chatbot.reportShowAgain}</span>
                        </button>
                      </div>
                    )}

                    {/* Message Bubble */}
                    {!m.isError && !isHidden && (
                      <div
                        className={`max-w-[92%] sm:max-w-[85%] rounded-[20px] px-3.5 py-3 text-sm leading-relaxed ${
                          m.sender === 'user'
                            ? 'bg-(--md-sys-color-primary) text-white rounded-br-md font-medium'
                            : 'bg-white text-(--md-sys-color-on-surface) rounded-bl-md border border-(--md-sys-color-outline-variant)'
                        }`}
                      >
                        {m.sender === 'ai'
                          ? renderFormattedMessage(m.text, isCurrentlyStreaming)
                          : m.text}

                        {/* Local reference mode indicator + 1-click Retry with Gemini */}
                        {m.sender === 'ai' && m.isOfflineMode && !isCurrentlyStreaming && (
                          <div className="mt-2 pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-teal-800">
                            <span className="inline-flex items-center gap-1.5">
                              <BookOpen className="w-3.5 h-3.5 shrink-0 text-teal-600" />
                              <span>
                                {language === 'vi'
                                  ? 'Đối chiếu từ dữ liệu tham khảo CHẠM VIỆC'
                                  : 'Grounded in CHẠM VIỆC reference data'}
                              </span>
                            </span>
                            {(m.sourcePrompt || lastUserPromptRef.current) && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  handleSendMessage(m.sourcePrompt || lastUserPromptRef.current, {
                                    skipAppendUserMessage: true,
                                    forceLiveGemini: true,
                                    replaceMessageId: m.id,
                                  })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-teal-50 hover:bg-teal-100 text-teal-800 font-bold border border-teal-200 transition-colors cursor-pointer disabled:opacity-50"
                              >
                                <RefreshCw className="w-3 h-3" />
                                <span>
                                  {language === 'vi' ? 'Thử lại với Gemini' : 'Retry with Gemini'}
                                </span>
                              </button>
                            )}
                          </div>
                        )}

                        {/* Actionable Tab / 3D Lab Navigation Chip */}
                        {m.sender === 'ai' &&
                          m.suggestedAction &&
                          !isCurrentlyStreaming &&
                          (onNavigateTab || onOpenLab) && (
                            <div className="mt-2.5 pt-2 border-t border-slate-100 flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => handleSuggestedActionClick(m.suggestedAction!)}
                                className="inline-flex items-center gap-1.5 min-h-10 px-3.5 py-1.5 rounded-full bg-(--md-sys-color-primary-container) text-(--md-sys-color-on-primary-container) hover:brightness-95 text-xs font-bold transition-all cursor-pointer"
                              >
                                {m.suggestedAction.type === 'lab' ? (
                                  <Box className="w-3.5 h-3.5 shrink-0" />
                                ) : (
                                  <Compass className="w-3.5 h-3.5 shrink-0" />
                                )}
                                <span>{m.suggestedAction.label}</span>
                                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                              </button>
                            </div>
                          )}
                      </div>
                    )}

                    {/* Error message bubble */}
                    {m.isError && (
                      <div className="max-w-[92%] sm:max-w-[85%] rounded-[20px] rounded-bl-md p-3.5 sm:p-4 text-xs bg-(--cv-amber-container) border border-(--md-sys-color-outline-variant) text-(--cv-on-amber-container) space-y-3">
                        <div className="flex items-start gap-2.5">
                          <AlertCircle className="w-4 h-4 text-(--cv-amber) shrink-0 mt-0.5" />
                          <div className="space-y-1">
                            <p className="font-bold text-sm leading-snug">
                              {m.errorMessage ||
                                (language === 'vi'
                                  ? 'AI đang bận, em vui lòng thử lại sau ít phút.'
                                  : 'AI is currently busy. Please try again in a few moments.')}
                            </p>
                            {m.failedPrompt && (
                              <div className="text-xs text-(--md-sys-color-on-surface) bg-white/80 p-2 rounded-xl border border-(--md-sys-color-outline-variant) mt-1">
                                <span className="font-semibold block text-xs text-(--md-sys-color-primary)">
                                  {language === 'vi'
                                    ? 'Câu hỏi của em được giữ nguyên:'
                                    : 'Your question was preserved:'}
                                </span>
                                <span className="italic line-clamp-3 mt-0.5">
                                  "{m.failedPrompt}"
                                </span>
                              </div>
                            )}
                          </div>
                        </div>

                        {m.canRetry && m.failedPrompt && (
                          <div className="pt-1 flex flex-wrap items-center gap-2">
                            <button
                              onClick={() => handleRetry(m.failedPrompt)}
                              className="flex items-center gap-1.5 min-h-11 px-4 rounded-full bg-(--md-sys-color-primary) text-white font-bold text-xs active:scale-95 transition-transform cursor-pointer"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                              <span>{language === 'vi' ? 'Thử lại ngay' : 'Retry now'}</span>
                            </button>
                            <button
                              onClick={() => handleEditFailedPrompt(m.failedPrompt)}
                              className="flex items-center gap-1.5 min-h-11 px-4 rounded-full bg-white text-(--md-sys-color-on-surface) font-semibold text-xs border border-(--md-sys-color-outline-variant) transition-colors cursor-pointer"
                            >
                              <span>
                                {language === 'vi' ? 'Chỉnh sửa câu hỏi' : 'Edit question'}
                              </span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Message Footer: timestamp + honest report / draft retry badge */}
                    <div className="flex flex-wrap items-center gap-1.5 mt-1 text-xs text-(--md-sys-color-on-surface-variant) px-1">
                      <span>{m.timestamp}</span>
                      {canReport && !isHidden && (
                        reportRec ? (
                          reportRec.status === 'sent' ? (
                            <>
                              <span className="inline-flex items-center gap-1 text-(--md-sys-color-on-primary-container) bg-(--md-sys-color-primary-container) px-2 py-1 rounded-full font-medium">
                                <Check className="w-3.5 h-3.5" />
                                <span>
                                  {language === 'vi' ? 'Đã gửi báo cáo' : 'Report sent'}
                                </span>
                              </span>
                              <button
                                type="button"
                                onClick={() => handleHideMessage(m.id)}
                                className="inline-flex items-center gap-1 min-h-9 text-(--md-sys-color-on-surface-variant) px-2.5 rounded-full hover:bg-(--md-sys-color-surface-container-high) transition-colors cursor-pointer"
                              >
                                <EyeOff className="w-3 h-3" />
                                <span>{t.chatbot.reportHideMessage}</span>
                              </button>
                            </>
                          ) : (
                            <>
                              <span className="inline-flex items-center gap-1 text-amber-900 bg-amber-100 px-2 py-1 rounded-full font-medium">
                                <CloudOff className="w-3.5 h-3.5" />
                                <span>
                                  {language === 'vi'
                                    ? 'Đã lưu nháp trên máy'
                                    : 'Saved draft locally'}
                                </span>
                              </span>
                              <button
                                type="button"
                                disabled={retryingReportId === m.id}
                                onClick={() => handleRetryDraftReport(m.id)}
                                className="inline-flex items-center gap-1 min-h-9 text-(--md-sys-color-primary) font-semibold px-2.5 rounded-full hover:bg-(--md-sys-color-primary-container)/60 transition-colors cursor-pointer disabled:opacity-50"
                              >
                                <RefreshCw
                                  className={`w-3 h-3 ${retryingReportId === m.id ? 'animate-spin' : ''}`}
                                />
                                <span>
                                  {language === 'vi' ? 'Thử gửi lại' : 'Retry sending'}
                                </span>
                              </button>
                            </>
                          )
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleOpenReport(m)}
                            aria-label={
                              language === 'vi'
                                ? 'Báo cáo phản hồi AI này'
                                : 'Report this AI response'
                            }
                            className="inline-flex items-center gap-1 min-h-9 text-(--md-sys-color-on-surface-variant) px-2.5 rounded-full hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                          >
                            <Flag className="w-3.5 h-3.5" />
                            <span>{t.chatbot.reportBtn}</span>
                          </button>
                        )
                      )}
                    </div>
                  </div>
                );
              })}

              {chatStatus === 'sending' && (
                <div className="flex items-center gap-2.5 px-3.5 py-3 rounded-[20px] bg-white border border-(--md-sys-color-outline-variant) text-xs text-(--md-sys-color-primary) w-fit">
                  <div className="flex gap-1">
                    <span className="w-2 h-2 rounded-full bg-teal-600 animate-bounce" />
                    <span className="w-2 h-2 rounded-full bg-teal-500 animate-bounce [animation-delay:0.2s]" />
                    <span className="w-2 h-2 rounded-full bg-amber-500 animate-bounce [animation-delay:0.4s]" />
                  </div>
                  <span className="font-medium">{loadingStatus}</span>
                </div>
              )}

              {chatStatus === 'interrupted' && (
                <div className="p-3 rounded-2xl bg-(--md-sys-color-surface-container) border border-(--md-sys-color-outline-variant) text-(--md-sys-color-on-surface-variant) text-xs flex items-center justify-between gap-2">
                  <span>
                    {language === 'vi'
                      ? 'Đã dừng câu trả lời theo yêu cầu của em.'
                      : 'Generation stopped as requested.'}
                  </span>
                  {lastUserPromptRef.current && (
                    <button
                      onClick={() => handleRetry(lastUserPromptRef.current)}
                      className="min-h-11 text-(--md-sys-color-primary) font-bold hover:underline cursor-pointer"
                    >
                      {language === 'vi' ? 'Gửi lại câu hỏi →' : 'Resend question →'}
                    </button>
                  )}
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Quick Prompts Chips (User starters, distinct from server editorial presets) */}
            <div className="px-3 py-2 bg-(--md-sys-color-surface-container-low) border-t border-(--md-sys-color-outline-variant) overflow-x-auto scrollbar-none flex items-center gap-2 shrink-0">
              <span className="text-xs text-(--md-sys-color-on-surface-variant) font-semibold shrink-0 hidden sm:inline">
                {language === 'vi' ? 'Gợi ý mở lời:' : 'Quick starters:'}
              </span>
              {quickPrompts.map((btn, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSendMessage(btn.text)}
                  disabled={isBusy}
                  className="min-h-10 px-3.5 rounded-full bg-white border border-(--md-sys-color-outline-variant) text-xs font-medium text-(--md-sys-color-on-surface) whitespace-nowrap transition-colors cursor-pointer disabled:opacity-50 active:bg-(--md-sys-color-primary-container)"
                >
                  {btn.label}
                </button>
              ))}
            </div>

            {/* Input Form with Stop / Send toggle */}
            <div className="px-3 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] bg-(--md-sys-color-surface-container-lowest) border-t border-(--md-sys-color-outline-variant) shrink-0">
              <div className="flex items-end gap-2">
                <textarea
                  ref={textareaRef}
                  rows={1}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={
                    isBusy
                      ? language === 'vi'
                        ? 'Đom đóm LUMI đang phản hồi... bấm Dừng để ngừng'
                        : 'Firefly LUMI is replying... tap Stop to pause'
                      : language === 'vi'
                        ? 'Nhập câu hỏi tự nhiên cho Đom đóm LUMI...'
                        : 'Ask Firefly LUMI a question...'
                  }
                  disabled={isBusy}
                  className="flex-1 min-h-12 px-4 py-3 rounded-3xl bg-white border border-(--md-sys-color-outline) text-base sm:text-sm text-(--md-sys-color-on-surface) placeholder:text-(--md-sys-color-on-surface-variant) focus:border-(--md-sys-color-secondary) focus:ring-2 focus:ring-(--md-sys-color-secondary) focus:outline-none resize-none max-h-28 overflow-y-auto leading-relaxed disabled:bg-(--md-sys-color-surface-container)"
                />

                {isBusy ? (
                  <button
                    type="button"
                    onClick={handleStopGeneration}
                    aria-label="Dừng phản hồi"
                    className="px-4 h-12 rounded-full bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs flex items-center gap-1.5 shrink-0 active:scale-95 transition-all cursor-pointer"
                    title="Dừng phản hồi"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>{language === 'vi' ? 'Dừng' : 'Stop'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleSendMessage()}
                    disabled={!inputText.trim()}
                    aria-label="Gửi tin nhắn"
                    className="w-12 h-12 rounded-full bg-(--md-sys-color-primary) disabled:opacity-40 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer active:scale-95"
                  >
                    <Send className="w-5 h-5" />
                  </button>
                )}
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-(--md-sys-color-on-surface-variant) px-1">
                <span className="hidden sm:inline">
                  {language === 'vi' ? 'Shift + Enter để xuống dòng' : 'Shift + Enter for new line'}
                </span>
                <span>
                  {language === 'vi'
                    ? 'Đom đóm LUMI • Đồng hành hướng nghiệp'
                    : 'Firefly LUMI • Career Companion'}
                </span>
              </div>
            </div>

            {/* Honest AI Response Report Overlay */}
            {reportingMessage && (
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="cham-ai-report-title"
                onClick={handleCloseReport}
                className="absolute inset-0 z-20 bg-[rgb(31_27_19/0.42)] flex items-end sm:items-center justify-center p-3 sm:p-4 pb-[calc(12px+env(safe-area-inset-bottom))]"
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="bg-(--md-sys-color-surface-container-lowest) rounded-[28px] border border-(--md-sys-color-outline-variant) shadow-(--md-sys-elevation-float) w-full max-w-md max-h-[88%] overflow-y-auto p-4 sm:p-5 space-y-3.5"
                >
                  <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-(--md-sys-color-outline-variant)">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-700 flex items-center justify-center shrink-0">
                        <Flag className="w-4 h-4" />
                      </div>
                      <h4 id="cham-ai-report-title" className="cv-heading text-base">
                        {t.chatbot.reportModalTitle}
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={handleCloseReport}
                      aria-label={t.common.close}
                      className="w-11 h-11 -mr-2 -mt-1.5 grid place-items-center rounded-full text-(--md-sys-color-on-surface-variant) hover:bg-(--md-sys-color-surface-container-high) transition-colors cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {reportModalResult && reportModalResult.messageId === reportingMessage.id ? (
                    reportModalResult.status === 'sent' ? (
                      <div className="space-y-4 py-2 text-center">
                        <div className="w-11 h-11 rounded-full bg-(--md-sys-color-primary-container) text-(--md-sys-color-on-primary-container) flex items-center justify-center mx-auto">
                          <Check className="w-5 h-5" />
                        </div>
                        <p className="text-sm font-bold text-(--md-sys-color-on-surface) leading-relaxed">
                          {language === 'vi'
                            ? 'Đã gửi báo cáo tới đội ngũ CHẠM VIỆC — Cảm ơn bạn!'
                            : 'Report sent to the CHẠM VIỆC team — Thank you!'}
                        </p>
                        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              handleHideMessage(reportingMessage.id);
                              handleCloseReport();
                            }}
                            className="min-h-11 px-4 rounded-full bg-(--md-sys-color-surface-container-high) text-(--md-sys-color-on-surface) font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <EyeOff className="w-3.5 h-3.5" />
                            <span>{t.chatbot.reportHideMessage}</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleCloseReport}
                            className="min-h-11 px-5 rounded-full bg-(--md-sys-color-primary) text-white font-bold text-xs cursor-pointer"
                          >
                            {t.common.close}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-4 py-2 text-center">
                        <div className="w-11 h-11 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center mx-auto">
                          <CloudOff className="w-5 h-5" />
                        </div>
                        <div className="space-y-1">
                          <p className="text-sm font-bold text-(--md-sys-color-on-surface) leading-relaxed">
                            {language === 'vi'
                              ? 'Chưa gửi được tới máy chủ — đã lưu nháp trên máy'
                              : 'Could not send to server — saved locally as a draft'}
                          </p>
                          <p className="text-xs text-(--md-sys-color-on-surface-variant) leading-relaxed">
                            {language === 'vi'
                              ? 'Báo cáo chưa được gửi lên hệ thống do mất kết nối hoặc kho lưu máy chủ tạm gián đoạn. Em có thể bấm thử gửi lại ngay bên dưới.'
                              : 'The report was not received by the server because you are offline or report storage is temporarily unavailable. You can retry sending below.'}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                          <button
                            type="button"
                            disabled={retryingReportId === reportingMessage.id}
                            onClick={() => handleRetryDraftReport(reportingMessage.id)}
                            className="min-h-11 px-4 rounded-full bg-(--md-sys-color-primary) text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <RefreshCw
                              className={`w-3.5 h-3.5 ${
                                retryingReportId === reportingMessage.id ? 'animate-spin' : ''
                              }`}
                            />
                            <span>
                              {language === 'vi' ? 'Thử gửi lại' : 'Retry sending'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={handleCloseReport}
                            className="min-h-11 px-4 rounded-full border border-(--md-sys-color-outline) text-(--md-sys-color-on-surface) font-semibold text-xs cursor-pointer"
                          >
                            {t.common.close}
                          </button>
                        </div>
                      </div>
                    )
                  ) : (
                    <form onSubmit={handleSubmitReport} className="space-y-3.5 text-sm">
                      <p className="text-(--md-sys-color-on-surface-variant) leading-relaxed">
                        {t.chatbot.reportModalSubtitle}
                      </p>

                      <div
                        className="space-y-2"
                        role="radiogroup"
                        aria-label={t.chatbot.reportModalTitle}
                      >
                        {reportReasonOptions.map((option) => {
                          const selected = reportReason === option.key;
                          return (
                            <label
                              key={option.key}
                              className={`flex items-center gap-2.5 min-h-12 px-3 rounded-2xl border transition-colors cursor-pointer ${
                                selected
                                  ? 'bg-(--md-sys-color-primary-container) border-(--md-sys-color-primary) text-(--md-sys-color-on-primary-container) font-semibold'
                                  : 'bg-(--md-sys-color-surface-container-low) border-(--md-sys-color-outline-variant) text-(--md-sys-color-on-surface)'
                              }`}
                            >
                              <input
                                type="radio"
                                name="cham_ai_report_reason"
                                value={option.key}
                                checked={selected}
                                onChange={() => setReportReason(option.key)}
                                className="accent-(--md-sys-color-primary) w-5 h-5 shrink-0"
                              />
                              <span>{option.label}</span>
                            </label>
                          );
                        })}
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor="cham-ai-report-note"
                          className="block font-semibold text-(--md-sys-color-on-surface)"
                        >
                          {t.chatbot.reportNoteLabel}
                        </label>
                        <textarea
                          id="cham-ai-report-note"
                          rows={2}
                          maxLength={500}
                          value={reportNote}
                          onChange={(e) => setReportNote(e.target.value)}
                          placeholder={t.chatbot.reportNotePlaceholder}
                          className="w-full p-3 rounded-2xl border border-(--md-sys-color-outline) text-base sm:text-sm text-(--md-sys-color-on-surface) focus:ring-2 focus:ring-(--md-sys-color-secondary) focus:border-(--md-sys-color-secondary) focus:outline-none resize-none"
                        />
                        <p className="text-[11px] text-(--md-sys-color-on-surface-variant) text-right">
                          {reportNote.length}/500
                        </p>
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={handleCloseReport}
                          className="min-h-11 px-4 rounded-full border border-(--md-sys-color-outline) text-(--md-sys-color-on-surface) font-semibold hover:bg-(--md-sys-color-surface-container-low) cursor-pointer"
                        >
                          {t.common.cancel}
                        </button>
                        <button
                          type="submit"
                          disabled={reportSubmitting}
                          className="min-h-11 px-5 rounded-full bg-(--md-sys-color-primary) text-white font-bold cursor-pointer disabled:opacity-50"
                        >
                          {reportSubmitting
                            ? language === 'vi'
                              ? 'Đang gửi...'
                              : 'Sending...'
                            : t.chatbot.reportSubmit}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
