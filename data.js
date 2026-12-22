// All balance numbers live here.
export const BOSS_TIME = 300
export const MAX_ENEMIES = 260
export const MAX_WEAPON = 6
export const MAX_PASSIVE = 5
export const SLOTS = 4

export const STATS = {
  hop: { name: 'Số lần nảy', digits: 0 },
  dmg: { name: 'Sát thương', digits: 0 },
  cd: { name: 'Hồi chiêu', digits: 2, unit: 's' },
  size: { name: 'Tầm đánh', digits: 1, unit: 'm' },
  n: { name: 'Số lượng', digits: 0 },
  pierce: { name: 'Xuyên', digits: 0 },
}

// Skill damage grows with the player's level, so it still matters late in a run.
export const CHARACTERS = {
  sanh: {
    name: 'Thạch Sanh', weapon: 'riu', hp: 100, speed: 6.3, armor: 0, trait: 'Cân bằng',
    skill: { name: 'Bổ Núi', need: 1, dmg: 90, length: 12, half: 1.6, desc: 'Bổ rìu xuống đất, nứt một đường dài phía trước, hất quái sang hai bên.' },
  },
  giong: {
    name: 'Thánh Gióng', weapon: 'gay', hp: 140, speed: 5.6, armor: 1, trait: 'Trâu, chậm',
    skill: { name: 'Ngựa Sắt', need: 1.2, time: 4, dmg: 30, fire: 12, boost: 1.7, desc: 'Cưỡi ngựa sắt 4 giây, húc văng quái và để lại vệt lửa.' },
  },
  tam: {
    name: 'Tấm', weapon: 'bong', hp: 90, speed: 7.1, armor: 0, trait: 'Nhanh, ít máu',
    skill: { name: 'Hoá Vàng Anh', need: 1, time: 2.2, dmg: 40, size: 4, boost: 1.35, desc: 'Hoá chim vàng anh, bất tử và bay qua mọi vật cản. Trở lại thì đẩy lùi quái.' },
  },
  son: {
    name: 'Sơn Tinh', weapon: 'nui', hp: 120, speed: 6, armor: 0, trait: 'Khống chế',
    skill: { name: 'Dời Núi', need: 1.1, dmg: 46, slow: 3, desc: 'Ba vòng núi trồi lên quanh người, hất tung quái và làm chúng chậm hẳn 3 giây.' },
  },
  long: {
    name: 'Lạc Long Quân', weapon: 'rong', hp: 100, speed: 6.5, armor: 0, trait: 'Đánh rộng',
    skill: { name: 'Gọi Rồng', need: 1.15, time: 3.4, dmg: 34, boost: 1.1, desc: 'Rồng thần cuộn quanh người, vòng lượn rộng dần, quét sạch mọi thứ chạm phải.' },
  },
  tiem: {
    name: 'Mai An Tiêm', weapon: 'dua', hp: 110, speed: 6.4, armor: 0, trait: 'Hồi máu',
    skill: { name: 'Mưa Dưa', need: 1.1, n: 14, dmg: 60, size: 2.6, heal: 0.18, desc: 'Dưa hấu khổng lồ rơi xuống đầu quái. Ăn dưa hồi 18% máu.' },
  },
}

