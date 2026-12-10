/** 大阪府（大阪市・堺市・豊中市・吹田市・茨木市以外）の追加分: 府営公園・市町の文化施設・スポーツ施設（各施設・自治体・指定管理者の公式ページで確かめたもの） */
export const KANSAI_OSAKA_EXTRA_RULES: unknown[] = [
  // ---- 岸和田市 ----
  {
    id: "osakafu-kishiwada-castle",
    title: "岸和田城",
    genre: "museum",
    category: "castle",
    disabled: "無料",
    assistant: "介護者1名無料（受給者証で2名介護の決定があれば2名）",
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳の提示。ミライロIDも可",
    eligibility: "anyone",
    evidence:
      "次のいずれかに該当する方は入場料が免除されます。……免除を受けるには、手帳の提示が必要です。岸和田城に入場する際は、上記手帳をご持参ください。（下記に記載のミライロIDの提示でも免除を受けられます。）",
    sourceUrl: "https://www.city.kishiwada.lg.jp/page/36-kishiwadajyo.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["岸和田城", "岸和田城天守閣"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.458927, lon: 135.370575 },
  },
  {
    id: "osakafu-kishiwada-tonboike-park-parking",
    title: "蜻蛉池公園 駐車場",
    genre: "garden",
    category: "park",
    disabled: "駐車料金無料",
    assistant: null,
    conditions:
      "身体障害者手帳・精神障害者保健福祉手帳・療育手帳などの提示（出口精算機横のオートフォン、または管理事務所・スポーツハウスの受付で）",
    eligibility: "anyone",
    evidence:
      "障がい者手帳等の交付を受けていますが、駐車場料金の割引はありますか? 各種手帳をお持ちの方は、駐車料金の免除が受けられます。",
    sourceUrl: "https://tonboike-osakap.com/faq/",
    checkedAt: "2026-12-10",
    match: {
      names: ["蜻蛉池公園", "蜻蛉池公園駐車場", "蜻蛉池公園第1駐車場"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.432213, lon: 135.424072 },
  },
  // ---- 貝塚市 ----
  {
    id: "osakafu-kaizuka-nishikinohama-park-parking",
    title: "二色の浜公園 駐車場",
    genre: "garden",
    category: "park",
    disabled: "駐車料金無料",
    assistant: null,
    conditions:
      "障害者手帳・療育手帳など、またはミライロIDを出口ゲートのインターホンで提示",
    eligibility: "anyone",
    evidence:
      "手帳／ミライロＩＤをお持ちの方へ（障害者手帳・療育手帳など） 駐車料金の免除手続きは、出口ゲートで行います。",
    sourceUrl: "https://nishikinohama-park.com/download/access/mirairo.pdf",
    checkedAt: "2026-12-10",
    match: {
      names: ["二色の浜公園", "二色の浜公園駐車場", "府営二色の浜公園"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.435703, lon: 135.335373 },
  },
  // ---- 泉佐野市 ----
  {
    id: "osakafu-izumisano-rinku-park-parking",
    title: "りんくう公園 駐車場",
    genre: "garden",
    category: "park",
    disabled: "駐車料金無料",
    assistant: null,
    conditions:
      "身体障害者手帳・精神障害者保健福祉手帳・療育手帳・被爆者健康手帳・特定医療費（指定難病）受給者証などの提示（ミライロID可）。出庫時に係員へ",
    eligibility: "anyone",
    evidence:
      "下記の手帳交付を受けた方が乗車している場合、その手帳（もしくはミライロID）をご提示いただくことで、駐車場の利用料金を全額免除（無料）とさせていただいております。",
    sourceUrl: "https://www.osaka-park.or.jp/inquiry/qa.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["りんくう公園", "りんくう公園駐車場"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.41449, lon: 135.295395 },
  },
  // ---- 高石市 ----
  {
    id: "osakafu-takaishi-rinkai-sports-center",
    title: "大阪府立臨海スポーツセンター",
    genre: "sports",
    category: "gym",
    disabled: "個人利用は無料（全額免除）、駐車場も無料",
    assistant: "介護者1名無料",
    conditions:
      "利用当日に窓口で障がい者手帳を提示（事前の書類提出は不要）。障がい者団体の利用は半額（要事前申請）",
    eligibility: "anyone",
    evidence:
      "障がい者及びその介護者（1名）……個人利用は全額免除されます。／駐車場料金については、……臨海スポーツセンターは「手帳の提示で駐車場料金の全額免除」となります。",
    sourceUrl: "https://www.pref.osaka.lg.jp/faq/o180070/faq_001409.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["大阪府立臨海スポーツセンター", "臨海スポーツセンター"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.528779, lon: 135.429095 },
  },
  // ---- 熊取町 ----
  {
    id: "osakafu-kumatori-himawari-dome",
    title: "熊取町立総合体育館 すまいるズ ひまわりドーム",
    genre: "sports",
    category: "pool",
    disabled:
      "室内プール300円（一般600円）、アリーナ個人利用200円（一般400円）など一般の半額程度",
    assistant: "プールは介助者1名無料",
    conditions:
      "障がい者区分の料金。町外利用者は割増料金（障がい者のプール360円）",
    eligibility: "anyone",
    evidence:
      "メインアリーナ・サブアリーナの利用料 一般（16歳以上） 高齢者（65歳以上） 障がい者 小・中学生 400円 (480円) 200円 (240円) 200円 (240円)……介助が必要な方がプールを利用する場合、利用者1名につき介助者1名が無料となります。",
    sourceUrl:
      "https://www.town.kumatori.lg.jp/bunka_sports/shisetsu/taiikukan/annai/5751.html",
    checkedAt: "2026-12-10",
    match: {
      names: [
        "ひまわりドーム",
        "すまいるズ ひまわりドーム",
        "熊取町立総合体育館",
      ],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.390186, lon: 135.371964 },
  },
  // ---- 和泉市 ----
  {
    id: "osakafu-izumi-sansan-pool",
    title: "和泉市温水プール「サン燦プール」",
    genre: "sports",
    category: "pool",
    disabled: "無料（全額減免）",
    assistant: "介添者1名無料",
    conditions:
      "和泉市・泉大津市・高石市に住所がある人。施設窓口で障がい者手帳（ミライロID可）と住所を証明できるものを提示して申請",
    eligibility: "residents",
    evidence:
      "全額減免 和泉市、泉大津市または高石市に住所を有する障がい者及びその介添者（1名）が利用するとき。",
    sourceUrl:
      "https://www.city.osaka-izumi.lg.jp/kankobunkasports/sports/sposisetu/13379.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["サン燦プール", "和泉市温水プール"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.512035, lon: 135.450333 },
  },
  {
    id: "osakafu-izumi-shimin-gym",
    title: "和泉市立市民体育館",
    genre: "sports",
    category: "gym",
    disabled: "無料（全額減免。トレーニング室の個人使用など）",
    assistant: null,
    conditions:
      "市内在住・在勤・在学の障がい者。施設窓口で障がい者手帳（ミライロID可）と在住などを証明できるものを提示して申請",
    eligibility: "residents",
    evidence:
      "全額減免 市内在住、在勤又は在学の障がい者が利用するとき及び市内在住、在勤又は在学の障がい者が半数以上を占める団体で利用するとき。",
    sourceUrl:
      "https://www.city.osaka-izumi.lg.jp/kankobunkasports/sports/sposisetu/1378954332589.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["和泉市立市民体育館", "和泉市民体育館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.48011, lon: 135.428146 },
  },
  {
    id: "osakafu-izumi-community-gym",
    title: "和泉市立コミュニティ体育館",
    genre: "sports",
    category: "gym",
    disabled: "無料（全額減免。トレーニング室の個人使用など）",
    assistant: null,
    conditions:
      "市内在住・在勤・在学の障がい者。施設窓口で障がい者手帳（ミライロID可）と在住などを証明できるものを提示して申請",
    eligibility: "residents",
    evidence:
      "全額減免 市内在住、在勤又は在学の障がい者が利用するとき及び市内在住、在勤又は在学の障がい者が半数以上を占める団体で利用するとき。",
    sourceUrl:
      "https://www.city.osaka-izumi.lg.jp/kankobunkasports/sports/sposisetu/1378954369343.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["和泉市立コミュニティ体育館", "和泉市コミュニティ体育館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.460976, lon: 135.481934 },
  },
  // ---- 阪南市・岬町 ----
  {
    id: "osakafu-misaki-totto-park-kojima",
    title: "岬町海釣り公園 とっとパーク小島",
    genre: "leisure",
    category: "nature",
    disabled: "40%割引（大人終日900円、一般1,500円）",
    assistant: "付き添いの介護者は入園無料（釣りをする場合は釣り料金が必要）",
    conditions: "身体障害者手帳・療育手帳・精神障害者保健福祉手帳の提示",
    eligibility: "anyone",
    evidence:
      "◆障がい者の方は利用料金が上記の40%割引となりますが、必ず障がい者手帳(身体障害者手帳、療育手帳、精神障害者保健福祉手帳の３種有効)を提示してください。◆介護者が介護のために付き添われる場合は無料で入園をして頂けますが、介護者は釣りは出来ません。",
    sourceUrl: "http://minnaga.com/totopark/ryokin.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["とっとパーク小島", "岬町海釣り公園"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.313107, lon: 135.100357 },
  },
  {
    id: "osakafu-sennan-satoumi-park",
    title: "せんなん里海公園（駐車場・スポーツ施設）",
    genre: "garden",
    category: "park",
    disabled: "駐車料金・スポーツ施設利用料金とも無料",
    assistant: null,
    conditions:
      "身体障害者手帳・精神障害者保健福祉手帳・療育手帳・被爆者健康手帳・特定医療費（指定難病）受給者証などの提示（ミライロID可）。駐車場は入庫時に係員へ。団体利用のスポーツ施設は要問い合わせ",
    eligibility: "anyone",
    evidence:
      "寝屋川公園・大泉緑地・浜寺公園・せんなん里海公園のスポーツ施設と……ご利用料金を免除（無料）とさせていただいております。／駐車場の利用料金を全額免除（無料）とさせていただいております。",
    sourceUrl: "https://www.osaka-park.or.jp/inquiry/qa.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["せんなん里海公園", "せんなん里海公園駐車場"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.338706, lon: 135.197528 },
  },
  // ---- 枚方市 ----
  {
    id: "osakafu-hirakata-yamadaike-park-parking",
    title: "山田池公園 駐車場",
    genre: "garden",
    category: "park",
    disabled: "駐車料金無料",
    assistant: null,
    conditions:
      "身体障害者手帳・精神障害者保健福祉手帳・療育手帳・被爆者健康手帳・特定医療費（指定難病）受給者証などの提示（ミライロID可）。出庫時に係員へ",
    eligibility: "anyone",
    evidence:
      "下記の手帳交付を受けた方が乗車している場合、その手帳（もしくはミライロID）をご提示いただくことで、駐車場の利用料金を全額免除（無料）とさせていただいております。",
    sourceUrl: "https://www.osaka-park.or.jp/inquiry/qa.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["山田池公園", "山田池公園駐車場"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.824505, lon: 135.689835 },
  },
  {
    id: "osakafu-hirakata-city-hall-parking",
    title: "枚方市役所駐車場",
    genre: "other",
    disabled: "所用に要した時間の全時間無料",
    assistant: null,
    conditions:
      "市役所に所用で来庁。窓口で身体障害者手帳・療育手帳・精神障害者保健福祉手帳またはミライロIDを提示",
    eligibility: "anyone",
    evidence:
      "身体障害者手帳、療育手帳および精神障害者保健福祉手帳をお持ちの方 所用に要した時間の全時間無料",
    sourceUrl: "https://www.city.hirakata.osaka.jp/0000008542.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["枚方市役所駐車場", "枚方市役所"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.814358, lon: 135.650635 },
  },
  // ---- 寝屋川市 ----
  {
    id: "osakafu-neyagawa-park",
    title: "寝屋川公園（駐車場・スポーツ施設）",
    genre: "garden",
    category: "park",
    disabled: "駐車料金・スポーツ施設利用料金とも無料",
    assistant: null,
    conditions:
      "身体障害者手帳・精神障害者保健福祉手帳・療育手帳・被爆者健康手帳・特定医療費（指定難病）受給者証などの提示（ミライロID可）。駐車場は出庫時に係員へ。団体利用のスポーツ施設は要問い合わせ",
    eligibility: "anyone",
    evidence:
      "寝屋川公園・大泉緑地・浜寺公園・せんなん里海公園のスポーツ施設と……ご利用料金を免除（無料）とさせていただいております。／駐車場の利用料金を全額免除（無料）とさせていただいております。",
    sourceUrl: "https://www.osaka-park.or.jp/inquiry/qa.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["寝屋川公園", "府営寝屋川公園", "寝屋川公園駐車場"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.760391, lon: 135.652222 },
  },
  // ---- 交野市 ----
  {
    id: "osakafu-katano-ikiiki-land",
    title: "いきいきランド交野（プール・トレーニングルーム）",
    genre: "sports",
    category: "pool",
    disabled:
      "プール200円（一般600円）、18歳未満は無料。トレーニングルーム300円（一般700円）",
    assistant: "プールは介助者1名も200円",
    conditions:
      "障がい者手帳の提示（トレーニングルームの特別料金は16歳以上の身体障がい者）。ミライロID可",
    eligibility: "anyone",
    evidence:
      "特別B料金 小・中学生・障がい手帳をお持ちの方（18歳以上）（介助者1名は特別Bの料金） 200円……※障がい手帳をお持ちの方（18歳未満）は無料です。",
    sourceUrl: "https://shisetsu.mizuno.jp/m-7205/guide",
    checkedAt: "2026-12-10",
    match: {
      names: ["いきいきランド交野", "交野市立総合体育施設"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.784286, lon: 135.688141 },
  },
  {
    id: "osakafu-katano-hoshida-enchi",
    title: "大阪府民の森 ほしだ園地（駐車場・クライミングウォール）",
    genre: "leisure",
    category: "nature",
    disabled: "駐車場・クライミングウォールの利用料が無料",
    assistant: "介護者も対象",
    conditions:
      "身体障害者手帳・精神障害者保健福祉手帳・療育手帳・特定医療費（指定難病）受給者証・小児慢性特定疾病医療受給者証・被爆者健康手帳の所持者",
    eligibility: "anyone",
    evidence:
      "以下に該当する方及びその介護者の方が対象施設等を利用する場合は料金が減免されます。……対象：駐車場、クライミングウォールが全額免除となります。",
    sourceUrl: "https://o-wonderforest.com/hoshida/info.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["ほしだ園地", "ほしだの森", "大阪府民の森ほしだ園地"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.75411, lon: 135.685835 },
  },
  {
    id: "osakafu-katano-kurondo-enchi",
    title: "大阪府民の森 くろんど園地（バーベキュー施設）",
    genre: "leisure",
    category: "nature",
    disabled: "バーベキューロストル・かまどの利用料が半額",
    assistant: "介護者も対象",
    conditions:
      "身体障害者手帳・精神障害者保健福祉手帳・療育手帳・特定医療費（指定難病）受給者証・小児慢性特定疾病医療受給者証・被爆者健康手帳の所持者",
    eligibility: "anyone",
    evidence:
      "以下に該当する方及びその介護者の方が対象施設等を利用する場合は料金が減免されます。……対象：バーベキューロストル、かまどが半額免除となります。",
    sourceUrl: "https://o-wonderforest.com/kurondo/info.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["くろんど園地", "府民の森くろんど園地", "くろんどの森"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.760674, lon: 135.704636 },
  },
  // ---- 大東市 ----
  {
    id: "osakafu-daito-fukakita-ryokuchi-parking",
    title: "深北緑地 駐車場",
    genre: "garden",
    category: "park",
    disabled: "駐車料金無料",
    assistant: null,
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳・特定医療費（指定難病）受給者証などの提示（ミライロID可）",
    eligibility: "anyone",
    evidence:
      "大阪府営公園有料施設等における使用料の減免……なお、プール、交通遊園、都市緑化植物園、昆虫館、駐車場については、手帳やミライロIDを提示することにより、全額免除されます。",
    sourceUrl: "https://www.pref.osaka.lg.jp/documents/23362/tebiki10.pdf",
    checkedAt: "2026-12-10",
    match: {
      names: ["深北緑地", "深北緑地駐車場", "府営深北緑地"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.727352, lon: 135.628754 },
  },
  // ---- 守口市 ----
  {
    id: "osakafu-moriguchi-kyu-nakanishike",
    title: "もりぐち歴史館「旧中西家住宅」",
    genre: "museum",
    category: "historic",
    disabled: "無料",
    assistant: "介護者1名無料",
    conditions:
      "守口市内に在住・在職・在学する人。身体障害者手帳・療育手帳・精神障害者保健福祉手帳等の提示",
    eligibility: "residents",
    evidence:
      "次の人は、入館料が免除となります 守口市内に在住・在職・在学する障がい者およびその介護者1人",
    sourceUrl:
      "https://www.city.moriguchi.osaka.jp/kakukanoannai/shiminseikatsubu/shogaigakushuka/moriguchirekisikankyuunakanisikejyutaku/411.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["旧中西家住宅", "もりぐち歴史館", "もりぐち歴史館 旧中西家住宅"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.75285, lon: 135.598373 },
  },
  // ---- 四條畷市 ----
  {
    id: "osakafu-shijonawate-sun-arena25",
    title: "四條畷市立市民総合体育館（サン・アリーナ25）",
    genre: "sports",
    category: "gym",
    disabled: "個人使用100円（市内在住の一般200円）",
    assistant: null,
    conditions: "市内在住・在勤・在学の障害者。個人使用（受付から2時間）",
    eligibility: "residents",
    evidence:
      "市内在住、在勤、在学の人 200円 市内の義務教育終了前、60歳以上、障害者の人 100円 市外在住の人 400円",
    sourceUrl: "https://www.city.shijonawate.lg.jp/page/39-1968.html",
    checkedAt: "2026-12-10",
    match: {
      names: [
        "サン・アリーナ25",
        "四條畷市立市民総合体育館",
        "四條畷市民総合体育館",
      ],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.740376, lon: 135.634354 },
  },
  // ---- 高槻市 ----
  {
    id: "osakafu-takatsuki-shimin-pool",
    title: "高槻市民プール",
    genre: "sports",
    category: "pool",
    disabled: "半額（一般260円、中学生以下130円）",
    assistant: null,
    conditions:
      "障がい者手帳・療育手帳・精神障がい者保健福祉手帳を窓口で提示。ミライロID可",
    eligibility: "anyone",
    evidence: "一般 520円（障がい児および障がい者260円）",
    sourceUrl: "https://www.city.takatsuki.osaka.jp/soshiki/61/4498.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["高槻市民プール", "高槻市立市民プール"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.820976, lon: 135.607742 },
  },
  {
    id: "osakafu-takatsuki-banta-pool",
    title: "番田温水プール「バンプー」",
    genre: "sports",
    category: "pool",
    disabled: "半額（一般260円、小中学生130円）",
    assistant: null,
    conditions: "障がい者手帳等の提示。ミライロID可",
    eligibility: "anyone",
    evidence:
      "一般 520円 （障がい者260円） 小学生・中学生 260円 （障がい児及び障がい者130円）",
    sourceUrl: "https://www.city.takatsuki.osaka.jp/soshiki/55/4002.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["番田温水プール", "バンプー", "番田熱利用センター"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.818748, lon: 135.620071 },
  },
  {
    id: "osakafu-takatsuki-sogo-sports-center-parking",
    title: "高槻市立総合スポーツセンター 駐車場",
    genre: "sports",
    disabled: "駐車料金の有料分が半額",
    assistant: null,
    conditions:
      "市内在住の手帳所持者が運転または同乗。駐車場の電話でカメラに手帳を提示（ミライロID可）",
    eligibility: "residents",
    evidence:
      "高槻市立スポーツ施設駐車場において、市内在住の障がい者手帳・療育手帳・精神障がい者福祉手帳の交付を受けた方が運転または同乗している車両について、手帳を提示することで、有料分の5割が減免されます。",
    sourceUrl: "https://www.city.takatsuki.osaka.jp/soshiki/61/4484.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["高槻市立総合スポーツセンター", "高槻市総合スポーツセンター"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.824482, lon: 135.609039 },
  },
  {
    id: "osakafu-takatsuki-hagitani-park-parking",
    title: "萩谷総合公園 駐車場",
    genre: "sports",
    disabled: "駐車料金の有料分が半額",
    assistant: null,
    conditions:
      "市内在住の手帳所持者が運転または同乗。駐車場の電話でカメラに手帳を提示（ミライロID可）",
    eligibility: "residents",
    evidence:
      "高槻市立スポーツ施設駐車場において、市内在住の障がい者手帳・療育手帳・精神障がい者福祉手帳の交付を受けた方が運転または同乗している車両について、手帳を提示することで、有料分の5割が減免されます。",
    sourceUrl: "https://www.city.takatsuki.osaka.jp/soshiki/61/4484.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["萩谷総合公園", "萩谷総合公園駐車場"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.884243, lon: 135.575333 },
  },
  {
    id: "osakafu-takatsuki-kosobe-bosai-park-parking",
    title: "古曽部防災公園 駐車場",
    genre: "sports",
    disabled: "駐車料金の有料分が半額",
    assistant: null,
    conditions:
      "市内在住の手帳所持者が運転または同乗。駐車場の電話でカメラに手帳を提示（ミライロID可）",
    eligibility: "residents",
    evidence:
      "高槻市立スポーツ施設駐車場において、市内在住の障がい者手帳・療育手帳・精神障がい者福祉手帳の交付を受けた方が運転または同乗している車両について、手帳を提示することで、有料分の5割が減免されます。",
    sourceUrl: "https://www.city.takatsuki.osaka.jp/soshiki/61/4484.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["古曽部防災公園", "古曽部防災公園駐車場"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.862854, lon: 135.620316 },
  },
  // ---- 八尾市 ----
  {
    id: "osakafu-yao-rekimin",
    title: "八尾市立歴史民俗資料館",
    genre: "museum",
    category: "museum",
    disabled: "無料",
    assistant: "介助者1名無料",
    conditions: "身体障害者手帳・療育手帳・精神障害者保健福祉手帳を受付で提示",
    eligibility: "anyone",
    evidence:
      "下記にあてはまる方は、観覧料が免除となります。……身体障害者手帳、療育手帳又は精神障害者保健福祉手帳をお持ちの方とその介助者（1名まで）",
    sourceUrl: "https://rekimin-yao.jp/info",
    checkedAt: "2026-12-10",
    match: {
      names: ["八尾市立歴史民俗資料館", "八尾市歴史民俗資料館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.631683, lon: 135.642715 },
  },
  {
    id: "osakafu-yao-shionjiyama-kofun-gakushukan",
    title: "八尾市立しおんじやま古墳学習館",
    genre: "museum",
    category: "historic",
    disabled: "無料（展示室観覧料。一般240円）",
    assistant: "介助者も無料",
    conditions: "障害者手帳の持参",
    eligibility: "anyone",
    evidence:
      "観覧料 展示室のみ有料 [個人] 一般 240円……障害者手帳持参者およびその介助者、学校園行事引率者 無料",
    sourceUrl: "https://racco-taiken.com/sionji/riyou",
    checkedAt: "2026-12-10",
    match: {
      names: ["しおんじやま古墳学習館", "八尾市立しおんじやま古墳学習館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.639683, lon: 135.63858 },
  },
  {
    id: "osakafu-yao-kyuhoji-ryokuchi-parking",
    title: "久宝寺緑地 駐車場",
    genre: "garden",
    category: "park",
    disabled: "駐車料金無料",
    assistant: null,
    conditions:
      "手帳保持者が乗車し、出庫時に手帳原本をカメラに提示（コントロールセンターへ電話）",
    eligibility: "anyone",
    evidence:
      "障がい者手帳をお持ちの方の駐車料金免除について 出庫の際、駐車券を精算機に入れずに、コントロールセンター：0120-890-989 に電話をしてください。",
    sourceUrl: "https://kyuhoji-ryokuchi.jp/access.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["久宝寺緑地", "久宝寺緑地駐車場", "府営久宝寺緑地"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.631413, lon: 135.578796 },
  },
  {
    id: "osakafu-yao-kyuhoji-ryokuchi-pool",
    title: "久宝寺緑地プール",
    genre: "sports",
    category: "pool",
    disabled: "無料（全額免除）",
    assistant: "付添人も対象",
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳などの提示（ミライロID可）。夏季営業",
    eligibility: "anyone",
    evidence:
      "なお、プール、交通遊園、都市緑化植物園、昆虫館、駐車場については、手帳やミライロIDを提示することにより、全額免除されます。",
    sourceUrl: "https://www.pref.osaka.lg.jp/documents/23362/tebiki10.pdf",
    checkedAt: "2026-12-10",
    match: {
      names: ["久宝寺緑地プール", "府営久宝寺緑地プール"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.631413, lon: 135.578796 },
  },
  // ---- 東大阪市 ----
  {
    id: "osakafu-higashiosaka-arena",
    title: "東大阪市立総合体育館「東大阪アリーナ」",
    genre: "sports",
    category: "gym",
    disabled: "個人使用料金（屋内プールなど）半額、駐車場無料",
    assistant: null,
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳、またはミライロIDを事務所受付で提示し、減額申請書を記入",
    eligibility: "anyone",
    evidence:
      "＝個人使用料金＝ 使用料金の半額で利用可能です。……＝駐車場使用料金＝ 駐車料金を無料で利用可能です。",
    sourceUrl: "https://www.city.higashiosaka.lg.jp/0000007266.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["東大阪アリーナ", "東大阪市立総合体育館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.657888, lon: 135.593296 },
  },
  {
    id: "osakafu-higashiosaka-fuse-park-parking",
    title: "布施公園 駐車場（東大阪市）",
    genre: "garden",
    category: "park",
    disabled: "駐車料金無料",
    assistant: "同乗する介助者も対象",
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳、またはミライロIDを出庫時に提示",
    eligibility: "anyone",
    evidence:
      "身体障害者手帳、療育手帳、精神障害者保健福祉手帳の交付を受けている方、またはその方と同乗する介助者は、出庫時に手帳または障害者手帳アプリ「ミライロID」をご提示いただきますと、料金は無料となります。",
    sourceUrl: "https://www.city.higashiosaka.lg.jp/0000004434.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["布施公園", "布施公園駐車場", "布施公園野球場"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.679306, lon: 135.572145 },
  },
  {
    id: "osakafu-higashiosaka-yoshihara-park-parking",
    title: "吉原公園 駐車場（東大阪市）",
    genre: "garden",
    category: "park",
    disabled: "駐車料金無料",
    assistant: "同乗する介助者も対象",
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳、またはミライロIDを出庫時に提示（北側・南側駐車場）",
    eligibility: "anyone",
    evidence:
      "身体障害者手帳、療育手帳、精神障害者保健福祉手帳の交付を受けている方、またはその方と同乗する介助者は、出庫時に手帳または障害者手帳アプリ「ミライロID」をご提示いただきますと、料金は無料となります。",
    sourceUrl: "https://www.city.higashiosaka.lg.jp/0000004465.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["吉原公園", "吉原公園駐車場", "吉原公園野球場"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.688241, lon: 135.625301 },
  },
  {
    id: "osakafu-higashiosaka-kanaoka-park-parking",
    title: "金岡公園 駐車場（東大阪市）",
    genre: "garden",
    category: "park",
    disabled: "駐車料金無料",
    assistant: null,
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳を出庫時に提示",
    eligibility: "anyone",
    evidence:
      "身体障害者手帳、療育手帳、精神障害者保健福祉手帳をお持ちの方は、出庫時にご提示いただきますと、料金は無料となります。",
    sourceUrl: "https://www.city.higashiosaka.lg.jp/0000003867.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["金岡公園（東大阪市）", "東大阪市金岡公園", "金岡公園庭球場"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.642736, lon: 135.578636 },
  },
  // ---- 藤井寺市 ----
  {
    id: "osakafu-fujiidera-sogo-gym",
    title: "藤井寺市立市民総合体育館",
    genre: "sports",
    category: "gym",
    disabled:
      "トレーニングルーム100円（一般200円）、卓球場60円から（一般120円から）",
    assistant: null,
    conditions: "障害者手帳またはミライロIDを提示。市外の方は5割増",
    eligibility: "anyone",
    evidence:
      "トレーニングルーム ……一般（高校生以上） 午前9時から正午:200円 ……高齢者・障害者 午前9時から正午:100円",
    sourceUrl:
      "https://www.city.fujiidera.lg.jp/shisetsuannaibasu/supotsu/1387250529730.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["藤井寺市立市民総合体育館", "藤井寺市民総合体育館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.577671, lon: 135.608643 },
  },
  // ---- 富田林市 ----
  {
    id: "osakafu-tondabayashi-kyu-sugiyamake",
    title: "重要文化財 旧杉山家住宅",
    genre: "museum",
    category: "historic",
    disabled: "無料",
    assistant: "介護者1名無料",
    conditions: "障がい者手帳の提示。ミライロID可",
    eligibility: "anyone",
    evidence:
      "大人（16才以上）400円……※障がい者手帳の提示で、ご本人様と介護者（1名）無料。",
    sourceUrl: "https://www.city.tondabayashi.lg.jp/site/bunkazai/2468.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["旧杉山家住宅", "重要文化財旧杉山家住宅"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.499794, lon: 135.601471 },
  },
  {
    id: "osakafu-tondabayashi-nishikori-park-parking",
    title: "錦織公園 駐車場",
    genre: "garden",
    category: "park",
    disabled: "駐車料金無料",
    assistant: null,
    conditions:
      "身体障害者手帳・精神障害者保健福祉手帳・療育手帳・被爆者健康手帳・特定医療費（指定難病）受給者証などの提示（ミライロID可）。入庫時に係員へ",
    eligibility: "anyone",
    evidence:
      "下記の手帳交付を受けた方が乗車している場合、その手帳（もしくはミライロID）をご提示いただくことで、駐車場の利用料金を全額免除（無料）とさせていただいております。",
    sourceUrl: "https://www.osaka-park.or.jp/inquiry/qa.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["錦織公園", "錦織公園駐車場", "府営錦織公園"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.483078, lon: 135.573944 },
  },
  // ---- 河内長野市 ----
  {
    id: "osakafu-kawachinagano-hana-no-bunkaen",
    title: "大阪府立花の文化園",
    genre: "garden",
    category: "botanical",
    disabled: "無料",
    assistant: "介護者1名無料",
    conditions:
      "身体障害者手帳・精神障害者保健福祉手帳・療育手帳・医療受給者証（指定難病・小児慢性特定疾病）・被爆者健康手帳の提示（コピー不可）またはアプリの提示。駐車料金の割引はなし",
    eligibility: "anyone",
    evidence:
      "障がい者 無料 ご本人様と介護者（１名様）が対象 要 障がい者手帳等証明書の提示（コピー不可）",
    sourceUrl: "https://hanabun-osaka.witc-pm.jp/about/",
    checkedAt: "2026-12-10",
    match: {
      names: ["大阪府立花の文化園", "花の文化園", "フルルガーデン"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.434673, lon: 135.554016 },
  },
  // ---- 太子町 ----
  {
    id: "osakafu-taishi-takenouchi-kaido-museum",
    title: "太子町立竹内街道歴史資料館",
    genre: "museum",
    category: "museum",
    disabled: "無料",
    assistant: "介護者1名無料",
    conditions:
      "身体障がい者手帳・精神障がい者保健福祉手帳・療育手帳を受付で提示",
    eligibility: "anyone",
    evidence:
      "身体障がい者手帳・精神障がい者保健福祉手帳・療育手帳の交付を受けている人が入館される場合は入館料が免除になります。……介護の人(1人)も免除になります。",
    sourceUrl:
      "https://www.town.taishi.osaka.jp/shisetsuguide/1362452275758.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["竹内街道歴史資料館", "太子町立竹内街道歴史資料館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.517197, lon: 135.657593 },
  },
  // ---- 箕面市 ----
  {
    id: "osakafu-minoh-park-insect-museum",
    title: "箕面公園昆虫館",
    genre: "museum",
    category: "science",
    disabled: "無料（全額免除）",
    assistant: "付添人も対象",
    conditions:
      "身体障害者手帳・療育手帳・精神障害者保健福祉手帳などの提示（ミライロID可）",
    eligibility: "anyone",
    evidence:
      "なお、プール、交通遊園、都市緑化植物園、昆虫館、駐車場については、手帳やミライロIDを提示することにより、全額免除されます。",
    sourceUrl: "https://www.pref.osaka.lg.jp/documents/23362/tebiki10.pdf",
    checkedAt: "2026-12-10",
    match: {
      names: ["箕面公園昆虫館", "大阪府営箕面公園昆虫館"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.841175, lon: 135.471532 },
  },
  // ---- 池田市 ----
  {
    id: "osakafu-ikeda-station-n-parking",
    title: "池田市立駐車場（ステーションN地下）",
    genre: "other",
    disabled: "2時間まで無料",
    assistant: null,
    conditions:
      "障がいのある方が運転または同乗。身体障害者手帳・療育手帳・精神障害者保健福祉手帳の提示（ミライロID可）",
    eligibility: "anyone",
    evidence:
      "障がいのある方が運転、又は同乗している場合、手帳（身体障害者手帳・療育手帳・精神障害者保健福祉手帳）の提示（ミライロID＊利用可）で、駐車料金が2時間まで無料になります。",
    sourceUrl:
      "https://www.city.ikeda.osaka.jp/shisei_info/kokyo/1586163252382.html",
    checkedAt: "2026-12-10",
    match: {
      names: ["池田市立駐車場", "ステーションN駐車場"],
      brands: [],
      osmFilter: null,
    },
    location: { lat: 34.821121, lon: 135.427109 },
  },
];
