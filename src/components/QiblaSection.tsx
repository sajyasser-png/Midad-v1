import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Compass, MapPin, AlertCircle, Navigation, Share2 } from 'lucide-react';

export const QiblaSection = () => {
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [qiblaAngle, setQiblaAngle] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [heading, setHeading] = useState<number>(0);

  const KAABA_COORDS = { lat: 21.4225, lng: 39.8262 };

  useEffect(() => {
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          setCoords({ lat: latitude, lng: longitude });
          calculateQibla(latitude, longitude);
          window.dispatchEvent(new CustomEvent('log_spiritual_event', {
            detail: {
              content: `حددت اتجاه القبلة من موقعك الحالي`,
              icon: '🧭',
              type: 'qibla'
            }
          }));
        },
        () => {
          setError("يرجى تفعيل صلاحيات الموقع الجغرافي لتحديد القبلة.");
        },
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 10 * 60 * 1000 }
      );
    } else {
      setError("متصفحك لا يدعم تحديد الموقع الجغرافي.");
    }

    // Throttle deviceorientation to max ~10Hz and ignore sub-1.5 degree jitter, pausing when tab is hidden
    let lastUpdate = 0;
    let lastHeading = -999;

    const handleOrientation = (e: DeviceOrientationEvent) => {
      if (document.hidden) return;
      const now = performance.now();
      if (now - lastUpdate < 100) return;

      const webkitCompassHeading = (e as any).webkitCompassHeading;
      const nextHeading =
        typeof webkitCompassHeading === 'number'
          ? webkitCompassHeading
          : typeof e.alpha === 'number'
            ? 360 - e.alpha
            : null;

      if (nextHeading === null) return;
      const diff = Math.abs(((nextHeading - lastHeading + 540) % 360) - 180);
      if (lastHeading === -999 || diff >= 1.5) {
        lastUpdate = now;
        lastHeading = nextHeading;
        setHeading(nextHeading);
      }
    };

    const syncSensorListener = () => {
      window.removeEventListener('deviceorientation', handleOrientation, true);
      if (!document.hidden) {
        window.addEventListener('deviceorientation', handleOrientation, { capture: true, passive: true } as any);
      }
    };

    syncSensorListener();
    document.addEventListener('visibilitychange', syncSensorListener);
    return () => {
      window.removeEventListener('deviceorientation', handleOrientation, true);
      document.removeEventListener('visibilitychange', syncSensorListener);
    };
  }, []);

  const calculateQibla = (lat: number, lng: number) => {
    const φ1 = lat * Math.PI / 180;
    const λ1 = lng * Math.PI / 180;
    const φ2 = KAABA_COORDS.lat * Math.PI / 180;
    const λ2 = KAABA_COORDS.lng * Math.PI / 180;

    const y = Math.sin(λ2 - λ1);
    const x = Math.cos(φ1) * Math.tan(φ2) - Math.sin(φ1) * Math.cos(λ2 - λ1);
    let qibla = Math.atan2(y, x) * 180 / Math.PI;
    qibla = (qibla + 360) % 360;
    setQiblaAngle(qibla);
  };

  return (
    <div className="space-y-8 max-w-2xl mx-auto">
      <div className="text-center space-y-4 relative">
        <h2 className="text-5xl font-black text-sys-text">اتجاه القبلة</h2>
        <p className="text-xl text-sys-muted">تحديد اتجاه القبلة بناءً على موقعك الحالي</p>
        {navigator.share && coords && qiblaAngle !== null && (
          <button
            onClick={() => {
              navigator.share({
                title: 'اتجاه القبلة',
                text: `موقعي الحالي: ${coords.lat.toFixed(4)}° N, ${coords.lng.toFixed(4)}° E\nزاوية القبلة: ${qiblaAngle.toFixed(1)}° من الشمال`
              }).catch(console.error);
            }}
            className="absolute top-0 left-0 p-3 rounded-full bg-sys-surface-2 text-sys-accent border border-sys-border hover:bg-sys-surface-3 transition-colors cursor-pointer"
            title="مشاركة اتجاه القبلة"
          >
            <Share2 size={24} />
          </button>
        )}
      </div>

      <div className="bg-sys-surface p-12 rounded-[4rem] shadow-2xl border border-sys-border flex flex-col items-center space-y-12 relative overflow-hidden">
        {/* Background Pattern */}
        <div className="absolute inset-0 opacity-[0.04] pointer-events-none select-none">
          <div className="grid grid-cols-4 gap-12 p-12">
            {Array.from({ length: 16 }).map((_, i) => <div key={i} className="text-7xl text-sys-text font-quran">۞</div>)}
          </div>
        </div>

        {error ? (
          <div className="flex flex-col items-center text-center space-y-4 text-rose-600 dark:text-rose-400 p-8 bg-rose-500/10 rounded-3xl border border-rose-500/30">
            <AlertCircle size={48} />
            <p className="text-xl font-bold">{error}</p>
          </div>
        ) : !coords ? (
          <div className="flex flex-col items-center space-y-6">
            <div className="w-16 h-16 border-4 border-sys-accent border-t-transparent rounded-full animate-spin"></div>
            <p className="text-xl text-sys-muted">جاري تحديد موقعك...</p>
          </div>
        ) : (
          <>
            <div className="relative w-72 h-72">
              {/* Compass Ring */}
              <div className="absolute inset-0 border-8 border-sys-border rounded-full shadow-inner"></div>
              
              {/* Compass Needle Container */}
              <motion.div 
                className="absolute inset-0 flex items-center justify-center"
                animate={{ rotate: -heading }}
                transition={{ type: 'spring', stiffness: 50 }}
              >
                <Compass size={240} className="text-sys-subtle/40" strokeWidth={0.5} />
                
                {/* Qibla Indicator */}
                {qiblaAngle !== null && (
                  <motion.div 
                    className="absolute inset-0 flex items-center justify-center"
                    style={{ rotate: qiblaAngle }}
                  >
                    <div className="relative h-full w-1 flex justify-center">
                      <div className="absolute top-0 w-8 h-8 bg-sys-accent text-sys-accent-text rounded-full shadow-lg flex items-center justify-center -translate-y-4">
                        <Navigation size={16} className="fill-current" />
                      </div>
                      <div className="w-1 h-1/2 bg-gradient-to-b from-sys-accent to-transparent"></div>
                    </div>
                  </motion.div>
                )}
              </motion.div>

              {/* Center Point */}
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-4 h-4 bg-sys-accent rounded-full shadow-lg z-10 border-2 border-sys-canvas"></div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-6 w-full">
              <div className="p-6 bg-sys-surface-2 rounded-3xl border border-sys-border text-center">
                <div className="text-xs text-sys-muted mb-1 flex items-center justify-center gap-1">
                  <MapPin size={12} /> موقعك الحالي
                </div>
                <div className="font-bold text-sys-text tabular-nums">
                  {coords.lat.toFixed(4)}° N, {coords.lng.toFixed(4)}° E
                </div>
              </div>
              <div className="p-6 bg-sys-surface-2 rounded-3xl border border-sys-border text-center">
                <div className="text-xs text-sys-muted mb-1">زاوية القبلة</div>
                <div className="font-bold text-sys-text tabular-nums">
                  {qiblaAngle?.toFixed(1)}° من الشمال
                </div>
              </div>
            </div>

            <p className="text-center text-sys-muted text-sm italic">
              * ملاحظة: دقة البوصلة تعتمد على حساسات جهازك. يرجى تحريك الجهاز بشكل (8) لمعايرة البوصلة.
            </p>
          </>
        )}
      </div>
    </div>
  );
};
