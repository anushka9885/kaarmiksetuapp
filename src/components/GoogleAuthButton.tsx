import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

interface GoogleAuthButtonProps {
  mode: "signin" | "signup";
  disabled?: boolean;
  onBeforeAuth?: () => boolean;
}

function GoogleIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export default function GoogleAuthButton({ mode, disabled = false, onBeforeAuth }: GoogleAuthButtonProps) {
  const { loginWithGoogle } = useAuth();
  const { t } = useLanguage();
  const [isLoading, setIsLoading] = useState(false);

  const handleClick = async () => {
    if (onBeforeAuth && !onBeforeAuth()) {
      return;
    }

    setIsLoading(true);
    try {
      await loginWithGoogle();
      toast.success(
        mode === "signup"
          ? "Signed in with Google! Welcome to KaarmikSetu!"
          : "Signed in with Google!"
      );
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Google authentication failed";
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <div className="relative my-5">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t border-border" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-card px-2.5 text-muted-foreground">{t("common.or")}</span>
        </div>
      </div>

      <Button
        type="button"
        variant="outline"
        className="w-full gap-2.5 h-10 bg-background/80 hover:bg-muted/80 border-border font-medium"
        onClick={handleClick}
        disabled={disabled || isLoading}
      >
        {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <GoogleIcon />}
        <span>{t("auth.continueGoogle")}</span>
      </Button>
    </>
  );
}
