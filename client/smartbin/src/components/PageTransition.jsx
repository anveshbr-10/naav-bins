import React from 'react';
import { useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import { pageVariants } from '@/lib/motion';

// Fades page content in after each route change. Keyed by path so it replays on navigation.
// The transform ends at `none`, so fixed-position children and Leaflet maps are unaffected.
export default function PageTransition({ children, className = '' }) {
  const { pathname } = useLocation();
  return (
    <motion.div key={pathname} variants={pageVariants} initial="initial" animate="animate" className={className}>
      {children}
    </motion.div>
  );
}
