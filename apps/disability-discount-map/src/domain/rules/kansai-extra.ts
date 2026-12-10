/** 兵庫県・京都府の追加分（各施設・自治体の公式ページで確かめたもの） */
export const KANSAI_EXTRA_RULES: unknown[] = [
  // ---- 尼崎市 ----
  {
    id: "hyogo-amagasaki-castle",
    title: "尼崎城",
    genre: "leisure",
    category: "castle",
    disabled: "一般・学生250円 / 小・中・高校生130円",
    assistant: "1名無料",
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳を入城時に提示（障害者手帳アプリも可）",
    eligibility: "anyone",
    evidence:
      "身体障害者手帳、療育手帳及び精神障害者保健福祉手帳の交付を受けている方 ※1 ※2 一般・学生 250円 小・中・高校生 130円 ※1 入城時に手帳を提示してください。障害者手帳アプリの提示も可。※2 手帳をお持ちの方1名につき、その介護の方1名は無料。",
    sourceUrl: "https://amagasaki-castle.jp/information/",
    checkedAt: "2026-12-10",
    match: { names: ["尼崎城", "尼崎城天守"], brands: [], osmFilter: null },
    location: { lat: 34.716545, lon: 135.418518 },
  },
  // ---- 加古川市 ----
  {
    id: "hyogo-kakogawa-wellness-park",
    title: "たんようウェルネスパーク（加古川ウェルネスパーク）",
    genre: "sports",
    category: "pool",
    disabled: "半額",
    assistant: null,
    conditions: "障害者手帳を支払い時に提示",
    eligibility: "anyone",
    evidence:
      "障害者手帳を持っていますが、割引などありますか？ 通常料金の半額でご利用いただけます。お支払い時に手帳を確認させていただきます。",
    sourceUrl: "https://www.kakogawawellness.jp/access/",
    checkedAt: "2026-12-10",
    match: {
      names: ["加古川ウェルネスパーク", "たんようウェルネスパーク"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.796497, lon: 134.837326 },
  },
  // ---- 西宮市 ----
  {
    id: "hyogo-nishinomiya-otani-museum",
    title: "西宮市大谷記念美術館",
    genre: "museum",
    category: "art_museum",
    disabled: "無料",
    assistant: "1名無料",
    conditions: "手帳等の提示。展覧会ごとに料金が決まる（展覧会の案内で確認）",
    eligibility: "anyone",
    evidence: "＊心身に障がいのある方及び介助者1名は無料（要手帳等呈示）",
    sourceUrl: "http://otanimuseum.jp/exhibition_261031.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["西宮市大谷記念美術館", "大谷記念美術館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.732407, lon: 135.324341 },
  },
  {
    id: "hyogo-nishinomiya-sogo-fukushi-center",
    title: "西宮市総合福祉センター 温水プール・トレーニング室",
    genre: "sports",
    category: "pool",
    disabled: "無料",
    assistant: "1名無料",
    conditions: "西宮市内在住・在勤・在学の障害等のある方が個人使用するとき",
    eligibility: "residents",
    evidence:
      "西宮市内在住・在勤・在学の障害等のある方及びその介護者1名が、 プール・トレーニング室を個人使用するとき（機能回復訓練室を使用する場合は除く）",
    sourceUrl:
      "https://www.nishi.or.jp/access/fukushishisetsu/fukushicenter/sogo-wc.html",
    checkedAt: "2026-12-10",
    match: { names: ["西宮市総合福祉センター"], brands: [], osmFilter: null },
    location: { lat: 34.733875, lon: 135.346222 },
  },
  {
    id: "hyogo-nishinomiya-chuo-taiikukan",
    title: "西宮市立中央体育館",
    genre: "sports",
    category: "gym",
    disabled: "無料",
    assistant: "1名無料（市内在住の介護者）",
    conditions: "西宮市内在住で手帳（原本）を提示。一般開放・個人使用時に限る",
    eligibility: "residents",
    evidence:
      "施設使用料の免除（一般開放時・個人使用時に限る） 本市住民で、身体障害者手帳、療育手帳若しくは精神障害者保健福祉手帳の交付を受けている方及びその方の介護者1名は、 各手帳（原本） を提示してください。",
    sourceUrl:
      "https://www.nishi.or.jp/bunka/shisetsuannai/sportshisetsu/popular.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["西宮市立中央体育館", "西宮市中央体育館", "中央体育館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.7486, lon: 135.344666 },
  },
  {
    id: "hyogo-nishinomiya-imazu-taiikukan",
    title: "西宮市立今津体育館",
    genre: "sports",
    category: "gym",
    disabled: "無料",
    assistant: "1名無料（市内在住の介護者）",
    conditions: "西宮市内在住で手帳（原本）を提示。一般開放・個人使用時に限る",
    eligibility: "residents",
    evidence:
      "施設使用料の免除（一般開放時・個人使用時に限る） 本市住民で、身体障害者手帳、療育手帳若しくは精神障害者保健福祉手帳の交付を受けている方及びその方の介護者1名は、 各手帳（原本） を提示してください。",
    sourceUrl:
      "https://www.nishi.or.jp/bunka/shisetsuannai/sportshisetsu/popular.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["西宮市立今津体育館", "西宮市今津体育館", "今津体育館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.720554, lon: 135.347137 },
  },
  {
    id: "hyogo-nishinomiya-naruo-taiikukan",
    title: "西宮市立鳴尾体育館",
    genre: "sports",
    category: "gym",
    disabled: "無料",
    assistant: "1名無料（市内在住の介護者）",
    conditions: "西宮市内在住で手帳（原本）を提示。一般開放・個人使用時に限る",
    eligibility: "residents",
    evidence:
      "施設使用料の免除（一般開放時・個人使用時に限る） 本市住民で、身体障害者手帳、療育手帳若しくは精神障害者保健福祉手帳の交付を受けている方及びその方の介護者1名は、 各手帳（原本） を提示してください。",
    sourceUrl:
      "https://www.nishi.or.jp/bunka/shisetsuannai/sportshisetsu/popular.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["西宮市立鳴尾体育館", "西宮市鳴尾体育館", "鳴尾体育館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.708897, lon: 135.370514 },
  },
  {
    id: "hyogo-nishinomiya-kobu-taiikukan",
    title: "西宮市立甲武体育館",
    genre: "sports",
    category: "gym",
    disabled: "無料",
    assistant: "1名無料（市内在住の介護者）",
    conditions: "西宮市内在住で手帳（原本）を提示。一般開放・個人使用時に限る",
    eligibility: "residents",
    evidence:
      "施設使用料の免除（一般開放時・個人使用時に限る） 本市住民で、身体障害者手帳、療育手帳若しくは精神障害者保健福祉手帳の交付を受けている方及びその方の介護者1名は、 各手帳（原本） を提示してください。",
    sourceUrl:
      "https://www.nishi.or.jp/bunka/shisetsuannai/sportshisetsu/popular.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["西宮市立甲武体育館", "西宮市甲武体育館", "甲武体育館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.765911, lon: 135.371094 },
  },
  {
    id: "hyogo-nishinomiya-kitashukugawa-taiikukan",
    title: "西宮市立北夙川体育館",
    genre: "sports",
    category: "gym",
    disabled: "無料",
    assistant: "1名無料（市内在住の介護者）",
    conditions: "西宮市内在住で手帳（原本）を提示。一般開放・個人使用時に限る",
    eligibility: "residents",
    evidence:
      "施設使用料の免除（一般開放時・個人使用時に限る） 本市住民で、身体障害者手帳、療育手帳若しくは精神障害者保健福祉手帳の交付を受けている方及びその方の介護者1名は、 各手帳（原本） を提示してください。",
    sourceUrl:
      "https://www.nishi.or.jp/bunka/shisetsuannai/sportshisetsu/popular.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["西宮市立北夙川体育館", "西宮市北夙川体育館", "北夙川体育館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.752213, lon: 135.32016 },
  },
  {
    id: "hyogo-nishinomiya-shioze-taiikukan",
    title: "西宮市立塩瀬体育館",
    genre: "sports",
    category: "gym",
    disabled: "無料",
    assistant: "1名無料（市内在住の介護者）",
    conditions: "西宮市内在住で手帳（原本）を提示。一般開放・個人使用時に限る",
    eligibility: "residents",
    evidence:
      "施設使用料の免除（一般開放時・個人使用時に限る） 本市住民で、身体障害者手帳、療育手帳若しくは精神障害者保健福祉手帳の交付を受けている方及びその方の介護者1名は、 各手帳（原本） を提示してください。",
    sourceUrl:
      "https://www.nishi.or.jp/bunka/shisetsuannai/sportshisetsu/popular.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["西宮市立塩瀬体育館", "西宮市塩瀬体育館", "塩瀬体育館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.833355, lon: 135.305374 },
  },
  {
    id: "hyogo-nishinomiya-ryutsuhigashi-taiikukan",
    title: "西宮市立流通東体育館",
    genre: "sports",
    category: "gym",
    disabled: "無料",
    assistant: "1名無料（市内在住の介護者）",
    conditions: "西宮市内在住で手帳（原本）を提示。一般開放・個人使用時に限る",
    eligibility: "residents",
    evidence:
      "施設使用料の免除（一般開放時・個人使用時に限る） 本市住民で、身体障害者手帳、療育手帳若しくは精神障害者保健福祉手帳の交付を受けている方及びその方の介護者1名は、 各手帳（原本） を提示してください。",
    sourceUrl:
      "https://www.nishi.or.jp/bunka/shisetsuannai/sportshisetsu/popular.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["西宮市立流通東体育館", "西宮市流通東体育館", "流通東体育館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.827797, lon: 135.235657 },
  },
  {
    id: "hyogo-nishinomiya-hamakoshien-taiikukan",
    title: "西宮市立浜甲子園体育館",
    genre: "sports",
    category: "gym",
    disabled: "無料",
    assistant: "1名無料（市内在住の介護者）",
    conditions: "西宮市内在住で手帳（原本）を提示。一般開放・個人使用時に限る",
    eligibility: "residents",
    evidence:
      "施設使用料の免除（一般開放時・個人使用時に限る） 本市住民で、身体障害者手帳、療育手帳若しくは精神障害者保健福祉手帳の交付を受けている方及びその方の介護者1名は、 各手帳（原本） を提示してください。",
    sourceUrl:
      "https://www.nishi.or.jp/bunka/shisetsuannai/sportshisetsu/popular.html",
    checkedAt: "2026-12-10",
    match: {
      names: [
        "西宮市立浜甲子園体育館",
        "西宮市浜甲子園体育館",
        "浜甲子園体育館",
      ],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.708809, lon: 135.362442 },
  },
  // ---- 三田市 ----
  {
    id: "hyogo-sanda-shiroyama-park-gym",
    title: "城山公園体育館（神姫バス城山公園）",
    genre: "sports",
    category: "gym",
    disabled: "無料",
    assistant: "1名無料",
    conditions:
      "身体障害者手帳・精神障害者保健福祉手帳・療育手帳。競技場・トレーニング室の個人使用に限る",
    eligibility: "anyone",
    evidence:
      "身体障害者手帳の交付を受けている者及びその者の介護者(1人に限る。) … 城山公園体育館競技場(個人使用に限る。) 城山公園体育館トレーニング室(個人使用に限る。) … 全額",
    sourceUrl: "https://www.city.sanda.lg.jp/kanko_bunka_sports/1/2/8571.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["城山公園体育館", "神姫バス城山公園", "三田市城山公園"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.897293, lon: 135.229095 },
  },
  {
    id: "hyogo-sanda-komagatani-park-gym",
    title: "駒ケ谷運動公園体育館（DOVER駒ケ谷運動公園）",
    genre: "sports",
    category: "gym",
    disabled: "無料",
    assistant: "1名無料",
    conditions:
      "身体障害者手帳・精神障害者保健福祉手帳・療育手帳。競技場・フィットネススタジオは個人使用に限る",
    eligibility: "anyone",
    evidence:
      "身体障害者手帳の交付を受けている者及びその者の介護者(1人に限る。) … 駒ケ谷運動公園体育館競技場(個人使用に限る。) 駒ケ谷運動公園体育館フィットネススタジオ(個人使用に限る。) 駒ケ谷運動公園体育館マシンジム 全額",
    sourceUrl: "https://www.city.sanda.lg.jp/kanko_bunka_sports/1/2/8565.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["駒ケ谷運動公園", "DOVER駒ケ谷運動公園", "駒ケ谷運動公園体育館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.910885, lon: 135.17897 },
  },
  // ---- 福知山市 ----
  {
    id: "kyoto-fukuchiyama-sato-taisei-museum",
    title: "福知山市佐藤太清記念美術館",
    genre: "museum",
    category: "art_museum",
    disabled: "半額",
    assistant: "1名半額",
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳またはミライロIDの提示",
    eligibility: "anyone",
    evidence:
      "福知山市佐藤大清記念美術館では、以下の場合に入館料が割引となります。（1）身体障害者手帳、療育手帳、精神障害者保健福祉手帳を所持している人、介護者（1名のみ） 半額",
    sourceUrl: "https://www.city.fukuchiyama.lg.jp/soshiki/7/2024.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["佐藤太清記念美術館", "福知山市佐藤太清記念美術館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 35.299377, lon: 135.123795 },
  },
  {
    id: "kyoto-fukuchiyama-oni-museum",
    title: "日本の鬼の交流博物館",
    genre: "museum",
    category: "museum",
    disabled: "半額",
    assistant: "1名半額",
    conditions: "身体障害者手帳・療育手帳・精神障害者保健福祉手帳の所持",
    eligibility: "anyone",
    evidence:
      "※身体障害者手帳、療育手帳、精神障害者保健福祉手帳を所持している方、およびその介護の方1名は入館料が半額となります。",
    sourceUrl: "https://www.city.fukuchiyama.lg.jp/onihaku/riyou/index.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["日本の鬼の交流博物館", "鬼の博物館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 35.450848, lon: 135.139984 },
  },
  {
    id: "kyoto-fukuchiyama-yakuno-kaseki-museum",
    title: "夜久野町化石・郷土資料館",
    genre: "museum",
    category: "museum",
    disabled: "半額",
    assistant: "1名半額",
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳またはミライロIDの提示",
    eligibility: "anyone",
    evidence:
      "※身体障害者手帳、療育手帳、精神障害者保健福祉手帳を所持している方、およびその介護の方1名は入館料が半額となります。",
    sourceUrl: "https://www.city.fukuchiyama.lg.jp/soshiki/7/1163.html",
    checkedAt: "2026-12-10",
    match: { names: ["夜久野町化石・郷土資料館"], brands: [], osmFilter: null },
    location: { lat: 35.346416, lon: 134.932892 },
  },
  // ---- 京丹後市 ----
  {
    id: "kyoto-kyotango-kodai-no-sato",
    title: "京丹後市立丹後古代の里資料館",
    genre: "museum",
    category: "museum",
    disabled: "半額",
    assistant: "1名半額",
    conditions: "受付で障害者手帳を提示",
    eligibility: "anyone",
    evidence:
      "障害者手帳をお持ちの方と、その介護者1名は半額（受付で手帳をご提示ください）。",
    sourceUrl: "https://www.city.kyotango.lg.jp/kodainosato/menu/2706.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["丹後古代の里資料館", "京丹後市立丹後古代の里資料館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 35.7378, lon: 135.110516 },
  },
  {
    id: "kyoto-kyotango-kyodo-shiryokan",
    title: "京丹後市立郷土資料館",
    genre: "museum",
    category: "museum",
    disabled: "半額",
    assistant: "1名半額",
    conditions: "受付で障害者手帳を提示",
    eligibility: "anyone",
    evidence:
      "障害者手帳をお持ちの方と、その介護者1名は半額 （受付で手帳をご提示ください） 。",
    sourceUrl: "https://www.city.kyotango.lg.jp/kyodoshiryokan/menu/2628.html",
    checkedAt: "2026-12-10",
    match: { names: ["京丹後市立郷土資料館"], brands: [], osmFilter: null },
    location: { lat: 35.640678, lon: 135.020447 },
  },
  // ---- 舞鶴市 ----
  {
    id: "kyoto-maizuru-akarenga-museum",
    title: "舞鶴市赤れんが博物館",
    genre: "museum",
    category: "museum",
    disabled: "半額",
    assistant: "1名無料（身体障害者手帳に「介護」の記載がある方の介護者）",
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳・戦傷病者手帳・被爆者健康手帳を受付で提示",
    eligibility: "anyone",
    evidence:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳・戦傷病者手帳・被爆者健康手帳をお持ちの方は、受付にご提示ください。入館料が半額になります。障害者（身体障害者手帳に「介護」と記載のある方）の介護者1 名は、入館料免除になります。",
    sourceUrl: "https://www.city.maizuru.kyoto.jp/kyouiku/0000013798.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["舞鶴市赤れんが博物館", "赤れんが博物館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 35.47974, lon: 135.392395 },
  },
  {
    id: "kyoto-maizuru-tanabejo-shiryokan",
    title: "田辺城資料館",
    genre: "museum",
    category: "castle",
    disabled: "半額",
    assistant: null,
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳・戦傷病者手帳・被爆者手帳を受付で提示",
    eligibility: "anyone",
    evidence:
      "※ 身体障害者手帳、療育手帳、精神障害者保健福祉手帳、戦傷病者手帳、 被爆者手帳をお持ちの方は、受付でご呈示ください。入館料が半額になります。",
    sourceUrl: "https://www.city.maizuru.kyoto.jp/kyouiku/0000005025.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["田辺城資料館", "舞鶴市田辺城資料館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 35.445656, lon: 135.330841 },
  },
  {
    id: "kyoto-maizuru-green-sports-center",
    title: "青葉山ろく公園 グリーンスポーツセンター",
    genre: "sports",
    category: "gym",
    disabled: "半額",
    assistant: null,
    conditions:
      "身体障害者手帳・精神障害者保健福祉手帳・戦傷病者手帳・療育手帳・被爆者健康手帳の所持者が個人利用する場合",
    eligibility: "anyone",
    evidence:
      "【障害者割引】 身体障害者手帳、精神障害者保健福祉手帳、戦傷病者手帳、療育手帳、被爆者健康手帳所持者が 1.個人利用する場合、半額",
    sourceUrl: "https://www.city.maizuru.kyoto.jp/kyouiku/0000002716.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["グリーンスポーツセンター", "青葉山ろく公園"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 35.501209, lon: 135.440689 },
  },
  // ---- 宮津市 ----
  {
    id: "kyoto-miyazu-nariaiji",
    title: "成相寺",
    genre: "worship",
    category: "temple",
    disabled: "無料",
    assistant: null,
    conditions: "障がい者は入山料無料",
    eligibility: "anyone",
    evidence:
      "■入山料 個人／大人５００円・中学生以下無料 … ※障がい者・社会福祉施設は無料",
    sourceUrl: "https://www.nariaiji.jp/infomation/index.php",
    checkedAt: "2026-12-10",
    match: { names: ["成相寺", "成相山成相寺"], brands: [], osmFilter: null },
    location: { lat: 35.596767, lon: 135.194458 },
  },
  {
    id: "kyoto-miyazu-mikamike",
    title: "重要文化財 旧三上家住宅",
    genre: "museum",
    category: "historic",
    disabled: "半額",
    assistant: null,
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳またはミライロIDを受付で提示",
    eligibility: "anyone",
    evidence:
      "「身体障害者手帳」、「療育手帳」、「精神障害者保健福祉手帳」を所持する方は上記料金が半額となります。受付でご提示ください（※障害者手帳スマホアプリ【ミライロID】の提示でも可）",
    sourceUrl: "https://www.city.miyazu.kyoto.jp/site/mikamike/17275.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["旧三上家住宅", "三上家住宅"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 35.537952, lon: 135.191269 },
  },
  // ---- 亀岡市 ----
  {
    id: "kyoto-kameoka-bunka-shiryokan",
    title: "亀岡市文化資料館",
    genre: "museum",
    category: "museum",
    disabled: "無料",
    assistant: "無料",
    conditions: "障がい者手帳の所持",
    eligibility: "anyone",
    evidence:
      "入館料 ：一般400円、中学生以下無料 団体割引（30名以上）・1割引 亀岡市文化資料館友の会会員、障がい者手帳をお持ちの方とその介護者の方は無料。",
    sourceUrl: "https://www.city.kameoka.kyoto.jp/soshiki/49/91096.html",
    checkedAt: "2026-12-10",
    match: { names: ["亀岡市文化資料館"], brands: [], osmFilter: null },
    location: { lat: 35.014034, lon: 135.585114 },
  },
  {
    id: "kyoto-kameoka-undo-koen",
    title: "亀岡運動公園",
    genre: "sports",
    category: "gym",
    disabled: "半額など",
    assistant: null,
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳。使用者・使用方法により減免の内容が変わる（亀岡運動公園体育館に確認）",
    eligibility: "anyone",
    evidence:
      "身体障害者手帳、療育手帳、精神障害者保健福祉手帳をお持ちの人は半額となるなど、使用者および使用方法により使用料金減免制度があります。",
    sourceUrl: "https://www.city.kameoka.kyoto.jp/soshiki/33/3781.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["亀岡運動公園", "亀岡運動公園体育館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 35.012819, lon: 135.549859 },
  },
  // ---- 赤穂市 ----
  {
    id: "hyogo-ako-rekishi-museum",
    title: "赤穂市立歴史博物館（塩と義士の館）",
    genre: "museum",
    category: "museum",
    disabled: "半額",
    assistant: "半額（身体1・2級、療育手帳、精神1級の方の介護者）",
    conditions: "障がい者手帳またはミライロIDの提示",
    eligibility: "anyone",
    evidence:
      "※障がい者手帳もしくは障がい者手帳アプリ「ミライロID」提示の方：半額 ※1級若しくは2級の身体障がい者、療育手帳、1級の精神障がい者保健福祉手帳の交付を受けている方の介護の方：半額",
    sourceUrl:
      "https://www.city.ako.lg.jp/edu/shougai/shisetsu/bunka/rekishi.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["赤穂市立歴史博物館", "塩と義士の館", "赤穂化成ミュージアム"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.747528, lon: 134.389175 },
  },
  {
    id: "hyogo-ako-minzoku-shiryokan",
    title: "赤穂市立民俗資料館",
    genre: "museum",
    category: "museum",
    disabled: "半額",
    assistant: "半額（身体1・2級、療育手帳、精神1級の方の介護者）",
    conditions: "障がい者手帳またはミライロIDの提示",
    eligibility: "anyone",
    evidence:
      "※障がい者手帳もしくは障がい者手帳アプリ「ミライロID」提示の方：半額 ※1級若しくは2級の身体障がい者、療育手帳、1級の精神障がい者保健福祉手帳の交付を受けている方の介護の方：半額",
    sourceUrl:
      "https://www.city.ako.lg.jp/edu/shougai/shisetsu/bunka/minzoku.html",
    checkedAt: "2026-12-10",
    match: { names: ["赤穂市立民俗資料館"], brands: [], osmFilter: null },
    location: { lat: 34.749641, lon: 134.382065 },
  },
  {
    id: "hyogo-ako-tabuchi-kinenkan",
    title: "赤穂市立美術工芸館 田淵記念館",
    genre: "museum",
    category: "art_museum",
    disabled: "半額",
    assistant: "半額（身体1・2級、療育手帳、精神1級の方の介護者）",
    conditions: "障がい者手帳またはミライロIDの提示",
    eligibility: "anyone",
    evidence:
      "※障がい者手帳もしくは障がい者手帳アプリ「ミライロID」提示の方：半額 ※1級若しくは2級の身体障がい者、療育手帳、1級の精神障がい者保健福祉手帳の交付を受けている方の介護の方：半額",
    sourceUrl:
      "https://www.city.ako.lg.jp/edu/shougai/shisetsu/bunka/tabuchikinenkan.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["田淵記念館", "赤穂市立美術工芸館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.73061, lon: 134.406769 },
  },
  {
    id: "hyogo-ako-kaiyo-kagakukan",
    title: "赤穂市立海洋科学館・塩の国",
    genre: "museum",
    category: "science",
    disabled: "半額",
    assistant: "半額（身体1・2級、療育手帳、精神1級の方の介護者）",
    conditions: "障がい者手帳またはミライロIDの提示",
    eligibility: "anyone",
    evidence:
      "※障がい者手帳もしくは障がい者手帳アプリ「ミライロID」提示の方：半額 ※1級若しくは2級の身体障がい者、療育手帳、1級の精神障がい者保健福祉手帳の交付を受けている方の介護の方：半額",
    sourceUrl:
      "https://www.city.ako.lg.jp/edu/shougai/shisetsu/bunka/shionokuni.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["赤穂市立海洋科学館", "赤穂の天塩海洋科学館", "塩の国"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.734196, lon: 134.398117 },
  },
  // ---- 宇治市 ----
  {
    id: "kyoto-uji-botanical-park",
    title: "宇治市植物公園",
    genre: "garden",
    category: "botanical",
    disabled: "市内居住者は無料 / 市外居住者は大人300円・小人150円",
    assistant: "本人と同じ扱い",
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳・戦傷病者手帳・被爆者健康手帳・特定疾患医療受給者証",
    eligibility: "anyone",
    evidence:
      "市外居住の障害者手帳等をお持ちの方および介護者 … 大人 600円 300円 小人 300円 150円 … 入園無料の方 市内居住の障害者手帳等をお持ちの方および介護者",
    sourceUrl: "https://www.city.uji.kyoto.jp/soshiki/36/4942.html",
    checkedAt: "2026-12-10",
    match: { names: ["宇治市植物公園"], brands: [], osmFilter: null },
    location: { lat: 34.871395, lon: 135.795395 },
  },
  // ---- 淡路市 ----
  {
    id: "hyogo-awaji-hokudan-rekishi-minzoku",
    title: "淡路市北淡歴史民俗資料館",
    genre: "museum",
    category: "museum",
    disabled: "大人150円 / 小人80円",
    assistant: "本人と同額",
    conditions: "身体障害者手帳・療育手帳・精神障害者保健福祉手帳",
    eligibility: "anyone",
    evidence:
      "入館料 【個人】大人：310円・小人150円 【団体】大人：250円・小人120円 【障害者手帳をお持ちの方及びその介護者】大人：150円・小人80円",
    sourceUrl: "https://www.city.awaji.lg.jp/soshiki/shakai/2005030092.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["北淡歴史民俗資料館", "淡路市北淡歴史民俗資料館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.533421, lon: 134.91461 },
  },
  // ---- 南あわじ市 ----
  {
    id: "hyogo-minamiawaji-sanyukan",
    title: "南あわじクア施設 さんゆー館",
    genre: "sports",
    category: "bath",
    disabled: "温浴600円（大人750円）",
    assistant: null,
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳のいずれかを保有",
    eligibility: "anyone",
    evidence:
      "※障がい者とは、身体障害者手帳、療育手帳、精神障害者保健福祉手帳のいずれかを保有している者とする。（温浴 当日券 新料金：大人750円、障がい者600円）",
    sourceUrl:
      "https://www.city.minamiawaji.hyogo.jp/soshiki/kenkou/sanyukan.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["さんゆー館", "さんゆ～館", "南あわじクア施設さんゆー館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.279305, lon: 134.788193 },
  },
  {
    id: "hyogo-minamiawaji-yutorikku",
    title: "ゆとりっく クアハウス",
    genre: "sports",
    category: "bath",
    disabled: "温浴450円（大人750円）",
    assistant: null,
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳のいずれかを保有",
    eligibility: "anyone",
    evidence:
      "※障がい者とは、身体障害者手帳、療育手帳、精神障害者保健福祉手帳のいずれかを保有している者とする。（当日券 温浴 新料金：大人750円、障がい者450円）",
    sourceUrl:
      "https://www.city.minamiawaji.hyogo.jp/soshiki/shoukou/yutorikku.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["ゆとりっく", "うずしお温泉 ゆとりっく"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.3243, lon: 134.734777 },
  },
  {
    id: "hyogo-minamiawaji-gyokuseikan",
    title: "南あわじ市滝川記念美術館 玉青館",
    genre: "museum",
    category: "art_museum",
    disabled: "無料",
    assistant: null,
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳を提示（スマホ手帳可）。特別展は別料金のことがある",
    eligibility: "anyone",
    evidence:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳をご提示下さい。（無料、スマホ手帳可）",
    sourceUrl:
      "https://www.city.minamiawaji.hyogo.jp/soshiki/gyokuseikan/main.html",
    checkedAt: "2026-12-10",
    match: { names: ["玉青館", "滝川記念美術館"], brands: [], osmFilter: null },
    location: { lat: 34.316544, lon: 134.735275 },
  },
  // ---- 三木市 ----
  {
    id: "hyogo-miki-horimitsu-museum",
    title: "堀光美術館",
    genre: "museum",
    category: "art_museum",
    disabled: "250円（特別企画展の例。一般500円）",
    assistant: "1名 250円",
    conditions: "身体障害者手帳等各種手帳の所持。料金は展覧会ごと",
    eligibility: "anyone",
    evidence:
      "・身体障害者手帳等各種手帳をお持ちの方及びその介護者1名まで250円",
    sourceUrl:
      "https://www.city.miki.lg.jp/site/horimitsubijyutsukan/62441.html",
    checkedAt: "2026-12-10",
    match: { names: ["堀光美術館"], brands: [], osmFilter: null },
    location: { lat: 34.799206, lon: 134.987183 },
  },
  // ---- 宍粟市 ----
  {
    id: "hyogo-shiso-rekishi-shiryokan",
    title: "宍粟市歴史資料館",
    genre: "museum",
    category: "museum",
    disabled: "150円",
    assistant: "150円",
    conditions: "身体障害者手帳・精神障害者保健福祉手帳・療育手帳の所持",
    eligibility: "anyone",
    evidence:
      "身体障害者手帳、精神障害者保健福祉手帳、療育手帳の所持者とその介護者の入館料は1人150円",
    sourceUrl:
      "https://www.city.shiso.lg.jp/soshiki/kyoikuiinkai/rekishishiryokan/shisetu/shm_info.html",
    checkedAt: "2026-12-10",
    match: { names: ["宍粟市歴史資料館"], brands: [], osmFilter: null },
    location: { lat: 35.18438, lon: 134.628485 },
  },
  // ---- 丹波市 ----
  {
    id: "hyogo-tamba-ueno-museum",
    title: "丹波市立植野記念美術館",
    genre: "museum",
    category: "art_museum",
    disabled: "半額",
    assistant: "1名半額",
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳または障害者手帳アプリの提示。料金は展覧会ごと",
    eligibility: "anyone",
    evidence:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳または障害者手帳アプリのご提示でご本人を含む2名まで観覧料半額（10円未満切り捨て）",
    sourceUrl:
      "https://www.city.tamba.lg.jp/soshiki/shakaikyoikubunkazaika/gyomuannai/5/1/museumevent/13914.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["植野記念美術館", "丹波市立植野記念美術館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 35.174488, lon: 135.03746 },
  },
  {
    id: "hyogo-tamba-kasuga-rekishi-minzoku",
    title: "春日歴史民俗資料館",
    genre: "museum",
    category: "museum",
    disabled: "半額",
    assistant: "1名半額",
    conditions: "身体障害者手帳・療育手帳・精神障害者保健福祉手帳の提示",
    eligibility: "anyone",
    evidence:
      "身体障害者手帳、療育手帳又は精神障害者保健福祉手帳の提示で、本人および同行する介護者1人は半額。（10円未満切り捨て）",
    sourceUrl: "https://www.city.tamba.lg.jp/kanko_bunka/rekishi/13301.html",
    checkedAt: "2026-12-10",
    match: { names: ["春日歴史民俗資料館"], brands: [], osmFilter: null },
    location: { lat: 35.168491, lon: 135.102219 },
  },
  // ---- 京丹波町 ----
  {
    id: "kyoto-kyotamba-shizuki-shonyudo",
    title: "質志鐘乳洞公園",
    genre: "leisure",
    category: "nature",
    disabled: "半額",
    assistant: null,
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳・戦傷病者手帳・被爆者健康手帳を受付で提示",
    eligibility: "anyone",
    evidence:
      "身体障害者手帳、療育手帳、精神障害者保健福祉手帳、戦傷病者手帳、被爆者健康手帳をお持ちの方は受付でご提示ください。入園料が半額になります。",
    sourceUrl:
      "https://www.town.kyotamba.kyoto.jp/kanko_bunka_sports/3846.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["質志鐘乳洞", "質志鐘乳洞公園"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 35.237378, lon: 135.320058 },
  },
  // ---- 与謝野町 ----
  {
    id: "kyoto-yosano-kurhaus-iwataki",
    title: "クアハウス岩滝",
    genre: "sports",
    category: "pool",
    disabled: "880円（大人1,100円）",
    assistant: null,
    conditions: "障害者手帳などの証明を提示（プール・バーデゾーン・健康浴場）",
    eligibility: "anyone",
    evidence:
      "大人（中学生以上） 1,100円 満70歳以上の方 障害者手帳などをお持ちの方 … 各種証明ができるものをお持ちください 880円",
    sourceUrl:
      "https://www.town.yosano.lg.jp/facility-info/leisure-sightseeing-hotel/leisure-facilities/entry_391/",
    checkedAt: "2026-12-10",
    match: { names: ["クアハウス岩滝"], brands: [], osmFilter: null },
    location: { lat: 35.570751, lon: 135.165894 },
  },
  {
    id: "kyoto-yosano-kozan-bunko",
    title: "与謝野町立江山文庫",
    genre: "museum",
    category: "museum",
    disabled: "半額",
    assistant: "半額",
    conditions: "身体障害者手帳・療育手帳・精神保健福祉手帳を窓口で提示",
    eligibility: "anyone",
    evidence:
      "※身体障害者手帳、療育手帳又は精神保健福祉手帳の交付を受けている方、及びその介護者の方は窓口で手帳をご提示いただくと個人入館料が半額",
    sourceUrl:
      "https://www.town.yosano.lg.jp/facility-info/social-educational-facilities/social-educational-facilities2/411/",
    checkedAt: "2026-12-10",
    match: {
      names: ["江山文庫", "与謝野町立江山文庫"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 35.481203, lon: 135.103967 },
  },
  // ---- 城陽市 ----
  {
    id: "kyoto-joyo-sogo-undo-koen",
    title: "城陽市総合運動公園（市民体育館など）",
    genre: "sports",
    category: "gym",
    disabled: "半額",
    assistant: "半額",
    conditions: "身体障害者手帳・療育手帳・精神障害者保健福祉手帳の所有",
    eligibility: "anyone",
    evidence:
      "身体障害者手帳、療育手帳、精神障害保健福祉手帳を所有する方とその介護者が利用する場合、施設使用料を5割減免します。",
    sourceUrl: "https://www.city.joyo.kyoto.jp/0000001159.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["城陽市総合運動公園", "城陽市民体育館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.861382, lon: 135.796814 },
  },
];
