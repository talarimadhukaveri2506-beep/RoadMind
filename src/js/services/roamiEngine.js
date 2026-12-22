/**
 * Roami Local Intent & Entity Engine
 * Works 100% offline using RoamMind's own data files and the user's active trip context.
 * Optionally enhances open-ended replies via /src/services/llmService.js when an API key
 * environment variable is provided.
 */

import { DESTINATIONS, ORIGINS } from '../../data/destinations.js';
import { getFlightsForRoute } from '../../data/flightsData.js';
import { HOTELS_BY_DESTINATION } from '../../data/hotelsData.js';
import { PLACES_DATA } from '../../data/placesData.js';
import { DESTINATION_DETAILS } from '../../data/placeDetailsData.js';
import { calculateTripBudget, getBudgetSavingTips } from '../agents/budgetAgent.js';
import { t, getLang, formatINR, formatDate, pickLocalized } from '../i18n.js';
import { isLLMConfigured, askLLM } from '../../src/services/llmService.js';
import { fetchPlacePhotos, getCachedPlacePhotos } from './wikimediaService.js';

// Offline seasonal / weather / food / packing knowledge keyed by destination ID
const DEST_GUIDE = {
  goa: {
    seasonEn: 'Nov – Feb', seasonTe: 'నవంబర్ – ఫిబ్రవరి',
    tipEn: 'Pleasant beach weather and lively coastal festivals.', tipTe: 'ఆహ్లాదకరమైన బీచ్ వాతావరణం మరియు పండుగల వాతావరణం ఉంటుంది.',
    weatherEn: 'Warm & sunny (22°C – 32°C); monsoon from Jun – Sep.', weatherTe: 'వెచ్చగా & సూర్యరశ్మితో (22°C – 32°C); జూన్ – సెప్టెంబర్ వర్షాకాలం.',
    foodEn: ['Goan fish curry & rice', 'Bebinca', 'Prawn Balchão', 'Xacuti & Poi bread'],
    foodTe: ['గోవా ఫిష్ కర్రీ & రైస్', 'బెబింకా', 'ప్రాన్ బాల్చావో', 'షకుటి & పోయ్ బ్రెడ్'],
    packEn: ['Light cotton wear & swimwear', 'Sunscreen SPF 50+, sunglasses & hat', 'Flip-flops for beaches', 'Light jacket for evening breeze'],
    packTe: ['తేలికపాటి కాటన్ దుస్తులు & స్విమ్‌వేర్', 'సన్‌స్క్రీన్ SPF 50+, సన్ గ్లాసెస్ & టోపీ', 'బీచ్ చెప్పులు', 'సాయంత్రం గాలికి తేలికపాటి జాకెట్']
  },
  jaipur: {
    seasonEn: 'Oct – Mar', seasonTe: 'అక్టోబర్ – మార్చి',
    tipEn: 'Cool days are ideal for exploring hill forts and bazaars.', tipTe: 'కోటలు & బజార్లను తిరగడానికి చల్లని రోజులు ఎంతో అనుకూలం.',
    weatherEn: 'Dry & sunny (12°C – 26°C in winter; hot summers 38°C+).', weatherTe: 'పొడి & ఎండ వాతావరణం (శీతాకాలంలో 12°C – 26°C).',
    foodEn: ['Dal Baati Churma', 'Pyaz Kachori', 'Ghewar', 'Laal Maas'],
    foodTe: ['దాల్ బాటీ చూర్మా', 'ప్యాజ్ కచోరీ', 'ఘేవర్', 'లాల్ మాస్'],
    packEn: ['Comfortable walking shoes for forts', 'Breathable cotton clothes', 'Light shawl/sweater (evenings Oct–Feb)', 'Sunscreen & reusable water bottle'],
    packTe: ['కోటల్లో నడవడానికి సౌకర్యవంతమైన షూస్', 'గాలి ఆడే కాటన్ దుస్తులు', 'సాయంత్రానికి తేలికపాటి స్వెటర్/శాలువా', 'సన్‌స్క్రీన్ & వాటర్ బాటిల్']
  },
  manali: {
    seasonEn: 'Mar – Jun (pleasant) & Dec – Feb (snow)', seasonTe: 'మార్చి – జూన్ (ఆహ్లాదకరం) & డిసెంబర్ – ఫిబ్రవరి (మంచు)',
    tipEn: 'Pack thermal layers if heading toward Solang or Atal Tunnel.', tipTe: 'సోలాంగ్ లేదా అటల్ టన్నెల్ వైపు వెళితే వెచ్చని దుస్తులు తప్పనిసరి.',
    weatherEn: 'Crisp alpine air (0°C – 15°C in winter; 12°C – 25°C in summer).', weatherTe: 'చల్లని పర్వత వాతావరణం (శీతాకాలంలో 0°C – 15°C; వేసవిలో 12°C – 25°C).',
    foodEn: ['Himachali Siddu', 'Kullu Trout Fish', 'Tibetan Momos & Thukpa', 'Mittha & local apple pie'],
    foodTe: ['హిమాచలీ సిద్దు', 'కులు ట్రౌట్ ఫిష్', 'మోమోస్ & తుక్పా', 'యాపిల్ పై & మిఠా'],
    packEn: ['Warm jacket, thermals & woollen cap', 'Grip trekking shoes & thick socks', 'Lip balm, moisturizer & sunglasses', 'Power bank (cold drains batteries)'],
    packTe: ['వెచ్చని జాకెట్, థర్మల్స్ & ఉన్ని టోపీ', 'మంచి గ్రిప్ ఉన్న ట్రెక్కింగ్ షూస్', 'లిప్ బామ్, మాయిశ్చరైజర్ & సన్ గ్లాసెస్', 'పవర్ బ్యాంక్']
  },
  kerala: {
    seasonEn: 'Sep – Mar', seasonTe: 'సెప్టెంబర్ – మార్చి',
    tipEn: 'Lush greenery post-monsoon and comfortable temperatures.', tipTe: 'వర్షాకాలం తర్వాత పచ్చదనం మరియు ఆహ్లాదకరమైన వాతావరణం ఉంటుంది.',
    weatherEn: 'Tropical & pleasant (16°C – 24°C in Munnar; 24°C – 32°C in Kochi).', weatherTe: 'మున్నార్‌లో చల్లగా (16°C – 24°C); కొచ్చిలో వెచ్చగా (24°C – 32°C).',
    foodEn: ['Appam with Stew', 'Kerala Sadya', 'Malabar Parotta & Fish Moilee', 'Puttu & Kadala Curry'],
    foodTe: ['అప్పం & స్టూ', 'కేరళ సాద్య', 'మలబార్ పరోటా & ఫిష్ మోలీ', 'పుట్టు & కడల కర్రీ'],
    packEn: ['Light cottons + light sweater for Munnar', 'Umbrella or rain poncho', 'Mosquito repellent', 'Comfortable sandals & walking shoes'],
    packTe: ['కాటన్ దుస్తులు & మున్నార్ కోసం తేలికపాటి స్వెటర్', 'గొడుగు లేదా రెయిన్ కోట్', 'దోమల నివారిణి', 'సౌకర్యవంతమైన చెప్పులు & షూస్']
  },
  hyderabad: {
    seasonEn: 'Oct – Feb', seasonTe: 'అక్టోబర్ – ఫిబ్రవరి',
    tipEn: 'Mild evenings make Old City and Golconda walks comfortable.', tipTe: 'సాయంత్రం చల్లదనం వల్ల పాత బస్తీ & గోల్కొండ సందర్శన బాగుంటుంది.',
    weatherEn: 'Pleasant winter (16°C – 29°C); hot summers (36°C+).', weatherTe: 'ఆహ్లాదకరమైన శీతాకాలం (16°C – 29°C).',
    foodEn: ['Hyderabadi Dum Biryani', 'Irani Chai & Osmania Biscuits', 'Haleem (seasonal)', 'Double Ka Meetha'],
    foodTe: ['హైదరాబాదీ దమ్ బిర్యానీ', 'ఇరానీ చాయ్ & ఉస్మానియా బిస్కెట్లు', 'హలీమ్', 'డబుల్ కా మీఠా'],
    packEn: ['Light breathable outfits', 'Comfortable sneakers for fort climb', 'Sunglasses & sunscreen', 'Small daypack for bazaar shopping'],
    packTe: ['తేలికపాటి దుస్తులు', 'కోట ఎక్కడానికి స్నీకర్స్', 'సన్ గ్లాసెస్ & సన్‌స్క్రీన్', 'బజార్ షాపింగ్ కోసం చిన్న బ్యాగ్']
  },
  delhi: {
    seasonEn: 'Oct – Mar', seasonTe: 'అక్టోబర్ – మార్చి',
    tipEn: 'Avoid peak May–Jun heat; carry a light layer in Dec–Jan.', tipTe: 'మే–జూన్ ఎండలను నివారించండి; డిసెంబర్–జనవరిలో జాకెట్ తీసుకెళ్లండి.',
    weatherEn: 'Cool winters (8°C – 22°C); warm & dry spring/autumn.', weatherTe: 'చల్లని శీతాకాలం (8°C – 22°C); వెచ్చని వసంతం.',
    foodEn: ['Chole Bhature', 'Chandni Chowk Parathas & Jalebi', 'Butter Chicken', 'Dahi Bhalla & Gol Gappe'],
    foodTe: ['ఛోలే భటూరే', 'చాందినీ చౌక్ పరాఠాలు & జిలేబీ', 'బటర్ చికెన్', 'దహీ భల్లా & గోల్ గప్పే'],
    packEn: ['Walking shoes for heritage complexes', 'Modest attire for temples', 'Warm jacket for winter mornings/evenings', 'Metro card / UPI-ready phone'],
    packTe: ['నడకకు అనుకూలమైన షూస్', 'ఆలయాల కోసం సాంప్రదాయ దుస్తులు', 'చలికి వెచ్చని జాకెట్', 'యూపీఐ సిద్ధంగా ఉన్న ఫోన్']
  },
  varanasi: {
    seasonEn: 'Oct – Mar', seasonTe: 'అక్టోబర్ – మార్చి',
    tipEn: 'Crisp dawn air makes sunrise boat rides magical.', tipTe: 'ఉదయం చల్లదనం సూర్యోదయ పడవ ప్రయాణాన్ని అద్భుతంగా చేస్తుంది.',
    weatherEn: 'Cool & pleasant (10°C – 25°C in winter).', weatherTe: 'చల్లని & ఆహ్లాదకరమైన వాతావరణం (10°C – 25°C).',
    foodEn: ['Banarasi Tamatar Chaat', 'Kachori Sabzi', 'Malaiyo (winter)', 'Kesar Lassi & Banarasi Paan'],
    foodTe: ['బనారసీ టమాటర్ చాట్', 'కచోరీ సబ్జీ', 'మలైయో', 'కేసర్ లస్సీ & బనారసీ పాన్'],
    packEn: ['Modest temple-friendly clothing', 'Easy slip-on footwear', 'Light shawl for morning boat rides', 'Small sling bag for narrow ghat lanes'],
    packTe: ['ఆలయాలకు అనుకూలమైన దుస్తులు', 'సులభంగా విప్పగలిగే చెప్పులు', 'ఉదయం పడవ ప్రయాణానికి శాలువా', 'చిన్న స్లింగ్ బ్యాగ్']
  },
  ooty: {
    seasonEn: 'Mar – Jun & Oct – Nov', seasonTe: 'మార్చి – జూన్ & అక్టోబర్ – నవంబర్',
    tipEn: 'Misty mornings are gorgeous along the Nilgiri toy train route.', tipTe: 'నీలగిరి టాయ్ ట్రైన్ మార్గంలో పొగమంచు ఉదయాలు చాలా అందంగా ఉంటాయి.',
    weatherEn: 'Cool hill station year-round (8°C – 22°C).', weatherTe: 'ఏడాది పొడవునా చల్లని వాతావరణం (8°C – 22°C).',
    foodEn: ['Nilgiri spiced tea', 'Ooty homemade chocolates', 'South Indian filter coffee & dosa', 'Varkey biscuits'],
    foodTe: ['నీలగిరి మసాలా టీ', 'ఊటీ హోమ్‌మేడ్ చాక్లెట్లు', 'ఫిల్టర్ కాఫీ & దోస', 'వర్కీ బిస్కెట్లు'],
    packEn: ['Light woollens & windcheater', 'Comfortable walking shoes', 'Umbrella for light showers', 'Moisturizer & lip balm'],
    packTe: ['తేలికపాటి ఉన్ని దుస్తులు & విండ్‌చీటర్', 'సౌకర్యవంతమైన షూస్', 'గొడుగు', 'మాయిశ్చరైజర్ & లిప్ బామ్']
  },
  dubai: {
    seasonEn: 'Nov – Mar', seasonTe: 'నవంబర్ – మార్చి',
    weatherEn: 'Sunny & mild (18°C – 29°C) in winter; very hot May–Sep (40°C+).', weatherTe: 'శీతాకాలంలో ఆహ్లాదకరం (18°C – 29°C); వేసవిలో చాలా వేడి.',
    foodEn: ['Shawarma & Falafel', 'Al Harees & Machboos', 'Kunafa dessert', 'Arabic coffee & dates'],
    foodTe: ['షవర్మా & ఫలాఫెల్', 'మచ్బూస్ & హరీస్', 'కునాఫా', 'అరబిక్ కాఫీ & ఖర్జూరం'],
    packEn: ['Light breathable clothing + modest layers for souks', 'Sunglasses, cap & SPF 50 sunscreen', 'Comfortable walking shoes for malls', 'Universal Type G power adapter'],
    packTe: ['తేలికపాటి దుస్తులు & మర్యాదపూర్వక దుస్తులు', 'సన్ గ్లాసెస్, టోపీ & సన్‌స్క్రీన్', 'మాల్స్ కోసం సౌకర్యవంతమైన షూస్', 'టైప్-G పవర్ అడాప్టర్']
  },
  singapore: {
    seasonEn: 'Feb – Apr & Jul – Oct', seasonTe: 'ఫిబ్రవరి – ఏప్రిల్ & జూలై – అక్టోబర్',
    weatherEn: 'Warm & humid year-round (25°C – 32°C) with brief showers.', weatherTe: 'ఏడాది పొడవునా వెచ్చగా & తేమగా (25°C – 32°C), స్వల్ప వర్షాలు.',
    foodEn: ['Hainanese Chicken Rice', 'Laksa', 'Chilli Crab', 'Kaya Toast & Teh Tarik'],
    foodTe: ['చికెన్ రైస్', 'లక్సా', 'చిల్లీ క్రాబ్', 'కయా టోస్ట్ & తే తారిక్'],
    packEn: ['Light breathable clothes', 'Compact umbrella', 'Comfortable walking shoes', 'Type G power adapter & reusable bottle'],
    packTe: ['తేలికపాటి దుస్తులు', 'చిన్న గొడుగు', 'సౌకర్యవంతమైన షూస్', 'టైప్-G అడాప్టర్ & వాటర్ బాటిల్']
  },
  bali: {
    seasonEn: 'Apr – Oct (Dry season)', seasonTe: 'ఏప్రిల్ – అక్టోబర్ (పొడి కాలం)',
    weatherEn: 'Tropical warm (24°C – 31°C); dry sunshine Apr–Oct.', weatherTe: 'ఉష్ణమండల వాతావరణం (24°C – 31°C); ఏప్రిల్–అక్టోబర్ పొడి వాతావరణం.',
    foodEn: ['Nasi Goreng & Mie Goreng', 'Balinese Satay Lilit', 'Babi Guling / Bebek Betutu', 'Tropical smoothie bowls'],
    foodTe: ['నాసి గోరెంగ్ & మీ గోరెంగ్', 'సటే లిలిత్', 'బాలి సాంప్రదాయ వంటకాలు', 'ట్రాపికల్ స్మూతీ బౌల్స్'],
    packEn: ['Beachwear, light linens & temple sarong/cover-up', 'Reef-safe sunscreen & insect repellent', 'Waterproof pouch & flip-flops', 'Type C/F power adapter'],
    packTe: ['బీచ్‌వేర్, లైట్ దుస్తులు & ఆలయ కవర్-అప్', 'సన్‌స్క్రీన్ & దోమల నివారిణి', 'వాటర్‌ప్రూఫ్ పౌచ్ & చెప్పులు', 'టైప్ C/F అడాప్టర్']
  },
  bangkok: {
    seasonEn: 'Nov – Mar', seasonTe: 'నవంబర్ – మార్చి',
    weatherEn: 'Warm & sunny (24°C – 33°C) in cool dry season.', weatherTe: 'ఆహ్లాదకరంగా & ఎండగా (24°C – 33°C).',
    foodEn: ['Pad Thai', 'Tom Yum Goong', 'Mango Sticky Rice', 'Thai Green Curry'],
    foodTe: ['పాడ్ థాయ్', 'టామ్ యమ్ సూప్', 'మ్యాంగో స్టికీ రైస్', 'థాయ్ గ్రీన్ కర్రీ'],
    packEn: ['Airy cotton clothes + modest shoulders/knees for temples', 'Sunglasses & sunscreen', 'Waterproof sandals for islands', 'Type A/C adapter & light cash (THB)'],
    packTe: ['తేలికపాటి కాటన్ దుస్తులు & ఆలయ దుస్తులు', 'సన్ గ్లాసెస్ & సన్‌స్క్రీన్', 'ద్వీపాలకు వాటర్‌ప్రూఫ్ చెప్పులు', 'టైప్ A/C అడాప్టర్']
  },
  maldives: {
    seasonEn: 'Nov – Apr', seasonTe: 'నవంబర్ – ఏప్రిల్',
    weatherEn: 'Sunny island weather (26°C – 31°C) with calm lagoons.', weatherTe: 'సూర్యరశ్మితో కూడిన ద్వీప వాతావరణం (26°C – 31°C).',
    foodEn: ['Mas Huni breakfast', 'Grilled reef fish & tuna curry', 'Garudhiya fish soup', 'Fresh coconut desserts'],
    foodTe: ['మాస్ హుని', 'గ్రిల్డ్ ఫిష్ & ట్యూనా కర్రీ', 'గరుధియా సూప్', 'తాజా కొబ్బరి స్వీట్లు'],
    packEn: ['Swimwear, cover-ups & light resort attire', 'Reef-safe SPF 50 sunscreen & UV sunglasses', 'Waterproof phone pouch & reef sandals', 'Type G adapter & basic seasickness meds'],
    packTe: ['స్విమ్‌వేర్ & రిసార్ట్ దుస్తులు', 'రీఫ్-సేఫ్ సన్‌స్క్రీన్ & సన్ గ్లాసెస్', 'వాటర్‌ప్రూఫ్ పౌచ్ & చెప్పులు', 'టైప్ G అడాప్టర్']
  },
  paris: {
    seasonEn: 'Apr – Jun & Sep – Oct', seasonTe: 'ఏప్రిల్ – జూన్ & సెప్టెంబర్ – అక్టోబర్',
    weatherEn: 'Mild spring/autumn (12°C – 22°C); crisp winters (3°C – 9°C).', weatherTe: 'ఆహ్లాదకరమైన వసంతం/శరదృతువు (12°C – 22°C); చల్లని శీతాకాలం.',
    foodEn: ['Croissants & pain au chocolat', 'Crêpes & galettes', 'French onion soup', 'Macarons & artisan cheeses'],
    foodTe: ['క్రోయిసాంట్స్', 'క్రేప్స్', 'ఫ్రెంచ్ ఆనియన్ సూప్', 'మాకరూన్లు & చీజ్'],
    packEn: ['Layered outfits + stylish trench/jacket', 'Very comfortable walking shoes', 'Compact umbrella & crossbody anti-theft bag', 'Type E/C power adapter'],
    packTe: ['లేయర్డ్ దుస్తులు & జాకెట్', 'చాలా సౌకర్యవంతమైన నడక షూస్', 'చిన్న గొడుగు & క్రాస్‌బాడీ బ్యాగ్', 'టైప్ E/C అడాప్టర్']
  },
  london: {
    seasonEn: 'May – Sep', seasonTe: 'మే – సెప్టెంబర్',
    weatherEn: 'Cool & changeable (12°C – 23°C in summer; light rain anytime).', weatherTe: 'చల్లగా & మారుతూ ఉంటుంది (వేసవిలో 12°C – 23°C; వర్ష సూచన).',
    foodEn: ['Fish & Chips', 'Afternoon Tea & Scones', 'Sunday Roast', 'Borough Market street food'],
    foodTe: ['ఫిష్ & చిప్స్', 'ఆఫ్టర్‌నూన్ టీ & స్కోన్స్', 'సండే రోస్ట్', 'బరో మార్కెట్ వంటకాలు'],
    packEn: ['Waterproof jacket & compact umbrella', 'Comfortable sneakers', 'Light sweater even in summer', 'Type G power adapter & contactless card'],
    packTe: ['వాటర్‌ప్రూఫ్ జాకెట్ & గొడుగు', 'సౌకర్యవంతమైన స్నీకర్స్', 'తేలికపాటి స్వెటర్', 'టైప్ G అడాప్టర్']
  },
  switzerland: {
    seasonEn: 'Jun – Sep (Lakes) & Dec – Feb (Snow)', seasonTe: 'జూన్ – సెప్టెంబర్ (సరస్సులు) & డిసెంబర్ – ఫిబ్రవరి (మంచు)',
    weatherEn: 'Alpine cool (10°C – 24°C summer valleys; sub-zero on peaks).', weatherTe: 'చల్లని ఆల్ప్స్ వాతావరణం (వేసవిలో 10°C – 24°C; శిఖరాలపై మంచు).',
    foodEn: ['Cheese Fondue & Raclette', 'Swiss Rösti', 'Artisan Swiss Chocolate', 'Zürcher Geschnetzeltes'],
    foodTe: ['చీజ్ ఫాండ్యూ & రాక్లెట్', 'స్విస్ రోస్టీ', 'స్విస్ చాక్లెట్లు', 'స్థానిక వంటకాలు'],
    packEn: ['Insulated jacket & thermal layers (for peaks)', 'Waterproof hiking shoes', 'Sunglasses (strong alpine glare)', 'Type J power adapter'],
    packTe: ['వెచ్చని జాకెట్ & థర్మల్స్', 'వాటర్‌ప్రూఫ్ హైకింగ్ షూస్', 'సన్ గ్లాసెస్', 'టైప్ J అడాప్టర్']
  },
  tokyo: {
    seasonEn: 'Mar – May (Sakura) & Oct – Nov (Autumn)', seasonTe: 'మార్చి – మే (సకురా) & అక్టోబర్ – నవంబర్ (శరదృతువు)',
    weatherEn: 'Mild & crisp (12°C – 23°C) in spring/autumn.', weatherTe: 'వసంత/శరదృతువులో ఆహ్లాదకరం (12°C – 23°C).',
    foodEn: ['Ramen & Tsukemen', 'Fresh Sushi & Sashimi', 'Tempura & Takoyaki', 'Matcha desserts'],
    foodTe: ['రామెన్', 'సుషీ & సషిమి', 'టెంపురా & తకోయాకి', 'మచ్చా డెజర్ట్స్'],
    packEn: ['Easy slip-on walking shoes', 'Light layered jacket', 'Portable coin pouch & small towel', 'Type A power adapter & IC/transit app'],
    packTe: ['సులభంగా విప్పే షూస్', 'తేలికపాటి జాకెట్', 'చిన్న నాణేల పౌచ్', 'టైప్ A అడాప్టర్']
  },
  kuala_lumpur: {
    seasonEn: 'May – Jul & Dec – Feb', seasonTe: 'మే – జూలై & డిసెంబర్ – ఫిబ్రవరి',
    weatherEn: 'Warm & humid tropical (24°C – 33°C).', weatherTe: 'వెచ్చని & తేమతో కూడిన వాతావరణం (24°C – 33°C).',
    foodEn: ['Nasi Lemak', 'Char Kway Teow', 'Roti Canai & Teh Tarik', 'Satay skewers'],
    foodTe: ['నాసి లెమాక్', 'చార్ క్వే టియో', 'రోటీ చనాయ్ & తే తారిక్', 'సటే'],
    packEn: ['Light breathable outfits', 'Compact umbrella', 'Modest wear for Batu Caves & mosques', 'Type G adapter'],
    packTe: ['తేలికపాటి దుస్తులు', 'గొడుగు', 'ఆలయాలు/మసీదులకు మర్యాదపూర్వక దుస్తులు', 'టైప్ G అడాప్టర్']
  },
  istanbul: {
    seasonEn: 'Apr – May & Sep – Nov', seasonTe: 'ఏప్రిల్ – మే & సెప్టెంబర్ – నవంబర్',
    weatherEn: 'Mild & breezy (13°C – 23°C) in spring and autumn.', weatherTe: 'ఆహ్లాదకరంగా & చల్లని గాలితో (13°C – 23°C).',
    foodEn: ['Turkish Kebabs & Meze', 'Baklava & Turkish Delight', 'Simit & Turkish Tea', 'Pide & Künefe'],
    foodTe: ['టర్కిష్ కబాబ్స్', 'బక్లావా & టర్కిష్ డిలైట్', 'సిమిత్ & టీ', 'కునెఫె'],
    packEn: ['Modest scarf/cover-up for mosques', 'Sturdy walking shoes for hilly streets', 'Light jacket for Bosphorus breeze', 'Type C/F power adapter'],
    packTe: ['మసీదుల కోసం స్కార్ఫ్/కవర్-అప్', 'నడకకు దృఢమైన షూస్', 'బోస్ఫరస్ గాలికి జాకెట్', 'టైప్ C/F అడాప్టర్']
  },
  sydney: {
    seasonEn: 'Sep – Nov & Mar – May', seasonTe: 'సెప్టెంబర్ – నవంబర్ & మార్చి – మే',
    weatherEn: 'Mild & sunny (16°C – 26°C); seasons reversed vs India.', weatherTe: 'ఆహ్లాదకరమైన ఎండ (16°C – 26°C).',
    foodEn: ['Flat white coffee & brunch', 'Fresh Sydney oysters & seafood', 'Meat pies', 'Lamingtons & Pavlova'],
    foodTe: ['ఫ్లాట్ వైట్ కాఫీ', 'తాజా సీఫుడ్', 'మీట్ పైస్', 'లామింగ్టన్స్ & పావ్‌లోవా'],
    packEn: ['Light layers & windbreaker for harbour', 'High-SPF sunscreen & sunglasses', 'Comfortable beach-to-city footwear', 'Type I power adapter'],
    packTe: ['తేలికపాటి దుస్తులు & విండ్‌బ్రేకర్', 'సన్‌స్క్రీన్ & సన్ గ్లాసెస్', 'సౌకర్యవంతమైన షూస్', 'టైప్ I అడాప్టర్']
  }
};

