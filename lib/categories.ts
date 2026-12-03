// Categorisation is the heart of Habibi Budget. Order of trust:
// 1) categories the user corrected before (learned), 2) merchant and keyword rules built for the UAE,
// 3) the category the parser suggested, 4) Other.

import { refMatch } from "./uaeMerchants";

export interface CategoryDef { name: string; group: string; emoji: string; color: string }

export const CATEGORY_DEFS: CategoryDef[] = [
  { name: "Salary", group: "Income", emoji: "💰", color: "#1B9E62" },
  { name: "Freelance & Side Income", group: "Income", emoji: "💰", color: "#1B9E62" },
  { name: "Bonus", group: "Income", emoji: "💰", color: "#1B9E62" },
  { name: "Refunds & Cashback", group: "Income", emoji: "💰", color: "#1B9E62" },
  { name: "Family Support Received", group: "Income", emoji: "💰", color: "#1B9E62" },
  { name: "Other Income", group: "Income", emoji: "💰", color: "#1B9E62" },
  { name: "Rent", group: "Housing", emoji: "🏠", color: "#2F7D5B" },
  { name: "Rent Cheques", group: "Housing", emoji: "🧾", color: "#2F7D5B" },
  { name: "Maintenance & Service Charges", group: "Housing", emoji: "🏠", color: "#2F7D5B" },
  { name: "DEWA (Electricity & Water)", group: "Housing", emoji: "💡", color: "#2F7D5B" },
  { name: "Gas", group: "Housing", emoji: "🔥", color: "#2F7D5B" },
  { name: "Furniture & Home", group: "Housing", emoji: "🏠", color: "#2F7D5B" },
  { name: "Mobile", group: "Bills & Telecom", emoji: "📱", color: "#3E8ED0" },
  { name: "Internet", group: "Bills & Telecom", emoji: "🌐", color: "#3E8ED0" },
  { name: "TV & Cable", group: "Bills & Telecom", emoji: "📶", color: "#3E8ED0" },
  { name: "Insurance", group: "Bills & Telecom", emoji: "🛡️", color: "#3E8ED0" },
  { name: "Government Fees & Visa", group: "Bills & Telecom", emoji: "🏛️", color: "#3E8ED0" },
  { name: "Bank Charges & Fees", group: "Bills & Telecom", emoji: "🏦", color: "#3E8ED0" },
  { name: "Groceries", group: "Food", emoji: "🛒", color: "#E8743B" },
  { name: "Restaurants", group: "Food", emoji: "🍽️", color: "#E8743B" },
  { name: "Cafes & Coffee", group: "Food", emoji: "☕", color: "#E8743B" },
  { name: "Food Delivery", group: "Food", emoji: "🛵", color: "#E8743B" },
  { name: "Fast Food", group: "Food", emoji: "🍔", color: "#E8743B" },
  { name: "Water & Snacks", group: "Food", emoji: "🍽️", color: "#E8743B" },
  { name: "Fuel", group: "Transport", emoji: "⛽", color: "#F2C14E" },
  { name: "Ride Apps", group: "Transport", emoji: "🚖", color: "#F2C14E" },
  { name: "Metro, Bus & Nol", group: "Transport", emoji: "🚇", color: "#F2C14E" },
  { name: "Parking & Salik", group: "Transport", emoji: "🅿️", color: "#F2C14E" },
  { name: "Car Loan & Service", group: "Transport", emoji: "🚗", color: "#F2C14E" },
  { name: "Taxi", group: "Transport", emoji: "🚕", color: "#F2C14E" },
  { name: "Clothing & Fashion", group: "Shopping", emoji: "🛍️", color: "#E56B9B" },
  { name: "Luxury & Designer", group: "Shopping", emoji: "👜", color: "#E56B9B" },
  { name: "Electronics", group: "Shopping", emoji: "💻", color: "#E56B9B" },
  { name: "Online Shopping", group: "Shopping", emoji: "📦", color: "#E56B9B" },
  { name: "Malls & General POS", group: "Shopping", emoji: "🛍️", color: "#E56B9B" },
  { name: "Home & Decor", group: "Shopping", emoji: "🛍️", color: "#E56B9B" },
  { name: "Gifts", group: "Shopping", emoji: "🎁", color: "#E56B9B" },
  { name: "Streaming", group: "Subscriptions", emoji: "📺", color: "#7B61FF" },
  { name: "Music", group: "Subscriptions", emoji: "🎵", color: "#7B61FF" },
  { name: "Apps & Cloud", group: "Subscriptions", emoji: "📺", color: "#7B61FF" },
  { name: "Gym Membership", group: "Subscriptions", emoji: "🏋️", color: "#7B61FF" },
  { name: "Software", group: "Subscriptions", emoji: "📺", color: "#7B61FF" },
  { name: "Doctor & Clinic", group: "Health", emoji: "💊", color: "#32ADE6" },
  { name: "Pharmacy", group: "Health", emoji: "💊", color: "#32ADE6" },
  { name: "Dental", group: "Health", emoji: "🦷", color: "#32ADE6" },
  { name: "Insurance Claims", group: "Health", emoji: "💊", color: "#32ADE6" },
  { name: "Fitness & Sports", group: "Health", emoji: "💊", color: "#32ADE6" },
  { name: "Kids & School Fees", group: "Family", emoji: "🏫", color: "#F4A261" },
  { name: "Nanny & Maid", group: "Family", emoji: "🧹", color: "#F4A261" },
  { name: "Remittance", group: "Family", emoji: "💸", color: "#F4A261" },
  { name: "Pocket Money", group: "Family", emoji: "🧸", color: "#F4A261" },
  { name: "Baby & Kids Items", group: "Family", emoji: "🧸", color: "#F4A261" },
  { name: "Tuition & Courses", group: "Education", emoji: "🎓", color: "#3D5A80" },
  { name: "Books & Supplies", group: "Education", emoji: "🎓", color: "#3D5A80" },
  { name: "Exams & Certificates", group: "Education", emoji: "🎓", color: "#3D5A80" },
  { name: "Entertainment & Cinema", group: "Lifestyle", emoji: "🎬", color: "#9B5DE5" },
  { name: "Travel & Flights", group: "Lifestyle", emoji: "✈️", color: "#9B5DE5" },
  { name: "Hotels", group: "Lifestyle", emoji: "🏨", color: "#9B5DE5" },
  { name: "Salon & Beauty", group: "Lifestyle", emoji: "💄", color: "#9B5DE5" },
  { name: "Hobbies", group: "Lifestyle", emoji: "✨", color: "#9B5DE5" },
  { name: "Dining Out Events", group: "Lifestyle", emoji: "✨", color: "#9B5DE5" },
  { name: "Donations & Charity", group: "Lifestyle", emoji: "🤲", color: "#9B5DE5" },
  { name: "Savings", group: "Money", emoji: "🌱", color: "#6D6875" },
  { name: "Investments", group: "Money", emoji: "📈", color: "#6D6875" },
  { name: "Loan & EMI", group: "Money", emoji: "🏦", color: "#6D6875" },
  { name: "Credit Card Payments", group: "Money", emoji: "🏦", color: "#6D6875" },
  { name: "ATM Withdrawals", group: "Money", emoji: "🏧", color: "#6D6875" },
  { name: "Transfers", group: "Money", emoji: "🏦", color: "#6D6875" },
  { name: "BNPL", group: "Money", emoji: "🧾", color: "#6D6875" },
  { name: "Deposits & Agency Fees", group: "Housing", emoji: "🏠", color: "#2F7D5B" },
  { name: "Fines & Penalties", group: "Bills & Telecom", emoji: "🚨", color: "#3E8ED0" },
  { name: "Car Rental & Sharing", group: "Transport", emoji: "🚗", color: "#F2C14E" },
  { name: "Driving School & Licence", group: "Transport", emoji: "🪪", color: "#F2C14E" },
  { name: "Jewellery, Watches & Gold", group: "Shopping", emoji: "💍", color: "#E56B9B" },
  { name: "Perfume & Oud", group: "Shopping", emoji: "🧴", color: "#E56B9B" },
  { name: "Gaming", group: "Lifestyle", emoji: "🎮", color: "#9B5DE5" },
  { name: "Memberships & News", group: "Subscriptions", emoji: "📰", color: "#7B61FF" },
  { name: "Optical & Vision", group: "Health", emoji: "👓", color: "#32ADE6" },
  { name: "Therapy & Wellness", group: "Health", emoji: "🧘", color: "#32ADE6" },
  { name: "Pets", group: "Lifestyle", emoji: "🐾", color: "#9B5DE5" },
  { name: "Nightlife & Bars", group: "Lifestyle", emoji: "🍸", color: "#9B5DE5" },
  { name: "Religious Travel & Events", group: "Lifestyle", emoji: "🕌", color: "#9B5DE5" },
  { name: "Uncategorized", group: "Other", emoji: "📦", color: "#A0A8A3" },
];

