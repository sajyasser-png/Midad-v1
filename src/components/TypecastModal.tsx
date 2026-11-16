import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, ExternalLink, Play } from 'lucide-react';

interface TypecastModalProps {
  isOpen: boolean;
  onClose: () => void;
  text: string;
}

export const TypecastModal: React.FC<TypecastModalProps> = ({ isOpen, onClose, text }) => {
  const [showText, setShowText] = useState(true);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div 
          key="typecast-modal" 
          className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4" 
          dir="rtl"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div
            onClick={onClose}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="relative w-full max-w-5xl h-[90vh] bg-sys-surface text-sys-text border border-sys-border rounded-2xl shadow-2xl overflow-hidden flex flex-col"
          >
            {/* Header */}
            <div className="flex items-center justify-between p-3 sm:p-4 border-b border-sys-border bg-sys-surface z-10">
              <div className="flex items-center gap-2">
                <button
                  onClick={onClose}
                  className="p-2 hover:bg-sys-surface-2 rounded-full transition-colors text-sys-muted cursor-pointer"
                >
                  <X size={20} />
                </button>
                <button
                  onClick={() => setShowText(!showText)}
                  className="px-3 py-1.5 bg-sys-accent-soft text-sys-accent border border-sys-accent-border rounded-lg text-sm font-bold hover:opacity-90 transition-opacity cursor-pointer"
                >
                  {showText ? 'إخفاء النص' : 'إظهار النص'}
                </button>
              </div>
              
              <a
                href="https://typecast.ai/text-to-speech/"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-sys-text font-bold hover:text-sys-accent transition-colors sm:text-lg text-base"
              >
                <span>مساحة عمل Typecast.ai</span>
                <ExternalLink size={18} className="text-sys-accent" />
              </a>
            </div>

            {/* Text Display */}
            <AnimatePresence>
              {showText && (
                <motion.div
                  key="typecast-text"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="border-b border-sys-border bg-sys-surface z-10"
                >
                  <div className="p-3 sm:p-4 flex items-center gap-3">
                    <button 
                      onClick={() => {
                        if (navigator.clipboard && navigator.clipboard.writeText) {
                          navigator.clipboard.writeText(text).catch(console.error);
                        }
                      }}
                      className="flex-shrink-0 flex items-center gap-2 px-4 py-2.5 bg-sys-accent hover:opacity-90 text-sys-accent-text rounded-lg text-sm font-bold transition-opacity shadow-sm cursor-pointer"
                    >
                      <Play size={16} className="fill-current" />
                      <span>نسخ وتشغيل</span>
                    </button>
                    <div className="flex-1 p-2.5 bg-sys-field text-sys-field-text rounded-xl text-sm max-h-24 overflow-y-auto border border-sys-border font-vazir leading-relaxed">
                      {text}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Iframe */}
            <div className="flex-1 w-full bg-sys-canvas relative">
              <iframe
                src="https://typecast.ai/text-to-speech/"
                className="absolute inset-0 w-full h-full border-0"
                title="Typecast Workspace"
                referrerPolicy="no-referrer"
                sandbox="allow-same-origin allow-scripts allow-popups allow-forms"
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
