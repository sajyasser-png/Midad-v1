import { useState, useEffect } from 'react';
import { Calendar as CalendarIcon, Clock, Share2, Copy } from 'lucide-react';
import { motion } from 'motion/react';
import { ReadAloud } from './ReadAloud';
import { safeCopyText } from '../lib/utils';

const HIJRI_FORMATTER = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-latn', {
  day: 'numeric',
  month: 'long',
  year: 'numeric'
});

const GREGORIAN_FORMATTER = new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', {
  day: 'numeric',
  month: 'long',
  year: 'numeric'
});

export const HijriClock = () => {
  const [time, setTime] = useState(() => new Date());

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;

    const startTimer = () => {
      if (timer || document.hidden) return;
      timer = setInterval(() => setTime(new Date()), 1000);
    };

    const stopTimer = () => {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopTimer();
      } else {
        setTime(new Date());
        startTimer();
      }
    };

    startTimer();
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      stopTimer();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  const hijriDate = HIJRI_FORMATTER.format(time);
  const gregorianDate = GREGORIAN_FORMATTER.format(time);

  const hours = time.getHours();
  const minutes = time.getMinutes();
  const seconds = time.getSeconds();
  const ampm = hours >= 12 ? 'م' : 'ص';
  const hours12 = hours % 12 || 12;

  const padZero = (num: number) => num.toString().padStart(2, '0');

  const timeString = `${padZero(hours12)}:${padZero(minutes)}:${padZero(seconds)}`;

  const fullDateTimeText = `الوقت الآن هو ${timeString} ${ampm}، والتاريخ الهجري هو ${hijriDate}، والتاريخ الميلادي هو ${gregorianDate}`;

  return (
    <motion.div 
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full max-w-2xl mx-auto bg-sys-surface rounded-2xl sm:rounded-3xl p-3 sm:p-4 border border-sys-border shadow-md"
    >
      <div className="flex flex-col gap-2.5">
        {/* Top Row: Time + Compact Actions */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 sm:gap-2.5 text-sys-text">
            <div className="p-1.5 sm:p-2 rounded-xl bg-sys-accent-soft text-sys-accent">
              <Clock size={18} />
            </div>
            <div className="flex items-baseline gap-1.5" dir="ltr">
              <span className="text-2xl sm:text-3xl font-bold font-mono tracking-tight tabular-nums">{timeString}</span>
              <span className="text-sm sm:text-base font-bold text-sys-accent">{ampm}</span>
            </div>
          </div>
          
          {/* Compact Action Strip */}
          <div className="flex items-center gap-1 bg-sys-surface-2 p-1 rounded-xl border border-sys-border">
            <ReadAloud
              text={fullDateTimeText}
              showDownload={false}
              buttonClassName="p-1.5 text-sys-muted hover:text-sys-text hover:bg-sys-surface-3 rounded-lg transition-colors cursor-pointer"
            />
            <button
              onClick={() => safeCopyText(fullDateTimeText)}
              className="p-1.5 text-sys-muted hover:text-sys-text hover:bg-sys-surface-3 rounded-lg transition-colors cursor-pointer"
              title="نسخ التاريخ والوقت"
            >
              <Copy size={15} />
            </button>
            {typeof navigator !== 'undefined' && navigator.share && (
              <button
                onClick={() => {
                  navigator.share({
                    title: 'الوقت والتاريخ',
                    text: fullDateTimeText,
                  }).catch(console.error);
                }}
                className="p-1.5 text-sys-muted hover:text-sys-text hover:bg-sys-surface-3 rounded-lg transition-colors cursor-pointer"
                title="مشاركة"
              >
                <Share2 size={15} />
              </button>
            )}
          </div>
        </div>
        
        {/* Bottom Strip: Hijri + Gregorian Dates cleanly aligned */}
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 bg-sys-surface-2/80 py-2 px-3 rounded-xl border border-sys-border text-xs sm:text-sm">
          <div className="flex items-center gap-2 text-sys-text font-bold">
            <CalendarIcon size={15} className="text-sys-accent shrink-0" />
            <span>{hijriDate}</span>
          </div>
          <span className="text-[11px] sm:text-xs text-sys-muted font-medium">
            الموافق: {gregorianDate} م
          </span>
        </div>
      </div>
    </motion.div>
  );
};