const FACILITY_MAP = [
  { canonical: 'Swimming Pool', terms: ['pool', 'swimming', 'swim', 'పూల్', 'స్విమ్మింగ్'] },
  { canonical: 'Spa', terms: ['spa', 'massage', 'wellness', 'స్పా'] },
  { canonical: 'Gym', terms: ['gym', 'fitness', 'workout', 'జిమ్'] },
  { canonical: 'Free WiFi', terms: ['wifi', 'wi-fi', 'internet', 'వైఫై'] },
  { canonical: 'Breakfast', terms: ['breakfast', 'brunch', 'టిఫిన్', 'బ్రేక్‌ఫాస్ట్', 'బ్రేక్ఫాస్ట్'] },
  { canonical: 'Parking', terms: ['parking', 'park', 'పార్కింగ్'] },
  { canonical: 'Airport Shuttle', terms: ['shuttle', 'airport pickup', 'airport transfer', 'షటిల్'] },
  { canonical: 'Sea View', terms: ['sea view', 'ocean view', 'beach view', 'beachfront', 'సీ వ్యూ'] },
  { canonical: 'Mountain View', terms: ['mountain view', 'hill view', 'valley view', 'మౌంటెన్ వ్యూ'] },
  { canonical: 'Balcony', terms: ['balcony', 'బాల్కనీ'] },
  { canonical: 'Restaurant', terms: ['restaurant', 'dining', 'రెస్టారెంట్'] },
  { canonical: 'Bonfire', terms: ['bonfire', 'campfire', 'బాన్‌ఫైర్'] }
];

const DEST_ALIASES = {
  bangkok: ['bangkok', 'phuket', 'thailand', 'బ్యాంకాక్', 'ఫుకెట్', 'థాయ్'],
  kuala_lumpur: ['kuala lumpur', 'kl', 'malaysia', 'కౌలాలంపూర్', 'మలేషియా'],
  kerala: ['kerala', 'kochi', 'munnar', 'కేరళ', 'కొచ్చి', 'మున్నార్'],
  switzerland: ['switzerland', 'swiss', 'zurich', 'interlaken', 'zermatt', 'స్విట్జర్లాండ్'],
  istanbul: ['istanbul', 'turkey', 'turkiye', 'türkiye', 'ఇస్తాంబుల్', 'టర్కీ'],
  dubai: ['dubai', 'uae', 'దుబాయ్'],
  singapore: ['singapore', 'సింగపూర్'],
  bali: ['bali', 'indonesia', 'బాలి'],
  maldives: ['maldives', 'మాల్దీవులు'],
  paris: ['paris', 'france', 'పారిస్'],
  london: ['london', 'uk', 'లండన్'],
  tokyo: ['tokyo', 'japan', 'టోక్యో'],
  sydney: ['sydney', 'australia', 'సిడ్నీ'],
  goa: ['goa', 'గోవా'],
  jaipur: ['jaipur', 'pink city', 'జైపూర్'],
  manali: ['manali', 'మనాలి'],
  hyderabad: ['hyderabad', 'hyd', 'హైదరాబాద్'],
  delhi: ['delhi', 'new delhi', 'ఢిల్లీ'],
  varanasi: ['varanasi', 'kashi', 'banaras', 'వారణాసి', 'కాశీ'],
  ooty: ['ooty', 'nilgiris', 'ఊటీ'],
  darjeeling: ['darjeeling', 'డార్జిలింగ్'],
  udaipur: ['udaipur', 'ఉదయ్‌పూర్', 'ఉదయపూర్'],
  hampi: ['hampi', 'హంపి'],
  rishikesh: ['rishikesh', 'రిషికేష్'],
  andaman: ['andaman', 'havelock', 'port blair', 'అండమాన్'],
  kashmir: ['kashmir', 'srinagar', 'gulmarg', 'pahalgam', 'కాశ్మీర్', 'శ్రీనగర్'],
  agra: ['agra', 'taj mahal', 'ఆగ్రా', 'తాజ్ మహల్'],
  mysore: ['mysore', 'mysuru', 'మైసూరు'],
  new_york: ['new york', 'nyc', 'manhattan', 'న్యూయార్క్'],
  rome: ['rome', 'italy', 'రోమ్', 'ఇటలీ'],
  santorini: ['santorini', 'greece', 'సాంటోరిని', 'గ్రీస్']
};

function sanitizeHttpUrl(url) {
  if (!url || typeof url !== 'string') return '';
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : '';
  } catch {
    return '';
  }
}

function sanitizeMediaUrl(url) {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (/^images\/[a-zA-Z0-9_\-./]+$/.test(trimmed) && !trimmed.includes('..')) {
    return trimmed;
  }
  return sanitizeHttpUrl(trimmed);
}

function truncateText(text, maxLen = 280) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen);
  const lastPeriod = sliced.lastIndexOf('.');
  if (lastPeriod > maxLen * 0.55) return sliced.slice(0, lastPeriod + 1).trim();
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > 0 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

