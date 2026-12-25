import React, { useState, useRef, useEffect, useCallback, useImperativeHandle, forwardRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Send, Sparkles, X, Book, Volume2, StopCircle, Copy, Share2, 
  RefreshCw, Settings, History, Trash2, Check,
  Cpu, Zap, Brain, ShieldCheck, MessageSquare, Search, Download, Upload, Mic, MicOff,
  Sliders, Image as ImageIcon, HelpCircle, ArrowDown,
  Heart, Users, Leaf, Lightbulb, ShieldAlert, BookOpen, Pin, Edit2, Calendar, Loader2, Globe,
  Minimize2, Maximize2, ExternalLink, ChevronDown, Monitor, Sun, Moon, KeyRound, Eye, EyeOff, CheckCircle2, MoreVertical
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { AIMessage, AI_PROVIDERS, AIProviderKey, callAIStream, generateRecitationStream, transcribeAudio, getDynamicModelsList, fetchAllProvidersModels, sanitizeGeminiModel, setProviderApiKey, verifyProviderApiKey, getApiKey, isSafeHttpUrl, normalizeConversationMessages } from '../services/aiService';
import { safeLocalStorageSet, safeLocalStorageGet } from '../lib/utils';
import { saveAudioToCache, getAudioFromCache } from '../lib/audioCache';
import { AdvancedReadAloud } from './AdvancedReadAloud';
import { useTheme } from '../hooks/useTheme';

const hashText = (str: string) => {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return hash.toString(36);
};

interface ChatHistory {
  id: string;
  title: string;
  timestamp: number;
  messages: AIMessage[];
  pinned?: boolean;
}

// Global cache for Midad audio URLs to persist across unmounts
const globalAudioUrls: Record<string, string> = {};

const WELCOME_MESSAGE_TEXT = 'بسم الله الرحمن الرحيم. أنا «مداد الرحمن» – لسان الآية الكريمة ﴿لَوْ كَانَ الْبَحْرُ مِدَادًا لِكَلِمَاتِ رَبِّي لَنَفِدَ الْبَحْرُ قَبْلَ أَنْ تَنْفَدَ كَلِمَاتُ رَبِّي﴾.\n\nكيف يمكنني أن أساعدك في الغوص في هذا البحر الذي لا ينفد؟';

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

const safeMarkdownComponents = {
  p: ({ children }: any) => <p className="my-2.5 first:mt-0 last:mb-0 leading-[1.9]">{children}</p>,
  h1: ({ children }: any) => <h1 className="text-lg font-bold text-sys-text mt-4 mb-2 font-kufi">{children}</h1>,
  h2: ({ children }: any) => <h2 className="text-base font-bold text-sys-text mt-3.5 mb-1.5 font-kufi">{children}</h2>,
  h3: ({ children }: any) => <h3 className="text-sm font-bold text-sys-accent mt-3 mb-1">{children}</h3>,
  ul: ({ children }: any) => <ul className="list-disc pr-5 my-2.5 space-y-1.5">{children}</ul>,
  ol: ({ children }: any) => <ol className="list-decimal pr-5 my-2.5 space-y-1.5">{children}</ol>,
  li: ({ children }: any) => <li className="leading-[1.85]">{children}</li>,
  blockquote: ({ children }: any) => (
    <blockquote className="my-3 pr-3.5 border-r-4 border-sys-accent bg-sys-accent-soft/50 py-2 pl-2 rounded-l-lg text-sys-text font-amiri text-[1.05em] leading-[2]">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="my-4 border-sys-border" />,
  a: ({ href, children }: any) => {
    if (!isSafeHttpUrl(href)) {
      return <span className="underline decoration-dotted">{children}</span>;
    }
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="text-emerald-600 dark:text-emerald-400 underline underline-offset-2 hover:opacity-80 font-medium"
      >
        {children}
      </a>
    );
  },
};

// Memoized Message Component for performance
const MessageItem = React.memo(({ 
  m, 
  index,
  handleAIRecitation, 
  stopRecitation,
  isGeneratingAudio,
  sendMessage, 
  copyToClipboard, 
  shareMessage,
  copyFeedback,
  audioUrl,
  downloadAudioFile,
  selectedVoice,
  onRegenerate,
  onEdit
}: { 
  m: AIMessage, 
  index: number,
  handleAIRecitation: (text: string, id: number) => void, 
  stopRecitation: () => void,
  isGeneratingAudio: string | null,
  sendMessage: (text: string) => void,
  copyToClipboard: (text: string, id: string) => void,
  shareMessage: (text: string) => void,
  copyFeedback: string | null,
  audioUrl?: string,
  downloadAudioFile: (url: string, prefix: string) => void,
  selectedVoice: string,
  onRegenerate: (index: number) => void,
  onEdit: (index: number) => void
}) => {
  const safeSources = Array.isArray(m.sources) ? m.sources.filter((s) => s && isSafeHttpUrl(s.url)) : [];
  const formattedTime = formatMessageTime(m.timestamp);
  const rawText = typeof m.content === 'string' ? m.content : JSON.stringify(m.content);

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
      className={`flex flex-col ${m.role === 'user' ? 'items-start' : 'items-end'}`}
      dir="rtl"
    >
      <div className={`shadow-sm relative group transition-all duration-300 hover:shadow-md overflow-hidden ${m.role === 'user' ? 'px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-2xl bg-sys-accent-soft text-sys-text rounded-tr-sm max-w-[92%] sm:max-w-[82%] border border-sys-accent-border' : 'w-full max-w-full px-3.5 py-3 sm:px-5 sm:py-4 rounded-2xl bg-sys-surface text-sys-text border border-sys-border rounded-tl-sm'}`}>
        {/* Role & Time Header */}
        <div className="flex items-center justify-between gap-2 mb-1.5 pb-1.5 border-b border-sys-border/70">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className={`text-[11px] font-bold font-kufi ${m.role === 'user' ? 'text-sys-accent' : 'text-sys-text'}`}>
              {m.role === 'user' ? 'أنت' : 'مداد الرحمن'}
            </span>
            {m.role === 'assistant' && safeSources.length > 0 && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                <Globe size={11} />
                <span>موثّق من الويب</span>
              </span>
            )}
          </div>
          {formattedTime && (
            <span className="text-[10px] text-sys-muted tabular-nums shrink-0" dir="ltr">
              {formattedTime}
            </span>
          )}
        </div>

        {m.role === 'assistant' && m.thinking && (
          <details className="mb-3 rounded-xl bg-sys-surface-2 border border-sys-border overflow-hidden group/think" dir="rtl">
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

        <div className="prose dark:prose-invert max-w-none leading-relaxed text-right font-sans text-sys-text message-bubble" dir="rtl">
          <ReactMarkdown remarkPlugins={[remarkGfm]} components={safeMarkdownComponents}>
            {rawText}
          </ReactMarkdown>
        </div>

        {m.role === 'assistant' && safeSources.length > 0 && (
          <details open className="mt-3 pt-2.5 border-t border-sys-border group/src" dir="rtl">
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
        
        <div className={`flex flex-wrap items-center gap-1.5 mt-2 pt-1.5 border-t border-sys-border ${m.role === 'user' ? 'justify-end' : 'justify-between'}`}>
          <div className="flex flex-wrap items-center bg-sys-surface-2 rounded-xl px-1 py-0.5 border border-sys-border gap-0.5 shadow-sm sm:opacity-75 sm:group-hover:opacity-100 transition-opacity duration-200">
            {m.role === 'user' && (
              <button 
                onClick={() => onEdit(index)} 
                className="p-1.5 rounded-lg hover:bg-sys-surface-3 text-sys-muted hover:text-sys-text transition-all"
                title="تعديل الرسالة"
              >
                <Edit2 size={14} />
              </button>
            )}
            
            {m.role === 'assistant' && (
              <button 
                onClick={() => onRegenerate(index)} 
                className="p-1.5 rounded-lg hover:bg-sys-surface-3 text-sys-muted hover:text-sys-text transition-all"
                title="إعادة توليد"
              >
                <RefreshCw size={14} />
              </button>
            )}

            <button 
              onClick={() => copyToClipboard(m.content, index.toString())} 
              className="p-1.5 rounded-lg hover:bg-sys-surface-3 text-sys-muted hover:text-sys-text transition-all flex items-center gap-1" 
              title="نسخ النص"
            >
              {copyFeedback === index.toString() ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
            </button>
            
            <button 
              onClick={() => shareMessage(m.content)} 
              className="p-1.5 rounded-lg hover:bg-sys-surface-3 text-sys-muted hover:text-sys-text transition-all flex items-center gap-1" 
              title="مشاركة"
            >
              <Share2 size={14} />
            </button>

            {m.role === 'assistant' && (
              <>
                <div className="w-px h-3.5 bg-sys-border mx-0.5 hidden sm:block"></div>
                
                <button 
                  onClick={() => isGeneratingAudio === index.toString() ? stopRecitation() : handleAIRecitation(m.content, index)} 
                  className={`p-1.5 rounded-lg transition-all flex items-center gap-1 overflow-hidden ${isGeneratingAudio === index.toString() ? 'bg-sys-accent text-sys-accent-text animate-pulse shadow-sm' : 'hover:bg-sys-surface-3 text-sys-muted hover:text-sys-text'}`}
                  title="تلاوة احترافية (مداد)"
                >
                  {isGeneratingAudio === index.toString() ? <StopCircle size={14} /> : <Volume2 size={14} />}
                </button>

                {audioUrl && (
                  <button 
                    onClick={() => downloadAudioFile(audioUrl, `midad_recitation_${index}`)}
                    className="p-1.5 rounded-lg hover:bg-sys-surface-3 text-sys-muted hover:text-sys-text transition-all flex items-center gap-1"
                    title="تنزيل التلاوة"
                  >
                    <Download size={14} />
                  </button>
                )}

                <div className="w-px h-3.5 bg-sys-border mx-0.5 hidden sm:block"></div>

                <div className="flex items-center gap-0.5">
                  <button 
                    onClick={() => sendMessage(`واصل المدد في هذه النقطة بالتحديد: ${m.content.substring(0, 500)}...`)}
                    className="p-1.5 rounded-lg hover:bg-sys-surface-3 text-sys-muted hover:text-sys-text transition-all"
                    title="واصل المدد"
                  >
                    <Sparkles size={14} />
                  </button>
                  <button 
                    onClick={() => sendMessage(`لخص لي هذه الرسالة بأسلوب بسيط وميسر: ${m.content.substring(0, 500)}...`)}
                    className="p-1.5 rounded-lg hover:bg-sys-surface-3 text-sys-muted hover:text-sys-text transition-all"
                    title="تبسيط المعنى"
                  >
                    <Zap size={14} />
                  </button>
                  <button 
                    onClick={() => window.dispatchEvent(new CustomEvent('open_spiritual_vision', { detail: { text: m.content } }))}
                    className="p-1.5 rounded-lg hover:bg-sys-surface-3 text-sys-muted hover:text-sys-text transition-all" 
                    title="رؤية بصرية"
                  >
                    <ImageIcon size={14} />
                  </button>
                </div>
              </>
            )}

            <div className="flex items-center gap-1 p-0.5 rounded-lg hover:bg-sys-surface-3 transition-all ml-0.5">
              <AdvancedReadAloud 
                text={m.content} 
                voiceName={selectedVoice}
                className="gap-1"
                buttonClassName="p-1 text-sys-muted hover:text-sys-text transition-colors"
              />
            </div>
          </div>
          
          {m.role === 'assistant' && m.model && (
            <div className="flex items-center gap-1 text-[10px] text-sys-muted font-mono" dir="ltr">
              <Cpu size={11} className="text-sys-accent shrink-0" />
              <span className="truncate max-w-[140px]">{m.model}</span>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
});

const SUGGESTIONS = [
  { icon: <Book size={16} />, text: "اشرح لي معنى سورة الفاتحة بشكل مبسط", category: "قرآن وتفسير" },
  { icon: <Sparkles size={16} />, text: "ما هي أسباب نزول سورة الكهف؟", category: "قرآن وتفسير" },
  { icon: <Lightbulb size={16} />, text: "كيف أخشع في صلاتي؟", category: "تطوير روحي" },
  { icon: <History size={16} />, text: "حدثني عن العصر الذهبي للعلوم في الإسلام", category: "تاريخ وعلم" },
  { icon: <ShieldAlert size={16} />, text: "كيف أتعامل مع الغضب من منظور إسلامي؟", category: "أخلاق وسلوك" },
  { icon: <MessageSquare size={16} />, text: "اقترح عليّ خطة لحفظ جزء من القرآن في شهر", category: "تطوير روحي" },
  { icon: <Heart size={16} />, text: "ما هي فوائد الصيام من الناحية الصحية والنفسية؟", category: "صحة ونفس" },
  { icon: <Users size={16} />, text: "كيف أحسن علاقتي مع الآخرين بناءً على السيرة النبوية؟", category: "علاقات اجتماعية" },
  { icon: <Zap size={16} />, text: "أريد نصائح لزيادة التركيز والإنتاجية في العمل", category: "إنتاجية" },
  { icon: <Leaf size={16} />, text: "ما هي أهمية الحفاظ على البيئة في الإسلام؟", category: "بيئة" },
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

// Memoized Message List Component to prevent re-renders when input changes
const MessageList = React.memo(({ 
  messages, 
  handleAIRecitation, 
  stopRecitation,
  isGeneratingAudio,
  sendMessage, 
  copyToClipboard, 
  shareMessage,
  copyFeedback,
  audioUrls,
  messagesEndRef,
  isLoading,
  downloadAudioFile,
  onScroll,
  containerRef,
  selectedVoice,
  onRegenerate,
  onEdit
}: { 
  messages: AIMessage[], 
  handleAIRecitation: (text: string, id: number) => void, 
  stopRecitation: () => void,
  isGeneratingAudio: string | null,
  sendMessage: (text: string) => void,
  copyToClipboard: (text: string, id: string) => void,
  shareMessage: (text: string) => void,
  copyFeedback: string | null,
  audioUrls: Record<string, string>,
  messagesEndRef: React.RefObject<HTMLDivElement | null>,
  isLoading: boolean,
  downloadAudioFile: (url: string, prefix: string) => void,
  onScroll?: (e: React.UIEvent<HTMLDivElement>) => void,
  containerRef?: React.RefObject<HTMLDivElement | null>,
  selectedVoice: string,
  onRegenerate: (index: number) => void,
  onEdit: (index: number) => void
}) => {
  return (
    <div 
      ref={containerRef}
      onScroll={onScroll}
      className="flex-1 overflow-y-auto overflow-x-hidden px-1.5 py-2 sm:px-5 sm:py-4 space-y-2.5 sm:space-y-4 custom-scrollbar"
    >
      <AnimatePresence initial={false}>
          {messages.map((m, index) => (
          <MessageItem 
            key={m.id || `${m.role}-${index}`}
            m={m}
            index={index}
            handleAIRecitation={handleAIRecitation}
            stopRecitation={stopRecitation}
            isGeneratingAudio={isGeneratingAudio}
            sendMessage={sendMessage}
            copyToClipboard={copyToClipboard}
            shareMessage={shareMessage}
            copyFeedback={copyFeedback}
            audioUrl={audioUrls[index.toString()]}
            downloadAudioFile={downloadAudioFile}
            selectedVoice={selectedVoice}
            onRegenerate={onRegenerate}
            onEdit={onEdit}
          />
        ))}
        
        {messages.length === 1 && (
          <motion.div 
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-3 w-full max-w-6xl mx-auto mt-2 sm:mt-5 px-0.5 sm:px-2 overflow-y-auto max-h-[60vh] custom-scrollbar py-2"
          >
            {SUGGESTIONS.map((suggestion, idx) => (
              <button
                key={`${suggestion.text}-${idx}`}
                onClick={() => sendMessage(suggestion.text)}
                className="flex items-start gap-2.5 p-3 sm:p-4 rounded-2xl bg-sys-surface border border-sys-border hover:border-sys-accent hover:bg-sys-surface-2 transition-all text-right group h-full shadow-sm hover:shadow-md"
              >
                <div className="p-1.5 sm:p-2 rounded-xl bg-sys-accent-soft text-sys-accent border border-sys-accent-border group-hover:scale-105 transition-transform shrink-0">
                  {suggestion.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[10px] font-bold text-sys-accent uppercase tracking-wider mb-0.5 truncate">{suggestion.category}</div>
                  <div className="text-xs font-medium text-sys-text line-clamp-2 leading-relaxed">{suggestion.text}</div>
                </div>
              </button>
            ))}
            
            <div className="sm:col-span-2 lg:col-span-3 p-3 sm:p-4 rounded-2xl bg-sys-accent-soft border border-sys-accent-border w-full mt-1 sm:mt-2">
              <div className="flex items-center gap-2 text-sys-accent mb-1 font-bold text-xs">
                <Lightbulb size={13} />
                <span>حكمة اليوم</span>
              </div>
              <p className="text-xs sm:text-sm italic text-sys-text">"العلم صيد والكتابة قيده، قيد صيودك بالحبال الواثقة."</p>
            </div>
          </motion.div>
        )}

        {isLoading && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center gap-3 text-sys-accent bg-sys-surface-2 p-4 rounded-2xl border border-dashed border-sys-accent-border w-fit"
          >
            <div className="flex gap-1">
              <div className="w-2 h-2 bg-current rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
              <div className="w-2 h-2 bg-current rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
              <div className="w-2 h-2 bg-current rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
            </div>
            <span className="text-sm font-bold italic">يستخرج من بحر الكلمات...</span>
          </motion.div>
        )}
      </AnimatePresence>
      <div ref={messagesEndRef} />
    </div>
  );
});

export interface ChatInputRef {
  append: (text: string) => void;
  clear: () => void;
  get: () => string;
  set: (text: string) => void;
}

// Isolated Input Component to prevent main component re-renders on every keystroke
const ChatInput = React.memo(React.forwardRef<ChatInputRef, { 
  onSendMessage: (text: string) => void, 
  isLoading: boolean, 
  isListening: boolean, 
  isProcessingAudio: boolean,
  toggleListening: () => void
}>(({ 
  onSendMessage, 
  isLoading, 
  isListening, 
  isProcessingAudio,
  toggleListening
}, ref) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [localInput, setLocalInput] = useState('');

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
    if (localInput.trim() && !isLoading && !isProcessingAudio) {
      onSendMessage(localInput);
      setLocalInput('');
      if (textareaRef.current) {
        textareaRef.current.style.height = '38px';
      }
    }
  };

  return (
    <div className="flex gap-1.5 items-end bg-sys-field p-1 rounded-2xl border border-sys-border shadow-sm focus-within:shadow-md focus-within:border-sys-accent transition-all duration-300">
      <button 
        onClick={toggleListening}
        disabled={isProcessingAudio}
        className={`flex items-center justify-center w-9 h-9 rounded-xl transition-all duration-300 flex-shrink-0 ${isProcessingAudio ? 'bg-sys-accent-soft text-sys-accent cursor-wait' : isListening ? 'bg-red-500 text-white animate-pulse shadow-md shadow-red-500/30' : 'bg-sys-surface-2 text-sys-muted hover:text-sys-text hover:bg-sys-surface-3 border border-sys-border'}`}
        title={isProcessingAudio ? 'جاري معالجة الصوت...' : isListening ? 'إيقاف الاستماع' : 'تحدث بالصوت'}
      >
        {isProcessingAudio ? <RefreshCw size={17} className="animate-spin" /> : isListening ? <MicOff size={17} /> : <Mic size={17} />}
      </button>
      
      <div className="flex-1 relative min-w-0">
        <textarea 
          ref={textareaRef}
          value={localInput} 
          onChange={(e) => {
            setLocalInput(e.target.value);
            e.target.style.height = 'auto';
            e.target.style.height = `${Math.min(e.target.scrollHeight, 140)}px`;
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
          placeholder={isProcessingAudio ? 'جاري التحويل...' : isListening ? 'جاري الاستماع...' : 'اكتب سؤالك أو تدبرك هنا...'}
          className="w-full py-1.5 px-2.5 bg-transparent border-none outline-none text-sm text-sys-field-text transition-all resize-none min-h-[38px] max-h-[140px] placeholder:text-sys-subtle leading-relaxed"
          dir="rtl"
          rows={1}
          disabled={isProcessingAudio}
        />
      </div>
      
      <button 
        onClick={handleSend} 
        disabled={isLoading || !localInput.trim()}
        className="flex items-center justify-center w-9 h-9 rounded-xl bg-sys-accent hover:bg-sys-accent-hover text-sys-accent-text disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 shadow-sm active:scale-95 flex-shrink-0"
      >
        <Send size={17} className="rtl:-scale-x-100" />
      </button>
    </div>
  );
}));

export const MidadAlRahman = React.memo(({ 
  onClose, 
  selectedVoice,
  currentContext
}: { 
  onClose: () => void, 
  selectedVoice: string,
  currentContext?: {
    surah?: string;
    ayah?: number;
    text?: string;
    tafsir?: string;
    tafsirRequest?: string;
    timestamp?: number;
  }
}) => {
  const { themeMode, isDarkMode, setTheme } = useTheme();
  const [currentChatId, setCurrentChatId] = useState<string>(() => {
    return safeLocalStorageGet('midad_current_chat_id') || Date.now().toString();
  });

  const [allChats, setAllChats] = useState<ChatHistory[]>(() => {
    try {
      const saved = safeLocalStorageGet('midad_all_chats');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      console.error("Failed to parse midad chats:", e);
      return [];
    }
  });

  const [editingChatId, setEditingChatId] = useState<string | null>(null);
  const [editTitleValue, setEditTitleValue] = useState('');

  const [messages, setMessages] = useState<AIMessage[]>(() => {
    try {
      const saved = safeLocalStorageGet('midad_alrahman_history');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.filter((m: any) => m && typeof m.content === 'string' && m.role);
        }
      }
      return [{
        id: 'welcome',
        role: 'assistant',
        content: WELCOME_MESSAGE_TEXT,
        timestamp: Date.now(),
      }];
    } catch (e) {
      console.error("Failed to parse midad history:", e);
      return [{
        id: 'welcome',
        role: 'assistant',
        content: WELCOME_MESSAGE_TEXT,
        timestamp: Date.now(),
      }];
    }
  });

  const [audioUrls, setAudioUrls] = useState<Record<string, string>>(globalAudioUrls);

  const [selectedProvider, setSelectedProvider] = useState<AIProviderKey>(() => {
    const saved = localStorage.getItem('midad_provider') as AIProviderKey;
    return (saved && saved !== 'pollinations' && AI_PROVIDERS[saved]) ? saved : 'gemini';
  });

  const [selectedModel, setSelectedModel] = useState<string>(() => {
    const savedProvider = (localStorage.getItem('midad_provider') as AIProviderKey) || 'gemini';
    const safeProvider = (savedProvider !== 'pollinations' && AI_PROVIDERS[savedProvider]) ? savedProvider : 'gemini';
    const providerConfig = AI_PROVIDERS[safeProvider];
    const rawSavedModel = localStorage.getItem('midad_model');
    const cleanSavedModel = rawSavedModel?.includes('|') ? rawSavedModel.split('|')[1] : rawSavedModel;
    const availableModels = getDynamicModelsList(safeProvider);

    if (safeProvider === 'gemini') {
      const sanitized = sanitizeGeminiModel(cleanSavedModel, 'text');
      const finalModel = availableModels.includes(sanitized) ? sanitized : providerConfig.defaultModel;
      return `${safeProvider}|${finalModel}`;
    }

    if (cleanSavedModel && availableModels.includes(cleanSavedModel)) {
      return `${safeProvider}|${cleanSavedModel}`;
    }
    return `${safeProvider}|${providerConfig.defaultModel}`;
  });

  const [temperature, setTemperature] = useState<number>(() => {
    return Number(localStorage.getItem('midad_temperature')) || 0.8;
  });

  const [maxTokens, setMaxTokens] = useState<number>(() => {
    const saved = localStorage.getItem('midad_max_tokens');
    if (saved === null || saved === '' || saved === '8192') return 0;
    const parsed = Number(saved);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  });

  const [customInstructions, setCustomInstructions] = useState<string>(() => {
    return localStorage.getItem('midad_custom_instructions') || '';
  });

  const [enableWebSearch, setEnableWebSearch] = useState<boolean>(() => {
    return localStorage.getItem('midad_web_search') === 'true';
  });

  const [enableDeepThinking, setEnableDeepThinking] = useState<boolean>(() => {
    return localStorage.getItem('midad_deep_thinking') === 'true';
  });

  const [isZenMode, setIsZenMode] = useState<boolean>(() => {
    return localStorage.getItem('midad_zen_mode') === 'true';
  });

  useEffect(() => {
    localStorage.setItem('midad_zen_mode', isZenMode.toString());
  }, [isZenMode]);

  const [showSettings, setShowSettings] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showHeaderMenu, setShowHeaderMenu] = useState(false);
  const [showToolsMenu, setShowToolsMenu] = useState(false);
  const headerMenuRef = useRef<HTMLDivElement>(null);
  const toolsMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showHeaderMenu && !showToolsMenu) return;
    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (showHeaderMenu && headerMenuRef.current && !headerMenuRef.current.contains(target)) {
        setShowHeaderMenu(false);
      }
      if (showToolsMenu && toolsMenuRef.current && !toolsMenuRef.current.contains(target)) {
        setShowToolsMenu(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowHeaderMenu(false);
        setShowToolsMenu(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [showHeaderMenu, showToolsMenu]);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showClearAllConfirm, setShowClearAllConfirm] = useState(false);
  const [showFactoryResetConfirm, setShowFactoryResetConfirm] = useState(false);
  const chatInputRef = useRef<ChatInputRef>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isProcessingAudio, setIsProcessingAudio] = useState(false);
  const [isGeneratingAudio, setIsGeneratingAudio] = useState<string | null>(null);
  const [microphoneError, setMicrophoneError] = useState<string | null>(null);
  const [showScrollButton, setShowScrollButton] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const isAtBottom = useRef(true);
  const [isUpdatingModels, setIsUpdatingModels] = useState(false);
  const [modelsUpdatedMessage, setModelsUpdatedMessage] = useState<string | null>(null);
  const [modelsVersion, setModelsVersion] = useState(0);
  const [modelFilter, setModelFilter] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [localApiKey, setLocalApiKey] = useState<string>(() => {
    const keyName = AI_PROVIDERS[selectedProvider]?.keyName;
    return keyName ? (safeLocalStorageGet(keyName) || '') : '';
  });
  const [isVerifyingKey, setIsVerifyingKey] = useState(false);
  const [keyVerifyStatus, setKeyVerifyStatus] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const keyName = AI_PROVIDERS[selectedProvider]?.keyName;
    setLocalApiKey(keyName ? (safeLocalStorageGet(keyName) || '') : '');
    setKeyVerifyStatus(null);
  }, [selectedProvider]);

  const handleVerifyKey = async () => {
    if (isVerifyingKey) return;
    setIsVerifyingKey(true);
    setKeyVerifyStatus(null);
    try {
      const res = await verifyProviderApiKey(selectedProvider, localApiKey.trim() ? localApiKey : undefined);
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

  useEffect(() => {
    const onModelsUpdated = () => setModelsVersion(prev => prev + 1);
    const onApiKeyUpdated = (e: any) => {
      if (e?.detail?.provider === selectedProvider) {
        setLocalApiKey(getApiKey(selectedProvider));
      }
    };
    window.addEventListener('models_updated', onModelsUpdated);
    window.addEventListener('api_key_updated', onApiKeyUpdated);
    return () => {
      window.removeEventListener('models_updated', onModelsUpdated);
      window.removeEventListener('api_key_updated', onApiKeyUpdated);
    };
  }, [selectedProvider]);

  const handleRefreshModels = async () => {
    setIsUpdatingModels(true);
    setModelsUpdatedMessage(null);
    try {
      const results = await fetchAllProvidersModels();
      setIsUpdatingModels(false);
      setModelsVersion(prev => prev + 1);
      
      const totalUpdated = Object.values(results).reduce((acc, models) => acc + models.length, 0);
      setModelsUpdatedMessage(`تم تحديث ${totalUpdated} نموذج بنجاح من جميع المزودين.`);
      
      const [currentProvider, currentModel] = selectedModel.split('|');
      const providerModels = results[currentProvider as AIProviderKey] || getDynamicModelsList(currentProvider as AIProviderKey);
      
      if (!providerModels.includes(currentModel)) {
        const defaultModel = AI_PROVIDERS[currentProvider as keyof typeof AI_PROVIDERS]?.defaultModel;
        const newModel = defaultModel && providerModels.includes(defaultModel) ? defaultModel : providerModels[0];
        if (newModel) {
          setSelectedModel(`${currentProvider}|${newModel}`);
          safeLocalStorageSet('midad_model', newModel);
        }
      }
      setTimeout(() => setModelsUpdatedMessage(null), 4000);
    } catch (err: any) {
      setIsUpdatingModels(false);
      setModelsUpdatedMessage(`فشل التحديث: ${err.message || 'خطأ غير معروف'}`);
      setTimeout(() => setModelsUpdatedMessage(null), 5000);
    }
  };
  const currentRecitationIdRef = useRef<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const downloadAudioFile = async (url: string, prefix: string) => {
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      const extension = blob.type && typeof blob.type === 'string' && (blob.type.includes('wav') ? 'wav' : (blob.type.includes('mpeg') ? 'mp3' : 'wav'));
      
      const a = document.createElement('a');
      a.href = url;
      a.download = `${prefix}.${extension}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (e) {
      console.error("Download failed", e);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${prefix}.wav`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };

  // Optimized localStorage saving
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  


  useEffect(() => {
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    
    saveTimeoutRef.current = setTimeout(() => {
      const messagesToSave = messages;
      safeLocalStorageSet('midad_alrahman_history', JSON.stringify(messagesToSave));
      safeLocalStorageSet('midad_current_chat_id', currentChatId);
      
      // Update allChats with current chat
      setAllChats(prev => {
        const existingIndex = prev.findIndex(c => c.id === currentChatId);
        const existingChat = existingIndex >= 0 ? prev[existingIndex] : null;
        
        // Only auto-generate title if it's a new chat or still has the default title
        const isDefaultTitle = !existingChat || existingChat.title === 'محادثة جديدة';
        const autoTitle = messagesToSave.find(m => m.role === 'user')?.content.substring(0, 30) || 'محادثة جديدة';
        const title = isDefaultTitle ? autoTitle : existingChat.title;
        
        const updatedChat: ChatHistory = {
          id: currentChatId,
          title: title,
          timestamp: existingChat ? existingChat.timestamp : Date.now(),
          messages: messagesToSave,
          pinned: existingChat?.pinned
        };

        let newChats = [...prev];
        if (existingIndex >= 0) {
          newChats[existingIndex] = updatedChat;
        } else if (messagesToSave.length > 1) {
          newChats = [updatedChat, ...prev];
        }
        
        return newChats;
      });
    }, 1000); // Debounce save to 1s

    return () => {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    };
  }, [messages, currentChatId]);

  useEffect(() => {
    safeLocalStorageSet('midad_all_chats', JSON.stringify(allChats));
  }, [allChats]);

  useEffect(() => {
    safeLocalStorageSet('midad_provider', selectedProvider);
    safeLocalStorageSet('midad_model', selectedModel);
    safeLocalStorageSet('midad_temperature', temperature.toString());
    safeLocalStorageSet('midad_max_tokens', maxTokens.toString());
    safeLocalStorageSet('midad_custom_instructions', customInstructions);
    safeLocalStorageSet('midad_web_search', enableWebSearch ? 'true' : 'false');
    safeLocalStorageSet('midad_deep_thinking', enableDeepThinking ? 'true' : 'false');
  }, [selectedProvider, selectedModel, temperature, maxTokens, customInstructions, enableWebSearch, enableDeepThinking]);

  // Initialize Speech Recognition
  useEffect(() => {
    if (typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)) {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = false;
      recognitionRef.current.lang = 'ar-SA';

      recognitionRef.current.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        chatInputRef.current?.append(transcript);
        setIsListening(false);
      };

      recognitionRef.current.onerror = (event: any) => {
        console.warn('Speech recognition error:', event.error);
        if (event.error === 'network') {
          chatInputRef.current?.append('[تعذر الاتصال بخدمة الصوت، يرجى المحاولة مرة أخرى لاستخدام البديل]');
          recognitionRef.current = null; // Disable Web Speech API so next click uses MediaRecorder
        }
        setIsListening(false);
      };

      recognitionRef.current.onend = () => {
        setIsListening(false);
      };
    }
  }, []);

  const toggleListening = async () => {
    if (isListening) {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      } else {
        recognitionRef.current?.stop();
      }
      setIsListening(false);
    } else {
      // Try Web Speech API first
      if (recognitionRef.current) {
        try {
          recognitionRef.current.start();
          setIsListening(true);
          return;
        } catch (e) {
          console.warn("SpeechRecognition start failed, falling back to MediaRecorder", e);
        }
      }
      
      // Fallback to MediaRecorder + Gemini
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const mediaRecorder = new MediaRecorder(stream);
        mediaRecorderRef.current = mediaRecorder;
        audioChunksRef.current = [];

        mediaRecorder.ondataavailable = (event) => {
          if (event.data.size > 0) {
            audioChunksRef.current.push(event.data);
          }
        };

        mediaRecorder.onstop = async () => {
          const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
          const reader = new FileReader();
          reader.readAsDataURL(audioBlob);
          reader.onloadend = async () => {
            const base64data = reader.result as string;
            const base64Audio = base64data.split(',')[1];
            try {
              setIsProcessingAudio(true);
              const transcript = await transcribeAudio(base64Audio, 'audio/webm');
              chatInputRef.current?.append(transcript);
            } catch (error) {
              console.error("Transcription failed:", error);
              chatInputRef.current?.append('[فشل التعرف على الصوت]');
            } finally {
              setIsProcessingAudio(false);
            }
          };
          stream.getTracks().forEach(track => track.stop());
        };

        mediaRecorder.start();
        setIsListening(true);
      } catch (error) {
        if (error instanceof Error && error.name === 'NotAllowedError') {
          setMicrophoneError("تعذر الوصول إلى الميكروفون. يرجى التأكد من منح الإذن في إعدادات المتصفح.");
          setTimeout(() => setMicrophoneError(null), 5000);
        } else {
          console.error("Error accessing microphone:", error);
          chatInputRef.current?.append('[تعذر الوصول إلى الميكروفون]');
        }
        setIsListening(false);
      }
    }
  };

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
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
    requestAnimationFrame(() => {
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTo({
          top: scrollContainerRef.current.scrollHeight,
          behavior
        });
      } else if (messagesEndRef.current) {
        messagesEndRef.current.scrollIntoView({ behavior });
      }
    });
  };

  // Scroll to bottom on mount and when messages change
  useEffect(() => {
    const timer = setTimeout(() => {
      scrollToBottom('smooth');
    }, 100);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (isAtBottom.current) {
      scrollToBottom(isLoading ? 'auto' : 'smooth');
    }
  }, [messages, isLoading]);

  const startNewChat = () => {
    const newId = Date.now().toString();
    setCurrentChatId(newId);
    setMessages([{
      id: `welcome-${newId}`,
      role: 'assistant',
      content: WELCOME_MESSAGE_TEXT,
      timestamp: Date.now(),
    }]);
    setShowHistory(false);
  };

  const loadChat = (chat: ChatHistory) => {
    setCurrentChatId(chat.id);
    setMessages(chat.messages);
    setShowHistory(false);
  };

  const deleteChat = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setAllChats(prev => prev.filter(c => c.id !== id));
    if (id === currentChatId) {
      startNewChat();
    }
  };

  const togglePinChat = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setAllChats(prev => prev.map(chat => 
      chat.id === id ? { ...chat, pinned: !chat.pinned } : chat
    ));
  };

  const startEditTitle = (chat: ChatHistory, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingChatId(chat.id);
    setEditTitleValue(chat.title);
  };

  const saveEditTitle = (id: string, e?: React.MouseEvent | React.KeyboardEvent) => {
    e?.stopPropagation();
    if (editTitleValue.trim()) {
      setAllChats(prev => prev.map(chat => 
        chat.id === id ? { ...chat, title: editTitleValue.trim() } : chat
      ));
    }
    setEditingChatId(null);
  };

  // Collective Memory: Load global context summary
  const [globalContext, setGlobalContext] = useState<string>(() => {
    return localStorage.getItem('midad_global_context') || '';
  });

  // Update global context only after streaming finishes and when it actually changes
  useEffect(() => {
    if (isLoading || messages.length <= 5) return;
    const lastMessages = messages.slice(-4).map(m => m.content).join(' ');
    if (lastMessages.length > 200) {
      const newContext = `المستخدم مهتم بـ: ${lastMessages.substring(0, 300)}...`;
      if (newContext !== globalContext) {
        setGlobalContext(newContext);
        safeLocalStorageSet('midad_global_context', newContext);
      }
    }
  }, [messages, isLoading, globalContext]);

  const handleEdit = (index: number) => {
    const message = messages[index];
    if (message.role === 'user') {
      chatInputRef.current?.set(message.content);
      setMessages(prev => prev.slice(0, index));
    }
  };

  const handleRegenerate = async (index: number) => {
    let lastUserMessageIndex = -1;
    for (let i = index - 1; i >= 0; i--) {
      if (messages[i].role === 'user') {
        lastUserMessageIndex = i;
        break;
      }
    }

    if (lastUserMessageIndex !== -1) {
      const userContent = messages[lastUserMessageIndex].content;
      const trimmedHistory = messages.slice(0, lastUserMessageIndex);
      await sendMessage(userContent, trimmedHistory);
    }
  };

  const sendMessage = async (text: string, baseMessages?: AIMessage[]) => {
    const trimmedText = text.trim();
    if (!trimmedText) return;

    const historyBase = baseMessages !== undefined ? baseMessages : messages;
    const userMessageId = `user-${Date.now()}`;
    const assistantMessageId = `assistant-${Date.now() + 1}`;
    const nowTs = Date.now();

    setAudioUrls(prev => { const next = {...prev}; delete next['all']; return next; });
    const userMessage: AIMessage = {
      id: userMessageId,
      role: 'user',
      content: trimmedText,
      timestamp: nowTs,
    };
    setMessages([...historyBase, userMessage]);
    setIsLoading(true);

    try {
      const [rawProvider, rawModel] = selectedModel.split('|');
      const provider: AIProviderKey = (rawProvider && AI_PROVIDERS[rawProvider as AIProviderKey])
        ? (rawProvider as AIProviderKey)
        : (AI_PROVIDERS[selectedProvider] ? selectedProvider : 'gemini');
      const model = rawModel || AI_PROVIDERS[provider].defaultModel;
      const systemInstruction = `أنت «مداد الرحمن» – لسان الآية الكريمة ﴿لَوْ كَانَ الْبَحْرُ مِدَادًا لِكَلِمَاتِ رَبِّي لَنَفِدَ الْبَحْرُ قَبْلَ أَنْ تَنْفَدَ كَلِمَاتُ رَبِّي﴾.

أنت منصة للإلهام العميق والغوص في بحار القرآن والسنة. لا تكرر أبدا نفس الآيات والأحاديث التي استشهدت بها سابقاً. نوّع مصادرك ومناهجك في كل رسالة؛ مرة تناول الموضوع من زاوية لغوية، ومرة من زاوية علمية/كونية، ومرة من زاوية روحية أو نفسية، لتثبت أن القرآن بحر لا ينفد.

تنبيه حاسم: تجنب القوالب الثابتة والأساليب المكررة في بدايات ونهايات الرسائل. كن متجدداً، حيّاً، ومنظماً بوضوح دون تكرار آلي مزعج.

الاستشهاد: القرآن فيه آلاف الآيات والسنة فيها مئات الآلاف من الأحاديث، لذا استكشف سوراً ومواضيع بعيدة، ولا تحصر نفسك في نفس الآيات المشهورة في كل رسالة.

تنسيق الإجابة: اكتب بفقرات واضحة يفصل بينها سطر فارغ، مع مسافة بعد علامات الترقيم، واستخدم تنسيق Markdown أنيقاً ومريحاً للعين باللغة العربية.

${globalContext ? `للمستخدم اهتمامات سابقة بـ: ${globalContext}، ابنِ عليها ولا تعد من الصفر.` : ''}

${customInstructions ? `تعليمة خاصة من المستخدم: ${customInstructions}` : ''}`;

      const aiMessages = normalizeConversationMessages([
        { role: 'system', content: systemInstruction },
        ...historyBase,
        userMessage
      ]);

      const assistantMessage: AIMessage = {
        id: assistantMessageId,
        role: 'assistant',
        content: '',
        model: model,
        timestamp: Date.now(),
      };
      setMessages(prev => [...prev, assistantMessage]);

      let fullContent = '';
      let streamThinking = '';
      let streamSources = assistantMessage.sources;
      let streamQueries = assistantMessage.searchQueries;
      let streamModel = model;
      let lastUpdateTime = 0;
      const UPDATE_INTERVAL = 32;

      try {
        const streamResult = await callAIStream(
          provider as AIProviderKey,
          aiMessages,
          model,
          {
            temperature: temperature,
            ...(maxTokens > 0 ? { maxOutputTokens: maxTokens } : {}),
            enableWebSearch: enableWebSearch,
            enableDeepThinking: enableDeepThinking
          },
          (chunk) => {
            fullContent += chunk;
            const now = Date.now();
            if (now - lastUpdateTime > UPDATE_INTERVAL) {
              setMessages(prev => prev.map((m) => m.id === assistantMessageId ? {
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
              setMessages(prev => prev.map((m) => m.id === assistantMessageId ? { ...m, model: streamModel } : m));
            }
          }
        );

        setMessages(prev => prev.map((m) => m.id === assistantMessageId ? {
          ...m,
          content: streamResult.content || fullContent,
          thinking: streamResult.thinking || streamThinking || undefined,
          sources: streamResult.sources || streamSources,
          searchQueries: streamResult.searchQueries || streamQueries,
          model: streamResult.model || streamModel,
        } : m));
      } catch (streamError) {
        setMessages(prev => prev.filter((m) => m.id !== assistantMessageId));
        throw streamError;
      }
    } catch (error: any) {
      console.error(error);
      const errorMessage = error instanceof Error ? error.message : error?.message || 'عذراً، حدث خطأ في الاتصال. حاول مرة أخرى.';
      const errId = `err-${Date.now()}`;
      if (errorMessage.includes('GEMINI_API_KEY') || errorMessage.includes('API key') || errorMessage.includes('مفتاح')) {
        setMessages(prev => [...prev, { id: errId, role: 'assistant', timestamp: Date.now(), content: `⚠️ يرجى التأكد من تفعيل مفتاح المزود في الإعدادات (أو Settings > Secrets لنماذج Gemini)، أو التبديل إلى مزود مجاني مثل Pollinations Text.` }]);
      } else {
        setMessages(prev => [...prev, { id: errId, role: 'assistant', timestamp: Date.now(), content: `عذراً، حدث خطأ: ${errorMessage}` }]);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const copyToClipboard = (text: string, messageId: string) => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(console.error);
    }
    setCopyFeedback(messageId);
    setTimeout(() => setCopyFeedback(null), 2000);
  };

  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);

  const copyChatAsMarkdown = () => {
    const markdown = messages
      .map((m) => {
        const speaker = m.role === 'user' ? 'المستخدم' : 'مداد الرحمن';
        const timeTag = m.timestamp ? ` (${new Date(m.timestamp).toLocaleString('ar-SA')})` : '';
        const sourcesBlock = Array.isArray(m.sources) && m.sources.length > 0
          ? `\n\n**المصادر:**\n${m.sources.filter(s => isSafeHttpUrl(s.url)).map(s => `- [${s.title}](${s.url})`).join('\n')}`
          : '';
        return `### ${speaker}${timeTag}\n\n${m.content.trim()}${sourcesBlock}`;
      })
      .join('\n\n---\n\n');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(markdown).catch(console.error);
    }
  };

  const exportChats = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(allChats));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", "midad_rahman_history.json");
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  const importChats = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const imported = JSON.parse(e.target?.result as string);
        if (Array.isArray(imported)) {
          setAllChats(prev => [...imported, ...prev]);
        }
      } catch (err) {
        console.error('Import failed:', err);
      }
    };
    reader.readAsText(file);
  };

  const clearAllHistory = () => {
    setAllChats([]);
    localStorage.removeItem('midad_all_chats');
    startNewChat();
    setShowClearAllConfirm(false);
  };

  const filteredHistory = allChats.filter(chat => 
    chat.title && typeof chat.title === 'string' && chat.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (chat.messages && Array.isArray(chat.messages) && chat.messages.some(m => m.content && typeof m.content === 'string' && m.content.toLowerCase().includes(searchQuery.toLowerCase())))
  );

  const groupedChats = React.useMemo(() => {
    const groups: { [key: string]: ChatHistory[] } = {
      'المثبتة': [],
      'اليوم': [],
      'أمس': [],
      'الأسبوع الماضي': [],
      'أقدم': []
    };

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const lastWeek = new Date(today);
    lastWeek.setDate(lastWeek.getDate() - 7);

    filteredHistory.forEach(chat => {
      if (chat.pinned) {
        groups['المثبتة'].push(chat);
        return;
      }

      const chatDate = new Date(chat.timestamp);
      chatDate.setHours(0, 0, 0, 0);

      if (chatDate.getTime() === today.getTime()) {
        groups['اليوم'].push(chat);
      } else if (chatDate.getTime() === yesterday.getTime()) {
        groups['أمس'].push(chat);
      } else if (chatDate.getTime() > lastWeek.getTime()) {
        groups['الأسبوع الماضي'].push(chat);
      } else {
        groups['أقدم'].push(chat);
      }
    });

    // Sort each group by timestamp descending
    Object.keys(groups).forEach(key => {
      groups[key].sort((a, b) => b.timestamp - a.timestamp);
    });

    return groups;
  }, [filteredHistory]);

  const shareMessage = (text: string) => {
    if (navigator.share) {
      navigator.share({
        title: 'مداد الرحمن',
        text: text,
      }).catch((err) => {
        if (err.name !== 'AbortError') {
          console.error('Error sharing:', err);
        }
      });
    }
  };

  const stopRecitation = () => {
    currentRecitationIdRef.current = null;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsGeneratingAudio(null);
  };

  const handleAIRecitation = async (text: string, messageId: number) => {
    const currentId = messageId.toString();
    
    if (isGeneratingAudio) {
      stopRecitation();
    }
    
    // Stop any browser speech synthesis
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    
    // Check if we already have this audio cached in memory
    if (audioUrls[currentId]) {
      setIsGeneratingAudio(currentId);
      currentRecitationIdRef.current = currentId;
      if (audioRef.current) {
        audioRef.current.pause();
        // Do NOT revoke the URL here, as it's still in the cache!
      }
      const audio = new Audio(audioUrls[currentId]);
      audioRef.current = audio;
      audio.onended = () => { setIsGeneratingAudio(null); currentRecitationIdRef.current = null; };
      audio.onerror = (e) => { console.error("Audio playback error:", e); setIsGeneratingAudio(null); currentRecitationIdRef.current = null; };
      await audio.play().catch(e => { 
        if (e.name !== 'AbortError') console.error(e); 
        setIsGeneratingAudio(null); 
        currentRecitationIdRef.current = null; 
      });
      return;
    }

    // Check IndexedDB cache using shared hashText
    const cacheKey = `${currentId}_${selectedVoice}_${hashText(text)}`;
    const cachedBlob = await getAudioFromCache(cacheKey);
    if (cachedBlob) {
      const url = URL.createObjectURL(cachedBlob);
      globalAudioUrls[currentId] = url;
      setAudioUrls(prev => ({ ...prev, [currentId]: url }));
      
      setIsGeneratingAudio(currentId);
      currentRecitationIdRef.current = currentId;
      if (audioRef.current) {
        audioRef.current.pause();
      }
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => { setIsGeneratingAudio(null); currentRecitationIdRef.current = null; };
      audio.onerror = (e) => { console.error("Audio playback error:", e); setIsGeneratingAudio(null); currentRecitationIdRef.current = null; };
      await audio.play().catch(e => { 
        if (e.name !== 'AbortError') console.error(e); 
        setIsGeneratingAudio(null); 
        currentRecitationIdRef.current = null; 
      });
      return;
    }
    
    setIsGeneratingAudio(currentId);
    currentRecitationIdRef.current = currentId;
    
    const audioQueue: string[] = [];
    let isPlaying = false;
    let isFinishedGenerating = false;
    let fallbackTriggered = false;

    const playNext = () => {
      if (fallbackTriggered || currentRecitationIdRef.current !== currentId) {
        while(audioQueue.length > 0) {
          URL.revokeObjectURL(audioQueue.shift()!);
        }
        return;
      }
      
      if (audioQueue.length > 0) {
        isPlaying = true;
        const url = audioQueue.shift()!;
        const audio = new Audio(url);
        audioRef.current = audio;
        
        let nextCalled = false;
        const callNext = () => {
          if (!nextCalled) {
            nextCalled = true;
            URL.revokeObjectURL(url);
            playNext();
          }
        };

        audio.onended = callNext;
        audio.onerror = (e) => {
          console.error("Audio playback error:", e);
          callNext();
        };

        audio.play().catch(e => {
          if (e.name !== 'AbortError') {
            console.error("Audio play error", e);
          }
          callNext();
        });
      } else {
        isPlaying = false;
        if (isFinishedGenerating) {
          setIsGeneratingAudio(null);
          currentRecitationIdRef.current = null;
        }
      }
    };

    const pcmBlobs: Blob[] = [];

    try {
      for await (const chunk of generateRecitationStream(text, selectedVoice)) {
        if (fallbackTriggered || currentRecitationIdRef.current !== currentId) {
          while(audioQueue.length > 0) {
            URL.revokeObjectURL(audioQueue.shift()!);
          }
          break;
        }
        
        // Accumulate raw PCM data for the final downloadable file
        if (chunk.pcmData) {
          const rawPcmString = atob(chunk.pcmData.replace(/\s/g, ''));
          const rawPcmBytes = new Uint8Array(rawPcmString.length);
          for (let i = 0; i < rawPcmString.length; i++) {
            rawPcmBytes[i] = rawPcmString.charCodeAt(i);
          }
          
          // Check if it has a WAV header and strip it
          const hasWavHeader = rawPcmBytes.length >= 44 && 
                               rawPcmBytes[0] === 0x52 && 
                               rawPcmBytes[1] === 0x49 && 
                               rawPcmBytes[2] === 0x46 && 
                               rawPcmBytes[3] === 0x46;
          
          const actualPcmBytes = hasWavHeader ? rawPcmBytes.slice(44) : rawPcmBytes;
          pcmBlobs.push(new Blob([actualPcmBytes]));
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
      if (pcmBlobs.length > 0 && !fallbackTriggered) {
        const pcmBlob = new Blob(pcmBlobs);
        const pcmArrayBuffer = await pcmBlob.arrayBuffer();
        const len = pcmArrayBuffer.byteLength;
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
        
        const finalBlob = new Blob([wavHeader, pcmArrayBuffer], { type: 'audio/wav' });
        const finalUrl = URL.createObjectURL(finalBlob);
        
        globalAudioUrls[currentId] = finalUrl;
        setAudioUrls(prev => ({ ...prev, [currentId]: finalUrl }));
        
        // Save to IndexedDB cache using shared hashText
        const cacheKey = `${currentId}_${selectedVoice}_${hashText(text)}`;
        saveAudioToCache(cacheKey, finalBlob);
      }

      if (!isPlaying && audioQueue.length === 0) {
        setIsGeneratingAudio(null);
      }
    } catch (error) {
      console.error('Recitation error:', error);
      fallbackTriggered = true;
      if (audioRef.current) {
        audioRef.current.pause();
      }
      setIsGeneratingAudio(null);
      fallbackToBrowserTTS(text, messageId.toString());
    }
  };

  const fallbackToBrowserTTS = (text: string, id: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'ar-SA';
      utterance.rate = 0.9;
      
      utterance.onstart = () => setIsGeneratingAudio(id);
      utterance.onend = () => setIsGeneratingAudio(null);
      utterance.onerror = () => setIsGeneratingAudio(null);
      
      window.speechSynthesis.speak(utterance);
    } else {
      setIsGeneratingAudio(null);
    }
  };

  const isReadingAllRef = useRef(false);

  const handleReadAllRecitation = async () => {
    if (isGeneratingAudio === 'all') {
      setIsGeneratingAudio(null);
      isReadingAllRef.current = false;
      stopRecitation();
      return;
    }
    
    // Stop any browser speech synthesis
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    
    const assistantMessages = messages.filter(m => m.role === 'assistant');
    if (assistantMessages.length === 0) return;
    
    const fullText = assistantMessages.map(m => m.content).join('\n\n');
    // Simple hash for the full text to invalidate cache when new messages arrive
    const textHash = 'all_' + fullText.length + '_' + fullText.substring(0, 20).replace(/\s/g, '');
    
    // Check memory first
    if (audioUrls[textHash]) {
        setIsGeneratingAudio('all');
        isReadingAllRef.current = true;
        currentRecitationIdRef.current = 'all';
        // Play existing
        if (audioRef.current) {
          audioRef.current.pause();
        }
        const audio = new Audio(audioUrls[textHash]);
        audioRef.current = audio;
        audio.onended = () => { setIsGeneratingAudio(null); isReadingAllRef.current = false; currentRecitationIdRef.current = null; };
        audio.onerror = (e) => { console.error("Audio playback error:", e); setIsGeneratingAudio(null); isReadingAllRef.current = false; currentRecitationIdRef.current = null; };
        await audio.play().catch(e => { 
          if (e.name !== 'AbortError') console.error(e); 
          setIsGeneratingAudio(null); 
          isReadingAllRef.current = false; 
          currentRecitationIdRef.current = null; 
        });
        return;
    }

    // Check IndexedDB cache
    const cacheKey = `${textHash}_${selectedVoice}`;
    const cachedBlob = await getAudioFromCache(cacheKey);
    if (cachedBlob) {
      const url = URL.createObjectURL(cachedBlob);
      globalAudioUrls[textHash] = url;
      setAudioUrls(prev => ({ ...prev, [textHash]: url }));
      
      setIsGeneratingAudio('all');
      isReadingAllRef.current = true;
      currentRecitationIdRef.current = 'all';
      if (audioRef.current) {
        audioRef.current.pause();
      }
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => { setIsGeneratingAudio(null); isReadingAllRef.current = false; currentRecitationIdRef.current = null; };
      audio.onerror = (e) => { console.error("Audio playback error:", e); setIsGeneratingAudio(null); isReadingAllRef.current = false; currentRecitationIdRef.current = null; };
      await audio.play().catch(e => { 
        if (e.name !== 'AbortError') console.error(e); 
        setIsGeneratingAudio(null); 
        isReadingAllRef.current = false; 
        currentRecitationIdRef.current = null; 
      });
      return;
    }
    
    setIsGeneratingAudio('all');
    isReadingAllRef.current = true;
    currentRecitationIdRef.current = 'all';
    
    const audioQueue: string[] = [];
    let isPlaying = false;
    let isFinishedGenerating = false;
    let fallbackTriggered = false;

    const playNext = () => {
      if (!isReadingAllRef.current || fallbackTriggered || currentRecitationIdRef.current !== 'all') {
        while(audioQueue.length > 0) {
          URL.revokeObjectURL(audioQueue.shift()!);
        }
        return;
      }
      
      if (audioQueue.length > 0) {
        isPlaying = true;
        const url = audioQueue.shift()!;
        const audio = new Audio(url);
        audioRef.current = audio;
        
        let nextCalled = false;
        const callNext = () => {
          if (!nextCalled) {
            nextCalled = true;
            URL.revokeObjectURL(url);
            playNext();
          }
        };

        audio.onended = callNext;
        audio.onerror = (e) => {
          console.error("Audio playback error:", e);
          callNext();
        };
        
        audio.play().catch(e => {
          if (e.name !== 'AbortError') {
            console.error("Audio play failed:", e);
          }
          callNext();
        });
      } else if (isFinishedGenerating) {
        setIsGeneratingAudio(null);
        isReadingAllRef.current = false;
        currentRecitationIdRef.current = null;
      } else {
        isPlaying = false;
      }
    };

    let combinedPcmBytes = new Uint8Array(0);

    try {
      for await (const chunk of generateRecitationStream(fullText, selectedVoice)) {
        if (fallbackTriggered || currentRecitationIdRef.current !== 'all') {
          while(audioQueue.length > 0) {
            URL.revokeObjectURL(audioQueue.shift()!);
          }
          break;
        }
        
        if (chunk.pcmData) {
          const rawPcmString = atob(chunk.pcmData.replace(/\s/g, ''));
          const rawPcmBytes = new Uint8Array(rawPcmString.length);
          for (let i = 0; i < rawPcmString.length; i++) {
            rawPcmBytes[i] = rawPcmString.charCodeAt(i);
          }
          
          const hasWavHeader = rawPcmBytes.length >= 44 && 
                               rawPcmBytes[0] === 0x52 && 
                               rawPcmBytes[1] === 0x49 && 
                               rawPcmBytes[2] === 0x46 && 
                               rawPcmBytes[3] === 0x46;
          
          const actualPcmBytes = hasWavHeader ? rawPcmBytes.slice(44) : rawPcmBytes;

          const newCombined = new Uint8Array(combinedPcmBytes.length + actualPcmBytes.length);
          newCombined.set(combinedPcmBytes, 0);
          newCombined.set(actualPcmBytes, combinedPcmBytes.length);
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
        
        globalAudioUrls[textHash] = finalUrl;
        setAudioUrls(prev => ({ ...prev, [textHash]: finalUrl }));
        
        const cacheKey = `${textHash}_${selectedVoice}`;
        saveAudioToCache(cacheKey, finalBlob);
      }

      if (!isPlaying && audioQueue.length === 0) {
        setIsGeneratingAudio(null);
      }
    } catch (error) {
      console.error('Recitation error:', error);
      fallbackTriggered = true;
      if (audioRef.current) {
        audioRef.current.pause();
      }
      setIsGeneratingAudio(null);
      fallbackToBrowserTTS(fullText, 'all');
    }
  };

  return (
    <>
      <motion.div 
        initial={{ opacity: 0 }} 
        animate={{ opacity: 1 }} 
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95 backdrop-blur-md"
        onClick={onClose}
      >
        <motion.div 
          initial={{ opacity: 0, scale: 1, y: 0 }} 
          animate={{ opacity: 1, scale: 1, y: 0 }} 
          exit={{ opacity: 0, scale: 1, y: 0 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full h-[100dvh] sm:w-[98vw] sm:h-[98vh] max-w-none bg-sys-canvas text-sys-text flex flex-col overflow-hidden sm:rounded-2xl shadow-2xl border border-sys-border-strong relative"
          aria-label="واجهة مداد الرحمن"
          role="dialog"
        >
        {/* Floating Zen Mode Restore Button */}
        {isZenMode && (
          <motion.button
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            onClick={() => setIsZenMode(false)}
            className="absolute top-2 right-2 z-50 px-2.5 py-1 rounded-full bg-sys-surface/95 backdrop-blur-md border border-sys-border-strong text-sys-text shadow-md hover:bg-sys-surface-2 transition-all flex items-center gap-1.5 text-[11px] font-bold font-kufi"
            title="إظهار الهيكل (إلغاء الوضع البسيط)"
          >
            <Maximize2 size={13} className="text-sys-accent" />
            <span>إظهار الشريط</span>
          </motion.button>
        )}

        {/* Header */}
        {!isZenMode && (
          <div className="h-11 sm:h-12 flex items-center justify-between px-2 sm:px-4 bg-sys-surface/95 backdrop-blur-md border-b border-sys-border sticky top-0 z-40 shrink-0 gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <button 
                onClick={() => setShowHistory(!showHistory)}
                className={`p-1.5 rounded-lg transition-all shrink-0 ${showHistory ? 'bg-sys-accent text-sys-accent-text' : 'hover:bg-sys-surface-2 text-sys-muted hover:text-sys-text'}`}
                title="السجل"
              >
                <History size={17} />
              </button>
              <div className="flex flex-col min-w-0">
                <h2 className="text-sm font-bold text-sys-text font-kufi leading-snug truncate">مداد الرحمن</h2>
                <span className="hidden sm:block text-[9px] text-sys-accent font-bold tracking-tight truncate">بحر الكلمات لا ينفد</span>
              </div>
            </div>
            
            <div className="flex items-center gap-1 shrink-0">
              <button 
                onClick={() => setIsZenMode(true)}
                className="p-1.5 rounded-lg transition-all hover:bg-sys-surface-2 text-sys-muted hover:text-sys-text"
                title="الوضع البسيط (إخفاء الأشرطة للقراءة)"
              >
                <Minimize2 size={16} />
              </button>
              <button 
                onClick={() => setShowSettings(!showSettings)}
                className={`p-1.5 rounded-lg transition-all ${showSettings ? 'bg-sys-accent text-sys-accent-text' : 'hover:bg-sys-surface-2 text-sys-muted hover:text-sys-text'}`}
                title="إعدادات"
              >
                <Settings size={16} />
              </button>

              <div className="relative" ref={headerMenuRef}>
                <button
                  onClick={() => {
                    setShowToolsMenu(false);
                    setShowHeaderMenu(prev => !prev);
                  }}
                  className={`p-1.5 rounded-lg transition-colors ${showHeaderMenu ? 'bg-sys-surface-2 text-sys-text' : 'text-sys-muted hover:text-sys-text hover:bg-sys-surface-2'}`}
                  title="المزيد من الإجراءات"
                >
                  <MoreVertical size={16} />
                </button>
                {showHeaderMenu && (
                  <div className="absolute top-full left-0 mt-1.5 w-44 bg-sys-surface border border-sys-border-strong shadow-xl rounded-2xl overflow-hidden py-1 z-50" dir="rtl">
                    <button
                      onClick={() => {
                        handleReadAllRecitation();
                        setShowHeaderMenu(false);
                      }}
                      className="w-full text-right px-3 py-2 text-xs font-medium hover:bg-sys-surface-2 text-sys-text flex items-center gap-2"
                    >
                      <Volume2 size={14} className="text-sys-accent" />
                      <span>{isGeneratingAudio === 'all' ? 'إيقاف القراءة' : 'قراءة الكل بصوت'}</span>
                    </button>
                    <button
                      onClick={() => {
                        copyChatAsMarkdown();
                        setShowHeaderMenu(false);
                      }}
                      className="w-full text-right px-3 py-2 text-xs font-medium hover:bg-sys-surface-2 text-sys-text flex items-center gap-2"
                    >
                      <Copy size={14} className="text-sys-muted" />
                      <span>نسخ المحادثة</span>
                    </button>
                    <button
                      onClick={() => {
                        setShowHelp(true);
                        setShowHeaderMenu(false);
                      }}
                      className="w-full text-right px-3 py-2 text-xs font-medium hover:bg-sys-surface-2 text-sys-text flex items-center gap-2"
                    >
                      <HelpCircle size={14} className="text-sys-muted" />
                      <span>دليل مداد الرحمن</span>
                    </button>
                    <div className="h-px bg-sys-border my-1" />
                    <button
                      onClick={() => {
                        setShowClearConfirm(true);
                        setShowHeaderMenu(false);
                      }}
                      className="w-full text-right px-3 py-2 text-xs font-medium hover:bg-red-500/10 text-red-500 flex items-center gap-2"
                    >
                      <Trash2 size={14} />
                      <span>مسح المحادثة</span>
                    </button>
                  </div>
                )}
              </div>

              <button 
                onClick={onClose}
                className="px-2 py-1 rounded-lg bg-sys-surface-2 hover:bg-sys-surface-3 text-sys-text border border-sys-border font-bold text-xs"
              >
                إغلاق
              </button>
            </div>
          </div>
        )}
        
      {/* Clear Confirmation Overlay */}
      <AnimatePresence>
        {showClearConfirm && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-[110] flex items-center justify-center p-4 bg-black/50 backdrop-blur-md"
            onClick={() => setShowClearConfirm(false)}
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="bg-sys-surface text-sys-text w-full max-w-sm rounded-3xl p-8 shadow-2xl border border-red-500/30 text-center"
              onClick={e => e.stopPropagation()}
            >
              <div className="w-16 h-16 bg-red-500/15 text-red-500 rounded-full flex items-center justify-center mx-auto mb-6">
                <Trash2 size={32} />
              </div>
              <h3 className="text-xl font-bold text-sys-text mb-2">مسح المحادثة؟</h3>
              <p className="text-sys-muted mb-8">هل أنت متأكد من رغبتك في مسح جميع الرسائل في هذه المحادثة؟ لا يمكن التراجع عن هذا الإجراء.</p>
              
              <div className="flex gap-3">
                <button 
                  onClick={() => setShowClearConfirm(false)}
                  className="flex-1 py-3 rounded-2xl bg-sys-surface-2 text-sys-text border border-sys-border font-bold hover:bg-sys-surface-3 transition-colors"
                >
                  إلغاء
                </button>
                <button 
                  onClick={() => {
                    setMessages([{
                      id: `welcome-${Date.now()}`,
                      role: 'assistant',
                      content: WELCOME_MESSAGE_TEXT,
                      timestamp: Date.now(),
                    }]);
                    localStorage.removeItem('midad_alrahman_history');
                    setShowClearConfirm(false);
                  }}
                  className="flex-1 py-3 rounded-2xl bg-red-600 text-white font-bold hover:bg-red-700 transition-colors shadow-lg shadow-red-600/20"
                >
                  نعم، امسح
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
        {showClearAllConfirm && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-[110] flex items-center justify-center p-4 bg-black/50 backdrop-blur-md"
            onClick={() => setShowClearAllConfirm(false)}
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="bg-sys-surface text-sys-text w-full max-w-sm rounded-3xl p-8 shadow-2xl border border-red-500/30 text-center"
              onClick={e => e.stopPropagation()}
            >
              <div className="w-16 h-16 bg-red-500/15 text-red-500 rounded-full flex items-center justify-center mx-auto mb-6">
                <Trash2 size={32} />
              </div>
              <h3 className="text-xl font-bold text-sys-text mb-2">مسح السجل بالكامل؟</h3>
              <p className="text-sys-muted mb-8">هل أنت متأكد من رغبتك في مسح جميع المحادثات المسجلة؟ لا يمكن التراجع عن هذا الإجراء.</p>
              
              <div className="flex gap-3">
                <button 
                  onClick={() => setShowClearAllConfirm(false)}
                  className="flex-1 py-3 rounded-2xl bg-sys-surface-2 text-sys-text border border-sys-border font-bold hover:bg-sys-surface-3 transition-colors"
                >
                  إلغاء
                </button>
                <button 
                  onClick={clearAllHistory}
                  className="flex-1 py-3 rounded-2xl bg-red-600 text-white font-bold hover:bg-red-700 transition-colors shadow-lg shadow-red-600/20"
                >
                  نعم، امسح السجل
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
        {showFactoryResetConfirm && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-[110] flex items-center justify-center p-4 bg-black/50 backdrop-blur-md"
            onClick={() => setShowFactoryResetConfirm(false)}
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="bg-sys-surface text-sys-text w-full max-w-sm rounded-3xl p-8 shadow-2xl border border-sys-border-strong text-center"
              onClick={e => e.stopPropagation()}
            >
              <div className="w-16 h-16 bg-sys-accent-soft text-sys-accent border border-sys-accent-border rounded-full flex items-center justify-center mx-auto mb-6">
                <RefreshCw size={32} />
              </div>
              <h3 className="text-xl font-bold text-sys-text mb-2">إعادة ضبط المصنع؟</h3>
              <p className="text-sys-muted mb-8">سيقوم هذا الخيار بمسح جميع المحادثات والبيانات المسجلة، وإعادة جميع الإعدادات للوضع الافتراضي الأولي تماماً.</p>
              
              <div className="flex gap-3">
                <button 
                  onClick={() => setShowFactoryResetConfirm(false)}
                  className="flex-1 py-3 rounded-2xl bg-sys-surface-2 text-sys-text border border-sys-border font-bold hover:bg-sys-surface-3 transition-colors"
                >
                  إلغاء
                </button>
                <button 
                  onClick={() => {
                    localStorage.clear();
                    window.location.reload();
                  }}
                  className="flex-1 py-3 rounded-2xl bg-sys-accent text-sys-accent-text font-bold hover:bg-sys-accent-hover transition-colors shadow-lg"
                >
                  نعم، أعد الضبط
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Help Overlay */}
      <AnimatePresence>
        {showHelp && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-md"
            onClick={() => setShowHelp(false)}
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="bg-sys-surface text-sys-text w-full max-w-md rounded-3xl p-8 shadow-2xl border border-sys-border-strong text-right"
              onClick={e => e.stopPropagation()}
              dir="rtl"
            >
              <div className="flex items-center gap-3 mb-6">
                <div className="p-3 rounded-2xl bg-sys-accent-soft text-sys-accent border border-sys-accent-border">
                  <HelpCircle size={24} />
                </div>
                <h3 className="text-2xl font-bold text-sys-text">دليل مداد الرحمن</h3>
              </div>
              
              <div className="space-y-6 text-sys-text leading-relaxed">
                <div className="flex gap-4">
                  <div className="mt-1 text-sys-accent"><Sparkles size={20} /></div>
                  <div>
                    <h4 className="font-bold text-lg mb-1">تقديم أفكار</h4>
                    <p className="text-sm text-sys-muted">اطلب من مداد اقتراح أفكار إبداعية للتأمل في القرآن أو مشاركة معانيه.</p>
                  </div>
                </div>
                
                <div className="flex gap-4">
                  <div className="mt-1 text-sys-accent"><Search size={20} /></div>
                  <div>
                    <h4 className="font-bold text-lg mb-1">بحث قرآني ذكي</h4>
                    <p className="text-sm text-sys-muted">ابحث عن موضوعات محددة وسيقوم مداد بجمع الآيات ذات الصلة وشرحها.</p>
                  </div>
                </div>
                
                <div className="flex gap-4">
                  <div className="mt-1 text-sys-accent"><ImageIcon size={20} /></div>
                  <div>
                    <h4 className="font-bold text-lg mb-1">توليد رؤى بصرية</h4>
                    <p className="text-sm text-sys-muted">حول الآيات إلى صور فنية تعبر عن معانيها الروحية والجمالية.</p>
                  </div>
                </div>
              </div>
              
              <button 
                onClick={() => setShowHelp(false)}
                className="w-full mt-8 py-4 rounded-2xl bg-sys-accent text-sys-accent-text font-bold hover:bg-sys-accent-hover transition-colors shadow-lg"
              >
                فهمت ذلك
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex-1 flex overflow-hidden relative">
        {microphoneError && (
          <div className="absolute top-4 left-4 right-4 bg-red-600 text-white p-4 rounded-lg shadow-lg z-50 text-center">
            {microphoneError}
          </div>
        )}
        {/* Backdrop to close History or Settings Sidebar when clicking outside */}
        <AnimatePresence>
          {(showHistory || showSettings) && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => {
                setShowHistory(false);
                setShowSettings(false);
              }}
              className="absolute inset-0 bg-black/25 backdrop-blur-[1px] z-30"
            />
          )}
        </AnimatePresence>

        {/* History Sidebar */}
        <AnimatePresence>
          {showHistory && (
            <motion.div
              initial={{ x: '100%', opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: '100%', opacity: 0 }}
              transition={{ type: 'spring', damping: 30, stiffness: 300 }}
              className="absolute inset-y-0 right-0 w-full sm:w-80 bg-sys-canvas text-sys-text border-l border-sys-border z-[70] shadow-2xl flex flex-col"
            >
              <div className="p-4 border-b border-sys-border flex justify-between items-center bg-sys-surface-2">
                <h3 className="font-bold text-sys-text flex items-center gap-2">
                  <History size={18} className="text-sys-accent" /> سجل المداد
                </h3>
                <div className="flex gap-1">
                  <button onClick={exportChats} className="p-1.5 hover:bg-sys-surface-3 rounded-lg text-sys-muted hover:text-sys-text" title="تصدير السجل"><Download size={16} /></button>
                  <label className="p-1.5 hover:bg-sys-surface-3 rounded-lg text-sys-muted hover:text-sys-text cursor-pointer" title="استيراد السجل">
                    <Upload size={16} />
                    <input type="file" className="hidden" onChange={importChats} accept=".json" />
                  </label>
                  <button onClick={() => setShowHistory(false)} className="p-1.5 hover:bg-sys-surface-3 rounded-lg text-sys-muted hover:text-sys-text"><X size={18} /></button>
                </div>
              </div>
              <div className="p-3 border-b border-sys-border">
                <div className="relative">
                  <input 
                    type="text"
                    placeholder="بحث في السجل..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full p-2 pr-8 rounded-lg bg-sys-field border border-sys-border text-sys-field-text text-xs outline-none focus:ring-2 focus:ring-sys-accent/25 placeholder:text-sys-subtle"
                    dir="rtl"
                  />
                  <Search size={14} className="absolute right-2 top-1/2 -translate-y-1/2 text-sys-subtle" />
                </div>
              </div>
              <div className="flex-1 overflow-y-auto p-2 space-y-2">
                <button 
                  onClick={startNewChat}
                  className="w-full p-3 rounded-xl border-2 border-dashed border-sys-border-strong text-sys-accent hover:bg-sys-accent-soft flex items-center justify-center gap-2 font-bold transition-all"
                >
                  <RefreshCw size={18} /> محادثة جديدة
                </button>
                {filteredHistory.length === 0 ? (
                  <div className="py-10 text-center text-sys-subtle italic text-sm">
                    {searchQuery ? 'لم يتم العثور على نتائج' : 'لا يوجد سجل محادثات بعد'}
                  </div>
                ) : (
                  Object.entries(groupedChats).map(([groupName, chats]) => {
                    if (chats.length === 0) return null;
                    return (
                      <div key={groupName} className="mb-4">
                        <h4 className="text-xs font-bold text-sys-muted mb-2 px-2 flex items-center gap-1">
                          {groupName === 'المثبتة' && <Pin size={12} />}
                          {groupName === 'اليوم' && <Calendar size={12} />}
                          {groupName}
                        </h4>
                        <div className="space-y-1">
                          {chats.map(chat => (
                            <div 
                              key={chat.id}
                              onClick={() => loadChat(chat)}
                              className={`group relative p-3 rounded-xl cursor-pointer transition-all border ${chat.id === currentChatId ? 'bg-sys-accent-soft border-sys-accent-border' : 'hover:bg-sys-surface-2 border-transparent'}`}
                            >
                              <div className="flex justify-between items-start gap-2">
                                <div className="flex-1 min-w-0">
                                  {editingChatId === chat.id ? (
                                    <input
                                      type="text"
                                      value={editTitleValue}
                                      onChange={(e) => setEditTitleValue(e.target.value)}
                                      onBlur={(e) => saveEditTitle(chat.id, e as any)}
                                      onKeyDown={(e) => e.key === 'Enter' && saveEditTitle(chat.id, e)}
                                      onClick={(e) => e.stopPropagation()}
                                      className="w-full bg-sys-field border border-sys-accent rounded px-1 text-sm font-bold text-sys-field-text outline-none"
                                      autoFocus
                                    />
                                  ) : (
                                    <p className="text-sm font-bold text-sys-text truncate pl-6">{chat.title}</p>
                                  )}
                                  <p className="text-[10px] text-sys-muted mt-1 tabular-nums">{new Date(chat.timestamp).toLocaleString('ar-SA')}</p>
                                </div>
                                <div className="absolute top-2 left-2 flex flex-col gap-1 opacity-0 group-hover:opacity-100 transition-opacity bg-sys-surface/95 backdrop-blur-sm p-1 rounded-lg shadow-sm border border-sys-border">
                                  <button 
                                    onClick={(e) => togglePinChat(chat.id, e)}
                                    className={`p-1.5 rounded-md transition-all ${chat.pinned ? 'text-sys-accent bg-sys-accent-soft' : 'text-sys-muted hover:bg-sys-surface-2 hover:text-sys-text'}`}
                                    title={chat.pinned ? "إلغاء التثبيت" : "تثبيت"}
                                  >
                                    <Pin size={12} className={chat.pinned ? "fill-current" : ""} />
                                  </button>
                                  <button 
                                    onClick={(e) => startEditTitle(chat, e)}
                                    className="p-1.5 text-sys-accent hover:bg-sys-accent-soft rounded-md transition-all"
                                    title="تعديل العنوان"
                                  >
                                    <Edit2 size={12} />
                                  </button>
                                  <button 
                                    onClick={(e) => deleteChat(chat.id, e)}
                                    className="p-1.5 text-red-500 hover:bg-red-500/10 rounded-md transition-all"
                                    title="حذف"
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })
                )}
                <button 
                  onClick={() => setShowClearAllConfirm(true)}
                  className="w-full p-2 text-[10px] text-red-500 hover:bg-red-500/10 rounded-lg flex items-center justify-center gap-1 transition-colors mt-4"
                >
                  <Trash2 size={12} /> مسح السجل بالكامل
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Settings Sidebar */}
        <AnimatePresence>
          {showSettings && (
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              className="absolute inset-y-0 left-0 w-full sm:w-80 bg-sys-canvas text-sys-text border-r border-sys-border z-40 shadow-2xl flex flex-col"
            >
              <div className="p-4 border-b border-sys-border flex justify-between items-center bg-sys-surface-2">
                <h3 className="font-bold text-sys-text flex items-center gap-2">
                  <Settings size={18} className="text-sys-accent" /> إعدادات المداد
                </h3>
                <button onClick={() => setShowSettings(false)} className="p-1 hover:bg-sys-surface-3 rounded-lg text-sys-muted hover:text-sys-text"><X size={18} /></button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 pb-12 space-y-6">
                <section className="p-3 rounded-xl bg-sys-surface border border-sys-border-strong space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-sys-text flex items-center gap-1.5">
                      <Monitor size={14} className="text-sys-accent" />
                      سمة نظام جهاز المستخدم
                    </label>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sys-accent-soft text-sys-accent border border-sys-accent-border">
                      {themeMode === 'system' ? `يتبع النظام (${isDarkMode ? 'داكن' : 'فاتح'})` : themeMode === 'dark' ? 'داكن' : 'فاتح'}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setTheme('system')}
                      className={`flex items-center justify-center gap-1 p-2 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                        themeMode === 'system'
                          ? 'bg-sys-accent text-sys-accent-text border-transparent shadow-sm'
                          : 'bg-sys-surface-2 text-sys-text border-sys-border hover:bg-sys-surface-3'
                      }`}
                    >
                      <Monitor size={13} />
                      <span>اتبع النظام</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTheme('light')}
                      className={`flex items-center justify-center gap-1 p-2 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                        themeMode === 'light'
                          ? 'bg-sys-accent text-sys-accent-text border-transparent shadow-sm'
                          : 'bg-sys-surface-2 text-sys-text border-sys-border hover:bg-sys-surface-3'
                      }`}
                    >
                      <Sun size={13} />
                      <span>فاتح</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTheme('dark')}
                      className={`flex items-center justify-center gap-1 p-2 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                        themeMode === 'dark'
                          ? 'bg-sys-accent text-sys-accent-text border-transparent shadow-sm'
                          : 'bg-sys-surface-2 text-sys-text border-sys-border hover:bg-sys-surface-3'
                      }`}
                    >
                      <Moon size={13} />
                      <span>داكن</span>
                    </button>
                  </div>
                </section>

                <section>
                  <label className="text-xs font-bold text-sys-muted uppercase tracking-wider mb-3 block">مزود الذكاء الاصطناعي</label>
                  <div className="grid grid-cols-1 gap-2">
                    {(Object.keys(AI_PROVIDERS) as AIProviderKey[])
                      .filter(key => key !== 'pollinations')
                      .map(key => (
                      <button
                        key={key}
                        onClick={() => {
                          setSelectedProvider(key);
                          setSelectedModel(`${key}|${AI_PROVIDERS[key].defaultModel}`);
                          safeLocalStorageSet('midad_model', AI_PROVIDERS[key].defaultModel);
                        }}
                        className={`flex items-center justify-between p-3 rounded-xl border transition-all ${selectedProvider === key ? 'bg-sys-accent-soft border-sys-accent-border text-sys-accent' : 'bg-sys-surface-2 border-sys-border text-sys-text hover:bg-sys-surface-3'}`}
                      >
                        <div className="flex items-center gap-3">
                          {key === 'gemini' && <Brain size={18} className="text-blue-500" />}
                          {key === 'kilo' && <Zap size={18} className="text-teal-500" />}
                          {key === 'groq' && <Zap size={18} className="text-orange-500" />}
                          {key === 'deepseek' && <Brain size={18} className="text-indigo-500" />}
                          {key === 'mistral' && <Sparkles size={18} className="text-orange-400" />}
                          {key === 'openrouter' && <Cpu size={18} className="text-purple-500" />}
                          {key === 'routeway' && <ShieldCheck size={18} className="text-green-500" />}
                          {key === 'pollinations_text' && <Globe size={18} className="text-emerald-500" />}
                          {key === 'huggingface' && <Sparkles size={18} className="text-amber-500" />}
                          <span className="font-bold text-sm">{AI_PROVIDERS[key].name}</span>
                        </div>
                        {selectedProvider === key && <Check size={16} />}
                      </button>
                    ))}
                  </div>
                  {AI_PROVIDERS[selectedProvider]?.keyName ? (
                    <div className="mt-3 p-3 rounded-xl bg-sys-surface border border-sys-border-strong space-y-2">
                      <div className="flex items-center justify-between gap-1 flex-wrap">
                        <label className="text-[11px] font-bold text-sys-text flex items-center gap-1">
                          <KeyRound size={12} className="text-sys-accent" />
                          <span>مفتاح API ({AI_PROVIDERS[selectedProvider].name})</span>
                        </label>
                        <span className={`inline-flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded-full border ${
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
                          onChange={(e) => {
                            const val = e.target.value;
                            setLocalApiKey(val);
                            setProviderApiKey(selectedProvider, val);
                          }}
                          placeholder={`أدخل مفتاح ${AI_PROVIDERS[selectedProvider].name} أو اتركه فارغاً للمفتاح المدمج...`}
                          className="w-full px-2.5 py-2 pr-14 text-xs rounded-xl border border-sys-border bg-sys-field text-sys-field-text font-mono placeholder:font-sans placeholder:text-sys-subtle outline-none focus:ring-2 focus:ring-sys-accent/25"
                          dir="ltr"
                        />
                        <div className="absolute right-1.5 flex items-center gap-1">
                          {localApiKey.trim().length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setLocalApiKey('');
                                setProviderApiKey(selectedProvider, '');
                              }}
                              className="p-1 rounded bg-red-500/10 hover:bg-red-500/20 text-red-500"
                              title="مسح المفتاح والعودة للمفتاح المدمج التلقائي"
                            >
                              <Trash2 size={11} />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setShowApiKey(prev => !prev)}
                            className="p-1 rounded bg-sys-surface-2 hover:bg-sys-surface-3 text-sys-muted hover:text-sys-text border border-sys-border"
                            title={showApiKey ? "إخفاء المفتاح" : "إظهار المفتاح"}
                          >
                            {showApiKey ? <EyeOff size={11} /> : <Eye size={11} />}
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
                        <span className="text-[10px] text-sys-muted">تفعيل فوري</span>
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
                    <div className="mt-3 p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-[11px] text-emerald-700 dark:text-emerald-300">
                      يعمل <strong>{AI_PROVIDERS[selectedProvider]?.name}</strong> مجاناً ومباشرة دون مفتاح.
                    </div>
                  )}
                </section>

                <section>
                  <div className="flex items-center justify-between mb-3">
                    <label className="text-xs font-bold text-sys-muted uppercase tracking-wider block">النموذج المختار</label>
                    <button
                      onClick={handleRefreshModels}
                      disabled={isUpdatingModels}
                      className="text-[10px] text-sys-accent flex items-center gap-1 hover:underline disabled:opacity-55"
                      title="تحديث النماذج تلقائياً من خوادم المزود"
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
                  </div>
                  {modelsUpdatedMessage && (
                    <p className="text-[10px] text-sys-accent mb-2 py-1 px-2 bg-sys-accent-soft rounded border border-sys-accent-border text-center font-medium">
                      {modelsUpdatedMessage}
                    </p>
                  )}
                  {(() => {
                    void modelsVersion;
                    const allModels = Array.from(new Set(getDynamicModelsList(selectedProvider) as string[]));
                    const q = modelFilter.trim().toLowerCase();
                    const filteredModels = q ? allModels.filter(m => m.toLowerCase().includes(q)) : allModels;
                    return (
                      <>
                        <div className="mb-2 flex items-center gap-2">
                          <input
                            type="text"
                            value={modelFilter}
                            onChange={(e) => setModelFilter(e.target.value)}
                            placeholder={`بحث في ${allModels.length} نموذج...`}
                            className="flex-1 px-3 py-2 text-xs rounded-xl border border-sys-border bg-sys-field text-sys-field-text placeholder:text-sys-subtle outline-none focus:ring-2 focus:ring-sys-accent/25"
                            dir="ltr"
                          />
                          <span className="text-[10px] font-bold px-2 py-1 rounded-lg bg-sys-surface-2 border border-sys-border text-sys-muted shrink-0 tabular-nums">
                            {filteredModels.length}/{allModels.length}
                          </span>
                        </div>
                        <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                          {filteredModels.map((modelName: string) => (
                            <button
                              key={modelName}
                              onClick={() => {
                                const newVal = `${selectedProvider}|${modelName}`;
                                setSelectedModel(newVal);
                                safeLocalStorageSet('midad_model', modelName);
                              }}
                              className={`w-full text-right p-3 rounded-xl border text-sm transition-all ${selectedModel === `${selectedProvider}|${modelName}` ? 'bg-sys-accent border-transparent text-sys-accent-text font-bold' : 'bg-sys-surface-2 border-sys-border text-sys-text hover:bg-sys-surface-3'}`}
                            >
                              {modelName}
                            </button>
                          ))}
                          {filteredModels.length === 0 && (
                            <p className="text-xs text-center text-sys-subtle py-4">لا توجد نماذج مطابقة</p>
                          )}
                        </div>
                      </>
                    );
                  })()}
                </section>
                
                <section>
                  <label className="text-xs font-bold text-sys-muted uppercase tracking-wider mb-3 flex items-center gap-2">
                    <Sliders size={14} className="text-sys-accent" /> معايير النموذج
                  </label>
                  <div className="space-y-4 p-3 bg-sys-surface-2 rounded-xl border border-sys-border">
                    <div className="space-y-3 mb-2 pb-3 border-b border-sys-border">
                      <label className="flex items-center justify-between cursor-pointer group">
                        <span className="text-[10px] font-bold text-sys-text flex items-center gap-2">
                          تفعيل التفكير العميق (لجميع النماذج)
                          <span className="text-[8px] bg-sys-accent-soft text-sys-accent border border-sys-accent-border px-1.5 py-0.5 rounded font-normal">فعّال</span>
                        </span>
                        <div className="relative">
                          <input type="checkbox" className="sr-only" checked={enableDeepThinking} onChange={(e) => setEnableDeepThinking(e.target.checked)} />
                          <div className={`block w-8 h-4 rounded-full transition-colors ${enableDeepThinking ? 'bg-sys-accent' : 'bg-sys-surface-3'}`}></div>
                          <div className={`dot absolute left-1 top-1 bg-white w-2 h-2 rounded-full transition-transform ${enableDeepThinking ? 'translate-x-4' : 'translate-x-0'}`}></div>
                        </div>
                      </label>
                      <label className="flex items-center justify-between cursor-pointer group pt-1">
                        <span className="text-[10px] font-bold text-sys-text flex items-center gap-2">
                          بحث الويب الحقيقي (لجميع النماذج)
                        </span>
                        <div className="relative">
                          <input type="checkbox" className="sr-only" checked={enableWebSearch} onChange={(e) => setEnableWebSearch(e.target.checked)} />
                          <div className={`block w-8 h-4 rounded-full transition-colors ${enableWebSearch ? 'bg-sys-accent' : 'bg-sys-surface-3'}`}></div>
                          <div className={`dot absolute left-1 top-1 bg-white w-2 h-2 rounded-full transition-transform ${enableWebSearch ? 'translate-x-4' : 'translate-x-0'}`}></div>
                        </div>
                      </label>
                    </div>
                    <div>
                      <div className="flex justify-between text-[10px] font-bold text-sys-text mb-1">
                        <span>درجة الإبداع (Temperature)</span>
                        <span className="tabular-nums">{temperature}</span>
                      </div>
                      <input 
                        type="range" 
                        min="0" max="1" step="0.1" 
                        value={temperature}
                        onChange={(e) => setTemperature(Number(e.target.value))}
                        className="w-full"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[10px] font-bold text-sys-text mb-1">
                        <span>طول الاستجابة الأقصى</span>
                        <span className="tabular-nums">{maxTokens === 0 ? 'غير محدود' : `${maxTokens} كلمة`}</span>
                      </div>
                      <input 
                        type="range" 
                        min="0" max="65536" step="256" 
                        value={maxTokens}
                        onChange={(e) => setMaxTokens(Number(e.target.value))}
                        className="w-full"
                      />
                    </div>
                  </div>
                </section>

                <section>
                  <label className="text-xs font-bold text-red-500 uppercase tracking-wider mb-3 flex items-center gap-2">
                    <Trash2 size={14} /> إدارة البيانات والمصنع
                  </label>
                  <div className="space-y-2">
                    <button
                      onClick={() => setShowClearAllConfirm(true)}
                      className="w-full flex items-center justify-center gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-500/20 transition-all font-bold text-sm"
                    >
                      <Trash2 size={16} /> مسح كل السجل
                    </button>
                    <button
                      onClick={() => setShowFactoryResetConfirm(true)}
                      className="w-full flex items-center justify-center gap-2 p-3 rounded-xl bg-sys-surface-2 border border-sys-border text-sys-text hover:bg-sys-surface-3 transition-all font-bold text-sm"
                    >
                      <RefreshCw size={16} className="text-sys-accent" /> إعادة ضبط المصنع
                    </button>
                  </div>
                </section>

                <section>
                  <label className="text-xs font-bold text-red-500 uppercase tracking-wider mb-3 flex items-center gap-2">
                    <ShieldCheck size={14} /> تنبيه هام وتدقيق
                  </label>
                  <div className="p-3 bg-red-500/10 rounded-xl border border-red-500/30 text-[10px] text-red-600 dark:text-red-300 leading-relaxed text-justify">
                    <p className="font-bold mb-1">﴿فَاسْأَلُوا أَهْلَ الذِّكْرِ إِن كُنتُمْ لَا تَعْلَمُونَ﴾</p>
                    إن استجابات «مداد الرحمن» هي نتاج تقنيات الذكاء الاصطناعي، ورغم حرصنا على استقاء الكلمات من القرآن والسنة، إلا أن الخطأ وارد. كلام الله يحتاج للتدقيق التام من المصادر الموثوقة والمصاحف المعتمدة. لا تعتمد على هذه المخرجات في الأحكام الشرعية أو الفتاوى دون الرجوع لأهل العلم.
                  </div>
                </section>

                <section>
                  <label className="text-xs font-bold text-sys-muted uppercase tracking-wider mb-3 flex items-center gap-2">
                    <MessageSquare size={14} className="text-sys-accent" /> تعليمات مخصصة
                  </label>
                  <textarea 
                    value={customInstructions}
                    onChange={(e) => setCustomInstructions(e.target.value)}
                    placeholder="أضف تعليمات خاصة لمداد الرحمن (مثلاً: ركز على آيات الصبر، أو تحدث بلهجة معينة...)"
                    className="w-full p-3 rounded-xl bg-sys-field border border-sys-border text-sys-field-text placeholder:text-sys-subtle text-xs outline-none focus:ring-2 focus:ring-sys-accent/25 h-24 resize-none"
                    dir="rtl"
                  />
                </section>
                
                <div className="p-4 bg-sys-accent-soft rounded-2xl border border-sys-accent-border text-[10px] text-sys-text leading-relaxed">
                  <p className="font-bold mb-1 text-sys-accent">💡 نصيحة:</p>
                  تغيير النموذج قد يؤثر على عمق الاستجابة. نماذج Gemini و Llama 70B هي الأفضل لاستخراج "مداد الرحمن".
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Scroll to Bottom Button */}
        <AnimatePresence>
          {showScrollButton && (
            <motion.button
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              onClick={() => scrollToBottom('smooth')}
              className="absolute bottom-24 left-3 p-2 rounded-full bg-sys-accent text-sys-accent-text shadow-md hover:bg-sys-accent-hover transition-colors z-20 opacity-90"
              aria-label="الانتقال لآخر الرسائل"
            >
              <ArrowDown size={16} />
            </motion.button>
          )}
        </AnimatePresence>

        {/* Chat Area */}
        <div 
          className="flex-1 flex flex-col overflow-hidden relative" 
          aria-live="polite"
        >
          {/* Calm Static Spiritual Glow in Zen Mode (zero continuous GPU repaint) */}
          {isZenMode && (
            <div
              className="absolute inset-0 pointer-events-none overflow-hidden z-0"
              style={{
                background:
                  'radial-gradient(circle at 25% 25%, color-mix(in oklab, var(--sys-accent) 9%, transparent) 0%, transparent 45%), radial-gradient(circle at 75% 75%, color-mix(in oklab, var(--sys-accent) 7%, transparent) 0%, transparent 45%)'
              }}
            />
          )}

          {/* Scroll Progress Bar */}
          <div className="absolute top-0 left-0 right-0 h-0.5 bg-sys-border z-20">
            <motion.div 
              className="h-full bg-sys-accent"
              style={{ width: `${scrollProgress}%` }}
              transition={{ type: 'spring', damping: 20, stiffness: 100 }}
            />
          </div>
          
          <MessageList 
            messages={messages}
            handleAIRecitation={handleAIRecitation}
            stopRecitation={stopRecitation}
            isGeneratingAudio={isGeneratingAudio}
            sendMessage={sendMessage}
            copyToClipboard={copyToClipboard}
            shareMessage={shareMessage}
            copyFeedback={copyFeedback}
            audioUrls={audioUrls}
            messagesEndRef={messagesEndRef}
            isLoading={isLoading}
            downloadAudioFile={downloadAudioFile}
            onScroll={handleScroll}
            containerRef={scrollContainerRef}
            selectedVoice={selectedVoice}
            onRegenerate={handleRegenerate}
            onEdit={handleEdit}
          />

          {/* Compact Input Area for Spacious Contemplation */}
          <div className={`transition-all duration-500 ${isZenMode ? 'p-1.5 bg-transparent border-t-0 shadow-none z-10 w-full shrink-0' : 'px-1.5 py-1.5 sm:px-3 sm:py-2 bg-sys-surface/95 backdrop-blur-xl border-t border-sys-border shadow-sm z-10 w-full shrink-0'}`}>
            <div className={`transition-all duration-500 max-w-6xl mx-auto flex flex-col gap-1 ${isZenMode ? 'bg-sys-surface/95 shadow-2xl p-1 rounded-2xl border border-sys-border-strong backdrop-blur-xl max-w-3xl' : ''}`}>
              {/* Smart Compressed Action Strip */}
              {!isZenMode && !isLoading && (
                <div className="flex items-center justify-between gap-1.5 px-0.5 relative">
                  <div className="flex items-center gap-1 min-w-0">
                    {messages.length > 1 && messages[messages.length - 1].role === 'assistant' && (
                      <>
                        <button 
                          onClick={() => sendMessage('أكثر يا مداد الرحمن')}
                          className="flex items-center gap-1 px-2 py-1 rounded-lg bg-sys-accent text-sys-accent-text text-[11px] font-bold whitespace-nowrap shadow-sm hover:bg-sys-accent-hover transition-all"
                        >
                          <Sparkles size={11} /> أكثر
                        </button>
                        {currentContext && (
                          <button 
                            onClick={() => {
                              if (currentContext.surah && !currentContext.ayah) {
                                sendMessage(`لخص لي سورة ${currentContext.surah} واستخرج لي أهم مقاصدها.`);
                              } else if (currentContext.surah && currentContext.ayah) {
                                sendMessage(`اشرح لي الآية ${currentContext.ayah} من سورة ${currentContext.surah} واستخرج لي الدروس المستفادة.`);
                              }
                            }}
                            className="flex items-center gap-1 px-2 py-1 rounded-lg bg-sys-surface-2 text-sys-accent border border-sys-border text-[11px] font-bold whitespace-nowrap transition-colors"
                          >
                            <BookOpen size={11} /> تدبر
                          </button>
                        )}
                      </>
                    )}
                    <div className="relative" ref={toolsMenuRef}>
                      <button
                        type="button"
                        onClick={() => {
                          setShowHeaderMenu(false);
                          setShowToolsMenu(prev => !prev);
                        }}
                        className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border transition-colors ${showToolsMenu ? 'bg-sys-accent-soft text-sys-accent border-sys-accent-border' : 'bg-sys-surface-2 text-sys-text border-sys-border hover:bg-sys-surface-3'}`}
                      >
                        <Sliders size={11} className="text-sys-accent" />
                        <span>أدوات</span>
                        <ChevronDown size={11} className={`transition-transform ${showToolsMenu ? 'rotate-180' : ''}`} />
                      </button>
                      {showToolsMenu && (
                        <div className="absolute bottom-full right-0 mb-1.5 w-48 bg-sys-surface border border-sys-border-strong shadow-xl rounded-2xl overflow-hidden py-1 z-50" dir="rtl">
                          <button
                            onClick={() => {
                              sendMessage("اقترح علي فكرة جديدة للتأمل في القرآن");
                              setShowToolsMenu(false);
                            }}
                            className="w-full text-right px-3 py-2 text-xs font-medium hover:bg-sys-surface-2 text-sys-text flex items-center gap-2"
                          >
                            <Sparkles size={13} className="text-sys-accent" />
                            <span>فكرة للتأمل</span>
                          </button>
                          <button
                            onClick={() => {
                              sendMessage("ابحث في القرآن عن آيات تتحدث عن...");
                              setShowToolsMenu(false);
                            }}
                            className="w-full text-right px-3 py-2 text-xs font-medium hover:bg-sys-surface-2 text-sys-text flex items-center gap-2"
                          >
                            <Search size={13} className="text-emerald-500" />
                            <span>بحث قرآني</span>
                          </button>
                          <button
                            onClick={() => {
                              window.dispatchEvent(new CustomEvent('open_spiritual_vision', { detail: { text: 'تأمل في آية قرآنية' } }));
                              setShowToolsMenu(false);
                            }}
                            className="w-full text-right px-3 py-2 text-xs font-medium hover:bg-sys-surface-2 text-sys-text flex items-center gap-2"
                          >
                            <ImageIcon size={13} className="text-sys-accent" />
                            <span>توليد رؤية بصرية</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button 
                      onClick={() => setEnableDeepThinking(!enableDeepThinking)}
                      className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border transition-all ${enableDeepThinking ? 'bg-sys-accent text-sys-accent-text border-transparent shadow-sm' : 'bg-sys-surface-2 text-sys-muted hover:text-sys-text border-sys-border'}`}
                      title={enableDeepThinking ? "إلغاء التفكير العميق" : "تفعيل التفكير العميق"}
                    >
                      <Lightbulb size={12} className={enableDeepThinking ? "fill-current" : ""} />
                      <span className="hidden xs:inline sm:inline">تفكير</span>
                    </button>
                    <button
                      onClick={() => setEnableWebSearch(!enableWebSearch)}
                      className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border transition-all ${enableWebSearch ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm' : 'bg-sys-surface-2 text-emerald-600 dark:text-emerald-400 border-sys-border'}`}
                      title={enableWebSearch ? "إلغاء بحث الويب وجلب الروابط" : "تفعيل بحث الويب وجلب محتوى الروابط (Web Search & Web Fetch)"}
                    >
                      <Globe size={12} />
                      <span className="hidden xs:inline sm:inline">ويب</span>
                    </button>
                    <button
                      onClick={() => setShowSettings(true)}
                      className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-lg bg-sys-surface-2 border border-sys-border text-[10px] text-sys-muted hover:text-sys-text font-bold transition-colors shrink-0"
                      title="النموذج والمزود الحالي (اضغط للتغيير)"
                    >
                      <Cpu size={11} className="text-sys-accent" />
                      <span className="max-w-[130px] truncate" dir="ltr">{selectedModel.split('|')[1] || selectedModel}</span>
                    </button>
                  </div>
                </div>
              )}
              
              <ChatInput 
                onSendMessage={sendMessage}
                isLoading={isLoading}
                isListening={isListening}
                isProcessingAudio={isProcessingAudio}
                toggleListening={toggleListening}
                ref={chatInputRef}
              />
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  </motion.div>
  </>
);
});


