- People hub (layout step 4): the People tab now opens a new page, people.html, instead of I'm safe. At the top,
  one "Find someone" box searches the NDRRMA missing list and the NDRRMA rescued list, by name or place, so a
  family checks one place instead of two. Each result says which list it is from and its date, and results come
  twenty at a time with "Load more". The missing list is the one every page already fetches with the figures; the
  search reuses it and never downloads it a second time. The rescued list it searches is the saved copy
  (assets/rescues.json), downloaded the first time the reader searches; the hub never starts the larger live list
  and instead links to the Rescued page for the latest full list. Each list shows its results as soon as it
  arrives, so a slow list does not hold up the other; a list that fails or takes longer than 15 seconds says so
  with a Retry button, and results already on screen stay put. Phone numbers are never shown and cannot be found by
  searching their digits, including numbers written with spaces or dashes between the groups. Children under 18
  are never listed: each list says only how many children match, with the numbers to call (100 or 1234). An age
  written as "15 years" or in Nepali digits counts, and an age that cannot be read is treated as a child. Nepali
  names match however the nasal sound is written (तामांग, तामाङ). Missing-list entries show no place, because the
  site does not read a place from the NDRRMA missing records. A phone number typed in the box opens the I'm safe look-up with that
  number already filled in (the PIN, if any, is still typed by the reader). Below the search: an I'm safe card with
  its three choices, a "Report someone missing" card with a tap-to-call button for Police 100, what to tell them,
  and the Red Cross tracing links, links to the full missing and rescued lists, and how to help (the relief fund
  and Red Cross family links). Everything is in English and Nepali. I'm safe, Missing persons, Rescued and Relief
  fund now list the hub in their "Keep going" links, and it is in the menu, the footer, the sitemap and the offline
  copy.

Phone-test fixes: the People cards no longer show an empty band above their heading, the three I'm safe messages
read as a short list instead of boxes that looked like buttons, and the page uses the new ND logo.
