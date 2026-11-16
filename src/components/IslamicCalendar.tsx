import { useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Star, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface Occasion {
  day: number;
  month: number;
  name: string;
  description?: string;
  type: 'holiday' | 'event' | 'sunnah';
}

const ISLAMIC_OCCASIONS: Occasion[] = [
  { day: 1, month: 1, name: 'رأس السنة الهجرية', type: 'holiday' },
  { day: 10, month: 1, name: 'يوم عاشوراء', type: 'sunnah' },
  { day: 12, month: 3, name: 'المولد النبوي الشريف', type: 'event' },
  { day: 27, month: 7, name: 'الإسراء والمعراج', type: 'event' },
  { day: 15, month: 8, name: 'ليلة النصف من شعبان', type: 'event' },
  { day: 1, month: 9, name: 'أول أيام رمضان المبارك', type: 'holiday' },
  { day: 17, month: 9, name: 'غزوة بدر الكبرى', type: 'event' },
  { day: 27, month: 9, name: 'ليلة القدر (تحري)', type: 'event' },
  { day: 1, month: 10, name: 'عيد الفطر السعيد', type: 'holiday' },
  { day: 8, month: 12, name: 'يوم التروية', type: 'event' },
  { day: 9, month: 12, name: 'يوم عرفة', type: 'holiday' },
  { day: 10, month: 12, name: 'عيد الأضحى المبارك', type: 'holiday' },
  { day: 11, month: 12, name: 'أيام التشريق', type: 'event' },
  { day: 12, month: 12, name: 'أيام التشريق', type: 'event' },
  { day: 13, month: 12, name: 'أيام التشريق', type: 'event' },
];

export const IslamicCalendar = () => {
  const [currentDate] = useState(new Date());
  const [viewDate, setViewDate] = useState(new Date());
  const [selectedOccasion, setSelectedOccasion] = useState<Occasion | null>(null);

  const getHijriInfo = (date: Date) => {
    const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric'
    }).formatToParts(date);
    
    const day = parseInt(parts.find(p => p.type === 'day')?.value || '0');
    const month = parseInt(parts.find(p => p.type === 'month')?.value || '0');
    const year = parseInt(parts.find(p => p.type === 'year')?.value || '0');
    
    const monthName = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', {
      month: 'long'
    }).format(date);

    return { day, month, year, monthName };
  };

  const getOccasion = (hijriDay: number, hijriMonth: number) => {
    return ISLAMIC_OCCASIONS.find(o => o.day === hijriDay && o.month === hijriMonth);
  };

  const hijriToday = getHijriInfo(currentDate);
  const todayOccasion = getOccasion(hijriToday.day, hijriToday.month);

  const renderCalendarDays = () => {
    const days = [];
    const startOfMonth = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1);
    const endOfMonth = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 0);
    
    // Get the day of the week for the first day of the month
    const startDay = startOfMonth.getDay();
    
    // Add empty slots for days before the start of the month
    for (let i = 0; i < startDay; i++) {
      days.push(<div key={`empty-${i}`} className="h-12 md:h-16" />);
    }

    for (let d = 1; d <= endOfMonth.getDate(); d++) {
      const date = new Date(viewDate.getFullYear(), viewDate.getMonth(), d);
      const hijri = getHijriInfo(date);
      const occasion = getOccasion(hijri.day, hijri.month);
      const isToday = date.toDateString() === currentDate.toDateString();

      days.push(
        <motion.div
          key={d}
          whileHover={{ scale: 1.05 }}
          onClick={() => occasion && setSelectedOccasion(occasion)}
          className={`relative h-16 md:h-20 flex flex-col items-center justify-center rounded-xl border transition-all cursor-pointer p-1
            ${isToday ? 'bg-sys-accent-soft border-sys-accent shadow-inner' : 'bg-sys-surface-2/60 border-sys-border'}
            ${occasion ? 'ring-2 ring-sys-accent ring-inset bg-sys-accent-soft' : ''}
          `}
        >
          <span className="text-[10px] text-sys-subtle absolute top-1 right-1 font-mono tabular-nums">{d}</span>
          <span className="text-lg font-bold text-sys-text tabular-nums">{hijri.day}</span>
          {occasion && (
            <div className="mt-1 w-full text-center">
              <span className={`text-[8px] md:text-[9px] font-bold px-1 py-0.5 rounded-md line-clamp-1 leading-tight
                ${occasion.type === 'holiday' ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300' : 
                  occasion.type === 'sunnah' ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 
                  'bg-sys-accent-soft text-sys-accent'}
              `}>
                {occasion.name}
              </span>
            </div>
          )}
        </motion.div>
      );
    }

    return days;
  };

  const nextMonth = () => {
    setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1));
  };

  const prevMonth = () => {
    setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1));
  };

  const viewHijri = getHijriInfo(viewDate);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="w-full max-w-2xl mx-auto bg-sys-surface/95 backdrop-blur-md rounded-3xl p-6 border border-sys-border shadow-xl"
    >
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-sys-accent-soft rounded-2xl text-sys-accent">
            <CalendarIcon size={24} />
          </div>
          <div>
            <h2 className="text-xl font-bold text-sys-text">اليومية الإسلامية</h2>
            <p className="text-sm text-sys-muted">{viewHijri.monthName} {viewHijri.year} هـ</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={prevMonth} className="p-2 hover:bg-sys-surface-2 text-sys-text rounded-full transition-colors cursor-pointer">
            <ChevronRight size={20} />
          </button>
          <button onClick={nextMonth} className="p-2 hover:bg-sys-surface-2 text-sys-text rounded-full transition-colors cursor-pointer">
            <ChevronLeft size={20} />
          </button>
        </div>
      </div>

      <AnimatePresence>
        {(selectedOccasion || todayOccasion) && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="mb-6 p-4 bg-sys-accent-soft border border-sys-accent-border rounded-2xl flex items-center justify-between gap-4"
          >
            <div className="flex items-center gap-4">
              <div className="p-3 bg-sys-accent rounded-xl text-sys-accent-text">
                <Star size={20} className="fill-current" />
              </div>
              <div>
                <p className="text-xs text-sys-accent font-bold uppercase tracking-wider">
                  {selectedOccasion ? 'تفاصيل المناسبة المختارة' : 'مناسبة اليوم'}
                </p>
                <h3 className="text-lg font-bold text-sys-text">
                  {(selectedOccasion || todayOccasion)!.name}
                </h3>
                {(selectedOccasion || todayOccasion)?.description && (
                  <p className="text-xs text-sys-muted mt-0.5">
                    {(selectedOccasion || todayOccasion)!.description}
                  </p>
                )}
              </div>
            </div>
            {selectedOccasion && (
              <button
                onClick={() => setSelectedOccasion(null)}
                className="p-1.5 rounded-lg hover:bg-sys-surface-2 text-sys-muted cursor-pointer"
                title="إغلاق"
              >
                <X size={16} />
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-7 gap-2 mb-4">
        {['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'].map(day => (
          <div key={day} className="text-center text-xs font-bold text-sys-muted py-2">
            {day}
          </div>
        ))}
        {renderCalendarDays()}
      </div>

      <div className="mt-8 space-y-4">
        <h3 className="text-lg font-bold text-sys-text flex items-center gap-2">
          <Star size={18} className="text-sys-accent" />
          أهم المناسبات في {viewHijri.monthName}
        </h3>
        <div className="grid gap-3">
          {ISLAMIC_OCCASIONS.filter(o => o.month === viewHijri.month).map((o, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: idx * 0.1 }}
              className="p-4 bg-sys-surface-2 border border-sys-border rounded-2xl flex items-center justify-between"
            >
              <div className="flex items-center gap-3">
                <div className={`w-2 h-2 rounded-full ${o.type === 'holiday' ? 'bg-rose-500' : o.type === 'sunnah' ? 'bg-emerald-500' : 'bg-sys-accent'}`} />
                <span className="font-bold text-sys-text">{o.name}</span>
              </div>
              <span className="text-sm font-mono bg-sys-surface px-3 py-1 rounded-full text-sys-text border border-sys-border tabular-nums">
                {o.day} {viewHijri.monthName}
              </span>
            </motion.div>
          ))}
          {ISLAMIC_OCCASIONS.filter(o => o.month === viewHijri.month).length === 0 && (
            <p className="text-center text-sm text-sys-muted py-4 italic">لا توجد مناسبات رئيسية في هذا الشهر</p>
          )}
        </div>
      </div>

      <div className="mt-6 pt-6 border-t border-sys-border flex justify-between items-center text-xs text-sys-muted">
        <div className="flex gap-4">
          <div className="flex items-center gap-1">
            <div className="w-2 h-2 rounded-full bg-rose-500" />
            <span>عطلة رسمية</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>سنة نبوية</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-2 h-2 rounded-full bg-sys-accent" />
            <span>حدث تاريخي</span>
          </div>
        </div>
        <div className="font-medium">المصدر: تقويم أم القرى</div>
      </div>
    </motion.div>
  );
};
