import { useEffect, useMemo, useState } from "react";
import { Bell, CheckCircle2, Loader2, MessageSquare, Star, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  areAllNotificationsSelected,
  toggleNotificationSelection,
  toggleSelectAllNotifications,
  type UserNotificationItem,
} from "@/lib/notificationModel";

interface NotificationsPopoverProps {
  notifications: UserNotificationItem[];
  unseenCount: number;
  lastSeenAt: number;
  title: string;
  emptyText: string;
  formatTimeAgo: (date: Date) => string;
  onOpenNotifications: () => void;
  onSelectNotification: (notification: UserNotificationItem) => void;
  onDeleteNotifications: (ids: string[]) => Promise<void>;
  triggerClassName?: string;
}

const NotificationsPopover = ({
  notifications,
  unseenCount,
  lastSeenAt,
  title,
  emptyText,
  formatTimeAgo,
  onOpenNotifications,
  onSelectNotification,
  onDeleteNotifications,
  triggerClassName = "relative rounded-xl",
}: NotificationsPopoverProps) => {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [deleting, setDeleting] = useState(false);

  const allIds = useMemo(() => notifications.map((n) => n.id), [notifications]);
  const allIdSet = useMemo(() => new Set(allIds), [allIds]);

  useEffect(() => {
    setSelectedIds((prev) => {
      if (prev.size === 0) return prev;
      const next = new Set<string>();
      prev.forEach((id) => {
        if (allIdSet.has(id)) next.add(id);
      });
      return next.size === prev.size ? prev : next;
    });
  }, [allIdSet]);

  const allSelected = areAllNotificationsSelected(selectedIds, allIds);
  const selectedCount = selectedIds.size;

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) {
      onOpenNotifications();
    } else {
      setSelectedIds(new Set());
    }
  };

  const handleToggleOne = (id: string) => {
    setSelectedIds((prev) => toggleNotificationSelection(prev, id));
  };

  const handleToggleSelectAll = () => {
    setSelectedIds((prev) => toggleSelectAllNotifications(prev, allIds));
  };

  const handleDeleteSelected = async () => {
    if (selectedIds.size === 0 || deleting) return;
    const idsToDelete = Array.from(selectedIds);
    setDeleting(true);
    try {
      await onDeleteNotifications(idsToDelete);
      setSelectedIds(new Set());
    } finally {
      setDeleting(false);
    }
  };

  const renderKindIcon = (kind: UserNotificationItem["kind"]) => {
    if (kind === "completed") {
      return (
        <div className="w-8 h-8 rounded-full bg-emerald-500/12 flex items-center justify-center shrink-0">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
        </div>
      );
    }
    if (kind === "rated") {
      return (
        <div className="w-8 h-8 rounded-full bg-amber-500/12 flex items-center justify-center shrink-0">
          <Star className="w-4 h-4 text-amber-500" />
        </div>
      );
    }
    return (
      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
        <MessageSquare className="w-4 h-4 text-primary" />
      </div>
    );
  };

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Notifications"
          className={triggerClassName}
        >
          <Bell className="w-5 h-5" />
          {unseenCount > 0 && (
            <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-destructive text-destructive-foreground text-[10px] flex items-center justify-center font-bold tabular-nums">
              {unseenCount > 99 ? "99+" : unseenCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-[calc(100vw-1.5rem)] max-w-[380px] p-0 rounded-2xl overflow-hidden bg-popover shadow-xl"
        align="end"
      >
        <div className="px-3.5 py-3 border-b border-border flex items-center justify-between gap-2">
          <h4 className="font-heading font-semibold text-foreground text-sm">
            {title}
          </h4>
          <span className="text-[11px] text-muted-foreground tabular-nums">
            {notifications.length}{" "}
            {notifications.length === 1 ? t("notif.singular") : t("notif.plural")}
          </span>
        </div>

        {notifications.length > 0 && (
          <div className="px-3.5 py-2 border-b border-border bg-muted/40 flex items-center justify-between gap-2">
            <label
              htmlFor="notifications-select-all"
              className="inline-flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer select-none"
            >
              <Checkbox
                id="notifications-select-all"
                checked={allSelected}
                onCheckedChange={handleToggleSelectAll}
                aria-label={t("notif.selectAll")}
                disabled={deleting}
                className="rounded-[4px]"
              />
              <span>
                {selectedCount > 0 && !allSelected
                  ? `${t("notif.selectAll")} (${selectedCount} ${t("notif.selected")})`
                  : t("notif.selectAll")}
              </span>
            </label>

            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => void handleDeleteSelected()}
              disabled={selectedCount === 0 || deleting}
              aria-label={
                allSelected && selectedCount > 0
                  ? t("notif.deleteAll")
                  : t("notif.delete")
              }
              className="h-7 px-2.5 text-xs gap-1.5 rounded-lg"
            >
              {deleting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Trash2 className="w-3.5 h-3.5" />
              )}
              <span>
                {deleting
                  ? t("notif.deleting")
                  : allSelected && selectedCount > 0
                    ? `${t("notif.deleteAll")} (${selectedCount})`
                    : selectedCount > 0
                      ? `${t("notif.delete")} (${selectedCount})`
                      : t("notif.delete")}
              </span>
            </Button>
          </div>
        )}

        <div className="max-h-80 overflow-y-auto divide-y divide-border/50">
          {notifications.length > 0 ? (
            notifications.map((item) => {
              const isSelected = selectedIds.has(item.id);
              const isUnread = item.timestamp.getTime() > lastSeenAt;
              return (
                <div
                  key={item.id}
                  data-notification-id={item.id}
                  className={`flex items-start gap-2.5 px-3.5 py-2.5 transition-colors ${
                    isSelected
                      ? "bg-destructive/5"
                      : isUnread
                        ? "bg-primary/[0.04] hover:bg-muted/60"
                        : "hover:bg-muted/60"
                  }`}
                >
                  <div className="pt-1.5 shrink-0">
                    <Checkbox
                      checked={isSelected}
                      onCheckedChange={() => handleToggleOne(item.id)}
                      aria-label={`Select notification from ${item.senderName}: ${item.text}`}
                      disabled={deleting}
                      className="rounded-[4px]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      onSelectNotification(item);
                    }}
                    className="flex items-start gap-2.5 flex-1 min-w-0 text-left rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {renderKindIcon(item.kind)}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-medium text-foreground truncate flex items-center gap-1.5">
                          <span className="truncate">{item.senderName}</span>
                          {isUnread && (
                            <span
                              className="w-1.5 h-1.5 rounded-full bg-primary shrink-0"
                              aria-label="Unread"
                            />
                          )}
                        </p>
                        <span className="text-[11px] text-muted-foreground shrink-0 tabular-nums">
                          {formatTimeAgo(item.timestamp)}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5 break-words">
                        {item.text}
                      </p>
                    </div>
                  </button>
                </div>
              );
            })
          ) : (
            <div className="p-6 text-center text-muted-foreground text-sm">
              {emptyText}
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
};

export default NotificationsPopover;
