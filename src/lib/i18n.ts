export type Language = "en" | "hi" | "te";

export interface TranslationEntry {
  en: string;
  hi: string;
  te: string;
}

export const TRANSLATIONS: Record<string, TranslationEntry> = {
  // Common
  "app.name": { en: "KaarmikSetu", hi: "कार्मिकसेतु", te: "కార్మిక్‌సేతు" },
  "common.home": { en: "Home", hi: "होम", te: "హోమ్" },
  "common.save": { en: "Save", hi: "सेव करें", te: "సేవ్ చేయండి" },
  "common.saved": { en: "Saved", hi: "सेव हो गया", te: "సేవ్ చేయబడింది" },
  "common.cancel": { en: "Cancel", hi: "रद्द करें", te: "రద్దు చేయండి" },
  "common.loading": { en: "Loading...", hi: "लोड हो रहा है...", te: "లోడ్ అవుతోంది..." },
  "common.logout": { en: "Logout", hi: "लॉगआउट", te: "లాగ్ అవుట్" },
  "common.submit": { en: "Submit", hi: "जमा करें", te: "సబ్మిట్ చేయండి" },
  "common.search": { en: "Search", hi: "खोजें", te: "వెతకండి" },
  "common.messages": { en: "Messages", hi: "संदेश", te: "సందేశాలు" },
  "common.message": { en: "Message", hi: "संदेश", te: "సందేశం" },
  "common.calls": { en: "Calls", hi: "कॉल", te: "కాల్స్" },
  "common.call": { en: "Call", hi: "कॉल करें", te: "కాల్" },
  "common.history": { en: "History", hi: "इतिहास", te: "చరిత్ర" },
  "common.profile": { en: "Profile", hi: "प्रोफ़ाइल", te: "ప్రొఫైల్" },
  "common.settings": { en: "Settings", hi: "सेटिंग्स", te: "సెట్టింగ్‌లు" },
  "common.language": { en: "Language", hi: "भाषा", te: "భాష" },
  "common.back": { en: "Back", hi: "वापस", te: "వెనుకకు" },
  "common.or": { en: "Or", hi: "या", te: "లేదా" },
  "common.all": { en: "All", hi: "सभी", te: "అన్నీ" },
  "common.contacts": { en: "Recent Contacts", hi: "हाल के संपर्क", te: "ఇటీవలి సంప్రదింపులు" },
  "common.contactsShort": { en: "Contacts", hi: "संपर्क", te: "సంప్రదింపులు" },
  "common.noData": { en: "No data yet", hi: "अभी तक कोई डेटा नहीं", te: "ఇంకా డేటా లేదు" },
  "common.install": { en: "Install App", hi: "ऐप इंस्टॉल करें", te: "యాప్ ఇన్‌స్టాల్ చేయండి" },
  "common.worker": { en: "Worker", hi: "कामगार", te: "పనివాడు" },
  "common.customer": { en: "Customer", hi: "ग्राहक", te: "కస్టమర్" },
  "common.chat": { en: "Chat", hi: "चैट", te: "చాట్" },
  "common.na": { en: "N/A", hi: "उपलब्ध नहीं", te: "లేదు" },
  "common.privacy": { en: "Privacy", hi: "गोपनीयता", te: "గోప్యత" },
  "common.terms": { en: "Terms", hi: "शर्तें", te: "నిబంధనలు" },
  "common.likedWorkers": { en: "Liked Workers", hi: "पसंदीदा कामगार", te: "నచ్చిన పనివారు" },
  "common.savedWorkers": { en: "Saved Workers", hi: "सेव किए गए कामगार", te: "సేవ్ చేసిన పనివారు" },

  // Settings & Profile
  "settings.deleteAccount": { en: "Delete Account", hi: "खाता हटाएं", te: "ఖాతాను తొలగించండి" },
  "settings.deleteConfirm": {
    en: "Are you sure you want to delete your account? This action cannot be undone.",
    hi: "क्या आप वाकई अपना खाता हटाना चाहते हैं? यह क्रिया पूर्ववत नहीं की जा सकती।",
    te: "మీ ఖాతాను తొలగించాలనుకుంటున్నారా? ఈ చర్యను రద్దు చేయలేరు.",
  },
  "settings.appPreferences": { en: "App Preferences", hi: "ऐप प्राथमिकताएं", te: "యాప్ ప్రాధాన్యతలు" },
  "settings.appearance": { en: "Appearance", hi: "थीम", te: "రూపం" },
  "settings.darkMode": { en: "Dark Mode", hi: "डार्क मोड", te: "డార్క్ మోడ్" },
  "settings.lightMode": { en: "Light Mode", hi: "लाइट मोड", te: "లైట్ మోడ్" },
  "settings.dangerZone": { en: "Danger Zone", hi: "खतरा क्षेत्र", te: "డేంజర్ జోన్" },
  "settings.accountProfile": { en: "Account Profile", hi: "खाता प्रोफ़ाइल", te: "ఖాతా ప్రొఫైల్" },
  "settings.personalDetails": { en: "Personal Details", hi: "व्यक्तिगत विवरण", te: "వ్యక్తిగత వివరాలు" },
  "settings.displayName": { en: "Display Name", hi: "प्रदर्शित नाम", te: "పేరు" },
  "settings.mobileNumber": { en: "Mobile Number", hi: "मोबाइल नंबर", te: "మొబైల్ నంబర్" },
  "settings.actionRequired": { en: "Action required", hi: "आवश्यक", te: "తప్పనిసరి" },
  "settings.phoneHelper": {
    en: "A valid phone number helps workers call you back quickly.",
    hi: "एक मान्य फ़ोन नंबर कामगारों को आपको जल्दी कॉल करने में मदद करता है।",
    te: "సరైన ఫోన్ నంబర్ పనివారు మీకు త్వరగా తిరిగి కాల్ చేయడానికి సహాయపడుతుంది.",
  },
  "settings.phoneCallbackHelper": {
    en: "A valid phone number is required for worker callbacks after your request is accepted.",
    hi: "आपका अनुरोध स्वीकार होने के बाद कामगारों के कॉलबैक के लिए एक मान्य फ़ोन नंबर आवश्यक है।",
    te: "మీ అభ్యర్థన ఆమోదించబడిన తర్వాత పనివారు కాల్ చేయడానికి సరైన ఫోన్ నంబర్ అవసరం.",
  },

  // Notifications
  "notif.selectAll": { en: "Select all", hi: "सभी चुनें", te: "అన్నీ ఎంచుకోండి" },
  "notif.selected": { en: "selected", hi: "चुने गए", te: "ఎంచుకున్నవి" },
  "notif.delete": { en: "Delete", hi: "हटाएं", te: "తొలగించండి" },
  "notif.deleteAll": { en: "Delete all", hi: "सभी हटाएं", te: "అన్నీ తొలగించండి" },
  "notif.deleting": { en: "Deleting...", hi: "हटाया जा रहा है...", te: "తొలగిస్తోంది..." },
  "notif.singular": { en: "notification", hi: "सूचना", te: "నోటిఫికేషన్" },
  "notif.plural": { en: "notifications", hi: "सूचनाएं", te: "నోటిఫికేషన్లు" },

  // Auth
  "auth.signin": { en: "Sign In", hi: "साइन इन", te: "సైన్ ఇన్" },
  "auth.signup": { en: "Sign Up", hi: "साइन अप", te: "సైన్ అప్" },
  "auth.email": { en: "Email", hi: "ईमेल", te: "ఇమెయిల్" },
  "auth.password": { en: "Password", hi: "पासवर्ड", te: "పాస్‌వర్డ్" },
  "auth.name": { en: "Name", hi: "नाम", te: "పేరు" },
  "auth.terms": {
    en: "I accept the Terms & Conditions and Privacy Policy",
    hi: "मैं नियम और शर्तें और गोपनीयता नीति स्वीकार करता हूं",
    te: "నేను నిబంధనలు & షరతులు మరియు గోప్యతా విధానాన్ని అంగీకరిస్తున్నాను",
  },
  "auth.forgot": { en: "Forgot Password?", hi: "पासवर्ड भूल गए?", te: "పాస్‌వర్డ్ మర్చిపోయారా?" },
  "auth.already": { en: "Already have an account?", hi: "पहले से खाता है?", te: "ఇప్పటికే ఖాతా ఉందా?" },
  "auth.noAccount": { en: "Don't have an account?", hi: "कोई खाता नहीं है?", te: "ఖాతా లేదా?" },
  "auth.changePassword": { en: "Change Password", hi: "पासवर्ड बदलें", te: "పాస్‌వర్డ్ మార్చండి" },
  "auth.newPassword": { en: "New Password", hi: "नया पासवर्ड", te: "కొత్త పాస్‌వర్డ్" },
  "auth.confirmPassword": { en: "Confirm Password", hi: "पासवर्ड की पुष्टि करें", te: "పాస్‌వర్డ్‌ని నిర్ధారించండి" },
  "auth.createAccount": { en: "Create Account", hi: "खाता बनाएं", te: "ఖాతా సృష్టించండి" },
  "auth.signinWorker": {
    en: "Sign in to your worker account",
    hi: "अपने कामगार खाते में साइन इन करें",
    te: "మీ పనివాడి ఖాతాలో సైన్ ఇన్ చేయండి",
  },
  "auth.signinCustomer": {
    en: "Sign in to your customer account",
    hi: "अपने ग्राहक खाते में साइन इन करें",
    te: "మీ కస్టమర్ ఖాతాలో సైన్ ఇన్ చేయండి",
  },
  "auth.welcomeBack": { en: "Welcome back!", hi: "वापसी पर स्वागत है!", te: "తిరిగి స్వాగతం!" },
  "auth.signupWorker": {
    en: "Create your worker account",
    hi: "अपना कामगार खाता बनाएं",
    te: "మీ పనివాడి ఖాతాను సృష్టించండి",
  },
  "auth.signupCustomer": {
    en: "Create your account to find workers",
    hi: "कामगार खोजने के लिए अपना खाता बनाएं",
    te: "పనివారిని కనుగొనడానికి మీ ఖాతాను సృష్టించండి",
  },
  "auth.continueGoogle": {
    en: "Continue with Google",
    hi: "Google से जारी रखें",
    te: "Google తో కొనసాగించండి",
  },
  "auth.signupVerify": {
    en: "Sign Up & Verify Email",
    hi: "साइन अप करें और ईमेल सत्यापित करें",
    te: "సైన్ అప్ చేయండి & ఇమెయిల్ ధృవీకరించండి",
  },
  "auth.verifyEmail": { en: "Verify Your Email", hi: "अपना ईमेल सत्यापित करें", te: "మీ ఇమెయిల్‌ని ధృవీకరించండి" },
  "auth.otpSent": { en: "We sent a 6-digit code to", hi: "हमने 6 अंकों का कोड भेजा है", te: "మేము 6-అంకెల కోడ్‌ను పంపాము" },
  "auth.verifyCreate": {
    en: "Verify & Create Account",
    hi: "सत्यापित करें और खाता बनाएं",
    te: "ధృవీకరించండి & ఖాతా సృష్టించండి",
  },
  "auth.resendCode": { en: "Resend verification code", hi: "सत्यापन कोड पुनः भेजें", te: "ధృవీకరణ కోడ్‌ను మళ్ళీ పంపండి" },
  "auth.resendIn": { en: "Resend code in", hi: "कोड पुनः भेजें", te: "కోడ్ మళ్ళీ పంపండి" },
  "auth.backToSignup": { en: "← Back to signup", hi: "← साइन अप पर वापस", te: "← సైన్ అప్‌కు తిరిగి" },
  "auth.verified": { en: "Successfully Verified!", hi: "सफलतापूर्वक सत्यापित!", te: "విజయవంతంగా ధృవీకరించబడింది!" },
  "auth.redirecting": {
    en: "Redirecting to your dashboard...",
    hi: "आपके डैशबोर्ड पर पुनर्निर्देशित हो रहा है...",
    te: "మీ డాష్‌బోర్డ్‌కు దారి మళ్ళిస్తోంది...",
  },
  "auth.minChars": { en: "min 6 characters", hi: "कम से कम 6 अक्षर", te: "కనీసం 6 అక్షరాలు" },
  "auth.fullName": { en: "Your full name", hi: "आपका पूरा नाम", te: "మీ పూర్తి పేరు" },
  "auth.acceptTerms": {
    en: "Please accept the Terms & Conditions",
    hi: "कृपया नियम और शर्तें स्वीकार करें",
    te: "దయచేసి నిబంధనలు & షరతులను అంగీకరించండి",
  },
  "auth.termsConditions": { en: "Terms & Conditions", hi: "नियम और शर्तें", te: "నిబంధనలు & షరతులు" },
  "auth.privacyPolicy": { en: "Privacy Policy", hi: "गोपनीयता नीति", te: "గోప్యతా విధానం" },
  "auth.and": { en: "and", hi: "और", te: "మరియు" },

  // Landing
  "landing.worker": { en: "I am a Worker", hi: "मैं एक कामगार हूं", te: "నేను ఒక పనివాడిని" },
  "landing.customer": { en: "I Need Work Done", hi: "मुझे काम करवाना है", te: "నాకు పని చేయించాలి" },
  "landing.workerDesc": { en: "Find jobs near you", hi: "अपने पास नौकरी खोजें", te: "మీ సమీపంలో ఉద్యోగాలు కనుగొనండి" },
  "landing.customerDesc": { en: "Hire local professionals", hi: "स्थानीय पेशेवरों को किराए पर लें", te: "స్థానిక నిపుణులను నియమించుకోండి" },
  "landing.tagline": {
    en: "Connecting you with trusted local workers — fast, easy, reliable.",
    hi: "विश्वसनीय स्थानीय कामगारों से आपको जोड़ना — तेज़, आसान, भरोसेमंद।",
    te: "విశ్వసనీయ స్థానిక పనివారితో మిమ్మల్ని కలుపుతోంది — వేగంగా, సులభంగా, నమ్మకంగా.",
  },

  // Dashboard
  "dash.pending": { en: "Pending", hi: "लंबित", te: "పెండింగ్" },
  "dash.active": { en: "Active", hi: "सक्रिय", te: "యాక్టివ్" },
  "dash.completed": { en: "Completed", hi: "पूर्ण", te: "పూర్తయింది" },
  "dash.notCompleted": { en: "Not Completed", hi: "अपूर्ण", te: "పూర్తి కాలేదు" },
  "dash.rating": { en: "Rating", hi: "रेटिंग", te: "రేటింగ్" },
  "dash.avgRating": { en: "Avg Rating", hi: "औसत रेटिंग", te: "సగటు రేటింగ్" },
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
  "dash.searchByWorkPlaceholder": {
    en: "Search by work (e.g., Plumber)",
    hi: "काम से खोजें (जैसे, प्लंबर)",
    te: "పని ద్వారా వెతకండి (ఉదా., ప్లంబర్)",
  },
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
  "dash.directCalls": { en: "Direct Calls", hi: "सीधी कॉल", te: "నేరుగా కాల్స్" },
  "dash.customerMessages": { en: "Customer Messages", hi: "ग्राहक संदेश", te: "కస్టమర్ సందేశాలు" },
  "dash.customerMessagesSub": {
    en: "Tap a customer to reply or call directly",
    hi: "जवाब देने या सीधे कॉल करने के लिए ग्राहक पर टैप करें",
    te: "సమాధానం ఇవ్వడానికి లేదా నేరుగా కాల్ చేయడానికి కస్టమర్‌పై ట్యాప్ చేయండి",
  },
  "dash.inbox": { en: "Inbox", hi: "इनबॉक्स", te: "ఇన్‌బాక్స్" },
  "dash.openMessages": { en: "Open Messages", hi: "संदेश खोलें", te: "సందేశాలు తెరవండి" },
  "dash.stayAvailableHint": {
    en: "Stay marked Available so nearby customers can message and call you directly.",
    hi: "उपलब्ध बने रहें ताकि आस-पास के ग्राहक आपको सीधे संदेश और कॉल कर सकें।",
    te: "సమీప కస్టమర్లు మీకు నేరుగా సందేశం మరియు కాల్ చేయడానికి అందుబాటులో ఉండండి.",
  },
  "dash.statusHelperAvailable": {
    en: "Customers can message & call you now",
    hi: "ग्राहक अब आपको संदेश और कॉल कर सकते हैं",
    te: "కస్టమర్లు ఇప్పుడు మీకు సందేశం మరియు కాల్ చేయగలరు",
  },
  "dash.statusHelperBusy": {
    en: "Currently on another job",
    hi: "फिलहाल दूसरे काम पर व्यस्त हैं",
    te: "ప్రస్తుతం వేరే పనిలో ఉన్నారు",
  },
  "dash.statusHelperOffline": {
    en: "Hidden from active availability",
    hi: "सक्रिय उपलब्धता से छिपे हुए हैं",
    te: "యాక్టివ్ అందుబాటులో కనిపించరు",
  },
  "dash.workerPhoneUnavailable": {
    en: "Worker phone number is not available.",
    hi: "कामगार का फ़ोन नंबर उपलब्ध नहीं है।",
    te: "పనివాడి ఫోన్ నంబర్ అందుబాటులో లేదు.",
  },

  // Calls & Saved pages
  "calls.subtitle": {
    en: "Call or message workers directly.",
    hi: "कामगारों को सीधे कॉल या संदेश भेजें।",
    te: "పనివారికి నేరుగా కాల్ లేదా సందేశం పంపండి.",
  },
  "calls.noWorkers": { en: "No workers available yet", hi: "अभी तक कोई कामगार उपलब्ध नहीं", te: "ఇంకా పనివారు అందుబాటులో లేరు" },
  "calls.noWorkersSub": {
    en: "Available workers will appear here for quick calling.",
    hi: "त्वरित कॉल करने के लिए उपलब्ध कामगार यहां दिखाई देंगे।",
    te: "త్వరగా కాల్ చేయడానికి అందుబాటులో ఉన్న పనివారు ఇక్కడ కనిపిస్తారు.",
  },
  "calls.workerSubtitle": {
    en: "Call customers who messaged or booked you directly.",
    hi: "जिन ग्राहकों ने आपको संदेश भेजा या बुक किया, उन्हें सीधे कॉल करें।",
    te: "మీకు సందేశం పంపిన లేదా బుక్ చేసిన కస్టమర్లకు నేరుగా కాల్ చేయండి.",
  },
  "calls.noCustomers": {
    en: "No connected customers",
    hi: "कोई जुड़ा हुआ ग्राहक नहीं",
    te: "కనెక్ట్ అయిన కస్టమర్లు లేరు",
  },
  "calls.noCustomersSub": {
    en: "Customers who message you will appear here with a call option.",
    hi: "जो ग्राहक आपको संदेश भेजते हैं वे कॉल विकल्प के साथ यहां दिखाई देंगे।",
    te: "మీకు సందేశం పంపే కస్టమర్లు కాల్ ఎంపికతో ఇక్కడ కనిపిస్తారు.",
  },
  "calls.callCustomer": {
    en: "Call Customer",
    hi: "ग्राहक को कॉल करें",
    te: "కస్టమర్‌కు కాల్ చేయండి",
  },
  "saved.empty": {
    en: "No liked workers yet. Tap the ❤️ on a profile to like it.",
    hi: "अभी तक कोई पसंदीदा कामगार नहीं है। पसंद करने के लिए प्रोफ़ाइल पर ❤️ टैप करें।",
    te: "ఇంకా నచ్చిన పనివారు లేరు. ఇష్టపడటానికి ప్రొఫైల్‌పై ❤️ ట్యాప్ చేయండి.",
  },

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
  "profile.tellCustomers": {
    en: "Tell customers about your work...",
    hi: "ग्राहकों को अपने काम के बारे में बताएं...",
    te: "కస్టమర్లకు మీ పని గురించి చెప్పండి...",
  },
  "profile.savedSuccess": {
    en: "Profile saved successfully!",
    hi: "प्रोफ़ाइल सफलतापूर्वक सेव हुई!",
    te: "ప్రొఫైల్ విజయవంతంగా సేవ్ చేయబడింది!",
  },

  // Requests
  "requests.title": { en: "Requests", hi: "अनुरोध", te: "రిక్వెస్ట్‌లు" },
  "requests.noRequests": { en: "No requests yet", hi: "अभी तक कोई अनुरोध नहीं", te: "ఇంకా రిక్వెస్ట్‌లు లేవు" },
  "requests.accept": { en: "Accept", hi: "स्वीकार करें", te: "ఆమోదించండి" },
  "requests.reject": { en: "Reject", hi: "अस्वीकार करें", te: "తిరస్కరించండి" },
  "requests.message": { en: "Message", hi: "संदेश", te: "సందేశం" },

  // History
  "history.title": { en: "History", hi: "इतिहास", te: "చరిత్ర" },
  "history.noHistory": { en: "No history yet", hi: "अभी तक कोई इतिहास नहीं", te: "ఇంకా చరిత్ర లేదు" },
  "history.workerEmptyHint": {
    en: "Customers you chat with, completed jobs, and ratings will appear here.",
    hi: "जिन ग्राहकों से आप चैट करते हैं, पूरे हुए काम और रेटिंग यहां दिखाई देंगे।",
    te: "మీరు చాట్ చేసిన కస్టమర్లు, పూర్తయిన పనులు మరియు రేటింగ్‌లు ఇక్కడ కనిపిస్తాయి.",
  },
  "history.call": { en: "Call", hi: "कॉल करें", te: "కాల్ చేయండి" },
  "history.markComplete": { en: "Mark Complete", hi: "पूर्ण चिह्नित करें", te: "పూర్తయినట్లు గుర్తించండి" },
  "history.rateWorker": { en: "Rate this worker", hi: "इस कामगार को रेट करें", te: "ఈ పనివాడిని రేట్ చేయండి" },
  "history.writeReview": { en: "Write a review...", hi: "समीक्षा लिखें...", te: "సమీక్ష రాయండి..." },
  "history.submitReview": { en: "Submit Review", hi: "समीक्षा जमा करें", te: "సమీక్ష సబ్మిట్ చేయండి" },
  "history.notRatedYet": { en: "Not rated yet", hi: "अभी रेटिंग नहीं मिली", te: "ఇంకా రేటింగ్ ఇవ్వలేదు" },
  "history.lastMessage": { en: "Last message", hi: "अंतिम संदेश", te: "చివరి సందేశం" },
  "history.ratings": { en: "Ratings", hi: "रेटिंग", te: "రేటింగ్‌లు" },

  // Messages
  "messages.title": { en: "Messages", hi: "संदेश", te: "సందేశాలు" },
  "messages.searchContacts": { en: "Search contacts...", hi: "संपर्क खोजें...", te: "సంప్రదింపులను వెతకండి..." },
  "messages.noContacts": { en: "No contacts yet", hi: "अभी तक कोई संपर्क नहीं", te: "ఇంకా సంప్రదింపులు లేవు" },
  "messages.selectChat": {
    en: "Select a chat to start messaging",
    hi: "संदेश शुरू करने के लिए चैट चुनें",
    te: "సందేశం పంపడానికి చాట్ ఎంచుకోండి",
  },
  "messages.typeMessage": { en: "Type a message...", hi: "संदेश टाइप करें...", te: "సందేశం టైప్ చేయండి..." },
  "messages.noMessages": {
    en: "No messages yet. Say hello!",
    hi: "अभी तक कोई संदेश नहीं। नमस्ते कहें!",
    te: "ఇంకా సందేశాలు లేవు. హలో చెప్పండి!",
  },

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
  "visit.describeWork": {
    en: "Describe your work requirement...",
    hi: "अपनी कार्य आवश्यकता बताएं...",
    te: "మీ పని అవసరాన్ని వివరించండి...",
  },
  "visit.enterLocation": { en: "Enter your location", hi: "अपना स्थान दर्ज करें", te: "మీ స్థానాన్ని నమోదు చేయండి" },
  "visit.statusAppears": {
    en: "Status appears after an active connection",
    hi: "सक्रिय कनेक्शन के बाद स्थिति दिखाई देती है",
    te: "యాక్టివ్ కనెక్షన్ తర్వాత స్థితి కనిపిస్తుంది",
  },

  // Assistants
  "assistant.customerTitle": {
    en: "Find Worker Assistant",
    hi: "कामगार खोज सहायक",
    te: "పనివారిని కనుగొనే సహాయకుడు",
  },
  "assistant.workerTitle": {
    en: "Work Assistant",
    hi: "कार्य सहायक",
    te: "పని సహాయకుడు",
  },
  "assistant.onlineStatus": {
    en: "Online • AI Powered",
    hi: "ऑनलाइन • एआई संचालित",
    te: "ఆన్‌లైన్ • AI ఆధారితం",
  },
  "assistant.customerPlaceholder": {
    en: "Describe your problem...",
    hi: "अपनी समस्या बताएं...",
    te: "మీ సమస్యను వివరించండి...",
  },
  "assistant.workerPlaceholder": {
    en: "Ask about your work...",
    hi: "अपने काम के बारे में पूछें...",
    te: "మీ పని గురించి అడగండి...",
  },
  "assistant.disclaimer": {
    en: "AI responses may not always be accurate",
    hi: "एआई उत्तर हमेशा सटीक नहीं हो सकते",
    te: "AI సమాధానాలు ఎల్లప్పుడూ ఖచ్చితంగా ఉండకపోవచ్చు",
  },
};