function normalizeCandidateTitle(raw) {
  const cleaned = String(raw || '')
    .trim()
    .replace(/^[.,!?:"'“”‘’\s]+|[.,!?:"'“”‘’\s]+$/g, '')
    .replace(/\s+/g, ' ');
  if (!cleaned || cleaned.length < 2 || cleaned.length > 60) return '';
  return cleaned;
}

function toTitleCase(str) {
  return String(str || '')
    .split(/\s+/)
    .map((w) => (w.length > 0 ? w[0].toUpperCase() + w.slice(1) : ''))
    .join(' ');
}

function isFollowUpReference(lower) {
  return /\b(?:there|here|that place|this place|this city|that city|it)\b|అక్కడ|ఇక్కడ|ఆ ప్రదేశం|ఈ ప్రదేశం/i.test(lower);
}

function normalizeImageKey(url) {
  if (!url || typeof url !== 'string') return '';
  try {
    const parsed = new URL(url);
    return `${parsed.origin}${parsed.pathname}`.toLowerCase();
  } catch {
    return url.trim().toLowerCase();
  }
}

function dedupeUrls(urls) {
  const seen = new Set();
  const out = [];
  for (const raw of urls || []) {
    const safe = sanitizeHttpUrl(raw);
    if (!safe) continue;
    const key = normalizeImageKey(safe);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(safe);
  }
  return out;
}

const NON_PLACE_WORD_RX = /^(?:hi+|he+y+|he+llo+|hiya|yo|sup|namaste|namasthe|namaskaaram|hola|thanks|thank\s+you|thank\s*u|thankyou|thx|ty|tysm|cheers|ok+|okay+|k+|got\s+it|sure|cool|nice|great|awesome|alright|fine|understood|noted|bye+|good\s*bye|cya|see\s+(?:you|ya)|tata|take\s+care|ttyl|gm|gn|good\s+(?:morning|afternoon|evening|night)|yes|yeah|yep|yup|no|nope|nah|help|menu|test|testing|lol|haha|hmm+|huh|oh+|wow|there|here|this|that|it|me|you|my\s+trip|trip|budget|cost|total|spend|hotel|hotels|stay|resort|flight|flights|food|eat|weather|climate|visa|packing|pack|itinerary|schedule|plan|place|places|tips|best\s+time|images?|photos?|pics?|pictures?|gallery|snapshots?|హాయ్|హాయి|హలో|హెలో|నమస్కారం|నమస్తే|ధన్యవాదాలు|థాంక్స్|థాంక్యూ|సరే|ఒకే|ఓకే|అలాగే|బాగుంది|మంచిది|అర్థమైంది|బై|బైయ్|వీడ్కోలు|వెళ్తున్నా|అవును|కాదు|వద్దు|సహాయం|బడ్జెట్|హోటల్|హోటళ్లు|విమానం|విమానాలు|ఆహారం|వంటకాలు|వాతావరణం|వీసా|ప్యాకింగ్|ప్రణాళిక|ప్రదేశాలు|ఫోటో|ఫోటోలు|ఫోటోస్|పిక్|పిక్స్|చిత్రం|చిత్రాలు|ఇమేజ్|ఇమేజెస్|గ్యాలరీ)$/i;

const GEO_QUALIFIER_RX = /\b(?:valley|beach|beaches|island|islands|hill|hills|hill\s+station|lake|falls|waterfall|waterfalls|fort|palace|temple|temples|park|national\s+park|city|town|village|bay|coast|mountain|mountains|peak|pass|ghat|ghats|sanctuary|reserve|desert|glacier|canyon|river|harbour|harbor|port|region|district|state|province|country|caves?|monastery|beachfront|peninsula|lagoon|plateau)\b|(?:లోయ|బీచ్|దీవి|దీవులు|కొండ|కొండలు|సరస్సు|జలపాతం|కోట|ప్యాలెస్|ఆలయం|పార్క్|నగరం|పట్టణం|గ్రామం|పర్వతం|నది|గుహ|గుహలు)/i;

const GEO_SUMMARY_RX = /\b(?:city|town|village|municipality|metropolis|capital|state|country|province|district|region|island|islands|archipelago|peninsula|beach|coast|coastal|bay|gulf|sea|ocean|hill\s*station|hills?|valley|mountain|mountains|peak|pass|plateau|lake|river|waterfall|falls|glacier|desert|canyon|forest|national\s*park|wildlife\s*sanctuary|sanctuary|biosphere|tourist\s*destination|tourism|heritage\s*site|unesco|fort|palace|temple|shrine|monastery|mosque|church|cathedral|monument|landmark|museum|garden|gardens|dam|reservoir|cave|caves|resort|harbour|harbor|port|suburb|neighbourhood|neighborhood|located\s+in|situated\s+in)\b|(?:నగరం|పట్టణం|గ్రామం|రాజధాని|రాష్ట్రం|దేశం|జిల్లా|ప్రాంతం|ద్వీపం|బీచ్|కొండ|లోయ|పర్వతం|సరస్సు|నది|జలపాతం|కోట|ప్యాలెస్|ఆలయం|పర్యాటక|ప్రదేశం|ఉంది)/i;

const PHOTO_TERM_PATTERN = '(?:images?|imgs?|photos?|pics?|pictures?|gallery|snapshots?|wallpapers?|ఫోటోలు|ఫోటోస్|ఫోటో|పిక్స్|పిక్చర్లు|పిక్చర్|పిక్|చిత్రాలు|చిత్రం|ఇమేజెస్|ఇమేజ్లు|ఇమేజ్|గ్యాలరీ)';

function isGreetingOrSmallTalk(msg, lower) {
  const cleaned = String(lower || '')
    .replace(/[!?.~,;:"'“”‘’]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return null;

  // Greetings (supports stretched spellings like hii, hiii, heyy, hellooo + Telugu)
  if (/^(?:h+i+|h+e+y+|h+e+l+o+|hiya+|heya+|yo+|sup+|namaste|namasthe|namaska+ram|hola+|good\s*(?:morning|afternoon|evening|day)|gm|హాయ్+|హాయి+|హలో+|హెలో+|నమస్కారం|నమస్తే|శుభోదయం|శుభ\s*సాయంత్రం|శుభ\s*మధ్యాహ్నం)(?:\s+(?:roami|buddy|there|friend|all|bro|sis|sir|madam|రోమి))?$/i.test(cleaned)) {
    return 'greeting';
  }
  // Thanks
  if (/^(?:t+h+a+n+k+s+|thank\s*you(?:\s+(?:so\s+much|very\s+much|a\s+lot|roami|buddy))?|thank\s*u|thankyou|thx+|ty+|tysm|cheers|appreciate\s+it|dhanyava+da+lu|ధన్యవాదాలు|చాలా\s*ధన్యవాదాలు|థాంక్స్|థాంక్యూ)$/i.test(cleaned)) {
    return 'thanks';
  }
  // Bye / Farewell
  if (/^(?:b+y+e+|good\s*bye|good\s*night|gn|see\s+(?:you|ya)(?:\s+soon|\s+later)?|cya|tata|take\s+care|ttyl|బై+|బైయ్|వీడ్కోలు|వెళ్తున్నా|మళ్లీ\s*కలుద్దాం|మళ్ళీ\s*కలుద్దాం|శుభ\s*రాత్రి)$/i.test(cleaned)) {
    return 'bye';
  }
  // Okay / Acknowledgements
  if (/^(?:o+k+|o+k+a+y+|k+|got\s+it|sure+|cool+|nice+|great+|awesome+|alright|all\s+right|fine|sounds\s+good|understood|noted|perfect|done|super+|సరే+|ఒకే+|ఓకే+|అలాగే|బాగుంది|మంచిది|అర్థమైంది|సూపర్)$/i.test(cleaned)) {
    return 'ack';
  }
  // How are you / small talk / identity
  if (/^(?:how\s+are\s+you|how\s+r\s+u|how\s+is\s+it\s+going|what'?s\s+up|whats\s+up|wassup|who\s+are\s+you|what\s+is\s+your\s+name|what\s+can\s+you\s+do|మీరు\s+ఎలా\s+ఉన్నారు|ఎలా\s+ఉన్నారు|బాగున్నారా|నువ్వు\s+ఎవరు|మీ\s+పేరు\s+ఏమిటి|ఏం\s+చేయగలవు)$/i.test(cleaned)) {
    return 'howareyou';
  }
  // Short yes/no
  if (/^(?:yes+|yeah+|yep+|yup+|no+|nope+|nah+|అవును|కాదు|వద్దు)$/i.test(cleaned)) {
    return 'yesno';
  }
  return null;
}

function buildSmallTalkReply(kind, { user, activeTrip, lang, nextLastPlace }) {
  const isTelugu = lang === 'te';
  const name = getUserName(user);
  const namePart = name ? ` ${name}` : '';
  const suggestions = buildSuggestions(activeTrip);

  if (kind === 'greeting') {
    return {
      text: buildGreeting({ user, activeTrip }),
      actions: [],
      suggestions,
      lastPlace: nextLastPlace
    };
  }
  if (kind === 'thanks') {
    return {
      text: isTelugu
        ? `మీకు స్వాగతం${namePart}! 😊 ప్రయాణ ప్రణాళిక, ఫోటోలు, హోటళ్లు లేదా విమానాల గురించి ఇంకేమైనా తెలుసుకోవాలా?`
        : `You're welcome${namePart}! 😊 Anything else I can help you with for your trip — places, photos, hotels, or flights?`,
      actions: [],
      suggestions,
      lastPlace: nextLastPlace
    };
  }
  if (kind === 'bye') {
    return {
      text: isTelugu
        ? `వీడ్కోలు${namePart}! 👋 మీ ప్రయాణం సుఖంగా సాగాలి. ఎప్పుడైనా సహాయం కావాలంటే నన్ను పిలవండి!`
        : `Bye${namePart}! 👋 Wishing you happy travels. Come back anytime you need trip ideas or photos!`,
      actions: [],
      suggestions,
      lastPlace: nextLastPlace
    };
  }
  if (kind === 'ack') {
    return {
      text: isTelugu
        ? `సరే${namePart}! 👍 ఏదైనా ప్రదేశం గురించి, ఫోటోల గురించి, హోటళ్లు లేదా బడ్జెట్ గురించి అడగండి.`
        : `Got it${namePart}! 👍 Ask me anytime about a destination, photos, hotels, flights, or your budget.`,
      actions: [],
      suggestions,
      lastPlace: nextLastPlace
    };
  }
  if (kind === 'howareyou') {
    return {
      text: isTelugu
        ? `నేను బాగున్నాను, ధన్యవాదాలు! 😊 నేను Roami, మీ ప్రయాణ నేస్తం. ప్రదేశాలు, ఫోటోలు, హోటళ్లు, విమానాలు, బడ్జెట్ & ప్రణాళికల్లో సహాయం చేయగలను!`
        : `I'm doing great, thanks for asking! 😊 I'm Roami, your travel buddy. I can help with destinations, photo galleries, hotels, flights, budget, and itineraries!`,
      actions: [],
      suggestions,
      lastPlace: nextLastPlace
    };
  }
  return {
    text: isTelugu
      ? `సరే${namePart}! ఏ ప్రదేశం లేదా ప్రయాణ విషయంలో సహాయం చేయాలో చెప్పండి.`
      : `Got it${namePart}! Let me know which place or travel detail you'd like help with.`,
    actions: [],
    suggestions,
    lastPlace: nextLastPlace
  };
}

function extractPhotoRequest(msg, lower) {
  const rxHasPhoto = new RegExp(`(?:^|\\s)${PHOTO_TERM_PATTERN}(?:\\s|$|[?!.,])`, 'i');
  if (!rxHasPhoto.test(lower)) return null;

  const isFollowUp = isFollowUpReference(lower);
  const stripRx = new RegExp(
    `\\b(?:show|me|please|plz|give|send|get|fetch|find|see|view|display|some|more|few|the|a|an|of|for|from|in|at|about|there|here|this|that|place|city|it)\\b|${PHOTO_TERM_PATTERN}|(?:చూపించు|చూపించండి|ఇవ్వు|ఇవ్వండి|కొన్ని|మరిన్ని|అక్కడి|ఇక్కడి|యొక్క|లో|గురించి|ఆ|ఈ|ప్రదేశం|దయచేసి)`,
    'gi'
  );
  const cleaned = String(msg || '')
    .replace(/[?!.,:"'“”‘’]+/g, ' ')
    .replace(stripRx, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const candidate = normalizeCandidateTitle(cleaned);
  if (candidate && !NON_PLACE_WORD_RX.test(candidate.toLowerCase())) {
    return { placeQuery: candidate, isFollowUp: false };
  }
  return { placeQuery: '', isFollowUp: isFollowUp || !candidate };
}

function extractPlaceQuery(msg, lower) {
  if (isGreetingOrSmallTalk(msg, lower)) return '';

  const patterns = [
    /^(?:tell me about|about|info (?:on|about)|information (?:on|about)|guide (?:to|for|on)|travel guide (?:to|for|on)|show me|explore|visit|trip to|travel to|plan (?:a )?trip to|places? (?:in|to visit in)|things to do in|where is|is)\s+(.+?)(?:\s+good to visit)?\??$/i,
    /^(.+?)\s+(?:travel guide|tourism|tourist places?|attractions?|guide|info|information|details|overview)\??$/i,
    /^(.+?)\s+(?:గురించి చెప్పు|గురించి|వివరాలు|గైడ్|పర్యాటక ప్రదేశాలు|ఎక్కడ ఉంది)\??$/i
  ];
  for (const rx of patterns) {
    const m = msg.match(rx);
    if (m && m[1]) {
      const candidate = normalizeCandidateTitle(m[1]);
      if (
        candidate &&
        !NON_PLACE_WORD_RX.test(candidate.toLowerCase()) &&
        !/^(there|here|this|that|it|me|you|my trip|trip|budget|hotel|hotels|flight|flights|food|weather|visa|packing|itinerary|places?|bookings?|profile|home|saved trips)$/i.test(candidate)
      ) {
        return candidate;
      }
    }
  }

  // Only treat bare 1-4 word input as a Wikipedia place candidate when it clearly has a geographic qualifier
  // (e.g. "Araku Valley", "Radhanagar Beach", "Coorg hills"). Never send random unknown words to Wikipedia.
  const trimmed = normalizeCandidateTitle(msg);
  if (!trimmed) return '';
  const words = trimmed.split(/\s+/);
  if (
    words.length <= 4 &&
    !/\d/.test(trimmed) &&
    !NON_PLACE_WORD_RX.test(lower) &&
    GEO_QUALIFIER_RX.test(trimmed)
  ) {
    return trimmed;
  }
  return '';
}

function getLastPlaceFromContext(lastPlace) {
  if (!lastPlace) return null;
  if (lastPlace.destId) {
    const dest = DESTINATIONS.find((d) => d.id === lastPlace.destId) || null;
    if (dest) return { ...lastPlace, dest };
  }
  return lastPlace;
}

function toLastPlaceMemory(dest, place = null, wiki = null, displayTitle = '') {
  if (place) {
    return {
      destId: place.destinationId || dest?.id || null,
      placeId: place.id,
      nameEn: place.nameEn,
      nameTe: place.nameTe,
      title: displayTitle || pickLocalized(place),
      isLocal: true,
      coords: place.coords || dest?.coords || null,
      wikiUrl: wiki?.url || ''
    };
  }
  if (dest) {
    return {
      destId: dest.id,
      placeId: null,
      nameEn: dest.nameEn,
      nameTe: dest.nameTe,
      title: displayTitle || pickLocalized(dest),
      isLocal: true,
      coords: dest.coords || null,
      wikiUrl: wiki?.url || ''
    };
  }
  if (wiki) {
    return {
      destId: null,
      placeId: null,
      nameEn: wiki.title,
      nameTe: wiki.title,
      title: wiki.title,
      isLocal: false,
      coords: wiki.coords || null,
      wikiUrl: wiki.url || ''
    };
  }
  return null;
}

function suggestSimilarDestinations(query, limit = 4) {
  const q = String(query || '').toLowerCase().trim();
  const tokens = q.split(/\s+/).filter((w) => w.length >= 2);
  const scored = DESTINATIONS.map((d) => {
    const hay = [
      d.id,
      d.nameEn,
      d.nameTe,
      d.stateEn,
      d.stateTe,
      d.descEn,
      ...(d.highlights || []),
      ...(DEST_ALIASES[d.id] || [])
    ].join(' ').toLowerCase();
    let score = 0;
    if (q && d.nameEn.toLowerCase().includes(q)) score += 6;
    if (q && hay.includes(q)) score += 4;
    tokens.forEach((tok) => {
      if (d.nameEn.toLowerCase().startsWith(tok)) score += 4;
      else if (hay.includes(tok)) score += 2;
      if (tok.length >= 3 && d.nameEn.toLowerCase().slice(0, 3) === tok.slice(0, 3)) score += 2;
    });
    return { dest: d, score };
  });

  const matched = scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.dest);

  if (matched.length >= 3) return matched;

  const fallbackIds = ['goa', 'kerala', 'manali', 'jaipur', 'ooty', 'bali'];
  const picked = [...matched];
  for (const id of fallbackIds) {
    if (picked.length >= limit) break;
    const d = DESTINATIONS.find((x) => x.id === id);
    if (d && !picked.some((p) => p.id === d.id)) picked.push(d);
  }
  return picked;
}

function buildLocalGuideCard(dest, matchedPlace = null, requestedQuery = '', wikiFallback = null) {
  const lang = getLang();
  const isTelugu = lang === 'te';
  const details = dest ? DESTINATION_DETAILS[dest.id] : null;
  const g = dest ? DEST_GUIDE[dest.id] : null;

  const queryLower = String(requestedQuery || '').toLowerCase();
  const isMunnarQuery = dest?.id === 'kerala' && /munnar|మున్నార్/i.test(queryLower);

  const title = matchedPlace
    ? pickLocalized(matchedPlace)
    : isMunnarQuery
    ? (isTelugu ? 'మున్నార్ (కేరళ)' : 'Munnar (Kerala)')
    : pickLocalized(dest);

  const subtitle = matchedPlace
    ? `${pickLocalized(dest)} • ${matchedPlace.category || ''}`.replace(/\s•\s$/, '')
    : (isTelugu ? dest.stateTe || dest.stateEn : dest.stateEn || '');

  const summary = matchedPlace
    ? (isTelugu ? matchedPlace.descTe || matchedPlace.descEn : matchedPlace.descEn)
    : (isTelugu ? dest.descTe || dest.descEn : dest.descEn);

  const cachedPinned = matchedPlace
    ? getCachedPlacePhotos({
        wikiTitle: matchedPlace.wikiTitle || matchedPlace.nameEn,
        placeName: matchedPlace.nameEn,
        cityName: dest?.nameEn || matchedPlace.destinationId || ''
      })
    : null;
  const cachedFirst = cachedPinned?.photos?.[0] || null;

  const isCharminar = matchedPlace && (matchedPlace.id === 'hyd_1' || /\bcharminar\b/i.test(matchedPlace.nameEn || ''));

  const localPhotos = isCharminar
    ? (cachedPinned?.photos || []).map((p) => p.url)
    : collectLocalPhotos(dest, matchedPlace, requestedQuery);

  const photoUrl = isCharminar
    ? sanitizeMediaUrl(cachedFirst?.url || '')
    : sanitizeMediaUrl(
        cachedFirst?.url ||
          localPhotos[0] ||
          matchedPlace?.imageUrl ||
          dest?.image ||
          details?.gallery?.[0] ||
          wikiFallback?.photoUrl ||
          ''
      );
  const fallbackPhotos = isCharminar
    ? []
    : dedupeUrls([
        ...localPhotos.slice(1),
        wikiFallback?.photoUrl || ''
      ]).filter((u) => normalizeImageKey(u) !== normalizeImageKey(photoUrl)).slice(0, 4);

  // Strict rule: never invent details — only include fields actually present in project data
  const bestTime = matchedPlace
    ? (matchedPlace.bestTime || '')
    : (isTelugu
        ? dest?.bestTimeToVisitTe || g?.seasonTe || details?.bestTime || ''
        : dest?.bestTimeToVisitEn || g?.seasonEn || details?.bestTime || '');

  let topPlaces = [];
  if (dest) {
    let destPlaces = PLACES_DATA.filter((p) => p.destinationId === dest.id);
    if (isMunnarQuery) {
      const munnarFirst = destPlaces.filter((p) =>
        `${p.nameEn} ${p.descEn} ${p.cluster}`.toLowerCase().includes('munnar')
      );
      const rest = destPlaces.filter((p) => !munnarFirst.includes(p));
      destPlaces = [...munnarFirst, ...rest];
    }
    if (destPlaces.length > 0) {
      topPlaces = destPlaces.slice(0, 4).map((p) => pickLocalized(p));
    } else if (Array.isArray(details?.topThingsToDo) && details.topThingsToDo.length > 0) {
      topPlaces = details.topThingsToDo.slice(0, 3);
    }
  }

  const food = isTelugu ? (g?.foodTe || []) : (g?.foodEn || []);

  const tipsParts = [];
  if (g) {
    const tipLine = isTelugu ? g.tipTe : g.tipEn;
    if (tipLine) tipsParts.push(tipLine);
    const pack = isTelugu ? g.packTe : g.packEn;
    if (Array.isArray(pack) && pack[0]) tipsParts.push(pack[0]);
  }
  if (dest?.region === 'international') {
    const visaNote = isTelugu ? dest.visaNoteTe : dest.visaNoteEn;
    if (visaNote && tipsParts.length < 2) tipsParts.push(visaNote);
  }
  if (!matchedPlace && tipsParts.length === 0 && details?.howToReach) {
    tipsParts.push(details.howToReach);
  }

  const coords = matchedPlace?.coords || dest?.coords || wikiFallback?.coords || null;
  const sourceUrl = sanitizeHttpUrl(cachedFirst?.sourceUrl || wikiFallback?.url || '');
  const sourceLabel = sourceUrl ? (cachedFirst?.sourceLabel || t('roami.sourceWikipedia')) : '';

  return {
    title,
    subtitle,
    summary: truncateText(summary, 300),
    photoUrl,
    photoCredit: cachedFirst?.credit || '',
    photoLicense: cachedFirst?.license || '',
    photoSourceUrl: sanitizeHttpUrl(cachedFirst?.sourceUrl || ''),
    photoSourceLabel: cachedFirst?.sourceLabel || '',
    fallbackPhotos,
    bestTime,
    topPlaces,
    food: food.slice(0, 4),
    tips: tipsParts.slice(0, 2).join(' '),
    destId: dest?.id || null,
    placeId: matchedPlace?.id || null,
    placeData: matchedPlace || (dest ? PLACES_DATA.find((p) => p.destinationId === dest.id) || null : null),
    isLocal: true,
    coords,
    sourceUrl,
    sourceLabel
  };
}

function buildWikipediaGuideCard(wiki) {
  return {
    title: wiki.title,
    subtitle: wiki.description || '',
    summary: truncateText(wiki.extract, 320),
    photoUrl: sanitizeHttpUrl(wiki.photoUrl || ''),
    bestTime: '',
    topPlaces: [],
    food: [],
    tips: '',
    destId: null,
    placeId: null,
    placeData: null,
    isLocal: false,
    coords: wiki.coords || null,
    sourceUrl: sanitizeHttpUrl(wiki.url || ''),
    sourceLabel: t('roami.sourceWikipedia')
  };
}

function collectLocalPhotos(dest, matchedPlace = null, requestedQuery = '') {
  const urls = [];
  const queryLower = String(requestedQuery || '').toLowerCase();
  const isMunnarQuery = dest?.id === 'kerala' && /munnar|మున్నార్/i.test(queryLower);

  if (matchedPlace) {
    if (matchedPlace.imageUrl) urls.push(matchedPlace.imageUrl);
    if (Array.isArray(matchedPlace.images)) {
      urls.push(...matchedPlace.images.slice(0, 6));
    }
    return dedupeUrls(urls);
  }

  if (dest) {
    const destPlaces = PLACES_DATA.filter((p) => p.destinationId === dest.id);
    if (isMunnarQuery) {
      // Strictly collect Munnar-specific project photos first so we top up from Wikimedia if < 4
      const munnarPlaces = destPlaces.filter((p) =>
        `${p.nameEn} ${p.descEn} ${p.cluster}`.toLowerCase().includes('munnar')
      );
      munnarPlaces.forEach((p) => {
        if (p.imageUrl) urls.push(p.imageUrl);
      });
      return dedupeUrls(urls);
    }

    const details = DESTINATION_DETAILS[dest.id];
    if (dest.image) urls.push(dest.image);
    if (Array.isArray(details?.gallery)) {
      urls.push(...details.gallery);
    }
    destPlaces.forEach((p) => {
      if (p.imageUrl) urls.push(p.imageUrl);
    });
  }

  return dedupeUrls(urls);
}

const BAD_WIKI_IMAGE_RX = /(?:logo|icon|flag|map|locator|coat[_\s]of[_\s]arms|symbol|stub|seal|emblem|diagram|chart|graph|wiki|commons-logo|blank|placeholder|signature|stamp|coin|banknote|poster|banner|wordmark)/i;

function isUsableImageInfo(info, title = '') {
  if (!info || !info.url) return false;
  const mime = String(info.mime || '').toLowerCase();
  if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(mime)) return false;
  const w = Number(info.thumbwidth || info.width || 0);
  const h = Number(info.thumbheight || info.height || 0);
  if ((w && w < 260) || (h && h < 180)) return false;
  const checkName = `${title} ${info.url}`;
  if (BAD_WIKI_IMAGE_RX.test(checkName)) return false;
  return true;
}

async function fetchJsonWithTimeout(url, timeoutMs = 7000) {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller?.signal
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function fetchWikiEndpoint(host, title, { requirePlace = false } = {}) {
  const url = `https://${host}/api/rest_v1/page/summary/${encodeURIComponent(title.trim())}`;
  const data = await fetchJsonWithTimeout(url, 7000);
  if (!data || data.type === 'no-extract' || data.type === 'disambiguation') return null;
  const extract = String(data.extract || '').trim();
  if (!extract) return null;

  const description = String(data.description || '').trim();
  const coords =
    data.coordinates &&
    Number.isFinite(Number(data.coordinates.lat)) &&
    Number.isFinite(Number(data.coordinates.lon))
      ? { lat: Number(data.coordinates.lat), lon: Number(data.coordinates.lon) }
      : null;

  if (requirePlace && !coords && !GEO_SUMMARY_RX.test(`${description} ${extract}`)) {
    return null;
  }

  const photoUrl = sanitizeHttpUrl(
    data.thumbnail?.source || data.originalimage?.source || ''
  );
  const pageUrl = sanitizeHttpUrl(
    data.content_urls?.desktop?.page ||
      data.content_urls?.mobile?.page ||
      `https://${host}/wiki/${encodeURIComponent(data.title || title)}`
  );

  return {
    title: String(data.title || title).trim(),
    description,
    extract,
    photoUrl,
    url: pageUrl,
    coords
  };
}

export async function fetchWikipediaSummary(title, lang = getLang(), options = {}) {
  const cleanTitle = normalizeCandidateTitle(title);
  if (!cleanTitle) return null;

  const wikiTitle = toTitleCase(cleanTitle);
  if (lang === 'te') {
    const teData = await fetchWikiEndpoint('te.wikipedia.org', cleanTitle, options);
    if (teData) return teData;
  }
  const enData = await fetchWikiEndpoint('en.wikipedia.org', wikiTitle, options);
  if (enData) return enData;
  if (wikiTitle !== cleanTitle) {
    return fetchWikiEndpoint('en.wikipedia.org', cleanTitle, options);
  }
  return null;
}

export async function fetchWikimediaPhotos(query, lang = getLang(), limit = 8, options = {}) {
  const cleanQuery = normalizeCandidateTitle(query);
  if (!cleanQuery && !options.wikiTitle) {
    return { urls: [], photos: [], sourceUrl: '', sourceLabel: '', wiki: null };
  }

  const wikiTitle = options.wikiTitle || cleanQuery;
  const placeName = options.placeName || cleanQuery;
  const cityName = options.cityName || '';

  const result = await fetchPlacePhotos({
    wikiTitle,
    placeName,
    cityName,
    maxPhotos: limit
  });

  const photos = Array.isArray(result?.photos) ? result.photos : [];
  const urls = photos.map((p) => p.url).filter(Boolean);
  let sourceLabel = '';
  if (result?.sourceUrl) {
    if (result.sourceLabel === 'Wikipedia') {
      sourceLabel = t('roami.sourceWikipedia');
    } else {
      sourceLabel = lang === 'te' ? 'మూలం: వికీమీడియా కామన్స్' : 'Source: Wikimedia Commons';
    }
  }

  return {
    urls,
    photos,
    sourceUrl: sanitizeHttpUrl(result?.sourceUrl || ''),
    sourceLabel,
    wiki: result?.articleUrl ? { url: result.articleUrl, title: wikiTitle } : null
  };
}

function formatDuration(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${m}m`;
}

function getUserName(user) {
  if (!user) return '';
  return (user.fullName || user.username || '').split(' ')[0];
}

function extractDestination(lower) {
  for (const d of DESTINATIONS) {
    const aliases = DEST_ALIASES[d.id] || [d.nameEn.toLowerCase(), d.nameTe.toLowerCase()];
    if (aliases.some((a) => lower.includes(a)) || lower.includes(d.id)) {
      return d;
    }
  }
  return null;
}

function extractOrigin(lower) {
  for (const o of ORIGINS) {
    if (
      lower.includes(`from ${o.nameEn.toLowerCase()}`) ||
      lower.includes(`from ${o.code.toLowerCase()}`) ||
      lower.includes(`${o.nameTe.toLowerCase()} నుండి`)
    ) {
      return o;
    }
  }
  return null;
}

function extractMaxPrice(text) {
  const clean = text.replace(/,/g, '');
  const m =
    clean.match(/(?:under|below|less than|max|within|upto|up to|<|<=|లోపు)\s*₹?\s*(\d{1,6})\s*(k)?\b/i) ||
    clean.match(/₹\s*(\d{1,6})\s*(k)?\s*(?:లోపు|below|under)/i) ||
    clean.match(/\b(\d{1,6})\s*(k)?\s*(?:లోపు|rs|inr|rupees)$/i);
  if (m) {
    const raw = Number(m[1]);
    const n = m[2] ? raw * 1000 : raw;
    if (n >= 500 && n <= 500000) return n;
  }
  return null;
}

const MONTH_DEFS = [
  { idx: 0, en: 'January', te: 'జనవరి', terms: ['january', 'jan', 'జనవరి'] },
  { idx: 1, en: 'February', te: 'ఫిబ్రవరి', terms: ['february', 'feb', 'ఫిబ్రవరి'] },
  { idx: 2, en: 'March', te: 'మార్చి', terms: ['march', 'mar', 'మార్చి'] },
  { idx: 3, en: 'April', te: 'ఏప్రిల్', terms: ['april', 'apr', 'ఏప్రిల్'] },
  { idx: 4, en: 'May', te: 'మే', terms: ['may', 'మే'] },
  { idx: 5, en: 'June', te: 'జూన్', terms: ['june', 'jun', 'జూన్'] },
  { idx: 6, en: 'July', te: 'జూలై', terms: ['july', 'jul', 'జూలై'] },
  { idx: 7, en: 'August', te: 'ఆగస్టు', terms: ['august', 'aug', 'ఆగస్టు'] },
  { idx: 8, en: 'September', te: 'సెప్టెంబర్', terms: ['september', 'sept', 'sep', 'సెప్టెంబర్'] },
  { idx: 9, en: 'October', te: 'అక్టోబర్', terms: ['october', 'oct', 'అక్టోబర్'] },
  { idx: 10, en: 'November', te: 'నవంబర్', terms: ['november', 'nov', 'నవంబర్'] },
  { idx: 11, en: 'December', te: 'డిసెంబర్', terms: ['december', 'dec', 'డిసెంబర్'] }
];

const MONTH_NAME_TO_IDX = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11
};

function extractMonthFilter(lower) {
  for (const m of MONTH_DEFS) {
    for (const term of m.terms) {
      if (/^[a-z]+$/.test(term)) {
        const rx = new RegExp(`\\b${term}\\b`, 'i');
        if (rx.test(lower)) return m;
      } else if (lower.includes(term)) {
        return m;
      }
    }
  }
  return null;
}

function isMonthInSeason(seasonText, monthIdx) {
  if (!seasonText || !Number.isInteger(monthIdx)) return false;
  const text = String(seasonText).toLowerCase();
  const rangeRx = /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s*[–—\-to]+\s*(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/gi;
  let foundRange = false;
  let match;
  while ((match = rangeRx.exec(text)) !== null) {
    foundRange = true;
    const start = MONTH_NAME_TO_IDX[match[1]];
    const end = MONTH_NAME_TO_IDX[match[2]];
    if (start === undefined || end === undefined) continue;
    if (start <= end) {
      if (monthIdx >= start && monthIdx <= end) return true;
    } else if (monthIdx >= start || monthIdx <= end) {
      return true;
    }
  }
  if (foundRange) return false;
  const singleRx = /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/gi;
  while ((match = singleRx.exec(text)) !== null) {
    if (MONTH_NAME_TO_IDX[match[1]] === monthIdx) return true;
  }
  return false;
}

const CATEGORY_FILTERS = [
  {
    key: 'hill_station',
    labelEn: 'hill stations',
    labelTe: 'హిల్ స్టేషన్లు',
    rx: /\b(?:hill\s*stations?|hills?|mountains?|alpine|snow|himalayas?)\b|హిల్\s*స్టేషన్|కొండలు|మంచు/i
  },
  {
    key: 'beach',
    highlight: 'Beaches',
    labelEn: 'beach places',
    labelTe: 'బీచ్ ప్రదేశాలు',
    rx: /\b(?:beach(?:es)?|coastal|coast|islands?|sea)\b|బీచ్|దీవి|దీవులు/i
  },
  {
    key: 'temple',
    highlight: 'Temples',
    labelEn: 'temples',
    labelTe: 'ఆలయాలు',
    rx: /\b(?:temples?|spiritual|pilgrimage|shrines?|sacred|religious)\b|ఆలయం|ఆలయాలు|దేవాలయం|దేవాలయాలు/i
  },
  {
    key: 'history',
    highlight: 'History',
    labelEn: 'heritage & history',
    labelTe: 'చారిత్రక ప్రదేశాలు',
    rx: /\b(?:history|historical|heritage|forts?|palaces?|monuments?|unesco)\b|కోట|ప్యాలెస్|చరిత్ర|వారసత్వ/i
  },
  {
    key: 'adventure',
    highlight: 'Adventure',
    labelEn: 'adventure',
    labelTe: 'సాహస ప్రదేశాలు',
    rx: /\b(?:adventure|trek(?:king)?|rafting|scuba|hiking|paragliding)\b|సాహసం|ట్రెక్/i
  },
  {
    key: 'nature',
    highlight: 'Nature',
    labelEn: 'nature',
    labelTe: 'ప్రకృతి ప్రదేశాలు',
    rx: /\b(?:nature|waterfalls?|falls|backwaters?|lakes?|scenic|wildlife|tea\s+estates?)\b|ప్రకృతి|జలపాతం|సరస్సు/i
  },
  {
    key: 'shopping',
    highlight: 'Shopping',
    labelEn: 'shopping',
    labelTe: 'షాపింగ్',
    rx: /\b(?:shopping|bazaars?|markets?)\b|షాపింగ్|బజార్/i
  },
  {
    key: 'nightlife',
    highlight: 'Nightlife',
    labelEn: 'nightlife',
    labelTe: 'నైట్‌లైఫ్',
    rx: /\b(?:nightlife|party|clubs?)\b|నైట్‌లైఫ్/i
  }
];

function extractCategoryFilter(lower) {
  for (const cat of CATEGORY_FILTERS) {
    if (cat.rx.test(lower)) return cat;
  }
  return null;
}

const HILL_DEST_IDS = new Set(['manali', 'ooty', 'darjeeling', 'kashmir', 'switzerland', 'kerala']);

function getDestinationBestTime(dest, isTelugu) {
  if (!dest) return '';
  const g = DEST_GUIDE[dest.id];
  const details = DESTINATION_DETAILS[dest.id];
  return isTelugu
    ? (dest.bestTimeToVisitTe || g?.seasonTe || details?.bestTime || '')
    : (dest.bestTimeToVisitEn || g?.seasonEn || details?.bestTime || '');
}

function getDestinationBestTimeEn(dest) {
  if (!dest) return '';
  const g = DEST_GUIDE[dest.id];
  const details = DESTINATION_DETAILS[dest.id];
  return dest.bestTimeToVisitEn || g?.seasonEn || details?.bestTime || '';
}

function matchesDestinationCategory(dest, cat) {
  if (!dest || !cat) return true;
  if (cat.key === 'hill_station') {
    if (HILL_DEST_IDS.has(dest.id)) return true;
    const text = `${dest.nameEn} ${dest.descEn}`.toLowerCase();
    return /\b(hill|mountain|alpine|peak|snow|himalaya|tea estate|valley|nilgiri)\b/.test(text);
  }
  if (cat.highlight && Array.isArray(dest.highlights) && dest.highlights.includes(cat.highlight)) {
    return true;
  }
  const places = PLACES_DATA.filter((p) => p.destinationId === dest.id);
  return places.some((p) => {
    if (cat.highlight && Array.isArray(p.interests) && p.interests.includes(cat.highlight)) return true;
    return cat.rx.test(`${p.category} ${p.nameEn} ${p.descEn}`.toLowerCase());
  });
}

function matchesAttractionCategory(place, cat) {
  if (!place || !cat) return true;
  if (cat.key === 'hill_station') {
    return /\b(hill|mountain|alpine|peak|snow|valley|viewpoint|ridge|tea|ghat|falls|echo|station|park)\b/i.test(
      `${place.category} ${place.nameEn} ${place.descEn} ${place.cluster}`
    );
  }
  if (cat.highlight && Array.isArray(place.interests) && place.interests.includes(cat.highlight)) {
    return true;
  }
  return cat.rx.test(`${place.category} ${place.nameEn} ${place.descEn}`.toLowerCase());
}

function estimateMinTripCost(dest, originId) {
  if (!dest) return null;
  const flights = getFlightsForRoute(originId || ORIGINS[0].id, dest.id) || [];
  const hotels = HOTELS_BY_DESTINATION[dest.id] || [];
  const minFlight = flights.length > 0 ? Math.min(...flights.map((f) => Number(f.pricePerPerson) || Infinity)) : Infinity;
  const minHotel = hotels.length > 0 ? Math.min(...hotels.map((h) => Number(h.pricePerNight) || Infinity)) : Infinity;
  if (!Number.isFinite(minFlight) || !Number.isFinite(minHotel)) return null;
  return minFlight * 2 + minHotel * 2;
}

function extractRegionOrStateFilter(lower) {
  if (/\b(?:international|abroad|foreign|outside india|overseas)\b|విదేశీ/i.test(lower)) {
    return { type: 'region', value: 'international', labelEn: 'international', labelTe: 'విదేశీ' };
  }
  if (/\b(?:in india|within india|domestic|india places)\b|భారతదేశం|దేశీయ/i.test(lower)) {
    return { type: 'region', value: 'india', labelEn: 'India', labelTe: 'భారతదేశం' };
  }
  const uniqueStates = [...new Set(DESTINATIONS.map((d) => d.stateEn).filter(Boolean))];
  for (const state of uniqueStates) {
    const sLower = state.toLowerCase();
    // Skip states that are identical to a destination name so "best places in Kerala/Goa" shows attractions
    if (DESTINATIONS.some((d) => d.nameEn.toLowerCase() === sLower || d.id === sLower)) continue;
    if (sLower.length >= 4 && lower.includes(sLower)) {
      return { type: 'state', value: sLower, labelEn: state, labelTe: state };
    }
  }
  return null;
}

function buildDestinationCard(dest, { isTelugu, estimatedCost = null, showBudgetBadge = false } = {}) {
  const cached = getCachedPlacePhotos({
    wikiTitle: dest.wikiTitle || dest.nameEn,
    placeName: dest.nameEn,
    cityName: dest.stateEn || ''
  });
  const firstPhoto = cached?.photos?.[0] || null;
  const photoUrl = firstPhoto?.url || '';
  const fallbackPhotos = [];
  const title = pickLocalized(dest);
  const subtitle = isTelugu ? (dest.stateTe || dest.stateEn || '') : (dest.stateEn || '');
  const description = truncateText(isTelugu ? (dest.descTe || dest.descEn) : dest.descEn, 115);
  const bestTime = getDestinationBestTime(dest, isTelugu);
  const badge = showBudgetBadge && Number.isFinite(estimatedCost)
    ? t('roami.estFrom', { price: formatINR(estimatedCost) })
    : '';
  const tellMeMoreQuery = isTelugu
    ? `${title} గురించి చెప్పు`
    : `Tell me about ${dest.nameEn}`;

  return {
    kind: 'destination',
    destId: dest.id,
    placeId: null,
    wikiTitle: dest.wikiTitle || dest.nameEn,
    placeName: dest.nameEn,
    cityName: dest.stateEn || '',
    title,
    subtitle,
    description,
    bestTime,
    photoUrl,
    photoCredit: firstPhoto?.credit || '',
    photoLicense: firstPhoto?.license || '',
    photoSourceUrl: firstPhoto?.sourceUrl || '',
    photoSourceLabel: firstPhoto?.sourceLabel || '',
    fallbackPhotos,
    badge,
    tellMeMoreQuery
  };
}

function buildAttractionCard(place, dest, { isTelugu } = {}) {
  const cityName = dest?.nameEn || place.destinationId || '';
  const cached = getCachedPlacePhotos({
    wikiTitle: place.wikiTitle || place.nameEn,
    placeName: place.nameEn,
    cityName
  });
  const firstPhoto = cached?.photos?.[0] || null;
  const photoUrl = firstPhoto?.url || '';
  const fallbackPhotos = [];
  const title = pickLocalized(place);
  const subtitleParts = [];
  if (place.category) subtitleParts.push(place.category);
  if (place.rating) subtitleParts.push(`${place.rating}★`);
  const description = truncateText(isTelugu ? (place.descTe || place.descEn) : place.descEn, 120);
  const bestTime = place.bestTime || '';
  const badge = place.entryFeeInr > 0
    ? formatINR(place.entryFeeInr)
    : t('roami.placeFree');
  const tellMeMoreQuery = isTelugu
    ? `${title} గురించి చెప్పు`
    : `Tell me about ${place.nameEn}`;

  return {
    kind: 'attraction',
    destId: dest?.id || place.destinationId || null,
    placeId: place.id,
    wikiTitle: place.wikiTitle || place.nameEn,
    placeName: place.nameEn,
    cityName,
    title,
    subtitle: subtitleParts.join(' • '),
    description,
    bestTime,
    photoUrl,
    photoCredit: firstPhoto?.credit || '',
    photoLicense: firstPhoto?.license || '',
    photoSourceUrl: firstPhoto?.sourceUrl || '',
    photoSourceLabel: firstPhoto?.sourceLabel || '',
    fallbackPhotos,
    badge,
    tellMeMoreQuery
  };
}

function collectFoodPhotos(dest, foodItems = []) {
  const urls = [];
  if (dest) {
    const destPlaces = PLACES_DATA.filter((p) => p.destinationId === dest.id);
    const culinary = destPlaces.filter(
      (p) => p.category === 'Culinary' || (Array.isArray(p.interests) && p.interests.includes('Food') && /\b(food|biryani|chai|cafe|café|street|culinary|market|dish|thali|curry|restaurant|bazaar)\b/i.test(`${p.nameEn} ${p.descEn}`))
    );
    culinary.forEach((p) => {
      if (p.imageUrl) urls.push(p.imageUrl);
    });
  }
  return dedupeUrls(urls).slice(0, 4);
}

function extractPercent(text) {
  const m = text.match(/(\d{1,2})\s*%/);
  return m ? Math.min(80, Math.max(5, Number(m[1]))) : null;
}

function extractDayNumber(text) {
  const m = text.match(/(?:day|రోజు)\s*(\d{1,2})/i);
  return m ? Number(m[1]) : null;
}

function extractFacility(lower) {
  for (const f of FACILITY_MAP) {
    if (f.terms.some((term) => lower.includes(term))) return f.canonical;
  }
  return null;
}

function extractMinStars(lower) {
  const m = lower.match(/([3-5])\s*(?:star|★|స్టార్)/);
  return m ? Number(m[1]) : 0;
}

function extractPageTarget(lower) {
  const rules = [
    { key: 'flights', terms: ['flight page', 'flights tab', 'open flights', 'go to flights', 'show flights', 'విమానాల పేజీ', 'విమానాలు తెరువు'] },
    { key: 'hotels', terms: ['hotel page', 'hotels tab', 'open hotels', 'go to hotels', 'show hotels', 'హోటళ్ల పేజీ', 'హోటళ్లు తెరువు'] },
    { key: 'places', terms: ['places page', 'places tab', 'open places', 'go to places', 'show places', 'ప్రదేశాల పేజీ', 'ప్రదేశాలు తెరువు'] },
    { key: 'itinerary', terms: ['itinerary page', 'itinerary tab', 'open itinerary', 'go to itinerary', 'show itinerary', 'plan tab', 'ప్రణాళిక తెరువు', 'ప్రణాళిక పేజీ'] },
    { key: 'budget', terms: ['budget page', 'budget tab', 'open budget', 'go to budget', 'show budget', 'బడ్జెట్ తెరువు', 'బడ్జెట్ పేజీ'] },
    { key: 'bookings', terms: ['booking page', 'bookings', 'open bookings', 'go to bookings', 'my bookings', 'బుకింగ్స్'] },
    { key: 'trips', terms: ['saved trips', 'my trips', 'open trips', 'go to trips', 'సేవ్ చేసిన ట్రిప్స్', 'నా ట్రిప్స్'] },
    { key: 'profile', terms: ['profile page', 'open profile', 'go to profile', 'my profile', 'ప్రొఫైల్'] },
    { key: 'home', terms: ['home page', 'go home', 'open home', 'go to home', 'new trip', 'హోమ్ పేజీ', 'హోమ్'] }
  ];
  for (const r of rules) {
    if (r.terms.some((term) => lower.includes(term))) return r.key;
  }
  return null;
}

function getTargetDestination(mentionedDest, lastPlaceCtx, trip) {
  if (mentionedDest) return mentionedDest;
  if (lastPlaceCtx?.dest) return lastPlaceCtx.dest;
  if (trip?.toCity) {
    return DESTINATIONS.find((d) => d.id === trip.toCity) || null;
  }
  return null;
}

function findMatchingPlace(lower, destId) {
  const pool = destId ? PLACES_DATA.filter((p) => p.destinationId === destId) : PLACES_DATA;
  return (
    pool.find(
      (p) =>
        lower.includes(p.nameEn.toLowerCase()) ||
        lower.includes(p.nameTe.toLowerCase()) ||
        p.nameEn
          .toLowerCase()
          .split(/[\s&/]+/)
          .filter((w) => w.length >= 4)
          .some((w) => lower.includes(w))
    ) || null
  );
}

function findExactPlaceMention(lower) {
  const cleaned = lower.replace(/[?!.,]/g, ' ').replace(/\s+/g, ' ').trim();
  return (
    PLACES_DATA.find((p) => {
      const en = p.nameEn.toLowerCase();
      const te = p.nameTe.toLowerCase();
      return cleaned.includes(en) || (te && cleaned.includes(te));
    }) || null
  );
}

function buildSuggestions(trip) {
  if (trip) {
    return [
      t('roami.chipBudgetCheck'),
      t('roami.chipDay2'),
      t('roami.chipPoolHotels'),
      t('roami.chipCheapestFlight'),
      t('roami.chipReduceBudget')
    ];
  }
  return [
    t('roami.chipBestTimeBali'),
    t('roami.chipCheapestFlight'),
    t('roami.chipVisa'),
    t('roami.chipPacking'),
    t('roami.chipFood')
  ];
}

export function buildGreeting({ user, activeTrip }) {
  const name = getUserName(user);
  if (activeTrip && name) {
    const dest = DESTINATIONS.find((d) => d.id === activeTrip.toCity);
    const destName = dest ? pickLocalized(dest) : activeTrip.toCity;
    return t('roami.greetingWithTrip', {
      name,
      days: activeTrip.daysCount || 3,
      dest: destName,
      budget: formatINR(activeTrip.budgetInr || activeTrip.budgetSummary?.targetBudget || 0)
    });
  }
  if (name) return t('roami.greeting', { name });
  return t('roami.greetingGuest');
}

function runLocalEngine(rawMessage, { user, activeTrip, lastPlace = null }) {
  const lang = getLang();
  const msg = String(rawMessage || '').trim();
  const lower = msg.toLowerCase();
  const name = getUserName(user) || (lang === 'te' ? 'మిత్రమా' : 'friend');

  const lastPlaceCtx = getLastPlaceFromContext(lastPlace);
  const mentionedPlace = findExactPlaceMention(lower);
  const mentionedDest =
    extractDestination(lower) ||
    (mentionedPlace ? DESTINATIONS.find((d) => d.id === mentionedPlace.destinationId) || null : null);
  const followUpRef = isFollowUpReference(lower);
  const externalFollowUp =
    !mentionedDest &&
    !mentionedPlace &&
    lastPlaceCtx &&
    !lastPlaceCtx.isLocal;

  const targetDest = mentionedDest
    ? mentionedDest
    : externalFollowUp
    ? null
    : getTargetDestination(mentionedDest, lastPlaceCtx, activeTrip);
  const destName = targetDest ? pickLocalized(targetDest) : (externalFollowUp ? lastPlaceCtx.title : '');
  const maxPrice = extractMaxPrice(lower);
  const facility = extractFacility(lower);
  const minStars = extractMinStars(lower);
  const dayNum = extractDayNumber(lower);
  const pct = extractPercent(lower);
  const isTelugu = lang === 'te';
  const monthFilter = extractMonthFilter(lower);
  const catFilter = extractCategoryFilter(lower);
  const regionFilter = extractRegionOrStateFilter(lower);

  const nextLastPlace = mentionedDest || mentionedPlace
    ? toLastPlaceMemory(mentionedDest, mentionedPlace, null, msg)
    : lastPlaceCtx
    ? toLastPlaceMemory(lastPlaceCtx.dest || null, null, lastPlaceCtx.isLocal ? null : { title: lastPlaceCtx.title, url: lastPlaceCtx.wikiUrl, coords: lastPlaceCtx.coords }, lastPlaceCtx.title)
    : null;

  const makePageAction = (pageKey) => ({
    type: 'navigate',
    label: t('roami.actionGoPage', { page: t(`roami.pageNames.${pageKey}`) }),
    payload: { page: pageKey }
  });

  const makeExternalMissingReply = (topicLabel) => {
    const similar = suggestSimilarDestinations(lastPlaceCtx.title, 4);
    const chips = similar.map((d) => pickLocalized(d));
    const lines = [
      t('roami.externalNoDetail', { place: lastPlaceCtx.title, topic: topicLabel }),
      t('roami.suggestSimilarPrefix', { places: chips.join(', ') })
    ];
    const actions = [];
    if (lastPlaceCtx.wikiUrl) {
      actions.push({
        type: 'open_url',
        label: t('roami.sourceWikipedia'),
        payload: { url: sanitizeHttpUrl(lastPlaceCtx.wikiUrl) }
      });
    }
    return {
      text: lines.join('\n'),
      actions,
      suggestions: chips,
      lastPlace: nextLastPlace
    };
  };

  // 1. Direct Navigation Intent ("open bookings", "go to hotels", etc.)
  const isNavVerb = /(?:go to|open|take me to|show me|jump to|navigate|తెరువు|చూపించు|వెళ్లు)/i.test(lower);
  const pageTarget = extractPageTarget(lower);
  if (pageTarget && (isNavVerb || lower.trim() === pageTarget)) {
    const pageLabel = t(`roami.pageNames.${pageTarget}`);
    return {
      text: t('roami.navConfirm', { page: pageLabel }),
      actions: [{ type: 'navigate', label: t('roami.actionGoPage', { page: pageLabel }), payload: { page: pageTarget }, autoExecute: true }],
      suggestions: buildSuggestions(activeTrip)
    };
  }

  // 2. Greetings & Small Talk (never send to Wikipedia)
  const smallTalkKind = isGreetingOrSmallTalk(msg, lower);
  if (smallTalkKind) {
    return buildSmallTalkReply(smallTalkKind, { user, activeTrip, lang, nextLastPlace });
  }

  // 2b. Photo / Gallery Requests ("images", "photos", "show pictures", "munnar images", "photos there")
  const photoReq = extractPhotoRequest(msg, lower);
  if (photoReq) {
    const rawPhotoPlace = photoReq.placeQuery;
    const photoLower = rawPhotoPlace.toLowerCase();
    const photoPlace = rawPhotoPlace ? findExactPlaceMention(photoLower) : null;
    const photoDest = rawPhotoPlace
      ? (extractDestination(photoLower) || (photoPlace ? DESTINATIONS.find((d) => d.id === photoPlace.destinationId) || null : null))
      : null;

    // Resolve target: explicit place in query -> last discussed place -> activeTrip destination
    let resolvedDest = photoDest;
    let resolvedPlace = photoPlace;
    let resolvedTitle = '';
    let resolvedQueryForWiki = '';
    let resolvedLastPlace = null;

    if (photoDest || photoPlace) {
      const isMunnar = photoDest?.id === 'kerala' && /munnar|మున్నార్/i.test(photoLower);
      resolvedTitle = photoPlace
        ? pickLocalized(photoPlace)
        : isMunnar
        ? (isTelugu ? 'మున్నార్' : 'Munnar')
        : pickLocalized(photoDest);
      resolvedQueryForWiki = photoPlace?.nameEn || (isMunnar ? 'Munnar' : photoDest?.nameEn || rawPhotoPlace);
      resolvedLastPlace = toLastPlaceMemory(photoDest, photoPlace, null, resolvedTitle);
    } else if (rawPhotoPlace) {
      resolvedTitle = toTitleCase(rawPhotoPlace);
      resolvedQueryForWiki = rawPhotoPlace;
    } else if (lastPlaceCtx) {
      if (lastPlaceCtx.isLocal) {
        resolvedDest = lastPlaceCtx.dest || (lastPlaceCtx.destId ? DESTINATIONS.find((d) => d.id === lastPlaceCtx.destId) || null : null);
        resolvedPlace = lastPlaceCtx.placeId ? PLACES_DATA.find((p) => p.id === lastPlaceCtx.placeId) || null : null;
        resolvedTitle = lastPlaceCtx.title || (resolvedPlace ? pickLocalized(resolvedPlace) : resolvedDest ? pickLocalized(resolvedDest) : '');
        const isMunnarLast = resolvedDest?.id === 'kerala' && /munnar|మున్నార్/i.test(String(lastPlaceCtx.title || '').toLowerCase());
        resolvedQueryForWiki = resolvedPlace?.nameEn || (isMunnarLast ? 'Munnar' : resolvedDest?.nameEn || lastPlaceCtx.nameEn || resolvedTitle);
      } else {
        resolvedTitle = lastPlaceCtx.title || lastPlaceCtx.nameEn || '';
        resolvedQueryForWiki = lastPlaceCtx.nameEn || lastPlaceCtx.title || '';
      }
      resolvedLastPlace = nextLastPlace;
    } else if (activeTrip?.toCity) {
      const tripDest = DESTINATIONS.find((d) => d.id === activeTrip.toCity) || null;
      if (tripDest) {
        resolvedDest = tripDest;
        resolvedTitle = pickLocalized(tripDest);
        resolvedQueryForWiki = tripDest.nameEn;
        resolvedLastPlace = toLastPlaceMemory(tripDest, null, null, resolvedTitle);
      }
    }

    if (!resolvedDest && !resolvedPlace && !resolvedQueryForWiki) {
      const sampleChips = ['Goa photos', 'Munnar images', 'Jaipur photos', 'Bali pictures'];
      return {
        text: isTelugu
          ? 'ఏ ప్రదేశం ఫోటోలు చూడాలనుకుంటున్నారు? ఉదాహరణకు: "మున్నార్ ఫోటోలు" లేదా "గోవా ఫోటోలు" అని అడగండి.'
          : 'Which place would you like to see photos of? Try asking like "Munnar images", "Goa photos", or "Jaipur pictures".',
        actions: [],
        suggestions: isTelugu
          ? ['గోవా ఫోటోలు', 'మున్నార్ ఫోటోలు', 'జైపూర్ ఫోటోలు', 'బాలి ఫోటోలు']
          : sampleChips,
        lastPlace: nextLastPlace
      };
    }

    const galleryWikiTitle = resolvedPlace?.wikiTitle || resolvedDest?.wikiTitle || resolvedQueryForWiki;
    const galleryCityName = resolvedPlace ? (resolvedDest?.nameEn || resolvedPlace.destinationId || '') : (resolvedDest?.stateEn || '');
    const cachedGallery = getCachedPlacePhotos({
      wikiTitle: galleryWikiTitle,
      placeName: resolvedPlace?.nameEn || resolvedDest?.nameEn || resolvedQueryForWiki,
      cityName: galleryCityName
    });
    const cachedItems = cachedGallery?.photos || [];
    return {
      text: isTelugu
        ? `${resolvedTitle} ఫోటోలు ఇవిగో:`
        : `Here are photos of ${resolvedTitle}:`,
      gallery: {
        title: resolvedTitle,
        photos: cachedItems.slice(0, 4).map((p) => p.url),
        photoItems: cachedItems.slice(0, 4),
        fallbackPhotos: [],
        sourceUrl: cachedGallery?.sourceUrl || '',
        sourceLabel: cachedGallery?.sourceLabel || ''
      },
      actions: [],
      suggestions: [
        t('roami.chipFoodThere'),
        t('roami.chipBestTimeThere'),
        t('roami.chipTipsThere')
      ],
      needsGalleryTopUp: !cachedGallery,
      galleryQuery: resolvedQueryForWiki,
      galleryWikiTitle,
      galleryPlaceName: resolvedPlace?.nameEn || resolvedDest?.nameEn || resolvedQueryForWiki,
      galleryCityName,
      galleryTitle: resolvedTitle,
      galleryLocalPhotos: [],
      lastPlace: resolvedLastPlace || nextLastPlace
    };
  }

  // 2c. Destination Discovery & "best places in <destination>" Attraction Cards (no active trip required)
  const hasSpecificTopic =
    /(?:hotel|stay|resort|room|accommodation|pool|spa|gym|wifi|flight|fly|airline|airfare|ticket|food|eat|dish|dishes|cuisine|restaurant|street food|weather|climate|rain|temperature|visa|passport|document|pack|packing|luggage|itinerary|schedule|reduce budget|cut budget|is my budget|add .+ to day|హోటల్|హోటళ్లు|విమానం|విమానాలు|ఆహారం|వంటకాలు|వాతావరణం|వీసా|ప్యాకింగ్|బడ్జెట్.{0,12}తగ్గించ)/i.test(lower);
  const isDiscoveryPhrase =
    /(?:best\s+places?|top\s+places?|where\s+should\s+i\s+go|where\s+to\s+go|best\s+destinations?|top\s+destinations?|good\s+places?|popular\s+places?|famous\s+places?|must\s+visit|tourist\s+places?|places?\s+to\s+visit|places?\s+to\s+see|things\s+to\s+do|things\s+to\s+see|attractions?|sightseeing|suggest\s+(?:me\s+)?(?:some\s+)?(?:places?|destinations?)|recommend\s+(?:me\s+)?(?:some\s+)?(?:places?|destinations?)|show\s+(?:me\s+)?(?:some\s+)?(?:best\s+|top\s+)?places?|places?\s+in\b|ఉత్తమ\s*ప్రదేశాలు|ప్రముఖ\s*ప్రదేశాలు|చూడాల్సిన\s*ప్రదేశాలు|ఎక్కడికి\s*వెళ్లాలి)/i.test(lower);
  const isFilterOnlyDiscovery =
    !hasSpecificTopic &&
    !mentionedPlace &&
    Boolean(
      catFilter ||
      monthFilter ||
      regionFilter ||
      (maxPrice && /\b(?:places?|destinations?|trips?|travel|go|visit|under|below|within|budget)\b/i.test(lower))
    );

  if (!hasSpecificTopic && !dayNum && (isDiscoveryPhrase || isFilterOnlyDiscovery)) {
    // Requirement 3: "best places in <destination>" -> attraction cards from PLACES_DATA
    if (mentionedDest && !regionFilter) {
      const dest = mentionedDest;
      const dName = pickLocalized(dest);
      const destPlaces = PLACES_DATA.filter((p) => p.destinationId === dest.id);
      if (destPlaces.length > 0) {
        let filteredPlaces = catFilter
          ? destPlaces.filter((p) => matchesAttractionCategory(p, catFilter))
          : destPlaces;
        let introText = t('roami.attractionsIntro', { dest: dName });
        if (catFilter) {
          const catLabel = isTelugu ? catFilter.labelTe : catFilter.labelEn;
          if (filteredPlaces.length > 0) {
            introText = t('roami.attractionsFilteredIntro', { dest: dName, filter: catLabel });
          } else {
            filteredPlaces = destPlaces;
            introText = t('roami.attractionsFilterEmpty', { dest: dName, filter: catLabel });
          }
        }
        const cards = filteredPlaces.slice(0, 6).map((p) => buildAttractionCard(p, dest, { isTelugu }));
        return {
          text: introText,
          placeCards: cards,
          actions: activeTrip && activeTrip.toCity === dest.id ? [makePageAction('places')] : [],
          suggestions: isTelugu
            ? [`${dName} ఆహారం`, `${dName} హోటళ్లు`, `${dName} వాతావరణం`, `${dName} ఫోటోలు`]
            : [`Food in ${dest.nameEn}`, `Hotels in ${dest.nameEn}`, `Weather in ${dest.nameEn}`, `${dest.nameEn} photos`],
          lastPlace: toLastPlaceMemory(dest, null, null, dName)
        };
      }
    }

    // Requirements 1 & 2: General or filtered destination cards (4 to 6 cards from project data)
    const originId = activeTrip?.fromCity || ORIGINS[0].id;
    let pool = DESTINATIONS.map((d) => ({
      dest: d,
      estimatedCost: estimateMinTripCost(d, originId)
    }));

    const filterLabels = [];
    if (regionFilter) {
      if (regionFilter.type === 'region') {
        pool = pool.filter((item) => item.dest.region === regionFilter.value);
      } else {
        pool = pool.filter((item) => (item.dest.stateEn || '').toLowerCase().includes(regionFilter.value));
      }
      filterLabels.push(isTelugu ? regionFilter.labelTe : regionFilter.labelEn);
    }
    if (catFilter) {
      pool = pool.filter((item) => matchesDestinationCategory(item.dest, catFilter));
      filterLabels.push(isTelugu ? catFilter.labelTe : catFilter.labelEn);
    }
    if (monthFilter) {
      pool = pool.filter((item) => isMonthInSeason(getDestinationBestTimeEn(item.dest), monthFilter.idx));
      filterLabels.push(isTelugu ? `${monthFilter.te}‌లో` : `in ${monthFilter.en}`);
    }
    if (maxPrice) {
      pool = pool
        .filter((item) => Number.isFinite(item.estimatedCost) && item.estimatedCost <= maxPrice)
        .sort((a, b) => a.estimatedCost - b.estimatedCost);
      filterLabels.push(isTelugu ? `${formatINR(maxPrice)} లోపు` : `under ${formatINR(maxPrice)}`);
    }

    // Lightly personalise order using activeTrip interests (never block!)
    if (activeTrip && Array.isArray(activeTrip.interests) && activeTrip.interests.length > 0 && !maxPrice) {
      const tripInterests = new Set(activeTrip.interests);
      pool.sort((a, b) => {
        const scoreA = (a.dest.highlights || []).filter((h) => tripInterests.has(h)).length;
        const scoreB = (b.dest.highlights || []).filter((h) => tripInterests.has(h)).length;
        return scoreB - scoreA;
      });
    }

    let introText = '';
    if (pool.length === 0) {
      const filterDesc = filterLabels.join(', ');
      introText = t('roami.destCardsEmpty', { filters: filterDesc });
      const fallbackIds = ['goa', 'kerala', 'jaipur', 'manali', 'ooty', 'varanasi'];
      pool = fallbackIds
        .map((id) => DESTINATIONS.find((d) => d.id === id))
        .filter(Boolean)
        .map((d) => ({ dest: d, estimatedCost: estimateMinTripCost(d, originId) }));
    } else if (filterLabels.length > 0) {
      introText = t('roami.destCardsFilteredIntro', { filters: filterLabels.join(', ') });
    } else {
      introText = t('roami.destCardsIntro');
    }

    // Curated default order when unfiltered so cards are diverse (beaches, hills, heritage, backwaters, temples, international)
    if (filterLabels.length === 0 && !(activeTrip?.interests?.length)) {
      const curatedIds = ['goa', 'kerala', 'manali', 'jaipur', 'varanasi', 'bali'];
      const curated = curatedIds
        .map((id) => pool.find((item) => item.dest.id === id))
        .filter(Boolean);
      const rest = pool.filter((item) => !curatedIds.includes(item.dest.id));
      pool = [...curated, ...rest];
    }

    const picked = pool.slice(0, 6);
    const cards = picked.map((item) =>
      buildDestinationCard(item.dest, {
        isTelugu,
        estimatedCost: item.estimatedCost,
        showBudgetBadge: Boolean(maxPrice)
      })
    );

    return {
      text: introText,
      placeCards: cards,
      actions: [],
      suggestions: isTelugu
        ? ['బీచ్ ప్రదేశాలు', 'హిల్ స్టేషన్లు', 'ఆలయాలు', '20000 లోపు ప్రదేశాలు']
        : ['Beach places', 'Hill stations', 'Temples', 'Places under 20000', 'Places in December'],
      lastPlace: nextLastPlace
    };
  }

  // 3. Reduce Budget ("Reduce my budget by 20%")
  if (
    pct ||
    /(?:reduce|cut|lower|save|shrink|trim).{0,20}budget|బడ్జెట్.{0,12}(?:తగ్గించ|ఆదా)/i.test(lower)
  ) {
    if (!activeTrip) {
      return {
        text: t('roami.tripRequiredAction'),
        actions: [makePageAction('home')],
        suggestions: isTelugu
          ? ['20000 లోపు ప్రదేశాలు', 'బీచ్ ప్రదేశాలు', 'గోవా హోటళ్లు']
          : ['Places under 20000', 'Beach places', 'Hotels in Goa']
      };
    }
    const targetPct = pct || 20;
    const summary = calculateTripBudget(activeTrip);
    const saveAmount = Math.round((summary.totalCost * targetPct) / 100);
    const newTarget = Math.max(0, summary.totalCost - saveAmount);
    const tips = getBudgetSavingTips(activeTrip, summary);
    const lines = [
      t('roami.budgetReduceHeader', {
        dest: destName,
        pct: targetPct,
        save: formatINR(saveAmount)
      })
    ];
    const actions = [makePageAction('budget')];

    if (tips.length > 0) {
      tips.forEach((tip) => {
        const tipText = t(`budget.tip_${tip.key}`, {
          ...tip.params,
          amount: formatINR(tip.savings)
        });
        lines.push(t('roami.budgetReduceTip', { tip: tipText }));
      });
      lines.push(t('roami.budgetReduceDone', { newTarget: formatINR(newTarget) }));

      // Offer direct cheapest flight selection if available
      const sortedFlights = [...(activeTrip.flights || [])].sort((a, b) => a.pricePerPerson - b.pricePerPerson);
      if (sortedFlights[0] && sortedFlights[0].id !== activeTrip.selectedFlightId) {
        actions.unshift({
          type: 'select_flight',
          label: `${t('roami.actionSelectFlight')}: ${sortedFlights[0].airline} (${formatINR(sortedFlights[0].pricePerPerson)})`,
          payload: { flightId: sortedFlights[0].id }
        });
      }
    } else {
      lines.push(t('roami.budgetReduceNone'));
    }

    return { text: lines.join('\n'), actions, suggestions: buildSuggestions(activeTrip) };
  }

  // 4. Budget Check ("Is my budget enough?")
  if (/(?:budget|cost|total|spend|afford|expensive|cheap enough|money|బడ్జెట్|ఖర్చు|డబ్బు)/i.test(lower) && !/hotel|flight|హోటల్|విమానం/i.test(lower)) {
    if (!activeTrip) {
      return {
        text: t('roami.tripRequiredAction'),
        actions: [makePageAction('home')],
        suggestions: isTelugu
          ? ['20000 లోపు ప్రదేశాలు', 'ఉత్తమ ప్రదేశాలు', 'గోవా హోటళ్లు']
          : ['Places under 20000', 'Best places', 'Hotels in Goa']
      };
    }
    const b = calculateTripBudget(activeTrip);
    const diff = formatINR(Math.abs(b.remaining));
    const statusLine = b.isOverBudget
      ? t('roami.budgetOver', { name, dest: destName, diff, total: formatINR(b.totalCost), target: formatINR(b.targetBudget) })
      : t('roami.budgetWithin', { name, dest: destName, diff, total: formatINR(b.totalCost), target: formatINR(b.targetBudget) });

    const breakdown = t('roami.budgetBreakdown', {
      flights: formatINR(b.flightsCost),
      hotel: formatINR(b.hotelCost),
      food: formatINR(b.foodCost),
      transport: formatINR(b.transportCost),
      activities: formatINR(b.activitiesCost),
      misc: formatINR(b.miscCost)
    });

    return {
      text: `${statusLine}\n${breakdown}`,
      actions: [makePageAction('budget')],
      suggestions: [t('roami.chipReduceBudget'), t('roami.chipCheapestFlight'), t('roami.chipPoolHotels')]
    };
  }

  // 5. Add Place to Itinerary Action ("add Baga Beach to Day 2")
  if (/(?:add|include|put|జోడించ|చేర్చ)/i.test(lower) && /(?:itinerary|plan|day|రోజు|ప్రణాళిక)/i.test(lower)) {
    if (!activeTrip) {
      return {
        text: t('roami.tripRequiredAction'),
        actions: [makePageAction('home')],
        suggestions: isTelugu ? ['ఉత్తమ ప్రదేశాలు', 'కేరళ ప్రదేశాలు'] : ['Best places', 'Best places in Kerala']
      };
    }
    const matched = findMatchingPlace(lower, activeTrip.toCity);
    if (!matched) {
      return {
        text: t('roami.placeNotFound'),
        actions: [makePageAction('places')],
        suggestions: buildSuggestions(activeTrip)
      };
    }
    const targetDay = Math.min(
      Math.max(activeTrip.daysCount || 1, Array.isArray(activeTrip.itinerary) ? activeTrip.itinerary.length : 5),
      Math.max(1, dayNum || 1)
    );
    const placeName = pickLocalized(matched);
    const slotKey = (matched.bestTime || 'afternoon').toLowerCase();
    const validSlot = ['morning', 'afternoon', 'evening', 'night'].includes(slotKey) ? slotKey : 'afternoon';

    const already = (Array.isArray(activeTrip.itinerary) ? activeTrip.itinerary : []).some((d) =>
      Object.values(d?.slots || {}).some((arr) => Array.isArray(arr) && arr.some((item) => item.placeId === matched.id))
    );
    if (already) {
      return {
        text: t('roami.placeAlreadyInPlan', { place: placeName }),
        actions: [makePageAction('itinerary')],
        suggestions: buildSuggestions(activeTrip)
      };
    }

    return {
      text: t('roami.placeAddedConfirm', { place: placeName, day: targetDay, slot: t(`roami.slots.${validSlot}`) }),
      actions: [
        {
          type: 'add_place',
          label: t('roami.actionAddPlace'),
          payload: { place: matched, day: targetDay, slot: validSlot },
          autoExecute: true
        },
        makePageAction('itinerary')
      ],
      suggestions: buildSuggestions(activeTrip)
    };
  }

  // 6. Itinerary Query ("What should I do on Day 2?")
  if (dayNum || /(?:itinerary|schedule|plan for|day \d|activities|రోజు \d|ప్రణాళిక|షెడ్యూల్)/i.test(lower)) {
    if (!activeTrip || !activeTrip.itinerary?.length) {
      return {
        text: t('roami.tripRequiredAction'),
        actions: [makePageAction('home')],
        suggestions: isTelugu ? ['ఉత్తమ ప్రదేశాలు', 'కేరళ ప్రదేశాలు'] : ['Best places', 'Best places in Kerala']
      };
    }
    const days = activeTrip.itinerary;
    if (dayNum) {
      const dayObj = days.find((d) => Number(d.dayNumber) === dayNum) || days[dayNum - 1];
      if (!dayObj) {
        return {
          text: t('roami.itineraryDayEmpty', { day: dayNum, total: days.length }),
          actions: [makePageAction('itinerary')],
          suggestions: buildSuggestions(activeTrip)
        };
      }
      const lines = [t('roami.itineraryDayHeader', { day: dayObj.dayNumber || dayNum, date: formatDate(dayObj.date), dest: destName })];
      ['morning', 'afternoon', 'evening', 'night'].forEach((slotKey) => {
        const items = dayObj.slots?.[slotKey] || [];
        if (items.length > 0) {
          const names = items.map((it) => (isTelugu ? it.titleTe || it.titleEn : it.titleEn)).join(', ');
          lines.push(t('roami.itinerarySlotLine', { slot: t(`roami.slots.${slotKey}`), items: names }));
        }
      });
      return {
        text: lines.join('\n'),
        actions: [makePageAction('itinerary')],
        suggestions: [t('roami.chipBudgetCheck'), t('roami.chipFood'), t('roami.chipPacking')]
      };
    }

    const totalActs = days.reduce(
      (sum, d) => sum + Object.values(d.slots || {}).reduce((s, arr) => s + arr.length, 0),
      0
    );
    return {
      text: t('roami.itinerarySummary', { days: days.length, dest: destName, count: totalActs }),
      actions: [makePageAction('itinerary')],
      suggestions: [t('roami.chipDay2'), t('roami.chipBudgetCheck'), t('roami.chipFood')]
    };
  }

  // 7. Hotels Query ("Which hotel has a pool under 5000?")
  if (/(?:hotel|stay|resort|room|accommodation|pool|spa|gym|wifi|హోటల్|హోటళ్లు|బస|రిసార్ట్|పూల్)/i.test(lower)) {
    if (externalFollowUp && followUpRef) {
      return makeExternalMissingReply(t('roami.topicHotels'));
    }
    const dest = targetDest;
    if (!dest) {
      return {
        text: t('roami.askDestHotels'),
        actions: [],
        suggestions: isTelugu
          ? ['గోవా హోటళ్లు', 'కేరళ హోటళ్లు', 'జైపూర్ హోటళ్లు', 'మనాలి హోటళ్లు']
          : ['Hotels in Goa', 'Hotels in Kerala', 'Hotels in Jaipur', 'Hotels in Manali']
      };
    }
    const isCurrentTripDest = activeTrip && activeTrip.toCity === dest.id;
    const allHotels = isCurrentTripDest && activeTrip.hotels?.length
      ? activeTrip.hotels
      : (HOTELS_BY_DESTINATION[dest.id] || []);

    let filtered = [...allHotels];
    const filterParts = [];
    if (facility) {
      filtered = filtered.filter((h) => (h.facilities || []).includes(facility));
      filterParts.push(t('roami.filterLabels.withFacility', { facility }));
    }
    if (maxPrice) {
      filtered = filtered.filter((h) => h.pricePerNight <= maxPrice);
      filterParts.push(t('roami.filterLabels.underPrice', { price: formatINR(maxPrice) }));
    }
    if (minStars > 0) {
      filtered = filtered.filter((h) => h.starRating >= minStars);
      filterParts.push(t('roami.filterLabels.minStars', { stars: minStars }));
    }
    filtered.sort((a, b) => a.pricePerNight - b.pricePerNight);

    const filterText = filterParts.join('');
    if (filtered.length === 0) {
      return {
        text: t('roami.noMatchesHotels', { filters: filterText || '-', dest: destName }),
        actions: isCurrentTripDest ? [makePageAction('hotels')] : [makePageAction('home')],
        suggestions: [t('roami.chipBudgetCheck'), t('roami.chipCheapestFlight')]
      };
    }

    const lines = [t('roami.hotelsHeader', { count: filtered.length, dest: destName, filters: filterText })];
    filtered.slice(0, 4).forEach((h) => {
      lines.push(
        t('roami.hotelLine', {
          name: h.name,
          stars: h.starRating,
          score: h.reviewScore,
          price: formatINR(h.pricePerNight),
          location: h.location
        })
      );
    });

    const actions = [];
    if (isCurrentTripDest && (facility || maxPrice || minStars > 0)) {
      actions.push({
        type: 'filter_hotels',
        label: t('roami.actionFilterHotels'),
        payload: {
          hotelFacility: facility || 'all',
          hotelMaxPrice: maxPrice ? String(maxPrice) : '',
          hotelMinStars: minStars > 0 ? String(minStars) : '0',
          hotelSort: 'cheapest'
        }
      });
    }
    if (isCurrentTripDest) actions.push(makePageAction('hotels'));

    return {
      text: lines.join('\n'),
      actions,
      suggestions: [t('roami.chipBudgetCheck'), t('roami.chipCheapestFlight'), t('roami.chipDay2')]
    };
  }

  // 8. Flights Query ("Cheapest flight to Dubai?", "Select cheapest flight")
  if (/(?:flight|fly|airline|airfare|ticket|non-stop|nonstop|direct|cheapest|fastest|విమానం|విమానాలు|ఫ్లైట్|టికెట్|చౌకైన)/i.test(lower)) {
    const dest = targetDest;
    const origin = extractOrigin(lower) || (activeTrip?.fromCity ? ORIGINS.find((o) => o.id === activeTrip.fromCity) : ORIGINS[0]);
    if (!dest) {
      return {
        text: t('roami.askDestFlights'),
        actions: [],
        suggestions: isTelugu
          ? ['దుబాయ్‌కు చౌకైన విమానం', 'గోవా విమానాలు', 'బాలి విమానాలు']
          : ['Cheapest flight to Dubai', 'Flights to Goa', 'Flights to Bali']
      };
    }
    const isCurrentTripRoute = activeTrip && activeTrip.toCity === dest.id && (!extractOrigin(lower) || activeTrip.fromCity === origin.id);
    const flights = isCurrentTripRoute && activeTrip.flights?.length
      ? [...activeTrip.flights]
      : getFlightsForRoute(origin.id, dest.id);

    const wantCheapest = /cheap|lowest|budget|low|చౌక/i.test(lower);
    const wantFastest = /fast|quick|short|వేగ/i.test(lower);
    const wantDirect = /direct|non-stop|nonstop|నేరుగా/i.test(lower);
    const wantSelect = /select|pick|choose|switch|book|ఎంచుకో|మార్చ/i.test(lower);

    let list = [...flights];
    if (wantDirect) list = list.filter((f) => f.stops === 0);
    if (wantFastest) list.sort((a, b) => a.durationMinutes - b.durationMinutes);
    else list.sort((a, b) => a.pricePerPerson - b.pricePerPerson);

    const top = list.slice(0, 3);
    const fromName = pickLocalized(origin);
    const headerKey = wantCheapest
      ? 'roami.flightCheapestHeader'
      : wantFastest
      ? 'roami.flightFastestHeader'
      : wantDirect
      ? 'roami.flightDirectHeader'
      : 'roami.flightsHeader';

    const lines = [t(headerKey, { from: fromName, to: destName })];
    top.forEach((f) => {
      const stopsLabel = f.stops === 0
        ? t('roami.flightNonStop')
        : t('roami.flightOneStop', { city: f.stopCity || '-' });
      lines.push(
        t('roami.flightLine', {
          airline: f.airline,
          num: f.flightNumber,
          dep: f.departureTime,
          arr: f.arrivalTime,
          dur: formatDuration(f.durationMinutes),
          stops: stopsLabel,
          price: formatINR(f.pricePerPerson)
        })
      );
    });

    const actions = [];
    if (isCurrentTripRoute && top[0]) {
      const curFlight = activeTrip.flights.find((f) => f.id === activeTrip.selectedFlightId);
      if (curFlight) {
        lines.push(t('roami.flightSelectedNote', {
          airline: curFlight.airline,
          num: curFlight.flightNumber,
          price: formatINR(curFlight.pricePerPerson)
        }));
      }
      if (top[0].id !== activeTrip.selectedFlightId) {
        actions.push({
          type: 'select_flight',
          label: `${t('roami.actionSelectFlight')}: ${top[0].airline} (${formatINR(top[0].pricePerPerson)})`,
          payload: { flightId: top[0].id },
          autoExecute: wantSelect
        });
      }
      actions.push(makePageAction('flights'));
    }

    return {
      text: lines.join('\n'),
      actions,
      suggestions: [t('roami.chipPoolHotels'), t('roami.chipBudgetCheck'), t('roami.chipVisa')]
    };
  }

  // 9. Best time to visit
  if (/(?:best time|when to visit|season|good time|month to visit|మంచి సమయం|ఎప్పుడు వెళ్లాలి)/i.test(lower)) {
    if (externalFollowUp) return makeExternalMissingReply(t('roami.topicBestTime'));
    const dest = targetDest;
    if (!dest) {
      return {
        text: t('roami.askDestBestTime'),
        actions: [],
        suggestions: isTelugu
          ? ['బాలి వెళ్లడానికి మంచి సమయం', 'గోవా వెళ్లడానికి మంచి సమయం', 'డిసెంబర్‌లో ప్రదేశాలు']
          : ['Best time to visit Bali', 'Best time to visit Goa', 'Places in December']
      };
    }
    const g = DEST_GUIDE[dest.id];
    const details = DESTINATION_DETAILS[dest.id];
    const season = isTelugu
      ? dest.bestTimeToVisitTe || g?.seasonTe || details?.bestTime || ''
      : dest.bestTimeToVisitEn || g?.seasonEn || details?.bestTime || '';
    if (!season) {
      return {
        text: t('roami.noLocalDetail', { dest: destName, topic: t('roami.topicBestTime') }),
        actions: [],
        suggestions: [t('roami.chipPlaces'), t('roami.chipPacking')],
        lastPlace: toLastPlaceMemory(dest)
      };
    }
    const tip = isTelugu ? g?.tipTe || '' : g?.tipEn || '';
    return {
      text: t('roami.bestTimeReply', { dest: destName, season, tip }).trim(),
      actions: activeTrip ? [makePageAction('home')] : [],
      suggestions: [t('roami.chipWeather'), t('roami.chipVisa'), t('roami.chipPacking')],
      lastPlace: toLastPlaceMemory(dest)
    };
  }

  // 10. Weather
  if (/(?:weather|climate|rain|cold|hot|temperature|వాతావరణం|చలి|వేడి|వర్షం)/i.test(lower)) {
    if (externalFollowUp) return makeExternalMissingReply(t('roami.topicWeather'));
    const dest = targetDest;
    if (!dest) {
      return {
        text: t('roami.askDestWeather'),
        actions: [],
        suggestions: isTelugu
          ? ['గోవా వాతావరణం', 'మనాలి వాతావరణం', 'కేరళ వాతావరణం', 'దుబాయ్ వాతావరణం']
          : ['Weather in Goa', 'Weather in Manali', 'Weather in Kerala', 'Weather in Dubai']
      };
    }
    const g = DEST_GUIDE[dest.id];
    const weather = isTelugu ? g?.weatherTe || '' : g?.weatherEn || '';
    const season = isTelugu
      ? dest.bestTimeToVisitTe || g?.seasonTe || DESTINATION_DETAILS[dest.id]?.bestTime || ''
      : dest.bestTimeToVisitEn || g?.seasonEn || DESTINATION_DETAILS[dest.id]?.bestTime || '';
    if (!weather && !season) {
      return {
        text: t('roami.noLocalDetail', { dest: destName, topic: t('roami.topicWeather') }),
        actions: [],
        suggestions: [t('roami.chipPacking'), t('roami.chipBestTimeBali')],
        lastPlace: toLastPlaceMemory(dest)
      };
    }
    return {
      text: t('roami.weatherReply', { dest: destName, weather: weather || season, season: season || '-' }),
      actions: [],
      suggestions: [t('roami.chipPacking'), t('roami.chipBestTimeBali')],
      lastPlace: toLastPlaceMemory(dest)
    };
  }

  // 11. Visa & Documents
  if (/(?:visa|passport|document|id proof|aadhaar|immigration|వీసా|పాస్‌పోర్ట్|పత్రాలు|ఐడీ)/i.test(lower)) {
    if (externalFollowUp) return makeExternalMissingReply(t('roami.topicVisa'));
    const dest = targetDest;
    if (!dest) {
      return {
        text: t('roami.askDestVisa'),
        actions: [],
        suggestions: isTelugu
          ? ['దుబాయ్ వీసా', 'బాలి వీసా', 'సింగపూర్ వీసా']
          : ['Visa for Dubai', 'Visa for Bali', 'Visa for Singapore']
      };
    }
    if (dest.region === 'international') {
      const note = pickLocalized(dest, 'visaNoteEn', 'visaNoteTe');
      return {
        text: t('roami.visaIntlReply', { dest: destName, note, currency: dest.currency || '' }),
        actions: [],
        suggestions: [t('roami.chipPacking'), t('roami.chipCheapestFlight')],
        lastPlace: toLastPlaceMemory(dest)
      };
    }
    return {
      text: t('roami.visaDomesticReply', { dest: destName }),
      actions: [],
      suggestions: [t('roami.chipPacking'), t('roami.chipFood')],
      lastPlace: toLastPlaceMemory(dest)
    };
  }

  // 12. Packing / Tips
  if (/(?:pack|packing|luggage|what to carry|bring|bag|clothes|tip|tips|advice|ప్యాకింగ్|బట్టలు|తీసుకెళ్లాలి|చిట్కాలు|సూచనలు)/i.test(lower)) {
    if (externalFollowUp) return makeExternalMissingReply(t('roami.topicTips'));
    const dest = targetDest;
    if (!dest) {
      return {
        text: t('roami.askDestPacking'),
        actions: [],
        suggestions: isTelugu
          ? ['మనాలి ప్యాకింగ్', 'గోవా ప్యాకింగ్', 'కేరళ ప్యాకింగ్']
          : ['Packing for Manali', 'Packing for Goa', 'Packing for Kerala']
      };
    }
    const g = DEST_GUIDE[dest.id];
    const items = isTelugu ? g?.packTe : g?.packEn;
    const tipLine = isTelugu ? g?.tipTe : g?.tipEn;
    if ((!items || items.length === 0) && !tipLine) {
      return {
        text: t('roami.noLocalDetail', { dest: destName, topic: t('roami.topicTips') }),
        actions: [],
        suggestions: [t('roami.chipWeather'), t('roami.chipVisa')],
        lastPlace: toLastPlaceMemory(dest)
      };
    }
    const lines = [t('roami.packingHeader', { dest: destName })];
    if (tipLine) lines.push(`• ${tipLine}`);
    (items || []).forEach((i) => lines.push(`• ${i}`));
    return {
      text: lines.join('\n'),
      actions: [],
      suggestions: [t('roami.chipWeather'), t('roami.chipVisa')],
      lastPlace: toLastPlaceMemory(dest)
    };
  }

  // 13. Food (food only + photos where available)
  if (/(?:food|eat|dish|dishes|cuisine|restaurant|dining|street food|ఆహారం|వంటకాలు|భోజనం|రుచులు)/i.test(lower)) {
    if (externalFollowUp) return makeExternalMissingReply(t('roami.topicFood'));
    const dest = targetDest;
    if (!dest) {
      return {
        text: t('roami.askDestFood'),
        actions: [],
        suggestions: isTelugu
          ? ['హైదరాబాద్ ఆహారం', 'కేరళ ఆహారం', 'గోవా ఆహారం', 'జైపూర్ ఆహారం']
          : ['Food in Hyderabad', 'Food in Kerala', 'Food in Goa', 'Food in Jaipur']
      };
    }
    const g = DEST_GUIDE[dest.id];
    const items = isTelugu ? g?.foodTe : g?.foodEn;
    if (!items || items.length === 0) {
      return {
        text: t('roami.noLocalDetail', { dest: destName, topic: t('roami.topicFood') }),
        actions: [],
        suggestions: isTelugu
          ? ['హైదరాబాద్ ఆహారం', 'గోవా ఆహారం', 'కేరళ ఆహారం']
          : ['Food in Hyderabad', 'Food in Goa', 'Food in Kerala'],
        lastPlace: toLastPlaceMemory(dest)
      };
    }
    const foodPhotos = collectFoodPhotos(dest, g?.foodEn || items);
    const primaryDish = (g?.foodEn && g.foodEn[0]) || '';
    const reply = {
      text: [t('roami.foodHeader', { dest: destName }), ...items.map((i) => `• ${i}`)].join('\n'),
      actions: [],
      suggestions: isTelugu
        ? [`${destName} ప్రదేశాలు`, `${destName} హోటళ్లు`, `${destName} వాతావరణం`]
        : [`Best places in ${dest.nameEn}`, `Hotels in ${dest.nameEn}`, `Weather in ${dest.nameEn}`],
      lastPlace: toLastPlaceMemory(dest)
    };
    if (foodPhotos.length > 0) {
      reply.gallery = {
        title: `${destName} food`,
        photos: foodPhotos.slice(0, 4),
        fallbackPhotos: [],
        sourceUrl: '',
        sourceLabel: ''
      };
    }
    if (foodPhotos.length < 3 && primaryDish) {
      reply.gallery = reply.gallery || {
        title: `${destName} food`,
        photos: [],
        fallbackPhotos: [],
        sourceUrl: '',
        sourceLabel: ''
      };
      reply.needsGalleryTopUp = true;
      reply.galleryQuery = primaryDish;
      reply.galleryTitle = `${destName} food`;
      reply.galleryLocalPhotos = foodPhotos;
      reply.suppressEmptyGalleryText = true;
    }
    return reply;
  }

  // 14. Places fallback (show attraction cards for dest, or 6 destination cards if no dest)
  if (/(?:place|places|attractions|sightseeing|see|beach|temple|fort|ప్రదేశాలు|చూడాల్సిన|ఆలయం|బీచ్)/i.test(lower) && !/tell me about|about\s+|guide/i.test(lower)) {
    if (externalFollowUp) return makeExternalMissingReply(t('roami.topicPlaces'));
    const dest = targetDest;
    if (!dest) {
      const curatedIds = ['goa', 'kerala', 'manali', 'jaipur', 'varanasi', 'bali'];
      const cards = curatedIds
        .map((id) => DESTINATIONS.find((d) => d.id === id))
        .filter(Boolean)
        .map((d) => buildDestinationCard(d, { isTelugu }));
      return {
        text: t('roami.destCardsIntro'),
        placeCards: cards,
        actions: [],
        suggestions: isTelugu
          ? ['బీచ్ ప్రదేశాలు', 'హిల్ స్టేషన్లు', 'ఆలయాలు', '20000 లోపు ప్రదేశాలు']
          : ['Beach places', 'Hill stations', 'Temples', 'Places under 20000', 'Places in December']
      };
    }
    const places = PLACES_DATA.filter((p) => p.destinationId === dest.id).slice(0, 6);
    if (places.length === 0) {
      return {
        text: t('roami.noLocalDetail', { dest: destName, topic: t('roami.topicPlaces') }),
        actions: [],
        suggestions: buildSuggestions(activeTrip),
        lastPlace: toLastPlaceMemory(dest)
      };
    }
    const cards = places.map((p) => buildAttractionCard(p, dest, { isTelugu }));
    return {
      text: t('roami.attractionsIntro', { dest: destName }),
      placeCards: cards,
      actions: activeTrip && activeTrip.toCity === dest.id ? [makePageAction('places')] : [],
      suggestions: isTelugu
        ? [`${destName} ఆహారం`, `${destName} హోటళ్లు`, `${destName} వాతావరణం`]
        : [`Food in ${dest.nameEn}`, `Hotels in ${dest.nameEn}`, `Weather in ${dest.nameEn}`],
      lastPlace: toLastPlaceMemory(dest)
    };
  }

  // 14b. Place / Destination Guide Card (local match)
  const placeQuery = extractPlaceQuery(msg, lower);
  if (mentionedPlace || mentionedDest) {
    const dest = mentionedDest || DESTINATIONS.find((d) => d.id === mentionedPlace.destinationId);
    const guideCard = buildLocalGuideCard(dest, mentionedPlace, msg);
    const isMunnar = dest?.id === 'kerala' && /munnar|మున్నార్/i.test(lower);
    const displayLabel = mentionedPlace
      ? pickLocalized(mentionedPlace)
      : isMunnar
      ? (isTelugu ? 'మున్నార్' : 'Munnar')
      : pickLocalized(dest);
    return {
      text: t('roami.guideIntro', { place: displayLabel }),
      guideCard,
      actions: [],
      suggestions: [
        t('roami.chipFoodThere'),
        t('roami.chipBestTimeThere'),
        t('roami.chipTipsThere')
      ],
      needsPhotoFallback: !guideCard.photoUrl,
      photoFallbackQuery: mentionedPlace?.wikiTitle || mentionedPlace?.nameEn || (isMunnar ? 'Munnar' : dest?.wikiTitle || dest?.nameEn || msg),
      photoFallbackWikiTitle: mentionedPlace?.wikiTitle || (isMunnar ? 'Munnar' : dest?.wikiTitle || ''),
      photoFallbackPlaceName: mentionedPlace?.nameEn || (isMunnar ? 'Munnar' : dest?.nameEn || msg),
      photoFallbackCityName: mentionedPlace ? (dest?.nameEn || mentionedPlace.destinationId || '') : (dest?.stateEn || ''),
      lastPlace: toLastPlaceMemory(dest, mentionedPlace, null, displayLabel)
    };
  }

  // 14c. Unknown place/destination candidate — signal async Wikipedia lookup in getRoamiReply
  if (placeQuery) {
    return {
      text: '',
      actions: [],
      suggestions: buildSuggestions(activeTrip),
      needsWikiLookup: true,
      wikiQuery: placeQuery,
      lastPlace: nextLastPlace
    };
  }

  // 15. Unknown message — ask what they mean (never send arbitrary text to Wikipedia)
  const sampleSuggestions = activeTrip
    ? buildSuggestions(activeTrip)
    : (isTelugu
        ? ['మున్నార్ గైడ్', 'గోవా ఫోటోలు', 'దుబాయ్‌కు చౌకైన విమానం?', 'బడ్జెట్ 20% తగ్గించు']
        : ['Munnar guide', 'Goa photos', 'Cheapest flight to Dubai?', 'Best time to visit Bali?']);
  return {
    text: isTelugu
      ? 'మీరు ఏం అడుగుతున్నారో నాకు పూర్తిగా అర్థం కాలేదు. దయచేసి ఏ ప్రదేశం లేదా ప్రయాణ విషయం గురించి సహాయం కావాలో చెప్పండి — ఉదాహరణకు "మున్నార్ గైడ్", "గోవా ఫోటోలు", "5000 లోపు పూల్ ఉన్న హోటళ్లు" లేదా "దుబాయ్‌కు చౌకైన విమానం?".'
      : "I'm not sure what you meant. Could you tell me which place or travel topic you'd like help with? For example: \"Munnar guide\", \"Goa photos\", \"Hotels with pool under 5000\", or \"Cheapest flight to Dubai?\".",
    actions: activeTrip ? [makePageAction('budget'), makePageAction('itinerary')] : [makePageAction('home')],
    suggestions: sampleSuggestions,
    lastPlace: nextLastPlace
  };
}

/**
 * Main entry point for Roami replies.
 * Works 100% without any API key using RoamMind's own data files plus Wikipedia /
 * Wikimedia Commons (no key required) for photos or clearly place-related queries.
 */
export async function getRoamiReply(message, { user, activeTrip, history = [], lastPlace = null }) {
  const local = runLocalEngine(message, { user, activeTrip, lastPlace });
  const lang = getLang();
  const isTelugu = lang === 'te';

  // Fetch exact place photos from Wikipedia / Wikimedia Commons (no filler/padding)
  if (local.needsGalleryTopUp && local.gallery && (local.galleryQuery || local.galleryWikiTitle)) {
    const wikiPhotos = await fetchWikimediaPhotos(local.galleryQuery, lang, 8, {
      wikiTitle: local.galleryWikiTitle || local.galleryQuery,
      placeName: local.galleryPlaceName || local.galleryQuery,
      cityName: local.galleryCityName || ''
    });
    const items = Array.isArray(wikiPhotos.photos) ? wikiPhotos.photos : [];

    if (items.length > 0) {
      local.gallery.photos = items.slice(0, 4).map((p) => p.url);
      local.gallery.photoItems = items.slice(0, 4);
      local.gallery.fallbackPhotos = [];
      if (wikiPhotos.sourceUrl) {
        local.gallery.sourceUrl = wikiPhotos.sourceUrl;
        local.gallery.sourceLabel = wikiPhotos.sourceLabel || t('roami.sourceWikipedia');
      }
      if (!local.lastPlace && wikiPhotos.wiki) {
        local.lastPlace = toLastPlaceMemory(null, null, wikiPhotos.wiki, wikiPhotos.wiki.title);
      } else if (local.lastPlace && wikiPhotos.sourceUrl && !local.lastPlace.wikiUrl) {
        local.lastPlace.wikiUrl = wikiPhotos.sourceUrl;
      }
    } else {
      delete local.gallery;
      if (!local.suppressEmptyGalleryText) {
        local.text = isTelugu
          ? `"${local.galleryTitle || local.galleryQuery}" కోసం ఫోటోలు దొరకలేదు. వేరే ప్రదేశం పేరు చెప్పి ప్రయత్నించండి!`
          : `No photo available for "${local.galleryTitle || local.galleryQuery}".`;
        local.suggestions = isTelugu
          ? ['గోవా ఫోటోలు', 'మున్నార్ ఫోటోలు', 'జైపూర్ ఫోటోలు']
          : ['Goa photos', 'Munnar images', 'Jaipur photos'];
      }
    }

    delete local.suppressEmptyGalleryText;
    delete local.needsGalleryTopUp;
    delete local.galleryQuery;
    delete local.galleryWikiTitle;
    delete local.galleryPlaceName;
    delete local.galleryCityName;
    delete local.galleryTitle;
    delete local.galleryLocalPhotos;
    return local;
  }

  delete local.suppressEmptyGalleryText;
  delete local.needsGalleryTopUp;
  delete local.galleryQuery;
  delete local.galleryWikiTitle;
  delete local.galleryPlaceName;
  delete local.galleryCityName;
  delete local.galleryTitle;
  delete local.galleryLocalPhotos;

  // If local destination/place has a guide card but no photo, try Wikipedia / Wikimedia Commons for a photo
  if (local.needsPhotoFallback && local.guideCard && (local.photoFallbackQuery || local.photoFallbackWikiTitle)) {
    const wikiPhotos = await fetchWikimediaPhotos(local.photoFallbackQuery, lang, 4, {
      wikiTitle: local.photoFallbackWikiTitle || local.photoFallbackQuery,
      placeName: local.photoFallbackPlaceName || local.photoFallbackQuery,
      cityName: local.photoFallbackCityName || ''
    });
    if (wikiPhotos.urls.length > 0) {
      const firstPhotoItem = Array.isArray(wikiPhotos.photos) ? wikiPhotos.photos[0] : null;
      local.guideCard.photoUrl = wikiPhotos.urls[0];
      local.guideCard.photoCredit = firstPhotoItem?.credit || '';
      local.guideCard.photoLicense = firstPhotoItem?.license || '';
      local.guideCard.photoSourceUrl = sanitizeHttpUrl(firstPhotoItem?.sourceUrl || '');
      local.guideCard.photoSourceLabel = firstPhotoItem?.sourceLabel || '';
      local.guideCard.fallbackPhotos = wikiPhotos.urls.slice(1);
      local.guideCard.sourceUrl = sanitizeHttpUrl(firstPhotoItem?.sourceUrl || wikiPhotos.sourceUrl || '');
      local.guideCard.sourceLabel = local.guideCard.sourceUrl ? (firstPhotoItem?.sourceLabel || wikiPhotos.sourceLabel || t('roami.sourceWikipedia')) : '';
      if (local.lastPlace) {
        local.lastPlace.wikiUrl = local.guideCard.sourceUrl;
      }
    }
    delete local.needsPhotoFallback;
    delete local.photoFallbackQuery;
    delete local.photoFallbackWikiTitle;
    delete local.photoFallbackPlaceName;
    delete local.photoFallbackCityName;
    return local;
  }

  // If the query is clearly about a place not in project data, fetch from Wikipedia (no API key)
  if (local.needsWikiLookup && local.wikiQuery) {
    const wiki = await fetchWikipediaSummary(local.wikiQuery, lang, { requirePlace: true });
    if (wiki) {
      const guideCard = buildWikipediaGuideCard(wiki);
      return {
        text: t('roami.guideIntroWiki', { place: wiki.title }),
        guideCard,
        actions: [],
        suggestions: [
          t('roami.chipFoodThere'),
          t('roami.chipBestTimeThere'),
          t('roami.chipTipsThere')
        ],
        lastPlace: toLastPlaceMemory(null, null, wiki, wiki.title)
      };
    }

    // Nothing matching a place found in project data or Wikipedia — ask user what they mean
    const similar = suggestSimilarDestinations(local.wikiQuery, 4);
    const chips = similar.map((d) => pickLocalized(d));
    return {
      text: [
        t('roami.notFoundReply', { place: local.wikiQuery }),
        t('roami.suggestSimilarPrefix', { places: chips.join(', ') })
      ].join('\n'),
      actions: [],
      suggestions: chips,
      lastPlace
    };
  }

  return local;
}

export { isLLMConfigured };
