// The channel. Edit this file to change what plays.
// Source: official videos on YouTube's Nigeria charts, 25 December 2026.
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
  ["ANp2nmezljU", "Calculate II", "Kidd Carder & Young Jonn"]
];
const freeAddress = location.hostname.endsWith(".vercel.app");
window.CHANNEL = everything
  .filter(([, , , needsOwn]) => !(needsOwn && freeAddress))
  .map(([id, title, artist]) => ({ id, title, artist }));

// Today's picks. The first three that can play are shown. Keep each reason to one line.
window.PICKS = [
  { id: "jPFXFGStPtc", why: "Seyi Vibez and Burna Boy together. It was No. 1 on YouTube's Nigeria trending chart on Christmas Day." },
  { id: "8eP2y9CqhlQ", why: "Tanzania's Jux with Tiwa Savage and Shoday, for when you want more than Lagos." },
  { id: "5ss6BhWFsP8", why: "Omah Lay heads home and brings Gunna. Only its second week on the chart." },
  { id: "m-w-Dj8ebvk", why: "Highlife from Flavour, new on Nigeria's video chart this week." }
].filter(p => window.CHANNEL.some(v => v.id === p.id)).slice(0, 3);

// This week's Top 10, No. 1 first. The first ten that can play are used.
// Week 1 is our own starting order, and the page says so. Never show it as a vote result.
window.TOP10 = [
  "8eP2y9CqhlQ", "m-w-Dj8ebvk", "g3uqE1JHlNU", "5ss6BhWFsP8", "3g6deNjbuxs", "2ZTcvsdMR1c",
  "ARtrZET7XSA", "rRjtTx49hkc", "DeJqNTY6j0I", "3-MyZbca1Qc", "GtTL76wmp7U"
].filter(id => window.CHANNEL.some(v => v.id === id)).slice(0, 10);

// This week's rising artist. Check every fact before changing it.
// Every artist needs `links`: their own profile on each service they use. Open each one and
// match its songs first, because other people share names. Leave out only what does not exist.
// Sources: thenativemag.com "These Rising Acts Could Take Over 2026" (16 June 2026),
// turntablecharts.com and notjustok.com on the debut EP (17 and 18 April 2026).
window.SPOTLIGHT = {
  name: "Kidd Carder",
  about: "A singer and rapper from Nigeria. The debut EP, Before I Blow, came out in April. In June, NATIVE magazine named Kidd Carder among the rising acts that could take over 2026.",
  links: {
    spotify: "https://open.spotify.com/artist/3XpBO9TZxfQtfKXg8guWYI",
    applemusic: "https://music.apple.com/gb/artist/kidd-carder/1547714623",
    youtubemusic: "https://music.youtube.com/channel/UCtTXu-GxtUnbNU1hfUMgCoA",
    soundcloud: "https://soundcloud.com/kiddcarder",
    amazonmusic: "https://music.amazon.co.uk/artists/B08SBHFKTS/kidd-carder"
  },
  videos: ["4u5QGca30BM", "5TUNZ6jIJck", "ANp2nmezljU"]
};
