import React, { useState } from 'react';
import { Download, Smartphone, Share2, X, ExternalLink, CheckCircle2, Copy, Check, Rocket } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PROD_URL = 'https://ais-pre-pbuvl7bez7q36ot7xyo5ka-512021432755.europe-west1.run.app';
export const DEV_URL = 'https://ais-dev-pbuvl7bez7q36ot7xyo5ka-512021432755.europe-west1.run.app';

export const PWAInstallButton: React.FC<{ variant?: 'compact' | 'full' }> = ({ variant = 'compact' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  if (isInstalled && variant === 'compact') {
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuideModal(true);
    }
  };

  const handleCopy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(url);
      setTimeout(() => setCopiedUrl(null), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <>
      {variant === 'compact' ? (
        <button
          type="button"
          onClick={handleInstallClick}
          className="p-2 sm:p-2.5 rounded-xl bg-sys-surface-2 text-sys-text border border-sys-border hover:bg-sys-surface-3 transition-all active:scale-95 flex items-center gap-1.5 font-bold text-xs cursor-pointer"
          title="تثبيت المنصة كتطبيق على جهازك"
        >
          <Download size={18} className="text-sys-accent" />
          <span className="hidden sm:inline">تثبيت التطبيق</span>
        </button>
      ) : (
        <div className="p-4 rounded-2xl bg-sys-surface-2 border border-sys-border space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-sys-text flex items-center gap-2">
              <Smartphone size={18} className="text-sys-accent" />
              تثبيت المنصة وروابط النشر (Production & Dev)
            </span>
            {isInstalled && (
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 flex items-center gap-1">
                <CheckCircle2 size={12} /> مثبت على الجهاز
              </span>
            )}
          </div>

          {!isInstalled && (
            <button
              type="button"
              onClick={handleInstallClick}
              className="w-full flex items-center justify-center gap-2 p-3 rounded-xl bg-sys-accent hover:opacity-90 text-sys-accent-text font-bold text-sm shadow-md transition-all cursor-pointer active:scale-95"
            >
              <Download size={16} />
              <span>{isInstallable ? 'تثبيت التطبيق مباشرة على الجهاز' : 'تثبيت المنصة من المتصفح (PWA)'}</span>
            </button>
          )}

          <div className="space-y-2.5 pt-1 text-xs">
            {/* Production URL (ais-pre) */}
            <div className="p-3 rounded-xl bg-sys-surface border border-sys-border space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-bold text-sys-text flex items-center gap-1.5">
                  <Rocket size={14} className="text-sys-accent shrink-0" />
                  1. رابط الإنتاج (Production URL - ais-pre):
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleCopy(PROD_URL)}
                    className="px-2.5 py-1 rounded-lg bg-sys-surface-2 text-sys-text border border-sys-border hover:bg-sys-surface-3 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    {copiedUrl === PROD_URL ? <Check size={12} /> : <Copy size={12} />}
                    <span>{copiedUrl === PROD_URL ? 'تم النسخ' : 'نسخ'}</span>
                  </button>
                  <a
                    href={PROD_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1 rounded-lg bg-sys-accent hover:opacity-90 text-sys-accent-text font-bold text-[11px] flex items-center gap-1"
                  >
                    <span>فتح رابط الإنتاج</span>
                    <ExternalLink size={11} />
                  </a>
                </div>
              </div>
              <div className="text-[11px] font-mono text-sys-muted break-all select-all text-left bg-sys-surface-2 p-1.5 rounded-lg border border-sys-border" dir="ltr">
                {PROD_URL}
              </div>
              <p className="text-[11px] text-sys-muted leading-relaxed">
                لتفعيل رابط الإنتاج (<code className="font-mono">ais-pre</code>) بدون خطأ 404: اضغط على أيقونة <strong>Share (مشاركة التطبيق)</strong> أو <strong>Deploy (نشر)</strong> في الشريط العلوي لـ Google AI Studio ليتم نشر النسخة المبنية (<code className="font-mono">dist/server.cjs</code>) وتفعيل الرابط للعامة.
              </p>
            </div>

            {/* Development URL (ais-dev) */}
            <div className="p-3 rounded-xl bg-sys-surface border border-sys-border space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-bold text-sys-text flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  2. رابط التطوير المباشر (Development URL - ais-dev):
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleCopy(DEV_URL)}
                    className="px-2.5 py-1 rounded-lg bg-sys-surface-2 text-sys-text border border-sys-border hover:bg-sys-surface-3 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    {copiedUrl === DEV_URL ? <Check size={12} /> : <Copy size={12} />}
                    <span>{copiedUrl === DEV_URL ? 'تم النسخ' : 'نسخ'}</span>
                  </button>
                  <a
                    href={DEV_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1 rounded-lg bg-sys-accent hover:opacity-90 text-sys-accent-text font-bold text-[11px] flex items-center gap-1"
                  >
                    <span>فتح رابط التطوير</span>
                    <ExternalLink size={11} />
                  </a>
                </div>
              </div>
              <div className="text-[11px] font-mono text-sys-muted break-all select-all text-left bg-sys-surface-2 p-1.5 rounded-lg border border-sys-border" dir="ltr">
                {DEV_URL}
              </div>
            </div>
          </div>
        </div>
      )}

      {showGuideModal && (
        <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" dir="rtl">
          <div className="w-full max-w-md rounded-3xl bg-sys-surface text-sys-text border border-sys-border p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-sys-text flex items-center gap-2">
                <Smartphone size={20} className="text-sys-accent" />
                تثبيت تطبيق مداد الرحمن (PWA)
              </h3>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="p-1.5 rounded-xl hover:bg-sys-surface-2 text-sys-muted cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {isIOS ? (
              <div className="space-y-3 text-sm text-sys-text leading-relaxed">
                <p>لتثبيت المنصة على جهاز iPhone أو iPad عبر متصفح Safari:</p>
                <ol className="list-decimal list-inside space-y-2 bg-sys-surface-2 p-3.5 rounded-2xl border border-sys-border">
                  <li>افتح رابط الإنتاج أو الرابط المباشر في متصفح <strong>Safari</strong>.</li>
                  <li>اضغط على زر <strong>المشاركة (Share)</strong> <Share2 size={14} className="inline mx-1" /> في الشريط السفلي.</li>
                  <li>اختر <strong>«إضافة إلى الشاشة الرئيسية» (Add to Home Screen)</strong>.</li>
                </ol>
              </div>
            ) : (
              <div className="space-y-3 text-sm text-sys-text leading-relaxed">
                <p>لتثبيت المنصة مباشرةً من متصفح Chrome أو Edge أو متصفح الهاتف:</p>
                <ol className="list-decimal list-inside space-y-2 bg-sys-surface-2 p-3.5 rounded-2xl border border-sys-border">
                  <li>افتح <strong>رابط الإنتاج (بعد تفعيل Share أعلى AI Studio)</strong> أو <strong>الرابط المباشر</strong> في تبويب مستقل.</li>
                  <li>اضغط على أيقونة <strong>تثبيت التطبيق (Install)</strong> في شريط العنوان أو من قائمة المتصفح (⋮) اختر <strong>«تثبيت التطبيق»</strong>.</li>
                </ol>
              </div>
            )}

            <div className="pt-2 space-y-2">
              <a
                href={PROD_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-center gap-2 p-3 rounded-xl bg-sys-accent hover:opacity-90 text-sys-accent-text font-bold text-sm transition-all shadow-md"
              >
                <span>فتح رابط الإنتاج (Production - ais-pre)</span>
                <ExternalLink size={15} />
              </a>
              <a
                href={DEV_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-center gap-2 p-2.5 rounded-xl bg-sys-surface-2 hover:bg-sys-surface-3 text-sys-text border border-sys-border font-bold text-xs transition-all"
              >
                <span>فتح رابط التطوير المباشر (Development - ais-dev)</span>
                <ExternalLink size={14} />
              </a>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="w-full p-2.5 rounded-xl bg-sys-surface-2 text-sys-text border border-sys-border font-bold text-xs hover:bg-sys-surface-3 transition-all cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
