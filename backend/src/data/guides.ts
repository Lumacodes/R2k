export type GuideLanguage = 'English' | 'Hindi' | 'Bengali' | 'Others';

export interface TourGuide {
  id: string;
  name: string;
  avatar: string;
  category: string;
  languages: GuideLanguage[];
  rating: number;
  reviewCount: number;
  distanceKm: number;
  experienceYears: number;
  verifiedTours: number;
  hourlyRate: number;
  trustScore: number;
  specialties: string[];
  bio: string;
  phone: string;
  whatsapp: boolean;
  tags: ('Popular' | 'Budget-friendly' | 'Quick trip' | 'Top rated' | 'New')[];
}

const HOURLY = 500;

const a = (id: string) => `https://images.unsplash.com/${id}?w=200&h=200&fit=crop`;

export const GUIDES: TourGuide[] = [
  { id: 'g1',  name: 'Rajesh Kumar',     avatar: a('photo-1507003211169-0a1dd7228f2d'), category: 'Heritage Walks',   languages: ['English','Hindi','Bengali'], rating: 4.8, reviewCount: 127, distanceKm: 1.2, experienceYears: 5, verifiedTours: 234, hourlyRate: HOURLY, trustScore: 87, specialties: ['Heritage','Architecture','Off-beat'], bio: 'Local Kolkata historian leading heritage walks for over 5 years.', phone: '+91 98300 12345', whatsapp: true,  tags: ['Popular','Budget-friendly'] },
  { id: 'g2',  name: 'Priya Sharma',     avatar: a('photo-1494790108377-be9c29b29330'), category: 'Food Tours',        languages: ['English','Hindi'],            rating: 4.9, reviewCount: 98,  distanceKm: 2.5, experienceYears: 3, verifiedTours: 156, hourlyRate: HOURLY, trustScore: 92, specialties: ['Street Food','Markets'],          bio: 'Food blogger turned guide. Knows the cheapest, tastiest stalls.',  phone: '+91 98765 43210', whatsapp: true,  tags: ['Top rated','Popular'] },
  { id: 'g3',  name: 'Amit Banerjee',    avatar: a('photo-1500648767791-00dcc994a43e'), category: 'Photography Tours', languages: ['English','Bengali'],          rating: 4.7, reviewCount: 76,  distanceKm: 0.8, experienceYears: 4, verifiedTours: 189, hourlyRate: HOURLY, trustScore: 85, specialties: ['Photography','Sunset Spots'],     bio: 'Award-winning photographer who knows every golden-hour spot.',     phone: '+91 99030 22221', whatsapp: true,  tags: ['Quick trip'] },
  { id: 'g4',  name: 'Soumyajit Ghosh',  avatar: a('photo-1531123897727-8f129e1688ce'), category: 'Durga Puja Tours',  languages: ['English','Bengali'],          rating: 4.9, reviewCount: 211, distanceKm: 3.1, experienceYears: 7, verifiedTours: 410, hourlyRate: HOURLY, trustScore: 96, specialties: ['Durga Puja','Pandal Hopping'],    bio: 'Fourth-generation North-Kolkata guide. Pandal-hopping expert.',    phone: '+91 98301 33344', whatsapp: true,  tags: ['Top rated'] },
  { id: 'g5',  name: 'Neha Mukherjee',   avatar: a('photo-1438761681033-6461ffad8d80'), category: 'Cultural Tours',    languages: ['English','Bengali','Others'], rating: 4.8, reviewCount: 145, distanceKm: 1.5, experienceYears: 6, verifiedTours: 287, hourlyRate: HOURLY, trustScore: 91, specialties: ['Tagore','Literature','Music'],     bio: 'Lit-grad with deep love for Tagore — also speaks French.',          phone: '+91 98744 11102', whatsapp: true,  tags: ['Popular'] },
  { id: 'g6',  name: 'Ravi Shankar',     avatar: a('photo-1492562080023-ab3db95bfbce'), category: 'Heritage Walks',   languages: ['English','Hindi'],            rating: 4.6, reviewCount: 64,  distanceKm: 2.0, experienceYears: 2, verifiedTours: 110, hourlyRate: HOURLY, trustScore: 80, specialties: ['Colonial','Ghats'],                bio: 'Architecture grad guiding the Dalhousie & ghats walk.',           phone: '+91 96741 90021', whatsapp: false, tags: ['New','Budget-friendly'] },
  { id: 'g7',  name: 'Sumana Dey',       avatar: a('photo-1534528741775-53994a69daeb'), category: 'Food Tours',        languages: ['English','Bengali','Hindi'],  rating: 4.9, reviewCount: 178, distanceKm: 1.8, experienceYears: 5, verifiedTours: 296, hourlyRate: HOURLY, trustScore: 94, specialties: ['Bengali Cuisine','Markets'],       bio: 'Cookbook author — runs market-to-thali experiences.',              phone: '+91 96741 22298', whatsapp: true,  tags: ['Top rated','Popular'] },
  { id: 'g8',  name: 'Mohd Rizwan',      avatar: a('photo-1492562080023-ab3db95bfbce'), category: 'Food Tours',        languages: ['English','Hindi','Others'],   rating: 4.7, reviewCount: 81,  distanceKm: 4.0, experienceYears: 8, verifiedTours: 240, hourlyRate: HOURLY, trustScore: 88, specialties: ['Mughlai','Zakaria Street'],        bio: 'Born in Burrabazar — Ramadan / Iftar food walks specialist.',     phone: '+91 98305 78812', whatsapp: true,  tags: ['Popular'] },
  { id: 'g9',  name: 'Lhamo Bhutia',     avatar: a('photo-1517841905240-472988babdf9'), category: 'Cultural Tours',    languages: ['English','Hindi','Others'],   rating: 4.7, reviewCount: 42,  distanceKm: 5.1, experienceYears: 4, verifiedTours: 88,  hourlyRate: HOURLY, trustScore: 84, specialties: ['Chinatown','Tibetan Buddhism'],    bio: 'Guides the Tangra Chinatown & Bhutia Bustee monastery walk.',     phone: '+91 99031 10092', whatsapp: false, tags: ['New','Quick trip'] },
  { id: 'g10', name: 'Sanjay Roy',       avatar: a('photo-1546961342-c7d6cd44d6cf'), category: 'Day-trip Driver',   languages: ['English','Hindi','Bengali'],  rating: 4.6, reviewCount: 311, distanceKm: 0.5, experienceYears: 12,verifiedTours: 612, hourlyRate: HOURLY, trustScore: 90, specialties: ['Sunderbans','Bishnupur'],          bio: 'Insured Innova + English/Hindi-speaking driver-guide.',           phone: '+91 98306 14500', whatsapp: true,  tags: ['Popular'] },
  { id: 'g11', name: 'Ritu Pal',         avatar: a('photo-1488426862026-3ee34a7d66df'), category: 'Photography Tours', languages: ['English','Bengali'],          rating: 4.8, reviewCount: 59,  distanceKm: 2.4, experienceYears: 3, verifiedTours: 122, hourlyRate: HOURLY, trustScore: 86, specialties: ['Street Photography','Trams'],      bio: 'NID grad — leads tram-and-alley photo walks at sunrise.',         phone: '+91 87890 11231', whatsapp: true,  tags: ['New','Quick trip'] },
  { id: 'g12', name: 'Father Joseph',    avatar: a('photo-1519085360753-af0119f7cbe7'), category: 'Heritage Walks',   languages: ['English'],                    rating: 5.0, reviewCount: 24,  distanceKm: 1.0, experienceYears: 15,verifiedTours: 80,  hourlyRate: HOURLY, trustScore: 99, specialties: ['Anglican Church History','St Paul\'s'], bio: 'Retired chaplain offering historical Bow Barracks tours.',         phone: '+91 98300 99099', whatsapp: false, tags: ['Top rated'] },
];

export const GUIDE_HOURLY_RATE = HOURLY;
