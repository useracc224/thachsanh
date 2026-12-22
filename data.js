// All balance numbers live here.
export const BOSS_TIME = 300
export const MAX_ENEMIES = 260
export const MAX_WEAPON = 6
export const MAX_PASSIVE = 5
export const SLOTS = 4

export const STATS = {
  dmg: { name: 'Sát thương', digits: 0 },
  cd: { name: 'Hồi chiêu', digits: 2, unit: 's' },
  size: { name: 'Tầm đánh', digits: 1, unit: 'm' },
  n: { name: 'Số lượng', digits: 0 },
  pierce: { name: 'Xuyên', digits: 0 },
}

// up[i] is what level i + 2 adds.
export const WEAPONS = {
  riu: {
    name: 'Rìu Thần', pair: 'trau',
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
}

export const PASSIVES = {
  trau: { name: 'Trầu Cau', stat: 'might', per: 0.12, text: 'Sát thương +12%' },
  dep: { name: 'Dép Cỏ', stat: 'speed', per: 0.08, text: 'Tốc chạy +8%' },
  sao: { name: 'Sáo Trúc', stat: 'haste', per: 0.07, text: 'Hồi chiêu nhanh hơn 7%' },
  non: { name: 'Nón Lá', stat: 'guard', per: 1, text: 'Máu +20, giáp +1, hồi 0,4 máu mỗi giây' },
  bua: { name: 'Bùa Ngũ Sắc', stat: 'area', per: 0.1, text: 'Tầm đánh +10%' },
  den: { name: 'Đèn Lồng', stat: 'lure', per: 0.3, text: 'Tầm hút +30%, kinh nghiệm +5%' },
}

export const ENEMIES = {
  quy: { name: 'Quỷ Lùn', hp: 20, speed: 3.1, dmg: 8, r: 0.55, xp: 1, from: 0, weight: 10 },
  matroi: { name: 'Ma Trơi', hp: 14, speed: 4.7, dmg: 6, r: 0.45, xp: 1, from: 35, weight: 5, fly: true },
  cua: { name: 'Cua Đá', hp: 70, speed: 2.1, dmg: 14, r: 0.85, xp: 3, from: 75, weight: 4 },
  coc: { name: 'Cóc Độc', hp: 40, speed: 2.6, dmg: 9, r: 0.65, xp: 2, from: 120, weight: 3 },
  dabang: { name: 'Đại Bàng', hp: 700, speed: 3.6, dmg: 12, r: 1.3, xp: 40, fly: true, boss: true },
  chan: { name: 'Chằn Tinh', hp: 15000, speed: 3.2, dmg: 24, r: 2.2, xp: 0, boss: true },
}

export const ELITES = [
  { t: 45, k: 'quy' }, { t: 105, k: 'matroi' }, { t: 150, k: 'dabang' },
  { t: 195, k: 'cua' }, { t: 255, k: 'coc' }, { t: BOSS_TIME, k: 'chan' },
]

export const crowd = (t) => Math.min(MAX_ENEMIES - 10, 12 + t * 0.32 + (t / 300) ** 2 * 125)
export const spawnRate = (t) => 2 + t / 14
export const hpScale = (t) => 1 + t / 130 + (t / 190) ** 2
export const xpNeed = (level) => Math.round(3 + level * 2.5 + level ** 1.6)

export function weaponStats(id, level, evolved) {
  const w = WEAPONS[id]
  const s = { ...w.base }
  const add = (mods) => { for (const k in mods) s[k] += mods[k] }
  for (let i = 0; i < level - 1; i++) add(w.up[i])
  if (evolved) add(w.evo.up)
  return s
}
