import { WifiOff } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";

export default function OfflineBanner() {
  const online = useOnlineStatus();
  return (
    <AnimatePresence>
      {!online && (
        <motion.div
          initial={{ y: -40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -40, opacity: 0 }}
          className="fixed top-0 left-0 right-0 z-[60] bg-destructive text-destructive-foreground text-sm py-2 px-4 flex items-center justify-center gap-2 shadow"
        >
          <WifiOff className="w-4 h-4" />
          You are offline. Please check connection.
        </motion.div>
      )}
    </AnimatePresence>
  );
}
