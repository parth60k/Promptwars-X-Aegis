import { createContext, useContext, useState, type ReactNode } from "react";
import type { SupportedLanguage } from "../types/api";

export interface TranslationStrings {
  brandSubtitle: string;
  findWorker: string;
  createWorkerProfile: string;
  trustLabels: {
    workerSubmitted: string;
    aiAssisted: string;
    clientConfirmed: string;
  };
  phaseZeroTitle: string;
  phaseZeroSubtitle: string;
  onboarding: {
    title: string;
    subtitle: string;
    micPrompt: string;
    micRequesting: string;
    micRecording: string;
    micStop: string;
    micCancel: string;
    micDenied: string;
    micUnsupported: string;
    audioRecorded: string;
    clearAudio: string;
    transcriptLabel: string;
    transcriptPlaceholder: string;
    extractCta: string;
    extractingCta: string;
    manualEntryCta: string;
    reviewTitle: string;
    reviewSubtitle: string;
    missingFieldsPrompt: string;
    saveProfileCta: string;
    savingProfileCta: string;
    backToVoiceCta: string;
  };
  form: {
    nameLabel: string;
    namePlaceholder: string;
    tradeLabel: string;
    tradePlaceholder: string;
    locationLabel: string;
    locationPlaceholder: string;
    skillsLabel: string;
    skillsPlaceholder: string;
    addSkill: string;
    experienceLabel: string;
    experiencePlaceholder: string;
    rateLabel: string;
    ratePlaceholder: string;
    phoneLabel: string;
    phonePlaceholder: string;
    showPhoneLabel: string;
    showPhoneHint: string;
    bioLabel: string;
    bioPlaceholder: string;
    languageLabel: string;
    optionalTag: string;
  };
  profile: {
    editProfile: string;
    saveChanges: string;
    cancel: string;
    notSpecified: string;
    demoBanner: string;
    confirmedProjects: string;
    submittedProjects: string;
    privatePhoneNote: string;
    publicPhoneNote: string;
    portfolioTitle: string;
    noProjectsYet: string;
    addProjectCta: string;
    phase3Note: string;
    phase4Note: string;
  };
  portfolioForm: {
    heading: string;
    subheading: string;
    photosLabel: string;
    photosHint: string;
    beforeAfterToggle: string;
    beforeLabel: string;
    afterLabel: string;
    contextLabel: string;
    contextPlaceholder: string;
    suggestAiCta: string;
    suggestingAiCta: string;
    manualCta: string;
    reviewHeading: string;
    aiSuggestionBanner: string;
    titleLabel: string;
    titlePlaceholder: string;
    tradeLabel: string;
    skillsLabel: string;
    skillsPlaceholder: string;
    descriptionLabel: string;
    descriptionPlaceholder: string;
    preservedContextLabel: string;
    backToPhotosCta: string;
    saveProjectCta: string;
    savingProjectCta: string;
  };
  verification: {
    requestCta: string;
    generatingCta: string;
    replaceCta: string;
    linkReadyLabel: string;
    expiryNote: string;
    copyCta: string;
    copiedCta: string;
    shareCta: string;
    activeLinkNotice: string;
    expiredNotice: string;
    declinedNotice: string;
    readOnlyNote: string;
  };
  clientVerify: {
    heading: string;
    workerLabel: string;
    contextLabel: string;
    clientNameLabel: string;
    clientNamePlaceholder: string;
    confirmCta: string;
    declineCta: string;
    confirmedTitle: string;
    confirmedBody: string;
    declinedTitle: string;
    declinedBody: string;
    alreadyConfirmedTitle: string;
    alreadyConfirmedBody: string;
    expiredTitle: string;
    expiredBody: string;
    alreadyUsedTitle: string;
    alreadyUsedBody: string;
    invalidTitle: string;
  };
  hunarCard: {
    sectionHeading: string;
    sectionSubtitle: string;
    cardLabel: string;
    scanPrompt: string;
    confirmedSingular: string;
    confirmedPlural: string;
    submittedAwaitingLabel: string;
    demoCardNotice: string;
    downloadCta: string;
    printCta: string;
    shareCta: string;
    copyCta: string;
    copiedCta: string;
    openPublicProfileCta: string;
    copiedToast: string;
    sharedToast: string;
    downloadedPngToast: string;
    downloadedSvgToast: string;
  };
  publicProfile: {
    publicIdentityBadge: string;
    aboutHeading: string;
    submittedCountLabel: string;
    callCta: string;
    whatsappCta: string;
    portfolioHeading: string;
    trustNote: string;
    emptyPortfolio: string;
  };
  discovery: {
    eyebrow: string;
    title: string;
    subtitle: string;
    queryLabel: string;
    queryPlaceholder: string;
    examplesHeading: string;
    parseCta: string;
    parsingCta: string;
    clearCta: string;
    quickLocationPlaceholder: string;
    quickUrgencyLabel: string;
    reviewHeading: string;
    reviewSubtitle: string;
    missingLocationHint: string;
    missingTradeHint: string;
    tradeFieldLabel: string;
    tradeFieldPlaceholder: string;
    skillsFieldLabel: string;
    skillsFieldPlaceholder: string;
    categoryFieldLabel: string;
    summaryFieldLabel: string;
    locationFieldLabel: string;
    locationFieldPlaceholder: string;
    urgencyFieldLabel: string;
    urgencyNone: string;
    urgencyNormal: string;
    urgencyUrgent: string;
    urgencyEmergency: string;
    budgetFieldLabel: string;
    budgetFieldPlaceholder: string;
    findWorkersCta: string;
    findingWorkersCta: string;
    resetParseCta: string;
    resultsHeading: string;
    noLocationDisclosure: string;
    demoResultsBanner: string;
    matchScoreLabel: string;
    whyMatchedHeading: string;
    evidenceHeading: string;
    noConfirmedYetLabel: string;
    viewHunarCardCta: string;
    noMatchTitle: string;
    noMatchHint: string;
    workerBannerPrompt: string;
    workerBannerCta: string;
  };
}

