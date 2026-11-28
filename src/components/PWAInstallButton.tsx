import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <motion.button
        type="button"
        onClick={install}
        whileHover={{ scale: 1.03 }}
        whileTap={{ scale: 0.96 }}
        className="flex min-h-[44px] items-center gap-2 rounded-xl border border-cyan-400/50 bg-[#0b1f38]/90 px-4 py-2 text-sm font-semibold text-cyan-200 transition-colors hover:border-cyan-300 hover:bg-[#112d52]"
      >
        <Download className="h-4 w-4 text-cyan-300" />
        Install Offline App
      </motion.button>
    );
  }

  if (isIOS) {
    return (
      <>
        <motion.button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.96 }}
          className="flex min-h-[44px] items-center gap-2 rounded-xl border border-cyan-400/40 bg-[#0b1f38]/90 px-4 py-2 text-sm font-semibold text-cyan-200 transition-colors hover:border-cyan-300"
        >
          <Smartphone className="h-4 w-4 text-cyan-300" />
          Install Offline
        </motion.button>

        <AnimatePresence>
          {showIOSGuide && (
            <motion.div
              key="ios-install-modal"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.93, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 6 }}
                transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                className="w-full max-w-sm rounded-2xl border border-cyan-400/30 bg-[#0c1d36] p-6 text-slate-100 shadow-2xl"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-white">Install on iPhone / iPad</h3>
                  <motion.button
                    type="button"
                    onClick={() => setShowIOSGuide(false)}
                    whileHover={{ scale: 1.06 }}
                    whileTap={{ scale: 0.94 }}
                    className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-slate-300 transition-colors hover:text-white"
                    aria-label="Close"
                  >
                    <X className="h-4 w-4" />
                  </motion.button>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-slate-300">
                  Play 100% offline anytime from your home screen:
                </p>
                <ol className="mt-3 space-y-2 text-sm text-cyan-100">
                  <li>1. Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.</li>
                  <li>2. Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                </ol>
                <motion.button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  className="mt-5 w-full rounded-xl bg-cyan-500 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-cyan-400"
                >
                  Got It
                </motion.button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </>
    );
  }

  return null;
};
