import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Heart, CreditCard, Sparkles, ChevronLeft, Lock, Unlock } from 'lucide-react';

interface PaymentGateProps {
  onUnlock: () => void;
}

const PRAYERS = [
  [
    "اللَّهُمَّ اغْفِرْ لِأُمِّي مَرْيَم زَرُّوق وَارْحَمْهَا",
    "اللَّهُمَّ اغْفِرْ لِأَبِي مُحَمَّد سَرْدُونِي وَارْحَمْهُ"
  ],
  [
    "اللَّهُمَّ احْفَظْ وَالِدَتِي مَرْيَم زَرُّوق وَبَارِكْ فِيهَا",
    "اللَّهُمَّ احْفَظْ وَالِدِي مُحَمَّد سَرْدُونِي وَبَارِكْ فِيهِ"
  ],
  [
    "رَبِّ ارْحَمْ أُمِّي مَرْيَم زَرُّوق كَمَا رَبَّتْنِي صَغِيرًا",
    "رَبِّ ارْحَمْ أَبِي مُحَمَّد سَرْدُونِي كَمَا رَبَّانِي صَغِيرًا"
  ],
  [
    "اللَّهُمَّ اجْعَلْ أُمِّي مَرْيَم زَرُّوق مِنْ أَهْلِ الْجَنَّةِ",
    "اللَّهُمَّ اجْعَلْ أَبِي مُحَمَّد سَرْدُونِي مِنْ أَهْلِ الْجَنَّةِ"
  ],
  [
    "اللَّهُمَّ ارْزُقْ أُمِّي مَرْيَم زَرُّوق الصِّحَّةَ وَالْعَافِيَةَ",
    "اللَّهُمَّ ارْزُقْ أَبِي مُحَمَّد سَرْدُونِي الصِّحَّةَ وَالْعَافِيَةَ"
  ]
];