const TRANSLATIONS: Record<SupportedLanguage, TranslationStrings> = {
  en: {
    brandSubtitle: "Real skills. Real work. Local trust.",
    findWorker: "Find a worker",
    createWorkerProfile: "Create worker profile",
    trustLabels: {
      workerSubmitted: "Worker submitted",
      aiAssisted: "AI-assisted details",
      clientConfirmed: "Client confirmed",
    },
    phaseZeroTitle: "Foundation ready",
    phaseZeroSubtitle:
      "Core schema, typed API contracts, simulated demo fixtures, and frontend routing are online.",
    onboarding: {
      title: "Tell us about your work",
      subtitle:
        "Speak briefly or type a few lines in English, Hindi, or Marathi. You can review and edit every detail before saving.",
      micPrompt: "Tap to speak about your work",
      micRequesting: "Requesting microphone access…",
      micRecording: "Recording — speak clearly",
      micStop: "Stop",
      micCancel: "Cancel",
      micDenied:
        "Microphone access was denied. You can still type your introduction below or enter your profile details manually.",
      micUnsupported:
        "Voice recording is not supported in this browser. You can type your introduction below or fill the form directly.",
      audioRecorded: "Voice recording captured and ready for extraction.",
      clearAudio: "Remove recording",
      transcriptLabel: "Spoken transcript (editable)",
      transcriptPlaceholder:
        "Example: My name is Ramesh. I am an electrician with 8 years of experience in Akurdi.",
      extractCta: "Create my profile",
      extractingCta: "Preparing your draft…",
      manualEntryCta: "Enter details manually instead",
      reviewTitle: "Review your profile",
      reviewSubtitle:
        "Nothing is saved yet. Check every field, fix anything needed, and add optional details.",
      missingFieldsPrompt: "These details were not mentioned — add them if you'd like:",
      saveProfileCta: "Confirm and save profile",
      savingProfileCta: "Saving profile…",
      backToVoiceCta: "Edit transcript / record again",
    },
    form: {
      nameLabel: "Full name",
      namePlaceholder: "e.g. Ramesh Kulkarni",
      tradeLabel: "Primary trade",
      tradePlaceholder: "e.g. electrician, plumber, painter",
      locationLabel: "Locality / area",
      locationPlaceholder: "e.g. Akurdi, Nigdi, Wakad",
      skillsLabel: "Specific skills",
      skillsPlaceholder: "Type a skill and press Add",
      addSkill: "Add",
      experienceLabel: "Years of experience",
      experiencePlaceholder: "Leave blank if preferred",
      rateLabel: "Indicative daily rate (₹ INR)",
      ratePlaceholder: "Leave blank if preferred",
      phoneLabel: "Phone number",
      phonePlaceholder: "e.g. +91 98200 10001",
      showPhoneLabel: "Show my phone number on my public Hunar Card",
      showPhoneHint:
        "By default your phone number is kept private unless you opt in here.",
      bioLabel: "Short work summary",
      bioPlaceholder: "Brief note about the kind of work you take up",
      languageLabel: "Preferred language",
      optionalTag: "Optional",
    },
    profile: {
      editProfile: "Edit profile",
      saveChanges: "Save profile changes",
      cancel: "Cancel",
      notSpecified: "Not specified",
      demoBanner:
        "Simulated demo profile — this record and its confirmations are demo fixtures for prototype evaluation.",
      confirmedProjects: "Client-confirmed projects",
      submittedProjects: "Total projects",
      privatePhoneNote: "Phone kept private",
      publicPhoneNote: "Visible on public card",
      portfolioTitle: "Work history",
      noProjectsYet: "No completed work added yet. Add photos of your finished jobs to build your portfolio.",
      addProjectCta: "Add completed work",
      phase3Note:
        "Requesting client confirmation links for submitted projects will be enabled in Phase 3.",
      phase4Note:
        "Public QR Hunar Card download and sharing will be enabled in Phase 4.",
    },
    portfolioForm: {
      heading: "Add completed work",
      subheading:
        "Upload 1 to 6 photos of finished work (JPEG, PNG, or WebP). You can let AI draft the title and summary or write them yourself.",
      photosLabel: "Project photos",
      photosHint: "Up to 6 photos • Max 8 MB each • JPEG, PNG, or WebP",
      beforeAfterToggle: "Optional: Add before & after photos",
      beforeLabel: "Before photo",
      afterLabel: "After photo",
      contextLabel: "What work did you do? (optional context)",
      contextPlaceholder:
        "Example: Replaced old fuse box with 8-way MCB panel and earthing in a 2BHK flat.",
      suggestAiCta: "Suggest details with AI",
      suggestingAiCta: "Preparing suggested details…",
      manualCta: "Write details myself",
      reviewHeading: "Review project details",
      aiSuggestionBanner:
        "AI-assisted suggestion — review and edit every field before saving. AI suggestions do not confirm or verify work.",
      titleLabel: "Project title",
      titlePlaceholder: "e.g. 8-Way MCB Distribution Board Replacement",
      tradeLabel: "Trade category",
      skillsLabel: "Skills used",
      skillsPlaceholder: "Type a skill and press Add",
      descriptionLabel: "Project description",
      descriptionPlaceholder: "Describe what was installed, repaired, or built.",
      preservedContextLabel: "Your original note",
      backToPhotosCta: "Back to photos",
      saveProjectCta: "Save project to portfolio",
      savingProjectCta: "Saving project…",
    },
    verification: {
      requestCta: "Ask client to confirm work",
      generatingCta: "Creating confirmation link…",
      replaceCta: "Generate replacement link",
      linkReadyLabel: "Share this single-use confirmation link with your client:",
      expiryNote:
        "Valid for 48 hours and works only once. Creating a replacement invalidates any earlier link.",
      copyCta: "Copy link",
      copiedCta: "Copied",
      shareCta: "Share",
      activeLinkNotice: "An active confirmation link was created earlier",
      expiredNotice:
        "The previous confirmation link expired. Generate a new link to ask your client again.",
      declinedNotice:
        "The previous confirmation request was declined. If needed, you can generate a replacement link.",
      readOnlyNote:
        "Viewing in read-only mode. Owner actions are available only in the browser session where this profile was created.",
    },
    clientVerify: {
      heading: "Confirm completed work",
      workerLabel: "Worker",
      contextLabel: "Worker's note",
      clientNameLabel: "Your name (optional)",
      clientNamePlaceholder: "e.g. Sunil Deshmukh",
      confirmCta: "Confirm work was completed",
      declineCta: "Decline",
      confirmedTitle: "Completion confirmed",
      confirmedBody:
        "Thank you. Your confirmation has been recorded for this project.",
      declinedTitle: "Response recorded",
      declinedBody:
        "You declined to confirm this project. The confirmation link can no longer be reused.",
      alreadyConfirmedTitle: "Project already confirmed",
      alreadyConfirmedBody:
        "This project has already received client confirmation.",
      expiredTitle: "Confirmation link expired",
      expiredBody:
        "This 48-hour confirmation link has expired. Ask the worker to share a fresh link if needed.",
      alreadyUsedTitle: "Confirmation link already used",
      alreadyUsedBody:
        "This single-use confirmation link has already been used and cannot be submitted again.",
      invalidTitle: "Link invalid or replaced",
    },
    hunarCard: {
      sectionHeading: "Your QR Hunar Card",
      sectionSubtitle:
        "Share, download, or print your portable public work identity. Customers see only your approved public details.",
      cardLabel: "HUNAR CARD • WORK IDENTITY",
      scanPrompt: "Scan QR or visit public profile:",
      confirmedSingular: "Client-confirmed project",
      confirmedPlural: "Client-confirmed projects",
      submittedAwaitingLabel: "worker-submitted (awaiting confirmation)",
      demoCardNotice: "Simulated demo profile for prototype evaluation",
      downloadCta: "Download card",
      printCta: "Print card",
      shareCta: "Share",
      copyCta: "Copy link",
      copiedCta: "Copied",
      openPublicProfileCta: "Open public profile",
      copiedToast: "Public profile link copied.",
      sharedToast: "Shared public profile.",
      downloadedPngToast: "Downloaded Hunar Card PNG.",
      downloadedSvgToast: "Downloaded Hunar Card SVG.",
    },
    publicProfile: {
      publicIdentityBadge: "Public work profile",
      aboutHeading: "About",
      submittedCountLabel: "Worker-submitted (awaiting confirmation)",
      callCta: "Call worker",
      whatsappCta: "WhatsApp",
      portfolioHeading: "Public work portfolio",
      trustNote:
        "Client-confirmed projects received project-specific completion confirmation. Worker-submitted projects have not been client-confirmed yet.",
      emptyPortfolio: "No portfolio projects have been added to this public profile yet.",
    },
    discovery: {
      eyebrow: "Real skills · Real work · Local trust",
      title: "Find the right hands for the job.",
      subtitle:
        "Describe what needs repair or installation in everyday language. USTAAD surfaces local tradespeople backed by documented work and client-confirmed projects.",
      queryLabel: "What needs fixing?",
      queryPlaceholder:
        "Example: Bathroom concealed pipe is leaking badly near Akurdi, urgent repair needed.",
      examplesHeading: "Try an everyday example",
      parseCta: "Find suitable workers",
      parsingCta: "Reading your request…",
      clearCta: "Clear",
      quickLocationPlaceholder: "Area or locality (optional)",
      quickUrgencyLabel: "Timing / urgency",
      reviewHeading: "Interpreted work brief",
      reviewSubtitle:
        "Review or refine how your request was understood before re-ranking matches.",
      missingLocationHint:
        "No locality was detected. Add your area below if you want local proximity considered.",
      missingTradeHint:
        "Trade was not certain from the description alone. Add a trade or specific skills if you know them.",
      tradeFieldLabel: "Primary trade",
      tradeFieldPlaceholder: "e.g. plumber, electrician, carpenter",
      skillsFieldLabel: "Relevant skills",
      skillsFieldPlaceholder: "Add skill and press Add",
      categoryFieldLabel: "Problem category",
      summaryFieldLabel: "Required work summary",
      locationFieldLabel: "Locality / area (optional)",
      locationFieldPlaceholder: "Leave blank unless needed (e.g. Akurdi, Nigdi)",
      urgencyFieldLabel: "Urgency",
      urgencyNone: "Not specified",
      urgencyNormal: "Normal",
      urgencyUrgent: "Urgent",
      urgencyEmergency: "Emergency",
      budgetFieldLabel: "Budget ceiling (₹ INR, optional)",
      budgetFieldPlaceholder: "Only if you have a daily rate budget",
      findWorkersCta: "Find suitable workers",
      findingWorkersCta: "Matching local workers…",
      resetParseCta: "Reset details",
      resultsHeading: "Matching workers",
      noLocationDisclosure:
        "Location was not specified, so locality proximity was not used to filter or boost results.",
      demoResultsBanner:
        "Some or all results below are simulated demo worker profiles with fixture confirmations for prototype evaluation.",
      matchScoreLabel: "Match fit",
      whyMatchedHeading: "Why this worker matched",
      evidenceHeading: "Relevant public work evidence",
      noConfirmedYetLabel: "New / unconfirmed yet",
      viewHunarCardCta: "View Hunar Card",
      noMatchTitle: "No registered workers matched this request",
      noMatchHint:
        "Try widening the locality, adjusting the trade/skills in the review panel above, or checking back as more workers join.",
      workerBannerPrompt: "Are you a skilled tradesperson?",
      workerBannerCta: "Create your Hunar Card",
    },
  },
  hi: {
    brandSubtitle: "असली हुनर। असली काम। स्थानीय भरोसा।",
    findWorker: "कारीगर खोजें",
    createWorkerProfile: "प्रोफ़ाइल बनाएं",
    trustLabels: {
      workerSubmitted: "कारीगर द्वारा जोड़ा गया",
      aiAssisted: "AI सहायता प्राप्त विवरण",
      clientConfirmed: "ग्राहक द्वारा पुष्ट",
    },
    phaseZeroTitle: "बुनियादी ढांचा तैयार है",
    phaseZeroSubtitle:
      "डेटाबेस स्कीमा, API अनुबंध, सिम्युलेटेड डेमो डेटा और फ्रंटएंड रूट्स सक्रिय हैं।",
    onboarding: {
      title: "अपने काम के बारे में बताएं",
      subtitle:
        "अंग्रेज़ी, हिंदी या मराठी में बोलें या कुछ पंक्तियाँ लिखें। सेव करने से पहले आप हर जानकारी सुधार सकते हैं।",
      micPrompt: "बोलने के लिए माइक दबाएं",
      micRequesting: "माइक्रोफ़ोन की अनुमति मांगी जा रही है…",
      micRecording: "रिकॉर्डिंग चालू है — साफ बोलें",
      micStop: "रोकें",
      micCancel: "रद्द करें",
      micDenied:
        "माइक्रोफ़ोन की अनुमति नहीं मिली। आप नीचे लिखकर या सीधे फॉर्म भरकर प्रोफ़ाइल बना सकते हैं।",
      micUnsupported:
        "इस ब्राउज़र में वॉइस रिकॉर्डिंग उपलब्ध नहीं है। आप नीचे लिखकर या सीधे फॉर्म भर सकते हैं।",
      audioRecorded: "आवाज़ रिकॉर्ड हो गई है।",
      clearAudio: "रिकॉर्डिंग हटाएं",
      transcriptLabel: "लिखा गया विवरण (संपादित करें)",
      transcriptPlaceholder:
        "उदाहरण: मेरा नाम सुरेश है। मैं प्लंबर हूँ, 6 साल का अनुभव है, निगडी में काम करता हूँ।",
      extractCta: "मेरी प्रोफ़ाइल तैयार करें",
      extractingCta: "ड्राफ्ट तैयार हो रहा है…",
      manualEntryCta: "सीधे हाथ से विवरण भरें",
      reviewTitle: "अपनी प्रोफ़ाइल जांचें",
      reviewSubtitle:
        "अभी कुछ सेव नहीं हुआ है। हर जानकारी जांचें और ज़रूरी बदलाव करें।",
      missingFieldsPrompt: "ये जानकारी नहीं मिली — चाहें तो जोड़ सकते हैं:",
      saveProfileCta: "पुष्टि करें और प्रोफ़ाइल सेव करें",
      savingProfileCta: "सेव हो रहा है…",
      backToVoiceCta: "वापस जाकर टेक्स्ट या आवाज़ बदलें",
    },
    form: {
      nameLabel: "पूरा नाम",
      namePlaceholder: "जैसे: सुरेश काळे",
      tradeLabel: "मुख्य काम (ट्रेड)",
      tradePlaceholder: "जैसे: electrician, plumber, painter",
      locationLabel: "इलाका / शहर",
      locationPlaceholder: "जैसे: निगडी, आकुर्डी, वाकड",
      skillsLabel: "विशेष कौशल",
      skillsPlaceholder: "कौशल लिखें और जोड़ें दबाएं",
      addSkill: "जोड़ें",
      experienceLabel: "अनुभव (साल)",
      experiencePlaceholder: "न बताना चाहें तो खाली छोड़ें",
      rateLabel: "अनुमानित दैनिक दर (₹)",
      ratePlaceholder: "न बताना चाहें तो खाली छोड़ें",
      phoneLabel: "फ़ोन नंबर",
      phonePlaceholder: "जैसे: +91 98200 10001",
      showPhoneLabel: "मेरा फ़ोन नंबर पब्लिक हुनर कार्ड पर दिखाएं",
      showPhoneHint: "जब तक आप चुनते नहीं हैं, आपका नंबर निजी रहता है।",
      bioLabel: "काम का संक्षिप्त परिचय",
      bioPlaceholder: "आप किस तरह का काम करते हैं",
      languageLabel: "पसंदीदा भाषा",
      optionalTag: "वैकल्पिक",
    },
    profile: {
      editProfile: "प्रोफ़ाइल संपादित करें",
      saveChanges: "बदलाव सेव करें",
      cancel: "रद्द करें",
      notSpecified: "उल्लेखित नहीं",
      demoBanner:
        "सिम्युलेटेड डेमो प्रोफ़ाइल — यह रिकॉर्ड केवल प्रोटोटाइप जांच के लिए है।",
      confirmedProjects: "ग्राहक द्वारा पुष्ट कार्य",
      submittedProjects: "कुल कार्य",
      privatePhoneNote: "फ़ोन नंबर निजी है",
      publicPhoneNote: "पब्लिक कार्ड पर दिखेगा",
      portfolioTitle: "काम का इतिहास",
      noProjectsYet: "अभी कोई काम नहीं जोड़ा गया है। अपना पोर्टफोलियो बनाने के लिए पूरे काम की फोटो जोड़ें।",
      addProjectCta: "पूरा काम जोड़ें",
      phase3Note:
        "ग्राहक से काम की पुष्टि लिंक भेजना Phase 3 में शुरू होगा।",
      phase4Note:
        "पब्लिक QR हुनर कार्ड डाउनलोड और शेयर करना Phase 4 में शुरू होगा।",
    },
    portfolioForm: {
      heading: "पूरा किया गया काम जोड़ें",
      subheading:
        "अपने काम की 1 से 6 फोटो अपलोड करें (JPEG, PNG, या WebP)। आप AI से सुझाव ले सकते हैं या खुद लिख सकते हैं।",
      photosLabel: "काम की फोटो",
      photosHint: "अधिकतम 6 फोटो • प्रति फोटो 8 MB तक • JPEG, PNG, WebP",
      beforeAfterToggle: "वैकल्पिक: काम से पहले और बाद की फोटो जोड़ें",
      beforeLabel: "पहले की फोटो",
      afterLabel: "बाद की फोटो",
      contextLabel: "आपने क्या काम किया? (संक्षिप्त जानकारी)",
      contextPlaceholder:
        "उदाहरण: 2BHK घर में पुराना फ्यूज बॉक्स हटाकर 8-वे MCB पैनल लगाया।",
      suggestAiCta: "AI से विवरण सुझाएं",
      suggestingAiCta: "सुझाव तैयार हो रहा है…",
      manualCta: "खुद विवरण लिखें",
      reviewHeading: "प्रोजेक्ट विवरण जांचें",
      aiSuggestionBanner:
        "AI द्वारा सुझाया गया विवरण — सेव करने से पहले जांचें और सुधारें। AI सुझाव काम की पुष्टि नहीं करता।",
      titleLabel: "प्रोजेक्ट का शीर्षक",
      titlePlaceholder: "जैसे: 8-वे MCB पैनल इंस्टॉलेशन",
      tradeLabel: "काम की श्रेणी",
      skillsLabel: "उपयोग किए गए कौशल",
      skillsPlaceholder: "कौशल लिखें और जोड़ें दबाएं",
      descriptionLabel: "काम का विवरण",
      descriptionPlaceholder: "बताएं कि क्या लगाया, सुधारा या बनाया गया।",
      preservedContextLabel: "आपका मूल नोट",
      backToPhotosCta: "फोटो पर वापस जाएं",
      saveProjectCta: "पोर्टफोलियो में सेव करें",
      savingProjectCta: "सेव हो रहा है…",
    },
    verification: {
      requestCta: "ग्राहक से पुष्टि करवाएं",
      generatingCta: "लिंक बन रहा है…",
      replaceCta: "नया लिंक बनाएं",
      linkReadyLabel: "यह एक-बार उपयोग होने वाला पुष्टि लिंक अपने ग्राहक को भेजें:",
      expiryNote:
        "यह लिंक 48 घंटे के लिए मान्य है और केवल एक बार उपयोग किया जा सकता है।",
      copyCta: "लिंक कॉपी करें",
      copiedCta: "कॉपी हो गया",
      shareCta: "शेयर करें",
      activeLinkNotice: "एक सक्रिय पुष्टि लिंक पहले से बना हुआ है",
      expiredNotice:
        "पिछला पुष्टि लिंक समाप्त हो गया है। ग्राहक को फिर से भेजने के लिए नया लिंक बनाएं।",
      declinedNotice:
        "पिछला पुष्टि अनुरोध अस्वीकार किया गया था। आवश्यकता हो तो आप नया लिंक बना सकते हैं।",
      readOnlyNote:
        "यह प्रोफ़ाइल केवल देखने के लिए है। बदलाव केवल उसी ब्राउज़र सत्र से किए जा सकते हैं जहाँ प्रोफ़ाइल बनी थी।",
    },
    clientVerify: {
      heading: "पूर्ण काम की पुष्टि करें",
      workerLabel: "कारीगर",
      contextLabel: "कारीगर का नोट",
      clientNameLabel: "आपका नाम (वैकल्पिक)",
      clientNamePlaceholder: "जैसे: सुनील देशमुख",
      confirmCta: "पुष्टि करें कि काम पूरा हुआ",
      declineCta: "अस्वीकार करें",
      confirmedTitle: "काम की पुष्टि दर्ज हो गई",
      confirmedBody: "धन्यवाद। इस प्रोजेक्ट के लिए आपकी पुष्टि दर्ज कर ली गई है।",
      declinedTitle: "प्रतिक्रिया दर्ज की गई",
      declinedBody:
        "आपने इस प्रोजेक्ट की पुष्टि नहीं की। यह लिंक अब दोबारा उपयोग नहीं किया जा सकता।",
      alreadyConfirmedTitle: "प्रोजेक्ट पहले ही पुष्ट हो चुका है",
      alreadyConfirmedBody: "इस प्रोजेक्ट के लिए ग्राहक की पुष्टि पहले ही मिल चुकी है।",
      expiredTitle: "पुष्टि लिंक समाप्त हो गया",
      expiredBody:
        "यह 48 घंटे का पुष्टि लिंक समाप्त हो गया है। आवश्यकता हो तो कारीगर से नया लिंक मांगें।",
      alreadyUsedTitle: "लिंक पहले ही उपयोग हो चुका है",
      alreadyUsedBody:
        "यह एक-बार उपयोग होने वाला लिंक पहले ही इस्तेमाल हो चुका है।",
      invalidTitle: "लिंक अमान्य या बदला गया है",
    },
    hunarCard: {
      sectionHeading: "आपका QR हुनर कार्ड",
      sectionSubtitle:
        "अपनी पब्लिक कार्य पहचान शेयर, डाउनलोड या प्रिंट करें। ग्राहकों को केवल आपकी स्वीकृत सार्वजनिक जानकारी दिखती है।",
      cardLabel: "हुनर कार्ड • कार्य पहचान",
      scanPrompt: "QR स्कैन करें या पब्लिक प्रोफ़ाइल खोलें:",
      confirmedSingular: "ग्राहक द्वारा पुष्ट कार्य",
      confirmedPlural: "ग्राहक द्वारा पुष्ट कार्य",
      submittedAwaitingLabel: "कारीगर द्वारा जोड़ा गया (पुष्टि लंबित)",
      demoCardNotice: "प्रोटोटाइप जांच के लिए सिम्युलेटेड डेमो प्रोफ़ाइल",
      downloadCta: "कार्ड डाउनलोड करें",
      printCta: "प्रिंट करें",
      shareCta: "शेयर करें",
      copyCta: "लिंक कॉपी करें",
      copiedCta: "कॉपी हो गया",
      openPublicProfileCta: "पब्लिक प्रोफ़ाइल देखें",
      copiedToast: "पब्लिक प्रोफ़ाइल लिंक कॉपी हो गया।",
      sharedToast: "पब्लिक प्रोफ़ाइल शेयर किया गया।",
      downloadedPngToast: "हुनर कार्ड PNG डाउनलोड हो गया।",
      downloadedSvgToast: "हुनर कार्ड SVG डाउनलोड हो गया।",
    },
    publicProfile: {
      publicIdentityBadge: "सार्वजनिक कार्य प्रोफ़ाइल",
      aboutHeading: "परिचय",
      submittedCountLabel: "कारीगर द्वारा जोड़े गए (पुष्टि लंबित)",
      callCta: "कॉल करें",
      whatsappCta: "व्हाट्सऐप",
      portfolioHeading: "सार्वजनिक कार्य पोर्टफोलियो",
      trustNote:
        "ग्राहक द्वारा पुष्ट कार्यों को प्रोजेक्ट-विशेष पुष्टि मिली है। कारीगर द्वारा जोड़े गए कार्य अभी ग्राहक द्वारा पुष्ट नहीं हैं।",
      emptyPortfolio: "इस सार्वजनिक प्रोफ़ाइल पर अभी कोई कार्य नहीं जोड़ा गया है।",
    },
    discovery: {
      eyebrow: "असली हुनर · असली काम · स्थानीय भरोसा",
      title: "हर काम के लिए सही हुनरमंद हाथ खोजें।",
      subtitle:
        "रोज़मर्रा की हिंदी, मराठी या अंग्रेज़ी में समस्या लिखें। USTAAD वास्तविक काम और ग्राहक-पुष्ट प्रमाण के आधार पर स्थानीय कारीगर दिखाता है।",
      queryLabel: "आपको किस काम में मदद चाहिए?",
      queryPlaceholder:
        "उदाहरण: आकुर्डी के पास बाथरूम की पाइप में तेज़ लीकेज है, तुरंत मरम्मत चाहिए।",
      examplesHeading: "उदाहरण चुनकर देखें",
      parseCta: "उपयुक्त कारीगर खोजें",
      parsingCta: "समस्या समझी जा रही है…",
      clearCta: "साफ़ करें",
      quickLocationPlaceholder: "इलाका / क्षेत्र (वैकल्पिक)",
      quickUrgencyLabel: "तात्कालिकता",
      reviewHeading: "समझी गई काम की जानकारी",
      reviewSubtitle:
        "परिणाम अपडेट करने से पहले इलाका, कौशल या बजट जैसी जानकारी जांचें और सुधारें।",
      missingLocationHint:
        "इलाका नहीं मिला। नज़दीकी प्राथमिकता के लिए नीचे इलाका जोड़ें।",
      missingTradeHint:
        "विवरण से काम की श्रेणी स्पष्ट नहीं हुई। चाहें तो नीचे काम या कौशल लिखें।",
      tradeFieldLabel: "मुख्य काम (ट्रेड)",
      tradeFieldPlaceholder: "जैसे: plumber, electrician, carpenter",
      skillsFieldLabel: "ज़रूरी कौशल",
      skillsFieldPlaceholder: "कौशल लिखें और जोड़ें दबाएं",
      categoryFieldLabel: "समस्या श्रेणी",
      summaryFieldLabel: "ज़रूरी काम का सार",
      locationFieldLabel: "इलाका / क्षेत्र (वैकल्पिक)",
      locationFieldPlaceholder: "जैसे: Akurdi, Nigdi (ज़रूरी न हो तो खाली छोड़ें)",
      urgencyFieldLabel: "तात्कालिकता",
      urgencyNone: "उल्लेखित नहीं",
      urgencyNormal: "सामान्य",
      urgencyUrgent: "जल्दी",
      urgencyEmergency: "आपातकालीन",
      budgetFieldLabel: "अनुमानित बजट (₹, वैकल्पिक)",
      budgetFieldPlaceholder: "यदि तय बजट हो तो लिखें",
      findWorkersCta: "उपयुक्त कारीगर खोजें",
      findingWorkersCta: "कारीगर खोजे जा रहे हैं…",
      resetParseCta: "विवरण रीसेट करें",
      resultsHeading: "उपयुक्त कारीगर",
      noLocationDisclosure:
        "इलाका नहीं दिया गया था, इसलिए स्थान के आधार पर फ़िल्टर नहीं किया गया है।",
      demoResultsBanner:
        "नीचे दिखाए गए कुछ या सभी परिणाम प्रोटोटाइप जांच के लिए सिम्युलेटेड डेमो प्रोफ़ाइल हैं।",
      matchScoreLabel: "मिलान स्कोर",
      whyMatchedHeading: "यह कारीगर क्यों मिला",
      evidenceHeading: "संबंधित सार्वजनिक कार्य प्रमाण",
      noConfirmedYetLabel: "नया / अभी पुष्ट नहीं",
      viewHunarCardCta: "पब्लिक हुनर कार्ड देखें",
      noMatchTitle: "अभी कोई उपयुक्त कारीगर नहीं मिला",
      noMatchHint:
        "ऊपर इलाका या काम का विवरण बदलकर फिर से खोजने का प्रयास करें।",
      workerBannerPrompt: "क्या आप कुशल कारीगर हैं?",
      workerBannerCta: "अपना हुनर कार्ड बनाएं",
    },
  },
  mr: {
    brandSubtitle: "खरे कौशल्य. खरे काम. स्थानिक विश्वास.",
    findWorker: "कारागीर शोधा",
    createWorkerProfile: "प्रोफाइल तयार करा",
    trustLabels: {
      workerSubmitted: "कारागीराने जोडलेले",
      aiAssisted: "AI सहाय्यित तपशील",
      clientConfirmed: "ग्राहकाने पुष्टी केलेले",
    },
    phaseZeroTitle: "प्राथमिक पाया तयार आहे",
    phaseZeroSubtitle:
      "डेटाबेस स्कीमा, API कॉन्ट्रॅक्ट्स, सिम्युलेटेड डेमो डेटा आणि फ्रंटएंड रूट्स कार्यरत आहेत.",
    onboarding: {
      title: "तुमच्या कामाबद्दल सांगा",
      subtitle:
        "इंग्रजी, हिंदी किंवा मराठीत थोडक्यात बोला किंवा टाइप करा. सेव्ह करण्यापूर्वी तुम्ही प्रत्येक माहिती बदलू शकता.",
      micPrompt: "बोलण्यासाठी माइक दाबा",
      micRequesting: "मायक्रोफोन परवानगी मागवत आहे…",
      micRecording: "रेकॉर्डिंग सुरू आहे — स्पष्ट बोला",
      micStop: "थांबवा",
      micCancel: "रद्द करा",
      micDenied:
        "मायक्रोफोन परवानगी नाकारली गेली. तुम्ही खाली टाइप करून किंवा थेट फॉर्म भरून प्रोफाइल बनवू शकता.",
      micUnsupported:
        "या ब्राउझरमध्ये व्हॉइस रेकॉर्डिंग उपलब्ध नाही. तुम्ही खाली टाइप करून किंवा थेट फॉर्म भरू शकता.",
      audioRecorded: "आवाज रेकॉर्ड झाला आहे.",
      clearAudio: "रेकॉर्डिंग काढा",
      transcriptLabel: "लिहिलेला मजकूर (संपादन करण्यायोग्य)",
      transcriptPlaceholder:
        "उदाहरण: माझं नाव रमेश आहे. मी इलेक्ट्रिशियन आहे आणि आकुर्डीमध्ये 8 वर्षे काम करतो.",
      extractCta: "माझी प्रोफाइल तयार करा",
      extractingCta: "ड्राफ्ट तयार होत आहे…",
      manualEntryCta: "थेट हाताने माहिती भरा",
      reviewTitle: "तुमची प्रोफाइल तपासा",
      reviewSubtitle:
        "अजून काहीही सेव्ह झालेले नाही. सर्व माहिती तपासा आणि हवे ते बदल करा.",
      missingFieldsPrompt: "ही माहिती सांगितली गेली नाही — हवी असल्यास भरा:",
      saveProfileCta: "निश्चित करा आणि सेव्ह करा",
      savingProfileCta: "सेव्ह होत आहे…",
      backToVoiceCta: "मजकूर किंवा आवाज बदलण्यासाठी मागे जा",
    },
    form: {
      nameLabel: "पूर्ण नाव",
      namePlaceholder: "उदा. रमेश कुलकर्णी",
      tradeLabel: "मुख्य काम (व्यवसाय)",
      tradePlaceholder: "उदा. electrician, plumber, painter",
      locationLabel: "परिसर / शहर",
      locationPlaceholder: "उदा. आकुर्डी, निगडी, वाकड",
      skillsLabel: "विशेष कौशल्ये",
      skillsPlaceholder: "कौशल्य लिहा आणि जोडा दाबा",
      addSkill: "जोडा",
      experienceLabel: "अनुभव (वर्षे)",
      experiencePlaceholder: "नसल्यास रिकामे ठेवा",
      rateLabel: "अंदाजे दैनिक दर (₹)",
      ratePlaceholder: "नसल्यास रिकामे ठेवा",
      phoneLabel: "फोन नंबर",
      phonePlaceholder: "उदा. +91 98200 10001",
      showPhoneLabel: "माझा फोन नंबर पब्लिक हुनर कार्डवर दाखवा",
      showPhoneHint: "तुम्ही परवानगी दिल्याशिवाय फोन नंबर खाजगी राहतो.",
      bioLabel: "कामाची थोडक्यात माहिती",
      bioPlaceholder: "तुम्ही कोणत्या प्रकारचे काम करता",
      languageLabel: "पसंतीची भाषा",
      optionalTag: "ऐच्छिक",
    },
    profile: {
      editProfile: "प्रोफाइल बदला",
      saveChanges: "बदल सेव्ह करा",
      cancel: "रद्द करा",
      notSpecified: "नमूद नाही",
      demoBanner:
        "सिम्युलेटेड डेमो प्रोफाइल — हा डेटा फक्त प्रोटोटाइप चाचणीसाठी आहे.",
      confirmedProjects: "ग्राहकाने पुष्टी केलेली कामे",
      submittedProjects: "एकूण कामे",
      privatePhoneNote: "फोन नंबर खाजगी आहे",
      publicPhoneNote: "पब्लिक कार्डवर दिसेल",
      portfolioTitle: "कामाचा इतिहास",
      noProjectsYet: "अजून कोणतेही काम जोडलेले नाही. पोर्टफोलिओ बनवण्यासाठी पूर्ण केलेल्या कामाचे फोटो जोडा.",
      addProjectCta: "पूर्ण काम जोडा",
      phase3Note:
        "ग्राहकाकडून कामाची पुष्टी लिंक पाठवणे Phase 3 मध्ये उपलब्ध होईल.",
      phase4Note:
        "पब्लिक QR हुनर कार्ड डाउनलोड आणि शेअर करणे Phase 4 मध्ये उपलब्ध होईल.",
    },
    portfolioForm: {
      heading: "पूर्ण केलेले काम जोडा",
      subheading:
        "कामाचे 1 ते 6 फोटो अपलोड करा (JPEG, PNG, किंवा WebP). तुम्ही AI कडून सूचना घेऊ शकता किंवा स्वतः लिहू शकता.",
      photosLabel: "कामाचे फोटो",
      photosHint: "कमाल 6 फोटो • प्रत्येक 8 MB पर्यंत • JPEG, PNG, WebP",
      beforeAfterToggle: "ऐच्छिक: कामापूर्वीचा आणि नंतरचा फोटो जोडा",
      beforeLabel: "पूर्वीचा फोटो",
      afterLabel: "नंतरचा फोटो",
      contextLabel: "तुम्ही कोणते काम केले? (थोडक्यात माहिती)",
      contextPlaceholder:
        "उदाहरण: 2BHK फ्लॅटमध्ये जुना फ्यूज बॉक्स बदलून 8-वे MCB पॅनेल बसवले.",
      suggestAiCta: "AI ने तपशील सुचवा",
      suggestingAiCta: "तपशील तयार होत आहेत…",
      manualCta: "मी स्वतः तपशील लिहितो",
      reviewHeading: "प्रोजेक्ट तपशील तपासा",
      aiSuggestionBanner:
        "AI ने सुचवलेला तपशील — सेव्ह करण्यापूर्वी तपासा आणि बदला. AI सूचना म्हणजे कामाची पुष्टी नाही.",
      titleLabel: "प्रोजेक्टचे नाव",
      titlePlaceholder: "उदा. 8-वे MCB डिस्ट्रिब्युशन बोर्ड बसवणे",
      tradeLabel: "कामाचा प्रकार",
      skillsLabel: "वापरलेली कौशल्ये",
      skillsPlaceholder: "कौशल्य लिहा आणि जोडा दाबा",
      descriptionLabel: "कामाचे वर्णन",
      descriptionPlaceholder: "काय बसवले, दुरुस्त केले किंवा बनवले ते लिहा.",
      preservedContextLabel: "तुमची मूळ नोंद",
      backToPhotosCta: "फोटोंकडे परत जा",
      saveProjectCta: "पोर्टफोलिओमध्ये सेव्ह करा",
      savingProjectCta: "सेव्ह होत आहे…",
    },
    verification: {
      requestCta: "ग्राहकाकडून पुष्टी घ्या",
      generatingCta: "लिंक तयार होत आहे…",
      replaceCta: "नवीन लिंक तयार करा",
      linkReadyLabel: "ही एकदाच वापरता येणारी पुष्टी लिंक तुमच्या ग्राहकाला पाठवा:",
      expiryNote:
        "ही लिंक 48 तासांसाठी वैध आहे आणि फक्त एकदाच वापरता येते.",
      copyCta: "लिंक कॉपी करा",
      copiedCta: "कॉपी झाली",
      shareCta: "शेअर करा",
      activeLinkNotice: "एक सक्रिय पुष्टी लिंक आधीच तयार केली आहे",
      expiredNotice:
        "मागील पुष्टी लिंकची मुदत संपली आहे. ग्राहकासाठी नवीन लिंक तयार करा.",
      declinedNotice:
        "मागील पुष्टी विनंती नाकारली गेली होती. आवश्यक असल्यास तुम्ही नवीन लिंक तयार करू शकता.",
      readOnlyNote:
        "ही प्रोफाइल फक्त पाहण्यासाठी आहे. बदल फक्त ती तयार केलेल्या ब्राउझर सत्रातूनच करता येतात.",
    },
    clientVerify: {
      heading: "पूर्ण झालेल्या कामाची पुष्टी करा",
      workerLabel: "कारागीर",
      contextLabel: "कारागीराची नोंद",
      clientNameLabel: "तुमचे नाव (ऐच्छिक)",
      clientNamePlaceholder: "उदा. सुनील देशमुख",
      confirmCta: "काम पूर्ण झाल्याची पुष्टी करा",
      declineCta: "नाकारा",
      confirmedTitle: "काम पूर्ण झाल्याची पुष्टी नोंदवली",
      confirmedBody: "धन्यवाद. या प्रोजेक्टसाठी तुमची पुष्टी नोंदवली गेली आहे.",
      declinedTitle: "प्रतिसाद नोंदवला गेला",
      declinedBody:
        "तुम्ही या प्रोजेक्टची पुष्टी नाकारली आहे. ही लिंक पुन्हा वापरता येणार नाही.",
      alreadyConfirmedTitle: "प्रोजेक्टची आधीच पुष्टी झाली आहे",
      alreadyConfirmedBody: "या प्रोजेक्टसाठी ग्राहकाची पुष्टी आधीच नोंदवली आहे.",
      expiredTitle: "पुष्टी लिंकची मुदत संपली आहे",
      expiredBody:
        "ही 48 तासांची लिंक कालबाह्य झाली आहे. हवी असल्यास कारागीराकडे नवीन लिंक मागा.",
      alreadyUsedTitle: "लिंक आधीच वापरली गेली आहे",
      alreadyUsedBody: "ही एकदाच वापरता येणारी लिंक आधीच वापरली आहे.",
      invalidTitle: "लिंक अवैध किंवा बदललेली आहे",
    },
    hunarCard: {
      sectionHeading: "तुमचे QR हुनर कार्ड",
      sectionSubtitle:
        "तुमची पब्लिक कामाची ओळख शेअर, डाउनलोड किंवा प्रिंट करा. ग्राहकांना फक्त तुमची मंजूर केलेली सार्वजनिक माहिती दिसते.",
      cardLabel: "हुनर कार्ड • कामाची ओळख",
      scanPrompt: "QR स्कॅन करा किंवा पब्लिक प्रोफाइल उघडा:",
      confirmedSingular: "ग्राहकाने पुष्टी केलेले काम",
      confirmedPlural: "ग्राहकाने पुष्टी केलेली कामे",
      submittedAwaitingLabel: "कारागीराने जोडलेले (पुष्टी बाकी)",
      demoCardNotice: "प्रोटोटाइप चाचणीसाठी सिम्युलेटेड डेमो प्रोफाइल",
      downloadCta: "कार्ड डाउनलोड करा",
      printCta: "प्रिंट करा",
      shareCta: "शेअर करा",
      copyCta: "लिंक कॉपी करा",
      copiedCta: "कॉपी झाली",
      openPublicProfileCta: "पब्लिक प्रोफाइल पहा",
      copiedToast: "पब्लिक प्रोफाइल लिंक कॉपी झाली.",
      sharedToast: "पब्लिक प्रोफाइल शेअर केले.",
      downloadedPngToast: "हुनर कार्ड PNG डाउनलोड झाले.",
      downloadedSvgToast: "हुनर कार्ड SVG डाउनलोड झाले.",
    },
    publicProfile: {
      publicIdentityBadge: "सार्वजनिक कार्य प्रोफाइल",
      aboutHeading: "माहिती",
      submittedCountLabel: "कारागीराने जोडलेली (पुष्टी बाकी)",
      callCta: "कॉल करा",
      whatsappCta: "व्हॉट्सअॅप",
      portfolioHeading: "सार्वजनिक कामाचा पोर्टफोलिओ",
      trustNote:
        "ग्राहकाने पुष्टी केलेल्या कामांना प्रोजेक्ट-निहाय पुष्टी मिळाली आहे. कारागीराने जोडलेल्या कामांची पुष्टी अद्याप झालेली नाही.",
      emptyPortfolio: "या सार्वजनिक प्रोफाइलवर अद्याप कोणतेही काम जोडलेले नाही.",
    },
    discovery: {
      eyebrow: "खरे कौशल्य · खरे काम · स्थानिक विश्वास",
      title: "योग्य कामासाठी योग्य कुशल हात शोधा.",
      subtitle:
        "तुमची समस्या रोजच्या मराठी, हिंदी किंवा इंग्रजीत लिहा. USTAAD प्रत्यक्ष काम आणि ग्राहकांनी पुष्टी केलेल्या पुराव्याच्या आधारे स्थानिक कारागीर सुचवते.",
      queryLabel: "कोणते काम दुरुस्त करायचे आहे?",
      queryPlaceholder:
        "उदाहरण: आकुर्डी जवळ बाथरूममधील पाइपमधून पाणी गळत आहे, तातडीने दुरुस्ती हवी आहे.",
      examplesHeading: "उदाहरण निवडून पहा",
      parseCta: "योग्य कारागीर शोधा",
      parsingCta: "माहिती तपासत आहे…",
      clearCta: "रिकामे करा",
      quickLocationPlaceholder: "परिसर / भाग (ऐच्छिक)",
      quickUrgencyLabel: "तातडी",
      reviewHeading: "समजलेला कामाचा तपशील",
      reviewSubtitle:
        "कारागीर क्रमवारी अद्ययावत करण्यापूर्वी परिसर, कौशल्ये किंवा बजेट तपासा आणि बदला.",
      missingLocationHint:
        "परिसर नमूद केलेला नाही. जवळचा परिसर विचारात घेण्यासाठी खाली भाग लिहा.",
      missingTradeHint:
        "वर्णनातून कामाचा प्रकार स्पष्ट झाला नाही. माहिती असल्यास व्यवसाय किंवा कौशल्ये लिहा.",
      tradeFieldLabel: "मुख्य काम (व्यवसाय)",
      tradeFieldPlaceholder: "उदा. plumber, electrician, carpenter",
      skillsFieldLabel: "आवश्यक कौशल्ये",
      skillsFieldPlaceholder: "कौशल्य लिहा आणि जोडा दाबा",
      categoryFieldLabel: "समस्येचा प्रकार",
      summaryFieldLabel: "आवश्यक कामाचा सारांश",
      locationFieldLabel: "परिसर / भाग (ऐच्छिक)",
      locationFieldPlaceholder: "उदा. Akurdi, Nigdi",
      urgencyFieldLabel: "तातडी",
      urgencyNone: "नमूद नाही",
      urgencyNormal: "सामान्य",
      urgencyUrgent: "तातडीचे",
      urgencyEmergency: "अत्यंत तातडीचे",
      budgetFieldLabel: "कमाल बजेट (₹, ऐच्छिक)",
      budgetFieldPlaceholder: "असल्यास दैनिक दर बजेट लिहा",
      findWorkersCta: "योग्य कारागीर शोधा",
      findingWorkersCta: "कारागीर शोधत आहे…",
      resetParseCta: "माहिती पूर्ववत करा",
      resultsHeading: "जुळणारे कारागीर",
      noLocationDisclosure:
        "परिसर दिलेला नसल्यामुळे अंतराच्या आधारावर फिल्टर केलेले नाही.",
      demoResultsBanner:
        "खालील काही किंवा सर्व नोंदी प्रोटोटाइप चाचणीसाठी सिम्युलेटेड डेमो प्रोफाइल आहेत.",
      matchScoreLabel: "योग्यता गुण",
      whyMatchedHeading: "हा कारागीर का निवडला",
      evidenceHeading: "संबंधित सार्वजनिक कामाचा पुरावा",
      noConfirmedYetLabel: "नवीन / अद्याप पुष्टी नाही",
      viewHunarCardCta: "पब्लिक हुनर कार्ड पहा",
      noMatchTitle: "सध्या कोणताही योग्य कारागीर सापडला नाही",
      noMatchHint:
        "वर परिसर किंवा कामाचे तपशील बदलून पुन्हा शोधण्याचा प्रयत्न करा.",
      workerBannerPrompt: "तुम्ही कुशल कारागीर आहात का?",
      workerBannerCta: "तुमचे हुनर कार्ड बनवा",
    },
  },
};

interface LanguageContextValue {
  language: SupportedLanguage;
  setLanguage: (lang: SupportedLanguage) => void;
  t: TranslationStrings;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<SupportedLanguage>("en");

  return (
    <LanguageContext.Provider
      value={{
        language,
        setLanguage,
        t: TRANSLATIONS[language],
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used within LanguageProvider");
  }
  return ctx;
}
