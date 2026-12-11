- Learn page (layout step 8), still at prepare.html, so the Learn tab and every old link keep working: every id the
  page had is still there (#earthquake, #landslide, #flood, #go-bag, #numbers, #after, #sources and their
  headings). The page now opens with "5 things to do this week": save 1234, 100 and 102 in your phone, agree a
  meeting place, pack a small go bag, find your nearest open ground and high ground, and check your house for weak
  spots. Each item links to the part of the guides below that explains it. Ticks are kept on the phone only, under
  the key nd.learn.week, with a count and a "Clear ticks" button; without JavaScript the five items are a plain list
  whose links still work. The earthquake, landslide and flood guides are each split into three parts in the same
  order: "During" (what to do right now), then "Before", then "After". The existing steps, drawings and rows were
  moved, not rewritten: drop, cover, hold on and "If you are…" are under During, "When the shaking stops" is the
  earthquake's After, the six landslide warning signs are under Before, the flood's "Boil drinking water" step is
  under After, and the old "What to do", "Before the water comes" and "After the flood" headings became the part
  headings. The landslide heading now reads "Landslide: get away from the slope". New "Guides for" row with three or
  four short tips each for families with children, schools, farmers, travellers on highways and Nepalis abroad
  checking on family. The numbers list now starts with the disaster hotline 1234, as in the header's Call list.
  The jump links gain "This week" and "Guides for". Everything is in English and Nepali, text is 14px or more, tap
  targets are 44px, and the page still opens offline (no new files; the service worker already keeps prepare.html,
  prepare.js and prepare.css). tools/test_learn.js checks the old anchors, the five checklist links, the During,
  Before, After order, the nd.learn. keys and the Clear button.

Review before merge (take this part out once checked):

Advice written fresh for this page, in the Common Messages style, not taken from the page or the site before. Please
check it against the NRRC/MoHA Common Messages:

  - Landslide intro: "If the slope starts to move, or you see the warning signs below, leave at once and warn others."
  - Earthquake, Before: find the safe spots in each room; fix tall cupboards, shelves, gas cylinders and water tanks
    to the wall or floor and keep heavy things low; check the house for weak spots and ask the ward or municipality
    for a trained mason or engineer, build following the building code; know the nearest open ground and the way to
    high ground; practise drop, cover, hold on; pack a go bag and keep it by the door. (The meeting-place row is the
    sentence that was already under Numbers.)
  - Landslide, Before: check the slope above and below the house in the rainy season; keep drains and water channels
    clear; agree where to go if you have to leave at night.
  - Landslide, After: a landslide can block a river, keep away above and below it; do not go back until local
    authorities say it is safe; report broken roads, water pipes or power lines to the ward office or police.
  - All of "Guides for", except the traveller's earthquake line, which is the page's "In a vehicle" row.
  - The five checklist sentences.
  Taken from the site's own Common Messages text in assets/app.js, not new: flood During "If water cuts you off,
  call 1234 or 100 and say exactly where you are"; flood Before "Ask your ward office where your community's safe
  place is…"; "Open 24 hours" under 1234.

