import React, { createContext, useContext, useState, useEffect } from "react";

export type Language = "en" | "hi" | "te";

interface Translations {
  [key: string]: { en: string; hi: string; te: string };
}

const translations: Translations = {
  // Common
  "app.name": { en: "KaarmikSetu", hi: "KaarmikSetu", te: "KaarmikSetu" },
  "common.save": { en: "Save", hi: "सेव करें", te: "సేవ్ చేయండి" },
  "common.cancel": { en: "Cancel", hi: "रद्द करें", te: "రద్దు చేయండి" },
  "common.loading": { en: "Loading...", hi: "लोड हो रहा है...", te: "లోడ్ అవుతోంది..." },
  "common.logout": { en: "Logout", hi: "लॉगआउट", te: "లాగ్ అవుట్" },
  "common.submit": { en: "Submit", hi: "जमा करें", te: "సబ్మిట్ చేయండి" },
  "common.search": { en: "Search", hi: "खोजें", te: "వెతకండి" },
  "common.messages": { en: "Messages", hi: "संदेश", te: "సందేశాలు" },
  "common.history": { en: "History", hi: "इतिहास", te: "చరిత్ర" },
  "common.profile": { en: "Profile", hi: "प्रोफ़ाइल", te: "ప్రొఫైల్" },
  "common.settings": { en: "Settings", hi: "सेटिंग्स", te: "సెట్టింగ్‌లు" },
  "common.language": { en: "Language", hi: "भाषा", te: "భాష" },
  "common.back": { en: "Back", hi: "वापस", te: "వెనుకకు" },
  "common.or": { en: "Or", hi: "या", te: "లేదా" },
  "common.all": { en: "All", hi: "सभी", te: "అన్నీ" },
  "common.contacts": { en: "Recent Contacts", hi: "हाल के संपर्क", te: "ఇటీవలి సంప్రదింపులు" },
  "common.noData": { en: "No data yet", hi: "अभी तक कोई डेटा नहीं", te: "ఇంకా డేటా లేదు" },
  "common.install": { en: "Install App", hi: "ऐप इंस्टॉल करें", te: "యాప్ ఇన్‌స్టాల్ చేయండి" },
  "settings.deleteAccount": { en: "Delete Account", hi: "खाता हटाएं", te: "ఖాతాను తొలగించండి" },
  "settings.deleteConfirm": { en: "Are you sure you want to delete your account? This action cannot be undone.", hi: "क्या आप वाकई अपना खाता हटाना चाहते हैं? यह क्रिया पूर्ववत नहीं की जा सकती।", te: "మీ ఖాతాను తొలగించాలనుకుంటున్నారా? ఈ చర్యను రద్దు చేయలేరు." },

  // Auth
  "auth.signin": { en: "Sign In", hi: "साइन इन", te: "సైన్ ఇన్" },
  "auth.signup": { en: "Sign Up", hi: "साइन अप", te: "సైన్ అప్" },
  "auth.email": { en: "Email", hi: "ईमेल", te: "ఇమెయిల్" },
  "auth.password": { en: "Password", hi: "पासवर्ड", te: "పాస్‌వర్డ్" },
  "auth.name": { en: "Name", hi: "नाम", te: "పేరు" },
  "auth.terms": { en: "I accept the Terms & Conditions and Privacy Policy", hi: "मैं नियम और शर्तें और गोपनीयता नीति स्वीकार करता हूं", te: "నేను నిబంధనలు & షరతులు మరియు గోప్యతా విధానాన్ని అంగీకరిస్తున్నాను" },
  "auth.forgot": { en: "Forgot Password?", hi: "पासवर्ड भूल गए?", te: "పాస్‌వర్డ్ మర్చిపోయారా?" },
  "auth.already": { en: "Already have an account?", hi: "पहले से खाता है?", te: "ఇప్పటికే ఖాతా ఉందా?" },
  "auth.noAccount": { en: "Don't have an account?", hi: "कोई खाता नहीं है?", te: "ఖాతా లేదా?" },
  "auth.changePassword": { en: "Change Password", hi: "पासवर्ड बदलें", te: "పాస్‌వర్డ్ మార్చండి" },
  "auth.newPassword": { en: "New Password", hi: "नया पासवर्ड", te: "కొత్త పాస్‌వర్డ్" },
  "auth.confirmPassword": { en: "Confirm Password", hi: "पासवर्ड की पुष्टि करें", te: "పాస్‌వర్డ్‌ని నిర్ధారించండి" },
  "auth.createAccount": { en: "Create Account", hi: "खाता बनाएं", te: "ఖాతా సృష్టించండి" },
  "auth.signinWorker": { en: "Sign in to your worker account", hi: "अपने कामगार खाते में साइन इन करें", te: "మీ పనివాడి ఖాతాలో సైన్ ఇన్ చేయండి" },
  "auth.signinCustomer": { en: "Sign in to your customer account", hi: "अपने ग्राहक खाते में साइन इन करें", te: "మీ కస్టమర్ ఖాతాలో సైన్ ఇన్ చేయండి" },
  "auth.welcomeBack": { en: "Welcome back!", hi: "वापसी पर स्वागत है!", te: "తిరిగి స్వాగతం!" },
  "auth.signupWorker": { en: "Create your worker account", hi: "अपना कामगार खाता बनाएं", te: "మీ పనివాడి ఖాతాను సృష్టించండి" },
  "auth.signupCustomer": { en: "Create your account to find workers", hi: "कामगार खोजने के लिए अपना खाता बनाएं", te: "పనివారిని కనుగొనడానికి మీ ఖాతాను సృష్టించండి" },
  "auth.continueGoogle": { en: "Continue with Google", hi: "Google से जारी रखें", te: "Google తో కొనసాగించండి" },
  "auth.signupVerify": { en: "Sign Up & Verify Email", hi: "साइन अप करें और ईमेल सत्यापित करें", te: "సైన్ అప్ చేయండి & ఇమెయిల్ ధృవీకరించండి" },
  "auth.verifyEmail": { en: "Verify Your Email", hi: "अपना ईमेल सत्यापित करें", te: "మీ ఇమెయిల్‌ని ధృవీకరించండి" },
  "auth.otpSent": { en: "We sent a 6-digit code to", hi: "हमने 6 अंकों का कोड भेजा है", te: "మేము 6-అంకెల కోడ్‌ను పంపాము" },
  "auth.verifyCreate": { en: "Verify & Create Account", hi: "सत्यापित करें और खाता बनाएं", te: "ధృవీకరించండి & ఖాతా సృష్టించండి" },
  "auth.resendCode": { en: "Resend verification code", hi: "सत्यापन कोड पुनः भेजें", te: "ధృవీకరణ కోడ్‌ను మళ్ళీ పంపండి" },
  "auth.resendIn": { en: "Resend code in", hi: "कोड पुनः भेजें", te: "కోడ్ మళ్ళీ పంపండి" },
  "auth.backToSignup": { en: "← Back to signup", hi: "← साइन अप पर वापस", te: "← సైన్ అప్‌కు తిరిగి" },
  "auth.verified": { en: "Successfully Verified!", hi: "सफलतापूर्वक सत्यापित!", te: "విజయవంతంగా ధృవీకరించబడింది!" },
  "auth.redirecting": { en: "Redirecting to your dashboard...", hi: "आपके डैशबोर्ड पर पुनर्निर्देशित हो रहा है...", te: "మీ డాష్‌బోర్డ్‌కు దారి మళ్ళిస్తోంది..." },
  "auth.minChars": { en: "min 6 characters", hi: "कम से कम 6 अक्षर", te: "కనీసం 6 అక్షరాలు" },
  "auth.fullName": { en: "Your full name", hi: "आपका पूरा नाम", te: "మీ పూర్తి పేరు" },
  "auth.acceptTerms": { en: "Please accept the Terms & Conditions", hi: "कृपया नियम और शर्तें स्वीकार करें", te: "దయచేసి నిబంధనలు & షరతులను అంగీకరించండి" },
  "auth.termsConditions": { en: "Terms & Conditions", hi: "नियम और शर्तें", te: "నిబంధనలు & షరతులు" },
  "auth.privacyPolicy": { en: "Privacy Policy", hi: "गोपनीयता नीति", te: "గోప్యతా విధానం" },
  "auth.and": { en: "and", hi: "और", te: "మరియు" },

  // Landing
  "landing.worker": { en: "I am a Worker", hi: "मैं एक कामगार हूं", te: "నేను ఒక పనివాడిని" },
  "landing.customer": { en: "I Need Work Done", hi: "मुझे काम करवाना है", te: "నాకు పని చేయించాలి" },
  "landing.workerDesc": { en: "Find jobs near you", hi: "अपने पास नौकरी खोजें", te: "మీ సమీపంలో ఉద్యోగాలు కనుగొనండి" },
  "landing.customerDesc": { en: "Hire local professionals", hi: "स्थानीय पेशेवरों को किराए पर लें", te: "స్థానిక నిపుణులను నియమించుకోండి" },
  "landing.tagline": { en: "Connecting you with trusted local workers — fast, easy, reliable.", hi: "विश्वसनीय स्थानीय कामगारों से आपको जोड़ना — तेज़, आसान, भरोसेमंद।", te: "విశ్వసనీయ స్థానిక పనివారితో మిమ్మల్ని కలుపుతోంది — వేగంగా, సులభంగా, నమ్మకంగా." },

  // Dashboard
  "dash.pending": { en: "Pending", hi: "लंबित", te: "పెండింగ్" },
  "dash.active": { en: "Active", hi: "सक्रिय", te: "యాక్టివ్" },
  "dash.completed": { en: "Completed", hi: "पूर्ण", te: "పూర్తయింది" },
  "dash.rating": { en: "Rating", hi: "रेटिंग", te: "రేటింగ్" },
  "dash.status": { en: "Worker Status", hi: "कामगार स्थिति", te: "పనివాడి స్థితి" },
  "dash.requests": { en: "Incoming Requests", hi: "आने वाले अनुरोध", te: "ఇన్‌కమింగ్ రిక్వెస్ట్‌లు" },
  "dash.searchWorkers": { en: "Search Workers", hi: "कामगार खोजें", te: "పనివారిని వెతకండి" },
  "dash.activeJobs": { en: "Active Jobs", hi: "सक्रिय कार्य", te: "యాక్టివ్ జాబ్స్" },
  "dash.notifications": { en: "Notifications", hi: "सूचनाएं", te: "నోటిఫికేషన్లు" },
  "dash.stories": { en: "Stories", hi: "स्टोरीज़", te: "స్టోరీలు" },
  "dash.gallery": { en: "Work Gallery", hi: "कार्य गैलरी", te: "వర్క్ గ్యాలరీ" },
  "dash.online": { en: "Online", hi: "ऑनलाइन", te: "ఆన్‌లైన్" },
  "dash.lastSeen": { en: "Last seen", hi: "अंतिम बार देखा", te: "చివరిగా చూసిన" },
  "dash.myDashboard": { en: "My Dashboard", hi: "मेरा डैशबोर्ड", te: "నా డాష్‌బోర్డ్" },
  "dash.setAvailability": { en: "Set your availability", hi: "अपनी उपलब्धता सेट करें", te: "మీ అందుబాటును సెట్ చేయండి" },
  "dash.noPending": { en: "No pending requests right now", hi: "अभी कोई लंबित अनुरोध नहीं", te: "ప్రస్తుతం పెండింగ్ రిక్వెస్ట్‌లు లేవు" },
  "dash.noMessages": { en: "No recent messages", hi: "कोई हालिया संदेश नहीं", te: "ఇటీవలి సందేశాలు లేవు" },
  "dash.noNotifications": { en: "No new notifications", hi: "कोई नई सूचना नहीं", te: "కొత్త నోటిఫికేషన్లు లేవు" },
  "dash.newRequestFrom": { en: "New request from", hi: "से नया अनुरोध", te: "నుండి కొత్త రిక్వెస్ట్" },
  "dash.new": { en: "new", hi: "नया", te: "కొత్త" },
  "dash.more": { en: "more", hi: "और", te: "మరిన్ని" },
  "dash.yourActiveJobs": { en: "Your Active Jobs", hi: "आपके सक्रिय कार्य", te: "మీ యాక్టివ్ జాబ్స్" },
  "dash.findWorkers": { en: "Find Workers", hi: "कामगार खोजें", te: "పనివారిని కనుగొనండి" },
  "dash.filterBySkill": { en: "Filter by Skill", hi: "कौशल के अनुसार फ़िल्टर करें", te: "నైపుణ్యం ద్వారా ఫిల్టర్ చేయండి" },
  "dash.searchByWork": { en: "Search by work", hi: "काम से खोजें", te: "పని ద్వారా వెతకండి" },
  "dash.searchByLocation": { en: "Search by location", hi: "स्थान से खोजें", te: "స్థానం ద్వారా వెతకండి" },
  "dash.available": { en: "Available", hi: "उपलब्ध", te: "అందుబాటులో" },
  "dash.busy": { en: "Busy", hi: "व्यस्त", te: "బిజీ" },
  "dash.offline": { en: "Offline", hi: "ऑफ़लाइन", te: "ఆఫ్‌లైన్" },
  "dash.noWorkersFound": { en: "No workers found", hi: "कोई कामगार नहीं मिला", te: "పనివారు కనుగొనబడలేదు" },
  "dash.viewProfile": { en: "View Profile", hi: "प्रोफ़ाइल देखें", te: "ప్రొఫైల్ చూడండి" },
  "dash.yrsExp": { en: "yrs experience", hi: "वर्ष अनुभव", te: "సంవత్సరాల అనుభవం" },
  "dash.accepted": { en: "accepted your request", hi: "ने आपका अनुरोध स्वीकार किया", te: "మీ రిక్వెస్ట్‌ను అంగీకరించారు" },
  "dash.waitingFor": { en: "Waiting for", hi: "प्रतीक्षा कर रहे हैं", te: "కోసం వేచి ఉన్నారు" },
  "dash.jobRequests": { en: "Job Requests", hi: "नौकरी अनुरोध", te: "ఉద్యోగ అభ్యర్థనలు" },

  // Worker Profile
  "profile.skill": { en: "Work / Skill", hi: "काम / कौशल", te: "పని / నైపుణ్యం" },
  "profile.location": { en: "Location", hi: "स्थान", te: "స్థానం" },
  "profile.experience": { en: "Experience", hi: "अनुभव", te: "అనుభవం" },
  "profile.phone": { en: "Phone", hi: "फ़ोन", te: "ఫోన్" },
  "profile.about": { en: "About", hi: "के बारे में", te: "గురించి" },
  "profile.update": { en: "Update Profile", hi: "प्रोफ़ाइल अपडेट करें", te: "ప్రొఫైల్ అప్‌డేట్ చేయండి" },
  "profile.createProfile": { en: "Create Profile", hi: "प्रोफ़ाइल बनाएं", te: "ప్రొఫైల్ సృష్టించండి" },
  "profile.tapUpload": { en: "Tap to upload photo", hi: "फ़ोटो अपलोड करने के लिए टैप करें", te: "ఫోటో అప్‌లోడ్ చేయడానికి ట్యాప్ చేయండి" },
  "profile.selectSkill": { en: "Select your skill", hi: "अपना कौशल चुनें", te: "మీ నైపుణ్యాన్ని ఎంచుకోండి" },
  "profile.years": { en: "years", hi: "वर्ष", te: "సంవత్సరాలు" },
  "profile.tellCustomers": { en: "Tell customers about your work...", hi: "ग्राहकों को अपने काम के बारे में बताएं...", te: "కస్టమర్లకు మీ పని గురించి చెప్పండి..." },
  "profile.savedSuccess": { en: "Profile saved successfully!", hi: "प्रोफ़ाइल सफलतापूर्वक सेव हुई!", te: "ప్రొఫైల్ విజయవంతంగా సేవ్ చేయబడింది!" },

  // Requests
  "requests.title": { en: "Requests", hi: "अनुरोध", te: "రిక్వెస్ట్‌లు" },
  "requests.noRequests": { en: "No requests yet", hi: "अभी तक कोई अनुरोध नहीं", te: "ఇంకా రిక్వెస్ట్‌లు లేవు" },
  "requests.accept": { en: "Accept", hi: "स्वीकार करें", te: "ఆమోదించండి" },
  "requests.reject": { en: "Reject", hi: "अस्वीकार करें", te: "తిరస్కరించండి" },
  "requests.message": { en: "Message", hi: "संदेश", te: "సందేశం" },

  // History
  "history.title": { en: "History", hi: "इतिहास", te: "చరిత్ర" },
  "history.noHistory": { en: "No history yet", hi: "अभी तक कोई इतिहास नहीं", te: "ఇంకా చరిత్ర లేదు" },
  "history.call": { en: "Call", hi: "कॉल करें", te: "కాల్ చేయండి" },
  "history.markComplete": { en: "Mark Complete", hi: "पूर्ण चिह्नित करें", te: "పూర్తయినట్లు గుర్తించండి" },
  "history.rateWorker": { en: "Rate this worker", hi: "इस कामगार को रेट करें", te: "ఈ పనివాడిని రేట్ చేయండి" },
  "history.writeReview": { en: "Write a review...", hi: "समीक्षा लिखें...", te: "సమీక్ష రాయండి..." },
  "history.submitReview": { en: "Submit Review", hi: "समीक्षा जमा करें", te: "సమీక్ష సబ్మిట్ చేయండి" },

  // Messages
  "messages.title": { en: "Messages", hi: "संदेश", te: "సందేశాలు" },
  "messages.searchContacts": { en: "Search contacts...", hi: "संपर्क खोजें...", te: "సంప్రదింపులను వెతకండి..." },
  "messages.noContacts": { en: "No contacts yet", hi: "अभी तक कोई संपर्क नहीं", te: "ఇంకా సంప్రదింపులు లేవు" },
  "messages.selectChat": { en: "Select a chat to start messaging", hi: "संदेश शुरू करने के लिए चैट चुनें", te: "సందేశం పంపడానికి చాట్ ఎంచుకోండి" },
  "messages.typeMessage": { en: "Type a message...", hi: "संदेश टाइप करें...", te: "సందేశం టైప్ చేయండి..." },
  "messages.noMessages": { en: "No messages yet. Say hello!", hi: "अभी तक कोई संदेश नहीं। नमस्ते कहें!", te: "ఇంకా సందేశాలు లేవు. హలో చెప్పండి!" },

  // Contacts
  "contacts.title": { en: "Recent Contacts", hi: "हाल के संपर्क", te: "ఇటీవలి సంప్రదింపులు" },
  "contacts.noContacts": { en: "No contacts yet", hi: "अभी तक कोई संपर्क नहीं", te: "ఇంకా సంప్రదింపులు లేవు" },

  // Time
  "time.justNow": { en: "Just now", hi: "अभी", te: "ఇప్పుడే" },
  "time.mAgo": { en: "m ago", hi: "मिनट पहले", te: "ని. క్రితం" },
  "time.hAgo": { en: "h ago", hi: "घंटे पहले", te: "గం. క్రితం" },
  "time.dAgo": { en: "d ago", hi: "दिन पहले", te: "రో. క్రితం" },

  // Statuses
  "status.available": { en: "Available", hi: "उपलब्ध", te: "అందుబాటులో" },
  "status.busy": { en: "Busy", hi: "व्यस्त", te: "బిజీ" },
  "status.offline": { en: "Offline", hi: "ऑफ़लाइन", te: "ఆఫ్‌లైన్" },
  "status.pending": { en: "pending", hi: "लंबित", te: "పెండింగ్" },
  "status.accepted": { en: "accepted", hi: "स्वीकृत", te: "ఆమోదించబడింది" },
  "status.completed": { en: "completed", hi: "पूर्ण", te: "పూర్తయింది" },
  "status.rejected": { en: "rejected", hi: "अस्वीकृत", te: "తిరస్కరించబడింది" },

  // Visit Worker Profile
  "visit.hireWorker": { en: "Hire This Worker", hi: "इस कामगार को हायर करें", te: "ఈ పనివాడిని నియమించుకోండి" },
  "visit.sendRequest": { en: "Send Request", hi: "अनुरोध भेजें", te: "రిక్వెస్ట్ పంపండి" },
  "visit.describeWork": { en: "Describe your work requirement...", hi: "अपनी कार्य आवश्यकता बताएं...", te: "మీ పని అవసరాన్ని వివరించండి..." },
  "visit.enterLocation": { en: "Enter your location", hi: "अपना स्थान दर्ज करें", te: "మీ స్థానాన్ని నమోదు చేయండి" },
  "visit.statusAppears": { en: "Status appears after an active connection", hi: "सक्रिय कनेक्शन के बाद स्थिति दिखाई देती है", te: "యాక్టివ్ కనెక్షన్ తర్వాత స్థితి కనిపిస్తుంది" },
};

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => {
    return (localStorage.getItem("app_language") as Language) || "en";
  });

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem("app_language", lang);
  };

  const t = (key: string): string => {
    return translations[key]?.[language] || translations[key]?.en || key;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage must be used within LanguageProvider");
  return ctx;
}
