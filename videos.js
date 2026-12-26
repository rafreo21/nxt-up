// The channel. Edit this file to change what plays.
// Source: YouTube's Nigeria charts and the artists' own YouTube channels, 25 December 2026.
// Play every new video in the real player on the live address before adding it.
// "own" marks videos whose owners block free vercel.app addresses. They join
// the channel by themselves once the site has its own web address.
const own = true;
const everything = [
  ["jPFXFGStPtc", "Korin", "Seyi Vibez ft. Burna Boy", own],
  ["8eP2y9CqhlQ", "Tension", "Jux, Tiwa Savage & Shoday"],
  ["-vjrBqk-dNo", "Wa", "Asake", own],
  ["m-w-Dj8ebvk", "Igwe", "Flavour"],
  ["wCB-dst6FZM", "If You Like", "BNXN", own],
  ["g3uqE1JHlNU", "African Baddie", "Tiwa Savage"],
  ["odeQgez_Mj4", "Jaiye", "Olamide ft. FOLA", own],
  ["5ss6BhWFsP8", "Back to Lagos", "Omah Lay ft. Gunna"],
  ["3g6deNjbuxs", "Ikebe 3000", "Blaqbonez ft. Asake"],
  ["0AyQkrOcZ6o", "Back 2 U", "Seyi Vibez", own],
  ["DeJqNTY6j0I", "No Case", "Mr P, Jux & Stonebwoy"],
  ["ARtrZET7XSA", "Oh No", "Rema"],
  ["nUfVphx49EY", "Skilful", "Asake", own],
  ["PYbIGuRrWoY", "Inferno", "Peruzzi, Zlatan & Shoday"],
  ["zWkcYx43hXI", "All Over Me", "Lil Kesh & Young Jonn"],
  ["oxf5Ol-QyOw", "Online", "BNXN", own],
  ["rRjtTx49hkc", "B4 B4", "Davido, Mayorkun & FOLA"],
  ["4u5QGca30BM", "Oh My", "Kidd Carder & BNXN"],
  ["_-ORDt_60FM", "Take Away", "Ayo Maff & Naira Marley", own],
  ["fAIejoc4IOw", "Burst My Head", "TML Vibez"],
  ["9-RSo0KqND0", "Natural Viber II", "ODUMODUBLVCK & Osancha"],
  ["Wk0OU6zAdPU", "attention!", "FOLA", own],
  ["ROFZ6p2hMKo", "Paparazzi", "Shoday & FOLA"],
  ["2ZTcvsdMR1c", "Heaven Baby", "Ayra Starr ft. ZAYN"],
  ["_zml7X7qtno", "Akpan Akpari (Remix)", "Seyi Vibez ft. Burna Boy", own],
  ["k1-LohO42UA", "Glass in the Air", "Young Jonn"],
  ["QNc9wBfqjVs", "Ndewo", "Phyno ft. Wande Coal"],
  ["BOJ2bEImkMw", "Mushin", "Terry Apala", own],
  ["6OzP09nC79o", "TEA", "Rema"],
  ["CsX82xwn1gw", "Better", "Balloranking"],
  ["8Xy9p4w-AKc", "GTA", "Seyi Vibez", own],
  ["3-MyZbca1Qc", "Already Falling", "Davido"],
  ["GtTL76wmp7U", "Pretty Girls", "Joeboy"],
  ["xRiw_5aBEjM", "it's over", "FOLA, Bella Shmurda & Zlatan", own],
  ["ti6PpAhojHs", "Big Performer", "Blaqbonez"],
  ["9WBABEUlesg", "Omo Ologo", "Zinoleesky"],
  ["eif6uKC-wNY", "Owo Oluwa", "Kizz Daniel ft. Young Jonn", own],
  ["Ild1M9pDdAU", "Tap Am", "Famous Pluto"],
  ["EuBB0nzlBks", "Eze Yoyo", "David Jones David"],
  ["NCyOpHmh0mA", "Forgiveness", "Asake", own],
  ["h3vLawxCp6c", "Elumelu", "Young Jonn"],
  ["5TUNZ6jIJck", "Big BumBum", "Kidd Carder & Mavo"],
  ["hQs-90UrLAE", "Volume", "Seyi Vibez", own],
  ["GodmYPfMaio", "Who's Dat Girl", "Ayra Starr & Rema"],
  ["IRKXbl304fs", "All Over You", "Deobi", own],
  ["qARrn7G067w", "Laho", "Shallipopi"],
  ["TIRkQPe77J0", "MCBH", "Asake", own],
  ["ANp2nmezljU", "Calculate II", "Kidd Carder & Young Jonn"],
  ["3szd37cj36s", "Easy With Me", "DJ Tunez, Wizkid & ODUMODUBLVCK"],
  ["F5xgw4j_Cbg", "Bendova", "Wendy Shay & Lasmid"],
  ["qAnd4KJI4Dc", "Body Tuff", "TML Vibez & Ruger"],
  ["Uf4p2tAdfrA", "Ara", "Bella Shmurda ft. Olamide"],
  ["Zdn_uJ1zwDs", "Spend Spend", "Kashcoming ft. Mavo"],
  ["hdr9ZrQ7vxk", "Adugbo", "Naira Marley & Zinoleesky"],
  ["OI2IBc5k5Tw", "That Girl", "Darkoo ft. Asake"],
  ["MS7I2kVp0bw", "Colorado", "Johnny Drille, Ayra Starr & Young Jonn"],
  ["eB_aGfqrFE4", "Dance for Jesus", "Fido, Zlatan & ODUMODUBLVCK", own],
  ["j-3-aG2uYCU", "Waist", "Omah Lay"],
  ["5uZ25_etXHk", "Jam", "Fally Ipupa ft. Wizkid"],
  ["RFn82FbGkLQ", "Sailor", "KOJO BLAK & Oxlade"],
  ["THizXD84uuE", "Come Kulosa", "BillionBoi, Shoday & Olamide"],
  ["Sx_mlTy6qQg", "Mofe", "Mavo"],
  ["z22zRnTlgMg", "Gratitude", "Asake", own],
  ["_4K5mtbg9uc", "Eno Easy", "Sarkodie ft. DopeNation"],
  ["98zHFyu0Opk", "DRTY", "Ruger ft. ODUMODUBLVCK", own],
  ["f7ta0mNDCJM", "Bank Alert", "Muyeez, Zerrydl, Ayo Maff & Famous Pluto"],
  ["HmeJU3aYmkE", "CTRL", "Kashcoming ft. Zaylevelten"],
  ["exW0j3KKZKk", "Pepper Me", "KFMD, Qing Madi & Zinoleesky"],
  ["KkDHSWq7XGw", "Alive", "Jorja Smith ft. Wizkid"],
  ["DCyFQHeMqtY", "Artificial Happiness", "Omah Lay"],
  ["qScsIn8UCcM", "2 Factor", "Young Jonn ft. Asake & Focalistic"],
  ["bYYjCa3Jztw", "Tumo Weto", "Mavo"],
  ["18aFcSNplCY", "MMTWGR", "RCee"],
  ["ORKLOxIFRbc", "Your Loss", "Abigail Chams"],
  ["fo7MlimxqFQ", "I Know Who I Be", "Davido, JAZZWRLD & GL_Ceejay"],
  ["lqsAq-8zzR4", "No Issues", "Lasmid & King Promise"],
  ["w-Bbuvgeb20", "Zion", "Teni & Olamide"],
  ["90jy5Jgzb-Y", "Tornado", "Ayra Starr"],
  ["HRfb4NVD8LE", "Chanel", "Blaqbonez ft. Asake"],
  ["wAC8W1r4YCA", "African King", "Wendy Shay"],
  ["fcnDmrtj6Sk", "Dai Dai", "Shakira & Burna Boy"],
  ["FMFOowX0IIs", "Shake That", "Patoranking ft. Ruger"],
  ["ejDp-_J74BM", "UP (Transovania)", "Shallipopi"],
  ["Qog-NiiTYEA", "Business", "Mavo"],
  ["tiECLkpL4WI", "Abiku", "ODUMODUBLVCK ft. mgk"],
  ["o42ayqzuGlM", "Guide", "Boy Muller, Chech & Zlatan"],
  ["cv5chGtfVTg", "Turbulence", "Wizkid & Asake", own],
  ["41GVUPuo_-Q", "Richard Mille", "Vusic ft. Zinoleesky"],
  ["Hx2uxl4LgZw", "Don't Love Me", "Omah Lay"],
  ["zrnbinLrdH4", "On You", "Timi Dre, Joeboy & Oxlade"],
  ["Osqf2uHZ-_k", "Peng Ting", "RCee ft. Oseikrom Sikanii & Kelvin Black"],
  ["PVHveIIaBms", "Maye", "Zaylevelten"],
  ["qCOsfkUKMfI", "Me Too", "Abigail Chams & Harmonize"],
  ["ksnN8PMf30I", "SLICK (Remix)", "Victony ft. Don Toliver & Summer Walker"],
  ["XTLh3XZeVs4", "Joy (Ikweji)", "Diamond Platnumz ft. Jux"],
  ["SOJpE1KMUbo", "Raindance", "Dave ft. Tems"],
  ["PzLr5Ib8pCo", "Gen Z", "Fameye"],
  ["lylSBFp4_Is", "Press Button", "Tekno"],
  ["5F1h38nEI_Q", "Sunita", "Rybeena & TML Vibez"],
  ["BJIK6mKz900", "Na Je", "Falz"],
  ["AdAB6oyq_II", "Gimme Dat Ting", "Davido & NO11"],
  ["dOhSrbzA4bE", "I'm on Fire", "Flavour"],
  ["cLkk7Qn3QS0", "Formation", "Adekunle Gold ft. Olamide"],
  ["yT_AfrHbAyA", "That Girl", "Tyla"],
  ["7JLIK8Fno5o", "Ewor Me", "King Paluta ft. Kwabena Kwabena"],
  ["B5Fkf6_mZNI", "Faith", "Kweku Smoke & Lasmid"],
  ["Mcr0HBoq0-A", "Me Sisi", "DopeNation"],
  ["Qb7WMh36o1U", "Don't Come Too Close II", "Okese1 ft. Darkovibes, Sista Afia & Joey B"],
  ["jNuNS4FgkpI", "Temperature", "Wendy Shay & KiDi"],
  ["jUkcAa_IBU0", "For Everybody", "Burna Boy"],
  ["AdpwSZZuxcE", ".com", "Shallipopi"],
  ["29if9oUl93w", "IGHO", "Zerrydl"],
  ["1s2qrmf0WFs", "M2B", "Mavo"],
  ["AUbqzuTARpo", "Everlasting", "Sarkodie & Shatta Wale"],
  ["KO0AwPbgjgE", "Shonba", "Bella Shmurda"],
  ["ETRbmfLSMhU", "Like Shakira", "Moonshine, Oxlade & Vegedream"],
  ["-l6OUMtyLuQ", "Gorgeous", "Kunmie & Lojay"],
  ["7pr31Jsy9Vw", "Kaluba", "Mayorkun"],
  ["WCzP5AT5zzE", "Kyekyere Me", "Ess Thee Legend ft. RCee"],
  ["pgMAfd4i-P0", "Big Drop", "Cruel Santino ft. Zaylevelten"],
  ["H7dgjIR33dg", "Lala", "Harmonize ft. Abigail Chams"],
  ["adObeMvdRfc", "Connection", "PapaRaZzle"],
  ["prqNqQUWXBE", "Oba", "Asake", own],
  ["PAZ0eGMWhuM", "Back Outside", "BNXN & Sarz", own],
  ["JsS7DPlED7g", "treat u right", "FOLA & Ayra Starr", own],
  ["tMVtv0qOFhQ", "Don't Be Shy", "Yemi Alade ft. Bien", own],
  ["Ps1w8UOVZgo", "Baba", "Hotkeed ft. Zlatan", own],
  ["vLd5xL5_xD4", "Chairman", "Premium Emf", own],
  ["LUEojiBiW1w", "Nights in the Sun", "Odeal ft. Wizkid", own],
  ["Z-lMcYXVuU0", "Muhammad Ali (Can't Relate)", "Ruger", own],
  ["0hBehz8bguU", "Paloma", "Kaestyle & ODUMODUBLVCK", own],
  ["ZkbZ8NQFT0s", "Malaria", "Ayo Maff & Zinoleesky", own],
  ["RQOg16kmFJM", "Worship", "Asake & DJ Snake", own],
  ["_hKuvfH1j_w", "My Healer", "Seyi Vibez & Omah Lay", own],
  ["xgsa2p0lIPY", "Arike", "Kunmie"],
  ["eTWHs68NUEE", "Prisoner", "Kunmie"]
];
const freeAddress = location.hostname.endsWith(".vercel.app");
window.CHANNEL = everything
  .filter(([, , , needsOwn]) => !(needsOwn && freeAddress))
  .map(([id, title, artist]) => ({ id, title, artist }));

