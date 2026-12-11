- A page for each of Nepal's 77 districts, at /district/<name> (for example /district/gorkha), and a list of all
  77 by province at /districts, reached from the menu and the footer under Learn. It is the page a family far
  away opens to ask "is my district OK", and the page a search for "<district> flood" should land on. Each page
  shows the district's name in English and Nepali, its province and a small outline of it among its neighbours;
  then the status now and the rivers watched, read live by the same rule and from the same feeds as the home
  page's district card (nothing new is fetched), with the districts downstream of it worked out from those live
  river stations and labelled as a rough guide; who to call, the same national numbers and words as the district
  card (1234 goes to the district's emergency operation centre, or the National one for the Kathmandu Valley,
  then 100, 102, 1114 and 101), as numbers to tap; main roads, where the Roads page lists a route that names the
  district (20 districts), without copying an old road status; past events, where a page on the site already
  names the district (11 districts); links to the missing, rescued and "I'm safe" lists; and Keep going, which
  lists the neighbouring districts (those that share a border on the map), the safety guides and the full list.
  Sections with nothing behind them are left out rather than filled in, and no page has a "risky months"
  section, because the site has no sourced month-by-month data per district yet. Opening a page does not change
  the reader's own district; a "Make this my district" button does. Once a reader has chosen a district, the
  home page's district card links to its page. Every page has its own title,
  description and canonical address and is in the sitemap; tools/build_seo.js now lists them too, so the hourly
  sitemap keeps them. The pages are written by tools/districts.js from one template (tools/district-template.html)
  and one data file of past events with their sources (tools/district-data.json); run it after changing either,
  or the map, the roads list or the words, and node tools/districts.js --check says whether a page is out of date.
  No new server function. Text is 14px or larger, everything to tap is at least 44px tall, and it reads in light
  and dark. tools/test_districts.js checks the 77 pages against the generator, the shared frame, the titles and
  canonical addresses, that only the national helpline numbers appear, that every link works from the district
  folder, the sitemap, and that api/ is unchanged.
- New Nepali words on the district pages, which need a native speaker's check before they go out: "{d} जिल्ला"
  (district title), "{p} प्रदेश" (province), "सबै ७७ जिल्ला" (All 77 districts), "हरेक जिल्लाका नदी, चेतावनी र
  हेल्पलाइन" (Rivers, warnings and helplines for each district), "जिल्लाको प्रत्यक्ष नदी र वर्षा चेतावनी, मुख्य
  सडक, त्यहाँका विगतका विपद् र कसलाई फोन गर्ने हेर्न जिल्ला छान्नुहोस्।" (list page introduction), "यसलाई मेरो
  जिल्ला बनाउनुहोस्" (Make this my district), "यो तपाईंको जिल्ला हो" (This is your district), "तल्लो तटका जिल्ला"
  (Downstream districts), "{d}को मापन केन्द्रभन्दा तल, उही नदी वा त्यो मिसिने नदीमा मापन केन्द्र भएका जिल्ला। {d}को
  पानी पछि यी जिल्लामा पुग्न सक्छ। यो मोटो अनुमान हो, पूर्वानुमान होइन।" (downstream note), "{d}को पृष्ठ
  खोल्नुहोस्" (Open the district page), "मुख्य सडक" (Main roads), "हाम्रो सडक पृष्ठको {on} को सूचीमा {d}को नाम भएका
  सडकखण्ड। आजको अवस्थाका लागि सडक पृष्ठ हेर्नुहोस् वा ट्राफिक प्रहरीलाई १०३ मा फोन गर्नुहोस्।" (roads note), "{d}का
  मानिस" (People from the district), "बेपत्ता र उद्धार सूचीमा पूरै नेपाल समेटिएको छ। नाम वा {d} लेखेर
  खोज्नुहोस्।" (people note), "छिमेकी जिल्ला" (Neighbouring district), "मुख्य प्रभावित जिल्ला" (Primary district
  affected) and "यहाँ तल्लो तटका लागि चेतावनी जारी गरिएको थियो" (Downstream warnings were issued here). The
  district and province names come from the map and the district card as before.