export const PaymentGate: React.FC<PaymentGateProps> = ({ onUnlock }) => {
  const [mode, setMode] = useState<'selection' | 'prayer'>('selection');
  const [clickedWords, setClickedWords] = useState<Set<string>>(new Set());
  const [showSkip, setShowSkip] = useState(false);
  const [payNotice, setPayNotice] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setShowSkip(true), 1000);
    return () => clearTimeout(timer);
  }, []);

  // Select a random prayer on mount
  const [prayer1, prayer2] = useMemo(() => {
    const randomPrayer = PRAYERS[Math.floor(Math.random() * PRAYERS.length)];
    return [randomPrayer[0].split(' '), randomPrayer[1].split(' ')];
  }, []);

  const allWords = useMemo(() => [
    ...prayer1.map((word, i) => ({ id: `p1_${i}`, word })),
    ...prayer2.map((word, i) => ({ id: `p2_${i}`, word }))
  ], [prayer1, prayer2]);

  const handleWordClick = (id: string) => {
    const newClicked = new Set(clickedWords);
    newClicked.add(id);
    setClickedWords(newClicked);

    if (newClicked.size === allWords.length) {
      setTimeout(() => {
        onUnlock();
      }, 800);
    }
  };

  const handleGooglePay = () => {
    setPayNotice('هذه المبادرة مجانية بالكامل لوجه الله؛ يمكنك فتح البوابة بالدعاء أو تخطي البداية مباشرة.');
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-sys-canvas text-sys-text p-4 overflow-hidden select-none">
      {/* Immersive Background (lightweight static radial glow, zero continuous GPU repaint) */}
      <div
        className="absolute inset-0 overflow-hidden pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 20% 15%, color-mix(in oklab, var(--sys-accent) 10%, transparent) 0%, transparent 45%), radial-gradient(circle at 80% 85%, color-mix(in oklab, var(--sys-accent) 8%, transparent) 0%, transparent 45%)'
        }}
      >
        {/* Islamic Pattern Overlay */}
        <div className="absolute inset-0 islamic-pattern"></div>
      </div>

      <AnimatePresence mode="wait">
        {mode === 'selection' ? (
          <motion.div
            key="selection"
            initial={{ opacity: 0, y: 30, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -30, scale: 0.9 }}
            className="max-w-lg w-full bg-sys-surface p-10 md:p-14 rounded-[3rem] shadow-2xl border border-sys-border text-center relative z-10 overflow-hidden"
          >
            {/* Decorative Arch */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-32 opacity-10 pointer-events-none">
              <svg viewBox="0 0 400 200" className="w-full h-full fill-sys-accent">
                <path d="M0,200 L0,100 C0,44.77 89.54,0 200,0 C310.46,0 400,44.77 400,100 L400,200 Z" />
              </svg>
            </div>

            <div className="mb-10 relative">
              <div className="w-24 h-24 mx-auto bg-sys-accent-soft rounded-full flex items-center justify-center mb-8 border border-sys-accent-border shadow-lg">
                <Lock className="w-10 h-10 text-sys-accent" />
              </div>
              <h1 className="text-4xl md:text-5xl font-bold mb-4 text-sys-text font-kufi tracking-wide">بوابة المداد</h1>
              <p className="text-sys-muted text-lg leading-relaxed font-arabic max-w-sm mx-auto">
                مرحباً بك في رحاب القرآن. للبدء، اختر وسيلة لفتح قلبك وتطبيقك:
              </p>
            </div>

            <div className="space-y-5">
              <button
                onClick={() => setMode('prayer')}
                className="w-full group relative overflow-hidden flex items-center justify-center gap-4 bg-sys-accent text-sys-accent-text py-5 px-8 rounded-2xl font-bold text-xl transition-all duration-300 shadow-lg hover:opacity-90 hover:-translate-y-0.5 font-arabic cursor-pointer"
              >
                <Sparkles className="w-7 h-7" />
                الدخول بالدعاء (مجاني)
              </button>

              <div className="flex items-center gap-4 py-2">
                <div className="flex-1 h-px bg-sys-border"></div>
                <span className="text-xs font-bold text-sys-subtle uppercase tracking-widest font-sans">أو المساهمة</span>
                <div className="flex-1 h-px bg-sys-border"></div>
              </div>

              <button
                onClick={handleGooglePay}
                className="w-full flex items-center justify-center gap-4 bg-sys-surface-2 hover:bg-sys-surface-3 text-sys-text py-5 px-8 rounded-2xl font-bold text-xl transition-all duration-300 border border-sys-border font-arabic group cursor-pointer"
              >
                <CreditCard className="w-6 h-6 text-sys-accent group-hover:scale-110 transition-transform" />
                دعم التطبيق (1 درهم)
              </button>
              {payNotice && (
                <p className="text-xs text-sys-text bg-sys-accent-soft border border-sys-accent-border rounded-xl px-4 py-2.5 leading-relaxed">
                  {payNotice}
                </p>
              )}

              {showSkip && (
                <motion.button
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  onClick={onUnlock}
                  className="mt-6 text-sys-muted hover:text-sys-accent text-sm font-bold transition-colors flex items-center gap-2 mx-auto cursor-pointer"
                >
                  تخطي البداية والدخول مباشرة
                  <ChevronLeft size={16} />
                </motion.button>
              )}
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="prayer"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="max-w-4xl w-full bg-sys-surface p-8 md:p-16 rounded-[4rem] shadow-2xl border border-sys-border text-center relative z-10"
          >
            <motion.div 
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-12"
            >
              <div className="inline-block p-3 rounded-2xl bg-sys-accent-soft border border-sys-accent-border mb-6">
                <Unlock className="w-8 h-8 text-sys-accent" />
              </div>
              <h2 className="text-3xl md:text-4xl font-bold text-sys-text font-kufi mb-4">
                تلاوة الدعاء لفتح البوابة
              </h2>
              <p className="text-sys-muted font-arabic text-lg">
                المس الكلمات بقلبك ولسانك لتفتح آفاق المداد
              </p>
            </motion.div>
            
            <div className="space-y-12 text-4xl md:text-6xl font-quran leading-[2] md:leading-[2.2]" dir="rtl">
              {/* First Prayer */}
              <div className="flex flex-wrap justify-center gap-x-6 gap-y-8">
                {prayer1.map((word, i) => {
                  const id = `p1_${i}`;
                  const isClicked = clickedWords.has(id);
                  return (
                    <motion.button
                      key={id}
                      whileHover={{ scale: isClicked ? 1 : 1.1 }}
                      whileTap={{ scale: 0.9 }}
                      onClick={() => handleWordClick(id)}
                      className={`transition-all duration-700 relative ${
                        isClicked 
                          ? 'text-sys-accent scale-110 font-bold' 
                          : 'text-sys-subtle/60 hover:text-sys-text cursor-pointer'
                      }`}
                    >
                      {word}
                      {isClicked && (
                        <motion.div
                          layoutId={`sparkle-${id}`}
                          className="absolute -top-6 -right-6 text-sys-accent"
                          initial={{ scale: 0, rotate: -45 }}
                          animate={{ scale: 1, rotate: 0 }}
                        >
                          <Sparkles className="w-8 h-8 opacity-40" />
                        </motion.div>
                      )}
                    </motion.button>
                  );
                })}
              </div>
              
              {/* Second Prayer */}
              <div className="flex flex-wrap justify-center gap-x-6 gap-y-8">
                {prayer2.map((word, i) => {
                  const id = `p2_${i}`;
                  const isClicked = clickedWords.has(id);
                  return (
                    <motion.button
                      key={id}
                      whileHover={{ scale: isClicked ? 1 : 1.1 }}
                      whileTap={{ scale: 0.9 }}
                      onClick={() => handleWordClick(id)}
                      className={`transition-all duration-700 relative ${
                        isClicked 
                          ? 'text-sys-accent scale-110 font-bold' 
                          : 'text-sys-subtle/60 hover:text-sys-text cursor-pointer'
                      }`}
                    >
                      {word}
                      {isClicked && (
                        <motion.div
                          layoutId={`sparkle-${id}`}
                          className="absolute -top-6 -right-6 text-sys-accent"
                          initial={{ scale: 0, rotate: -45 }}
                          animate={{ scale: 1, rotate: 0 }}
                        >
                          <Sparkles className="w-8 h-8 opacity-40" />
                        </motion.div>
                      )}
                    </motion.button>
                  );
                })}
              </div>
            </div>

            <div className="mt-20 max-w-xl mx-auto">
              <div className="relative h-3 bg-sys-surface-2 rounded-full overflow-hidden border border-sys-border">
                <motion.div 
                  className="h-full bg-sys-accent"
                  initial={{ width: 0 }}
                  animate={{ width: `${(clickedWords.size / allWords.length) * 100}%` }}
                  transition={{ duration: 0.8, ease: "circOut" }}
                />
              </div>
              <div className="flex justify-between mt-4 text-sys-muted text-xs font-bold tracking-widest uppercase tabular-nums">
                <span>اكتمال الدعاء</span>
                <span>{Math.round((clickedWords.size / allWords.length) * 100)}%</span>
              </div>
            </div>

            <button 
              onClick={() => setMode('selection')}
              className="mt-12 text-sys-muted hover:text-sys-text transition-colors text-sm font-arabic flex items-center gap-2 mx-auto cursor-pointer"
            >
              <ChevronLeft size={16} className="rotate-180" />
              العودة للخيارات
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
