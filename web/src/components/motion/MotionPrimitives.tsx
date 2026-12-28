import { ReactNode } from 'react'
import { motion, useScroll, useSpring, HTMLMotionProps } from 'framer-motion'

export const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1]

export const SPRING_CRISP = {
  type: 'spring' as const,
  stiffness: 380,
  damping: 30,
  mass: 0.8,
}

interface RevealProps extends HTMLMotionProps<'div'> {
  children: ReactNode
  delay?: number
  y?: number
  once?: boolean
}

/** Crisp editorial scroll/mount reveal */
export function Reveal({ children, delay = 0, y = 20, once = true, className, ...props }: RevealProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once, amount: 'some' }}
      transition={{ duration: 0.55, delay, ease: EDITORIAL_EASE }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  )
}

interface StaggerProps extends HTMLMotionProps<'div'> {
  children: ReactNode
  stagger?: number
  delayChildren?: number
}

/** Container that staggers editorial reveals across child items */
export function StaggerGrid({ children, stagger = 0.06, delayChildren = 0.05, className, ...props }: StaggerProps) {
  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 'some' }}
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: stagger,
            delayChildren,
          },
        },
      }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  )
}

export function StaggerItem({ children, className, ...props }: HTMLMotionProps<'div'>) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 18 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.48, ease: EDITORIAL_EASE },
        },
      }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  )
}

/** Subtle spring hover lift card wrapper */
export function KineticLift({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div
      whileHover={{ y: -4, transition: SPRING_CRISP }}
      whileTap={{ scale: 0.99 }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

/** Smooth page mount transition — never hides content at opacity 0 if interrupted */
export function PageTransition({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0.96, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

/** Hairline scroll reading indicator across the top edge */
export function ScrollProgressBar() {
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 200,
    damping: 30,
    restDelta: 0.001,
  })
  return (
    <motion.div
      style={{ scaleX, transformOrigin: '0% 50%' }}
      className="fixed top-0 left-0 right-0 h-[3px] bg-primary-500 z-50 pointer-events-none"
      aria-hidden="true"
    />
  )
}

/** Geometric pulsing brand status dot */
export function StatusPulse({ label }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="relative flex h-2.5 w-2.5">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary-400 opacity-75" />
        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-primary-500" />
      </span>
      {label && <span>{label}</span>}
    </span>
  )
}