// up[i] is what level i + 2 adds. A weapon with an owner is only ever offered to that character.
export const WEAPONS = {
  riu: {
    name: 'Rìu Thần', pair: 'trau', owner: 'sanh',
    desc: 'Quét một vòng cung lớn về phía quái gần nhất.',
    base: { dmg: 24, cd: 1.1, size: 3.6, n: 1 },
    up: [{ dmg: 10 }, { size: 0.5 }, { n: 1 }, { dmg: 16, cd: -0.15 }, { size: 0.6, dmg: 14 }],
    evo: { name: 'Rìu Phá Núi', desc: 'Xoay trọn một vòng, đất nứt dưới chân.', up: { dmg: 40, size: 1.2 } },
  },
  cung: {
    name: 'Cung Vàng', pair: 'dep',
    desc: 'Bắn tên vàng xuyên qua đàn quái.',
    base: { dmg: 17, cd: 0.95, n: 1, pierce: 2 },
    up: [{ n: 1 }, { dmg: 8 }, { n: 1, pierce: 1 }, { cd: -0.2 }, { n: 1, dmg: 10 }],
    evo: { name: 'Mưa Tên Vàng', desc: 'Tên bay kín trời, xuyên qua mọi thứ.', up: { n: 4, pierce: 90, dmg: 8 } },
  },
  dan: {
    name: 'Đàn Thần', pair: 'sao',
    desc: 'Tiếng đàn lan thành vòng, đẩy lùi quái.',
    base: { dmg: 16, cd: 2.6, size: 5 },
    up: [{ dmg: 8 }, { size: 0.9 }, { cd: -0.4 }, { dmg: 14 }, { size: 1.2, cd: -0.3 }],
    evo: { name: 'Khúc Lui Binh', desc: 'Quái nghe đàn thì chậm lại, bạn hồi máu.', up: { dmg: 26, size: 1.8 } },
  },
  trong: {
    name: 'Trống Đồng', pair: 'non',
    desc: 'Mặt trống bay quanh người, chém quái chạm phải.',
    base: { dmg: 14, n: 2, size: 2.9 },
    up: [{ n: 1 }, { dmg: 8 }, { size: 0.5, n: 1 }, { dmg: 10 }, { n: 1, dmg: 8 }],
    evo: { name: 'Trống Đông Sơn', desc: 'Thêm một vòng trống ngoài quay ngược chiều.', up: { dmg: 16, n: 1 } },
  },
  phao: {
    name: 'Pháo Thăng Thiên', pair: 'bua',
    desc: 'Pháo bay cầu vồng rồi nổ giữa đám đông.',
    base: { dmg: 40, cd: 2.4, n: 1, size: 2.5 },
    up: [{ dmg: 16 }, { n: 1 }, { size: 0.5 }, { n: 1, cd: -0.3 }, { dmg: 26, size: 0.4 }],
    evo: { name: 'Pháo Hoa Hội', desc: 'Mỗi quả pháo tách thành bốn quả nhỏ.', up: { dmg: 24, n: 1 } },
  },
  set: {
    name: 'Lưỡi Tầm Sét', pair: 'den',
    desc: 'Thiên Lôi giáng sét xuống quái bất kỳ.',
    base: { dmg: 34, cd: 1.7, n: 1, size: 1.6 },
    up: [{ n: 1 }, { dmg: 16 }, { cd: -0.3 }, { n: 1 }, { dmg: 24, n: 1 }],
    evo: { name: 'Thiên Lôi', desc: 'Sét lan sang ba con quái gần đó.', up: { dmg: 24, n: 1 } },
  },
  gay: {
    name: 'Gậy Tre', pair: 'non', owner: 'giong',
    desc: 'Đâm thẳng một đường dài, hất lùi mọi thứ trúng phải.',
    base: { dmg: 30, cd: 1.25, size: 4.6, n: 1 },
    up: [{ dmg: 12 }, { size: 0.7 }, { n: 1 }, { dmg: 18, cd: -0.15 }, { size: 0.8, dmg: 16 }],
    evo: { name: 'Tre Đằng Ngà', desc: 'Măng tre đâm tua tủa lên ở đầu gậy.', up: { dmg: 40, size: 0.8 } },
  },
  bong: {
    name: 'Cá Bống', pair: 'den', owner: 'tam',
    desc: 'Cá bống bơi quanh người, tự lao vào cắn quái.',
    base: { dmg: 17, cd: 0.55, size: 1.1, n: 2 },
    up: [{ n: 1 }, { dmg: 8 }, { cd: -0.1 }, { n: 1 }, { dmg: 12, n: 1 }],
    evo: { name: 'Đàn Bống Vàng', desc: 'Vết cắn lan ra xung quanh và hồi máu cho bạn.', up: { dmg: 14, n: 1 } },
  },
  nui: {
    name: 'Đá Núi', pair: 'bua', owner: 'son',
    desc: 'Đá trồi lên thành hàng, chạy thẳng về phía quái gần nhất.',
    base: { dmg: 18, cd: 1.35, size: 1.5, n: 4 },
    up: [{ dmg: 8 }, { n: 1 }, { size: 0.25, dmg: 6 }, { n: 1, cd: -0.2 }, { dmg: 14, size: 0.25 }],
    evo: { name: 'Tản Viên Sơn', desc: 'Ba hàng đá cùng lúc, xoè ra như chân núi.', up: { dmg: 18, n: 1 } },
  },
  rong: {
    name: 'Rồng Nước', pair: 'sao', owner: 'long',
    desc: 'Rồng con lao ra rồi quay về, cắn quái cả hai lượt.',
    base: { dmg: 13, cd: 1.5, size: 0.9, n: 1 },
    up: [{ dmg: 7 }, { n: 1 }, { size: 0.2, dmg: 5 }, { n: 1 }, { dmg: 10, cd: -0.25 }],
    evo: { name: 'Cửu Long', desc: 'Chín đường rồng toả ra mọi phía.', up: { n: 5, dmg: 8 } },
  },
  dua: {
    name: 'Dưa Hấu', pair: 'dep', owner: 'tiem',
    desc: 'Dưa lăn trúng một con thì nảy sang con khác.',
    base: { dmg: 15, cd: 1.15, n: 1, hop: 3 },
    up: [{ dmg: 8 }, { hop: 2 }, { n: 1 }, { dmg: 10, hop: 1 }, { n: 1, cd: -0.15 }],
    evo: { name: 'Dưa Nổ Hạt', desc: 'Mỗi lần nảy, dưa nổ hạt ra xung quanh.', up: { dmg: 12, hop: 2 } },
  },
  no: {
    name: 'Nỏ Thần', pair: 'trau',
    desc: 'Bắn một chùm tên hình quạt, càng gần càng đau.',
    base: { dmg: 11, cd: 1.5, n: 5, pierce: 0 },
    up: [{ n: 2 }, { dmg: 5 }, { cd: -0.25 }, { n: 2, pierce: 1 }, { dmg: 8 }],
    evo: { name: 'Nỏ Liên Châu', desc: 'Mỗi lần bắn ba loạt liên tiếp.', up: { dmg: 6 } },
  },
  banh: {
    name: 'Bánh Chưng', pair: 'sao',
    desc: 'Đặt bánh dưới chân. Quái mon men lại gần thì nổ.',
    base: { dmg: 55, cd: 2.2, size: 2.6, n: 1 },
    up: [{ dmg: 20 }, { size: 0.4 }, { n: 1 }, { cd: -0.4 }, { dmg: 35, size: 0.4 }],
    evo: { name: 'Bánh Chưng Ngày Tết', desc: 'Mùi bánh hút quái lại gần rồi mới nổ.', up: { dmg: 50, size: 0.6 } },
  },
}

