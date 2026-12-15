export type PlaceCategory = 'heritage' | 'temple' | 'food' | 'market' | 'park' | 'museum' | 'river' | 'culture' | 'shopping' | 'offbeat';

export interface PlaceHazardAlert {
  type: 'flood' | 'scam' | 'construction' | 'crowd';
  severity: 'critical' | 'warning';
  title: string;
  message: string;
  actionAdvice: string;
}

export interface KolkataPlace {
  id: string;
  name: string;
  area: string;
  category: PlaceCategory;
  emoji: string;
  image: string;
  latLng: { lat: number; lng: number };
  entryFee: number;
  bestTime: string;
  duration: string;
  description: string;
  trending?: boolean;
  hazardAlert?: PlaceHazardAlert;
}

export const CATEGORY_META: Record<PlaceCategory, { label: string; color: string; bg: string; emoji: string }> = {
  heritage:  { label: 'Heritage',  color: '#7C3AED', bg: '#EDE9FE', emoji: '🏛️' },
  temple:    { label: 'Temple',    color: '#F59E0B', bg: '#FEF3C7', emoji: '🛕' },
  food:      { label: 'Food',      color: '#EF4444', bg: '#FEE2E2', emoji: '🍛' },
  market:    { label: 'Market',    color: '#0EA5E9', bg: '#E0F2FE', emoji: '🛒' },
  park:      { label: 'Park',      color: '#10B981', bg: '#D1FAE5', emoji: '🌳' },
  museum:    { label: 'Museum',    color: '#6366F1', bg: '#E0E7FF', emoji: '🏺' },
  river:     { label: 'Riverfront',color: '#06B6D4', bg: '#CFFAFE', emoji: '🌅' },
  culture:   { label: 'Culture',   color: '#EC4899', bg: '#FCE7F3', emoji: '🎭' },
  shopping:  { label: 'Shopping',  color: '#F97316', bg: '#FFEDD5', emoji: '🛍️' },
  offbeat:   { label: 'Offbeat',   color: '#8B5CF6', bg: '#EDE9FE', emoji: '✨' },
};

const img = (id: string) => `https://images.unsplash.com/${id}?w=400&h=300&fit=crop`;

export const TRENDING_PLACE_IDS = ['p1', 'p2', 'p4', 'p5', 'p9', 'p13'];

