- The home page now has two modes, set from the status card's own answer (no new data is fetched). During a
  warning or a danger notice, the top of the page shows only what someone in danger needs, in this order: the
  status card, the call row, "Your district" and the helplines; the latest update, the live readings, "Find what
  you need", the fold-out sections and "Keep going" follow. When things are calm, or the feeds can't be confirmed
  or are still loading, the page keeps its written order and adds a short "This season" card before "Your
  district": two or three lines on what to watch for this month in Nepal time (cold waves and fog, forest fires and
  smoke, pre-monsoon storms and lightning, monsoon floods, landslides and road closures, glacial lake floods,
  dengue, festival travel), each linking to the safety guides, road updates, weather or the live map, and always
  an earthquake line that links to drop, cover, hold on. The card uses neutral colours only; red and amber stay
  for warnings. Sections are moved in the page itself, so screen readers and the keyboard follow the same order
  that is seen; nothing is removed or hidden, and without scripts the page reads in its usual order. The season
  table is one plain object in assets/app.js (HOME_SEASON), from the site's own season research, and makes no
  claims with figures. Every new word is in English and Nepali, no text is under 14px, and
  tools/test_home_modes.js checks the month in Nepal time (including the night of 30 November, which is already
  1 December in Kathmandu), the earthquake line, the links, the mode for each status and the order of sections.
  New Nepali strings, for a native speaker to check:
  - home.season.h: यो मौसम
  - home.season.cold: तराईमा शीतलहरले मानिस बिरामी पर्न सक्छन्। बालबालिका र वृद्धवृद्धालाई न्यानो राख्नुहोस्।
  - home.season.fog: तराईमा बाक्लो हुस्सुले सडक यात्रा र उडान ढिलो हुन सक्छ। यात्राअघि जाँच गर्नुहोस्।
  - home.season.fogend: बिहानको चिसो र हुस्सु घट्दै छ। यात्राअघि मौसमको पूर्वानुमान हेर्नुहोस्।
  - home.season.firestart: वन डढेलोको मौसम सुरु हुँदै छ। बलिरहेको आगो छोडेर नजानुहोस्, जङ्गल नजिक फोहोर
    नजलाउनुहोस्।
  - home.season.fire: वन डढेलोको मौसम। धुवाँले हावा अस्वस्थ हुन सक्छ। नक्सामा डढेलो हेर्नुहोस्।
  - home.season.storm: मनसुनअघि आँधी र चट्याङ आउन सक्छ। गर्जन सुन्नेबित्तिकै घरभित्र जानुहोस् र अग्ला रूखबाट
    टाढा रहनुहोस्।
  - home.season.monsoon: मनसुनको वर्षाले बाढी र पहिरो ल्याउन सक्छ। आवश्यक पर्नुअघि नै अग्लो ठाउँ जाने बाटो
    थाहा पाउनुहोस्।
  - home.season.roads: पहिरोले राजमार्ग बन्द हुन सक्छ। यात्राअघि आफ्नो सडक जाँच गर्नुहोस्।
  - home.season.glof: हिमताल फुटेर आउने बाढी हिमनदीमुनिका उपत्यकामा पुग्न सक्छ। नदी किनारबाट टाढा रहनुहोस् र
    नक्सामा नदीको सतह हेर्नुहोस्।
  - home.season.dengue: वर्षको यो समयमा डेङ्गु फैलिन्छ। जमेको पानी फाल्नुहोस् र झुल ओढेर सुत्नुहोस्।
  - home.season.festival: दसैं-तिहारको यात्रा: पहाडी सडकमा भीड हुन्छ र सडक बन्द हुन सक्छ। जानुअघि आफ्नो बाटो
    जाँच गर्नुहोस्।
  - home.season.lateslide: मनसुनपछि पनि पहिरो जान सक्छ। चेतावनीका संकेत चिन्नुहोस्।
  - home.season.quake: भूकम्प जुनसुकै महिनामा आउन सक्छ। घुँडा टेक्ने, शिर छोप्ने र समात्ने तरिका जान्नुहोस्।
