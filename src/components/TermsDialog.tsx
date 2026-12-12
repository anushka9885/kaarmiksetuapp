import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";

export default function TermsDialog({ children }: { children: React.ReactNode }) {
  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-lg max-h-[80vh]">
        <DialogHeader>
          <DialogTitle className="font-heading">Terms & Conditions</DialogTitle>
        </DialogHeader>
        <ScrollArea className="h-[60vh] pr-4">
          <div className="space-y-4 text-sm text-muted-foreground">
            <h3 className="font-semibold text-foreground">1. Acceptance of Terms</h3>
            <p>By accessing and using KaarmikSetu, you agree to be bound by these Terms and Conditions. If you do not agree, please do not use our platform.</p>

            <h3 className="font-semibold text-foreground">2. User Accounts</h3>
            <p>You must provide accurate information during registration. You are responsible for maintaining the confidentiality of your account credentials. You must be at least 18 years old to use this service.</p>

            <h3 className="font-semibold text-foreground">3. Worker Responsibilities</h3>
            <p>Workers must provide accurate information about their skills and experience. Workers are responsible for the quality of work delivered. Workers must maintain professional conduct with all customers.</p>

            <h3 className="font-semibold text-foreground">4. Customer Responsibilities</h3>
            <p>Customers must provide clear descriptions of work required. Customers must treat workers with respect and dignity. Payment for services should be made as agreed upon.</p>

            <h3 className="font-semibold text-foreground">5. Platform Usage</h3>
            <p>KaarmikSetu serves as a connection platform between workers and customers. We do not guarantee the quality of work or services. Users must not use the platform for illegal activities.</p>

            <h3 className="font-semibold text-foreground">6. Privacy Policy</h3>
            <p>We collect and process personal data as described in our Privacy Policy. Your data is stored securely and never shared with unauthorized third parties. You can request deletion of your data at any time.</p>

            <h3 className="font-semibold text-foreground">7. Ratings & Reviews</h3>
            <p>Reviews must be honest and based on actual experience. Fake or misleading reviews are prohibited. We reserve the right to remove inappropriate reviews.</p>

            <h3 className="font-semibold text-foreground">8. Limitation of Liability</h3>
            <p>KaarmikSetu is not liable for any disputes between workers and customers. We are not responsible for the quality or outcome of any work performed. Use of the platform is at your own risk.</p>

            <h3 className="font-semibold text-foreground">9. Changes to Terms</h3>
            <p>We may update these terms from time to time. Continued use of the platform after changes constitutes acceptance of the updated terms.</p>

            <h3 className="font-semibold text-foreground">10. Contact</h3>
            <p>For questions about these Terms, please contact us through the app's support feature.</p>
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