export const KOLKATA_PLACES: KolkataPlace[] = [
  { id: 'p1',  name: 'Victoria Memorial',         area: 'Maidan',        category: 'heritage', emoji: '🏛️', image: '/places/victoria-memorial.jpg', latLng: { lat: 22.5448, lng: 88.3426 }, entryFee: 30,  bestTime: '10 AM – 5 PM',  duration: '2 hrs',     description: 'White marble Raj-era monument with 25 galleries.', trending: true },
  {
    id: 'p2',
    name: 'Howrah Bridge',
    area: 'Howrah',
    category: 'heritage',
    emoji: '🌉',
    image: '/places/howrah-bridge.jpg',
    latLng: { lat: 22.5851, lng: 88.3468 },
    entryFee: 0,
    bestTime: 'Sunrise / sunset',
    duration: '30 min',
    description: 'Iconic cantilever bridge over the Hooghly.',
    trending: true,
    hazardAlert: {
      type: 'flood',
      severity: 'warning',
      title: '🌊 Waterlogging & Strand Road Traffic Delay',
      message: 'Heavy rain has flooded Strand Road approach near Howrah Station. Traffic is delayed by 35–45 minutes.',
      actionAdvice: 'Use the Kolkata Green Line Metro or Hooghly River Ferry from Babughat to bypass traffic.',
    },
  },
  { id: 'p3',  name: 'Mullick Ghat Flower Market',area: 'Howrah',        category: 'market',   emoji: '💐', image: '/places/mullick-ghat-flower-market.jpg',  latLng: { lat: 22.5808, lng: 88.3464 }, entryFee: 0,   bestTime: '5 – 8 AM',     duration: '1 hr',      description: "Asia's largest wholesale flower market under Howrah Bridge." },
  { id: 'p4',  name: 'Indian Museum',             area: 'Park Street',   category: 'museum',   emoji: '🦴', image: '/places/indian-museum.jpg', latLng: { lat: 22.5587, lng: 88.3514 }, entryFee: 75,  bestTime: '11 AM – 5 PM', duration: '2.5 hrs',   description: "India's oldest museum (1814) with Egyptian mummy & dinosaur fossils.", trending: true },
  { id: 'p5',  name: 'Park Street',               area: 'Park Street',   category: 'food',     emoji: '🍛', image: '/places/park-street.jpg',  latLng: { lat: 22.5530, lng: 88.3517 }, entryFee: 0,   bestTime: '12 PM onwards', duration: '2 hrs',    description: 'Legendary food street since the 1960s — kathi rolls, chelo kebab, jazz cafes.', trending: true },
  { id: 'p6',  name: 'Princep Ghat',              area: 'Princep Ghat',  category: 'river',    emoji: '🌅', image: '/places/princep-ghat.jpg', latLng: { lat: 22.5586, lng: 88.3326 }, entryFee: 0,   bestTime: 'Sunset',       duration: '1.5 hrs',   description: 'Palladian-style monument and riverside promenade.' },
  { id: 'p7',  name: 'Eden Gardens',              area: 'Maidan',        category: 'park',     emoji: '🏏', image: '/places/eden-gardens.jpg', latLng: { lat: 22.5645, lng: 88.3433 }, entryFee: 0,   bestTime: 'Match days',   duration: '2 hrs',     description: 'Historic cricket stadium and surrounding gardens.' },
  {
    id: 'p8',
    name: 'New Market (Hogg Market)',
    area: 'New Market',
    category: 'shopping',
    emoji: '🛍️',
    image: '/places/new-market-hogg-market.jpg',
    latLng: { lat: 22.5638, lng: 88.3517 },
    entryFee: 0,
    bestTime: '11 AM – 8 PM',
    duration: '2 hrs',
    description: 'Victorian-era market — 2,000+ stalls of clothes, leather, sweets.',
    hazardAlert: {
      type: 'scam',
      severity: 'warning',
      title: '⚠️ Unofficial Shopping Touts & Price Gouging Alert',
      message: 'Aggressive unauthorized middlemen (touts) outside New Market target tourists claiming 70% discounts while charging 300% commission.',
      actionAdvice: 'Politely walk past touts. Head straight to state co-op outlets inside Hogg Market like Biswa Bangla or Manjusha.',
    },
  },
  {
    id: 'p9',
    name: 'Kalighat Kali Temple',
    area: 'Kalighat',
    category: 'temple',
    emoji: '🛕',
    image: '/places/kalighat-kali-temple.jpg',
    latLng: { lat: 22.5197, lng: 88.3422 },
    entryFee: 0,
    bestTime: '5 – 9 AM',
    duration: '1.5 hrs',
    description: 'One of the 51 Shakti Peethas, the very temple Kolkata is named after.',
    trending: true,
    hazardAlert: {
      type: 'scam',
      severity: 'critical',
      title: '🚨 Mandatory Priest VIP Fee & Puja Scam Reported',
      message: 'Unauthorized priest intermediaries (pandas) intercept tourists, claiming general entry takes 5 hours and demanding ₹500–2,000 for VIP darshan.',
      actionAdvice: 'General temple queue entry is 100% FREE. Proceed directly to the temple inner queue without paying any intermediary.',
    },
  },
  { id: 'p10', name: 'Dakshineswar Kali Temple',  area: 'Dakshineswar',  category: 'temple',   emoji: '🛕', image: '/places/dakshineswar-kali-temple.jpg', latLng: { lat: 22.6553, lng: 88.3577 }, entryFee: 0,   bestTime: '6 – 12 PM',    duration: '2 hrs',     description: 'Vivekananda-era temple complex on the Hooghly.' },
  { id: 'p11', name: 'Belur Math',                area: 'Belur',         category: 'temple',   emoji: '🛕', image: '/places/belur-math.jpg', latLng: { lat: 22.6326, lng: 88.3568 }, entryFee: 0,   bestTime: '6 AM – 12 PM', duration: '1.5 hrs',   description: 'HQ of Ramakrishna Mission — synthesis of all faiths in one architecture.' },
  { id: 'p12', name: 'Kumartuli Idol Makers',     area: 'Kumartuli',     category: 'culture',  emoji: '🎨', image: '/places/kumartuli-idol-makers.jpg', latLng: { lat: 22.6019, lng: 88.3666 }, entryFee: 0,   bestTime: 'Aug – Oct',    duration: '1 hr',      description: 'Pre-Durga-Puja workshop alleys where the goddesses are sculpted.' },
  {
    id: 'p13',
    name: 'College Street + Coffee House',
    area: 'College Street',
    category: 'culture',
    emoji: '📚',
    image: '/places/college-street-coffee-house.jpg',
    latLng: { lat: 22.5762, lng: 88.3633 },
    entryFee: 0,
    bestTime: '11 AM – 7 PM',
    duration: '2 hrs',
    description: "Asia's largest second-hand book market + the legendary Indian Coffee House.",
    trending: true,
    hazardAlert: {
      type: 'construction',
      severity: 'warning',
      title: '🚧 Metro Line Drainage Civil Construction',
      message: 'Road digging near MG Road crossing has restricted vehicular lanes. Heavy pedestrian traffic.',
      actionAdvice: 'Disembark at Central Metro Station and take a 4-minute walk to College Street.',
    },
  },
  { id: 'p14', name: 'Marble Palace',             area: 'Bowbazar',      category: 'heritage', emoji: '🏛️', image: '/places/marble-palace.jpg', latLng: { lat: 22.5890, lng: 88.3607 }, entryFee: 0,   bestTime: '10 AM – 4 PM', duration: '1.5 hrs',   description: '19th-century Italian-marble mansion — free with 24 hrs notice.' },
  { id: 'p15', name: 'Science City',              area: 'EM Bypass',     category: 'museum',   emoji: '🔬', image: img('photo-1576086213369-97a306d36557'), latLng: { lat: 22.5384, lng: 88.3946 }, entryFee: 80,  bestTime: '10 AM – 6 PM', duration: '3 hrs',     description: "India's largest science museum — great for families." },
  { id: 'p16', name: 'South City Mall',           area: 'Jadavpur',      category: 'shopping', emoji: '🛍️', image: img('photo-1481437156560-3205f6a55735'), latLng: { lat: 22.5021, lng: 88.3636 }, entryFee: 0,   bestTime: '11 AM – 10 PM',duration: '2 hrs',     description: "Eastern India's largest mall." },
  { id: 'p17', name: 'St Paul\'s Cathedral',      area: 'Maidan',        category: 'heritage', emoji: '⛪', image: img('photo-1606146487244-dab53ac6b03c'), latLng: { lat: 22.5447, lng: 88.3498 }, entryFee: 0,   bestTime: '9 AM – 6 PM',  duration: '45 min',    description: 'First episcopal church of the Anglican Church in Asia (1847).' },
  { id: 'p18', name: 'Birla Planetarium',         area: 'Chowringhee',   category: 'museum',   emoji: '🪐', image: '/places/birla-planetarium.jpg', latLng: { lat: 22.5469, lng: 88.3461 }, entryFee: 100, bestTime: '12 – 6 PM',    duration: '1.5 hrs',   description: "One of the world's largest single-domed planetariums." },
  { id: 'p19', name: 'Nicco Park',                area: 'Salt Lake',     category: 'park',     emoji: '🎢', image: '/places/nicco-park.jpg', latLng: { lat: 22.5840, lng: 88.4189 }, entryFee: 250, bestTime: '11 AM – 8 PM', duration: '4 hrs',     description: '"Disneyland of Bengal" — rides, pools, water park.' },
  { id: 'p20', name: 'Alipore Zoo',               area: 'Alipore',       category: 'park',     emoji: '🐅', image: '/places/alipore-zoo.jpg', latLng: { lat: 22.5343, lng: 88.3318 }, entryFee: 50,  bestTime: '9 AM – 4 PM',  duration: '2.5 hrs',   description: "India's oldest formally stated zoological garden (1876)." },
  { id: 'p21', name: 'Botanical Garden',          area: 'Shibpur',       category: 'park',     emoji: '🌳', image: '/places/botanical-garden.jpg',    latLng: { lat: 22.5552, lng: 88.2888 }, entryFee: 100, bestTime: '7 AM – 5 PM',  duration: '3 hrs',     description: 'Home to The Great Banyan — the largest tree-canopy in the world.' },
  { id: 'p22', name: 'Shyambazar 5-Point Crossing',area: 'Shyambazar',   category: 'culture',  emoji: '🚦', image: img('photo-1582719471384-894fbb16e074'), latLng: { lat: 22.6005, lng: 88.3737 }, entryFee: 0,   bestTime: 'Evening',      duration: '30 min',    description: 'Iconic 5-road junction — Subhas Bose statue, trams converge here.' },
  { id: 'p23', name: 'Tagore\'s House (Jorasanko)',area: 'Jorasanko',    category: 'museum',   emoji: '🏠', image: img('photo-1582719471478-e5d8d4f0c0ac'), latLng: { lat: 22.5856, lng: 88.3612 }, entryFee: 60,  bestTime: '10 AM – 5 PM', duration: '1.5 hrs',   description: 'Birthplace of Rabindranath Tagore — now the Rabindra Bharati Museum.' },
  { id: 'p24', name: 'Nakhoda Mosque',            area: 'Bowbazar',      category: 'heritage', emoji: '🕌', image: '/places/nakhoda-mosque.jpg',  latLng: { lat: 22.5810, lng: 88.3577 }, entryFee: 0,   bestTime: 'Outside prayer', duration: '45 min',  description: "Kolkata's principal mosque, modelled on Akbar's tomb at Sikandra." },
  { id: 'p25', name: 'Parasnath Jain Temple',    area: 'Maniktala',     category: 'temple',   emoji: '🛕', image: '/places/parasnath-jain-temple.jpg', latLng: { lat: 22.5896, lng: 88.3819 }, entryFee: 0,   bestTime: '6 AM – 12 PM', duration: '1 hr',      description: 'Mosaic-glass-and-mirror Jain temple from 1867.' },
  { id: 'p26', name: 'St John\'s Church',         area: 'B.B.D. Bagh',   category: 'heritage', emoji: '⛪', image: img('photo-1606146487244-dab53ac6b03c'), latLng: { lat: 22.5708, lng: 88.3464 }, entryFee: 10,  bestTime: '10 AM – 5 PM', duration: '45 min',    description: 'Job Charnock\'s mausoleum and the third-oldest church in the city.' },
  { id: 'p27', name: 'Writer\'s Building',        area: 'B.B.D. Bagh',   category: 'heritage', emoji: '🏢', image: '/places/writers-building.jpg', latLng: { lat: 22.5697, lng: 88.3494 }, entryFee: 0,   bestTime: 'Photography',  duration: '20 min',    description: 'Crimson Italianate seat of the West Bengal government since 1777.' },
];
