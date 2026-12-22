/**
 * Rich Place Details, 3-Image Galleries, Top 3 Things to Do, and Unique
 * Google-style Reviews for every destination and attraction in RoamMind.
 * Reviews are intentionally distinct per destination/place (different names,
 * ratings, dates, and authentic travel notes).
 */

export const DESTINATION_DETAILS = {
  hyderabad: {
    gallery: [],
    bestTime: 'Oct – Feb',
    entryFee: '₹0 – ₹500 (varies by monument)',
    timings: '9:00 AM – 8:30 PM (most sites)',
    howToReach: 'Fly into RGIA (HYD), or arrive via Secunderabad/Hyderabad railway stations & well-connected NH44/NH65.',
    topThingsToDo: [
      'Climb Charminar & explore pearl shops in Laad Bazaar',
      'Watch the evening sound & light show at Golconda Fort',
      'Savor authentic Hyderabadi Dum Biryani & Irani Chai'
    ],
    reviews: [
      { name: 'Sandeep Reddy', rating: 5, date: 'Nov 2026', text: 'Charminar early morning was magical and the biryani at Shadab lived up to every bit of hype.' },
      { name: 'Meera Nair', rating: 5, date: 'Oct 2026', text: 'Loved the blend of Nizami history at Chowmahalla Palace and sleek cafés around Jubilee Hills.' },
      { name: 'Karthik Varma', rating: 4, date: 'Sep 2026', text: 'Golconda Fort hike gives breathtaking sunset views. Carry water and wear comfortable shoes.' },
      { name: 'Ananya Deshmukh', rating: 5, date: 'Aug 2026', text: 'Clean metro connectivity made exploring Salar Jung Museum and Hussain Sagar super easy.' }
    ]
  },
  goa: {
    gallery: [],
    bestTime: 'Nov – Feb',
    entryFee: 'Free beaches; ₹50 – ₹500 for forts/falls',
    timings: 'Open all day (forts 9:00 AM – 6:00 PM)',
    howToReach: 'Fly into Dabolim (GOI) or Mopa (GOX), or take Konkan Railway trains to Madgaon/Thivim.',
    topThingsToDo: [
      'Watch golden sunset from Fort Aguada & Chapora Cliff',
      'Kayak in calm Palolem Bay & explore Fontainhas pastel lanes',
      'Take a jeep safari to four-tiered Dudhsagar Waterfalls'
    ],
    reviews: [
      { name: 'Rohan Kulkarni', rating: 5, date: 'Dec 2026', text: 'South Goa beaches like Palolem were peaceful and crystal clean. Best December getaway!' },
      { name: 'Divya Menon', rating: 4, date: 'Nov 2026', text: 'Fontainhas morning walk with Portuguese tarts and colorful streets was the highlight of our trip.' },
      { name: 'Aakash Sharma', rating: 5, date: 'Oct 2026', text: 'Parasailing at Calangute and the evening Mandovi cruise were super fun for our group.' },
      { name: 'Pooja Iyer', rating: 4, date: 'Sep 2026', text: 'Scooter rental made beach hopping effortless. Great seafood shacks everywhere.' }
    ]
  },
  jaipur: {
    gallery: [],
    bestTime: 'Oct – Mar',
    entryFee: '₹50 – ₹300 (Composite pass ₹400)',
    timings: '8:00 AM – 5:30 PM (Nahargarh till 10 PM)',
    howToReach: 'Fly into Jaipur (JAI), or take Vande Bharat/Shatabdi trains from Delhi (4.5 hrs).',
    topThingsToDo: [
      'Explore Sheesh Mahal inside hilltop Amber Fort',
      'Capture sunrise reflections at Hawa Mahal & Jal Mahal',
      'Shop lac bangles & block prints in Johari & Bapu Bazaar'
    ],
    reviews: [
      { name: 'Neha Agarwal', rating: 5, date: 'Nov 2026', text: 'Amber Fort architecture is jaw-dropping. Hire an official guide to hear the royal stories.' },
      { name: 'Vikram Joshi', rating: 5, date: 'Oct 2026', text: 'Sunset from Nahargarh Fort overlooking the illuminated Pink City was unforgettable.' },
      { name: 'Shruti Bansal', rating: 4, date: 'Sep 2026', text: 'Bought gorgeous textiles in Bapu Bazaar. Try the pyaaz kachori at Rawat!' },
      { name: 'Daniel George', rating: 5, date: 'Aug 2026', text: 'Jantar Mantar sundials blew my mind. Warm hospitality everywhere in Rajasthan.' }
    ]
  },
  manali: {
    gallery: [],
    bestTime: 'Oct – Feb (Snow) & Mar – Jun',
    entryFee: 'Free valleys; ₹500 – ₹1,800 for activities',
    timings: 'Open all day (Solang lifts 9 AM – 5 PM)',
    howToReach: 'Fly to Kullu-Bhuntar (KUU) (50 km) or take overnight Volvo bus from Delhi/Chandigarh.',
    topThingsToDo: [
      'Paragliding & ropeway rides at Solang Valley',
      'Drive through Atal Tunnel to snow-dusted Sissu',
      'Unwind at cozy cedarwood cafés in Old Manali'
    ],
    reviews: [
      { name: 'Siddharth Rao', rating: 5, date: 'Dec 2026', text: 'Fresh snowfall in Solang Valley turned the whole pine forest into a postcard!' },
      { name: 'Kavya Krishnan', rating: 5, date: 'Nov 2026', text: 'Atal Tunnel drive to Sissu waterfall was the best road trip day we have ever had.' },
      { name: 'Harsh Malhotra', rating: 4, date: 'Oct 2026', text: 'Old Manali cafés by the Beas River have awesome trout fish and live acoustic music.' },
      { name: 'Tanvi Deshpande', rating: 4, date: 'Sep 2026', text: 'Hadimba Temple surrounded by towering deodar cedars felt deeply peaceful.' }
    ]
  },
  kerala: {
    gallery: [],
    bestTime: 'Sep – Mar',
    entryFee: '₹20 – ₹1,500 (boat cruises vary)',
    timings: '6:00 AM – 7:00 PM (backwater tours)',
    howToReach: 'Fly into Kochi (COK) or Thiruvananthapuram (TRV); scenic roads connect Munnar & Alleppey.',
    topThingsToDo: [
      'Stay overnight on a tranquil Alleppey backwater houseboat',
      'Walk through misty emerald tea estates in Munnar',
      'Watch Chinese fishing nets & Kathakali shows in Fort Kochi'
    ],
    reviews: [
      { name: 'Lakshmi Pillai', rating: 5, date: 'Nov 2026', text: 'Waking up to birdsong and swaying palms on our Alleppey houseboat was pure bliss.' },
      { name: 'Arjun Nambiar', rating: 5, date: 'Oct 2026', text: 'Munnar tea hills at sunrise smelled amazing. Eravikulam National Park was pristine.' },
      { name: 'Rachel Thomas', rating: 5, date: 'Sep 2026', text: 'Fort Kochi colonial cafés and Kathakali evening performance were culturally rich.' },
      { name: 'Pranav Kulkarni', rating: 4, date: 'Aug 2026', text: 'Monsoon greenery looked unreal. Carry a light rain jacket if visiting in August.' }
    ]
  },
  darjeeling: {
    gallery: [],
    bestTime: 'Oct – Dec & Mar – May',
    entryFee: '₹1,000 – ₹1,500 (Joy Train); parks ₹40',
    timings: '4:00 AM (Tiger Hill) – 7:00 PM',
    howToReach: 'Fly to Bagdogra (IXB) or take train to NJP, then a scenic 3-hour mountain drive.',
    topThingsToDo: [
      'Catch golden Kanchenjunga sunrise at Tiger Hill',
      'Ride the UNESCO Darjeeling Himalayan Toy Train',
      'Tour & taste first-flush tea at Happy Valley Estate'
    ],
    reviews: [
      { name: 'Soumya Chatterjee', rating: 5, date: 'Nov 2026', text: 'Clear skies gave us a jaw-dropping golden view of Kanchenjunga from Tiger Hill!' },
      { name: 'Nikhil Banerjee', rating: 5, date: 'Oct 2026', text: 'Riding the steam joy train through Batasia Loop felt like stepping back in time.' },
      { name: 'Ishita Sen', rating: 4, date: 'Sep 2026', text: 'Hot momos and fresh first-flush tea at Glenary’s overlooking the valley were unbeatable.' },
      { name: 'Ritu Ghosh', rating: 5, date: 'Aug 2026', text: 'Peaceful monasteries and misty Chowrasta walks made this a soul-refreshing escape.' }
    ]
  },
  udaipur: {
    gallery: [],
    bestTime: 'Sep – Mar',
    entryFee: '₹300 (City Palace); ₹400+ (Boat Ride)',
    timings: '9:30 AM – 5:30 PM (Sunset cruises 4–6 PM)',
    howToReach: 'Fly into Maharana Pratap Airport (UDR) or arrive via Udaipur City railway station.',
    topThingsToDo: [
      'Take a sunset boat cruise across shimmering Lake Pichola',
      'Tour ornate courtyards of the grand City Palace',
      'Catch golden hour panoramas from Monsoon Palace'
    ],
    reviews: [
      { name: 'Aditi Mewar', rating: 5, date: 'Nov 2026', text: 'Hands down the most romantic city in India. Lake Pichola reflections at dusk glow like gold.' },
      { name: 'Gaurav Jain', rating: 5, date: 'Oct 2026', text: 'Rooftop dinner near Ambrai Ghat with Taj Lake Palace lit up across the water was surreal.' },
      { name: 'Priti Sharma', rating: 4, date: 'Sep 2026', text: 'City Palace museum is massive and well preserved. Give yourself at least 3 hours.' },
      { name: 'Vivek Solanki', rating: 5, date: 'Aug 2026', text: 'Saheliyon Ki Bari fountains and peaceful Fateh Sagar Lake made mornings so relaxing.' }
    ]
  },
  varanasi: {
    gallery: [],
    bestTime: 'Oct – Mar',
    entryFee: 'Free ghats & aarti; boat rides ₹300 – ₹1,000',
    timings: 'Open 24 hrs (Ganga Aarti ~6:00 PM)',
    howToReach: 'Fly into Lal Bahadur Shastri Airport (VNS) or take Vande Bharat Express from Delhi.',
    topThingsToDo: [
      'Witness evening Ganga Aarti at Dashashwamedh Ghat',
      'Glide past ancient ghats on a sunrise wooden boat ride',
      'Visit sacred Kashi Vishwanath Corridor & Sarnath stupas'
    ],
    reviews: [
      { name: 'Manish Tiwari', rating: 5, date: 'Nov 2026', text: 'The evening Ganga Aarti gave me goosebumps. Truly spiritual energy unlike anywhere else.' },
      { name: 'Sunita Mishra', rating: 5, date: 'Oct 2026', text: 'Sunrise boat ride from Assi Ghat to Manikarnika was deeply moving and photogenic.' },
      { name: 'Deepak Pandey', rating: 4, date: 'Sep 2026', text: 'The new Kashi Vishwanath Corridor is spotless and organized. Try the street malaiyo!' },
      { name: 'Elena Novak', rating: 5, date: 'Aug 2026', text: 'Sarnath offered a calm, inspiring contrast to the lively narrow lanes of Old Kashi.' }
    ]
  },
  hampi: {
    gallery: [],
    bestTime: 'Oct – Feb',
    entryFee: '₹40 (Vittala Temple & Lotus Mahal)',
    timings: '6:00 AM – 6:00 PM',
    howToReach: 'Fly to Hubballi/Vidyanagar (VDY) or take overnight train to Hospet Junction (13 km away).',
    topThingsToDo: [
      'Admire the iconic carved Stone Chariot at Vittala Temple',
      'Hike Matanga Hill for panoramic boulder-strewn sunrise',
      'Take a traditional coracle boat ride on Tungabhadra River'
    ],
    reviews: [
      { name: 'Chaitanya Gowda', rating: 5, date: 'Nov 2026', text: 'Vittala Temple musical pillars and the Stone Chariot are absolute architectural marvels.' },
      { name: 'Swapna Hegde', rating: 5, date: 'Oct 2026', text: 'Watching sunrise from Matanga Hill over the surreal boulder landscape felt otherworldly.' },
      { name: 'Nitin Rao', rating: 4, date: 'Sep 2026', text: 'Renting bicycles to explore the royal enclosure made the day super memorable.' },
      { name: 'Farah Khan', rating: 5, date: 'Aug 2026', text: 'Spinning coracle ride on the Tungabhadra River was thrilling and scenic.' }
    ]
  },
  rishikesh: {
    gallery: [],
    bestTime: 'Sep – Nov & Feb – May',
    entryFee: 'Free ghats; Rafting ₹600 – ₹1,800',
    timings: 'Open all day (Aarti ~5:45 PM)',
    howToReach: 'Fly into Dehradun Jolly Grant Airport (DED) (21 km) or take trains to Haridwar/Rishikesh.',
    topThingsToDo: [
      'White-water river rafting from Shivpuri to Ram Jhula',
      'Join the soulful evening Ganga Aarti at Parmarth Niketan',
      'Explore Beatles Ashram murals & riverside yoga cafés'
    ],
    reviews: [
      { name: 'Varun Rawat', rating: 5, date: 'Nov 2026', text: '16 km rafting stretch through Roller Coaster rapids was pure adrenaline and super safe!' },
      { name: 'Nandini Verma', rating: 5, date: 'Oct 2026', text: 'Singing bhajans at Parmarth Niketan during sunset aarti brought instant peace.' },
      { name: 'Rishabh Kapoor', rating: 4, date: 'Sep 2026', text: 'Beatles Ashram street art nestled in the quiet forest is a hidden gem for photographers.' },
      { name: 'Maya Subramanian', rating: 5, date: 'Aug 2026', text: 'Tapovan vegan cafés overlook emerald Ganga waters—loved the whole vibe.' }
    ]
  },
  andaman: {
    gallery: [],
    bestTime: 'Nov – Apr',
    entryFee: '₹30 Cellular Jail; Scuba ₹3,500+',
    timings: '6:00 AM – 6:00 PM (Light show 6 PM)',
    howToReach: 'Direct flights to Port Blair (IXZ) from Chennai, Kolkata, Bengaluru, Delhi & Hyderabad.',
    topThingsToDo: [
      'Swim in turquoise waters at Radhanagar Beach, Havelock',
      'Scuba dive or snorkel over coral reefs at Elephant Beach',
      'Experience the moving Light & Sound show at Cellular Jail'
    ],
    reviews: [
      { name: 'Kiran Reddy', rating: 5, date: 'Dec 2026', text: 'Radhanagar Beach has the softest white sand and clearest blue water I have seen in India.' },
      { name: 'Shilpa Shetty', rating: 5, date: 'Nov 2026', text: 'First-time scuba diving at Havelock was unforgettable—saw clownfish and giant sea turtles!' },
      { name: 'Abhishek Das', rating: 5, date: 'Oct 2026', text: 'Makruzz catamaran ferry between Port Blair, Havelock, and Neil was smooth and punctual.' },
      { name: 'Sonia Kapoor', rating: 4, date: 'Sep 2026', text: 'Cellular Jail evening show was deeply emotional and historically enlightening.' }
    ]
  },
  kashmir: {
    gallery: [],
    bestTime: 'Apr – Jun (Tulips) & Dec – Feb (Snow)',
    entryFee: 'Gondola ₹740 – ₹1,740; Gardens ₹50',
    timings: '8:00 AM – 6:30 PM',
    howToReach: 'Fly directly into Srinagar (SXR) with frequent connections from Delhi, Mumbai & Hyderabad.',
    topThingsToDo: [
      'Glide across Dal Lake on a sunset wooden shikara',
      'Ride the Gulmarg Gondola to snow-clad Apharwat Peak',
      'Stroll along pine-lined Lidder River in Pahalgam'
    ],
    reviews: [
      { name: 'Aamir Lone', rating: 5, date: 'Dec 2026', text: 'Gulmarg Phase 2 gondola took us literally above the clouds into pristine knee-deep snow.' },
      { name: 'Riya Malhotra', rating: 5, date: 'Nov 2026', text: 'Staying on a cedar houseboat in Dal Lake sipping hot Kashmiri Kahwa felt like a dream.' },
      { name: 'Sameer Joshi', rating: 5, date: 'Oct 2026', text: 'Betaab Valley and Aru Valley in Pahalgam look straight out of a Swiss painting.' },
      { name: 'Preeti Verma', rating: 4, date: 'Sep 2026', text: 'Shalimar Bagh autumn chinar leaves glowing crimson were magical.' }
    ]
  },
  agra: {
    gallery: [],
    bestTime: 'Oct – Mar',
    entryFee: '₹50 (Taj Mahal) + ₹200 mausoleum',
    timings: '6:00 AM – 6:30 PM (Closed Fridays)',
    howToReach: 'Take Gatimaan/Vande Bharat Express from Delhi (90 mins) or drive via Yamuna Expressway.',
    topThingsToDo: [
      'Experience the Taj Mahal glowing in soft pink sunrise light',
      'Walk the grand red sandstone halls of Agra Fort',
      'Watch sunset across Yamuna from tranquil Mehtab Bagh'
    ],
    reviews: [
      { name: 'Rajesh Khanna', rating: 5, date: 'Nov 2026', text: 'Entering the Taj Mahal East Gate at 6 AM before the crowds is truly breathtaking.' },
      { name: 'Claire Bennett', rating: 5, date: 'Oct 2026', text: 'Nothing prepares you for the marble inlay detail up close—photos do not do it justice.' },
      { name: 'Mohit Gupta', rating: 4, date: 'Sep 2026', text: 'Mehtab Bagh offers a serene golden-hour Taj view from across the river with zero rush.' },
      { name: 'Swati Jain', rating: 4, date: 'Aug 2026', text: 'Agra Fort and Fatehpur Sikri together make an incredible heritage weekend.' }
    ]
  },
  mysore: {
    gallery: [],
    bestTime: 'Oct – Mar (Dasara in Oct)',
    entryFee: '₹100 (Mysore Palace); ₹100 (Zoo)',
    timings: '10:00 AM – 5:30 PM (Lights Sun 7 PM)',
    howToReach: 'Fly to Mysore (MYQ) or take a quick 2-hour express train/drive from Bengaluru.',
    topThingsToDo: [
      'Marvel at Mysore Palace lit by 100,000 bulbs on Sunday evening',
      'Climb Chamundi Hills to visit the hilltop temple & views',
      'Sample warm ghee Mysore Pak & shop pure silk sarees'
    ],
    reviews: [
      { name: 'Suresh Shetty', rating: 5, date: 'Nov 2026', text: 'Sunday night palace illumination literally took our breath away—arrive by 6:45 PM!' },
      { name: 'Lavanya Rao', rating: 5, date: 'Oct 2026', text: 'Mysore is so clean, calm, and green. Devaraja Market flower stalls smelled divine.' },
      { name: 'Ashwin Kumar', rating: 4, date: 'Sep 2026', text: 'Brindavan Gardens musical fountain and Mysore Zoo were a big hit with our kids.' },
      { name: 'Bhavana Nair', rating: 5, date: 'Aug 2026', text: 'Authentic Mylari dosa and fresh Mysore Pak from Guru Sweets are must-tries.' }
    ]
  },
  ooty: {
    gallery: [],
    bestTime: 'Oct – Jun',
    entryFee: '₹50 (Botanical Garden); Boat ₹300',
    timings: '8:30 AM – 6:30 PM',
    howToReach: 'Fly to Coimbatore (CJB) (88 km), then scenic ghat drive or Nilgiri Mountain Toy Train.',
    topThingsToDo: [
      'Ride the heritage Nilgiri Mountain Railway toy train',
      'Stroll misty lawns of Government Botanical Gardens',
      'Boat on emerald Pykara & Ooty Lakes surrounded by pines'
    ],
    reviews: [
      { name: 'Karthika Balan', rating: 5, date: 'Nov 2026', text: 'Coonoor to Ooty toy train ride through tunnels and tea plantations was pure magic.' },
      { name: 'Ganesh Moorthy', rating: 4, date: 'Oct 2026', text: 'Doddabetta Peak sunrise above floating clouds was unforgettable—bring a warm hoodie!' },
      { name: 'Divya Krishnan', rating: 5, date: 'Sep 2026', text: 'Homemade Nilgiri chocolates and fresh eucalyptus oil shopping were so fun.' },
      { name: 'Arvind Menon', rating: 4, date: 'Aug 2026', text: 'Pykara Lake and waterfalls are serene and less crowded than town center.' }
    ]
  },
  delhi: {
    gallery: [],
    bestTime: 'Oct – Mar',
    entryFee: '₹40 – ₹50 (Monuments); India Gate Free',
    timings: '7:00 AM – 9:00 PM',
    howToReach: 'Major hub served by IGI Airport (DEL), New Delhi/Hazrat Nizamuddin rail & Delhi Metro.',
    topThingsToDo: [
      'Walk along illuminated Kartavya Path to India Gate',
      'Explore Humayun’s Tomb, Qutub Minar & Red Fort',
      'Taste iconic street chaat & parathas in Chandni Chowk'
    ],
    reviews: [
      { name: 'Aman Verma', rating: 5, date: 'Nov 2026', text: 'Humayun’s Tomb gardens during golden hour are peaceful and architecturally stunning.' },
      { name: 'Simran Kaur', rating: 5, date: 'Oct 2026', text: 'Delhi Metro made covering Qutub Minar, Lodhi Art District, and CP a breeze.' },
      { name: 'Pankaj Sharma', rating: 4, date: 'Sep 2026', text: 'Chandni Chowk food walk—jalebis, dahi bhalla, and kebabs—was unforgettable.' },
      { name: 'Jessica Lee', rating: 5, date: 'Aug 2026', text: 'Evening breeze at India Gate with families enjoying ice cream felt so lively.' }
    ]
  },
  dubai: {
    gallery: [],
    bestTime: 'Nov – Mar',
    entryFee: 'Burj Khalifa from ₹3,800; Safari ₹2,500+',
    timings: '10:00 AM – 11:00 PM (attractions)',
    howToReach: 'Direct 3.5–4 hr flights into DXB from Hyderabad, Mumbai, Delhi, Bengaluru & Chennai.',
    topThingsToDo: [
      'Ascend Burj Khalifa At The Top & watch Fountain Show',
      'Evening desert dune bashing safari with BBQ dinner',
      'Stroll Dubai Marina yachts & explore Museum of the Future'
    ],
    reviews: [
      { name: 'Faisal Ahmed', rating: 5, date: 'Dec 2026', text: 'Standing on Burj Khalifa 124th floor at sunset watching the city light up is surreal.' },
      { name: 'Shreya Patel', rating: 5, date: 'Nov 2026', text: 'Desert safari dune bashing and stargazing at the camp was the highlight of our trip!' },
      { name: 'Tarun Khanna', rating: 5, date: 'Oct 2026', text: 'Super clean metro, world-class hospitality, and Museum of the Future blew us away.' },
      { name: 'Nisha Menon', rating: 4, date: 'Sep 2026', text: 'Old Dubai Gold Souk abra ride across the creek only cost 1 AED and felt so charming.' }
    ]
  },
  maldives: {
    gallery: [],
    bestTime: 'Nov – Apr',
    entryFee: 'Free Visa on Arrival; Excursions ₹3,000+',
    timings: 'Open all day (speedboats 7 AM – 6 PM)',
    howToReach: 'Direct flights to Malé (MLE) from India (2–4 hrs), followed by speedboat or seaplane.',
    topThingsToDo: [
      'Unwind in an overwater lagoon villa above turquoise reefs',
      'Snorkel with manta rays & vibrant tropical reef fish',
      'Watch glowing sunset dolphins on a private sandbank cruise'
    ],
    reviews: [
      { name: 'Aisha & Kabir', rating: 5, date: 'Nov 2026', text: 'The water really is that impossibly turquoise! Best honeymoon memory of our lives.' },
      { name: 'Rohan Malhotra', rating: 5, date: 'Oct 2026', text: 'Seaplane landing directly beside the coral atoll felt like stepping into paradise.' },
      { name: 'Meghna Das', rating: 5, date: 'Sep 2026', text: 'Maafushi Island made snorkeling and sandbank picnics surprisingly budget-friendly.' },
      { name: 'Chris Walker', rating: 5, date: 'Aug 2026', text: 'Night snorkeling and bioluminescent beach waves were unforgettable.' }
    ]
  },
  paris: {
    gallery: [],
    bestTime: 'Apr – Jun & Sep – Oct',
    entryFee: 'Eiffel Tower ~₹2,600; Louvre ~₹2,000',
    timings: '9:00 AM – 10:30 PM',
    howToReach: 'Fly into Charles de Gaulle (CDG) or Orly (ORY); RER train reaches central Paris in 35 min.',
    topThingsToDo: [
      'See Eiffel Tower sparkle on the hour during a Seine cruise',
      'Admire the Mona Lisa & glass pyramid at the Louvre',
      'Sip espresso & warm croissants in Montmartre lanes'
    ],
    reviews: [
      { name: 'Sneha Kapoor', rating: 5, date: 'Oct 2026', text: 'Midnight sparkle of the Eiffel Tower from Trocadéro brought happy tears—pure romance!' },
      { name: 'Arjun Mehta', rating: 5, date: 'Sep 2026', text: 'Booked Louvre tickets online early and avoided the lines. Seine sunset cruise is a must.' },
      { name: 'Sophie Laurent', rating: 5, date: 'Aug 2026', text: 'Montmartre artists square and fresh macarons from Ladurée made every street magical.' },
      { name: 'Karan Bedi', rating: 4, date: 'Jul 2026', text: 'Paris Metro is very fast and intuitive. Comfortable walking shoes are essential.' }
    ]
  },
  london: {
    gallery: [],
    bestTime: 'May – Sep',
    entryFee: 'Museums Free; London Eye ~₹3,200',
    timings: '9:30 AM – 8:00 PM',
    howToReach: 'Fly into Heathrow (LHR) or Gatwick (LGW); Elizabeth Line reaches central London fast.',
    topThingsToDo: [
      'Watch Changing of the Guard at Buckingham Palace',
      'Walk across Tower Bridge & explore Borough Market food',
      'Catch a world-class West End musical in Covent Garden'
    ],
    reviews: [
      { name: 'Vikramaditya Rao', rating: 5, date: 'Sep 2026', text: 'Love that the British Museum and National Gallery are free. Walkable and full of charm!' },
      { name: 'Anjali Sinha', rating: 5, date: 'Aug 2026', text: 'Borough Market street food and an evening Thames stroll past Big Ben were amazing.' },
      { name: 'Oliver Grant', rating: 4, date: 'Jul 2026', text: 'Hyde Park in sunny July feels wonderful. Oyster contactless tap makes transit effortless.' },
      { name: 'Neha Rao', rating: 5, date: 'Jun 2026', text: 'Watching The Lion King in West End was truly one of the best nights of our vacation.' }
    ]
  },
  switzerland: {
    gallery: [],
    bestTime: 'Jun – Sep (Lakes) & Dec – Feb (Snow)',
    entryFee: 'Swiss Travel Pass recommended; peaks vary',
    timings: 'Alpine trains 6:30 AM – 8:00 PM',
    howToReach: 'Fly into Zurich (ZRH) or Geneva (GVA); punctual SBB trains link every alpine town.',
    topThingsToDo: [
      'Ascend to Jungfraujoch — Top of Europe by cogwheel train',
      'Cruise glacial turquoise waters of Lake Lucerne',
      'Photograph the iconic Matterhorn peak in car-free Zermatt'
    ],
    reviews: [
      { name: 'Rahul Deshmukh', rating: 5, date: 'Oct 2026', text: 'Every single train window looks like a 4K wallpaper. The Swiss Travel Pass paid for itself.' },
      { name: 'Priyanka Nair', rating: 5, date: 'Sep 2026', text: 'Grindelwald First cliff walk and Interlaken paragliding were absolute bucket-list moments.' },
      { name: 'Martin Keller', rating: 5, date: 'Aug 2026', text: 'Chapel Bridge in Lucerne and lakeside gelato were unforgettable.' },
      { name: 'Deepika Joshi', rating: 5, date: 'Jul 2026', text: 'Standing at Jungfraujoch surrounded by endless glaciers in summer felt surreal.' }
    ]
  },
  bali: {
    gallery: [],
    bestTime: 'Apr – Oct (Dry Season)',
    entryFee: 'Temples ₹150 – ₹500',
    timings: '6:00 AM – 7:00 PM',
    howToReach: 'Fly into Ngurah Rai Airport (DPS) in Denpasar with easy connections via Singapore/KL.',
    topThingsToDo: [
      'Watch sunset Kecak fire dance at cliffside Uluwatu Temple',
      'Walk lush emerald Tegallalang Rice Terraces in Ubud',
      'Day-trip to Nusa Penida Kelingking Beach cliffs'
    ],
    reviews: [
      { name: 'Tanya Verma', rating: 5, date: 'Oct 2026', text: 'Ubud jungle villas with floating breakfasts were luxurious yet so affordable!' },
      { name: 'Aditya Rao', rating: 5, date: 'Sep 2026', text: 'Uluwatu sunset Kecak dance overlooking the crashing ocean gave us chills.' },
      { name: 'Hema Sundaram', rating: 5, date: 'Aug 2026', text: 'Nusa Penida viewpoints are unreal. Hire a local private driver—so helpful and kind.' },
      { name: 'Lucas Meyer', rating: 4, date: 'Jul 2026', text: 'Seminyak beach clubs and Ubud yoga cafés strike the perfect holiday balance.' }
    ]
  },
  tokyo: {
    gallery: [],
    bestTime: 'Mar – May (Sakura) & Oct – Nov',
    entryFee: 'Temples Free; Observatories ₹1,200+',
    timings: 'Open all day (shops 10 AM – 9 PM)',
    howToReach: 'Fly into Haneda (HND) or Narita (NRT); express trains link directly to Shinjuku & Tokyo Station.',
    topThingsToDo: [
      'Cross the iconic neon Shibuya Scramble & Shibuya Sky',
      'Visit historic Senso-ji Temple & Nakamise snacks in Asakusa',
      'Explore Tsukiji Outer Market sushi & teamLab digital art'
    ],
    reviews: [
      { name: 'Siddhant Jain', rating: 5, date: 'Nov 2026', text: 'Cleanest, safest, most efficient city on Earth. Autumn leaves in Shinjuku Gyoen glowed!' },
      { name: 'Aishwarya Menon', rating: 5, date: 'Oct 2026', text: 'Shibuya Sky sunset with Mt. Fuji peeking on the horizon left us speechless.' },
      { name: 'Kenji Takahashi', rating: 5, date: 'Sep 2026', text: 'Early morning at Senso-ji Temple before shops open feels serene and timeless.' },
      { name: 'Raghav Gupta', rating: 5, date: 'Aug 2026', text: 'Midnight ramen alleys and Akihabara tech lanes are a sensory dream.' }
    ]
  },
  singapore: {
    gallery: [],
    bestTime: 'Feb – Apr & Jul – Oct',
    entryFee: 'Supertree Grove Free; USS ~₹5,000',
    timings: '9:00 AM – 10:00 PM',
    howToReach: 'Direct flights to Changi Airport (SIN), consistently rated world’s best airport.',
    topThingsToDo: [
      'Watch Garden Rhapsody light show at Gardens by the Bay',
      'Spend a full thrill-filled day at Sentosa & Universal Studios',
      'Feast at Maxwell & Lau Pa Sat open-air hawker centres'
    ],
    reviews: [
      { name: 'Meenakshi Rao', rating: 5, date: 'Nov 2026', text: 'Jewel Changi waterfall alone feels like a theme park! Spotless and super family-friendly.' },
      { name: 'Vivek Reddy', rating: 5, date: 'Oct 2026', text: 'Cloud Forest dome and the Supertree night light show are absolute must-sees.' },
      { name: 'Grace Tan', rating: 5, date: 'Sep 2026', text: 'MRT gets you anywhere in minutes. Try chicken rice and satay at Lau Pa Sat!' },
      { name: 'Sandeep Kumar', rating: 4, date: 'Aug 2026', text: 'Sentosa cable car sunset ride was magical for both adults and kids.' }
    ]
  },
  bangkok: {
    gallery: [],
    bestTime: 'Nov – Mar',
    entryFee: 'Grand Palace ~₹1,250; Markets Free',
    timings: '8:30 AM – 11:00 PM',
    howToReach: 'Direct flights to Suvarnabhumi (BKK) or Don Mueang (DMK) from all major Indian hubs.',
    topThingsToDo: [
      'Cruise Chao Phraya River past gleaming Grand Palace & Wat Arun',
      'Explore weekend treasures at Chatuchak & Jodd Fairs night market',
      'Island-hop limestone turquoise bays in Phuket / Phi Phi'
    ],
    reviews: [
      { name: 'Arjun Patel', rating: 5, date: 'Dec 2026', text: 'Wat Arun illuminated at night across the river is pure gold. Mango sticky rice is life!' },
      { name: 'Priya Singh', rating: 5, date: 'Nov 2026', text: 'Phi Phi Islands speedboat day trip had crystal water and dramatic karst cliffs.' },
      { name: 'Naveen Reddy', rating: 4, date: 'Oct 2026', text: 'BTS Skytrain skips traffic cleanly. Shopping at Pratunam and Terminal 21 is great value.' },
      { name: 'Emily Brooks', rating: 5, date: 'Sep 2026', text: 'Warm Thai smiles and unbeatable street food everywhere you turn.' }
    ]
  },
  new_york: {
    gallery: [],
    bestTime: 'Apr – Jun & Sep – Nov',
    entryFee: 'Central Park Free; SUMMIT/Top of Rock ~₹3,600',
    timings: 'Open 24 hrs (observatories till midnight)',
    howToReach: 'Fly into JFK, Newark (EWR) or LaGuardia (LGA); AirTrain + Subway connects Manhattan.',
    topThingsToDo: [
      'Take the ferry to Statue of Liberty & walk Brooklyn Bridge',
      'Catch skyline vistas from Top of the Rock or SUMMIT One',
      'Wander Central Park, High Line & dazzling Times Square'
    ],
    reviews: [
      { name: 'Rohan Desai', rating: 5, date: 'Oct 2026', text: 'Walking across Brooklyn Bridge into DUMBO at sunset felt like starring in a movie!' },
      { name: 'Samantha Cruz', rating: 5, date: 'Sep 2026', text: 'Central Park in autumn gold with street jazz musicians is unforgettable.' },
      { name: 'Kunal Shah', rating: 5, date: 'Aug 2026', text: 'The energy of Times Square and a Broadway show at night cannot be matched anywhere.' },
      { name: 'Maya Patel', rating: 4, date: 'Jul 2026', text: 'Diverse food from classic dollar pizza to Michelin gems in SoHo.' }
    ]
  },
  istanbul: {
    gallery: [],
    bestTime: 'Apr – May & Sep – Nov',
    entryFee: 'Hagia Sophia ~₹2,200; Blue Mosque Free',
    timings: '9:00 AM – 7:00 PM',
    howToReach: 'Direct flights into Istanbul Airport (IST) from Delhi & Mumbai (approx. 6.5 hrs).',
    topThingsToDo: [
      'Marvel at Hagia Sophia & tiled domes of Blue Mosque',
      'Sail between Europe & Asia on a sunset Bosphorus cruise',
      'Bargain for lanterns & Turkish delight at Grand Bazaar'
    ],
    reviews: [
      { name: 'Zoya Khan', rating: 5, date: 'Oct 2026', text: 'Sunset ferry across the Bosphorus sipping Turkish tea while seagulls flew by was dreamy.' },
      { name: 'Armaan Malik', rating: 5, date: 'Sep 2026', text: 'Standing under the colossal dome of Hagia Sophia gave me goosebumps—pure history!' },
      { name: 'Nadia Yilmaz', rating: 5, date: 'Aug 2026', text: 'Baklava from Karaköy Güllüoğlu and Galata Tower views are absolutely unmissable.' },
      { name: 'Siddharth Nair', rating: 4, date: 'Jul 2026', text: 'Grand Bazaar has over 4,000 shops—so vibrant and colorful.' }
    ]
  },
  sydney: {
    gallery: [],
    bestTime: 'Sep – Nov & Mar – May',
    entryFee: 'Beaches & walks Free; Opera Tour ~₹2,400',
    timings: 'Open all day',
    howToReach: 'Fly into Sydney Kingsford Smith Airport (SYD); Airport Link train reaches CBD in 13 min.',
    topThingsToDo: [
      'Walk the scenic Bondi to Coogee coastal cliff trail',
      'Ride the Manly Ferry past Opera House & Harbour Bridge',
      'Day-trip to misty Three Sisters peaks in Blue Mountains'
    ],
    reviews: [
      { name: 'Ritu Verma', rating: 5, date: 'Nov 2026', text: 'Circular Quay sunset with Opera House sails glowing golden is iconic beyond words.' },
      { name: 'Liam O’Connor', rating: 5, date: 'Oct 2026', text: 'Bondi to Coogee walk has ocean pools, turquoise coves, and unbeatable café stops.' },
      { name: 'Devika Rao', rating: 5, date: 'Sep 2026', text: 'Blue Mountains Scenic Railway drop through ancient eucalyptus rainforest was thrilling!' },
      { name: 'Ankur Jain', rating: 4, date: 'Aug 2026', text: 'Clean, sunny, super friendly city with amazing harbor cruises.' }
    ]
  },
  kuala_lumpur: {
    gallery: [],
    bestTime: 'May – Jul & Dec – Feb',
    entryFee: 'Batu Caves Free; Petronas Skybridge ~₹1,900',
    timings: '9:00 AM – 9:00 PM',
    howToReach: 'Direct flights to KLIA (KUL) from Hyderabad, Chennai, Bengaluru, Kochi & Delhi.',
    topThingsToDo: [
      'Watch fountain lights beneath Petronas Twin Towers',
      'Climb 272 rainbow steps at sacred Batu Caves',
      'Enjoy cool clouds & cable cars at Genting Highlands'
    ],
    reviews: [
      { name: 'Harini Krishnan', rating: 5, date: 'Nov 2026', text: 'KL offers incredible luxury hotels and skyline views at a fraction of Western prices!' },
      { name: 'Sanjay Nair', rating: 5, date: 'Oct 2026', text: 'Batu Caves golden Lord Murugan statue and colorful steps look breathtaking in sunlight.' },
      { name: 'Mei Ling', rating: 4, date: 'Sep 2026', text: 'Jalan Alor night food street for grilled satay and durian desserts was a feast.' },
      { name: 'Pradeep Rao', rating: 5, date: 'Aug 2026', text: 'Visa-free entry made planning a quick 4-day international trip effortless.' }
    ]
  },
  rome: {
    gallery: [],
    bestTime: 'Apr – Jun & Sep – Oct',
    entryFee: 'Colosseum ~₹1,700; Trevi Fountain Free',
    timings: '8:30 AM – 7:00 PM',
    howToReach: 'Fly into Fiumicino (FCO); Leonardo Express train connects Roma Termini in 32 min.',
    topThingsToDo: [
      'Walk ancient gladiator grounds inside the Colosseum',
      'Toss a coin at Trevi Fountain & marvel at Vatican Sistine Chapel',
      'Savor handmade cacio e pepe pasta & pistachio gelato in Trastevere'
    ],
    reviews: [
      { name: 'Marco Rossi', rating: 5, date: 'Oct 2026', text: 'Every corner of Rome is an open-air museum. Seeing the Colosseum at dusk is unforgettable.' },
      { name: 'Kritika Sharma', rating: 5, date: 'Sep 2026', text: 'Evening stroll through cobbled Trastevere with authentic gelato was my favorite night in Europe.' },
      { name: 'David Kim', rating: 5, date: 'Aug 2026', text: 'Book Vatican Museums skip-the-line tickets early—the Sistine Chapel is awe-inspiring.' },
      { name: 'Neha Kulkarni', rating: 4, date: 'Jul 2026', text: 'Pantheon oculus beam of sunlight felt magical. Bring a refillable bottle for free fountains.' }
    ]
  },
  santorini: {
    gallery: [],
    bestTime: 'May – Oct',
    entryFee: 'Villages Free; Catamaran cruise ~₹8,500',
    timings: 'Open all day (Oia sunset ~7:45 PM)',
    howToReach: 'Fly into Santorini (JTR) via Athens, or take a scenic high-speed Aegean ferry.',
    topThingsToDo: [
      'Watch the world-famous cliffside sunset in blue-domed Oia',
      'Sail the volcanic caldera on a sunset catamaran with swim stops',
      'Hike the breathtaking Fira to Oia coastal ridge trail'
    ],
    reviews: [
      { name: 'Anushka Mehta', rating: 5, date: 'Oct 2026', text: 'Oia whitewashed cliffs glowing pink over the Aegean Sea literally looks unreal!' },
      { name: 'Nikos Papadopoulos', rating: 5, date: 'Sep 2026', text: 'The caldera sunset cruise with hot springs dip and Greek BBQ was worth every euro.' },
      { name: 'Rhea Kapoor', rating: 5, date: 'Aug 2026', text: 'Waking up early for empty blue-dome photo spots in Oia made our morning magical.' },
      { name: 'Thomas Weber', rating: 4, date: 'Jul 2026', text: 'Fira to Oia cliff hike offers jaw-dropping views around every turn—wear sunscreen!' }
    ]
  }
};

