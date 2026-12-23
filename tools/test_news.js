// Run: node tools/test_news.js — checks that the "Media reports" ticker keeps Nepal weather, disaster,
// infrastructure and relief stories and drops the rest. Every headline below was in the live ticker.
const assert = require('assert');
const { OUTLETS, relevant, mergeNews, onTopic } = require('../lib/outlets');
const outlet = host => OUTLETS.find(o => o.host === host);
const KP = outlet('kathmandupost.com'), RATO = outlet('english.ratopati.com'), OK = outlet('english.onlinekhabar.com');
const HT = outlet('thehimalayantimes.com'), BBC = outlet('bbc.com');
const story = (title, url, desc) => ({ title, url, desc: desc || '' });

// Off topic: they matched a hazard word ("storm", "evacuated", "death toll", "missing") but are not about Nepal.
const OFF = [
  [RATO, story('UK to Supply Storm Shadow Missiles to Ukraine Next Month', 'http://english.ratopati.com/story/89981/britain-announces-delivery-of-storm-shadow')],
  [RATO, story('Paraguay Storm Kills 11, Damages Infrastructure', 'http://english.ratopati.com/story/90223/11-dead-in-paraguay-after-power')],
  [RATO, story('Ecuador Floods Kill 56 Amid El Nino', 'http://english.ratopati.com/story/90376/el-nino-causes-heavy-rains-and-flooding-in-ecuador-56-dead')],
  [KP, story('Cyclone Kaani affects 23,000 Sri Lankans, with over 2,400 evacuated', 'https://kathmandupost.com/world/2026/12/10/cyclone-kaani-affects-23-000-sri-lankans')],
  [KP, story('Death toll from attacks in central Nigeria rises to 80, local official says', 'https://kathmandupost.com/world/2026/12/06/death-toll-from-attacks-in-central-nigeria')],
  [KP, story('Search for missing MH370 plane resumes, families say', 'https://kathmandupost.com/world/2026/12/06/search-for-missing-mh370-plane-resumes')]
];
OFF.forEach(([o, it]) => assert.strictEqual(relevant(it, o), false, 'should drop: ' + it.title));

// On topic: Nepal weather, disaster, infrastructure and relief, including stories that also name another country.
const ON = [
  [RATO, story('Western Low-Pressure System to Bring Moderate Rain and Snowfall to Various Himalayan and Hilly Regions', 'http://english.ratopati.com/story/90297/orange-alert-in-some-districts')],
  [RATO, story('Families of Victims of Bhote Koshi Flood Protest in Kathmandu Demanding Insurance and Compensation', 'http://english.ratopati.com/story/90280/victims-of-rasuwagadhi-hydro')],
  [RATO, story('India Provides Grant Aid for Flood-Affected Road Networks in Nepal', 'http://english.ratopati.com/story/89427/indias-continued-support')],
  [RATO, story('UAE Pledges $5 Million for Nepal Flood Victims', 'http://english.ratopati.com/story/90077/uae-provides-5-million-in-aid')],
  [RATO, story('Body of Missing Boy Found in Marsyangdi River', 'http://english.ratopati.com/story/89795/body-of-missing-person-found')],
  [KP, story('Experts urge rethink of infrastructure and settlement planning after Bhotekoshi disaster', 'https://kathmandupost.com/money/2026/12/07/experts-urge-rethink')],
  [KP, story('DNA matches identify 13 missing Bhotekoshi flood victims', 'https://kathmandupost.com/national/2026/12/04/dna-matches-identify-13')],
  [OK, story('Cold increases in Karnali, snowfall likely in five districts', 'https://english.onlinekhabar.com/cold-increases-in-karnali.html')],
  [HT, story('Narayangadh-Muglin road to remain closed five hours daily for landslide mitigation', 'https://thehimalayantimes.com/nepal/narayangadh-muglin-road')],
  [HT, story('5.6-magnitude earthquake strikes near Nepal-Tibet border in Taplejung', 'https://thehimalayantimes.com/nepal/56-magnitude-earthquake')],
  [BBC, story('Nepal confirms thousands more deaths from August floods', 'https://www.bbc.co.uk/news/articles/crvg2xldnkk8o')]
];
ON.forEach(([o, it]) => assert.strictEqual(relevant(it, o), true, 'should keep: ' + it.title));

// A world outlet still has to name Nepal.
assert.strictEqual(relevant(story('Floods hit northern Pakistan', 'https://www.bbc.co.uk/news/x'), BBC), false);

// Google headlines get the same checks after the Nepal check.
const g = (title, source) => ({ title, source, url: 'https://news.google.com/rss/articles/x', ts: 1 });
const merged = mergeNews([
  g('Nepal News Briefing: Flood Victims Await Relief, Weather Forecast, Public Holidays, Judicial Appointments, Political Party Matters and Stock Market Performance', 'Ratopati'),
  g('India announces a $1.6 billion aid package for Nepal’s flood recovery', 'AP News'),
  g('Many Nepalis swept away in the floods aren’t officially dead, leaving families in limbo', 'BBC')
], [], 40).map(x => x.title);
assert.deepStrictEqual(merged.map(t => t.slice(0, 20)), ['India announces a $1', 'Many Nepalis swept a']);

// Rescue work by the army is disaster news; a cricket match stopped by rain is not.
assert.strictEqual(onTopic(story('Nepal Army deploys troops to rescue flood victims in Rasuwa', 'https://thehimalayantimes.com/nepal/x')), true);
assert.strictEqual(onTopic(story('Rain stops Nepal cricket match against UAE', 'https://kathmandupost.com/national/x')), false);

// A Nepali outlet's story about another country is not a Nepal road notice (23 Dec 2026).
assert.strictEqual(onTopic(story('Hezbollah Supporters Block Beirut Roads in Protest', 'http://english.ratopati.com/story/1/hezbollah')), false);
assert.ok(/isNepalStory\(x\) && onTopic\(x\)/.test(require('fs').readFileSync(require('path').join(__dirname, '..', 'api/highways.js'), 'utf8')), 'the live road feed applies the topic rule');

console.log('news filter: ' + (OFF.length + ON.length + 4) + ' checks passed');
