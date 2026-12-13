import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ArrowLeft, Shield, Eye, MapPin, Share2, Lock, UserCog, Link as LinkIcon, Baby, RefreshCw, Mail, UserX } from "lucide-react";
import Footer from "@/components/Footer";

export default function Privacy() {
  const navigate = useNavigate();

  useEffect(() => {
    document.title = "Privacy Policy | KaarmikSetu";
  }, []);

  return (
    <div className="min-h-screen bg-background pb-12">
      <header className="sticky top-0 z-30 bg-background/80 backdrop-blur-md border-b border-border px-4 py-4">
        <div className="flex items-center gap-3 max-w-4xl mx-auto">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)} className="rounded-full">
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <h1 className="font-heading font-bold text-foreground text-xl md:text-2xl">Privacy Policy</h1>
        </div>
      </header>
      
      <main className="max-w-4xl mx-auto px-4 py-8 space-y-8">
        <div className="text-center space-y-4 mb-10">
          <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <Shield className="w-8 h-8 text-primary" />
          </div>
          <h2 className="text-3xl font-heading font-bold text-foreground">KaarmikSetu Privacy Policy</h2>
          <p className="text-muted-foreground font-medium">Effective Date: May 4, 2026</p>
          <p className="text-foreground max-w-2xl mx-auto leading-relaxed">
            KaarmikSetu ("we", "our", or "us") values your privacy and is committed to protecting your personal information. This Privacy Policy explains how we collect, use, and safeguard your data when you use our application.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <Card className="border-border/50 shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center gap-3 text-primary">
                <Eye className="w-6 h-6" />
                <h3 className="font-heading font-bold text-lg">1. Information We Collect</h3>
              </div>
              <ul className="list-disc pl-5 space-y-2 text-muted-foreground text-sm">
                <li>Name, email address, and phone number</li>
                <li>Profile details such as profession, experience, and work images</li>
                <li>Location data to show nearby workers and services</li>
                <li>Messages exchanged between users</li>
                <li>App usage data for improving performance</li>
              </ul>
            </CardContent>
          </Card>

          <Card className="border-border/50 shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center gap-3 text-primary">
                <RefreshCw className="w-6 h-6" />
                <h3 className="font-heading font-bold text-lg">2. How We Use Your Information</h3>
              </div>
              <ul className="list-disc pl-5 space-y-2 text-muted-foreground text-sm">
                <li>Connect workers and customers</li>
                <li>Provide location-based service suggestions</li>
                <li>Improve app performance and user experience</li>
                <li>Enable communication between users</li>
                <li>Provide support and notifications</li>
              </ul>
            </CardContent>
          </Card>

          <Card className="border-border/50 shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center gap-3 text-primary">
                <MapPin className="w-6 h-6" />
                <h3 className="font-heading font-bold text-lg">3. Location Usage</h3>
              </div>
              <p className="text-muted-foreground text-sm leading-relaxed">
                We use your location to help you find nearby workers or customers. This improves service accuracy and user experience.
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/50 shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center gap-3 text-primary">
                <Share2 className="w-6 h-6" />
                <h3 className="font-heading font-bold text-lg">4. Data Sharing</h3>
              </div>
              <p className="text-muted-foreground text-sm leading-relaxed">
                We do not sell your personal data. We may share limited information between workers and customers for service communication, and with trusted third-party services (such as authentication, hosting, or analytics providers).
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/50 shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center gap-3 text-primary">
                <Lock className="w-6 h-6" />
                <h3 className="font-heading font-bold text-lg">5. Data Security</h3>
              </div>
              <p className="text-muted-foreground text-sm leading-relaxed">
                We take reasonable steps to protect your data. However, no system is completely secure.
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/50 shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center gap-3 text-primary">
                <UserCog className="w-6 h-6" />
                <h3 className="font-heading font-bold text-lg">6. User Control</h3>
              </div>
              <p className="text-muted-foreground text-sm leading-relaxed">
                You can update your profile, change your password, or delete your account at any time.
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/50 shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center gap-3 text-primary">
                <LinkIcon className="w-6 h-6" />
                <h3 className="font-heading font-bold text-lg">7. Third-Party Services</h3>
              </div>
              <p className="text-muted-foreground text-sm leading-relaxed">
                We may use third-party services that process limited data to support app functionality.
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/50 shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center gap-3 text-primary">
                <Baby className="w-6 h-6" />
                <h3 className="font-heading font-bold text-lg">8. Children's Privacy</h3>
              </div>
              <p className="text-muted-foreground text-sm leading-relaxed">
                KaarmikSetu is not intended for users under 13 years of age.
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/50 shadow-sm hover:shadow-md transition-shadow md:col-span-2">
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center gap-3 text-primary">
                <RefreshCw className="w-6 h-6" />
                <h3 className="font-heading font-bold text-lg">9. Changes to This Policy</h3>
              </div>
              <p className="text-muted-foreground text-sm leading-relaxed">
                We may update this Privacy Policy from time to time. Updates will be reflected in the app.
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/50 shadow-sm hover:shadow-md transition-shadow md:col-span-2">
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center gap-3 text-primary">
                <UserX className="w-6 h-6" />
                <h3 className="font-heading font-bold text-lg">10. Account Deletion</h3>
              </div>
              <p className="text-muted-foreground text-sm leading-relaxed">
                Users can permanently delete their KaarmikSetu account directly from the app.
              </p>
              <div className="text-muted-foreground text-sm space-y-2">
                <p>Steps to delete an account:</p>
                <ol className="list-decimal pl-5 space-y-1">
                  <li>Open the KaarmikSetu app.</li>
                  <li>Log in to your account.</li>
                  <li>Go to your Profile.</li>
                  <li>Tap <strong>Delete Account</strong> and confirm.</li>
                </ol>
              </div>
              <p className="text-muted-foreground text-sm leading-relaxed">
                When an account is deleted, the user's profile, personal information, uploaded content, and associated account data are permanently deleted from our systems. We may retain limited information only if required by applicable law or for fraud prevention purposes.
              </p>
              <p className="text-muted-foreground text-sm leading-relaxed">
                If you experience any issues while deleting your account, please contact us at <a href="mailto:maruthianushkabonam@gmail.com" className="text-primary hover:underline font-medium">maruthianushkabonam@gmail.com</a>.
              </p>
            </CardContent>
          </Card>
          
          <Card className="border-primary/20 shadow-sm bg-primary/5 md:col-span-2">
            <CardContent className="p-6 flex flex-col sm:flex-row items-center gap-4 justify-between">
              <div className="flex items-center gap-3 text-primary">
                <Mail className="w-6 h-6" />
                <div>
                  <h3 className="font-heading font-bold text-lg text-foreground">11. Contact Us</h3>
                  <p className="text-muted-foreground text-sm mt-1">Have questions about your privacy?</p>
                </div>
              </div>
              <a 
                href="mailto:kaarmiksetu.support@gmail.com" 
                className="bg-primary text-primary-foreground px-6 py-2 rounded-full font-medium hover:bg-primary/90 transition-colors"
              >
                kaarmiksetu.support@gmail.com
              </a>
            </CardContent>
          </Card>
        </div>
      </main>
      
      <Footer />
    </div>
  );
}
