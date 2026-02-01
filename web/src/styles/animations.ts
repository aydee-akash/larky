// Framer Motion Animation Utilities
// Freitag Industrial Design System

import { Variants, Transition } from 'framer-motion';

// === TRANSITIONS ===

export const snappyTransition: Transition = {
  type: 'tween',
  duration: 0.15,
  ease: [0.25, 0.1, 0.25, 1],
};

export const springTransition: Transition = {
  type: 'spring',
  stiffness: 500,
  damping: 30,
};

export const glitchTransition: Transition = {
  type: 'tween',
  duration: 0.1,
  ease: 'linear',
};

// === FADE VARIANTS ===

export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: snappyTransition,
  },
  exit: {
    opacity: 0,
    transition: snappyTransition,
  },
};

export const fadeInUp: Variants = {
  hidden: {
    opacity: 0,
    y: 10,
  },
  visible: {
    opacity: 1,
    y: 0,
    transition: springTransition,
  },
  exit: {
    opacity: 0,
    y: -10,
    transition: snappyTransition,
  },
};

export const fadeInLeft: Variants = {
  hidden: {
    opacity: 0,
    x: -20,
  },
  visible: {
    opacity: 1,
    x: 0,
    transition: springTransition,
  },
  exit: {
    opacity: 0,
    x: 20,
    transition: snappyTransition,
  },
};

export const fadeInRight: Variants = {
  hidden: {
    opacity: 0,
    x: 20,
  },
  visible: {
    opacity: 1,
    x: 0,
    transition: springTransition,
  },
  exit: {
    opacity: 0,
    x: -20,
    transition: snappyTransition,
  },
};

// === SCALE VARIANTS ===

export const scaleIn: Variants = {
  hidden: {
    opacity: 0,
    scale: 0.95,
  },
  visible: {
    opacity: 1,
    scale: 1,
    transition: springTransition,
  },
  exit: {
    opacity: 0,
    scale: 0.95,
    transition: snappyTransition,
  },
};

export const buttonPress: Variants = {
  idle: { scale: 1 },
  pressed: { scale: 0.98 },
};

// === MESSAGE ANIMATIONS ===

export const messageReceived: Variants = {
  hidden: {
    opacity: 0,
    x: -20,
    y: 10,
  },
  visible: {
    opacity: 1,
    x: 0,
    y: 0,
    transition: {
      type: 'spring',
      stiffness: 400,
      damping: 25,
    },
  },
};

export const messageSent: Variants = {
  hidden: {
    opacity: 0,
    x: 20,
    y: 10,
  },
  visible: {
    opacity: 1,
    x: 0,
    y: 0,
    transition: {
      type: 'spring',
      stiffness: 400,
      damping: 25,
    },
  },
};

// === STAGGER CHILDREN ===

export const staggerContainer: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
      delayChildren: 0.1,
    },
  },
};

export const staggerItem: Variants = {
  hidden: {
    opacity: 0,
    y: 10,
  },
  visible: {
    opacity: 1,
    y: 0,
    transition: springTransition,
  },
};

// === MODAL ANIMATIONS ===

export const modalOverlay: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: 0.2 },
  },
  exit: {
    opacity: 0,
    transition: { duration: 0.15 },
  },
};

export const modalContent: Variants = {
  hidden: {
    opacity: 0,
    scale: 0.96,
    y: 10,
  },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: {
      type: 'spring',
      stiffness: 400,
      damping: 30,
    },
  },
  exit: {
    opacity: 0,
    scale: 0.96,
    y: 10,
    transition: { duration: 0.15 },
  },
};

// === INDUSTRIAL EFFECTS ===

export const glitchVariants: Variants = {
  idle: {
    x: 0,
    y: 0,
  },
  glitch: {
    x: [0, -2, 2, -2, 0],
    y: [0, 2, -2, 2, 0],
    transition: {
      duration: 0.2,
      ease: 'linear',
    },
  },
};

export const flashVariants: Variants = {
  idle: {
    backgroundColor: 'transparent',
  },
  flash: {
    backgroundColor: ['transparent', 'rgba(0, 255, 0, 0.2)', 'transparent'],
    transition: {
      duration: 0.3,
      ease: 'easeOut',
    },
  },
};

export const pulseVariants: Variants = {
  idle: {
    opacity: 1,
    scale: 1,
  },
  pulse: {
    opacity: [1, 0.7, 1],
    scale: [1, 1.02, 1],
    transition: {
      duration: 0.5,
      ease: 'easeInOut',
    },
  },
};

// === SIDEBAR ANIMATIONS ===

export const sidebarItem: Variants = {
  hidden: {
    opacity: 0,
    x: -10,
  },
  visible: {
    opacity: 1,
    x: 0,
    transition: springTransition,
  },
  hover: {
    x: 4,
    transition: snappyTransition,
  },
};

// === PROGRESS ANIMATIONS ===

export const progressBar: Variants = {
  hidden: {
    scaleX: 0,
    originX: 0,
  },
  visible: (progress: number) => ({
    scaleX: progress / 100,
    transition: {
      type: 'spring',
      stiffness: 100,
      damping: 20,
    },
  }),
};

export const segmentedProgress: Variants = {
  hidden: {
    opacity: 0,
    scale: 0,
  },
  visible: (i: number) => ({
    opacity: 1,
    scale: 1,
    transition: {
      delay: i * 0.1,
      type: 'spring',
      stiffness: 400,
      damping: 25,
    },
  }),
};

// === CARD ANIMATIONS ===

export const cardHover: Variants = {
  idle: {
    borderColor: 'var(--border-color)',
  },
  hover: {
    borderColor: 'var(--neon)',
    transition: snappyTransition,
  },
};

// === TYPING INDICATOR ===

export const typingDot: Variants = {
  idle: {
    opacity: 0.3,
    y: 0,
  },
  animate: (i: number) => ({
    opacity: [0.3, 1, 0.3],
    y: [0, -4, 0],
    transition: {
      duration: 0.8,
      repeat: Infinity,
      delay: i * 0.15,
    },
  }),
};

// === NOTIFICATION ANIMATIONS ===

export const notification: Variants = {
  hidden: {
    opacity: 0,
    y: -20,
    x: 20,
  },
  visible: {
    opacity: 1,
    y: 0,
    x: 0,
    transition: springTransition,
  },
  exit: {
    opacity: 0,
    x: 20,
    transition: snappyTransition,
  },
};

// === TOOLTIP ANIMATIONS ===

export const tooltip: Variants = {
  hidden: {
    opacity: 0,
    scale: 0.95,
    y: 5,
  },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: {
      type: 'spring',
      stiffness: 500,
      damping: 30,
    },
  },
  exit: {
    opacity: 0,
    scale: 0.95,
    transition: { duration: 0.1 },
  },
};

// === PAGE TRANSITIONS ===

export const pageTransition: Variants = {
  hidden: {
    opacity: 0,
  },
  visible: {
    opacity: 1,
    transition: {
      duration: 0.3,
      when: 'beforeChildren',
      staggerChildren: 0.1,
    },
  },
  exit: {
    opacity: 0,
    transition: {
      duration: 0.2,
    },
  },
};

// === HELPER FUNCTIONS ===

export const getDelayedTransition = (delay: number): Transition => ({
  ...springTransition,
  delay,
});

export const getStaggeredVariants = (staggerDelay: number = 0.05): Variants => ({
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: staggerDelay,
    },
  },
});
