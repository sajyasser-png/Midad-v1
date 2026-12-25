import React from 'react';
import { motion } from 'motion/react';
import { X, Settings2, RotateCcw, RefreshCw, Monitor, Sun, Moon, Palette, KeyRound, Eye, EyeOff, Trash2, CheckCircle2, ShieldCheck, Loader2 } from 'lucide-react';
import { AI_PROVIDERS, AIProviderKey, VOICES, getDynamicModelsList, verifyProviderApiKey } from '../services/aiService';
import { TRANSLATIONS, QIRAAT } from '../constants';
import { RecitationSettings } from '../types';
import { useTheme, ThemeMode, UIStyle } from '../hooks/useTheme';
import { PWAInstallButton } from './PWAInstallButton';
import { forcePWASyncAndReload } from '../lib/pwaSync';

interface SettingsPanelProps {
  show: boolean;
  onClose: () => void;
  provider: AIProviderKey;
  onProviderChange: (provider: AIProviderKey) => void;
  apiKeyInput: string;
  onApiKeyChange: (key: string) => void;
  selectedTranslation: string;
  onTranslationChange: (id: string) => void;
  selectedQiraat: string;
  onQiraatChange: (id: string) => void;
  fontSize: number;
  onFontSizeChange: (size: number) => void;
  fontFamily: string;
  onFontFamilyChange: (family: string) => void;
  selectedVoice: string;
  onVoiceChange: (voice: string) => void;
  ttsModel: string;
  onTtsModelChange: (model: string) => void;
  aiRecitationSettings: RecitationSettings;
  onAiRecitationSettingsChange: (settings: RecitationSettings) => void;
  humanRecitationSettings: RecitationSettings;
  onHumanRecitationSettingsChange: (settings: RecitationSettings) => void;
  onResetApp: () => void;
  onRefreshModels: () => Promise<void>;
  themeMode?: ThemeMode;
  onThemeModeChange?: (mode: ThemeMode) => void;
  uiStyle?: UIStyle;
  onUIStyleChange?: (style: UIStyle) => void;
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  show,
  onClose,
  provider,
  onProviderChange,
  apiKeyInput,
  onApiKeyChange,
  selectedTranslation,
  onTranslationChange,
  selectedQiraat,
  onQiraatChange,
  fontSize,
  onFontSizeChange,
  fontFamily,
  onFontFamilyChange,
  selectedVoice,
  onVoiceChange,
  ttsModel,
  onTtsModelChange,
  aiRecitationSettings,
  onAiRecitationSettingsChange,
  humanRecitationSettings,
  onHumanRecitationSettingsChange,
  onResetApp,
  onRefreshModels,
  themeMode: propThemeMode,
  onThemeModeChange,
  uiStyle: propUIStyle,
  onUIStyleChange
}) => {
  const { themeMode: hookThemeMode, isDarkMode, setTheme, uiStyle: hookUIStyle, setUIStyle } = useTheme();
  const activeThemeMode = propThemeMode || hookThemeMode;
  const activeUIStyle = propUIStyle || hookUIStyle;
  const handleSelectTheme = (mode: ThemeMode) => {
    setTheme(mode);
    if (onThemeModeChange) onThemeModeChange(mode);
  };
  const handleSelectUIStyle = (style: UIStyle) => {
    setUIStyle(style);
    if (onUIStyleChange) onUIStyleChange(style);
  };
  const [searchTerm, setSearchTerm] = React.useState('');
  const [showApiKey, setShowApiKey] = React.useState(false);
  const [geminiModels, setGeminiModels] = React.useState<string[]>(() => {
    return getDynamicModelsList('gemini');
  });

  React.useEffect(() => {
    const handleUpdate = () => {
      setGeminiModels(getDynamicModelsList('gemini'));
    };
    window.addEventListener('models_updated', handleUpdate);
    return () => {
      window.removeEventListener('models_updated', handleUpdate);
    };
  }, []);

  const ttsModels = React.useMemo(() => {
    const filtered = geminiModels.filter(m =>
      m.includes('-tts') &&
      !m.includes('image') &&
      !m.includes('embedding')
    );
    const defaults = [
      'gemini-3.8-flash-lite-tts',
      'gemini-3.8-flash-tts',
      'gemini-3.1-flash-tts-preview',
      'gemini-2.5-flash-preview-tts',
    ];
    return Array.from(new Set([...defaults, ...filtered]));
  }, [geminiModels]);

  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const [refreshMessage, setRefreshMessage] = React.useState<{ text: string; type: 'success' | 'error' | 'loading' } | null>(null);

  const handleRefresh = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    setRefreshMessage({ text: 'جاري تحديث نماذج الذكاء الاصطناعي من السحاب...', type: 'loading' });
    try {
      await onRefreshModels();
      setRefreshMessage({ text: 'تم تحديث النماذج بنجاح من السحاب!', type: 'success' });
      setTimeout(() => setRefreshMessage(null), 4000);
    } catch (e: any) {
      console.error(e);
      setRefreshMessage({ text: `فشل تحديث النماذج: ${e.message || e || 'خطأ غير معروف'}`, type: 'error' });
      setTimeout(() => setRefreshMessage(null), 5000);
    } finally {
      setIsRefreshing(false);
    }
  };

  const filteredVoices = React.useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return VOICES;
    return VOICES.filter(v => 
      v.name.toLowerCase().includes(term) || 
      v.desc.toLowerCase().includes(term)
    );
  }, [searchTerm]);

  const hasCustomKey = Boolean(apiKeyInput && apiKeyInput.trim().length > 0);
  const [isVerifyingKey, setIsVerifyingKey] = React.useState(false);
  const [keyVerifyStatus, setKeyVerifyStatus] = React.useState<{ ok: boolean; text: string } | null>(null);

  React.useEffect(() => {
    setKeyVerifyStatus(null);
  }, [provider, apiKeyInput]);

  const handleVerifyKey = async () => {
    if (isVerifyingKey) return;
    setIsVerifyingKey(true);
    setKeyVerifyStatus(null);
    try {
      const res = await verifyProviderApiKey(provider, hasCustomKey ? apiKeyInput : undefined);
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

  if (!show) return null;

  return (
    <motion.div 
      initial={{ height: 0, opacity: 0, y: -16 }} 
      animate={{ height: 'auto', opacity: 1, y: 0 }} 
      exit={{ height: 0, opacity: 0, y: -16 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
      className="mb-6 bg-sys-surface/95 backdrop-blur-xl rounded-3xl border border-sys-border-strong shadow-xl overflow-hidden relative text-sys-text"
    >
      <div className="absolute top-0 left-0 w-full h-1 bg-sys-accent"></div>
      
      <div className="flex justify-between items-center px-5 py-4 border-b border-sys-border bg-sys-surface-2/60">
        <div className="flex flex-col gap-1 text-right">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-sys-accent-soft rounded-xl text-sys-accent border border-sys-accent-border">
              <Settings2 size={20} />
            </div>
            <h3 className="text-xl font-bold text-sys-text font-kufi">إعدادات المنصة والذكاء الاصطناعي</h3>
          </div>
          {refreshMessage && (
            <div className={`mt-1 text-xs font-sans px-3 py-1 rounded-xl border transition-all ${
              refreshMessage.type === 'loading' ? 'bg-sys-accent-soft text-sys-accent border-sys-accent-border' :
              refreshMessage.type === 'success' ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30' :
              'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/30'
            }`}>
              {refreshMessage.text}
            </div>
          )}
        </div>
        <button onClick={onClose} className="p-2 bg-sys-surface-2 hover:bg-sys-surface-3 rounded-xl text-sys-muted hover:text-sys-text border border-sys-border transition-all hover:scale-105 active:scale-95">
          <X size={18} />
        </button>
      </div>

      <div className="p-5 md:p-6 max-h-[78dvh] overflow-y-auto custom-scrollbar">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-5xl mx-auto">
          {/* Column 1: AI & Voice Settings */}
          <div className="space-y-4 bg-sys-surface-2/70 p-4 md:p-5 rounded-2xl border border-sys-border">
            <h4 className="text-base font-bold text-sys-text flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <span className="w-1.5 h-5 bg-sys-accent rounded-full"></span>
                إعدادات الذكاء الاصطناعي والمفتاح
              </span>
              <button 
                onClick={handleRefresh} 
                disabled={isRefreshing}
                className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold bg-sys-accent-soft hover:bg-sys-accent/20 text-sys-accent border border-sys-accent-border rounded-xl transition-all ${isRefreshing ? 'opacity-60' : 'hover:scale-105 active:scale-95'}`} 
                title="تحديث النماذج من السحاب"
              >
                <RefreshCw size={13} className={isRefreshing ? 'animate-spin' : ''} />
                <span>تحديث النماذج</span>
              </button>
            </h4>
            
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-sys-muted mr-1">مزود الذكاء الاصطناعي</label>
              <select 
                value={provider} 
                onChange={(e) => onProviderChange(e.target.value as AIProviderKey)} 
                className="p-3 rounded-xl border border-sys-border focus:border-sys-accent focus:ring-2 focus:ring-sys-accent/20 outline-none bg-sys-field text-sys-field-text text-sm font-bold transition-all shadow-sm"
              >
                {Object.entries(AI_PROVIDERS)
                  .filter(([key]) => key !== 'pollinations')
                  .map(([key, p]) => (
                  <option key={key} value={key} className="bg-sys-field text-sys-field-text">
                    {p.name} {p.isFree ? '(مجاني)' : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Prominent Editable API Key Box (Works for Gemini and all keyed providers) */}
            {AI_PROVIDERS[provider]?.keyName ? (
              <div className="flex flex-col gap-2 p-3.5 rounded-2xl bg-sys-surface border border-sys-border-strong shadow-sm">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <label className="text-xs font-bold text-sys-text flex items-center gap-1.5">
                    <KeyRound size={15} className="text-sys-accent" />
                    <span>مفتاح API ({AI_PROVIDERS[provider].name})</span>
                  </label>
                  <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                    hasCustomKey
                      ? 'bg-sys-accent-soft text-sys-accent border-sys-accent-border'
                      : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                  }`}>
                    {hasCustomKey ? <CheckCircle2 size={11} /> : <ShieldCheck size={11} />}
                    {hasCustomKey ? 'مفتاحك الخاص مفعل فوراً' : 'المفتاح الداخلي المدمج مفعل تلقائياً'}
                  </span>
                </div>

                <div className="relative flex items-center gap-1.5">
                  <input
                    type={showApiKey ? "text" : "password"}
                    autoComplete="off"
                    spellCheck={false}
                    placeholder={`أدخل مفتاح ${AI_PROVIDERS[provider].name} الخاص بك أو اتركه فارغاً للمفتاح المدمج...`}
                    value={apiKeyInput}
                    onChange={(e) => onApiKeyChange(e.target.value)}
                    className="w-full py-2.5 px-3 pr-20 text-xs sm:text-sm rounded-xl border border-sys-border focus:border-sys-accent focus:ring-2 focus:ring-sys-accent/20 outline-none transition-all bg-sys-field text-sys-field-text font-mono placeholder:font-sans placeholder:text-sys-subtle"
                    dir="ltr"
                  />
                  <div className="absolute right-1.5 flex items-center gap-1">
                    {hasCustomKey && (
                      <button
                        type="button"
                        onClick={() => onApiKeyChange('')}
                        className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-400 transition-colors"
                        title="مسح المفتاح والعودة للمفتاح المدمج التلقائي"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowApiKey(prev => !prev)}
                      className="p-1.5 rounded-lg bg-sys-surface-2 hover:bg-sys-surface-3 text-sys-muted hover:text-sys-text border border-sys-border transition-colors"
                      title={showApiKey ? "إخفاء المفتاح" : "إظهار المفتاح"}
                    >
                      {showApiKey ? <EyeOff size={13} /> : <Eye size={13} />}
                    </button>
                  </div>
                </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={handleVerifyKey}
                      disabled={isVerifyingKey}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sys-accent-soft hover:bg-sys-accent/20 text-sys-accent border border-sys-accent-border text-[11px] font-bold transition-colors disabled:opacity-60"
                    >
                      {isVerifyingKey ? <Loader2 size={11} className="animate-spin" /> : <CheckCircle2 size={11} />}
                      <span>{isVerifyingKey ? 'جاري الفحص...' : 'فحص المفتاح'}</span>
                    </button>
                    <span className="text-[11px] text-sys-muted">يُعتمد المفتاح فور كتابته، وعند مسحه يعمل المفتاح الداخلي تلقائياً.</span>
                  </div>
                  {keyVerifyStatus && (
                    <div className={`text-[11px] font-medium px-2.5 py-1.5 rounded-lg border ${
                      keyVerifyStatus.ok
                        ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                        : 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/30'
                    }`}>
                      {keyVerifyStatus.text}
                    </div>
                  )}
                  <div className="flex items-center justify-end text-[11px] px-0.5">
                  <a 
                    href={
                      provider === 'gemini' ? 'https://aistudio.google.com/app/apikey' :
                      provider === 'kilo' ? 'https://kilo.ai' :
                      provider === 'groq' ? 'https://console.groq.com/keys' : 
                      provider === 'deepseek' ? 'https://platform.deepseek.com/api_keys' : 
                      provider === 'openrouter' ? 'https://openrouter.ai/keys' : 
                      provider === 'mistral' ? 'https://console.mistral.ai' : 
                      provider === 'routeway' ? 'https://routeway.ai' : 
                      'https://huggingface.co/settings/tokens'
                    } 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className="underline font-bold text-sys-accent hover:opacity-80"
                  >
                    جلب مفتاح {AI_PROVIDERS[provider].name} ←
                  </a>
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300">
                يعمل <strong>{AI_PROVIDERS[provider]?.name}</strong> مباشرة وبشكل مجاني دون الحاجة إلى مفتاح API.
              </div>
            )}
            
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-sys-muted mr-1">نموذج الصوت الذكي (TTS)</label>
              <select 
                value={ttsModel} 
                onChange={(e) => onTtsModelChange(e.target.value)} 
                className="p-3 rounded-xl border border-sys-border focus:border-sys-accent focus:ring-2 focus:ring-sys-accent/20 outline-none bg-sys-field text-sys-field-text text-sm transition-all shadow-sm"
              >
                {ttsModels.map(m => (
                  <option key={m} value={m} className="bg-sys-field text-sys-field-text">
                    {m === 'gemini-3.8-flash-lite-tts' ? 'Gemini 3.8 Flash Lite TTS (سريع ودقيق)' :
                     m === 'gemini-3.8-flash-tts' ? 'Gemini 3.8 Flash TTS (فائق الوضوح)' :
                     m === 'gemini-3.1-flash-tts-preview' ? 'Gemini 3.1 Flash TTS Preview' :
                     m === 'gemini-2.5-flash-preview-tts' ? 'Gemini 2.5 Flash Preview TTS' : m}
                  </option>
                ))}
              </select>
            </div>
            
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-sys-muted mr-1 flex justify-between items-center">
                <span>صوت القارئ الذكي ({VOICES.length} صوت)</span>
                {filteredVoices.length !== VOICES.length && (
                  <span className="text-[10px] bg-sys-accent-soft text-sys-accent border border-sys-accent-border px-2 py-0.5 rounded-full">
                    {filteredVoices.length} نتيجة
                  </span>
                )}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input 
                  type="text"
                  placeholder="🔍 ابحث عن قارئ (عمر، الخاشع، نجد)..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="p-2.5 text-xs rounded-xl border border-sys-border focus:border-sys-accent outline-none bg-sys-field text-sys-field-text placeholder:text-sys-subtle transition-all shadow-sm"
                />
                <select 
                  value={selectedVoice} 
                  onChange={(e) => onVoiceChange(e.target.value)} 
                  className="p-2.5 rounded-xl border border-sys-border focus:border-sys-accent outline-none bg-sys-field text-sys-field-text text-xs transition-all shadow-sm"
                >
                  {filteredVoices.length === 0 ? (
                    <option value="" disabled>لا توجد نتائج مطابقة</option>
                  ) : (
                    filteredVoices.map(v => (
                      <option key={v.id} value={v.id} title={v.desc} className="bg-sys-field text-sys-field-text">{v.name} ({v.desc})</option>
                    ))
                  )}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="flex flex-col gap-1 bg-sys-surface p-2.5 rounded-xl border border-sys-border">
                <label className="text-[11px] font-bold text-sys-muted">سرعة صوت الذكاء: <span className="tabular-nums">{aiRecitationSettings.rate.toFixed(1)}x</span></label>
                <input type="range" min="0.5" max="2.0" step="0.1" value={aiRecitationSettings.rate} onChange={(e) => onAiRecitationSettingsChange({...aiRecitationSettings, rate: parseFloat(e.target.value)})} className="w-full" />
              </div>
              <div className="flex flex-col gap-1 bg-sys-surface p-2.5 rounded-xl border border-sys-border">
                <label className="text-[11px] font-bold text-sys-muted">نبرة صوت الذكاء: <span className="tabular-nums">{aiRecitationSettings.pitch.toFixed(1)}</span></label>
                <input type="range" min="0.5" max="2.0" step="0.1" value={aiRecitationSettings.pitch} onChange={(e) => onAiRecitationSettingsChange({...aiRecitationSettings, pitch: parseFloat(e.target.value)})} className="w-full" />
              </div>
              <div className="flex flex-col gap-1 bg-sys-surface p-2.5 rounded-xl border border-sys-border">
                <label className="text-[11px] font-bold text-sys-muted">سرعة التلاوة البشرية: <span className="tabular-nums">{humanRecitationSettings.rate.toFixed(1)}x</span></label>
                <input type="range" min="0.5" max="2.0" step="0.1" value={humanRecitationSettings.rate} onChange={(e) => onHumanRecitationSettingsChange({...humanRecitationSettings, rate: parseFloat(e.target.value)})} className="w-full" />
              </div>
              <div className="flex flex-col gap-1 bg-sys-surface p-2.5 rounded-xl border border-sys-border">
                <label className="text-[11px] font-bold text-sys-muted">نبرة التلاوة البشرية: <span className="tabular-nums">{humanRecitationSettings.pitch.toFixed(1)}</span></label>
                <input type="range" min="0.5" max="2.0" step="0.1" value={humanRecitationSettings.pitch} onChange={(e) => onHumanRecitationSettingsChange({...humanRecitationSettings, pitch: parseFloat(e.target.value)})} className="w-full" />
              </div>
            </div>
          </div>

          {/* Column 2: Display, Reading & System Theme */}
          <div className="space-y-4 bg-sys-surface-2/70 p-4 md:p-5 rounded-2xl border border-sys-border">
            <h4 className="text-base font-bold text-sys-text flex items-center gap-2">
              <span className="w-1.5 h-5 bg-sys-accent rounded-full"></span>
              إعدادات العرض والتدبر
            </h4>

            {/* المظهر العام للمنصة: سمة النظام أو الوضع العادي الأصلي */}
            <div className="flex flex-col gap-2 p-3.5 rounded-2xl bg-sys-surface border border-sys-border-strong shadow-sm">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <label className="text-xs font-bold text-sys-text flex items-center gap-1.5">
                  <Palette size={15} className="text-sys-accent" />
                  مظهر المنصة العام
                </label>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sys-accent-soft text-sys-accent border border-sys-accent-border">
                  {activeUIStyle === 'classic' ? 'الوضع العادي الأصلي' : 'سمة نظام الجهاز'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleSelectUIStyle('classic')}
                  className={`flex items-center justify-center gap-1.5 p-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer active:scale-95 ${
                    activeUIStyle === 'classic'
                      ? 'bg-sys-accent text-sys-accent-text border-transparent shadow-sm'
                      : 'bg-sys-surface-2 text-sys-text border-sys-border hover:bg-sys-surface-3'
                  }`}
                >
                  <Palette size={14} />
                  <span>الوضع العادي (الأصلي)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectUIStyle('system')}
                  className={`flex items-center justify-center gap-1.5 p-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer active:scale-95 ${
                    activeUIStyle === 'system'
                      ? 'bg-sys-accent text-sys-accent-text border-transparent shadow-sm'
                      : 'bg-sys-surface-2 text-sys-text border-sys-border hover:bg-sys-surface-3'
                  }`}
                >
                  <Monitor size={14} />
                  <span>سمة نظام الجهاز</span>
                </button>
              </div>
            </div>

            {/* سمة نظام جهاز المستخدم (Device System Theme) */}
            <div className="flex flex-col gap-2 p-3.5 rounded-2xl bg-sys-surface border border-sys-border-strong shadow-sm">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-sys-text flex items-center gap-1.5">
                  <Monitor size={15} className="text-sys-accent" />
                  نمط الإضاءة (فاتح / داكن)
                </label>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sys-accent-soft text-sys-accent border border-sys-accent-border">
                  {activeThemeMode === 'system'
                    ? `يتبع النظام (${isDarkMode ? 'داكن' : 'فاتح'})`
                    : activeThemeMode === 'dark'
                    ? 'الوضع الداكن مفعل'
                    : 'الوضع الفاتح مفعل'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => handleSelectTheme('system')}
                  className={`flex items-center justify-center gap-1.5 p-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer active:scale-95 ${
                    activeThemeMode === 'system'
                      ? 'bg-sys-accent text-sys-accent-text border-transparent shadow-sm'
                      : 'bg-sys-surface-2 text-sys-text border-sys-border hover:bg-sys-surface-3'
                  }`}
                >
                  <Monitor size={14} />
                  <span>اتبع النظام</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectTheme('light')}
                  className={`flex items-center justify-center gap-1.5 p-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer active:scale-95 ${
                    activeThemeMode === 'light'
                      ? 'bg-sys-accent text-sys-accent-text border-transparent shadow-sm'
                      : 'bg-sys-surface-2 text-sys-text border-sys-border hover:bg-sys-surface-3'
                  }`}
                >
                  <Sun size={14} />
                  <span>فاتح</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectTheme('dark')}
                  className={`flex items-center justify-center gap-1.5 p-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer active:scale-95 ${
                    activeThemeMode === 'dark'
                      ? 'bg-sys-accent text-sys-accent-text border-transparent shadow-sm'
                      : 'bg-sys-surface-2 text-sys-text border-sys-border hover:bg-sys-surface-3'
                  }`}
                >
                  <Moon size={14} />
                  <span>داكن</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-sys-muted mr-1">ترجمة معاني القرآن</label>
                <select 
                  value={selectedTranslation} 
                  onChange={(e) => onTranslationChange(e.target.value)} 
                  className="w-full p-2.5 rounded-xl border border-sys-border focus:border-sys-accent outline-none bg-sys-field text-sys-field-text text-xs transition-all shadow-sm"
                >
                  {TRANSLATIONS.map(t => (
                    <option key={t.id} value={t.id} className="bg-sys-field text-sys-field-text">{t.name}</option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-sys-muted mr-1">الرواية والقراءة</label>
                <select 
                  value={selectedQiraat} 
                  onChange={(e) => onQiraatChange(e.target.value)} 
                  className="w-full p-2.5 rounded-xl border border-sys-border focus:border-sys-accent outline-none bg-sys-field text-sys-field-text text-xs transition-all shadow-sm"
                >
                  {QIRAAT.map(q => (
                    <option key={q.id} value={q.id} className="bg-sys-field text-sys-field-text">{q.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-sys-muted mr-1">نوع الخط القرآني</label>
                <select 
                  value={fontFamily} 
                  onChange={(e) => onFontFamilyChange(e.target.value)} 
                  className="w-full p-2.5 rounded-xl border border-sys-border focus:border-sys-accent outline-none bg-sys-field text-sys-field-text text-xs transition-all shadow-sm"
                >
                  <option value="font-amiri" className="bg-sys-field text-sys-field-text">أميري (Amiri)</option>
                  <option value="font-sans" className="bg-sys-field text-sys-field-text">خط النظام (System)</option>
                  <option value="font-mono" className="bg-sys-field text-sys-field-text">نصي (Mono)</option>
                </select>
              </div>
              <div className="flex flex-col gap-1.5 bg-sys-surface p-2.5 rounded-xl border border-sys-border">
                <label className="text-xs font-bold text-sys-muted">حجم الخط (<span className="tabular-nums">{fontSize}px</span>)</label>
                <input 
                  type="range" 
                  min="14" 
                  max="32" 
                  value={fontSize} 
                  onChange={(e) => onFontSizeChange(parseInt(e.target.value, 10))}
                  className="w-full h-2 bg-sys-surface-3 rounded-lg appearance-none cursor-pointer"
                />
              </div>
            </div>

            <PWAInstallButton variant="full" />

            <button
              type="button"
              onClick={() => void forcePWASyncAndReload()}
              className="w-full flex items-center justify-center gap-2 p-3 bg-sys-accent-soft hover:bg-sys-accent/20 text-sys-accent rounded-xl border border-sys-accent-border transition-all text-xs font-bold active:scale-95"
            >
              <RefreshCw size={15} />
              مزامنة التحديثات وتصفير الكاش (PWA)
            </button>

            <button 
              onClick={onResetApp}
              className="w-full flex items-center justify-center gap-2 p-3 bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-400 rounded-xl border border-red-500/30 transition-all text-xs font-bold active:scale-95"
            >
              <RotateCcw size={15} />
              إعادة تعيين إعدادات التطبيق
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

