import { useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Home, MessageSquare, Phone, Users, User } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { haptic } from "@/lib/haptics";

interface CustomerAndroidBottomNavProps {
  unreadMessages?: number;
  onOpenMessages?: () => void;
}

export default function CustomerAndroidBottomNav({
  unreadMessages = 0,
  onOpenMessages,
}: CustomerAndroidBottomNavProps) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { t } = useLanguage();

  const items = [
    { key: "home", label: t("common.home"), path: "/customer/dashboard", icon: Home },
    {
      key: "messages",
      label: t("common.messages"),
      path: "/customer/messages",
      icon: MessageSquare,
      badge: unreadMessages,
    },
    { key: "calls", label: t("common.calls"), path: "/customer/calls", icon: Phone },
    { key: "contacts", label: t("common.contactsShort"), path: "/customer/contacts", icon: Users },
    { key: "profile", label: t("common.profile"), path: "/customer/profile", icon: User },
  ];

  return (
    <nav
      aria-label="Customer app navigation"
      className="fixed bottom-0 left-0 right-0 z-40 h-16 bg-card/95 backdrop-blur-lg border-t border-border/80 px-1.5"
    >
      <div className="grid grid-cols-5 h-full max-w-lg mx-auto items-center">
        {items.map((item) => {
          const isActive = pathname === item.path;
          const Icon = item.icon;
          return (
            <motion.button
              key={item.key}
              type="button"
              whileTap={{ scale: 0.92 }}
              transition={{ duration: 0.12 }}
              onClick={() => {
                haptic(10);
                if (item.key === "messages" && onOpenMessages) {
                  onOpenMessages();
                } else {
                  navigate(item.path);
                }
              }}
              aria-current={isActive ? "page" : undefined}
              className="relative flex flex-col items-center justify-center min-h-[48px] px-1 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="relative flex items-center justify-center w-12 h-7 rounded-full">
                {isActive && (
                  <motion.span
                    layoutId="customerAndroidNavPill"
                    transition={{ type: "spring", stiffness: 480, damping: 35 }}
                    className="absolute inset-0 rounded-full bg-primary/15"
                  />
                )}
                <Icon
                  className={`w-[20px] h-[20px] relative z-10 transition-colors ${
                    isActive ? "text-primary" : "text-muted-foreground"
                  }`}
                />
                {(item.badge ?? 0) > 0 && (
                  <span className="absolute -top-1 right-1 z-20 min-w-[16px] h-4 px-1 rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {item.badge! > 9 ? "9+" : item.badge}
                  </span>
                )}
              </span>
              <span
                className={`text-[10px] mt-0.5 leading-none tracking-tight whitespace-nowrap ${
                  isActive
                    ? "font-semibold text-primary"
                    : "font-medium text-muted-foreground"
                }`}
              >
                {item.label}
              </span>
            </motion.button>
          );
        })}
      </div>
    </nav>
  );
}