export const CATEGORIES = CATEGORY_DEFS.map(c => c.name);
export const CATEGORY_EMOJI: Record<string, string> = Object.fromEntries(CATEGORY_DEFS.map(c => [c.name, c.emoji]));
export const CATEGORY_COLOR: Record<string, string> = Object.fromEntries(CATEGORY_DEFS.map(c => [c.name, c.color]));
export const CATEGORY_GROUP: Record<string, string> = Object.fromEntries(CATEGORY_DEFS.map(c => [c.name, c.group]));

// Old names from earlier versions of the app, mapped onto the current list.
const ALIAS: Record<string, string> = {
  bills: "DEWA (Electricity & Water)", utilities: "DEWA (Electricity & Water)", luxury: "Luxury & Designer", "food & dining": "Restaurants",
  food: "Restaurants", restaurants: "Restaurants", dining: "Restaurants", transport: "Ride Apps", debt: "Loan & EMI",
  income: "Salary", travel: "Travel & Flights", cash: "ATM Withdrawals", atm: "ATM Withdrawals", fees: "Bank Charges & Fees",
  entertainment: "Entertainment & Cinema", health: "Doctor & Clinic", shopping: "Malls & General POS", subscriptions: "Streaming",
  other: "Uncategorized", education: "Tuition & Courses", "bnpl": "BNPL", remittance: "Remittance", groceries: "Groceries", rent: "Rent",
  fuel: "Fuel", petrol: "Fuel", diesel: "Fuel", gasoline: "Fuel", gas: "Fuel", "gas station": "Fuel", "petrol pump": "Fuel", "filling station": "Fuel"
};

