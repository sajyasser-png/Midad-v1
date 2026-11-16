import { useState, useEffect } from 'react';
import { Coordinates, CalculationMethod, PrayerTimes, SunnahTimes } from 'adhan';
import { format, formatDistanceToNow } from 'date-fns';
import { ar } from 'date-fns/locale';
import { Clock, MapPin, ChevronDown, ChevronUp, Globe, Share2, Copy } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ReadAloud } from './ReadAloud';
import { safeCopyText } from '../lib/utils';

const PRAYER_NAMES_AR: Record<string, string> = {
  fajr: 'الفجر',
  sunrise: 'الشروق',
  dhuhr: 'الظهر',
  asr: 'العصر',
  maghrib: 'المغرب',
  isha: 'العشاء',
  imsak: 'الإمساك',
  midnight: 'منتصف الليل',
  lastthird: 'الثلث الأخير',
};

const MAJOR_CITIES = [
  { name: 'مكة المكرمة', country: 'السعودية', lat: 21.4225, lng: 39.8262 },
  { name: 'المدينة المنورة', country: 'السعودية', lat: 24.4672, lng: 39.6068 },
  { name: 'القاهرة', country: 'مصر', lat: 30.0444, lng: 31.2357 },
  { name: 'الدار البيضاء', country: 'المغرب', lat: 33.5731, lng: -7.5898 },
  { name: 'الجزائر', country: 'الجزائر', lat: 36.7538, lng: 3.0588 },
  { name: 'تونس', country: 'تونس', lat: 36.8065, lng: 10.1815 },
  { name: 'دبي', country: 'الإمارات', lat: 25.2048, lng: 55.2708 },
  { name: 'إسطنبول', country: 'تركيا', lat: 41.0082, lng: 28.9784 },
  { name: 'عمان', country: 'الأردن', lat: 31.9454, lng: 35.9284 },
  { name: 'بيروت', country: 'لبنان', lat: 33.8938, lng: 35.5018 },
  { name: 'بغداد', country: 'العراق', lat: 33.3152, lng: 44.3661 },
  { name: 'الكويت', country: 'الكويت', lat: 29.3759, lng: 47.9774 },
  { name: 'الدوحة', country: 'قطر', lat: 25.2854, lng: 51.5310 },
  { name: 'مسقط', country: 'عمان', lat: 23.5859, lng: 58.4059 },
  { name: 'المنامة', country: 'البحرين', lat: 26.2285, lng: 50.5860 },
  { name: 'القدس', country: 'فلسطين', lat: 31.7683, lng: 35.2137 },
];

