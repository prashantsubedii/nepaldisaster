- Offline page and share buttons (layout step 10). A new offline page, offline.html, opens when a page is asked for
  with no signal and was never saved on the phone. It is plain HTML with no scripts, so everything on it is in the
  page itself: a line saying the reader is offline, the emergency numbers as tap-to-call links with 1234 first
  (1234 disaster hotline, 100 Nepal Police, 101 fire brigade, 102 ambulance, 1114 Armed Police Force, 1115 health
  helpline, worded as on the safety guides), links to pages the phone has saved (safety guides, home, the Budhi
  Gandaki flood report, situation details, highway updates) and a "Try again" link, in English and Nepali one
  under the other. The service worker keeps it with the other pages (cache version nd-v3) and shows it only when the
  network fails: a page that loads, a server's error page, and a saved page are shown as before, and a page that
  was never saved now waits for a slow network instead of being replaced after 4 seconds. Scripts, styles, the
  live feeds (/api, /lite, live_data.json) and the warning notifications work as before. The offline page is not in
  the site frame or the sitemap. A "Share this page" box now sits just above "Keep going" on the flood report,
  the flood overview, situation details, the safety guides, highway updates, I'm safe and the People hub. On a
  phone with a share sheet it is one Share button and Copy link; otherwise Copy link, WhatsApp, Viber and SMS. What
  is shared is the page title and its plain address, never the address bar, so nothing typed into a page goes with
  it.

  New Nepali strings for a native speaker to check (English → Nepali):

  - You are offline → तपाईं अफलाइन हुनुहुन्छ
  - This page is not saved on this phone and needs signal to open. You can still call the numbers below. → यो
    पृष्ठ यो फोनमा सुरक्षित छैन, खोल्न सिग्नल चाहिन्छ। तलका नम्बरमा भने फोन गर्न सक्नुहुन्छ।
  - Try again → फेरि प्रयास गर्नुहोस्
  - Saved on this phone → यो फोनमा सुरक्षित पृष्ठ
  - These open without signal. Figures in them are from the last time they loaded. → यी सिग्नलबिना खुल्छन्।
    तिनमा भएका तथ्यांक पछिल्लो पटक खुल्दाका हुन्।
  - Share this page → यो पृष्ठ सेयर गर्नुहोस्
  - Send it to family and friends who may need it. → यो चाहिन सक्ने परिवार र साथीहरूलाई पठाउनुहोस्।
  - Copy link → लिङ्क कपी गर्नुहोस्
