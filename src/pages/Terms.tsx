import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ArrowLeft, FileText, Info, UserCheck, Briefcase, Users, MessageSquare, CreditCard, Star, AlertTriangle, ShieldAlert, RefreshCcw, Mail } from "lucide-react";
import Footer from "@/components/Footer";

export default function Terms() {
  const navigate = useNavigate();

  useEffect(() => {
    document.title = "Terms & Conditions | KaarmikSetu";
  }, []);

  return (
    <div className="min-h-screen bg-background pb-12">
      <header className="sticky top-0 z-30 bg-background/80 backdrop-blur-md border-b border-border px-4 py-4">
        <div className="flex items-center gap-3 max-w-4xl mx-auto">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)} className="rounded-full">
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <h1 className="font-heading font-bold text-foreground text-xl md:text-2xl">Terms & Conditions</h1>
        </div>
      </header>
      
      <main className="max-w-4xl mx-auto px-4 py-8 space-y-8">
        <div className="text-center space-y-4 mb-10">
          <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <FileText className="w-8 h-8 text-primary" />
          </div>
          <h2 className="text-3xl font-heading font-bold text-foreground">KaarmikSetu Terms & Conditions</h2>
          <p className="text-muted-foreground font-medium">Effective Date: May 4, 2026</p>
          <p className="text-foreground max-w-2xl mx-auto leading-relaxed">
            By using KaarmikSetu, you agree to the following terms and conditions:
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <Card className="border-border/50 shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center gap-3 text-primary">
                <Info className="w-6 h-6" />
                <h3 className="font-heading font-bold text-lg">1. Service Overview</h3>
              </div>
              <p className="text-muted-foreground text-sm leading-relaxed">
                KaarmikSetu is a platform that connects workers and customers. We do not directly provide services.
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/50 shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center gap-3 text-primary">
                <UserCheck className="w-6 h-6" />
                <h3 className="font-heading font-bold text-lg">2. User Responsibilities</h3>
              </div>
              <ul className="list-disc pl-5 space-y-2 text-muted-foreground text-sm">
                <li>Provide accurate and genuine information</li>
                <li>Use the platform responsibly</li>
                <li>Respect other users</li>
              </ul>
            </CardContent>
          </Card>

          <Card className="border-border/50 shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center gap-3 text-primary">
                <Briefcase className="w-6 h-6" />
                <h3 className="font-heading font-bold text-lg">3. Worker Responsibilities</h3>
              </div>
              <ul className="list-disc pl-5 space-y-2 text-muted-foreground text-sm">
                <li>Provide genuine and quality services</li>
                <li>Maintain professionalism</li>
                <li>Complete accepted work responsibly</li>
              </ul>
            </CardContent>
          </Card>

          <Card className="border-border/50 shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center gap-3 text-primary">
                <Users className="w-6 h-6" />
                <h3 className="font-heading font-bold text-lg">4. Customer Responsibilities</h3>
              </div>
              <ul className="list-disc pl-5 space-y-2 text-muted-foreground text-sm">
                <li>Provide correct job details</li>
                <li>Treat workers respectfully</li>
                <li>Pay agreed service charges</li>
              </ul>
            </CardContent>
          </Card>

          <Card className="border-border/50 shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center gap-3 text-primary">
                <MessageSquare className="w-6 h-6" />
                <h3 className="font-heading font-bold text-lg">5. Communication Policy</h3>
              </div>
              <p className="text-muted-foreground text-sm leading-relaxed">
                Users can communicate only after a request is accepted. Misuse of communication features may lead to account suspension.
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/50 shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center gap-3 text-primary">
                <CreditCard className="w-6 h-6" />
                <h3 className="font-heading font-bold text-lg">6. Payments</h3>
              </div>
              <p className="text-muted-foreground text-sm leading-relaxed">
                KaarmikSetu does not directly handle payments unless specified. Users are responsible for transactions.
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/50 shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center gap-3 text-primary">
                <Star className="w-6 h-6" />
                <h3 className="font-heading font-bold text-lg">7. Ratings and Reviews</h3>
              </div>
              <p className="text-muted-foreground text-sm leading-relaxed">
                Users may rate and review each other. Inappropriate or fake reviews may be removed.
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/50 shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center gap-3 text-primary">
                <AlertTriangle className="w-6 h-6" />
                <h3 className="font-heading font-bold text-lg">8. Account Suspension</h3>
              </div>
              <ul className="list-disc pl-5 space-y-2 text-muted-foreground text-sm">
                <li>Fake information</li>
                <li>Abuse or harassment</li>
                <li>Illegal activity</li>
              </ul>
            </CardContent>
          </Card>

          <Card className="border-border/50 shadow-sm hover:shadow-md transition-shadow md:col-span-2">
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center gap-3 text-primary">
                <ShieldAlert className="w-6 h-6" />
                <h3 className="font-heading font-bold text-lg">9. Limitation of Liability</h3>
              </div>
              <p className="text-muted-foreground text-sm leading-relaxed">
                KaarmikSetu is not responsible for the quality of services provided, disputes between users, or any damages or losses.
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/50 shadow-sm hover:shadow-md transition-shadow md:col-span-2">
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center gap-3 text-primary">
                <RefreshCcw className="w-6 h-6" />
                <h3 className="font-heading font-bold text-lg">10. Updates to Terms</h3>
              </div>
              <p className="text-muted-foreground text-sm leading-relaxed">
                We may update these terms at any time.
              </p>
            </CardContent>
          </Card>

          <Card className="border-primary/20 shadow-sm bg-primary/5 md:col-span-2">
            <CardContent className="p-6 flex flex-col sm:flex-row items-center gap-4 justify-between">
              <div className="flex items-center gap-3 text-primary">
                <Mail className="w-6 h-6" />
                <div>
                  <h3 className="font-heading font-bold text-lg text-foreground">11. Contact</h3>
                  <p className="text-muted-foreground text-sm mt-1">Have questions about our terms?</p>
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