// What fills the rage bar, where 1 is a full bar for a skill with need 1. A kill is worth less in a
// thick crowd, so the bar keeps about the same pace from the first minute to the last.
// elite and boss are for taking all of its health; hurt is for losing all of your own.
export const RAGE = { kill: (t) => 0.7 / crowd(t), elite: 0.4, boss: 2.5, hurt: 0.8 }

export const PASSIVES = {
  trau: { name: 'Trầu Cau', stat: 'might', per: 0.12, text: 'Sát thương +12%' },
  dep: { name: 'Dép Cỏ', stat: 'speed', per: 0.08, text: 'Tốc chạy +8%' },
  sao: { name: 'Sáo Trúc', stat: 'haste', per: 0.07, text: 'Vũ khí đánh và nộ đầy nhanh hơn 7%' },
  non: { name: 'Nón Lá', stat: 'guard', per: 1, text: 'Máu +20, giáp +1, hồi 0,4 máu mỗi giây' },
  bua: { name: 'Bùa Ngũ Sắc', stat: 'area', per: 0.1, text: 'Tầm đánh +10%' },
  den: { name: 'Đèn Lồng', stat: 'lure', per: 0.3, text: 'Tầm hút +30%, kinh nghiệm +5%' },
}

// most: how many may be alive at once. knock: how far hits push it. guard: extra health that only stops hits from the front.
// squad: how many arrive together. dash: stops, marks a line, then runs down it. keep: stays about this far away.
// Kinds without a weight appear only where a story chapter asks for them.
// Bosses: moves in turn, plus more when they close a chapter; shot is what they throw, minion who they call.
export const ENEMIES = {
  quy: { name: 'Quỷ Lùn', hp: 20, speed: 3.1, dmg: 8, r: 0.55, xp: 1, from: 0, weight: 10 },
  matroi: { name: 'Ma Trơi', hp: 14, speed: 4.7, dmg: 6, r: 0.45, xp: 1, from: 35, weight: 5, fly: true },
  cua: { name: 'Cua Đá', hp: 70, speed: 2.1, dmg: 14, r: 0.85, xp: 3, from: 75, weight: 4, knock: 0.5 },
  lon: { name: 'Lợn Rừng', hp: 40, speed: 3, dmg: 8, r: 0.7, xp: 2, from: 60, weight: 2, knock: 0.6, dash: { far: 9, length: 9.5, time: 0.6, speed: 15 } },
  bo: { name: 'Bọ Lửa', hp: 24, speed: 3.7, dmg: 10, r: 0.55, xp: 2, from: 95, weight: 3 },
  coc: { name: 'Cóc Độc', hp: 40, speed: 2.6, dmg: 9, r: 0.65, xp: 2, from: 120, weight: 2.2, most: 9, keep: 7 },
  rom: { name: 'Hình Nhân Rơm', hp: 40, guard: 55, speed: 2.5, dmg: 12, r: 0.7, xp: 3, from: 170, weight: 3, knock: 0.5 },
  mo: { name: 'Thầy Mo', hp: 50, speed: 2.7, dmg: 8, r: 0.6, xp: 4, from: 205, weight: 1.2, most: 3 },
  chuot: { name: 'Chuột Đồng', hp: 12, speed: 4.6, dmg: 5, r: 0.4, xp: 1, from: 20, weight: 1.5, squad: 4 },
  doi: { name: 'Dơi Hang', hp: 10, speed: 5, dmg: 6, r: 0.4, xp: 1, from: 50, weight: 1.5, squad: 5, fly: true },
  nhen: { name: 'Nhện Tơ', hp: 30, speed: 3, dmg: 7, r: 0.6, xp: 2, from: 110, weight: 1.5, most: 6, keep: 7 },
  goc: { name: 'Gốc Cây Ma', hp: 55, speed: 2.3, dmg: 11, r: 0.8, xp: 2, from: 140, weight: 2, knock: 0.5 },
  mam: { name: 'Mầm Quỷ', hp: 9, speed: 4.3, dmg: 5, r: 0.35, xp: 1 },
  linh: { name: 'Lính Giặc', hp: 24, speed: 3.2, dmg: 8, r: 0.5, xp: 1, squad: 5 },
  xathu: { name: 'Xạ Thủ', hp: 26, speed: 2.8, dmg: 8, r: 0.5, xp: 2, most: 8, keep: 10 },
  ngua: { name: 'Kỵ Binh', hp: 48, speed: 3.3, dmg: 10, r: 0.8, xp: 3, most: 9, knock: 0.5, dash: { far: 13, length: 15, time: 0.75, speed: 19 } },
  tom: { name: 'Tôm Binh', hp: 26, speed: 3.3, dmg: 8, r: 0.55, xp: 2, dash: { far: 6, length: 6, time: 0.34, speed: 17 } },
  oc: { name: 'Ốc Giáp', hp: 42, speed: 2.4, dmg: 10, r: 0.65, xp: 2, knock: 0.6 },
  sua: { name: 'Sứa Điện', hp: 26, speed: 2.5, dmg: 9, r: 0.6, xp: 2, most: 10, fly: true },
  dabang: { name: 'Đại Bàng', hp: 600, speed: 3.6, dmg: 12, r: 1.3, xp: 40, fly: true, boss: true, moves: ['aim'], more: ['fan', 'rain', 'call'], minion: 'doi' },
  ho: { name: 'Hồ Tinh', hp: 600, speed: 3.4, dmg: 12, r: 1.1, xp: 40, boss: true, moves: ['fox', 'blink'], more: ['call'], shot: 'fox', minion: 'matroi' },
  ga: { name: 'Gà Chín Cựa', hp: 600, speed: 3.9, dmg: 12, r: 1.2, xp: 40, boss: true, moves: ['aim', 'fan'], more: ['rain'] },
  moc: { name: 'Mộc Tinh', hp: 700, speed: 2.4, dmg: 13, r: 1.8, xp: 40, boss: true, moves: ['fan', 'call'], more: ['slam', 'fox'], shot: 'leaf', minion: 'mam' },
  voi: { name: 'Voi Chín Ngà', hp: 700, speed: 3, dmg: 14, r: 1.9, xp: 40, boss: true, moves: ['aim', 'slam'], more: ['call'], minion: 'lon' },
  hung: { name: 'Lý Thông Bọ Hung', hp: 700, speed: 3.3, dmg: 14, r: 1.7, xp: 40, boss: true, moves: ['aim', 'slam', 'call'], minion: 'bo' },
  ran: { name: 'Thuồng Luồng', hp: 700, speed: 3.3, dmg: 13, r: 1.5, xp: 40, boss: true, moves: ['aim', 'spit'], more: ['fan'], shot: 'water' },
  ngu: { name: 'Ngư Tinh', hp: 700, speed: 3, dmg: 14, r: 2, xp: 40, boss: true, moves: ['aim', 'spit', 'rain'], more: ['call'], shot: 'water', minion: 'tom' },
  cui: { name: 'Khung Cửi Ma', hp: 700, speed: 2.5, dmg: 12, r: 1.5, xp: 40, boss: true, moves: ['fan', 'fox', 'call'], shot: 'web', minion: 'nhen' },
  di: { name: 'Dì Ghẻ', hp: 700, speed: 3.3, dmg: 13, r: 1, xp: 40, boss: true, moves: ['blink', 'fox', 'rain'], more: ['call'], shot: 'spit', minion: 'matroi' },
  tuong: { name: 'Tướng Giặc', hp: 700, speed: 3.5, dmg: 13, r: 1.2, xp: 40, boss: true, moves: ['aim', 'rain'], more: ['call'], minion: 'linh' },
  an: { name: 'Ân Vương', hp: 700, speed: 3.2, dmg: 15, r: 1.6, xp: 40, boss: true, moves: ['aim', 'rain', 'spit', 'call'], more: ['slam'], shot: 'fire', minion: 'linh' },
  thuy: { name: 'Thuỷ Tinh', hp: 700, speed: 3.3, dmg: 15, r: 1.4, xp: 40, boss: true, moves: ['spit', 'fan', 'rain', 'call'], shot: 'water', minion: 'tom' },
  chan: { name: 'Chằn Tinh', hp: 17000, speed: 3.2, dmg: 24, r: 2.2, xp: 0, boss: true, moves: ['aim', 'slam', 'spit'], shot: 'fire' },
}
export const MID_BOSSES = ['dabang', 'ho', 'ga', 'moc']