export const SKILL_TRANSLATIONS: Record<string, TranslationEntry> = {
  plumber: { en: "Plumber", hi: "प्लंबर", te: "ప్లంబర్" },
  electrician: { en: "Electrician", hi: "इलेक्ट्रीशियन", te: "ఎలక్ట్రీషియన్" },
  carpenter: { en: "Carpenter", hi: "बढ़ई", te: "వడ్రంగి" },
  cleaner: { en: "Cleaner", hi: "सफाईकर्मी", te: "క్లీనర్" },
  painter: { en: "Painter", hi: "पेंटर", te: "పెయింటర్" },
  mason: { en: "Mason", hi: "राजमिस्त्री", te: "మేస్త్రీ" },
  "ac repair": { en: "AC Repair", hi: "एसी मरम्मत", te: "ఏసీ రిపేర్" },
  mechanic: { en: "Mechanic", hi: "मैकेनिक", te: "మెకానిక్" },
};

export function translateKey(key: string, language: Language): string {
  return TRANSLATIONS[key]?.[language] || TRANSLATIONS[key]?.en || key;
}

export function translateSkill(skill: string, language: Language): string {
  const normalized = skill.trim().toLowerCase();
  if (!normalized) return skill;
  const entry = SKILL_TRANSLATIONS[normalized];
  if (!entry) return skill;
  return entry[language] || entry.en;
}
