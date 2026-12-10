/** 大阪府（大阪市以外）の観光・レジャー施設と公立施設（各施設・自治体の公式ページで確かめたもの） */
export const KANSAI_OSAKA_OTHER_RULES: unknown[] = [
  // ---- 堺市 ----
  {
    id: "osakafu-sakai-city-museum",
    title: "堺市博物館",
    genre: "museum",
    category: "museum",
    disabled: "無料",
    assistant: "介護者も無料",
    conditions: "障害者手帳などの提示。特別展開催時は料金変更あり",
    eligibility: "anyone",
    evidence:
      "障害のある方とその介護者は入館無料です。 入館の際に障害者手帳等をご提示ください。",
    sourceUrl:
      "https://www.city.sakai.lg.jp/kanko/hakubutsukan/annai/bariafree.html",
    checkedAt: "2026-12-10",
    match: { names: ["堺市博物館"], brands: [], osmFilter: null },
    location: { lat: 34.558334, lon: 135.485901 },
  },
  {
    id: "osakafu-sakai-mucha-museum",
    title: "堺 アルフォンス・ミュシャ館",
    genre: "museum",
    category: "art_museum",
    disabled: "無料",
    assistant: "介助者も無料",
    conditions: "障害者手帳等の提示",
    eligibility: "anyone",
    evidence:
      "※障害者手帳等をお持ちの方と介助の方は無料。（障害者手帳等提示必要）",
    sourceUrl: "https://mucha.sakai-bunshin.com/fee/",
    checkedAt: "2026-12-10",
    match: {
      names: [
        "堺 アルフォンス・ミュシャ館",
        "堺アルフォンス・ミュシャ館",
        "堺市立文化館",
      ],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.577534, lon: 135.496078 },
  },
  {
    id: "osakafu-sakai-rishonomori",
    title: "さかい利晶の杜",
    genre: "museum",
    category: "museum",
    disabled: "無料",
    assistant: "介助者も無料",
    conditions:
      "各種障がい者手帳・療育手帳の提示。千利休茶の湯館・与謝野晶子記念館の展示観覧が対象（企画展は料金が異なる場合あり）",
    eligibility: "anyone",
    evidence:
      "千利休茶の湯館、および与謝野晶子記念館の展示観覧について、以下の対象者は 無料です。 ・各種障がい者手帳、療育手帳の交付を受けている方、及びその介助者",
    sourceUrl: "https://www.sakai-rishonomori.com/pages/111/",
    checkedAt: "2026-12-10",
    match: {
      names: ["さかい利晶の杜", "堺市立歴史文化にぎわいプラザ"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.576229, lon: 135.470764 },
  },
  {
    id: "osakafu-sakai-mihara-history-museum",
    title: "堺市立みはら歴史博物館",
    genre: "museum",
    category: "museum",
    disabled: "無料",
    assistant: null,
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳の交付を受けている人。常設展・特別展・企画展とも",
    eligibility: "anyone",
    evidence:
      "常設展 中学生以下の者、65歳以上の者 (本市の区域内に住所を有する者に限る。以下同じ。) 又は障害者 無料",
    sourceUrl:
      "https://www.city.sakai.lg.jp/reiki/reiki_honbun/s000RG00000785.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["みはら歴史博物館", "M・Cみはら", "堺市立みはら歴史博物館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.547752, lon: 135.560043 },
  },
  {
    id: "osakafu-sakai-yamaguchike",
    title: "堺市立町家歴史館 山口家住宅",
    genre: "museum",
    category: "historic",
    disabled: "無料",
    assistant: "介護者も無料",
    conditions: "障害者手帳などの証明書の提示",
    eligibility: "anyone",
    evidence:
      "中学生以下、堺市の区域内に住所を有する65歳以上の方、障害のある方とその介護者は無料です （障害者手帳などそれぞれの証明書をご提示ください）。",
    sourceUrl:
      "https://www.city.sakai.lg.jp/kanko/rekishi/bunkazai/bunkazai/yamaguchike.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["山口家住宅", "堺市立町家歴史館 山口家住宅"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.586597, lon: 135.482529 },
  },
  {
    id: "osakafu-sakai-teppoukaji-yashiki",
    title: "鉄炮鍛冶屋敷（堺市立町家歴史館 井上関右衛門家住宅）",
    genre: "museum",
    category: "historic",
    disabled: "無料",
    assistant: "介護者も無料",
    conditions: "障害者手帳などの証明書の提示",
    eligibility: "anyone",
    evidence:
      "中学生以下、堺市の区域内に住所を有する65歳以上の方、障害のある方とその介護者は無料です（障害者手帳などそれぞれの証明書の提示が必要です）。",
    sourceUrl:
      "https://www.city.sakai.lg.jp/kanko/rekishi/bunkazai/bunkazai/teppoukaji.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["鉄炮鍛冶屋敷", "井上関右衛門家住宅"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.590988, lon: 135.483063 },
  },
  {
    id: "osakafu-sakai-seigakuin",
    title: "堺市立町家歴史館 清学院",
    genre: "museum",
    category: "historic",
    disabled: "無料",
    assistant: "介護者も無料",
    conditions: "障害者手帳などの証明書の提示",
    eligibility: "anyone",
    evidence:
      "中学生以下、堺市の区域内に住所を有する65歳以上の方、障害のある方とその介護者は無料です （障害者手帳などそれぞれの証明書の提示が必要です）。",
    sourceUrl:
      "https://www.city.sakai.lg.jp/kanko/rekishi/bunkazai/bunkazai/seigakuin.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["清学院", "堺市立町家歴史館 清学院"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.591125, lon: 135.482773 },
  },
  {
    id: "osakafu-sakai-sofia-planetarium",
    title: "ソフィア・堺 プラネタリウム",
    genre: "museum",
    category: "science",
    disabled: "無料",
    assistant: "介助者1名無料",
    conditions:
      "障がい者手帳・精神障がい者保健福祉手帳・療育手帳（コピー可）の提示。券売機で整理券を発券し入場時に提示",
    eligibility: "anyone",
    evidence:
      "障がい者手帳、精神障がい者保健福祉手帳、療育手帳をお持ちの方とその介助者1名さまは手帳（コピー可）持参で無料。",
    sourceUrl: "https://www.sofia-sakai.jp/planetarium/",
    checkedAt: "2026-12-10",
    match: {
      names: [
        "ソフィア・堺",
        "千の夢きらめく堺星空館",
        "ソフィア・堺プラネタリウム",
      ],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.534042, lon: 135.491669 },
  },
  {
    id: "osakafu-sakai-bigbang",
    title: "堺市立ビッグバン",
    genre: "museum",
    category: "museum",
    disabled: "半額",
    assistant: "介護者は半額（うち1人は無料）",
    conditions: "身体障害者手帳・療育手帳・精神障害者保健福祉手帳を窓口で提示",
    eligibility: "anyone",
    evidence:
      "身体障害者手帳の交付を受けている者 (介護者を必要とするときは、当該介護者を含む。) が入館するとき。 半額 (当該介護者のうち1人は、全額)",
    sourceUrl:
      "https://www.city.sakai.lg.jp/reiki/reiki_honbun/s000RG00001449.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["ビッグバン", "堺市立ビッグバン", "大型児童館ビッグバン"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.493732, lon: 135.513275 },
  },
  {
    id: "osakafu-sakai-harvest-hill",
    title: "堺・緑のミュージアム ハーベストの丘",
    genre: "leisure",
    category: "farm",
    disabled: "大人750円 / こども500円（半額）",
    assistant: "介添え1名 750円",
    conditions:
      "障害者手帳・療育手帳・精神障害者保健福祉手帳・ミライロIDの提示。介添え割引は手帳を持つ人1名につき大人1名",
    eligibility: "anyone",
    evidence:
      "障がい者 (中学生以上おとな) 750円 障がい者(4歳以上こども) 500円 介添え 750円 ※障がい者割引きは「障害者手帳」「療育手帳」「精神障害者保健福祉手帳」「ミライロID」をお持ちの方を対象とさせていただきます。",
    sourceUrl: "https://farm.or.jp/price",
    checkedAt: "2026-12-10",
    match: {
      names: [
        "ハーベストの丘",
        "堺・緑のミュージアム ハーベストの丘",
        "堺ハーベストの丘",
      ],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.45647, lon: 135.512146 },
  },
  {
    id: "osakafu-sakai-daisen-japanese-garden",
    title: "大仙公園日本庭園",
    genre: "garden",
    category: "garden",
    disabled: "無料",
    assistant: "介護者1名無料",
    conditions: "障害者手帳などの提示",
    eligibility: "anyone",
    evidence:
      "★以下の方は入園料が無料になります。※証明書の提示が必要です。 障害のある方（介護者1名を含む）（障害者手帳などをご提示ください。 ）",
    sourceUrl: "https://www.daisenteien.jp/info",
    checkedAt: "2026-12-10",
    match: {
      names: ["大仙公園日本庭園", "大仙公園 日本庭園"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.561756, lon: 135.479324 },
  },
  {
    id: "osakafu-sakai-ohama-park-pool",
    title: "大浜公園プール",
    genre: "sports",
    category: "pool",
    disabled: "無料",
    assistant: "介護者1名無料",
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳の提示。営業は7〜8月",
    eligibility: "anyone",
    evidence:
      "身体障害者手帳の交付を受けている者（当該者が介護を必要とするときは、当該介護をする者（1人に限る。）を含む。）が利用するとき。 全額",
    sourceUrl:
      "https://www.city.sakai.lg.jp/shisei/sonota/jyorei/youkou/kensetsu/190810-10-1.html",
    checkedAt: "2026-12-10",
    match: { names: ["大浜公園プール"], brands: [], osmFilter: null },
    location: { lat: 34.580608, lon: 135.461578 },
  },
  {
    id: "osakafu-sakai-harayama-park-pool",
    title: "マルエス堺原山公園プール（原山公園屋外プール）",
    genre: "sports",
    category: "pool",
    disabled: "無料",
    assistant: "介護者1名無料",
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳の提示。営業は7〜8月",
    eligibility: "anyone",
    evidence:
      "身体障害者手帳の交付を受けている者（当該者が介護を必要とするときは、当該介護をする者（1人に限る。）を含む。）が利用するとき。 全額",
    sourceUrl:
      "https://www.city.sakai.lg.jp/shisei/sonota/jyorei/youkou/kensetsu/190810-10-1.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["原山公園プール", "マルエス堺原山公園プール"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.482552, lon: 135.492004 },
  },
  {
    id: "osakafu-sakai-nobiyaka-kenkokan",
    title: "堺市立のびやか健康館",
    genre: "sports",
    category: "bath",
    disabled: "割引（減額または免除。内容は施設に確認）",
    assistant: null,
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳の提示。割引の内容と手続きは施設ごとに異なる（市の「市内公共施設における利用料金」一覧に掲載）",
    eligibility: "anyone",
    evidence:
      "下記の施設をご利用の場合、障害者手帳等を提示すれば、利用料金の割引を受けられます。 なお、施設により対象者及び割引手続きが異なりますので、各施設に直接お問い合わせください。",
    sourceUrl:
      "https://www.city.sakai.lg.jp/kenko/fukushikaigo/shogaifukushi/shiori/shiori/waribiki2.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["のびやか健康館", "堺市立のびやか健康館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.558048, lon: 135.527603 },
  },
  {
    id: "osakafu-sakai-kanaoka-park-gym",
    title: "堺市金岡公園体育館",
    genre: "sports",
    category: "gym",
    disabled: "割引（減額または免除。内容は施設に確認）",
    assistant: null,
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳・特定疾患医療受給者証・特定医療費（指定難病）受給者証・小児慢性特定疾病医療受給者証の提示。割引の内容と手続きは施設ごとに異なる（市の「市内公共施設における利用料金」一覧に掲載）",
    eligibility: "anyone",
    evidence:
      "下記の施設をご利用の場合、障害者手帳等を提示すれば、利用料金の割引を受けられます。 なお、施設により対象者及び割引手続きが異なりますので、各施設に直接お問い合わせください。",
    sourceUrl:
      "https://www.city.sakai.lg.jp/kenko/fukushikaigo/shogaifukushi/shiori/shiori/waribiki2.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["金岡公園体育館", "堺市金岡公園体育館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.57233, lon: 135.504929 },
  },
  {
    id: "osakafu-sakai-ohama-arena",
    title:
      "大浜だいしんアリーナ・だいしん大浜武道館（堺市大浜体育館・大浜武道館）",
    genre: "sports",
    category: "gym",
    disabled: "割引（減額または免除。内容は施設に確認）",
    assistant: null,
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳・特定疾患医療受給者証・特定医療費（指定難病）受給者証・小児慢性特定疾病医療受給者証の提示。割引の内容と手続きは施設ごとに異なる（市の「市内公共施設における利用料金」一覧に掲載）",
    eligibility: "anyone",
    evidence:
      "下記の施設をご利用の場合、障害者手帳等を提示すれば、利用料金の割引を受けられます。 なお、施設により対象者及び割引手続きが異なりますので、各施設に直接お問い合わせください。",
    sourceUrl:
      "https://www.city.sakai.lg.jp/kenko/fukushikaigo/shogaifukushi/shiori/shiori/waribiki2.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["大浜だいしんアリーナ", "だいしん大浜武道館", "大浜体育館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.581619, lon: 135.460083 },
  },
  {
    id: "osakafu-sakai-ebaraoike-gym",
    title: "堺市家原大池体育館",
    genre: "sports",
    category: "gym",
    disabled: "割引（減額または免除。内容は施設に確認）",
    assistant: null,
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳・特定疾患医療受給者証・特定医療費（指定難病）受給者証・小児慢性特定疾病医療受給者証の提示。割引の内容と手続きは施設ごとに異なる（市の「市内公共施設における利用料金」一覧に掲載）",
    eligibility: "anyone",
    evidence:
      "下記の施設をご利用の場合、障害者手帳等を提示すれば、利用料金の割引を受けられます。 なお、施設により対象者及び割引手続きが異なりますので、各施設に直接お問い合わせください。",
    sourceUrl:
      "https://www.city.sakai.lg.jp/kenko/fukushikaigo/shogaifukushi/shiori/shiori/waribiki2.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["家原大池体育館", "堺市家原大池体育館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.536457, lon: 135.47084 },
  },
  {
    id: "osakafu-sakai-haraike-park-gym",
    title: "堺市原池公園体育館",
    genre: "sports",
    category: "gym",
    disabled: "割引（減額または免除。内容は施設に確認）",
    assistant: null,
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳・特定疾患医療受給者証・特定医療費（指定難病）受給者証・小児慢性特定疾病医療受給者証の提示。割引の内容と手続きは施設ごとに異なる（市の「市内公共施設における利用料金」一覧に掲載）",
    eligibility: "anyone",
    evidence:
      "下記の施設をご利用の場合、障害者手帳等を提示すれば、利用料金の割引を受けられます。 なお、施設により対象者及び割引手続きが異なりますので、各施設に直接お問い合わせください。",
    sourceUrl:
      "https://www.city.sakai.lg.jp/kenko/fukushikaigo/shogaifukushi/shiori/shiori/waribiki2.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["原池公園体育館", "堺市原池公園体育館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.528957, lon: 135.478668 },
  },
  {
    id: "osakafu-sakai-hatsushiba-gym",
    title: "堺市初芝体育館",
    genre: "sports",
    category: "gym",
    disabled: "割引（減額または免除。内容は施設に確認）",
    assistant: null,
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳・特定疾患医療受給者証・特定医療費（指定難病）受給者証・小児慢性特定疾病医療受給者証の提示。割引の内容と手続きは施設ごとに異なる（市の「市内公共施設における利用料金」一覧に掲載）",
    eligibility: "anyone",
    evidence:
      "下記の施設をご利用の場合、障害者手帳等を提示すれば、利用料金の割引を受けられます。 なお、施設により対象者及び割引手続きが異なりますので、各施設に直接お問い合わせください。",
    sourceUrl:
      "https://www.city.sakai.lg.jp/kenko/fukushikaigo/shogaifukushi/shiori/shiori/waribiki2.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["初芝体育館", "堺市初芝体育館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.539497, lon: 135.522629 },
  },
  {
    id: "osakafu-sakai-kamotani-gym",
    title: "堺市鴨谷体育館",
    genre: "sports",
    category: "gym",
    disabled: "割引（減額または免除。内容は施設に確認）",
    assistant: null,
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳・特定疾患医療受給者証・特定医療費（指定難病）受給者証・小児慢性特定疾病医療受給者証の提示。割引の内容と手続きは施設ごとに異なる（市の「市内公共施設における利用料金」一覧に掲載）",
    eligibility: "anyone",
    evidence:
      "下記の施設をご利用の場合、障害者手帳等を提示すれば、利用料金の割引を受けられます。 なお、施設により対象者及び割引手続きが異なりますので、各施設に直接お問い合わせください。",
    sourceUrl:
      "https://www.city.sakai.lg.jp/kenko/fukushikaigo/shogaifukushi/shiori/shiori/waribiki2.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["鴨谷体育館", "堺市鴨谷体育館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.475464, lon: 135.478745 },
  },
  {
    id: "osakafu-sakai-mihara-gym",
    title: "堺市美原体育館",
    genre: "sports",
    category: "gym",
    disabled: "割引（減額または免除。内容は施設に確認）",
    assistant: null,
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳・特定疾患医療受給者証・特定医療費（指定難病）受給者証・小児慢性特定疾病医療受給者証の提示。割引の内容と手続きは施設ごとに異なる（市の「市内公共施設における利用料金」一覧に掲載）",
    eligibility: "anyone",
    evidence:
      "下記の施設をご利用の場合、障害者手帳等を提示すれば、利用料金の割引を受けられます。 なお、施設により対象者及び割引手続きが異なりますので、各施設に直接お問い合わせください。",
    sourceUrl:
      "https://www.city.sakai.lg.jp/kenko/fukushikaigo/shogaifukushi/shiori/shiori/waribiki2.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["美原体育館", "堺市美原体育館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.542656, lon: 135.567383 },
  },
  {
    id: "osakafu-sakai-mihara-sports-center",
    title: "堺市美原総合スポーツセンター",
    genre: "sports",
    category: "gym",
    disabled: "割引（減額または免除。内容は施設に確認）",
    assistant: null,
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳・特定疾患医療受給者証・特定医療費（指定難病）受給者証・小児慢性特定疾病医療受給者証の提示。割引の内容と手続きは施設ごとに異なる（市の「市内公共施設における利用料金」一覧に掲載）",
    eligibility: "anyone",
    evidence:
      "下記の施設をご利用の場合、障害者手帳等を提示すれば、利用料金の割引を受けられます。 なお、施設により対象者及び割引手続きが異なりますので、各施設に直接お問い合わせください。",
    sourceUrl:
      "https://www.city.sakai.lg.jp/kenko/fukushikaigo/shogaifukushi/shiori/shiori/waribiki2.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["美原総合スポーツセンター", "堺市美原総合スポーツセンター"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.539814, lon: 135.578751 },
  },
  {
    id: "osakafu-sakai-kenko-fukushi-plaza",
    title: "堺市立健康福祉プラザ",
    genre: "sports",
    category: "gym",
    disabled: "割引（減額または免除。内容は施設に確認）",
    assistant: null,
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳・特定疾患医療受給者証・特定医療費（指定難病）受給者証・小児慢性特定疾病医療受給者証の提示。割引の内容と手続きは施設ごとに異なる（市の「市内公共施設における利用料金」一覧に掲載）",
    eligibility: "anyone",
    evidence:
      "下記の施設をご利用の場合、障害者手帳等を提示すれば、利用料金の割引を受けられます。 なお、施設により対象者及び割引手続きが異なりますので、各施設に直接お問い合わせください。",
    sourceUrl:
      "https://www.city.sakai.lg.jp/kenko/fukushikaigo/shogaifukushi/shiori/shiori/waribiki2.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["健康福祉プラザ", "堺市立健康福祉プラザ"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.558006, lon: 135.476456 },
  },
  {
    id: "osakafu-sakai-daisen-park-parking",
    title: "大仙公園駐車場（第1・第2・第3・西・タイムズ大仙公園）",
    genre: "parking",
    category: "parking",
    disabled: "無料",
    assistant: null,
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳・特定医療費受給者証などやミライロIDを提示。第1〜第3駐車場は精算機のカメラへ、タイムズ大仙公園駐車場は精算機の「障がい者優待」から提示",
    eligibility: "anyone",
    evidence:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳・被爆者健康手帳・特定疾患医療受給者証・特定医療費(指定難病)受給者証・小児慢性特定疾病医療受給者証、障害者手帳アプリ「ミライロID」※を提示すれば、駐車料金が全額減免されます。",
    sourceUrl:
      "https://www.city.sakai.lg.jp/kurashi/koen/shokai/daisenkouen.html",
    checkedAt: "2026-12-10",
    match: {
      names: [
        "大仙公園駐車場",
        "大仙公園第1駐車場",
        "大仙公園第2駐車場",
        "大仙公園第3駐車場",
        "大仙公園西駐車場",
        "タイムズ大仙公園駐車場",
      ],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.558056, lon: 135.479996 },
  },
  {
    id: "osakafu-sakai-kanaoka-park-parking",
    title: "金岡公園駐車場（南・北）",
    genre: "parking",
    category: "parking",
    disabled: "割引（減額または免除。内容は駐車場に確認）",
    assistant: null,
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳・特定疾患医療受給者証・特定医療費（指定難病）受給者証・小児慢性特定疾病医療受給者証の提示。内容と手続きは駐車場ごとに異なる（市の「市内公共施設における駐車場料金」一覧に掲載）",
    eligibility: "anyone",
    evidence:
      "下記の駐車場をご利用の場合、障害者手帳等を提示すれば、駐車料金の割引を受けられます。 なお、施設により対象者及び割引手続きが異なりますので、各施設に直接お問い合わせください。",
    sourceUrl:
      "https://www.city.sakai.lg.jp/kenko/fukushikaigo/shogaifukushi/shiori/shiori/waribiki2.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["金岡公園駐車場", "金岡公園南駐車場", "金岡公園北駐車場"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.57233, lon: 135.504929 },
  },
  {
    id: "osakafu-sakai-ohama-park-parking",
    title: "大浜公園駐車場（堺市）",
    genre: "parking",
    category: "parking",
    disabled: "割引（減額または免除。内容は駐車場に確認）",
    assistant: null,
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳・特定疾患医療受給者証・特定医療費（指定難病）受給者証・小児慢性特定疾病医療受給者証の提示。内容と手続きは駐車場ごとに異なる（市の「市内公共施設における駐車場料金」一覧に掲載）",
    eligibility: "anyone",
    evidence:
      "下記の駐車場をご利用の場合、障害者手帳等を提示すれば、駐車料金の割引を受けられます。 なお、施設により対象者及び割引手続きが異なりますので、各施設に直接お問い合わせください。",
    sourceUrl:
      "https://www.city.sakai.lg.jp/kenko/fukushikaigo/shogaifukushi/shiori/shiori/waribiki2.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["大浜公園駐車場", "大浜公園野球場駐車場"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.580994, lon: 135.461838 },
  },
  {
    id: "osakafu-sakai-arayama-park-parking",
    title: "荒山公園駐車場",
    genre: "parking",
    category: "parking",
    disabled: "割引（減額または免除。内容は駐車場に確認）",
    assistant: null,
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳・特定疾患医療受給者証・特定医療費（指定難病）受給者証・小児慢性特定疾病医療受給者証の提示。内容と手続きは駐車場ごとに異なる（市の「市内公共施設における駐車場料金」一覧に掲載）。梅・桜の時期のみ有料",
    eligibility: "anyone",
    evidence:
      "下記の駐車場をご利用の場合、障害者手帳等を提示すれば、駐車料金の割引を受けられます。 なお、施設により対象者及び割引手続きが異なりますので、各施設に直接お問い合わせください。",
    sourceUrl:
      "https://www.city.sakai.lg.jp/kenko/fukushikaigo/shogaifukushi/shiori/shiori/waribiki2.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["荒山公園駐車場", "荒山公園P1", "荒山公園P2", "荒山公園P3"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.502922, lon: 135.496719 },
  },
  {
    id: "osakafu-sakai-ohasu-park-parking",
    title: "大蓮公園駐車場",
    genre: "parking",
    category: "parking",
    disabled: "割引（減額または免除。内容は駐車場に確認）",
    assistant: null,
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳・特定疾患医療受給者証・特定医療費（指定難病）受給者証・小児慢性特定疾病医療受給者証の提示。内容と手続きは駐車場ごとに異なる（市の「市内公共施設における駐車場料金」一覧に掲載）",
    eligibility: "anyone",
    evidence:
      "下記の駐車場をご利用の場合、障害者手帳等を提示すれば、駐車料金の割引を受けられます。 なお、施設により対象者及び割引手続きが異なりますので、各施設に直接お問い合わせください。",
    sourceUrl:
      "https://www.city.sakai.lg.jp/kenko/fukushikaigo/shogaifukushi/shiori/shiori/waribiki2.html",
    checkedAt: "2026-12-10",
    match: { names: ["大蓮公園駐車場"], brands: [], osmFilter: null },
    location: { lat: 34.49144, lon: 135.511368 },
  },
  {
    id: "osakafu-sakai-j-green-parking",
    title: "J-GREEN堺 駐車場",
    genre: "parking",
    category: "parking",
    disabled: "割引（減額または免除。内容は駐車場に確認）",
    assistant: null,
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳・特定疾患医療受給者証・特定医療費（指定難病）受給者証・小児慢性特定疾病医療受給者証の提示。内容と手続きは駐車場ごとに異なる（市の「市内公共施設における駐車場料金」一覧に掲載）",
    eligibility: "anyone",
    evidence:
      "下記の駐車場をご利用の場合、障害者手帳等を提示すれば、駐車料金の割引を受けられます。 なお、施設により対象者及び割引手続きが異なりますので、各施設に直接お問い合わせください。",
    sourceUrl:
      "https://www.city.sakai.lg.jp/kenko/fukushikaigo/shogaifukushi/shiori/shiori/waribiki2.html",
    checkedAt: "2026-12-10",
    match: {
      names: [
        "J-GREEN堺 駐車場",
        "J-GREEN堺駐車場",
        "サッカー・ナショナルトレーニングセンター駐車場",
      ],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.603958, lon: 135.443604 },
  },
  {
    id: "osakafu-sakai-higashi-bunka-kaikan-parking",
    title: "堺市立東文化会館 駐車場",
    genre: "parking",
    category: "parking",
    disabled: "割引（減額または免除。内容は駐車場に確認）",
    assistant: null,
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳・特定医療費（指定難病）受給者証の提示。内容と手続きは駐車場ごとに異なる（市の「市内公共施設における駐車場料金」一覧に掲載）",
    eligibility: "anyone",
    evidence:
      "下記の駐車場をご利用の場合、障害者手帳等を提示すれば、駐車料金の割引を受けられます。 なお、施設により対象者及び割引手続きが異なりますので、各施設に直接お問い合わせください。",
    sourceUrl:
      "https://www.city.sakai.lg.jp/kenko/fukushikaigo/shogaifukushi/shiori/shiori/waribiki2.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["堺市立東文化会館駐車場", "東文化会館駐車場"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.52737, lon: 135.548828 },
  },
  {
    id: "osakafu-sakai-fenice-parking",
    title: "フェニーチェ堺（堺市民芸術文化ホール）駐車場",
    genre: "parking",
    category: "parking",
    disabled: "割引（減額または免除。内容は駐車場に確認）",
    assistant: null,
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳・特定医療費（指定難病）受給者証の提示。内容と手続きは駐車場ごとに異なる（市の「市内公共施設における駐車場料金」一覧に掲載）",
    eligibility: "anyone",
    evidence:
      "下記の駐車場をご利用の場合、障害者手帳等を提示すれば、駐車料金の割引を受けられます。 なお、施設により対象者及び割引手続きが異なりますので、各施設に直接お問い合わせください。",
    sourceUrl:
      "https://www.city.sakai.lg.jp/kenko/fukushikaigo/shogaifukushi/shiori/shiori/waribiki2.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["フェニーチェ堺駐車場", "堺市民芸術文化ホール駐車場"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.572079, lon: 135.479675 },
  },
  // ---- 門真市 ----
  {
    id: "osakafu-kadoma-sports-center",
    title: "大阪府立門真スポーツセンター（東和薬品RACTABドーム）",
    genre: "sports",
    category: "pool",
    disabled: "無料",
    assistant: "介護者1名無料",
    conditions:
      "プール・トレーニングルームの個人利用。利用当日に窓口で手帳を提示",
    eligibility: "anyone",
    evidence:
      "障がい者団体の利用は半額、個人利用は全額免除されます。 ○対象者 ・プール・トレーニングルームの個人利用者：障がい者及びその介護者（1名）",
    sourceUrl: "https://www.pref.osaka.lg.jp/faq/o180070/faq_001410.html",
    checkedAt: "2026-12-10",
    match: {
      names: [
        "門真スポーツセンター",
        "東和薬品RACTABドーム",
        "なみはやドーム",
        "大阪府立門真スポーツセンター",
      ],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.714783, lon: 135.593643 },
  },
  // ---- 吹田市 ----
  {
    id: "osakafu-suita-expo70-park",
    title: "万博記念公園（自然文化園・日本庭園）",
    genre: "garden",
    category: "park",
    disabled: "無料",
    assistant: null,
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳の原本を入園ゲートで提示（本人確認あり）",
    eligibility: "anyone",
    evidence:
      "身体障害者手帳の交付を受けた者、精神障害者保健福祉手帳の交付を受けた者、知的障がいのある者と判定されて療育手帳又はこれに準ずる手帳等の交付を受けた者が使用する場合で、手帳等の提示があるとき：全額免除",
    sourceUrl:
      "https://www.expo70-park.jp/sys/wp-content/uploads/genmen_nihonteien-shizenbunkaen_202604.pdf",
    checkedAt: "2026-12-10",
    match: {
      names: ["万博記念公園", "自然文化園", "万博記念公園 日本庭園"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.8126, lon: 135.5288 },
  },
  {
    id: "osakafu-suita-expo70-pavilion",
    title: "EXPO'70パビリオン",
    genre: "museum",
    category: "museum",
    disabled: "無料",
    assistant: null,
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳の提示（本人確認あり）。別途、自然文化園・日本庭園の入園料が必要（障害者は免除）",
    eligibility: "anyone",
    evidence:
      "「EXPO’70 パビリオン」の入館料は、次のとおり減額又は免除いたします。 ① 身体障害者手帳の交付を受けた者、精神障害者保健福祉手帳の交付を受けた者、知的障がいのある者と判定されて療育手帳又はこれに準ずる手帳等の交付を受けた者が使用する場合で、手帳等の提示があるとき：全額免除",
    sourceUrl:
      "https://www.expo70-park.jp/sys/wp-content/uploads/genmen_pavilion_202604.pdf",
    checkedAt: "2026-12-10",
    match: {
      names: ["EXPO'70パビリオン", "EXPO’70パビリオン", "旧鉄鋼館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.8102, lon: 135.5296 },
  },
  {
    id: "osakafu-suita-minpaku",
    title: "国立民族学博物館",
    genre: "museum",
    category: "museum",
    disabled: "無料",
    assistant: "付添者1名無料",
    conditions: "障がい者手帳またはミライロIDの提示",
    eligibility: "anyone",
    evidence:
      "障がい者手帳をお持ちの方は、付添者1名とともに無料で観覧できます。",
    sourceUrl: "https://www.minpaku.ac.jp/information/basis",
    checkedAt: "2026-12-10",
    match: {
      names: ["国立民族学博物館", "みんぱく"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.8205, lon: 135.5227 },
  },
  {
    id: "osakafu-suita-taiyo-no-to",
    title: "太陽の塔（内部観覧）",
    genre: "museum",
    category: "museum",
    disabled: "無料",
    assistant: "介助者1名無料",
    conditions:
      "身体障がい者手帳・療育手帳・精神障がい者保健福祉手帳・特定医療費受給者証などを窓口で提示（本人確認あり）。入館は事前予約制（減免対象者を含む予約）",
    eligibility: "anyone",
    evidence:
      "障がいがある方、被爆者の方、特定疾患及び小児慢性特定疾患がある方とその介助者の方（被介助者1名につき1名）は、太陽の塔入館・自然文化園の入園が無料となります。",
    sourceUrl: "https://taiyounotou-expo70.jp/guide/fee/",
    checkedAt: "2026-12-10",
    match: { names: ["太陽の塔"], brands: [], osmFilter: null },
    location: { lat: 34.80939, lon: 135.532339 },
  },
  {
    id: "osakafu-suita-nifrel",
    title: "ニフレル",
    genre: "leisure",
    category: "aquarium",
    disabled: "半額（大人1,200円など）",
    assistant: "同伴者1名半額",
    conditions:
      "身体障害者手帳・療育手帳・被爆者健康手帳・精神障害者保健福祉手帳の原本またはミライロIDの提示。受給者証は対象外",
    eligibility: "anyone",
    evidence:
      "身体障害者手帳、療育手帳、 被爆者健康手帳、精神障害者保健福祉手帳を お持ちのご本人様と同伴者1名様は、 入館料が半額となります。",
    sourceUrl: "https://www.nifrel.jp/guide/admission.html",
    checkedAt: "2026-12-10",
    match: { names: ["ニフレル", "NIFREL"], brands: [], osmFilter: null },
    location: { lat: 34.8055, lon: 135.5345 },
  },
  {
    id: "osakafu-suita-mingeikan",
    title: "大阪日本民芸館",
    genre: "museum",
    category: "museum",
    disabled: "無料",
    assistant: "介助者1名無料",
    conditions:
      "身体障がい者手帳・療育手帳・精神障がい者保健福祉手帳・特定疾患医療受給者証などを窓口で提示",
    eligibility: "anyone",
    evidence:
      "※障がいがある方、被爆者の方、特定疾患及び小児慢性特定疾患がある方とその介助者の方（被介助者１名につき１名）は入館が無料となります。",
    sourceUrl: "https://www.mingeikan-osaka.or.jp/guide/info/",
    checkedAt: "2026-12-10",
    match: { names: ["大阪日本民芸館"], brands: [], osmFilter: null },
    location: { lat: 34.8187, lon: 135.5227 },
  },
  {
    id: "osakafu-suita-osaka-wheel",
    title: "OSAKA WHEEL（EXPOCITY 観覧車）",
    genre: "leisure",
    category: "tower",
    disabled: "500円（通常1,000円）",
    assistant: "付添人1名まで同額",
    conditions:
      "身体障がい者手帳・精神障がい者手帳・療育手帳・ミライロIDを購入時と乗車時に提示。当日チケットカウンターのみ（WEB販売なし）",
    eligibility: "anyone",
    evidence:
      "障がい者チケット WEBでの販売はいたしません。「障がい者割引チケット」は、当日チケットカウンターにて承ります。 付添人1名まで同額 身体障がい者手帳・精神障がい者手帳・療育手帳・ミライロIDにご登録のお客様が対象となります。 500円 ／名（税込）",
    sourceUrl: "https://osaka-wheel.com/",
    checkedAt: "2026-12-10",
    match: {
      names: ["OSAKA WHEEL", "オオサカホイール", "REDHORSE OSAKA WHEEL"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.8063, lon: 135.5357 },
  },
  {
    id: "osakafu-suita-vs-park-expocity",
    title: "VS PARK ららぽーとEXPOCITY店",
    genre: "leisure",
    category: "theme_park",
    disabled: "障がい者割引料金（120分 大人2,400円〜。料金日により異なる）",
    assistant: "同伴者1名 通常料金より600円引き",
    conditions: "チケット購入時に障害者手帳を提示。延長料金の割引なし",
    eligibility: "anyone",
    evidence:
      "障がいをお持ちの方の割引料金 ※ご本人様１名につき、ご同伴者1名様が通常料金より600円引きでご利用いただけます。（延長料金の割引はございません） ※チケット購入の際に、 障害者手帳 をご提示ください。",
    sourceUrl:
      "https://bandainamco-am.co.jp/others/vspark/expocity/tickets.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["VS PARK ららぽーとEXPOCITY店", "VS PARK"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.8049, lon: 135.5338 },
  },
  {
    id: "osakafu-osaka-monorail",
    title: "大阪モノレール",
    genre: "transport",
    category: "train",
    disabled: "5割引（第1種は介護者同伴時、第2種は定期券のみ）",
    assistant: "第1種の介護者も5割引",
    conditions:
      "身体障がい者手帳・療育手帳・精神障がい者保健福祉手帳（ミライロID可）。第1種の普通乗車券・回数券は介護者同伴の場合のみ。第2種は小児定期など",
    eligibility: "anyone",
    evidence:
      "第１種（身体障がい者・知的障がい者 （１級）精神障がい者） 普通 乗車券 大人 × 大人運賃の5割引 普通運賃の5割引 障がいをお持ちのお客さま（身体障がい者・知的障がい者・精神障がい者）がお一人でご利用の場合は対象外です。",
    sourceUrl: "https://www.osaka-monorail.co.jp/ticket/discount/",
    checkedAt: "2026-12-10",
    match: {
      names: ["大阪モノレール", "大阪高速鉄道", "大阪モノレール線"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.8073, lon: 135.532 },
  },
  {
    id: "osakafu-suita-city-museum",
    title: "吹田市立博物館",
    genre: "museum",
    category: "museum",
    disabled: "無料",
    assistant: "介護者も無料",
    conditions:
      "市内在住で身体障害者手帳・療育手帳（判定書）・精神障害者保健福祉手帳などを持つ人",
    eligibility: "residents",
    evidence:
      "※市内在住で、以下の手帳を所持している方は無料（介護が必要なときは介護者を含む）。 （1）身体障害者手帳 （2）知的障害者福祉法に基づく療育手帳または判定書 （3）精神障害者保健福祉手帳",
    sourceUrl:
      "https://www.city.suita.osaka.jp/shisei/shisetsu/1019117/1026360.html",
    checkedAt: "2026-12-10",
    match: { names: ["吹田市立博物館"], brands: [], osmFilter: null },
    location: { lat: 34.78294, lon: 135.527496 },
  },
  {
    id: "osakafu-suita-expo70-park-parking",
    title: "万博記念公園駐車場",
    genre: "parking",
    category: "parking",
    disabled: "無料",
    assistant: null,
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳と駐車券を各ゲート窓口で提示（本人確認あり。手帳提示のみの免除は不可）",
    eligibility: "anyone",
    evidence:
      "「駐車場」の使用料は、次の割合を限度として減額又は免除できるものとする。 ① 身体障害者手帳の交付を受けた者、精神障害者保健福祉手帳の交付を受けた者、知的障がいのある者と判定されて療育手帳又はこれに準ずる手帳等の交付を受けた者が使用する場合で、手帳等の提示があるとき：全額免除",
    sourceUrl:
      "https://www.expo70-park.jp/sys/wp-content/uploads/parkingfee_genmen_202604.pdf",
    checkedAt: "2026-12-10",
    match: {
      names: [
        "万博記念公園駐車場",
        "万博記念公園 中央駐車場",
        "万博記念公園 日本庭園前駐車場",
        "万博記念公園 東駐車場",
      ],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.809277, lon: 135.524734 },
  },
  // ---- 和泉市 ----
  {
    id: "osakafu-izumi-yayoi-museum",
    title: "大阪府立弥生文化博物館",
    genre: "museum",
    category: "museum",
    disabled: "無料",
    assistant: "介助者1名無料",
    conditions: "障がい者手帳の提示。特別展・企画展期間中も同じ",
    eligibility: "anyone",
    evidence:
      "無料でご入館いただける方 中学生以下 障がい者手帳をお持ちの方およびその介助者１名 →障がい者手帳をご提示ください",
    sourceUrl: "https://yayoi-bunka.com/guide/",
    checkedAt: "2026-12-10",
    match: {
      names: ["大阪府立弥生文化博物館", "弥生文化博物館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.499393, lon: 135.42778 },
  },
  // ---- 河南町 ----
  {
    id: "osakafu-kanan-chikatsu-asuka-museum",
    title: "大阪府立近つ飛鳥博物館",
    genre: "museum",
    category: "museum",
    disabled: "無料",
    assistant: "介助者1名無料",
    conditions: "障がい者手帳の提示",
    eligibility: "anyone",
    evidence: "中学生以下・障がい者手帳をお持ちの方（介助の方1名を含む）は無料",
    sourceUrl: "https://chikatsu-asuka.jp/guide/",
    checkedAt: "2026-12-10",
    match: {
      names: ["大阪府立近つ飛鳥博物館", "近つ飛鳥博物館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.503006, lon: 135.643829 },
  },
  // ---- 池田市 ----
  {
    id: "osakafu-ikeda-itsuo-art-museum",
    title: "逸翁美術館",
    genre: "museum",
    category: "art_museum",
    disabled: "無料",
    assistant: "介助者1名無料",
    conditions: "各種障害者手帳またはミライロIDを受付で提示",
    eligibility: "anyone",
    evidence:
      "各種障害者手帳やミライロID（スマートフォン向け障害者手帳アプリ）をご提示いただいた場合、ご本人と介助者1名が無料になります。",
    sourceUrl: "https://www.hankyu-bunka.or.jp/itsuo-museum/guide/",
    checkedAt: "2026-12-10",
    match: { names: ["逸翁美術館"], brands: [], osmFilter: null },
    location: { lat: 34.825432, lon: 135.42897 },
  },
  {
    id: "osakafu-ikeda-satsukiyama-gym",
    title: "池田市立五月山体育館（温水プール・トレーニングルーム）",
    genre: "sports",
    category: "pool",
    disabled: "1回400円（通常800円）",
    assistant: null,
    conditions:
      "障がい者。温水プール・トレーニングルームの個人利用。アリーナ等の使用料も半額",
    eligibility: "anyone",
    evidence:
      "トレーニングルーム・温水プール使用料 （単位：円） トレーニングルーム 区分 一般 70歳以上 障がい者 1回 800 400 ／ 中学生以下、70歳以上の方、障がい者の方の使用料は上記の半額になります。",
    sourceUrl:
      "https://www.city.ikeda.osaka.jp/shisei_info/kokyo/supoutsu_shisetsu/21260.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["五月山体育館", "池田市立五月山体育館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.82827, lon: 135.428604 },
  },
  {
    id: "osakafu-ikeda-kobayashi-ichizo-memorial",
    title: "小林一三記念館",
    genre: "museum",
    category: "museum",
    disabled: "無料",
    assistant: "介助者1名無料",
    conditions: "各種障害者手帳またはミライロIDの提示",
    eligibility: "anyone",
    evidence:
      "各種障害者手帳やミライロID（スマートフォン向け障害者手帳アプリ）をご提示いただいた場合、ご本人と介助者1名が無料になります。",
    sourceUrl: "https://www.hankyu-bunka.or.jp/kinenkan/guide/",
    checkedAt: "2026-12-10",
    match: { names: ["小林一三記念館"], brands: [], osmFilter: null },
    location: { lat: 34.826218, lon: 135.430176 },
  },
  // ---- 東大阪市 ----
  {
    id: "osakafu-higashiosaka-shiba-ryotaro-museum",
    title: "司馬遼太郎記念館",
    genre: "museum",
    category: "museum",
    disabled: "無料",
    assistant: "介護者は有料（2024年8月から）",
    conditions: "障がい者手帳等を入館時に提示",
    eligibility: "anyone",
    evidence:
      "入館料 大人800円、高・中学生400円、小学生300円 20名以上の団体は、入館料が2割引です。 障がい者手帳等を持参の方は無料になります。入館時にご提示ください。",
    sourceUrl: "https://www.shibazaidan.or.jp/about/guide/",
    checkedAt: "2026-12-10",
    match: { names: ["司馬遼太郎記念館"], brands: [], osmFilter: null },
    location: { lat: 34.66024, lon: 135.586395 },
  },
  {
    id: "osakafu-higashiosaka-dream21",
    title: "東大阪市立児童文化スポーツセンター ドリーム21",
    genre: "museum",
    category: "science",
    disabled: "半額",
    assistant: "介助者1名も半額",
    conditions:
      "障害者手帳等の原本またはミライロIDの提示。宇宙ひろば（プラネタリウム）・探検ひろば（科学展示室）・のびのびひろば（スポーツホール）の利用料金",
    eligibility: "anyone",
    evidence:
      "備考：障害者手帳等をお持ちの方(介助者1名を含む)は、原本もしくは「ミライロID」をご提示いただきますと半額となります。",
    sourceUrl: "https://www.city.higashiosaka.lg.jp/0000006595.html",
    checkedAt: "2026-12-10",
    match: {
      names: [
        "ドリーム21",
        "児童文化スポーツセンター ドリーム21",
        "東大阪市立児童文化スポーツセンター",
      ],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.668858, lon: 135.631516 },
  },
  // ---- 河内長野市 ----
  {
    id: "osakafu-kawachinagano-kansai-cycle-sports-center",
    title: "関西サイクルスポーツセンター",
    genre: "leisure",
    category: "theme_park",
    disabled: "入場 大人500円・こども300円（通常1,000円・700円）",
    assistant: "介助者1名 障がい者料金",
    conditions:
      "障がい者料金（確認書類は施設に確認）。介助者は障がい者1名につき1名（高校生以上）。入場＋フリーパスなども障がい者料金あり",
    eligibility: "anyone",
    evidence:
      "おひとり様 障がい者 おとな （中学生以上） 500 円 障がい者 こども （3歳～小学生） 300 円 介助者 （障がい者1名につき1名対象） ※高校生（16歳）以上 500 円",
    sourceUrl: "https://www.kcsc.or.jp/guide",
    checkedAt: "2026-12-10",
    match: {
      names: ["関西サイクルスポーツセンター"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.411098, lon: 135.528 },
  },
  // ---- 枚方市 ----
  {
    id: "osakafu-hirakata-murano-sports-center",
    title: "サプリ村野スポーツセンター（枚方市）",
    genre: "sports",
    category: "gym",
    disabled: "個人利用 100円（通常200円/2時間）",
    assistant: null,
    conditions: "障害者（児）。体育館の個人利用（月・木曜）。市外の人は倍額",
    eligibility: "anyone",
    evidence:
      "使用料 1人＝200円/2h（60歳以上・小中学生・障害者（児）＝100円）※市外倍",
    sourceUrl: "https://www.city.hirakata.osaka.jp/0000011543.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["サプリ村野スポーツセンター", "村野スポーツセンター"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.802895, lon: 135.661285 },
  },
  // ---- 摂津市 ----
  {
    id: "osakafu-settsu-onsui-pool",
    title: "摂津市立温水プール",
    genre: "sports",
    category: "pool",
    disabled: "無料",
    assistant: "介助者も無料",
    conditions:
      "障害者手帳の交付を受けている人（介助が必要な人の介助者を含む）",
    eligibility: "anyone",
    evidence:
      "減免 全額免除 障害者手帳の交付を受けている方(介助が必要な方の介助者を含む）",
    sourceUrl: "https://www.city.settsu.osaka.jp/map/bunnka/suport/9187.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["摂津市立温水プール", "摂津市温水プール"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.778587, lon: 135.557755 },
  },
  // ---- 豊中市 ----
  {
    id: "osakafu-toyonaka-teshima-gym",
    title: "カクタスC＆C豊島体育館（豊中市立豊島体育館）",
    genre: "sports",
    category: "gym",
    disabled: "半額",
    assistant: "介助者1人無料",
    conditions:
      "市内在住の障害者。個人使用。証明できるものを提示。介助者は身体介助をする場合のみ",
    eligibility: "residents",
    evidence:
      "市内在住の「障害者」が使用する場合の料金は半額になります。※証明できるものを提示、介助者1人無料（介助者とは障害者が個人使用する際に身体介助をする場合のことで、障害者と一緒にプレイする場合は使用料をいただきます。）",
    sourceUrl:
      "https://www.city.toyonaka.osaka.jp/shisetsu/sports/tesimat.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["カクタスC＆C豊島体育館", "豊島体育館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.763226, lon: 135.467606 },
  },
  {
    id: "osakafu-toyonaka-shibahara-gym",
    title: "豊中市立柴原体育館",
    genre: "sports",
    category: "gym",
    disabled: "半額",
    assistant: "介助者1人無料",
    conditions:
      "市内在住の障害者。個人使用。証明できるものを提示。介助者は身体介助をする場合のみ",
    eligibility: "residents",
    evidence:
      "市内在住の「障害者」が使用する場合の料金は半額になります。※証明できるものを提示、介助者1人無料（介助者とは障害者が個人使用する際に身体介助をする場合のことで、障害者と一緒にプレイする場合は使用料をいただきます。）",
    sourceUrl:
      "https://www.city.toyonaka.osaka.jp/shisetsu/sports/sibaharat.html",
    checkedAt: "2026-12-10",
    match: { names: ["柴原体育館"], brands: [], osmFilter: null },
    location: { lat: 34.800739, lon: 135.459534 },
  },
  {
    id: "osakafu-toyonaka-shonai-gym",
    title: "豊中市立庄内体育館",
    genre: "sports",
    category: "gym",
    disabled: "半額",
    assistant: "介助者1人無料",
    conditions:
      "市内在住の障害者。個人使用。証明できるものを提示。介助者は身体介助をする場合のみ",
    eligibility: "residents",
    evidence:
      "市内在住の「障害者」が使用する場合の料金は半額になります。※証明できるものを提示、介助者1人無料（介助者とは障害者が個人使用する際に身体介助をする場合のことで、障害者と一緒にプレイする場合は使用料をいただきます。）",
    sourceUrl:
      "https://www.city.toyonaka.osaka.jp/shisetsu/sports/syounait.html",
    checkedAt: "2026-12-10",
    match: { names: ["庄内体育館"], brands: [], osmFilter: null },
    location: { lat: 34.754169, lon: 135.473953 },
  },
  {
    id: "osakafu-toyonaka-senri-gym",
    title: "豊泉家千里体育館（豊中市立千里体育館）",
    genre: "sports",
    category: "gym",
    disabled: "半額",
    assistant: "介助者1人無料",
    conditions:
      "市内在住の障害者。個人使用。証明できるものを提示。介助者は身体介助をする場合のみ",
    eligibility: "residents",
    evidence:
      "市内在住の「障害者」が使用する場合の料金は半額になります。※証明できるものを提示、介助者1人無料（介助者とは障害者が個人使用する際に身体介助をする場合のことで、障害者と一緒にプレイする場合は使用料をいただきます。）",
    sourceUrl:
      "https://www.city.toyonaka.osaka.jp/shisetsu/sports/sennrit.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["豊泉家千里体育館", "千里体育館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.808773, lon: 135.504883 },
  },
  {
    id: "osakafu-toyonaka-budokan-hibiki",
    title: "豊中市立武道館ひびき",
    genre: "sports",
    category: "gym",
    disabled: "半額",
    assistant: "介助者1人無料",
    conditions:
      "市内在住の障害者。個人使用。証明できるものを提示。介助者は身体介助をする場合のみ",
    eligibility: "residents",
    evidence:
      "市内在住の「障害者」が使用する場合の料金は半額になります。※証明できるものを提示、介助者1人無料（介助者とは障害者が個人使用する際に身体介助をする場合のことで、障害者と一緒にプレイする場合は使用料をいただきます。）",
    sourceUrl:
      "https://www.city.toyonaka.osaka.jp/shisetsu/sports/budoukan.html",
    checkedAt: "2026-12-10",
    match: { names: ["武道館ひびき"], brands: [], osmFilter: null },
    location: { lat: 34.763241, lon: 135.466583 },
  },
  {
    id: "osakafu-toyonaka-takagawa-sports-room",
    title: "豊中市立高川スポーツルーム",
    genre: "sports",
    category: "gym",
    disabled: "半額",
    assistant: "介助者1人無料",
    conditions:
      "市内在住の障害者。個人使用。証明できるものを提示。介助者は身体介助をする場合のみ",
    eligibility: "residents",
    evidence:
      "市内在住の「障害者」が使用する場合の料金は半額になります。※証明できるものを提示、介助者1人無料（介助者とは障害者が個人使用する際に身体介助をする場合のことで、障害者と一緒にプレイする場合は使用料をいただきます。）",
    sourceUrl:
      "https://www.city.toyonaka.osaka.jp/shisetsu/sports/tagkagawasr.html",
    checkedAt: "2026-12-10",
    match: { names: ["高川スポーツルーム"], brands: [], osmFilter: null },
    location: { lat: 34.75359, lon: 135.484528 },
  },
  {
    id: "osakafu-toyonaka-ninokiri-pool",
    title: "豊中市立二ノ切温水プール",
    genre: "sports",
    category: "pool",
    disabled: "半額",
    assistant: "介助者1人無料",
    conditions:
      "市内在住の障害者。個人使用。証明できるものを提示。介助者は身体介助をする場合のみ",
    eligibility: "residents",
    evidence:
      "市内在住の「障害者（児）」が使用する場合の料金は、上記料金表のうち、障害者は大人料金、障害児は小人料金のそれぞれが半額になります。（10円未満は切り捨て）※証明できるものを提示、介助者1人無料",
    sourceUrl:
      "https://www.city.toyonaka.osaka.jp/shisetsu/sports/ninokirip.html",
    checkedAt: "2026-12-10",
    match: { names: ["二ノ切温水プール"], brands: [], osmFilter: null },
    location: { lat: 34.7952, lon: 135.49086 },
  },
  {
    id: "osakafu-toyonaka-teshima-pool",
    title: "マリンフード豊中スイミングスタジアム（豊島温水プール）",
    genre: "sports",
    category: "pool",
    disabled: "半額",
    assistant: "介助者1人無料",
    conditions:
      "市内在住の障害者。個人使用。証明できるものを提示。介助者は身体介助をする場合のみ",
    eligibility: "residents",
    evidence:
      "市内在住の「障害者（児）」が使用する場合の料金は、上記料金表のうち、障害者は大人料金、障害児は小人料金のそれぞれが半額になります。（10円未満は切り捨て）※証明できるものを提示、介助者1人無料",
    sourceUrl:
      "https://www.city.toyonaka.osaka.jp/shisetsu/sports/tesimap.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["マリンフード豊中スイミングスタジアム", "豊島温水プール"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.762306, lon: 135.465866 },
  },
  {
    id: "osakafu-toyonaka-minshuhaku",
    title: "日本民家集落博物館",
    genre: "museum",
    category: "historic",
    disabled: "大人300円、高校生・小中学生100円",
    assistant: "介助者1名無料",
    conditions: "障がい者手帳またはミライロIDの提示",
    eligibility: "anyone",
    evidence:
      "障がい者手帳をご提示いただきますとご本人様は、大人300円、高校生と小学生・中学生は100円でご入館いただけます。また、介助者の方1名は無料となります。",
    sourceUrl:
      "https://www.minshuhaku.jp/%E3%81%94%E5%88%A9%E7%94%A8%E6%A1%88%E5%86%85/",
    checkedAt: "2026-12-10",
    match: { names: ["日本民家集落博物館"], brands: [], osmFilter: null },
    location: { lat: 34.772408, lon: 135.482162 },
  },
  {
    id: "osakafu-toyonaka-ninokiriike-park-parking",
    title: "二ノ切池公園自動車駐車場（豊中市）",
    genre: "parking",
    category: "parking",
    disabled: "無料",
    assistant: null,
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳の交付を受けた人が運転または同乗。精算機のインターホンでコールセンターと話しながらカメラに手帳等を提示。ミライロIDのQRコード可",
    eligibility: "anyone",
    evidence:
      "障害者 身体障害者福祉法(昭和24年法律第283号)に基づく身体障害者手帳，精神保健及び精神障害者福祉に関する法律(昭和25年法律第123号)に基づく精神障害者保健福祉手帳又は国が定める療育手帳制度要綱(昭和48年厚生省発児第156号)に基づく療育手帳の交付を受けている方が運転又は同乗している自動車を駐車するとき 無料",
    sourceUrl:
      "https://www.city.toyonaka.osaka.jp/machi/kouen_midori/kouen_joho/kouentyusyajyo.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["二ノ切池公園自動車駐車場", "二ノ切池公園駐車場"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.7952, lon: 135.49086 },
  },
  {
    id: "osakafu-toyonaka-teshima-park-parking",
    title: "豊島公園自動車駐車場（豊中市）",
    genre: "parking",
    category: "parking",
    disabled: "無料",
    assistant: null,
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳の交付を受けた人が運転または同乗。精算機のインターホンでコールセンターと話しながらカメラに手帳等を提示。ミライロIDのQRコード可",
    eligibility: "anyone",
    evidence:
      "障害者 身体障害者福祉法(昭和24年法律第283号)に基づく身体障害者手帳，精神保健及び精神障害者福祉に関する法律(昭和25年法律第123号)に基づく精神障害者保健福祉手帳又は国が定める療育手帳制度要綱(昭和48年厚生省発児第156号)に基づく療育手帳の交付を受けている方が運転又は同乗している自動車を駐車するとき 無料",
    sourceUrl:
      "https://www.city.toyonaka.osaka.jp/machi/kouen_midori/kouen_joho/kouentyusyajyo.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["豊島公園自動車駐車場", "豊島公園駐車場"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.762306, lon: 135.465866 },
  },
  {
    id: "osakafu-toyonaka-fureai-ryokuchi-parking",
    title: "ふれあい緑地自動車駐車場（北・中央・南）（豊中市）",
    genre: "parking",
    category: "parking",
    disabled: "無料",
    assistant: null,
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳の交付を受けた人が運転または同乗。精算機のインターホンでコールセンターと話しながらカメラに手帳等を提示。ミライロIDのQRコード可",
    eligibility: "anyone",
    evidence:
      "障害者 身体障害者福祉法(昭和24年法律第283号)に基づく身体障害者手帳，精神保健及び精神障害者福祉に関する法律(昭和25年法律第123号)に基づく精神障害者保健福祉手帳又は国が定める療育手帳制度要綱(昭和48年厚生省発児第156号)に基づく療育手帳の交付を受けている方が運転又は同乗している自動車を駐車するとき 無料",
    sourceUrl:
      "https://www.city.toyonaka.osaka.jp/machi/kouen_midori/kouen_joho/kouentyusyajyo.html",
    checkedAt: "2026-12-10",
    match: {
      names: [
        "ふれあい緑地自動車駐車場",
        "ふれあい緑地駐車場",
        "ふれあい緑地（中央）自動車駐車場",
        "ふれあい緑地（北）自動車駐車場",
        "ふれあい緑地（南）自動車駐車場",
      ],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.75919, lon: 135.466736 },
  },
  {
    id: "osakafu-toyonaka-senri-chuo-park-parking",
    title: "千里中央公園自動車駐車場（豊中市）",
    genre: "parking",
    category: "parking",
    disabled: "無料",
    assistant: null,
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳の交付を受けた人が運転または同乗。精算機のインターホンでコールセンターと話しながらカメラに手帳等を提示",
    eligibility: "anyone",
    evidence:
      "障害者 身体障害者福祉法(昭和24年法律第283号)に基づく身体障害者手帳，精神保健及び精神障害者福祉に関する法律(昭和25年法律第123号)に基づく精神障害者保健福祉手帳又は国が定める療育手帳制度要綱(昭和48年厚生省発児第156号)に基づく療育手帳の交付を受けている方が運転又は同乗している自動車を駐車するとき 無料",
    sourceUrl:
      "https://www.city.toyonaka.osaka.jp/machi/kouen_midori/kouen_joho/kouentyusyajyo.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["千里中央公園自動車駐車場", "千里中央公園駐車場"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.808773, lon: 135.504883 },
  },
  {
    id: "osakafu-toyonaka-city-hall-parking",
    title: "豊中市役所駐車場（障害者割引制度）",
    genre: "parking",
    category: "parking",
    disabled:
      "障害者割引制度：平日8時30分〜18時入庫は全額無料、それ以外の時間帯は通常の約半額",
    assistant: null,
    conditions: "障害者割引制度の対象者（確認方法は市に確認）",
    eligibility: "anyone",
    evidence: "最初の30分無料、以降30分ごと100円（91円＋税） 全額無料",
    sourceUrl: "https://www.city.toyonaka.osaka.jp/shisetsu/shi/map.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["タイムズ豊中市役所自動車駐車場", "豊中市役所"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.781261, lon: 135.469757 },
  },
  // ---- 高槻市 ----
  {
    id: "osakafu-takatsuki-city-bus",
    title: "高槻市営バス",
    genre: "transport",
    category: "bus",
    disabled:
      "市内在住は無料（市発行の市営バス乗車券）／市外在住は普通運賃5割引",
    assistant: "介護人・付添人は普通運賃5割引",
    conditions:
      "市内在住の障がい者手帳所持者は市発行の「市営バス乗車券（ICカード）」で無賃。市外在住は障がい者手帳（ミライロID可）で割引",
    eligibility: "anyone",
    evidence:
      "高槻市営バスでは、市内在住の障がい者手帳を所持されている方を対象に、市が発行している「市営バス乗車券（ICカード）」で、ご本人さまは無賃、介護人さま等は運賃が割り引きになります。なお、市外在住の方でも、運賃の割引制度がございます。",
    sourceUrl:
      "https://www.citybus.city.takatsuki.osaka.jp/unchin/2018110900026/",
    checkedAt: "2026-12-10",
    match: {
      names: ["高槻市営バス", "高槻市交通部"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.820976, lon: 135.607742 },
  },
  // ---- 茨木市 ----
  {
    id: "osakafu-ibaraki-shimin-gym",
    title: "茨木市立市民体育館",
    genre: "sports",
    category: "gym",
    disabled: "個人利用 中学生以下の料金（例: 午前70円。一般150円）",
    assistant: "介助者も同じ料金",
    conditions:
      "障害者（介助者も同じ）。個人利用。市外在住者は10割加算（市内在勤・在学は市内料金）",
    eligibility: "anyone",
    evidence:
      "一般 午前 150円、午後A 100円、午後B 100円、夜間 300円 中学生以下 午前 70円、午後A 50円、午後B 50円、夜間 150円 65 歳以上、障害者及び介助者は、中学生以下の料金を適用。",
    sourceUrl:
      "https://www.city.ibaraki.osaka.jp/shisetsu/sports/taiikukan/1317104971504.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["茨木市立市民体育館", "茨木市民体育館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.810978, lon: 135.569366 },
  },
  {
    id: "osakafu-ibaraki-fukui-gym",
    title: "茨木市立福井市民体育館",
    genre: "sports",
    category: "gym",
    disabled: "個人利用 中学生以下の料金（例: 午前70円。一般150円）",
    assistant: "介助者も同じ料金",
    conditions:
      "障害者（介助者も同じ）。個人利用。市外在住者は10割加算（市内在勤・在学は市内料金）",
    eligibility: "anyone",
    evidence:
      "一般 午前 150円、午後A 100円、午後B 100円、夜間 300円 中学生以下 午前 70円、午後A 50円、午後B 50円、夜間 150円 65歳以上、障害者及び介助者は、中学生以下の料金を適用。",
    sourceUrl:
      "https://www.city.ibaraki.osaka.jp/shisetsu/sports/taiikukan/1317105031723.html",
    checkedAt: "2026-12-10",
    match: { names: ["福井市民体育館"], brands: [], osmFilter: null },
    location: { lat: 34.845608, lon: 135.549622 },
  },
  {
    id: "osakafu-ibaraki-higashi-gym",
    title: "茨木市立東市民体育館",
    genre: "sports",
    category: "gym",
    disabled: "個人利用 中学生以下の料金（例: 午前70円。一般150円）",
    assistant: "介助者も同じ料金",
    conditions:
      "障害者（介助者も同じ）。個人利用。市外在住者は10割加算（市内在勤・在学は市内料金）",
    eligibility: "anyone",
    evidence:
      "一般 午前 150円、午後A 100円、午後B 100円、夜間 300円 中学生以下 午前 70円、午後A 50円、午後B 50円、夜間 150円 65歳以上、障害者及び介助者は、中学生以下の料金を適用。",
    sourceUrl:
      "https://www.city.ibaraki.osaka.jp/shisetsu/sports/taiikukan/1317105101244.html",
    checkedAt: "2026-12-10",
    match: { names: ["東市民体育館"], brands: [], osmFilter: null },
    location: { lat: 34.81823, lon: 135.591415 },
  },
  {
    id: "osakafu-ibaraki-minami-gym",
    title: "茨木市立南市民体育館",
    genre: "sports",
    category: "gym",
    disabled: "個人利用 中学生以下の料金（例: 午前70円。一般150円）",
    assistant: "介助者も同じ料金",
    conditions:
      "障害者（介助者も同じ）。個人利用。市外在住者は10割加算（市内在勤・在学は市内料金）",
    eligibility: "anyone",
    evidence:
      "一般 午前 150円、午後A 100円、午後B 100円、夜間 300円 中学生以下 午前 70円、午後A 50円、午後B 50円、夜間 150円 65歳以上、障害者及び介助者は、中学生以下の料金を適用。",
    sourceUrl:
      "https://www.city.ibaraki.osaka.jp/shisetsu/sports/taiikukan/1317105151759.html",
    checkedAt: "2026-12-10",
    match: { names: ["南市民体育館"], brands: [], osmFilter: null },
    location: { lat: 34.790115, lon: 135.57402 },
  },
  {
    id: "osakafu-ibaraki-chujo-pool",
    title: "茨木市立中条市民プール",
    genre: "sports",
    category: "pool",
    disabled: "1回120円（一般250円）",
    assistant: null,
    conditions:
      "障がい者。障がい児（3歳以上中学生以下）は60円。営業は夏期（7月〜9月10日）",
    eligibility: "anyone",
    evidence:
      "個人 1回 回数券（11回） 一般の方（高校生以上） 250円 2,500円 中学生以下（3歳以上） ・65歳以上・障がい者 120円 1,200円 障がい児（3歳以上中学生以下） 60円 600円",
    sourceUrl: "https://cs-plaza.co.jp/ibaraki-gym/pool",
    checkedAt: "2026-12-10",
    match: {
      names: ["中条市民プール", "茨木市立中条市民プール"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.810993, lon: 135.570023 },
  },
  {
    id: "osakafu-ibaraki-nishigawara-pool",
    title: "茨木市立西河原市民プール",
    genre: "sports",
    category: "pool",
    disabled: "1回500円（一般1,000円）",
    assistant: null,
    conditions: "障がい者。トレーニング室の料金はプール料金に含む",
    eligibility: "anyone",
    evidence:
      "プール・トレーニング室 料金表 個人 普通料金 回数券（11回分） 定期券料金1人1ヶ月 一般 1,000円 10,000円 通常 10,000円 ※1 夏期 8,000円 ※1 中学生以下・65歳以上・障がい者 ※2 500円 5,000円 5,000円",
    sourceUrl: "https://cs-plaza.co.jp/nishigawara-pool/price/",
    checkedAt: "2026-12-10",
    match: {
      names: ["西河原市民プール", "茨木市立西河原市民プール"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.83535, lon: 135.573273 },
  },
  {
    id: "osakafu-ibaraki-isuzu-pool",
    title: "茨木市立五十鈴市民プール",
    genre: "sports",
    category: "pool",
    disabled: "通常300円（一般700円）／夏期120円（一般250円）",
    assistant: null,
    conditions: "障がい者",
    eligibility: "anyone",
    evidence:
      "プール 料金表 普通料金 回数券（11回分） 定期券料金1人1ヶ月 個人 一般 夏期 250円 2,500円 - 通常 700円 7,000円 7,000円 中学生以下 65歳以上 障がい者 夏期 120円 1,200円 - 通常 300円 3,000円 3,000円",
    sourceUrl: "https://cs-plaza.co.jp/isuzu-pool/price/",
    checkedAt: "2026-12-10",
    match: {
      names: ["五十鈴市民プール", "茨木市立五十鈴市民プール"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.814003, lon: 135.587875 },
  },
];