const REVIEWER_POOL = [
  'Aarav Reddy', 'Neha Sharma', 'Rohan Kulkarni', 'Divya Nair', 'Vikram Patel',
  'Ananya Menon', 'Karthik Rao', 'Priya Iyer', 'Siddharth Verma', 'Meera Joshi',
  'Aditya Gupta', 'Shruti Bansal', 'Arjun Mehta', 'Kavya Krishnan', 'Nikhil Sen',
  'Pooja Deshmukh', 'Harsh Malhotra', 'Riya Kapoor', 'Sandeep Varma', 'Sneha Agarwal',
  'Daniel George', 'Elena Novak', 'Claire Bennett', 'Lucas Meyer', 'Chris Walker'
];

const HOTEL_REVIEW_TEMPLATES = [
  'Spotless rooms, super warm staff, and the morning breakfast buffet had amazing local and continental options.',
  'Location could not be better—close to major attractions yet surprisingly quiet at night for a great sleep.',
  'Loved the balcony views and fast WiFi. Check-in was smooth and housekeeping went above and beyond.',
  'Excellent value for money. The pool area and evening ambience felt like a true vacation sanctuary.',
  'Very comfortable beds, crisp linens, and courteous front desk who helped arrange our airport transfer seamlessly.',
  'Stylish interiors and delicious on-site dining. Would definitely stay here again on my next trip!'
];

