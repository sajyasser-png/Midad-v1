import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';

export const Octagram = () => {
  const [isGlowing, setIsGlowing] = useState(false);
  
  const points = [
    { name: "الله جل جلاله", pos: "top" },
    { name: "جبريل عليه السلام", pos: "top-right" },
    { name: "محمد صلى الله عليه وسلم", pos: "top-left" },
    { name: "أبو بكر الصديق", pos: "right" },
    { name: "عمر بن الخطاب", pos: "bottom-right" },
    { name: "عثمان بن عفان", pos: "bottom" },
    { name: "علي بن أبي طالب", pos: "bottom-left" },
    { name: "الحسن والحسين", pos: "left" },
  ];

  return (
    <motion.div 
      className="relative w-[320px] sm:w-[370px] max-w-full h-52 sm:h-56 mx-auto flex items-center justify-center cursor-pointer group px-2"
      onClick={() => setIsGlowing(!isGlowing)}
      whileHover={{ scale: 1.03 }}
      whileTap={{ scale: 0.97 }}
    >
      {/* Dynamic Glow Background */}
      <AnimatePresence>
        {isGlowing && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 0.55, scale: 1.15 }}
            exit={{ opacity: 0, scale: 0.5 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className="absolute w-32 h-32 bg-sys-accent/30 blur-xl rounded-full -z-10"
          />
        )}
      </AnimatePresence>

      {/* Octagram shape layers */}
      <motion.div 
        animate={isGlowing ? { rotate: 405, scale: 1.08 } : { rotate: 45, scale: 1 }}
        transition={{ duration: 0.7, ease: "easeOut" }}
        className="absolute w-20 h-20 sm:w-24 sm:h-24 border-2 border-sys-accent/60 rounded-sm shadow-lg"
      ></motion.div>
      <motion.div 
        animate={isGlowing ? { rotate: 360, scale: 1.08 } : { rotate: 0, scale: 1 }}
        transition={{ duration: 0.7, ease: "easeOut" }}
        className="absolute w-20 h-20 sm:w-24 sm:h-24 border-2 border-sys-accent/60 rounded-sm shadow-lg"
      ></motion.div>
      
      {/* Central point - The "Heart" */}
      <motion.div 
        animate={isGlowing ? { scale: 1.2, opacity: 1 } : { scale: 1, opacity: 0.9 }}
        transition={{ duration: 0.4 }}
        className="absolute w-5 h-5 sm:w-6 sm:h-6 bg-sys-accent rounded-full z-10 shadow-md"
      ></motion.div>

      {/* Decorative Points when glowing */}
      {isGlowing && [...Array(8)].map((_, i) => (
        <motion.div
          key={`particle-${i}`}
          initial={{ opacity: 0, scale: 0, x: 0, y: 0 }}
          animate={{ 
            opacity: 0.75,
            scale: 1,
            x: Math.cos(i * Math.PI / 4) * 52,
            y: Math.sin(i * Math.PI / 4) * 52
          }}
          transition={{ duration: 0.5, delay: i * 0.04 }}
          className="absolute w-2 h-2 bg-sys-accent rounded-full"
        />
      ))}

      {points.map((p, i) => (
        <div 
          key={i} 
          className={`absolute text-sys-text text-[10px] sm:text-[11px] font-kufi font-bold whitespace-nowrap z-20 pointer-events-none ${getPosClass(p.pos)}`}
        >
          {p.name}
        </div>
      ))}
    </motion.div>
  );
};

const getPosClass = (pos: string) => {
  switch (pos) {
    case "top": return "top-1 left-1/2 -translate-x-1/2";
    case "top-right": return "top-7 right-1 sm:right-2";
    case "top-left": return "top-7 left-1 sm:left-2";
    case "right": return "top-1/2 -translate-y-1/2 right-0 sm:right-1";
    case "bottom-right": return "bottom-7 right-1 sm:right-2";
    case "bottom": return "bottom-1 left-1/2 -translate-x-1/2";
    case "bottom-left": return "bottom-7 left-1 sm:left-2";
    case "left": return "top-1/2 -translate-y-1/2 left-0 sm:left-1";
    default: return "";
  }
};