// Today's three. The site moves to the next three by itself each day, at midnight in the UK, and starts
// again after the last. Every reason must be true on any day, so leave out chart places and "this week".
const DAYS = [
  [{ id: "8eP2y9CqhlQ", why: "Tanzania meets Lagos." },
   { id: "5ss6BhWFsP8", why: "Omah Lay brings Gunna home." },
   { id: "m-w-Dj8ebvk", why: "Highlife, done properly." }],
  [{ id: "2ZTcvsdMR1c", why: "Lagos meets Bradford." },
   { id: "3g6deNjbuxs", why: "Blaqbonez calls in Asake." },
   { id: "Osqf2uHZ-_k", why: "A newer name from Ghana." }],
  [{ id: "ARtrZET7XSA", why: "Just Rema, no guests." },
   { id: "XTLh3XZeVs4", why: "Two Tanzanian stars, one song." },
   { id: "g3uqE1JHlNU", why: "Tiwa Savage, no guests." }],
  [{ id: "rRjtTx49hkc", why: "Davido, Mayorkun and FOLA." },
   { id: "H7dgjIR33dg", why: "Two big voices from Tanzania." },
   { id: "SOJpE1KMUbo", why: "London meets Lagos." }],
  [{ id: "ksnN8PMf30I", why: "Victony goes worldwide." },
   { id: "7JLIK8Fno5o", why: "Two generations of Ghana." },
   { id: "OI2IBc5k5Tw", why: "London's Darkoo with Asake." }],
  [{ id: "MS7I2kVp0bw", why: "Three stars, one song." },
   { id: "QNc9wBfqjVs", why: "Ndewo is hello in Igbo." },
   { id: "qScsIn8UCcM", why: "Nigeria meets South Africa." }],
  [{ id: "3-MyZbca1Qc", why: "Davido, no guests." },
   { id: "qCOsfkUKMfI", why: "The same pair as Lala." },
   { id: "_4K5mtbg9uc", why: "All Ghana." }],
  [{ id: "ROFZ6p2hMKo", why: "Two from the new wave." },
   { id: "KkDHSWq7XGw", why: "Walsall meets Lagos." },
   { id: "j-3-aG2uYCU", why: "Straight from Port Harcourt." }],
  [{ id: "w-Bbuvgeb20", why: "Teni and Olamide, side by side." },
   { id: "fcnDmrtj6Sk", why: "Colombia meets Nigeria." },
   { id: "lqsAq-8zzR4", why: "Two from Ghana." }],
  [{ id: "cLkk7Qn3QS0", why: "Old label mates, back together." },
   { id: "5uZ25_etXHk", why: "Congo meets Nigeria." },
   { id: "GtTL76wmp7U", why: "Joeboy, no guests." }],
  [{ id: "AdAB6oyq_II", why: "Davido shares the spotlight." },
   { id: "FMFOowX0IIs", why: "Afrobeats with some dancehall." },
   { id: "ORKLOxIFRbc", why: "From Tanzania, in three languages." }],
  [{ id: "k1-LohO42UA", why: "Producer turned singer." },
   { id: "AUbqzuTARpo", why: "Two giants of Ghana." },
   { id: "-l6OUMtyLuQ", why: "Kunmie and Lojay share this one." }],
  [{ id: "90jy5Jgzb-Y", why: "Ayra Starr, no guests." },
   { id: "tiECLkpL4WI", why: "Lagos meets the USA." },
   { id: "3szd37cj36s", why: "DJ Tunez brings the big names." }],
  [{ id: "DeJqNTY6j0I", why: "Nigeria, Tanzania and Ghana." },
   { id: "Sx_mlTy6qQg", why: "A newer name to know." },
   { id: "PzLr5Ib8pCo", why: "Fameye, from Ghana." }],
  [{ id: "6OzP09nC79o", why: "Rema, out of Benin City." },
   { id: "zrnbinLrdH4", why: "Three voices, one song." },
   { id: "yT_AfrHbAyA", why: "She won a Grammy for Water." }],
  [{ id: "fo7MlimxqFQ", why: "Lagos meets South Africa." },
   { id: "RFn82FbGkLQ", why: "Ghana meets Lagos." },
   { id: "xgsa2p0lIPY", why: "From Ajegunle in Lagos." }],
  [{ id: "9-RSo0KqND0", why: "ODUMODUBLVCK with Osancha." },
   { id: "Mcr0HBoq0-A", why: "Twin brothers from Ghana." },
   { id: "ETRbmfLSMhU", why: "With Moonshine, from Montreal." }],
  [{ id: "GodmYPfMaio", why: "Ayra Starr and Rema, together." },
   { id: "B5Fkf6_mZNI", why: "Kweku Smoke and Lasmid, from Ghana." },
   { id: "BJIK6mKz900", why: "Falz left law for music." }],
  [{ id: "qARrn7G067w", why: "Shallipopi, from Benin City." },
   { id: "dOhSrbzA4bE", why: "Flavour, no guests." },
   { id: "f7ta0mNDCJM", why: "Four names on one song." }],
  [{ id: "THizXD84uuE", why: "Three artists, with Olamide." },
   { id: "wAC8W1r4YCA", why: "Wendy Shay, from Ghana." },
   { id: "hdr9ZrQ7vxk", why: "Naira Marley with Zinoleesky." }],
  [{ id: "PYbIGuRrWoY", why: "Peruzzi, Zlatan and Shoday." },
   { id: "WCzP5AT5zzE", why: "Ess Thee Legend with RCee." },
   { id: "Hx2uxl4LgZw", why: "Omah Lay, no guests." }],
  [{ id: "zWkcYx43hXI", why: "Lil Kesh and Young Jonn." },
   { id: "jNuNS4FgkpI", why: "Wendy Shay and KiDi, from Ghana." },
   { id: "AdpwSZZuxcE", why: "Yes, the song is called .com." }],
  [{ id: "jUkcAa_IBU0", why: "Burna Boy, no guests." },
   { id: "Qb7WMh36o1U", why: "Four voices from Ghana." },
   { id: "adObeMvdRfc", why: "Afro fusion from London." }],
  [{ id: "exW0j3KKZKk", why: "Three voices, one song." },
   { id: "F5xgw4j_Cbg", why: "Two from Ghana." },
   { id: "29if9oUl93w", why: "Shallipopi's brother." }],
  [{ id: "Uf4p2tAdfrA", why: "Bella Shmurda calls in Olamide." },
   { id: "7pr31Jsy9Vw", why: "Mayorkun, no guests." },
   { id: "Ild1M9pDdAU", why: "His brothers make music too." }],
  [{ id: "HRfb4NVD8LE", why: "The same pair as Ikebe 3000." },
   { id: "pgMAfd4i-P0", why: "Cruel Santino with Zaylevelten." },
   { id: "CsX82xwn1gw", why: "Balloranking, no guests." }],
  [{ id: "h3vLawxCp6c", why: "More from Young Jonn." },
   { id: "bYYjCa3Jztw", why: "An optometrist turned pop star." },
   { id: "18aFcSNplCY", why: "RCee, raised in Kumasi." }],
  [{ id: "qAnd4KJI4Dc", why: "TML Vibez with Ruger." },
   { id: "DCyFQHeMqtY", why: "More from Omah Lay." },
   { id: "o42ayqzuGlM", why: "Boy Muller, Chech and Zlatan." }],
  [{ id: "ejDp-_J74BM", why: "More from Benin City." },
   { id: "5F1h38nEI_Q", why: "Rybeena and TML Vibez." },
   { id: "Zdn_uJ1zwDs", why: "Kashcoming calls in Mavo." }],
  [{ id: "9WBABEUlesg", why: "Zinoleesky, no guests." },
   { id: "ANp2nmezljU", why: "Kidd Carder with Young Jonn." },
   { id: "PVHveIIaBms", why: "Zaylevelten, no guests." }]
];
const ukDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(new Date());
const daysSince = Math.round((Date.parse(ukDay) - Date.parse("2026-12-25")) / 864e5);
window.PICKS = DAYS[((daysSince % DAYS.length) + DAYS.length) % DAYS.length].filter(p => window.CHANNEL.some(v => v.id === p.id));

