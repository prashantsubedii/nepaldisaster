- Roads page (layout step 9): the page now answers "can I go today" in one step. At the top, "Check my route" has
  a From list that starts on the district saved for the header district chip, and a To list of cities and
  districts that starts on Kathmandu. It names the districts on the main road between them and shows each road
  section on that road under Blocked, One-way or slow, or Open, worst first, with the source and the time each
  notice was checked, then the official warnings out now in those districts (the former "Travel tonight?" check,
  moved into this block, with its Now and Tonight choice). The route check and the list below read the same
  sections from assets/highways.json, so they cannot disagree. Below it, every section is grouped the same way,
  worst first, open sections folded to a count with the time they were checked, and each card shows its source
  and time. A notice not confirmed for 7 days still folds under "Older notices" with its date, now section by
  section and in the route check too. When no road on our list joins two districts, the check says so and shows
  only the notices in those two districts. Two sections whose district could not be confirmed (Chharuwakhola –
  Nawakhola – Ranigaon, the Ranka section) are not placed on a district; the check names them on routes through
  their province. A short "Before you travel" block replaces "Travel precautions": daylight travel, asking about
  night buses after heavy rain, stopping well back from falling stones, the landslide signs from the safety
  guides, and water, a torch and a charged phone. The old "2–3 times normal travel time" line is gone, as it had no
  source. The status filter buttons and the province grouping are gone; the groups replace them.
  `node tools/test_roads.js` checks it.

  #### Nepali strings for a native speaker to check

  Every new Nepali string, English → Nepali. Please ask a native Nepali speaker to read them before release.

  - `hw.rc.h`: Check my route → मेरो बाटो जाँच्नुहोस्
  - `hw.rc.p`: Pick where you start and where you are going. You see the road sections on the way, worst first, with where each notice came from and when it was checked, then the official warnings out now. → कहाँबाट कहाँ जाने छान्नुहोस्। बाटोमा पर्ने सडक खण्ड, सबैभन्दा खराब पहिले, हरेक सूचनाको स्रोत र जाँचेको समयसहित देख्नुहुन्छ। त्यसपछि अहिले जारी आधिकारिक चेतावनी देख्नुहुन्छ।
  - `hw.rc.from`: From → कहाँबाट
  - `hw.rc.to`: To → कहाँसम्म
  - `hw.rc.pick`: Choose your district → आफ्नो जिल्ला छान्नुहोस्
  - `hw.rc.cities`: Cities → सहर
  - `hw.rc.districts`: Districts → जिल्ला
  - `hw.rc.when`: Leaving → कहिले निस्कने
  - `hw.rc.now`: Now → अहिले
  - `hw.rc.tonight`: Tonight → आज राति
  - `hw.rc.nofrom`: Choose the district you start from. → कुन जिल्लाबाट निस्कने हो, छान्नुहोस्।
  - `hw.rc.way`: Districts on the way: {list}. → बाटोमा पर्ने जिल्ला: {list}।
  - `hw.rc.way.note`: This route is our best guess at the main road, not an official map, so it can be wrong. Trust the official warnings below, and call the traffic police on 103 before you set off. The list further down has every section. → यो बाटो मुख्य सडकको हाम्रो अनुमान मात्र हो, आधिकारिक नक्सा होइन, त्यसैले गलत हुन सक्छ। तलका आधिकारिक चेतावनीमा भर पर्नुहोस्, र निस्कनुअघि ट्राफिक प्रहरीलाई १०३ मा फोन गर्नुहोस्। तलको सूचीमा सबै खण्ड छन्।
  - `hw.rc.noway`: We do not have the road from {from} to {to} on our list, so this shows only notices in those two districts. → {from} देखि {to} सम्मको बाटो हाम्रो सूचीमा छैन, त्यसैले यी दुई जिल्लाका सूचना मात्र देखाइएको छ।
  - `hw.rc.v.blocked`: A section on this route is blocked. → यो बाटोको एउटा खण्ड बन्द छ।
  - `hw.rc.v.slow`: A section on this route is one-way or slow. Allow extra time. → यो बाटोको एउटा खण्ड एकतर्फी वा ढिलो छ। बढी समय लिएर निस्कनुहोस्।
  - `hw.rc.v.open`: The sections we list on this route are open. → यो बाटोमा हामीले राखेका खण्ड खुला छन्।
  - `hw.rc.v.old`: No notice on this route has been confirmed in the last 7 days. → यो बाटोको कुनै सूचना पछिल्ला ७ दिनमा पुष्टि भएको छैन।
  - `hw.rc.v.none`: We have no road notices for this route. → यो बाटोका लागि हामीसँग कुनै सडक सूचना छैन।
  - `hw.rc.call`: This does not mean the road is safe. Before you set off, call the traffic police on 103. → यसको अर्थ बाटो सुरक्षित छ भन्ने होइन। निस्कनुअघि ट्राफिक प्रहरीको १०३ मा फोन गर्नुहोस्।
  - `hw.rc.warn.h`: Official warnings now → अहिलेका आधिकारिक चेतावनी
  - `hw.rc.wload`: Checking warnings… → चेतावनी जाँच्दै…
  - `hw.rc.unplaced`: {n} notices in a province on your way could not be placed on a district: {list}. They are in the list below. → तपाईंको बाटोको प्रदेशका {n} वटा सूचना कुन जिल्लामा पर्छन् भनेर मिलाउन सकिएन: {list}। ती तलको सूचीमा छन्।
  - `hw.rc.same`: From and To are the same district. Choose where you are going. → कहाँबाट र कहाँसम्म एउटै जिल्ला छ। कहाँ जाने हो, छान्नुहोस्।
  - `hw.g.blocked`: Blocked → बन्द
  - `hw.g.slow`: One-way or slow → एकतर्फी वा ढिलो
  - `hw.g.open`: Open → खुला
  - `hw.g.open.n`: Open: {n} sections → खुला: {n} खण्ड
  - `hw.checked`: checked {time} → {time} मा जाँचिएको
  - `hw.src`: Source: {src} → स्रोत: {src}
  - `hw.older`: Older notices: not confirmed in 7 days → पुराना सूचना: ७ दिनभित्र पुष्टि नभएका
  - `hw.list.h`: Every road section, worst first → सबै सडक खण्ड, सबैभन्दा खराब पहिले
  - `hw.nofresh`: No road section has been confirmed in the last 7 days. Older notices are below with their dates. Before you travel, call the traffic police on 103. → पछिल्ला ७ दिनमा कुनै सडक खण्डको अवस्था पुष्टि भएको छैन। पुराना सूचना मितिसहित तल छन्। यात्रा गर्नुअघि ट्राफिक प्रहरीको १०३ मा फोन गर्नुहोस्।
  - `hw.bt.h`: Before you travel → यात्रा गर्नुअघि
  - `hw.bt.1`: Travel in daylight if you can. Avoid hill roads at night, above all in heavy rain. → सकेसम्म दिउँसो यात्रा गर्नुहोस्। राति, खास गरी भारी वर्षामा, पहाडी सडकमा नजानुहोस्।
  - `hw.bt.2`: Some hill roads have been closed at night after heavy rain. Before you take a night bus, ask the bus company or call the traffic police on 103. → भारी वर्षापछि केही पहाडी सडक राति बन्द गरिएका छन्। रातको बस चढ्नुअघि बस कम्पनीलाई सोध्नुहोस् वा ट्राफिक प्रहरीको १०३ मा फोन गर्नुहोस्।
  - `hw.bt.3`: If stones or mud are falling onto the road, stop well back and wait. More can fall. → सडकमा ढुङ्गा वा माटो खस्दै छ भने धेरै पर रोकिनुहोस् र पर्खनुहोस्। फेरि खस्न सक्छ।
  - `hw.bt.4`: Watch for landslide signs: new cracks in the road, trees or poles starting to lean, a stream that suddenly turns muddy. Never cross a flooded road or a fresh landslide. → पहिरोका संकेत हेर्नुहोस्: सडकमा नयाँ चिरा, रूख वा खम्बा ढल्किन थाल्नु, खोला अचानक धमिलो हुनु। पानी बगेको सडक वा भर्खरको पहिरो कहिल्यै पार नगर्नुहोस्।
  - `hw.bt.5`: Carry water, a torch and a charged phone. → पानी, टर्च र चार्ज भएको फोन साथमा राख्नुहोस्।
  - `hw.bt.more`: All landslide warning signs → पहिरोका सबै चेतावनी संकेत