// [pattern, category]. First match wins, so specific rules come before broad ones.
// Patterns run on a cleaned merchant string (POS prefixes, store numbers and city names removed) and on the raw text.
const RULES: [RegExp, string][] = [
  [/\bnol\b|nol card|nol top/, "Metro, Bus & Nol"],
  [/(dubai )?parks and resorts|dubai parks|motiongate|legoland|img worlds|ferrari world|yas waterworld|ice rink|ice skating|ski dubai|aquaventure|wild wadi|dubai aquarium|bowling|arcade|sky views/, "Entertainment & Cinema"],
  [/\bsalary\b|payroll|\bwps\b|wages/, "Salary"],
  [/freelance|invoice payment|consulting fee|side income|gig payment/, "Freelance & Side Income"],
  [/\bbonus\b|incentive|commission received/, "Bonus"],
  [/refund|cashback|reversal|chargeback|cash back/, "Refunds & Cashback"],
  [/family support|received from (father|mother|brother|sister|husband|wife|parent)|allowance received|pocket money received/, "Family Support Received"],
  [/interest paid|dividend|profit paid|rental income/, "Other Income"],
  [/rent cheque|rent chq|chq.*rent|rent.*chq|cheque.*rent|post ?dated/, "Rent Cheques"],
  [/ejari|\brent\b|landlord|property management|tenancy|rent payment/, "Rent"],
  [/al ?ansari|lulu exchange|lulu money|uae exchange|unimoni|al fardan|al rostamani|western union|moneygram|ria money|remitly|xpress money|wise\b|transferwise|instarem|panda remit|nec money|sharaf exchange|index exchange|orient exchange|city exchange|al zarooni|money transfer|remit|remittance|tap ?tap send|botim money|payit|international transfer|overseas transfer|gcc transfer|home transfer|send money|sent to (india|pakistan|philippines|nepal|bangladesh|egypt|sri lanka|kenya)|to (india|pakistan|philippines|nepal|bangladesh|egypt|sri lanka|kenya)\b/, "Remittance"],
  [/spotify|anghami|apple music|tidal|deezer|soundcloud|youtube music|amazon music|audible/, "Music"],
  [/icloud|google (one|storage)|dropbox|app store|play store|apple\.com|itunes|vpn|nordvpn|expressvpn|snapchat\+|telegram premium|x premium|twitter blue|tinder|bumble|hinge|duolingo|headspace|calm app|linkedin premium|patreon|substack|medium\.com|nytimes|ft\.com|economist|bloomberg|athletic|kindle unlimited|google play/, "Apps & Cloud"],
  [/chatgpt|openai|claude\.ai|anthropic|midjourney|notion|canva|adobe|microsoft 365|office 365|github|jetbrains|figma|slack|zoom\.us|zoom video|atlassian|grammarly|1password|lastpass|software|saas|license|licence/, "Software"],
  [/gym|fitness first|crossfit|yoga|pilates|anytime fitness|gold'?s gym|barry'?s|f45|orange ?theory|snap fitness|physique|ultimate fitness|club membership|country club|membership fee|membership/, "Gym Membership"],
  [/netflix|shahid|disney|prime video|amazon prime|hbo|crunchyroll|osn\+|apple tv|youtube premium|youtube|twitch|game pass|xbox|ps plus|playstation plus|nintendo online|streaming|subscription|subscr|monthly plan|annual plan|starz|tod\b|viu\b|mubi|hotstar|jiocinema|sonyliv|zee5/, "Streaming"],
  [/service charge|maintenance fee|owners? association|oa fee|plumb|electrician|handyman|ac repair|ac service|pest control|urban company|justlife|cleaning service/, "Maintenance & Service Charges"],
  [/dewa|sewa|fewa|addc|aadc|etihad water|empower|district cooling|chiller|tabreed|water bill|electricity|adm power|utility|utilities/, "DEWA (Electricity & Water)"],
  [/gas bill|lpg|cooking gas|brighter gas|dgas|adgas|union gas|emirates gas|gas cylinder|gas refill|central gas|dubai gas/, "Gas"],
  [/ikea|home centre|homes r us|pan emirates|danube home|2xl|royal furniture|marina home|west elm|furniture|mattress|home box|ez ?home|bed ?bath|sleep|ace hardware|hardware/, "Furniture & Home"],
  [/virgin mobile|swyp|salam mobile|mobile recharge|top ?up|prepaid|five mobile|postpaid|\bdu mobile|\bdu\b(?! ?exch)|etisalat mobile/, "Mobile"],
  [/etisalat|\be&\b|eand|wifi|broadband|internet|fibre|fiber|home wireless|elife|du home|home internet/, "Internet"],
  [/osn|cable tv|tv package|starzplay|stars?play|tv subscription|satellite tv|dish tv|cable/, "TV & Cable"],
  [/insurance|takaful|axa|oman insurance|sukoon|orient insurance|adnic|watania|salama|tokio marine|allianz|cigna|bupa|daman|neuron|nextcare|policy premium|policybazaar|insurancemarket|gig gulf|alliance insurance|dubai insurance|rakinsurance|premium payment/, "Insurance"],
  [/rta fine|traffic fine|police|\bmoi\b|gdrfa|\bicp\b|amer\b|tasheel|typing cent|emirates id|visa (fee|renew)|medical fitness|dubai municipality|municipality|dubai courts|court fee|tawtheeq|knowledge fee|innovation fee|trade licen[cs]e|dubai economy|\bded\b|government|ministry|passport|attestation|notary|e-?dirham|\bfta\b|vat payment|immigration|work permit|labou?r card|mohre|visa/, "Government Fees & Visa"],
  [/bank fee|service charge|annual fee|monthly fee|card fee|late fee|late payment|overlimit|over limit|minimum balance|maintenance fee|account fee|sms fee|statement fee|cheque fee|chq return|returned cheque|bounced|dishonou?r|swift fee|transaction fee|fx fee|currency conversion|foreign (currency|transaction)|markup|vat on fee|interest charge|finance charge|penalty|processing fee|joining fee|renewal fee|replacement fee|card replacement|bank charge|charges/, "Bank Charges & Fees"],
  [/talabat|deliveroo|zomato|noon food|careem food|keeta|instashop|smiles market|food ?panda|jahez|hungerstation|uber ?eats|just ?eat|mrsool|careem quik/, "Food Delivery"],
  [/starbucks|costa coffee|tim hortons|caribou|dunkin|arabica|second cup|coffee|caf[eé]\b|cafe\b|tea ?house|chai|karak|barista|ninety plus|boston lemon|brew|roastery|bakery|patisserie|ladur[eé]e|bluebird|juice bar|smoothie|gloria jean|krispy kreme|baskin|cold stone|ice cream|gelato|dessert|waffle|creamery/, "Cafes & Coffee"],
  [/kfc|mcdonald|burger king|hardee|subway|popeyes|nando|texas chicken|pizza hut|papa john|domino|five guys|shake shack|wendy|taco bell|little caesars|carl'?s jr|jollibee|chicking|herfy|al ?baik|shawarma|shawarmah|falafel|saj\b|manakish|fast food|\bsnack bar|burger|pizza|sandwich/, "Fast Food"],
  [/water bottle|mai dubai|masafi|arwa|al ain water|water delivery|water cooler|snack|vending|kiosk|chips|candy|chocolate|cold drinks?|soft drink|pepsi|coca ?cola|red bull|monster energy|redbull|7[- ]?eleven|circle k|\bcafeteria|tuck shop|mini ?mart|convenience|baqala|grocery shop/, "Water & Snacks"],
  [/carrefour|lulu|spinneys|waitrose|union ?co-?op|\bcoop\b|choithrams|\bviva\b|farm fresh|al maya|nesto|grandiose|geant|giant|day to day|talabat mart|supermarket|hypermarket|grocer|fresh market|organic|ripe|west zone|al adil|aswaaq|safeer|sharjah coop|emirates coop|greengrocer|fruits? ?(&|and)? ?veg|butcher|meat shop|fish market/, "Groceries"],
  [/restaurant|resto\b|grill|kitchen|diner|bistro|brasserie|steakhouse|sushi|cheesecake factory|chili|applebee|tgi|wagamama|operation falafel|zaatar w zeit|bu ?khalid|brunch|buffet|biryani|tandoor|curry|noodle|thai|ramen|lebanese|iranian|arabic|mandi|majlis|seafood|trattoria|ristorante|tikka|kebab|cantina|eatery|food court|foodcourt|catering|dine\b|dining|salt ?bae|nusr|zuma|nobu|la petite|pierchic|ravi|karachi darbar|sind punjab|saravana|rangoli|aryaas|bikanervala|haldiram/, "Restaurants"],
  [/adnoc|enoc|eppco|emarat|fuel|petrol|gas station|service station|\bshell\b|\bbp\b|total energies|caltex|sahara petrol|\bgas\b|gasoline|diesel|filling station|petrol pump/, "Fuel"],
  [/\bsalik\b|darb\b|parkin|mawaqif|park ?n ?go|toll|ppark|pay ?park/, "Parking & Salik"],
  [/careem(?! food)|uber(?! ?eats)|bolt\b|yango|\bhala\b|jeeny|\bride\b|blacklane|rides?/, "Ride Apps"],
  [/dubai taxi|emirates taxi|arabia taxi|taxi|\bcab\b|limousine|limo|kabi|\bddc\b|rta taxi/, "Taxi"],
  [/\bnol\b|rta metro|dubai metro|metro\b|tram|bus ticket|abu dhabi bus|hafilat|smart tag|water taxi|ferry|etihad rail|public transport|\bnol card/, "Metro, Bus & Nol"],
  [/car wash|auto|garage|tyre|tire|battery|oil change|service cent|motors|toyota|nissan|honda|bmw|mercedes|lexus|audi|ford|kia|hyundai|renault|al futtaim|agmc|arabian automobiles|vehicle|registration|mulkiya|car rental|rent a car|rental car|hertz|avis|thrifty|sixt|yelo|tasjeel|petromin|car loan|auto loan|car finance|vehicle finance|car insurance/, "Car Loan & Service"],
  [/armani|emporio|gucci|prada|louis vuitton|\blv\b|chanel|\bdior\b|hermes|hermès|versace|burberry|balenciaga|fendi|saint laurent|\bysl\b|valentino|cartier|rolex|tiffany|bulgari|tom ford|givenchy|dolce|gabbana|hugo boss|ralph lauren|michael kors|kate spade|mont ?blanc|swarovski|pandora|damas|jawhara|malabar|joyalukkas|tanishq|jewel|gold souk|watch|bloomingdale|harvey nichols|level shoes|saks|galeries lafayette|ounass|farfetch|net-a-porter|mytheresa|luxury closet|brands for less|carolina herrera|jimmy choo|loewe|\bceline\b|bottega|moncler|off-white|louboutin|salvatore|ferragamo|\bbally\b|\bcoach\b|\btods\b|zegna|brioni|kiton|cavalli|balmain|alexander mcqueen|stella mccartney|marni|miu miu|perfume|\boud\b|arabian oud|ajmal|rasasi|swiss arabian|amouage|bait al oud|designer|boutique|luxury/, "Luxury & Designer"],
  [/zara|h ?& ?m|\bhm\b|mango|massimo dutti|bershka|pull ?& ?bear|stradivarius|uniqlo|\bgap\b|american eagle|aldo|charles ?& ?keith|steve madden|skechers|nike|adidas|puma|new balance|reebok|under armour|lululemon|foot locker|sun ?& ?sand|\bsss\b|jd sports|decathlon|splash|centrepoint|max fashion|lifestyle store|r ?& ?b|river island|marks ?& ?spencer|\bm ?& ?s\b|debenhams|topshop|forever 21|abercrombie|hollister|guess|levi|lacoste|fashion|apparel|clothing|garments|textile|tailor|tailoring|abaya|kandura|sneaker|eyewear|optic|sunglass|dkny|vero moda|jack ?& ?jones|new look|shoes|footwear|bags?\b|handbag|lingerie|innerwear|kids wear|menswear|womenswear|ladies wear|gents wear|readymade|garment/, "Clothing & Fashion"],
  [/sharaf ?dg|jumbo|apple store|samsung|emax|eros|virgin megastore|microsoft store|lenovo|\bdell\b|hp store|huawei|oppo|vivo|xiaomi|mi store|iphone|macbook|ipad|laptop|gadget|electronics|computer|mobile shop|phone shop|best buy|plug-?ins|plugin|jackys|jacky'?s|geekay|playstation store|nintendo store|camera|photo ?(shop|studio)|printer|\btv\b store|\bgaming\b/, "Electronics"],
  [/noon\b|noon\.com|amazon|aliexpress|temu|ebay|souq|ubuy|namshi|6thstreet|shein|ounass online|online shopping|e-?shop|webstore|web store|marketplace|market place|shopify|etsy|alibaba|wish\b|jumia|trendyol|carrefour online/, "Online Shopping"],
  [/home & garden|home and decor|home decor|decor|tiger|flying tiger|pottery barn|crate ?& ?barrel|homes ?r|candle|vase|curtain|carpet|rug\b|lighting|lamp|frames?\b|art gallery|gallery|garden|plants?\b|nursery plants/, "Home & Decor"],
  [/gift|flowers|florist|bloom|hallmark|toys? ?r ?us|party|balloons?|greeting|ferns ?& ?petals|patchi|bateel|godiva|lindt|hamper|souvenir|souq gifts|gift card|gift shop/, "Gifts"],
  [/pharmacy|pharma|life pharmacy|boots|aster pharmacy|medicine|prescription|vitamin|supplement|gnc|holland ?& ?barrett|iherb|chemist|drug store|drugstore/, "Pharmacy"],
  [/dental|dentist|orthodont|teeth|smile clinic|braces|invisalign|oral/, "Dental"],
  [/insurance claim|claim settlement|claim payout|claim refund/, "Insurance Claims"],
  [/aster|medcare|nmc|king'?s college|mediclinic|burjeel|cleveland clinic|american hospital|zulekha|saudi german|lifecare|bin sina|al manara|clinic|hospital|medical|doctor|dr\.|physio|derma|laboratory|diagnostic|radiology|healthcare|therapy|therapist|psycholog|counsel|ophthal|paediatric|pediatric|gyn|maternity|vaccin|checkup|check-up|blood test|\bdha\b|seha|mohap|\blab\b|health/, "Doctor & Clinic"],
  [/padel|tennis|golf|swimming|swim|football|cricket|badminton|squash|boxing|mma|martial|karate|taekwondo|sports|sport\b|marathon|run club|trainer|wellness|climbing|trampoline|skating|ice rink|surf|diving|scuba|riding|equestrian|fitness|stadium|arena|court booking|playtomic|kooora/, "Fitness & Sports"],
  [/nanny|maid|housemaid|domestic helper|maid agency|tadbeer|babysitter|au pair|cleaner monthly|driver salary|helper salary/, "Nanny & Maid"],
  [/pocket money|kids allowance|allowance|child pocket/, "Pocket Money"],
  [/babyshop|mothercare|mamas ?& ?papas|baby|diaper|nappy|pampers|huggies|formula milk|stroller|toys|toy store|kids store|kidswear|first cry|firstcry|hamleys|lego store|kids/, "Baby & Kids Items"],
  [/school|nursery|kindergarten|daycare|day care|pre-?school|playgroup|montessori|gems|taaleem|jumeirah english|repton|khda|school fee|nursery fee|school bus|school uniform|aldar education|american school|british school|indian school|our own english|delhi private|sharjah indian|kids fee|activity fee/, "Kids & School Fees"],
  [/ielts|toefl|\bsat\b|gmat|\bgre\b|exam fee|exam|certificat|accreditation|licen[cs]ing exam|cpa\b|acca|cfa\b|pmp|aws certification|cisco cert|cambridge assessment|british council|pearson|prometric|test centre|test center/, "Exams & Certificates"],
  [/jarir|kinokuniya|books? ?store|bookstore|library|textbook|stationery|paper ?& ?more|typo\b|books\b|book depository|magrudy|virgin books|school supplies|art supplies|notebook|printing|print shop/, "Books & Supplies"],
  [/tuition|university|college|academy|institute|course|class|udemy|coursera|skillshare|masterclass|edx|khan|byju|vedantu|unacademy|training|workshop|tutor|learning|campus|student|edtech|e-learning|language (school|class)|arabic class|zayed university|\baud\b|\baus\b|middlesex|heriot|manipal|bits pilani|amity|curtin|murdoch|rochester|nyu abu|sorbonne|ajman university|skyline university|canadian university|ut dubai/, "Tuition & Courses"],
  [/vox cinemas|reel cinemas|novo cinemas|roxy|cinema|cinepolis|dubai parks|motiongate|legoland|img worlds|ferrari world|warner bros|yas waterworld|ski dubai|dubai aquarium|burj khalifa|at the top|dubai frame|museum of the future|global village|expo\b|ticketmaster|platinumlist|virgin tickets|bookmyshow|ticket|concert|festival|theatre|theater|comedy|theme park|water ?park|aquaventure|wild wadi|laguna|bowling|billiard|arcade|fun ?city|timezone|kidzania|esports|escape room|karaoke|desert safari|safari|cruise|yacht|dhow|boat tour|zipline|skydive|go ?kart|dubai opera|opera|entertainer/, "Entertainment & Cinema"],
  [/nightclub|night club|lounge|\bbar\b|\bpub\b|brewery|beach club|sky ?views|shisha|hookah|events? tickets|party tickets|ladies night|brunch event|iftar|suhoor|ramadan tent|gala|wedding|banquet|birthday|celebration|event ticket|dinner event/, "Dining Out Events"],
  [/emirates(?! nbd| islamic| bank| id| gas| nbd)\b|flydubai|etihad airways|etihad\b|air arabia|airline|airways|air india|indigo|spicejet|\bpia\b|saudia|qatar airways|turkish airlines|british airways|lufthansa|ryanair|easyjet|wizz|jet2|skyscanner|kayak|expedia|trip\.com|travel|tours?\b|holidays|visa cent|vfs|bls international|cleartrip|makemytrip|yatra|musafir|almosafer|flyin|wego|rehlat|tripadvisor|duty ?free|airport|dubai airport|flight|luggage|samsonite|travelex|forex|currency exchange/, "Travel & Flights"],
  [/booking\.com|airbnb|agoda|hotel|resort|hostel|motel|marriott|hilton|hyatt|ihg|accor|rotana|jumeirah|atlantis|address hotel|four seasons|ritz|shangri|sofitel|novotel|ibis|radisson|millennium|holiday inn|stay\b|inn\b|suites|lodge|villa booking|vacation rental/, "Hotels"],
  [/sephora|faces\b|nice one|bath ?& ?body|body shop|kiko|mac cosmetics|huda|charlotte tilbury|salon|spa\b|barber|beauty|nails?\b|hair|cosmetic|makeup|make-up|skin|aesthetic|waxing|massage|facial|threading|grooming|haircut|gents salon|ladies salon|toni ?& ?guy|tony ?& ?guy|perfumery|lashes|brow|blow dry|mani|pedi|bridal makeup|laser/, "Salon & Beauty"],
  [/hobby|hobbies|craft|art class|art studio|pottery|painting|music class|guitar|piano|photography|dance|dance class|chess|lego|hobby lobby|michaels|craft store|model kit|rc hobby|fishing|camping|hiking|outdoor store|sports gear|pet|pets|petshop|pet shop|petzone|pet zone|vet\b|veterinary|dubai pet|aquarium shop|game store|board game|book club|gaming|steam|playstation|nintendo|games?\b/, "Hobbies"],
  [/charity|zakat|zakah|sadaqah|sadaqa|donat|red crescent|dubai cares|orphan|waqf|masjid|mosque|fidya|kaffarah|ngo|foundation|tarahum|beit al khair|bait al khair|mbrf|ehsan|relief|unicef|unhcr|wfp|oxfam|save the children|msf|alms|fundrais|crowdfund|gofundme|ketto|milaap|temple|church|gurudwara/, "Donations & Charity"],
  [/tabby|tamara|postpay|spotii|cashew|payflex|bnpl|buy now pay later|pay in (3|4)|split payment|installment plan|instalment plan|pay later/, "BNPL"],
  [/credit card (payment|repay|settle|bill)|card payment|card repayment|card settlement|\bcc payment|payment to card|cc bill|autopay card|card bill|cc settlement/, "Credit Card Payments"],
  [/\bemi\b|loan|mortgage|instalment|installment|finance (company|payment)|personal loan|home loan|overdraft|tawarruq|murabaha|repayment|debt|amortization|liability/, "Loan & EMI"],
  [/sarwa|baraka|stashaway|wahed|equiti|interactive brokers|etoro|trading 212|robinhood|\bdfm\b|\badx\b|brokerage|investment|invest\b|mutual fund|\betf\b|sukuk|gold bar|gold coin|gold purchase|kitco|bullion|crypto|bitcoin|binance|coinbase|bitoasis|rain financial|kraken|stocks?\b|shares?\b|securities|portfolio|real estate fund|reit/, "Investments"],
  [/savings account|fixed deposit|term deposit|savings goal|auto-?save|round up|piggy|goal transfer|transfer to savings|savings transfer|pension|provident|end of service|eosb|nafis|retirement|emergency fund|rainy day|vault|pot\b|saving\b|savings\b|deposit to savings/, "Savings"],
  [/atm\b|cash withdrawal|cash wd|cash w\/d|cash advance|withdrawal|cash out|cardless cash|cash deposit/, "ATM Withdrawals"],
  [/transfer|trf|iban|c2c|ift\b|fast fund|fund transfer|wire|bank to bank|account to account|sent to|received from|p2p|payment to|payment from|raast|aani|instant payment|beneficiary|\bneft\b|\bimps\b|\bupi\b|cheque deposit|chq deposit|cheque\b|chq\b/, "Transfers"],
  [/mall|centre|center|plaza|store\b|stores\b|shop\b|shopping|\bpos\b|retail|trading|\bllc\b|emporium|souk|dragon mart|karama market|outlet|dubai festival|ibn battuta|deira city|city centre|mercato|mall of the emirates|\bmoe\b|dubai mall|yas mall|marina mall|dalma|al wahda|nakheel|boxpark|city walk|citywalk|the beach|jbr walk|bluewaters|wafi|burjuman|bur juman|town centre|sahara centre|mirdif|daiso|miniso|market|hyper|bazaar|bazar|wholesale|supply|traders|general trading|enterprises|est\b|establishment|co\b|company/, "Malls & General POS"]
];

// Normalise a raw statement descriptor into something the rules and the learner can match.
export function cleanMerchant(raw: string): string {
  let s = String(raw || "").toLowerCase();
  s = s.replace(/\b(pos|purchase|debit card|card purchase|point of sale|ecom|ecommerce|intl|international|visa|mastercard|pur|auth|ref|txn|trx|tran|apple pay|google pay|samsung pay|contactless|mada|dr|cr)\b/g, " ");
  s = s.replace(/\b(dubai|abu dhabi|sharjah|ajman|rak|fujairah|umm al quwain|uae|are|dxb|auh|shj)\b/g, " ");
  s = s.replace(/[#*_\\|:;,()\[\]{}"`~^<>=!?$%]+/g, " ");
  s = s.replace(/\b\d{3,}\b/g, " ");
  return s.replace(/\s+/g, " ").trim();
}

export function merchantKey(raw: string): string {
  return cleanMerchant(raw).replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim().split(" ").slice(0, 3).join(" ");
}

export type Learned = Record<string, string>;

// Keep the rules testable and shared between the browser and the server.
// Checked before the UAE reference list: payment-app and channel names that would otherwise match a shop word.
const PRIORITY: [RegExp, string][] = [
  [/\bcafe\b|\bcaf\u00e9\b|\bcoffee\b|\bkarak\b|\bchai\b|\btea house\b/, "Cafes & Coffee"],
  [/apple\.com\/bill|apple com bill|itunes|icloud|google play|google \*/, "Apps & Cloud"],
  [/\batm\b|cash withdrawal|cash advance/, "ATM Withdrawals"],
  [/instashop/, "Groceries"],
  [/vox cinemas|reel cinemas|novo cinemas|cinepolis|\bcinemas?\b|ice rink|ice skating|dubai parks|motiongate|legoland|ski dubai/, "Entertainment & Cinema"],
  [/^(emirates nbd|enbd|adcb|mashreq|mashreq bank|fab|first abu dhabi bank|rakbank|cbd|dubai islamic bank|dib)$/, "Uncategorized"],
  [/amazon prime|prime video/, "Streaming"],
  [/booking\.com|booking com|agoda|airbnb/, "Hotels"],
  [/carrefour|lulu hyper|spinneys|waitrose|choithrams/, "Groceries"],
];

export function normalizeCategory(merchant: string, suggested?: string, learned?: Learned): string {
  const key = merchantKey(merchant);
  if (learned && key && learned[key] && CATEGORIES.includes(learned[key])) return learned[key];
  const cleaned = cleanMerchant(merchant);
  const sug = String(suggested || "").trim().toLowerCase();
  const incomeHit = ["Salary","Freelance & Side Income","Bonus","Refunds & Cashback","Family Support Received","Other Income"].find(k => k.toLowerCase() === sug);
  if (incomeHit) return incomeHit;
  for (const [re, cat] of PRIORITY) if (re.test(cleaned)) return cat;
  const refHit = refMatch(String(merchant || "")) || refMatch(cleaned);
  if (refHit && CATEGORIES.includes(refHit)) return refHit;
  for (const [re, cat] of RULES) if (re.test(cleaned)) return cat;
  const c = String(suggested || "").trim();
  const exact = CATEGORIES.find(k => k.toLowerCase() === c.toLowerCase());
  if (exact) return exact;
  if (ALIAS[c.toLowerCase()]) return ALIAS[c.toLowerCase()];
  // Last resort: a store, mall, POS or trading name is shopping, not "Other".
  if (/\b(store|stores|mall|shop|boutique|trading|gallery|collection|outlet|centre|center|market)\b/.test(cleaned)) return "Malls & General POS";
  return "Uncategorized";
}

const LEARN_KEY = "habibi_cat_rules";
export function loadLearned(): Learned {
  try { return JSON.parse(window.localStorage.getItem(LEARN_KEY) || "{}") || {}; } catch { return {}; }
}
export function learnCategory(merchant: string, category: string): Learned {
  const learned = loadLearned();
  const key = merchantKey(merchant);
  if (key) learned[key] = category;
  try { window.localStorage.setItem(LEARN_KEY, JSON.stringify(learned)); } catch {}
  return learned;
}

// A plain-text dump of the category list, used for the README and the in-app "Categories" help screen.
export function categoryListText(): string {
  const groups: Record<string, string[]> = {};
  for (const c of CATEGORY_DEFS) (groups[c.group] = groups[c.group] || []).push(c.name);
  return Object.entries(groups).map(([g, items]) => `${g}: ${items.join(", ")}`).join("\n");
}

