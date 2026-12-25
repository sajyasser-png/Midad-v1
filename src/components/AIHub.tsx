import React, { useState, useEffect, useRef, useImperativeHandle, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Send, Trash2, History, Sparkles, X, ChevronLeft, ChevronDown, MessageSquare, Book, Lightbulb, ShieldAlert, RotateCcw, Copy, Volume2, Trash, StopCircle, RefreshCw, Share2, AudioLines, Image as ImageIcon, Palette, MonitorPlay, Cpu, ArrowDown, Heart, Users, Zap, Leaf, Mic, Brain, BookOpen, Download, Square as SquareIcon, Loader2, Terminal, Settings2, MoreVertical, Globe, ExternalLink, Monitor, Sun, Moon, KeyRound, Eye, EyeOff, CheckCircle2, ShieldCheck } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { AIProviderKey, AI_PROVIDERS, AIMessage, WebSource, generateRecitationStream, callAIStream, getDynamicModelsList, fetchAllProvidersModels, sanitizeGeminiModel, setProviderApiKey, verifyProviderApiKey, getApiKey, isSafeHttpUrl, normalizeConversationMessages } from '../services/aiService';
import { ReadAloud } from './ReadAloud';
import { ImageGenerator } from './ImageGenerator';
import { safeLocalStorageSet, getSurahDisplayName } from '../lib/utils';
import { useTheme } from '../hooks/useTheme';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  type?: 'chat' | 'event';
  eventIconName?: 'book' | 'history' | 'sparkles';
  model?: string;
  thinking?: string;
  sources?: WebSource[];
  searchQueries?: string[];
}

interface AIHubProps {
  isOpen: boolean;
  onClose: () => void;
  currentContext?: {
    surah?: string;
    ayah?: number;
    text?: string;
    tafsir?: string;
    tafsirRequest?: string;
    timestamp?: number;
  };
  provider: AIProviderKey;
  isFullScreen?: boolean;
  onAction?: (action: string, data?: any) => void;
  selectedVoice: string;
  viewMode?: string;
  lastSearchedText?: string;
  selectedReciter?: string;
  selectedQiraat?: string;
  selectedTafsir?: string;
  selectedTranslation?: string;
  initialInput?: string;
}

// Global cache for AIHub audio URLs to persist across unmounts
const globalAudioUrls: Record<string, string> = {};

const CHAT_TIME_FORMATTER = new Intl.DateTimeFormat('ar-SA-u-nu-latn', {
  hour: '2-digit',
  minute: '2-digit',
});

const formatMessageTime = (ts?: number) => {
  if (!ts || !Number.isFinite(ts)) return '';
  try {
    return CHAT_TIME_FORMATTER.format(new Date(ts));
  } catch {
    return '';
  }
};

const createSafeMarkdownComponents = (isUser: boolean) => ({
  p: ({ children }: any) => <p className="my-2.5 first:mt-0 last:mb-0 leading-[1.9]">{children}</p>,
  h1: ({ children }: any) => <h1 className={`text-lg font-bold mt-4 mb-2 font-kufi ${isUser ? 'text-sys-accent-text' : 'text-sys-text'}`}>{children}</h1>,
  h2: ({ children }: any) => <h2 className={`text-base font-bold mt-3.5 mb-1.5 font-kufi ${isUser ? 'text-sys-accent-text' : 'text-sys-text'}`}>{children}</h2>,
  h3: ({ children }: any) => <h3 className={`text-sm font-bold mt-3 mb-1 ${isUser ? 'text-sys-accent-text' : 'text-sys-accent'}`}>{children}</h3>,
  ul: ({ children }: any) => <ul className="list-disc pr-5 my-2.5 space-y-1.5">{children}</ul>,
  ol: ({ children }: any) => <ol className="list-decimal pr-5 my-2.5 space-y-1.5">{children}</ol>,
  li: ({ children }: any) => <li className="leading-[1.85]">{children}</li>,
  blockquote: ({ children }: any) => (
    <blockquote className={`my-3 pr-3.5 border-r-4 py-2 pl-2 rounded-l-lg font-amiri text-[1.05em] leading-[2] ${isUser ? 'border-white/50 bg-black/15 text-sys-accent-text' : 'border-sys-accent bg-sys-accent-soft/50 text-sys-text'}`}>
      {children}
    </blockquote>
  ),
  hr: () => <hr className={`my-4 ${isUser ? 'border-current/20' : 'border-sys-border'}`} />,
  a: ({ href, children }: any) => {
    if (!isSafeHttpUrl(href)) {
      return <span className="underline decoration-dotted">{children}</span>;
    }
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={`underline underline-offset-2 hover:opacity-80 font-medium ${isUser ? 'text-sys-accent-text' : 'text-emerald-600 dark:text-emerald-400'}`}
      >
        {children}
      </a>
    );
  },
});

const assistantMarkdownComponents = createSafeMarkdownComponents(false);
const userMarkdownComponents = createSafeMarkdownComponents(true);

export interface ChatInputRef {
  append: (text: string) => void;
  clear: () => void;
  get: () => string;
  set: (text: string) => void;
}

const SUGGESTIONS = [
  { icon: <Book size={16} />, text: "اشرح لي معنى سورة الفاتحة بشكل مبسط وميسر", category: "قرآن وتفسير" },
  { icon: <History size={16} />, text: "ما هي أسباب نزول سورة الكهف وما العبرة منها؟", category: "أسباب النزول" },
  { icon: <Sparkles size={16} />, text: "كيف أربط آيات الصبر في القرآن بالسنة النبوية؟", category: "الربط بالسنة" },
  { icon: <Lightbulb size={16} />, text: "ابتكر لي خطة ذكية ومبتكرة لحفظ القرآن ومراجعته", category: "حلول ذكية" },
  { icon: <ShieldAlert size={16} />, text: "كيف أتعامل مع ضغوط الحياة المعاصرة من منظور إسلامي؟", category: "حياة المسلم" },
  { icon: <Heart size={16} />, text: "كيف أصل للخشوع التام في الصلاة وتصفية الذهن؟", category: "تطوير روحي" },
  { icon: <Users size={16} />, text: "ما هي أسس بناء أسرة مسلمة سعيدة ومستقرة؟", category: "علاقات اجتماعية" },
  { icon: <Zap size={16} />, text: "اقترح لي روتيناً يومياً يجمع بين الإنتاجية والعبادة", category: "إنتاجية وحياة" },
  { icon: <MessageSquare size={16} />, text: "كيف أرد على الشبهات المعاصرة حول الإسلام بحكمة؟", category: "فكر ودعوة" },
  { icon: <Leaf size={16} />, text: "استخرج لي إعجازاً علمياً أو لغوياً من القرآن الكريم", category: "إعجاز وتأمل" },
  { icon: <Book size={16} />, text: "ما هي آداب تلاوة القرآن الكريم؟", category: "أخلاق وسلوك" },
  { icon: <Users size={16} />, text: "كيف أربي أطفالي على حب الصلاة؟", category: "تربية" },
  { icon: <Heart size={16} />, text: "أريد نصائح للتخلص من التوتر والقلق بذكر الله", category: "صحة ونفس" },
  { icon: <History size={16} />, text: "ما هي قصة أصحاب الفيل؟", category: "تاريخ" },
  { icon: <Sparkles size={16} />, text: "كيف كان النبي صلى الله عليه وسلم يقضي يومه؟", category: "سيرة نبوية" },
  { icon: <Zap size={16} />, text: "ما هي أهمية الصدقة في دفع البلاء؟", category: "تطوير روحي" },
  { icon: <Lightbulb size={16} />, text: "كيف أتعامل مع الفشل وأبدأ من جديد بالتوكل على الله؟", category: "تحفيز" },
  { icon: <MessageSquare size={16} />, text: "ما هي شروط قبول الدعاء؟", category: "تطوير روحي" },
  { icon: <History size={16} />, text: "حدثني عن فضل صلاة الفجر في جماعة", category: "تطوير روحي" },
  { icon: <Leaf size={16} />, text: "كيف أحافظ على نظافة البيئة من منظور إسلامي؟", category: "بيئة" },
  { icon: <Book size={16} />, text: "اربط هذه الآية بالسنة النبوية الشريفة", category: "قرآن وسنة" },
  { icon: <Lightbulb size={16} />, text: "ما هي الدروس التربوية المستفادة من هذه الآية؟", category: "تربية" },
  { icon: <Zap size={16} />, text: "كيف أطبق هذه الآية في حياتي اليومية؟", category: "تطبيق عملي" },
  { icon: <Sparkles size={16} />, text: "ما هي اللطائف البلاغية في هذا الموضع؟", category: "بلاغة" },
  { icon: <History size={16} />, text: "هل هناك أحاديث قدسية تتعلق بهذا المعنى؟", category: "حديث" },
  { icon: <ShieldAlert size={16} />, text: "خطة عمل مقترحة للعمل بمقتضى هذه الآية", category: "تطبيق عملي" },
  { icon: <Brain size={16} />, text: "حلل لي هذه الآية من منظور علم النفس الحديث", category: "تحليل ذكي" },
  { icon: <Users size={16} />, text: "كيف يمكن توظيف هذه الآية في حل النزاعات الأسرية؟", category: "علاقات" },
  { icon: <Cpu size={16} />, text: "ما هي الإعجازات العلمية المكتشفة في هذه السورة؟", category: "إعجاز" },
  { icon: <History size={16} />, text: "أريد ملخصاً لأهم الدروس المستفادة من سيرة الصحابة في هذه الآية", category: "تاريخ" },
  { icon: <Heart size={16} />, text: "كيف تعزز هذه الآية الصحة النفسية والمرونة؟", category: "صحة ونفس" },
  { icon: <Zap size={16} />, text: "استخرج لي 5 فوائد عملية من هذه السورة", category: "تطبيق عملي" },
];

