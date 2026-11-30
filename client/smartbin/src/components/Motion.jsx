import React, { useEffect, useRef, useState } from 'react';
import { motion, animate, useInView } from 'motion/react';
import { DURATION, EASE_OUT, itemVariants, listVariants } from '@/lib/motion';

// Fades and lifts its content into view the first time it scrolls on screen.
export function Reveal({ children, delay = 0, className = '', as = 'div', ...props }) {
  const Comp = motion[as] || motion.div;
  return (
    <Comp
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -60px 0px' }}
      transition={{ duration: DURATION.slow, ease: EASE_OUT, delay }}
      className={className}
      {...props}
    >
      {children}
    </Comp>
  );
}

// A list whose children (StaggerItem) appear one after another.
export function Stagger({ children, className = '', as = 'div', ...props }) {
  const Comp = motion[as] || motion.div;
  return (
    <Comp variants={listVariants} initial="initial" animate="animate" className={className} {...props}>
      {children}
    </Comp>
  );
}

export function StaggerItem({ children, className = '', as = 'div', ...props }) {
  const Comp = motion[as] || motion.div;
  return <Comp variants={itemVariants} className={className} {...props}>{children}</Comp>;
}

// Counts up to `value` when it first appears, and animates between later values.
// `format` turns the in-between number into text (defaults to Indian digit grouping).
export function CountUp({ value, format = (n) => Math.round(n).toLocaleString('en-IN'), duration = 0.8, className = '' }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true });
  const target = Number(value) || 0;
  const [shown, setShown] = useState(0);
  const from = useRef(0);

  useEffect(() => {
    if (!inView) return undefined;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const controls = animate(from.current, target, {
      duration: reduce ? 0 : duration,
      ease: EASE_OUT,
      onUpdate: (v) => setShown(v),
    });
    from.current = target;
    return () => controls.stop();
  }, [inView, target, duration]);

  return <span ref={ref} className={`tabular-nums ${className}`}>{format(shown)}</span>;
}

// A progress bar whose fill grows into place.
export function AnimatedBar({ percent, className = '', barClassName = '' }) {
  const width = `${Math.max(0, Math.min(100, Number(percent) || 0))}%`;
  return (
    <div className={`h-2 bg-muted rounded-full overflow-hidden ${className}`} aria-hidden="true">
      <motion.div
        className={`h-full rounded-full ${barClassName}`}
        initial={{ width: 0 }}
        animate={{ width }}
        transition={{ duration: 0.7, ease: EASE_OUT }}
      />
    </div>
  );
}
