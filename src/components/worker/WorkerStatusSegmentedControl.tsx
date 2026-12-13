import { motion } from "framer-motion";
import { CheckCircle2, Clock3, CircleSlash } from "lucide-react";
import type { WorkerStatus } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { WORKER_STATUS_OPTIONS } from "@/lib/workerDashboardMetrics";
import { haptic } from "@/lib/haptics";

interface WorkerStatusSegmentedControlProps {
  value?: WorkerStatus;
  onChange: (status: WorkerStatus) => void;
}

const STATUS_ICONS: Record<WorkerStatus, typeof CheckCircle2> = {
  available: CheckCircle2,
  busy: Clock3,
  offline: CircleSlash,
};

const STATUS_ACTIVE_STYLES: Record<WorkerStatus, string> = {
  available: "text-emerald-700 dark:text-emerald-300",
  busy: "text-amber-700 dark:text-amber-300",
  offline: "text-foreground",
};

const STATUS_PILL_BG: Record<WorkerStatus, string> = {
  available: "bg-emerald-500/15 border border-emerald-500/30 shadow-sm",
  busy: "bg-amber-500/15 border border-amber-500/30 shadow-sm",
  offline: "bg-card border border-border shadow-sm",
};

export default function WorkerStatusSegmentedControl({
  value = "offline",
  onChange,
}: WorkerStatusSegmentedControlProps) {
  const { t } = useLanguage();

  return (
    <div
      role="radiogroup"
      aria-label={t("dash.status")}
      className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-muted/80 border border-border/60"
    >
      {WORKER_STATUS_OPTIONS.map((option) => {
        const isActive = value === option.value;
        const Icon = STATUS_ICONS[option.value];
        return (
          <motion.button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={isActive}
            whileTap={{ scale: 0.96 }}
            transition={{ duration: 0.14 }}
            onClick={() => {
              if (!isActive) {
                haptic(15);
                onChange(option.value);
              }
            }}
            className={`relative min-h-[44px] px-3 py-2 rounded-xl flex items-center justify-center gap-1.5 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              isActive
                ? STATUS_ACTIVE_STYLES[option.value]
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {isActive && (
              <motion.span
                layoutId="workerAvailabilityPill"
                transition={{ type: "spring", stiffness: 460, damping: 34 }}
                className={`absolute inset-0 rounded-xl ${STATUS_PILL_BG[option.value]}`}
              />
            )}
            <Icon className="w-4 h-4 relative z-10 shrink-0" />
            <span className="relative z-10">{t(`status.${option.value}`)}</span>
          </motion.button>
        );
      })}
    </div>
  );
}
