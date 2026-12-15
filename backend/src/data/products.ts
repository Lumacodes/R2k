export type ProductCategory = 'textile' | 'art' | 'food' | 'jewellery' | 'book' | 'craft';

export interface SouvenirProduct {
  id: string;
  name: string;
  category: ProductCategory;
  price: number;
  image: string;
  vendor: string;
  area: string;
  description: string;
  rating: number;
  reviews: number;
}

const img = (id: string) => `https://images.unsplash.com/${id}?w=400&h=400&fit=crop`;

export const PRODUCTS: SouvenirProduct[] = [
  { id: 's1',  name: 'Tant Cotton Saree',          category: 'textile',   price: 1200, image: img('photo-1583391733956-6c78276477e2'), vendor: 'Adi Mohini Mohan Kanjilal', area: 'Gariahat',     description: 'Hand-woven Bengal cotton saree with red border, classic Tant weave.',                       rating: 4.8, reviews: 312 },
  { id: 's2',  name: 'Baluchari Silk Stole',       category: 'textile',   price: 1850, image: img('photo-1610030469983-98e550d6193c'), vendor: 'Bishnupur Silk Co-op',     area: 'Gariahat',     description: 'Mythological motifs woven in jacquard silk — from Bishnupur weavers.',                      rating: 4.7, reviews: 142 },
  { id: 's3',  name: 'Kantha Embroidered Cushion', category: 'textile',   price: 650,  image: img('photo-1584100936595-c0654b55a2e2'), vendor: 'Sasha Crafts',             area: 'Mirza Ghalib St', description: 'Running-stitch kantha cushion-cover from Birbhum women SHGs.',                              rating: 4.6, reviews: 88 },
  { id: 's4',  name: 'Patachitra Scroll',          category: 'art',       price: 950,  image: img('photo-1582719471384-894fbb16e074'), vendor: 'Naya Village Artists',      area: 'New Market',   description: 'Hand-painted Bengal scroll painting — folk-tale of Manasa.',                                rating: 4.9, reviews: 56 },
  { id: 's5',  name: 'Sandesh Box (250 g)',        category: 'food',      price: 280,  image: img('photo-1551024601-bec78aea704b'), vendor: 'Balaram Mullick',           area: 'Bhowanipore',  description: 'Assorted nolen-gur sandesh in winter — KC Das also stocks similar.',                        rating: 4.9, reviews: 421 },
  { id: 's6',  name: 'Mishti Doi (Earthen Pot)',   category: 'food',      price: 90,   image: img('photo-1551024601-bec78aea704b'), vendor: 'Mithai Mahal',              area: 'Lake Market',  description: 'Caramel-jaggery sweetened curd in a fired-clay pot.',                                       rating: 4.8, reviews: 199 },
  { id: 's7',  name: 'Darjeeling First Flush 100g',category: 'food',      price: 480,  image: img('photo-1576092768241-dec231879fc3'), vendor: 'Tea Auction Centre',        area: 'Strand Rd',    description: 'March-picked organic first-flush from a Lebong-valley estate.',                             rating: 4.9, reviews: 267 },
  { id: 's8',  name: 'Conch-shell Bangle Pair',    category: 'jewellery', price: 350,  image: img('photo-1611591437281-460bfbe1220a'), vendor: 'Bowbazar Shankha',          area: 'Bowbazar',     description: 'Shankha bangles — Bengali married-woman tradition.',                                        rating: 4.5, reviews: 73 },
  { id: 's9',  name: 'Silver Filigree Earrings',   category: 'jewellery', price: 1100, image: img('photo-1611591437281-460bfbe1220a'), vendor: 'Bhowanipore Silver',        area: 'Bhowanipore',  description: 'Hand-twisted silver wire-work — Cuttack/Murshidabad style.',                                rating: 4.7, reviews: 51 },
  { id: 's10', name: 'Rabindranath Poetry — English Edition', category: 'book', price: 320, image: img('photo-1543002588-bfa74002ed7e'), vendor: 'College Street Book Stall', area: 'College Street', description: '“Gitanjali” — Visva-Bharati paperback, prefaced by W. B. Yeats.',                            rating: 4.9, reviews: 188 },
  { id: 's11', name: 'Kolkata City Guide 2026',    category: 'book',      price: 450,  image: img('photo-1543002588-bfa74002ed7e'), vendor: 'Oxford Bookstore',          area: 'Park Street',  description: 'Glossy hardback with neighbourhood maps & food trails.',                                    rating: 4.6, reviews: 92 },
  { id: 's12', name: 'Terracotta Horse (Bankura)', category: 'craft',     price: 380,  image: img('photo-1604608672516-f1b9b1d09095'), vendor: 'Crafts Council of India',   area: 'Lansdowne',    description: 'GI-tagged Bankura horse — symbol of Bengal handicrafts.',                                   rating: 4.8, reviews: 110 },
  { id: 's13', name: 'Dokra Tribal Lamp',          category: 'craft',     price: 850,  image: img('photo-1604608672516-f1b9b1d09095'), vendor: 'Tribal Arts Bengal',        area: 'New Market',   description: 'Lost-wax brass casting from Bankura/Burdwan tribal artisans.',                              rating: 4.7, reviews: 64 },
  { id: 's14', name: 'Bengali Sweet Hamper',       category: 'food',      price: 999,  image: img('photo-1551024601-bec78aea704b'), vendor: 'KC Das',                    area: 'Esplanade',    description: 'Rasgulla, sandesh, mishti doi & langcha — traveller hamper.',                               rating: 4.9, reviews: 503 },
  { id: 's15', name: 'Jamdani Saree (Cotton)',     category: 'textile',   price: 2400, image: img('photo-1610030469983-98e550d6193c'), vendor: 'Tantuja',                   area: 'Dakshinapan',  description: 'Government-emporium hand-woven Jamdani — supports artisans directly.',                      rating: 4.8, reviews: 158 },
];
