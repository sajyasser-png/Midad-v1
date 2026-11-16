import { motion, AnimatePresence } from 'motion/react';
import { X, BookOpen, Book, Mic, Settings2, Compass, Heart, Sparkles, Navigation, Monitor } from 'lucide-react';

interface UserGuideProps {
  show: boolean;
  onClose: () => void;
}

export const UserGuide = ({ show, onClose }: UserGuideProps) => {
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.9, y: 20, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.9, y: 20, opacity: 0 }}
            className="bg-sys-surface text-sys-text rounded-[2.5rem] w-full max-w-2xl max-h-[85vh] overflow-hidden shadow-2xl border border-sys-border"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="p-6 border-b border-sys-border flex justify-between items-center bg-sys-surface-2">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-sys-accent-soft text-sys-accent rounded-2xl shadow-inner">
                  <BookOpen size={24} />
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-sys-text">دليل المستخدم الشامل</h2>
                  <p className="text-sm text-sys-muted">كيفية الاستخدام والتحكم في تطبيق القرآن الكريم</p>
                </div>
              </div>
              <button 
                onClick={onClose}
                className="p-2.5 hover:bg-sys-surface-3 rounded-2xl transition-all text-sys-muted hover:text-sys-text active:scale-90 cursor-pointer"
              >
                <X size={24} />
              </button>
            </div>

            {/* Content */}
            <div className="p-8 overflow-y-auto max-h-[calc(85vh-100px)] custom-scrollbar text-right" dir="rtl">
              
              {/* Introduction */}
              <section className="mb-12">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-1.5 h-8 bg-sys-accent rounded-full"></div>
                  <h3 className="text-2xl font-bold text-sys-text">مرحباً بك في "مداد الرحمن"</h3>
                </div>
                <p className="text-lg leading-relaxed text-sys-muted font-vazir">
                  هذا التطبيق ليس مجرد مصحف رقمي، بل هو رفيق ذكي لرحلتك مع كتاب الله. تم تصميمه ليكون "محراباً" إلكترونياً يجمع بين قدسية النص وذكاء التقنية، ليوفر لك تجربة تدبر فريدة وعميقة.
                </p>
                <div className="mt-4 p-4 bg-emerald-500/10 rounded-2xl border border-emerald-500/25">
                  <p className="text-sm font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
                    <Sparkles size={16} /> تحديث احترافي:
                  </p>
                  <p className="text-sm text-sys-muted mt-1">
                    تتبع المنصة سمة نظام جهازك تلقائياً بالكامل (Canvas / AccentColor / الوضع الداكن والفاتح) مع سكرولات احترافية وتحسينات بصرية تضمن راحة العين وسهولة التنقل.
                  </p>
                </div>
              </section>

              {/* Core Features Grid */}
              <section className="mb-12">
                <div className="flex items-center gap-3 mb-8">
                  <div className="w-1.5 h-8 bg-sys-accent rounded-full"></div>
                  <h3 className="text-2xl font-bold text-sys-text">الميزات الذكية وكيفية استخدامها</h3>
                </div>
                
                <div className="grid gap-8">
                  {/* AI Assistant - Draggable */}
                  <div className="group bg-sys-accent-soft p-8 rounded-[2.5rem] border border-sys-accent-border hover:shadow-xl transition-all duration-500 relative overflow-hidden">
                    <div className="flex items-start gap-6 relative z-10">
                      <div className="p-4 bg-sys-accent rounded-2xl shadow-lg text-sys-accent-text group-hover:rotate-12 transition-transform">
                        <Sparkles size={28} />
                      </div>
                      <div className="flex-1">
                        <h4 className="font-bold text-2xl text-sys-text mb-3">المساعد الذكي (AI Hub)</h4>
                        <p className="text-sys-muted leading-relaxed text-lg mb-4">
                          بوابتك للتدبر العميق. اسأل عن معاني الآيات، أسباب النزول، أو اطلب تلخيصاً لموضوعات السورة.
                        </p>
                        <div className="bg-sys-surface p-4 rounded-2xl border border-sys-border">
                          <p className="text-sm font-bold text-sys-text flex items-center gap-2">
                            <Compass size={16} className="text-sys-accent" /> سر ذكي:
                          </p>
                          <p className="text-sm text-sys-muted mt-1">
                            يمكنك تحريك زر المساعد في أي مكان على الشاشة! <strong>اضغط عليه مطولاً</strong> ثم اسحبه للموضع الذي يريحك أثناء القراءة.
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Ayah Context Menu */}
                  <div className="group bg-sys-surface-2 p-8 rounded-[2.5rem] border border-sys-border hover:border-sys-accent-border transition-all duration-300">
                    <div className="flex items-start gap-6">
                      <div className="p-4 bg-sys-surface rounded-2xl shadow-sm text-sys-accent group-hover:scale-110 transition-transform border border-sys-border">
                        <Navigation size={28} />
                      </div>
                      <div className="flex-1">
                        <h4 className="font-bold text-2xl text-sys-text mb-3">قائمة الخيارات السريعة للآية</h4>
                        <p className="text-sys-muted leading-relaxed text-lg">
                          <strong>اضغط مطولاً</strong> على أي آية (أو انقر بزر الفأرة الأيمن) لتظهر لك قائمة سريعة:
                        </p>
                        <ul className="mt-4 space-y-2 text-sys-muted list-disc list-inside pr-4">
                          <li>تحليل القراءات العشر المتواترة للآية.</li>
                          <li>الوصول الفوري لتفاسير كبار العلماء (ابن كثير، الطبري، إلخ).</li>
                          <li>طلب تفسير فوري مدعوم بالذكاء الاصطناعي.</li>
                        </ul>
                        <div className="mt-4 bg-emerald-500/10 p-4 rounded-2xl border border-emerald-500/25">
                          <p className="text-sm font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
                            <Book size={16} /> ميزة جديدة:
                          </p>
                          <p className="text-sm text-sys-muted mt-1">
                            التفاسير تفتح الآن مباشرة في <strong>نافذة المساعد الذكي</strong>! هذا يسمح لك بمتابعة القراءة والرجوع للتفسير في أي وقت دون مغادرة موضعك في السورة.
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Noor UI */}
                  <div className="group bg-sys-surface-2 p-8 rounded-[2.5rem] border border-sys-border hover:border-sys-accent-border transition-all duration-300">
                    <div className="flex items-start gap-6">
                      <div className="p-4 bg-sys-surface rounded-2xl shadow-sm text-sys-accent group-hover:scale-110 transition-transform border border-sys-border">
                        <Monitor size={28} />
                      </div>
                      <div className="flex-1">
                        <h4 className="font-bold text-2xl text-sys-text mb-3">تجربة النظام الموحدة (System Theme)</h4>
                        <p className="text-sys-muted leading-relaxed text-lg">
                          تتكيف المنصة بالكامل مع سمة جهازك ونظامك (الوضع الفاتح والداكن ولون التمييز وتباين النظام)، مما يخلق بيئة بصرية مريحة تساعدك على التدبر في آيات الله بوضوح وهدوء.
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Octagram */}
                  <div className="group bg-sys-surface-2 p-8 rounded-[2.5rem] border border-sys-border hover:border-sys-accent-border transition-all duration-300">
                    <div className="flex items-start gap-6">
                      <div className="p-4 bg-sys-surface rounded-2xl shadow-sm text-sys-accent group-hover:scale-110 transition-transform border border-sys-border">
                        <Settings2 size={28} />
                      </div>
                      <div className="flex-1">
                        <h4 className="font-bold text-2xl text-sys-text mb-3">النجمة الثمانية التفاعلية</h4>
                        <p className="text-sys-muted leading-relaxed text-lg">
                          في أعلى الصفحة، ستجد نجمة ثمانية مزخرفة بالخط الكوفي. جرب النقر على النجمة لتشاهد تأثيرات التوهج المستمدة من لون نظامك.
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Search & Voice */}
                  <div className="group bg-sys-surface-2 p-8 rounded-[2.5rem] border border-sys-border hover:border-sys-accent-border transition-all duration-300">
                    <div className="flex items-start gap-6">
                      <div className="p-4 bg-sys-surface rounded-2xl shadow-sm text-sys-accent group-hover:scale-110 transition-transform border border-sys-border">
                        <Mic size={28} />
                      </div>
                      <div className="flex-1">
                        <h4 className="font-bold text-2xl text-sys-text mb-3">البحث الصوتي والنصي</h4>
                        <p className="text-sys-muted leading-relaxed text-lg">
                          ابحث عن السور أو الآيات بكتابة أسمائها أو أرقامها. كما يمكنك استخدام <strong>البحث الصوتي</strong> بالضغط على أيقونة الميكروفون والتحدث مباشرة، وسيقوم التطبيق بالتعرف على طلبك فوراً.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* Quick Tips */}
              <section className="mb-12">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-1.5 h-8 bg-sys-accent rounded-full"></div>
                  <h3 className="text-2xl font-bold text-sys-text">نصائح سريعة</h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-5 bg-sys-surface-2 rounded-2xl border border-sys-border">
                    <p className="text-sys-text font-bold mb-1">تغيير الخط والحجم</p>
                    <p className="text-sm text-sys-muted">من قائمة الإعدادات، يمكنك اختيار نوع الخط العربي الذي يريح عينك وتعديل حجمه.</p>
                  </div>
                  <div className="p-5 bg-sys-surface-2 rounded-2xl border border-sys-border">
                    <p className="text-sys-text font-bold mb-1">سمة النظام والوضع الليلي</p>
                    <p className="text-sm text-sys-muted">استخدم زر السمة للتبديل بين اتباع نظام الجهاز تلقائياً أو الوضع الفاتح/الداكن.</p>
                  </div>
                  <div className="p-5 bg-sys-surface-2 rounded-2xl border border-sys-border">
                    <p className="text-sys-text font-bold mb-1">المحفوظات (Bookmarks)</p>
                    <p className="text-sm text-sys-muted">اضغط على أيقونة النجمة بجانب أي آية لحفظها والرجوع إليها لاحقاً من قسم المحفوظات.</p>
                  </div>
                  <div className="p-5 bg-sys-surface-2 rounded-2xl border border-sys-border">
                    <p className="text-sys-text font-bold mb-1">مشاركة الآيات</p>
                    <p className="text-sm text-sys-muted">يمكنك نسخ نص الآية أو مشاركتها مباشرة مع أصدقائك عبر وسائل التواصل الاجتماعي.</p>
                  </div>
                </div>
              </section>

              {/* Footer Quote */}
              <div className="mt-12 bg-sys-surface-2 p-10 rounded-[3rem] text-center border-2 border-dashed border-sys-border-strong relative overflow-hidden">
                <div className="absolute -top-10 -left-10 text-sys-accent/15 rotate-12">
                  <Heart size={150} fill="currentColor" />
                </div>
                <p className="text-3xl font-bold text-sys-text mb-4 relative z-10 font-quran">
                  "خيركم من تعلم القرآن وعلمه"
                </p>
                <p className="text-sys-muted text-lg relative z-10">
                  نسأل الله أن يجعل هذا العمل خالصاً لوجهه الكريم، وأن يكون حجة لنا لا علينا.
                </p>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