// This week's Top 10, No. 1 first. The first ten that can play are used.
// Week 1 is our own starting order, and the page says so. Never show it as a vote result.
window.TOP10 = [
  "8eP2y9CqhlQ", "m-w-Dj8ebvk", "g3uqE1JHlNU", "5ss6BhWFsP8", "3g6deNjbuxs", "2ZTcvsdMR1c",
  "ARtrZET7XSA", "rRjtTx49hkc", "DeJqNTY6j0I", "3-MyZbca1Qc", "GtTL76wmp7U"
].filter(id => window.CHANNEL.some(v => v.id === id)).slice(0, 10);

// Spotlight artists. Fans pick next week's from three of these, and the change happens by itself on
// Monday. The first is where it all began. Add new artists at the end and never change a `key`.
// Check every fact before adding one, and leave out anything that will be untrue in a month.
// Every artist needs `links`: their own profile on each service they use. Open each one and match its
// songs first, because other people share names. Leave out only what does not exist or is not certain.
// The picture comes live from the Spotify link, so check that link opens the right person. No picture, no
// place: the site leaves out anyone Spotify has no picture for.
// `videos` must also be in the channel above. The first one plays when fans are choosing.
window.ARTISTS = [
  {
    // thenativemag.com "These Rising Acts Could Take Over 2026" (16 June 2026), turntablecharts.com
    // and notjustok.com on the debut EP (17 and 18 April 2026).
    key: "kidd-carder", name: "Kidd Carder", line: "A singer and rapper from Nigeria.",
    about: "Singer and rapper from Nigeria. Start with the EP Before I Blow.",
    links: {
      spotify: "https://open.spotify.com/artist/3XpBO9TZxfQtfKXg8guWYI",
      applemusic: "https://music.apple.com/gb/artist/kidd-carder/1547714623",
      youtubemusic: "https://music.youtube.com/channel/UCtTXu-GxtUnbNU1hfUMgCoA",
      soundcloud: "https://soundcloud.com/kiddcarder",
      amazonmusic: "https://music.amazon.com/artists/B08SBHFKTS/kidd-carder"
    },
    videos: ["4u5QGca30BM", "5TUNZ6jIJck", "ANp2nmezljU"]
  },
  {
    // thenativemag.com (16 June 2026), dazeddigital.com interview (spring 2026).
    key: "zaylevelten", name: "Zaylevelten", line: "A rapper from Nigeria's new school.",
    about: "Rapper from Nigeria. Start with then 1t g0t crazy.",
    links: {
      spotify: "https://open.spotify.com/artist/6eEW31SqGa8zKe3ibfTCdH",
      applemusic: "https://music.apple.com/gb/artist/zaylevelten/1718414006",
      youtubemusic: "https://music.youtube.com/channel/UC4TqE_tjWvYkqyWx5SVuyBQ",
      soundcloud: "https://soundcloud.com/aizay-outre",
      amazonmusic: "https://music.amazon.co.uk/artists/B0CNZKKH9S/zaylevelten"
    },
    videos: ["PVHveIIaBms", "HmeJU3aYmkE", "pgMAfd4i-P0"]
  },
  {
    // ghanaplug.com on Apple Music Up Next (April 2026). No Amazon Music page found.
    key: "rcee", name: "RCEE", line: "From Ghana. Raised in Kumasi, based in Accra.",
    about: "From Kumasi, Ghana. Start with How Did We Get Here?",
    links: {
      spotify: "https://open.spotify.com/artist/5aMc9Z99UvAnSOGYAlZsHb",
      applemusic: "https://music.apple.com/gb/artist/rcee/1609472332",
      youtubemusic: "https://music.youtube.com/channel/UCkqnRC7SFUQ9A-B6L4VtW1g",
      soundcloud: "https://soundcloud.com/rcee-sc"
    },
    videos: ["Osqf2uHZ-_k", "18aFcSNplCY", "WCzP5AT5zzE"]
  },
  {
    // musicinafrica.net (August 2026). The SoundCloud pages with this name have no songs on them.
    key: "abigail-chams", name: "Abigail Chams", line: "From Tanzania. Sings in English, Swahili and French.",
    about: "From Tanzania. Sings in English, Swahili and French.",
    links: {
      spotify: "https://open.spotify.com/artist/3jFSzxz2HWuQ7fDishuCE8",
      applemusic: "https://music.apple.com/gb/artist/abigail-chams/1474194821",
      youtubemusic: "https://music.youtube.com/channel/UCWvWr2aHMQ67wN8U3ewt1fQ",
      amazonmusic: "https://music.amazon.co.uk/artists/B0B3F5LNWT/abigail-chams"
    },
    videos: ["ORKLOxIFRbc", "qCOsfkUKMfI", "H7dgjIR33dg"]
  },
  {
    // pulse.ng on Billboard (26 November 2025), okayafrica.com (20 July 2026).
    // Amazon Music has a Mavo page, but it is not certain that it is the same person.
    key: "mavo", name: "Mavo", line: "From Nigeria. Optometrist turned pop star.",
    about: "Optometrist turned pop star. Start with Escaladizzy.",
    links: {
      spotify: "https://open.spotify.com/artist/1VBjib1ykqXxss9Tw5YuR9",
      applemusic: "https://music.apple.com/gb/artist/mavo/1680875385",
      youtubemusic: "https://music.youtube.com/channel/UCj2_n_6q1dk5aG-cZ1Drdmg",
      soundcloud: "https://soundcloud.com/mavo-sc"
    },
    videos: ["Sx_mlTy6qQg", "bYYjCa3Jztw", "1s2qrmf0WFs"]
  },
  {
    // pulse.ng (5 March 2025), musicinafrica.net, interspacemusic.com and bellanaija.com (August 2026).
    key: "kunmie", name: "Kunmie", line: "From Ajegunle in Lagos.",
    about: "From Ajegunle in Lagos. Start with Arike.",
    links: {
      spotify: "https://open.spotify.com/artist/5PvHPCv7xxX9KclR4sJfoF",
      applemusic: "https://music.apple.com/gb/artist/kunmie/1796590207",
      youtubemusic: "https://music.youtube.com/channel/UCZ2oVQjkU-1XRMv_FfHUITA",
      soundcloud: "https://soundcloud.com/kunmie-sc",
      amazonmusic: "https://music.amazon.com/artists/B0842BN7CC/kunmie"
    },
    videos: ["xgsa2p0lIPY", "-l6OUMtyLuQ", "eTWHs68NUEE"]
  }
];