export const PrayerTimesCard = () => {
  const [coords, setCoords] = useState<{ lat: number; lng: number; name?: string } | null>({ lat: 33.5731, lng: -7.5898, name: 'الدار البيضاء' });
  const [prayerTimes, setPrayerTimes] = useState<PrayerTimes | null>(null);
  const [sunnahTimes, setSunnahTimes] = useState<SunnahTimes | null>(null);
  const [nextPrayer, setNextPrayer] = useState<{ name: string; time: Date } | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [showCityMenu, setShowCityMenu] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const detectLocation = () => {
    setError(null);
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setCoords({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            name: 'موقعي الحالي'
          });
          setShowCityMenu(false);
        },
        (err) => {
          console.warn('Geolocation error:', err);
          setError('يرجى تفعيل الموقع للحصول على مواقيت الصلاة الدقيقة. تم الضبط التلقائي على الدار البيضاء.');
          setCoords({ lat: 33.5731, lng: -7.5898, name: 'الدار البيضاء' });
        },
        { enableHighAccuracy: false, timeout: 8000, maximumAge: 15 * 60 * 1000 }
      );
    } else {
      setError('المتصفح لا يدعم تحديد الموقع. تم الضبط التلقائي على الدار البيضاء.');
      setCoords({ lat: 33.5731, lng: -7.5898, name: 'الدار البيضاء' });
    }
  };

  useEffect(() => {
    detectLocation();
  }, []);

  useEffect(() => {
    if (!coords) return;

    const coordinates = new Coordinates(coords.lat, coords.lng);
    const params = CalculationMethod.MuslimWorldLeague();

    const updatePrayerState = () => {
      const now = new Date();
      const ptCurrent = new PrayerTimes(coordinates, now, params);
      const stCurrent = new SunnahTimes(ptCurrent);
      setPrayerTimes(ptCurrent);
      setSunnahTimes(stCurrent);

      const next = ptCurrent.nextPrayer();
      if (next !== 'none') {
        setNextPrayer({
          name: next,
          time: ptCurrent.timeForPrayer(next)!,
        });
      } else {
        const tomorrow = new Date(now);
        tomorrow.setDate(tomorrow.getDate() + 1);
        const ptTomorrow = new PrayerTimes(coordinates, tomorrow, params);
        setNextPrayer({
          name: 'fajr',
          time: ptTomorrow.fajr,
        });
      }
    };

    let interval: ReturnType<typeof setInterval> | null = null;

    const startInterval = () => {
      if (interval || document.hidden) return;
      interval = setInterval(updatePrayerState, 60000);
    };

    const stopInterval = () => {
      if (interval) {
        clearInterval(interval);
        interval = null;
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopInterval();
      } else {
        updatePrayerState();
        startInterval();
      }
    };

    updatePrayerState();
    startInterval();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      stopInterval();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [coords]);

  if (!prayerTimes || !nextPrayer) return null;

  const prayers = [
    { id: 'fajr', time: prayerTimes.fajr },
    { id: 'sunrise', time: prayerTimes.sunrise },
    { id: 'dhuhr', time: prayerTimes.dhuhr },
    { id: 'asr', time: prayerTimes.asr },
    { id: 'maghrib', time: prayerTimes.maghrib },
    { id: 'isha', time: prayerTimes.isha },
  ];

  return (
    <div className="w-full max-w-2xl mx-auto relative">
      <motion.div 
        layout
        className="bg-sys-surface rounded-2xl sm:rounded-3xl shadow-md border border-sys-border overflow-hidden"
      >
        {/* Row 1: Next prayer summary & city selector */}
        <div className="flex items-stretch">
          <div 
            className="flex-1 min-w-0 p-3 sm:p-3.5 flex items-center justify-between gap-2 cursor-pointer hover:bg-sys-surface-2 transition-colors"
            onClick={() => {
              const newExpanded = !isExpanded;
              setIsExpanded(newExpanded);
              if (newExpanded) {
                window.dispatchEvent(new CustomEvent('log_spiritual_event', {
                  detail: {
                    content: `اطلعت على مواقيت الصلاة لمدينة ${coords?.name || 'موقعي الحالي'}`,
                    icon: '🕌',
                    type: 'prayer'
                  }
                }));
              }
            }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="bg-sys-accent-soft p-2 rounded-xl text-sys-accent shrink-0">
                <Clock size={18} />
              </div>
              <div className="text-right min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-xs sm:text-sm text-sys-accent font-bold whitespace-nowrap">
                    الصلاة القادمة: {PRAYER_NAMES_AR[nextPrayer.name]}
                  </span>
                  <span className="text-[11px] text-sys-muted truncate">
                    ({coords?.name})
                  </span>
                </div>
                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                  <span className="text-base sm:text-lg font-bold text-sys-text tabular-nums whitespace-nowrap" dir="ltr">
                    {format(nextPrayer.time, 'hh:mm')} {format(nextPrayer.time, 'a') === 'AM' ? 'ص' : 'م'}
                  </span>
                  <span className="text-[11px] sm:text-xs text-sys-muted whitespace-nowrap">
                    (بعد {formatDistanceToNow(nextPrayer.time, { locale: ar })})
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-sys-muted shrink-0">
              {error && (
                <span title={error} className="inline-flex items-center">
                  <MapPin size={15} className="text-rose-500" />
                </span>
              )}
              {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
            </div>
          </div>
          
          <button 
            onClick={() => setShowCityMenu(!showCityMenu)}
            className="px-3 sm:px-4 border-r border-sys-border text-sys-text hover:bg-sys-surface-2 transition-colors cursor-pointer flex items-center justify-center shrink-0"
            title="اختيار المدينة"
          >
            <Globe size={18} />
          </button>
        </div>

        {/* Row 2: Clean compact actions strip */}
        <div className="px-3 py-1.5 bg-sys-surface-2/60 border-t border-sys-border flex items-center justify-between gap-2 text-xs">
          <span className="text-[11px] text-sys-muted truncate">
            {isExpanded ? 'اضغط لإخفاء بقية المواقيت' : 'اضغط لعرض جميع مواقيت اليوم'}
          </span>
          <div className="flex items-center gap-1 shrink-0">
            <ReadAloud 
              text={`الصلاة القادمة هي صلاة ${PRAYER_NAMES_AR[nextPrayer.name]} في تمام الساعة ${format(nextPrayer.time, 'hh:mm a')}`} 
              showDownload={false}
              buttonClassName="p-1.5 text-sys-muted hover:text-sys-text hover:bg-sys-surface-3 rounded-lg transition-colors cursor-pointer"
            />
            <button
              onClick={(e) => {
                e.stopPropagation();
                safeCopyText(`الصلاة القادمة هي صلاة ${PRAYER_NAMES_AR[nextPrayer.name]} في تمام الساعة ${format(nextPrayer.time, 'hh:mm a')} بتوقيت ${coords?.name || 'موقعي الحالي'}`);
              }}
              className="p-1.5 text-sys-muted hover:text-sys-text hover:bg-sys-surface-3 rounded-lg transition-colors cursor-pointer"
              title="نسخ"
            >
              <Copy size={15} />
            </button>
            {typeof navigator !== 'undefined' && navigator.share && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  navigator.share({
                    title: 'مواقيت الصلاة',
                    text: `الصلاة القادمة هي صلاة ${PRAYER_NAMES_AR[nextPrayer.name]} في تمام الساعة ${format(nextPrayer.time, 'hh:mm a')} بتوقيت ${coords?.name || 'موقعي الحالي'}`,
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

        <AnimatePresence>
          {showCityMenu && (
            <motion.div 
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="bg-sys-surface-2 border-t border-sys-border overflow-hidden"
            >
              <div className="p-4 max-h-60 overflow-y-auto grid grid-cols-2 gap-2 custom-scrollbar">
                <button 
                  onClick={detectLocation}
                  className="col-span-2 p-3 rounded-xl bg-sys-accent text-sys-accent-text font-bold flex items-center justify-center gap-2 mb-2 cursor-pointer"
                >
                  <MapPin size={16} /> تحديد تلقائي للموقع
                </button>
                {MAJOR_CITIES.map((city) => (
                  <button 
                    key={city.name}
                    onClick={() => {
                      setCoords({ lat: city.lat, lng: city.lng, name: city.name });
                      setShowCityMenu(false);
                    }}
                    className={`p-2 rounded-xl text-sm text-right border transition-all cursor-pointer ${coords?.name === city.name ? 'border-sys-accent bg-sys-accent-soft font-bold' : 'border-sys-border hover:bg-sys-surface-3'}`}
                  >
                    <div className="text-sys-text">{city.name}</div>
                    <div className="text-[10px] text-sys-muted">{city.country}</div>
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {isExpanded && (
            <motion.div 
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="border-t border-sys-border"
            >
              <div className="grid grid-cols-3 gap-2 p-4">
                {prayers.map((p) => (
                  <div 
                    key={p.id} 
                    className={`p-3 rounded-2xl text-center transition-all ${nextPrayer.name === p.id ? 'bg-sys-accent text-sys-accent-text shadow-lg scale-105' : 'bg-sys-surface-2 text-sys-text border border-sys-border'}`}
                  >
                    <p className="text-xs opacity-80 mb-1">{PRAYER_NAMES_AR[p.id]}</p>
                    <p className="font-bold flex items-center justify-center gap-1 tabular-nums" dir="ltr">
                      <span>{format(p.time, 'hh:mm')}</span>
                      <span className="text-[10px]">{format(p.time, 'a') === 'AM' ? 'ص' : 'م'}</span>
                    </p>
                  </div>
                ))}
              </div>
              {sunnahTimes && (
                <div className="px-4 pb-4 flex justify-between text-[10px] text-sys-muted font-bold">
                  <span className="flex items-center gap-1">
                    {PRAYER_NAMES_AR.lastthird}: <span dir="ltr">{format(sunnahTimes.lastThirdOfTheNight, 'hh:mm')} {format(sunnahTimes.lastThirdOfTheNight, 'a') === 'AM' ? 'ص' : 'م'}</span>
                  </span>
                  <span className="flex items-center gap-1">
                    {PRAYER_NAMES_AR.midnight}: <span dir="ltr">{format(sunnahTimes.middleOfTheNight, 'hh:mm')} {format(sunnahTimes.middleOfTheNight, 'a') === 'AM' ? 'ص' : 'م'}</span>
                  </span>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
};
