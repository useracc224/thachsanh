// The six tales, four chapters each. Folk tales have many tellings; where a chapter needed a fight
// the tale does not have (Tấm's hens and loom, An Tiêm's pirates), it is ours.
//
// land: a key of LANDS. mood: light for the task and for the boss, on the scale in world.js.
// goal.kind: 'survive' time seconds | 'kill' need foes | 'gather' need things | 'guard' a ward for time seconds.
// foes: kind to weight, or [weight, second it first comes]. elites: [second, kind].
// boss: they come one after another. from, pace: the chapter's place on the survival difficulty curve,
// and how fast it moves along it. start: cards handed out before the first step. xp: what a gem is worth;
// less later on, where the crowds are thick, or the cards would never stop coming.
const chapter = (from, pace, start, xp) => ({ from, pace, start, xp })
const I = chapter(0, 1.25, 1, 1.25), II = chapter(25, 1.5, 3, 1), III = chapter(50, 1.6, 5, 0.8), IV = chapter(70, 1.7, 7, 0.65)

export const STORY = {
  sanh: [
    {
      ...I, title: 'Miếu Chằn Tinh', land: 'rung', mood: [3.7, 3],
      intro: 'Lý Thông mời Thạch Sanh kết nghĩa anh em. Tối nay đến lượt hắn nộp mạng cho Chằn Tinh, hắn lại bảo: “Em canh miếu giúp anh một đêm.” Thạch Sanh vác rìu đi, không hề nghi ngờ.',
      goal: { kind: 'survive', time: 100, text: 'Canh miếu qua đêm' },
      foes: { quy: 10, matroi: [5, 15], doi: [2, 40] }, elites: [[50, 'quy']],
      boss: [{ k: 'chan', hp: 2500 }], cry: 'Kẻ nào dám ngủ trong miếu của ta?',
      outro: 'Chằn Tinh hiện nguyên hình là một con trăn khổng lồ, để lại bộ cung tên bằng vàng. Lý Thông doạ rằng đó là vật vua nuôi, bảo Thạch Sanh trốn đi, rồi mang đầu trăn về kinh nhận thưởng.',
    },
    {
      ...II, title: 'Hang Đại Bàng', land: 'hang', mood: [5, 5],
      intro: 'Đại Bàng quắp công chúa Quỳnh Nga bay ngang gốc đa. Thạch Sanh bắn trúng cánh nó, rồi lần theo dấu vào tận hang sâu.',
      goal: { kind: 'gather', need: 6, find: 'feather', text: 'Lần theo lông Đại Bàng' },
      foes: { doi: 6, nhen: [2, 20], cua: 4, bo: [3, 40], matroi: 4 }, elites: [[45, 'cua'], [90, 'bo']],
      boss: [{ k: 'dabang', hp: 3600 }], cry: 'Mũi tên hôm ấy là của ngươi!',
      outro: 'Công chúa được kéo lên khỏi hang. Lý Thông liền lấp cửa hang lại. Thạch Sanh đi tìm lối khác, cứu được con vua Thuỷ Tề và được tặng cây đàn thần.',
    },
    {
      ...III, title: 'Tiếng đàn kêu oan', land: 'lang', mood: [4, 4], rain: true,
      intro: 'Hồn Chằn Tinh và Đại Bàng ăn trộm vàng của vua, giấu ở gốc đa để vu oan. Trong ngục, Thạch Sanh gảy đàn. Công chúa câm bấy lâu nghe tiếng đàn thì cất tiếng nói. Sự thật sáng tỏ, và trời nổi giông.',
      goal: { kind: 'kill', need: 230, text: 'Dẹp lũ oan hồn' },
      foes: { matroi: 8, quy: 5, chuot: 4, bo: [4, 20], mo: [1.2, 50] }, elites: [[40, 'matroi'], [85, 'bo']],
      boss: [{ k: 'hung', hp: 7600 }], cry: 'Tất cả đáng lẽ là của ta!',
      outro: 'Thạch Sanh tha cho mẹ con Lý Thông về quê. Giữa đường, sét đánh xuống, hai mẹ con hoá thành bọ hung.',
    },
    {
      ...IV, from: 50, pace: 1.35, title: 'Quân mười tám nước', land: 'trai', mood: [2, 3],
      intro: 'Hoàng tử mười tám nước chư hầu tức giận vì công chúa lấy một người đốn củi, bèn kéo quân sang đánh. Thạch Sanh đặt niêu cơm thần giữa trận: đánh xong sẽ mời họ ăn.',
      goal: { kind: 'guard', time: 90, ward: 'pot', hp: 470, name: 'Niêu Cơm Thần', text: 'Giữ niêu cơm thần' },
      foes: { linh: 10, xathu: [2, 15], ngua: [3, 30], lon: 1 }, elites: [[35, 'linh'], [75, 'ngua']],
      boss: [{ k: 'tuong', hp: 7600, name: 'Tướng Chư Hầu' }], cry: 'Một gã đốn củi mà đòi làm phò mã?',
      outro: 'Tiếng đàn cất lên, quân sĩ rã rời tay chân, xin hàng. Niêu cơm bé tí cứ ăn hết lại đầy. Mười tám nước cúi đầu lui quân. Vua nhường ngôi cho Thạch Sanh.',
    },
  ],
  giong: [
    {
      ...I, title: 'Làng Gióng góp gạo', land: 'lang', mood: [0.4, 2.6],
      intro: 'Cậu bé làng Gióng lên ba vẫn chưa biết nói. Nghe sứ giả tìm người đánh giặc Ân, cậu bỗng cất tiếng: “Xin vua một con ngựa sắt, một roi sắt, một áo giáp sắt.” Cả làng góp gạo nuôi cậu lớn. Giặc thì đã tới đầu làng.',
      goal: { kind: 'guard', time: 90, ward: 'pot', hp: 380, name: 'Nồi Cơm Làng Gióng', text: 'Giữ nồi cơm của làng' },
      foes: { linh: 8, chuot: 4, quy: 4 }, elites: [[45, 'linh']],
      boss: [{ k: 'tuong', hp: 3000, name: 'Tướng Tiên Phong' }], cry: 'Nước này không còn ai ngoài lũ trẻ con à?',
      outro: 'Ăn hết nong cơm cuối cùng, cậu bé vươn vai, thành một tráng sĩ cao hơn trượng.',
    },
    {
      ...II, title: 'Ngựa sắt phun lửa', land: 'trai', mood: [1.6, 3],
      intro: 'Ngựa sắt, roi sắt, giáp sắt đã rèn xong. Gióng nhảy lên lưng, ngựa hí vang, phun lửa. Trại giặc Ân trải dài dưới chân núi.',
      goal: { kind: 'kill', need: 220, text: 'Đánh tan trại giặc Ân' },
      foes: { linh: 10, xathu: [2.5, 10], ngua: [2, 45] }, elites: [[35, 'linh'], [80, 'xathu']],
      boss: [{ k: 'voi', hp: 4600, name: 'Voi Chiến Ân' }], cry: 'Voi giày ngựa xéo! Tiến lên!',
      outro: 'Trại giặc cháy rực. Nhưng roi sắt đã gãy đôi.',
    },
    {
      ...III, title: 'Nhổ tre đằng ngà', land: 'rung', mood: [1.2, 2.8],
      intro: 'Roi gãy giữa trận. Gióng đưa mắt nhìn hai bên đường: tre ngà mọc thành từng khóm, cứng như sắt.',
      goal: { kind: 'gather', need: 7, find: 'cane', text: 'Nhổ các khóm tre ngà' },
      foes: { linh: 9, xathu: 2, ngua: 3, rom: [2, 40], bo: 2 }, elites: [[40, 'ngua'], [85, 'rom']],
      boss: [{ k: 'tuong', hp: 3000, name: 'Tả Tướng Quân' }, { k: 'tuong', hp: 3400, name: 'Hữu Tướng Quân' }], cry: 'Hắn cầm cây tre đánh ta kìa!',
      outro: 'Giặc chạy tan tác về phía núi Trâu. Những bụi tre bị ngựa sắt phun lửa thì ngả màu vàng óng cho đến ngày nay.',
    },
    {
      ...IV, title: 'Ân Vương ở núi Trâu', land: 'nui', mood: [2, 3],
      intro: 'Đám tàn quân dồn về núi Trâu, nơi Ân Vương đóng đại doanh. Trận cuối cùng.',
      goal: { kind: 'survive', time: 115, text: 'Phá vòng vây ở núi Trâu' },
      foes: { linh: 10, xathu: 2.5, ngua: 4, bo: 2, mo: [1.2, 40] }, elites: [[35, 'ngua'], [80, 'linh']],
      boss: [{ k: 'an', hp: 9600 }], cry: 'Ta đem ba mươi vạn quân, lẽ nào thua một đứa trẻ!',
      outro: 'Giặc tan. Gióng phi ngựa lên đỉnh Sóc Sơn, cởi giáp sắt để lại, rồi cả người lẫn ngựa từ từ bay về trời.',
    },
  ],
  tam: [
    {
      ...I, title: 'Con bống trong giếng', land: 'lang', mood: [0.2, 1.8],
      intro: 'Cám trút sạch giỏ tép của Tấm, chỉ còn sót một con bống. Bụt bảo đem thả xuống giếng, mỗi bữa cho ăn: “Bống bống bang bang, lên ăn cơm vàng cơm bạc nhà ta.” Có thứ khác dưới nước cũng nghe thấy.',
      goal: { kind: 'guard', time: 90, ward: 'well', hp: 260, name: 'Giếng Bống', text: 'Giữ giếng cho bống' },
      foes: { coc: [1.5, 25], cua: [2, 30], chuot: 7, quy: 7 }, elites: [[45, 'cua']],
      boss: [{ k: 'ran', hp: 2500 }], cry: 'Cơm vàng cơm bạc... sao không gọi ta?',
      outro: 'Giếng yên. Ít lâu sau mẹ con Cám lừa bắt mất bống. Tấm nhặt xương, cho vào bốn cái lọ, chôn dưới chân giường như lời Bụt dặn.',
    },
    {
      ...II, title: 'Một đấu thóc, một đấu gạo', land: 'lang', mood: [1, 2.4],
      intro: 'Vua mở hội. Dì ghẻ trộn thóc với gạo, bắt Tấm nhặt xong mới được đi. Chuột đồng và gà rừng kéo đến ăn trộm từng hạt.',
      goal: { kind: 'gather', need: 7, find: 'sack', text: 'Gom các bao thóc' },
      foes: { chuot: 9, doi: 4, lon: [2, 25], rom: [2, 45], quy: 4 }, elites: [[40, 'chuot'], [85, 'lon']],
      boss: [{ k: 'ga', hp: 3700, name: 'Gà Trống Thành Tinh' }], cry: 'Cục ta cục tác! Thóc này của ta!',
      outro: 'Bốn lọ xương bống hoá thành áo mớ ba, khăn lụa, đôi hài thêu và con ngựa hồng. Tấm đi hội, đánh rơi một chiếc hài. Vua thử hài và đón nàng về cung.',
    },
    {
      ...III, title: 'Kẽo cà kẽo kẹt', land: 'rung', mood: [3.6, 4],
      intro: 'Tấm bị hại, hoá thành chim vàng anh, rồi thành cây xoan đào. Cám chặt cây đóng khung cửi. Đêm đến, khung cửi tự kêu: “Kẽo cà kẽo kẹt, lấy tranh chồng chị, chị khoét mắt ra.”',
      goal: { kind: 'kill', need: 230, text: 'Xua lũ ma quanh khung cửi' },
      foes: { matroi: 7, nhen: 2.5, goc: 3, doi: 4, mo: [1.2, 50] }, elites: [[40, 'nhen'], [85, 'goc']],
      boss: [{ k: 'cui', hp: 4600 }], cry: 'Kẽo cà... kẽo kẹt...',
      outro: 'Khung cửi cháy thành tro. Từ đống tro mọc lên một cây thị, cả mùa chỉ có đúng một quả, thơm ngát.',
    },
    {
      ...IV, title: 'Quả thị', land: 'rung', mood: [1, 3],
      intro: '“Thị ơi thị à, rụng bị bà già.” Bà cụ bán nước đem quả thị về, từ đó nhà luôn có người dọn cơm. Tấm đã trở lại. Dì ghẻ nghe tin, tìm đến với mọi bùa ngải của mụ.',
      goal: { kind: 'survive', time: 110, text: 'Trụ vững trước bùa ngải' },
      foes: { quy: 7, matroi: 6, rom: 2, goc: 3, nhen: 1.5, mo: [1.2, 30], bo: 1.5 }, elites: [[35, 'rom'], [75, 'goc']],
      boss: [{ k: 'di', hp: 6600 }], cry: 'Mày vẫn chưa chịu thôi sao, con Tấm?',
      outro: 'Vua nhận ra miếng trầu têm cánh phượng, đón Tấm về cung. Chim vàng anh lại hót trong vườn thượng uyển.',
    },
  ],
  son: [
    {
      ...I, title: 'Voi chín ngà', land: 'nui', mood: [0.3, 1.6],
      intro: 'Vua Hùng kén rể cho Mỵ Nương. Sính lễ: một trăm ván cơm nếp, hai trăm nệp bánh chưng, voi chín ngà, gà chín cựa, ngựa chín hồng mao. Ai đến trước thì được. Trời chưa sáng, Sơn Tinh đã lên đường.',
      goal: { kind: 'gather', need: 5, find: 'cake', text: 'Gom bánh chưng sính lễ' },
      foes: { quy: 8, lon: [2, 30], doi: 4, cua: [2, 45] }, elites: [[45, 'lon']],
      boss: [{ k: 'voi', hp: 3200 }], cry: 'Con voi chín ngà không muốn làm sính lễ.',
      outro: 'Voi chịu thua, quỳ xuống cho chàng buộc dây dắt đi.',
    },
    {
      ...II, title: 'Gà chín cựa', land: 'rung', mood: [0.6, 1.8],
      intro: 'Trong rừng sâu có con gà chín cựa, cựa nào cũng sắc như dao. Cả khu rừng canh giữ nó.',
      goal: { kind: 'kill', need: 210, text: 'Mở đường qua rừng già' },
      foes: { goc: 4, nhen: 2, chuot: 5, matroi: 4, coc: [2, 40] }, elites: [[40, 'goc'], [85, 'coc']],
      boss: [{ k: 'ga', hp: 4200 }], cry: 'Ò ó o! Trời chưa sáng đâu!',
      outro: 'Đủ sính lễ, Sơn Tinh đến trước và rước Mỵ Nương về núi Tản. Thuỷ Tinh đến sau, mặt nước sông bắt đầu sôi lên.',
    },
    {
      ...III, pace: 1.3, title: 'Nước dâng ngập làng', land: 'lang', mood: [2.4, 3.8], rain: true, flood: true,
      intro: 'Thuỷ Tinh nổi giận, hô mưa gọi gió. Nước ngập ruộng đồng, ngập nhà cửa, dâng lên lưng đồi. Con đê là thứ duy nhất còn đứng vững.',
      goal: { kind: 'guard', time: 100, ward: 'dike', hp: 480, name: 'Con Đê', text: 'Giữ con đê' },
      foes: { tom: 7, oc: 5, cua: 3, sua: [2, 25], coc: 1.5 }, elites: [[35, 'oc'], [75, 'tom']],
      boss: [{ k: 'ran', hp: 6000 }], cry: 'Đê này cao đến đâu, nước cao đến đó!',
      outro: 'Nước dâng bao nhiêu, đồi núi cao lên bấy nhiêu. Đê không vỡ.',
    },
    {
      ...IV, pace: 1.5, title: 'Thuỷ Tinh', land: 'nui', mood: [3, 3.8], rain: true, flood: true,
      intro: 'Đánh ròng rã mấy tháng trời, sức Thuỷ Tinh đã kiệt. Hắn dồn hết nước của trăm con sông vào trận này.',
      goal: { kind: 'survive', time: 115, text: 'Chống cơn lũ cuối cùng' },
      foes: { tom: 7, oc: 5, cua: 3, sua: 3, ngua: [1, 50] }, elites: [[35, 'sua'], [75, 'oc']],
      boss: [{ k: 'thuy', hp: 6800 }], cry: 'Trả Mỵ Nương lại cho ta!',
      outro: 'Thuỷ Tinh rút quân. Oán nặng thù sâu, năm nào hắn cũng dâng nước đánh lại, và năm nào cũng thua. Người ta gọi đó là mùa lũ.',
    },
  ],
  long: [
    {
      ...I, title: 'Ngư Tinh', land: 'bien', mood: [0.8, 2.4],
      intro: 'Lạc Long Quân là con trai Kinh Dương Vương, mình rồng, sức khoẻ vô địch. Ở biển Đông có Ngư Tinh, miệng nuốt được cả chiếc thuyền mười người chèo. Dân chài không ai dám ra khơi.',
      goal: { kind: 'kill', need: 170, text: 'Dọn sạch bãi biển' },
      foes: { tom: 6, oc: 4, cua: [3, 20], quy: 5 }, elites: [[45, 'tom']],
      boss: [{ k: 'ngu', hp: 2900 }], cry: 'Biển này là bụng của ta.',
      outro: 'Ngư Tinh bị chém làm ba khúc. Khúc đầu hoá thành hòn Cẩu Đầu, khúc đuôi thành đảo Bạch Long Vĩ.',
    },
    {
      ...II, title: 'Hồ Tinh chín đuôi', land: 'hang', mood: [5, 5],
      intro: 'Con cáo chín đuôi sống hơn nghìn năm, hoá thành người, trà trộn vào hội làng rồi bắt trai gái đem về hang dưới núi đá. Vẫn còn người sống trong đó.',
      goal: { kind: 'gather', need: 6, find: 'folk', text: 'Cứu dân làng trong hang' },
      foes: { matroi: 7, doi: 5, nhen: [2, 15], bo: [3, 40] }, elites: [[45, 'nhen'], [90, 'matroi']],
      boss: [{ k: 'ho', hp: 3700, name: 'Hồ Tinh Chín Đuôi' }], cry: 'Lại một chàng trai trẻ tự tìm đến ta.',
      outro: 'Long Quân dâng nước phá hang. Chỗ ấy thành đầm Xác Cáo, ngày nay là Hồ Tây.',
    },
    {
      ...III, title: 'Mộc Tinh', land: 'rung', mood: [2, 3.4],
      intro: 'Ở đất Phong Châu có cây chiên đàn cao nghìn trượng, chết khô rồi hoá thành yêu quái, mỗi năm đòi dân nộp người. Rễ của nó đã lan khắp khu rừng.',
      goal: { kind: 'survive', time: 110, text: 'Trụ vững giữa rừng rễ' },
      foes: { goc: 6, nhen: 2.5, matroi: 4, lon: 2, coc: [1.8, 30] }, elites: [[35, 'goc'], [75, 'nhen']],
      boss: [{ k: 'moc', hp: 9800 }], cry: 'Rễ ta ở khắp nơi. Ngươi chạy đi đâu?',
      outro: 'Mộc Tinh gãy đổ, tiếng kêu vang cả núi rừng. Long Quân dạy dân cày cấy, nấu cơm, dựng nhà sàn tránh thú dữ.',
    },
    {
      ...IV, title: 'Bọc trăm trứng', land: 'nui', mood: [1, 3],
      intro: 'Âu Cơ sinh ra một bọc trăm trứng. Tàn hồn ba con yêu tinh cùng kéo về, muốn nuốt dòng giống Tiên Rồng trước khi trứng nở.',
      goal: { kind: 'guard', time: 100, ward: 'eggs', hp: 380, name: 'Bọc Trăm Trứng', text: 'Bảo vệ bọc trăm trứng' },
      foes: { tom: 3, matroi: 5, goc: 4, bo: 2, quy: 5, mo: [1, 40] }, elites: [[35, 'goc'], [75, 'bo']],
      boss: [{ k: 'ngu', hp: 3400, name: 'Hồn Ngư Tinh' }, { k: 'ho', hp: 3400, name: 'Hồn Hồ Tinh' }, { k: 'moc', hp: 4200, name: 'Hồn Mộc Tinh' }], cry: 'Ba chúng ta cùng đến đòi nợ!',
      outro: 'Trăm trứng nở ra trăm người con khôi ngô. Năm mươi con theo cha xuống biển, năm mươi con theo mẹ lên núi, khi có việc thì gọi nhau giúp đỡ. Người con cả lên ngôi, xưng là Hùng Vương.',
    },
  ],
  tiem: [
    {
      ...I, title: 'Đảo hoang', land: 'bien', mood: [0.3, 1.8],
      intro: 'Mai An Tiêm nói một câu: “Của biếu là của lo, của cho là của nợ.” Vua nổi giận, đày cả nhà ra đảo hoang. Việc đầu tiên là phải có lửa.',
      goal: { kind: 'gather', need: 5, find: 'wood', text: 'Nhặt củi nhóm lửa' },
      foes: { cua: 3, quy: 6, chuot: 5, tom: [3, 30] }, elites: [[45, 'cua']],
      boss: [{ k: 'ran', hp: 2900, name: 'Thuồng Luồng Biển' }], cry: 'Đảo này đã có chủ.',
      outro: 'Đêm đầu tiên trên đảo có lửa, có cá nướng. “Trời đã sinh ra mình thì sẽ không bỏ mình,” An Tiêm bảo vợ con.',
    },
    {
      ...II, title: 'Hạt lạ chim rơi', land: 'bien', mood: [1, 2.2],
      intro: 'Đàn chim từ phía tây bay tới, nhả xuống bãi cát mấy hạt đen nhánh. An Tiêm gieo thử, dây bò lan, ra quả to, vỏ xanh ruột đỏ. Chim ăn được thì người ăn được. Khổ nỗi con gì cũng muốn ăn.',
      goal: { kind: 'guard', time: 95, ward: 'melons', hp: 260, name: 'Ruộng Dưa', text: 'Giữ ruộng dưa' },
      foes: { chuot: 9, doi: 4, lon: [2.5, 20], cua: 2, quy: 3 }, elites: [[35, 'chuot'], [75, 'lon']],
      boss: [{ k: 'dabang', hp: 3900, name: 'Chúa Chim Biển' }], cry: 'Hạt ấy là của đàn ta!',
      outro: 'Mùa dưa đầu tiên chín đỏ. An Tiêm khắc tên mình lên vỏ dưa, thả xuống biển, nhờ sóng đưa về đất liền.',
    },
    {
      ...III, pace: 1.8, title: 'Bão biển', land: 'bien', mood: [2.6, 3.8], rain: true, flood: true,
      intro: 'Thuyền buôn thấy dưa trôi, tìm đến đảo đổi gạo, đổi áo. Rồi cơn bão lớn nhất năm ập tới, đem theo mọi thứ dưới đáy biển.',
      goal: { kind: 'survive', time: 110, text: 'Trụ qua cơn bão' },
      foes: { tom: 7, sua: 3, oc: 5, cua: 3 }, elites: [[35, 'tom'], [75, 'sua']],
      boss: [{ k: 'ngu', hp: 9800, name: 'Cá Ông Nổi Giận' }], cry: 'Sóng đã đưa ta tới. Sóng sẽ cuốn ngươi đi.',
      outro: 'Bão tan. Ruộng dưa dập nát, nhưng hạt vẫn còn. An Tiêm lại gieo.',
    },
    {
      ...IV, from: 90, pace: 2, title: 'Dưa đỏ về kinh', land: 'trai', mood: [1.4, 3],
      intro: 'Vua ăn quả dưa khắc tên An Tiêm, biết mình đã sai, cho thuyền ra đón. Giặc biển chiếm bến cảng, chặn đường về, cướp hết dưa.',
      goal: { kind: 'gather', need: 8, find: 'melon', text: 'Lấy lại dưa bị cướp' },
      foes: { linh: 9, xathu: 2.5, chuot: 3, bo: 2, ngua: [2, 40] }, elites: [[35, 'xathu'], [80, 'linh']],
      boss: [{ k: 'tuong', hp: 15000, name: 'Chúa Giặc Biển' }], cry: 'Muốn qua bến thì để lại dưa!',
      outro: 'Cả nhà về đến kinh thành, chia dưa cho khắp dân làng. Từ đó, ngày Tết nhà ai cũng có quả dưa hấu ruột đỏ trên bàn thờ.',
    },
  ],
}
