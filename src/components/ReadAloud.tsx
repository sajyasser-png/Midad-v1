import React, { useState, useRef, useEffect } from 'react';
import { Volume2, VolumeX, Download, Loader2 } from 'lucide-react';
import { generateRecitationStream } from '../services/aiService';

interface ReadAloudProps {
  text: string;
  className?: string;
  buttonClassName?: string;
  lang?: string;
  voiceName?: string;
  showDownload?: boolean;
}

export const ReadAloud: React.FC<ReadAloudProps> = ({ 
  text, 
  className = '', 
  buttonClassName = '', 
  lang = 'ar-SA',
  voiceName,
  showDownload = true
}) => {
  const actualVoiceName = voiceName || localStorage.getItem('ai_recitation_voice') || 'Kore';
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const stopRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      stopRef.current = true;
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const stopAllAudio = () => {
    stopRef.current = true;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    const audioElements = document.querySelectorAll('audio');
    audioElements.forEach(audio => {
      audio.pause();
      audio.currentTime = 0;
    });
    window.dispatchEvent(new CustomEvent('stop_all_audio'));
  };

  const handleReadAloud = async (e: React.MouseEvent) => {
    e.stopPropagation();
    
    if (isSpeaking) {
      stopAllAudio();
      setIsSpeaking(false);
      return;
    }

    stopRef.current = false;
    setIsLoading(true);
    try {
      const stream = generateRecitationStream(text, actualVoiceName);
      
      const audioQueue: string[] = [];
      let isPlaying = false;
      let isFinishedGenerating = false;

      const playNext = () => {
        if (stopRef.current) {
          while(audioQueue.length > 0) {
            const qUrl = audioQueue.shift()!;
            if (qUrl.startsWith('blob:')) URL.revokeObjectURL(qUrl);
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
              if (url.startsWith('blob:')) URL.revokeObjectURL(url);
              playNext();
            }
          };

          audio.onended = callNext;
          audio.onerror = callNext;

          audio.play().catch(err => {
            if (err.name !== 'AbortError') console.error("Audio play error", err);
            callNext();
          });
        } else {
          isPlaying = false;
          if (isFinishedGenerating) {
            setIsSpeaking(false);
          }
        }
      };

      setIsSpeaking(true);
      
      for await (const chunk of stream) {
        if (stopRef.current) {
          while(audioQueue.length > 0) {
            const qUrl = audioQueue.shift()!;
            if (qUrl.startsWith('blob:')) URL.revokeObjectURL(qUrl);
          }
          break;
        }
        
        const audioUrl = `data:audio/wav;base64,${chunk.data}`;
        audioQueue.push(audioUrl);
        
        if (!isPlaying) {
          playNext();
        }
      }
      
      isFinishedGenerating = true;
      if (!isPlaying) {
        setIsSpeaking(false);
      }
      
    } catch (error) {
      console.error("Advanced TTS failed:", error);
      // Fallback to simple TTS
      if ('speechSynthesis' in window) {
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = lang;
        utterance.onend = () => setIsSpeaking(false);
        window.speechSynthesis.speak(utterance);
        setIsSpeaking(true);
      } else {
        setIsSpeaking(false);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownload = (e: React.MouseEvent) => {
    e.stopPropagation();
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `quran_text_${Date.now()}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <span className={`inline-flex items-center ${showDownload ? 'gap-2 sm:gap-3' : 'gap-1'} ${className}`}>
      <button
        onClick={handleReadAloud}
        className={buttonClassName || `p-3 rounded-2xl transition-all shadow-sm border border-sys-border hover:scale-105 cursor-pointer ${isSpeaking ? 'bg-sys-accent text-sys-accent-text' : 'bg-sys-surface-2 text-sys-text hover:bg-sys-surface-3'}`}
        aria-label={isSpeaking ? "إيقاف القراءة" : "قراءة بصوت عالٍ"}
        title={isSpeaking ? "إيقاف القراءة" : "قراءة بصوت عالٍ"}
        disabled={isLoading}
      >
        {isLoading ? <Loader2 size={16} className="animate-spin" /> : isSpeaking ? <VolumeX size={16} /> : <Volume2 size={16} />}
      </button>
      {showDownload && (
        <button
          onClick={handleDownload}
          className={buttonClassName || "p-3 rounded-2xl bg-sys-surface-2 text-sys-text border border-sys-border hover:bg-sys-surface-3 hover:scale-105 transition-all shadow-sm cursor-pointer"}
          title="تنزيل النص"
        >
          <Download size={16} />
        </button>
      )}
    </span>
  );
};