// One of k arrives at t, picked at random.
export const ELITES = [
  { t: 45, k: ['quy'] }, { t: 105, k: ['matroi', 'lon'] }, { t: 150, k: MID_BOSSES },
  { t: 195, k: ['cua', 'bo'] }, { t: 255, k: ['coc', 'rom'] }, { t: BOSS_TIME, k: ['chan'] },
]
// After the win: seconds between arrivals, and what a level gives once nothing is left to upgrade.
export const ENDLESS = { elite: 45, mid: 150, boss: 300, power: 0.03, heal: 0.05 }

export const crowd = (t) => Math.min(MAX_ENEMIES - 10, 12 + t * 0.2 + (t / 300) ** 2 * 165)
export const spawnRate = (t) => 2 + t / 14
export const hpScale = (t) => 1 + t / 240 + (t / 152) ** 2
export const dmgScale = (t) => 0.9 + t / 1000 + (t / 460) ** 2
export const xpNeed = (level) => Math.round(3 + level * 2.5 + level ** 1.6)

export function weaponStats(id, level, evolved) {
  const w = WEAPONS[id]
  const s = { ...w.base }
  const add = (mods) => { for (const k in mods) s[k] += mods[k] }
  for (let i = 0; i < level - 1; i++) add(w.up[i])
  if (evolved) add(w.evo.up)
  return s
}