New Nepali strings for a native speaker to check (English | Nepali):

  - What to do before, during and after an earthquake, a landslide and a flood, five things to do this week, and what to pack. Once this site has opened on your phone with signal, these guides open without it. | भूकम्प, पहिरो र बाढीअघि, त्यसबेला र त्यसपछि के गर्ने, यो हप्ता गर्ने पाँच काम र झोलामा के राख्ने। सिग्नल हुँदा यो साइट एक पटक फोनमा खुलेपछि सिग्नल नहुँदा पनि यी निर्देशिका खुल्छन्।
  - This week | यो हप्ता
  - Guides for | यिनका लागि
  - 5 things to do this week | यो हप्ता गर्ने ५ काम
  - Five small steps that make your family safer. Tick each one when it is done. | परिवारलाई सुरक्षित बनाउने पाँच साना कदम। हरेक काम सकिएपछि टिक लगाउनुहोस्।
  - Save 1234 (disaster hotline), 100 (police) and 102 (ambulance) in your phone, and write them on paper for your go bag. | आफ्नो फोनमा १२३४ (विपद् हटलाइन), १०० (प्रहरी) र १०२ (एम्बुलेन्स) सेभ गर्नुहोस्, र कागजमा लेखेर झोलामा पनि राख्नुहोस्।
  - Emergency numbers → | आपत्कालीन नम्बर →
  - Agree a meeting place with your family, and make sure everyone knows it. | परिवारसँग भेट्ने ठाउँ तय गर्नुहोस्, र सबैलाई थाहा छ भन्ने निश्चित गर्नुहोस्।
  - Meeting place → | भेट्ने ठाउँ →
  - Pack a small go bag: water, food that keeps, medicines, a torch and copies of your papers. | सानो आपत्कालीन झोला तयार गर्नुहोस्: पानी, नबिग्रने खाना, औषधि, टर्च र कागजातका प्रतिलिपि।
  - Go bag checklist → | झोलाको सूची →
  - Find your nearest open ground, and the way to high ground if you live near a river. | नजिकको खुला ठाउँ, र नदीनजिक बस्नुहुन्छ भने अग्लो ठाउँ जाने बाटो पत्ता लगाउनुहोस्।
  - Where to go → | कहाँ जाने →
  - Check your house for weak spots, and fix heavy furniture to the wall. | घरका कमजोर ठाउँ जाँच्नुहोस्, र गह्रौं फर्निचर भित्तामा बाँध्नुहोस्।
  - What to check → | के जाँच्ने →
  - Clear ticks | टिक हटाउनुहोस्
  - During: do this right now | घटनाको बेला: अहिले नै यसो गर्नुहोस्
  - Before: get ready | पहिले नै: तयारी गर्नुहोस्
  - Find the safe spots in each room: under a strong table, away from windows, glass and heavy things that can fall. | हरेक कोठामा सुरक्षित ठाउँ पहिल्यै पहिचान गर्नुहोस्: बलियो टेबलमुनि, झ्याल, सिसा र खस्न सक्ने गह्रौं सामानबाट टाढा।
  - Fix tall cupboards, shelves, gas cylinders and water tanks firmly to the wall or floor. Keep heavy things on low shelves. | अग्ला दराज, र्‍याक, ग्यास सिलिन्डर र पानी ट्याङ्की भित्ता वा भुइँमा कसेर बाँध्नुहोस्। गह्रौं सामान तल्लो र्‍याकमा राख्नुहोस्।
  - Check your house for weak spots: cracks in the walls, loose bricks or stones on top of walls, a heavy roof on weak walls. Ask your ward or municipality for a trained mason or engineer to look at it, and build following the building code. | घरका कमजोर ठाउँ जाँच्नुहोस्: भित्ताका चिरा, पर्खालमाथिका खुकुला इँटा वा ढुङ्गा, कमजोर भित्तामाथिको गह्रौं छाना। घर हेर्न तालिमप्राप्त डकर्मी वा इन्जिनियरका लागि वडा वा नगरपालिकामा सोध्नुहोस्, र भवन संहिताअनुसार घर बनाउनुहोस्।
  - Know the nearest open ground away from buildings, trees and power lines, and the way to high ground if you live near a river. | घर, रूख र बिजुलीका तारबाट टाढा नजिकको खुला ठाउँ, र नदीनजिक बस्नुहुन्छ भने अग्लो ठाउँ जाने बाटो थाहा पाउनुहोस्।
  - Practise drop, cover, hold on with everyone at home. | घरका सबैसँग घुँडा टेक्ने, शिर छोप्ने र समात्ने अभ्यास गर्नुहोस्।
  - Pack a go bag and keep it by the door. | आपत्कालीन झोला तयार गरेर ढोकानजिकै राख्नुहोस्।
  - Go bag → | आपत्कालीन झोला →
  - After: stay safe | पछि: सुरक्षित रहनुहोस्
  - Landslide: get away from the slope | पहिरो: भिरालोबाट टाढा जानुहोस्
  - If the slope starts to move, or you see the warning signs below, leave at once and warn others. | भिरालो सर्न थाले वा तलका चेतावनीका संकेत देखे तुरुन्तै निस्कनुहोस् र अरूलाई सचेत गराउनुहोस्।
  - In the rainy season, check the slope above and below your house for these signs. | वर्षायाममा घरमाथि र घरमुनिको भिरालोमा यी संकेत छन् कि हेर्नुहोस्।
  - Keep drains and water channels clear, so rain water does not soak into the slope. | वर्षाको पानी भिरालोमा नपसोस् भनेर नाली र कुलो सफा राख्नुहोस्।
  - Agree with your family where you will go if you have to leave at night. | राति निस्कनुपरे कहाँ जाने भनेर परिवारसँग पहिल्यै तय गर्नुहोस्।
  - A landslide can block a river. Keep away from the river below and above it: the water can break through. | पहिरोले खोला थुन्न सक्छ। थुनिएको खोलाको तल र माथि नजानुहोस्: पानी फुटेर बग्न सक्छ।
  - Do not go back home until local authorities say it is safe. | स्थानीय निकायले सुरक्षित भनेपछि मात्र घर फर्कनुहोस्।
  - Tell your ward office or the police about broken roads, water pipes or power lines. | भत्केको सडक, खानेपानीको पाइप वा बिजुलीको तारबारे वडा कार्यालय वा प्रहरीलाई खबर गर्नुहोस्।
  - Guides for | यिनका लागि सुझाव
  - Short tips for different people. Read them with the guides above. | फरक-फरक मानिसका लागि छोटा सुझाव। यिनलाई माथिका निर्देशिकासँगै पढ्नुहोस्।
  - Families with children | बालबालिका भएका परिवार
  - Practise drop, cover, hold on with your children until they do it without thinking. | बालबालिकासँग घुँडा टेक्ने, शिर छोप्ने र समात्ने अभ्यास उनीहरूले नसोचीकनै गर्न सक्ने गरी गर्नुहोस्।
  - Teach them your meeting place, and one family phone number to know by heart. | उनीहरूलाई परिवार भेट्ने ठाउँ र कण्ठ गर्न परिवारको एउटा फोन नम्बर सिकाउनुहोस्।
  - Ask the school how it keeps children safe after a disaster, and who it hands them to. | विपद्पछि विद्यालयले बालबालिकालाई कसरी सुरक्षित राख्छ र कसलाई जिम्मा दिन्छ, विद्यालयमा सोध्नुहोस्।
  - Pack what your children need in the go bag: their medicines, food they will eat, warm clothes. | आपत्कालीन झोलामा बालबालिकालाई चाहिने सामान राख्नुहोस्: उनीहरूका औषधि, उनीहरूले खाने खाना, न्यानो लुगा।
  - Hold earthquake drills: drop, cover, hold on, then walk out calmly to the open ground. | भूकम्प अभ्यास गराउनुहोस्: घुँडा टेक्ने, शिर छोप्ने, समात्ने, अनि शान्त भएर खुला ठाउँमा हिँडेर निस्कने।
  - Keep doors and stairs clear, and agree where each class gathers outside. | ढोका र भर्याङ खाली राख्नुहोस्, र बाहिर हरेक कक्षा कहाँ भेला हुने तय गर्नुहोस्।
  - Fix shelves and cupboards to the wall, and keep heavy things low. | र्‍याक र दराज भित्तामा बाँध्नुहोस्, र गह्रौं सामान तल राख्नुहोस्।
  - After a disaster, keep children with teachers until a parent or a known carer collects them. | विपद्पछि अभिभावक वा चिनेको संरक्षक लिन नआउन्जेल बालबालिकालाई शिक्षकसँगै राख्नुहोस्।
  - Farmers | किसान
  - In heavy rain, keep away from fields and sheds by the river and below cracked slopes. | भारी वर्षामा खोलाछेउ र चिरा परेको भिरालोमुनिका खेत र गोठबाट टाढा रहनुहोस्।
  - When a warning comes, move animals and fodder to higher ground early. | चेतावनी आएपछि पशु र घाँसपात चाँडै अग्लो ठाउँमा सार्नुहोस्।
  - Keep seeds and land papers in waterproof bags, high up. | बीउ र जग्गाका कागज पानी नछिर्ने झोलामा राखेर अग्लो ठाउँमा राख्नुहोस्।
  - After a flood, do not let animals drink floodwater. Give them clean water. | बाढीपछि पशुलाई बाढीको पानी खान नदिनुहोस्। सफा पानी खुवाउनुहोस्।
  - Travellers on highways | राजमार्गमा यात्रा गर्ने
  - Check road news before you set off, and avoid travelling at night in heavy rain. | निस्कनुअघि सडकको खबर हेर्नुहोस्, र भारी वर्षामा राति यात्रा नगर्नुहोस्।
  - Highway updates → | राजमार्ग अपडेट →
  - Do not stop below steep slopes or beside rivers. If stones are falling, stop well back and wait. | भिरमुनि वा खोलाछेउ नरोकिनुहोस्। ढुङ्गा खसिरहेको छ भने निकै पर रोकिएर पर्खनुहोस्।
  - In an earthquake, stop away from bridges, trees and power lines and stay inside until the shaking stops. | भूकम्प जाँदा पुल, रूख र बिजुलीका तारबाट टाढा गाडी रोक्नुहोस् र हल्लिन नरोकिउन्जेल भित्रै बस्नुहोस्।
  - Carry drinking water, some food, a torch and a charged phone. | पिउने पानी, केही खाना, टर्च र चार्ज भएको फोन बोक्नुहोस्।
  - Nepalis abroad checking on family | परिवारको खबर खोज्ने विदेशमा रहेका नेपाली
  - Agree with your family now on one relative everyone will check in with after a disaster. | विपद्पछि सबैले खबर गर्ने एक जना आफन्त अहिले नै परिवारसँग तय गर्नुहोस्।
  - Lines get busy after a disaster. Send a text or a message instead of calling again and again. | विपद्पछि फोन लाइन व्यस्त हुन्छ। पटक-पटक फोन गर्नुको सट्टा एसएमएस वा म्यासेज पठाउनुहोस्।
  - Look for them on the missing and rescued lists, and ask them to mark themselves safe. | हराएका र उद्धार गरिएकाको सूचीमा उनीहरूलाई खोज्नुहोस्, र आफू सुरक्षित भएको जनाउन भन्नुहोस्।
  - Find someone → | कसैलाई खोज्नुहोस् →
  - I'm safe → | म सुरक्षित छु →
  - Trust official updates, and do not share news you have not checked. | आधिकारिक जानकारीमा भर पर्नुहोस्, र नजाँचेको समाचार नफैलाउनुहोस्।
  - {done} of {total} done (checklist count, assets/prepare.js) | {total} मध्ये {done} गरियो