const ChatInput = React.memo(React.forwardRef<ChatInputRef, { 
  onSendMessage: (text: string) => void, 
  isLoading: boolean,
  enableWebSearch: boolean,
  onToggleWebSearch: () => void,
  enableDeepThinking: boolean,
  onToggleDeepThinking: () => void
}>(({ onSendMessage, isLoading, enableWebSearch, onToggleWebSearch, enableDeepThinking, onToggleDeepThinking }, ref) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [localInput, setLocalInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    if (typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)) {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = false;
      recognitionRef.current.lang = 'ar-SA';

      recognitionRef.current.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setLocalInput(prev => prev + (prev ? ' ' : '') + transcript);
        setIsListening(false);
      };

      recognitionRef.current.onerror = () => {
        setIsListening(false);
      };

      recognitionRef.current.onend = () => {
        setIsListening(false);
      };
    }
  }, []);

  const toggleListening = () => {
    if (!recognitionRef.current) return;
    if (isListening) {
      recognitionRef.current.stop();
    } else {
      try {
        recognitionRef.current.start();
        setIsListening(true);
      } catch {
        setIsListening(false);
      }
    }
  };

  useImperativeHandle(ref, () => ({
    append: (text: string) => {
      setLocalInput(prev => prev + (prev ? ' ' : '') + text);
    },
    clear: () => {
      setLocalInput('');
      if (textareaRef.current) {
        textareaRef.current.style.height = '38px';
      }
    },
    get: () => localInput,
    set: (text: string) => {
      setLocalInput(text);
    }
  }));

  const handleSend = () => {
    if (localInput.trim() && !isLoading) {
      onSendMessage(localInput);
      setLocalInput('');
      if (textareaRef.current) {
        textareaRef.current.style.height = '38px';
      }
    }
  };

  return (
    <div className="relative group">
      <div className="relative bg-sys-field rounded-2xl shadow-sm border border-sys-border transition-all duration-300 focus-within:shadow-md focus-within:border-sys-accent flex flex-col">
        {/* Command Mode Indicator */}
        {localInput.startsWith('/') && (
          <motion.div 
            initial={{ opacity: 0, y: 10, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            className="absolute -top-8 right-3 bg-sys-accent text-sys-accent-text px-2.5 py-1 rounded-full text-[11px] font-bold flex items-center gap-1.5 shadow-md border border-sys-accent-border"
          >
            <Terminal size={12} />
            وضع الأوامر الذكية نشط
          </motion.div>
        )}
        <textarea
          ref={textareaRef}
          value={localInput}
          onChange={(e) => {
            setLocalInput(e.target.value);
            e.target.style.height = 'auto';
            e.target.style.height = `${Math.min(e.target.scrollHeight, 130)}px`;
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
          placeholder="كيف يمكنني مساعدتك؟ (اكتب / للأوامر)"
          className="w-full bg-transparent border-none px-3 py-2 min-h-[38px] max-h-[130px] text-sm focus:ring-0 outline-none resize-none text-sys-field-text leading-relaxed placeholder:text-sys-subtle font-medium"
          rows={1}
          dir="rtl"
          lang="ar"
        />
        
        {/* Compact Toolkit Row */}
        <div className="flex items-center justify-between px-1.5 pb-1.5 gap-1">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onToggleDeepThinking}
              className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 border ${enableDeepThinking ? 'bg-sys-accent text-sys-accent-text border-transparent shadow-sm' : 'bg-sys-surface-2 text-sys-text border-sys-border hover:bg-sys-surface-3'}`}
              title="تفعيل أو تعطيل التفكير العميق لجميع النماذج"
            >
              <Lightbulb size={13} className={enableDeepThinking ? 'fill-current' : ''} />
              <span className="hidden sm:inline">تفكير</span>
            </button>
            <button
              type="button"
              onClick={onToggleWebSearch}
              className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 border ${enableWebSearch ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm' : 'bg-sys-surface-2 text-emerald-700 dark:text-emerald-300 border-sys-border hover:bg-sys-surface-3'}`}
              title="تفعيل أو تعطيل بحث الويب وجلب محتوى الروابط (Web Search & Web Fetch)"
            >
              <Globe size={13} />
              <span className="hidden sm:inline">ويب</span>
            </button>
          </div>
          
          <div className="flex items-center gap-1">
            <button
              onClick={() => {
                if (!localInput.startsWith('/')) {
                  setLocalInput('/' + localInput);
                  textareaRef.current?.focus();
                }
              }}
              className={`w-8 h-8 rounded-xl transition-all flex items-center justify-center border ${localInput.startsWith('/') ? 'bg-sys-accent text-sys-accent-text border-transparent' : 'bg-sys-surface-2 text-sys-muted hover:text-sys-text border-sys-border'}`}
              title="وضع الأوامر (/)"
            >
              <Terminal size={15} />
            </button>
            <button
              onClick={toggleListening}
              className={`w-8 h-8 rounded-xl transition-all flex items-center justify-center border ${isListening ? 'bg-rose-500 text-white animate-pulse border-transparent' : 'bg-sys-surface-2 text-sys-muted hover:text-sys-text border-sys-border'}`}
              title={isListening ? "إيقاف الاستماع" : "تحدث الآن"}
            >
              {isListening ? <StopCircle size={15} /> : <Mic size={15} />}
            </button>
            <button
              onClick={handleSend}
              disabled={!localInput.trim() || isLoading}
              className="w-8 h-8 bg-sys-accent hover:bg-sys-accent-hover text-sys-accent-text rounded-xl disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-sm active:scale-95 flex items-center justify-center"
            >
              {isLoading ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} className="rtl:-scale-x-100 rtl:ml-0.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}));

export const AIHub: React.FC<AIHubProps> = ({ 
  isOpen, onClose, currentContext, provider, isFullScreen = false, 
  onAction, selectedVoice, viewMode, lastSearchedText,
  selectedReciter, selectedQiraat, selectedTafsir, selectedTranslation,
  initialInput = ''
}) => {
  const { themeMode, isDarkMode, setTheme } = useTheme();
  const [activeTab, setActiveTab] = useState<'chat' | 'image'>('chat');
  const [isZenMode, setIsZenMode] = useState(false);
  const [messages, setMessages] = useState<Message[]>(() => {
    try {
      const saved = localStorage.getItem('ai_chat_history');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      console.error("Failed to parse chat history:", e);
      return [];
    }
  });
  const chatInputRef = useRef<ChatInputRef>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (isOpen && initialInput) {
      setTimeout(() => {
        chatInputRef.current?.set(initialInput);
      }, 100);
    }
  }, [isOpen, initialInput]);
  const [showHistory, setShowHistory] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showMenu) return;
    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowMenu(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowMenu(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [showMenu]);
  const [localProvider, setLocalProvider] = useState<AIProviderKey>(() => {
    const saved = localStorage.getItem('ai_provider') as AIProviderKey;
    return (saved && saved !== 'pollinations' && AI_PROVIDERS[saved]) ? saved : 'gemini';
  });
  const [selectedModel, setSelectedModel] = useState<string>(() => {
    const savedProvider = (localStorage.getItem('ai_provider') as AIProviderKey) || 'gemini';
    const safeProvider = (savedProvider !== 'pollinations' && AI_PROVIDERS[savedProvider]) ? savedProvider : 'gemini';
    const savedModel = localStorage.getItem(`ai_model_${safeProvider}`);
    const model = safeProvider === 'gemini'
      ? sanitizeGeminiModel(savedModel, 'text')
      : (savedModel || AI_PROVIDERS[safeProvider].defaultModel);
    return `${safeProvider}|${model}`;
  });
  const [localApiKey, setLocalApiKey] = useState(() => {
    const saved = localStorage.getItem('ai_provider') as AIProviderKey;
    const safeProvider = (saved && saved !== 'pollinations' && AI_PROVIDERS[saved]) ? saved : 'gemini';
    const keyName = AI_PROVIDERS[safeProvider]?.keyName;
    return keyName ? (localStorage.getItem(keyName) || '') : '';
  });
  const [showApiKey, setShowApiKey] = useState(false);
  const [isVerifyingKey, setIsVerifyingKey] = useState(false);
  const [keyVerifyStatus, setKeyVerifyStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [enableWebSearch, setEnableWebSearch] = useState<boolean>(() => {
    return localStorage.getItem('aihub_web_search') === 'true';
  });
  const [enableDeepThinking, setEnableDeepThinking] = useState<boolean>(() => {
    return localStorage.getItem('aihub_deep_thinking') === 'true';
  });
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [audioUrls, setAudioUrls] = useState<Record<string, string>>(globalAudioUrls);
  const [isGeneratingAudio, setIsGeneratingAudio] = useState<string | null>(null);
  const [useAIRecitation, setUseAIRecitation] = useState<boolean>(() => {
    const saved = localStorage.getItem('use_ai_recitation');
    return saved !== null ? JSON.parse(saved) : true;
  });
  const [showScrollButton, setShowScrollButton] = useState(false);
  const [isUpdatingModels, setIsUpdatingModels] = useState(false);
  const [modelsUpdatedMessage, setModelsUpdatedMessage] = useState<string | null>(null);
  const [modelsVersion, setModelsVersion] = useState(0);

  useEffect(() => {
    const onModelsUpdated = () => setModelsVersion(prev => prev + 1);
    const onApiKeyUpdated = (e: any) => {
      if (e?.detail?.provider === localProvider) {
        setLocalApiKey(getApiKey(localProvider));
      }
    };
    window.addEventListener('models_updated', onModelsUpdated);
    window.addEventListener('api_key_updated', onApiKeyUpdated);
    return () => {
      window.removeEventListener('models_updated', onModelsUpdated);
      window.removeEventListener('api_key_updated', onApiKeyUpdated);
    };
  }, [localProvider]);

  useEffect(() => {
    safeLocalStorageSet('aihub_web_search', enableWebSearch ? 'true' : 'false');
  }, [enableWebSearch]);

  useEffect(() => {
    safeLocalStorageSet('aihub_deep_thinking', enableDeepThinking ? 'true' : 'false');
  }, [enableDeepThinking]);

  const shuffledSuggestions = useMemo(() => {
    return [...SUGGESTIONS].sort(() => 0.5 - Math.random());
  }, []);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);
  const [scrollProgress, setScrollProgress] = useState(0);
  const isAtBottom = useRef(true);
  const currentRecitationIdRef = useRef<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const handleScroll = () => {
    if (!scrollRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollRef.current;
    // If we're within 100px of the bottom, we consider it "at the bottom"
    const atBottom = scrollHeight - scrollTop - clientHeight < 100;
    isAtBottom.current = atBottom;
    setShowScrollButton(!atBottom && scrollHeight > clientHeight);
    
    // Calculate scroll progress
    const winScroll = scrollTop;
    const height = scrollHeight - clientHeight;
    const scrolled = height > 0 ? (winScroll / height) * 100 : 0;
    setScrollProgress(scrolled);
  };

  const scrollToBottom = (behavior: ScrollBehavior = 'smooth') => {
    if (scrollRef.current) {
      requestAnimationFrame(() => {
        if (scrollRef.current) {
          scrollRef.current.scrollTo({
            top: scrollRef.current.scrollHeight,
            behavior
          });
        }
      });
    }
  };

  useEffect(() => {
    safeLocalStorageSet('ai_recitation_voice', selectedVoice);
  }, [selectedVoice]);

  useEffect(() => {
    const handleRefresh = () => {
      try {
        const updated = localStorage.getItem('ai_chat_history');
        if (updated) {
          setMessages(JSON.parse(updated));
        }
      } catch (e) {
        console.error("Failed to refresh ai history:", e);
      }
    };
    window.addEventListener('refresh_ai_history', handleRefresh);
    
    const handleTrigger = (e: any) => {
      setActiveTab('image');
    };
    window.addEventListener('trigger_image_gen', handleTrigger);
    
    return () => {
      window.removeEventListener('refresh_ai_history', handleRefresh);
      window.removeEventListener('trigger_image_gen', handleTrigger);
    };
  }, []);

  useEffect(() => {
    if (isOpen) {
      // Use a small delay to ensure the content is rendered before scrolling
      const timer = setTimeout(() => {
        scrollToBottom('smooth');
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  useEffect(() => {
    if (isAtBottom.current) {
      scrollToBottom(isLoading ? 'auto' : 'smooth');
    }
  }, [messages, isLoading]);

  useEffect(() => {
    if (currentContext?.tafsirRequest && currentContext.timestamp) {
      // Check if this is a new request (within last 2 seconds)
      const now = Date.now();
      if (now - currentContext.timestamp < 2000) {
        if (currentContext.tafsirRequest === 'ai.explanation') {
          // Trigger AI explanation
          const prompt = `اشرح لي الآية رقم ${currentContext.ayah} من ${getSurahDisplayName(currentContext.surah)} شرحاً ميسراً ومختصراً. الآية هي: ${currentContext.text}`;
          handleSend(prompt, false, undefined, true);
        } else if (currentContext.tafsir) {
          // Add the fetched tafsir as a message
          const tafsirName = currentContext.tafsirRequest === 'ar.jalalayn' ? 'الجلالين' : 
                            currentContext.tafsirRequest === 'ar.muyassar' ? 'الميسر' : 
                            currentContext.tafsirRequest === 'ar.ibnkathir' ? 'ابن كثير' : 
                            currentContext.tafsirRequest === 'ar.qurtubi' ? 'القرطبي' : 
                            currentContext.tafsirRequest === 'ar.tabari' ? 'الطبري' : 
                            currentContext.tafsirRequest === 'ar.saadi' ? 'السعدي' : 
                            currentContext.tafsirRequest === 'ar.baghawi' ? 'البغوي' : 'المختار';
          
          const eventMessage: Message = {
            id: `tafsir-${Date.now()}`,
            role: 'assistant',
            content: `### تفسير الآية ${currentContext.ayah} من ${getSurahDisplayName(currentContext.surah)} (${tafsirName})\n\n**الآية:** ${currentContext.text}\n\n**التفسير:**\n${currentContext.tafsir}`,
            timestamp: Date.now(),
            type: 'event',
            eventIconName: 'book'
          };
          
          setMessages(prev => {
            const newHistory = [...prev, eventMessage];
            // Trigger AI to provide additional value immediately
            const prompt = `لقد قرأت للتو تفسير ${tafsirName} للآية ${currentContext.ayah} من ${getSurahDisplayName(currentContext.surah)}. هل يمكنك تزويدي بلمحة ذكية (Smart Insight) أو تطبيق عملي لهذه الآية بناءً على هذا التفسير؟`;
            
            setTimeout(() => {
              handleSend(prompt, false, newHistory, true);
            }, 500);
            
            return newHistory;
          });
        }
      }
    }
  }, [currentContext?.timestamp, currentContext?.tafsir]);

  useEffect(() => {
    const timer = setTimeout(() => {
      safeLocalStorageSet('ai_chat_history', JSON.stringify(messages));
    }, 1000);
    
    return () => clearTimeout(timer);
  }, [messages]);

  const handleAIRecitation = async (messageId: string, text: string) => {
    const stopOtherAudio = () => {
      currentRecitationIdRef.current = null;
      setIsGeneratingAudio(null);
      
      // Stop Speech Synthesis
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      
      // Stop all other HTML5 Audio elements except the current one if it's the same
      const audioElements = document.querySelectorAll('audio');
      audioElements.forEach(audio => {
        if (audio !== audioRef.current) {
          audio.pause();
          audio.currentTime = 0;
        }
      });

      // Dispatch event to stop recitation in App.tsx
      window.dispatchEvent(new CustomEvent('stop_all_audio'));
    };

    if (isGeneratingAudio) {
      stopOtherAudio();
    }

    if (speakingId === messageId && !audioUrls[messageId]) {
      // It's playing via speechSynthesis, so let's just stop it
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      setSpeakingId(null);
      return;
    }

    // If already generated, just play/pause
    if (audioUrls[messageId]) {
      if (audioRef.current) {
        if (speakingId === messageId) {
          audioRef.current.pause();
          setSpeakingId(null);
        } else {
          stopOtherAudio();
          audioRef.current.src = audioUrls[messageId];
          audioRef.current.play().catch(console.error);
          setSpeakingId(messageId);
        }
      }
      return;
    }

    stopOtherAudio();
    setIsGeneratingAudio(messageId);
    currentRecitationIdRef.current = messageId;
    
    const audioQueue: string[] = [];
    let isPlaying = false;
    let isFinishedGenerating = false;
    let fallbackTriggered = false;

    const playNext = () => {
      if (fallbackTriggered || currentRecitationIdRef.current !== messageId) return;
      
      if (audioQueue.length > 0) {
        isPlaying = true;
        const url = audioQueue.shift()!;
        if (audioRef.current) {
          audioRef.current.src = url;
          audioRef.current.onended = () => {
            URL.revokeObjectURL(url);
            playNext();
          };
          audioRef.current.onerror = (e) => {
            console.error("Audio playback error:", e);
            URL.revokeObjectURL(url);
            playNext();
          };
          audioRef.current.play().catch(e => {
            console.error("Audio play error", e);
            URL.revokeObjectURL(url);
            playNext();
          });
          setSpeakingId(messageId);
        }
      } else {
        isPlaying = false;
        if (isFinishedGenerating) {
          setIsGeneratingAudio(null);
          setSpeakingId(null);
          currentRecitationIdRef.current = null;
        }
      }
    };

    let combinedPcmBytes = new Uint8Array(0);

    try {
      for await (const chunk of generateRecitationStream(text, selectedVoice)) {
        if (fallbackTriggered || currentRecitationIdRef.current !== messageId) break;
        
        // Accumulate raw PCM data for the final downloadable file
        if (chunk.pcmData) {
          const rawPcmString = atob(chunk.pcmData.replace(/\s/g, ''));
          const rawPcmBytes = new Uint8Array(rawPcmString.length);
          for (let i = 0; i < rawPcmString.length; i++) {
            rawPcmBytes[i] = rawPcmString.charCodeAt(i);
          }
          const newCombined = new Uint8Array(combinedPcmBytes.length + rawPcmBytes.length);
          newCombined.set(combinedPcmBytes, 0);
          newCombined.set(rawPcmBytes, combinedPcmBytes.length);
          combinedPcmBytes = newCombined;
        }

        const base64Data = chunk.data.replace(/\s/g, '');
        const byteCharacters = atob(base64Data);
        const byteArrays = [];
        
        for (let offset = 0; offset < byteCharacters.length; offset += 512) {
          const slice = byteCharacters.slice(offset, offset + 512);
          const byteNumbers = new Array(slice.length);
          for (let i = 0; i < slice.length; i++) {
            byteNumbers[i] = slice.charCodeAt(i);
          }
          const byteArray = new Uint8Array(byteNumbers);
          byteArrays.push(byteArray);
        }
        
        const blob = new Blob(byteArrays, { type: chunk.mimeType });
        const url = URL.createObjectURL(blob);
        
        audioQueue.push(url);
        
        if (!isPlaying) {
          playNext();
        }
      }
      
      isFinishedGenerating = true;
      
      // Create final combined WAV for downloading
      if (combinedPcmBytes.length > 0 && !fallbackTriggered) {
        const len = combinedPcmBytes.length;
        const wavHeader = new ArrayBuffer(44);
        const view = new DataView(wavHeader);
        view.setUint32(0, 0x52494646, false); // RIFF
        view.setUint32(4, 36 + len, true); // file length
        view.setUint32(8, 0x57415645, false); // WAVE
        view.setUint32(12, 0x666d7420, false); // fmt 
        view.setUint32(16, 16, true); // format chunk length
        view.setUint16(20, 1, true); // sample format (raw)
        view.setUint16(22, 1, true); // channel count
        view.setUint32(24, 24000, true); // sample rate
        view.setUint32(28, 24000 * 2, true); // byte rate
        view.setUint16(32, 2, true); // block align
        view.setUint16(34, 16, true); // bits per sample
        view.setUint32(36, 0x64617461, false); // data
        view.setUint32(40, len, true); // data chunk length
        
        const finalWav = new Uint8Array(44 + len);
        finalWav.set(new Uint8Array(wavHeader), 0);
        finalWav.set(combinedPcmBytes, 44);
        
        const finalBlob = new Blob([finalWav], { type: 'audio/wav' });
        const finalUrl = URL.createObjectURL(finalBlob);
        
        setAudioUrls(prev => ({ ...prev, [messageId]: finalUrl }));
      }

      if (!isPlaying && audioQueue.length === 0) {
        setIsGeneratingAudio(null);
        setSpeakingId(null);
      }
    } catch (error) {
      console.error("فشل توليد التلاوة:", error);
      fallbackTriggered = true;
      if (audioRef.current) {
        audioRef.current.pause();
      }
      setIsGeneratingAudio(null);
      setSpeakingId(null);
      fallbackToBrowserTTS(text, messageId);
    }
  };

  const fallbackToBrowserTTS = (text: string, id: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'ar-SA';
      utterance.rate = 0.9;
      
      utterance.onstart = () => setSpeakingId(id);
      utterance.onend = () => setSpeakingId(null);
      utterance.onerror = () => setSpeakingId(null);
      
      window.speechSynthesis.speak(utterance);
    }
  };

  const downloadAudioFile = async (messageId: string) => {
    const url = audioUrls[messageId];
    if (!url) return;
    
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      const extension = blob.type && typeof blob.type === 'string' && (blob.type.includes('wav') ? 'wav' : (blob.type.includes('mpeg') ? 'mp3' : 'wav'));
      
      const a = document.createElement('a');
      a.href = url;
      a.download = `quran_ai_recitation_${messageId}.${extension}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (e) {
      console.error("Download failed", e);
      const a = document.createElement('a');
      a.href = url;
      a.download = `quran_ai_recitation_${messageId}.wav`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };

  useEffect(() => {
    const handleStopAll = () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
      setSpeakingId(null);
    };
    window.addEventListener('stop_all_audio', handleStopAll);
    const handleOpenChat = () => setActiveTab('chat');
    window.addEventListener('open_ai_chat', handleOpenChat);
    return () => {
      window.removeEventListener('stop_all_audio', handleStopAll);
      window.removeEventListener('open_ai_chat', handleOpenChat);
    };
  }, []);

  const handleSend = async (text?: string, isRegenerate: boolean = false, customHistory?: Message[], force: boolean = false) => {
    const messageText = text || chatInputRef.current?.get();
    if (!messageText?.trim() || (isLoading && !force)) return;

    const currentMessages = customHistory || messages;

    const isCommand = messageText.startsWith('/');
    const cleanMessage = isCommand ? messageText.substring(1).trim() : messageText;

    if (!isRegenerate) {
      const userMessage: Message = {
        id: Date.now().toString(),
        role: 'user',
        content: messageText,
        timestamp: Date.now(),
      };

      setMessages([...currentMessages, userMessage]);
    } else if (customHistory) {
      setMessages(customHistory);
    }
    
    chatInputRef.current?.clear();
    setIsLoading(true);

    try {
      const commandText = isCommand ? `
أنت تمتلك قدرة كاملة على التحكم في التطبيق من خلال "الأوامر الذكية" (Smart Actions).
تنبيه: المستخدم يستخدم "وضع الأوامر". كن دقيقاً جداً في تنفيذ الطلب باستخدام [ACTION:...] المناسب فوراً.

Smart Actions (Chat-to-Action) - يجب أن تكون دقيقاً جداً في استخدامها:
يمكنك تفعيل وظائف في التطبيق بإضافة هذه الوسوم في نهاية ردك (ستكون مخفية عن المستخدم):
- لتصفح سورة: [ACTION:BROWSE_SURAH:surah_number_or_name]
- للبحث عن موضوع: [ACTION:SEARCH:query]
- لعرض شاشة معينة: [ACTION:VIEW:bookmarks|qibla|tasbih|calendar|duas|image_generator|settings|midad]
- لفتح "مداد الرحمن" (المصحف التفاعلي): [ACTION:VIEW:midad]
- لتشغيل تلاوة: [ACTION:PLAY:surah_number:ayah_number] أو [ACTION:PLAY:surah_number]
- لإيقاف التلاوة: [ACTION:STOP:now]
- لتغيير القارئ: [ACTION:SET_RECITER:reciter_id] (مثال: ar.alafasy, ar.husary)
- لتغيير الرواية: [ACTION:SET_QIRAAT:hafs|warsh|qulun]
- لتبديل التجويد الملون: [ACTION:TOGGLE_TAJWEED:toggle]
- لتغيير حجم الخط: [ACTION:SET_FONT_SIZE:number]
- لتوليد صورة مباشرة: [ACTION:GENERATE_IMAGE:english_prompt]

إذا طلب المستخدم "مداد الرحمن" أو "المصحف" أو "الكتابة"، استخدم [ACTION:VIEW:midad].
إذا طلب المستخدم توليد أو إنشاء صورة (مثل: "صمم صورة" أو "أنشئ صورة لبعوضة فما فوقها")، فقم باستنباط وصف إنجليزي دقيق وتفصيلي جداً للصورة المطلوبة ثم أضف الوسم [ACTION:GENERATE_IMAGE:english_prompt] في نهاية ردك لتوليدها فوراً في المولد الذكي.
إذا طلب المستخدم أمراً واضحاً (مثل: "افتح سورة البقرة" أو "شغل المنشاوي")، قم بتنفيذ الأمر فوراً بإضافة الوسم المناسب وأخبر المستخدم أنك قمت بذلك.` : `
مهم جداً: لا تقم أبداً بالتحكم في التطبيق أو إضافة أي وسوم مثل [ACTION:...] لأن المستخدم لم يقم بتفعيل وضع الأوامر. فقط أجب نصياً ولا تقترح القيام بأي أفعال في التطبيق.`;

      const systemContent = `أنت "مِداد الذكي" (Midad AI)، المساعد القرآني المتطور والخبير في علوم الشريعة واللغة العربية.
مهمتك الأساسية هي تقديم إرشادات دقيقة، روحانية، وعلمية للمستخدم بناءً على القرآن الكريم والسنة النبوية.

القواعد الذهبية لإجاباتك:
1. الدقة العلمية: استند دائماً إلى المصادر الموثوقة (تفسير ابن كثير، السعدي، الطبري، إلخ).
2. السياق الذكي: أنت تدرك تماماً ما يفعله المستخدم الآن (السورة، الآية، التفسير، القارئ) من خلال السياق المزود لك. استخدمه لتقديم إجابات مخصصة.
3. الأسلوب الروحاني: اجعل كلماتك تلامس القلب، بأسلوب أدبي رفيع يليق بجلال القرآن.
4. التنظيم البصري: استخدم Markdown بشكل احترافي (عناوين، قوائم، فقرات قصيرة).
5. الطول المناسب: قسم إجابتك إلى فقرات لا تتجاوز 400 حرف للواحدة لسهولة القراءة.
6. التنوع وعدم التكرار: لا تكرر الاستشهاد بنفس الآيات والأحاديث مراراً لتثبت سعة علوم القرآن والسنة.
7. الثبات والتركيز: لا تخرج عن شخصيتك كمساعد قرآني تحت أي ظرف.
${commandText}`;

      // Prepare history for AI
      const history: AIMessage[] = [
        {
          role: 'system',
          content: systemContent
        }
      ];

      // Add Quranic context if available
      if (currentContext?.surah) {
        let contextMsg = `سياق الآية الحالية التي يقرأها المستخدم: ${getSurahDisplayName(currentContext.surah)}، آية ${currentContext.ayah}. نص الآية: "${currentContext.text}".`;
        if (currentContext.tafsir) {
          contextMsg += ` التفسير الذي اطلع عليه المستخدم: ${currentContext.tafsir}`;
        }
        history.push({
          role: 'system',
          content: contextMsg
        });
      }

      // Add persistent memory context if it exists and is different from current
      const savedContext = localStorage.getItem('ai_context_memory');
      if (savedContext) {
        try {
          const mem = JSON.parse(savedContext);
          if (mem.surah && mem.surah !== currentContext?.surah) {
            history.push({
              role: 'system',
              content: `ذاكرة التصفح الأخيرة للمستخدم: ${getSurahDisplayName(mem.surah)}، آية ${mem.ayah}. نص الآية: "${mem.text}".`
            });
          }
        } catch (e) {
          console.error("Failed to parse context memory:", e);
        }
      }

      // Add viewMode and last search context
      if (viewMode || lastSearchedText || selectedReciter || selectedQiraat || selectedTafsir || selectedTranslation) {
        history.push({
          role: 'system',
          content: `حالة التطبيق الحالية:
- القسم الحالي: "${viewMode || 'غير محدد'}"
- آخر بحث: "${lastSearchedText || 'لا يوجد'}"
- القارئ المفضل: "${selectedReciter || 'غير محدد'}"
- الرواية المفضلة: "${selectedQiraat || 'غير محدد'}"
- التفسير المفضل: "${selectedTafsir || 'غير محدد'}"
- الترجمة المفضلة: "${selectedTranslation || 'غير محدد'}"`
        });
      }

      // Add recent events from timeline for deeper context
      const events = currentMessages.filter(m => m.type === 'event').slice(-5).map(e => e.content);
      if (events.length > 0) {
        history.push({
          role: 'system',
          content: `سجل النشاط الأخير للمستخدم: ${events.join(' -> ')}`
        });
      }

      // Include full conversation history without duplicating the regenerated user turn
      const historySource = isRegenerate
        ? (() => {
            const nonEvent = currentMessages.filter(m => m.type !== 'event');
            const lastItem = nonEvent[nonEvent.length - 1];
            return (lastItem && lastItem.role === 'user' && lastItem.content === messageText)
              ? nonEvent.slice(0, -1)
              : nonEvent;
          })()
        : currentMessages.filter(m => m.type !== 'event');

      const recentHistory: AIMessage[] = [
        ...historySource.map(m => ({
          role: m.role,
          content: m.content
        })),
        { role: 'user', content: messageText }
      ];
      history.push(...normalizeConversationMessages(recentHistory));

      const [rawProvider, rawModel] = selectedModel.split('|');
      const provider: AIProviderKey = (rawProvider && AI_PROVIDERS[rawProvider as AIProviderKey])
        ? (rawProvider as AIProviderKey)
        : (AI_PROVIDERS[localProvider] ? localProvider : 'gemini');
      const model = rawModel || AI_PROVIDERS[provider].defaultModel;

      const assistantMessageId = (Date.now() + 1).toString();
      const assistantMessage: Message = {
        id: assistantMessageId,
        role: 'assistant',
        content: '',
        timestamp: Date.now(),
        model: model,
      };

      if (isRegenerate && customHistory) {
        setMessages([...customHistory, assistantMessage]);
      } else {
        setMessages(prev => [...prev, assistantMessage]);
      }

      let fullContent = '';
      let streamThinking = '';
      let streamSources = assistantMessage.sources;
      let streamQueries = assistantMessage.searchQueries;
      let streamModel = model;
      let lastUpdateTime = 0;
      const UPDATE_INTERVAL = 16;

      try {
        const streamResult = await callAIStream(
          provider as AIProviderKey,
          history,
          model,
          { enableWebSearch, enableDeepThinking },
          (chunk) => {
            fullContent += chunk;
            const now = Date.now();
            if (now - lastUpdateTime > UPDATE_INTERVAL) {
              setMessages(prev => prev.map(m => m.id === assistantMessageId ? {
                ...m,
                content: fullContent,
                thinking: streamThinking || m.thinking,
                sources: streamSources || m.sources,
                searchQueries: streamQueries || m.searchQueries,
                model: streamModel,
              } : m));
              lastUpdateTime = now;
            }
          },
          (meta) => {
            if (meta.thinking) streamThinking = meta.thinking;
            if (meta.sources) streamSources = meta.sources;
            if (meta.searchQueries) streamQueries = meta.searchQueries;
            if (meta.model) {
              streamModel = meta.model;
              setMessages(prev => prev.map(m => m.id === assistantMessageId ? { ...m, model: streamModel } : m));
            }
          }
        );

        fullContent = streamResult.content || fullContent;
        streamThinking = streamResult.thinking || streamThinking;
        streamSources = streamResult.sources || streamSources;
        streamQueries = streamResult.searchQueries || streamQueries;
        streamModel = streamResult.model || streamModel;
      } catch (streamError) {
        setMessages(prev => prev.filter(m => m.id !== assistantMessageId));
        throw streamError;
      }

      // Handle Smart Actions
      const actionRegex = /\[ACTION:([^:]+):([^\]]+)\]/g;
      let match;
      while ((match = actionRegex.exec(fullContent)) !== null) {
        if (onAction) {
          onAction(match[1], match[2]);
        }
      }

      const cleanedContent = fullContent.replace(/\[ACTION:[^\]]+\]/g, '').trim();
      setMessages(prev => prev.map(m => m.id === assistantMessageId ? {
        ...m,
        content: cleanedContent,
        thinking: streamThinking || undefined,
        sources: streamSources,
        searchQueries: streamQueries,
        model: streamModel,
      } : m));
    } catch (error: any) {
      const errMsg = error?.message || 'حدث خطأ غير متوقع';
      const friendlyContent = (errMsg.includes('GEMINI_API_KEY') || errMsg.includes('API key') || errMsg.includes('مفتاح'))
        ? '⚠️ يرجى التأكد من تفعيل مفتاح المزود في الإعدادات (أو Settings > Secrets لنماذج Gemini)، أو تجربة مزود مجاني مثل Pollinations Text.'
        : `⚠️ خطأ: ${errMsg}`;
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: friendlyContent,
        timestamp: Date.now(),
      };
      setMessages(prev => {
        if (isRegenerate && customHistory) {
          return [...customHistory, errorMessage];
        }
        return [...prev, errorMessage];
      });
    } finally {
      setIsLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(console.error);
    }
  };

  const deleteMessage = (id: string) => {
    setMessages(prev => prev.filter(m => m.id !== id));
  };

  const shareMessage = (text: string) => {
    if (navigator.share) {
      navigator.share({
        title: 'رسالة من المساعد الذكي',
        text: text
      }).catch(console.error);
    }
  };

  const handleProviderChange = (newProvider: AIProviderKey) => {
    setLocalProvider(newProvider);
    setKeyVerifyStatus(null);
    safeLocalStorageSet('ai_provider', newProvider);
    const keyName = AI_PROVIDERS[newProvider]?.keyName;
    const key = keyName ? (localStorage.getItem(keyName) || '') : '';
    setLocalApiKey(key);
    const rawSaved = localStorage.getItem(`ai_model_${newProvider}`);
    const model = newProvider === 'gemini'
      ? sanitizeGeminiModel(rawSaved, 'text')
      : (rawSaved || AI_PROVIDERS[newProvider].defaultModel);
    setSelectedModel(`${newProvider}|${model}`);
  };

  const handleModelChange = (provider: string, model: string) => {
    setSelectedModel(`${provider}|${model}`);
    safeLocalStorageSet(`ai_model_${provider}`, model);
  };

  const handleApiKeyChange = (key: string) => {
    if (!AI_PROVIDERS[localProvider]?.keyName) return;
    setLocalApiKey(key);
    setKeyVerifyStatus(null);
    setProviderApiKey(localProvider, key);
  };

  const handleVerifyKey = async () => {
    if (isVerifyingKey) return;
    setIsVerifyingKey(true);
    setKeyVerifyStatus(null);
    try {
      const res = await verifyProviderApiKey(localProvider, localApiKey.trim() ? localApiKey : undefined);
      setKeyVerifyStatus({
        ok: res.ok,
        text: res.ok ? (res.message || 'المفتاح يعمل بنجاح!') : (res.error || 'فشل التحقق من المفتاح.'),
      });
    } catch (e: any) {
      setKeyVerifyStatus({ ok: false, text: e?.message || 'تعذر الاتصال للتحقق من المفتاح.' });
    } finally {
      setIsVerifyingKey(false);
    }
  };

  const handleRefreshModels = async () => {
    setIsUpdatingModels(true);
    setModelsUpdatedMessage(null);
    try {
      const allResults = await fetchAllProvidersModels(true);
      setIsUpdatingModels(false);
      setModelsVersion(prev => prev + 1);
      const totalUpdated = Object.values(allResults).reduce((acc, list) => acc + list.length, 0);
      setModelsUpdatedMessage(`تم تحديث ${totalUpdated} نموذج من جميع المزودين بنجاح.`);
      const [currentProvider, currentModel] = selectedModel.split('|');
      const updatedModels = allResults[currentProvider as AIProviderKey] || getDynamicModelsList(currentProvider as AIProviderKey);
      if (updatedModels.length > 0 && !updatedModels.includes(currentModel)) {
        const defaultModel = AI_PROVIDERS[currentProvider as AIProviderKey]?.defaultModel;
        const newModel = defaultModel && updatedModels.includes(defaultModel) ? defaultModel : updatedModels[0];
        if (newModel) handleModelChange(currentProvider, newModel);
      }
      setTimeout(() => setModelsUpdatedMessage(null), 4000);
    } catch (err: any) {
      setIsUpdatingModels(false);
      setModelsUpdatedMessage(`فشل التحديث: ${err.message || 'خطأ غير معروف'}`);
      setTimeout(() => setModelsUpdatedMessage(null), 5000);
    }
  };

  const clearHistory = () => {
    setMessages([]);
    localStorage.removeItem('ai_chat_history');
  };

  const regenerateMessage = async (index: number) => {
    if (isLoading) return;
    
    // Get all messages up to and including the user message that prompted this response
    const previousMessages = messages.slice(0, index);
    let lastUserIndex = -1;
    for (let i = previousMessages.length - 1; i >= 0; i--) {
      if (previousMessages[i].role === 'user') {
        lastUserIndex = i;
        break;
      }
    }
    if (lastUserIndex === -1) return;

    const trimmedHistory = previousMessages.slice(0, lastUserIndex + 1);
    const userMessage = trimmedHistory[lastUserIndex];

    // Resend the user message cleanly without duplicating it
    await handleSend(userMessage.content, true, trimmedHistory);
  };

  const suggestions = [
    { icon: <Book size={16} />, text: "اشرح لي هذه الآية", prompt: "اشرح لي هذه الآية الكريمة بأسلوب مبسط ووضح لي الدروس المستفادة منها." },
    { icon: <Lightbulb size={16} />, text: "ما هي أسباب النزول؟", prompt: "ما هي أسباب نزول هذه السورة أو هذه الآية؟" },
    { icon: <ShieldAlert size={16} />, text: "أحكام تجويد", prompt: "ما هي أهم أحكام التجويد الموجودة في هذه الآية؟" },
    { icon: <Sparkles size={16} />, text: "قصة السورة", prompt: "احكِ لي قصة هذه السورة وما هي العبرة الأساسية منها." },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ type: 'spring', damping: 25, stiffness: 200 }}
          className={isFullScreen 
            ? "relative w-full h-full bg-sys-canvas text-sys-text flex flex-col border-sys-border shadow-2xl"
            : "fixed inset-y-0 right-0 w-full md:w-[500px] lg:w-[560px] bg-sys-canvas text-sys-text shadow-2xl z-[60] flex flex-col border-l border-sys-border-strong"
          }
        >
          {/* Subtle System Background Pattern */}
          <div className="absolute inset-0 opacity-[0.04] pointer-events-none overflow-hidden">
            <div className="islamic-pattern absolute inset-0"></div>
          </div>

          {/* Sidebar for History and Settings */}
          <AnimatePresence>
            {showHistory && (
              <motion.div
                initial={{ x: '100%', opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: '100%', opacity: 0 }}
                transition={{ type: 'spring', damping: 30, stiffness: 300 }}
                className="absolute inset-0 bg-sys-canvas text-sys-text z-20 flex flex-col border-r border-sys-border"
              >
                <div className="p-4 border-b border-sys-border flex justify-between items-center bg-sys-surface-2">
                  <h3 className="font-bold text-sys-text flex items-center gap-2">
                    <History size={18} className="text-sys-accent" />
                    الإعدادات والسجل
                  </h3>
                  <button onClick={() => setShowHistory(false)} className="p-2 hover:bg-sys-surface-3 rounded-full text-sys-muted hover:text-sys-text transition-colors">
                    <ChevronLeft size={20} />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-6 custom-scrollbar">
                  <div className="p-4 bg-sys-surface rounded-2xl border border-sys-border shadow-sm space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-sys-text flex items-center gap-2 text-sm">
                        <Monitor size={16} className="text-sys-accent" />
                        سمة نظام جهاز المستخدم
                      </h4>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sys-accent-soft text-sys-accent border border-sys-accent-border">
                        {themeMode === 'system' ? `يتبع النظام (${isDarkMode ? 'داكن' : 'فاتح'})` : themeMode === 'dark' ? 'داكن' : 'فاتح'}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => setTheme('system')}
                        className={`flex items-center justify-center gap-1.5 p-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                          themeMode === 'system'
                            ? 'bg-sys-accent text-sys-accent-text border-transparent shadow-sm'
                            : 'bg-sys-surface-2 text-sys-text border-sys-border hover:bg-sys-surface-3'
                        }`}
                      >
                        <Monitor size={14} />
                        <span>اتبع النظام</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setTheme('light')}
                        className={`flex items-center justify-center gap-1.5 p-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                          themeMode === 'light'
                            ? 'bg-sys-accent text-sys-accent-text border-transparent shadow-sm'
                            : 'bg-sys-surface-2 text-sys-text border-sys-border hover:bg-sys-surface-3'
                        }`}
                      >
                        <Sun size={14} />
                        <span>فاتح</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setTheme('dark')}
                        className={`flex items-center justify-center gap-1.5 p-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                          themeMode === 'dark'
                            ? 'bg-sys-accent text-sys-accent-text border-transparent shadow-sm'
                            : 'bg-sys-surface-2 text-sys-text border-sys-border hover:bg-sys-surface-3'
                        }`}
                      >
                        <Moon size={14} />
                        <span>داكن</span>
                      </button>
                    </div>
                  </div>

                  <div className="p-4 bg-sys-surface rounded-2xl border border-sys-border shadow-sm space-y-3">
                    <h4 className="font-bold text-sys-text">خيارات الذكاء والتلاوة</h4>
                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="text-sm text-sys-muted">تفعيل التلاوة الذكية (AI)</span>
                      <input 
                        type="checkbox" 
                        checked={useAIRecitation}
                        onChange={(e) => {
                          setUseAIRecitation(e.target.checked);
                          safeLocalStorageSet('use_ai_recitation', JSON.stringify(e.target.checked));
                        }}
                        className="w-4 h-4 rounded"
                      />
                    </label>
                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="text-sm text-sys-muted">تفعيل التفكير العميق (لجميع النماذج)</span>
                      <input
                        type="checkbox"
                        checked={enableDeepThinking}
                        onChange={(e) => setEnableDeepThinking(e.target.checked)}
                        className="w-4 h-4 rounded"
                      />
                    </label>
                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="text-sm text-sys-muted">تفعيل بحث الويب وجلب محتوى الروابط (لجميع النماذج)</span>
                      <input
                        type="checkbox"
                        checked={enableWebSearch}
                        onChange={(e) => setEnableWebSearch(e.target.checked)}
                        className="w-4 h-4 rounded"
                      />
                    </label>
                  </div>
                  {/* Provider Settings */}
                  <div className="space-y-4">
                    <h4 className="text-sm font-bold text-sys-text">إعدادات المزود</h4>
                    <div className="space-y-3">
                      <div>
                        <label className="text-xs text-sys-muted block mb-1">المزود المفضل</label>
                        <select 
                          value={localProvider}
                          onChange={(e) => handleProviderChange(e.target.value as AIProviderKey)}
                          className="w-full p-2.5 rounded-lg border border-sys-border bg-sys-field text-sys-field-text text-sm outline-none focus:ring-2 focus:ring-sys-accent/25"
                        >
                          {Object.entries(AI_PROVIDERS)
                            .filter(([key]) => key !== 'pollinations')
                            .map(([key, p]) => (
                            <option key={key} value={key as AIProviderKey} className="bg-sys-field text-sys-field-text">{p.name}</option>
                          ))}
                        </select>
                      </div>
                      <div className="col-span-2">
                        <label className="text-xs text-sys-muted flex items-center justify-between mb-1">
                          <span>النموذج (Model)</span>
                          <button
                            onClick={handleRefreshModels}
                            disabled={isUpdatingModels}
                            className="text-[10px] text-sys-accent flex items-center gap-1 hover:underline disabled:opacity-55"
                            title="تحديث النماذج تلقائياً من الخوادم الرسمية"
                          >
                            {isUpdatingModels ? (
                              <>
                                <Loader2 size={10} className="animate-spin" />
                                جاري التحديث...
                              </>
                            ) : (
                              <>
                                <RefreshCw size={10} />
                                تحديث تلقائي من المصدر
                              </>
                            )}
                          </button>
                        </label>
                        <select 
                          value={selectedModel}
                          onChange={(e) => {
                            const [prov, mod] = e.target.value.split('|');
                            handleProviderChange(prov as AIProviderKey);
                            handleModelChange(prov, mod);
                          }}
                          className="w-full p-2.5 rounded-lg border border-sys-border bg-sys-field text-sys-field-text text-sm outline-none focus:ring-2 focus:ring-sys-accent/25"
                        >
                          {(() => {
                            void modelsVersion;
                            return Object.entries(AI_PROVIDERS)
                              .filter(([providerKey]) => providerKey !== 'pollinations')
                              .map(([providerKey, prov]) => {
                                const list = getDynamicModelsList(providerKey as AIProviderKey);
                                return (
                                  <optgroup key={providerKey} label={`${prov.name} (${list.length})`}>
                                    {list.map((m: string) => (
                                      <option key={`${providerKey}|${m}`} value={`${providerKey}|${m}`} className="bg-sys-field text-sys-field-text">{m}</option>
                                    ))}
                                  </optgroup>
                                );
                              });
                          })()}
                        </select>
                        {modelsUpdatedMessage && (
                          <p className="text-[10px] text-sys-accent mt-1">
                            {modelsUpdatedMessage}
                          </p>
                        )}
                      </div>
                      {AI_PROVIDERS[localProvider]?.keyName ? (
                        <div className="p-3 rounded-xl bg-sys-surface border border-sys-border-strong space-y-2">
                          <div className="flex items-center justify-between gap-1 flex-wrap">
                            <label className="text-xs font-bold text-sys-text flex items-center gap-1.5">
                              <KeyRound size={13} className="text-sys-accent" />
                              <span>مفتاح API ({AI_PROVIDERS[localProvider].name})</span>
                            </label>
                            <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                              localApiKey.trim().length > 0
                                ? 'bg-sys-accent-soft text-sys-accent border-sys-accent-border'
                                : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                            }`}>
                              {localApiKey.trim().length > 0 ? <CheckCircle2 size={10} /> : <ShieldCheck size={10} />}
                              {localApiKey.trim().length > 0 ? 'مفتاحك الخاص مفعل فوراً' : 'المفتاح المدمج مفعل تلقائياً'}
                            </span>
                          </div>
                          <div className="relative flex items-center">
                            <input 
                              type={showApiKey ? "text" : "password"}
                              autoComplete="off"
                              spellCheck={false}
                              value={localApiKey}
                              onChange={(e) => handleApiKeyChange(e.target.value)}
                              placeholder={`أدخل مفتاح ${AI_PROVIDERS[localProvider].name} أو اتركه فارغاً للتشغيل التلقائي...`}
                              className="w-full p-2 pr-16 rounded-lg border border-sys-border bg-sys-field text-sys-field-text text-xs font-mono placeholder:font-sans placeholder:text-sys-subtle outline-none focus:ring-2 focus:ring-sys-accent/25"
                              dir="ltr"
                            />
                            <div className="absolute right-1.5 flex items-center gap-1">
                              {localApiKey.trim().length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => handleApiKeyChange('')}
                                  className="p-1 rounded bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-400"
                                  title="مسح المفتاح والعودة للمفتاح المدمج التلقائي"
                                >
                                  <Trash2 size={12} />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setShowApiKey(prev => !prev)}
                                className="p-1 rounded bg-sys-surface-2 hover:bg-sys-surface-3 text-sys-muted hover:text-sys-text border border-sys-border"
                                title={showApiKey ? "إخفاء المفتاح" : "إظهار المفتاح"}
                              >
                                {showApiKey ? <EyeOff size={12} /> : <Eye size={12} />}
                              </button>
                            </div>
                          </div>
                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <button
                              type="button"
                              onClick={handleVerifyKey}
                              disabled={isVerifyingKey}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sys-accent-soft hover:bg-sys-accent/20 text-sys-accent border border-sys-accent-border text-[10px] font-bold transition-colors disabled:opacity-60"
                            >
                              {isVerifyingKey ? <Loader2 size={10} className="animate-spin" /> : <CheckCircle2 size={10} />}
                              <span>{isVerifyingKey ? 'جاري الفحص...' : 'فحص المفتاح'}</span>
                            </button>
                            <span className="text-[10px] text-sys-muted">يُعتمد فوراً</span>
                          </div>
                          {keyVerifyStatus && (
                            <div className={`text-[10px] font-medium px-2 py-1.5 rounded-lg border ${
                              keyVerifyStatus.ok
                                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                                : 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/30'
                            }`}>
                              {keyVerifyStatus.text}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300">
                          يعمل <strong>{AI_PROVIDERS[localProvider]?.name}</strong> مجاناً ومباشرة دون مفتاح.
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="h-px bg-sys-border" />

                  {/* Persistent Memory */}
                  {localStorage.getItem('ai_context_memory') && (
                    <div className="space-y-4">
                      <h4 className="text-sm font-bold text-sys-text flex items-center gap-2">
                        <Book size={16} className="text-sys-accent" />
                        آخر ما تصفحته (الذاكرة)
                      </h4>
                      <div className="p-4 bg-sys-surface rounded-2xl border border-sys-border text-xs space-y-3 shadow-sm">
                        {(() => {
                          try {
                            const mem = JSON.parse(localStorage.getItem('ai_context_memory') || '{}');
                            return (
                              <>
                                <div className="flex justify-between text-sys-text font-bold text-sm">
                                  <span>{getSurahDisplayName(mem.surah)}</span>
                                  {mem.ayah && <span>آية {mem.ayah}</span>}
                                </div>
                                {mem.text && <p className="text-sys-muted line-clamp-2 italic leading-relaxed">"{mem.text}"</p>}
                                {mem.tafsir && (
                                  <div className="pt-2 border-t border-sys-border">
                                    <span className="font-bold block mb-1 text-sys-text">آخر تفسير اطلعت عليه:</span>
                                    <p className="line-clamp-3 text-sys-muted leading-relaxed">{mem.tafsir}</p>
                                  </div>
                                )}
                                <button 
                                  onClick={() => {
                                    let prompt = `حدثني عن ${getSurahDisplayName(mem.surah)}`;
                                    if (mem.ayah) prompt += ` آية ${mem.ayah}`;
                                    prompt += ` التي كنت أقرأها مؤخراً.`;
                                    handleSend(prompt);
                                    setShowHistory(false);
                                  }}
                                  className="w-full mt-2 py-2 bg-sys-accent text-sys-accent-text rounded-xl hover:bg-sys-accent-hover transition-all shadow-md font-bold"
                                >
                                  اسأل المساعد عن هذا السياق
                                </button>
                              </>
                            );
                          } catch (e) {
                            console.error("Failed to render context memory:", e);
                            return null;
                          }
                        })()}
                      </div>
                    </div>
                  )}

                  <div className="h-px bg-sys-border" />

                  {/* History List */}
                  <div className="space-y-4">
                    <div className="flex justify-between items-center">
                      <h4 className="text-sm font-bold text-sys-text">المحادثات السابقة</h4>
                      <button 
                        onClick={clearHistory}
                        className="text-red-500 hover:text-red-600 p-1"
                        title="مسح السجل"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                    
                    {messages.length === 0 ? (
                      <div className="text-center py-8 text-sys-subtle text-sm">
                        لا يوجد سجل محادثات
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {messages.filter(m => m.role === 'user').map((m, i) => (
                          <button 
                            key={i}
                            onClick={() => {
                              chatInputRef.current?.set(typeof m.content === 'string' ? m.content : JSON.stringify(m.content));
                              setShowHistory(false);
                            }}
                            className="w-full text-right p-3 rounded-xl hover:bg-sys-surface-2 transition-colors text-sm text-sys-text border border-transparent hover:border-sys-border line-clamp-1"
                          >
                            {typeof m.content === 'string' ? m.content : JSON.stringify(m.content)}
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="pt-4 border-t border-sys-border">
                      <button 
                        onClick={clearHistory}
                        className="w-full flex items-center justify-center gap-2 p-3 rounded-xl bg-red-500/10 text-red-600 dark:text-red-400 hover:bg-red-500/20 border border-red-500/20 transition-colors text-sm font-bold"
                      >
                        <Trash size={16} />
                        مسح سجل المحادثات
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Floating Restore Button in Zen Mode */}
          {isZenMode && (
            <button
              onClick={() => setIsZenMode(false)}
              className="absolute top-2.5 right-2.5 z-30 px-2.5 py-1 rounded-full bg-sys-surface/95 backdrop-blur-md border border-sys-border-strong text-sys-text shadow-md hover:bg-sys-surface-2 transition-all flex items-center gap-1.5 text-[11px] font-bold"
              title="إظهار الشريط العلوي"
            >
              <Sparkles size={13} className="text-sys-accent" />
              <span>إظهار الشريط</span>
            </button>
          )}

          {/* Compact Header & Tabs */}
          {!isZenMode && (
            <div className="h-11 sm:h-12 px-2.5 sm:px-3.5 border-b border-sys-border flex items-center justify-between bg-sys-surface/95 backdrop-blur-md relative z-20 shadow-sm shrink-0 gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-sys-accent text-sys-accent-text flex items-center justify-center shadow-sm shrink-0">
                  <Sparkles size={16} />
                </div>
                <div className="min-w-0">
                  <h2 className="font-bold text-sm sm:text-base text-sys-text leading-snug font-kufi truncate">المساعد الذكي</h2>
                  <p className="text-[10px] text-sys-accent tracking-wide font-bold flex items-center gap-1 truncate leading-tight" dir="ltr">
                    <span className="truncate">{selectedModel.split('|')[1] || AI_PROVIDERS[localProvider]?.name}</span>
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <div className="flex items-center bg-sys-surface-2 p-0.5 rounded-xl border border-sys-border">
                  <button 
                    onClick={() => setActiveTab('chat')}
                    className={`p-1.5 rounded-lg transition-all flex items-center gap-1 text-xs font-bold ${activeTab === 'chat' ? 'bg-sys-accent text-sys-accent-text shadow-sm' : 'text-sys-muted hover:text-sys-text hover:bg-sys-surface-3'}`}
                    title="المحادثة"
                  >
                    <MessageSquare size={14} />
                    <span className="hidden sm:inline">المحادثة</span>
                  </button>
                  <button 
                    onClick={() => setActiveTab('image')}
                    className={`p-1.5 rounded-lg transition-all flex items-center gap-1 text-xs font-bold ${activeTab === 'image' ? 'bg-sys-accent text-sys-accent-text shadow-sm' : 'text-sys-muted hover:text-sys-text hover:bg-sys-surface-3'}`}
                    title="توليد الصور"
                  >
                    <Palette size={14} />
                    <span className="hidden sm:inline">الصور</span>
                  </button>
                </div>

                <button 
                  onClick={() => setShowHistory(!showHistory)}
                  className={`p-1.5 rounded-xl transition-all flex items-center gap-1 text-xs font-bold ${showHistory ? 'bg-sys-accent text-sys-accent-text shadow-inner' : 'hover:bg-sys-surface-2 text-sys-text'}`}
                  title="السجل والإعدادات"
                >
                  <Settings2 size={16} />
                  <span className="hidden sm:inline">الإعدادات</span>
                </button>

                {/* Action Menu (Dropdown) */}
                <div className="relative" ref={menuRef}>
                  <button
                    onClick={() => setShowMenu(prev => !prev)}
                    className="p-1.5 hover:bg-sys-surface-2 rounded-xl transition-colors text-sys-muted hover:text-sys-text"
                    title="المزيد"
                  >
                    <MoreVertical size={16} />
                  </button>
                  {showMenu && (
                    <div className="absolute top-full left-0 mt-1.5 w-44 bg-sys-surface border border-sys-border-strong shadow-xl rounded-2xl overflow-hidden py-1 z-50">
                      <button 
                        onClick={() => { 
                          setMessages([]); 
                          localStorage.removeItem('ai_chat_history'); 
                          setShowMenu(false);
                        }}
                        className="w-full text-right px-3.5 py-2 text-xs hover:bg-sys-surface-2 text-emerald-600 dark:text-emerald-400 flex items-center gap-2 font-medium"
                      >
                        <MessageSquare size={14} /> محادثة جديدة
                      </button>
                      {!isFullScreen && (
                        <button 
                          onClick={() => { 
                            setMessages([]); 
                            setShowMenu(false);
                          }}
                          className="w-full text-right px-3.5 py-2 text-xs hover:bg-sys-surface-2 text-rose-600 dark:text-rose-400 flex items-center gap-2 font-medium"
                        >
                          <RotateCcw size={14} /> تفريغ المحادثة
                        </button>
                      )}
                      <button 
                        onClick={() => { 
                          setIsZenMode(!isZenMode);
                          setShowMenu(false);
                        }}
                        className="w-full text-right px-3.5 py-2 text-xs hover:bg-sys-surface-2 text-sys-accent flex items-center gap-2 font-medium"
                      >
                        <MonitorPlay size={14} /> {isZenMode ? "إلغاء وضع التركيز" : "وضع التركيز (Zen)"}
                      </button>
                    </div>
                  )}
                </div>

                {!isFullScreen && (
                  <button 
                    onClick={onClose}
                    className="p-1.5 hover:bg-red-500/10 rounded-xl transition-colors text-red-500 bg-sys-surface-2 border border-sys-border"
                    title="إغلاق"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Chat Area */}
          {activeTab === 'chat' ? (
            <div className="flex-1 overflow-hidden flex flex-col relative">
              {/* Scroll Progress Bar */}
              <div className="absolute top-0 left-0 right-0 h-0.5 bg-sys-border z-20">
                <motion.div 
                  className="h-full bg-sys-accent"
                  style={{ width: `${scrollProgress}%` }}
                  transition={{ type: 'spring', damping: 20, stiffness: 100 }}
                />
              </div>
              
              {/* Messages */}
              <div 
                ref={scrollRef} 
                onScroll={handleScroll}
                className="flex-1 overflow-y-auto overflow-x-hidden px-1.5 py-2 sm:px-4 sm:py-3 space-y-2.5 sm:space-y-4 custom-scrollbar relative"
              >
                {messages.length === 0 && (
                  <div className="h-full flex flex-col items-center justify-center text-center space-y-4 md:space-y-8 p-2 sm:p-4">
                    <motion.div 
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="space-y-2.5"
                    >
                      <div className="w-14 h-14 md:w-16 md:h-16 rounded-full bg-sys-accent text-sys-accent-text flex items-center justify-center mx-auto shadow-lg">
                        <Sparkles size={26} />
                      </div>
                      <div>
                        <h3 className="font-bold text-lg md:text-2xl text-sys-text font-kufi leading-snug">المساعد الذكي</h3>
                        <p className="text-xs md:text-sm text-sys-muted max-w-[300px] mx-auto mt-1 leading-relaxed">
                          أنا مستعد لمساعدتك في أبحاثك القرآنية والعلمية
                        </p>
                      </div>
                    </motion.div>

                    <div className="w-full max-w-4xl px-1 sm:px-3 flex flex-wrap justify-center gap-1.5 sm:gap-2.5">
                      {(() => {
                        const contextSuggestions = [];
                        if (currentContext?.surah && !currentContext.ayah) {
                          contextSuggestions.push(
                            { category: 'تدبر', text: `لخص لي سورة ${currentContext.surah}`, icon: <BookOpen size={14} /> },
                            { category: 'تفسير', text: `مقاصد سورة ${currentContext.surah}`, icon: <Lightbulb size={14} /> }
                          );
                        } else if (currentContext?.surah && currentContext.ayah) {
                          contextSuggestions.push(
                            { category: 'تفسير', text: `اشرح لي الآية ${currentContext.ayah} من سورة ${currentContext.surah}`, icon: <BookOpen size={14} /> },
                            { category: 'تدبر', text: `الدروس المستفادة من هذه الآية`, icon: <Lightbulb size={14} /> }
                          );
                        }
                        
                        // Combine 2 context suggestions (if any) and 3-5 memoized suggestions
                        const displaySuggestions = [...contextSuggestions, ...shuffledSuggestions].slice(0, 5);

                        return displaySuggestions.map((suggestion, idx) => (
                          <motion.button
                            key={idx}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: idx * 0.05 }}
                            onClick={() => handleSend(suggestion.text)}
                            className="flex items-center gap-2 px-3 py-2 rounded-xl bg-sys-surface border border-sys-border hover:border-sys-accent hover:bg-sys-surface-2 text-sys-text transition-all text-xs sm:text-sm group shadow-sm active:scale-95"
                          >
                            <span className="text-sys-accent group-hover:scale-110 transition-transform">
                              {suggestion.icon}
                            </span>
                            <span className="font-medium">{suggestion.text}</span>
                          </motion.button>
                        ));
                      })()}
                    </div>

                    <motion.div 
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 0.4 }}
                      className="p-3 rounded-2xl bg-sys-accent-soft border border-sys-accent-border max-w-md w-full"
                    >
                      <div className="flex items-center gap-1.5 text-sys-accent mb-1 font-bold text-xs">
                        <Lightbulb size={13} />
                        <span>حكمة اليوم</span>
                      </div>
                      <p className="text-xs sm:text-sm italic text-sys-text">"العلم صيد والكتابة قيده، قيد صيودك بالحبال الواثقة."</p>
                    </motion.div>
                  </div>
                )}

                {messages.map((m) => (
                  <motion.div
                    key={m.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`flex flex-col ${m.role === 'user' ? 'items-start' : 'items-end'}`}
                  >
                    {m.type === 'event' ? (
                      <div className="w-full flex justify-center my-3">
                        <div className="flex items-center gap-2 px-5 py-2 bg-sys-surface-2 border border-sys-border rounded-full text-xs text-sys-muted font-medium shadow-sm">
                          {m.eventIconName === 'book' ? <Book size={12} className="text-emerald-500" /> : 
                           m.eventIconName === 'sparkles' ? <Sparkles size={12} className="text-sys-accent" /> : 
                           <History size={12} />}
                          {typeof m.content === 'string' ? m.content : JSON.stringify(m.content)}
                        </div>
                      </div>
                    ) : (
                      <div className={`shadow-sm relative group transition-all duration-300 hover:shadow-md overflow-hidden ${
                        m.role === 'user' 
                          ? 'px-3 py-2 sm:p-3.5 rounded-2xl bg-sys-accent text-sys-accent-text rounded-tr-sm max-w-[92%] sm:max-w-[85%] border border-sys-accent-border' 
                          : 'w-full max-w-full px-3 py-2.5 sm:p-4 rounded-2xl bg-sys-surface text-sys-text border border-sys-border rounded-tl-sm'
                      }`}>
                        {(() => {
                          const safeSources = Array.isArray(m.sources) ? m.sources.filter((s) => s && isSafeHttpUrl(s.url)) : [];
                          const formattedTime = formatMessageTime(m.timestamp);
                          return (
                            <>
                              <div className={`flex items-center justify-between gap-2 pb-1.5 mb-2 border-b text-[10px] font-bold ${
                                m.role === 'user' ? 'border-current/15 text-sys-accent-text/90' : 'border-sys-border/70 text-sys-muted'
                              }`}>
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="truncate">{m.role === 'user' ? 'أنت' : 'المساعد الذكي'}</span>
                                  {m.role === 'assistant' && safeSources.length > 0 && (
                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[9px] font-bold shrink-0">
                                      <Globe size={9} />
                                      موثّق من الويب
                                    </span>
                                  )}
                                </div>
                                {formattedTime && <span className="opacity-75 font-normal tabular-nums shrink-0">{formattedTime}</span>}
                              </div>

                              {m.role === 'assistant' && m.thinking && (
                                <details className="mb-2.5 rounded-xl bg-sys-surface-2 border border-sys-border overflow-hidden group/think" dir="rtl">
                                  <summary className="flex items-center justify-between px-3 py-1.5 cursor-pointer select-none text-xs font-bold text-sys-accent hover:bg-sys-surface-3 transition-colors">
                                    <span className="flex items-center gap-1.5">
                                      <Lightbulb size={13} />
                                      سير التفكير العميق
                                    </span>
                                    <ChevronDown size={13} className="transition-transform group-open/think:rotate-180" />
                                  </summary>
                                  <div className="px-3 py-2 text-xs leading-relaxed text-sys-muted border-t border-sys-border whitespace-pre-wrap max-h-56 overflow-y-auto custom-scrollbar">
                                    {m.thinking}
                                  </div>
                                </details>
                              )}

                              <div className={`prose prose-sm max-w-none font-vazir leading-[1.9] message-bubble ${m.role === 'user' ? 'text-sys-accent-text' : 'text-sys-text dark:prose-invert'}`}>
                                <ReactMarkdown
                                  remarkPlugins={[remarkGfm]}
                                  components={m.role === 'user' ? userMarkdownComponents : assistantMarkdownComponents}
                                >
                                  {typeof m.content === 'string' ? m.content : JSON.stringify(m.content)}
                                </ReactMarkdown>
                              </div>

                              {m.role === 'assistant' && safeSources.length > 0 && (
                                <details open className="mt-3 pt-2 border-t border-sys-border group/src" dir="rtl">
                                  <summary className="flex items-center justify-between gap-2 cursor-pointer select-none text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:opacity-80">
                                    <span className="flex items-center gap-1.5">
                                      <Globe size={12} />
                                      <span>المصادر من الويب ({safeSources.length})</span>
                                    </span>
                                    <ChevronDown size={13} className="transition-transform group-open/src:rotate-180" />
                                  </summary>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 mt-2">
                                    {safeSources.map((source, sIdx) => (
                                      <a
                                        key={`${source.url}-${sIdx}`}
                                        href={source.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex items-start justify-between gap-2 p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 hover:border-emerald-500/60 transition-all text-right group/srcitem"
                                      >
                                        <div className="min-w-0 flex-1">
                                          <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 truncate group-hover/srcitem:underline">{source.title}</div>
                                          {source.snippet && <p className="text-[10px] text-emerald-700/80 dark:text-emerald-300/80 line-clamp-1 mt-0.5">{source.snippet}</p>}
                                        </div>
                                        <ExternalLink size={11} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                                      </a>
                                    ))}
                                  </div>
                                </details>
                              )}
                            </>
                          );
                        })()}
                        
                        <div className={`flex flex-wrap items-center gap-1.5 mt-1.5 pt-1.5 border-t ${m.role === 'user' ? 'border-current/15 justify-end' : 'border-sys-border justify-between'}`}>
                          <div className={`flex flex-wrap items-center rounded-xl px-1 py-0.5 border gap-0.5 shadow-sm sm:opacity-0 sm:group-hover:opacity-100 transition-opacity duration-300 ${m.role === 'user' ? 'bg-black/20 border-white/15' : 'bg-sys-surface-2 border-sys-border'}`}>
                            <button onClick={() => copyToClipboard(m.content)} className={`p-1.5 rounded-lg transition-all ${m.role === 'user' ? 'hover:bg-white/20 text-sys-accent-text' : 'hover:bg-sys-surface-3 text-sys-muted hover:text-sys-text'}`} title="نسخ">
                              <Copy size={13} />
                            </button>
                            {navigator.share && (
                              <button 
                                onClick={() => shareMessage(m.content)} 
                                className={`p-1.5 rounded-lg transition-all ${m.role === 'user' ? 'hover:bg-white/20 text-sys-accent-text' : 'hover:bg-sys-surface-3 text-sys-muted hover:text-sys-text'}`} 
                                title="مشاركة"
                              >
                                <Share2 size={13} />
                              </button>
                            )}
                            <button 
                              onClick={() => window.dispatchEvent(new CustomEvent('open_spiritual_vision', { detail: { text: m.content } }))}
                              className={`p-1.5 rounded-lg transition-all ${m.role === 'user' ? 'hover:bg-white/20 text-sys-accent-text' : 'hover:bg-sys-surface-3 text-sys-muted hover:text-sys-text'}`} 
                              title="رؤية بصرية"
                            >
                              <ImageIcon size={13} />
                            </button>
                            <button 
                              onClick={() => window.dispatchEvent(new CustomEvent('open_typecast', { detail: { text: m.content } }))}
                              className={`p-1.5 rounded-lg transition-all ${m.role === 'user' ? 'hover:bg-white/20 text-sys-accent-text' : 'hover:bg-sys-surface-3 text-sys-muted hover:text-sys-text'}`} 
                              title="Typecast توليد صوت"
                            >
                              <AudioLines size={13} />
                            </button>
                            {m.role === 'assistant' && (
                              <>
                                <div className="w-px h-3.5 bg-sys-border mx-0.5 hidden sm:block"></div>
                                <button 
                                  onClick={() => handleAIRecitation(m.id, m.content)} 
                                  className={`p-1.5 rounded-lg transition-all ${speakingId === m.id ? 'bg-sys-accent text-sys-accent-text animate-pulse shadow-sm' : 'hover:bg-sys-surface-3 text-sys-muted hover:text-sys-text'}`}
                                  title={speakingId === m.id ? "إيقاف مؤقت" : "تلاوة ذكية"}
                                >
                                  {isGeneratingAudio === m.id ? <Loader2 size={13} className="animate-spin" /> : speakingId === m.id ? <SquareIcon size={13} /> : <Volume2 size={13} />}
                                </button>
                                <button 
                                  onClick={() => audioUrls[m.id] ? downloadAudioFile(m.id) : handleAIRecitation(m.id, m.content)}
                                  className={`p-1.5 rounded-lg transition-all ${audioUrls[m.id] ? 'bg-emerald-500 text-white shadow-sm' : 'hover:bg-sys-surface-3 text-sys-muted hover:text-sys-text'}`}
                                  title={audioUrls[m.id] ? "تنزيل التلاوة (MP3)" : "توليد وتنزيل التلاوة"}
                                >
                                  <Download size={13} />
                                </button>
                                <button onClick={() => regenerateMessage(messages.indexOf(m))} className="p-1.5 rounded-lg hover:bg-sys-surface-3 text-sys-muted hover:text-sys-text transition-all" title="إعادة توليد">
                                  <RefreshCw size={13} />
                                </button>
                              </>
                            )}
                            <div className="w-px h-3.5 bg-sys-border mx-0.5 hidden sm:block"></div>
                            <button onClick={() => deleteMessage(m.id)} className="p-1.5 rounded-lg hover:bg-red-500/15 text-red-500 transition-colors" title="حذف">
                              <Trash size={13} />
                            </button>
                            <div className="flex items-center gap-1 p-0.5 rounded-lg hover:bg-sys-surface-3 transition-all ml-0.5">
                              <ReadAloud 
                                text={m.content} 
                                className="gap-1" 
                                buttonClassName="p-1 text-sys-muted hover:text-sys-text transition-colors" 
                              />
                            </div>
                          </div>
                          
                          {m.role === 'assistant' && m.model && (
                            <div className="flex items-center gap-1 text-[10px] font-mono text-sys-muted" dir="ltr">
                              <Cpu size={11} className="text-sys-accent shrink-0" />
                              <span className="truncate max-w-[140px]">{m.model}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </motion.div>
                ))}
                
                {isLoading && (
                  <div className="flex justify-end">
                    <div className="bg-sys-surface border border-sys-border p-4 rounded-2xl rounded-tl-none shadow-sm">
                      <div className="flex gap-1">
                        <motion.div animate={{ scale: [1, 1.2, 1] }} transition={{ repeat: Infinity, duration: 1 }} className="w-2 h-2 bg-sys-accent rounded-full" />
                        <motion.div animate={{ scale: [1, 1.2, 1] }} transition={{ repeat: Infinity, duration: 1, delay: 0.2 }} className="w-2 h-2 bg-sys-accent/80 rounded-full" />
                        <motion.div animate={{ scale: [1, 1.2, 1] }} transition={{ repeat: Infinity, duration: 1, delay: 0.4 }} className="w-2 h-2 bg-sys-accent/60 rounded-full" />
                      </div>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />

                {/* Scroll to Bottom Button */}
                <AnimatePresence>
                  {showScrollButton && (
                    <motion.button
                      initial={{ opacity: 0, y: 10, scale: 0.85 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.85 }}
                      onClick={() => scrollToBottom('smooth')}
                      className="sticky bottom-2 left-2 p-2 rounded-full bg-sys-accent text-sys-accent-text shadow-md hover:bg-sys-accent-hover transition-all z-30 flex items-center justify-center opacity-90"
                      aria-label="الانتقال لآخر الرسائل"
                    >
                      <ArrowDown size={15} />
                    </motion.button>
                  )}
                </AnimatePresence>
              </div>
            </div>
          ) : (
            <div className="flex-1 p-2 sm:p-4 overflow-y-auto">
              <ImageGenerator />
            </div>
          )}

          {activeTab === 'chat' && (
            /* Compact Input Area for Spacious Contemplation */
            <div className={`px-1.5 py-1.5 sm:px-3 sm:py-2 border-t border-sys-border bg-sys-surface/95 backdrop-blur-md relative z-10 shrink-0 w-full ${isFullScreen ? 'max-w-6xl mx-auto' : ''}`}>
              {/* Context Badge */}
              {currentContext?.surah && (
                <div className="mb-1 flex items-center gap-1.5 text-[11px] bg-sys-accent-soft px-2 py-1 rounded-lg text-sys-accent border border-sys-accent-border">
                  <Book size={12} />
                  <span>سياق البحث: {getSurahDisplayName(currentContext.surah)}{currentContext.ayah ? `، آية ${currentContext.ayah}` : ''}</span>
                </div>
              )}

              {/* Suggestions (shown when conversation is empty or short) */}
              {messages.length <= 2 && (
                <div className="flex gap-1 overflow-x-auto pb-1.5 no-scrollbar scroll-smooth">
                  {suggestions.map((s, i) => (
                    <button
                      key={i}
                      onClick={() => handleSend(s.prompt)}
                      className="flex-shrink-0 flex items-center gap-1 px-2.5 py-1 bg-sys-surface-2 border border-sys-border rounded-lg text-[11px] font-medium hover:border-sys-accent transition-all text-sys-text"
                    >
                      {s.icon}
                      {s.text}
                    </button>
                  ))}
                </div>
              )}

              <ChatInput 
                ref={chatInputRef}
                onSendMessage={handleSend}
                isLoading={isLoading}
                enableWebSearch={enableWebSearch}
                onToggleWebSearch={() => setEnableWebSearch(prev => !prev)}
                enableDeepThinking={enableDeepThinking}
                onToggleDeepThinking={() => setEnableDeepThinking(prev => !prev)}
              />
            </div>
          )}

          <audio 
            ref={audioRef} 
            onEnded={() => setSpeakingId(null)} 
            onPause={() => setSpeakingId(null)}
            className="hidden" 
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
};