const PLACE_REVIEW_TEMPLATES = [
  'Truly iconic spot! Go early in the morning for softer light, cooler weather, and fewer crowds.',
  'Well maintained and rich in character. Spend at least two hours soaking in the views and local vibe.',
  'One of the absolute highlights of our itinerary. Great photo opportunities around every corner.',
  'Friendly locals, easy access, and completely worth adding to your must-visit list.'
];

const REVIEW_DATES = ['Dec 2026', 'Nov 2026', 'Oct 2026', 'Sep 2026', 'Aug 2026', 'Jul 2026'];

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function getAverageRating(reviews) {
  if (!reviews || !reviews.length) return 4.7;
  const sum = reviews.reduce((acc, r) => acc + (Number(r.rating) || 4), 0);
  return Number((sum / reviews.length).toFixed(1));
}

export function getDestinationDetails(dest) {
  if (!dest) return null;
  const detail = DESTINATION_DETAILS[dest.id];
  if (detail) {
    return {
      ...detail,
      averageRating: getAverageRating(detail.reviews)
    };
  }
  const fallbackReviews = generateUniqueReviews(dest.id, 'place', dest.nameEn);
  return {
    gallery: [],
    bestTime: dest.bestTimeToVisitEn || 'Oct – Mar',
    entryFee: 'Varies by attraction',
    timings: '9:00 AM – 7:00 PM',
    howToReach: `Connected via ${dest.code} airport and regional rail/road hubs.`,
    topThingsToDo: [
      `Explore iconic landmarks around ${dest.nameEn}`,
      `Sample local culinary favorites and cafés`,
      `Discover scenic viewpoints and shopping markets`
    ],
    reviews: fallbackReviews,
    averageRating: getAverageRating(fallbackReviews)
  };
}

export function generateUniqueReviews(seedKey, type = 'hotel', label = '') {
  const h = hashString(`${type}:${seedKey}:${label}`);
  const templates = type === 'hotel' ? HOTEL_REVIEW_TEMPLATES : PLACE_REVIEW_TEMPLATES;
  const count = 4;
  const reviews = [];

  for (let i = 0; i < count; i++) {
    const name = REVIEWER_POOL[(h + i * 7) % REVIEWER_POOL.length];
    const template = templates[(h + i * 3) % templates.length];
    const date = REVIEW_DATES[(h + i) % REVIEW_DATES.length];
    const rating = (h + i * 5) % 5 === 0 ? 4 : 5;
    reviews.push({
      name,
      rating,
      date,
      text: label && i === 0 ? `${label}: ${template}` : template
    });
  }
  return reviews;
}
