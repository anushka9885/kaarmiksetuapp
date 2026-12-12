import { motion } from "framer-motion";
import kaamsetuLogo from "@/assets/kaamsetu-logo.png";

const SplashScreen = () => (
  <motion.div
    initial={{ opacity: 1 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0, scale: 0.98 }}
    transition={{ duration: 0.22, ease: "easeOut" }}
    className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-background pointer-events-none"
  >
    <motion.div
      initial={{ scale: 0.9, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
      className="flex flex-col items-center gap-3"
    >
      <img
        src={kaamsetuLogo}
        alt="KaarmikSetu"
        className="w-20 h-20 rounded-3xl shadow-lg"
      />
      <h1 className="text-3xl font-heading font-bold text-primary tracking-tight">
        KaarmikSetu
      </h1>
    </motion.div>
  </motion.div>
);

export default SplashScreen;
