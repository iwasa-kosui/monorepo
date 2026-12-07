/** 埼玉県の観光・レジャー施設と公立施設（各施設・自治体の公式ページで確かめたもの） */
export const KANTO_SAITAMA_RULES: unknown[] = [
  // ---- 埼玉県さいたま市 ----
  {
    id: 'saitama-urawa-komaba-gym',
    title: '浦和駒場体育館',
    genre: 'sports',
    category: 'gym',
    disabled: '約半額',
    assistant: '1名約半額',
    conditions: '障害者手帳を窓口で提示。個人利用の料金が対象',
    eligibility: 'anyone',
    evidence:
      '※障害者手帳をお持ちの方は、窓口で提示してください。障害者手帳をお持ちの方と障害者1名につき介護者1名までのご利用の場合、利用料金が約半額になります。',
    sourceUrl: 'https://www.city.saitama.lg.jp/004/006/003/001/p034294.html',
    checkedAt: '2026-12-07',
    match: { names: ['浦和駒場体育館', 'さいたま市浦和駒場体育館'], brands: [], osmFilter: null },
    location: { lat: 35.872238, lon: 139.661453 }, // さいたま市浦和区駒場2-5-6
  },
  {
    id: 'saitama-omiya-budokan',
    title: '大宮武道館',
    genre: 'sports',
    category: 'gym',
    disabled: '約半額',
    assistant: '1名約半額',
    conditions: '障害者手帳を窓口で提示。個人利用の料金が対象',
    eligibility: 'anyone',
    evidence:
      '※障害者手帳をお持ちの方は、窓口で提示してください。障害者手帳をお持ちの方と障害者1名につき介護者1名までのご利用の場合、利用料金が約半額になります。',
    sourceUrl: 'https://www.city.saitama.lg.jp/004/006/003/001/p077466.html',
    checkedAt: '2026-12-07',
    match: { names: ['大宮武道館', 'さいたま市大宮武道館'], brands: [], osmFilter: null },
    location: { lat: 35.937374, lon: 139.651810 }, // さいたま市見沼区堀崎町12-36
  },
  {
    id: 'saitama-omiya-gym',
    title: '大宮体育館',
    genre: 'sports',
    category: 'gym',
    disabled: '約半額',
    assistant: '1名約半額',
    conditions: '障害者手帳を窓口で提示。個人利用の料金が対象',
    eligibility: 'anyone',
    evidence:
      '※障害者手帳をお持ちの方は、窓口で提示してください。障害者手帳をお持ちの方と障害者1名につき介護者1名までのご利用の場合、利用料金が約半額になります。',
    sourceUrl: 'https://www.city.saitama.lg.jp/004/006/003/001/p077467.html',
    checkedAt: '2026-12-07',
    match: { names: ['大宮体育館', 'さいたま市大宮体育館'], brands: [], osmFilter: null },
    location: { lat: 35.922989, lon: 139.643799 }, // さいたま市見沼区大和田町1-305
  },
  {
    id: 'saitama-kinen-sogo-gym',
    title: 'サイデン化学アリーナさいたま（記念総合体育館）',
    genre: 'sports',
    category: 'gym',
    disabled: '約半額',
    assistant: '1名約半額',
    conditions: '障害者手帳を窓口で提示。個人利用の料金が対象',
    eligibility: 'anyone',
    evidence:
      '※障害者手帳をお持ちの方は、窓口で提示してください。障害者手帳をお持ちの方と障害者1名につき介護者1名までのご利用の場合、利用料金が約半額になります。',
    sourceUrl: 'https://www.city.saitama.lg.jp/004/006/003/001/p077482.html',
    checkedAt: '2026-12-07',
    match: {
      names: ['サイデン化学アリーナさいたま', 'さいたま市記念総合体育館', '記念総合体育館', 'サイデン化学アリーナ'],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 35.856750, lon: 139.610306 }, // さいたま市桜区道場4-3-1
  },
  {
    id: 'saitama-urawa-nishi-gym',
    title: '浦和西体育館',
    genre: 'sports',
    category: 'gym',
    disabled: '約半額',
    assistant: '1名約半額',
    conditions: '障害者手帳を窓口で提示。個人利用の料金が対象',
    eligibility: 'anyone',
    evidence:
      '※障害者手帳をお持ちの方は、窓口で提示してください。障害者手帳をお持ちの方と障害者1名につき介護者1名までのご利用の場合、利用料金が約半額になります。',
    sourceUrl: 'https://www.city.saitama.lg.jp/004/006/003/001/p077483.html',
    checkedAt: '2026-12-07',
    match: { names: ['浦和西体育館', 'さいたま市浦和西体育館'], brands: [], osmFilter: null },
    location: { lat: 35.857872, lon: 139.601883 }, // さいたま市桜区大字下大久保1676-1
  },
  {
    id: 'saitama-yono-gym',
    title: '与野体育館',
    genre: 'sports',
    category: 'gym',
    disabled: '約半額',
    assistant: '1名約半額',
    conditions: '障害者手帳を窓口で提示。個人利用の料金が対象',
    eligibility: 'anyone',
    evidence:
      '※障害者手帳をお持ちの方は、窓口で提示してください。障害者手帳をお持ちの方と障害者1名につき介護者1名までのご利用の場合、利用料金が約半額になります。',
    sourceUrl: 'https://www.city.saitama.lg.jp/004/006/003/001/p077956.html',
    checkedAt: '2026-12-07',
    match: { names: ['与野体育館', 'さいたま市与野体育館'], brands: [], osmFilter: null },
    location: { lat: 35.884483, lon: 139.626450 }, // さいたま市中央区下落合5-8-10
  },
  {
    id: 'saitama-shimoochiai-pool',
    title: '下落合プール（さいたま市）',
    genre: 'sports',
    category: 'pool',
    disabled: '半額',
    assistant: '1名半額',
    conditions: '障害者手帳を窓口で提示（ミライロID可）。介護者1人も対象（市の障害者福祉ガイドによる）',
    eligibility: 'anyone',
    evidence: '・障害者手帳をお持ちの方は、窓口で提示してください。上記料金の半額になります。',
    sourceUrl: 'https://www.city.saitama.lg.jp/004/006/003/002/p033942.html',
    checkedAt: '2026-12-07',
    match: { names: ['下落合プール', 'さいたま市下落合プール'], brands: [], osmFilter: null },
    location: { lat: 35.884769, lon: 139.626526 }, // さいたま市中央区下落合5-11-10
  },
  {
    id: 'saitama-minuma-healthy-land',
    title: '見沼ヘルシーランド',
    genre: 'sports',
    category: 'bath',
    disabled: '半額',
    assistant: '1名半額',
    conditions: '手帳や受給者証などの提示。入館料が対象（10円未満切捨て）',
    eligibility: 'anyone',
    evidence:
      '障害者及び付添いの方1名は入館料が半額（10円未満切捨）となりますので、該当する証明（手帳や受給者証等）を提示してください。',
    sourceUrl: 'https://www.city.saitama.lg.jp/004/006/007/p010690.html',
    checkedAt: '2026-12-07',
    match: { names: ['見沼ヘルシーランド'], brands: [], osmFilter: null },
    location: { lat: 35.882153, lon: 139.712738 }, // さいたま市緑区大崎322-1
  },
  {
    id: 'saitama-uchu-gekijo',
    title: 'さいたま市宇宙劇場（プラネタリウム）',
    genre: 'museum',
    category: 'science',
    disabled: '半額',
    assistant: '1名半額',
    conditions: '障がい者手帳の提示。5階受付で購入',
    eligibility: 'anyone',
    evidence: '障がい者手帳をお持ちの方と、付き添いの方1名まで半額となります。',
    sourceUrl: 'https://www.ucyugekijo.jp/',
    checkedAt: '2026-12-07',
    match: { names: ['さいたま市宇宙劇場', '宇宙劇場'], brands: [], osmFilter: null },
    location: { lat: 35.904289, lon: 139.624069 }, // さいたま市大宮区錦町682-2
  },
  {
    id: 'saitama-urawa-art-museum',
    title: 'うらわ美術館',
    genre: 'museum',
    category: 'art_museum',
    disabled: '半額',
    assistant: '1名半額',
    conditions: '障害者手帳、受給者証など（ミライロID可）の提示。付き添いの介護者1人も対象。観覧料が対象',
    eligibility: 'anyone',
    evidence: '次の施設で、使用料が半額（10円未満切捨て）になります。●うらわ美術館',
    sourceUrl: 'https://www.city.saitama.lg.jp/002/003/004/003/001/p005696_d/fil/13_12syou-koukyouryoukin.pdf',
    checkedAt: '2026-12-07',
    match: { names: ['うらわ美術館', 'さいたま市うらわ美術館'], brands: [], osmFilter: null },
    location: { lat: 35.860828, lon: 139.652969 }, // さいたま市浦和区仲町2-5-1
  },
  {
    id: 'saitama-youth-space-science-museum',
    title: 'さいたま市青少年宇宙科学館（プラネタリウム）',
    genre: 'museum',
    category: 'science',
    disabled: '半額',
    assistant: '1名半額',
    conditions:
      '障害者手帳、受給者証など（ミライロID可）の提示。付き添いの介護者1人も対象。入場料（プラネタリウム）が対象',
    eligibility: 'anyone',
    evidence: '次の施設で、使用料が半額（10円未満切捨て）になります。●青少年宇宙科学館（入場料及び使用料）',
    sourceUrl: 'https://www.city.saitama.lg.jp/002/003/004/003/001/p005696_d/fil/13_12syou-koukyouryoukin.pdf',
    checkedAt: '2026-12-07',
    match: { names: ['さいたま市青少年宇宙科学館', '青少年宇宙科学館'], brands: [], osmFilter: null },
    location: { lat: 35.872120, lon: 139.664810 }, // さいたま市浦和区駒場2-3-45
  },
  {
    id: 'saitama-iwatsuki-ningyo-museum',
    title: 'さいたま市岩槻人形博物館',
    genre: 'museum',
    category: 'museum',
    disabled: '半額',
    assistant: '1名半額',
    conditions: '障害者手帳、受給者証など（ミライロID可）の提示。付き添いの介護者1人も対象。観覧料が対象',
    eligibility: 'anyone',
    evidence: '次の施設で、使用料が半額（10円未満切捨て）になります。●岩槻人形博物館',
    sourceUrl: 'https://www.city.saitama.lg.jp/002/003/004/003/001/p005696_d/fil/13_12syou-koukyouryoukin.pdf',
    checkedAt: '2026-12-07',
    match: { names: ['さいたま市岩槻人形博物館', '岩槻人形博物館'], brands: [], osmFilter: null },
    location: { lat: 35.951191, lon: 139.698959 }, // さいたま市岩槻区本町6-1-1
  },
  {
    id: 'saitama-omiya-bonsai-art-museum',
    title: 'さいたま市大宮盆栽美術館',
    genre: 'museum',
    category: 'art_museum',
    disabled: '半額',
    assistant: '1名半額',
    conditions:
      '障害者手帳、受給者証など（ミライロID可）の提示。付き添いの介護者1人も対象。観覧料が対象（駐車場使用料は無料）',
    eligibility: 'anyone',
    evidence: '次の施設で、使用料が半額（10円未満切捨て）になります。●大宮盆栽美術館（駐車場使用料は無料）',
    sourceUrl: 'https://www.city.saitama.lg.jp/002/003/004/003/001/p005696_d/fil/13_12syou-koukyouryoukin.pdf',
    checkedAt: '2026-12-07',
    match: { names: ['さいたま市大宮盆栽美術館', '大宮盆栽美術館'], brands: [], osmFilter: null },
    location: { lat: 35.928982, lon: 139.633408 }, // さいたま市北区土呂町2丁目24番地3
  },
  {
    id: 'saitama-mihashi-sogo-park-pool',
    title: '三橋総合公園（屋内プール・体育館）',
    genre: 'sports',
    category: 'pool',
    disabled: '半額',
    assistant: '1名半額',
    conditions: '障害者手帳を窓口で提示（ミライロID可）。介護者1人も対象（市の障害者福祉ガイドによる）',
    eligibility: 'anyone',
    evidence: '※障害者手帳をお持ちの方は、窓口で提示してください。上記料金の半額になります。',
    sourceUrl: 'https://www.city.saitama.lg.jp/004/006/003/003/p033466.html',
    checkedAt: '2026-12-07',
    match: {
      names: ['三橋総合公園', '三橋総合公園屋内プール', '三橋プール', '三橋総合公園体育館'],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 35.912537, lon: 139.596725 }, // さいたま市西区三橋5-190
  },
  {
    id: 'saitama-iwatsuki-bunka-park',
    title: '岩槻文化公園（体育館など）',
    genre: 'sports',
    category: 'gym',
    disabled: '半額',
    assistant: '1名半額',
    conditions: '障害者手帳を窓口で提示（ミライロID可）。介護者1人も対象（市の障害者福祉ガイドによる）',
    eligibility: 'anyone',
    evidence: '※障害者手帳をお持ちの方は、窓口で提示してください。上記料金の半額になります。',
    sourceUrl: 'https://www.city.saitama.lg.jp/004/006/003/003/p033552.html',
    checkedAt: '2026-12-07',
    match: { names: ['岩槻文化公園', '岩槻文化公園体育館'], brands: [], osmFilter: null },
    location: { lat: 35.942547, lon: 139.724182 }, // さいたま市岩槻区大字村国229番地
  },
  {
    id: 'saitama-owada-park-pool',
    title: '大和田公園プール（夏季）',
    genre: 'sports',
    category: 'pool',
    disabled: '半額',
    assistant: '1名半額',
    conditions: '障害者手帳を窓口で提示（ミライロID可）。介護者1人も対象（市の障害者福祉ガイドによる）',
    eligibility: 'anyone',
    evidence: '※障害者手帳をお持ちの方は、窓口で提示してください。上記料金の半額になります。',
    sourceUrl: 'https://www.city.saitama.lg.jp/004/006/003/003/p033457.html',
    checkedAt: '2026-12-07',
    match: { names: ['大和田公園プール', '大和田公園', 'さいたま市大和田公園プール'], brands: [], osmFilter: null },
    location: { lat: 35.922512, lon: 139.641052 }, // さいたま市大宮区寿能町2-519
  },
  {
    id: 'saitama-iwatsuki-onsui-pool',
    title: '岩槻温水プール',
    genre: 'sports',
    category: 'pool',
    disabled: '半額',
    assistant: '1名半額',
    conditions: '障害者手帳を窓口で提示。プール利用料金が対象',
    eligibility: 'anyone',
    evidence:
      '※障害者手帳をお持ちの方は、上記のプール利用料金が半額になりますので、窓口で提示してください。なお、障害者1人につき介護者1人も半額になります。',
    sourceUrl: 'https://www.city.saitama.lg.jp/004/006/003/003/p033931.html',
    checkedAt: '2026-12-07',
    match: { names: ['岩槻温水プール', 'さいたま市岩槻温水プール'], brands: [], osmFilter: null },
    location: { lat: 35.954430, lon: 139.704575 }, // さいたま市岩槻区本丸3-17-2
  },
  {
    id: 'saitama-sakura-kankyo-center-yonetsu',
    title: '桜環境センター 余熱体験施設',
    genre: 'sports',
    category: 'bath',
    disabled: '半額',
    assistant: '半額',
    conditions: '障害者手帳などの提示。余熱体験施設（温浴・ウォーキングプールなど）の使用料が対象',
    eligibility: 'anyone',
    evidence: '小学校就学前は無料、障害者及び介護者は半額',
    sourceUrl: 'https://www.city.saitama.lg.jp/001/006/011/001/005/p39675.html',
    checkedAt: '2026-12-07',
    match: {
      names: ['桜環境センター', 'さいたま市桜環境センター', '桜環境センター余熱体験施設', '余熱体験施設'],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 35.844986, lon: 139.618881 }, // さいたま市桜区新開4-2-1
  },
  {
    id: 'saitama-higashi-rakuen-yupal-hizako',
    title: 'ゆーぱる ひざこ（健康福祉センター東楽園）',
    genre: 'sports',
    category: 'bath',
    disabled: '半額',
    assistant: '1名半額',
    conditions: '障害者手帳の提示。温水プール・温浴施設の使用料が対象',
    eligibility: 'anyone',
    evidence: '障害者手帳をお持ちの方と介助者1名は半額となります。',
    sourceUrl: 'https://www.city.saitama.lg.jp/002/003/003/002/002/p115451.html',
    checkedAt: '2026-12-07',
    match: {
      names: [
        'ゆーぱる ひざこ',
        'ゆーぱるひざこ',
        '健康福祉センター東楽園',
        '東楽園',
        'さいたま市健康福祉センター東楽園',
      ],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 35.926155, lon: 139.686829 }, // さいたま市見沼区膝子984番地
  },
  {
    id: 'saitama-nishi-rakuen',
    title: '健康福祉センター西楽園',
    genre: 'sports',
    category: 'bath',
    disabled: '半額',
    assistant: '1名半額',
    conditions:
      '障害者手帳、受給者証など（ミライロID可）の提示。付き添いの介護者1人も対象。温水プール・浴室などの使用料が対象',
    eligibility: 'anyone',
    evidence: '次の施設で、使用料が半額（10円未満切捨て）になります。●健康福祉センター西楽園',
    sourceUrl: 'https://www.city.saitama.lg.jp/002/003/004/003/001/p005696_d/fil/13_12syou-koukyouryoukin.pdf',
    checkedAt: '2026-12-07',
    match: {
      names: ['健康福祉センター西楽園', '西楽園', 'さいたま市健康福祉センター西楽園'],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 35.932823, lon: 139.553772 }, // さいたま市西区大字宝来60-1
  },
  {
    id: 'saitama-sainokuni-arts-theater-parking',
    title: '彩の国さいたま芸術劇場の駐車場',
    genre: 'parking',
    category: 'parking',
    disabled: '無料',
    assistant: null,
    conditions: '障害者手帳を1階の総合インフォメーションで提示（無料サービス券を交付）',
    eligibility: 'anyone',
    evidence:
      '※障害者手帳をお持ちの方は、1階の総合インフォメーションで手帳を提示していただければ、無料サービス券を交付します。',
    sourceUrl: 'https://www.saf.or.jp/arthall/access/',
    checkedAt: '2026-12-07',
    match: { names: ['彩の国さいたま芸術劇場', '彩の国さいたま芸術劇場駐車場'], brands: [], osmFilter: null },
    location: { lat: 35.876030, lon: 139.621567 }, // さいたま市中央区上峰3-15-1
  },
  {
    id: 'saitama-saitama-kaikan-parking',
    title: '埼玉会館の駐車場',
    genre: 'parking',
    category: 'parking',
    disabled: '無料',
    assistant: null,
    conditions: '障害者手帳を入庫時に本人が提示',
    eligibility: 'anyone',
    evidence: '※ 障害者手帳をお持ちの方は、入庫時にご提示頂くと駐車料金が免除されますのでお申し付けください。',
    sourceUrl: 'https://www.saf.or.jp/saitama/access/',
    checkedAt: '2026-12-07',
    match: { names: ['埼玉会館', '埼玉会館駐車場'], brands: [], osmFilter: null },
    location: { lat: 35.857227, lon: 139.652298 }, // 埼玉県さいたま市浦和区高砂3-1-4
  },
  // ---- 埼玉県川越市 ----
  {
    id: 'saitama-kawagoe-matsuri-kaikan',
    title: '川越まつり会館',
    genre: 'museum',
    category: 'museum',
    disabled: '無料',
    assistant: '1名無料',
    conditions: '身体障害者手帳・精神障害者保健福祉手帳・療育手帳の持参。介護者は障害者1人に対し1人まで',
    eligibility: 'anyone',
    evidence:
      '※身体障害者手帳、精神障害者保健福祉手帳又は療育手帳をご持参の方及びその介護者(障害者1人に対し1人まで)は、無料となります。',
    sourceUrl: 'https://www.kawagoematsuri.jp/matsurimuseum/',
    checkedAt: '2026-12-07',
    match: { names: ['川越まつり会館'], brands: [], osmFilter: null },
    location: { lat: 35.924232, lon: 139.482620 }, // 埼玉県川越市元町2丁目1番地10
  },
  {
    id: 'saitama-kawagoe-art-museum',
    title: '川越市立美術館',
    genre: 'museum',
    category: 'art_museum',
    disabled: '無料',
    assistant: '1名無料',
    conditions:
      '身体障害者手帳・精神障害者保健福祉手帳・療育手帳の持参、またはミライロIDの提示。介護者は障害者1人に対し1人まで',
    eligibility: 'anyone',
    evidence:
      '身体障害者手帳、精神障害者保健福祉手帳又は療育手帳をご持参の方、及びその介護者（障害者1人に対し1人まで）は無料',
    sourceUrl: 'https://www.city.kawagoe.saitama.jp/artmuseum/a-info/1013686.html',
    checkedAt: '2026-12-07',
    match: { names: ['川越市立美術館'], brands: [], osmFilter: null },
    location: { lat: 35.925831, lon: 139.491272 }, // 埼玉県川越市郭町2丁目30番地1
  },
  {
    id: 'saitama-yaoko-kawagoe-museum',
    title: 'ヤオコー川越美術館（三栖右嗣記念館）',
    genre: 'museum',
    category: 'art_museum',
    disabled: '無料',
    assistant: '1名無料',
    conditions: '障害者手帳の提示。入館料が対象',
    eligibility: 'anyone',
    evidence: '※障がいのある方（手帳をご提示）と、その介助者の方お一人様まで無料。',
    sourceUrl: 'https://www.yaoko-net.com/museum/info/index.html',
    checkedAt: '2026-12-07',
    match: {
      names: [
        'ヤオコー川越美術館',
        'ヤオコー川越美術館 三栖右嗣記念館',
        'ヤオコー川越美術館・三栖右嗣記念館',
        '三栖右嗣記念館',
      ],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 35.928829, lon: 139.489761 }, // 埼玉県川越市氷川町109-1
  },
  {
    id: 'saitama-kawagoe-kyu-yamazakike-bettei',
    title: '旧山崎家別邸',
    genre: 'worship',
    category: 'historic',
    disabled: '無料',
    assistant: '1名無料',
    conditions: '身体障害者手帳・精神障害者保健福祉手帳・療育手帳の持参。介護者は障害者1人に対し1人まで',
    eligibility: 'anyone',
    evidence:
      '※身体障害者手帳、精神障害者保健福祉手帳又は療育手帳をご持参の方及びその介護者（障害者1人に対し1人まで）は無料となります。',
    sourceUrl: 'https://www.city.kawagoe.saitama.jp/kanko/k-spots/1011557/1011563.html',
    checkedAt: '2026-12-07',
    match: { names: ['旧山崎家別邸'], brands: [], osmFilter: null },
    location: { lat: 35.921768, lon: 139.484344 }, // 川越市松江町2丁目7番地8
  },
  // ---- 埼玉県秩父市 ----
  {
    id: 'saitama-chichibu-matsuri-kaikan',
    title: '秩父まつり会館',
    genre: 'museum',
    category: 'museum',
    disabled: '無料',
    assistant: '1名無料',
    conditions:
      '身体障害者手帳・療育手帳・精神障害者保健福祉手帳・障害福祉サービス受給者証など、またはミライロIDの提示',
    eligibility: 'anyone',
    evidence:
      '※身体障害者手帳・療育手帳・精神障害者保健福祉手帳・障害福祉サービス受給者証・被爆者健康手帳・戦傷病者手帳をお持ちの方とその介護者（1名まで）は無料。',
    sourceUrl: 'https://www.chichibu-matsuri.jp/riyo/',
    checkedAt: '2026-12-07',
    match: { names: ['秩父まつり会館'], brands: [], osmFilter: null },
    location: { lat: 35.997261, lon: 139.085007 }, // 埼玉県秩父市番場町2-8
  },
  // ---- 埼玉県狭山市 ----
  {
    id: 'saitama-sayama-city-museum',
    title: '狭山市立博物館',
    genre: 'museum',
    category: 'museum',
    disabled: '無料',
    assistant: '1名無料',
    conditions: '身体障害者手帳・療育手帳・精神障害者保健福祉手帳などの提示。入館料が対象',
    eligibility: 'anyone',
    evidence:
      '※次の各種手帳をお持ちの方は、付き添い1名まで免除。身体障害者手帳、療育手帳、精神障害者保険福祉手帳、戦傷病者手帳、被爆者健康手帳',
    sourceUrl: 'https://sayama-city-museum.com/guide/',
    checkedAt: '2026-12-07',
    match: { names: ['狭山市立博物館'], brands: [], osmFilter: null },
    location: { lat: 35.847527, lon: 139.395081 }, // 埼玉県狭山市稲荷山1丁目23番地1
  },
  {
    id: 'saitama-sayama-chikozan-kodomo-zoo',
    title: '狭山市立智光山公園こども動物園',
    genre: 'leisure',
    category: 'zoo',
    disabled: '無料',
    assistant: '1名無料',
    conditions: '身体障害者手帳・療育手帳・精神障害者保健福祉手帳の提示。入園料が対象',
    eligibility: 'anyone',
    evidence: '※次の方は、入園料が免除されますので手帳をご提示ください 身体障害者手帳をお持ちの方及び介護者1名',
    sourceUrl: 'https://www.city.sayama.saitama.jp/shisei/shisetsu/doubutsuen/dobutsuen/index.html',
    checkedAt: '2026-12-07',
    match: {
      names: ['智光山公園こども動物園', '狭山市立智光山公園こども動物園', 'こども動物園'],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 35.879810, lon: 139.393951 }, // 狭山市柏原864番地の1
  },
  // ---- 埼玉県川口市 ----
  {
    id: 'saitama-skipcity-visual-museum',
    title: 'SKIPシティ 彩の国ビジュアルプラザ 映像ミュージアム',
    genre: 'museum',
    category: 'museum',
    disabled: '無料',
    assistant: '1名無料',
    conditions: '障害者手帳等の提示。入館料が対象',
    eligibility: 'anyone',
    evidence: '※障害者手帳等をお持ちの方（付添1名含む）は無料です。',
    sourceUrl: 'https://www.skipcity.jp/visit/info/',
    checkedAt: '2026-12-07',
    match: {
      names: [
        '映像ミュージアム',
        '彩の国ビジュアルプラザ 映像ミュージアム',
        'SKIPシティ映像ミュージアム',
        '彩の国ビジュアルプラザ',
        'SKIPシティ 彩の国ビジュアルプラザ',
      ],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 35.827503, lon: 139.721558 }, // 埼玉県川口市上青木3-12-63
  },
  {
    id: 'saitama-kawaguchi-green-center',
    title: '川口市立グリーンセンター',
    genre: 'garden',
    category: 'botanical',
    disabled: '無料',
    assistant: '1名無料',
    conditions:
      '身体障がい者手帳・療育手帳・精神障がい者保健福祉手帳・障害福祉サービス受給者証などの原本を提示。入園料が対象（ミニ鉄道・フィールドアスレチックは減額）',
    eligibility: 'anyone',
    evidence:
      '・入園の際に、以下のいずれかの書類を提示いただくと、障がい者の方１名とその介護者の方１名の入園料が免除になります。',
    sourceUrl: 'https://greencenter.1110city.com/info.html',
    checkedAt: '2026-12-07',
    match: {
      names: ['川口市立グリーンセンター', 'グリーンセンター', '川口グリーンセンター'],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 35.845146, lon: 139.726974 }, // 埼玉県川口市新井宿700
  },
  {
    id: 'saitama-kawaguchi-nishi-sports-center',
    title: '川口市立西スポーツセンター',
    genre: 'sports',
    category: 'gym',
    disabled: '半額',
    assistant: '1名半額',
    conditions:
      '障害者手帳・受給者証など（ミライロID、マイナポータル可）の提示。個人利用に限る。介護者は障害者1人につき1人まで。対象: 体育館、体育室、プール、トレーニングルームの使用料',
    eligibility: 'anyone',
    evidence:
      '障害者およびその介護者の経済的負担を軽減し、積極的な社会参加と自立促進を図ることを目的として、次に掲げる各施設の使用料などを減免しています。 西スポーツセンター 体育館、体育室、プール、トレーニングルームの使用料 ５割引',
    sourceUrl: 'https://www.city.kawaguchi.lg.jp/material/files/group/43/8hassyou2026.pdf',
    checkedAt: '2026-12-07',
    match: {
      names: ['西スポーツセンター', '川口市立西スポーツセンター', '川口市西スポーツセンター'],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 35.804897, lon: 139.708786 }, // 川口市川口6-9-29
  },
  {
    id: 'saitama-kawaguchi-totsuka-sports-center',
    title: '川口市立戸塚スポーツセンター',
    genre: 'sports',
    category: 'gym',
    disabled: '半額',
    assistant: '1名半額',
    conditions:
      '障害者手帳・受給者証など（ミライロID、マイナポータル可）の提示。個人利用に限る。介護者は障害者1人につき1人まで。対象: アリーナ、体育室、プール、トレーニングルーム、弓道場の使用料',
    eligibility: 'anyone',
    evidence:
      '障害者およびその介護者の経済的負担を軽減し、積極的な社会参加と自立促進を図ることを目的として、次に掲げる各施設の使用料などを減免しています。 戸塚スポーツセンター アリーナ、体育室、プール、トレーニングルーム、弓道場の使用料 ５割引',
    sourceUrl: 'https://www.city.kawaguchi.lg.jp/material/files/group/43/8hassyou2026.pdf',
    checkedAt: '2026-12-07',
    match: { names: ['川口市立戸塚スポーツセンター', '川口市戸塚スポーツセンター'], brands: [], osmFilter: null },
    location: { lat: 35.862659, lon: 139.747803 }, // 川口市戸塚南3-22-1
  },
  {
    id: 'saitama-kawaguchi-taiiku-budo-center',
    title: '川口市立体育武道センター',
    genre: 'sports',
    category: 'gym',
    disabled: '半額',
    assistant: '1名半額',
    conditions:
      '障害者手帳・受給者証など（ミライロID、マイナポータル可）の提示。個人利用に限る。介護者は障害者1人につき1人まで。対象: 体育館、トレーニングルームの使用料',
    eligibility: 'anyone',
    evidence:
      '障害者およびその介護者の経済的負担を軽減し、積極的な社会参加と自立促進を図ることを目的として、次に掲げる各施設の使用料などを減免しています。 体育武道センター 体育館、トレーニングルームの使用料 ５割引',
    sourceUrl: 'https://www.city.kawaguchi.lg.jp/material/files/group/43/8hassyou2026.pdf',
    checkedAt: '2026-12-07',
    match: {
      names: ['体育武道センター', '川口市立体育武道センター', '川口市体育武道センター'],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 35.821564, lon: 139.713898 }, // 川口市西青木5-3-4
  },
  {
    id: 'saitama-kawaguchi-aokicho-park',
    title: '青木町公園総合運動場',
    genre: 'sports',
    category: 'pool',
    disabled: '半額',
    assistant: '1名半額',
    conditions:
      '障害者手帳・受給者証など（ミライロID、マイナポータル可）の提示。個人利用に限る。介護者は障害者1人につき1人まで。対象: 陸上競技場、弓道場、プールの使用料',
    eligibility: 'anyone',
    evidence:
      '障害者およびその介護者の経済的負担を軽減し、積極的な社会参加と自立促進を図ることを目的として、次に掲げる各施設の使用料などを減免しています。 青木町公園総合運動場 陸上競技場、弓道場、プールの使用料 ５割引',
    sourceUrl: 'https://www.city.kawaguchi.lg.jp/material/files/group/43/8hassyou2026.pdf',
    checkedAt: '2026-12-07',
    match: {
      names: ['青木町公園総合運動場', '青木町公園総合運動場プール', '青木町公園プール'],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 35.820686, lon: 139.709641 }, // 川口市西青木4-8-1
  },
  {
    id: 'saitama-kawaguchi-higashi-sports-center',
    title: '川口市立東スポーツセンター',
    genre: 'sports',
    category: 'gym',
    disabled: '半額',
    assistant: '1名半額',
    conditions:
      '障害者手帳・受給者証など（ミライロID、マイナポータル可）の提示。個人利用に限る。介護者は障害者1人につき1人まで。対象: 体育館、卓球室、プール、トレーニングルームの使用料',
    eligibility: 'anyone',
    evidence:
      '障害者およびその介護者の経済的負担を軽減し、積極的な社会参加と自立促進を図ることを目的として、次に掲げる各施設の使用料などを減免しています。 東スポーツセンター 体育館、卓球室、プール、トレーニングルームの使用料 ５割引',
    sourceUrl: 'https://www.city.kawaguchi.lg.jp/material/files/group/43/8hassyou2026.pdf',
    checkedAt: '2026-12-07',
    match: {
      names: ['東スポーツセンター', '川口市立東スポーツセンター', '川口市東スポーツセンター'],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 35.797733, lon: 139.750046 }, // 川口市東領家2-27-1
  },
  {
    id: 'saitama-kawaguchi-shingo-sports-center',
    title: '川口市立新郷スポーツセンター',
    genre: 'sports',
    category: 'gym',
    disabled: '半額',
    assistant: '1名半額',
    conditions:
      '障害者手帳・受給者証など（ミライロID、マイナポータル可）の提示。個人利用に限る。介護者は障害者1人につき1人まで。対象: 体育館、プールの使用料',
    eligibility: 'anyone',
    evidence:
      '障害者およびその介護者の経済的負担を軽減し、積極的な社会参加と自立促進を図ることを目的として、次に掲げる各施設の使用料などを減免しています。 新郷スポーツセンター 体育館、プールの使用料 ５割引',
    sourceUrl: 'https://www.city.kawaguchi.lg.jp/material/files/group/43/8hassyou2026.pdf',
    checkedAt: '2026-12-07',
    match: {
      names: ['新郷スポーツセンター', '川口市立新郷スポーツセンター', '川口市新郷スポーツセンター'],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 35.817818, lon: 139.765579 }, // 川口市大字東本郷80
  },
  {
    id: 'saitama-kawaguchi-shiba-sports-center',
    title: '川口市立芝スポーツセンター',
    genre: 'sports',
    category: 'gym',
    disabled: '半額',
    assistant: '1名半額',
    conditions:
      '障害者手帳・受給者証など（ミライロID、マイナポータル可）の提示。個人利用に限る。介護者は障害者1人につき1人まで。対象: 体育館、卓球コーナー、トレーニングルームの使用料',
    eligibility: 'anyone',
    evidence:
      '障害者およびその介護者の経済的負担を軽減し、積極的な社会参加と自立促進を図ることを目的として、次に掲げる各施設の使用料などを減免しています。 芝スポーツセンター 体育館、卓球コーナー、トレーニングルームの使用料 ５割引',
    sourceUrl: 'https://www.city.kawaguchi.lg.jp/material/files/group/43/8hassyou2026.pdf',
    checkedAt: '2026-12-07',
    match: {
      names: ['芝スポーツセンター', '川口市立芝スポーツセンター', '川口市芝スポーツセンター'],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 35.843132, lon: 139.697128 }, // 川口市芝高木2-12-52
  },
  {
    id: 'saitama-kawaguchi-angyo-sports-center',
    title: '川口市立安行スポーツセンター',
    genre: 'sports',
    category: 'gym',
    disabled: '半額',
    assistant: '1名半額',
    conditions:
      '障害者手帳・受給者証など（ミライロID、マイナポータル可）の提示。個人利用に限る。介護者は障害者1人につき1人まで。対象: 体育館、プール、トレーニングルームの使用料',
    eligibility: 'anyone',
    evidence:
      '障害者およびその介護者の経済的負担を軽減し、積極的な社会参加と自立促進を図ることを目的として、次に掲げる各施設の使用料などを減免しています。 安行スポーツセンター 体育館、プール、トレーニングルームの使用料 ５割引',
    sourceUrl: 'https://www.city.kawaguchi.lg.jp/material/files/group/43/8hassyou2026.pdf',
    checkedAt: '2026-12-07',
    match: {
      names: ['安行スポーツセンター', '川口市立安行スポーツセンター', '川口市安行スポーツセンター'],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 35.847507, lon: 139.765182 }, // 川口市大字安行領家880
  },
  {
    id: 'saitama-kawaguchi-sunr-asahi',
    title: 'サンアール朝日（余熱利用施設）',
    genre: 'sports',
    category: 'bath',
    disabled: '半額',
    assistant: '1名半額',
    conditions:
      '障害者手帳・受給者証など（ミライロID、マイナポータル可）の提示。個人利用に限る。介護者は障害者1人につき1人まで。対象: 余熱利用施設の使用料',
    eligibility: 'anyone',
    evidence:
      '障害者およびその介護者の経済的負担を軽減し、積極的な社会参加と自立促進を図ることを目的として、次に掲げる各施設の使用料などを減免しています。 サンアール朝日 余熱利用施設の使用料 ５割引',
    sourceUrl: 'https://www.city.kawaguchi.lg.jp/material/files/group/43/8hassyou2026.pdf',
    checkedAt: '2026-12-07',
    match: {
      names: ['サンアール朝日', '余熱利用施設サンアール朝日', '川口市リサイクルプラザ サンアール朝日'],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 35.811607, lon: 139.744064 }, // 埼玉県川口市朝日4-21-33
  },
  {
    id: 'saitama-kawaguchi-science-museum',
    title: '川口市立科学館（サイエンスワールド）',
    genre: 'museum',
    category: 'science',
    disabled: '半額',
    assistant: '1名半額',
    conditions:
      '障害者手帳・受給者証など（ミライロID、マイナポータル可）の提示。個人利用に限る。介護者は障害者1人につき1人まで。対象: 入場料および観覧料（年間入場券および年間観覧券を除く）',
    eligibility: 'anyone',
    evidence:
      '障害者およびその介護者の経済的負担を軽減し、積極的な社会参加と自立促進を図ることを目的として、次に掲げる各施設の使用料などを減免しています。 科学館 入場料および観覧料（年間入場券および年間観覧券を除く） ５割引',
    sourceUrl: 'https://www.city.kawaguchi.lg.jp/material/files/group/43/8hassyou2026.pdf',
    checkedAt: '2026-12-07',
    match: {
      names: ['川口市立科学館', '川口市立科学館・サイエンスワールド', 'サイエンスワールド', '川口市科学館'],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 35.827053, lon: 139.719635 }, // 川口市上青木3-12-18
  },
  {
    id: 'saitama-kawaguchi-atlia',
    title: '川口市立アートギャラリー・アトリア',
    genre: 'museum',
    category: 'art_museum',
    disabled: '半額',
    assistant: '1名半額',
    conditions:
      '障害者手帳・受給者証など（ミライロID、マイナポータル可）の提示。個人利用に限る。介護者は障害者1人につき1人まで。対象: 自主企画展の観覧料',
    eligibility: 'anyone',
    evidence:
      '障害者およびその介護者の経済的負担を軽減し、積極的な社会参加と自立促進を図ることを目的として、次に掲げる各施設の使用料などを減免しています。 アートギャラリー「アトリア」 自主企画展の観覧料 ５割引',
    sourceUrl: 'https://www.city.kawaguchi.lg.jp/material/files/group/43/8hassyou2026.pdf',
    checkedAt: '2026-12-07',
    match: {
      names: [
        '川口市立アートギャラリー・アトリア',
        'アートギャラリー・アトリア',
        'アトリア',
        '川口市立アートギャラリー アトリア',
      ],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 35.807053, lon: 139.716049 }, // 埼玉県川口市並木元町1-76
  },
  {
    id: 'saitama-kawaguchi-art-museum',
    title: '川口市立美術館',
    genre: 'museum',
    category: 'art_museum',
    disabled: '半額',
    assistant: '1名半額',
    conditions:
      '障害者手帳・受給者証など（ミライロID、マイナポータル可）の提示。個人利用に限る。介護者は障害者1人につき1人まで。対象: 常設展及び自主企画展の観覧料',
    eligibility: 'anyone',
    evidence:
      '障害者およびその介護者の経済的負担を軽減し、積極的な社会参加と自立促進を図ることを目的として、次に掲げる各施設の使用料などを減免しています。 美術館 常設展及び自主企画展の観覧料 ５割引',
    sourceUrl: 'https://www.city.kawaguchi.lg.jp/material/files/group/43/8hassyou2026.pdf',
    checkedAt: '2026-12-07',
    match: { names: ['川口市立美術館'], brands: [], osmFilter: null },
    location: { lat: 35.800964, lon: 139.716476 }, // 埼玉県川口市川口3-1-2
  },
  // ---- 埼玉県川島町 ----
  {
    id: 'saitama-toyama-kinenkan',
    title: '遠山記念館',
    genre: 'museum',
    category: 'art_museum',
    disabled: '200円割引',
    assistant: null,
    conditions: '障害者手帳の提示。入館料から200円引き',
    eligibility: 'anyone',
    evidence: '※障害者手帳をお持ちの方は ￥200割引となります。',
    sourceUrl: 'https://www.e-kinenkan.com/usage/index.html',
    checkedAt: '2026-12-07',
    match: { names: ['遠山記念館'], brands: [], osmFilter: null },
    location: { lat: 35.987644, lon: 139.493027 }, // 埼玉県比企郡川島町白井沼675
  },
  // ---- 埼玉県東松山市 ----
  {
    id: 'saitama-maruki-gallery',
    title: '原爆の図 丸木美術館',
    genre: 'museum',
    category: 'art_museum',
    disabled: '半額（大人450円）',
    assistant: '1名半額',
    conditions: '障害者手帳の提示。割引の適用はいずれか1種類',
    eligibility: 'anyone',
    evidence: '※障がい者の同行者1名も半額となります。',
    sourceUrl: 'https://marukigallery.jp/visit/',
    checkedAt: '2026-12-07',
    match: { names: ['原爆の図丸木美術館', '原爆の図 丸木美術館', '丸木美術館'], brands: [], osmFilter: null },
    location: { lat: 36.027004, lon: 139.357635 }, // 埼玉県東松山市下唐子1401
  },
  // ---- 埼玉県長瀞町 ----
  {
    id: 'saitama-hodosan-ropeway',
    title: '宝登山ロープウェイ',
    genre: 'transport',
    category: 'ropeway',
    disabled: '半額（大人 片道350円・往復600円）',
    assistant: '第1種は介護人も割引',
    conditions:
      '障害者手帳またはミライロIDを窓口で提示（コピー不可）。介護人の割引は第1種（精神の手帳は対象外）、第2種は12歳未満のとき',
    eligibility: 'anyone',
    evidence:
      '※特殊割引については、障害者手帳またはミライロIDが必要となります。乗車券をお求めの際、窓口係員に呈示してください。(コピー不可)',
    sourceUrl: 'https://hodosan-ropeway.co.jp/information/',
    checkedAt: '2026-12-07',
    match: { names: ['宝登山ロープウェイ', '宝登山ロープウェイ山麓駅'], brands: [], osmFilter: null },
    location: { lat: 36.094967, lon: 139.102280 }, // 埼玉県秩父郡長瀞町長瀞1766-1
  },
  {
    id: 'saitama-hodosan-small-zoo',
    title: '宝登山小動物公園',
    genre: 'leisure',
    category: 'zoo',
    disabled: '半額（大人250円 / 小人130円）',
    assistant: '等級により割引',
    conditions: '障がい者手帳またはミライロIDを窓口で提示（コピー不可）。介護人は等級によって割引できない場合あり',
    eligibility: 'anyone',
    evidence:
      '※障がい者手帳またはミライロIDが必要となります。乗車券をお求めの際、窓口係員に呈示してください。(コピー不可)',
    sourceUrl: 'https://hodosan-ropeway.co.jp/zoo/',
    checkedAt: '2026-12-07',
    match: { names: ['宝登山小動物公園'], brands: [], osmFilter: null },
    location: { lat: 36.094967, lon: 139.102280 }, // 埼玉県秩父郡長瀞町長瀞1766-1
  },
  {
    id: 'saitama-nagatoro-line-kudari',
    title: '長瀞ラインくだり（秩父鉄道）',
    genre: 'leisure',
    category: 'cruise',
    disabled: '約1割引（団体料金）',
    assistant: '1名同料金（団体料金）',
    conditions: '障がい者手帳の提示（等級に関わらず）。介護者は要介護者の方につき1名まで',
    eligibility: 'anyone',
    evidence: '等級に関わらず障がい者手帳の提示で、通常料金の1割相当引き（団体料金）でご乗船いただけます。',
    sourceUrl: 'https://www.chichibu-railway.co.jp/nagatoro/shitsumon.html',
    checkedAt: '2026-12-07',
    match: {
      names: ['長瀞ラインくだり', '長瀞ラインくだり本部', '秩父鉄道長瀞ラインくだり', '長瀞ライン下り'],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 36.094967, lon: 139.102280 }, // 埼玉県秩父郡長瀞町長瀞
  },
  {
    id: 'saitama-nagatoro-kyodo-shiryokan',
    title: '長瀞町郷土資料館・旧新井家住宅',
    genre: 'museum',
    category: 'museum',
    disabled: '半額（一般100円 / 小・中学生50円）',
    assistant: null,
    conditions: '障がい者手帳、受給者証などを窓口で提示。本人のみ割引',
    eligibility: 'anyone',
    evidence: '※障がい者の方はご本人様のみ割引となり、証明する物(障がい者手帳等)を持参の上、窓口にて提示が必要です。',
    sourceUrl: 'https://www.town.nagatoro.saitama.jp/nagatoro-2/siryokan/',
    checkedAt: '2026-12-07',
    match: {
      names: ['長瀞町郷土資料館', '長瀞町郷土資料館・旧新井家住宅', '旧新井家住宅'],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 36.094967, lon: 139.102280 }, // 埼玉県秩父郡長瀞町大字長瀞1164番地
  },
  // ---- 埼玉県熊谷市 ----
  {
    id: 'saitama-kumagaya-planetarium',
    title: '熊谷市立文化センター プラネタリウム館',
    genre: 'museum',
    category: 'science',
    disabled: '無料',
    assistant: '1名無料',
    conditions: '障がい者手帳またはミライロIDの提示。入館料が対象',
    eligibility: 'anyone',
    evidence: '小学校入学前の方、障がい者手帳をお持ちの方（付き添いの方1人を含む）は無料です。',
    sourceUrl: 'https://www.city.kumagaya.lg.jp/shisei/shisetsu/1003465/1003508.html',
    checkedAt: '2026-12-07',
    match: {
      names: [
        '熊谷市立文化センタープラネタリウム館',
        '熊谷市立文化センター プラネタリウム館',
        '熊谷市プラネタリウム館',
      ],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 36.136269, lon: 139.387161 }, // 熊谷市桜木町二丁目33番地2
  },
  {
    id: 'saitama-kumagaya-shimin-gym',
    title: '熊谷市民体育館',
    genre: 'sports',
    category: 'gym',
    disabled: '半額（スポーツの日は無料）',
    assistant: '1名半額',
    conditions:
      '身体障害者手帳・療育手帳・精神障害者保健福祉手帳またはミライロIDの提示。個人使用が対象。介護者は障害者1人に対して1人まで',
    eligibility: 'anyone',
    evidence: '使用料等減免施設一覧 施設名 個人使用 障害者団体使用 市民体育館 1/2減額（スポーツの日は、免除） 1/2減額',
    sourceUrl: 'https://www.city.kumagaya.lg.jp/_res/projects/default_project/_page_/001/003/290/r8shisetuiciran.pdf',
    checkedAt: '2026-12-07',
    match: { names: ['熊谷市民体育館', '熊谷市立市民体育館'], brands: [], osmFilter: null },
    location: { lat: 36.136269, lon: 139.387161 }, // 熊谷市桜木町二丁目33-5
  },
  // ---- 埼玉県越谷市 ----
  {
    id: 'saitama-koshigaya-campbelltown-yacho-no-mori',
    title: 'キャンベルタウン野鳥の森',
    genre: 'leisure',
    category: 'zoo',
    disabled: '半額',
    assistant: '1名半額',
    conditions:
      '身体障害者手帳・療育手帳・精神障害者保健福祉手帳またはミライロIDを窓口で提示。介助者は手帳所持者1人につき1人まで。入園料が対象',
    eligibility: 'anyone',
    evidence: '※ 障害者手帳をお持ちの方は、入園料が減額されます。',
    sourceUrl: 'https://yacho-nomori.kosi-kanri.com/',
    checkedAt: '2026-12-07',
    match: { names: ['キャンベルタウン野鳥の森', 'キャンベルタウン・野鳥の森'], brands: [], osmFilter: null },
    location: { lat: 35.914635, lon: 139.801727 }, // 埼玉県越谷市大字大吉272番地1
  },
  {
    id: 'saitama-koshigaya-hanataen',
    title: '花田苑',
    genre: 'garden',
    category: 'garden',
    disabled: '半額',
    assistant: '1名半額',
    conditions:
      '身体障害者手帳・療育手帳・精神障害者保健福祉手帳またはミライロIDを窓口で提示。介助者は手帳所持者1人につき1人まで。入園料が対象（「減額となる施設一覧」の公園施設）',
    eligibility: 'anyone',
    evidence: '使用料の半額を減額します。',
    sourceUrl: 'https://www.city.koshigaya.saitama.jp/kurashi_shisei/fukushi/syogaisien/joseigenmen/genmen.html',
    checkedAt: '2026-12-07',
    match: { names: ['花田苑', '越谷市花田苑'], brands: [], osmFilter: null },
    location: { lat: 35.903454, lon: 139.804886 }, // 埼玉県越谷市花田六丁目6番地2
  },
  {
    id: 'saitama-koshigaya-shimin-pool',
    title: '越谷市民プール',
    genre: 'sports',
    category: 'pool',
    disabled: '半額',
    assistant: null,
    conditions: '障がいのある方は区分ごとの半額の使用料金（市の条例とは別の規定）',
    eligibility: 'anyone',
    evidence: '障がいのある方は、区分ごとの半額の使用料金です。',
    sourceUrl: 'https://www.city.koshigaya.saitama.jp/toiawase/shisetsu/sportskouen/puru/onsui.html',
    checkedAt: '2026-12-07',
    match: { names: ['越谷市民プール', '越谷市立市民プール'], brands: [], osmFilter: null },
    location: { lat: 35.901550, lon: 139.817795 }, // 埼玉県越谷市増林三丁目2番地2
  },
  {
    id: 'saitama-koshigaya-sogo-gym',
    title: '越谷市立総合体育館',
    genre: 'sports',
    category: 'gym',
    disabled: '半額',
    assistant: '1名半額',
    conditions:
      '身体障害者手帳・療育手帳・精神障害者保健福祉手帳またはミライロIDを窓口で提示。介助者は手帳所持者1人につき1人まで。施設により個人利用ができない場合や市外在住者が利用できない場合あり（「減額となる施設一覧」の各市立体育館）',
    eligibility: 'anyone',
    evidence: '使用料の半額を減額します。',
    sourceUrl: 'https://www.city.koshigaya.saitama.jp/kurashi_shisei/fukushi/syogaisien/joseigenmen/genmen.html',
    checkedAt: '2026-12-07',
    match: { names: ['越谷市立総合体育館', '越谷市総合体育館'], brands: [], osmFilter: null },
    location: { lat: 35.903126, lon: 139.813766 }, // 埼玉県越谷市増林二丁目33番地
  },
  {
    id: 'saitama-koshigaya-nishi-gym',
    title: '越谷市立西体育館',
    genre: 'sports',
    category: 'gym',
    disabled: '半額',
    assistant: '1名半額',
    conditions:
      '身体障害者手帳・療育手帳・精神障害者保健福祉手帳またはミライロIDを窓口で提示。介助者は手帳所持者1人につき1人まで。施設により個人利用ができない場合や市外在住者が利用できない場合あり（「減額となる施設一覧」の各市立体育館）',
    eligibility: 'anyone',
    evidence: '使用料の半額を減額します。',
    sourceUrl: 'https://www.city.koshigaya.saitama.jp/kurashi_shisei/fukushi/syogaisien/joseigenmen/genmen.html',
    checkedAt: '2026-12-07',
    match: { names: ['越谷市立西体育館', '越谷市西体育館'], brands: [], osmFilter: null },
    location: { lat: 35.874516, lon: 139.767776 }, // 埼玉県越谷市七左町四丁目223番地
  },
  {
    id: 'saitama-koshigaya-minami-gym',
    title: '越谷市立南体育館',
    genre: 'sports',
    category: 'gym',
    disabled: '半額',
    assistant: '1名半額',
    conditions:
      '身体障害者手帳・療育手帳・精神障害者保健福祉手帳またはミライロIDを窓口で提示。介助者は手帳所持者1人につき1人まで。施設により個人利用ができない場合や市外在住者が利用できない場合あり（「減額となる施設一覧」の各市立体育館）',
    eligibility: 'anyone',
    evidence: '使用料の半額を減額します。',
    sourceUrl: 'https://www.city.koshigaya.saitama.jp/kurashi_shisei/fukushi/syogaisien/joseigenmen/genmen.html',
    checkedAt: '2026-12-07',
    match: { names: ['越谷市立南体育館', '越谷市南体育館'], brands: [], osmFilter: null },
    location: { lat: 35.864059, lon: 139.814758 }, // 埼玉県越谷市川柳町四丁目20番地
  },
  {
    id: 'saitama-koshigaya-kita-gym',
    title: '越谷市立北体育館',
    genre: 'sports',
    category: 'gym',
    disabled: '半額',
    assistant: '1名半額',
    conditions:
      '身体障害者手帳・療育手帳・精神障害者保健福祉手帳またはミライロIDを窓口で提示。介助者は手帳所持者1人につき1人まで。施設により個人利用ができない場合や市外在住者が利用できない場合あり（「減額となる施設一覧」の各市立体育館）',
    eligibility: 'anyone',
    evidence: '使用料の半額を減額します。',
    sourceUrl: 'https://www.city.koshigaya.saitama.jp/kurashi_shisei/fukushi/syogaisien/joseigenmen/genmen.html',
    checkedAt: '2026-12-07',
    match: { names: ['越谷市立北体育館', '越谷市北体育館'], brands: [], osmFilter: null },
    location: { lat: 35.932198, lon: 139.797531 }, // 埼玉県越谷市大字大杉510番地
  },
  {
    id: 'saitama-koshigaya-chiiki-sports-center',
    title: '越谷市立地域スポーツセンター',
    genre: 'sports',
    category: 'gym',
    disabled: '半額',
    assistant: '1名半額',
    conditions:
      '身体障害者手帳・療育手帳・精神障害者保健福祉手帳またはミライロIDを窓口で提示。介助者は手帳所持者1人につき1人まで。施設により個人利用ができない場合や市外在住者が利用できない場合あり（「減額となる施設一覧」の各市立体育館）',
    eligibility: 'anyone',
    evidence: '使用料の半額を減額します。',
    sourceUrl: 'https://www.city.koshigaya.saitama.jp/kurashi_shisei/fukushi/syogaisien/joseigenmen/genmen.html',
    checkedAt: '2026-12-07',
    match: {
      names: ['越谷市立地域スポーツセンター', '越谷市地域スポーツセンター', '地域スポーツセンター'],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 35.899834, lon: 139.783035 }, // 埼玉県越谷市大沢二丁目10番21号
  },
  {
    id: 'saitama-koshigaya-aritaki-shokubutsuen',
    title: '越谷アリタキ植物園',
    genre: 'garden',
    category: 'botanical',
    disabled: '半額',
    assistant: '1名半額',
    conditions:
      '身体障害者手帳・療育手帳・精神障害者保健福祉手帳またはミライロIDを窓口で提示。入園料が対象。介助者は手帳所持者1人につき1人まで',
    eligibility: 'anyone',
    evidence: '障害者手帳をお持ちの方は入園料が減額されます',
    sourceUrl: 'https://www.city.koshigaya.saitama.jp/citypromotion/shizen/shokubutsuen/aritakishokubutuen.html',
    checkedAt: '2026-12-07',
    match: { names: ['越谷アリタキ植物園', 'アリタキ植物園', '越谷市アリタキ植物園'], brands: [], osmFilter: null },
    location: { lat: 35.898956, lon: 139.788849 }, // 越谷市越ヶ谷2563の1
  },
  // ---- 埼玉県春日部市 ----
  {
    id: 'saitama-kasukabe-sogo-gym',
    title: '春日部市総合体育館（ウイング・ハット春日部）',
    genre: 'sports',
    category: 'gym',
    disabled: '無料',
    assistant: '1名無料',
    conditions:
      '身体障害者手帳・療育手帳・精神障害者保健福祉手帳（ミライロID可）を提示。介護者は手帳を持つ人1人に付き1人。対象: 総合体育館(温水シャワーを除く)',
    eligibility: 'anyone',
    evidence: '使用料などが免除となる人 1.手帳(身体障害者手帳、療育手帳、精神障害者保健福祉手帳)を持つ人および介護者',
    sourceUrl: 'https://www.city.kasukabe.lg.jp/kenko_hoken_fukushi/shogaishafukushi/8572.html',
    checkedAt: '2026-12-07',
    match: {
      names: [
        'ウイング・ハット春日部',
        'アイル・アリーナ ウイング・ハット春日部',
        '春日部市総合体育館',
        '春日部市立総合体育館',
      ],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 35.950619, lon: 139.750778 }, // 春日部市谷原新田1557-1
  },
  {
    id: 'saitama-kasukabe-showa-gym',
    title: '春日部市庄和体育館',
    genre: 'sports',
    category: 'gym',
    disabled: '無料',
    assistant: '1名無料',
    conditions:
      '身体障害者手帳・療育手帳・精神障害者保健福祉手帳（ミライロID可）を提示。介護者は手帳を持つ人1人に付き1人。対象: 庄和体育館(温水シャワーを除く)',
    eligibility: 'anyone',
    evidence: '使用料などが免除となる人 1.手帳(身体障害者手帳、療育手帳、精神障害者保健福祉手帳)を持つ人および介護者',
    sourceUrl: 'https://www.city.kasukabe.lg.jp/kenko_hoken_fukushi/shogaishafukushi/8572.html',
    checkedAt: '2026-12-07',
    match: { names: ['庄和体育館', '春日部市庄和体育館', '春日部市立庄和体育館'], brands: [], osmFilter: null },
    location: { lat: 35.989590, lon: 139.801025 }, // 春日部市金崎616番地
  },
  {
    id: 'saitama-kasukabe-shimin-gym',
    title: '春日部市民体育館',
    genre: 'sports',
    category: 'gym',
    disabled: '無料',
    assistant: '1名無料',
    conditions:
      '身体障害者手帳・療育手帳・精神障害者保健福祉手帳（ミライロID可）を提示。介護者は手帳を持つ人1人に付き1人。対象: 市民体育館(ロッカーを除く)',
    eligibility: 'anyone',
    evidence: '使用料などが免除となる人 1.手帳(身体障害者手帳、療育手帳、精神障害者保健福祉手帳)を持つ人および介護者',
    sourceUrl: 'https://www.city.kasukabe.lg.jp/kenko_hoken_fukushi/shogaishafukushi/8572.html',
    checkedAt: '2026-12-07',
    match: { names: ['春日部市民体育館', '春日部市立市民体育館'], brands: [], osmFilter: null },
    location: { lat: 35.964333, lon: 139.748398 }, // 春日部市大沼7丁目12番地
  },
  {
    id: 'saitama-kasukabe-shimin-budokan',
    title: '春日部市民武道館',
    genre: 'sports',
    category: 'gym',
    disabled: '無料',
    assistant: '1名無料',
    conditions:
      '身体障害者手帳・療育手帳・精神障害者保健福祉手帳（ミライロID可）を提示。介護者は手帳を持つ人1人に付き1人。対象: 市民武道館(ロッカーを除く)',
    eligibility: 'anyone',
    evidence: '使用料などが免除となる人 1.手帳(身体障害者手帳、療育手帳、精神障害者保健福祉手帳)を持つ人および介護者',
    sourceUrl: 'https://www.city.kasukabe.lg.jp/kenko_hoken_fukushi/shogaishafukushi/8572.html',
    checkedAt: '2026-12-07',
    match: { names: ['春日部市民武道館', '春日部市立市民武道館'], brands: [], osmFilter: null },
    location: { lat: 35.966625, lon: 139.750336 }, // 春日部市大沼2丁目107番地
  },
  // ---- 埼玉県三郷市 ----
  {
    id: 'saitama-misato-sogo-gym',
    title: '三郷市総合体育館',
    genre: 'sports',
    category: 'gym',
    disabled: '無料',
    assistant: '無料',
    conditions:
      '身体障害者手帳・療育手帳・精神障害者保健福祉手帳またはミライロIDを窓口で提示。個人利用が対象（附属設備の使用料は除く）',
    eligibility: 'anyone',
    evidence: '三郷市総合体育館使用料(附属設備の使用料は除く。) 個人利用 免除',
    sourceUrl: 'https://www.city.misato.lg.jp/kenko_iryo_fukushi/shogaishafukushi/waribiki_gemmen/7312.html',
    checkedAt: '2026-12-07',
    match: { names: ['三郷市総合体育館', '三郷市立総合体育館'], brands: [], osmFilter: null },
    location: { lat: 35.835587, lon: 139.873474 }, // 三郷市茂田井2番地
  },
  // ---- 埼玉県所沢市 ----
  {
    id: 'saitama-tokorozawa-shimin-gym',
    title: 'バタフライアリーナ所沢（所沢市民体育館）',
    genre: 'sports',
    category: 'gym',
    disabled: '半額（所沢市など5市の居住者は無料）',
    assistant: '1名同じ',
    conditions:
      '身体障害者手帳・療育手帳・精神障害者保健福祉手帳の提示。所沢市・飯能市・狭山市・入間市・日高市の居住者と市内在勤・在学者は無料、それ以外は半額。介助者は障害者1人に対して1人',
    eligibility: 'anyone',
    evidence:
      '市内、飯能市、狭山市、入間市及び日高市の居住者、市内在勤者並びに市内在学者について使用料を100％減免 ※1 上記対象外の方は50％減免となります。',
    sourceUrl: 'https://www.city.tokorozawa.saitama.jp/shisetu/sportskoen/sports/sports20150331183501911.html',
    checkedAt: '2026-12-07',
    match: { names: ['バタフライアリーナ所沢', '所沢市民体育館', '所沢市立市民体育館'], brands: [], osmFilter: null },
    location: { lat: 35.810059, lon: 139.463013 }, // 埼玉県所沢市並木5丁目3番地
  },
  {
    id: 'saitama-tokorozawa-shimin-budokan',
    title: '所沢市民武道館',
    genre: 'sports',
    category: 'gym',
    disabled: '半額（所沢市など5市の居住者は無料）',
    assistant: '1名同じ',
    conditions:
      '身体障害者手帳・療育手帳・精神障害者保健福祉手帳の提示。所沢市・飯能市・狭山市・入間市・日高市の居住者と市内在勤・在学者は無料、それ以外は半額。介助者は障害者1人に対して1人',
    eligibility: 'anyone',
    evidence:
      '市内、飯能市、狭山市、入間市及び日高市の居住者、市内在勤者並びに市内在学者について使用料を100％減免 ※1 上記対象外の方は50％減免となります。',
    sourceUrl: 'https://www.city.tokorozawa.saitama.jp/shisetu/sportskoen/sports/sports20150331183501911.html',
    checkedAt: '2026-12-07',
    match: { names: ['所沢市民武道館', '所沢市立市民武道館'], brands: [], osmFilter: null },
    location: { lat: 35.813038, lon: 139.482895 }, // 埼玉県所沢市中富1614番地の2
  },
  {
    id: 'saitama-tokorozawa-kitano-park-pool',
    title: '北野公園市民プール（所沢市）',
    genre: 'sports',
    category: 'pool',
    disabled: '半額（所沢市など5市の居住者は無料）',
    assistant: '1名同じ',
    conditions:
      '身体障害者手帳・療育手帳・精神障害者保健福祉手帳の提示。所沢市・飯能市・狭山市・入間市・日高市の居住者と市内在勤・在学者は無料、それ以外は半額。介助者は障害者1人に対して1人',
    eligibility: 'anyone',
    evidence:
      '市内、飯能市、狭山市、入間市及び日高市の居住者、市内在勤者並びに市内在学者について使用料を100％減免 ※1 上記対象外の方は50％減免となります。',
    sourceUrl: 'https://www.city.tokorozawa.saitama.jp/shisetu/sportskoen/sports/sports20150331183501911.html',
    checkedAt: '2026-12-07',
    match: { names: ['北野公園市民プール', '所沢市北野公園市民プール', '所沢市民プール'], brands: [], osmFilter: null },
    location: { lat: 35.798210, lon: 139.434082 }, // 埼玉県所沢市小手指町4丁目3番地
  },
  {
    id: 'saitama-tokorozawa-tomioka-chiku-gym',
    title: '所沢市 富岡地区体育館',
    genre: 'sports',
    category: 'gym',
    disabled: '半額（所沢市など5市の居住者は無料）',
    assistant: '1名同じ',
    conditions:
      '身体障害者手帳・療育手帳・精神障害者保健福祉手帳の提示。所沢市・飯能市・狭山市・入間市・日高市の居住者と市内在勤・在学者は無料、それ以外は半額。介助者は障害者1人に対して1人',
    eligibility: 'anyone',
    evidence:
      '市内、飯能市、狭山市、入間市及び日高市の居住者、市内在勤者並びに市内在学者について使用料を100％減免 ※1 上記対象外の方は50％減免となります。',
    sourceUrl: 'https://www.city.tokorozawa.saitama.jp/shisetu/sportskoen/sports/sports20150331183501911.html',
    checkedAt: '2026-12-07',
    match: { names: ['富岡地区体育館', '所沢市富岡地区体育館', '所沢市立富岡地区体育館'], brands: [], osmFilter: null },
    location: { lat: 35.823975, lon: 139.450851 }, // 埼玉県所沢市北岩岡117番地の1
  },
  {
    id: 'saitama-tokorozawa-kotesashi-chiku-gym',
    title: '所沢市 小手指地区体育館',
    genre: 'sports',
    category: 'gym',
    disabled: '半額（所沢市など5市の居住者は無料）',
    assistant: '1名同じ',
    conditions:
      '身体障害者手帳・療育手帳・精神障害者保健福祉手帳の提示。所沢市・飯能市・狭山市・入間市・日高市の居住者と市内在勤・在学者は無料、それ以外は半額。介助者は障害者1人に対して1人',
    eligibility: 'anyone',
    evidence:
      '市内、飯能市、狭山市、入間市及び日高市の居住者、市内在勤者並びに市内在学者について使用料を100％減免 ※1 上記対象外の方は50％減免となります。',
    sourceUrl: 'https://www.city.tokorozawa.saitama.jp/shisetu/sportskoen/sports/sports20150331183501911.html',
    checkedAt: '2026-12-07',
    match: {
      names: ['小手指地区体育館', '所沢市小手指地区体育館', '所沢市立小手指地区体育館'],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 35.788158, lon: 139.426224 }, // 埼玉県所沢市北野南一丁目5番地の2
  },
  {
    id: 'saitama-tokorozawa-yanase-chiku-gym',
    title: '所沢市 柳瀬地区体育館',
    genre: 'sports',
    category: 'gym',
    disabled: '半額（所沢市など5市の居住者は無料）',
    assistant: '1名同じ',
    conditions:
      '身体障害者手帳・療育手帳・精神障害者保健福祉手帳の提示。所沢市・飯能市・狭山市・入間市・日高市の居住者と市内在勤・在学者は無料、それ以外は半額。介助者は障害者1人に対して1人',
    eligibility: 'anyone',
    evidence:
      '市内、飯能市、狭山市、入間市及び日高市の居住者、市内在勤者並びに市内在学者について使用料を100％減免 ※1 上記対象外の方は50％減免となります。',
    sourceUrl: 'https://www.city.tokorozawa.saitama.jp/shisetu/sportskoen/sports/sports20150331183501911.html',
    checkedAt: '2026-12-07',
    match: { names: ['柳瀬地区体育館', '所沢市柳瀬地区体育館', '所沢市立柳瀬地区体育館'], brands: [], osmFilter: null },
    location: { lat: 35.802795, lon: 139.523468 }, // 埼玉県所沢市城964番地の8
  },
  {
    id: 'saitama-tokorozawa-mikajima-chiku-gym',
    title: '所沢市 三ケ島地区体育館',
    genre: 'sports',
    category: 'gym',
    disabled: '半額（所沢市など5市の居住者は無料）',
    assistant: '1名同じ',
    conditions:
      '身体障害者手帳・療育手帳・精神障害者保健福祉手帳の提示。所沢市・飯能市・狭山市・入間市・日高市の居住者と市内在勤・在学者は無料、それ以外は半額。介助者は障害者1人に対して1人',
    eligibility: 'anyone',
    evidence:
      '市内、飯能市、狭山市、入間市及び日高市の居住者、市内在勤者並びに市内在学者について使用料を100％減免 ※1 上記対象外の方は50％減免となります。',
    sourceUrl: 'https://www.city.tokorozawa.saitama.jp/shisetu/sportskoen/sports/sports20150331183501911.html',
    checkedAt: '2026-12-07',
    match: {
      names: ['三ケ島地区体育館', '所沢市三ケ島地区体育館', '所沢市立三ケ島地区体育館'],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 35.797234, lon: 139.403656 }, // 埼玉県所沢市三ケ島5丁目1639番地の1
  },
  {
    id: 'saitama-tokorozawa-shintokorozawa-chiku-gym',
    title: '所沢市 新所沢地区体育館',
    genre: 'sports',
    category: 'gym',
    disabled: '半額（所沢市など5市の居住者は無料）',
    assistant: '1名同じ',
    conditions:
      '身体障害者手帳・療育手帳・精神障害者保健福祉手帳の提示。所沢市・飯能市・狭山市・入間市・日高市の居住者と市内在勤・在学者は無料、それ以外は半額。介助者は障害者1人に対して1人',
    eligibility: 'anyone',
    evidence:
      '市内、飯能市、狭山市、入間市及び日高市の居住者、市内在勤者並びに市内在学者について使用料を100％減免 ※1 上記対象外の方は50％減免となります。',
    sourceUrl: 'https://www.city.tokorozawa.saitama.jp/shisetu/sportskoen/sports/sports20150331183501911.html',
    checkedAt: '2026-12-07',
    match: {
      names: ['新所沢地区体育館', '所沢市新所沢地区体育館', '所沢市立新所沢地区体育館'],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 35.803864, lon: 139.451141 }, // 埼玉県所沢市緑町1丁目8番3号
  },
  // ---- 埼玉県坂戸市 ----
  {
    id: 'saitama-sakado-sante',
    title: 'サンテさかど（坂戸市健康増進施設）',
    genre: 'sports',
    category: 'pool',
    disabled: '半額（プール2時間 市内200円 / 市外300円）',
    assistant: '重度の障がい者の付添人は同料金',
    conditions: '各種障がい者手帳（ミライロID可）の提示。温水プール・トレーニング室の料金',
    eligibility: 'anyone',
    evidence: '・障がい者等とは、各種障がい者手帳を有する方及び重度の障がい者を介助するための付添人の方です。',
    sourceUrl: 'https://shisetsu.mizuno.jp/mss-7582/guide',
    checkedAt: '2026-12-07',
    match: {
      names: ['サンテさかど', '健康増進施設サンテさかど', '坂戸市健康増進施設サンテさかど', '坂戸市健康増進施設'],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 35.971844, lon: 139.375793 }, // 坂戸市にっさい花みず木1-3
  },
  // ---- 埼玉県幸手市 ----
  {
    id: 'saitama-satte-tenjin-no-yu',
    title: '天神の湯（ウェルス幸手）',
    genre: 'sports',
    category: 'bath',
    disabled: '無料',
    assistant: '1名無料',
    conditions: '身体障害者手帳・療育手帳で旅客運賃減額欄が「第1種」の方、または精神障害者保健福祉手帳1級の方',
    eligibility: 'anyone',
    evidence:
      '身体障害者手帳又は療育手帳をお持ちの方で「旅客鉄道株式会社旅客運賃減額欄」に「第1種」と記載された方及びその方の付添人1名',
    sourceUrl: 'https://www.city.satte.lg.jp/kurashi_tetsuduki/shisetsukensaku_yoyaku/facility_info/3682.html',
    checkedAt: '2026-12-07',
    match: {
      names: ['天神の湯', 'ウェルス幸手', '幸手市保健福祉総合センター', 'ウェルス幸手 天神の湯'],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 36.068832, lon: 139.737045 }, // 埼玉県幸手市大字天神島1030-1
  },
  // ---- 埼玉県久喜市 ----
  {
    id: 'saitama-kuki-sogo-gym',
    title: '毎日興業アリーナ久喜（久喜市総合体育館）',
    genre: 'sports',
    category: 'gym',
    disabled: '半額',
    assistant: '1名半額',
    conditions: '障がい者の方と同行する必要のある付添人1人。使用料が対象',
    eligibility: 'anyone',
    evidence:
      '備考1：障がい者の方（同行する必要のある付添人1人を含む）、障がい者またはその介護者で組織する団体が利用する場合は上記の半額です。',
    sourceUrl: 'https://www.city.kuki.lg.jp/shisei/shisetsu/sports/1006631.html',
    checkedAt: '2026-12-07',
    match: {
      names: ['毎日興業アリーナ久喜', '毎日興業アリーナ 久喜', '久喜市総合体育館', '久喜市立総合体育館'],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 36.055683, lon: 139.659042 }, // 久喜市江面1616
  },
  {
    id: 'saitama-kuki-shobu-onsui-pool',
    title: '菖蒲温水プール（アクレ）',
    genre: 'sports',
    category: 'pool',
    disabled: '無料',
    assistant: null,
    conditions: '障害者手帳またはミライロIDを提示して申請（利用証を交付）',
    eligibility: 'anyone',
    evidence:
      '備考2：障害者手帳をお持ちの方は申請により使用料が免除になります（手帳又はミライロIDを掲示いただければ利用証を交付します）。',
    sourceUrl: 'https://www.city.kuki.lg.jp/shisei/shisetsu/sports/1006645.html',
    checkedAt: '2026-12-07',
    match: {
      names: ['菖蒲温水プール', '菖蒲温水プール アクレ', '菖蒲温水プール（アクレ）', 'アクレ', '久喜市菖蒲温水プール'],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 36.059982, lon: 139.608688 }, // 久喜市菖蒲町三箇164-1
  },
  {
    id: 'saitama-kuki-washimiya-onsui-pool',
    title: '鷲宮温水プール',
    genre: 'sports',
    category: 'pool',
    disabled: '無料',
    assistant: null,
    conditions: '障害者手帳またはミライロIDを提示して申請（利用証を交付）',
    eligibility: 'anyone',
    evidence:
      '備考2：障害者手帳をお持ちの方は申請により使用料が免除になります（手帳又はミライロIDを提示いただければ利用証を交付します）。',
    sourceUrl: 'https://www.city.kuki.lg.jp/shisei/shisetsu/sports/1006647.html',
    checkedAt: '2026-12-07',
    match: { names: ['鷲宮温水プール', '久喜市鷲宮温水プール'], brands: [], osmFilter: null },
    location: { lat: 36.099899, lon: 139.670456 }, // 久喜市鷲宮6-4-1
  },
  // ---- 埼玉県寄居町 ----
  {
    id: 'saitama-hachigata-castle-museum',
    title: '鉢形城歴史館',
    genre: 'museum',
    category: 'museum',
    disabled: '無料',
    assistant: null,
    conditions: '障害者手帳の提示。入館料が対象',
    eligibility: 'anyone',
    evidence: '70歳以上、中学生以下、障害者手帳をお持ちの方/無料',
    sourceUrl: 'https://www.town.yorii.saitama.jp/map/hatigatajourekishikan-map.html',
    checkedAt: '2026-12-07',
    match: {
      names: ['鉢形城歴史館', '鉢形城歴史館・寄居町埋蔵文化財センター', '寄居町鉢形城歴史館'],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 36.105885, lon: 139.196487 }, // 埼玉県大里郡寄居町大字鉢形2496番地2
  },
  // ---- 埼玉県入間市 ----
  {
    id: 'saitama-iruma-alit',
    title: '入間市博物館ALIT（アリット）',
    genre: 'museum',
    category: 'museum',
    disabled: '無料',
    assistant: '1名無料',
    conditions:
      '身体障害者手帳・精神障害者保健福祉手帳・療育手帳の持参（ミライロID可）。常設展示の観覧料が対象。介護者は障害者1人に対し1人まで',
    eligibility: 'anyone',
    evidence:
      '注：身体障害者手帳、精神障害者保健福祉手帳または療育手帳をご持参の方および、その介護者（障害者1人に対し1人まで）無料',
    sourceUrl: 'https://www.alit.city.iruma.saitama.jp/020/010/010/20200101230000.html',
    checkedAt: '2026-12-07',
    match: {
      names: ['入間市博物館', '入間市博物館ALIT', '入間市博物館 ALIT', '入間市博物館アリット', 'ALIT'],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 35.801502, lon: 139.366623 }, // 埼玉県入間市大字二本木100番地
  },
  {
    id: 'saitama-iruma-shimin-gym',
    title: '入間市市民体育館',
    genre: 'sports',
    category: 'gym',
    disabled: '無料',
    assistant: null,
    conditions: '障害者手帳（種別を問わず）を窓口で提示（ミライロID可）',
    eligibility: 'anyone',
    evidence: '窓口で障害者手帳（種別を問わず）を提示した場合、料金の免除が受けられます。',
    sourceUrl: 'https://www.city.iruma.saitama.jp/search_shisetsu/119/7374.html',
    checkedAt: '2026-12-07',
    match: { names: ['入間市市民体育館', '入間市民体育館', '市民体育館'], brands: [], osmFilter: null },
    location: { lat: 35.833881, lon: 139.391068 }, // 入間市豊岡4-2-1
  },
  {
    id: 'saitama-iruma-budokan',
    title: '入間市武道館',
    genre: 'sports',
    category: 'gym',
    disabled: '無料',
    assistant: null,
    conditions: '障害者手帳（種別を問わず）を窓口で提示（ミライロID可）',
    eligibility: 'anyone',
    evidence: '窓口で障害者手帳（種別を問わず）を提示した場合、料金の免除が受けられます。',
    sourceUrl: 'https://www.city.iruma.saitama.jp/search_shisetsu/119/7374.html',
    checkedAt: '2026-12-07',
    match: { names: ['入間市武道館', '入間市立武道館', '武道館'], brands: [], osmFilter: null },
    location: { lat: 35.845058, lon: 139.375473 }, // 入間市鍵山3-10-20
  },
  // ---- 埼玉県加須市 ----
  {
    id: 'saitama-cess',
    title: '埼玉県環境科学国際センター（展示館）',
    genre: 'museum',
    category: 'science',
    disabled: '無料',
    assistant: null,
    conditions:
      '障害者手帳、受給者証など（ミライロIDは一部の施設を除き可）の提示。入場料が対象。埼玉県の減免条例による',
    eligibility: 'anyone',
    evidence:
      '埼玉県では、障害者のかたの経済的負担を軽減することで社会参加を支援するため、障害者のかたが県の施設を利用する場合に一部の利用料金等を減免しています。 埼玉県環境科学国際センター入場料 免除',
    sourceUrl: 'https://www.pref.saitama.lg.jp/a0604/genmen.html',
    checkedAt: '2026-12-07',
    match: { names: ['埼玉県環境科学国際センター', '環境科学国際センター', '彩かんかん'], brands: [], osmFilter: null },
    location: { lat: 36.085587, lon: 139.560028 }, // 埼玉県加須市上種足914
  },
  // ---- 埼玉県小鹿野町 ----
  {
    id: 'saitama-ogano-ryokami-dahlia-en',
    title: '両神山麓花の郷ダリア園',
    genre: 'garden',
    category: 'garden',
    disabled: '無料',
    assistant: '原則1名無料',
    conditions: '障がい者手帳の提示。入園料が対象（開園期間のみ）',
    eligibility: 'anyone',
    evidence:
      '中学生以上500円（20名以上の団体は450円） ※障がい者手帳を提示された方とその介護者（原則1名まで）入園料無料',
    sourceUrl: 'https://www.kanko-ogano.jp/spot/dahlia/',
    checkedAt: '2026-12-07',
    match: { names: ['両神山麓花の郷ダリア園', '両神ダリア園', '花の郷ダリア園'], brands: [], osmFilter: null },
    location: { lat: 36.015457, lon: 138.925751 }, // 埼玉県秩父郡小鹿野町両神薄8160-1
  },
];
