import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer className="w-full py-6 mt-auto border-t border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container flex flex-col items-center justify-center gap-4 text-center mx-auto px-4 md:flex-row md:gap-8">
        <p className="text-sm text-muted-foreground leading-loose md:text-left">
          © 2026 KaarmikSetu. All rights reserved.
        </p>
        <div className="flex gap-4 text-sm text-muted-foreground">
          <Link to="/privacy" className="hover:text-primary transition-colors hover:underline underline-offset-4">Privacy Policy</Link>
          <Link to="/terms" className="hover:text-primary transition-colors hover:underline underline-offset-4">Terms & Conditions</Link>
        </div>
      </div>
    </footer>
  );
}
